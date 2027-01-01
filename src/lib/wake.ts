/**
 * Keep the screen on while Bix is teaching (a chant, a story, a long line: nobody touches the
 * tablet for a minute). Let go after three minutes without a touch, so a forgotten tablet still
 * goes dark. Nothing happens where the browser has no Wake Lock.
 */
type Lock = { release(): Promise<void> };
const IDLE_MS = 3 * 60_000;
let lock: Lock | null = null;
let asking = false;
let lastTouch = Date.now();

/** When the screen was last touched (used by the daily limit too: never cut a child off mid-drag). */
export const sinceTouch = () => Date.now() - lastTouch;

async function hold(): Promise<void> {
  const wl = (navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<Lock & EventTarget> } }).wakeLock;
  if (!wl || lock || asking || document.hidden) return;
  asking = true;
  try {
    const l = await wl.request('screen');
    lock = l;
    l.addEventListener('release', () => lock === l && (lock = null)); // the browser lets go when hidden
  } catch {
    /* low battery, not allowed: the screen simply goes dark as usual */
  }
  asking = false;
}
function letGo(): void {
  const l = lock;
  lock = null;
  void l?.release().catch(() => undefined);
}

/** `teaching()`: is the child on a screen where Bix talks for a while? `always()`: keep it on without a touch (Bedtime, which ends by itself). */
export function startWakeLock(teaching: () => boolean, always: () => boolean = () => false): void {
  const touch = () => (lastTouch = Date.now());
  for (const e of ['pointerdown', 'pointermove', 'keydown']) document.addEventListener(e, touch, { passive: true, capture: true });
  setInterval(() => (!document.hidden && (always() || (teaching() && sinceTouch() < IDLE_MS)) ? void hold() : letGo()), 4000);
}
