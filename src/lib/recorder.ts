/**
 * The child's own voice, to listen to again right away (🦜 Echo, 🎙️ My voice).
 * PRIVACY: a recording lives only in this page's memory, inside the screen that made it. It is never
 * written to storage, a file or a cache, and never sent anywhere. Leaving the screen lets it go.
 * The microphone is open only while the child is speaking: every path closes it.
 * (This does not run together with speech recognition: many Android devices cannot do both.)
 */
import { audioContext } from './sfx';

/** What was said, ready to play: the quiet start and end are cut off, a soft voice is made louder. */
export type Take = { sound: AudioBuffer; from: number; length: number; gain: number };
export type Recorded = { status: 'ok'; take: Take } | { status: 'quiet' | 'denied' | 'nomic' | 'stopped' };

export const canRecord = (): boolean => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

/** Where the voice is in the sound: from the first loud moment to the last. null: nobody spoke. */
export function voicePart(data: Float32Array, rate: number): { from: number; length: number; gain: number } | null {
  const size = Math.round(rate * 0.02);
  const loud: number[] = [];
  let peak = 0;
  for (let i = 0; i + size <= data.length; i += size) {
    let sum = 0;
    for (let j = i; j < i + size; j++) {
      sum += data[j] * data[j];
      peak = Math.max(peak, Math.abs(data[j]));
    }
    loud.push(Math.sqrt(sum / size));
  }
  const top = loud.reduce((a, b) => Math.max(a, b), 0);
  if (top < 0.008) return null;
  const on = loud.map((v) => v > Math.max(0.004, top * 0.12));
  const a = Math.max(0, on.indexOf(true) * 0.02 - 0.15);
  const b = Math.min(data.length / rate, (on.lastIndexOf(true) + 1) * 0.02 + 0.25);
  return { from: a, length: b - a, gain: Math.min(6, 0.85 / Math.max(peak, 0.01)) };
}

let close: (() => void) | null = null;
/** Stop at once and throw away what was said (the child left, the app went to the background). */
export const dropRecording = () => close?.();
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => document.hidden && dropRecording());

/**
 * Record one line. It ends by itself when the child has spoken and is then quiet for a moment, when
 * `done` is called (a tap), or after `maxMs`.
 */
export async function record(opts: { maxMs?: number; onStart?: () => void; onLevel?: (v: number) => void; control?: { done?: () => void } } = {}): Promise<Recorded> {
  dropRecording();
  const ctx = audioContext();
  if (!canRecord() || !ctx) return { status: 'nomic' };
  let dropped = false;
  close = () => (dropped = true);
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch (e) {
    close = null;
    return { status: (e as Error)?.name === 'NotAllowedError' || (e as Error)?.name === 'SecurityError' ? 'denied' : 'nomic' };
  }
  const off = () => stream.getTracks().forEach((t) => t.stop());
  if (dropped) return (off(), { status: 'stopped' });
  const src = ctx.createMediaStreamSource(stream);
  const ear = ctx.createAnalyser();
  ear.fftSize = 1024;
  src.connect(ear);
  const buf = new Float32Array(ear.fftSize);
  const parts: Blob[] = [];
  let timer = 0;
  try {
    const rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
    const ended = new Promise<void>((r) => (rec.onstop = rec.onerror = () => r()));
    const stop = () => rec.state !== 'inactive' && rec.stop();
    close = () => ((dropped = true), stop());
    if (opts.control) opts.control.done = stop;
    rec.start();
    opts.onStart?.();
    const t0 = performance.now();
    let spoke = 0;
    let last = 0;
    timer = window.setInterval(() => {
      ear.getFloatTimeDomainData(buf);
      const v = Math.sqrt(buf.reduce((n, x) => n + x * x, 0) / buf.length);
      opts.onLevel?.(Math.min(1, v * 8));
      const now = performance.now();
      if (v > 0.02) (spoke++, (last = now));
      if (now - t0 > (opts.maxMs ?? 9000) || (spoke > 2 && now - last > 1400)) stop();
    }, 60);
    await ended;
  } catch {
    return { status: 'nomic' };
  } finally {
    clearInterval(timer);
    off();
    src.disconnect();
    close = null;
  }
  if (dropped) return { status: 'stopped' };
  try {
    const sound = await ctx.decodeAudioData(await new Blob(parts).arrayBuffer());
    const part = voicePart(sound.getChannelData(0), sound.sampleRate);
    return part ? { status: 'ok', take: { sound, ...part } } : { status: 'quiet' };
  } catch {
    return { status: 'quiet' };
  }
}

let playing: AudioBufferSourceNode | null = null;
export function stopTake(): void {
  try {
    playing?.stop();
  } catch {
    /* already over */
  }
}
/** Play it once; resolves when it is over (or stopped). */
export function playTake(t: Take): Promise<void> {
  stopTake();
  const ctx = audioContext();
  if (!ctx) return Promise.resolve();
  return new Promise((resolve) => {
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = t.sound;
    gain.gain.value = t.gain;
    src.connect(gain).connect(ctx.destination);
    playing = src;
    const end = () => {
      if (playing === src) playing = null;
      clearTimeout(late);
      resolve();
    };
    src.onended = end;
    const late = setTimeout(end, t.length * 1000 + 1500); // a sleeping audio output never ends
    src.start(0, t.from, t.length);
  });
}
