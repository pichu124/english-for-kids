#!/usr/bin/env node
/**
 * Make Bix's voice files with Microsoft Azure Speech (free tier F0: 0.5 million characters a month;
 * the whole app is about 84,000). Run once on a computer, not in the app: the app only plays the
 * finished files, so nothing is sent anywhere while the child plays.
 *
 *   node scripts/tts-azure.mjs --samples <outDir>                  a few typical lines × several voices
 *   node scripts/tts-azure.mjs --all --voice en-US-AnaNeural [--style cheerful] [--rate -10%]
 *                                                                  every line of the app → public/audio/*.mp3 (skips files already made),
 *                                                                  then run `node scripts/voice-lines.mjs --manifest`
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
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** SSML for one line: the voice, an optional speaking style and a slightly slower pace for young children. */
export function ssml(text, { voice, style, rate = '-8%' }) {
  const lang = voice.slice(0, 5);
  let inner = `<prosody rate="${rate}">${esc(text)}</prosody>`;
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
    throw new Error(`Azure answered ${code} for "${text.slice(0, 40)}" (${voiceOpts.voice})`);
  }
  throw new Error('still throttled after several tries');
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
  let made = 0;
  for (const [i, l] of lines.entries()) {
    const f = join('public/audio', l.file);
    if (existsSync(f)) continue;
    process.stderr.write(`[${i + 1}/${lines.length}] ${l.text.slice(0, 60)}\n`);
    speakAzure(l.text, v, f);
    made++;
    execFileSync('sleep', ['2.5']); // stay under the free tier's requests per minute
  }
  console.log(`${made} new files in public/audio (${lines.length} lines). Next: node scripts/voice-lines.mjs --manifest`);
}
