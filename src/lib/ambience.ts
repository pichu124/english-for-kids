/**
 * Very quiet sounds of a place under a film: wind and birds in the forest, crickets at night, rain,
 * small waves. Made by the app (the way the sibling project autochess does it); off when a parent
 * turned the music off. It fades out with the screen.
 */
import { musicMode } from './music';
import { audioContext, mixer } from './sfx';

type Call = { every: [number, number]; notes: [from: number, to: number, sec: number, delay: number][]; gain: number };
type Place = { wind: number; gain: number; sway: number; calls: Call[] };
const BIRDS: Call[] = [
  { every: [3, 7], gain: 0.016, notes: [[2300, 3100, 0.09, 0], [2900, 2200, 0.12, 0.13], [2500, 3300, 0.08, 0.32]] },
  { every: [7, 13], gain: 0.018, notes: [[620, 520, 0.28, 0], [560, 470, 0.45, 0.4]] },
];
const CRICKETS: Call[] = [{ every: [1.2, 2.6], gain: 0.007, notes: [0, 1, 2, 3, 4].map((i) => [4200, 4150, 0.035, i * 0.06]) }];
const day: Place = { wind: 700, gain: 0.012, sway: 7, calls: BIRDS };
const room: Place = { wind: 260, gain: 0.008, sway: 11, calls: [] };
const night: Place = { wind: 380, gain: 0.01, sway: 9, calls: CRICKETS };
const rain: Place = { wind: 4200, gain: 0.014, sway: 5, calls: [{ every: [0.5, 1.6], gain: 0.01, notes: [[900, 1500, 0.06, 0]] }] };
const PLACES: Record<string, Place> = {
  forest: day, park: day, street: { ...day, calls: [BIRDS[0]] }, night, bedroom: night, darkroom: night, kitchen: room, party: room,
  lake: { ...day, wind: 900, gain: 0.02, sway: 3.5 }, sky: { ...day, wind: 1100, calls: [] }, snow: { ...day, wind: 1100, calls: [] }, rain, flood: rain,
};

let now: { id: Place; stop(): void } | null = null;

export function ambience(name: string | null): void {
  const place = name && musicMode() !== 'off' ? PLACES[name] : undefined;
  if (place === now?.id) return;
  now?.stop();
  now = null;
  const c = place && audioContext();
  const m = c && mixer();
  if (!place || !c || !m) return;
  try {
    const all = c.createGain();
    all.gain.setValueAtTime(0.0001, c.currentTime);
    all.gain.exponentialRampToValueAtTime(1, c.currentTime + 1.5);
    all.connect(m.out);
    const noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const wind = c.createBufferSource();
    wind.buffer = noise;
    wind.loop = true;
    const low = c.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = place.wind;
    const level = c.createGain();
    level.gain.value = place.gain;
    const sway = c.createOscillator();
    sway.frequency.value = 1 / place.sway;
    const depth = c.createGain();
    depth.gain.value = place.gain * 0.5;
    sway.connect(depth).connect(level.gain);
    wind.connect(low).connect(level).connect(all);
    wind.start();
    sway.start();
    const timers = new Set<number>();
    for (const call of place.calls) {
      const again = (first = false) => {
        const [a, b] = call.every;
        const t = window.setTimeout(() => {
          timers.delete(t);
          if (!document.hidden && c.state === 'running')
            for (const [from, to, sec, delay] of call.notes) {
              const at = c.currentTime + delay;
              const o = c.createOscillator();
              const g = c.createGain();
              o.frequency.setValueAtTime(from, at);
              o.frequency.exponentialRampToValueAtTime(to, at + sec);
              g.gain.setValueAtTime(0.0001, at);
              g.gain.exponentialRampToValueAtTime(call.gain, at + 0.02);
              g.gain.exponentialRampToValueAtTime(0.0001, at + sec);
              o.connect(g).connect(all);
              o.start(at);
              o.stop(at + sec + 0.02);
            }
          again();
        }, (first ? Math.random() * b : a + Math.random() * (b - a)) * 1000);
        timers.add(t);
      };
      again(true);
    }
    now = {
      id: place,
      stop() {
        timers.forEach(clearTimeout);
        all.gain.cancelScheduledValues(c.currentTime);
        all.gain.setTargetAtTime(0.0001, c.currentTime, 0.25);
        setTimeout(() => (wind.stop(), sway.stop(), all.disconnect()), 1500);
      },
    };
  } catch {
    now = null;
  }
}
