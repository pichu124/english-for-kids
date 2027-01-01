/**
 * Bedtime: what Bix tells in the dark. Stories the child can already read (and made), with a quiet song
 * now and then. Nothing new to learn here: words known from the day, heard once more.
 */
import { LEVELS, storiesOfLevel, topicsOfLevel, type LevelId, type Topic } from '../content';
import { shuffle } from './dom';
import { buildMine, myStories, WHAT, WHERE, WHO, END } from './mystory';
import { getState } from './storage';

export type NightItem = { kind: 'story' | 'song'; title: string; icon: string; lines: string[]; topic?: Topic };
/** The first and the last thing Bix says. */
export const NIGHT_LINES = { hello: 'Close your eyes. Listen to Bix.', bye: 'Good night! Sweet dreams!' };
export const NIGHT_MINUTES = [10, 15, 20] as const;

export function nightList(level: LevelId): NightItem[] {
  const s = getState();
  const done = (id: string) => (s.topics[id]?.completed ?? 0) > 0;
  const levels = LEVELS.slice(0, LEVELS.findIndex((l) => l.id === level) + 1).reverse();
  const book = (b: { title: string; icon: string; pages: { text: string }[] }): NightItem => ({ kind: 'story', title: b.title, icon: b.icon, lines: b.pages.map((p) => p.text) });
  // the child's newest own story opens the evening
  const mine = myStories().reverse().map((m) => book(buildMine(m, level)!));
  const read = shuffle(levels.flatMap((l) => storiesOfLevel(l.id)).filter((x) => done(x.unit))).map(book);
  const stories = [...mine.slice(0, 1), ...shuffle([...mine.slice(1), ...read])];
  // the first evenings: a few made-up stories, so there is always something to hear
  const any = <T,>(list: T[]) => shuffle([...list]);
  const [w, p, t, e] = [any(WHO), any(WHERE), any(WHAT), any(END)];
  for (let i = 0; stories.length < 4; i++) stories.push(book(buildMine({ id: 'mine-0', who: w[i].id, where: p[i].id, what: t[i].id, end: e[i % e.length].id, day: '', long: level !== 'L0' && level !== 'L1' }, level)!));
  const songs = shuffle(levels.flatMap((l) => topicsOfLevel(l.id)).filter((x) => done(x.id) && x.chant?.lines.length)).map<NightItem>((x) => ({ kind: 'song', title: x.chant!.title, icon: x.icon, lines: x.chant!.lines.map((l) => l.text), topic: x }));
  const out: NightItem[] = [];
  stories.forEach((x, i) => {
    out.push(x);
    if (i % 2 === 1 && songs.length) out.push(songs.shift()!);
  });
  return out;
}

/** Bix's voice gets softer through the evening: full at the start, under half at the end. */
export const nightVolume = (passed: number, total: number) => 1 - 0.55 * Math.min(1, Math.max(0, passed / total));
