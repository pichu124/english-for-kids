import { beforeEach, describe, expect, it } from 'vitest';
import { endingsOf, FILMS, filmLines, readCast, sawEnding, seenEndings, SETS } from '../src/lib/film';
import { voicePart } from '../src/lib/recorder';
import { compare, inBag, MAX_OF, orderFor, shelfFor, shopById, shopDone, shopLines, shopOpen, SHOPS } from '../src/lib/shop';
import { normalize } from '../src/lib/match';
import { getState, resetProgress, sanitizeState } from '../src/lib/storage';

beforeEach(() => resetProgress());

describe('My Shop', () => {
  it('every order can be made from the shelf, and every line is in the recording list', () => {
    const all = new Set(shopLines());
    for (const shop of SHOPS)
      for (let lv = 0; lv < 5; lv++)
        for (let k = 0; k < 120; k++) {
          const o = orderFor(shop, lv, k % 5);
          const shelf = shelfFor(shop, o, lv);
          expect(shelf.length).toBe(lv < 2 ? 4 : lv === 2 ? 6 : 8);
          expect(new Set(shelf.map((x) => x.id)).size).toBe(shelf.length);
          for (const [id, n] of Object.entries(o.want)) {
            expect(shelf.some((x) => x.id === id), id).toBe(true);
            expect(n >= 1 && n <= MAX_OF).toBe(true);
            for (let i = 1; i <= n; i++) expect(all.has(inBag(i, shelf.find((x) => x.id === id)!))).toBe(true);
          }
          for (const l of o.lines) expect(all.has(l), l).toBe(true);
        }
  });
  it('grows with the level: one thing, how many, two things, a change of mind', () => {
    const fruit = shopById('fruit')!;
    for (let k = 0; k < 40; k++) {
      expect(Object.values(orderFor(fruit, 0, k).want)).toEqual([1]);
      expect(Object.values(orderFor(fruit, 1, k).want)[0]).toBeGreaterThan(1);
      expect(Object.keys(orderFor(fruit, 2, 1).want).length).toBe(2);
      const o = orderFor(fruit, 4, 1);
      expect(Object.keys(o.want).length).toBe(3);
      const not = o.lines.find((l) => l.startsWith('Not'))!;
      const now = o.lines[o.lines.length - 1];
      expect(o.lines).toContain('Oh, sorry!');
      expect(normalize(not)).not.toContain(normalize(now).replace(/ please$/, ''));
    }
    // toys: a changed mind is about the colour of the same thing, and the first one is no longer wanted
    for (let k = 0; k < 40; k++) {
      const o = orderFor(shopById('toy')!, 4, 1);
      const old = o.lines.find((l) => l.startsWith('Not'))!.replace(/^Not a |\.$/g, '');
      expect(o.want[old]).toBeUndefined();
      expect(Object.keys(o.want).length).toBe(3);
    }
  });
  it('compares the bag with the order', () => {
    expect(compare({ apple: 2 }, { apple: 1, pear: 1 })).toEqual({ more: ['apple'], less: ['pear'] });
    expect(compare({ apple: 2 }, { apple: 2, pear: 0 })).toEqual({ more: [], less: [] });
  });
  it('the next shop opens after a day in the one before', () => {
    expect(SHOPS.map(shopOpen)).toEqual([true, false, false]);
    shopDone(SHOPS[0]);
    expect(SHOPS.map(shopOpen)).toEqual([true, true, false]);
  });
});

describe('Bix Films', () => {
  it.each(FILMS.map((f) => [f.id, f] as const))('%s: every way leads to an ending, four in all', (_, f) => {
    const reached = new Set<string>();
    const walk = (id: string, seen: string[]) => {
      const p = f.parts[id];
      expect(p, id).toBeTruthy();
      expect(seen).not.toContain(id);
      reached.add(id);
      expect(!!p.ask).not.toBe(!!p.end);
      p.ask?.options.forEach((o) => walk(o.to, [...seen, id]));
    };
    walk('start', []);
    expect([...reached].sort()).toEqual(Object.keys(f.parts).sort());
    expect(endingsOf(f).length).toBe(4);
  });
  it('every picture can be drawn and stays in the frame at the end of its movement or leaves on purpose', () => {
    for (const s of Object.values(SETS)) expect(readCast(s.deco).length).toBeGreaterThan(0);
    for (const f of FILMS)
      for (const p of Object.values(f.parts))
        for (const s of p.shots) {
          const cast = readCast(s.cast);
          expect(cast.length, s.say).toBeGreaterThan(0);
          expect(cast.filter((a) => a.e === 'bix').length, s.say).toBeLessThan(2); // there is one Bix
          for (const a of cast) if (a.toX >= 0 && a.toX <= 100) expect(a.toY + a.k, `${s.say} ${a.e}`).toBeLessThanOrEqual(106);
        }
  });
  it('the two answers are never mixed up, and both of their buttons are understood', () => {
    for (const f of FILMS)
      for (const p of Object.values(f.parts)) {
        if (!p.ask) continue;
        const hit = (o: { words: string[] }, said: string) => o.words.some((w) => ` ${normalize(said)} `.includes(` ${normalize(w)} `));
        const [a, b] = p.ask.options;
        for (const [x, y] of [[a, b], [b, a]])
          for (const said of [x.say, x.short]) {
            expect(hit(x, said), said).toBe(true);
            expect(hit(y, said), `${said} / ${y.say}`).toBe(false);
          }
      }
  });
  it('tells it without digits, and never "wrong"', () => {
    for (const l of [...filmLines(), ...shopLines()]) expect(l).not.toMatch(/\d|wrong/i);
  });
  it('remembers the endings that were found', () => {
    sawEnding(FILMS[0], 'big');
    sawEnding(FILMS[0], 'big');
    sawEnding(FILMS[0], 'fly');
    expect(seenEndings(FILMS[0])).toEqual(['big', 'fly']);
  });
  it('a damaged save does no harm', () => {
    const s = sanitizeState({ ...getState(), shops: { fruit: 2, cake: 'x' }, films: { egg: ['big'], cake: 3, noise: [1] } } as never);
    expect(s.shops).toEqual({ fruit: 2 });
    expect(s.films).toEqual({ egg: ['big'] });
  });
});

describe('Echo: finding the voice in a recording', () => {
  const rate = 16000;
  const sound = (amp: number) => Float32Array.from({ length: rate * 3 }, (_, i) => (i > rate && i < rate * 2 ? amp * Math.sin(i / 8) : 0.0005 * Math.sin(i)));
  it('cuts off the quiet start and end and makes a soft voice louder', () => {
    const p = voicePart(sound(0.1), rate)!;
    expect(p.from).toBeGreaterThan(0.8);
    expect(p.from).toBeLessThan(1);
    expect(p.length).toBeLessThan(1.5);
    expect(p.gain).toBeCloseTo(6, 0);
    expect(voicePart(sound(0.8), rate)!.gain).toBeLessThan(1.2);
  });
  it('knows when nobody spoke', () => expect(voicePart(sound(0), rate)).toBeNull());
});
