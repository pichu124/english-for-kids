/** Text-to-speech via the browser's speechSynthesis (en-US). */
import { getState } from './storage';
import { voiceVolume, playRecordings, stopRecording, voicePlan, type VoicePart } from './voice';

const synth: SpeechSynthesis | undefined =
  typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : undefined;

let voices: SpeechSynthesisVoice[] = [];
let generation = 0;
/** Utterances still in flight. Chrome can garbage-collect an utterance mid-speech
 *  (it then goes silent and never fires `onend`) unless something holds on to it. */
const live = new Set<SpeechSynthesisUtterance>();

/** What happened to the last line spoken — shown in the parent area to diagnose "no sound". */
export const lastSpeech: { text: string; voice: string; result: string } = { text: '', voice: '', result: '' };

function loadVoices() {
  if (!synth) return;
  voices = synth.getVoices();
}
if (synth) {
  loadVoices();
  synth.addEventListener?.('voiceschanged', loadVoices);
}

/** Voices load asynchronously in Chrome; wait (briefly) for the first list. */
function voicesReady(): Promise<void> {
  if (!synth || voices.length) return Promise.resolve();
  return new Promise((resolve) => {
    const t = setTimeout(resolve, 1000);
    synth.addEventListener?.(
      'voiceschanged',
      () => {
        clearTimeout(t);
        loadVoices();
        resolve();
      },
      { once: true },
    );
  });
}

export function ttsSupported(): boolean {
  return !!synth;
}

export function allVoices(): SpeechSynthesisVoice[] {
  loadVoices();
  return voices;
}

export function englishVoices(): SpeechSynthesisVoice[] {
  return allVoices().filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('en'));
}

export function pickVoice(): SpeechSynthesisVoice | undefined {
  const list = englishVoices();
  const wanted = getState().settings.voiceURI;
  if (wanted) {
    const v = list.find((x) => x.voiceURI === wanted);
    if (v) return v;
  }
  // the accent the parent chose (British, like Cambridge, or American), else any English voice
  const want = accent().toLowerCase();
  const same = list.filter((v) => v.lang.replace('_', '-').toLowerCase() === want);
  return (
    same.find((v) => v.localService) || // offline-capable first
    same.find((v) => /google/i.test(v.name)) ||
    same[0] ||
    list.find((v) => v.lang.replace('_', '-').toLowerCase() === 'en-us') ||
    list[0]
  );
}

/** 'en-GB' (British) or 'en-US' (American, the default): Khu bố mẹ → Giọng đọc. */
export const accent = (): 'en-GB' | 'en-US' => (getState().settings.accent === 'en-GB' ? 'en-GB' : 'en-US');
/** Does this device have a voice for that accent? */
export const hasAccent = (a: 'en-GB' | 'en-US') => englishVoices().some((v) => v.lang.replace('_', '-').toLowerCase() === a.toLowerCase());

/** Stop anything currently being spoken and invalidate pending sequences. */
export function stopSpeaking(): void {
  generation++;
  stopRecording();
  try {
    if (synth && (synth.speaking || synth.pending) && !onlyPrimer()) synth.cancel();
  } catch {
    /* ignore */
  }
}

/**
 * Wake the speech engine from inside a tap. Android Chrome can silently drop the
 * first line spoken after the page loads unless speaking started from a user
 * gesture; a silent one-word utterance in the Play tap unlocks it.
 */
let primed = false;
let primer: SpeechSynthesisUtterance | null = null;
/** True when nothing but the silent wake-up line is playing (it must not be cancelled). */
const onlyPrimer = () => live.size > 0 && [...live].every((u) => u === primer);
export function primeSpeech(): void {
  if (!synth || primed) return;
  primed = true;
  try {
    const u = (primer = new SpeechSynthesisUtterance('hi'));
    u.lang = 'en-US';
    u.volume = 0;
    u.onend = u.onerror = () => live.delete(u);
    live.add(u);
    synth.speak(u);
  } catch {
    /* ignore */
  }
}

/**
 * Speak text and resolve when done. Always resolves (never rejects) — on some
 * devices `onend` never fires, so a length-based timeout backs it up.
 * If a line has not started after ~1.5 s (the engine dropped it), it is sent once more.
 */
type SayOpts = { rate?: number; pitch?: number; onWord?: (charIndex: number) => void; /** the speech engine even when there is a recording (parent area test) */ engine?: boolean };

/**
 * 🐢 Slow repeat: when the child taps to hear the same thing again (a word, "listen again"),
 * Bix says it more slowly. Only for taps: lines the app repeats by itself keep their speed.
 */
let lastTap = { t: 0, x: 0, y: 0 };
let lastLine = { text: '', t: 0 };
if (typeof document !== 'undefined') document.addEventListener('pointerdown', (e) => (lastTap = { t: Date.now(), x: e.clientX, y: e.clientY }), true);
function slowRepeat(text: string): boolean {
  const now = Date.now();
  const again = now - lastTap.t < 700 && text === lastLine.text && now - lastLine.t < 10000;
  lastLine = { text, t: now };
  if (again && typeof document !== 'undefined') {
    const turtle = document.createElement('div');
    turtle.className = 'slow-turtle';
    turtle.textContent = '🐢';
    turtle.setAttribute('aria-hidden', 'true');
    turtle.style.left = `${lastTap.x}px`;
    turtle.style.top = `${lastTap.y}px`;
    document.body.appendChild(turtle);
    setTimeout(() => turtle.remove(), 1400);
  }
  return again;
}

/** The last whole sentence Bix said and when it ended (a question waiting for the child). */
let waiting = { text: '', ended: Infinity };
/** Nobody has touched anything since Bix spoke: say that line once more (src/main.ts decides when). */
export function repeatIfWaiting(ms: number): boolean {
  const { text, ended } = waiting;
  if (Date.now() - Math.max(ended, lastTap.t) < ms) return false;
  void say(text, { rate: getState().settings.rate ?? 0.8 }).then(() => (waiting.ended = Infinity)); // once, not for ever
  return true;
}

export function say(text: string, opts: SayOpts = {}): Promise<void> {
  const line = say1(text, opts);
  const mine = generation;
  // single words ("red", "cat!") are not what the child is waiting to be asked
  if (text.trim().split(/\s+/).length >= 3) waiting = { text, ended: Infinity };
  void line.then(() => mine === generation && (waiting.ended = Date.now()));
  return line;
}
/** Bedtime goes on when the phone's screen goes dark (everything else waits for the child to be back). */
let inBackground = false;
export const playInBackground = (on: boolean) => (inBackground = on);
/** Resolves when the app is on the screen again. */
const visible = () =>
  new Promise<void>((resolve) => {
    const on = () => {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', on);
      resolve();
    };
    document.addEventListener('visibilitychange', on);
  });
function say1(text: string, opts: SayOpts): Promise<void> {
  const myGen = ++generation;
  // the app is in the background: the line waits (only the last one asked for is said)
  if (typeof document !== 'undefined' && document.hidden && !inBackground) return visible().then(() => (myGen === generation ? say1(text, opts) : undefined));
  stopRecording(); // never two voices at once
  if (opts.rate === undefined && slowRepeat(text)) opts = { ...opts, rate: Math.max(0.45, (getState().settings.rate ?? 0.8) * 0.65) };
  // a real person's recording of this line (or of its parts), when there is one (src/lib/voice.ts)
  const plan = opts.engine ? null : voicePlan(text);
  if (plan) {
    try {
      if (synth && (synth.speaking || synth.pending) && !onlyPrimer()) synth.cancel();
    } catch {
      /* ignore */
    }
    return playPlan(text, plan, opts, myGen);
  }
  return speakEngine(text, opts, myGen);
}

/** Recordings one after the other; a piece with no recording, or one that will not play, goes to the speech engine. */
async function playPlan(text: string, plan: VoicePart[], opts: SayOpts, myGen: number): Promise<void> {
  const rate = opts.rate ?? getState().settings.rate ?? 0.8;
  let engine = false;
  for (const p of plan) {
    if (myGen !== generation) return;
    if (p.file) {
      lastSpeech.text = text;
      lastSpeech.voice = 'giọng thu sẵn';
      // word highlighting (stories, little books): spread the words over the recording
      const onStart = opts.onWord
        ? (secs: number) => {
            for (const m of p.text.matchAll(/\S+/g)) {
              const t = secs * 1000 * ((m.index ?? 0) / Math.max(1, p.text.length));
              setTimeout(() => myGen === generation && opts.onWord?.(p.at + (m.index ?? 0)), t);
            }
          }
        : undefined;
      if (await playRecordings([p.file], rate, () => myGen === generation, onStart)) continue;
      if (myGen !== generation) return;
    }
    engine = true;
    const onWord = opts.onWord;
    await speakEngine(p.text, { ...opts, onWord: onWord ? (i) => onWord(p.at + i) : undefined }, myGen);
  }
  if (myGen !== generation) return;
  lastSpeech.text = text;
  lastSpeech.result = engine ? '✓ Bản thu + giọng máy cho phần chưa thu' : '✓ Đã phát bản thu';
}

function speakEngine(text: string, opts: SayOpts, myGen: number): Promise<void> {
  if (!synth) {
    lastSpeech.result = 'Trình duyệt không có giọng đọc';
    return new Promise((r) => setTimeout(r, 400));
  }
  return new Promise((resolve) => {
    const rate = opts.rate ?? getState().settings.rate ?? 0.8;
    let done = false;
    let started = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    let current: SpeechSynthesisUtterance | null = null;
    const finish = (result: string) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      clearTimeout(watchdog);
      if (current) live.delete(current);
      if (lastSpeech.text === text && result) lastSpeech.result = result;
      resolve();
    };
    const make = () => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = accent();
      u.rate = rate;
      u.pitch = opts.pitch ?? 1.1;
      u.volume = voiceVolume();
      try {
        const v = pickVoice();
        if (v) u.voice = v;
        lastSpeech.voice = v ? `${v.name} (${v.lang})` : 'giọng mặc định của máy';
      } catch {
        lastSpeech.voice = 'giọng mặc định của máy';
      }
      u.onstart = () => {
        started = true;
        if (lastSpeech.text === text) lastSpeech.result = '✓ Đang đọc';
      };
      u.onend = () => u === current && finish(started ? '✓ Đã đọc xong' : '✓ Xong (máy không báo bắt đầu)');
      if (opts.onWord) u.onboundary = (e) => e.name === 'word' && opts.onWord?.(e.charIndex);
      u.onerror = (e) => {
        if (u !== current) return;
        const err = (e as SpeechSynthesisErrorEvent).error || 'không rõ';
        // "interrupted"/"canceled" also happen when we resend; only a real error ends the line.
        if (err === 'interrupted' || err === 'canceled') {
          if (myGen !== generation) finish(`Dừng: ${err}`);
          return;
        }
        finish(`Lỗi: ${err}`);
      };
      return u;
    };
    const send = () => {
      if (myGen !== generation) return finish('bị thay bằng câu khác');
      if (current) live.delete(current);
      current = make();
      live.add(current);
      try {
        synth.resume(); // Chrome can get stuck "paused" (e.g. after the tab was in the background)
      } catch {
        /* ignore */
      }
      try {
        synth.speak(current);
      } catch {
        finish('Lỗi khi gọi speak()');
      }
    };

    const start = () => {
      if (myGen !== generation) return finish('bị thay bằng câu khác');
      lastSpeech.text = text;
      lastSpeech.result = 'Đã gửi cho trình duyệt, chưa thấy bắt đầu đọc';
      timer = setTimeout(() => finish(''), Math.min(14000, 3000 + (text.length * 110) / rate));
      send();
      // Dropped by the engine (common for the first line on Android): send it once more.
      watchdog = setTimeout(() => {
        if (done || started || synth.speaking || myGen !== generation) return;
        lastSpeech.result = 'Câu đầu bị bỏ qua, đang đọc lại';
        try {
          synth.cancel();
        } catch {
          /* ignore */
        }
        setTimeout(() => !done && send(), 150);
      }, 1500);
    };

    // Cancel only if something is actually playing: cancel() followed at once by
    // speak() makes Chrome drop the new line, so leave a short gap in that case.
    const busy = (synth.speaking || synth.pending) && !onlyPrimer();
    if (busy) {
      try {
        synth.cancel();
      } catch {
        /* ignore */
      }
    }
    void voicesReady().then(() => (busy ? setTimeout(start, 120) : start()));
  });
}
