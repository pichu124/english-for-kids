/** Chinese voice: the app's recordings; a line without one is read by the device's own Chinese voice. */
import { get } from './store';

let files: Record<string, string> = {};
export const ready = fetch('./audio/manifest.json').then((r) => (r.ok ? r.json() : {})).then((m) => { files = (m as { lines?: Record<string, string> }).lines ?? {}; }).catch(() => undefined);
/** 'm' = the man's voice in dialogues; the woman's voice reads everything else. */
export const keyOf = (zh: string, v: 'm' | 'f' = 'f', fast = false) => (fast ? `${zh}|${v === 'm' ? 'mn' : 'n'}` : v === 'm' ? `${zh}|m` : zh);
/** `fast` = recorded at the speed people really talk. */
export const fileOf = (zh: string, v: 'm' | 'f' = 'f', fast = false) => { const f = files[keyOf(zh, v, fast)] ?? files[keyOf(zh, v)] ?? files[zh]; return f ? `./audio/${f}` : null; };

/** True once the service worker is in charge; on the very first visit that takes a few seconds. */
const inApp = async (): Promise<boolean> => {
  const sw = navigator.serviceWorker;
  if (!sw || !import.meta.env.PROD) return false;
  if (!sw.controller) await new Promise<void>((ok) => { const t = setTimeout(ok, 20000); sw.addEventListener('controllerchange', () => { clearTimeout(t); ok(); }, { once: true }); });
  return !!sw.controller;
};
/** Fetch recordings ahead, so they play at once and without a connection (the service worker keeps them). Returns how many failed, or -1 where nothing can be kept. */
export async function fetchLines(keys: string[] | null, progress?: (part: number) => void): Promise<number> {
  await ready;
  if (!(await inApp())) return -1;
  const todo = [...new Set(keys ? keys.map((k) => files[k]).filter(Boolean) : Object.values(files))], total = todo.length;
  let bad = 0;
  const worker = async () => {
    for (let f; (f = todo.shift()); progress?.(1 - todo.length / total)) {
      try { const r = await fetch(`./audio/${f}`); if (!r.ok) bad++; else await r.arrayBuffer(); } catch { bad++; }
      if (bad > 5) return;
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return bad;
}
/** Recordings on this device / in the app. */
export async function saved(): Promise<[number, number]> {
  await ready;
  const all = Object.values(files);
  try { const have = new Set((await (await caches.open('tiengtrung-audio')).keys()).map((r) => r.url)); return [all.filter((f) => have.has(new URL(`./audio/${f}`, location.href).href)).length, all.length]; } catch { return [0, all.length]; }
}

let el: HTMLAudioElement | null = null, cut: (() => void) | null = null;
/** Called when something else stops the sound: a phone call, headphones pulled out. */
export const onCut = (fn: (() => void) | null) => { cut = fn; };
let stopNow: (() => void) | null = null, turn = 0;
export function hush(): void {
  turn++;
  const s = stopNow;
  stopNow = null;
  try { el?.pause(); } catch { /* ignore */ }
  try { speechSynthesis.cancel(); } catch { /* ignore */ }
  s?.();
}
/** Says a line; resolves when it ends (or is cut off by another line). Never rejects. */
export async function say(zh: string, o: { v?: 'm' | 'f'; slow?: boolean; fast?: boolean; /** No recording here and no Chinese voice on the device. */ miss?: () => void } = {}): Promise<void> {
  hush();
  const me = turn;
  await ready;
  if (me !== turn) return; // stopped while the list of recordings was loading
  const rate = get().settings.rate * (o.slow ? 0.65 : 1);
  const src = fileOf(zh, o.v, o.fast);
  return new Promise((resolve) => {
    let over = false, tried = false;
    const done = () => { if (over) return; over = true; clearTimeout(cap); if (stopNow === done) stopNow = null; resolve(); };
    const cap = setTimeout(done, 3000 + (zh.length * 700) / rate);
    stopNow = done;
    const engine = () => {
      const synth = window.speechSynthesis;
      if (tried) return;
      tried = true;
      if (over) return;
      if (!synth) { o.miss?.(); return done(); }
      const u = new SpeechSynthesisUtterance(zh);
      u.lang = 'zh-CN';
      u.rate = 0.85 * rate;
      const voice = synth.getVoices().find((x) => /^zh[-_](CN|Hans)/i.test(x.lang));
      if (voice) u.voice = voice;
      else o.miss?.();
      u.onend = u.onerror = done;
      synth.speak(u);
    };
    if (!src) return engine();
    if (!el) { const x = (el = new Audio()); x.addEventListener('pause', () => { if (x.paused && !x.ended && stopNow) cut?.(); }); }
    const a = el;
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
