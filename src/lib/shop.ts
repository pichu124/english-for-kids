/**
 * 🛒 My Shop: customers come and say what they want, the child finds it on the shelf and hands it over.
 * The listening grows with the level: one thing → how many → two things → a whole order → a customer
 * who changes their mind. Toys add colours ("a red car", not the blue one).
 * Every line is a sentence of its own, so a few hundred recordings make every order.
 */
import { shuffle } from './dom';
import { numWord } from './numbers';
import { getState, update } from './storage';

export type Good = { id: string; one: string; many: string; icon: string; hue?: string };
export type Shop = { id: 'fruit' | 'cake' | 'toy'; title: string; icon: string; color: string; goods: Good[] };
/** What a customer wants (good id → how many) and how they say it, sentence by sentence. */
export type Order = { want: Record<string, number>; lines: string[] };

const g = (one: string, icon: string, many = `${one}s`): Good => ({ id: one, one, many, icon });
const TOYS: [string, string][] = [['car', '🚗'], ['ball', '⚽'], ['balloon', '🎈'], ['robot', '🤖'], ['boat', '⛵'], ['bear', '🧸']];
const COLOURS = ['red', 'blue', 'green', 'yellow'];
export const SHOPS: Shop[] = [
  { id: 'fruit', title: 'Fruit Shop', icon: '🍎', color: '#d8f5c8', goods: [g('apple', '🍎'), g('banana', '🍌'), g('orange', '🍊'), g('mango', '🥭', 'mangoes'), g('pear', '🍐'), g('lemon', '🍋'), g('strawberry', '🍓', 'strawberries'), g('watermelon', '🍉')] },
  { id: 'cake', title: 'Cake Shop', icon: '🍰', color: '#ffe0ec', goods: [g('cake', '🎂'), g('cookie', '🍪'), g('donut', '🍩'), g('pie', '🥧'), g('pizza', '🍕'), g('sandwich', '🥪', 'sandwiches'), g('ice cream', '🍦'), g('egg', '🥚')] },
  { id: 'toy', title: 'Toy Shop', icon: '🧸', color: '#dbe8ff', goods: TOYS.flatMap(([t, icon]) => COLOURS.map((c): Good => ({ id: `${c} ${t}`, one: `${c} ${t}`, many: `${c} ${t}s`, icon, hue: c }))) },
];
export const shopById = (id: string) => SHOPS.find((s) => s.id === id);
export const CUSTOMERS = ['🐻', '🐰', '🐱', '🐸', '🐵', '🦊', '👵', '👴', '👧', '👦', '🐼', '🦁'];
/** More than this of one thing does not fit into the bag. */
export const MAX_OF = 5;

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** "an apple", "two apples" */
export const qty = (n: number, x: Good) => (n === 1 ? `${/^[aeiou]/.test(x.one) ? 'an' : 'a'} ${x.one}` : `${numWord(n)} ${x.many}`);
/** What the child hears when a thing goes into the bag: "Two apples!" */
export const inBag = (n: number, x: Good) => `${cap(qty(n, x))}!`;
const say = {
  please: (n: number, x: Good) => `${cap(qty(n, x))}, please!`,
  have: (n: number, x: Good) => `Do you have ${qty(n, x)}?`,
  like: (n: number, x: Good) => `I'd like ${qty(n, x)}, please.`,
  could: (n: number, x: Good) => `Could I have ${qty(n, x)}, please?`,
  and: (n: number, x: Good) => `And ${qty(n, x)}!`,
  oh: (n: number, x: Good) => `Oh, and ${qty(n, x)}!`,
  not: (n: number, x: Good) => `Not ${qty(n, x)}.`,
};

const rnd = (n: number) => Math.floor(Math.random() * n);

/** The order of customer number `i` (from 0) at level index `lv` (0–4). The first one is always the easiest. */
export function orderFor(shop: Shop, lv: number, i: number): Order {
  const toys = shop.id === 'toy';
  const most = lv === 0 || toys ? 1 : lv < 3 ? 3 : lv === 3 ? 4 : MAX_OF;
  const kinds = lv < 2 || i === 0 ? 1 : lv === 2 ? 2 : lv === 3 ? 2 + (i % 2) : 3;
  const picked = shuffle(shop.goods).slice(0, kinds);
  // numbers are the point of level 1 and up: not "an apple" every time
  const n = picked.map((_, k) => (most === 1 ? 1 : k === 0 ? 2 + rnd(most - 1) : 1 + rnd(most)));
  const first = lv < 2 ? say.please : lv === 2 ? (toys ? say.have : say.please) : lv === 3 ? say.like : say.could;
  const lines = picked.map((x, k) => (k === 0 ? first : k === 1 ? say.and : say.oh)(n[k], x));
  // the oldest: a customer who changes their mind, so one listens to the end
  if (lv === 4 && i % 2 === 1) {
    if (toys) {
      const other = shop.goods.find((x) => x.icon === picked[0].icon && !picked.includes(x))!;
      lines.push('Oh, sorry!', say.not(1, picked[0]), say.please(1, other));
      picked[0] = other;
    } else {
      const now = (n[0] % MAX_OF) + 1;
      lines.push('Oh, sorry!', say.not(n[0], picked[0]), say.please(now, picked[0]));
      n[0] = now;
    }
  }
  return { want: Object.fromEntries(picked.map((x, k) => [x.id, n[k]])), lines };
}

/** What stands on the shelf: all that is wanted, and things that are easily mixed up with it. */
export function shelfFor(shop: Shop, order: Order, lv: number): Good[] {
  const size = lv < 2 ? 4 : lv === 2 ? 6 : 8;
  const wanted = shop.goods.filter((x) => order.want[x.id]);
  const rest = shuffle(shop.goods.filter((x) => !order.want[x.id]));
  // toys: the same thing in another colour and another thing in the same colour come first
  const near = (x: Good) => (x.hue && wanted.some((w) => w.icon === x.icon || w.hue === x.hue) ? 0 : 1);
  return shuffle([...wanted, ...rest.sort((a, b) => near(a) - near(b)).slice(0, size - wanted.length)]);
}

/** Good ids that are still missing, and those there are too many of. */
export function compare(want: Record<string, number>, bag: Record<string, number>): { more: string[]; less: string[] } {
  const ids = [...new Set([...Object.keys(want), ...Object.keys(bag)])];
  return { more: ids.filter((x) => (bag[x] ?? 0) < (want[x] ?? 0)), less: ids.filter((x) => (bag[x] ?? 0) > (want[x] ?? 0)) };
}

/** Days the shops were run; the next shop opens after the first good day in the one before. */
export const shopDays = (id: string) => getState().shops?.[id] ?? 0;
export const shopOpen = (s: Shop) => SHOPS.indexOf(s) === 0 || shopDays(s.id) > 0 || shopDays(SHOPS[SHOPS.indexOf(s) - 1].id) > 0;
export const shopDone = (s: Shop) => update((st) => (st.shops = { ...(st.shops ?? {}), [s.id]: (st.shops?.[s.id] ?? 0) + 1 }));

/** Every line a customer can say (scripts/voice-code-lines.mjs). */
export function shopLines(): string[] {
  const out = new Set<string>(['Oh, sorry!']);
  for (const s of SHOPS) {
    out.add(`${s.title}!`);
    for (const x of s.goods)
      for (let n = 1; n <= MAX_OF; n++) {
        out.add(inBag(n, x));
        if (s.id === 'toy' && n > 1) continue;
        for (const [k, f] of Object.entries(say)) if (k !== 'have' || s.id === 'toy') out.add(f(n, x));
      }
  }
  return [...out];
}
