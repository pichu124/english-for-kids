// Plays one round of the Brain Lab from what the page says the answer is (data-answer). Shared by lab.mjs and checks.
/** @returns what kind of round it was */
export async function solveRound(page, { miss = false } = {}) {
  const box = page.locator('.lb-round');
  const v = await box.getAttribute('data-v');
  const kind = await box.getAttribute('data-kind');
  await page.waitForTimeout(430); // a card that has just appeared does not take a tap yet
  const tap = (sel) => page.locator(sel).first().click();
  const ans = async () => (await box.getAttribute('data-answer')) ?? '';
  if (v === 'choice') {
    const a = await ans();
    if (miss && kind !== 'float') {
      const n = await page.evaluate(() => window.__spoken.length);
      await tap(`.lb-opt:not([data-id="${a}"])`);
      await page.waitForFunction((k) => window.__spoken.length > k, n);
    }
    await tap(`.lb-opt[data-id="${a}"]`);
  } else if (v === 'order') {
    for (const id of (await ans()).split(',')) {
      await tap(`.lb-opt[data-id="${id}"]`);
      await page.waitForTimeout(40);
    }
  } else if (v === 'sudoku') {
    while (await page.locator('.lb-sq.is-blank').count()) {
      await tap(`.lb-opt[data-id="${await ans()}"]`);
      await page.waitForTimeout(40);
    }
  } else if (v === 'path') {
    const way = (await ans()).split(',');
    if (kind === 'plan' && miss) {
      await tap(`.lb-arrow.is-${way[0]}`);
      await page.waitForTimeout(40);
      await tap('.lb-go');
      await page.waitForFunction(() => /Not there yet/.test(window.__spoken.join(' ')));
      await page.waitForTimeout(1100);
      await tap('.lb-undo');
    }
    for (const d of way) {
      await tap(`.lb-arrow.is-${d}`);
      await page.waitForTimeout(40);
    }
    if (kind === 'plan') await tap('.lb-go');
  } else if (v === 'share') {
    const n = await page.locator('.lb-plate').count();
    for (let left = Number(await box.getAttribute('data-left')); left > 0; left--) {
      await page.locator('.lb-plate').nth(left % n).click();
      await page.waitForTimeout(40);
    }
  } else if (v === 'shop') {
    let left = Number(await ans());
    const coins = (await page.locator('.lb-coinbtn').evaluateAll((els) => els.map((e) => Number(e.dataset.id)))).sort((a, b) => b - a);
    for (const c of coins)
      while (left >= c) {
        await tap(`.lb-coinbtn[data-id="${c}"]`);
        await page.waitForTimeout(40);
        left -= c;
      }
  } else if (v === 'hunt') {
    const n = await page.locator('.lb-found').count();
    for (let i = 0; i < n; i++) {
      await page.locator('.lb-foundbtn').click();
      await page.waitForTimeout(450);
    }
  }
  return `${v}:${kind}`;
}
/** Plays to the end; `seen` is called with each new round before it is played. */
export async function playAct(page, { miss = true, seen = async () => {}, talked = async () => {} } = {}) {
  const kinds = [];
  for (let i = 0; ; i++) {
    await page.waitForFunction((n) => document.querySelector(`.lb-round[data-i="${n}"]`) || document.querySelector('.lb-say, .lb-end'), i, { timeout: 15000 });
    if (await page.locator('.lb-end').count()) return kinds;
    if (await page.locator('.lb-say').count()) {
      await page.waitForSelector('.mic-btn');
      await talked(i);
      await page.locator('.mic-btn').click({ timeout: 4000 });
      await page.waitForSelector('.lb-say', { state: 'detached', timeout: 8000 });
      i--;
      continue;
    }
    await seen(i);
    kinds.push(await solveRound(page, { miss: miss && i === 0 }));
    await page.waitForFunction((n) => !document.querySelector(`.lb-round[data-i="${n}"]`), i, { timeout: 15000 });
  }
}
