/**
 * Brain Lab follows the child: each activity has its own step up or down from the child's level.
 * Two plays in a row nearly all right at the first try → one step harder; a play mostly missed →
 * one step easier at once. The child never sees it; the parent area says which ones moved.
 */
import { LEVELS } from '../content';
import { currentLevel } from './level';
import { getState, update } from './storage';

export const MAX_STEP = 2;
const levelIndex = () => Math.max(0, LEVELS.findIndex((l) => l.id === currentLevel().id));

/** Lowest and highest step allowed for an activity at this level (children who cannot read yet stay below Movers). */
const range = (lv: number, from: number): [number, number] => [Math.max(-MAX_STEP, Math.min(0, from - lv)), Math.min(MAX_STEP, (lv < 2 ? 2 : 4) - lv)];
const fit = (x: number, [lo, hi]: [number, number]) => Math.min(hi, Math.max(lo, x));

/** Steps from the child's level now (0 when the parent has changed the level since). */
export function labStep(id: string, from = 0): number {
  const lv = levelIndex();
  const r = getState().lab?.[id];
  return r?.lv === lv ? fit(r.step ?? 0, range(lv, from)) : 0;
}
/** The level (0–4) this activity's rounds are made for. */
export const labLevel = (id: string, from = 0): number => levelIndex() + labStep(id, from);

/** One round: right at the first try or not (kept for the parents). */
export function labRound(id: string, first: boolean): void {
  update((s) => {
    const r = ((s.lab ??= {})[id] ??= { right: 0, asked: 0 });
    // the last rounds count most: an old bad day fades away
    if (r.asked >= 30) (r.asked = Math.round(r.asked / 2)), (r.right = Math.round(r.right / 2));
    r.asked++;
    if (first) r.right++;
  });
}

/** A play is over: right at the first try / rounds asked. */
export function labPlayed(id: string, right: number, asked: number, from = 0): void {
  if (asked < 2) return; // nothing to judge (a hunt around the house)
  const lv = levelIndex();
  const [lo, hi] = range(lv, from);
  update((s) => {
    const r = ((s.lab ??= {})[id] ??= { right: 0, asked: 0 });
    if (r.lv !== lv) (r.lv = lv), (r.step = 0), (r.up = 0);
    let step = fit(r.step ?? 0, [lo, hi]);
    const share = right / asked;
    r.up = share >= 0.8 && asked - right <= 1 ? (r.up ?? 0) + 1 : 0;
    if (share <= 0.4) step--;
    else if (r.up >= 2) step++, (r.up = 0);
    r.step = fit(step, [lo, hi]);
  });
}
