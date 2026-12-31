/** Progress, kept only on this device, under its own key (never Bix English's). */
const KEY = 'tiengtrung.v1';
export type Card = { box: number; due: string };
export type State = {
  done: Record<string, number>;
  cards: Record<string, Card>;
  days: Record<string, number>;
  settings: { rate: number; pinyin: boolean; vi: boolean; write: boolean };
};
const fresh = (): State => ({ done: {}, cards: {}, days: {}, settings: { rate: 1, pinyin: true, vi: true, write: true } });
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
/** Damaged or foreign data never breaks the app: keep only what has the right shape. */
export function sanitize(raw: unknown): State {
  const s = fresh(), r = obj(raw), set = obj(r.settings);
  for (const [k, v] of Object.entries(obj(r.done))) if (typeof v === 'number') s.done[k] = v;
  for (const [k, v] of Object.entries(obj(r.days))) if (typeof v === 'number') s.days[k] = v;
  for (const [k, v] of Object.entries(obj(r.cards))) { const c = obj(v); if (Number.isInteger(c.box) && /^\d{4}-\d\d-\d\d$/.test(String(c.due))) s.cards[k] = { box: Math.min(BOXES.length, Math.max(1, c.box as number)), due: c.due as string }; }
  if (typeof set.rate === 'number' && set.rate >= 0.5 && set.rate <= 1.2) s.settings.rate = set.rate;
  for (const k of ['pinyin', 'vi', 'write'] as const) if (typeof set[k] === 'boolean') s.settings[k] = set[k] as boolean;
  return s;
}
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
export const grade = (zh: string, right: boolean) =>
  save((s) => { const box = right ? Math.min(BOXES.length, (s.cards[zh]?.box ?? 0) + 1) : 1; s.cards[zh] = { box, due: addDays(BOXES[box - 1]) }; });
export const learn = (list: string[]) => save((s) => list.forEach((zh) => (s.cards[zh] ??= { box: 1, due: addDays(1) })));
/** Words known before the course: spread over the coming weeks, so they never come back all at once. */
export const known = (lessonIds: string[], list: string[]) => save((s) => {
  for (const id of lessonIds) s.done[`bai-${id}`] ??= 1;
  list.filter((zh) => !s.cards[zh]).forEach((zh, i) => (s.cards[zh] = { box: 4, due: addDays(3 + Math.floor(i / 12)) }));
});
export const finish = (id: string) => save((s) => { s.done[id] = (s.done[id] ?? 0) + 1; s.days[dayKey()] = (s.days[dayKey()] ?? 0) + 1; });
