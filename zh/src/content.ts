/** Lesson content: zh/content/*.json. Pinyin is written one syllable per character, separated by spaces. */
export type Line = { zh: string; py: string; vi: string };
export type Word = { zh: string; py: string; hv?: string; vi: string; ex?: Line; note?: string; group?: 'num' };
export type Lesson = {
  id: string; level?: 1 | 2 | 3 | 4; title: string; titlePy: string; titleVi: string; goal: string; scene: string;
  cast: Record<string, { name: string; v: 'm' | 'f' }>;
  dialogue: (Line & { who: string })[];
  words: Word[];
  /** Helper words of the dialogue and examples, explained but not taught. */
  extra?: Word[];
  grammar: { title: string; body: string[]; examples: Line[]; quiz: { q: string; vi?: string; options: string[]; answer: string; plain?: boolean }[] };
  order: { parts: string[]; end: string; vi: string; alt?: string[] }[];
  speak: Line[];
  write: { zh: string; hint: string }[];
};
/** A short text to read; the first option of each question is the right one. */
export type Reading = { id: string; title: string; titlePy: string; titleVi: string; after: number; v: 'm' | 'f'; lines: Line[]; quiz: { q: string; options: string[] }[]; extra?: Word[] };
/** A role play: they say something (`they`), or the learner finds the line for what they want to say (`say`; `no` = unsuitable ones). */
export type Turn = { they?: Line; want?: string; say?: Line; no?: { zh: string; py: string; why: string }[] };
export type Situation = { id: string; title: string; titlePy: string; titleVi: string; after: number; scene: string; who: string; v: 'm' | 'f'; turns: Turn[]; extra?: Word[] };
/** A short talk recorded at natural speed. */
export type Talk = { id: string; titleVi: string; after: number; cast: Record<string, { name: string; v: 'm' | 'f' }>; lines: (Line & { who: string })[]; quiz: { q: string; options: string[] }[]; extra?: Word[] };
export type Syl = { zh: string; py: string; tip?: string };
export type Block =
  | { type: 'text'; body: string[] }
  | { type: 'tones' | 'words'; items: Syl[] }
  | { type: 'table'; head: string[]; rows: string[][] }
  | { type: 'pairs'; pairs: [Syl, Syl][] }
  | { type: 'pairquiz'; n: number }
  | { type: 'tonequiz'; tones: number[]; n: number }
  | { type: 'tonelab'; items: string[] };
export type Sound = { id: string; title: string; sub: string; icon: string; blocks: Block[] };

const list = <T extends { id: string }>(m: Record<string, unknown>) =>
  (Object.values(m) as T[]).sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
export const lessons = list<Lesson>(import.meta.glob('../content/lessons/*.json', { eager: true, import: 'default' }));
export const sounds = list<Sound>(import.meta.glob('../content/sounds/*.json', { eager: true, import: 'default' }));
import tones from '../content/tones.json';
import docJson from '../content/more/doc.json';
import noiJson from '../content/more/noi.json';
import ngheJson from '../content/more/nghe.json';
export const readings = docJson as Reading[];
export const situations = noiJson as Situation[];
export const talks = (ngheJson as Talk[]).sort((a, b) => a.after - b.after);
/** Base syllable → its four characters, tone 1 to 4: "ma" → 妈麻马骂. */
export const toneSets: Record<string, string> = tones;

export const words: (Word & { lesson: string })[] = lessons.flatMap((l) => l.words.map((w) => ({ ...w, lesson: l.id })));
export const levels = [1, 2, 3, 4].map((n) => ({ n, lessons: lessons.filter((l) => (l.level ?? 1) === n) }));
/** The HSK level of a lesson number. */
export const levelOf = (lesson: number) => lessons.find((l) => +l.id === lesson)?.level ?? 1;
export const wordOf = (zh: string) => words.find((w) => w.zh === zh);

export const isHan = (c: string) => /[\u4e00-\u9fff]/.test(c);
export const hanOf = (s: string) => [...s].filter(isHan);

const MARKS: Record<string, [string, number]> = {};
for (const [base, row] of Object.entries({ a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' })) [...row].forEach((c, i) => (MARKS[c] = [base, i + 1]));
/** The tone of one pinyin syllable, 1–4, or 5 (neutral). */
export const toneOf = (syl: string) => { for (const c of syl) if (MARKS[c]) return MARKS[c][1]; return 5; };
/** "hǎo" → "hao". */
export const plainPy = (syl: string) => [...syl].map((c) => MARKS[c]?.[0] ?? c).join('');
const ACCENT = ['āáǎà', 'ēéěè', 'īíǐì', 'ōóǒò', 'ūúǔù', 'ǖǘǚǜ'];
/** Put a tone on a plain syllable: ("xie", 4) → "xiè" (on a or e, on the o of "ou", else on the last vowel). */
export function withTone(syl: string, tone: number): string {
  if (tone < 1 || tone > 4) return syl;
  const vowels = 'aeiouü';
  let at = [...syl].findIndex((c) => c === 'a' || c === 'e');
  if (at < 0) at = syl.indexOf('ou');
  if (at < 0) at = Math.max(...[...vowels].map((v) => syl.lastIndexOf(v)));
  if (at < 0) return syl;
  return syl.slice(0, at) + ACCENT[vowels.indexOf(syl[at])][tone - 1] + syl.slice(at + 1);
}

/** Lower case, no accents: how people type when they search. */
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
const known = new Map<string, string[]>();
/** The separate meanings of a word, each between spaces; worked out once, every question compares hundreds of words. */
const glosses = (s: string): string[] => { let g = known.get(s); if (!g) known.set(s, (g = s.replace(/\([^)]*\)/g, '').split(/[;,]/).map((x) => x.trim()).filter(Boolean).map((x) => ` ${x} `))); return g; };
/** Two words a learner cannot tell apart in a question: same sound, or one meaning inside the other (这儿, 这里). */
const SAME = ['突然 忽然', '景色 风景', '价格 价钱', '不但 不仅', '教师 老师', '全部 所有', '食品 食物', '家乡 老家', '因此 所以 于是', '整理 收拾', '可以 能够 能', '帮助 帮忙 帮', '不论 不管'].map((x) => x.split(' '));
export const confusable = (a: Word, b: Word) => SAME.some((g) => g.includes(a.zh) && g.includes(b.zh)) ||
  a.zh === b.zh || a.py === b.py || glosses(a.vi).some((x) => glosses(b.vi).some((y) => x.includes(y) || y.includes(x)));

export type Found = { words: ((Word & { lesson: string; score: number }))[]; lines: (Line & { lesson: string })[] };
const extras = lessons.flatMap((l) => (l.extra ?? []).map((w) => ({ ...w, lesson: l.id }))).filter((w, i, all) => !words.some((x) => x.zh === w.zh) && all.findIndex((x) => x.zh === w.zh) === i);
const index = [...words, ...extras].map((w) => ({ w, py: fold(w.py).replace(/ /g, ''), vi: fold(w.vi), hv: fold(w.hv ?? '') }));
/** The dictionary: characters, pinyin (with or without tones and spaces), Vietnamese or Hán Việt (with or without accents). */
export function search(text: string): Found {
  const raw = text.trim().toLowerCase(), q = fold(text), tight = q.replace(/ /g, '');
  if (!q) return { words: [], lines: [] };
  const zh = hanOf(raw).join('');
  const word = (s: string) => ` ${s.replace(/[^a-z0-9]+/g, ' ')} `.includes(` ${q} `);
  const found = index.map(({ w, py, vi, hv }) => {
    let score = 0;
    if (zh) score = w.zh === zh ? 9 : w.zh.includes(zh) ? 6 : zh.includes(w.zh) ? 4 : 0;
    else {
      if (word(vi)) score = glosses(w.vi).some((g) => fold(g) === q) ? 8 : 5;
      if (py === tight) score = Math.max(score, 7);
      else if (tight.length > 1 && py.startsWith(tight)) score = Math.max(score, 3);
      if (hv === q) score = Math.max(score, 6); else if (word(hv)) score = Math.max(score, 3);
      // what was typed with its accents beats the same letters without
      if (score && raw !== q && ` ${w.vi} ${w.hv ?? ''} ${w.py} ${w.py.replace(/ /g, '')} `.toLowerCase().includes(raw)) score += 5;
    }
    return { ...w, score };
  }).filter((w) => w.score).sort((a, b) => b.score - a.score || a.zh.length - b.zh.length).slice(0, 30);
  const key = zh || found[0]?.zh;
  const seen = new Set<string>();
  const lines = key ? lessons.flatMap((l) => [...l.dialogue, ...l.grammar.examples, ...l.words.flatMap((w) => (w.ex ? [w.ex] : []))].map((x) => ({ zh: x.zh, py: x.py, vi: x.vi, lesson: l.id }))).filter((x) => x.zh.includes(key) && !seen.has(x.zh) && seen.add(x.zh)).slice(0, 8) : [];
  return { words: found, lines };
}

/** Every line with its pinyin (for the speaking check). */
export const allLines: { zh: string; py: string }[] = [
  ...lessons.flatMap((l) => [...l.dialogue, ...l.grammar.examples, ...l.speak, ...l.words, ...l.words.flatMap((w) => (w.ex ? [w.ex] : []))]),
  ...readings.flatMap((r) => r.lines), ...talks.flatMap((t) => t.lines), ...situations.flatMap((s) => s.turns.flatMap((t) => (t.they ? [t.they] : [t.say!, ...t.no!]))),
  ...sounds.flatMap((s) => s.blocks.flatMap((b) => (b.type === 'tones' || b.type === 'words' ? b.items : b.type === 'pairs' ? b.pairs.flat() : []))),
];
/** Character → the plain syllables it has in the course: homophones the recognizer writes differently still count. */
const sylOf = new Map<string, Set<string>>();
for (const l of allLines) {
  const syl = l.py.split(' ');
  hanOf(l.zh).forEach((c, i) => { const s = sylOf.get(c) ?? new Set(); s.add(plainPy(syl[i] ?? '')); sylOf.set(c, s); });
}
for (const [base, chars] of Object.entries(toneSets)) for (const c of chars) sylOf.set(c, (sylOf.get(c) ?? new Set()).add(base));
const HOMOPHONES: Record<string, string> = { 她: 'ta', 它: 'ta', 哪: 'na', 那: 'na', 您: 'nin', 岚: 'lan', 蓝: 'lan', 南: 'nan', 明: 'ming', 名: 'ming', 元: 'yuan', 里: 'li' };
for (const [c, p] of Object.entries(HOMOPHONES)) sylOf.set(c, (sylOf.get(c) ?? new Set()).add(p));
const DIGITS = '零一二三四五六七八九';
/** "28" → "二十八" (recognizers like to write digits). */
export const digitsToHan = (s: string) =>
  s.replace(/\d+/g, (d) => {
    const n = Number(d);
    if (n > 99) return [...d].map((x) => DIGITS[+x]).join('');
    if (n < 10) return DIGITS[n];
    return (n >= 20 ? DIGITS[Math.floor(n / 10)] : '') + '十' + (n % 10 ? DIGITS[n % 10] : '');
  });
const same = (a: string, b: string) => a === b || [...(sylOf.get(a) ?? [])].some((p) => sylOf.get(b)?.has(p));

/** Which characters of `target` were heard, in order (longest common subsequence, homophones count). Tones are NOT checked. */
export function matchSpoken(target: string, heard: string): boolean[] {
  const a = hanOf(target);
  // 两 in front of a measure word is often written "2" → 二
  const b = hanOf(digitsToHan(heard)).map((c, i, all) => (c === '二' && a.includes('两') && !a.includes('二') && all[i + 1] !== '十' ? '两' : c));
  const n = a.length, m = b.length;
  const t = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = same(a[i], b[j]) ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const ok = new Array<boolean>(n).fill(false);
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (same(a[i], b[j])) (ok[i] = true), i++, j++;
    else if (t[i + 1][j] >= t[i][j + 1]) i++;
    else j++;
  }
  return ok;
}
/** The best of several transcripts. */
export const bestMatch = (target: string, alts: string[]) =>
  alts.map((heard) => ({ heard, ok: matchSpoken(target, heard) })).sort((x, y) => y.ok.filter(Boolean).length - x.ok.filter(Boolean).length)[0];
