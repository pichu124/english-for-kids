/** Faults found by the role reviews (January 2027): each has a test so it does not come back. */
import { describe, expect, it } from 'vitest';
import { topics, topicsOfLevel } from '../src/content';
import { goesAway, THINGS } from '../src/screens/games3';
import { buildTest, truthAble, typeable } from '../src/lib/mocktest';
import { placementWords } from '../src/screens/placement';
import { buildReview, recordIfDue, recordReview } from '../src/lib/review';
import { completeTodayStep, finishToday, startTodayStep } from '../src/lib/today';
import { getState, today, update } from '../src/lib/storage';

describe('grammar of built lines', () => {
  it('one frog jumps away, two frogs jump away', () => {
    const frog = THINGS.find((t) => t.one === 'frog')!;
    const bird = THINGS.find((t) => t.one === 'bird')!;
    expect(goesAway(1, frog)).toBe('One jumps away!');
    expect(goesAway(1, bird)).toBe('One flies away!');
    expect(goesAway(2, frog)).toBe('Two jump away!');
  });
});

describe('mock tests', () => {
  it('yes/no questions are statements about the picture', () => {
    for (const level of ['L3', 'L4']) {
      const pool = topicsOfLevel(level).flatMap((topic) => topic.words.map((word) => ({ topic, word })));
      expect(pool.filter(truthAble).length, level).toBeGreaterThan(20);
      expect(pool.filter(typeable).length, level).toBeGreaterThan(20);
      for (let i = 0; i < 40; i++)
        for (const q of buildTest(level)) if (q.kind === 'yes-no') expect(q.sentence).toMatch(/^(?!(I've|You've|Turn|Go|Put|Let's|Don't)\b).*\.$/);
      expect(buildTest(level).filter((q) => q.kind === 'yes-no')).toHaveLength(3);
    }
  });
  it('the placement quiz does not ask for words a picture cannot show', () => {
    const past = new Set(topics.filter((t) => /^(past\d?|ever|compare)$/.test(t.topic)).flatMap((t) => t.words));
    for (const l of ['L3', 'L4']) expect(placementWords(l).filter((w) => past.has(w))).toEqual([]);
  });
});

describe('reviews', () => {
  const words = topicsOfLevel('L3').slice(0, 6).flatMap((t) => t.words.map((w) => `${t.id}/${w.id}`));
  it('the least known words come first, and a big pile gives a longer session', () => {
    update((s) => words.forEach((k, i) => (s.review[k] = { box: i < 4 ? 1 : 3, due: i < 4 ? today() : '2020-01-01' })));
    const r = buildReview('L3')!;
    expect(r.topic.words.length).toBe(10);
    expect([...r.keys.values()].slice(0, 4).sort()).toEqual(words.slice(0, 4).sort());
  });
  it('extra practice never moves a word that is not due', () => {
    recordReview(words[0], true);
    const before = { ...getState().review[words[0]] };
    recordIfDue(words[0], true);
    expect(getState().review[words[0]]).toEqual(before);
  });
});

describe('Today', () => {
  it('the star is counted when the last activity ends, also if the rest screen comes first', () => {
    const n = getState().todayDays ?? 0;
    update((s) => (s.today = { day: today(), steps: [{ kind: 'hello', done: true }, { kind: 'fun', id: 'game:maths' }] }));
    startTodayStep(1);
    completeTodayStep();
    expect(getState().today?.finished).toBe(true);
    expect(getState().todayDays).toBe(n + 1);
    expect(finishToday()).toBe(true); // the celebration, once
    expect(finishToday()).toBe(false);
    expect(getState().todayDays).toBe(n + 1);
  });
});
