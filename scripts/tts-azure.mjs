#!/usr/bin/env node
/**
 * Make Bix's voice files with Microsoft Azure Speech (free tier F0: 0.5 million characters a month;
 * the whole app is about 84,000). Run once on a computer, not in the app: the app only plays the
 * finished files, so nothing is sent anywhere while the child plays.
 *
 *   node scripts/tts-azure.mjs --samples <outDir>                  a few typical lines × several voices
 *   node scripts/tts-azure.mjs --all --voice en-US-AnaNeural [--style cheerful] [--rate -10%] [--batch 12]
 *                                                                  every line of the app → public/audio/*.mp3 (skips files already made),
 *                                                                  then run `node scripts/voice-lines.mjs --manifest`
 *   --batch N: N lines in one request with a long pause between them, cut at the pauses (the free tier allows
 *   about 20 requests a minute, so this is N times faster); a request that does not cut cleanly is made line by line.
 * Needs ffmpeg for --batch.
 *
 * The key is not read from here: in the cloud session the network proxy adds it
 * (Network secrets: host <region>.tts.speech.microsoft.com, header Ocp-Apim-Subscription-Key, no prefix).
 * On your own computer set AZURE_SPEECH_KEY. Region: AZURE_SPEECH_REGION (default southeastasia).
 * Needs curl.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SAMPLE_LINES } from './tts-gemini.mjs';

const REGION = process.env.AZURE_SPEECH_REGION || 'southeastasia';
const URL = `https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`;
const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : dflt;
};
const PAUSE_MS = 1500;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** SSML for one line (or several, `text` as an array, with a long pause between them): the voice, an optional speaking style and a slightly slower pace for young children. */
export function ssml(text, { voice, style, rate = '-8%' }) {
  const lang = voice.slice(0, 5);
  // {text, ph, contour}: read exactly like this, with this pitch line
  const one = (t) => {
    if (!t.ph) return esc(t);
    const p = `<phoneme alphabet="sapi" ph="${esc(t.ph)}">${esc(t.text)}</phoneme>`;
    return t.contour ? `<prosody rate="-20%" contour="${t.contour}">${p}。</prosody>` : p;
  };
  const body = Array.isArray(text) ? text.map(one).join(`<break time="${PAUSE_MS}ms"/>`) : one(text);
  let inner = `<prosody rate="${rate}">${body}</prosody>`;
  if (style) inner = `<mstts:express-as style="${style}">${inner}</mstts:express-as>`;
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="${lang}"><voice name="${voice}">${inner}</voice></speak>`;
}

/** One line → an mp3 file. Retries when throttled (the free tier allows about 20 requests a minute). */
export function speakAzure(text, voiceOpts, outFile) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const a = ['-sS', '-X', 'POST', URL, '--max-time', '60', '-o', outFile, '-w', '%{http_code}', '-H', 'Content-Type: application/ssml+xml', '-H', 'X-Microsoft-OutputFormat: audio-24khz-48kbitrate-mono-mp3', '-H', 'User-Agent: bix-english-voice-maker', '--data-binary', '@-'];
    if (process.env.AZURE_SPEECH_KEY) a.push('-H', `Ocp-Apim-Subscription-Key: ${process.env.AZURE_SPEECH_KEY}`);
    const r = spawnSync('curl', a, { input: ssml(text, voiceOpts) });
    const code = r.stdout.toString().trim();
    if (code === '200' && existsSync(outFile) && statSync(outFile).size > 500) return;
    if (existsSync(outFile)) unlinkSync(outFile);
    if (code === '429' || code.startsWith('5') || code === '000') {
      const wait = 10 * (attempt + 1);
      process.stderr.write(`  ${code}: waiting ${wait}s…\n`);
      execFileSync('sleep', [String(wait)]);
      continue;
    }
    throw new Error(`Azure answered ${code} for "${String(text).slice(0, 40)}" (${voiceOpts.voice})`);
  }
  throw new Error('still throttled after several tries');
}

/**
 * Several lines in one request, cut at the long pauses into one mp3 per line. Returns false (and writes
 * nothing) when the recording does not have exactly one long pause between each two lines.
 */
export function speakAzureBatch(texts, voiceOpts, outFiles) {
  const tmp = `${outFiles[0]}.batch.mp3`;
  const wav = `${outFiles[0]}.batch.wav`;
  try {
    speakAzure(texts, voiceOpts, tmp);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, wav]);
    const probe = spawnSync('ffmpeg', ['-i', wav, '-af', 'silencedetect=noise=-45dB:d=1.0', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    const t = probe.match(/Duration: (\d+):(\d+):([\d.]+)/);
    const total = t ? +t[1] * 3600 + +t[2] * 60 + +t[3] : 0;
    const gaps = [...probe.matchAll(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g)]
      .map((m) => ({ start: +m[1] - +m[2], end: +m[1] }))
      .filter((g) => g.start > 0.2 && g.end < total - 0.05); // not the silence at either end
    if (!total || gaps.length !== texts.length - 1) return false;
    outFiles.forEach((out, i) => {
      // a little air before and after the line, like the files made one by one
      const from = i === 0 ? 0 : Math.max(0, gaps[i - 1].end - 0.08);
      const to = i === gaps.length ? total : gaps[i].start + 0.2;
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-ss', from.toFixed(3), '-to', to.toFixed(3), '-ar', '24000', '-ac', '1', '-b:a', '48k', out]);
    });
    return true;
  } finally {
    for (const f of [tmp, wav]) if (existsSync(f)) unlinkSync(f);
  }
}

export const AZURE_VOICES = [
  { id: 'az-ana', voice: 'en-US-AnaNeural', label: 'Ana · giọng bé gái (Anh-Mỹ)' },
  { id: 'az-maisie', voice: 'en-GB-MaisieNeural', label: 'Maisie · giọng bé gái (Anh-Anh)' },
  { id: 'az-jenny', voice: 'en-US-JennyNeural', style: 'cheerful', label: 'Jenny · vui vẻ (Anh-Mỹ)' },
  { id: 'az-guy', voice: 'en-US-GuyNeural', style: 'cheerful', label: 'Guy · vui vẻ, hóm hỉnh (Anh-Mỹ)' },
  { id: 'az-sonia', voice: 'en-GB-SoniaNeural', style: 'cheerful', label: 'Sonia · vui vẻ (Anh-Anh)' },
  { id: 'az-emma-hd', voice: 'en-US-Emma:DragonHDLatestNeural', label: 'Emma HD · tươi, nhẹ nhàng (Anh-Mỹ)' },
  { id: 'az-ava-hd', voice: 'en-US-Ava:DragonHDLatestNeural', label: 'Ava HD · ấm áp (Anh-Mỹ)' },
];

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (!isMain) {
  // imported: nothing to run
} else if (args.includes('--samples')) {
  const out = opt('--samples', 'voice-samples');
  mkdirSync(out, { recursive: true });
  const done = [];
  for (const v of AZURE_VOICES) {
    try {
      for (const [k, text] of SAMPLE_LINES.entries()) {
        const f = join(out, `${v.id}-${k + 1}.mp3`);
        if (!existsSync(f)) speakAzure(text, v, f);
      }
      done.push(v.id);
      process.stderr.write(`${v.id}: ok\n`);
    } catch (e) {
      process.stderr.write(`${v.id}: skipped (${e.message})\n`);
    }
  }
  writeFileSync(join(out, 'azure-samples.json'), JSON.stringify({ voices: AZURE_VOICES.filter((v) => done.includes(v.id)) }, null, 2));
} else if (args.includes('--all')) {
  const voice = opt('--voice');
  if (!voice) throw new Error('--voice is required (e.g. --voice en-US-AnaNeural)');
  const v = { voice, style: opt('--style'), rate: opt('--rate', '-8%') };
  const lines = execFileSync('node', ['scripts/voice-lines.mjs'], { maxBuffer: 64 * 1024 * 1024 }).toString().trim().split('\n').slice(1).map((row) => {
    const i = row.indexOf(',');
    return { file: row.slice(0, i), text: row.slice(i + 1).replace(/^"|"$/g, '').replace(/""/g, '"') };
  });
  mkdirSync('public/audio', { recursive: true });
  const batch = Math.max(1, Number(opt('--batch', '1')) || 1);
  const todo = lines.filter((l) => !existsSync(join('public/audio', l.file)));
  let made = 0;
  for (let i = 0; i < todo.length; i += batch) {
    const started = Date.now();
    const group = todo.slice(i, i + batch);
    process.stderr.write(`[${i + group.length}/${todo.length}] ${group[0].text.slice(0, 50)}${group.length > 1 ? ` (+${group.length - 1})` : ''}\n`);
    const files = group.map((l) => join('public/audio', l.file));
    if (group.length > 1 && speakAzureBatch(group.map((l) => l.text), v, files)) made += group.length;
    else
      for (const [k, l] of group.entries()) {
        if (k) execFileSync('sleep', ['2.5']);
        speakAzure(l.text, v, files[k]);
        made++;
      }
    // stay under the free tier's 20 requests a minute (a long request already takes longer than that)
    const spent = (Date.now() - started) / 1000;
    if (spent < 3.1) execFileSync('sleep', [(3.1 - spent).toFixed(2)]);
  }
  console.log(`${made} new files in public/audio (${lines.length} lines). Next: node scripts/voice-lines.mjs --manifest`);
}
