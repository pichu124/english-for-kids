/** Record a syllable or a phrase and see your pitch next to the model's. Everything stays in memory on this device. */
import { h, fromHTML } from '../../src/lib/dom';
import { hanOf, toneOf } from './content';
import { audioContext, decode, fileOf, playBuffer, ready, record, say } from './audio';
import { curve, pitchTrack, shapeOf, type Curve } from './pitch';
import { btn, contour, CONTOUR, hanzi, iconBtn } from './ui';

const TONE_NAME = ['', 'thanh 1 (cao, ngang)', 'thanh 2 (đi lên)', 'thanh 3 (xuống thấp rồi lên)', 'thanh 4 (rơi mạnh)'];
const curveOf = (b: AudioBuffer) => curve(pitchTrack(b.getChannelData(0), b.sampleRate));

/** The textbook shape, when there is no recording to measure. */
const drawn = (tones: number[]): Curve =>
  tones.flatMap((t, i) => {
    const pts = CONTOUR[t];
    return Array.from({ length: 20 }, (_, k) => {
      const x = k / 19, j = Math.max(1, pts.findIndex((p) => p[0] >= x)), [x0, a] = pts[j - 1], [x1, b] = pts[Math.min(j, pts.length - 1)];
      const f = x1 > x0 ? Math.min(1, Math.max(0, (x - x0) / (x1 - x0))) : 0;
      return { t: (i + 0.08 + x * 0.84) / tones.length, s: (a + (b - a) * f - 3) * 2.2 };
    });
  });

async function model(zh: string, tones: number[]): Promise<Curve> {
  await ready;
  const f = fileOf(zh);
  if (f) try { const c = curveOf(await decode(await (await fetch(f)).arrayBuffer())); if (c.length > 8) return c; } catch { /* draw it instead */ }
  return drawn(tones);
}

const W = 320, H = 170;
function path(c: Curve): string {
  const y = (s: number) => H / 2 - Math.max(-9, Math.min(9, s)) * (H / 2 - 14) / 9;
  let d = '', pen = false, gap = 0;
  for (const p of c) {
    if (p.s === null) { if (++gap > 3) pen = false; continue; }
    d += `${pen ? 'L' : 'M'}${(12 + p.t * (W - 24)).toFixed(1)} ${y(p.s).toFixed(1)}`;
    pen = true; gap = 0;
  }
  return d;
}

/** What to try next, for one syllable. Careful wording: a phone's microphone can be fooled. */
export function hint(want: number, got: number): string {
  if (!got) return 'Đường của bạn chưa rõ. Nói to và kéo dài hơn một chút rồi thử lại.';
  if (got === want) return `Đường của bạn có dáng ${TONE_NAME[want]}. Khớp với mẫu.`;
  if (want + got === 5 && want > 1 && got > 1) return `Gần đúng. Thanh 2 và thanh 3 có dáng khá giống nhau: ${want === 3 ? 'thanh 3 cần xuống thấp hơn và ở dưới lâu hơn.' : 'thanh 2 đừng xuống thấp, kéo lên ngay.'}`;
  const tip: Record<number, string> = {
    1: 'Giữ giọng cao và đều, như ngân một nốt nhạc.', 2: 'Bắt đầu ở giữa rồi kéo lên, như hỏi lại "Hả?".',
    3: 'Hạ xuống thật thấp, rồi mới nhấc lên.', 4: 'Bắt đầu thật cao rồi thả rơi nhanh, như ra lệnh "Thôi!".',
  };
  return `Đường của bạn giống ${TONE_NAME[got]} hơn. ${tip[want]}`;
}

export function toneLab(items: { zh: string; py: string }[]): HTMLElement {
  const box = h('section', { class: 'lab' });
  let run = 0;
  const open = (it: { zh: string; py: string }) => {
    const me = ++run;
    const tones = it.py.split(' ').map(toneOf);
    const chart = fromHTML<SVGSVGElement>(`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Đường cao độ: nét đậm nhạt là giọng mẫu, nét màu là giọng bạn">${[0.14, 0.32, 0.5, 0.68, 0.86].map((k) => `<path class="grid" d="M0 ${H * k}H${W}"/>`).join('')}<path class="mod"/><path class="me"/></svg>`);
    const set = (cls: string, c: Curve) => chart.querySelector(`.${cls}`)!.setAttribute('d', path(c) || 'M0 0');
    void model(it.zh, tones).then((c) => me === run && set('mod', c));
    const msg = h('p', { class: 'labmsg', 'aria-live': 'polite' }, 'Nghe mẫu, rồi bấm thu và nói lại.');
    const mine = h('span', {});
    let stop: (() => void) | null = null;
    const rec = btn('Thu giọng tôi', async () => {
      if (stop) return stop();
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { msg.textContent = 'Trình duyệt này không thu âm được. Hãy dùng Chrome hoặc Safari bản mới.'; return; }
      void audioContext().resume(); // inside the tap: phones need it
      rec.disabled = true;
      try {
        const r = await record(hanOf(it.zh).length > 1 ? 4000 : 2500);
        stop = r.stop;
        if (!box.isConnected) stop();
        else addEventListener('hashchange', r.stop, { once: true });
        rec.disabled = false; rec.textContent = 'Dừng'; rec.classList.add('live');
        msg.textContent = 'Đang thu, bạn nói đi…';
        const buf = await r.result;
        if (me !== run) return;
        const c = curveOf(buf);
        set('me', c);
        msg.textContent = c.length < 8 ? 'Chưa nghe thấy giọng. Đưa máy lại gần và nói to hơn.' : tones.length === 1 ? hint(tones[0], shapeOf(c)) : 'So hai đường: chỗ nào mẫu đi lên hay rơi xuống thì giọng bạn cũng nên như vậy.';
        mine.replaceChildren(btn('Nghe lại tôi', () => playBuffer(buf)));
      } catch (e) {
        msg.textContent = (e as Error)?.name === 'NotAllowedError' ? 'Micro đang bị chặn. Bấm biểu tượng ổ khoá cạnh địa chỉ trang, chọn cho phép micro.' : 'Không thu được âm. Thử lại nhé.';
      } finally { stop = null; rec.disabled = false; rec.textContent = 'Thu giọng tôi'; rec.classList.remove('live'); }
    }, 'main rec');
    box.replaceChildren(
      h('div', { class: 'tabs' }, items.map((x) => h('button', { class: x === it ? 'tab on' : 'tab', type: 'button', 'aria-pressed': String(x === it), onclick: () => { stop?.(); open(x); } }, h('span', { lang: 'zh-CN', class: 'han' }, x.zh)))),
      h('div', { class: 'labhead' }, hanzi(it.zh, it.py, 'big'), contour(tones), iconBtn('play', 'Nghe mẫu', () => void say(it.zh)), iconBtn('slow', 'Nghe mẫu chậm', () => void say(it.zh, { slow: true }))),
      chart,
      h('p', { class: 'legend' }, h('span', { class: 'k mod' }), 'giọng mẫu', h('span', { class: 'k me' }), 'giọng bạn'),
      msg, h('div', { class: 'row' }, rec, mine),
      h('p', { class: 'small' }, 'Tính ngay trên máy bạn. Bản thu không được lưu, không gửi đi đâu.'));
  };
  open(items[0]);
  return box;
}
