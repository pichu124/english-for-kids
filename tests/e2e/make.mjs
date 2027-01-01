// Grow it! (a sentence that gets longer, from Today), the child's own stories (make, read, shelf, print),
// and Bedtime (dark, goes on with the screen off, pause, next, stops by itself).
// Run: node tests/e2e/make.mjs [baseUrl]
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
const iso = (o = 0) => new Date(Date.now() + o * 864e5 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

async function open(level, state = {}, vp = { width: 1280, height: 800 }) {
  const page = await (await browser.newContext({ viewport: vp })).newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(FAKES);
  await page.addInitScript(() => {
    // the clock can be put forward (Bedtime lasts ten minutes)
    const now = Date.now.bind(Date);
    window.__skew = 0;
    Date.now = () => now() + window.__skew;
  });
  await page.addInitScript(([lv, extra]) => {
    if (!localStorage.getItem('efk.v1')) localStorage.setItem('efk.v1', JSON.stringify({ childName: 'Su', settings: { dailyLimitMin: 0, rate: 0.8, level: lv }, topics: {}, words: {}, blocks: { inventory: {}, placed: [], totalEarned: 0 }, days: {}, bonus: {}, review: {}, ...extra }));
  }, [level, state]);
  await page.goto(base);
  await page.locator('.btn-play').click({ force: true });
  return page;
}
const state = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('efk.v1')));
const spoken = (page) => page.evaluate(() => window.__spoken.join(' | '));
const door = (page, name) => page.locator(`.dock-btn[aria-label="${name}"]`).click({ force: true });
const until = async (page, fn, arg, why) => page.waitForFunction(fn, arg, { timeout: 12000 }).catch(() => fail(why));

/** One sentence: a wrong picture, the right one, the last piece first (not taken), the pieces in order, then say it. */
async function sentence(page, size, mistakes) {
  await page.waitForSelector('.gw-card');
  const answer = await page.locator('.gw-card[data-right="1"]').getAttribute('aria-label');
  await page.waitForTimeout(450);
  if (mistakes) {
    await page.locator('.gw-card[data-right="0"]').first().click({ force: true });
    await page.waitForSelector('.gw-card.shake');
  }
  await page.locator('.gw-card[data-right="1"]').click({ force: true });
  await page.waitForSelector('.gw-tile');
  await page.waitForTimeout(450);
  const order = ['adj', 'n', 'act', 'place'].slice(0, size);
  if ((await page.locator('.gw-tile').count()) !== size) fail(`${size} pieces for a sentence of this length`);
  if (mistakes) {
    await page.locator('.gw-tile[data-piece="n"]').click({ force: true }); // "cat small": not taken
    await page.waitForSelector('.gw-tile.shake');
    if (await page.locator('.gw-gap.is-full').count()) fail('the thing does not go before its describing word');
  }
  for (const [i, k] of order.entries()) {
    await page.locator(`.gw-tile[data-piece="${k}"]`).click({ force: true });
    await until(page, (n) => document.querySelectorAll('.gw-gap.is-full').length === n || document.querySelector('.gw-mic'), i + 1, 'the piece is placed');
  }
  await page.locator('.mic-btn').click({ force: true });
  return answer;
}

const grow = (async () => {
  const done = Object.fromEntries(['L2-animals', 'L2-colors', 'L2-food'].map((id) => [id.toLowerCase(), { completed: 1, lastDone: iso(-5) }]));
  const page = await open('L2', { topics: done, grow: { cat: { size: 4, due: iso(-2) }, dog: { size: 3, due: iso(-1) } }, today: { day: iso(), steps: [{ kind: 'hello', done: true }, { kind: 'grow' }, { kind: 'fun' }] } });
  await page.locator('.home-today').click({ force: true });
  await page.waitForSelector('.today-card[data-kind="grow"].is-now');
  await page.waitForTimeout(700);
  await page.locator('.today-go').click({ force: true });
  const first = await sentence(page, 4, true);
  if (first !== 'The small cat is sleeping on the bed.') fail('the sentence due longest comes first: ' + first);
  await until(page, () => document.querySelectorAll('.gw-stars .on').length === 1, null, 'a star after the first sentence');
  await sentence(page, 3, false);
  await until(page, () => document.querySelectorAll('.gw-stars .on').length === 2, null, 'a star after the second sentence');
  await sentence(page, 2, false);
  await page.waitForSelector('.today-next');
  const said = await spoken(page);
  for (const x of ['A cat.', 'A small cat.', 'The small cat is sleeping.', 'The big dog is running.']) if (!said.includes(x)) fail('Bix lets it grow: ' + x);
  if (/wrong|incorrect/i.test(said)) fail('never "wrong"');
  const s = await state(page);
  if (s.grow.dog.size !== 4 || s.grow.dog.due !== iso(2) || s.grow.cat.full !== 1 || Object.keys(s.grow).length !== 3) fail('how the sentences go on: ' + JSON.stringify(s.grow));
  if (!s.today.steps[1].done) fail('Today ticks it');
  step('Grow it! from Today: watch, find, put in order, say; longer next time');

  // 3–4 years, a small phone, no microphone result: two words, and always a way on
  const small = await open('L0', {}, { width: 740, height: 360 });
  await small.evaluate(() => (window.__voice = 'silent'));
  await door(small, 'Games');
  await small.locator('[data-game="grow"]').click({ force: true });
  if ((await sentence(small, 2, false)) !== 'A small cat.') fail('two words for the youngest');
  await small.waitForSelector('.mic-next:visible, .gw-card', { timeout: 15000 });
  if (await small.locator('.gw-line').count()) fail('no text to read at level 0');
  step('Grow it! at 3–4 years: two words, no text, a quiet child goes on');
})();

const story = (async () => {
  const page = await open('L0', { topics: { 'l0-animals': { completed: 1, lastDone: iso(-1) } } });
  await door(page, 'Stories');
  await page.locator('.story-make').click({ force: true });
  const pick = async (id) => { await page.waitForSelector(`[data-pick="${id}"]`); await page.locator(`[data-pick="${id}"]`).click({ force: true }); };
  await pick('cat');
  await pick('park');
  await page.waitForSelector('[data-pick="drum"]');
  // another place after all: tap what was chosen
  await page.locator('.mk-spot.is-full').nth(1).click({ force: true });
  await pick('moon');
  await pick('balloon');
  await pick('sleep');
  await page.waitForSelector('.story-page', { timeout: 15000 });
  const s = await state(page);
  if (JSON.stringify(s.mine.map(({ id, who, where, what, end, long }) => ({ id, who, where, what, end, long }))) !== JSON.stringify([{ id: 'mine-1', who: 'cat', where: 'moon', what: 'balloon', end: 'sleep' }])) fail('what is kept: ' + JSON.stringify(s.mine));
  await page.waitForSelector('.story-mine.is-hint');
  await page.locator('.story-mine').click({ force: true });
  await page.waitForSelector('.mic-btn');
  await page.locator('.mic-btn').click({ force: true });
  await until(page, () => /You can read|Great|Super|Wow|Awesome|Well done|Fantastic|Yes!/.test(window.__spoken.at(-1)), null, 'the child says the page');
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(800);
    await page.locator('.story-next').click({ force: true });
  }
  await page.waitForSelector('.story-end');
  const said = await spoken(page);
  for (const x of ['This is a cat.', 'The cat goes to the moon.', 'Look! A red balloon!', 'The cat holds the balloon.', 'Bix comes, too! They go to sleep. Good night!']) if (!said.includes(x)) fail('the story says: ' + x);
  await page.waitForTimeout(700); // the buttons have popped in
  await page.locator('.story-end [aria-label="Stories"]').click({ force: true });
  if ((await page.locator('[data-mine="mine-1"]').innerText()).trim().split('\n').pop() !== 'The Cat and the Balloon') fail('the book is on the shelf');
  await page.locator('[data-mine="mine-1"]').click({ force: true });
  await page.waitForSelector('.story-page');
  step('a story: choose, change a choice, say a page, the end, back on the shelf');

  // printing it, from the parent area
  await page.locator('.btn-home, [aria-label="Home"]').first().click({ force: true });
  await page.locator('.btn-parent').first().click({ force: true });
  const [a, b] = (await page.locator('.gate-q').textContent()).match(/\d+/g).map(Number);
  for (const ch of String(a * b)) await page.click(`.key:text-is("${ch}")`);
  await page.click('.key-ok');
  await page.waitForSelector('[data-ws="story"]', { state: 'attached' });
  await page.locator('[data-ws="story"]').first().evaluate((e) => e.click());
  await page.waitForSelector('.sb-grid');
  if ((await page.locator('.sb-part').count()) !== 8 || (await page.locator('.pc-sheet').count()) !== 2) fail('a cover, six pages and a drawing on two sheets');
  const pdf = await page.pdf({ preferCSSPageSize: true });
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  if (pages !== 2) fail(`prints on two A4 pages, got ${pages}`);
  step('the story as a little book: two A4 pages');
})();

const night = (async () => {
  const page = await open('L1', { topics: { 'l1-animals2': { completed: 1, lastDone: iso(-1) }, 'l1-family': { completed: 1, lastDone: iso(-1) }, 'l1-food': { completed: 1, lastDone: iso(-1) } } });
  await door(page, 'Stories');
  await page.locator('.night-door').click({ force: true });
  await page.locator('.sl-time[data-min="10"]').click({ force: true });
  await page.waitForSelector('.sleep.is-on');
  const count = () => page.evaluate(() => window.__spoken.length);
  await until(page, () => window.__spoken.length > 3, null, 'Bix begins to tell');
  // the phone's screen goes dark: Bix goes on
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  const n = await count();
  await until(page, (k) => window.__spoken.length > k + 1, n, 'Bix goes on with the screen off');
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  // pause, play, next
  await page.locator('.sl-pause').click({ force: true });
  await page.waitForTimeout(1500);
  const p = await count();
  await page.waitForTimeout(2500);
  if ((await count()) !== p) fail('paused means quiet');
  await page.locator('.sl-pause').click({ force: true });
  await until(page, (k) => window.__spoken.length > k, p, 'and on again');
  const title = await page.locator('.sl-title').textContent();
  await page.locator('.sl-next').click({ force: true });
  await until(page, (t) => document.querySelector('.sl-title').textContent !== t, title, 'the next story');
  // nobody touches it: the buttons go out, a touch brings them back
  await page.waitForSelector('.sleep.is-dim', { state: 'attached' });
  await page.mouse.click(600, 200);
  if (await page.locator('.sleep.is-dim').count()) fail('a touch shows the buttons');
  const used = (await state(page)).days?.[iso()]?.seconds ?? 0;
  // ten minutes later: the story is finished, good night, all dark
  await page.evaluate(() => (window.__skew = 11 * 60e3));
  await page.waitForSelector('.sleep.is-over', { timeout: 40000 });
  if (!(await spoken(page)).endsWith('Good night! Sweet dreams!')) fail('the last words');
  const end = await count();
  await page.waitForTimeout(1500);
  if ((await count()) !== end) fail('silence after good night');
  if (((await state(page)).days?.[iso()]?.seconds ?? 0) > used) fail('listening in the dark is not screen time');
  await page.locator('.sl-all').click({ force: true });
  await page.waitForSelector('.home');
  if (await page.evaluate(() => document.body.classList.contains('is-night'))) fail('the day is light again');
  step('Bedtime: goes on with the screen off, pause, next, dims, stops by itself');

  // today's time is up: Bedtime is still there
  const late = await open('L1', { settings: { dailyLimitMin: 5, rate: 0.8, level: 'L1' }, days: { [iso()]: { seconds: 400, lessons: 1, auto: 0, parent: 0 } } });
  await late.locator('.rest-night').click({ force: true });
  await late.waitForSelector('.sl-time');
  step('Bedtime from the "time to rest" screen');
})();

await Promise.all([grow, story, night]);
if (errors.length) fail('page errors: ' + errors.join(' / '));
await browser.close();
console.log('ALL OK');
