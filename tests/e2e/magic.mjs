// The Magic room: Magic Words (say it and it is there), Teach Bix, Adventures, and Magic Cards
// (a printed card read by a fake camera, from the app's own print page).
// Run: node tests/e2e/magic.mjs [baseUrl]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = (process.argv[2] || 'http://localhost:4173/').replace(/\/$/, '');
const step = (m) => console.log('✓', m);
const fail = (m) => { throw new Error(m); };
const FAKES = readFileSync(new URL('./fakes.js', import.meta.url), 'utf8');
const browser = await chromium.launch();
const errors = [];
const pages = [];
const iso = (o = 0) => new Date(Date.now() + o * 864e5 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

async function open(level, { settings = {}, init, ...state } = {}, vp = { width: 1280, height: 800 }) {
  const page = await (await browser.newContext({ viewport: vp })).newPage();
  page.setDefaultTimeout(12000);
  pages.push(page);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(FAKES);
  if (init) await page.addInitScript(init);
  await page.addInitScript(([lv, set, extra]) => {
    if (!localStorage.getItem('efk.v1')) localStorage.setItem('efk.v1', JSON.stringify({ childName: '', settings: { dailyLimitMin: 0, rate: 0.8, level: lv, ...set }, topics: { 'l0-animals': { completed: 1, lastDone: '2026-01-05' } }, // (the door opens after the first lesson)
      words: {}, blocks: { inventory: {}, placed: [], totalEarned: 0 }, days: {}, bonus: {}, review: {}, ...extra }));
  }, [level, settings, state]);
  await page.goto(base);
  await page.locator('.btn-play').click({ force: true });
  return page;
}
const state = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('efk.v1')));
const spoken = (page) => page.evaluate(() => window.__spoken.join(' | '));
const until = async (page, fn, arg, why) => page.waitForFunction(fn, arg, { timeout: 12000 }).catch(() => fail(why));
async function enter(page, game) {
  await page.locator('.dock-btn[aria-label="Magic"]').click({ force: true });
  await page.locator(`.mg-door[data-game="${game}"]`).click({ force: true });
}
/** Say this into the microphone (the fake recognizer hears window.__say). */
async function sayIt(page, text) {
  await page.evaluate((t) => (window.__say = t), text);
  await page.waitForSelector('.mic-btn:not(.is-listening)');
  await page.locator('.mic-btn').click({ force: true });
}

const words = (async () => {
  const page = await open('L2');
  await enter(page, 'magic');
  const item = (t, more = '') => page.waitForSelector(`.mg-view .mg-item[data-t="${t}"]${more}`);
  await sayIt(page, 'a cat');
  await item('cat');
  await until(page, () => window.__spoken.some((x) => x.includes('What colour is it?')), null, 'Bix asks further');
  await page.waitForTimeout(300);
  await sayIt(page, 'cat black');
  await page.waitForSelector('.mg-item[data-t="cat"] .mg-pic[data-hue="black"]');
  await page.waitForTimeout(900);
  await sayIt(page, 'the cat is sleeping on the bed');
  await item('bed');
  await item('cat', '[data-act="sleeping"]');
  if ((await page.locator('.mg-view .mg-item').count()) !== 2) fail('the same cat, not another one');
  await page.waitForTimeout(900);
  // something Bix does not know: nothing bad happens, and the pictures are there to touch
  await sayIt(page, 'zebra on a skateboard');
  await until(page, () => window.__spoken.some((x) => x.includes('Try again!')), null, 'try again');
  await page.locator('.mg-chip:not(.mg-skip)').first().click({ force: true });
  await until(page, () => document.querySelectorAll('.mg-view .mg-item').length >= 3 || document.querySelector('.mg-scene').dataset.sky, null, 'a touch works like the word');
  const said = await spoken(page);
  for (const x of ['A cat!', 'A black cat!', 'The cat is sleeping!', "It's on the bed!"]) if (!said.includes(x)) fail('Bix says it back: ' + x);
  if (/wrong|incorrect/i.test(said)) fail('never "wrong"');
  await page.waitForTimeout(900);
  await page.locator('.mg-done').click({ force: true });
  await page.waitForSelector('.game-done', { timeout: 15000 });
  const s = await state(page);
  if (s.pics?.length !== 1 || s.pics[0].scene.items[0].hue !== 'black' || !s.gamesPlayed.magic) fail('the picture is kept');
  await page.locator('[aria-label="Magic"]').first().click({ force: true });
  await page.locator('.mg-thumb').click({ force: true });
  await page.waitForSelector('.mg-view .mg-item[data-t="cat"]');
  // touch the cat in the picture: now the talk is about the cat again (its place and colour are known)
  await page.waitForTimeout(600);
  await page.locator('.mg-view .mg-item[data-t="cat"]').click({ force: true });
  await until(page, () => window.__spoken.filter((x) => x.includes('A black cat!')).length >= 3, null, 'its name when touched');
  step('Magic Words: a sentence grows a picture, kept in the album');

  const small = await open('L0', {}, { width: 640, height: 320 });
  await enter(small, 'magic');
  await small.waitForSelector('.mg-chip');
  if (await small.locator('.mg-q, .mg-chip-word').count()) fail('no text to read at 3–4 years');
  await small.waitForTimeout(450);
  await small.locator('.mg-chip').first().click({ force: true });
  await small.waitForSelector('.mg-chip[data-chip="big"]');
  await small.waitForTimeout(450);
  await small.locator('.mg-chip[data-chip="big"]').click({ force: true });
  await until(small, () => window.__spoken.some((x) => /^A big \w+!/.test(x)), null, 'big');
  step('Magic Words at 3–4 years: pictures to touch, big or small');
})();

const teach = (async () => {
  const run = async (page, readers) => {
    const mic = async () => { await page.evaluate(() => delete window.__say); await page.locator('.mic-btn').click({ force: true }); };
    for (let i = 0; i < 4; i++) {
      await until(page, (n) => document.querySelectorAll('.tc-mini').length === n && document.querySelector('.tc-stage [data-right="1"]'), i, 'word ' + (i + 1));
      await page.waitForTimeout(450);
      if (!i) {
        await page.locator('.tc-stage [data-right="0"]').first().click({ force: true });
        await page.waitForSelector('.tc-stage .shake');
      }
      if (readers && i === 1) await sayIt(page, await page.locator('.mic-btn').getAttribute('data-say'));
      else {
        await page.locator('.tc-stage [data-right="1"]').click({ force: true });
        if (!readers) await mic();
      }
    }
    for (let i = 0; i < 4; i++) {
      const b = page.locator('.tc-check [data-ok="1"]');
      await b.waitFor();
      await page.waitForTimeout(450);
      const no = (await b.getAttribute('aria-label')) === 'No';
      await b.click({ force: true });
      if (no) await mic();
      await until(page, () => !document.querySelector('.tc-check'), null, 'Bix is checked');
    }
    await page.waitForSelector('.game-done');
  };
  const a = await open('L2', { taught: { cat: { n: 1, due: iso(-1) } } });
  await enter(a, 'teach');
  await run(a, true);
  const s = await state(a);
  if (Object.keys(s.taught).length !== 4 || s.taught.cat.n !== 2 || s.taught.cat.due !== iso(3)) fail('what Bix knows: ' + JSON.stringify(s.taught));
  const said = await spoken(a);
  for (const x of ['I forgot this one!', 'Thank you, teacher!', 'Yes! I am learning!', 'Oh! What is it, teacher?']) if (!said.includes(x)) fail('Bix says: ' + x);
  const b = await open('L0', {}, { width: 740, height: 360 });
  await enter(b, 'teach');
  await run(b, false);
  if (await b.locator('.tc-word').count()) fail('no written words at level 0');
  step('Teach Bix: he forgets, learns, mixes things up, and thanks the teacher');
})();

const quest = (async () => {
  const page = await open('L2');
  await enter(page, 'quest');
  await page.locator('[data-quest="castle"]').click({ force: true });
  if (await page.locator('.qs-scene').count()) fail('the second journey is still closed');
  await page.locator('[data-quest="moon"]').click({ force: true });
  const ready = (i) => until(page, (n) => document.querySelectorAll('.qs-path .is-done').length === n && document.querySelector('.qs-chips .talk-chip:not(.is-faded):not(.is-now)'), i, 'step ' + (i + 1));
  await ready(0);
  await page.waitForTimeout(450);
  await page.locator('.qs-chips [data-go="0"]').first().click({ force: true });
  await until(page, () => window.__spoken.some((x) => /does not help|still here/.test(x)), null, 'another order: nothing bad');
  await page.waitForTimeout(600);
  await sayIt(page, 'open');
  await until(page, () => window.__spoken.includes('Open the door, please!'), null, 'one word is enough, Bix says the whole');
  await ready(1);
  await sayIt(page, 'blah blah');
  await page.waitForTimeout(900);
  await sayIt(page, 'free two one go');
  for (let i = 2; i < 5; i++) {
    await ready(i);
    await page.waitForTimeout(450);
    await page.locator('.qs-chips [data-go="1"]').click({ force: true });
  }
  await page.waitForSelector('.game-done', { timeout: 15000 });
  if ((await state(page)).quests.moon !== 1) fail('the journey counts');
  await page.locator('[aria-label="Magic"]').first().click({ force: true });
  await page.locator('[data-quest="castle"]:not(.is-locked)').click({ force: true });
  await page.waitForSelector('.qs-scene');
  const little = await open('L0', {}, { width: 640, height: 320 });
  await enter(little, 'quest');
  await little.locator('[data-quest="moon"]').click({ force: true });
  await little.waitForSelector('.qs-chips .talk-chip');
  if ((await little.locator('.qs-chips [data-go="1"]').getAttribute('aria-label')) !== 'Open!') fail('one-word orders for the youngest');
  step('Adventures: words open the way, one journey opens the next');
})();

const cards = (async () => {
  // print the cards, and photograph them
  const p = await open('L1');
  await enter(p, 'cards');
  await p.waitForSelector('.cd-help');
  await p.locator('.cd-parent').click();
  const [a, b] = (await p.locator('.gate-q').textContent()).match(/\d+/g).map(Number);
  for (const ch of String(a * b)) await p.click(`.key:text-is("${ch}")`);
  await p.click('.key-ok');
  await p.waitForSelector('.p-camera input', { state: 'attached' });
  await p.locator('.p-camera input').evaluate((e) => e.click());
  if ((await state(p)).settings.camera !== true) fail('a parent turns the camera on');
  await p.locator('.p-ws-level').evaluate((e) => ((e.value = 'L1'), e.dispatchEvent(new Event('change'))));
  await p.locator('.p-ws-unit').evaluate((e) => ((e.value = 'l1-fruit'), e.dispatchEvent(new Event('change'))));
  await p.locator('[data-ws="magic"]').evaluate((e) => e.click());
  await p.waitForSelector('.qc-card .qr');
  const shots = [];
  for (let i = 0; i < 5; i++) {
    const c = p.locator('.qc-card').nth(i);
    shots.push({ word: await c.getAttribute('data-word'), png: (await c.screenshot()).toString('base64') });
  }
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, fullPage: true });
  const pdf = (await p.pdf({ preferCSSPageSize: true })).toString('latin1');
  if ((pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length !== (await p.locator('.pc-sheet').count())) fail('one A4 page for six cards');
  step(`Magic cards print (${shots.length} photographed)`);

  // a camera that sees the card in window.__card: small, turned a little, in a grey room
  const camera = () => {
    window.__stops = 0;
    Object.defineProperty(navigator, 'mediaDevices', { value: {
      enumerateDevices: async () => [{ kind: 'videoinput' }, { kind: 'videoinput' }],
      getUserMedia: async (c) => {
        window.__asked = c;
        const cv = document.createElement('canvas');
        cv.width = 1280; cv.height = 720;
        const g = cv.getContext('2d');
        const timer = setInterval(() => {
          g.fillStyle = '#8a8f96'; g.fillRect(0, 0, 1280, 720);
          const im = window.__card;
          if (im) { g.save(); g.translate(640, 370); g.rotate(0.15); g.drawImage(im, -210, -210 * im.height / im.width, 420, 420 * im.height / im.width); g.restore(); }
        }, 60);
        const s = cv.captureStream(15);
        const t = s.getVideoTracks()[0];
        const stop = t.stop.bind(t);
        t.stop = () => { window.__stops++; clearInterval(timer); stop(); };
        return s;
      },
    } });
  };
  const k = await open('L1', { settings: { camera: true }, init: camera });
  const show = (i) => k.evaluate((png) => new Promise((r) => { const im = new Image(); im.onload = () => { window.__card = im; r(); }; im.src = 'data:image/png;base64,' + png; }), shots[i].png);
  await enter(k, 'cards');
  for (let i = 0; i < 4; i++) {
    await show(i);
    await until(k, (w) => document.querySelector(`.cd-card[data-word="${w}"]`), shots[i].word, 'Bix sees the card: ' + shots[i].word);
  }
  for (let i = 0; i < 4; i++) {
    await until(k, (n) => document.querySelector('.cd-q') && document.querySelectorAll('.cd-seen .tc-mini').length === n, i, 'Bix asks for a card');
    const want = await k.locator('.cd-q').getAttribute('data-want');
    if (!i) {
      await show(shots.findIndex((x) => x.word !== want));
      await until(k, () => window.__spoken.some((x) => x.includes('This is another card')), null, 'another card has its name too');
    }
    await show(shots.findIndex((x) => x.word === want));
    await until(k, (n) => document.querySelectorAll('.cd-seen .tc-mini').length > n, i, 'found: ' + want);
  }
  await k.waitForSelector('.game-done');
  if (!(await k.evaluate(() => window.__stops >= 1 && window.__asked.audio === false))) fail('the camera goes off at the end, and never records sound');
  step('Magic Cards: the camera knows printed cards, asks for one, goes off at the end');

  const no = await open('L1', { settings: { camera: true }, init: () => Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => { throw new DOMException('no', 'NotAllowedError'); } } }) });
  await enter(no, 'cards');
  await no.waitForSelector('.cd-help');
  step('Magic Cards without permission: a note for the parents');
})();

await Promise.all([words, teach, quest, cards]);
// Everything Bix said has a recording (no robot voice in the middle of a game).
const said = new Set((await Promise.all(pages.map((p) => p.evaluate(() => window.__spoken ?? [])))).flat());
const recorded = Object.keys(await (await fetch(base + '/audio/manifest.json')).json().then((m) => m.lines));
// (the same cutting and spelling as src/lib/voice.ts: a recording for each sentence)
const plain = (t) => t.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const have = new Set(recorded);
const missing = [...new Set([...said].flatMap((t) => t.split(/(?<=[.!?…])\s+/)))].filter((t) => plain(t) && !have.has(plain(t)));
if (said.size < 60 || missing.length) fail(`lines without a recording (${missing.length} of ${said.size}): ` + missing.slice(0, 20).join(' | '));
step(`all ${said.size} lines that were said have a recording`);
if (errors.length) fail('page errors: ' + errors.join(' / '));
await browser.close();
console.log('ALL OK');
