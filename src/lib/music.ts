/**
 * A tiny synthesizer that plays the public-domain tunes in tunes.ts:
 * melody (soft triangle), bass on the chord root, a light tick on each beat.
 * Everything is generated live with Web Audio — no files, works offline.
 */
import { audioContext, mixer } from './sfx';
import { getState } from './storage';
import { melody, tuneById, TUNES, type Tune } from './tunes';

export type MusicMode = 'off' | 'chant' | 'all';
export const MUSIC_LABEL: Record<MusicMode, string> = { off: 'Tắt nhạc', chant: 'Chỉ khi đọc vè', all: 'Vè + nhạc nền nhẹ' };
export const musicMode = (): MusicMode => getState().settings.music ?? 'chant';

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const ROOT: Record<string, number> = { C: 48, D: 50, E: 52, F: 53, G: 43, A: 45, B: 47 };

export type Player = { stop(): void; tune: Tune };

/** Start a tune looping. `vol` 0–1 (keep it low under speech); `onBeat` fires on every beat. */
export function playTune(tune: Tune, opts: { vol?: number; onBeat?: () => void; loops?: number; /** no drum ticks (Bedtime) */ quiet?: boolean } = {}): Player | null {
  const ctx = audioContext();
  if (!ctx) return null;
  const master = ctx.createGain();
  master.gain.value = Math.max(0, Math.min(1, opts.vol ?? 0.5)) * 0.5;
  const m = mixer();
  master.connect(m?.out ?? ctx.destination);
  if (m) {
    const send = ctx.createGain();
    send.gain.value = 0.3;
    master.connect(send).connect(m.room);
  }
  const { notes, length } = melody(tune);
  const chords = tune.chords.split(/\s+/).filter(Boolean);
  const unit = 60 / tune.bpm;
  const timers: number[] = [];
  let loopStart = ctx.currentTime + 0.12;
  let loop = 0;
  let next = 0; // index into a merged, time-sorted list built per loop
  type Ev = { at: number; kind: 'note' | 'bass' | 'tick'; midi?: number; units?: number; accent?: boolean };
  const events: Ev[] = [
    ...notes.map((n) => ({ at: n.at, kind: 'note' as const, midi: n.midi, units: n.units })),
    ...chords.map((c, i) => ({ at: i * tune.chordEvery, kind: 'bass' as const, midi: ROOT[c[0]] ?? 48, units: tune.chordEvery })),
    ...Array.from({ length: opts.quiet ? 0 : Math.ceil(length / tune.beatEvery) }, (_, i) => ({ at: i * tune.beatEvery, kind: 'tick' as const, accent: i % 2 === 0 })),
  ].sort((a, b) => a.at - b.at);

  // two voices a few cents apart through a soft filter: warmer than one bare wave
  const voice = (type: OscillatorType, f: number, t0: number, dur: number, vol: number, o: { cutoff?: number; attack?: number; detune?: number; ring?: boolean } = {}) => {
    const g = ctx.createGain();
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = o.cutoff ?? 2400;
    low.connect(g).connect(master);
    g.gain.setValueAtTime(0.0001, t0);
    const up = Math.min(o.attack ?? 0.012, dur * 0.4);
    g.gain.exponentialRampToValueAtTime(vol, t0 + up);
    if (!o.attack) g.gain.exponentialRampToValueAtTime(vol * 0.55, t0 + Math.max(up + 0.01, Math.min(0.18, dur * 0.5)));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    for (const cents of o.detune ? [-o.detune, o.detune] : [0]) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(f, t0);
      osc.detune.value = cents;
      osc.connect(low);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    }
  };
  /** A soft shaker on the beat. */
  const noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.1), ctx.sampleRate);
  noise.getChannelData(0).forEach((_, i, d) => (d[i] = Math.random() * 2 - 1));
  const shaker = (t0: number, accent?: boolean) => {
    const n = ctx.createBufferSource();
    const g = ctx.createGain();
    const band = ctx.createBiquadFilter();
    n.buffer = noise;
    band.type = 'highpass';
    band.frequency.setValueAtTime(accent ? 1600 : 1200, t0);
    g.gain.setValueAtTime(accent ? 0.05 : 0.03, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07);
    n.connect(band).connect(g).connect(master);
    n.start(t0);
    n.stop(t0 + 0.09);
  };

  const schedule = () => {
    const horizon = ctx.currentTime + 0.3;
    for (;;) {
      if (next >= events.length) {
        loop++;
        if (opts.loops && loop >= opts.loops) return stop();
        loopStart += length * unit;
        next = 0;
      }
      const e = events[next];
      const t0 = loopStart + e.at * unit;
      if (t0 > horizon) break;
      next++;
      if (t0 < ctx.currentTime - 0.05) continue; // fell behind (tab was asleep): skip, don't burst
      if (e.kind === 'note') {
        // a music box: the note, and a little of its octave that fades at once
        const dur = Math.max(0.12, e.units! * unit * 0.92);
        voice('triangle', freq(e.midi!), t0, dur, 0.13, { detune: 4 });
        voice('sine', freq(e.midi! + 12), t0, Math.min(dur, 0.35), 0.05, { cutoff: 5000 });
      }
      else if (e.kind === 'bass') {
        voice('triangle', freq(e.midi!), t0, e.units! * unit * 0.9, 0.2, { cutoff: 700 });
        // the open fifth above, very soft: fits major and minor
        for (const up of [12, 19]) voice('triangle', freq(e.midi! + up), t0, e.units! * unit, 0.022, { cutoff: 900, attack: 0.2, detune: 7 });
      }
      else {
        shaker(t0, e.accent);
        if (opts.onBeat) timers.push(window.setTimeout(opts.onBeat, Math.max(0, (t0 - ctx.currentTime) * 1000)));
      }
    }
  };
  const iv = window.setInterval(schedule, 60);
  schedule();

  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    clearInterval(iv);
    timers.forEach(clearTimeout);
    try {
      master.gain.setTargetAtTime(0.0001, ctx!.currentTime, 0.08);
      setTimeout(() => master.disconnect(), 400);
    } catch {
      /* ignore */
    }
  }
  return { stop, tune };
}

// ---------------------------------------------------------------- background music

let bg: Player | null = null;
let bgIndex = Math.floor(Math.random() * TUNES.length);

/** Very soft music on the calm screens, only when the parent chose "all". */
export function setBackground(on: boolean): void {
  if (on && musicMode() === 'all') {
    if (bg) return;
    const tune = TUNES[bgIndex++ % TUNES.length];
    bg = playTune(tune, { vol: 0.18 });
  } else {
    bg?.stop();
    bg = null;
  }
}

export { tuneById };
