#!/usr/bin/env node
/**
 * Recordings of the Chinese app → zh/public/audio/*.mp3 + manifest.json. Makes only what is missing.
 *
 *   node scripts/zh-voice.mjs --list                 what is needed and what is missing
 *   node scripts/zh-voice.mjs [--limit N]            Gemini voices (key: see tts-gemini.mjs)
 *   node scripts/zh-voice.mjs --redo 妈 麻           make these again
 *
 * A woman's voice reads everything; the man's lines in dialogues are made in a man's voice too ("line|m").
 * The free tier allows few requests a day, so 24 lines go into one request and are cut at the pauses. The
 * request holds only the Chinese: these models read instructions aloud. A batch whose pieces do not match its
 * lines is dropped. Afterwards check the tones: scripts/zh-tones.mts.
 *
 * The first set (31 Dec 2026): women's lines from here; the 15 men's lines and 要 from Kokoro v1.1-zh
 * (Apache 2.0) through sherpa-onnx, speaker 84; 个 is the second half of 一个. All were transcribed back.
 */
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';

const DIR = 'zh/public/audio';
/** Tried in this order: each has its own daily allowance. */
const MODELS = ['gemini-3.1-flash-tts-preview', 'gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'];
const VOICE = { f: 'Kore', m: 'Charon' };
const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
const all = (d) => readdirSync(`zh/content/${d}`).sort().map((f) => json(`zh/content/${d}/${f}`));

/** key → {text, voice, kind}. Keys are what the app asks for: the line, or "line|m". */
export function wanted() {
  const out = new Map();
  const add = (zh, v = 'f') => { const key = v === 'm' ? `${zh}|m` : zh; if (!out.has(key)) out.set(key, { key, text: zh, v, one: [...zh].length === 1 }); };
  for (const chars of Object.values(json('zh/content/tones.json'))) for (const c of chars) add(c);
  for (const s of all('sounds')) for (const b of s.blocks) {
    if (b.type === 'tones' || b.type === 'words') b.items.forEach((x) => add(x.zh));
    if (b.type === 'pairs') b.pairs.flat().forEach((x) => add(x.zh));
  }
  for (const l of all('lessons')) {
    l.words.forEach((w) => { add(w.zh); if (w.ex) add(w.ex.zh); });
    [...l.grammar.examples, ...l.speak].forEach((x) => add(x.zh));
    l.order.forEach((o) => add(o.parts.join('') + o.end));
    l.dialogue.forEach((d) => { add(d.zh); if (l.cast[d.who].v === 'm') add(d.zh, 'm'); });
  }
  return [...out.values()];
}
export const fileFor = (key) => createHash('sha1').update(key).digest('hex').slice(0, 12) + '.mp3';

function manifest() {
  const lines = Object.fromEntries(wanted().filter((w) => existsSync(`${DIR}/${fileFor(w.key)}`)).map((w) => [w.key, fileFor(w.key)]));
  const used = new Set(Object.values(lines));
  for (const f of readdirSync(DIR)) if (f.endsWith('.mp3') && !used.has(f)) unlinkSync(`${DIR}/${f}`);
  writeFileSync(`${DIR}/manifest.json`, JSON.stringify({ lines }));
  return Object.keys(lines).length;
}

if (process.argv[1]?.endsWith('zh-voice.mjs')) {
  const args = process.argv.slice(2);
  mkdirSync(DIR, { recursive: true });
  const redo = args.includes('--redo') ? args.slice(args.indexOf('--redo') + 1) : [];
  for (const k of redo) if (existsSync(`${DIR}/${fileFor(k)}`)) unlinkSync(`${DIR}/${fileFor(k)}`);
  let todo = wanted().filter((w) => !existsSync(`${DIR}/${fileFor(w.key)}`));
  if (args.includes('--list')) { console.log(`${wanted().length} lines, ${todo.length} missing`); todo.forEach((w) => console.log(' ', w.key)); process.exit(); }
  if (args.includes('--limit')) todo = todo.slice(0, Number(args[args.indexOf('--limit') + 1]));
  const batches = [];
  for (const [v, one] of [['f', true], ['f', false], ['m', false], ['m', true]]) {
    const l = todo.filter((w) => w.v === v && w.one === one);
    for (let i = 0; i < l.length; i += 24) batches.push(l.slice(i, i + 24));
  }
  const spent = new Set();
  const worker = async () => {
    for (let b; (b = batches.shift()); ) {
      let done = false;
      for (const model of MODELS) {
        if (spent.has(model) || done) continue;
        const r = await request(model, VOICE[b[0].v], b);
        if (r.error === 429) spent.add(model);
        if (r.error) { console.log('-- ', model, r.error); continue; }
        if (process.env.KEEP) writeFileSync(`${process.env.KEEP}/${fileFor(b[0].key)}.${model}.wav`, r.audio), writeFileSync(`${process.env.KEEP}/${fileFor(b[0].key)}.${model}.json`, JSON.stringify(b));
        done = cut(r.audio, b);
        console.log(done ? 'ok ' : '-- cut', model, b.map((w) => w.key).join(' / '));
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  console.log(`${manifest()}/${wanted().length} recorded`);
}

/**
 * One recording → one mp3 per line. Stretches of voice are found by loudness; clicks are ignored; when a line
 * pauses inside (a comma), the shortest pauses are joined until the count fits. False when it cannot fit.
 */
export function cut(file, lines) {
  const src = `${DIR}/_${fileFor(lines[0].key)}.wav`;
  writeFileSync(src, file);
  try {
    const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', src, '-f', 's16le', '-ac', '1', '-ar', '24000', '-'], { maxBuffer: 1e9 });
    const n = Math.floor(raw.length / 480), loud = [];
    for (let i = 0; i < n; i++) { let e = 0; for (let j = 0; j < 240; j++) e += (raw.readInt16LE(i * 480 + j * 2) / 32768) ** 2; loud.push(Math.sqrt(e / 240) > 0.006); }
    let seg = [];
    for (let i = 0; i < n; i++) if (loud[i]) { const l = seg.at(-1); if (l && i - l[1] < 25) l[1] = i; else seg.push([i, i]); }
    seg = seg.filter(([a, b]) => b - a > 12);
    if (seg.length < lines.length) return false;
    while (seg.length > lines.length) {
      let k = 1;
      for (let i = 2; i < seg.length; i++) if (seg[i][0] - seg[i - 1][1] < seg[k][0] - seg[k - 1][1]) k = i;
      seg.splice(k - 1, 2, [seg[k - 1][0], seg[k][1]]);
    }
    // a syllable takes 0.12 to 0.9 s: anything else means the pieces have slipped
    if (seg.some(([a, b], i) => { const c = [...lines[i].text].filter((x) => /[\u4e00-\u9fff]/.test(x)).length, d = (b - a) / 100; return d < 0.1 * c || d > 0.7 * c + 1; })) return false;
    seg.forEach(([a, b], i) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-ss', String(Math.max(0, a / 100 - 0.06)), '-to', String(b / 100 + 0.12), '-af', 'loudnorm=I=-18:TP=-2', '-ar', '24000', '-b:a', '48k', `${DIR}/${fileFor(lines[i].key)}`]));
    return true;
  } finally { unlinkSync(src); }
}

function request(model, voiceName, lines) {
  // a lone character with a full stop is read as a word, with a finished tone
  const text = lines.map((w) => (w.one ? `${w.text}。` : w.text)).join(' [long pause]\n\n');
  const args = ['-sS', '--max-time', '110', '-X', 'POST', `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, '-H', 'Content-Type: application/json', '--data-binary', '@-'];
  if (process.env.GEMINI_API_KEY) args.push('-H', `x-goog-api-key: ${process.env.GEMINI_API_KEY}`);
  return new Promise((done) => {
    const p = spawn('curl', args);
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.on('close', () => {
      let j;
      try { j = JSON.parse(out); } catch { return done({ error: 'no answer' }); }
      const data = j.candidates?.[0]?.content?.parts?.find((x) => x.inlineData)?.inlineData?.data;
      if (!data) return done({ error: j.error?.code ?? 'no audio' });
      const audio = Buffer.from(data, 'base64');
      done({ audio: audio.subarray(0, 4).toString() === 'RIFF' ? audio : wav(audio) });
    });
    p.stdin.end(JSON.stringify({ contents: [{ parts: [{ text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } } } }));
  });
}
/** A WAV header in front of raw 24 kHz 16-bit mono sound. */
function wav(pcm) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
