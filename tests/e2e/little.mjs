// 3–5 years: the simple home that grows, a unit in three visits from Today (listen / play / say), the boxes game,
// the parent's switch, and the Brain Lab that gets harder or easier with the child.
// Run: node tests/e2e/little.mjs [baseUrl] [shotsDir]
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
const iso = (o = 0) => new Date(Date.now() + o * 864e5 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

async function open(level, { vp = { width: 1280, height: 800 }, state = {} } = {}) {
  const page = await (await browser.newContext({ viewport: vp })).newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(FAKES);
  await page.addInitScript(([lv, extra]) => {
    if (!localStorage.getItem('efk.v1')) localStorage.setItem('efk.v1', JSON.stringify({ childName: 'Su', settings: { dailyLimitMin: 0, rate: 0.8, level: lv }, topics: {}, words: {}, blocks: { inventory: {}, placed: [], totalEarned: 0 }, days: {}, bonus: {}, review: {}, ...extra }));
  }, [level, state]);
  await page.goto(base);
  await page.locator('.btn-play').click({ force: true });
  await page.waitForSelector('.home');
  return page;
}
const state = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('efk.v1')));
const spoken = (page) => page.evaluate(() => window.__spoken.join(' | '));
const doors = (page) => page.locator('.dock-btn').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
const islands = (page) => page.locator('.island[data-unit]').evaluateAll((els) => els.map((e) => e.dataset.unit));

/** Plays whatever the lesson asks until "▶ Next" (boxes: the first other box, then the right one). */
async function playLesson(page) {
  let looked = 0;
  for (let i = 0; i < 900 && !(await page.locator('.today-next:visible').count()); i++) {
    const t = { force: true, timeout: 400 };
    if (await page.locator('.peek[data-find]:not([data-find=""])').count()) {
      const find = await page.locator('.peek').getAttribute('data-find').catch(() => null);
      if (!find) continue;
      if (!(await page.locator('.peek-box.is-found').count())) {
        const other = page.locator(`.peek-box:not(.is-open):not([data-id="${find}"])`).first();
        if (!looked && (await other.count())) await other.click(t).catch(() => {}), looked++;
        await page.locator(`.peek-box[data-id="${find}"]`).click(t).catch(() => {});
      }
    } else if (await page.locator('.btn-did:not([hidden])').count()) await page.locator('.btn-did:not([hidden])').click(t).catch(() => {});
    else if (await page.locator('.btn-chant-done:not([hidden])').count()) await page.locator('.btn-chant-done').click(t).catch(() => {});
    else if (await page.locator('.btn-next:not([hidden])').count()) await page.locator('.btn-next:not([hidden])').click(t).catch(() => {});
    else if (await page.locator('.btn-mic.is-ready').count()) await page.locator('.btn-mic.is-ready').click(t).catch(() => {});
    else if (await page.locator('.play').count()) {
      const said = (await page.evaluate(() => window.__spoken.at(-1) || '')).toLowerCase();
      for (const c of await page.locator('.word-card-play:not(.is-faded):not(.is-right)').all()) {
        const l = ((await c.getAttribute('aria-label', { timeout: 300 }).catch(() => '')) || '').toLowerCase();
        if (l && new RegExp(`\\b${l}\\b`).test(said)) { await c.click(t).catch(() => {}); break; }
      }
    }
    await page.waitForTimeout(60);
  }
  if (!(await page.locator('.today-next:visible').count())) fail('the lesson does not end: ' + (await spoken(page)).slice(-200));
  return looked;
}

const first = (async () => {
  const page = await open('L0');
  if ((await doors(page)).join() !== 'Games') fail('the first day: one door only, got ' + (await doors(page)));
  if ((await islands(page)).length !== 2) fail('the first day: two islands, got ' + (await islands(page)));
  const today = await page.locator('.home-today').boundingBox();
  if (today.width < 300 || today.height < 100) fail('Today is the very big button: ' + JSON.stringify(today));
  step('first day at 3–4 years: a very big Today, one door, two islands');
  const shown = await open('L0', { state: { topics: { 'l0-animals': { completed: 3, lastDone: iso(-9) }, 'l0-colors': { completed: 1, lastDone: iso(0) } }, blocks: { inventory: { 'l0-animals': 3 }, placed: [], totalEarned: 3 }, words: { 'l0-animals/cat': { said: true, by: 'auto', tries: 1 } }, days: { [iso(-9)]: { seconds: 600, lessons: 1, auto: 1, parent: 0 } } } });
  if ((await doors(shown)).join() !== 'Stories,Games,Magic,Brain Lab,My World') fail('doors open with the lessons, got ' + (await doors(shown)));
  if ((await islands(shown)).length !== 4) fail('the map: two done and the next two, got ' + (await islands(shown)));
  await shown.locator('.btn-parent').first().click({ force: true });
  const [a, b] = (await shown.locator('.gate-q').textContent()).match(/\d+/g).map(Number);
  for (const ch of String(a * b)) await shown.click(`.key:text-is("${ch}")`);
  await shown.click('.key-ok');
  await shown.waitForSelector('.p-home-kind', { state: 'attached' });
  await shown.locator('[data-simple="false"]').evaluate((e) => e.click());
  if ((await state(shown)).settings.simpleHome !== false) fail('the parent can ask for every button');
  await shown.reload();
  await shown.locator('.btn-play').click({ force: true });
  await shown.waitForSelector('.home');
  if ((await doors(shown)).length < 5 || (await islands(shown)).length < 25) fail('every button and the whole map');
  step('doors and map grow with the child; the parent can show everything');
})();

const visits = [[1, 'L0', 'l0-farm'], [2, 'L0', 'l0-numbers'], [2, 'L1', 'l1-zoo'], [3, 'L1', 'l1-bugs']].map(async ([visit, level, unit], k) => {
  const page = await open(level, {
    vp: k % 2 ? { width: 740, height: 360 } : { width: 1280, height: 800 },
    state: { topics: { [unit]: { completed: visit - 1, lastDone: iso(-3) } }, today: { day: iso(), steps: [{ kind: 'hello', done: true }, { kind: 'lesson', id: unit, visit }, { kind: 'fun' }] } },
  });
  await page.locator('.home-today').click({ force: true });
  await page.waitForSelector('.today-go');
  await page.waitForTimeout(700);
  await page.locator('.today-go').click({ force: true });
  await page.waitForSelector('.lesson');
  const steps = (await page.locator('.progress-step').allTextContents()).join('');
  if (steps !== { 1: '👂🤸🥁🎁', 2: '📦🎯🤸🎁', 3: '🎤🎯🥁🎁' }[visit]) fail(`visit ${visit}: the steps are ${steps}`);
  const looked = await playLesson(page);
  const s = await state(page);
  if (s.topics[unit].completed !== visit) fail(`${unit}: visit ${visit} is counted once, got ${s.topics[unit].completed}`);
  if (!s.today.steps[1].done) fail('Today ticks the lesson');
  if (visit === 2 && (!looked || /wrong|try again/i.test((await spoken(page)).split('Peekaboo')[1].split(/play a game/i)[0]))) fail('another box only says its word');
  step(`${unit}: visit ${visit} (${steps}) to the end`);
});

const clever = (async () => {
  const two = { 'l2-animals': { completed: 1, lastDone: iso(-1) } };
  const page = await open('L2', { state: { topics: two, lab: { pattern: { right: 6, asked: 6, lv: 2, step: 0, up: 1 } } } });
  await page.locator('.dock-btn[aria-label="Brain Lab"]').click({ force: true });
  await page.locator('.lb-card[data-act="pattern"]').click();
  await playAct(page, { miss: false });
  const s = await state(page);
  if (s.lab.pattern.step !== 1) fail('two good plays: one step harder, got ' + JSON.stringify(s.lab.pattern));
  await page.locator('.lb-end-row .btn[aria-label="Play again"]').click();
  await page.waitForSelector('.lb-round');
  if (!(await page.locator('.lb-q').count())) fail('the question is still written at Starters');
  step('Brain Lab: two good plays and the next one is harder');
})();

await Promise.all([first, ...visits, clever]);
if (errors.length) fail('page errors: ' + errors.join('; '));
await browser.close();
console.log('ALL OK');
