import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nightList, nightVolume } from '../src/lib/bedtime';
import { decoys, grew, GROWS, growDay, growLine, longest, pickGrows, pieces } from '../src/lib/grow';
import { ASKS, buildMine, END, MAX_MINE, myStories, saveMine, WHAT, WHERE, WHO } from '../src/lib/mystory';
import { getState, resetProgress, sanitizeState, today, update } from '../src/lib/storage';
import { todayPlan } from '../src/lib/today';
import { storiesOfLevel, topicsOfLevel } from '../src/content';

beforeEach(() => resetProgress(false));
const on = (day: string, fn: () => void) => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(`${day}T10:00:00`));
  fn();
  vi.useRealTimers();
};

describe('growing sentences', () => {
  it('grow by one piece, with a or an', () => {
    const cat = GROWS.find((x) => x.id === 'cat')!;
    expect([1, 2, 3, 4].map((n) => growLine(cat, n))).toEqual(['A cat.', 'A small cat.', 'The small cat is sleeping.', 'The small cat is sleeping on the bed.']);
    expect(growLine(GROWS.find((x) => x.id === 'elephant')!, 1)).toBe('An elephant.');
    expect(growLine(GROWS.find((x) => x.id === 'tiger')!, 2)).toBe('An orange tiger.');
  });
  it('the pieces in order make the sentence', () => {
    for (const x of GROWS) for (const n of [2, 3, 4]) {
      let at = 0;
      for (const p of pieces(x, n)) expect((at = growLine(x, n).indexOf(p.say, at))).toBeGreaterThanOrEqual(0);
    }
  });
  it('the other pictures differ in exactly one thing that the sentence says', () => {
    for (let i = 0; i < 20; i++) for (const x of GROWS) for (const n of [2, 3, 4]) {
      const d = decoys(x, n);
      expect(d).toHaveLength(2);
      for (const y of d) expect([y.e !== x.e, y.adj !== x.adj || !!y.dye, n >= 3 && y.act !== x.act, n >= 4 && y.place !== x.place].filter(Boolean)).toHaveLength(1);
      expect(JSON.stringify(d[0])).not.toBe(JSON.stringify(d[1]));
    }
  });
  it('grows only on its day, up to the length for the level, then comes back later and later', () => {
    const cat = GROWS[0];
    on('2027-03-01', () => {
      grew(cat, 2, 'L2');
      expect(getState().grow!.cat).toEqual({ size: 3, due: '2027-03-02' });
      grew(cat, 3, 'L2'); // the same day again: no faster
      expect(getState().grow!.cat.size).toBe(3);
    });
    on('2027-03-02', () => (grew(cat, 3, 'L2'), expect(getState().grow!.cat).toEqual({ size: 4, due: '2027-03-04' })));
    on('2027-03-04', () => (grew(cat, 4, 'L2'), expect(getState().grow!.cat).toEqual({ size: 4, due: '2027-03-11', full: 1 })));
    on('2027-03-11', () => (grew(cat, 4, 'L2'), expect(getState().grow!.cat.due).toBe('2027-04-01')));
    on('2027-03-12', () => (grew(GROWS[1], 2, 'L0'), expect(getState().grow!.dog).toEqual({ size: longest('L0'), due: '2027-03-19', full: 1 })));
  });
  it('a sentence due today comes before new ones; three different ones always', () => {
    update((s) => (s.grow = { bear: { size: 3, due: today() }, dog: { size: 4, due: '2099-01-01' } }));
    const p = pickGrows('L2');
    expect(p[0]).toMatchObject({ look: { id: 'bear' }, size: 3 });
    expect(new Set(p.map((x) => x.look.id)).size).toBe(3);
    expect(p.some((x) => x.look.id === 'dog')).toBe(false);
    expect(pickGrows('L0').every((x) => x.size === 2)).toBe(true);
  });
  it('is in Today after three lessons, every third day, in place of the speaking step', () => {
    update((s) => (s.settings.level = 'L2'));
    expect(growDay()).toBe(false);
    update((s) => topicsOfLevel('L2').slice(0, 3).forEach((t) => (s.topics[t.id] = { completed: 1, lastDone: '2026-01-01' })));
    const kinds = todayPlan().steps.map((x) => x.kind);
    expect(kinds).toContain('grow');
    expect(kinds).not.toContain('talk');
    update((s) => ((s.gameLast = { grow: today() }), delete s.today));
    expect(todayPlan().steps.map((x) => x.kind)).toContain('talk');
  });
});

describe('my stories', () => {
  it('every choice makes a whole story in both lengths', () => {
    for (const who of WHO) for (const where of WHERE) for (const what of WHAT) for (const end of END) for (const long of [true, false]) {
      const b = buildMine({ id: 'mine-1', who: who.id, where: where.id, what: what.id, end: end.id, long, day: '' })!;
      expect(b.pages).toHaveLength(6);
      for (const p of b.pages) expect(p.text, p.text).toMatch(/^[A-Z][^]*[.!]$/);
      expect(b.pages.map((p) => p.text).join(' ')).not.toMatch(/undefined|\ba [aeiou]/);
    }
  });
  it('the youngest get shorter sentences', () => {
    const at = (long: boolean) => buildMine({ id: 'mine-1', who: 'cat', where: 'park', what: 'box', end: 'dance', long, day: '' })!.pages.map((p) => p.text.split(' ').length);
    expect(Math.max(...at(false))).toBeLessThanOrEqual(6);
    expect(at(true).reduce((a, b) => a + b)).toBeGreaterThan(at(false).reduce((a, b) => a + b));
  });
  it('are kept, newest last, up to the limit, and never with the same id', () => {
    for (let i = 0; i < MAX_MINE + 3; i++) saveMine({ who: 'cat', where: 'park', what: 'box', end: 'bus' }, false);
    const ids = myStories().map((m) => m.id);
    expect(ids).toHaveLength(MAX_MINE);
    expect(new Set(ids).size).toBe(MAX_MINE);
    expect(ids[ids.length - 1]).toBe(`mine-${MAX_MINE + 3}`);
  });
  it('a damaged save does no harm', () => {
    const s = sanitizeState({ mine: [null, 3, { id: 'mine-1' }, { id: 'mine-2', who: 'cat', where: 'park', what: 'box', end: 'bus', day: '2027-01-01' }, { id: 'x', who: 'a', where: 'b', what: 'c', end: 'd', day: '' }], grow: { cat: { size: 9, due: '2027-01-01' }, dog: { size: 3, due: '2027-01-01' }, pig: null } });
    expect(s.mine!.map((m) => m.id)).toEqual(['mine-2']);
    expect(Object.keys(s.grow!)).toEqual(['dog']);
    expect(buildMine({ id: 'mine-1', who: 'unicorn', where: 'park', what: 'box', end: 'bus', day: '' })).toBeNull();
  });
  it('four questions, each with something to hear', () => expect(ASKS.every((q) => q.ask.endsWith('?') && q.list.every((x) => x.say && x.icon))).toBe(true));
});

describe('bedtime', () => {
  it('the first evening already has stories', () => {
    const l = nightList('L0');
    expect(l.length).toBeGreaterThanOrEqual(4);
    expect(l.every((x) => x.kind === 'story' && x.lines.length > 3)).toBe(true);
  });
  it('tells only what the child knows: own story first, then stories and songs of finished units', () => {
    const open = storiesOfLevel('L1').slice(0, 3);
    update((s) => open.forEach((x) => (s.topics[x.unit] = { completed: 1 })));
    saveMine({ who: 'frog', where: 'moon', what: 'egg', end: 'ice' }, false);
    const l = nightList('L1');
    expect(l[0].title).toBe('The Frog and the Egg');
    const titles = new Set(open.map((x) => x.title));
    expect(l.filter((x) => titles.has(x.title))).toHaveLength(3);
    for (const x of l.filter((y) => y.kind === 'song')) expect(getState().topics[x.topic!.id]?.completed).toBe(1);
  });
  it('gets softer, never silent', () => {
    expect(nightVolume(0, 100)).toBe(1);
    expect(nightVolume(50, 100)).toBeLessThan(nightVolume(10, 100));
    expect(nightVolume(500, 100)).toBeCloseTo(0.45);
  });
});
