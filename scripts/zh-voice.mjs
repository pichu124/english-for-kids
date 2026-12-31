#!/usr/bin/env node
/**
 * Recordings of the Chinese app → zh/public/audio/*.mp3 + manifest.json. Makes only what is missing.
 *
 *   node scripts/zh-voice.mjs --list                 what is needed and what is missing
 *   node scripts/zh-voice.mjs [--limit N]            Azure Speech (key: see tts-azure.mjs)
 *   node scripts/zh-voice.mjs --redo 妈 麻           make these again (--redo-all: every one)
 *   node scripts/zh-voice.mjs --manifest             only write the manifest again
 *
 * A woman's voice reads everything; the man's lines in dialogues are made in a man's voice too ("line|m").
 * Single words are sent with their pinyin, so 长 or 觉 cannot be read the wrong way. The free tier allows about
 * 20 requests a minute, so 12 lines go into one request and are cut at the pauses.
 * The lone syllables of the pronunciation pages are Gemini recordings of 31 Dec 2026, kept because they measured well.
 * Afterwards check the tones: scripts/zh-tones.mts.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { speakAzure, speakAzureBatch } from './tts-azure.mjs';

const DIR = 'zh/public/audio';
// n, mn = natural speed, by two other people, so the learner meets more than one voice
const VOICE = { f: 'zh-CN-XiaoxiaoNeural', m: 'zh-CN-YunxiNeural', n: 'zh-CN-XiaohanNeural', mn: 'zh-CN-YunyangNeural' };
const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
const all = (d) => readdirSync(`zh/content/${d}`).sort().map((f) => json(`zh/content/${d}/${f}`));

const MARKS = Object.fromEntries(Object.entries({ a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' }).flatMap(([b, r]) => [...r].map((c, i) => [c, [b, i + 1]])));
/** "nǚ ér" → [["nü", 3], ["er", 2]] */
const split = (py) => py.split(' ').map((s) => [[...s].map((c) => MARKS[c]?.[0] ?? c).join(''), [...s].map((c) => MARKS[c]?.[1]).find(Boolean) ?? 5]);

/** key → {text, voice, pinyin}. Keys are what the app asks for: the line, or "line|m". */
export function wanted() {
  const out = new Map();
  // the tone tables and the pronunciation pages come first: there a character stands for one exact sound
  const add = (zh, v = 'f', py) => { const key = v === 'f' ? zh : `${zh}|${v}`; if (!out.has(key)) out.set(key, { key, text: zh, v, py }); };
  for (const [base, chars] of Object.entries(json('zh/content/tones.json'))) [...chars].forEach((c, i) => add(c, 'f', [[base, i + 1]]));
  for (const s of all('sounds')) for (const b of s.blocks) {
    if (b.type === 'tones' || b.type === 'words') b.items.forEach((x) => add(x.zh, 'f', split(x.py)));
    if (b.type === 'pairs') b.pairs.flat().forEach((x) => add(x.zh, 'f', split(x.py)));
  }
  for (const l of all('lessons')) {
    add(l.title);
    l.words.forEach((w) => { add(w.zh, 'f', split(w.py)); if (w.ex) add(w.ex.zh); });
    [...l.grammar.examples, ...l.speak].forEach((x) => add(x.zh));
    l.order.forEach((o) => add(o.parts.join('') + o.end));
    l.dialogue.forEach((d) => { add(d.zh); if (l.cast[d.who].v === 'm') add(d.zh, 'm'); });
  }
  for (const r of json('zh/content/more/doc.json')) r.lines.forEach((x) => add(x.zh, r.v));
  for (const s of json('zh/content/more/noi.json')) for (const t of s.turns) add((t.they ?? t.say).zh, t.they ? s.v : 'f');
  for (const t of json('zh/content/more/nghe.json')) for (const x of t.lines) add(x.zh, t.cast[x.who].v === 'm' ? 'mn' : 'n');
  return [...out.values()];
}
export const fileFor = (key) => createHash('sha1').update(key).digest('hex').slice(0, 12) + '.mp3';

/** The address of a recording carries a hash of its sound: a new recording is a new address, so no phone keeps an old one. */
export const address = (key) => `${fileFor(key)}?v=${createHash('sha1').update(readFileSync(`${DIR}/${fileFor(key)}`)).digest('hex').slice(0, 6)}`;
function manifest() {
  const lines = Object.fromEntries(wanted().filter((w) => existsSync(`${DIR}/${fileFor(w.key)}`)).map((w) => [w.key, address(w.key)]));
  const used = new Set(Object.keys(lines).map(fileFor));
  for (const f of readdirSync(DIR)) if (f.endsWith('.mp3') && !used.has(f)) unlinkSync(`${DIR}/${f}`);
  writeFileSync(`${DIR}/manifest.json`, JSON.stringify({ lines }));
  return Object.keys(lines).length;
}
/** Said alone, the voice leaves tone 3 almost flat; learners need to hear it fall and rise. */
const DIP = '(0%,+2%) (45%,-38%) (100%,+15%)';
/** What Azure gets for a line: a word with its pinyin, or the plain sentence. */
const said = (w) => (w.py && !w.py.some(([s]) => s === 'r') && /^[\u4e00-\u9fff]+$/.test(w.text) ? { text: w.text, ph: w.py.map(([s, t]) => `${s.replace(/ü/g, 'v')} ${t}`).join(' - '), ...(w.py.length === 1 && w.py[0][1] === 3 ? { contour: DIP } : {}) } : w.text);


if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  mkdirSync(DIR, { recursive: true });
  const redo = args.includes('--redo-all') ? wanted().map((w) => w.key) : args.includes('--redo') ? args.slice(args.indexOf('--redo') + 1) : [];
  const missing = () => wanted().filter((w) => redo.includes(w.key) || !existsSync(`${DIR}/${fileFor(w.key)}`));
  let todo = missing();
  if (args.includes('--list')) { console.log(`${wanted().length} lines, ${todo.length} missing`); todo.forEach((w) => console.log(' ', w.key)); process.exit(); }
  if (args.includes('--limit')) todo = todo.slice(0, Number(args[args.indexOf('--limit') + 1]));
  if (args.includes('--manifest')) todo = [];
  let made = 0;
  for (const v of ['f', 'm', 'n', 'mn']) {
    const l = todo.filter((w) => w.v === v);
    for (let i = 0; i < l.length; i += 12) {
      const b = l.slice(i, i + 12), opts = { voice: VOICE[v], rate: v.endsWith('n') ? '+0%' : '-10%' }, files = b.map((w) => `${DIR}/${fileFor(w.key)}`);
      if (b.length < 2 || !speakAzureBatch(b.map(said), opts, files)) b.forEach((w, k) => speakAzure(said(w), opts, files[k]));
      console.log(`${(made += b.length)}/${todo.length}`, b.map((w) => w.key).join(' / '));
    }
  }
  console.log(`${manifest()}/${wanted().length} recorded`);
}
