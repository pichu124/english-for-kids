/** Typing Chinese the way a phone does it: plain letters in, characters to choose from. No screen code here, so it can be tested. */
import { plainPy, type Word } from './content';

/** "nǚ ér" → "nver": no tones, no spaces, ü is typed v. */
export const codeOf = (py: string) => plainPy(py).replace(/ü/g, 'v').replace(/ /g, '');
/** "nǐ hǎo" → "nh": phones also accept the first letters. */
export const shortOf = (py: string) => plainPy(py).split(' ').map((s) => s[0]).join('').replace(/ü/g, 'v');

/** Words for the letters typed so far: every exact one, then by first letters and by beginning, up to `n`. */
export function candidates(typed: string, pool: Word[], n = 6): Word[] {
  if (!typed) return [];
  const rank = (w: Word) => { const c = codeOf(w.py); return c === typed ? 0 : typed.length > 1 && shortOf(w.py) === typed ? 1 : c.startsWith(typed) ? 2 : 9; };
  const all = pool.map((w) => ({ w, r: rank(w) })).filter((x) => x.r < 9).sort((a, b) => a.r - b.r || a.w.zh.length - b.w.zh.length);
  return all.slice(0, Math.max(n, all.filter((x) => !x.r).length)).map((x) => x.w);
}
