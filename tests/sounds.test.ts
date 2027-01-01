import { describe, expect, it } from 'vitest';
import { PAINTED, PEOPLE } from '../src/art/painted';
import { placeOf, storyPlace, THINGS } from '../src/art/scene';
import { RECIPES } from '../src/lib/sfx';
import { createSeededRng, loudness, renderSound, type SoundRecipe } from '../src/lib/synth';

const RATE = 32_000;
describe('sounds the app makes', () => {
  it.each(Object.entries(RECIPES) as [string, SoundRecipe][])('%s: as loud as its recipe says, below Bix\'s voice, at once, and without clipping', (_, r) => {
    const s = renderSound(r, RATE, createSeededRng(1));
    const db = 20 * Math.log10(loudness(s, RATE));
    expect(db).toBeGreaterThan(r.level - 1);
    expect(db).toBeLessThan(-23);
    const peak = s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    expect(peak).toBeLessThan(0.9);
    expect(s.every(Number.isFinite)).toBe(true);
    // heard with the touch, not after it
    expect(s.findIndex((v) => Math.abs(v) > peak * 0.02) / RATE).toBeLessThan(0.045);
    expect(s.length / RATE).toBeLessThan(2.5);
  });
});
const files = Object.keys(import.meta.glob('../public/art/*.webp', { query: '?url', import: 'default' }));
describe('painted pictures', () => {
  it('each screen has its place; parents\' pages and screens with their own picture have none', () => {
    expect(placeOf('lesson', { topic: 'l3-sea' })).toBe('sea');
    expect(placeOf('lesson', { topic: 'l4-seasons' })).toBe('meadow');
    expect(placeOf('lesson', { topic: 'l0-tet' })).toBe('tet');
    expect(placeOf('lesson', { topic: 'l2-numbers' })).toBe('meadow');
    for (const s of ['home', 'start', 'parent', 'report', 'worksheet', 'legal', 'sleep', 'certificate']) expect(placeOf(s), s).toBeNull();
    expect(placeOf('games', { game: 'film' })).toBeNull();
    expect(storyPlace('🐟💧')).toBe('sea');
    expect(storyPlace('🛏️')).toBe('room');
  });
  it('every one that is used is there', () => {
    for (const n of [...Object.values(PAINTED), ...PEOPLE, 'house', 'house3', 'blossom', 'bush', 'mushroom', 'grass', 'water', 'snow', 'stones', ...Object.values(THINGS).flatMap((t) => [...t.far, ...t.near].map(([n]) => n))]) expect(files, n).toContain(`../public/art/${n}.webp`);
  });
});
