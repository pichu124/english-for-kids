/**
 * The app's sounds: made by the app itself from small recipes (no audio files, works offline).
 * Knocks on wood, bells, glass, plucked strings… (synth.ts), in a small soft room, through one
 * limiter. Kept below Bix's voice, and nothing harsh: "soft" (not this one) is a gentle wooden
 * knock, never a buzzer.
 */
import { createSeededRng, makeRoom, renderSound, type SoundPart, type SoundRecipe } from './synth';

type Recipe = SoundRecipe & {
  /** Random change of pitch (semitones), so the same touch never sounds the same twice. */
  spread?: number;
  /** Share that goes into the room. */
  room?: number;
  /** Soon after each other it climbs these semitones. */
  climb?: number[];
};
const bell = (hz: number, delay: number, sec = 0.9, gain = 0.5, bright = 0.4): SoundPart => ({ kind: 'body', material: 'bell', hz, delay, sec, gain, bright });
const wood = (hz: number, delay = 0, sec = 0.16, gain = 1, bright = 0.35): SoundPart => ({ kind: 'body', material: 'wood', hz, delay, sec, gain, bright });
const pluck = (hz: number, delay: number, sec = 0.7, gain = 0.6): SoundPart => ({ kind: 'string', hz, delay, sec, gain, bright: 0.7 });
const sparkle = (delay: number, count = 9, gain = 0.12): SoundPart => ({ kind: 'grains', material: 'bell', count, span: 0.45, hz: [1800, 3600], sec: 0.3, gain, delay });

export const RECIPES = {
  tap: { level: -32, spread: 0.5, parts: [wood(900, 0, 0.07, 0.8, 0.4), { kind: 'tone', wave: 'sine', from: 700, to: 520, sec: 0.05, gain: 0.5 }] },
  pop: { level: -30, spread: 0.4, climb: [0, 2, 4, 5, 7, 9, 11, 12], room: 0.15, parts: [{ kind: 'tone', wave: 'sine', from: 380, to: 980, sec: 0.11, gain: 1, fall: 0.5 }, { kind: 'body', material: 'glass', hz: 1040, sec: 0.2, gain: 0.25, delay: 0.03 }] },
  success: { level: -25, room: 0.3, parts: [pluck(523, 0), pluck(659, 0.08), pluck(784, 0.16), bell(1047, 0.24, 1, 0.55), sparkle(0.26)] },
  soft: { level: -30, spread: 0.3, room: 0.15, parts: [wood(392, 0, 0.3, 1, 0.25), wood(330, 0.13, 0.36, 0.9, 0.25)] },
  micOn: { level: -30, parts: [bell(740, 0, 0.3, 0.7, 0.3)] },
  reward: { level: -24, room: 0.35, parts: [pluck(392, 0), pluck(523, 0.1), pluck(659, 0.2), pluck(784, 0.3), bell(1047, 0.4, 1.3, 0.5), bell(1319, 0.5, 1.4, 0.4), bell(1568, 0.6, 1.5, 0.35), { kind: 'body', material: 'drum', hz: 110, sec: 0.3, gain: 0.5, delay: 0.4 }, sparkle(0.45, 16, 0.14)] },
  place: { level: -29, spread: 0.6, room: 0.1, parts: [{ kind: 'body', material: 'wood', hz: 240, sec: 0.22, gain: 1 }, wood(520, 0.015, 0.1, 0.5)] },
  /** the bell over a shop door */
  door: { level: -29, room: 0.25, parts: [bell(1568, 0, 0.7, 0.5, 0.5), bell(1319, 0.11, 0.9, 0.5, 0.5), bell(1568, 0.25, 0.6, 0.2, 0.5)] },
  coin: { level: -29, room: 0.1, climb: [0, 2, 4, 5, 7], parts: [{ kind: 'body', material: 'metal', hz: 1650, sec: 0.2, gain: 0.5, bright: 0.5 }, { kind: 'body', material: 'metal', hz: 2210, sec: 0.32, gain: 0.5, delay: 0.055, bright: 0.5 }] },
  /** a page or a card turned over */
  page: { level: -31, spread: 1, room: 0.1, parts: [{ kind: 'noise', filter: 'band', from: 1500, to: 4600, sec: 0.16, gain: 1, attack: 0.05, q: 0.7 }, { kind: 'noise', filter: 'high', from: 3000, to: 2200, sec: 0.07, gain: 0.4, delay: 0.13 }] },
  // what happens in a film
  splash: { level: -29, spread: 1, room: 0.25, parts: [{ kind: 'noise', filter: 'band', from: 500, to: 2100, sec: 0.2, gain: 0.8, attack: 0.06, q: 0.8 }, { kind: 'noise', filter: 'low', from: 3400, to: 400, sec: 0.5, gain: 1, delay: 0.1, flutter: { hz: 17, depth: 0.4 } }, { kind: 'grains', material: 'glass', count: 12, span: 0.45, hz: [600, 1700], sec: 0.05, gain: 0.2, delay: 0.12, bright: 0.2 }] },
  drip: { level: -33, spread: 2, room: 0.4, parts: [{ kind: 'tone', wave: 'sine', from: 900, to: 1500, sec: 0.07, gain: 1 }, { kind: 'tone', wave: 'sine', from: 700, to: 1250, sec: 0.07, gain: 0.7, delay: 0.24 }, { kind: 'tone', wave: 'sine', from: 1000, to: 1700, sec: 0.07, gain: 0.8, delay: 0.5 }] },
  boom: { level: -29, room: 0.2, drive: 1.2, parts: [{ kind: 'body', material: 'drum', hz: 90, sec: 0.45, gain: 1 }, { kind: 'body', material: 'drum', hz: 130, sec: 0.3, gain: 0.6 }, { kind: 'grains', material: 'wood', count: 8, span: 0.2, hz: [300, 800], sec: 0.05, gain: 0.4 }] },
  notes: { level: -29, room: 0.35, parts: [pluck(523, 0), pluck(659, 0.14), pluck(784, 0.28), pluck(659, 0.42)] },
  magic: { level: -29, room: 0.4, parts: [{ kind: 'noise', filter: 'band', from: 800, to: 4200, sec: 0.35, gain: 0.25, attack: 0.28, q: 1.8 }, bell(880, 0.15, 0.9, 0.35), bell(1175, 0.24, 0.9, 0.35), sparkle(0.15, 14, 0.2)] },
  beep: { level: -30, parts: [{ kind: 'tone', wave: 'triangle', from: 440, to: 440, sec: 0.12, gain: 0.8, attack: 0.01, detune: 6 }, { kind: 'tone', wave: 'triangle', from: 440, to: 440, sec: 0.2, gain: 0.8, attack: 0.01, delay: 0.17, detune: 6 }] },
  hop: { level: -33, spread: 1, parts: [{ kind: 'tone', wave: 'sine', from: 260, to: 620, sec: 0.16, gain: 1, fall: 0.7 }] },
} satisfies Record<string, Recipe>;
export type SoundId = keyof typeof RECIPES;
const recipe = (id: SoundId): Recipe => RECIPES[id];

const RATE = 32_000;
let ctx: AudioContext | null = null;
let mix: { out: AudioNode; room: AudioNode } | null = null;
const made = new Map<SoundId, AudioBuffer>();
const climbs = new Map<SoundId, { step: number; at: number }>();

/** The shared AudioContext (music uses it too, so pausing for the microphone pauses everything). */
export function audioContext(): AudioContext | null {
  return ac();
}

function ac(): AudioContext | null {
  try {
    if (!ctx) {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Where sounds go: a limiter (many at once stay soft), and a small room beside it. */
export function mixer(): { out: AudioNode; room: AudioNode } | null {
  const c = ac();
  if (!c) return null;
  if (mix) return mix;
  const limiter = c.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.knee.value = 8;
  limiter.ratio.value = 8;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.16;
  limiter.connect(c.destination);
  const [left, right] = makeRoom({ sec: 0.9, tone: 3200 }, c.sampleRate, createSeededRng(7));
  const echo = c.createBuffer(2, left.length, c.sampleRate);
  echo.copyToChannel(left, 0);
  echo.copyToChannel(right, 1);
  const room = c.createConvolver();
  room.normalize = false;
  room.buffer = echo;
  room.connect(limiter);
  mix = { out: limiter, room };
  return mix;
}

function bufferOf(c: AudioContext, id: SoundId): AudioBuffer {
  let b = made.get(id);
  if (!b) {
    const samples = renderSound(recipe(id), RATE, createSeededRng(1));
    b = c.createBuffer(1, samples.length, RATE);
    b.copyToChannel(samples, 0);
    made.set(id, b);
  }
  return b;
}

/** Play one of the recipes. */
export function play(id: SoundId): void {
  if (document.hidden) return;
  try {
    const c = ac();
    const m = mixer();
    if (!c || !m) return;
    const r = recipe(id);
    let semi = (Math.random() * 2 - 1) * (r.spread ?? 0);
    if (r.climb) {
      const before = climbs.get(id);
      const step = before && c.currentTime - before.at < 0.8 ? Math.min(before.step + 1, r.climb.length - 1) : 0;
      climbs.set(id, { step, at: c.currentTime });
      semi += r.climb[step];
    }
    const s = c.createBufferSource();
    s.buffer = bufferOf(c, id);
    s.playbackRate.value = 2 ** (semi / 12);
    s.connect(m.out);
    if (r.room) {
      const send = c.createGain();
      send.gain.value = r.room;
      s.connect(send).connect(m.room);
      s.onended = () => send.disconnect();
    }
    s.start();
  } catch {
    /* a sound is never worth an error */
  }
}

let warming = false;
/** Make the sounds one by one while nothing else happens, so the first touch is not late. */
function warmUp(): void {
  if (warming) return;
  warming = true;
  const ids = Object.keys(RECIPES) as SoundId[];
  const next = () => {
    const id = ids.shift();
    if (!id || !ctx) return;
    try {
      bufferOf(ctx, id);
    } catch {
      return;
    }
    setTimeout(next, 60);
  };
  setTimeout(next, 200);
}

export const sfx = {
  /** Release the audio output while speech recognition listens: on some Android
   *  devices a running AudioContext stops the speech service from hearing anything.
   *  The next sound effect resumes it automatically. */
  pause() {
    try {
      if (ctx && ctx.state === 'running') void ctx.suspend();
    } catch {
      /* ignore */
    }
  },
  /** Back after pause() (only if sound was already on). */
  resume() {
    if (ctx) ac();
  },
  /** Call once from a tap so later sounds are allowed. */
  unlock() {
    if (ac()) warmUp();
  },
  tap: () => play('tap'),
  pop: () => play('pop'),
  success: () => play('success'),
  soft: () => play('soft'),
  micOn: () => play('micOn'),
  reward: () => play('reward'),
  place: () => play('place'),
};
