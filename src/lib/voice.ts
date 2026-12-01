/**
 * Recorded voice: when a real person's recording of a line exists, Bix plays it instead of the
 * phone's speech engine (which sounds robotic on cheap phones, or may have no English voice).
 *
 * public/audio/manifest.json maps each recorded line (normalised text) to its file:
 *   { "lines": { "this is a dog": "this-is-a-dog-1a2b.mp3", … } }
 * A line is played sentence by sentence. A sentence with no recording is tried in parts between
 * commas ("How are you today, Shin?" → the recording of "How are you today" + "Shin" by the
 * engine); what is still missing is said by the speech engine, so Bix is never silent. A line with
 * no recording at all goes to the speech engine as before. With an empty manifest (the default)
 * nothing changes. List of lines to record: scripts/voice-lines.mjs.
 */
import { getState } from './storage';

let lines: Record<string, string> = {};
let loaded: Promise<void> | null = null;

/** "Hello, Bix!" → "hello bix" (apostrophes kept: "it's"). */
export const normalizeLine = (t: string) =>
  t
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** "Great! Find the cat." → ["Great!", "Find the cat."] */
export const splitSentences = (t: string) =>
  t
    .split(/(?<=[.!?…])\s+/)
    .map((x) => x.trim())
    .filter((x) => normalizeLine(x));

export function loadVoice(): Promise<void> {
  loaded ??= fetch('/audio/manifest.json')
    .then((r) => (r.ok ? r.json() : null))
    .then((m) => {
      if (m && typeof m.lines === 'object' && m.lines) lines = m.lines as Record<string, string>;
    })
    .catch(() => undefined);
  return loaded;
}

/** How many lines have a recording (parent area). */
export const recordedCount = () => Object.keys(lines).length;
const enabled = () => getState().settings.recorded !== false && recordedCount() > 0;

/** One piece of a line: a recording to play, or (no `file`) text for the speech engine. */
export type VoicePart = { text: string; file?: string };

/** The line in pieces to play one after the other, or null when nothing in it is recorded. */
export function voicePlan(text: string): VoicePart[] | null {
  if (!enabled()) return null;
  const parts: VoicePart[] = [];
  const add = (p: VoicePart) => {
    const last = parts[parts.length - 1];
    // pieces without a recording next to each other are said in one go (sounds more natural)
    if (!p.file && last && !last.file) last.text += ` ${p.text}`;
    else parts.push(p);
  };
  for (const s of splitSentences(text)) {
    const f = lines[normalizeLine(s)];
    if (f) {
      add({ text: s, file: `/audio/${f}` });
      continue;
    }
    const clauses = s.split(/,\s+/).filter((c) => normalizeLine(c));
    const found = clauses.map((c) => lines[normalizeLine(c)]);
    if (clauses.length < 2 || !found.some(Boolean)) add({ text: s });
    else clauses.forEach((c, i) => add(found[i] ? { text: c, file: `/audio/${found[i]}` } : { text: c }));
  }
  return parts.some((p) => p.file) ? parts : null;
}

let playing: HTMLAudioElement | null = null;
export function stopRecording(): void {
  try {
    playing?.pause();
  } catch {
    /* ignore */
  }
  playing = null;
}

/** Play the files one after the other; false if a file could not be played (fall back to the engine). */
export async function playRecordings(files: string[], rate: number, alive: () => boolean): Promise<boolean> {
  for (const f of files) {
    if (!alive()) return true;
    const ok = await new Promise<boolean>((resolve) => {
      const a = new Audio(f);
      playing = a;
      // the speed slider (0.8 = normal) also slows recordings down a little
      a.playbackRate = Math.min(1.2, Math.max(0.7, rate / 0.8));
      a.preservesPitch = true;
      const done = (v: boolean) => {
        clearTimeout(t);
        a.onended = a.onerror = a.onpause = null;
        resolve(v);
      };
      const t = setTimeout(() => done(true), 20000);
      a.onended = () => done(true);
      a.onpause = () => done(true); // stopped by the app (next screen, next line)
      a.onerror = () => done(false);
      a.play().catch(() => done(false));
    });
    if (!ok) return false;
  }
  return true;
}

/** The cache the service worker keeps recordings in (efk-audio-…), if any. */
async function audioCache(): Promise<Cache | null> {
  try {
    const name = (await caches.keys()).find((k) => k.startsWith('efk-audio-'));
    return name ? await caches.open(name) : null;
  } catch {
    return null;
  }
}

/** How many recordings are saved on this device for offline use (parent area). */
export async function voiceCachedCount(): Promise<number> {
  const c = await audioCache();
  if (!c) return 0;
  try {
    return (await c.keys()).filter((r) => new URL(r.url).pathname.startsWith('/audio/')).length;
  } catch {
    return 0;
  }
}

let prefetching = false;
/**
 * Download every recording quietly in the background, a few at a time, so Bix's voice works
 * offline too. Skipped without a service worker, offline, or when the phone asks to save data.
 * Files already saved are skipped; it can stop and continue on another day.
 */
export async function prefetchVoice(onProgress?: (done: number, total: number) => void): Promise<void> {
  const files = [...new Set(Object.values(lines))];
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (prefetching || !files.length || !enabled() || !navigator.onLine || conn?.saveData || !navigator.serviceWorker?.controller) return;
  prefetching = true;
  try {
    const cache = await audioCache();
    let done = 0;
    const queue = [...files];
    const worker = async () => {
      for (let f = queue.shift(); f; f = queue.shift()) {
        if (!navigator.onLine) return;
        const url = `/audio/${f}`;
        try {
          if (!(cache && (await cache.match(url)))) await fetch(url); // the worker keeps a copy
        } catch {
          /* try again another time */
        }
        onProgress?.(++done, files.length);
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  } finally {
    prefetching = false;
  }
}
