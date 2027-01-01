/**
 * My stories: the child chooses who, where, what they find and how it ends; the app puts the chosen
 * pieces into ready-written sentences (no AI, nothing sent anywhere) and the story goes on the shelf.
 * Short present-tense sentences for the two youngest levels, a told story ("One day…") from Starters.
 */
import type { LevelId, Story } from '../content';
import { getState, today, update } from './storage';

export type MyStory = { id: string; who: string; where: string; what: string; end: string; long?: boolean; day: string };

export const WHO = [
  { id: 'cat', icon: '🐱', say: 'A cat!', like: 'funny' },
  { id: 'dog', icon: '🐶', say: 'A dog!', like: 'happy' },
  { id: 'rabbit', icon: '🐰', say: 'A rabbit!', like: 'little' },
  { id: 'bear', icon: '🐻', say: 'A bear!', like: 'big' },
  { id: 'monkey', icon: '🐵', say: 'A monkey!', like: 'naughty' },
  { id: 'frog', icon: '🐸', say: 'A frog!', like: 'green' },
  { id: 'robot', icon: '🤖', say: 'A robot!', like: 'friendly' },
  { id: 'dinosaur', icon: '🦖', say: 'A dinosaur!', like: 'hungry' },
];
export const WHERE = [
  { id: 'park', icon: '🌳', say: 'The park!', to: 'to the park' },
  { id: 'beach', icon: '🏖️', say: 'The beach!', to: 'to the beach' },
  { id: 'farm', icon: '🚜', say: 'The farm!', to: 'to the farm' },
  { id: 'school', icon: '🏫', say: 'School!', to: 'to school' },
  { id: 'zoo', icon: '🦒', say: 'The zoo!', to: 'to the zoo' },
  { id: 'moon', icon: '🌙', say: 'The moon!', to: 'to the moon' },
];
export const WHAT = [
  { id: 'box', icon: '📦', say: 'A big box!', now: 'opens the box', past: 'opened the box', then: "It's a cake! Yum!", told: 'There was a big cake inside!', out: '🎂' },
  { id: 'balloon', icon: '🎈', say: 'A red balloon!', now: 'holds the balloon', past: 'jumped and caught the balloon', then: 'Up, up, up! Look at the clouds!', told: 'Up, up, up! They flew into the sky!', out: '☁️' },
  { id: 'egg', icon: '🥚', say: 'A white egg!', now: 'sits on the egg', past: 'sat on the egg', then: 'Crack! Hello, little bird!', told: 'Crack! A little bird said hello!', out: '🐣' },
  { id: 'ball', icon: '⚽', say: 'A new ball!', now: 'kicks the ball', past: 'kicked the ball', then: "It's a goal! Hooray!", told: 'It was a goal! Hooray!', out: '🥅' },
  { id: 'drum', icon: '🥁', say: 'An old drum!', now: 'plays the drum', past: 'played the drum', then: 'Boom, boom, boom!', told: 'Boom, boom, boom! What a noise!', out: '🎵' },
  { id: 'umbrella', icon: '☂️', say: 'A big umbrella!', now: 'opens the umbrella', past: 'opened the umbrella', then: 'Oh no, rain! Splash!', told: 'Then it started to rain. Splash!', out: '🌧️' },
];
export const END = [
  { id: 'dance', icon: '💃', say: 'They dance!', told: 'They danced and danced!', scene: '🎶' },
  { id: 'ice', icon: '🍦', say: 'They eat ice cream!', told: 'They ate ice cream together!', scene: '🍦' },
  { id: 'bus', icon: '🚌', say: 'They go home on the bus!', told: 'They went home on the bus!', scene: '🚌' },
  { id: 'sleep', icon: '😴', say: 'They go to sleep. Good night!', told: 'They went to sleep. Good night!', scene: '💤' },
];
/** Bix's questions, in order, with the pictures to choose from. */
export const ASKS = [
  { key: 'who', ask: 'Who is in your story?', list: WHO },
  { key: 'where', ask: 'Where do they go?', list: WHERE },
  { key: 'what', ask: 'What do they find?', list: WHAT },
  { key: 'end', ask: 'How does it end?', list: END },
] as const;

const big = (s: string) => s[0].toUpperCase() + s.slice(1);
const low = (s: string) => s[0].toLowerCase() + s.slice(1).replace(/!$/, '');
const THING: Record<string, string> = { box: 'Box', balloon: 'Balloon', egg: 'Egg', ball: 'Ball', drum: 'Drum', umbrella: 'Umbrella' };
/** Plain longer sentences from Starters up. */
export const toldLong = (level: LevelId) => level !== 'L0' && level !== 'L1';

/** The book for a set of choices; null when a choice is not known (an older or damaged save). */
export function buildMine(m: MyStory, level: LevelId = 'L0'): Story | null {
  const who = WHO.find((x) => x.id === m.who);
  const where = WHERE.find((x) => x.id === m.where);
  const what = WHAT.find((x) => x.id === m.what);
  const end = END.find((x) => x.id === m.end);
  if (!who || !where || !what || !end) return null;
  const the = `The ${who.id}`;
  const pages = m.long
    ? [
        { text: `Once there was a ${who.like} ${who.id}.`, scene: who.icon },
        { text: `One day, the ${who.id} went ${where.to}.`, scene: `${who.icon}${where.icon}` },
        { text: `${the} found ${low(what.say)}.`, scene: `${who.icon}${what.icon}` },
        { text: `${the} ${what.past}.`, scene: `${what.icon}${who.icon}` },
        { text: what.told, scene: `${who.icon}${what.out}` },
        { text: `Bix came, too! ${end.told}`, scene: `${who.icon}${end.scene}`, bix: true },
      ]
    : [
        { text: `This is a ${who.id}.`, scene: who.icon },
        { text: `${the} goes ${where.to}.`, scene: `${who.icon}${where.icon}` },
        { text: `Look! ${what.say}`, scene: `${who.icon}${what.icon}` },
        { text: `${the} ${what.now}.`, scene: `${what.icon}${who.icon}` },
        { text: what.then, scene: `${who.icon}${what.out}` },
        { text: `Bix comes, too! ${end.say}`, scene: `${who.icon}${end.scene}`, bix: true },
      ];
  return { id: m.id, unit: '', level, title: `The ${big(who.id)} and the ${THING[what.id]}`, icon: who.icon, pages, questions: [] } as Story;
}

/** How many of the child's own books are kept; after that the oldest makes room. */
export const MAX_MINE = 24;
export const myStories = (): MyStory[] => (getState().mine ?? []).filter((m) => buildMine(m));
export const myStory = (id: string) => myStories().find((m) => m.id === id);

export function saveMine(c: Pick<MyStory, 'who' | 'where' | 'what' | 'end'>, long: boolean): MyStory {
  const n = Math.max(0, ...(getState().mine ?? []).map((m) => Number(m.id.slice(5)) || 0)) + 1;
  const m: MyStory = { id: `mine-${n}`, ...c, ...(long ? { long } : {}), day: today() };
  update((s) => (s.mine = [...(s.mine ?? []), m].slice(-MAX_MINE)));
  return m;
}

/** Every line of every story a child can make (scripts/voice-code-lines.mjs). */
export function myStoryLines(): string[] {
  const out = new Set<string>();
  for (const q of ASKS) for (const x of [{ say: q.ask }, ...q.list]) out.add(x.say);
  for (const who of WHO)
    for (const where of WHERE)
      for (const what of WHAT)
        for (const end of END)
          for (const long of [false, true]) {
            const b = buildMine({ id: 'mine-0', who: who.id, where: where.id, what: what.id, end: end.id, long, day: '' })!;
            out.add(`${b.title}.`);
            for (const p of b.pages) {
              out.add(p.text);
              for (const w of p.text.split(/\s+/)) out.add(w.replace(/^[^\w']+|[^\w']+$/g, ''));
            }
          }
  return [...out];
}
