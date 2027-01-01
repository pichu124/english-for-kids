/** Things that go wrong in real homes: two windows, a weak network, full storage, double taps, a lesson left half-way,
 *  a tablet left on over night, the app in the background. node tests/e2e/robust.mjs [baseUrl] */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = (process.argv[2] || 'http://localhost:4173/').replace(/\/$/, '');
const fakes = readFileSync(new URL('./fakes.js', import.meta.url), 'utf8');
const step = (m) => console.log('✓', m);
const fail = (m) => { throw new Error(m); };
const F = { force: true };
const browser = await chromium.launch();
const errors = [];

const state = (over = {}) => ({ childName: 'Shin', settings: { dailyLimitMin: 0, rate: 0.8, level: 'L2', ...(over.settings ?? {}) }, topics: { 'l2-animals': { completed: 1 } }, words: {}, blocks: { inventory: { 'l2-animals': 1 }, placed: [], totalEarned: 2 }, days: {}, bonus: {}, review: {}, ...Object.fromEntries(Object.entries(over).filter(([k]) => k !== 'settings')) });
async function context(st, { voice = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', hasTouch: true });
  await ctx.addInitScript(fakes);
  if (voice) await ctx.addInitScript(() => localStorage.setItem('efk.test.voice', '1'));
  await ctx.addInitScript((s) => { if (!localStorage.getItem('efk.v1')) localStorage.setItem('efk.v1', s); }, JSON.stringify(st));
  ctx.on('page', (p) => p.on('pageerror', (e) => !/localStorage/.test(e.message) && errors.push(e.message)) /* about:blank has no storage */);
  return ctx;
}
const saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('efk.v1')));
const play = async (p) => { await p.goto(base); await p.locator('.btn-play').click(F); await p.waitForSelector('.home'); };
const dock = (p, name) => p.locator(`.dock-btn[aria-label="${name}"]`).click(F);

const tests = {
  async windows() {
    const ctx = await context(state({ blocks: { inventory: {}, placed: [{ id: 'a', type: 'l2-animals', x: 2, y: 2 }], totalEarned: 1 } }));
    const a = await ctx.newPage();
    await play(a);
    await dock(a, 'My World');
    await a.waitForSelector('.world-block');
    // another window saves: a word is learned there
    const b = await ctx.newPage();
    await b.goto(base);
    await b.evaluate(() => { const s = JSON.parse(localStorage.getItem('efk.v1')); s.words['l2-animals/dog'] = { said: true, tries: 1 }; localStorage.setItem('efk.v1', JSON.stringify(s)); });
    await a.waitForTimeout(200);
    await a.bringToFront();
    const r = await a.locator('.world-block').boundingBox();
    await a.mouse.move(r.x + 20, r.y + 20);
    await a.mouse.down();
    await a.mouse.move(r.x + 60, r.y - 30, { steps: 4 });
    await a.mouse.move(5, 300, { steps: 4 });
    await a.mouse.up();
    await a.waitForTimeout(700);
    const s = await saved(a);
    if (!s.words['l2-animals/dog']) fail('two windows: the word learned in the other window is kept');
    if (s.blocks.placed.length !== 0 || s.blocks.inventory['l2-animals'] !== 1) fail('two windows: one block stays one block, got ' + JSON.stringify(s.blocks));
    step('two windows: progress of both is kept, a block is not doubled');
  },
  async doubleTap() {
    const ctx = await context(state());
    const p = await ctx.newPage();
    await p.goto(base);
    const box = await p.locator('.btn-play').boundingBox();
    await p.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
    await p.waitForTimeout(800);
    if (!(await p.locator('main.home').count())) fail('a double tap on ▶ Play stays on Home');
    await p.locator('.btn-play').count();
    step('double tap on Play: Home, not the island underneath');
  },
  async weakNetwork() {
    const ctx = await context(state(), { voice: true });
    await ctx.route(/\/audio\/.*\.mp3/, () => {}); // Wi-Fi without Internet: never answers
    const p = await ctx.newPage();
    await play(p);
    await p.waitForTimeout(3200); // the first recording was given up by now
    await p.evaluate(() => (window.__spoken.length = 0));
    const t = Date.now();
    await dock(p, 'Stories');
    await p.waitForFunction(() => window.__spoken.length > 0, null, { timeout: 8000 });
    const ms = Date.now() - t;
    if (ms > 2000) fail(`weak network: the next lines start at once with the phone's voice, took ${ms} ms`);
    step(`recordings that never arrive: after the first one the phone's voice speaks at once (${ms} ms)`);
  },
  async halfLesson() {
    const ctx = await context(state({ settings: { level: 'L1' }, topics: {} }));
    const p = await ctx.newPage();
    await play(p);
    await p.locator('.island').first().click(F);
    await p.waitForSelector('.lesson');
    const at = () => p.evaluate(() => JSON.parse(localStorage.getItem('efk.v1')).lessonAt?.step ?? 0);
    for (let i = 0; i < 300 && (await at()) < 1; i++) {
      await p.evaluate(() => [...document.querySelectorAll('.lesson .stage .btn-good, .lesson .stage .btn-next, .lesson .stage [aria-label="Next"]')].at(-1)?.click());
      await p.waitForTimeout(100);
    }
    const before = await at();
    if (before < 1) fail('half a lesson: the step is saved');
    await play(p);
    await p.locator('.island').first().click(F);
    await p.waitForSelector('.progress');
    await p.waitForFunction(() => parseFloat(document.querySelector('.progress-fill').style.width || '0') > 5, null, { timeout: 6000 });
    step(`lesson left half-way: it goes on from step ${before + 1}, not from the first card`);
  },
  async fullStorage() {
    const ctx = await context(state());
    const p = await ctx.newPage();
    await play(p);
    await p.locator('.btn-parent').click(F);
    const [a, b] = (await p.locator('.gate-q').textContent()).match(/\d+/g).map(Number);
    for (const ch of String(a * b)) await p.click(`.key:text-is("${ch}")`);
    await p.click('.key-ok');
    await p.waitForSelector('.p-wrap');
    const file = { app: 'bix-english', version: 1, exportedAt: new Date().toISOString(), index: { active: 'p1', ids: ['p1', 'p2'] }, profiles: { p1: state({ childName: 'Cũ', topics: {} }), p2: state({ childName: 'Em', topics: {} }) } };
    const app = await p.evaluate(async () => { const s = [...document.scripts].find((x) => /index-/.test(x.src)); return (await (await fetch(s.src)).text()).match(/app:([\w$]+|`[^`]+`|"[^"]+"),version:1/)?.[1]; });
    if (/^["`]/.test(app ?? '')) file.app = app.slice(1, -1);
    const pick = async () => {
      await p.locator('input.p-file').setInputFiles({ name: 'bix.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
      await p.waitForSelector('[data-backup="confirm"]');
    };
    await pick();
    if (!/học được nhiều hơn file/.test(await p.locator('.p-restore').textContent())) fail('restore: an older file is pointed out');
    await p.evaluate(() => { const real = Storage.prototype.setItem; window.__full = true; Storage.prototype.setItem = function (k, v) { if (window.__full && k === 'efk.v1.p2') throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); }; });
    await p.locator('[data-backup="confirm"]').click();
    await p.locator('[data-backup="confirm"]').click();
    await p.waitForTimeout(300);
    if (!/CHƯA khôi phục/.test(await p.locator('body').textContent())) fail('restore with full storage: the parent is told');
    if ((await saved(p)).childName !== 'Shin') fail('restore with full storage: the old progress stays');
    await p.evaluate(() => (window.__full = false));
    await pick();
    await p.locator('[data-backup="confirm"]').click();
    await p.locator('[data-backup="confirm"]').click();
    await p.waitForSelector('[data-backup="undo"]', { state: 'attached' });
    if ((await saved(p)).childName !== 'Cũ') fail('restore works once there is room');
    await p.locator('[data-backup="undo"]').click();
    await p.waitForTimeout(300);
    if ((await saved(p)).childName !== 'Shin') fail('↩ brings the progress before the restore back');
    step('restore: an older file is pointed out, full storage is told, ↩ takes a restore back');
  },
  async nextDay() {
    const ctx = await context(state({ settings: { dailyLimitMin: 10 } }));
    const p = await ctx.newPage();
    await p.clock.install({ time: new Date(2027, 0, 4, 20, 0) });
    await p.goto(base);
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('efk.v1')); s.days['2027-01-04'] = { seconds: 660, lessons: 1, auto: 0, parent: 0, miss: 0, noVoice: 0 }; localStorage.setItem('efk.v1', JSON.stringify(s)); });
    await p.reload();
    await p.locator('.btn-play').click(F);
    await p.clock.runFor(1000);
    if (!(await p.locator('main.rest, .rest').count())) fail('the limit is reached: rest');
    await p.clock.setSystemTime(new Date(2027, 0, 5, 8, 0));
    await p.clock.runFor(70_000);
    if (!(await p.locator('.btn-play').count())) fail('the next morning ▶ Play is back');
    step('the tablet stays on over night: the next morning Play is back');
  },
  async background() {
    const ctx = await context(state());
    const p = await ctx.newPage();
    await play(p);
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => window.__hidden === true, configurable: true }); window.__hidden = true; document.dispatchEvent(new Event('visibilitychange')); window.__spoken.length = 0; });
    await dock(p, 'Stories');
    await p.waitForTimeout(900);
    if (await p.evaluate(() => window.__spoken.length)) fail('in the background Bix is silent');
    await p.evaluate(() => { window.__hidden = false; document.dispatchEvent(new Event('visibilitychange')); });
    await p.waitForFunction(() => window.__spoken.length > 0, null, { timeout: 3000 });
    step('in the background Bix is silent, and says the waiting line on return');
  },
};
const results = await Promise.allSettled(Object.values(tests).map((t) => t()));
const bad = results.flatMap((r, i) => (r.status === 'rejected' ? [`${Object.keys(tests)[i]}: ${r.reason.message}`] : []));
if (errors.length) bad.push('page errors: ' + errors.join(' | '));
await browser.close();
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log('robust e2e ok');
