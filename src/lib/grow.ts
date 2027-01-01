/**
 * Growing sentences: the same little picture grows over several days, and so does what the child says.
 *   "a cat" → "a small cat" → "The small cat is sleeping." → "The small cat is sleeping on the bed."
 * One new piece at a time, a day or more apart. In Vietnamese the describing word comes after the
 * thing ("mèo nhỏ"), so putting "small" before "cat" is the habit this activity builds.
 */
import { LEVELS, topics } from '../content';
import { shuffle } from './dom';
import { getState, today, update } from './storage';

type Act = { say: string; icon: string };
export const ACTS = {
  sleeping: { say: 'sleeping', icon: '💤' },
  eating: { say: 'eating', icon: '🍎' },
  jumping: { say: 'jumping', icon: '⬆️' },
  running: { say: 'running', icon: '💨' },
  swimming: { say: 'swimming', icon: '🌊' },
  flying: { say: 'flying', icon: '☁️' },
  singing: { say: 'singing', icon: '🎵' },
  reading: { say: 'reading', icon: '📖' },
} satisfies Record<string, Act>;
export type ActId = keyof typeof ACTS;

/** pos: where the animal stands beside the place's picture. */
export const PLACES = {
  bed: { say: 'on the bed', icon: '🛏️', pos: 'on' },
  sofa: { say: 'on the sofa', icon: '🛋️', pos: 'on' },
  tree: { say: 'under the tree', icon: '🌳', pos: 'under' },
  boat: { say: 'under the boat', icon: '⛵', pos: 'under' },
  rain: { say: 'in the rain', icon: '🌧️', pos: 'under' },
  garden: { say: 'in the garden', icon: '🌷', pos: 'in' },
  snow: { say: 'in the snow', icon: '⛄', pos: 'in' },
  beach: { say: 'at the beach', icon: '🏖️', pos: 'in' },
} as const;
export type PlaceId = keyof typeof PLACES;

export type Adj = 'big' | 'small' | 'green' | 'blue' | 'orange' | 'pink';
/** What a picture shows; `dye` = the animal in another colour (only in the pictures that are not the answer). */
export type Look = { id: string; n: string; e: string; adj: Adj; act: ActId; place: PlaceId; dye?: boolean };

const g = (n: string, e: string, adj: Adj, act: ActId, place: PlaceId): Look => ({ id: n, n, e, adj, act, place });
export const GROWS: Look[] = [
  g('cat', '🐱', 'small', 'sleeping', 'bed'),
  g('dog', '🐶', 'big', 'running', 'beach'),
  g('frog', '🐸', 'green', 'jumping', 'garden'),
  g('pig', '🐷', 'pink', 'eating', 'tree'),
  g('bird', '🐦', 'blue', 'singing', 'garden'),
  g('fish', '🐟', 'small', 'swimming', 'boat'),
  g('duck', '🦆', 'small', 'swimming', 'rain'),
  g('rabbit', '🐰', 'small', 'jumping', 'snow'),
  g('bear', '🐻', 'big', 'sleeping', 'snow'),
  g('monkey', '🐵', 'small', 'jumping', 'bed'),
  g('elephant', '🐘', 'big', 'eating', 'tree'),
  g('lion', '🦁', 'big', 'running', 'rain'),
  g('tiger', '🐯', 'orange', 'sleeping', 'tree'),
  g('mouse', '🐭', 'small', 'reading', 'sofa'),
  g('snake', '🐍', 'green', 'sleeping', 'garden'),
  g('crab', '🦀', 'orange', 'running', 'beach'),
  g('baby', '👶', 'small', 'sleeping', 'sofa'),
  g('bee', '🐝', 'small', 'flying', 'rain'),
  g('butterfly', '🦋', 'blue', 'flying', 'garden'),
  g('whale', '🐳', 'blue', 'singing', 'rain'),
  g('panda', '🐼', 'big', 'eating', 'sofa'),
  g('penguin', '🐧', 'small', 'running', 'snow'),
  g('fox', '🦊', 'orange', 'reading', 'tree'),
  g('robot', '🤖', 'big', 'reading', 'bed'),
  g('dinosaur', '🦖', 'green', 'running', 'snow'),
];

const art = (next: string) => (/^[aeiou]/i.test(next) ? 'An' : 'A');
/** The sentence at each length: 1 the thing, 2 + what it is like, 3 + what it is doing, 4 + where. */
export function growLine(x: Look, size: number): string {
  if (size <= 1) return `${art(x.n)} ${x.n}.`;
  if (size === 2) return `${art(x.adj)} ${x.adj} ${x.n}.`;
  return `The ${x.adj} ${x.n} is ${ACTS[x.act].say}${size >= 4 ? ` ${PLACES[x.place].say}` : ''}.`;
}

/** How long sentences get: two words at 3–4 years, what it does at 4–5, where from Starters up. */
export const longest = (levelId: string) => (levelId === 'L0' ? 2 : levelId === 'L1' ? 3 : 4);
/** Days until a sentence comes back, by the size just done; at full length it comes back later and later. */
const WAIT: Record<number, number> = { 2: 1, 3: 2 };
const FULL_WAIT = [7, 21, 60];
export const PER_PLAY = 3;

const plus = (date: string, n: number) => {
  const [y, m, d] = date.split('-').map(Number);
  const x = new Date(y, m - 1, d + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

/** The animals of the units this child has done; on the first days the easiest ones. */
function known(): Look[] {
  const s = getState();
  const words = new Set(topics.filter((t) => s.topics[t.id]?.completed).flatMap((t) => t.words.map((w) => w.text.toLowerCase())));
  const mine = GROWS.filter((x) => words.has(x.n) || s.grow?.[x.id]);
  return [...mine, ...GROWS.slice(0, 6).filter((x) => !mine.includes(x))];
}

/** Today's sentences: those due to grow or come back first, then new ones, then any (the child may always play). */
export function pickGrows(levelId: string): { look: Look; size: number }[] {
  const s = getState().grow ?? {};
  const top = longest(levelId);
  const list = known();
  const size = (x: Look) => Math.min(top, s[x.id]?.size ?? 2);
  const due = list.filter((x) => s[x.id] && s[x.id].due <= today()).sort((a, b) => s[a.id].due.localeCompare(s[b.id].due));
  const fresh = list.filter((x) => !s[x.id]);
  const rest = shuffle(list.filter((x) => s[x.id] && s[x.id].due > today()));
  return [...due, ...fresh, ...rest].slice(0, PER_PLAY).map((look) => ({ look, size: size(look) }));
}

/** A sentence was played to the end. Played again before its day, it does not grow faster. */
export function grew(look: Look, size: number, levelId: string): void {
  update((s) => {
    const was = s.grow?.[look.id];
    if (was && was.due > today()) return;
    const top = longest(levelId);
    const full = size >= top ? (was?.full ?? 0) + 1 : 0;
    s.grow = {
      ...(s.grow ?? {}),
      [look.id]: size >= top ? { size: top, due: plus(today(), FULL_WAIT[Math.min(full, FULL_WAIT.length) - 1]), full } : { size: size + 1, due: plus(today(), WAIT[size] ?? 2) },
    };
  });
}

/** Is it time for growing sentences in Today? After three lessons, every third day. */
export function growDay(): boolean {
  const s = getState();
  if (Object.values(s.topics).reduce((n, t) => n + t.completed, 0) < 3) return false;
  const last = s.gameLast?.grow;
  return !last || plus(last, 3) <= today();
}

const other = <T>(list: readonly T[], not: T): T => shuffle(list.filter((x) => x !== not))[0];
/**
 * Two other pictures, each different in one thing only, so the child has to listen to every word:
 * another size or colour, another thing it does, another place — or another animal.
 */
export function decoys(x: Look, size: number, pool: Look[] = GROWS): Look[] {
  const like: Look = x.adj === 'big' ? { ...x, adj: 'small' } : x.adj === 'small' ? { ...x, adj: 'big' } : { ...x, dye: true };
  const animal = other(pool, x);
  const who: Look = { ...x, n: animal.n, e: animal.e };
  // (an animal under water or in the air does not go with every place: the swap stays drawable)
  const does: Look = { ...x, act: other(['sleeping', 'eating', 'running', 'reading'] as ActId[], x.act) };
  const where: Look = { ...x, place: other((['bed', 'tree', 'snow', 'beach'] as PlaceId[]).filter((p) => PLACES[p].icon !== PLACES[x.place].icon), x.place) };
  return size <= 2 ? [like, who] : size === 3 ? [like, does] : [where, shuffle([like, does])[0]];
}

/** The pieces to put in order, as the sentence says them. */
export function pieces(x: Look, size: number): { kind: 'adj' | 'n' | 'act' | 'place'; say: string }[] {
  return [
    { kind: 'adj' as const, say: x.adj },
    { kind: 'n' as const, say: x.n },
    { kind: 'act' as const, say: ACTS[x.act].say },
    { kind: 'place' as const, say: PLACES[x.place].say },
  ].slice(0, Math.max(2, size));
}

/** Every line of the activity (scripts/voice-code-lines.mjs). */
export function growLines(): string[] {
  const top = Math.max(...LEVELS.map((l) => longest(l.id)));
  return GROWS.flatMap((x) => [...Array.from({ length: top }, (_, i) => growLine(x, i + 1)), ...pieces(x, top).map((p) => p.say)]);
}
