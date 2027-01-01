/**
 * 🎓 Teach Bix: the child is the teacher. Bix "came from far away and knows no English": he only knows the
 * words this child has taught him, mixes them up, and forgets some after a few days — which is when the
 * child meets them again (1, 3, 7, 21 and 60 days), without it ever feeling like a test.
 */
import { firstSentence, yesNoAble, type Word } from '../content';
import { shuffle } from './dom';
import { practicePool } from './progress';
import { onePerWordAndPicture } from './review';
import { getState, today, update } from './storage';

export const PER_LESSON = 4;
const FORGETS = [1, 3, 7, 21, 60];
const key = (w: Word) => w.text.toLowerCase();

const plus = (n: number) => {
  const [y, m, d] = today().split('-').map(Number);
  const x = new Date(y, m - 1, d + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

/** Words with a picture of their own (a clock or a family tree is no answer to "What's this?"). */
export const teachable = (levelId: string): Word[] => onePerWordAndPicture(practicePool(levelId, 24).filter((w) => w.image.emoji), (w) => w);

/** Today's words: two that Bix has forgotten, then new ones, then any. */
export function teachRound(levelId: string): { word: Word; forgot: boolean }[] {
  const s = getState().taught ?? {};
  const all = teachable(levelId);
  const due = all.filter((w) => s[key(w)] && s[key(w)].due <= today()).sort((a, b) => s[key(a)].due.localeCompare(s[key(b)].due));
  // (the pool has the learned words first: what the child knows is taught before the rest)
  const fresh = shuffle(all.filter((w) => !s[key(w)]).slice(0, PER_LESSON * 2));
  const rest = shuffle(all.filter((w) => s[key(w)] && s[key(w)].due > today()));
  const old = due.slice(0, 2);
  return [...old, ...fresh, ...due.slice(2), ...rest].slice(0, PER_LESSON).map((word) => ({ word, forgot: due.includes(word) }));
}

/** Bix has learned it (again). Taught twice on one day counts once. */
export function taught(w: Word): void {
  update((s) => {
    const was = s.taught?.[key(w)];
    if (was && was.due > today()) return;
    const n = (was?.n ?? 0) + 1;
    s.taught = { ...(s.taught ?? {}), [key(w)]: { n, due: plus(FORGETS[Math.min(n, FORGETS.length) - 1]) } };
  });
}
export const wordsTaught = () => Object.keys(getState().taught ?? {}).length;

/** What Bix says he sees: "This is a dog!", or just the word when the unit has no such sentence. */
export const claim = (w: Word) => (yesNoAble(w) ? `${firstSentence(w)}!` : `${w.text[0].toUpperCase()}${w.text.slice(1)}!`);

/** Bix tests himself: each picture once, half of them with another word. Never all right or all mixed up. */
export function claims(words: Word[]): { shown: Word; said: Word }[] {
  const order = shuffle(words);
  const mixed = Math.max(1, Math.floor(order.length / 2));
  return shuffle(order.map((shown, i) => ({ shown, said: i < mixed ? order[(i + 1) % order.length] : shown })));
}
