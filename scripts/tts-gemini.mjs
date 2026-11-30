#!/usr/bin/env node
/**
 * Make Bix's voice files with Google Gemini text-to-speech (run once on a computer, not in the app:
 * the app only plays the finished files, so nothing is sent anywhere while the child plays).
 *
 *   node scripts/tts-gemini.mjs --models                       list the TTS models this key can use
 *   node scripts/tts-gemini.mjs --samples <outDir>             a few typical lines × several voices, to listen and choose
 *   node scripts/tts-gemini.mjs --all --voice Puck [--style "…"] [--model …]
 *                                                              every line of the app → public/audio/*.mp3 (skips files already made),
 *                                                              then run `node scripts/voice-lines.mjs --manifest`
 *
 * The API key is not read from here: in the cloud session it is added to requests by the network proxy
 * (environment → Network secrets: host generativelanguage.googleapis.com, header x-goog-api-key).
 * On your own computer, set GEMINI_API_KEY instead.
 * Needs curl and ffmpeg.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const API = 'https://generativelanguage.googleapis.com/v1beta';
const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : dflt;
};

function curl(method, url, body) {
  const a = ['-sS', '-X', method, url, '-H', 'Content-Type: application/json', '--max-time', '120'];
  if (process.env.GEMINI_API_KEY) a.push('-H', `x-goog-api-key: ${process.env.GEMINI_API_KEY}`);
  if (body) a.push('--data-binary', '@-');
  const r = spawnSync('curl', a, { input: body ? JSON.stringify(body) : undefined, maxBuffer: 64 * 1024 * 1024 });
  const text = r.stdout.toString();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`not JSON (${r.stderr.toString().trim() || 'no error text'}): ${text.slice(0, 300)}`);
  }
}

export function listTtsModels() {
  const res = curl('GET', `${API}/models?pageSize=200`);
  if (res.error) throw new Error(`${res.error.code} ${res.error.message}`);
  return (res.models ?? []).filter((m) => /tts/i.test(m.name)).map((m) => m.name.replace('models/', ''));
}

/** One line → an mp3 file (Gemini returns 24 kHz 16-bit mono PCM). Retries when rate-limited. */
const TRIM = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5';
export function speak(text, { voice, style, model }, outFile, { raw = false } = {}) {
  const prompt = style ? `${style}\n\n${text}` : text;
  for (let attempt = 0; attempt < 6; attempt++) {
    let res;
    try {
      res = curl('POST', `${API}/models/${model}:generateContent`, {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
      });
    } catch (e) {
      // dropped connection: try again
      process.stderr.write(`  ${e.message.slice(0, 80)}: retrying…\n`);
      execFileSync('sleep', ['5']);
      continue;
    }
    if (res.error) {
      if (res.error.code === 429 || res.error.code >= 500) {
        const wait = 15000 * (attempt + 1);
        process.stderr.write(`  ${res.error.code}: waiting ${wait / 1000}s…\n`);
        execFileSync('sleep', [String(wait / 1000)]);
        continue;
      }
      throw new Error(`${res.error.code} ${res.error.message}`);
    }
    const data = res.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData?.data;
    if (!data) throw new Error('no audio in the answer: ' + JSON.stringify(res).slice(0, 300));
    const pcm = outFile + '.pcm';
    writeFileSync(pcm, Buffer.from(data, 'base64'));
    // trim silence at both ends, normalise loudness a little, mp3 mono 64 kbit/s
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', pcm, ...(raw ? [] : ['-af', TRIM]), '-ar', '24000', '-b:a', '64k', outFile]);
    unlinkSync(pcm);
    return;
  }
  throw new Error('still rate-limited after several tries');
}

/**
 * Several lines in ONE request (the free tier allows only a few requests a day): the model reads them with
 * pauses, then the audio is cut at the longest silences into one mp3 per line. Returns false (and writes
 * nothing) when the number of pieces does not match the number of lines, so the caller can retry smaller.
 */
export function speakBatch(lines, { voice, style, model }, outFiles) {
  const text = `${(style ?? 'Read aloud clearly and warmly:').replace(/:\s*$/, '')}, with a long pause after each line:\n\n${lines.join('\n\n')}`;
  const tmp = outFiles[0] + '.batch.mp3';
  speak(text, { voice, model }, tmp, { raw: true });
  try {
    // usual pauses first; a voice that pauses briefly between lines gets a second, finer look
    return cutBatch(tmp, lines.length, outFiles, 0.45) || cutBatch(tmp, lines.length, outFiles, 0.28);
  } finally {
    if (!process.env.KEEP_RAW && existsSync(tmp)) unlinkSync(tmp);
  }
}

/** Cut a recording of n lines at its n-1 longest pauses (at least `minPause` s) into one mp3 per line. */
export function cutBatch(src, n, outFiles, minPause = 0.45) {
  const wav = src.replace(/\.mp3$/, '') + '.cut.wav';
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, wav]);
  try {
    const probe = spawnSync('ffmpeg', ['-i', wav, '-af', `silencedetect=noise=-42dB:d=${minPause}`, '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    const ends = [...probe.matchAll(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g)].map((m) => ({ end: +m[1], dur: +m[2] }));
    const gaps = ends.map((e) => ({ start: e.end - e.dur, end: e.end, dur: e.dur })).filter((g) => g.start > 0.3);
    // the n-1 longest pauses separate the n lines (pauses inside a line, "This is a dog. … Woof!", are shorter)
    const cuts = gaps.sort((a, b) => b.dur - a.dur).slice(0, n - 1).sort((a, b) => a.start - b.start);
    if (cuts.length !== n - 1) return false;
    const t = probe.match(/time=(\d+):(\d+):([\d.]+)/g)?.pop()?.match(/(\d+):(\d+):([\d.]+)/);
    const total = t ? +t[1] * 3600 + +t[2] * 60 + +t[3] : 1e6;
    for (const [i, out] of outFiles.entries()) {
      // from just before the line starts to just after it ends (a little air on both sides)
      const from = i === 0 ? 0 : Math.max(0, cuts[i - 1].end - 0.12);
      const to = i === cuts.length ? total : cuts[i].start + 0.25;
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-ss', String(from), '-to', String(to), '-af', TRIM, '-ar', '24000', '-b:a', '64k', out]);
    }
    return true;
  } finally {
    if (existsSync(wav)) unlinkSync(wav);
  }
}

/** All the lines the app speaks, with their file names (from voice-lines.mjs). */
function appLines() {
  const csv = execFileSync('node', ['scripts/voice-lines.mjs'], { maxBuffer: 64 * 1024 * 1024 }).toString().trim().split('\n').slice(1);
  return csv.map((row) => {
    const i = row.indexOf(',');
    return { file: row.slice(0, i), text: row.slice(i + 1).replace(/^"|"$/g, '').replace(/""/g, '"') };
  });
}

/** Typical lines of the app for the listening test: greeting, single words, a sentence, praise, a story, a chant, a question. */
export const SAMPLE_LINES = [
  "Hi! I'm Bix. Let's play and learn English!",
  'elephant',
  'This is a dog. Woof woof!',
  'Great job! You did it!',
  "Good try! Let's go on.",
  'The monkey eats a banana. Ha, ha!',
  'Elephant, elephant, big and grey, monkey, monkey, come and play!',
  'What colour is the ball?',
];

export const SAMPLE_VOICES = [
  { id: 'puck', voice: 'Puck', label: 'Puck (vui, nhanh nhẹn)' },
  { id: 'leda', voice: 'Leda', label: 'Leda (trẻ trung)' },
  { id: 'zephyr', voice: 'Zephyr', label: 'Zephyr (trong, sáng)' },
  { id: 'achird', voice: 'Achird', label: 'Achird (thân thiện)' },
  { id: 'fenrir', voice: 'Fenrir', label: 'Fenrir (hào hứng)' },
  { id: 'puck-robot', voice: 'Puck', label: 'Puck + kiểu robot hoạt hình', style: 'Say this like a friendly, playful cartoon robot talking to a six-year-old: bright, warm and a little bouncy, clear and not too fast:' },
  { id: 'leda-teacher', voice: 'Leda', label: 'Leda + kiểu cô giáo mầm non', style: 'Say this like a kind, smiling preschool teacher reading to a six-year-old: warm, cheerful, slow and very clear:' },
];

// only when run as a command (tts-azure.mjs imports SAMPLE_LINES from here)
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (!isMain) {
  // imported: nothing to run
} else if (args.includes('--models')) {
  console.log(listTtsModels().join('\n') || '(no TTS model found)');
} else if (args.includes('--samples')) {
  const out = opt('--samples', 'voice-samples');
  const model = opt('--model', listTtsModels()[0]);
  if (!model) throw new Error('no TTS model available for this key');
  mkdirSync(out, { recursive: true });
  const meta = { model, lines: SAMPLE_LINES, voices: SAMPLE_VOICES, files: {} };
  for (const v of SAMPLE_VOICES) {
    const files = SAMPLE_LINES.map((_, k) => join(out, `${v.id}-${k + 1}.mp3`));
    SAMPLE_LINES.forEach((_, k) => (meta.files[`${v.id}-${k + 1}`] = `${v.id}-${k + 1}.mp3`));
    if (files.every((f) => existsSync(f))) continue;
    process.stderr.write(`${v.id}: 8 lines in one request\n`);
    if (!speakBatch(SAMPLE_LINES, { voice: v.voice, style: v.style, model }, files)) process.stderr.write(`  ${v.id}: could not cut into 8 lines, skipped\n`);
  }
  writeFileSync(join(out, 'samples.json'), JSON.stringify(meta, null, 2));
  console.log(`samples in ${out} (model ${model})`);
} else if (args.includes('--all')) {
  const voice = opt('--voice');
  if (!voice) throw new Error('--voice is required (e.g. --voice Puck)');
  const style = opt('--style');
  const model = opt('--model', listTtsModels()[0]);
  mkdirSync('public/audio', { recursive: true });
  const lines = appLines();
  let made = 0;
  for (const [i, l] of lines.entries()) {
    const out = join('public/audio', l.file);
    if (existsSync(out)) continue;
    process.stderr.write(`[${i + 1}/${lines.length}] ${l.text.slice(0, 60)}\n`);
    speak(l.text, { voice, style, model }, out);
    made++;
  }
  console.log(`${made} new files in public/audio (${lines.length} lines). Next: node scripts/voice-lines.mjs --manifest`);
} else {
  console.log(readFileSync(new URL(import.meta.url)).toString().split('\n').slice(1, 16).join('\n'));
}
