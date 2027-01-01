import { beforeEach, describe, expect, it } from 'vitest';
import { topics } from '../src/content';
import { cardCode, cardWord, codeSVG } from '../src/lib/cards';
import { chipsFor, grant, layout, magicLines, MAX_ITEMS, nextAsk, pics, savePic, THINGS, understand, type Scene } from '../src/lib/magic';
import { QUESTS, questDone, questLines, questOpen } from '../src/lib/quest';
import { resetProgress, sanitizeState, getState, update } from '../src/lib/storage';
import { claims, taught, teachable, teachRound, wordsTaught } from '../src/lib/teach';
import { COMMANDS } from '../src/screens/tell';

const empty: Scene = { items: [] };
const play = (...said: string[]) => said.reduce<{ scene: Scene; lines: string[] }>((s, x) => grant(s.scene, understand([x])!) ?? s, { scene: empty, lines: [] });

describe('Magic Words: understanding', () => {
  it.each([
    ['a cat', { t: 'cat', fresh: true }],
    ['cat black', { t: 'cat', hue: 'black' }],
    ['I want a big blue fish please', { t: 'fish', fresh: true, size: 'big', hue: 'blue' }],
    ['three birds', { t: 'bird', n: 3, fresh: true }],
    ['the cat is sleeping on the bed', { t: 'cat', act: 'sleeping', rel: 'on', at: 'bed' }],
    ["it's under the tree", { rel: 'under', at: 'tree' }],
    ['next to the house', { rel: 'next', at: 'house' }],
    ["it's raining", { sky: 'rain' }],
    ['a read ball', { t: 'ball', hue: 'red', fresh: true }],
    ['the robot is reading', { t: 'robot', act: 'reading' }],
    ['elefant', { t: 'elephant' }],
    ['a teddy bear', { t: 'bear', fresh: true }],
  ])('%s', (said, wish) => expect(understand([said])).toEqual(wish));
  it('takes the fullest alternative, and nothing from nonsense', () => {
    expect(understand(['a cap', 'a cat', 'a red cat'])).toEqual({ t: 'cat', hue: 'red', fresh: true });
    for (const x of ['zebra on a skateboard', 'hello', 'what is this', 'I like you', 'yes please']) expect(understand([x]), x).toBeNull();
  });
  it('knows every word on its own buttons', () => {
    for (const ask of ['more', 'size', 'hue', 'act', 'spot'] as const)
      for (let i = 0; i < 20; i++) for (const c of chipsFor(ask, play('a cat').scene)) expect(understand([c.say]), c.say).toEqual(c.wish);
  });
});

describe('Magic Words: the picture', () => {
  it('grows one thing, says it back the English way, and brings what is missing', () => {
    const a = play('cat', 'cat black', 'big', "it's sleeping on the bed");
    expect(a.scene.items.map((x) => x.t)).toEqual(['cat', 'bed']);
    expect(a.scene.items[0]).toMatchObject({ hue: 'black', size: 'big', act: 'sleeping', rel: 'on', at: 2 });
    expect(a.lines).toEqual(['The cat is sleeping!', "It's on the bed!"]);
    expect(play('cat', 'cat black').lines).toEqual(['A black cat!']);
    expect(play('two dogs').lines).toEqual(['Two dogs!']);
    expect(play('an apple').lines).toEqual(['An apple!']);
  });
  it('"a big cat" is a new cat, unless Bix has just asked about this one', () => {
    const one = play('a cat').scene;
    const wish = understand(['a big cat'])!;
    expect(grant(one, wish)!.scene.items.length).toBe(2);
    expect(grant(one, wish, true)!.scene.items).toMatchObject([{ t: 'cat', size: 'big' }]);
  });
  it('says nothing about nothing', () => expect(grant(empty, understand(['big'])!)).toBeNull());
  it('never goes round in circles, never overflows, never leaves the frame', () => {
    const s = play('a car', 'a bed', 'the car is on the bed', 'the bed is on the car').scene;
    expect(layout(s).every((p) => Number.isFinite(p.x + p.y + p.k))).toBe(true);
    let scene: Scene = empty;
    for (const x of THINGS) {
      scene = grant(scene, { t: x.id, fresh: true, size: 'big' })!.scene;
      expect(scene.items.length).toBeLessThanOrEqual(MAX_ITEMS);
      for (const p of layout(scene)) {
        expect(p.x).toBeGreaterThan(0);
        expect(p.x).toBeLessThan(100);
        expect(p.y - p.k).toBeGreaterThanOrEqual(0);
      }
      for (const i of scene.items) if (i.at) expect(scene.items.some((y) => y.n === i.at)).toBe(true);
    }
  });
  it('asks further by level, and every line it can say is listed', () => {
    const cat = play('a cat').scene;
    expect([nextAsk(cat, 'L0'), nextAsk(cat, 'L1'), nextAsk(cat, 'L2')]).toEqual(['size', 'hue', 'hue']);
    const full = play('a red cat', 'the cat is running').scene;
    expect([nextAsk(full, 'L1'), nextAsk(full, 'L2')]).toEqual(['more', 'spot']);
    const lines = new Set(magicLines());
    for (const x of [...play('a big red lion').lines, ...play('big red ball').lines.join(' ').split(/(?<=!) /), ...play('five butterflies').lines, ...play('a frog', 'it is next to the flower').lines]) expect(lines.has(x) || [...lines].some((l) => l.includes(x)), x).toBe(true);
  });
  it('keeps the last twelve pictures, and opens an old one again in its place', () => {
    resetProgress();
    for (let i = 0; i < 14; i++) savePic(play('a cat').scene);
    expect(pics().length).toBe(12);
    savePic(play('a dog').scene, 'pic-5');
    expect(pics().find((p) => p.id === 'pic-5')!.scene.items[0].t).toBe('dog');
    const back = sanitizeState(JSON.parse(JSON.stringify(getState())));
    expect(back.pics).toEqual(getState().pics);
    expect(sanitizeState({ pics: [{ id: 'x' }, { id: 'pic-1', day: 'd', scene: { items: [1] } }], taught: { a: 1 }, quests: { moon: 'x' } })).toMatchObject({ pics: [], taught: {}, quests: {} });
  });
});

describe('Teach Bix', () => {
  beforeEach(() => resetProgress());
  it('has enough words at every level, each with its own picture', () => {
    for (const l of ['L0', 'L1', 'L2', 'L3', 'L4']) {
      const w = teachable(l);
      expect(w.length, l).toBeGreaterThanOrEqual(6);
      expect(new Set(w.map((x) => JSON.stringify(x.image))).size).toBe(w.length);
    }
  });
  it('remembers what was taught, forgets it after a day, and then asks again first', () => {
    const first = teachRound('L1').map((r) => r.word);
    first.forEach(taught);
    first.forEach(taught); // twice on one day counts once
    expect(wordsTaught()).toBe(4);
    expect(Object.values(getState().taught!).every((x) => x.n === 1)).toBe(true);
    expect(teachRound('L1').every((r) => !r.forgot)).toBe(true);
    update((s) => (s.taught![first[2].text.toLowerCase()].due = '2020-01-01'));
    expect(teachRound('L1')[0]).toEqual({ word: first[2], forgot: true });
  });
  it('Bix is right about some and mixes up others', () => {
    const words = teachRound('L2').map((r) => r.word);
    for (let i = 0; i < 20; i++) {
      const c = claims(words);
      expect(new Set(c.map((x) => x.shown)).size).toBe(words.length);
      expect(c.filter((x) => x.shown !== x.said).length).toBe(2);
    }
  });
});

describe('Adventures', () => {
  it('each step can be solved by what is on its button, and nothing else solves it by accident', () => {
    const hit = (words: string[], say: string) => words.some((w) => ` ${say.toLowerCase().replace(/[^a-z' ]/g, '')} `.includes(` ${w} `));
    for (const q of QUESTS)
      for (const s of q.steps) {
        expect(hit(s.go.words, s.go.say), s.go.say).toBe(true);
        expect(hit(s.go.words, s.go.short), s.go.short).toBe(true);
        expect(hit(s.alt.words, s.alt.say), s.alt.say).toBe(true);
        expect(hit(s.go.words, s.alt.say), `${s.go.say} / ${s.alt.say}`).toBe(false);
        expect(COMMANDS.filter((c) => c.move !== s.move && !c.words.some((w) => s.go.words.includes(w) || s.alt.words.includes(w))).length).toBeGreaterThanOrEqual(2);
      }
    expect(questLines().join(' ')).not.toMatch(/wrong|incorrect/i);
  });
  it('opens one after another', () => {
    resetProgress();
    expect(QUESTS.filter(questOpen).length).toBe(1);
    questDone(QUESTS[0]);
    expect(QUESTS.filter(questOpen).length).toBe(2);
  });
});

describe('Magic cards', () => {
  it('every word with a card comes back from its code', async () => {
    for (const t of topics) for (const w of t.words) expect(cardWord(cardCode(w), t.level)?.text.toUpperCase().replace(/[^A-Z0-9]/g, ''), w.text).toBe(w.text.toUpperCase().replace(/[^A-Z0-9]/g, ''));
    expect(cardWord('https://example.com')).toBeUndefined();
    expect(await codeSVG('B/ICE CREAM')).toContain('<svg');
  });
});
