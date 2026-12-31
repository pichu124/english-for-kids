/** Two ways to keep what was learnt: listening with the hands busy, and the words often forgotten. */
import { h, shuffle, wait } from '../../src/lib/dom';
import { lessons, readings, words, wordOf, type Word } from './content';
import { fetchLines, hush, keyOf, onCut, say } from './audio';
import { dayKey, get, hard, note, save } from './store';
import { seen, wordQuestion } from './lesson';
import { frame, head } from './more';
import { btn, han, hanzi, icon, iconBtn, poster, quiz } from './ui';

type Say = { zh: string; v?: 'm' | 'f' };
/** One stop of the listening loop: what is shown, and what is said in turn. */
export type Track = { from: string; ex?: string; zh: string; py: string; vi: string; says: Say[] };
export type Mode = 'tu' | 'thoai' | 'truyen';

/** Only what the learner has met; somebody new gets the first two lessons. */
export function tracks(mode: Mode): Track[] {
  const s = get(), done = lessons.filter((l) => s.done[`bai-${l.id}`]), mine = done.length ? done : lessons.slice(0, 2);
  if (mode === 'thoai') return shuffle(mine).flatMap((l) => l.dialogue.map((d) => ({ from: `Bài ${l.id}. ${l.titleVi}`, zh: d.zh, py: d.py, vi: d.vi, says: [{ zh: d.zh, v: l.cast[d.who].v }] })));
  if (mode === 'truyen') {
    const read = readings.filter((r) => s.done[r.id]), open = readings.filter((r) => s.done[`bai-${r.after}`]);
    return shuffle(read.length ? read : open.length ? open : readings.slice(0, 1)).flatMap((r) => r.lines.map((x) => ({ from: r.titleVi, zh: x.zh, py: x.py, vi: x.vi, says: [{ zh: x.zh, v: r.v }] })));
  }
  const book = Object.keys(s.cards).flatMap((zh) => { const w = wordOf(zh); return w ? [w] : []; });
  const list = book.length ? book : words.filter((w) => mine.some((l) => l.id === w.lesson));
  // often forgotten words first
  const bad = new Set(hard());
  return [...shuffle(list.filter((w) => bad.has(w.zh))), ...shuffle(list.filter((w) => !bad.has(w.zh)))].map((w: Word) => ({ from: w.ex?.vi ?? '', ex: w.ex?.zh, zh: w.zh, py: w.py, vi: w.vi, says: [{ zh: w.zh }, { zh: w.zh }, ...(w.ex ? [{ zh: w.ex.zh }] : [])] }));
}

const viVoice = () => { try { return speechSynthesis.getVoices().find((v) => /^vi/i.test(v.lang)); } catch { return undefined; } };
const sayVi = (t: string) => new Promise<void>((done) => {
  const u = new SpeechSynthesisUtterance(t.replace(/\([^)]*\)/g, '').replace(/;/g, ',')), voice = viVoice();
  if (!voice) return done();
  u.voice = voice;
  u.lang = 'vi-VN';
  const cap = setTimeout(done, 2500 + t.length * 120);
  u.onend = u.onerror = () => { clearTimeout(cap); done(); };
  speechSynthesis.speak(u);
});

export function freeScreen(app: HTMLElement): void {
  const { host, part } = frame(app, '#/', 'Rảnh tay');
  let mode: Mode = 'tu', list = tracks(mode), at = 0, run = 0, on = false, vi = false, heard = 0;
  const show = h('div', { class: 'playing', 'aria-live': 'off' });
  let lock: { release: () => Promise<void> } | null = null;
  const awake = async () => { try { lock = await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<typeof lock> } }).wakeLock?.request('screen') ?? null; } catch { lock = null; } if (!on) { void lock?.release().catch(() => undefined); lock = null; } };
  const media = 'mediaSession' in navigator ? navigator.mediaSession : null;
  const paint = () => {
    const t = list[at];
    show.replaceChildren(...[hanzi(t.zh, t.py, t.zh.length < 6 ? 'big' : ''), h('p', { class: 'mean' }, t.vi), t.ex ? han(t.ex, 'mid') : null, h('p', { class: 'vi' }, t.from)].filter((x): x is HTMLElement => !!x));
    part((at + 1) / list.length);
  };
  const stop = () => { run++; on = false; hush(); void lock?.release().catch(() => undefined); lock = null; toggle.replaceChildren(icon('play')); toggle.setAttribute('aria-label', 'Phát'); if (media) media.playbackState = 'paused'; };
  const leave = () => {
    removeEventListener('hashchange', leave);
    document.removeEventListener('visibilitychange', back);
    stop();
    onCut(null);
    if (media) { media.metadata = null; for (const a of ['play', 'pause', 'nexttrack', 'previoustrack'] as const) media.setActionHandler(a, null); }
  };
  const back = () => { if (on && document.visibilityState === 'visible') void awake(); };
  const play = async () => {
    const me = ++run, live = () => me === run && host.isConnected;
    hush();
    const start = !on;
    on = true;
    if (start) void awake();
    toggle.replaceChildren(icon('pause'));
    toggle.setAttribute('aria-label', 'Tạm dừng');
    if (media) media.playbackState = 'playing';
    while (live()) {
      paint();
      const t = list[at];
      if (media && 'MediaMetadata' in window) media.metadata = new MediaMetadata({ title: `${t.zh} ${t.py}`, artist: t.vi, album: 'Tiếng Trung mỗi ngày' });
      void fetchLines(list.slice(at, at + 6).flatMap((x) => x.says.map((y) => keyOf(y.zh, y.v))));
      for (const [i, x] of t.says.entries()) {
        await say(x.zh, { v: x.v, miss: () => { stop(); hint.textContent = 'Chưa có giọng đọc của câu này trên máy. Nối mạng rồi bấm phát lại.'; } });
        if (!live()) return;
        if (vi && !i) { await sayVi(t.vi); if (!live()) return; }
        await wait(mode === 'tu' ? 900 : 700);
        if (!live()) return;
      }
      // ten stops make a day of study, like one exercise
      if (++heard === 10) save((s) => { s.days[dayKey()] = (s.days[dayKey()] ?? 0) + 1; });
      if (++at >= list.length) { list = tracks(mode); at = 0; }
    }
  };
  const move = (d: number) => { at = (at + d + list.length) % list.length; if (on) void play(); else { hush(); paint(); } };
  const toggle = iconBtn('play', 'Phát', () => { if (on) stop(); else void play(); }, 'round');
  const hint = h('p', { class: 'small', 'aria-live': 'polite' }, 'Màn hình tự giữ sáng trong lúc phát. Nếu khoá máy, một số điện thoại sẽ ngừng đọc.');
  const modes: [Mode, string][] = [['tu', 'Từ và câu'], ['thoai', 'Hội thoại'], ['truyen', 'Truyện']];
  const voice = h('label', { class: 'set', hidden: true }, h('input', { type: 'checkbox', onchange: (e: Event) => { vi = (e.target as HTMLInputElement).checked; } }), 'Đọc cả nghĩa tiếng Việt');
  const look = () => { voice.hidden = !viVoice(); };
  look();
  try { speechSynthesis.addEventListener('voiceschanged', look, { once: true }); } catch { /* no device voices */ }
  host.replaceChildren(head('Nghe rảnh tay', 'Phát liên tục những gì bạn đã học, để nghe khi đi đường hay làm việc nhà.'),
    h('div', { class: 'seg3', role: 'radiogroup', 'aria-label': 'Nghe gì' }, modes.map(([m, t]) => h('label', {}, h('input', { type: 'radio', name: 'mode', checked: m === mode, onchange: () => { const was = on; stop(); mode = m; list = tracks(m); at = 0; paint(); if (was) void play(); } }), h('span', {}, t)))),
    show, voice, hint,
    h('div', { class: 'foot deck' }, iconBtn('back', 'Câu trước', () => move(-1)), toggle, iconBtn('next', 'Câu sau', () => move(1))));
  addEventListener('hashchange', leave);
  onCut(() => { if (on) stop(); });
  document.addEventListener('visibilitychange', back);
  if (media) { media.setActionHandler('play', () => void play()); media.setActionHandler('pause', stop); media.setActionHandler('nexttrack', () => move(1)); media.setActionHandler('previoustrack', () => move(-1)); }
  paint();
}

export function hardScreen(app: HTMLElement): void {
  const { host, part } = frame(app, '#/', 'Từ hay quên');
  const all = hard().flatMap((zh) => { const w = wordOf(zh); return w ? [w] : []; }), list = all.slice(0, 8);
  if (!list.length) {
    host.replaceChildren(poster('key'), head('Chưa có từ nào hay quên', 'Từ nào bạn trả lời chưa đúng vài lần, lúc học hay lúc ôn, sẽ tự vào đây để luyện riêng.'), h('div', { class: 'foot' }, h('a', { class: 'btn main', href: '#/' }, 'Về trang đầu')));
    return;
  }
  void fetchLines(list.map((w) => w.zh));
  const go = () => {
    scrollTo(0, 0);
    // meaning, sound and characters for every word, the same word never twice in a row
    const pool = seen(), seenOk = new Map<string, number>();
    const qs = (['nghia', 'nghe', 'chu'] as const).flatMap((k) => shuffle(list).map((w) => ({ ...wordQuestion(w, k, pool), key: `${w.zh}|${k}` })));
    quiz(host, qs, (r) => {
      save((s) => { s.days[dayKey()] = (s.days[dayKey()] ?? 0) + 1; });
      const left = hard().length;
      host.replaceChildren(poster('medal', [], 'done'), head(`Đúng ngay ${r.right}/${r.total} câu`, left ? `Còn ${left} từ hay quên. Từ nào đúng cả ba kiểu câu vài lần sẽ tự ra khỏi đây.` : 'Không còn từ nào hay quên.'),
        h('div', { class: 'foot two' }, h('a', { class: 'btn ghost', href: '#/' }, 'Về trang đầu'), left ? btn('Luyện tiếp', () => hardScreen(app), 'main') : null));
      scrollTo(0, 0);
    }, part, false, (key, ok) => {
      // a miss counts at once, a word known in all three questions at the third
      const zh = key.split('|')[0], n = seenOk.get(zh) ?? 0;
      if (n < 0) return;
      seenOk.set(zh, ok ? n + 1 : -1);
      if (!ok || n === 2) note(zh, ok);
    });
  };
  host.replaceChildren(head('Từ hay quên', all.length > list.length ? `Có ${all.length} từ. Mỗi lần luyện ${list.length} từ khó nhất.` : 'Xem lại một lượt, rồi luyện mỗi từ ba kiểu câu.'),
    h('ul', { class: 'wordlist' }, list.map((w) => h('li', {}, hanzi(w.zh, w.py), h('span', { class: 'vi' }, w.vi, w.hv ? h('small', {}, `Hán Việt: ${w.hv}`) : null), iconBtn('play', `Nghe ${w.zh}`, () => void say(w.zh))))),
    h('div', { class: 'foot' }, btn(`Luyện ${list.length} từ`, go, 'main')));
}
