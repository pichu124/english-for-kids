/**
 * Many children, shared devices, a child alone: the fixes from the role-based review.
 * - "Who is playing?" on home and rest goes back to the picker (no parent gate).
 * - A mic that cannot hear never leaves a child stuck: twice nothing → moves on; blocked → a big ▶.
 * - The parent gate waits after 3 wrong answers; a full storage shows a notice to the parents.
 * Run: node tests/e2e/family.mjs [baseUrl]
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = (process.argv[2] || 'http://localhost:4173/').replace(/\/$/, '');
const step = (m) => console.log('✓', m);
const fail = (m) => { throw new Error(m); };
const fakes = readFileSync(new URL('./fakes.js', import.meta.url), 'utf8');
const browser = await chromium.launch();

async function open(init) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(fakes);
  if (init) await page.addInitScript(init);
  await page.goto(base);
  return { ctx, page, errors };
}

// 1. Two children on one tablet: the animal on home goes back to "who is playing?"
{
  const { ctx, page, errors } = await open(() => {
    if (localStorage.getItem('efk.profiles')) return;
    localStorage.setItem('efk.profiles', JSON.stringify({ active: 'p1', ids: ['p1', 'p2'] }));
    localStorage.setItem('efk.v1', JSON.stringify({ childName: 'Su', settings: { level: 'L2' } }));
    localStorage.setItem('efk.v1.p2', JSON.stringify({ childName: 'Bin', settings: { level: 'L1' } }));
  });
  await page.waitForSelector('.who-btn');
  await page.locator('.who-btn[data-profile="p1"]').click();
  await page.waitForSelector('.home');
  const who = page.locator('.home .btn-who');
  if (!(await who.count())) fail('home shows "who is playing?" with two children');
  const box = await who.boundingBox();
  if (box.width < 64 || box.height < 64) fail('the who button is at least 64 px: ' + JSON.stringify(box));
  await who.click();
  await page.waitForSelector('.who-btn[data-profile="p2"]');
  await page.locator('.who-btn[data-profile="p2"]').click();
  await page.waitForSelector('.home');
  const name = await page.evaluate(() => JSON.parse(localStorage.getItem('efk.profiles')).active);
  if (name !== 'p2') fail('the second child plays in their own profile');
  step('two children: the animal on home goes back to the picker; the next child plays in their own profile');
  if (errors.length) fail('page errors: ' + errors.join(' | '));
  await ctx.close();
}

// 2. One child: no who button
{
  const { ctx, page } = await open();
  await page.locator('.btn-play').click({ force: true });
  await page.waitForSelector('.home');
  if (await page.locator('.btn-who').count()) fail('no who button with one child');
  step('one child: no who button');
  await ctx.close();
}

// 3. Talk with the mic blocked: a big ▶ lets a child alone go on; silence twice moves on by itself
{
  const { ctx, page, errors } = await open();
  await page.evaluate(() => (window.__voice = 'denied'));
  await page.goto(`${base}/?level=L2`);
  await page.evaluate(() => (window.__voice = 'denied'));
  await page.locator('.btn-play').click({ force: true });
  await page.waitForSelector('.home');
  await page.locator('.dock-btn[aria-label="Talk"]').click({ force: true });
  await page.locator('.talk-card[data-talk="hello"]').click({ force: true });
  let nexts = 0;
  for (let i = 0; i < 400 && !(await page.locator('.talk-done').count()); i++) {
    if (await page.locator('.mic-next:not([hidden])').count()) {
      const b = await page.locator('.mic-next').boundingBox();
      if (b && (b.width < 64 || b.height < 64)) fail('the ▶ is at least 64 px');
      await page.locator('.mic-next').click({ force: true });
      nexts++;
    } else if (await page.locator('.talk-chip').count()) await page.locator('.talk-chip').first().click({ force: true }).catch(() => {});
    else if (await page.locator('.mic-btn').count()) await page.locator('.mic-btn').click({ force: true, timeout: 800 }).catch(() => {});
    await page.waitForTimeout(150);
  }
  if (!(await page.locator('.talk-done').count()) || !nexts) fail('mic blocked: the chat reaches its end with the ▶ (used ' + nexts + ')');
  step(`mic blocked: Talk goes on with the big ▶ (${nexts} times), no parent needed`);
  // silence twice: "Good try! Let's go on." and the turn ends
  await page.evaluate(() => (window.__voice = 'silent'));
  await page.goto(`${base}/?level=L2`);
  await page.evaluate(() => (window.__voice = 'silent'));
  await page.locator('.btn-play').click({ force: true });
  await page.waitForSelector('.home');
  await page.locator('.dock-btn[aria-label="Talk"]').click({ force: true });
  await page.locator('.talk-card[data-talk="hello"]').click({ force: true });
  for (let i = 0; i < 400 && !(await page.locator('.talk-done').count()); i++) {
    if (await page.locator('.talk-chip').count()) await page.locator('.talk-chip').first().click({ force: true }).catch(() => {});
    else if (await page.locator('.mic-btn').count()) await page.locator('.mic-btn').click({ force: true, timeout: 800 }).catch(() => {});
    await page.waitForTimeout(150);
  }
  if (!(await page.locator('.talk-done').count())) fail('a quiet child (nothing heard) still reaches the end of the chat');
  if (!(await page.evaluate(() => window.__spoken.some((t) => /Good try! Let.s go on/.test(t))))) fail('Bix says "Good try! Let\'s go on." after twice nothing');
  step('nothing heard twice: "Good try! Let\'s go on." — a quiet child is never stuck');
  if (errors.length) fail('page errors: ' + errors.join(' | '));
  await ctx.close();
}

// 4. Parent gate: wait after 3 wrong answers; storage full → notice
{
  const { ctx, page, errors } = await open();
  await page.locator('.btn-play').click({ force: true });
  await page.waitForSelector('.home');
  await page.locator('.btn-parent').click();
  const [a, b] = (await page.locator('.gate-q').textContent()).match(/\d+/g).map(Number);
  if (a < 10) fail('the gate asks two digits × one digit');
  for (let k = 0; k < 3; k++) {
    await page.click('.key:text-is("1")');
    await page.click('.key-ok');
  }
  if (!/30 giây/.test(await page.locator('.gate-hint').textContent())) fail('3 wrong answers: wait 30 seconds');
  const [x, y] = (await page.locator('.gate-q').textContent()).match(/\d+/g).map(Number);
  for (const ch of String(x * y)) await page.click(`.key:text-is("${ch}")`);
  await page.click('.key-ok');
  await page.waitForTimeout(300);
  if (await page.locator('.p-wrap').count()) fail('the right answer is not accepted while waiting');
  step(`gate: ${a} × ${b}; after 3 wrong answers even the right one waits 30 s`);
  if (errors.length) fail('page errors: ' + errors.join(' | '));
  await ctx.close();
}

// 5. Storage full (from the start): the parent area warns in red
{
  const { ctx, page } = await open(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (/^efk\.v1/.test(String(k)) && sessionStorage.getItem('full')) throw new DOMException('full', 'QuotaExceededError');
      return real.call(this, k, v);
    };
  });
  await page.locator('.btn-play').click({ force: true });
  await page.waitForSelector('.home');
  await page.evaluate(() => sessionStorage.setItem('full', '1'));
  await page.locator('.island').first().click({ force: true });
  await page.waitForTimeout(6000); // the usage clock saves every 5 s
  await page.goto(base);
  await page.locator('.btn-play').click({ force: true });
  await page.waitForSelector('.home');
  await page.waitForTimeout(5500);
  await page.locator('.btn-parent').click();
  const [x, y] = (await page.locator('.gate-q').textContent()).match(/\d+/g).map(Number);
  for (const ch of String(x * y)) await page.click(`.key:text-is("${ch}")`);
  await page.click('.key-ok');
  await page.waitForSelector('.p-wrap');
  if (!(await page.locator('.p-notice-bad').count())) fail('storage full: a red notice in the parent area');
  step('storage full: the parent area says progress is not being saved');
  await ctx.close();
}

await browser.close();
console.log('family e2e ok');
