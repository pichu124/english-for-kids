/**
 * Spaced review (Leitner boxes). Finishing a unit puts its words in box 1, due
 * tomorrow. In a review session a word answered right first time moves up a box
 * (due later); a miss sends it back to box 1. Words of the levels below stay in the plan (up to
 * three in a session), so what a child learned at four is still there at six. Intervals in days per box:
 */
import { LEVELS, topicById, topicsOfLevel, type LevelId, type Topic, type Word, playPromptFor } from '../content';
import { getState, today, update, wordKey } from './storage';

export const INTERVALS = [1, 2, 4, 7, 14, 30, 60];
/** Box from which a word is "kept": remembered a week or more after the lesson. */
export const KEPT_BOX = 4;
/** Words of lower levels in one session. */
const MAX_OLD = 3;
export const REVIEW_ID = 'review';
const MAX_WORDS = 6;
/** Many words are waiting (after a holiday, or late in a level): a longer session, so the pile goes down. */
const MAX_MANY = 10;
export const MIN_WORDS = 3;

function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const x = new Date(y, m - 1, d + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

/** After a unit is finished: start reviewing words that are not scheduled yet. */
export function scheduleUnit(t: Topic): void {
  if (t.id === REVIEW_ID) return;
  update((s) => {
    for (const w of t.words) {
      const k = wordKey(t.id, w.id);
      if (!s.review[k]) s.review[k] = { box: 1, due: addDays(today(), INTERVALS[0]) };
    }
  });
}

/** Record one review answer. */
export function recordReview(key: string, firstTry: boolean): void {
  update((s) => {
    const r = s.review[key] ?? { box: 1, due: today() };
    r.box = firstTry ? Math.min(INTERVALS.length, r.box + 1) : 1;
    r.due = addDays(today(), INTERVALS[r.box - 1]);
    s.review[key] = r;
    // the same word due from another unit or level (cat at 3, cat at 6) counts as reviewed too
    const id = key.split('/')[1];
    for (const [k, x] of Object.entries(s.review)) if (k !== key && k.endsWith(`/${id}`) && x.due <= today()) s.review[k] = { ...r };
  });
}

/** What a word looks like in a picture round: two words with the same picture
 *  (mum / woman 👩, glass / milk) would both be right answers. */
export const pictureKey = (w: Word) => JSON.stringify(w.image);

/** Keep the first item for each spelling and each picture, so a round never shows two
 *  options that look the same or sound the same. */
export function onePerWordAndPicture<T>(items: T[], word: (x: T) => Word): T[] {
  const texts = new Set<string>();
  const pics = new Set<string>();
  return items.filter((x) => {
    const w = word(x);
    const pic = pictureKey(w);
    if (texts.has(w.text) || pics.has(pic)) return false;
    texts.add(w.text);
    pics.add(pic);
    return true;
  });
}

const MAX_RECALL = 3;
/** "What's this?" has one clear answer: a thing in a picture (not a feeling, an action, a place word). */
export const nameable = (w: Word) => /^this is (a|an|my|the) /i.test(w.sentence) && !!(w.image.emoji || w.image.icon) && !w.image.scene;

type Due = { key: string; topic: Topic; word: Word; due: string; box: number };

/** Words whose review is due, the least known first (then oldest): this level's, then those of the levels below. */
export function dueWords(level: LevelId): Due[] {
  const s = getState();
  const rank = (l: string) => LEVELS.findIndex((x) => x.id === l);
  const out: Due[] = [];
  for (const [key, r] of Object.entries(s.review)) {
    const [tid, wid] = key.split('/');
    if (r.due > today()) continue;
    const t = topicById(tid);
    if (!t || rank(t.level) > rank(level)) continue;
    const w = t?.words.find((x) => x.id === wid);
    if (t && w) out.push({ key, topic: t, word: w, due: r.due, box: r.box });
  }
  return out.sort((a, b) => Number(a.topic.level !== level) - Number(b.topic.level !== level) || a.box - b.box || a.due.localeCompare(b.due));
}

/**
 * A playable review "unit" made of due words (tap game only). Each word keeps the
 * prompt of its own unit. Its id encodes the word keys so it survives navigation.
 */
export function buildReview(level: LevelId): { topic: Topic; keys: Map<string, string> } | null {
  const due = dueWords(level);
  // one entry per spelling and per picture: the same word can be due from two units, two
  // words can share a spelling (orange the colour / the fruit) or a picture (mum / woman 👩)
  // — both options would then be right
  const all = onePerWordAndPicture(due, (d) => d.word);
  const size = all.length >= MAX_MANY * 2 && level !== 'L0' ? MAX_MANY : MAX_WORDS;
  const old = all.filter((d) => d.topic.level !== level).slice(0, MAX_OLD);
  const pickd = [...all.filter((d) => d.topic.level === level).slice(0, size - old.length), ...old];
  if (pickd.length < MIN_WORDS) return null;
  const keys = new Map(pickd.map((d) => [d.word.id, d.key]));
  // words remembered for a while: the child says them alone first ("What's this?"), picture only.
  // Only things you can ask that about ("This is a kite."), and not for the little ones of level 0.
  const box = getState().review;
  const recall = level === 'L0' ? [] : pickd.filter((d) => box[d.key].box >= 3 && nameable(d.word)).sort((a, b) => (getState().words[a.key]?.alone ?? '').localeCompare(getState().words[b.key]?.alone ?? '')).slice(0, MAX_RECALL).map((d) => d.word.id);
  const topic: Topic = {
    id: REVIEW_ID,
    level,
    topic: 'review',
    order: 0,
    title: 'Review',
    titleVi: 'Ôn bài',
    icon: '🔁',
    color: '#ffd166',
    intro: "Let's remember some words!",
    playPrompt: '{word}',
    block: { name: 'Review', style: 'gold', color: '#ffc93c' },
    steps: recall.length ? ['recall', 'tap-picture'] : ['tap-picture'],
    recall,
    playRounds: pickd.length,
    actions: [],
    words: pickd.map((d) => ({ ...d.word, play: playPromptFor(d.topic, d.word) })),
  };
  return { topic, keys };
}

/**
 * "Practice before the test": the words this child found hardest in the level (rounds that
 * needed more than one try, most first), then words of finished units not learned yet.
 * Played like a review: hear the words again, then find each picture.
 */
export const PREP_ID = 'prep';
export function buildPrep(level: LevelId): { topic: Topic; keys: Map<string, string> } | null {
  const s = getState();
  const items: { key: string; topic: Topic; word: Word; score: number }[] = [];
  for (const t of topicsOfLevel(level)) {
    const finished = (s.topics[t.id]?.completed ?? 0) > 0;
    for (const w of t.words) {
      const key = wordKey(t.id, w.id);
      const ws = s.words[key];
      const slips = ws?.slips ?? 0;
      const learned = !!ws && (ws.said || !!ws.known);
      const score = slips > 0 ? 10 + slips : finished && !learned ? 1 : 0;
      if (score > 0) items.push({ key, topic: t, word: w, score });
    }
  }
  items.sort((a, b) => b.score - a.score);
  const pickd = onePerWordAndPicture(items, (d) => d.word).slice(0, 8);
  if (pickd.length < MIN_WORDS) return null;
  const topic: Topic = {
    id: PREP_ID,
    level,
    topic: 'review',
    order: 0,
    title: 'Practice',
    titleVi: 'Ôn trước khi thi',
    icon: '🎯',
    color: '#9bf6ff',
    intro: "Let's practise the tricky words!",
    playPrompt: '{word}',
    block: { name: 'Practice', style: 'gold', color: '#ffc93c' },
    // listen once more, then find each picture (marks go to each word's own unit, like a review)
    steps: ['listen', 'tap-picture'],
    playRounds: pickd.length,
    actions: [],
    words: pickd.map((d) => ({ ...d.word, play: playPromptFor(d.topic, d.word) })),
  };
  return { topic, keys: new Map(pickd.map((d) => [d.word.id, d.key])) };
}

/** For the games: words due for review come first (at most `n`), so playing is also remembering. */
export function dueForGame(level: LevelId, n: number, fits: (w: Word) => boolean = () => true): Word[] {
  return onePerWordAndPicture(dueWords(level).filter((d) => fits(d.word)), (d) => d.word).slice(0, n).map((d) => d.word);
}
/** Answered somewhere else than in the review (Practice, Read & Write): counts when it was due, never earlier. */
export function recordIfDue(key: string, firstTry: boolean): void {
  const r = getState().review[key];
  if (r && r.due <= today()) recordReview(key, firstTry);
}
/** A word found in a game: counts as its review when it was due (nothing happens otherwise). */
export function recordGame(level: LevelId, w: Word, firstTry: boolean): void {
  const d = dueWords(level).find((x) => x.word.id === w.id);
  if (d) recordReview(d.key, firstTry);
}
