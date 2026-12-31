/** Chinese voice: the app's recordings; a line without one is read by the device's own Chinese voice. */
import { get } from './store';

let files: Record<string, string> = {};
export const ready = fetch('./audio/manifest.json').then((r) => (r.ok ? r.json() : {})).then((m) => { files = (m as { lines?: Record<string, string> }).lines ?? {}; }).catch(() => undefined);
/** 'm' = the man's voice in dialogues; the woman's voice reads everything else. */
export const fileOf = (zh: string, v: 'm' | 'f' = 'f') => { const f = files[v === 'm' ? `${zh}|m` : zh] ?? files[zh]; return f ? `./audio/${f}` : null; };

let el: HTMLAudioElement | null = null;
let stopNow: (() => void) | null = null;
export function hush(): void {
  const s = stopNow;
  stopNow = null;
  try { el?.pause(); } catch { /* ignore */ }
  try { speechSynthesis.cancel(); } catch { /* ignore */ }
  s?.();
}
/** Says a line; resolves when it ends (or is cut off by another line). Never rejects. */
export async function say(zh: string, o: { v?: 'm' | 'f'; slow?: boolean } = {}): Promise<void> {
  hush();
  await ready;
  const rate = get().settings.rate * (o.slow ? 0.65 : 1);
  const src = fileOf(zh, o.v);
  return new Promise((resolve) => {
    let over = false;
    const done = () => { if (over) return; over = true; clearTimeout(cap); if (stopNow === done) stopNow = null; resolve(); };
    const cap = setTimeout(done, 3000 + (zh.length * 700) / rate);
    stopNow = done;
    const engine = () => {
      const synth = window.speechSynthesis;
      if (over || !synth) return done();
      const u = new SpeechSynthesisUtterance(zh);
      u.lang = 'zh-CN';
      u.rate = 0.85 * rate;
      const voice = synth.getVoices().find((x) => /^zh[-_](CN|Hans)/i.test(x.lang));
      if (voice) u.voice = voice;
      u.onend = u.onerror = done;
      synth.speak(u);
    };
    if (!src) return engine();
    const a = (el ??= new Audio());
    a.onended = done;
    a.onerror = engine;
    a.src = src;
    a.defaultPlaybackRate = a.playbackRate = Math.max(0.5, rate);
    a.preservesPitch = true; // slower must not change the tones
    a.play().catch((e) => { if (e?.name !== 'AbortError') engine(); });
  });
}

let ac: AudioContext | null = null;
export const audioContext = () => (ac ??= new AudioContext());
export async function decode(buf: ArrayBuffer): Promise<AudioBuffer> { return audioContext().decodeAudioData(buf); }
/** Play back the learner's own recording (from memory only). */
export function playBuffer(b: AudioBuffer): void {
  hush();
  const c = audioContext();
  void c.resume();
  const s = c.createBufferSource();
  s.buffer = b;
  s.connect(c.destination);
  s.start();
  stopNow = () => { try { s.stop(); } catch { /* ignore */ } };
}

/** Record until stop() or `maxMs`. The sound stays in memory and is gone when the page moves on. */
export async function record(maxMs = 4000): Promise<{ stop: () => void; result: Promise<AudioBuffer> }> {
  hush();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
  const rec = new MediaRecorder(stream);
  const parts: Blob[] = [];
  rec.ondataavailable = (e) => parts.push(e.data);
  const free = () => stream.getTracks().forEach((t) => t.stop());
  const result = new Promise<AudioBuffer>((ok, no) => {
    rec.onstop = () => { free(); new Blob(parts).arrayBuffer().then(decode).then(ok, no); };
    rec.onerror = () => { free(); no(new Error('record')); };
  });
  const stop = () => { clearTimeout(t); if (rec.state !== 'inactive') rec.stop(); };
  const t = setTimeout(stop, maxMs);
  rec.start();
  return { stop, result };
}
