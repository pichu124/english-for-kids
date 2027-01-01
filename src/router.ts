/** Minimal screen switcher with per-screen cleanup. */
import { cancelListening } from './lib/listen';
import { stopSpeaking } from './lib/tts';

export type ScreenName = 'start' | 'home' | 'lesson' | 'world' | 'parent' | 'rest' | 'book' | 'wardrobe' | 'garden' | 'stories' | 'story' | 'games' | 'certificate' | 'abc' | 'today' | 'report' | 'test' | 'phonics' | 'talk' | 'worksheet' | 'welcome' | 'inapp' | 'legal' | 'circle' | 'placement' | 'lab' | 'sleep' | 'make' | 'magic' | 'dub';

export type Ctx = {
  /** False once the user has left this screen — stop async sequences. */
  alive(): boolean;
  onCleanup(fn: () => void): void;
  go(name: ScreenName, params?: Record<string, string>): void;
  params: Record<string, string>;
};

export type ScreenFn = (ctx: Ctx) => HTMLElement;

const registry = new Map<ScreenName, ScreenFn>();
let current: { name: ScreenName; params: Record<string, string>; cleanups: (() => void)[]; alive: boolean } | null = null;
let root: HTMLElement;
const listeners: ((name: ScreenName, params: Record<string, string>) => void)[] = [];

export function register(name: ScreenName, fn: ScreenFn): void {
  registry.set(name, fn);
}

export function mount(el: HTMLElement): void {
  root = el;
}

export function currentScreen(): ScreenName | null {
  return current?.name ?? null;
}

export function onNavigate(fn: (name: ScreenName, params: Record<string, string>) => void): void {
  listeners.push(fn);
}

export function go(name: ScreenName, params: Record<string, string> = {}): void {
  if (current) {
    current.alive = false;
    for (const fn of current.cleanups) {
      try {
        fn();
      } catch (e) {
        console.error(e);
      }
    }
  }
  stopSpeaking();
  cancelListening();
  const state = { name, params, cleanups: [] as (() => void)[], alive: true };
  current = state;
  const ctx: Ctx = {
    alive: () => state.alive,
    onCleanup: (fn) => state.cleanups.push(fn),
    go,
    params,
  };
  const fn = registry.get(name);
  if (!fn) throw new Error(`No screen ${name}`);
  let el: HTMLElement;
  try {
    el = fn(ctx);
  } catch (e) {
    // A screen must never leave the child (or parent) on a blank page.
    console.error(e);
    if (name !== 'home' && name !== 'start' && name !== 'parent') return go('home');
    el = fallbackScreen(name);
  }
  el.classList.add('screen', `screen-${name}`);
  root.replaceChildren(el);
  window.scrollTo(0, 0);
  // Android back button: screens other than home get a history entry, so "back"
  // returns to the home map instead of closing the app.
  // Home has one too: a child pressing back twice by mistake stays in the app (see popstate).
  if (name !== 'start' && name !== 'welcome' && name !== 'inapp' && !history.state?.bix) {
    try {
      history.pushState({ bix: 1 }, '');
    } catch {
      /* ignore */
    }
  }
  listeners.forEach((l) => l(name, params));
}

// The second tap of a double tap must not press what the new screen shows in the same place (▶ Play → an island).
let changedAt = 0;
onNavigate(() => (changedAt = Date.now()));
document.addEventListener(
  'click',
  (e) => {
    if (e.detail < 2 || Date.now() - changedAt > 450) return;
    e.stopPropagation();
    e.preventDefault();
  },
  true,
);

window.addEventListener('popstate', () => {
  if (current?.name === 'home') {
    // a second back within two seconds leaves the app; later, back is caught again
    setTimeout(() => current?.name === 'home' && !history.state?.bix && history.pushState({ bix: 1 }, ''), 2000);
    return;
  }
  // (the parents' first-run welcome stays put: it must end on the Play screen, which starts the day)
  if (!current || current.name === 'start' || current.name === 'welcome' || current.name === 'inapp') return;
  // pages opened from the parent area go back there (without the maths question again)
  if (current.name === 'report' || current.name === 'worksheet' || (current.name === 'legal' && current.params.from === 'parent')) return go('parent', { back: current.name });
  if (current.name === 'certificate' && current.params.from === 'parent') return go('parent', { back: 'certificate' });
  if (current.name === 'legal') return go(current.params.from === 'welcome' ? 'welcome' : 'start');
  go('home');
});

/** Shown only if a screen fails to draw (e.g. damaged saved data): a way to the parent area. */
function fallbackScreen(name: ScreenName): HTMLElement {
  const main = document.createElement('main');
  main.className = 'fallback';
  const p = document.createElement('p');
  p.textContent = 'Xin lỗi, màn hình này đang gặp lỗi. Bố mẹ có thể mở khu bố mẹ để khôi phục bản sao lưu hoặc xoá tiến độ.';
  const btn = document.createElement('button');
  btn.className = 'btn btn-good';
  btn.textContent = name === 'parent' ? '🔄 Tải lại' : '🔒 Khu bố mẹ';
  btn.onclick = () => (name === 'parent' ? location.reload() : go('parent'));
  main.append(p, btn);
  return main;
}
