/**
 * The painted place behind every screen of the child. One picture of hills, trees and houses sits
 * behind the whole app and changes with the screen, so no screen has to make room for it. Screens
 * with a place of their own (home, the shop street, films, bedtime) and everything for parents
 * have none.
 */
import { h } from '../lib/dom';
import { painted } from './painted';

export type Place = 'meadow' | 'forest' | 'village' | 'garden' | 'sea' | 'night' | 'tet' | 'magic' | 'lab';
type Thing = [name: string, x: number, size: number, y?: number];

/** What stands there: near things keep to the sides, so nothing busy is behind what the child reads. */
export const THINGS: Record<Place, { far: Thing[]; near: Thing[] }> = {
  meadow: { far: [['pine', 8, 9], ['oak', 30, 8], ['house', 66, 8], ['pine', 90, 9]], near: [['oak', 1, 22], ['bush', 12, 8], ['flowers', 21, 5], ['bush', 87, 8], ['blossom', 98, 22]] },
  forest: { far: [['pine', 6, 10], ['pine', 14, 8], ['pine', 32, 9], ['pine', 39, 7], ['oak', 60, 9], ['pine', 78, 9], ['pine', 88, 11]], near: [['pine', 1, 26], ['stump', 12, 7], ['fern', 90, 9], ['oak', 99, 24]] },
  village: { far: [['house', 9, 9], ['oak', 20, 8], ['house3', 36, 8], ['house', 64, 8], ['oak', 78, 8], ['house3', 90, 9]], near: [['house2', 4, 19], ['lamp', 15, 10], ['bush', 88, 8], ['blossom', 98, 20]] },
  garden: { far: [['blossom', 8, 9], ['oak', 34, 8], ['blossom', 68, 8], ['house', 88, 9]], near: [['blossom', 1, 20], ['flowers', 11, 7], ['bush', 90, 9], ['flowers', 82, 6], ['oak', 99, 20]] },
  sea: { far: [['coral', 9, 9], ['kelp', 17, 9], ['seafan', 36, 7], ['kelp', 62, 9], ['coral', 88, 9]], near: [['kelp', 2, 20], ['starfish', 11, 6], ['clam', 89, 8], ['coral', 97, 16]] },
  night: { far: [['pine', 8, 9], ['house', 30, 8], ['pine', 68, 8], ['pine', 90, 9]], near: [['oak', 1, 22], ['lamp', 13, 11], ['house2', 95, 16]] },
  tet: { far: [['house', 9, 9], ['blossom', 30, 8], ['blossom', 68, 8], ['house', 90, 9]], near: [['peach', 3, 17], ['tetcake', 13, 6], ['lantern', 89, 12], ['kumquat', 97, 16]] },
  magic: { far: [['islet', 9, 11, 22], ['crystal', 33, 6], ['crystal', 66, 7], ['islet', 92, 9, 26]], near: [['crystal', 2, 15], ['mushroom', 11, 8], ['mushroom', 90, 7], ['crystal', 98, 14]] },
  lab: { far: [['oak', 8, 8], ['pine', 90, 8]], near: [['bush', 1, 10], ['bush', 99, 10]] },
};

const BY_SCREEN: Record<string, Place> = {
  lesson: 'meadow', today: 'meadow', circle: 'meadow', rest: 'meadow', world: 'meadow', placement: 'meadow', test: 'meadow',
  games: 'forest', book: 'forest', stories: 'village', story: 'village', dub: 'village', make: 'village', talk: 'village', wardrobe: 'village',
  abc: 'garden', phonics: 'garden', garden: 'garden', magic: 'magic', lab: 'lab',
};
/** Topics that are about a place: the lesson is there. */
const BY_TOPIC: [RegExp, Place][] = [
  [/-sea$|-water$/, 'sea'],
  [/bedtime|space/, 'night'],
  [/-tet$/, 'tet'],
  [/animal|jungle|zoo|wild|bugs|nature|pets|tales/, 'forest'],
  [/farm|fruit|garden|outdoors|country/, 'garden'],
  [/family|house|home|rooms|places|town|city|jobs|shopping|transport|vehicles|school|classroom|directions/, 'village'],
];

export function placeOf(screen: string, params: Record<string, string> = {}): Place | null {
  if (screen === 'games') {
    const g = params.game ?? '';
    if (['shop', 'film', 'colour'].includes(g)) return null;
    if (['magic', 'teach', 'quest', 'cards'].includes(g)) return 'magic';
    if (['maths', 'sort', 'clock'].includes(g)) return 'lab';
    if (g === 'songs' || g === 'grow') return 'garden';
  }
  const topic = screen === 'lesson' ? BY_TOPIC.find(([re]) => re.test(params.topic ?? ''))?.[1] : undefined;
  return topic ?? BY_SCREEN[screen] ?? null;
}

let host: HTMLElement | null = null;
export function showPlace(place: Place | null): void {
  if (!host) document.body.prepend((host = h('div', { class: 'scene', 'aria-hidden': 'true' })));
  if ((host.dataset.place ?? '') === (place ?? '')) return;
  host.dataset.place = place ?? '';
  document.body.classList.toggle('has-scene', !!place);
  if (!place) return host.replaceChildren();
  const row = (things: Thing[]) => things.map(([name, x, size, y = 0]) => {
    const i = painted(name);
    i.style.cssText = `--x:${x}%;--s:${size};--y:${y}`;
    return i;
  });
  const t = THINGS[place];
  host.replaceChildren(
    h('div', { class: 'land' }, h('div', { class: 'land-hill is-far' }), h('div', { class: 'land-far' }, row(t.far)), h('div', { class: 'land-hill' }), h('div', { class: 'land-near' }, row(t.near))),
  );
}

/** What is behind the picture on a story page: told by the things in it, a plain room when unsure. */
export function storyPlace(scene: string): string {
  if (/🌙|💤|⭐|🌟|🦉|🛌|🚀|🌌/u.test(scene)) return 'night';
  if (/❄|☃|⛄|⛷|🏂|🏔|🛷|⛸/u.test(scene)) return 'snow';
  if (/🌊|🐟|🐠|🐋|🐳|🐬|🦈|🐙|🦀|⛵|🚤|🛶|🎣|🏖|🦆|🐚|🏊/u.test(scene)) return 'sea';
  if (/🌳|🌲|🌴|🌵|🌸|🌷|🌻|🌼|🌱|🌿|🍂|🍄|🏞|⛺|☀|🌞|🌈|🌧|☁|⛅|🌬|🐑|🐄|🐮|🐷|🐴|🐎|🐔|🐣|🐥|🐐|🦁|🐯|🐘|🦒|🐒|🐵|🦓|🐍|🐊|🦘|🐸|🐢|🐌|🐛|🦋|🐝|🐞|🐦|🦅|🐇|🐰|🦊|🐻|🐺|🐿|🚜|🏡|🏠|⚽|🚲|🪁|🏃|🚌|🚗|🚕|🚂|🚶|🏰|🛝/u.test(scene)) return 'meadow';
  return 'room';
}
