/** Counts minutes of kid-facing use per day and enforces the parent's daily limit. */
import { dayLog, getState, save, today } from './storage';

const TICK_S = 5;
let counting = false;

/**
 * Counts time on the child's screens. `onTick` runs after each count (with the seconds left today,
 * Infinity without a limit), so the app can warn near the end and stop free play at the limit
 * (screens otherwise only check the limit when they open).
 */
export function startUsageClock(isKidScreen: () => boolean, onTick?: (secondsLeft: number) => void): void {
  setInterval(() => {
    if (!counting || document.visibilityState !== 'visible' || !isKidScreen()) return;
    dayLog().seconds += TICK_S;
    save();
    onTick?.(secondsLeft());
  }, TICK_S * 1000);
}

/** Seconds of play left today (Infinity when there is no daily limit). */
export function secondsLeft(): number {
  const s = getState();
  const limit = s.settings.dailyLimitMin;
  if (!limit) return Infinity;
  return (limit + (s.bonus[today()] ?? 0)) * 60 - (s.days[today()]?.seconds ?? 0);
}

/** Only count once the child has actually started (tapped Play). */
export function setCounting(on: boolean): void {
  counting = on;
}

export function minutesToday(): number {
  return Math.floor((getState().days[today()]?.seconds ?? 0) / 60);
}

export function limitReached(): boolean {
  return secondsLeft() <= 0;
}
