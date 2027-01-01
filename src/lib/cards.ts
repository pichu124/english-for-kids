/**
 * 📷 Magic cards: paper cards with a picture and a small square code. The camera looks for the code only,
 * on the device; no picture is kept or sent. The code holds the word itself ("B/CAT"), no address.
 */
import { LEVELS, topics, type Word } from '../content';

const PREFIX = 'B/';
const clean = (s: string) => s.toUpperCase().replace(/[^A-Z0-9 -]/g, '').replace(/\s+/g, ' ').trim();
export const cardCode = (w: Word) => PREFIX + clean(w.text);

/** The word on a card, in the child's own level when it is there. */
export function cardWord(code: string, levelId = ''): Word | undefined {
  if (!code.startsWith(PREFIX)) return undefined;
  const text = code.slice(PREFIX.length);
  const at = (id: string) => (id === levelId ? -1 : LEVELS.findIndex((l) => l.id === id));
  return [...topics].sort((a, b) => at(a.level) - at(b.level)).flatMap((t) => t.words).find((w) => clean(w.text) === text);
}

/** The code as one SVG path (an <img> with data: would be stopped by the site's security rules). */
export async function codeSVG(text: string): Promise<string> {
  const qr = (await import('qrcode-generator')).default(0, 'M');
  qr.addData(text, 'Alphanumeric');
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + 3} ${y + 3}h1v1h-1z`;
  return `<svg class="qr" viewBox="0 0 ${n + 6} ${n + 6}" shape-rendering="crispEdges" aria-hidden="true"><path fill="#fff" d="M0 0h${n + 6}v${n + 6}H0z"/><path fill="#000" d="${d}"/></svg>`;
}
