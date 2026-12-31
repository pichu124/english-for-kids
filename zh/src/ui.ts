/** Small building blocks shared by the screens. */
import { h, fromHTML, shuffle, wait } from '../../src/lib/dom';
import { isHan, toneOf } from './content';
import { hush, say } from './audio';
import { face, groundOf, picture } from './art';

const ICONS = {
  play: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" fill="none"/>',
  slow: '',
  mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" fill="none"/>',
  pause: '<rect x="6.5" y="5" width="3.5" height="14" rx="1"/><rect x="14" y="5" width="3.5" height="14" rx="1"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5" fill="none"/>',
  close: '<path d="m6 6 12 12M18 6 6 18" fill="none"/>',
  next: '<path d="M9.5 5.5 16 12l-6.5 6.5" fill="none"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5" fill="none"/>',
  star: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.800z"/>',
  again: '<path d="M5.500 12a6.500 6.500 0 1 0 2-4.700M7 4v4h4" fill="none"/>',
  search: '<circle cx="10.5" cy="10.5" r="6" fill="none"/><path d="m15 15 5 5" fill="none"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9" fill="none"/><circle cx="15" cy="7" r="2" fill="none"/><circle cx="9" cy="17" r="2" fill="none"/>',
} as const;
export const icon = (n: keyof typeof ICONS) => fromHTML<SVGElement>(`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`);

export const btn = (label: string, onclick: () => void, cls = '') => h('button', { class: `btn ${cls}`, type: 'button', onclick }, label);
export const iconBtn = (n: keyof typeof ICONS, label: string, onclick: () => void, cls = '') => h('button', { class: `ibtn ${n === 'slow' ? 'slow ' : ''}${cls}`, type: 'button', 'aria-label': label, title: label, onclick }, n === 'slow' ? 'chậm' : icon(n));
/** Listen, and listen slowly. */
export const listenBtns = (zh: string, v?: 'm' | 'f') =>
  h('span', { class: 'listen' }, iconBtn('play', `Nghe ${zh}`, () => void say(zh, { v })), iconBtn('slow', `Nghe chậm ${zh}`, () => void say(zh, { v, slow: true })));

/** Characters with their pinyin on top, each syllable in the colour of its tone. */
export function hanzi(zh: string, py: string, cls = ''): HTMLElement {
  const syl = py.split(' ');
  let i = 0;
  const out: HTMLElement[] = [];
  for (const c of zh) {
    if (!isHan(c)) {
      // punctuation stays with the character before it, never alone at the start of a line
      const pu = h('span', { class: 'pu' }, c), last = out[out.length - 1] as HTMLElement | undefined;
      if (!last) out.push(pu);
      else if (last.classList.contains('nb')) last.append(pu);
      else { out.pop(); out.push(h('span', { class: 'nb' }, last, pu)); }
      continue;
    }
    const s = syl[i++] ?? '';
    out.push(h('span', { class: `ch t${toneOf(s)}` }, h('i', { lang: 'zh-Latn' }, s), h('b', { lang: 'zh-CN' }, c)));
  }
  return h('span', { class: `hz ${cls}` }, out);
}
export const han = (zh: string, cls = '') => h('span', { class: `han ${cls}`, lang: 'zh-CN' }, zh);
export const pinyin = (py: string) => h('span', { class: 'py', lang: 'zh-Latn' }, py.split(' ').flatMap((s, i) => [i ? ' ' : null, h('span', { class: `t${toneOf(s)}` }, s)]));

/** The poster on top of a screen: the picture of `id` across the full width, the people of the scene in front. */
export const poster = (id: string, people: [string, 'm' | 'f'][] = [], cls = '') =>
  h('div', { class: `poster ${cls}`, style: `--g:${groundOf(id)}`, 'aria-hidden': 'true' }, picture(id, 'wide'), people.length ? h('div', { class: 'people' }, people.slice(0, 3).map(([n, v]) => face(n, v))) : null);
/** A picture card in a grid or list. */
export const cover = (href: string, id: string, title: Node | string, sub: Node | string, state = '', badge?: Node | string) =>
  h('li', {}, h('a', { href, class: `cover${state}`, style: `--g:${groundOf(id)}` }, h('span', { class: 'art' }, picture(id, 'card'), badge ? h('span', { class: 'badge' }, badge) : null), h('span', { class: 'txt' }, h('strong', {}, title), h('span', { class: 'sub' }, sub))));
/** Text with **bold** and {Chinese} runs. */
export const para = (s: string) =>
  h('p', {}, s.split(/(\*\*[^*]+\*\*)/).map((p) => (p.startsWith('**') ? h('strong', {}, runs(p.slice(2, -2))) : runs(p))));
const runs = (s: string) => s.split(/([\u4e00-\u9fff]+)/).map((p) => (isHan(p[0] ?? '') ? han(p) : p));

/** Pitch of the four tones on the five-line scale teachers use (5 = high, 1 = low). */
export const CONTOUR: Record<number, [number, number][]> = {
  1: [[0, 5], [1, 5]], 2: [[0, 3], [0.35, 3.3], [1, 5]], 3: [[0, 2.2], [0.45, 1], [0.6, 1], [1, 3.8]], 4: [[0, 5], [1, 1]], 5: [[0.35, 2.6], [0.65, 2.4]],
};
export function contour(tones: number[], cls = ''): SVGElement {
  const w = 26, y = (v: number) => 27 - v * 5;
  const lines = tones.map((t, i) => `<path class="t${t}" d="M${CONTOUR[t].map(([x, v]) => `${(i * w + 4 + x * 18).toFixed(1)} ${y(v).toFixed(1)}`).join('L')}"/>`).join('');
  return fromHTML(`<svg class="contour ${cls}" viewBox="0 0 ${tones.length * w} 26" style="--n:${tones.length}" aria-hidden="true">${lines}</svg>`);
}

/** A sentence as its melody: every tone drawn on the five lines, its character below. Press to hear it. */
export function melody(zh: string, py: string): HTMLElement {
  const syl = py.split(' ');
  let i = 0;
  const notes: HTMLElement[] = [];
  for (const c of zh.replace(/。$/, '')) {
    if (!isHan(c)) { notes[notes.length - 1]?.append(h('span', { class: 'pu' }, c)); continue; }
    const t = toneOf(syl[i] ?? ''), y = (v: number) => 44 - v * 8;
    const d = CONTOUR[t].map(([x, v]) => `${(6 + x * 28).toFixed(1)} ${y(v).toFixed(1)}`).join('L');
    notes.push(h('span', { class: `note5 t${t}`, style: `--i:${i++}` }, fromHTML(`<svg viewBox="0 0 40 40" preserveAspectRatio="none" aria-hidden="true"><path class="staff" d="M0 4H40M0 12H40M0 20H40M0 28H40M0 36H40"/><path class="tone" pathLength="1" d="M${d}"/></svg>`), h('b', { lang: 'zh-CN' }, c)));
  }
  const b = h('button', { class: 'melody', type: 'button', 'aria-label': `Nghe ${zh}`, onclick: () => {
    b.classList.remove('sing');
    void b.offsetWidth;
    b.classList.add('sing');
    void say(zh);
  } }, h('span', { class: 'notes' }, notes), h('span', { class: 'hear' }, icon('play')));
  return b;
}

export type Question = {
  key?: string;
  prompt: () => Node;
  /** Said when the question appears, and by the listen button. */
  audio?: string;
  options: { label: () => Node | string; value: string }[];
  answer: string;
  why?: () => Node | string;
  cols?: 1 | 2;
  /** The options have an order of their own (the four tones). */
  fixed?: boolean;
};
export type QuizResult = { right: number; total: number; byKey: Record<string, boolean> };

/** Plays lines one after another; the same button stops it, and so does a tap inside `root`. */
export function playAll(label: string, lines: { zh: string; v?: 'm' | 'f' }[], gap: number, root: HTMLElement, rows: HTMLElement[] = []): HTMLButtonElement {
  let run = 0, on = false;
  const light = (i: number) => rows.forEach((r, j) => r.classList.toggle('on', i === j));
  const stop = () => { run++; on = false; b.textContent = label; light(-1); };
  const b = btn(label, async () => {
    if (on) { stop(); return hush(); }
    const me = ++run;
    on = true;
    b.textContent = 'Dừng';
    for (const [i, x] of lines.entries()) {
      light(i);
      rows[i]?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      await say(x.zh, { v: x.v });
      if (me === run) await wait(gap);
      if (me !== run || !root.isConnected) return;
    }
    stop();
  }, 'ghost');
  root.addEventListener('click', () => { if (on) stop(); });
  return b;
}

/** A button that appears under the finger ignores the second half of a double tap. */
const arm = (b: HTMLElement) => { b.style.pointerEvents = 'none'; setTimeout(() => { b.style.pointerEvents = ''; }, 350); return b; };

const mark = (el: HTMLElement, n: 'check' | 'close', t: string) => el.append(h('span', { class: 'mark' }, icon(n), h('span', { class: 'sr' }, t)));
/** Moves a screen reader to what is new, without moving the page. */
export const tell = (el: HTMLElement | null) => { if (el) { el.tabIndex = -1; el.focus({ preventScroll: true }); } };

/** One question at a time (`test`: no second try). A missed question comes back at the end; only the first try counts for the result, and `first` hears of it at once, so that leaving early loses nothing. */
export function quiz(host: HTMLElement, list: Question[], done: (r: QuizResult) => void, progress?: (part: number) => void, test = false, first?: (key: string, ok: boolean) => void): void {
  const queue = list.map((q) => ({ q, again: false }));
  const res: QuizResult = { right: 0, total: list.length, byKey: {} };
  let n = 0, moved = false;
  const show = () => {
    const cur = queue.shift();
    if (!cur) return done(res);
    progress?.(n / list.length);
    const { q, again } = cur;
    if (!again) n++;
    const foot = h('div', { class: 'foot', 'aria-live': 'polite' });
    let answered = false;
    const options = again && !q.fixed ? shuffle(q.options) : q.options;
    const opts = options.map((o) => {
      const b = h('button', { class: 'opt', type: 'button', 'data-ok': o.value === q.answer ? '1' : null, onclick: () => pick(b, o.value) }, o.label());
      return b;
    });
    const pick = (b: HTMLButtonElement, v: string) => {
      if (answered) return;
      answered = true;
      const ok = v === q.answer;
      if (!again) { if (ok) res.right++; if (q.key) { res.byKey[q.key] = ok; first?.(q.key, ok); } }
      if (!ok && !test) queue.push({ q, again: true });
      for (const [i, el] of opts.entries()) { el.disabled = true; if (options[i].value === q.answer) { el.classList.add('good'); mark(el, 'check', 'Đáp án đúng'); } }
      if (!ok) { b.classList.add('miss'); mark(b, 'close', 'Bạn đã chọn'); }
      foot.append(h('div', { class: `verdict ${ok ? 'good' : 'miss'}` }, h('strong', {}, icon(ok ? 'check' : 'again'), ok ? 'Đúng rồi.' : test ? 'Chưa đúng.' : 'Chưa đúng, câu này sẽ quay lại.'), !ok && !test && !q.why ? h('div', {}, 'Đáp án: ', options.find((o) => o.value === q.answer)!.label()) : null, q.why ? h('div', {}, q.why()) : null), arm(btn('Tiếp', show, 'main')));
      foot.querySelector('button')?.focus({ preventScroll: true });
      foot.scrollIntoView({ block: 'nearest' });
      if (q.audio && !ok) void say(q.audio);
    };
    host.replaceChildren(h('div', { class: 'quiz' }, again ? h('p', { class: 'hintline' }, 'Làm lại câu lúc nãy') : null, h('div', { class: 'prompt' }, q.prompt(), q.audio ? listenBtns(q.audio) : null), h('div', { class: `opts c${q.cols ?? 1}` }, opts), foot));
    if (moved) tell(host.querySelector<HTMLElement>('.prompt'));
    moved = true;
    // without any voice the word is shown instead, so that nobody is marked down for silence
    if (q.audio) void say(q.audio, { miss: () => { if (!answered && foot.isConnected && !host.querySelector('.unheard')) host.querySelector('.prompt')?.append(h('p', { class: 'unheard' }, han(q.audio!, 'mid'), h('small', {}, 'Chưa tải được giọng đọc, bạn đọc chữ thay nhé.'))); } });
  };
  show();
}

/** `n` wrong options drawn from a pool, without repeats of the answer. */
export const others = (answer: string, pool: string[], n: number) => shuffle([...new Set(pool)].filter((x) => x !== answer)).slice(0, n);
