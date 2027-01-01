import { beforeEach, describe, expect, it, vi } from 'vitest';
import { topicsOfLevel, topics, stories, topicById } from '../src/content';
import { labLevel, labPlayed, labRound, labStep, MAX_STEP } from '../src/lib/labstep';
import { canSimpleHome, simpleHome } from '../src/lib/level';
import { getState, sanitizeState, today, update } from '../src/lib/storage';
import { growingMap, nextVisit, todayPlan, VISIT_STEPS } from '../src/lib/today';

const reset = (level: string) => update((s) => Object.assign(s, { topics: {}, lab: {}, today: undefined, settings: { ...s.settings, level, simpleHome: undefined } }));

describe('3–5 years: a unit is three visits (listen, play, say)', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['Date'] }));
  for (const level of ['L0', 'L1'])
    it(`${level}: every unit is heard, then played, then said, about three days a unit`, () => {
      reset(level);
      const log: [string, number, number][] = [];
      const units = topicsOfLevel(level).length;
      for (let d = 0; d < units * 3 + 6; d++) {
        vi.setSystemTime(new Date(2027, 5, 1 + d, 9)); // no Tết in these months
        const v = nextVisit(level)!;
        if (!v.visit) continue; // a gap day at the very end: a whole unit again
        log.push([v.topic.id, v.visit, d]);
        update((s) => void (s.topics[v.topic.id] = { completed: v.visit!, lastDone: today() }));
      }
      for (const t of topicsOfLevel(level)) {
        const days = log.filter((x) => x[0] === t.id);
        expect(days.map((x) => x[1]), t.id).toEqual([1, 2, 3]);
        expect(days[2][2] - days[1][2], t.id).toBeGreaterThanOrEqual(2);
        expect(days[2][2] - days[0][2], t.id).toBeLessThanOrEqual(10);
      }
      vi.useRealTimers();
    });
  it('the plan of the day carries the visit; older levels are as before', () => {
    vi.setSystemTime(new Date(2027, 5, 1, 9));
    reset('L0');
    expect(todayPlan().steps.find((x) => x.kind === 'lesson')).toMatchObject({ visit: 1 });
    reset('L2');
    expect(todayPlan().steps.find((x) => x.kind === 'lesson')?.visit).toBeUndefined();
    vi.useRealTimers();
  });
  it('each visit is short and the unit is whole over the three', () => {
    expect(new Set(Object.values(VISIT_STEPS).flat())).toEqual(new Set(['listen', 'do-it', 'chant', 'peek', 'tap-picture', 'say']));
  });
  it('enough to learn: 25 units for each of the two levels, half of them with a story', () => {
    for (const level of ['L0', 'L1']) {
      const mine = topics.filter((t) => t.level === level && !t.season);
      expect(mine.length, level).toBeGreaterThanOrEqual(25);
      expect(stories.filter((s) => topicById(s.unit)?.level === level).length, level).toBeGreaterThanOrEqual(12);
    }
  });
  it('the map grows: units done and the next two', () => {
    reset('L0');
    const all = topicsOfLevel('L0');
    expect(growingMap(all).map((t) => t.id)).toEqual(all.slice(0, 2).map((t) => t.id));
    update((s) => void (s.topics[all[0].id] = { completed: 1 }));
    expect(growingMap(all)).toHaveLength(3);
  });
  it('few buttons only for the youngest, and the parent can have them all', () => {
    reset('L1');
    expect(simpleHome()).toBe(true);
    update((s) => void (s.settings.simpleHome = false));
    expect(simpleHome()).toBe(false);
    expect(canSimpleHome('L2')).toBe(false);
  });
});

describe('Brain Lab follows the child', () => {
  beforeEach(() => reset('L2'));
  it('two good plays in a row: harder; a hard play: easier at once; each activity on its own', () => {
    labPlayed('pattern', 6, 6);
    expect(labStep('pattern')).toBe(0);
    labPlayed('pattern', 5, 6);
    expect(labStep('pattern')).toBe(1);
    expect(labLevel('pattern')).toBe(3);
    expect(labStep('order')).toBe(0);
    labPlayed('pattern', 2, 6);
    expect(labStep('pattern')).toBe(0);
  });
  it('a middling play breaks the run and changes nothing', () => {
    for (const n of [6, 4, 6, 4, 6]) labPlayed('pattern', n, 6);
    expect(labStep('pattern')).toBe(0);
  });
  it('stays in range: never under the activity, never past reading for the youngest', () => {
    for (let i = 0; i < 12; i++) labPlayed('made', 0, 6, 2);
    expect(labStep('made', 2)).toBe(0);
    for (let i = 0; i < 12; i++) labPlayed('maths', 0, 6);
    expect(labStep('maths')).toBe(-MAX_STEP);
    reset('L1');
    for (let i = 0; i < 12; i++) labPlayed('maths', 6, 6);
    expect(labLevel('maths')).toBe(2);
    reset('L4');
    for (let i = 0; i < 12; i++) labPlayed('maths', 6, 6);
    expect(labLevel('maths')).toBe(4);
  });
  it('a new level starts from that level', () => {
    labPlayed('maths', 0, 6);
    expect(labStep('maths')).toBe(-1);
    update((s) => void (s.settings.level = 'L3'));
    expect(labStep('maths')).toBe(0);
  });
  it('old and damaged saves still open', () => {
    const s = sanitizeState({ lab: { a: { right: 3, asked: 5 }, b: { right: 1, asked: 2, step: 'x', lv: 2 }, c: { right: 9, asked: 2 } }, settings: { simpleHome: 'yes' } });
    expect(s.lab).toEqual({ a: { right: 3, asked: 5 }, b: { right: 1, asked: 2, lv: 2 } });
    expect(s.settings.simpleHome).toBeUndefined();
    labRound('maths', true);
    expect(getState().lab?.maths).toMatchObject({ right: 1, asked: 1 });
  });
});
