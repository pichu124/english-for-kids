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

/** One piece of a line: a recording to play, or (no `file`) text for the speech engine; `at` = where it starts in the line. */
export type VoicePart = { text: string; file?: string; at: number };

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
  let cursor = 0;
  for (const s of splitSentences(text)) {
    const at = Math.max(0, text.indexOf(s, cursor));
    cursor = at + s.length;
    const f = lines[normalizeLine(s)];
    if (f) {
      add({ text: s, file: `/audio/${f}`, at });
      continue;
    }
    const clauses = s.split(/,\s+/).filter((c) => normalizeLine(c));
    const found = clauses.map((c) => lines[normalizeLine(c)]);
    if (clauses.length < 2 || !found.some(Boolean)) {
      add({ text: s, at });
      continue;
    }
    let c0 = 0;
    clauses.forEach((c, i) => {
      const ca = Math.max(0, s.indexOf(c, c0));
      c0 = ca + c.length;
      add(found[i] ? { text: c, file: `/audio/${found[i]}`, at: at + ca } : { text: c, at: at + ca });
    });
  }
  return parts.some((p) => p.file) ? parts : null;
}

/*
 * One audio element for every recording: two lines can never play at once, stopping it always works
 * (leaving a screen, a new line, the microphone opening), and on iPads one element that has played
 * once after a tap keeps the right to play.
 */
let el: HTMLAudioElement | null = null;
/** How loud recordings are (Bedtime gets softer and softer). iPhones keep their own volume. */
let volume = 1;
export const voiceVolume = () => volume;
export function setVoiceVolume(v: number): void {
  volume = Math.min(1, Math.max(0, v));
  if (el) el.volume = volume;
}
let finishCurrent: ((played: boolean) => void) | null = null;
/** Stop the recording that is playing, if any. */
export function stopRecording(): void {
  const f = finishCurrent;
  finishCurrent = null;
  f?.(true);
  try {
    el?.pause();
  } catch {
    /* ignore */
  }
}

/** How long a recording may take to start before the speech engine says the line instead (slow network). */
const START_TIMEOUT_MS = 2500;
/** After one recording did not come in time (Wi-Fi without Internet): for two minutes only recordings saved on
 *  this device are played, the phone's voice says the rest at once. */
let slowUntil = 0;
async function savedHere(file: string): Promise<boolean> {
  try {
    return !!(await caches.match(file));
  } catch {
    return false;
  }
}
/** Played before the service worker was ready (the very first visit): fetched again once it is, so they work offline. */
const early = new Set<string>();
if (typeof navigator !== 'undefined')
  navigator.serviceWorker?.addEventListener?.('controllerchange', async () => {
    for (const f of [...early]) {
      early.delete(f);
      await fetch(f).catch(() => undefined);
    }
  });

function playOne(file: string, rate: number, onStart?: (seconds: number) => void): Promise<boolean> {
  stopRecording();
  const a = (el ??= new Audio());
  return new Promise<boolean>((resolve) => {
    let cap: ReturnType<typeof setTimeout> | undefined;
    const finish = (played: boolean) => {
      if (finishCurrent === finish) finishCurrent = null;
      clearTimeout(startTimer);
      clearTimeout(cap);
      a.onplaying = a.onended = a.onerror = null;
      resolve(played);
    };
    finishCurrent = finish;
    const mine = () => finishCurrent === finish;
    const startTimer = setTimeout(() => {
      if (!mine()) return;
      try {
        a.pause();
      } catch {
        /* ignore */
      }
      slowUntil = Date.now() + 120_000;
      finish(false); // not started in time: the engine says it
    }, START_TIMEOUT_MS);
    // the speed slider (0.8 = normal) also slows recordings down a little
    const speed = Math.min(1.2, Math.max(0.7, rate / 0.8));
    a.onplaying = () => {
      if (!mine()) return;
      clearTimeout(startTimer);
      if (!navigator.serviceWorker?.controller) early.add(file);
      const secs = Number.isFinite(a.duration) && a.duration > 0 ? a.duration / speed : 0;
      onStart?.(secs);
      // in case "ended" never comes (the tab went to the background…)
      cap = setTimeout(() => mine() && (a.pause(), finish(true)), Math.max(8000, secs * 1000 + 3000));
    };
    a.onended = () => mine() && finish(true);
    a.onerror = () => mine() && finish(false);
    a.volume = volume;
    a.src = file;
    a.defaultPlaybackRate = a.playbackRate = speed;
    a.preservesPitch = true;
    a.play().catch(() => mine() && finish(false));
  });
}

/** Play the files one after the other; false if a file could not be played (fall back to the engine). */
export async function playRecordings(files: string[], rate: number, alive: () => boolean, onStart?: (seconds: number) => void): Promise<boolean> {
  for (const f of files) {
    if (!alive()) return true;
    if (Date.now() < slowUntil && !(await savedHere(f))) return false;
    if (!alive()) return true;
    const ok = await playOne(f, rate, onStart);
    if (!alive()) return true;
    if (!ok) return false;
  }
  return true;
}

/** The cache the service worker keeps recordings in, if any. */
async function audioCache(): Promise<Cache | null> {
  try {
    return (await caches.keys()).includes('efk-audio') ? await caches.open('efk-audio') : null;
  } catch {
    return null;
  }
}

/** How many recordings of the current voice are saved on this device for offline use (parent area). */
export async function voiceCachedCount(): Promise<number> {
  const c = await audioCache();
  if (!c) return 0;
  try {
    const want = new Set(Object.values(lines).map((f) => `/audio/${f}`));
    return (await c.keys()).filter((r) => {
      const u = new URL(r.url);
      return want.has(u.pathname + u.search);
    }).length;
  } catch {
    return 0;
  }
}

type Conn = { saveData?: boolean; type?: string };
const conn = () => (navigator as Navigator & { connection?: Conn }).connection;
/** Sure to be on Wi-Fi (or a cable)? Only Chrome on Android tells; elsewhere the parent starts the download. */
export const onWifi = () => ['wifi', 'ethernet'].includes(conn()?.type ?? '');
/** The parent chose to download the voice on this device (it then carries on by itself next time). */
const WANT_KEY = 'efk.voice.download';
export const voiceDownloadChosen = () => {
  try {
    return localStorage.getItem(WANT_KEY) === '1';
  } catch {
    return false;
  }
};

let prefetching = false;
/**
 * Download every recording quietly in the background, one at a time, so Bix's voice works offline.
 * By itself only on Wi-Fi (a whole class downloading over one connection, or a family on mobile data,
 * must not be flooded); when a parent presses the button (`manual`), on any connection, and from then
 * on by itself on this device. Pauses while the app is hidden; files already saved are skipped, so it
 * can stop and continue another day.
 */
export async function prefetchVoice(onProgress?: (done: number, total: number) => void, manual = false): Promise<void> {
  const files = [...new Set(Object.values(lines))];
  if (prefetching || !files.length || !enabled() || !navigator.onLine || !navigator.serviceWorker?.controller) return;
  if (manual) {
    try {
      localStorage.setItem(WANT_KEY, '1');
    } catch {
      /* ignore */
    }
  } else if (conn()?.saveData || !(onWifi() || voiceDownloadChosen())) return;
  prefetching = true;
  try {
    const cache = await audioCache();
    let done = 0;
    for (const f of files) {
      if (!navigator.onLine) return;
      while (document.hidden) await new Promise((r) => setTimeout(r, 5000));
      const url = `/audio/${f}`;
      try {
        if (!(cache && (await cache.match(url)))) await fetch(url); // the service worker keeps a copy
      } catch {
        /* try again another time */
      }
      onProgress?.(++done, files.length);
    }
  } finally {
    prefetching = false;
  }
}
