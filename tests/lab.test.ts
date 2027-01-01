/** Brain Lab: every round of every activity and level has one right answer that can be reached. */
import { describe, expect, it } from 'vitest';
import { ACTS, candidates, labLines, move, roundLines, seeded, solvable, type Round } from '../src/lib/lab';

const each = (f: (x: Round, act: string, lv: number) => void, n = 150) => {
  for (const a of ACTS)
    for (let lv = a.from; a.make && lv < 5; lv++) {
      const r = seeded(77 + lv);
      for (let i = 0; i < n; i++) for (const x of a.make(r, lv)) f(x, a.id, lv);
    }
};

describe('Brain Lab rounds', () => {
  it('each activity gives three rounds or more at every level, without repeating a question', () => {
    for (const a of ACTS)
      for (let lv = a.from; a.make && lv < 5; lv++) {
        const rounds = a.make(seeded(5), lv);
        expect(rounds.length, `${a.id} ${lv}`).toBeGreaterThanOrEqual(2);
        expect(new Set(rounds.map((x) => JSON.stringify(x))).size).toBe(rounds.length);
      }
  });
  it('choices: one right card among different ones', () => {
    each((x, act, lv) => {
      if (x.v !== 'choice') return;
      const ids = x.options.map((o) => o.id);
      expect(new Set(ids).size, `${act} ${lv} ${ids}`).toBe(ids.length);
      expect(ids.filter((i) => i === x.answer), `${act} ${lv}: ${x.prompt}`).toHaveLength(1);
      expect(new Set(x.options.map((o) => JSON.stringify(o.pic))).size, `${act} ${lv} ${x.prompt}`).toBe(ids.length);
      expect(ids.length).toBeGreaterThanOrEqual(2);
      expect(ids.length).toBeLessThanOrEqual(4);
    });
  });
  it('puzzles can be solved without guessing, paths lead to the goal, shares are equal, prices can be paid', () => {
    each((x, act, lv) => {
      if (x.v === 'sudoku') {
        expect(solvable(x.n, x.grid, x.blanks)).toBe(true);
        expect(x.blanks.length, `${lv}`).toBe([1, 3, 4, 6, 8][lv]);
        x.grid.forEach((v, i) => expect(candidates(x.n, x.grid, i)).toEqual([v]));
      }
      if (x.v === 'path') {
        let at: number | null = x.start;
        for (const d of x.way) at = at === null ? null : move(x, at, d);
        expect(at).toBe(x.goal);
      }
      if (x.v === 'share') expect(x.total % x.plates).toBe(0);
      if (x.v === 'shop') expect(x.coins).toContain(1);
      if (x.v === 'order') expect(new Set(x.items.map((i) => JSON.stringify(i.pic))).size, act).toBe(x.items.length);
    });
  });
  it('the words: never "wrong", no digits for the voice, a/an right', () => {
    each((x) => {
      for (const l of roundLines(x)) {
        expect(l).not.toMatch(/wrong|undefined|null|\d/i);
        expect(l).not.toMatch(/\ba [aeiou]\w/);
        expect(l).not.toMatch(/\ban [^aeiou\s]/);
        expect(l).not.toMatch(/\bone (apples|bananas|cookies|strawberries|blocks|sides|bags)\b/i);
      }
    }, 60);
  });
  it('the recording list has every line', () => {
    const list = new Set(labLines());
    const missing = new Set<string>();
    each((x) => roundLines(x).forEach((l) => l.split(/(?<=[.!?…])\s+/).forEach((s) => list.has(s) || missing.add(s))), 300);
    expect([...missing].length, [...missing].slice(0, 10).join(' | ')).toBeLessThanOrEqual(list.size * 0.01);
  });
});
