/** Lesson content: zh/content/*.json. Pinyin is written one syllable per character, separated by spaces. */
export type Line = { zh: string; py: string; vi: string };
export type Word = { zh: string; py: string; hv?: string; vi: string; ex?: Line; note?: string; group?: 'num' };
export type Lesson = {
  id: string; title: string; titlePy: string; titleVi: string; goal: string; scene: string;
  cast: Record<string, { name: string; v: 'm' | 'f' }>;
  dialogue: (Line & { who: string })[];
  words: Word[];
  grammar: { title: string; body: string[]; examples: Line[]; quiz: { q: string; vi?: string; options: string[]; answer: string; plain?: boolean }[] };
  order: { parts: string[]; end: string; vi: string; alt?: string[] }[];
  speak: Line[];
  write: { zh: string; hint: string }[];
};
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
/** Base syllable → its four characters, tone 1 to 4: "ma" → 妈麻马骂. */
export const toneSets: Record<string, string> = tones;

export const words: (Word & { lesson: string })[] = lessons.flatMap((l) => l.words.map((w) => ({ ...w, lesson: l.id })));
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

/** Every line with its pinyin (for the speaking check). */
export const allLines: { zh: string; py: string }[] = [
  ...lessons.flatMap((l) => [...l.dialogue, ...l.grammar.examples, ...l.speak, ...l.words, ...l.words.flatMap((w) => (w.ex ? [w.ex] : []))]),
  ...sounds.flatMap((s) => s.blocks.flatMap((b) => (b.type === 'tones' || b.type === 'words' ? b.items : b.type === 'pairs' ? b.pairs.flat() : []))),
];
/** Character → the plain syllables it has in the course: homophones the recognizer writes differently still count. */
const readings = new Map<string, Set<string>>();
for (const l of allLines) {
  const syl = l.py.split(' ');
  hanOf(l.zh).forEach((c, i) => { const s = readings.get(c) ?? new Set(); s.add(plainPy(syl[i] ?? '')); readings.set(c, s); });
}
for (const [base, chars] of Object.entries(toneSets)) for (const c of chars) readings.set(c, (readings.get(c) ?? new Set()).add(base));
const HOMOPHONES: Record<string, string> = { 她: 'ta', 它: 'ta', 哪: 'na', 那: 'na', 您: 'nin', 岚: 'lan', 蓝: 'lan', 南: 'nan', 明: 'ming', 名: 'ming', 元: 'yuan', 里: 'li' };
for (const [c, p] of Object.entries(HOMOPHONES)) readings.set(c, (readings.get(c) ?? new Set()).add(p));
const DIGITS = '零一二三四五六七八九';
/** "28" → "二十八" (recognizers like to write digits). */
export const digitsToHan = (s: string) =>
  s.replace(/\d+/g, (d) => {
    const n = Number(d);
    if (n > 99) return [...d].map((x) => DIGITS[+x]).join('');
    if (n < 10) return DIGITS[n];
    return (n >= 20 ? DIGITS[Math.floor(n / 10)] : '') + '十' + (n % 10 ? DIGITS[n % 10] : '');
  });
const same = (a: string, b: string) => a === b || [...(readings.get(a) ?? [])].some((p) => readings.get(b)?.has(p));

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
