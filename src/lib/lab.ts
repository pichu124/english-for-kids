/**
 * Brain Lab: maths, thinking and science in English. This file is the content side: for each
 * activity and level it makes the rounds (what Bix asks, what is on the screen, the answer, the
 * full sentence said afterwards and the short one the child says back). No DOM here, so the rounds
 * can be tested, recorded (labLines) and printed (labsheet.ts). The screen is src/screens/lab.ts.
 *
 * The ideas are ones a child of that age already meets in Vietnamese: what is new is the English.
 */
import { numWord } from './numbers';

export type Rnd = () => number;
export type Shape = 'circle' | 'square' | 'triangle' | 'star' | 'heart' | 'rectangle' | 'oval' | 'diamond' | 'pentagon' | 'hexagon';
/** One small picture: an emoji, a shape, a coloured thing, a number… (drawn by src/art/lab.ts) */
export type Pic =
  | { k: 'e'; e: string; size?: 1 | 2 | 3 }
  | { k: 'shape'; shape: Shape; c: Colour }
  | { k: 'dot'; c: Colour }
  | { k: 'text'; text: string }
  | { k: 'house'; c: Colour }
  | { k: 'box'; c: Colour }
  | { k: 'pencil'; len: number; c: Colour }
  | { k: 'tower'; n: number; c: Colour }
  | { k: 'pizza'; parts: number; on: number }
  | { k: 'part'; part: 'roots' | 'stem' | 'leaf' | 'flower' | 'seed' }
  | { k: 'coin'; n: number };
export type Scene =
  | { s: 'row'; pics: Pic[] } // a pattern, with an empty box at the end
  | { s: 'pic'; pic: Pic }
  | { s: 'ear' }
  | { s: 'groups'; bag: string; e: string; n: number; each: number }
  | { s: 'chart'; rows: { e: string; n: number }[] }
  | { s: 'balance'; pairs: [Pic, Pic][] } // the first of each pair is the heavier one
  | { s: 'ruler'; len: number; cm: boolean }
  | { s: 'plant'; stage: number; night?: boolean }
  | { s: 'tank'; e: string; at: 'above' | 'top' | 'bottom' }
  | { s: 'sky'; night: boolean; e?: string }
  | { s: 'clues'; clues: { e: string; rel: 'is' | 'not' | 'next'; c?: Colour; e2?: string }[] };
export type Opt = { id: string; pic: Pic; label?: string };
type Base = { kind: string; /** asked */ prompt: string; /** after the answer: the full sentence */ praise: string; /** after a miss */ again: string; /** the child says this */ say: string };
export type Round = Base &
  (
    | { v: 'choice'; scene: Scene | null; options: Opt[]; answer: string; /** the scene once answered */ after?: Scene; /** a guess: every answer is fine, then look */ guess?: boolean }
    | { v: 'order'; items: Opt[] }
    | { v: 'sudoku'; n: number; symbols: { e: string; name: string }[]; grid: number[]; blanks: number[] }
    | { v: 'path'; w: number; h: number; start: number; goal: number; rocks: number[]; e: string; plan: boolean; stack: boolean; way: Dir[] }
    | { v: 'share'; e: string; total: number; plates: number }
    | { v: 'shop'; e: string; price: number; coins: number[] }
    | { v: 'hunt'; count: number; e: string }
  );
export type Dir = 'up' | 'down' | 'left' | 'right';

/* ------------------------------------------------------------------ helpers */

export const COLOURS = { red: '#ef476f', blue: '#3a86ff', yellow: '#ffca3a', green: '#3fb950', orange: '#ff8c42', purple: '#8b5cf6' } as const;
export type Colour = keyof typeof COLOURS;
const C4: Colour[] = ['red', 'blue', 'yellow', 'green'];

const int = (r: Rnd, a: number, b: number) => a + Math.floor(r() * (b - a + 1));
const one = <T,>(r: Rnd, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
export function mix<T>(r: Rnd, xs: readonly T[]): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const an = (w: string) => `${/^[aeiou]/.test(w) ? 'an' : 'a'} ${w}`;
const E = (e: string, size?: 1 | 2 | 3): Pic => ({ k: 'e', e, ...(size ? { size } : {}) });
const num = (n: number): Opt => ({ id: String(n), pic: { k: 'text', text: String(n) } });
/** Three number buttons: the answer and two near it. */
function nums(r: Rnd, answer: number, near: number[] = [answer - 1, answer + 1, answer + 2]): Opt[] {
  const set = new Set([answer]);
  for (const x of mix(r, near)) if (x > 0 && set.size < 3) set.add(x);
  for (let d = 1; set.size < 3; d++) set.add(answer + d);
  return mix(r, [...set]).map(num);
}
/** n different rounds (by question, answer and picture). */
function many<T extends Round>(n: number, make: () => T): T[] {
  const out: T[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < 60 && out.length < n; i++) {
    const x = make();
    const key = x.prompt + x.praise;
    if (seen.has(key) && i < 40) continue;
    seen.add(key);
    out.push(x);
  }
  return out;
}
const THINGS: { e: string; one: string; many: string }[] = [
  { e: '🍎', one: 'apple', many: 'apples' },
  { e: '🍌', one: 'banana', many: 'bananas' },
  { e: '🍪', one: 'cookie', many: 'cookies' },
  { e: '🍓', one: 'strawberry', many: 'strawberries' },
];
const some = (n: number, t: { one: string; many: string }) => `${numWord(n)} ${n === 1 ? t.one : t.many}`;
const PETS = [
  { e: '🐱', name: 'cat' },
  { e: '🐶', name: 'dog' },
  { e: '🐸', name: 'frog' },
  { e: '🐰', name: 'rabbit' },
];

/* ------------------------------------------------------------------ thinking */

/** The number rows of "What's next?" from 7 years: [numbers…, the next one]. */
const ROWS: Record<number, number[][]> = {
  3: [[2, 4, 6, 8, 10], [5, 10, 15, 20, 25], [10, 20, 30, 40, 50], [1, 3, 5, 7, 9], [10, 9, 8, 7, 6], [20, 18, 16, 14, 12], [3, 6, 9, 12, 15], [11, 12, 13, 14, 15]],
  4: [[3, 6, 9, 12, 15], [4, 8, 12, 16, 20], [1, 2, 4, 8, 16], [50, 45, 40, 35, 30], [100, 90, 80, 70, 60], [7, 14, 21, 28, 35], [1, 4, 7, 10, 13], [2, 5, 8, 11, 14], [1, 2, 4, 7, 11]],
};
function pattern(r: Rnd, lv: number): Round[] {
  if (lv >= 3)
    return mix(r, ROWS[lv])
      .slice(0, 6)
      .map((row) => {
        const answer = row[4];
        const step = Math.abs(row[4] - row[3]);
        return {
          v: 'choice', kind: 'numbers', scene: { s: 'row', pics: row.slice(0, 4).map((n) => ({ k: 'text', text: String(n) })) },
          options: nums(r, answer, [answer + step, answer - 1, answer + 1, row[3]]), answer: String(answer),
          prompt: `${cap(row.slice(0, 4).map(numWord).join(', '))}. What number comes next?`,
          praise: `The next number is ${numWord(answer)}!`, again: 'Look at the numbers. How do they change?', say: `The next number is ${numWord(answer)}.`,
        };
      });
  const shapes = lv === 0 ? ['ab'] : lv === 1 ? ['ab', 'aab', 'abb'] : ['abc', 'aabb', 'aab'];
  return many(lv === 0 ? 4 : 6, () => {
    const rule = one(r, shapes);
    const colours = lv === 0;
    const set: { pic: Pic; name: string }[] = colours ? mix(r, C4).map((c) => ({ pic: { k: 'dot', c }, name: c })) : mix(r, PETS).map((p) => ({ pic: E(p.e), name: p.name }));
    const shown = rule === 'ab' ? 4 : rule === 'abc' ? 6 : rule === 'aabb' ? 6 : 5;
    const at = (i: number) => set['abc'.indexOf(rule[i % rule.length])];
    const next = at(shown);
    const row = Array.from({ length: shown }, (_, i) => at(i));
    const used = new Set(rule).size;
    const options = mix(r, set.slice(0, Math.max(used, lv === 0 ? 2 : 3))).map((x) => ({ id: x.name, pic: x.pic, label: x.name }));
    return {
      v: 'choice', kind: rule, scene: { s: 'row', pics: row.map((x) => x.pic) }, options, answer: next.name,
      prompt: `${cap(row.map((x) => x.name).join(', '))}. What comes next?`,
      praise: colours ? `${cap(next.name)} comes next!` : `The ${next.name} comes next!`,
      again: 'Look at the line again!', say: colours ? `It's ${next.name}.` : `It's ${an(next.name)}.`,
    };
  });
}

type Story = { q: string; steps: [string, string][]; from: number };
const FIRST = ['First', 'Next', 'Then', 'Last'];
const STORIES: Story[] = [
  { from: 0, q: 'The egg and the chick.', steps: [['🥚', 'there is an egg'], ['🐣', 'the chick comes out'], ['🐔', 'it is a big chicken']] },
  { from: 0, q: 'The little tree.', steps: [['🌱', 'the plant is small'], ['🌳', 'it is a big tree'], ['🍎', 'there are apples']] },
  { from: 0, q: 'The baby grows.', steps: [['👶', 'you are a baby'], ['🧒', 'you are a child'], ['🧑', 'you are big']] },
  { from: 1, q: 'In the morning.', steps: [['⏰', 'I wake up'], ['🪥', 'I brush my teeth'], ['🥣', 'I have breakfast'], ['🏫', 'I go to school']] },
  { from: 1, q: 'In the evening.', steps: [['🍲', 'I have dinner'], ['🛁', 'I have a bath'], ['📖', 'I read a story'], ['🛏️', 'I go to bed']] },
  { from: 2, q: 'A rainy day.', steps: [['☁️', 'the clouds come'], ['🌧️', 'it rains'], ['☀️', 'the sun comes out'], ['🌈', 'we see a rainbow']] },
  { from: 2, q: "Let's make a cake.", steps: [['🛒', 'we buy eggs'], ['🥣', 'we mix everything'], ['🎂', 'the cake is ready'], ['😋', 'we eat it']] },
  { from: 3, q: 'A letter for Grandma.', steps: [['✏️', 'I write a letter'], ['✉️', 'I put it in an envelope'], ['📮', 'I post it'], ['👵', 'Grandma reads it']] },
  { from: 3, q: 'From milk to ice cream.', steps: [['🌿', 'the cow eats grass'], ['🐄', 'the cow gives milk'], ['🏭', 'the factory makes ice cream'], ['🍦', 'we eat it']] },
];
const SIZES: [string, string][] = [['🐜', 'ant'], ['🐭', 'mouse'], ['🐱', 'cat'], ['🐴', 'horse'], ['🐘', 'elephant'], ['🐳', 'whale']];
function order(r: Rnd, lv: number): Round[] {
  const stories = mix(r, STORIES.filter((s) => s.from <= lv && s.from >= lv - 2)).slice(0, lv === 0 ? 2 : 3).map(
    (s): Round => ({
      v: 'order', kind: 'story', items: s.steps.map(([e], i) => ({ id: String(i), pic: E(e) })),
      prompt: `${s.q} What comes first?`, again: 'Hmm… What happens before that?',
      praise: s.steps.map(([, t], i) => `${s.steps.length === 3 ? ['First', 'Then', 'Last'][i] : FIRST[i]}, ${t}.`).join(' '),
      say: `First, ${s.steps[0][1]}.`,
    }),
  );
  const sizes = many(lv < 3 ? 1 : 0, (): Round => {
    const idx = mix(r, SIZES.map((_, i) => i)).slice(0, lv === 0 ? 3 : 4).sort((a, b) => a - b);
    const last = SIZES[idx[idx.length - 1]][1];
    return { v: 'order', kind: 'size', items: idx.map((i) => ({ id: String(i), pic: E(SIZES[i][0]) })), prompt: 'Small to big! Who is the smallest?', again: 'Look for a smaller one!', praise: `The ${last} is the biggest!`, say: `The ${last} is big.` };
  });
  const top = [5, 10, 20, 100, 100][lv];
  const numbers = many(lv === 0 ? 1 : 2, (): Round => {
    const down = lv >= 3 && r() < 0.5;
    const set = new Set<number>();
    while (set.size < (lv < 2 ? 3 : 4)) set.add(int(r, 1, top));
    const xs = [...set].sort((a, b) => (down ? b - a : a - b));
    return { v: 'order', kind: 'numbers', items: xs.map(num), prompt: down ? 'Big numbers first! Which is the biggest number?' : 'Small numbers first! Which is the smallest number?', again: down ? 'Look for a bigger number!' : 'Look for a smaller number!', praise: 'Now the numbers are in order!', say: lv < 3 ? `${cap(numWord(xs[0]))} is the smallest.` : 'The numbers are in order.' };
  });
  return mix(r, [...stories, ...sizes, ...numbers]);
}

/** What can still go in this square? (row, column and, in the 4×4, the 2×2 box) */
export function candidates(n: number, cells: (number | null)[], at: number): number[] {
  const used = new Set<number>();
  for (const j of peers(n, at)) if (cells[j] !== null) used.add(cells[j]!);
  return Array.from({ length: n }, (_, i) => i).filter((v) => !used.has(v));
}
export function peers(n: number, at: number): number[] {
  const row = Math.floor(at / n);
  const col = at % n;
  const out: number[] = [];
  for (let j = 0; j < n * n; j++) {
    const rj = Math.floor(j / n);
    const cj = j % n;
    const box = n === 4 && rj >> 1 === row >> 1 && cj >> 1 === col >> 1;
    if (j !== at && (rj === row || cj === col || box)) out.push(j);
  }
  return out;
}
function sudoku(r: Rnd, lv: number): Round[] {
  const n = lv < 2 ? 3 : 4;
  const blanksN = [1, 3, 4, 6, 8][lv];
  return many(lv === 0 ? 3 : 2, (): Round => {
    const perm = mix(r, Array.from({ length: n }, (_, i) => i));
    const base = n === 3 ? [0, 1, 2, 1, 2, 0, 2, 0, 1] : [0, 1, 2, 3, 2, 3, 0, 1, 1, 0, 3, 2, 3, 2, 1, 0];
    const grid = base.map((v) => perm[v]);
    // take squares away as long as one square always has a single answer (no guessing)
    const blanks: number[] = [];
    for (const at of mix(r, grid.map((_, i) => i))) {
      if (blanks.length >= blanksN) break;
      if (solvable(n, grid, [...blanks, at])) blanks.push(at);
    }
    const symbols = mix(r, PETS).slice(0, n);
    return { v: 'sudoku', kind: `${n}x${n}`, n, symbols, grid, blanks, prompt: 'Every line has one of each. Who goes here?', praise: 'The puzzle is full! Every line has one of each!', again: 'Look at the line. Who is missing?', say: `The ${symbols[grid[blanks[0]]].name} goes here.` };
  });
}
export function solvable(n: number, grid: number[], blanks: number[]): boolean {
  const cells: (number | null)[] = grid.map((v, i) => (blanks.includes(i) ? null : v));
  const left = new Set(blanks);
  for (let moved = true; moved && left.size; ) {
    moved = false;
    for (const b of left)
      if (candidates(n, cells, b).length === 1) {
        cells[b] = grid[b];
        left.delete(b);
        moved = true;
      }
  }
  return !left.size;
}

type Clue = { e: string; rel: 'is' | 'not' | 'next'; a: number; c?: Colour; b?: number; e2?: string };
function permutations(xs: number[]): number[][] {
  return xs.length < 2 ? [xs] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));
}
export const clueHolds = (c: Clue, at: number[], houses: Colour[]) =>
  c.rel === 'next' ? Math.abs(at[c.a] - at[c.b!]) === 1 : (houses[at[c.a]] === c.c) === (c.rel === 'is');
function houses(r: Rnd, lv: number): Round[] {
  const n = lv === 0 ? 2 : lv === 4 ? 4 : 3;
  const perms = permutations(Array.from({ length: n }, (_, i) => i));
  return many(lv === 0 ? 4 : 5, (): Round => {
    for (;;) {
      const cols = mix(r, C4).slice(0, n);
      const pets = mix(r, PETS).slice(0, n);
      const at = one(r, perms); // pet i lives in house at[i]
      const asked = int(r, 0, n - 1);
      const name = (i: number) => pets[i].name;
      const all: Clue[] = [];
      for (let a = 0; a < n; a++)
        for (let k = 0; k < n; k++) {
          const c: Clue = { e: pets[a].e, a, c: cols[k], rel: at[a] === k ? 'is' : 'not' };
          // "the cat lives in the red house" about the pet we ask for would give it away (only 3–4 years)
          if (c.rel === 'not' || a !== asked || lv === 0) all.push(c);
        }
      if (lv >= 3) for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (Math.abs(at[a] - at[b]) === 1) all.push({ e: pets[a].e, e2: pets[b].e, a, b, rel: 'next' });
      const clues = mix(r, all).slice(0, lv === 0 ? 1 : lv === 1 ? 2 : 3);
      if (lv === 0 && (clues[0].rel !== 'is' || clues[0].a !== asked)) continue;
      if (lv >= 3 && !clues.some((c) => c.rel === 'next')) continue;
      if (lv === 1 && clues.filter((c) => c.rel === 'is').length !== 1) continue;
      const answers = (cs: Clue[]) => new Set(perms.filter((p) => cs.every((c) => clueHolds(c, p, cols))).map((p) => p[asked]));
      if (answers(clues).size !== 1) continue;
      if (lv > 0 && clues.some((_, i) => answers(clues.filter((_, j) => j !== i)).size === 1)) continue; // every clue is needed
      const answer = cols[at[asked]];
      const text = (c: Clue) => (c.rel === 'next' ? `The ${name(c.a)} lives next to the ${name(c.b!)}.` : c.rel === 'is' ? `The ${name(c.a)} lives in the ${c.c} house.` : `The ${name(c.a)} doesn't live in the ${c.c} house.`);
      return {
        v: 'choice', kind: 'house', scene: { s: 'clues', clues: clues.map(({ e, rel, c, e2 }) => ({ e, rel, c, e2 })) },
        options: cols.map((c) => ({ id: c, pic: { k: 'house', c } })), answer,
        prompt: `${clues.map(text).join(' ')} Where does the ${name(asked)} live?`,
        praise: `The ${name(asked)} lives in the ${answer} house!`, again: 'Listen to the clues again!', say: `The ${name(asked)} lives in the ${answer} house.`,
      };
    }
  });
}

export const STEP: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DIRS: Dir[] = ['right', 'down', 'up', 'left'];
/** One step on the board; null = a rock or the edge. */
export function move(b: { w: number; h: number; rocks: number[] }, at: number, d: Dir): number | null {
  const x = (at % b.w) + STEP[d][0];
  const y = Math.floor(at / b.w) + STEP[d][1];
  if (x < 0 || y < 0 || x >= b.w || y >= b.h) return null;
  const to = y * b.w + x;
  return b.rocks.includes(to) ? null : to;
}
/** The shortest way, or null. */
export function findWay(b: { w: number; h: number; rocks: number[] }, from: number, to: number): Dir[] | null {
  const seen = new Map<number, Dir[]>([[from, []]]);
  for (const queue = [from]; queue.length; ) {
    const at = queue.shift()!;
    const way = seen.get(at)!;
    if (at === to) return way;
    for (const d of DIRS) {
      const nx = move(b, at, d);
      if (nx !== null && !seen.has(nx)) {
        seen.set(nx, [...way, d]);
        queue.push(nx);
      }
    }
  }
  return null;
}
const GOALS = [['🍎', 'apple'], ['⚽', 'ball'], ['🎁', 'present'], ['⭐', 'star'], ['🔑', 'key']] as const;
function path(r: Rnd, lv: number): Round[] {
  const [w, hh, rocksN, min, max] = [[4, 3, 0, 2, 3], [4, 3, 2, 3, 4], [4, 3, 2, 3, 5], [5, 4, 4, 5, 7], [6, 4, 6, 6, 9]][lv];
  return many(3, (): Round => {
    for (;;) {
      const cells = mix(r, Array.from({ length: w * hh }, (_, i) => i));
      const [start, goal, ...rest] = cells;
      const rocks = rest.slice(0, rocksN);
      const way = findWay({ w, h: hh, rocks }, start, goal);
      if (!way || way.length < min || way.length > max || (lv > 0 && new Set(way).size < 2)) continue;
      const [e, name] = one(r, GOALS);
      const turns = way.filter((d, i) => d !== way[i - 1]);
      return {
        v: 'path', kind: lv < 2 ? 'step' : 'plan', w, h: hh, start, goal, rocks, e, plan: lv >= 2, stack: lv >= 4, way,
        prompt: lv < 2 ? `Help me find the ${name}! Touch the arrows!` : `Help me find the ${name}! Make a plan, then press go!`,
        praise: `I found the ${name}! Thank you!`, again: 'Oops! I can’t go there. Try another way!',
        say: turns.length > 1 ? `Go ${turns[0]}, then go ${turns[1]}.` : `Go ${turns[0]}.`,
      };
    }
  });
}

/* ------------------------------------------------------------------ maths */

const LIKE: Record<string, [string, string][]> = {
  circle: [['⚽', 'ball'], ['🍪', 'cookie'], ['🪙', 'coin']],
  triangle: [['🍕', 'pizza slice'], ['⛺', 'tent']],
  rectangle: [['🚪', 'door'], ['📱', 'phone']],
  oval: [['🥚', 'egg']],
};
const SIDES: [Shape, number][] = [['triangle', 3], ['square', 4], ['rectangle', 4], ['pentagon', 5], ['hexagon', 6]];
const SOLIDS: [string, string, string][] = [['⚽', 'ball', 'sphere'], ['🎲', 'dice', 'cube'], ['🍦', 'ice cream cone', 'cone'], ['🥫', 'can', 'cylinder'], ['🌍', 'Earth', 'sphere'], ['🥁', 'drum', 'cylinder']];
const SOLID_PIC: Record<string, string> = { sphere: '⚽', cube: '🎲', cone: '🍦', cylinder: '🥫' };
function shapes(r: Rnd, lv: number): Round[] {
  const names: Shape[] = lv === 0 ? ['circle', 'square', 'triangle', 'star', 'heart'] : ['circle', 'square', 'triangle', 'rectangle', 'oval', 'diamond', 'star', 'heart'];
  const col = () => one(r, Object.keys(COLOURS) as Colour[]);
  const find = (): Round => {
    const [s, ...rest] = mix(r, names);
    return { v: 'choice', kind: 'find', scene: null, options: mix(r, [s, ...rest.slice(0, lv === 0 ? 1 : 3)]).map((x) => ({ id: x, pic: { k: 'shape', shape: x, c: col() } })), answer: s, prompt: `Find the ${s}!`, praise: `This is ${an(s)}!`, again: 'Look at the shapes again!', say: `It's ${an(s)}.` };
  };
  const like = (): Round => {
    const s = one(r, Object.keys(LIKE));
    const [e, name] = one(r, LIKE[s]);
    const no = mix(r, Object.keys(LIKE).filter((x) => x !== s)).slice(0, 2).map((x) => one(r, LIKE[x]));
    return { v: 'choice', kind: 'like', scene: { s: 'pic', pic: { k: 'shape', shape: s as Shape, c: col() } }, options: mix(r, [[e, name], ...no]).map(([x, id]) => ({ id, pic: E(x) })), answer: name, prompt: `This is ${an(s)}. What looks like ${an(s)}?`, praise: `The ${name} looks like ${an(s)}!`, again: 'Look at the shape again!', say: `The ${name} looks like ${an(s)}.` };
  };
  const sides = (): Round => {
    const [s, n] = one(r, lv < 4 ? SIDES.slice(0, 3) : SIDES);
    return { v: 'choice', kind: 'sides', scene: { s: 'pic', pic: { k: 'shape', shape: s, c: col() } }, options: nums(r, n), answer: String(n), prompt: `How many sides does ${an(s)} have?`, praise: `${cap(an(s))} has ${numWord(n)} sides!`, again: 'Count the sides!', say: `${cap(an(s))} has ${numWord(n)} sides.` };
  };
  const solid = (): Round => {
    const [e, name, s] = one(r, SOLIDS);
    const the = name === 'Earth' ? 'The Earth' : `The ${name}`;
    const opts = mix(r, [s, ...mix(r, Object.keys(SOLID_PIC).filter((x) => x !== s)).slice(0, 2)]);
    return { v: 'choice', kind: 'solid', scene: { s: 'pic', pic: E(e) }, options: opts.map((x) => ({ id: x, pic: { k: 'text', text: x } })), answer: s, prompt: `Look at ${the.replace('The', 'the')}. Is it ${an(opts[0])}, ${an(opts[1])} or ${an(opts[2])}?`, praise: `${the} is ${an(s)}!`, again: 'Is it round? Is it flat?', say: `It's ${an(s)}.` };
  };
  const mirror = (): Round => {
    const s = one(r, ['A', 'H', 'M', 'T', 'W', 'Y']);
    const no = mix(r, ['F', 'G', 'J', 'L', 'P', 'R']).slice(0, 2);
    return { v: 'choice', kind: 'mirror', scene: null, options: mix(r, [s, ...no]).map((x) => ({ id: x, pic: { k: 'text', text: x } })), answer: s, prompt: 'Fold a letter down the middle. Which letter has two sides the same?', praise: `The two sides of ${s} are the same!`, again: 'Think of a mirror in the middle!', say: 'The two sides are the same.' };
  };
  const makers = [[find], [find, like], [find, like, sides], [sides, solid], [sides, solid, mirror]][lv];
  let i = 0;
  return many(lv === 0 ? 4 : 6, () => makers[i++ % makers.length]());
}

function measure(r: Rnd, lv: number): Round[] {
  const twoColours = () => mix(r, C4);
  const big = (): Round => {
    const wantBig = r() < 0.5;
    const t = one(r, THINGS);
    const opts: Opt[] = mix(r, [{ id: 'big', pic: E(t.e, 3) }, { id: 'small', pic: E(t.e, 1) }]);
    const w = wantBig ? 'big' : 'small';
    return { v: 'choice', kind: 'size', scene: null, options: opts, answer: w, prompt: `Where is the ${w} ${t.one}?`, praise: `This is the ${w} ${t.one}!`, again: 'Look again!', say: `It's ${w}.` };
  };
  const long = (): Round => {
    const [a, b] = twoColours();
    const w = one(r, ['long', 'short']);
    const word = lv === 0 ? w : `${w}er`;
    const [x, y] = [int(r, 2, 4), int(r, 7, 9)];
    const opts: Opt[] = mix(r, [{ id: a, pic: { k: 'pencil', len: w === 'long' ? y : x, c: a } }, { id: b, pic: { k: 'pencil', len: w === 'long' ? x : y, c: b } }]);
    return { v: 'choice', kind: 'long', scene: null, options: opts, answer: a, prompt: `Which pencil is ${word}?`, praise: `The ${a} pencil is ${word}!`, again: 'Put your finger on the pencils!', say: `The ${a} pencil is ${word}.` };
  };
  const tall = (): Round => {
    const three = lv >= 3;
    const cs = twoColours().slice(0, three ? 3 : 2);
    const hs = mix(r, three ? [3, 5, 7] : [3, 6]);
    const w = one(r, ['tall', 'short']);
    const word = `${w}${three ? 'est' : 'er'}`;
    const want = w === 'tall' ? Math.max(...hs) : Math.min(...hs);
    const a = cs[hs.indexOf(want)];
    const the = three ? 'the ' : '';
    return { v: 'choice', kind: 'tall', scene: null, options: cs.map((c, i) => ({ id: c, pic: { k: 'tower', n: hs[i], c } })), answer: a, prompt: `Which tower is ${the}${word}?`, praise: `The ${a} tower is ${the}${word}!`, again: 'Count the blocks!', say: `The ${a} tower is ${the}${word}.` };
  };
  const heavy = (): Round => {
    const [a, b] = twoColours();
    const w = one(r, ['heavier', 'lighter']);
    const ans = w === 'heavier' ? a : b;
    return { v: 'choice', kind: 'heavy', scene: { s: 'balance', pairs: [[{ k: 'box', c: a }, { k: 'box', c: b }]] }, options: mix(r, [a, b]).map((c) => ({ id: c, pic: { k: 'box', c } })), answer: ans, prompt: `Look at the scale. Which box is ${w}?`, praise: `The ${ans} box is ${w}!`, again: 'The heavy box goes down!', say: `The ${ans} box is ${w}.` };
  };
  const heaviest = (): Round => {
    const [a, b, c] = twoColours();
    const w = one(r, ['heaviest', 'lightest']);
    const ans = w === 'heaviest' ? a : c;
    return { v: 'choice', kind: 'heaviest', scene: { s: 'balance', pairs: mix(r, [[a, b], [b, c]] as [Colour, Colour][]).map(([x, y]) => [{ k: 'box', c: x }, { k: 'box', c: y }]) }, options: mix(r, [a, b, c]).map((x) => ({ id: x, pic: { k: 'box', c: x } })), answer: ans, prompt: `Look at the two scales. Which box is the ${w}?`, praise: `The ${ans} box is the ${w}!`, again: 'The heavy box goes down!', say: `The ${ans} box is the ${w}.` };
  };
  const ruler = (): Round => {
    const cm = lv >= 4;
    const n = int(r, 3, 9);
    const text = cm ? `The pencil is ${numWord(n)} centimetres long` : `The pencil is ${numWord(n)} blocks long`;
    return { v: 'choice', kind: 'ruler', scene: { s: 'ruler', len: n, cm }, options: nums(r, n), answer: String(n), prompt: cm ? 'Look at the ruler. How long is the pencil?' : 'How many blocks long is the pencil?', praise: `${text}!`, again: cm ? 'Look at the end of the pencil!' : 'Count the blocks!', say: `${text}.` };
  };
  const makers = [[big, long], [long, tall], [heavy, tall, long], [ruler, tall, heavy], [ruler, heaviest]][lv];
  let i = 0;
  return many(lv === 0 ? 4 : 6, () => makers[i++ % makers.length]());
}

const FRACTIONS: [string, number, number][] = [['one half', 2, 1], ['one quarter', 4, 1], ['one third', 3, 1], ['three quarters', 4, 3], ['two thirds', 3, 2]];
function share(r: Rnd, lv: number): Round[] {
  const shareRound = (): Round => {
    const plates = lv < 2 ? 2 : int(r, 2, lv >= 4 ? 4 : 3);
    const each = int(r, lv === 0 ? 1 : 2, [2, 3, 3, 4, 5][lv]);
    const t = one(r, THINGS);
    return { v: 'share', kind: 'share', e: t.e, total: plates * each, plates, prompt: `${cap(some(plates * each, t))}, ${numWord(plates)} friends. Share them!`, praise: `${cap(some(each, t))} for everyone! That's fair!`, again: 'Is it fair? Count again!', say: `${cap(some(each, t))} for you!` };
  };
  const fraction = (): Round => {
    const pool = FRACTIONS.slice(0, lv >= 4 ? 5 : 2);
    const [name, parts, on] = one(r, pool);
    const others = mix(r, [...pool, ['the whole pizza', 1, 1] as [string, number, number]].filter((x) => x[0] !== name)).slice(0, 2);
    return { v: 'choice', kind: 'fraction', scene: null, options: mix(r, [[name, parts, on] as const, ...others]).map(([id, p, o]) => ({ id, pic: { k: 'pizza', parts: p, on: o } })), answer: name, prompt: `Who has ${name} of the pizza?`, praise: `This is ${name}!`, again: 'Count the equal parts!', say: `It's ${name}.` };
  };
  const makers = lv < 3 ? [shareRound] : [shareRound, fraction];
  let i = 0;
  return many(lv === 0 ? 3 : 4, () => makers[i++ % makers.length]());
}

const GOODS = [['🍎', 'apple', 3], ['⚽', 'ball', 8], ['🧸', 'teddy', 12], ['🍦', 'ice cream', 4], ['📕', 'book', 9], ['🪁', 'kite', 15], ['🎩', 'hat', 18], ['✏️', 'pencil', 2]] as const;
function shop(r: Rnd, lv: number): Round[] {
  const pay = (): Round => {
    const [e, name] = one(r, GOODS);
    const price = int(r, lv === 0 ? 1 : 2, [3, 6, 10, 20, 50][lv]);
    const coins = [[1], [1, 2], [1, 2, 5], [1, 2, 5, 10], [1, 2, 5, 10, 20]][lv];
    return { v: 'shop', kind: 'pay', e, price, coins, prompt: `This is the ${name}. It is ${numWord(price)}. Can you pay?`, praise: `That's ${numWord(price)}! Here is your ${name}!`, again: 'Too much! Take one back!', say: `Can I have the ${name}, please?` };
  };
  const change = (): Round => {
    const [e, name] = one(r, GOODS);
    const paid = lv >= 4 ? one(r, [10, 20]) : 10;
    const price = paid - int(r, 1, 7);
    return { v: 'choice', kind: 'change', scene: { s: 'pic', pic: E(e) }, options: nums(r, paid - price), answer: String(paid - price), prompt: `This is the ${name}. It is ${numWord(price)}. You pay ${numWord(paid)}. How much do you get back?`, praise: `${cap(numWord(paid))} take away ${numWord(price)} is ${numWord(paid - price)}!`, again: 'Count up from the price!', say: `Here is your change.` };
  };
  const makers = lv < 3 ? [pay] : [pay, change];
  let i = 0;
  return many(lv === 0 ? 3 : 4, () => makers[i++ % makers.length]());
}

function groups(r: Rnd, lv: number): Round[] {
  return many(5, (): Round => {
    const n = int(r, 2, lv === 2 ? 3 : 5);
    const each = lv === 2 ? int(r, 2, 4) : lv === 3 ? one(r, [2, 3, 4, 5]) : int(r, 2, 6);
    const t = one(r, THINGS);
    const total = n * each;
    return { v: 'choice', kind: 'groups', scene: { s: 'groups', bag: '🛍️', e: t.e, n, each }, options: nums(r, total, [total - each, total + each, n + each, total + 1]), answer: String(total), prompt: `${cap(numWord(n))} bags. ${cap(some(each, t))} in each bag. How many ${t.many}?`, praise: `${cap(numWord(n))} times ${numWord(each)} is ${numWord(total)}!`, again: 'Count all the bags!', say: `${cap(numWord(n))} times ${numWord(each)} is ${numWord(total)}.` };
  });
}

const LIKES: { e: string; many: string }[] = [{ e: '🍎', many: 'apples' }, { e: '🍌', many: 'bananas' }, { e: '🍇', many: 'grapes' }, { e: '🍊', many: 'oranges' }];
function chart(r: Rnd, lv: number): Round[] {
  const draw = () => {
    const ks = mix(r, LIKES).slice(0, 3);
    const ns = mix(r, [1, 2, 3, 4, 5, 6]).slice(0, 3); // all different: one answer for "the most"
    return ks.map((k, i) => ({ ...k, n: ns[i] }));
  };
  const scene = (d: { e: string; n: number }[]): Scene => ({ s: 'chart', rows: d.map(({ e, n }) => ({ e, n })) });
  const child = (n: number) => (n === 1 ? 'One child likes' : `${cap(numWord(n))} children like`);
  const most = (): Round => {
    const d = draw();
    const w = one(r, ['most', 'fewest'] as const);
    const a = [...d].sort((x, y) => (w === 'most' ? y.n - x.n : x.n - y.n))[0];
    return { v: 'choice', kind: w, scene: scene(d), options: mix(r, d).map((x) => ({ id: x.many, pic: E(x.e), label: x.many })), answer: a.many, prompt: w === 'most' ? 'What do children like the most?' : 'What do children like the least?', praise: `They like ${a.many} the ${w === 'most' ? 'most' : 'least'}!`, again: w === 'most' ? 'Look for the longest line!' : 'Look for the shortest line!', say: `They like ${a.many} the ${w === 'most' ? 'most' : 'least'}.` };
  };
  const how = (): Round => {
    const d = draw();
    const a = one(r, d);
    return { v: 'choice', kind: 'how many', scene: scene(d), options: nums(r, a.n), answer: String(a.n), prompt: `How many children like ${a.many}?`, praise: `${child(a.n)} ${a.many}!`, again: 'Count the line!', say: `${child(a.n)} ${a.many}.` };
  };
  const diff = (): Round => {
    const d = draw();
    const [a, b] = [...d].sort((x, y) => y.n - x.n);
    const n = a.n - b.n;
    return { v: 'choice', kind: 'how many more', scene: scene(d), options: nums(r, n), answer: String(n), prompt: `More children like ${a.many} than ${b.many}. How many more?`, praise: `${cap(numWord(n))} more!`, again: 'Look at the two lines!', say: `${cap(numWord(n))} more children like ${a.many}.` };
  };
  const total = (): Round => {
    const d = draw();
    const n = d[0].n + d[1].n + d[2].n;
    return { v: 'choice', kind: 'total', scene: scene(d), options: nums(r, n, [n - 1, n + 1, n - 2]), answer: String(n), prompt: 'Every child chose one fruit. How many children are there?', praise: `There are ${numWord(n)} children!`, again: 'Count all the lines!', say: `There are ${numWord(n)} children.` };
  };
  const makers = [[most], [most, how], [most, how], [how, diff], [diff, total]][lv];
  let i = 0;
  return many(5, () => makers[i++ % makers.length]());
}

/* ------------------------------------------------------------------ science */

export const FLOATS: [string, string, boolean][] = [
  ['🍎', 'apple', true], ['🦆', 'rubber duck', true], ['🍂', 'leaf', true], ['🪵', 'wood', true], ['🧊', 'ice', true], ['🍌', 'banana', true], ['🪶', 'feather', true], ['🎈', 'balloon', true],
  ['🔑', 'key', false], ['🥄', 'metal spoon', false], ['🪨', 'rock', false], ['🪙', 'coin', false], ['✂️', 'scissors', false], ['🍇', 'grape', false], ['🥕', 'carrot', false],
];
function float(r: Rnd, lv: number): Round[] {
  const yes = mix(r, FLOATS.filter((x) => x[2]));
  const no = mix(r, FLOATS.filter((x) => !x[2]));
  const n = lv === 0 ? 4 : 6;
  return mix(r, [...yes.slice(0, n / 2), ...no.slice(0, n / 2)]).map(([e, name, up]): Round => {
    const verb = name === 'scissors' ? (up ? 'float' : 'sink') : up ? 'floats' : 'sinks';
    return {
      v: 'choice', kind: 'float', guess: true, scene: { s: 'tank', e, at: 'above' }, after: { s: 'tank', e, at: up ? 'top' : 'bottom' },
      options: [{ id: 'float', pic: E('⬆️'), label: 'Float' }, { id: 'sink', pic: E('⬇️'), label: 'Sink' }], answer: up ? 'float' : 'sink',
      prompt: `The ${name}. Float or sink?`, praise: `The ${name} ${verb}!`, again: '', say: `The ${name} ${verb}.`,
    };
  });
}

/** A question from a list: what Bix asks, the picture, the right card, the other cards. */
type Q = { from: number; to: number; pic: Scene; q: string; a: Opt; no: Opt[]; p: string; s?: string; again?: string };
const o = (e: string, label: string): Opt => ({ id: label, pic: E(e), label });
function quiz(r: Rnd, lv: number, kind: string, list: Q[], n: number): Round[] {
  return mix(r, list.filter((q) => lv >= q.from && lv <= q.to))
    .slice(0, n)
    .map((q): Round => ask(r, lv, kind, q));
}
const ask = (r: Rnd, lv: number, kind: string, q: Q): Round => ({
  v: 'choice', kind, scene: q.pic, options: mix(r, [q.a, ...mix(r, q.no).slice(0, lv === 0 ? 1 : 2)]), answer: q.a.id,
  prompt: q.q, praise: q.p, again: q.again ?? 'Hmm… Think again!', say: q.s ?? q.p.split(/(?<=[.!?])\s/)[0].replace(/!$/, '.'),
});
const P = (e: string): Scene => ({ s: 'pic', pic: E(e) });

const SENSE: Record<string, Opt> = { see: o('👀', 'eyes'), hear: o('👂', 'ears'), smell: o('👃', 'nose'), taste: o('👅', 'tongue'), touch: o('✋', 'hands') };
const SENSED: [string, string, string][] = [['🌈', 'rainbow', 'see'], ['🖼️', 'picture', 'see'], ['🎵', 'music', 'hear'], ['🔔', 'bell', 'hear'], ['🌸', 'flower', 'smell'], ['🌹', 'rose', 'smell'], ['🍋', 'lemon', 'taste'], ['🍯', 'honey', 'taste'], ['🧸', 'soft teddy', 'touch'], ['🧊', 'cold ice', 'touch']];
const SENSES: Q[] = SENSED.map(([e, name, v]) => ({
  from: 0, to: 4, pic: P(e), q: `I can ${v} the ${name}. What do I use?`, a: SENSE[v], no: Object.values(SENSE).filter((x) => x !== SENSE[v]),
  p: `I ${v} with my ${SENSE[v].id}!`, again: `Hmm… What do you ${v} with?`,
}));

const YES = o('👍', 'Yes');
const NO = o('👎', 'No');
const isAlive = (e: string, name: string, alive: boolean, plant = false): Q => ({
  from: 0, to: 2, pic: P(e), q: `Look at the ${name}. Is it alive?`, a: alive ? YES : NO, no: [alive ? NO : YES],
  p: alive ? `The ${name} is alive! ${plant ? 'It drinks and grows.' : 'It eats and grows.'}` : `The ${name} isn't alive! It doesn't eat or grow.`, again: 'Does it eat? Does it grow?',
});
const PLACES: Record<string, Opt> = { 'in the sea': o('🌊', 'sea'), 'in the desert': o('🏜️', 'desert'), 'in the forest': o('🌳', 'forest'), 'on a farm': o('🚜', 'farm'), 'in the snow': o('❄️', 'snow') };
/** `never`: places that would be right too, so they are not offered (penguins swim in the sea) */
const live = (e: string, name: string, where: string, never: string[] = []): Q => ({ from: 1, to: 3, pic: P(e), q: `Where does ${an(name)} live?`, a: PLACES[where], no: Object.values(PLACES).filter((x) => x !== PLACES[where] && !never.includes(x.id)), p: `${cap(an(name))} lives ${where}!` });
const FOODS: Record<string, Opt> = { bamboo: o('🎋', 'bamboo'), nuts: o('🌰', 'nuts'), grass: o('🌿', 'grass'), fish: o('🐟', 'fish'), honey: o('🍯', 'honey') };
const eats = (e: string, name: string, food: string): Q => ({ from: 3, to: 4, pic: P(e), q: `What does ${an(name)} eat?`, a: FOODS[food], no: Object.values(FOODS).filter((x) => x !== FOODS[food]), p: `${cap(an(name))} eats ${food}!` });
const GROUPS: Record<string, Opt> = { mammal: o('🐾', 'mammal'), bird: o('🪶', 'bird'), fish: o('🐟', 'fish'), insect: o('🐞', 'insect'), reptile: o('🦎', 'reptile') };
const klass = (e: string, name: string, g: string, why: string): Q => ({ from: 4, to: 4, pic: P(e), q: `What kind of animal is ${an(name)}?`, a: GROUPS[g], no: Object.values(GROUPS).filter((x) => x !== GROUPS[g]), p: `${cap(an(name))} is ${an(g)}! ${why}` });
const ALIVE: Q[] = [
  isAlive('🐱', 'cat', true), isAlive('🐟', 'fish', true), isAlive('🦋', 'butterfly', true), isAlive('🌳', 'tree', true, true), isAlive('🌻', 'flower', true, true),
  isAlive('🚗', 'car', false), isAlive('🧸', 'teddy', false), isAlive('🪨', 'rock', false), isAlive('🤖', 'robot', false), isAlive('⚽', 'ball', false),
  live('🐙', 'octopus', 'in the sea'), live('🐫', 'camel', 'in the desert'), live('🦊', 'fox', 'in the forest', ['snow', 'desert']), live('🐄', 'cow', 'on a farm'), live('🐧', 'penguin', 'in the snow', ['sea']), live('🐳', 'whale', 'in the sea'),
  eats('🐼', 'panda', 'bamboo'), eats('🐿️', 'squirrel', 'nuts'), eats('🐄', 'cow', 'grass'), eats('🐧', 'penguin', 'fish'),
  klass('🐬', 'dolphin', 'mammal', 'It has milk for its baby.'), klass('🦇', 'bat', 'mammal', 'It has milk for its baby.'), klass('🐧', 'penguin', 'bird', 'It has feathers.'), klass('🦈', 'shark', 'fish', 'It lives and breathes in water.'), klass('🐝', 'bee', 'insect', 'It has six legs.'), klass('🐍', 'snake', 'reptile', 'It has dry skin.'),
];

const MADE: Record<string, Opt> = { wood: o('🪵', 'wood'), metal: o('🔩', 'metal'), paper: o('📄', 'paper'), glass: o('🪟', 'glass'), wool: o('🧶', 'wool') };
const made = (e: string, name: string, m: string): Q => ({ from: 2, to: 4, pic: P(e), q: `What is the ${name} made of?`, a: MADE[m], no: Object.values(MADE).filter((x) => x !== MADE[m]), p: `The ${name} is made of ${m}!` });
const which = (q: string, m: string, p: string, never = ''): Q => ({ from: 3, to: 4, pic: { s: 'ear' }, q, a: MADE[m], no: Object.values(MADE).filter((x) => x !== MADE[m] && x.id !== never), p });
const MATERIALS: Q[] = [
  made('🪑', 'chair', 'wood'), made('🚪', 'door', 'wood'), made('🔑', 'key', 'metal'), made('🥄', 'spoon', 'metal'), made('📖', 'book', 'paper'), made('📰', 'newspaper', 'paper'), made('🫙', 'jar', 'glass'), made('🧣', 'scarf', 'wool'), made('🧤', 'glove', 'wool'),
  which('What can you see through?', 'glass', 'You can see through glass!'), which('What is soft and warm?', 'wool', 'Wool is soft and warm!'), which('What comes from a tree and is hard?', 'wood', 'Wood comes from a tree!'), which('What is easy to fold?', 'paper', 'Paper is easy to fold!', 'wool'), which('What is hard and shiny?', 'metal', 'Metal is hard and shiny!', 'glass'),
];

const DAY = o('☀️', 'Day');
const NIGHT = o('🌙', 'Night');
const dn = (q: string, e: string, night: boolean): Q => ({ from: 0, to: 1, pic: { s: 'sky', night, e }, q: `${q} Is it day or night?`, a: night ? NIGHT : DAY, no: [night ? DAY : NIGHT], p: night ? "It's night!" : "It's day!", again: 'Look at the sky!' });
const wake = (e: string, name: string, night: boolean): Q => ({ from: 1, to: 2, pic: P(e), q: `When does ${an(name)} wake up?`, a: night ? NIGHT : DAY, no: [night ? DAY : NIGHT], p: night ? `${cap(an(name))} wakes up at night!` : `${cap(an(name))} wakes up in the day!` });
const sky = (from: number, e: string, q: string, a: Opt, no: Opt[], p: string): Q => ({ from, to: 4, pic: P(e), q, a, no, p });
const SUN = o('☀️', 'the Sun');
const MOON = o('🌙', 'the Moon');
const EARTH = o('🌍', 'the Earth');
const DAYS: Q[] = [
  dn('The sun is up.', '🏫', false), dn('I see the stars.', '🌟', true), dn('I go to school.', '🎒', false), dn('I am sleeping.', '😴', true), dn('We play in the sun.', '⚽', false), dn('The moon is up.', '🦉', true),
  wake('🦉', 'owl', true), wake('🦇', 'bat', true), wake('🐔', 'chicken', false), wake('🦋', 'butterfly', false),
  sky(2, '🌍', 'What gives us light in the day?', SUN, [MOON, o('🔦', 'a torch')], 'The Sun gives us light!'),
  sky(2, '👤', 'When do you have a shadow?', o('☀️', 'on a sunny day'), [o('🌑', 'in the dark'), o('🌧️', 'on a rainy day')], 'You have a shadow on a sunny day!'),
  sky(2, '🧑‍🚀', 'Where do we live?', o('🌍', 'on the Earth'), [o('🌙', 'on the Moon'), o('☀️', 'on the Sun')], 'We live on the Earth!'),
  sky(3, '🌍', 'What goes around the Earth?', MOON, [SUN, o('⭐', 'a star')], 'The Moon goes around the Earth!'),
  sky(3, '🌍', 'What does the Earth go around?', SUN, [MOON, o('☁️', 'a cloud')], 'The Earth goes around the Sun!'),
  sky(3, '🌗', 'Why do we have day and night?', o('🌍', 'The Earth turns'), [o('😴', 'The Sun sleeps'), o('☁️', 'The clouds come')], 'The Earth turns! That is why we have day and night.'),
  sky(3, '🔭', 'Which one is the biggest?', SUN, [MOON, EARTH], 'The Sun is the biggest!'),
  sky(4, '🌍', 'How long is one turn of the Earth?', o('🕛', 'one day'), [o('📅', 'one year'), o('⏰', 'one minute')], 'One turn of the Earth is one day!'),
  sky(4, '☀️', 'What is the Sun?', o('⭐', 'a star'), [o('🪐', 'a planet'), o('🌙', 'a moon')], 'The Sun is a star!'),
];

const part = (p: 'roots' | 'stem' | 'leaf' | 'flower' | 'seed', label: string): Opt => ({ id: label, pic: { k: 'part', part: p }, label });
const PART = { roots: part('roots', 'roots'), stem: part('stem', 'stem'), leaf: part('leaf', 'leaves'), flower: part('flower', 'flower') };
const others = (x: Opt) => Object.values(PART).filter((y) => y !== x);
const FULL: Scene = { s: 'plant', stage: 4 };
const PARTS: Q[] = [
  { from: 2, to: 4, pic: FULL, q: 'Which part drinks water?', a: PART.roots, no: others(PART.roots), p: 'The roots drink water!', again: 'It is under the ground!' },
  { from: 2, to: 4, pic: FULL, q: 'Which part do bees visit?', a: PART.flower, no: others(PART.flower), p: 'Bees visit the flower!' },
  { from: 2, to: 4, pic: FULL, q: 'Which part catches the sunlight?', a: PART.leaf, no: others(PART.leaf), p: 'The leaves catch the sunlight!' },
  { from: 3, to: 4, pic: FULL, q: 'Which part holds the plant up?', a: PART.stem, no: others(PART.stem), p: 'The stem holds the plant up!' },
];
function grow(r: Rnd, lv: number): Round[] {
  const st = (stage: number, night = false): Scene => ({ s: 'plant', stage, night });
  const step = (at: Scene, after: Scene, q: string, a: Opt, no: Opt[], p: string): Round => ({ ...ask(r, lv, 'grow', { from: 0, to: 4, pic: at, q, a, no, p }), after }) as Round;
  return [
    step(st(0), st(1), "Let's grow a flower! What goes in the pot?", part('seed', 'a seed'), [o('⚽', 'a ball'), o('🧦', 'a sock')], 'The seed goes in the pot!'),
    step(st(1), st(2), 'The seed is thirsty. What does it need?', o('💧', 'water'), [o('🍕', 'pizza'), o('📕', 'a book')], 'The plant needs water!'),
    step(st(2, true), st(3), "It's dark here. What does the plant need?", o('☀️', 'sunlight'), [o('🧣', 'a scarf'), o('🛏️', 'a bed')], 'The plant needs sunlight!'),
    step(st(3), st(4), 'The plant is growing. What comes next?', part('flower', 'a flower'), [o('🐟', 'a fish'), o('🎩', 'a hat')], 'Look! A beautiful flower!'),
    ...quiz(r, lv, 'parts', PARTS, 3),
  ];
}

/* ------------------------------------------------------------------ at home */

const HUNT: { from: number; to: number; q: string; e: string; n: number; s: string }[] = [
  { from: 0, to: 2, q: 'Find something red!', e: '🔴', n: 1, s: "It's red." },
  { from: 0, to: 2, q: 'Find something blue!', e: '🔵', n: 1, s: "It's blue." },
  { from: 0, to: 1, q: 'Find something soft!', e: '🧸', n: 1, s: "It's soft." },
  { from: 0, to: 1, q: 'Find something big!', e: '🐘', n: 1, s: "It's big." },
  { from: 0, to: 2, q: 'Find two things you can eat!', e: '🍎', n: 2, s: 'I can eat it.' },
  { from: 1, to: 3, q: 'Find three round things!', e: '⚽', n: 3, s: "It's round." },
  { from: 1, to: 3, q: 'Find two things with a square!', e: '🟦', n: 2, s: "It's a square." },
  { from: 2, to: 4, q: 'Find two things made of wood!', e: '🪵', n: 2, s: "It's made of wood." },
  { from: 2, to: 4, q: 'Find two things made of metal!', e: '🔩', n: 2, s: "It's made of metal." },
  { from: 2, to: 4, q: 'Find something longer than your hand!', e: '✋', n: 1, s: "It's longer than my hand." },
  { from: 3, to: 4, q: 'Find something heavier than a book!', e: '📕', n: 1, s: "It's heavier than a book." },
  { from: 3, to: 4, q: 'Find three things with numbers on them!', e: '🔢', n: 3, s: 'It has numbers on it.' },
  { from: 3, to: 4, q: 'Find two things that need electricity!', e: '🔌', n: 2, s: 'It needs electricity.' },
  { from: 4, to: 4, q: 'Find something you can see through!', e: '🪟', n: 1, s: 'I can see through it.' },
];
const hunt = (r: Rnd, lv: number): Round[] =>
  mix(r, HUNT.filter((x) => lv >= x.from && lv <= x.to)).slice(0, 4).map((x): Round => ({ v: 'hunt', kind: 'hunt', count: x.n, e: x.e, prompt: x.q, praise: 'You found it! Good eyes!', again: '', say: x.s }));

/* ------------------------------------------------------------------ the list */

export type Strand = 'think' | 'maths' | 'science' | 'home';
export type Act = { id: string; strand: Strand; icon: string; title: string; vi: string; from: number; /** an older game with its own screen (Games) */ game?: boolean; make?: (r: Rnd, lv: number) => Round[] };
export const STRANDS: { id: Strand; icon: string; name: string; vi: string }[] = [
  { id: 'think', icon: '🧩', name: 'Think', vi: 'Tư duy' },
  { id: 'maths', icon: '🔢', name: 'Maths', vi: 'Toán' },
  { id: 'science', icon: '🔬', name: 'Science', vi: 'Khoa học' },
  { id: 'home', icon: '🏠', name: 'At home', vi: 'Chơi cùng bố mẹ' },
];
export const ACTS: Act[] = [
  { id: 'pattern', strand: 'think', icon: '🔮', title: "What's Next?", vi: 'quy luật', from: 0, make: pattern },
  { id: 'order', strand: 'think', icon: '🪜', title: 'In Order', vi: 'xếp thứ tự', from: 0, make: order },
  { id: 'path', strand: 'think', icon: '🧭', title: 'Guide Bix', vi: 'ra lệnh từng bước', from: 0, make: path },
  { id: 'sudoku', strand: 'think', icon: '🧩', title: 'Picture Puzzle', vi: 'sudoku hình', from: 0, make: sudoku },
  { id: 'house', strand: 'think', icon: '🏘️', title: 'Who Lives Here?', vi: 'suy luận', from: 0, make: houses },
  { id: 'sort', strand: 'think', icon: '🧺', title: 'Sort it!', vi: 'phân loại', from: 0, game: true },
  { id: 'maths', strand: 'maths', icon: '🔢', title: 'Maths', vi: 'đếm, cộng, trừ', from: 0, game: true },
  { id: 'shapes', strand: 'maths', icon: '🔺', title: 'Shapes', vi: 'hình khối', from: 0, make: shapes },
  { id: 'measure', strand: 'maths', icon: '📏', title: 'Measure', vi: 'so sánh, đo lường', from: 0, make: measure },
  { id: 'share', strand: 'maths', icon: '🍕', title: 'Fair Shares', vi: 'chia đều, phân số', from: 0, make: share },
  { id: 'shop', strand: 'maths', icon: '🪙', title: "Bix's Shop", vi: 'tiền', from: 0, make: shop },
  { id: 'chart', strand: 'maths', icon: '📊', title: 'Charts', vi: 'biểu đồ', from: 1, make: chart },
  { id: 'groups', strand: 'maths', icon: '🛍️', title: 'Groups', vi: 'phép nhân', from: 2, make: groups },
  { id: 'clock', strand: 'maths', icon: '🕐', title: 'What time?', vi: 'xem giờ', from: 2, game: true },
  { id: 'float', strand: 'science', icon: '🛟', title: 'Float or Sink?', vi: 'nổi hay chìm', from: 0, make: float },
  { id: 'grow', strand: 'science', icon: '🌱', title: 'Grow!', vi: 'cây lớn lên', from: 0, make: grow },
  { id: 'senses', strand: 'science', icon: '👃', title: 'Five Senses', vi: 'năm giác quan', from: 0, make: (r, lv) => quiz(r, lv, 'senses', SENSES, lv === 0 ? 4 : 6) },
  { id: 'alive', strand: 'science', icon: '🐾', title: 'Living Things', vi: 'sinh vật', from: 0, make: (r, lv) => quiz(r, lv, 'alive', ALIVE, lv === 0 ? 4 : 6) },
  { id: 'day', strand: 'science', icon: '🌗', title: 'Day and Night', vi: 'ngày, đêm, Trái Đất', from: 0, make: (r, lv) => quiz(r, lv, 'day', DAYS, lv === 0 ? 4 : 5) },
  { id: 'made', strand: 'science', icon: '🪵', title: 'Made Of', vi: 'chất liệu', from: 2, make: (r, lv) => quiz(r, lv, 'made', MATERIALS, 6) },
  { id: 'hunt', strand: 'home', icon: '🔎', title: 'Treasure Hunt', vi: 'tìm đồ trong nhà', from: 0, make: hunt },
];
export const actById = (id: string) => ACTS.find((a) => a.id === id);
export const actsFor = (lv: number) => ACTS.filter((a) => lv >= a.from);
/** The name a played activity is counted under (the older games keep theirs). */
export const playedAs = (a: Act) => (a.game ? a.id : `lab-${a.id}`);
export const isLabGame = (played: string) => ACTS.some((a) => playedAs(a) === played);

/** A small seeded generator, so the recording list and the printed sheets are the same each time. */
export function seeded(seed: number): Rnd {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Everything Bix can say in one round. */
export const roundLines = (x: Round): string[] => [x.prompt, x.praise, x.again, x.say, ...(x.v === 'sudoku' ? x.symbols.map((s) => `The ${s.name}!`) : [])].filter(Boolean);
/** Every line of the Brain Lab, for recording: the rounds are made again and again until nothing new comes. */
export function labLines(): string[] {
  const out = new Set<string>();
  for (const a of ACTS)
    for (let lv = a.from; a.make && lv < 5; lv++) {
      const r = seeded(lv * 1000 + a.id.length);
      for (let i = 0, quiet = 0; quiet < 400 && i < 6000; i++) {
        const before = out.size;
        for (const x of a.make(r, lv)) for (const l of roundLines(x)) for (const s of l.split(/(?<=[.!?…])\s+/)) out.add(s);
        quiet = out.size === before ? quiet + 1 : 0;
      }
    }
  return [...out];
}
