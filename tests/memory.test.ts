import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { inSeason, seasonalUnits, storiesOfLevel, topicById, topics, topicsOfLevel, unitsToShow } from '../src/content';
import { moveFor } from '../src/art/moves';
import { buildReview, dueForGame, dueWords, INTERVALS, nameable, recordGame, recordReview } from '../src/lib/review';
import { getState, update } from '../src/lib/storage';
import { ACTS, playedAs } from '../src/lib/lab';
import { resolveFun, speakingStep, storyToReread, suggestedTopic } from '../src/lib/today';
import missions from '../content/missions.json';
import talk from '../content/talk.json';

const due = (key: string, box = 1, day = '2000-01-01') => update((s) => void (s.review[key] = { box, due: day }));
const plan = { day: '', steps: [] };
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 9, 7, 9)); // a Wednesday, far from Tết
  update((s) => {
    s.review = {};
    s.words = {};
    s.topics = {};
    s.storiesRead = {};
    s.storyLast = {};
    s.lastFree = undefined;
    s.phonics = {};
    s.talk = {};
    s.settings.level = 'L2';
  });
});
afterEach(() => vi.useRealTimers());

describe('review', () => {
  it('keeps going after two weeks: 30 and 60 days', () => {
    expect(INTERVALS).toEqual([1, 2, 4, 7, 14, 30, 60]);
    due('animals/dog', 7);
    recordReview('animals/dog', true);
    expect(getState().review['animals/dog']).toEqual({ box: 7, due: '2026-12-06' });
    recordReview('animals/dog', false);
    expect(getState().review['animals/dog'].box).toBe(1);
  });
  it('brings back words of the levels below, three at most, never of a level above', () => {
    for (const w of topicById('animals')!.words) due(`animals/${w.id}`);
    for (const w of topicById('l1-clothes')!.words) due(`l1-clothes/${w.id}`);
    for (const w of topicById('l3-sea')!.words) due(`l3-sea/${w.id}`);
    expect(dueWords('L2').some((d) => d.topic.level === 'L3')).toBe(false);
    const levels = buildReview('L2')!.topic.words.map((w) => topicById(buildReview('L2')!.keys.get(w.id)!.split('/')[0])!.level);
    expect(levels.filter((l) => l === 'L1')).toHaveLength(3);
    expect(levels.filter((l) => l === 'L2').length).toBeGreaterThanOrEqual(3);
  });
  it('a Tết word comes back after Tết, at the next level too', () => {
    due('l1-tet/lantern');
    expect(dueWords('L1').map((d) => d.key)).toContain('l1-tet/lantern');
    expect(dueWords('L2').map((d) => d.key)).toContain('l1-tet/lantern');
  });
  it('the same word due in two units is reviewed once', () => {
    due('animals/dog', 2);
    due('l0-animals/dog', 1);
    recordReview('animals/dog', true);
    expect(dueWords('L2')).toHaveLength(0);
  });
  it('asks "What\'s this?" only for things known a while, and not at level 0', () => {
    for (const id of ['dog', 'cat', 'fish']) due(`animals/${id}`, 3);
    for (const id of ['bird', 'duck', 'cow']) due(`animals/${id}`, 1);
    const r = buildReview('L2')!;
    expect(r.topic.steps).toEqual(['recall', 'tap-picture']);
    expect([...r.topic.recall!].sort()).toEqual(['cat', 'dog', 'fish']);
    for (const w of topicById('l0-animals')!.words) due(`l0-animals/${w.id}`, 5);
    expect(buildReview('L0')!.topic.steps).toEqual(['tap-picture']);
    expect(topicById('l1-feelings')!.words.some(nameable)).toBe(false);
  });
  it('games: due words first, and finding one counts as its review', () => {
    due('animals/dog', 2);
    expect(dueForGame('L2', 3).map((w) => w.id)).toEqual(['dog']);
    const dog = dueForGame('L2', 3)[0];
    recordGame('L2', dog, true);
    expect(getState().review['animals/dog'].box).toBe(3);
    recordGame('L2', dog, true); // not due any more: nothing changes
    expect(getState().review['animals/dog'].box).toBe(3);
  });
});

describe('Today', () => {
  it('a story comes back on two later days, taking turns with a game', () => {
    const st = storiesOfLevel('L2')[0];
    update((s) => {
      s.topics[st.unit] = { completed: 1 };
      s.storiesRead = { [st.id]: 1 };
      s.storyLast = { [st.id]: '2026-10-06' };
    });
    expect(storyToReread()).toBeUndefined(); // yesterday: too soon
    update((s) => void (s.storyLast = { [st.id]: '2026-10-04' }));
    expect(resolveFun(plan)).toBe(`story:${st.id}`);
    update((s) => void (s.lastFree = 'story'));
    expect(resolveFun(plan)).toMatch(/^game:/);
    update((s) => {
      s.lastFree = 'game';
      s.storiesRead = { [st.id]: 3 };
    });
    expect(resolveFun(plan)).toMatch(/^game:/); // three times is enough
  });
  it('every other free slot is the Brain Lab, a new strand each time', () => {
    update((s) => {
      s.labTurn = true;
      s.gameLast = {};
    });
    const strand = (id: string) => ACTS.find((a) => `lab:${a.id}` === id || `game:${a.id}` === id)!;
    const got = ['2026-10-01', '2026-10-02', '2026-10-03'].map((d) => {
      const a = strand(resolveFun(plan));
      update((s) => void (s.gameLast![playedAs(a)] = d));
      return a.strand;
    });
    expect(new Set(got)).toEqual(new Set(['think', 'maths', 'science'])); // never the ones that need a grown-up
    update((s) => void (s.labTurn = false));
    expect(ACTS.some((a) => resolveFun(plan) === `lab:${a.id}`)).toBe(false);
  });
  it('speaking practice on Tuesday and Friday only; Tell Bix! on Sunday', () => {
    update((s) => void (s.settings.level = 'L3'));
    const week = [4, 5, 6, 7, 8, 9, 10].map((d) => (vi.setSystemTime(new Date(2026, 9, d, 9)), speakingStep('L3')!.split(':')[0]));
    expect(week).toEqual(['tell', 'chat', 'practice', 'chat', 'teach', 'practice', 'chat']);
  });
});

describe('Tết', () => {
  const tet = new Date(2027, 1, 6); // 6 February 2027
  it('shows its units only around Tết, and never counts them for the certificate', () => {
    expect(inSeason('tet')).toBe(false);
    expect(unitsToShow('L1').some((t) => t.season)).toBe(false);
    vi.setSystemTime(tet);
    expect(inSeason('tet')).toBe(true);
    for (const lv of ['L0', 'L1', 'L2']) {
      expect(seasonalUnits(lv), lv).toHaveLength(1);
      expect(suggestedTopic(lv)?.season, lv).toBe('tet');
      expect(topicsOfLevel(lv).some((t) => t.season), lv).toBe(false);
    }
    expect(storiesOfLevel('L1').some((s) => s.unit === 'l1-tet')).toBe(true);
    update((s) => void (s.topics['l1-tet'] = { completed: 1 }));
    expect(suggestedTopic('L1')?.season).toBeUndefined(); // once is enough
  });
});

describe('moving and speaking', () => {
  it('every command has a movement; animal sounds may be a little dance', () => {
    const dancing = topics.flatMap((t) => t.actions).filter((a) => moveFor(a.say) === 'dance' && !/dance|like (a|the)|chin/i.test(a.say));
    expect(dancing.map((a) => a.say)).toEqual([]);
  });
  it('missions belong to a unit and are safe to do alone at home', () => {
    for (const [id, m] of Object.entries(missions)) {
      expect(topicById(id), id).toBeTruthy();
      expect(m.vi, id).toMatch(/[àáảãạăâđèéêìíòóôơùúưỳý]/i);
      expect(m.say, id).not.toMatch(/\b(knife|scissors|fire|stove|oven|outside|street|water)\b/i);
    }
    const early = topics.filter((t) => ['L0', 'L1'].includes(t.level)).map((t) => t.id);
    expect(early.filter((id) => !(id in missions))).toEqual([]);
  });
  it('each chat has one sentence to say together, whole for every answer', () => {
    for (const c of talk.chats) {
      const echo = c.turns.filter((t) => 'echo' in t && t.echo);
      expect(echo, c.id).toHaveLength(1);
      for (const o of (echo[0] as { options: { full?: string }[] }).options) expect(o.full, c.id).toMatch(/ .+[.!]$/);
    }
  });
});
