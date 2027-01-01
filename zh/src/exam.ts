/** Mock tests: a new paper every time, drawn from the lessons of one level. No answers are shown before the end. */
import { h, shuffle } from '../../src/lib/dom';
import { hanOf, lessons, levelOf, readings, talks, words, type Lesson, type Reading, type Talk } from './content';
import { fetchLines, hush, say } from './audio';
import { dayKey, get, save } from './store';
import { btn, han, iconBtn, others, cover, poster } from './ui';
import { frame, head } from './more';
import { talkLines, talkPlayer } from './hear';
import { wordQuestion } from './lesson';

export const PASS = 60;
export const MINUTES: Record<number, number> = { 1: 12, 2: 15, 3: 18, 4: 22 };
export type Part = 'Nghe' | 'Đọc' | 'Viết';
export type Item = {
  part: Part; ask: string; answer: string;
  /** Said when the question opens; can be played twice. */
  line?: { zh: string; v: 'm' | 'f' }; talk?: Talk; reading?: Reading;
  /** The Chinese shown with the question, and what it means (only at the end). */
  zh?: string; vi?: string;
  options?: { value: string; zh?: boolean }[];
  /** Put in order; `ok` = every accepted sentence. */
  pieces?: string[]; ok?: string[]; end?: string;
};
/** Wrong meanings that share words with the line heard, so catching one word is not enough. */
function near(d: { zh: string; vi: string }, lines: { zh: string; vi: string }[]): string[] {
  const mine = new Set(hanOf(d.zh)), score = (x: { zh: string }) => new Set(hanOf(x.zh).filter((c) => mine.has(c))).size / Math.sqrt(hanOf(x.zh).length);
  const best = shuffle(lines.filter((x) => x.vi !== d.vi)).map((x) => ({ vi: x.vi, n: score(x) })).sort((a, b) => b.n - a.n).slice(0, 10);
  return others(d.vi, best.map((x) => x.vi), 3);
}
/** Talks and stories of the last papers, so that the next paper brings others while there are others. */
const USED = 'tiengtrung.de';
let used: string[] = [];
function fresh<T extends { id: string }>(list: T[], n: number): T[] {
  try { const v = JSON.parse(localStorage.getItem(USED) ?? 'null'); if (Array.isArray(v)) used = v; } catch { /* nothing kept here */ }
  const out = shuffle(list).sort((a, b) => used.lastIndexOf(a.id) - used.lastIndexOf(b.id)).slice(0, n);
  used = [...used.filter((x) => !out.some((o) => o.id === x)), ...out.map((o) => o.id)].slice(-60);
  try { localStorage.setItem(USED, JSON.stringify(used)); } catch { /* same */ }
  return out;
}
const opts = (right: string, wrong: string[], zh = false) => shuffle([right, ...wrong]).map((value) => ({ value, zh }));

export function paper(level: number): Item[] {
  const mine = lessons.filter((l) => (l.level ?? 1) === level);
  const lines = mine.flatMap((l: Lesson) => l.dialogue.map((d) => ({ ...d, v: l.cast[d.who].v }))).filter((d) => hanOf(d.zh).length > 3);
  const pick = shuffle(lines).slice(0, 5), told = new Set(pick.map((d) => hanOf(d.zh).join('')));
  const heard: Item[] = pick.map((d) => ({ part: 'Nghe', ask: 'Câu bạn nghe nghĩa là gì?', line: { zh: d.zh, v: d.v }, zh: d.zh, vi: d.vi, answer: d.vi, options: opts(d.vi, near(d, lines)) }));
  const talk: Item[] = fresh(talks.filter((t) => levelOf(t.after) === level), 2).flatMap((t) => t.quiz.map((q): Item => ({ part: 'Nghe', ask: q.q, talk: t, answer: q.options[0], options: opts(q.options[0], q.options.slice(1)) })));
  const vocab: Item[] = shuffle(words.filter((w) => mine.some((l) => l.id === w.lesson) && !w.group)).slice(0, 4).map((w) => {
    const q = wordQuestion(w, 'nghia', words);
    return { part: 'Đọc', ask: 'Từ này nghĩa là gì?', zh: w.zh, answer: w.vi, options: shuffle(q.options.map((o) => ({ value: words.find((x) => x.zh === o.value)!.vi }))) };
  });
  const gaps: Item[] = shuffle(mine.flatMap((l) => l.grammar.quiz.filter((q) => q.q.includes('___') && !q.plain && q.options.every((o) => hanOf(o).length)))).slice(0, 6)
    .map((q) => ({ part: 'Đọc', ask: 'Chọn từ điền vào chỗ trống', zh: q.q, vi: q.vi, answer: q.answer, options: opts(q.answer, q.options.filter((o) => o !== q.answer), true) }));
  const text: Item[] = fresh(readings.filter((r) => levelOf(r.after) === level), 1).flatMap((r) => r.quiz.map((q): Item => ({ part: 'Đọc', ask: q.q, reading: r, answer: q.options[0], options: opts(q.options[0], q.options.slice(1)) })));
  const order: Item[] = shuffle(mine.flatMap((l) => l.order).filter((o) => !told.has(hanOf(o.parts.join('')).join('')))).slice(0, 4).map((o) => {
    const flat = (s: string) => hanOf(s).join('');
    return { part: 'Viết', ask: 'Xếp thành câu đúng', vi: o.vi, answer: o.parts.join('') + o.end, pieces: shuffle(o.parts), ok: [o.parts.join(''), ...(o.alt ?? [])].map(flat), end: o.end };
  });
  return [...heard, ...talk, ...vocab, ...gaps, ...text, ...order];
}
export const isRight = (q: Item, a: string | undefined) => (q.ok ? !!a && q.ok.includes(hanOf(a).join('')) : a === q.answer);
export type Mark = { right: number; total: number };
/** Each part counts the same, like the real test; the result is 0 to 100. */
export function marks(items: Item[], answers: (string | undefined)[]): { parts: Record<Part, Mark>; score: number } {
  const parts: Record<Part, Mark> = { Nghe: { right: 0, total: 0 }, Đọc: { right: 0, total: 0 }, Viết: { right: 0, total: 0 } };
  items.forEach((q, i) => { parts[q.part].total++; if (isRight(q, answers[i])) parts[q.part].right++; });
  const list = Object.values(parts).filter((p) => p.total);
  return { parts, score: Math.round((list.reduce((a, p) => a + p.right / p.total, 0) / list.length) * 100) };
}

export function examList(): HTMLElement {
  const s = get();
  return h('main', { class: 'step page' }, head('Thi thử', 'Mỗi lần mở là một đề khác, có bấm giờ. Làm hết mới biết đúng sai.'),
    h('ul', { class: 'covers' }, [1, 2, 3, 4].map((n) => { const top = s.done[`thi-${n}`]; return cover(`#/thi/${n}`, ['ask', 'exam', 'medal', 'grad'][n - 1], `Đề HSK ${n}`, `${MINUTES[n]} phút: nghe, đọc, viết câu`, '', top !== undefined ? `Cao nhất ${top}` : undefined); })),
    h('p', { class: 'small' }, 'Đề do app tự ghép từ bài học, ngắn hơn đề thật và không phải đề của ban tổ chức HSK. Điểm ở đây chỉ để bạn biết phần nào còn yếu.'));
}

export function examScreen(level: number, app: HTMLElement): void {
  const items = paper(level), answers: (string | undefined)[] = items.map(() => undefined), plays = new Map<unknown, number>();
  void fetchLines([...items.flatMap((q) => (q.line ? [q.line.v === 'm' ? `${q.line.zh}|m` : q.line.zh] : [])), ...new Set(items.flatMap((q) => (q.talk ? talkLines(q.talk) : [])))]);
  const { host, part, bar } = frame(app, '#/thi', '');
  bar.setAttribute('role', 'timer');
  const allowed = (key: unknown) => { const n = plays.get(key) ?? 0; if (n >= 2) return false; plays.set(key, n + 1); return true; };
  /** The order of the pieces so far, by question. */
  const chosen = new Map<number, number[]>();
  let ends = 0, over = false;
  const left = () => Math.max(0, Math.round((ends - Date.now()) / 1000));
  const tick = () => {
    if (over || !host.isConnected) return clearInterval(clock);
    const t = left();
    bar.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    if (!t) end(true);
  };
  let clock: ReturnType<typeof setInterval> | undefined;

  // one player per talk: it goes on playing while its questions are turned over
  let shown: Item | null = null, note = h('p', {});
  const players = new Map<Talk, HTMLElement>();
  const twice = 'Mỗi đoạn chỉ nghe được hai lần.';
  const player = (t: Talk) => {
    let p = players.get(t);
    if (!p) players.set(t, (p = talkPlayer(t, () => { const yes = allowed(t); if (!yes) note.textContent = twice; return yes; }, (ms) => { if (ms < 2500) plays.set(t, plays.get(t)! - 1); })));
    return p;
  };
  const show = (i: number): void => {
    const q = items[i];
    if (!q.talk || q.talk !== shown?.talk) hush();
    shown = q;
    part(i / items.length);
    note = h('p', { class: 'small', 'aria-live': 'polite' });
    const play = () => { if (allowed(q)) void say(q.line!.zh, { v: q.line!.v }); else note.textContent = twice; };
    const body: (Node | null)[] = [];
    if (q.line) body.push(h('div', { class: 'talkbox' }, iconBtn('play', 'Nghe câu', play, 'hearone')));
    if (q.talk) body.push(player(q.talk));
    if (q.reading) body.push(h('div', { class: 'passage', tabindex: 0 }, q.reading.lines.map((x) => h('p', {}, han(x.zh))), q.reading.extra ? h('p', { class: 'small' }, q.reading.extra.map((w, k) => [k ? '; ' : 'Từ phụ: ', han(w.zh), ` ${w.vi}`]).flat()) : null));
    const last = i === items.length - 1;
    const go = btn(last ? 'Nộp bài' : 'Tiếp', () => {
      if (!last) return show(i + 1);
      const blank = answers.flatMap((a, k) => (a === undefined ? [k] : []));
      if (blank.length && !go.dataset.sure) {
        go.dataset.sure = '1';
        note.replaceChildren(`Còn ${blank.length} câu bỏ trống hoặc chưa xếp xong. Bấm số để quay lại câu đó, hoặc bấm nộp lần nữa.`, h('span', { class: 'row' }, blank.map((k) => btn(String(k + 1), () => show(k), 'ghost num'))));
        note.scrollIntoView({ block: 'nearest' });
        return;
      }
      end(false);
    }, 'main');
    const back = btn('Câu trước', () => show(i - 1), 'ghost');
    back.disabled = !i;
    host.replaceChildren(h('p', { class: 'hintline' }, `${q.part} · câu ${i + 1}/${items.length}`), h('div', { class: 'prompt exam' }, ...body.filter((x): x is Node => !!x), h('p', { class: 'ask' }, q.ask), q.zh && !q.line ? h('p', {}, han(q.zh, hanOf(q.zh).length < 5 ? 'huge' : 'mid')) : null, q.pieces || (q.zh?.includes('___') && q.vi) ? h('p', { class: 'mean' }, q.vi) : null),
      q.pieces ? pieces(q, i) : h('div', { class: 'opts c1' }, q.options!.map((o) => {
        const b = h('button', { class: 'opt', type: 'button', 'data-ok': o.value === q.answer ? '1' : null, 'aria-pressed': String(answers[i] === o.value), onclick: () => { answers[i] = o.value; b.parentElement!.querySelectorAll('.opt').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); } }, o.zh ? han(o.value, 'mid') : o.value);
        return b;
      })), note, h('div', { class: 'foot two' }, back, go));
    scrollTo(0, 0);
    if (q.line && !plays.has(q)) play();
  };
  /** Tap the pieces in order; tap one in the sentence to take it back. */
  const pieces = (q: Item, i: number): HTMLElement => {
    const used = chosen.get(i) ?? [];
    chosen.set(i, used);
    const line = h('div', { class: 'slots', 'aria-label': 'Câu của bạn' }), bank = h('div', { class: 'bank' });
    const piece = (k: number, tap: () => void) => h('button', { class: 'piece', type: 'button', 'data-p': q.pieces![k], onclick: () => { tap(); paint(); } }, han(q.pieces![k], 'mid'));
    const paint = () => {
      answers[i] = used.length === q.pieces!.length ? used.map((k) => q.pieces![k]).join('') : undefined;
      line.replaceChildren(...used.map((k, at) => piece(k, () => used.splice(at, 1))));
      bank.replaceChildren(...q.pieces!.map((_, k) => k).filter((k) => !used.includes(k)).map((k) => piece(k, () => used.push(k))));
    };
    paint();
    return h('div', {}, line, bank);
  };

  const end = (late: boolean): void => {
    if (over) return;
    over = true;
    clearInterval(clock);
    hush();
    part(1);
    bar.textContent = 'Kết quả';
    const m = marks(items, answers), id = `thi-${level}`;
    save((s) => { s.done[id] = Math.max(s.done[id] ?? 0, m.score); s.days[dayKey()] = (s.days[dayKey()] ?? 0) + 1; });
    const wrong = items.map((q, i) => ({ q, a: answers[i] })).filter((x) => !isRight(x.q, x.a));
    const weak = (Object.entries(m.parts) as [Part, Mark][]).sort((a, b) => a[1].right / a[1].total - b[1].right / b[1].total)[0];
    const tip: Record<Part, [string, string]> = { Nghe: ['#/nghe', 'Luyện nghe tốc độ thật'], Đọc: ['#/doc', 'Đọc truyện ngắn'], Viết: ['#/', 'Mở lại một bài đã học và làm phần Luyện tập'] };
    host.replaceChildren(poster(m.score >= PASS ? 'medal' : 'notebook', [], 'done'), head(`${m.score}/100 điểm`, `${late ? 'Hết giờ. ' : ''}${m.score >= PASS ? `Từ ${PASS} trở lên là đạt.` : `Mức đạt là ${PASS}.`}`),
      h('ul', { class: 'marks' }, (Object.entries(m.parts) as [Part, Mark][]).map(([k, p]) => h('li', {}, h('strong', {}, k), h('span', { class: 'meter', style: `--p:${p.right / p.total}` }), h('span', {}, `${p.right}/${p.total}`)))),
      wrong.length ? h('h2', {}, `Xem lại ${wrong.length} câu`) : h('p', {}, 'Bạn làm đúng hết.'),
      h('ol', { class: 'wrongs' }, wrong.map(({ q, a }) => h('li', {}, h('p', {}, q.ask, q.talk || q.reading ? [' ', h('a', { href: q.talk ? `#/nghe/${q.talk.id}` : `#/doc/${q.reading!.id}` }, `Mở lại: ${(q.talk ?? q.reading)!.titleVi}`)] : ''), q.zh ? h('p', {}, han(q.zh, 'mid'), q.line ? iconBtn('play', 'Nghe lại', () => void say(q.line!.zh, { v: q.line!.v })) : null) : null, q.vi && q.vi !== q.answer ? h('p', { class: 'small' }, q.vi) : null,
        h('p', {}, 'Đáp án: ', q.pieces || q.options?.[0].zh ? han(q.answer, 'mid') : h('strong', {}, q.answer)), h('p', { class: 'small' }, a === undefined ? 'Bạn bỏ trống.' : ['Bạn chọn: ', q.pieces || q.options?.[0].zh ? han(a) : a])))),
      weak[1].right < weak[1].total ? h('p', {}, `Phần cần luyện nhất là ${weak[0].toLowerCase()}. `, h('a', { href: tip[weak[0]][0] }, tip[weak[0]][1])) : '',
      h('div', { class: 'foot two' }, h('a', { class: 'btn ghost', href: '#/thi' }, 'Về danh sách đề'), btn('Làm đề khác', () => examScreen(level, app), 'main')));
    scrollTo(0, 0);
  };
  const count = (p: Part) => items.filter((q) => q.part === p).length;
  host.replaceChildren(poster(['ask', 'exam', 'medal', 'grad'][level - 1]), head(`Đề HSK ${level}`, `${items.length} câu trong ${MINUTES[level]} phút.`), h('div', { class: 'prose' }, h('p', {}, `Nghe ${count('Nghe')} câu, đọc ${count('Đọc')} câu, viết ${count('Viết')} câu. Mỗi đoạn nghe được phát hai lần.`), h('p', {}, 'Chưa chắc câu nào thì cứ đi tiếp, có thể quay lại sửa. Thoát ra giữa chừng là bỏ bài.')),
    h('div', { class: 'foot' }, btn('Bắt đầu tính giờ', () => { ends = Date.now() + MINUTES[level] * 60000; clock = setInterval(tick, 500); tick(); show(0); }, 'main')));
}
