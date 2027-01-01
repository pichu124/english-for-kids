/**
 * Any picture in exactly the colour that is named: its light and dark stay, its own colours go.
 * (CSS filters alone turn "red" into pink on many pictures.) One hidden SVG holds the ten filters;
 * magic.css uses them as filter: url(#dye-red) through [data-hue].
 */
import { fromHTML } from '../lib/dom';

/** darkest, main, lightest tone of each colour (0–255) */
const TONES: Record<string, [number[], number[], number[]]> = {
  red: [[70, 0, 0], [222, 28, 28], [255, 150, 140]],
  blue: [[0, 18, 80], [30, 105, 225], [165, 210, 255]],
  green: [[0, 50, 12], [40, 160, 60], [175, 235, 160]],
  yellow: [[120, 80, 0], [250, 205, 0], [255, 245, 150]],
  orange: [[110, 40, 0], [250, 130, 10], [255, 205, 140]],
  pink: [[130, 30, 80], [255, 120, 185], [255, 215, 235]],
  purple: [[40, 0, 75], [135, 60, 205], [215, 180, 250]],
  black: [[0, 0, 0], [48, 48, 54], [120, 120, 128]],
  white: [[120, 125, 135], [232, 235, 240], [255, 255, 255]],
  brown: [[45, 22, 5], [135, 82, 42], [215, 170, 125]],
};

/** Light from above for everything drawn in SVG (Bix, the islands): one gradient for all. */
const light = (id: string, a: string, ao: number, b: string, bo: number) =>
  `<linearGradient id="light-${id}" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="${a}" stop-opacity="${ao}"/><stop offset=".45" stop-color="${a}" stop-opacity="0"/><stop offset=".55" stop-color="${b}" stop-opacity="0"/><stop offset="1" stop-color="${b}" stop-opacity="${bo}"/></linearGradient>`;

export function dyes(): SVGElement {
  const table = (t: number[][], i: number) => [t[0][i], (t[0][i] + 2 * t[1][i]) / 3, t[1][i], (t[1][i] + t[2][i]) / 2, t[2][i]].map((v) => (v / 255).toFixed(3)).join(' ');
  const grey = '.3 .59 .11 0 0 ';
  return fromHTML<SVGElement>(
    `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Object.entries(TONES)
      .map(([id, t]) => `<filter id="dye-${id}" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"><feColorMatrix values="${grey.repeat(3)}0 0 0 1 0"/><feComponentTransfer><feFuncR type="table" tableValues="${table(t, 0)}"/><feFuncG type="table" tableValues="${table(t, 1)}"/><feFuncB type="table" tableValues="${table(t, 2)}"/></feComponentTransfer></filter>`)
      .join('')}${light('front', '#fff', 0.38, '#1d1470', 0.2)}${light('left', '#fff', 0.16, '#2a1040', 0.3)}${light('right', '#000', 0, '#2a1040', 0.4)}${light('top', '#fffbd0', 0.45, '#fff', 0)}</svg>`,
  );
}
