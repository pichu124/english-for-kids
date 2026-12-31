/** Progress, kept only on this device, under its own key (never Bix English's). */
const KEY = 'tiengtrung.v1';
export type Card = { box: number; due: string };
export type Theme = 'auto' | 'light' | 'dark';
export type State = {
  done: Record<string, number>;
  cards: Record<string, Card>;
  days: Record<string, number>;
  /** Words missed: +2 for a miss, -1 for a right answer; from HARD on a word counts as often forgotten. */
  slips: Record<string, number>;
  settings: { rate: number; pinyin: boolean; vi: boolean; write: boolean; theme: Theme };
};
const fresh = (): State => ({ done: {}, cards: {}, days: {}, slips: {}, settings: { rate: 1, pinyin: true, vi: true, write: true, theme: 'auto' } });
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
/** Damaged or foreign data never breaks the app: keep only what has the right shape. */
export function sanitize(raw: unknown): State {
  const s = fresh(), r = obj(raw), set = obj(r.settings);
  for (const [k, v] of Object.entries(obj(r.done))) if (typeof v === 'number') s.done[k] = v;
  for (const [k, v] of Object.entries(obj(r.days))) if (typeof v === 'number') s.days[k] = v;
  for (const [k, v] of Object.entries(obj(r.slips))) if (typeof v === 'number' && v > 0) s.slips[k] = Math.min(MOST, v);
  for (const [k, v] of Object.entries(obj(r.cards))) { const c = obj(v); if (Number.isInteger(c.box) && /^\d{4}-\d\d-\d\d$/.test(String(c.due))) s.cards[k] = { box: Math.min(BOXES.length, Math.max(1, c.box as number)), due: c.due as string }; }
  if (typeof set.rate === 'number' && set.rate >= 0.5 && set.rate <= 1.2) s.settings.rate = set.rate;
  if (set.theme === 'light' || set.theme === 'dark') s.settings.theme = set.theme;
  for (const k of ['pinyin', 'vi', 'write'] as const) if (typeof set[k] === 'boolean') s.settings[k] = set[k] as boolean;
  return s;
}
const HARD = 3, MOST = 6;
/** Days until the next review, by box. */
export const BOXES = [1, 2, 4, 7, 14, 30, 60];
let state: State | null = null;
export function get(): State {
  if (state) return state;
  try { state = sanitize(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { state = fresh(); }
  return state;
}
export function save(fn: (s: State) => void): void {
  fn(get());
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private window: this visit only */ }
}
export function reset(): void { state = fresh(); try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (n: number, d = new Date()) => dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
export const due = (): string[] => Object.entries(get().cards).filter(([, c]) => c.due <= dayKey()).sort((a, b) => a[1].due.localeCompare(b[1].due)).map(([k]) => k);
/** A word answered in a review: right at the first try → longer pause, else back to tomorrow. */
export const grade = (zh: string, right: boolean) => {
  note(zh, right);
  save((s) => { const box = right ? Math.min(BOXES.length, (s.cards[zh]?.box ?? 0) + 1) : 1; s.cards[zh] = { box, due: addDays(BOXES[box - 1]) }; });
};
/** Remember a miss (or a right answer) without touching the review dates. */
export const note = (zh: string, right: boolean) => save((s) => { const n = Math.min(MOST, (s.slips[zh] ?? 0) + (right ? -1 : 2)); if (n > 0) s.slips[zh] = n; else delete s.slips[zh]; });
/** Words often forgotten, the worst first. */
export const hard = (): string[] => Object.entries(get().slips).filter(([, n]) => n >= HARD).sort((a, b) => b[1] - a[1]).map(([k]) => k);
export const learn = (list: string[]) => save((s) => list.forEach((zh) => (s.cards[zh] ??= { box: 1, due: addDays(1) })));
/** Words known before the course: spread over the coming weeks, so they never come back all at once. */
export const known = (lessonIds: string[], list: string[]) => save((s) => {
  for (const id of lessonIds) s.done[`bai-${id}`] ??= 1;
  list.filter((zh) => !s.cards[zh]).forEach((zh, i) => (s.cards[zh] = { box: 4, due: addDays(3 + Math.floor(i / 12)) }));
});
export const finish = (id: string) => save((s) => { s.done[id] = (s.done[id] ?? 0) + 1; s.days[dayKey()] = (s.days[dayKey()] ?? 0) + 1; });

// ---- moving to another device: a small file the learner keeps; nothing is sent anywhere
const APP = 'tieng-trung-moi-ngay';
export const backup = (): string => JSON.stringify({ app: APP, version: 1, savedAt: new Date().toISOString(), state: get() });
/** Adds the progress of a file to this device: the further one wins, nothing is lost. Returns how many lessons and words are here now, or null for a foreign file. */
export function restore(text: string): { lessons: number; words: number } | null {
  let raw: Record<string, unknown>;
  try { raw = obj(JSON.parse(text)); } catch { return null; }
  if (raw.app !== APP || !raw.state) return null;
  const from = sanitize(raw.state);
  save((s) => {
    for (const k of ['done', 'days'] as const) for (const [id, n] of Object.entries(from[k])) s[k][id] = Math.max(s[k][id] ?? 0, n);
    for (const [zh, n] of Object.entries(from.slips)) s.slips[zh] = Math.max(s.slips[zh] ?? 0, n);
    for (const [zh, c] of Object.entries(from.cards)) { const mine = s.cards[zh]; if (!mine || c.box > mine.box || (c.box === mine.box && c.due > mine.due)) s.cards[zh] = c; }
  });
  return { lessons: Object.keys(get().done).filter((k) => k.startsWith('bai-')).length, words: Object.keys(get().cards).length };
}
