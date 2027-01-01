import { describe, expect, it } from 'vitest';
import { PAINTED, PEOPLE } from '../src/art/painted';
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
  it('every one that is used is there', () => {
    for (const n of [...Object.values(PAINTED), ...PEOPLE, 'house', 'house3', 'blossom', 'bush', 'mushroom', 'grass', 'water', 'snow', 'stones']) expect(files, n).toContain(`../public/art/${n}.webp`);
  });
});
