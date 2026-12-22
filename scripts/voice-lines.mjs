// Recorded voice for Bix (see src/lib/voice.ts).
//
// 1. List the lines to record (one sentence per line, with the file name to save it as):
//      node scripts/voice-lines.mjs > voice-lines.csv
//    Give the CSV to the voice actor: one short audio file per row, named as in the first column
//    (mp3 or m4a, mono, clear, friendly, a native English speaker; no music).
// 2. Put the files in public/audio/ and build the manifest the app reads:
//      node scripts/voice-lines.mjs --manifest
//    Lines with no file keep using the phone's speech engine, so this can be done a bit at a time.
//    The list includes the lines the app's code builds (scripts/voice-code-lines.mjs, needs Playwright);
//    add --no-code to list only the lines written in content/*.json.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { VIETNAMESE } from './voice-code-lines.mjs';

const root = new URL('..', import.meta.url).pathname;
const normalize = (t) => t.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const sentences = (t) => t.split(/(?<=[.!?…])\s+/).map((x) => x.trim()).filter((x) => normalize(x));
const fileFor = (t) => {
  const n = normalize(t);
  return `${n.replace(/'/g, '').replace(/ /g, '-').slice(0, 40)}-${createHash('sha1').update(n).digest('hex').slice(0, 6)}.mp3`;
};

// English text in the content: these keys hold what Bix says or reads
// (bix: talk.json chat turns; model, questions: speaking practice. "{word}" templates are made by the code.)
const KEYS = new Set(['text', 'sentence', 'intro', 'playPrompt', 'ask', 'yes', 'no', 'a', 'bSay', 'reply', 'full', 'fallback', 'say', 'q', 'question', 'def', 'word', 'title', 'chant', 'line', 'lines', 'bix', 'model', 'questions']);
const english = (s) => /[a-z]/i.test(s) && !VIETNAMESE.test(s) && !s.includes('{') && !/\p{Extended_Pictographic}/u.test(s) && s.length < 200;
const found = new Set();
const walk = (v, key) => {
  if (typeof v === 'string') {
    if (KEYS.has(key) && english(v)) for (const s of sentences(v)) found.add(s);
  } else if (Array.isArray(v)) v.forEach((x) => walk(x, key));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (!/vi$/i.test(k)) walk(x, k);
};
const files = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : f.endsWith('.json') ? [join(d, f)] : []));
for (const f of files(join(root, 'content'))) walk(JSON.parse(readFileSync(f, 'utf8')), '');
// what Bix says in every lesson (src/screens/lesson/shared.ts and the mic turn)
for (const s of ['Great job!', 'Super!', 'Wow!', 'Awesome!', 'Well done!', 'Yes! You did it!', 'Fantastic!', 'Try again!', 'Good try!', "Let's go on.", 'Your turn!', 'Tap and read.', 'Listen!', 'What is it?', 'Start at the green dot!', 'Keep going from the green dot!', "Hello! I'm Bix.", "Let's play!", 'Good night!', 'See you tomorrow!'])
  for (const x of sentences(s)) found.add(x);
// lines the app's code builds ("Where is the ruler?", the days, the time…): scripts/voice-code-lines.mjs
if (!process.argv.includes('--no-code')) {
  const { codeLines } = await import('./voice-code-lines.mjs');
  for (const l of await codeLines()) if (english(l)) for (const x of sentences(l)) found.add(x);
}

// one line per recording: "Try again!" and "try again!" (after "Hmm…") are the same file
const best = new Map();
const nicer = (a, b) => /^[A-Z]/.test(a) - /^[A-Z]/.test(b) || /[.!?…]$/.test(a) - /[.!?…]$/.test(b);
for (const s of found) {
  const k = normalize(s);
  if (!best.has(k) || nicer(s, best.get(k)) > 0) best.set(k, s);
}
const list = [...best.values()].sort((a, b) => a.localeCompare(b));
if (process.argv[2] === '--manifest') {
  const dir = join(root, 'public', 'audio');
  const have = new Set(existsSync(dir) ? readdirSync(dir) : []);
  const lines = {};
  for (const s of list) {
    const f = fileFor(s);
    // "file.mp3?v=<hash of the audio>": a re-recorded line gets a new address, so devices fetch it again
    for (const name of [f, f.replace(/\.mp3$/, '.m4a')])
      if (have.has(name)) lines[normalize(s)] = `${name}?v=${createHash('sha1').update(readFileSync(join(dir, name))).digest('hex').slice(0, 8)}`;
  }
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ lines }, null, 1) + '\n');
  console.error(`manifest: ${Object.keys(lines).length} of ${list.length} lines have a recording`);
} else {
  console.log('file,text');
  for (const s of list) console.log(`${fileFor(s)},"${s.replace(/"/g, '""')}"`);
  console.error(`${list.length} lines to record`);
}
