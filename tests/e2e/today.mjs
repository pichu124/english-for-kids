/** "Today" guided path. node tests/e2e/today.mjs [baseUrl] [shotDir] */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = (process.argv[2] || 'http://localhost:4173/').replace(/\/$/, '');
const shots = process.argv[3];
const step = (m) => console.log('✓', m);
const fail = (m) => { throw new Error(m); };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(readFileSync(new URL('./fakes.js', import.meta.url), 'utf8'));
const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('efk.v1') || '{}'));

// A child who learned Animals before, with 3 words due for review.
await page.goto(base);
await page.evaluate(() => {
  const due = '2000-01-01';
  localStorage.setItem('efk.v1', JSON.stringify({
    childName: 'Shin', settings: { dailyLimitMin: 0, rate: 0.8 },
    topics: { animals: { completed: 1, lastDone: '2026-01-02' } }, words: {}, blocks: { inventory: {}, placed: [], totalEarned: 1 },
    days: {}, bonus: {}, review: { 'animals/dog': { box: 1, due }, 'animals/cat': { box: 1, due }, 'animals/fish': { box: 1, due } },
    chats: { animals: '2099-01-01' },
  }));
});
const home = async () => {
  await page.goto(base);
  await page.locator('.btn-play').click({ force: true });
  await page.waitForSelector('.home');
};
await home();
if (!(await page.locator('.home-today.is-fresh').count())) fail('home should show a glowing Today button');
await page.locator('.home-today').click({ force: true });
await page.waitForSelector('.today-card');
const kinds = await page.locator('.today-card[data-kind]').evaluateAll((els) => els.map((e) => e.dataset.kind));
if (kinds.join(',') !== 'hello,review,lesson,talk,fun') fail('plan should be hello → review → lesson → talk → fun, got ' + kinds.join(','));
if (!(await page.locator('.today-card.is-now[data-kind="hello"]').count())) fail('Hello! is first');
if (!(await page.locator('.today-card[data-kind="lesson"]').textContent()).includes('Animals · Read')) fail('lesson = Read & Write of Animals (heard, not yet read)');
if (shots) await page.screenshot({ path: `${shots}/today-plan.png` });
step('Today plan: Hello! → review (words due) → Read & Write of Animals (heard before) → sounds/talk → story or game → prize');

// helper: answer whatever the lesson asks until the Next button appears
const playUntilNext = async () => {
  for (let i = 0; i < 1500 && !(await page.locator('.today-next:visible').count()); i++) {
    if (await page.locator('.btn-did:not([hidden])').count()) await page.locator('.btn-did:not([hidden])').click({ force: true, timeout: 500 }).catch(() => {});
  else if (await page.locator('.btn-chant-done:not([hidden])').count()) await page.locator('.btn-chant-done').click({ force: true });
  else if (await page.locator('.btn-next:not([hidden])').count()) await page.locator('.btn-next:not([hidden])').click({ force: true });
    else if (await page.locator('.btn-mic.is-ready').count()) await page.locator('.btn-mic.is-ready').click({ force: true });
    else if (await page.locator('.play').count()) {
      const said = (await page.evaluate(() => window.__spoken.at(-1) || '')).toLowerCase();
      const cards = page.locator('.word-card-play:not(.is-faded):not(.is-right)');
      for (let k = 0; k < (await cards.count()); k++) {
        const label = ((await cards.nth(k).getAttribute('aria-label', { timeout: 500 }).catch(() => '')) || '').toLowerCase();
        if (label && said.includes(label)) { await cards.nth(k).click({ force: true, timeout: 500 }).catch(() => {}); break; }
      }
    } else if (await page.locator('.story-next').count()) await page.locator('.story-next').click({ force: true });
    else if (await page.locator('.story-quiz').count()) {
      const said = (await page.evaluate(() => window.__spoken.at(-1) || '')).toLowerCase();
      for (const c of await page.locator('.story-quiz .word-card-play:not(.is-right)').all()) {
        const l = ((await c.getAttribute('aria-label').catch(() => '')) || '').toLowerCase();
        if (l && said.includes(l.split(' ')[0])) { await c.click({ force: true }).catch(() => {}); break; }
      }
      // fallback: try each card (wrong ones just wiggle)
      for (const c of await page.locator('.story-quiz .word-card-play:not(.is-right):not(.is-faded)').all()) await c.click({ force: true, timeout: 300 }).catch(() => {});
    } else if (await page.locator('.mem-card').count()) {
      const ids = await page.locator('.mem-card').evaluateAll((els) => els.map((e) => (e.classList.contains('is-done') ? null : e.dataset.id)));
      const i0 = ids.findIndex((x) => x);
      if (i0 >= 0) {
        const j = ids.findIndex((x, k) => k !== i0 && x === ids[i0]);
        await page.locator('.mem-card').nth(i0).click({ force: true });
        await page.locator('.mem-card').nth(j).click({ force: true });
        await page.waitForTimeout(500);
      }
    } else if (await page.locator('.kid').count()) {
      const m = (await page.evaluate(() => window.__spoken.at(-1) || '')).match(/(?:find|where is) (\w+)[.?]/i);
      if (m) await page.locator(`.kid:not(.is-named)[data-name="${m[1]}"]`).click({ force: true, timeout: 500 }).catch(() => {});
    } else if (await page.locator('.paint-tile').count()) {
      const said = await page.evaluate(() => window.__spoken.at(-1) || '');
      const m = said.match(/colour the (.+) (\w+)!$/i);
      if (m) {
        await page.locator(`.crayon[data-colour="${m[2]}"]`).click({ force: true, timeout: 500 }).catch(() => {});
        await page.locator(`.paint-tile:not(.is-painted)[aria-label="${m[1]}" i]`).first().click({ force: true, timeout: 500 }).catch(() => {});
      }
    } else if (await page.locator('.ph-meet').count()) await page.locator('.ph-next').click({ force: true });
    else if (await page.locator('.ph-find[data-answer]').count()) {
      const a = await page.locator('.ph-find').getAttribute('data-answer');
      await page.locator(`.ph-find .ph-tile[data-sound="${a}"]`).click({ force: true, timeout: 500 }).catch(() => {});
    } else if (await page.locator('.ph-blend[data-answer]').count()) {
      const a = await page.locator('.ph-blend').getAttribute('data-answer');
      await page.locator(`.ph-pic[data-word="${a}"]`).click({ force: true, timeout: 500 }).catch(() => {});
    } else if (await page.locator('.ph-build[data-parts]').count()) {
      for (const p of (await page.locator('.ph-build').getAttribute('data-parts')).split(',')) await page.locator(`.ph-build .ph-tile[data-sound="${p}"]:not(.is-used)`).first().click({ force: true, timeout: 500 }).catch(() => {});
    } else if (await page.locator('.ph-read').count()) {
      if (await page.locator('.ph-read .mic-btn').count()) { await page.locator('.ph-read .mic-btn').click({ force: true }); await page.waitForTimeout(400); }
      await page.locator('.ph-next').click({ force: true, timeout: 500 }).catch(() => {});
    } else if (await page.locator('.talk .mic-btn').count()) {
      await page.locator('.talk .mic-btn').click({ force: true, timeout: 500 }).catch(() => {});
      await page.waitForTimeout(300);
    } else if (await page.locator('.tell-chips .talk-chip:not(.is-faded)').count()) {
      await page.locator('.tell-chips .talk-chip:not(.is-faded)').first().click({ force: true, timeout: 500 }).catch(() => {});
    } else if (await page.locator('.balloon').count()) {
      const said = (await page.evaluate(() => window.__spoken.at(-1) || '')).toLowerCase();
      const m = said.match(/pop the (.+)!$/);
      if (m) await page.locator(`.balloon:not(.is-popped)[aria-label="${m[1]}" i]`).first().click({ force: true, timeout: 500 }).catch(() => {});
    }
    await page.waitForTimeout(90);
  }
  if (!(await page.locator('.today-next:visible').count())) fail('activity from Today should end with ▶ Next');
};

// 0) Hello! (day, weather, how are you)
await page.waitForTimeout(650); // Go ignores a double tap carried over from the screen before
await page.locator('.today-go').click({ force: true });
await page.waitForSelector('.circle');
for (let i = 0; i < 400 && !(await page.locator('.today-next:visible').count()); i++) {
  if (await page.locator('.cc-day.is-hint:not(.is-right)').count()) await page.locator('.cc-day.is-hint').click({ force: true, timeout: 500 }).catch(() => {});
  else if (await page.locator('.chat-yes:not(.is-right):not(.is-faded)').count()) await page.locator('.chat-yes').click({ force: true, timeout: 500 }).catch(() => {});
  else if (await page.locator('.cc-opt:not(.is-faded):not(.is-right)').count() === 4) await page.locator('.cc-opt').first().click({ force: true, timeout: 500 }).catch(() => {});
  await page.waitForTimeout(150);
}
await page.locator('.today-next').click({ force: true });
await page.waitForSelector('.today-card[data-kind="hello"].is-done');
step('Hello! → ▶ Next → back to the plan with ✓');

// 1) review
await page.waitForTimeout(650); // Go ignores a double tap carried over from the screen before
await page.locator('.today-go').click({ force: true });
await page.waitForSelector('.lesson');
await playUntilNext();
if (await page.locator('.reward-actions .btn-good[aria-label="Home"]').count()) fail('from Today: Next instead of Home');
await page.locator('.today-next').click({ force: true });
await page.waitForSelector('.today-card[data-kind="review"].is-done');
step('review done → ▶ Next → back to the plan with ✓');

// 2) lesson (Animals part 2)
await page.waitForTimeout(650); // Go ignores a double tap carried over from the screen before
await page.locator('.today-go').click({ force: true });
await page.waitForSelector('.lesson');
await playUntilNext();
if (shots) await page.screenshot({ path: `${shots}/today-next.png` });
await page.locator('.today-next').click({ force: true });
await page.waitForSelector('.today-card[data-kind="lesson"].is-done');
let s = await state();
if (s.topics.animals?.readDone !== 1) fail('the Read & Write part counts');
step('Read & Write of Animals done → block etc. as usual, then ▶ Next');

// 3) speaking moment: a Starters child gets the next phonics set
if (!(await page.locator('.today-card[data-kind="talk"]').textContent()).includes('Sounds 1')) fail('Today suggests the next phonics set (Sounds 1)');
await page.waitForTimeout(650); // Go ignores a double tap carried over from the screen before
await page.locator('.today-go').click({ force: true });
await page.waitForSelector('.phonics');
await playUntilNext();
await page.locator('.today-next').click({ force: true });
await page.waitForSelector('.today-card[data-kind="talk"].is-done');
if ((await state()).phonics?.p1 !== 1) fail('the phonics set from Today counts');
step('speaking moment: Sounds 1 (phonics) → ▶ Next');

// 3) fun: the Animals story is open and unread → story
const funLabel = await page.locator('.today-card[data-kind="fun"]').textContent();
await page.waitForTimeout(650); // Go ignores a double tap carried over from the screen before
await page.locator('.today-go').click({ force: true });
await page.waitForFunction(() => document.querySelector('.story, .games, .game'));
const isStory = await page.locator('.story').count();
await playUntilNext();
await page.locator('.today-next').click({ force: true });
await page.waitForSelector('.today-prize.is-done');
s = await state();
if (!s.today?.finished || s.todayDays !== 1) fail('all done → day finished, counted once');
await page.waitForFunction(() => window.__spoken.some((t) => t.startsWith('Hooray! You did everything today!')), null, { timeout: 5000 }).catch(() => fail('Bix celebrates the day'));
if (shots) await page.screenshot({ path: `${shots}/today-done.png` });
step(`fun step (${isStory ? 'story' : 'game'}${funLabel ? '' : ''}) → prize 🌟, day counted (todayDays = 1)`);

// Home: Today shows done; reopening does not count again.
await home();
if (await page.locator('.home-today.is-fresh').count()) fail('done today → no glow');
if (!(await page.locator('.home-today').textContent()).includes('🌟')) fail('done today → 🌟 on the button');
await page.locator('.home-today').click({ force: true });
await page.waitForSelector('.today-prize.is-done');
s = await state();
if (s.todayDays !== 1) fail('reopening must not count the day twice');
step('home: 🌟 Today when done; reopening does not count twice');

// Leaving mid-activity: from the map a lesson ends with the usual buttons (no Next).
await home();
await page.locator('.island[aria-label="Food"]').click({ force: true });
await page.waitForSelector('.lesson');
for (let i = 0; i < 1500 && !(await page.locator('.reward-actions:not([hidden])').count()); i++) {
  if (await page.locator('.btn-did:not([hidden])').count()) await page.locator('.btn-did:not([hidden])').click({ force: true, timeout: 500 }).catch(() => {});
  else if (await page.locator('.btn-chant-done:not([hidden])').count()) await page.locator('.btn-chant-done').click({ force: true });
  else if (await page.locator('.btn-next:not([hidden])').count()) await page.locator('.btn-next:not([hidden])').click({ force: true });
  else if (await page.locator('.btn-mic.is-ready').count()) await page.locator('.btn-mic.is-ready').click({ force: true });
  else if (await page.locator('.play').count()) {
    const said = (await page.evaluate(() => window.__spoken.at(-1) || '')).toLowerCase();
    const cards = page.locator('.word-card-play:not(.is-faded):not(.is-right)');
    for (let k = 0; k < (await cards.count()); k++) {
      const label = ((await cards.nth(k).getAttribute('aria-label', { timeout: 500 }).catch(() => '')) || '').toLowerCase();
      if (label && said.includes(label)) { await cards.nth(k).click({ force: true, timeout: 500 }).catch(() => {}); break; }
    }
  }
  await page.waitForTimeout(90);
}
if (await page.locator('.today-next:visible').count()) fail('a lesson opened from the map has no Next');
step('lessons opened from the map keep their usual World/Home buttons');

if (errors.length) fail('page errors: ' + errors.join(' | '));
await browser.close();
console.log('today e2e ok');
