// Lines Bix says that are built by the app's code, not written out in content/*.json:
// "Where is the ruler?" (the unit's question with each word), "Say: dog!", the days, the weather,
// the time, the grammar and maths games… scripts/voice-lines.mjs adds them to the lines to record.
//
// The app's own modules are loaded in a headless browser (through Vite), so the lines are made by
// the same functions the app uses and stay right when the code changes. Needs Playwright.
// Lines with the child's name, or with too many combinations (the colouring game), are not listed:
// the app says the recorded parts and the speech engine says the rest (src/lib/voice.ts).
import { createRequire } from 'node:module';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const require = createRequire(join(root, 'package.json'));

/** English string literals Bix says straight from the code: talk('…'), say("…"). */
function literalLines() {
  const files = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : /\.ts$/.test(f) ? [join(d, f)] : []));
  const out = new Set();
  const re = /\b(?:talk|say)\(\s*(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)"|`([^`$]*)`)/g;
  for (const f of files(join(root, 'src'))) {
    for (const m of readFileSync(f, 'utf8').matchAll(re)) {
      const s = (m[1] ?? m[2] ?? m[3]).replace(/\\'/g, "'").replace(/\\"/g, '"');
      if (/[a-z]/i.test(s) && !/[À-ỹ]/.test(s)) out.add(s);
    }
  }
  return [...out];
}

/** Runs inside the page: every line the generators can make. */
async function generate() {
  const C = await import('/src/content.ts');
  const { placementWords } = await import('/src/screens/placement.ts');
  const { DAYS, WEATHER, FEELINGS } = await import('/src/screens/circle.ts');
  const { timeWords, SOUND_PAIRS } = await import('/src/screens/games2.ts');
  const G3 = await import('/src/screens/games3.ts');
  const { LETTER_NAME } = await import('/src/lib/letters.ts');
  const talk = (await import('/content/talk.json')).default;
  const out = new Set();
  const add = (s) => s && out.add(s.trim());

  // lessons, review, mock tests, Play Together: the unit's question and "Say:" with every word
  for (const lv of C.LEVELS) {
    for (const t of C.topicsOfLevel(lv.id)) {
      for (const w of t.words) {
        add(C.playPromptFor(t, w));
        add(C.askFor(w, lv.id));
        add(`Say: ${w.text}!`);
        add(`${w.text}!`);
        add(`Pop the ${w.text}!`);
        add(`What's the word? ${w.text}! Find the letters!`);
      }
    }
    for (const w of placementWords(lv.id)) add(`Where is the ${w.text}?`);
  }
  // Talk: find things in the picture
  const walk = (v) => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v.point)) {
      if (v.title) add(`Look at this picture. It's ${v.title.replace(/^(In|At) the /, 'a ').toLowerCase()}.`);
      for (const word of v.point) add(`Where is the ${word}? Point to the ${word}. Yes! That's the ${word}.`);
    }
    Object.values(v).forEach(walk);
  };
  walk(talk);
  // Hello!: the day, the weather, the feeling (the child's name is said by the engine)
  for (const d of DAYS) add(`Today is ${d}! Touch ${d}! Yes! Today is ${d}! That's ${d}. Try again!`);
  for (const [id, , reply] of WEATHER) add(`It's ${id}! Say it with me: it's ${id}! ${reply}`);
  for (const [id, , reply] of FEELINGS) add(`I'm ${id}. Say it with me: I'm ${id}! ${reply}`);
  for (const s of ['Good morning!', 'Good afternoon!', 'Good evening!', 'How are you today?', "What's the weather like today? Look outside!", 'What day is it today?']) add(s);
  // the time
  for (let hh = 1; hh <= 12; hh++) for (const mm of [0, 30, 15, 45]) add(`It's ${timeWords(hh, mm)}. Find the clock! It's ${timeWords(hh, mm)}! That's ${timeWords(hh, mm)}.`);
  // sounds that are alike
  for (const pair of SOUND_PAIRS)
    for (const [a, b] of [pair, [pair[1], pair[0]]]) add(`Listen… ${a.text}! Which one? Not ${b.text}. That's ${b.text}.`);
  // spelling: the letter names, one by one
  for (const n of Object.values(LETTER_NAME)) add(n);
  // grammar: try each kind many times (the words are picked at random)
  for (let lv = 0; lv < C.LEVELS.length; lv++)
    for (const kind of G3.grammarKinds(lv))
      for (let i = 0; i < 120; i++) {
        const it = G3.grammarItem(kind, lv);
        if (!it) break;
        add(`${[it.before, '…', it.after].filter(Boolean).join(' ')} ${it.options.join(' or ')}?`);
        add(G3.sentence(it.before, it.answer, it.after));
      }
  // maths
  for (const t of G3.THINGS) {
    add(`How many ${t.many}? How many ${t.many} now? Which has more ${t.many}?`);
    for (let n = 1; n <= 20; n++) add(`${G3.cap(G3.some(n, t))}!`);
    for (let k = 1; k <= 10; k++) if (t.away) add(G3.goesAway(k, t));
  }
  for (let n = 1; n <= 20; n++) add(`Find number ${G3.numWord(n)}! That's ${G3.numWord(n)}. Listen… ${G3.numWord(n)}!`);
  for (let n = 1; n <= 20; n++) add(`${Array.from({ length: n }, (_, i) => G3.cap(G3.numWord(i + 1))).join(', ')}.`);
  // sorting
  for (const a of G3.CATS) {
    add(`${a.name}! The others are ${a.many}.`);
    for (const b of G3.CATS) if (a !== b) add(`${a.name} or ${b.name}? Let's sort! ${a.name} here, ${b.name} there!`);
  }
  for (let lv = 0; lv < C.LEVELS.length; lv++)
    for (const words of G3.sortPool(lv).values()) for (const w of words) add(`The ${w.text} is different! The ${w.text} goes with the others.`);
  return [...out];
}

export async function codeLines() {
  const { createServer } = await import('vite');
  const { chromium } = require('playwright');
  const server = await createServer({ root, logLevel: 'error', server: { port: 0, host: '127.0.0.1' } });
  await server.listen();
  const base = server.resolvedUrls.local[0].replace(/\/$/, '');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.route(`${base}/__lines`, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>lines</title>' }));
    await page.goto(`${base}/__lines`);
    const made = await page.evaluate(generate);
    return [...new Set([...literalLines(), ...made])];
  } finally {
    await browser.close();
    await server.close();
  }
}
