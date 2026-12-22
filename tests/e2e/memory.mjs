/** Remembering and speaking alone: "What's this?", the sentence said together, Tell Bix!, Tết. node tests/e2e/memory.mjs [baseUrl] [shotDir] */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = (process.argv[2] || 'http://localhost:4173/').replace(/\/$/, '');
const shots = process.argv[3];
const step = (m) => console.log('✓', m);
const fail = (m) => { throw new Error(m); };

const browser = await chromium.launch();
const errors = [];
const fakes = readFileSync(new URL('./fakes.js', import.meta.url), 'utf8');
/** A page for a child with this saved progress (and, if given, on this day). */
const open = async (state, { day, voice } = {}) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => errors.push(e.message));
  if (day) await page.clock.install({ time: new Date(day) });
  await page.addInitScript(fakes);
  if (voice) await page.addInitScript((v) => (window.__voice = v), voice);
  await page.addInitScript((s) => {
    if (!localStorage.getItem('efk.v1')) localStorage.setItem('efk.v1', JSON.stringify({ childName: 'Shin', settings: { dailyLimitMin: 0, rate: 0.8, level: 'L2' }, topics: {}, words: {}, blocks: { inventory: {}, placed: [], totalEarned: 0 }, days: {}, bonus: {}, review: {}, ...s }));
  }, state);
  await page.goto(base);
  await page.locator('.btn-play').click({ force: true });
  await page.waitForSelector('.home');
  return page;
};
const said = (page) => page.evaluate(() => window.__spoken);
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('efk.v1')));
const shot = (page, name) => (shots ? page.screenshot({ path: `${shots}/${name}.png` }) : null);
const due = '2000-01-01';
const known = { topics: { animals: { completed: 1, lastDone: '2026-01-02' } }, review: { 'animals/dog': { box: 4, due }, 'animals/cat': { box: 3, due }, 'animals/fish': { box: 1, due }, 'animals/bird': { box: 1, due } } };

// ---------- the review asks for known words from the picture only ----------
const recall = async (voice) => {
  const page = await open(known, { voice });
  await page.evaluate(() => (window.__spoken.length = 0));
  await page.locator('.home-today').click({ force: true });
  await page.waitForSelector('.today-go');
  // straight to the review step
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('efk.v1')); s.today.steps[0].done = true; localStorage.setItem('efk.v1', JSON.stringify(s)); });
  await page.goto(base);
  await page.locator('.btn-play').click({ force: true });
  await page.locator('.home-today').click({ force: true });
  await page.waitForSelector('.today-card.is-now[data-kind="review"]');
  await page.waitForTimeout(700);
  await page.locator('.today-go').click({ force: true });
  const seen = [];
  for (let i = 0; i < 300 && !(await page.locator('.play').count()); i++) {
    const w = await page.locator('.recall').getAttribute('data-word', { timeout: 200 }).catch(() => null);
    if (w && !seen.includes(w)) {
      seen.push(w);
      if (await page.locator('.recall .word-label').count()) fail('no written word: the picture only');
      if (seen.length === 1) await shot(page, `recall-${voice}`);
    }
    await page.locator('.recall .mic-btn').click({ force: true, timeout: 200 }).catch(() => {});
    if (voice === 'denied') await page.locator('.recall .mic-next').click({ force: true, timeout: 200 }).catch(() => {});
    await page.waitForTimeout(80);
  }
  await page.waitForSelector('.play');
  const lines = await said(page);
  const s = await saved(page);
  await page.close();
  return { seen, lines, alone: Object.keys(s.words).filter((k) => s.words[k].alone) };
};
const [yes, no] = await Promise.all([recall('match'), recall('denied')]);
if (yes.seen.sort().join() !== 'cat,dog') fail('only the words known a while (box 3+) are asked: ' + yes.seen);
const at = yes.lines.indexOf("What's this?");
if (at < 0) fail('Bix asks "What\'s this?"');
if (yes.lines.slice(0, at).some((l) => /\b(dog|cat)\b/i.test(l))) fail('the word must not be said before');
if (yes.alone.sort().join() !== 'animals/cat,animals/dog') fail('said alone → remembered: ' + yes.alone);
step('review: "What\'s this?" with the picture only, for words known a while; said alone is remembered');
if (no.alone.length) fail('nothing said: nothing recorded');
if (!no.lines.some((l) => /^(dog|cat)! /i.test(l))) fail('no answer: Bix says the word warmly: ' + no.lines.slice(-6));
step('no microphone: Bix says the word himself and goes on (no praise, nothing recorded)');

// ---------- a chat: the answer comes back as a whole sentence, said together once ----------
{
  const page = await open({});
  await page.goto(`${base}/`);
  await page.locator('.btn-play').click({ force: true });
  await page.locator('.dock-btn[aria-label="Talk"]').click({ force: true });
  await page.locator('[data-talk="food"]').click({ force: true });
  await page.locator('.talk-chip[data-option="Yes!"]').click({ force: true });
  await page.locator('.talk-chip[data-option="noodles"]').click({ force: true });
  await page.waitForSelector('.talk-full');
  await shot(page, 'talk-full');
  await page.waitForFunction(() => window.__spoken.includes('Say it with me! I like noodles!') || (window.__spoken.includes('Say it with me!') && window.__spoken.includes('I like noodles!')), null, { timeout: 5000 });
  await page.locator('.talk-stage .mic-btn').click({ force: true });
  await page.waitForFunction(() => window.__spoken.includes('Mmm, delicious!'), null, { timeout: 5000 });
  if (!(await said(page)).some((l) => l.includes('Yes, I am.'))) fail('"Yes!" comes back as "Yes, I am."');
  step('chat: "noodles" → "I like noodles!", said together once');

  // ---------- Tell Bix! ----------
  await page.goto(base);
  await page.locator('.btn-play').click({ force: true });
  await page.locator('.dock-btn[aria-label="Games"]').click({ force: true });
  await page.locator('[data-game="tell"]').click({ force: true });
  await page.waitForSelector('.tell-chips .talk-chip');
  await page.waitForTimeout(500);
  if ((await page.locator('.tell-chips .talk-chip').count()) !== 4) fail('four commands');
  await shot(page, 'tell');
  const moves = new Set();
  for (let i = 0; i < 400 && !(await page.locator('.game-done').count()); i++) {
    const m = await page.locator('.tell-stage .bix').getAttribute('data-move', { timeout: 200 }).catch(() => null);
    if (m) moves.add(m);
    else await page.locator('.tell-chips .talk-chip:not(.is-faded)').first().click({ force: true, timeout: 200 }).catch(() => {});
    await page.waitForTimeout(80);
  }
  if (moves.size < 4) fail('Bix does each command: ' + [...moves]);
  if (!(await page.locator('.game-done').count())) fail('Tell Bix! ends');
  step(`Tell Bix!: the child gives the commands, Bix does them (${[...moves].join(', ')})`);
  await page.close();
}

// ---------- Tết: the island is there in season only ----------
{
  const tet = await open({}, { day: '2027-02-06T09:00:00' });
  if (!(await tet.locator('.island[data-unit="l1-tet"]').count())) fail('Tết island in February 2027');
  await shot(tet, 'tet-home');
  await tet.close();
  const not = await open({}, { day: '2027-05-06T09:00:00' });
  if (await not.locator('.island[data-unit="l1-tet"]').count()) fail('no Tết island in May');
  await not.close();
  step('Tết: its island is on the map around Tết only');
}
if (errors.length) fail(errors.join('\n'));
await browser.close();
