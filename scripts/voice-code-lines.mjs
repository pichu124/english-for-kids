// Lines Bix says that are built by the app's code, not written out in content/*.json:
// "Where is the ruler?" (the unit's question with each word), "Say: dog!", the days, the weather,
// the time, the grammar and maths games… scripts/voice-lines.mjs adds them to the lines to record.
//
// Two sources:
//  1. literalLines(): the fixed sentences written in src/*.ts where Bix speaks (say(…), talk(…), …),
//     found by reading the source (also inside ternaries, arrays and the variables that are spoken).
//  2. generate(): the app's own modules are loaded in a headless browser (through Vite), so the
//     templated lines are made by the same functions and data the app uses and stay right when the
//     code changes. Needs Playwright.
// Lines with the child's name, or with too many combinations (the colouring game), are not listed:
// the app says the recorded parts and the speech engine says the rest (src/lib/voice.ts).
import { createRequire } from 'node:module';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const require = createRequire(join(root, 'package.json'));

/** Vietnamese letters (English words with an accent, like "café", are still English). */
export const VIETNAMESE = /[ăâđêôơưĩũãõìòùỳạ-ỹ]/i;

/* ------------------------------------------------------------------ 1. sentences in the source */

// Where Bix speaks a string: [regex for the call/property, index of the argument that is spoken].
// A value is followed into the variables it uses (`say(line)` → `const line = …`, `${again}` → `again = …`).
const SINKS = [
  [/\b(?:say|talk)\(/g, 0], // say(…), bix.talk(…), ui.talk(…)
  [/\bnudge\(/g, 1], // nudge(p, 'Touch the arrows!') — lab.ts
  [/\bfinish\(/g, 4], // finish(ctx, host, bix, game, 'Super sorting! Play again?') — games2.ts
  [/\bprompt:\s*/g, -1], // micTurn(…, { prompt: 'Your turn! Tap and read.' }) — mic.ts
];
// Functions whose returned lines Bix says (src/lib/memory.ts greeting → home screen).
const SPEECH_FUNCTIONS = ['greeting'];
// Calls whose string arguments are spoken lines too (pick(['Thank you!', …])); strings inside any
// other call are not speech (h('div', …), .replace(/x/, 'a '), .join(' ')).
const SPEECH_CALLS = new Set(['pick']);
const MARK = '\u0000'; // stands for a ${…} in a template

/**
 * Reads one expression of TypeScript from `i` until a `stop` character at depth 0 (or a closing
 * bracket of the caller). Returns the string literals in it ({ text, skip }) and the names it uses.
 */
function scan(src, i, stop, skipAll = false) {
  const lits = [];
  const refs = new Set();
  const stack = []; // { skip } for each open bracket
  let prev = '('; // last significant character (tells a regex from a division)
  let word = '';
  const skipping = () => skipAll || stack.some((b) => b.skip);
  while (i < src.length) {
    const c = src[i];
    if (!stack.length && stop.includes(c)) break;
    if (c === '/' && src[i + 1] === '/') {
      i = src.indexOf('\n', i) < 0 ? src.length : src.indexOf('\n', i);
      continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      i = src.indexOf('*/', i + 2) + 2;
      continue;
    }
    if (c === '/' && (/[(,=:[!&|?{};+\-*%<>~^]/.test(prev) || /^(return|typeof|case)$/.test(word))) {
      // regex literal: skip it
      let inClass = false;
      for (i++; i < src.length && (src[i] !== '/' || inClass); i++) {
        if (src[i] === '\\') i++;
        else if (src[i] === '[') inClass = true;
        else if (src[i] === ']') inClass = false;
      }
      while (/[a-z]/.test(src[++i] ?? ''));
      prev = 'a';
      word = '';
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      const start = i;
      let text = '';
      for (i++; i < src.length && src[i] !== c; i++) {
        if (src[i] === '\\') text += src[++i] === 'n' ? ' ' : src[i];
        else if (c === '`' && src[i] === '$' && src[i + 1] === '{') {
          const inner = scan(src, i + 2, '}', skipping());
          lits.push(...inner.lits);
          inner.refs.forEach((r) => refs.add(r));
          text += MARK;
          i = inner.end;
        } else text += src[i];
      }
      i++;
      // 'skip' === x, x !== 'L2', case 'a': — compared, not said
      const compared = /[=!]==?\s*$/.test(src.slice(Math.max(0, start - 5), start)) || /^\s*[=!]==?/.test(src.slice(i, i + 5)) || word === 'case';
      lits.push({ text, skip: skipping() || compared });
      prev = 'a';
      word = '';
      continue;
    }
    if (c === '(' || c === '[' || c === '{') {
      // a call: name( or )( — its arguments are not speech, unless it is pick(…)
      const call = c === '(' && /[\w$)\]]/.test(prev);
      stack.push({ skip: call && !SPEECH_CALLS.has(word) });
      prev = c;
      word = '';
      i++;
      continue;
    }
    if (c === ')' || c === ']' || c === '}') {
      if (!stack.length) break; // the end of the caller's bracket
      stack.pop();
      prev = c;
      word = '';
      i++;
      continue;
    }
    if (/[\w$]/.test(c)) {
      const m = /^[\w$]+/.exec(src.slice(i, i + 80))[0];
      // a name used as a value (not obj.name, not { name: … }) can hold a spoken line
      const key = (prev === '{' || prev === ',') && /^\s*:/.test(src.slice(i + m.length, i + m.length + 3));
      if (!skipping() && prev !== '.' && !key && /^[A-Za-z_$]/.test(m)) refs.add(m);
      word = m;
      prev = m[m.length - 1];
      i += m.length;
      continue;
    }
    if (!/\s/.test(c)) {
      prev = c;
      word = '';
    }
    i++;
  }
  return { end: i, lits, refs };
}

/** The spans of the arguments of a call whose "(" is just before `i`. */
function callArgs(src, i) {
  const out = [];
  for (;;) {
    const r = scan(src, i, ',)');
    out.push(r);
    if (src[r.end] !== ',') return out;
    i = r.end + 1;
  }
}

/** "Hooray! You did it! That is ${days} days!" → the sentences with no ${…}: "Hooray!", "You did it!". */
function fixedSentences(text) {
  const out = [];
  // a ${…} followed by a capital starts a new sentence too: `${hi} Pick an island!`
  for (const s of text.split(new RegExp(`(?<=[.!?…])\\s+|(?<=${MARK})\\s+(?=[A-Z])`))) {
    if (!s.includes(MARK)) out.push(s);
    else {
      // "Nice try, ${name}!" → "Nice try" (the app plays the recorded parts between commas)
      const parts = s.split(/,\s+/);
      if (parts.length > 1) out.push(...parts.filter((p) => !p.includes(MARK)));
    }
  }
  return out.map((s) => s.trim()).filter((s) => /[a-z]/i.test(s) && !VIETNAMESE.test(s) && (/[A-Z.!?…]/.test(s) || s.includes(' ')));
}

/** English sentences Bix says straight from the code: talk('…'), say(cond ? '…' : '…'), `Great! ${…}`, … */
function literalLines() {
  const files = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : /\.ts$/.test(f) ? [join(d, f)] : []));
  const out = new Set();
  for (const f of files(join(root, 'src'))) {
    const src = readFileSync(f, 'utf8');
    const lits = [];
    const refs = new Set();
    const take = (r) => (lits.push(...r.lits), r.refs.forEach((x) => refs.add(x)));
    for (const [re, arg] of SINKS)
      for (const m of src.matchAll(re)) {
        const at = m.index + m[0].length;
        if (arg < 0) take(scan(src, at, ',;)}'));
        else {
          const a = callArgs(src, at)[arg];
          if (a) take(a);
        }
      }
    for (const name of SPEECH_FUNCTIONS)
      for (const m of src.matchAll(new RegExp(`\\bfunction ${name}\\([^)]*\\)[^{]*\\{`, 'g'))) take(scan(src, m.index + m[0].length, '}'));
    // the variables used in what is spoken (one step: `const line = cond ? 'A!' : 'B!'`, `again = 'Count them!'`)
    for (const name of refs)
      for (const m of src.matchAll(new RegExp(`(?<![\\w.$])${name.replace(/\$/g, '\\$')}\\s*(?::\\s*[\\w<>\\[\\]|' ]+)?=(?![=>])\\s*`, 'g'))) lits.push(...scan(src, m.index + m[0].length, ';,)').lits);
    for (const l of lits) if (!l.skip) for (const s of fixedSentences(l.text)) out.add(s);
  }
  return [...out];
}

/** Literal strings of an array or object in a source file (for small lists the code does not export). */
export function sourceStrings(file, pattern) {
  const src = readFileSync(join(root, file), 'utf8');
  const m = pattern.exec(src);
  if (!m) throw new Error(`${file}: ${pattern} not found — update scripts/voice-code-lines.mjs`);
  return scan(src, m.index + m[0].length, ';').lits.map((l) => l.text);
}

/* ------------------------------------------------------------------ 2. lines the app builds */

/** Runs inside the page: every line the generators can make. `src` = strings read from the source in Node. */
async function generate(src) {
  const C = await import('/src/content.ts');
  const { DAYS, WEATHER, FEELINGS } = await import('/src/screens/circle.ts');
  const { timeWords, SOUND_PAIRS } = await import('/src/screens/games2.ts');
  const G3 = await import('/src/screens/games3.ts');
  const { LETTER_NAME, letterName, spellOut } = await import('/src/lib/letters.ts');
  const { LETTERS } = await import('/src/screens/abc.ts');
  const { makeKids, describeKid, PAINTS } = await import('/src/art/kids.ts');
  const { PLANTS } = await import('/src/screens/garden.ts');
  const { ITEMS } = await import('/src/art/outfit.ts');
  const talk = (await import('/content/talk.json')).default;
  const phonics = (await import('/content/phonics.json')).default;
  const out = new Set();
  const add = (s) => s && out.add(s.replace(/\s+/g, ' ').trim());
  const cap = G3.cap;
  const num = G3.numWord;

  // lessons, review, mock tests, Play Together: the unit's question and "Say:" with every word
  for (const lv of C.LEVELS) {
    for (const t of C.topics.filter((x) => x.level === lv.id)) { // seasonal units too
      for (const w of t.words) {
        add(C.playPromptFor(t, w));
        add(C.askFor(w, lv.id));
        add(`Say: ${w.text}!`);
        add(`${w.text}!`);
        add(`Find "${w.text}"!`);
        add(`What's the word? ${w.text}! Find the letters!`);
      }
    }
  }

  // gap sentences (lesson/gap.ts): "The cat is blank the box." when 🔊 is tapped, then the whole sentence
  const gapLines = (sentence, answer) => {
    const [before, after] = sentence.split('___');
    add(`${before} blank ${after}`);
    add(`${before}${answer}${after}`);
  };
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const t of C.topics) {
    for (const g of t.gaps ?? []) gapLines(g.s, g.answer);
    // units with no hand-written gaps: the word's own sentence with the word left out
    if (!t.gaps?.length) for (const w of t.words.filter(C.gappable)) gapLines(w.sentence.replace(new RegExp(`\\b${esc(w.text)}\\b`, 'i'), '___'), w.text);
  }

  // lines with a unit's title (memory.ts greeting, today.ts, world.ts, songs.ts, stories.ts)
  for (const t of C.topics) {
    add(`Last time we learned ${t.title}!`);
    add(`Finish ${t.title} to get this block!`);
    for (const step of src.todaySays) add(`First, let's ${step}!`), add(`Next, let's ${step}!`);
    add(`First, let's learn ${t.title}!`);
    add(`Next, let's learn ${t.title}!`);
    if (C.hasPart2(t)) add(`First, let's read and write ${t.title}!`), add(`Next, let's read and write ${t.title}!`);
    if (t.chant?.lines.length) add(`Finish ${t.title} to sing this song!`);
  }
  for (const st of C.stories) add(`Finish the lesson ${C.topicById(st.unit)?.title ?? ''} first!`);
  // per level (certificate.ts, book.ts, home.ts)
  for (const lv of C.LEVELS) {
    add(`You finished ${lv.name}!`);
    add(`Finish all the ${lv.name} islands to get a certificate!`);
    add(`You finished all the ${lv.name} islands!`);
  }

  // ABC and writing (abc.ts, trace.ts)
  for (const l of LETTERS) {
    const name = letterName(l.letter);
    add(`${name} is for ${l.word}.`);
    if (l.note) add(`${l.word}. ${l.note.replace(/^X/, letterName('x'))}.`);
    add(`Find the letter ${name}!`);
    add(`Let's write ${name}! Start at the green dot.`);
  }
  for (const w of src.traceWords) add(`Let's write ${w}! Start at the green dot. ${w}! ${spellOut(w)}. ${w}!`);
  for (let n = 0; n <= 10; n++) add(`Let's write ${num(n)}! Start at the green dot. ${num(n)}!`);

  // phonics (phonics.ts): the sounds, "Find… sss!", "Make the word… cat!", sounds that are the same
  const sets = phonics.sets;
  sets.forEach((set, idx) => {
    add(`Learn ${set.title} first!`);
    const taught = sets.slice(0, idx).filter((s) => !s.tricky).flatMap((s) => s.sounds);
    set.sounds.forEach((snd, k) => {
      add(`Find… ${snd.say}!`);
      const twin = set.tricky ? undefined : [...taught, ...set.sounds.slice(0, k)].find((x) => x.say === snd.say);
      if (twin) add(`${snd.s.toUpperCase()} and ${twin.s.toUpperCase()} make the same sound!`);
    });
    for (const w of set.words) add(`Make the word… ${w.w}! ${w.w}!`);
    // the little books: a tapped word is said alone
    for (const book of [set.reader, ...(set.more ?? [])]) for (const p of book.pages) for (const tok of p.text.split(/\s+/)) add(tok.replace(/[^A-Za-z]/g, ''));
  });
  // stories (stories.ts): a tapped word is said alone
  for (const st of C.stories) for (const p of st.pages) for (const tok of p.text.split(/\s+/)) add(tok.replace(/^[^\w']+|[^\w']+$/g, ''));

  // Talk: find things in the picture, name them, the differences, the story
  const walk = (v) => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v.point)) {
      if (v.title) add(`Look at this picture. It's ${v.title.replace(/^(In|At|On) the /, 'a ').toLowerCase()}.`);
      for (const word of v.point) add(`Where is the ${word}? Point to the ${word}. Yes! That's the ${word}.`);
    }
    if (Array.isArray(v.name) && Array.isArray(v.items))
      for (const word of v.name) {
        const said = v.items.find((x) => x.word === word)?.say ?? `a ${word}`;
        add(`Yes! It's ${said}! It's ${said}. ${word}!`);
      }
    Object.values(v).forEach(walk);
  };
  walk(talk);
  // Tell Bix! (what Bix says while doing it) and the little missions of the finished day
  for (const c of (await import('/src/screens/tell.ts')).COMMANDS) add(`${c.say} ${c.does}`);
  const { missionLine } = await import('/src/screens/tonight.ts');
  for (const m of Object.values((await import('/content/missions.json')).default)) add(missionLine(m));
  for (const P of Object.values(talk.practice)) {
    for (const sc of P.differences ?? []) add(`Find ${sc.items.filter((it) => it.b).length} differences in picture two!`);
    if (P.story) {
      add(`It's called "${P.story.title}".`);
      for (let i = 1; i < P.story.panels.length; i++) add(`And in picture ${num(i + 1)}?`);
    }
  }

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

  // Who is who? (games.ts, mock test): every name, T-shirt and activity, short (Little Bix, Explorer) and long
  const kids = new Map();
  for (let i = 0; i < 400; i++) for (const k of makeKids()) kids.set(`${k.name}|${k.doing.says}`, k);
  for (const k of kids.values()) {
    add(`This is ${k.name}!`);
    for (const shirt of PAINTS) for (const simple of [true, false]) add(describeKid({ ...k, shirt }, simple));
  }
  for (const p of PAINTS) add(p.name); // the colouring game says the paint's name

  // garden plants, Bix's clothes (garden.ts, wardrobe.ts)
  for (const p of PLANTS) add(`${cap(p.name)}!`);
  for (const it of ITEMS) add(it.slot === 'color' ? `Bix is ${it.name}!` : `Look! ${cap(it.name)}!`);

  // grammar: every sentence each kind can make (see grammarSentences below), and random tries as a safety net
  const realRandom = Math.random;
  const grammarLine = (it) => {
    add(`${[it.before, '…', it.after].filter(Boolean).join(' ')} ${it.options.join(' or ')}?`);
    add(G3.sentence(it.before, it.answer, it.after));
  };
  try {
    for (const it of grammarSentences(G3)) grammarLine(it);
  } finally {
    Math.random = realRandom;
  }
  for (let lv = 0; lv < C.LEVELS.length; lv++)
    for (const kind of G3.grammarKinds(lv))
      for (let i = 0; i < (kind === 'inon' ? 600 : 60); i++) {
        const it = G3.grammarItem(kind, lv);
        if (!it) break;
        grammarLine(it);
      }

  // maths (games3.ts mathsGame): the things, counting, add, take away, which has more, find the number
  for (const t of G3.THINGS) {
    add(`How many ${t.many}? How many ${t.many} now? Which picture has more ${t.many}?`);
    for (let n = 1; n <= 20; n++) add(`${cap(G3.some(n, t))}!`);
    for (let k = 1; k <= 10; k++) if (t.away) add(G3.goesAway(k, t));
  }
  // the largest numbers of any level: add a ≤ max/2, b ≤ max − a; take away n ≤ max, k ≤ 9; more a, b ≤ max (max 20)
  const max = 20;
  for (let a = 1; a <= max / 2; a++)
    for (let b = 1; b <= max - a; b++) {
      add(`${cap(num(a))} and ${num(b)} is ${num(a + b)}!`);
      for (const t of G3.THINGS) add(`${cap(G3.some(a, t))} and ${G3.some(b, t)}.`);
    }
  for (let n = 3; n <= max; n++) for (let k = 1; k <= Math.min(n - 1, 9); k++) add(`${cap(num(n))} take away ${num(k)} is ${num(n - k)}!`);
  for (let a = 2; a <= max; a++) for (let b = 1; b < a; b++) add(`${cap(num(a))} is more than ${num(b)}!`);
  for (let n = 1; n <= 20; n++) add(`Find number ${num(n)}! That's ${num(n)}. Listen… ${num(n)}!`);
  // "13 or 30?": the wrong buttons can be 21 or a ten up to 90
  for (const n of [21, 30, 40, 50, 60, 70, 80, 90]) add(`That's ${num(n)}. ${cap(num(n))}!`);
  for (let n = 1; n <= 20; n++) add(`${Array.from({ length: n }, (_, i) => cap(num(i + 1))).join(', ')}.`);
  // Brain Lab (src/lib/lab.ts): every round, the child's sentences, the experiments
  for (const l of (await import('/src/lib/lab.ts')).labLines()) add(l);
  for (const d of ['up', 'down', 'left', 'right']) add(`Go ${d}!`);
  for (let n = 1; n <= 50; n++) add(`${cap(num(n))}!`);
  for (let n = 2; n <= 6; n++) add(`${num(n)} times!`);
  for (const x of (await import('/src/lib/experiments.ts')).EXPERIMENTS) add([x.ask, ...x.steps.map((s) => s[1])].join(' '));
  // growing sentences, the child's own stories
  for (const l of (await import('/src/lib/grow.ts')).growLines()) add(l);
  for (const l of (await import('/src/lib/mystory.ts')).myStoryLines()) add(l);
  for (const l of (await import('/src/lib/magic.ts')).magicLines()) add(l);
  for (const l of (await import('/src/lib/quest.ts')).questLines()) add(l);
  for (const l of (await import('/src/lib/shop.ts')).shopLines()) add(l);
  for (const l of (await import('/src/lib/film.ts')).filmLines()) add(l);
  const echo = await import('/src/screens/echo.ts');
  [echo.ECHO_HOW, echo.DUB_HOW].forEach(add);
  for (const l of Object.values((await import('/src/lib/bedtime.ts')).NIGHT_LINES)) add(l);
  // sorting
  for (const a of G3.CATS) {
    add(`${a.name}! The others are ${a.many}.`);
    for (const b of G3.CATS) if (a !== b) add(`${a.name} or ${b.name}? Let's sort! ${a.name} here, ${b.name} there!`);
  }
  for (let lv = 0; lv < C.LEVELS.length; lv++)
    for (const words of G3.sortPool(lv).values()) for (const w of words) add(`${w.text}! That one is different. ${w.text}? That one goes with the others. ${w.text}.`);
  // counts Bix says (garden, stickers, Today streak, Bix's Tower), as the code says them (src/lib/numbers.ts)
  const { sayNumber } = await import('/src/lib/numbers.ts');
  for (let n = 1; n <= 99; n++) {
    const many = (one, more) => `${sayNumber(n)} ${n === 1 ? one : more}`;
    add(`Your garden has ${many('plant', 'plants')}!`);
    add(`You have ${many('sticker', 'stickers')}!`);
    if (n <= 60) add(`That is ${many('day', 'days')}!`);
    if (n <= 40) add(`${many('block', 'blocks')}!`);
  }
  return [...out];

  /**
   * Every item grammarItem() can make, by choosing its random picks in turn: Math.random is replaced
   * by a fixed list of values. The kinds built from the noun pool first shuffle the words (`skip`
   * calls, counted with sortPool, which shuffles the same words); then come the picks:
   *   aan: [a/an list or all nouns, noun]   plural/isare: [noun, how many]   hesh: [person, doing]
   *   others: [one of the list].
   * Each first pick is tried on a finer and finer grid until it finds no new item; the second pick
   * is tried with 12 values (enough for lists of up to 12).
   */
  function grammarSentences(G3) {
    const items = [];
    const calls = (fn) => {
      let n = 0;
      Math.random = () => (n++, 0.5);
      fn();
      return n;
    };
    const run = (kind, lv, skip, values) => {
      let n = 0;
      Math.random = () => (n++ < skip ? 0.5 : (values[n - skip - 1] ?? 0.5));
      return G3.grammarItem(kind, lv);
    };
    const lv = C.LEVELS.length - 1; // the last level has every kind and the most words
    const skip = calls(() => G3.sortPool(lv));
    const PLAN = { aan: [true, (r) => [0.9, r]], plural: [true, (r, s) => [r, s]], isare: [true, (r, s) => [r, s]], hesh: [false, (r, s) => [r, s]] };
    const key = (it) => (it ? JSON.stringify([it.before, it.after, it.options, it.answer]) : '');
    for (let l = 0; l <= lv; l++)
      for (const kind of G3.grammarKinds(l)) {
        if (l < lv && G3.grammarKinds(lv).includes(kind)) continue; // done at the last level
        const [nouns, values] = PLAN[kind] ?? [false, (r) => [r]];
        const sk = nouns ? skip : 0;
        let firsts = new Map();
        for (let g = 8; g <= 1 << 14; g *= 2) {
          firsts = new Map();
          for (let i = 0; i < g; i++) {
            const it = run(kind, lv, sk, values((i + 0.5) / g, 0.5 / 12));
            if (it && !firsts.has(key(it))) firsts.set(key(it), (i + 0.5) / g);
          }
          if (firsts.size < g / 2) break; // the grid is finer than the list: everything was found
        }
        for (const r of firsts.values())
          for (let j = 0; j < 12; j++) {
            const it = run(kind, lv, sk, values(r, (j + 0.5) / 12));
            if (it) items.push(it);
          }
      }
    return items;
  }
}

export async function codeLines() {
  // small lists the code keeps to itself (not exported), read from the source
  const src = {
    // today.ts label(): "First, let's say hello!", "Next, let's play a game!"…
    todaySays: [...readFileSync(join(root, 'src/screens/today.ts'), 'utf8').matchAll(/\bsay: '([^']+)'/g)].map((m) => m[1]),
    // trace.ts WORDS: [['cat', '🐱'], …]
    traceWords: sourceStrings('src/screens/trace.ts', /const WORDS[^=]*=/).filter((s) => /^[a-z]+$/.test(s)),
  };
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
    const made = await page.evaluate(generate, src);
    return [...new Set([...literalLines(), ...made])];
  } finally {
    await browser.close();
    await server.close();
  }
}

// node scripts/voice-code-lines.mjs --literals : print the sentences found in the source (to check the reader)
if (process.argv[1] && relative(process.argv[1], new URL(import.meta.url).pathname) === '' && process.argv.includes('--literals')) console.log(literalLines().sort().join('\n'));
