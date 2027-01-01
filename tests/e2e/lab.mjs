// Brain Lab: the shelves, every activity at every level played to the end, Today, Try it!, parent card, printed sheet.
// Run: node tests/e2e/lab.mjs [baseUrl] [shotsDir]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { playAct } from './lab-solve.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = (process.argv[2] || 'http://localhost:4173/').replace(/\/$/, '');
const step = (m) => console.log('✓', m);
const fail = (m) => { throw new Error(m); };
const FAKES = readFileSync(new URL('./fakes.js', import.meta.url), 'utf8');
const browser = await chromium.launch();
const errors = [];
const iso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

async function open(level, { vp = { width: 1280, height: 800 }, state = {} } = {}) {
  const ctx = await browser.newContext({ viewport: vp });
  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(FAKES);
  await page.addInitScript(([lv, extra]) => {
    if (!localStorage.getItem('efk.v1')) localStorage.setItem('efk.v1', JSON.stringify({ childName: 'Shin', settings: { dailyLimitMin: 0, rate: 0.8, level: lv, simpleHome: false }, topics: {}, words: {}, blocks: { inventory: {}, placed: [], totalEarned: 0 }, days: {}, bonus: {}, review: {}, ...extra }));
  }, [level, state]);
  await page.goto(base);
  await page.locator('.btn-play').click({ force: true });
  await page.waitForSelector('.home');
  return page;
}
const lab = async (page) => {
  await page.locator('.dock-btn[aria-label="Brain Lab"]').click({ force: true });
  await page.waitForSelector('.lb-shelves');
};
const state = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('efk.v1')));
const spoken = (page) => page.evaluate(() => window.__spoken.join(' | '));

// everything at the same time, each in its own browser context
const levels = ['L0', 'L1', 'L2', 'L3', 'L4'];
const played = Promise.all(
  // each level in three parts, so the whole file takes about a minute
  levels.flatMap((level, lv) => [0, 1, 2].map(async (part) => {
    const page = await open(level, lv % 2 ? { vp: { width: 740, height: 360 } } : {});
    await lab(page);
    const acts = await page.locator('.lb-card').evaluateAll((els) => els.map((e) => e.dataset.act));
    if (acts.includes('groups') !== lv >= 2 || acts.includes('made') !== lv >= 2 || acts.includes('chart') !== lv >= 1) fail(`${level}: the shelves fit the age (${acts})`);
    if (!acts.includes('maths') || !acts.includes('sort') || !acts.includes('try')) fail(`${level}: Maths, Sort it! and Try it! are on the shelves`);
    const done = [];
    for (const a of acts.filter((x) => !['maths', 'sort', 'clock', 'try'].includes(x)).filter((_, i) => i % 3 === part)) {
      await page.locator(`.lb-card[data-act="${a}"]`).click();
      const kinds = await playAct(page).catch(async (e) => fail(`${level} ${a}: ${e.message.split('\n')[0]} — ${await page.locator('.lb-round').getAttribute('data-v').catch(() => '')} ${(await spoken(page)).slice(-160)}`));
      if (kinds.length < 2) fail(`${level} ${a}: too short`);
      done.push(a);
      const s = await state(page);
      if (s.gamesPlayed[`lab-${a}`] !== 1) fail(`${a} counted once`);
      await page.locator('.lb-end-row .btn[aria-label="Brain Lab"]').click();
      await page.waitForSelector('.lb-shelves');
    }
    const s = await state(page);
    if (s.days[iso()].lab !== done.length) fail(`${level}: the day counts ${done.length} activities`);
    if (part === 0 && (!(s.lab.pattern.asked >= 4) || s.lab.pattern.right !== s.lab.pattern.asked - 1)) fail(`${level}: first tries are kept: ${JSON.stringify(s.lab.pattern)}`);
    const odd = (await spoken(page)).match(/.{0,60}(\bwrong\b|undefined|\bNaN\b).{0,40}/i);
    if (odd) fail(`${level}: never "wrong" or a broken sentence: ${odd[0]}`);
    step(`${level}: ${done.length} activities played to the end (${done.join(', ')})`);
    await page.context().close();
  })),
);

// the older games now live here; leaving them comes back to the shelves
const older = (async () => {
  const page = await open('L2');
  if (await page.locator('.dock-btn').count() > 8) fail('home keeps at most eight doors');
  await page.locator('.dock-btn[aria-label="Games"]').click({ force: true });
  if (await page.locator('[data-game="maths"], [data-game="sort"], [data-game="clock"]').count()) fail('Maths, Sort it! and What time? are not in Games any more');
  await page.locator('.btn-home').first().click({ force: true });
  await lab(page);
  for (const g of ['maths', 'sort', 'clock']) {
    await page.locator(`.lb-card[data-act="${g}"]`).click();
    await page.waitForSelector('.game');
    await page.locator('.book-top .btn[aria-label="Brain Lab"]').click({ force: true });
    await page.waitForSelector('.lb-shelves');
  }
  step('Maths, Sort it! and What time? open from the Brain Lab and come back to it');

  // Try it!: one experiment with Mum or Dad
  await page.locator('.lb-card[data-act="try"]').click();
  await page.locator('[data-try="float"]').click();
  for (let i = 0; i < 4; i++) {
    await page.waitForSelector(`.lb-try[data-step="${i}"]`);
    await page.locator('.lb-try .btn[aria-label="Next"]').click();
  }
  await page.locator('.lb-try .btn[aria-label="Done"]').click();
  await page.waitForSelector('.lb-end');
  if (!/Put water in a big bowl/.test(await spoken(page))) fail('the steps are read aloud');
  if ((await state(page)).gamesPlayed['lab-try'] !== 1) fail('the experiment is counted');
  step('Try it!: an experiment in four steps');

  // a quiet child: the microphone never blocks the way
  await page.evaluate(() => (window.__voice = 'silent'));
  await page.locator('.lb-end-row .btn').click();
  await page.locator('.lb-card[data-act="senses"]').click();
  const { solveRound } = await import('./lab-solve.mjs');
  for (let i = 0; i < 2; i++) {
    await page.waitForSelector(`.lb-round[data-i="${i}"]`);
    await solveRound(page);
  }
  await page.waitForSelector('.lb-say .mic-btn');
  await page.locator('.mic-btn').click();
  await page.waitForTimeout(500);
  await page.locator('.mic-btn').click().catch(() => {});
  await page.waitForSelector('.lb-round[data-i="2"]', { timeout: 15000 });
  step('a child who stays quiet goes on after two tries');
  await page.context().close();
})();

// Today: every other free slot is a Brain Lab activity
const today = (async () => {
  const steps = [{ kind: 'hello', done: true }, { kind: 'fun' }];
  const page = await open('L2', { state: { labTurn: true, today: { day: iso(), steps } } });
  await page.locator('.home-today').click({ force: true });
  await page.locator('.today-go').waitFor();
  await page.waitForTimeout(700);
  await page.locator('.today-go').click();
  await page.waitForSelector('.lab-play, .game');
  const act = await page.locator('.lab-play').getAttribute('data-act');
  await playAct(page, { miss: false });
  await page.locator('.today-next').click();
  await page.waitForSelector('.today');
  const s = await state(page);
  if (!s.today.finished || s.labTurn !== false || !s.today.steps[1].id.startsWith('lab:')) fail('Today counts it and the next free slot is a story or a game: ' + JSON.stringify([s.today, s.labTurn]));
  step(`Today: "${act}" from the Brain Lab, then back to stories and games`);

  // parents
  await page.goto(base);
  await page.locator('.btn-play').click({ force: true });
  await page.locator('.btn-parent').first().click({ force: true });
  const [a, b] = (await page.locator('.gate-q').textContent()).match(/\d+/g).map(Number);
  for (const ch of String(a * b)) await page.click(`.key:text-is("${ch}")`);
  await page.click('.key-ok');
  await page.waitForSelector('.p-lab');
  if (!/1 lượt/.test(await page.locator(`.p-lab li[data-act="${act}"]`).textContent())) fail('the parents see what was played');
  await page.locator('.p-lab-try summary').click();
  if ((await page.locator('.p-lab-exp').count()) < 8) fail('eight experiments for home');
  for (const lv of levels) {
    await page.locator('.p-lab select').selectOption(lv);
    await page.locator('[data-ws="lab"]').click();
    await page.waitForSelector('.ls-sheet');
    if ((await page.locator('.ls-sheet .ws-sec').count()) !== 5 || !(await page.locator('.ls-q').count())) fail(`sheet ${lv}`);
    const over = await page.evaluate(() => [...document.querySelectorAll('.ls-sheet .ls-q, .ls-sheet .ls-pattern, .ls-sheet .ls-pair')].filter((e) => e.scrollWidth > e.clientWidth + 2).length);
    if (over) fail(`sheet ${lv}: ${over} things wider than their place`);
    const pdf = await page.pdf({ format: 'A4', preferCSSPageSize: true });
    const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    if (pages > 4) fail(`sheet ${lv} prints on ${pages} pages`);
    if (process.argv[3]) await page.screenshot({ path: `${process.argv[3]}/sheet-${lv}.png`, fullPage: true }), (await import('node:fs')).writeFileSync(`${process.argv[3]}/sheet-${lv}.pdf`, pdf);
    console.log(`  sheet ${lv}: ${pages} pages`);
    await page.locator('.ws-back').click();
    await page.waitForSelector('.p-lab');
  }
  step('parent card, experiments and a printed sheet for each level');
})();
await Promise.all([played, older, today]);
if (errors.length) fail('page errors: ' + errors.join(' | '));
await browser.close();
console.log('lab.mjs: all good');
