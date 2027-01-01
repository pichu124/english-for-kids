// My Shop, Bix Films, Echo and "My voice" (the child hears their own voice; nothing is kept).
// Run: node tests/e2e/shows.mjs [baseUrl]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = (process.argv[2] || 'http://localhost:4173/').replace(/\/$/, '');
const step = (m) => console.log('✓', m);
const fail = (m) => { throw new Error(m); };
const FAKES = readFileSync(new URL('./fakes.js', import.meta.url), 'utf8');
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const pages = [];

async function open(level, { init, ...state } = {}, vp = { width: 1280, height: 800 }) {
  const page = await (await browser.newContext({ viewport: vp })).newPage();
  page.setDefaultTimeout(15000);
  pages.push(page);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(FAKES);
  if (init) await page.addInitScript(init);
  await page.addInitScript(([lv, extra]) => {
    if (!localStorage.getItem('efk.v1')) localStorage.setItem('efk.v1', JSON.stringify({ childName: '', settings: { dailyLimitMin: 0, rate: 0.8, level: lv }, topics: { 'l0-animals': { completed: 1, lastDone: '2026-01-05' } }, words: {}, blocks: { inventory: {}, placed: [], totalEarned: 0 }, days: {}, bonus: {}, review: {}, ...extra }));
  }, [level, state]);
  await page.goto(base);
  await page.locator('.btn-play').click({ force: true });
  return page;
}
const state = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('efk.v1')));
const until = (page, fn, arg, why) => page.waitForFunction(fn, arg, { timeout: 15000 }).catch(() => fail(why));
const spokeLine = (page, x) => until(page, (t) => window.__spoken.some((s) => s.includes(t)), x, 'Bix says: ' + x);
const enter = async (page, room, game) => {
  await page.locator(`.dock-btn[aria-label="${room}"]`).click({ force: true });
  await page.locator(`[data-game="${game}"]`).click({ force: true });
};

const shop = (async () => {
  const run = async (page, n, readers) => {
    for (let i = 0; i < n; i++) {
      await until(page, (k) => document.querySelectorAll('.qs-path .is-done').length === k && document.querySelector('.sh-mic .mic-btn'), i, 'customer ' + (i + 1));
      const want = JSON.parse(await page.locator('.sh-body').getAttribute('data-want'));
      if (!i) {
        // something else in the bag: the customer asks again, kindly; take it out
        const other = page.locator('.sh-good').filter({ hasNot: page.locator('x') });
        const id = (await other.evaluateAll((els) => els.map((e) => e.dataset.good))).find((x) => !want[x]);
        await page.locator(`.sh-good[data-good="${id}"]`).click({ force: true });
        await page.locator('.sh-give').click({ force: true });
        await spokeLine(page, 'Look in the bag again, please!');
        await page.locator(`.sh-in[data-good="${id}"]`).click({ force: true });
        await page.waitForSelector('.sh-in', { state: 'detached' });
        await page.waitForSelector('.sh-mic .mic-btn');
      }
      for (const [id, k] of Object.entries(want)) for (let j = 0; j < k; j++) await page.locator(`.sh-good[data-good="${id}"]`).click({ force: true });
      // said aloud, or with the button
      if (i % 2) await page.locator('.sh-mic .mic-btn').click({ force: true });
      else await page.locator('.sh-give').click({ force: true });
    }
    await page.waitForSelector('.game-done');
  };
  const a = await open('L3');
  await enter(a, 'Magic', 'shop');
  await a.locator('[data-shop="cake"]').click({ force: true });
  await spokeLine(a, 'First, work in the other shop!');
  await a.locator('[data-shop="fruit"]').click({ force: true });
  await run(a, 5);
  if ((await state(a)).shops.fruit !== 1) fail('a good day is counted');
  for (const x of ["I'd like", 'Here you are!', 'Thank you']) await spokeLine(a, x);
  await a.locator('[aria-label="Magic"]').first().click({ force: true });
  await a.waitForSelector('[data-shop="cake"]:not(.is-locked)');
  const b = await open('L0', { shops: { fruit: 1, cake: 1 } }, { width: 640, height: 320 });
  await enter(b, 'Magic', 'shop');
  await b.locator('[data-shop="toy"]').click({ force: true });
  await run(b, 4);
  if (await b.locator('.sh-words').count()) fail('no text to read at 3–4 years');
  step('My Shop: orders by ear, a bag that can be changed, the next shop opens');
})();

const film = (async () => {
  const page = await open('L2');
  await enter(page, 'Magic', 'film');
  await page.locator('[data-film="egg"]').click({ force: true });
  await page.waitForSelector('.fm-chips .talk-chip');
  await page.evaluate(() => (window.__say = 'give it a big hug'));
  await page.locator('.fm-ask .mic-btn').click({ force: true });
  await spokeLine(page, 'A little bird!');
  await page.waitForSelector('.fm-chips [data-to="sleep"]');
  await page.waitForTimeout(450);
  await page.locator('.fm-chips [data-to="sleep"]').click({ force: true });
  await page.waitForSelector('.game-done', { timeout: 20000 });
  if ((await state(page)).films.egg.join() !== 'sleep') fail('the ending is kept');
  await page.locator('[aria-label="Magic"]').first().click({ force: true });
  if ((await page.locator('[data-film="egg"] .is-seen').count()) !== 1) fail('one of four endings on the poster');
  // a child who says something else twice: the film goes on, to an ending that is new
  const q = await open('L0', { films: { cloud: ['rainbow'] } }, { width: 740, height: 360 });
  await enter(q, 'Magic', 'film');
  await q.locator('[data-film="cloud"]').click({ force: true });
  await q.waitForSelector('.fm-chips .talk-chip');
  await q.evaluate(() => (window.__voice = 'miss'));
  await q.locator('.fm-ask .mic-btn').click({ force: true });
  await spokeLine(q, 'Try again!');
  await q.waitForTimeout(300);
  await q.locator('.fm-ask .mic-btn').click({ force: true });
  await spokeLine(q, 'I know!');
  if (await q.locator('.fm-caption').count()) fail('no captions at 3–4 years');
  step('Bix Films: the child says what happens next; four endings to find');
})();

// a microphone that hears a voice for half a second, then silence
const MIC = () => {
  window.__open = 0;
  window.__mics = 0;
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async (c) => {
    if (window.__deny) throw new DOMException('no', 'NotAllowedError');
    if (c.video) throw new Error('never the camera');
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const d = ctx.createMediaStreamDestination();
    g.gain.value = 0;
    o.connect(g).connect(d);
    o.start();
    if (!window.__hush) {
      g.gain.setValueAtTime(0.2, ctx.currentTime + 0.2);
      g.gain.setValueAtTime(0, ctx.currentTime + 0.7);
    }
    window.__open++;
    window.__mics++;
    const t = d.stream.getTracks()[0];
    const stop = t.stop.bind(t);
    t.stop = () => (window.__open--, stop());
    return d.stream;
  } } });
  // what is played back (the child's voice) is counted
  window.__played = [];
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (w, from, len) {
    if (len) window.__played.push(len);
    return start.call(this, w, from, len);
  };
};
const takes = async (page, n) => {
  for (let i = 0; i < n; i++) {
    await page.waitForSelector('.ec-rec.is-hint');
    await page.locator('.ec-rec').click({ force: true });
    await page.waitForSelector('.ec-next:not([hidden])');
    if (await page.evaluate(() => window.__open)) fail('the microphone is closed after each line');
    await page.locator('.ec-next').click({ force: true });
    await page.waitForSelector('.ec-next:not([hidden])', { state: 'detached' });
  }
};
const clean = async (page) => {
  const kept = await page.evaluate(async () => JSON.stringify(localStorage) + (await indexedDB.databases()).map((d) => d.name).join() + (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((r) => r.url).join()))).join());
  // (not "opus": the word octopus has recordings of its own)
  const bad = kept.match(/.{0,60}(blob:|webm\b|data:audio|codecs).{0,60}/);
  if (bad) fail('no recording is kept anywhere: ' + bad[0]);
};

const echo = (async () => {
  const page = await open('L2', { init: MIC });
  const sent = [];
  page.on('request', (r) => r.method() !== 'GET' && sent.push(r.url()));
  await enter(page, 'Games', 'echo');
  // silence first: asked again, nothing breaks
  await page.evaluate(() => (window.__hush = true));
  await page.waitForSelector('.ec-rec.is-hint');
  await page.locator('.ec-rec').click({ force: true });
  await until(page, () => window.__open === 1, null, 'the microphone opens');
  await page.waitForTimeout(300);
  await page.locator('.ec-rec').click({ force: true }); // a second tap ends it
  await spokeLine(page, "I can't hear you");
  await page.evaluate(() => (window.__hush = false));
  await takes(page, 5);
  await page.waitForSelector('.game-done', { timeout: 20000 });
  const played = await page.evaluate(() => window.__played);
  // each line once after saying it, and all of them in the show; cut to the half second that was spoken
  if (played.length !== 10 || played.some((x) => x < 0.3 || x > 1.3)) fail('the child hears each line twice: ' + played.join());
  if (sent.length) fail('nothing is sent: ' + sent);
  await clean(page);
  // leaving while it records closes the microphone
  await page.locator('[aria-label="Play again"]').click({ force: true });
  await page.waitForSelector('.ec-rec.is-hint');
  await page.locator('.ec-rec').click({ force: true });
  await until(page, () => window.__open === 1, null, 'open');
  await page.locator('[aria-label="Games"]').first().click({ force: true });
  await until(page, () => window.__open === 0, null, 'leaving closes the microphone');
  const no = await open('L1', { init: MIC });
  await no.evaluate(() => (window.__deny = true));
  await enter(no, 'Games', 'echo');
  await no.waitForSelector('.ec-rec.is-hint');
  await no.locator('.ec-rec').click({ force: true });
  await no.waitForSelector('.ec-help');
  step('Echo: Bix, then the child; nothing kept, nothing sent, the microphone always closed');
})();

const dub = (async () => {
  const page = await open('L2', { init: MIC, mine: [{ id: 'mine-1', who: 'cat', where: 'park', what: 'box', end: 'dance', day: '2026-01-05' }] }, { width: 740, height: 360 });
  await page.locator('.dock-btn[aria-label="Stories"]').click({ force: true });
  await page.locator('[data-mine="mine-1"]').click({ force: true });
  for (let i = 0; i < 6; i++) {
    await until(page, (n) => document.querySelectorAll('.story-dots .on').length === n, i + 1, 'page ' + (i + 1));
    await page.waitForTimeout(800); // quick taps do not turn pages
    await page.locator('.story-next').click({ force: true });
  }
  await page.locator('.story-dub').click({ force: true });
  await takes(page, 6);
  await page.waitForSelector('.dub .story-end', { timeout: 30000 });
  if ((await page.evaluate(() => window.__played.length)) !== 12) fail('the whole story in the child\'s voice');
  await clean(page);
  step('My voice: a story told by the child, played like a film');
})();

await Promise.all([shop, film, echo, dub]);
// Everything said has a recording (the same cutting and spelling as src/lib/voice.ts).
const said = new Set((await Promise.all(pages.map((p) => p.evaluate(() => window.__spoken ?? [])))).flat());
const have = new Set(Object.keys((await (await fetch(base + '/audio/manifest.json')).json()).lines));
const plain = (t) => t.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const missing = [...new Set([...said].flatMap((t) => t.split(/(?<=[.!?…])\s+/)))].filter((t) => plain(t) && !have.has(plain(t)));
if (said.size < 60 || missing.length) fail(`lines without a recording (${missing.length} of ${said.size}): ` + missing.slice(0, 30).join(' | '));
step(`all ${said.size} lines that were said have a recording`);
if (errors.length) fail('page errors: ' + errors.join(' / '));
await browser.close();
console.log('ALL OK');
