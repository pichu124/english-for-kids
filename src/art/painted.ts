/**
 * Painted pictures (public/art): trees, houses, clouds and friendly people in a soft 3D look.
 * They come from the sibling project autochess (made with Z-Image-Turbo, Apache 2.0). Only the
 * friendly ones: no monsters, no weapons. Pictures a word is taught with stay emoji, so a word
 * always has one picture.
 */
import { h } from '../lib/dom';

export const PAINTED = {
  '🌳': 'oak', '🌲': 'pine', '🏠': 'house2', '☁️': 'cloud', '🌷': 'flowers',
} as Record<string, string>;
export const PEOPLE = ['child', 'cook', 'captain', 'fisher', 'herbalist', 'keeper', 'guide', 'weaver', 'scholar', 'butler', 'fox', 'owl'];

export const painted = (name: string, cls = ''): HTMLImageElement =>
  h('img', { class: `painted ${cls}`, src: `/art/${name}.webp`, alt: '', 'aria-hidden': 'true', draggable: 'false', decoding: 'async' }) as HTMLImageElement;

/** A row of far hills with trees and houses, behind the home map and the start screen. */
export function landscape(): HTMLElement {
  const at = (name: string, x: number, size: number, y = 0) => {
    const i = painted(name);
    i.style.cssText = `--x:${x}%;--s:${size};--y:${y}`;
    return i;
  };
  return h('div', { class: 'land', 'aria-hidden': 'true' },
    h('div', { class: 'land-hill is-far' }),
    h('div', { class: 'land-far' }, at('pine', 7, 9, 5), at('pine', 12, 7, 6), at('oak', 33, 8, 6), at('house', 40, 8, 5), at('pine', 62, 8, 6), at('pine', 66, 10, 5), at('blossom', 86, 9, 5)),
    h('div', { class: 'land-hill' }),
    h('div', { class: 'land-near' }, at('oak', 2, 20), at('bush', 11, 8), at('flowers', 24, 6), at('house2', 78, 16), at('blossom', 96, 20), at('mushroom', 48, 5), at('flowers', 70, 6), at('bush', 88, 8)),
  );
}
