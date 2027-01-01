/**
 * ✨ Magic Words: what the child says appears in the picture.
 *   "a cat" → a cat; "a big blue fish" → a big blue fish in the water; "the cat is sleeping on the bed".
 * The more the child says, the closer the picture is to what they have in mind: a reason for longer sentences.
 * Everything is understood on the device by a small list of words, in any order ("cat black" works, and
 * Bix says it back the English way: "A black cat!").
 */
import { shuffle } from './dom';
import { levenshtein, normalize, soundKey } from './match';
import { getState, today, update } from './storage';

export type Zone = 'sky' | 'land' | 'water';
export type Size = 'big' | 'small';
export const HUES = ['red', 'blue', 'green', 'yellow', 'orange', 'pink', 'purple', 'black', 'white', 'brown'] as const;
export type Hue = (typeof HUES)[number];
export const RELS = { on: 'on', under: 'under', in: 'in', next: 'next to' } as const;
export type Rel = keyof typeof RELS;

/** k: how tall it is drawn, in hundredths of the picture's height. */
type Thing = { id: string; e: string; zone: Zone; k: number; live?: boolean; also?: string[] };
const t = (id: string, e: string, zone: Zone, k: number, live = false, also: string[] = []): Thing => ({ id, e, zone, k, live, also });
export const THINGS: Thing[] = [
  t('cat', '🐱', 'land', 17, true, ['kitty', 'kitten', 'kitty cat']),
  t('dog', '🐶', 'land', 17, true, ['doggy', 'doggie', 'puppy']),
  t('frog', '🐸', 'land', 14, true),
  t('pig', '🐷', 'land', 17, true, ['piggy']),
  t('rabbit', '🐰', 'land', 16, true, ['bunny']),
  t('bear', '🐻', 'land', 21, true, ['teddy bear', 'teddy']),
  t('monkey', '🐵', 'land', 17, true),
  t('elephant', '🐘', 'land', 27, true),
  t('lion', '🦁', 'land', 21, true),
  t('dinosaur', '🦖', 'land', 29, true, ['dino', 't rex']),
  t('robot', '🤖', 'land', 20, true),
  t('bird', '🐦', 'sky', 13, true, ['birdie']),
  t('butterfly', '🦋', 'sky', 12, true),
  t('fish', '🐟', 'water', 13, true, ['fishes', 'fishy']),
  t('duck', '🦆', 'water', 14, true, ['ducky']),
  t('whale', '🐳', 'water', 21, true),
  t('ball', '⚽', 'land', 12, false, ['football']),
  t('car', '🚗', 'land', 20),
  t('tree', '🌳', 'land', 34),
  t('flower', '🌷', 'land', 14),
  t('house', '🏠', 'land', 34, false, ['home']),
  t('bed', '🛏️', 'land', 25),
  t('boat', '⛵', 'water', 24, false, ['ship']),
  t('apple', '🍎', 'land', 11),
  t('balloon', '🎈', 'sky', 18),
  t('star', '⭐', 'sky', 13),
  t('sun', '☀️', 'sky', 20),
  t('moon', '🌙', 'sky', 17),
];
export const thing = (id: string) => THINGS.find((x) => x.id === id);

export const DOES = {
  sleeping: { icon: '💤', also: ['sleep', 'sleeps', 'asleep'] },
  eating: { icon: '🍎', also: ['eat', 'eats'] },
  jumping: { icon: '⬆️', also: ['jump', 'jumps', 'hopping'] },
  running: { icon: '💨', also: ['run', 'runs'] },
  dancing: { icon: '🎶', also: ['dance', 'dances'] },
  singing: { icon: '🎵', also: ['sing', 'sings'] },
  reading: { icon: '📖', also: ['read', 'reads'] },
  swimming: { icon: '🌊', also: ['swim', 'swims'] },
  flying: { icon: '☁️', also: ['fly', 'flies'] },
} as const;
export type Does = keyof typeof DOES;
export const SKIES = {
  rain: { icon: '🌧️', say: "It's raining!", words: ['rain', 'raining', 'rainy'] },
  snow: { icon: '❄️', say: "It's snowing!", words: ['snow', 'snowing', 'snowy'] },
  night: { icon: '🌙', say: "It's night!", words: ['night', 'dark'] },
  sunny: { icon: '☀️', say: "It's sunny!", words: ['sunny', 'day', 'morning'] },
} as const;
export type Sky = keyof typeof SKIES;
/** What other things can be beside, and how Bix offers it. */
export const SPOTS: { rel: Rel; at: string }[] = [
  { rel: 'on', at: 'bed' },
  { rel: 'under', at: 'tree' },
  { rel: 'in', at: 'car' },
  { rel: 'in', at: 'boat' },
  { rel: 'on', at: 'house' },
  { rel: 'next', at: 'flower' },
];

export type Item = { n: number; t: string; size?: Size; hue?: Hue; act?: Does; rel?: Rel; at?: number };
export type Scene = { items: Item[]; sky?: Sky; /** the thing talked about last: "it" */ it?: number };
export type Wish = { t?: string; n?: number; fresh?: boolean; size?: Size; hue?: Hue; act?: Does; rel?: Rel; at?: string; sky?: Sky };
export const MAX_ITEMS = 10;

// ------------------------------------------------------------------ understanding

const NUMBERS: Record<string, number> = { two: 2, to: 0, too: 0, three: 3, four: 4, five: 5, '2': 2, '3': 3, '4': 4, '5': 5 };
const SIZES: Record<string, Size> = { big: 'big', large: 'big', huge: 'big', tall: 'big', small: 'small', little: 'small', tiny: 'small' };
const COLOURS: Record<string, Hue> = { ...(Object.fromEntries(HUES.map((x) => [x, x])) as Record<Hue, Hue>), violet: 'purple', read: 'red' };
const STOP = new Set('a an the is are it this that and i see want can you there have please like big my me he she they we am on in under next to at of with look one another do does no yes hello hi'.split(' '));
const plural = (x: string) => (x === 'fish' ? 'fish' : /s$/.test(x) ? x : /y$/.test(x) && !/[aeiou]y$/.test(x) ? `${x.slice(0, -1)}ies` : `${x}s`);
const NAMES = new Map<string, string>();
for (const x of THINGS) for (const w of [x.id, ...(x.also ?? [])]) NAMES.set(w, x.id), NAMES.set(plural(w), x.id);
const ACTIONS = new Map<string, Does>();
for (const [k, v] of Object.entries(DOES)) for (const w of [k, ...v.also]) ACTIONS.set(w, k as Does);
const WEATHER = new Map<string, Sky>();
for (const [k, v] of Object.entries(SKIES)) for (const w of v.words) WEATHER.set(w, k as Sky);
const known = (w: string) => STOP.has(w) || NAMES.has(w) || ACTIONS.has(w) || WEATHER.has(w) || w in SIZES || w in COLOURS || w in NUMBERS;

/** A word nobody knows that is nearly one of ours ("wabbit", "elefant"): the closest thing, or nothing. */
function nearly(w: string): string | undefined {
  if (w.length < 3 || known(w)) return undefined;
  let best: string | undefined;
  let far = 9;
  for (const [name, id] of NAMES) {
    const d = levenshtein(w, name);
    const near = (name.length >= 4 && d <= (name.length >= 7 ? 3 : 1)) || (soundKey(w).length >= 2 && soundKey(w) === soundKey(name) && d <= 2);
    if (near && d < far) [best, far] = [id, d];
  }
  return best;
}

function read(alt: string, loose: boolean): { wish: Wish; score: number } | null {
  const ws = normalize(alt).split(' ').filter(Boolean);
  const wish: Wish = {};
  let score = 0;
  let rel: Rel | undefined;
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i];
    const two = `${w} ${ws[i + 1] ?? ''}`;
    if (two === 'next to') {
      rel = 'next';
      i++;
      continue;
    }
    if (w === 'on' || w === 'under' || w === 'in' || w === 'inside') {
      rel = w === 'inside' ? 'in' : w;
      continue;
    }
    let id = NAMES.get(two);
    if (id) i++;
    id ??= NAMES.get(w) ?? (loose ? nearly(w) : undefined);
    if (id) {
      if (rel && !wish.at) [wish.at, wish.rel, score] = [id, rel, score + 2];
      else if (!wish.t) [wish.t, score] = [id, score + 3];
      continue;
    }
    // "I can read a book" is not a red book: "read" is a colour only right before a thing
    const colour = w === 'read' && !NAMES.has(ws[i + 1] ?? '') ? undefined : COLOURS[w];
    if (colour && !rel) [wish.hue, score] = [colour, score + 1];
    else if (SIZES[w] && !rel) [wish.size, score] = [SIZES[w], score + 1];
    else if (ACTIONS.has(w)) [wish.act, score] = [ACTIONS.get(w), score + 2];
    else if (WEATHER.has(w)) [wish.sky, score] = [WEATHER.get(w), score + 2];
    else if (NUMBERS[w] && !rel) wish.n = NUMBERS[w];
    else if ((w === 'a' || w === 'an' || w === 'another') && !rel && !wish.t) wish.fresh = true;
  }
  if (wish.n) wish.fresh = true;
  return score ? { wish, score } : null;
}

/** The fullest thing any alternative says; words that only sound alike count when nothing else was understood. */
export function understand(alternatives: readonly string[]): Wish | null {
  for (const loose of [false, true]) {
    const all = alternatives.map((a, i) => ({ r: read(a, loose), i })).filter((x) => x.r);
    if (all.length) return all.reduce((a, b) => (b.r!.score - b.i * 0.1 > a.r!.score - a.i * 0.1 ? b : a)).r!.wish;
  }
  return null;
}

// ------------------------------------------------------------------ the picture

const art = (next: string) => (/^[aeiou]/i.test(next) ? 'An' : 'A');
/** There is only one of these: "the sun". */
const SKY_ONE = new Set(['sun', 'moon']);
const COUNT = ['', '', 'Two', 'Three', 'Four', 'Five'];
/** "A big blue cat!" (a big red ball: "A red ball! It's big!", so there are fewer lines to record) */
export function nameLine(x: Pick<Item, 't' | 'size' | 'hue'>): string {
  if (x.size && x.hue && !thing(x.t)?.live) return `${art(x.hue)} ${x.hue} ${x.t}! It's ${x.size}!`;
  if (SKY_ONE.has(x.t) && !x.size && !x.hue) return `The ${x.t}!`;
  const words = [x.size, x.hue, x.t].filter(Boolean) as string[];
  return `${art(words[0])} ${words.join(' ')}!`;
}
export const actLine = (x: Pick<Item, 't' | 'act'>) => `The ${x.t} is ${x.act}!`;
export const spotLine = (rel: Rel, at: string) => `It's ${RELS[rel]} the ${at}!`;

/** A chain "on the bed on the car…" must not come back to the thing itself. */
const leadsTo = (items: Item[], from: Item | undefined, n: number): boolean => {
  for (let x = from, i = 0; x && i < MAX_ITEMS + 1; i++) {
    if (x.n === n) return true;
    x = items.find((y) => y.n === x!.at);
  }
  return false;
};

/**
 * The picture after a wish, and what Bix says about it (null: there is nothing to do it to).
 * `asked`: Bix has just asked about "it", so "a big cat" makes that cat big instead of bringing a new one.
 */
export function grant(scene: Scene, wish: Wish, asked = false): { scene: Scene; lines: string[]; changed: number[] } | null {
  let items = scene.items.map((x) => ({ ...x }));
  const next: Scene = { ...scene, items };
  const lines: string[] = [];
  const changed: number[] = [];
  let free = Math.max(0, ...items.map((x) => x.n)) + 1;
  const add = (id: string): Item => {
    const x: Item = { n: free++, t: id };
    // full: the oldest thing that nothing stands on makes room
    if (items.length >= MAX_ITEMS) {
      const gone = items.find((y) => y.n !== scene.it && !items.some((z) => z.at === y.n)) ?? items[0];
      items = items.filter((y) => y !== gone);
      for (const y of items) if (y.at === gone.n) delete y.at, delete y.rel;
    }
    items.push(x);
    changed.push(x.n);
    return x;
  };
  if (wish.sky) {
    next.sky = wish.sky === 'sunny' ? undefined : wish.sky;
    lines.push(SKIES[wish.sky].say);
  }
  const it = items.find((x) => x.n === scene.it);
  const more = !!(wish.size || wish.hue || wish.act || wish.rel);
  let who: Item | undefined;
  let fresh = false;
  if (wish.t) {
    const same = it?.t === wish.t ? it : [...items].reverse().find((x) => x.t === wish.t);
    const keep = same && !(wish.n && wish.n > 1) && (asked && same === it ? more : !wish.fresh && more);
    who = keep ? same : undefined;
    if (!who) {
      fresh = true;
      for (let i = 1; i < (wish.n ?? 1); i++) Object.assign(add(wish.t), wish.size && { size: wish.size }, wish.hue && { hue: wish.hue });
      who = add(wish.t);
    }
  } else if (more) who = it;
  if (who) {
    const named = fresh || wish.size || wish.hue;
    if (wish.size) who.size = wish.size;
    if (wish.hue) who.hue = wish.hue;
    if (wish.n && wish.n > 1) lines.push(`${COUNT[wish.n]} ${plural(who.t)}!`);
    else if (named) lines.push(nameLine(who));
    if (wish.act && thing(who.t)?.live) {
      who.act = wish.act;
      lines.push(actLine(who));
    }
    if (wish.rel && wish.at) {
      let at = [...items].reverse().find((x) => x.t === wish.at && x !== who);
      if (at && leadsTo(items, at, who.n)) at = undefined;
      at ??= add(wish.at);
      who.rel = wish.rel;
      who.at = at.n;
      lines.push(spotLine(wish.rel, at.t));
    }
    if (!changed.includes(who.n)) changed.push(who.n);
    next.it = who.n;
  }
  next.items = items;
  return lines.length ? { scene: next, lines, changed } : null;
}

const SLOTS: Record<Zone, { x: number[]; y: number[] }> = {
  // y: where the thing stands (its foot), in % of the height
  sky: { x: [24, 72, 48, 10, 88, 36, 60], y: [26, 24, 20, 38, 40, 42, 44] },
  land: { x: [50, 24, 76, 37, 63, 11, 89], y: [74, 72, 72, 62, 62, 64, 64] },
  water: { x: [87, 13, 62, 38, 75, 26, 50], y: [96, 95, 97, 97, 94, 94, 98] },
};
export type Placed = { item: Item; x: number; y: number; k: number; z: number };
/** Where everything stands: x in % of the width, y (the foot) and k (the height) in % of the picture's height. */
export function layout(scene: Scene, ratio = 1.8): Placed[] {
  const used: Record<Zone, number> = { sky: 0, land: 0, water: 0 };
  const done = new Map<number, Placed>();
  const place = (x: Item): Placed => {
    const was = done.get(x.n);
    if (was) return was;
    const d = thing(x.t)!;
    let k = d.k * 1.2 * (x.size === 'big' ? 1.55 : x.size === 'small' ? 0.6 : 1);
    const at = scene.items.find((y) => y.n === x.at);
    let p: Placed;
    if (at && x.rel) {
      const a = place(at);
      const beside = scene.items.filter((y) => y.at === at.n && y.rel === x.rel).indexOf(x);
      const step = (beside * (k * 0.7)) / ratio;
      if (x.rel === 'on') p = { item: x, k, x: a.x + step, y: a.y - a.k * (at.t === 'house' || at.t === 'tree' ? 0.86 : 0.42), z: a.z + 1 };
      else if (x.rel === 'in') (k = Math.min(k, a.k * 0.55)), (p = { item: x, k, x: a.x + step / 2, y: a.y - a.k * 0.22, z: a.z + 1 });
      else if (x.rel === 'under') (k = Math.min(k, a.k * 0.62)), (p = { item: x, k, x: a.x + step, y: a.y + 3, z: a.z + 1 });
      else p = { item: x, k, x: a.x + (a.x > 60 ? -1 : 1) * (((a.k + k) * 0.5) / ratio + step), y: a.y + 1, z: a.z + 1 };
    } else {
      // (a flying elephant is in the sky, a swimming cat in the water)
      const zone: Zone = x.act === 'flying' ? 'sky' : x.act === 'swimming' ? 'water' : d.zone;
      const s = SLOTS[zone];
      const i = used[zone]++ % s.x.length;
      p = { item: x, k, x: s.x[i], y: Math.max(s.y[i], k + 2), z: Math.round(s.y[i]) };
    }
    // nothing is cut off by the edges
    const half = (p.k * 0.55 * 100) / (ratio * 100);
    p.x = Math.min(99 - half, Math.max(1 + half, p.x));
    p.y = Math.min(99, Math.max(p.k + 1, p.y));
    done.set(x.n, p);
    return p;
  };
  return scene.items.map(place);
}

// ------------------------------------------------------------------ Bix's questions

export type Ask = 'more' | 'size' | 'hue' | 'act' | 'spot';
export const ASK: Record<Ask, string> = { more: 'What else do you want to see?', size: 'Is it big or small?', hue: 'What colour is it?', act: 'What is it doing?', spot: 'Where is it?' };
/** One thing grows into a whole sentence before the next one comes; how far depends on the level. */
export function nextAsk(scene: Scene, levelId: string): Ask {
  const it = scene.items.find((x) => x.n === scene.it);
  if (!it) return 'more';
  const ladder: Ask[] = levelId === 'L0' ? ['size'] : levelId === 'L1' ? ['hue', 'act'] : ['hue', 'act', 'spot'];
  const has: Record<Ask, boolean> = { more: false, size: !!it.size, hue: !!it.hue || ['sun', 'moon', 'star'].includes(it.t), act: !!it.act || !thing(it.t)?.live, spot: !!it.rel || !thing(it.t)?.live };
  return ladder.find((a) => !has[a]) ?? 'more';
}
export type Chip = { id: string; icon: string; say: string; hue?: Hue; wish: Wish };
/** Pictures to touch for whoever cannot say it yet: the same wishes, one touch each. */
export function chipsFor(ask: Ask, scene: Scene): Chip[] {
  if (ask === 'size') return (['big', 'small'] as Size[]).map((size) => ({ id: size, icon: size === 'big' ? '🐘' : '🐭', say: size, wish: { size } }));
  if (ask === 'hue') return shuffle(HUES).slice(0, 6).map((hue) => ({ id: hue, icon: '', hue, say: hue, wish: { hue } }));
  if (ask === 'act') return shuffle(Object.keys(DOES) as Does[]).slice(0, 6).map((act) => ({ id: act, icon: DOES[act].icon, say: act, wish: { act } }));
  const me = scene.items.find((x) => x.n === scene.it);
  if (ask === 'spot') return SPOTS.filter((s) => s.at !== me?.t).map((s) => ({ id: `${s.rel}-${s.at}`, icon: thing(s.at)!.e, say: `${RELS[s.rel]} the ${s.at}`, wish: { rel: s.rel, at: s.at } }));
  const here = new Set(scene.items.map((x) => x.t));
  const list = shuffle(THINGS.filter((x) => !here.has(x.id)));
  const pick = [...list.filter((x) => x.live).slice(0, 3), ...list.filter((x) => !x.live).slice(0, 2)];
  const sky = shuffle((Object.keys(SKIES) as Sky[]).filter((s) => (s === 'sunny' ? !!scene.sky : s !== scene.sky)))[0];
  return [...pick.map((x) => ({ id: x.id, icon: x.e, say: SKY_ONE.has(x.id) ? `the ${x.id}` : `${art(x.id).toLowerCase()} ${x.id}`, wish: SKY_ONE.has(x.id) ? { t: x.id } : { t: x.id, fresh: true } })), { id: sky, icon: SKIES[sky].icon, say: SKIES[sky].say, wish: { sky } }];
}

// ------------------------------------------------------------------ the child's pictures

export type Pic = { id: string; day: string; scene: Scene };
export const MAX_PICS = 12;
const okItem = (x: Item) => !!thing(x.t);
export const pics = (): Pic[] => (getState().pics ?? []).filter((p) => p.scene.items.length && p.scene.items.every(okItem));
export function savePic(scene: Scene, id?: string): string {
  const all = getState().pics ?? [];
  const old = all.find((p) => p.id === id);
  const key = old?.id ?? `pic-${Math.max(0, ...all.map((p) => Number(p.id.slice(4)) || 0)) + 1}`;
  const pic = { id: key, day: today(), scene };
  update((s) => (s.pics = (old ? all.map((p) => (p === old ? pic : p)) : [...all, pic]).slice(-MAX_PICS)));
  return key;
}

/** Every line Bix can say back (scripts/voice-code-lines.mjs). */
export function magicLines(): string[] {
  const out: string[] = [...Object.values(ASK), ...Object.values(SKIES).map((x) => x.say), ...HUES, 'big', 'small', "It's big!", "It's small!"];
  for (const x of THINGS) {
    for (const hue of [undefined, ...HUES]) for (const size of [undefined, 'big', 'small'] as const) if (x.live || !size || !hue) out.push(nameLine({ t: x.id, size, hue }));
    for (let n = 2; n <= 5; n++) out.push(`${COUNT[n]} ${plural(x.id)}!`);
    if (x.live) for (const act of Object.keys(DOES) as Does[]) out.push(actLine({ t: x.id, act }));
  }
  for (const rel of Object.keys(RELS) as Rel[]) for (const x of THINGS.filter((y) => !y.live)) out.push(spotLine(rel, x.id));
  for (const s of SPOTS) out.push(`${RELS[s.rel]} the ${s.at}`);
  out.push(...Object.keys(DOES));
  return out;
}
