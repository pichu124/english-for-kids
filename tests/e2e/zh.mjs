/** The Chinese app under /zh/: a whole lesson, sounds, tone lab, reviews, offline, and no mixing with Bix English. */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = (process.argv[2] ?? 'http://localhost:4173/').replace(/\/$/, '') + '/zh/';
const root = base.replace(/zh\/$/, '');
const ok = (c, m) => { if (!c) throw new Error('FAILED: ' + m); console.log('ok', m); };
const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });

const FAKES = `(() => {
  window.__voice = 'match';
  const play = HTMLMediaElement.prototype.play;
  window.__played = [];
  HTMLMediaElement.prototype.play = function () { window.__played.push(this.src); setTimeout(() => this.onended && this.onended(), 15); return Promise.resolve(); };
  class Rec {
    start() {
      const f = (n, a) => this[n] && this[n](a);
      window.__lang = this.lang;
      setTimeout(() => {
        f('onstart'); f('onaudiostart');
        if (window.__voice === 'denied') { f('onerror', { error: 'not-allowed' }); return f('onend'); }
        const said = window.__voice === 'match' ? document.querySelector('[data-say]').dataset.say : window.__voice;
        const a = [{ transcript: said }]; a.isFinal = true;
        f('onspeechstart'); f('onresult', { resultIndex: 0, results: [a] }); setTimeout(() => f('onend'), 20);
      }, 40);
    }
    stop() { setTimeout(() => this.onend && this.onend(), 5); }
    abort() { this.onend && this.onend(); }
  }
  window.SpeechRecognition = window.webkitSpeechRecognition = Rec;
})();`;
const open = async (opts = {}, fakes = true) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'], serviceWorkers: 'block', ...opts });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') p.errors.push(m.text()); });
  if (fakes) await p.addInitScript(FAKES);
  return p;
};
const go = async (p, h) => { await p.goto('about:blank'); await p.goto(base + h); };
/** Answer every question on screen; `wrongFirst` misses the first one. */
const answer = async (p, until, wrongFirst = false) => {
  for (let i = 0; i < 40; i++) {
    await p.locator(`.opt:enabled, .bank .piece, ${until}`).first().waitFor();
    if (await p.locator(until).count()) return i;
    if (await p.locator('.bank .piece').count()) {
      const mean = await p.locator('.quiz .mean').innerText();
      const parts = await p.evaluate((m) => window.__orders[m], mean);
      for (const x of parts) await p.locator(`.bank .piece[data-p="${x}"]`).first().click();
    } else await p.locator(wrongFirst && i === 0 ? '.opt:not([data-ok])' : '.opt[data-ok]').first().click();
    await p.locator('.foot .btn.main').click();
  }
  throw new Error('questions never end');
};
import { readdirSync, readFileSync } from 'node:fs';
const lessons = readdirSync('zh/content/lessons').sort().map((f) => JSON.parse(readFileSync('zh/content/lessons/' + f, 'utf8')));
const orders = Object.fromEntries(lessons.flatMap((l) => l.order.map((o) => [o.vi, o.parts])));
const withOrders = (p) => p.addInitScript((o) => { window.__orders = o; }, orders);

// every lesson from start to finish
// (node zh.mjs <url> 1/3 runs a third of the lessons; the checks after them go with the first third)
const [part, parts] = (process.argv[3] ?? '1/1').split('/').map(Number);
const queue = lessons.filter((_, i) => i % parts === part - 1);
const one = async (l) => {
  const p = await open();
  await withOrders(p);
  await go(p, `#/bai/${l.id}`);
  await p.click('text=Học từ mới');
  for (let i = 0; i < 60 && !(await p.locator('text=/Thử [0-9] câu/').count()); i++) await p.locator('.foot .main').click();
  await p.click('text=/Thử [0-9] câu/');
  await answer(p, '.stepname:has-text("Luyện tập")', true);
  await answer(p, '.stepname:has-text("Nói")', true);
  for (let i = 0; i < l.speak.length; i++) {
    await p.click('.mic');
    await p.locator('text=Máy nghe đủ cả câu.').waitFor();
    if (i === 0) ok((await p.evaluate(() => window.__lang)) === 'zh-CN' && (await p.locator('.speak .ch:not(.ok)').count()) === 0, `bài ${l.id}: nói được nhận ra`);
    await p.locator('.foot .btn').click();
  }
  for (let i = 0; i < l.write.length; i++) { await p.locator('.pad svg path').first().waitFor({ state: 'attached' }); await p.locator('.foot .btn').last().click(); }
  await p.locator(`h1:has-text("Xong bài ${l.id}")`).waitFor();
  const s = await p.evaluate(() => JSON.parse(localStorage.getItem('tiengtrung.v1')));
  ok(s.done[`bai-${l.id}`] === 1 && Object.keys(s.cards).length === l.words.length, `bài ${l.id}: học hết và lưu ${l.words.length} từ`);
  const played = await p.evaluate(() => window.__played);
  ok(played.length > 10 && played.every((u) => /\/zh\/audio\/[0-9a-f]{12}\.mp3\?v=[0-9a-f]{6}$/.test(u)), `bài ${l.id}: câu nào cũng có bản thu`);
  ok(!p.errors.length, `bài ${l.id}: không lỗi ${p.errors}`);
  await p.context().close();
};
await Promise.all([1, 2, 3].map(async () => { for (let l; (l = queue.shift()); ) await one(l); }));

// readings, role plays (first a wrong pick, then the right one) and typing
const more = (n) => JSON.parse(readFileSync(`zh/content/more/${n}.json`, 'utf8')).filter((_, i) => i % parts === part - 1);
const doneOf = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('tiengtrung.v1')).done);
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
{
  const p = await open({ viewport: { width: 320, height: 568 } });
  for (const r of more('doc')) {
    await go(p, `#/doc/${r.id}`);
    await p.locator('.peek').first().click();
    if (!(await p.locator('.reading .show .vi').first().isVisible()) || (await wide(p)) > 0) throw new Error(`đọc ${r.id}: không hiện nghĩa hoặc tràn ngang`);
    await p.click('text=Trả lời câu hỏi');
    await answer(p, 'h1:has-text("Hiểu đúng")', true);
    ok((await p.locator('h1').innerText()) === `Hiểu đúng ${r.quiz.length - 1}/${r.quiz.length} câu` && (await doneOf(p))[r.id] === 1, `đọc ${r.id}: làm hết câu hỏi`);
  }
  for (const s of more('noi')) {
    await go(p, `#/noi/${s.id}`);
    await p.click('text=Bắt đầu');
    const mine = s.turns.filter((t) => t.say).length;
    for (let i = 0; i < mine; i++) {
      await p.locator('.desk .opt').first().waitFor();
      if (!i) { await p.locator('.opt:not([data-ok])').first().click(); if (!(await p.locator('.desk .labmsg').innerText())) throw new Error('không giải thích'); }
      await p.locator('.opt[data-ok]').click();
      if (!i) { await p.click('.mic'); await p.locator('text=Máy nghe đủ cả câu.').waitFor(); }
      if ((await wide(p)) > 0) throw new Error(`tình huống ${s.id}: tràn ngang`);
      await p.locator('.desk .foot .btn').click();
    }
    await p.locator(`text=Chọn hợp ngay lần đầu ${mine - 1}/${mine} câu.`).waitFor();
    ok((await p.locator('.dialogue .line').count()) === s.turns.length && (await doneOf(p))[s.id] === 1, `tình huống ${s.id}: đi hết ${s.turns.length} lượt`);
  }
  for (const t of more('nghe')) {
    await go(p, `#/nghe/${t.id}`);
    if (await p.locator(`text=${t.lines[0].zh}`).count()) throw new Error('lộ lời thoại trước khi nghe');
    await p.click('.talk');
    await p.locator('.talk:not(.live):has-text("Nghe lại")').waitFor();
    if ((await p.evaluate(() => new Set(window.__played).size)) < t.lines.length) throw new Error(`nghe ${t.id}: không phát hết`);
    await p.click('.foot .main');
    await answer(p, 'h1:has-text("Hiểu đúng")', true);
    if ((await wide(p)) > 0) throw new Error(`nghe ${t.id}: tràn ngang`);
    ok((await p.locator('.dialogue .line').count()) === t.lines.length && (await doneOf(p))[t.id] === 1, `nghe ${t.id}: nghe hết, trả lời, rồi mới thấy lời`);
  }
  {
    // the mock test of level `part`: all right but the last, which stays empty; then one that runs out of time
    await withOrders(p);
    await go(p, `#/thi/${part}`);
    const n = +(await p.locator('.steph p').innerText()).match(/\d+/)[0];
    await p.click('text=Bắt đầu tính giờ');
    for (let i = 0; i < n; i++) {
      await p.locator(`text=câu ${i + 1}/${n}`).waitFor();
      if ((await wide(p)) > 0) throw new Error(`thi HSK ${part} câu ${i + 1}: tràn ngang`);
      if (i === n - 1) { await p.click('text=Nộp bài'); await p.locator('text=Còn 1 câu bỏ trống').waitFor(); }
      else if (await p.locator('.bank').count()) for (const x of await p.evaluate((m) => window.__orders[m], await p.locator('.mean').innerText())) await p.locator(`.bank .piece[data-p="${x}"]`).first().click();
      else await p.locator('.opt[data-ok]').click();
      if (i === 1) { await p.click('text=Câu trước'); await p.locator('.opt[data-ok][aria-pressed="true"]').waitFor(); await p.locator('.foot .main').click(); await p.locator('.opt[data-ok][aria-pressed="true"]').waitFor(); }
      await p.locator('.foot .main').click();
    }
    await p.locator('h1:has-text("/100 điểm")').waitFor();
    ok((await p.locator('.wrongs > li').count()) === 1 && (await doneOf(p))[`thi-${part}`] === 92, `thi thử HSK ${part}: ${n} câu, sai đúng câu bỏ trống, 92 điểm`);
    if (part === 1) {
      const t = await open();
      await t.clock.install();
      await go(t, '#/thi/1');
      await t.click('text=Bắt đầu tính giờ');
      await t.locator('.opt').first().waitFor();
      await t.clock.runFor(13 * 60000);
      await t.locator('text=Hết giờ.').waitFor();
      ok((await doneOf(t))['thi-1'] === 0 && !t.errors.length, 'thi thử: hết giờ thì tự nộp');
      await t.context().close();
    }
  }
  const played = await p.evaluate(() => window.__played);
  ok(played.length > 3 && played.every((u) => /mp3\?v=/.test(u)) && !p.errors.length, `đọc và tình huống: đều có bản thu, không lỗi ${p.errors}`);
  if (part === 1) {
    await go(p, '#/go');
    const all = Object.fromEntries(lessons.filter((l) => +l.id <= 2).flatMap((l) => l.words.map((w) => [w.vi, w])));
    const code = (s) => s.normalize('NFD').replace(/u\u0308/g, 'v').replace(/[\u0300-\u036f ]/g, '');
    for (let i = 0; i < 10; i++) {
      const w = all[await p.locator('.prompt .mean').innerText()];
      if (i % 2) await p.keyboard.type(code(w.py)); else for (const c of code(w.py)) await p.click(`[data-k="${c}"]`);
      if (!i) { await p.keyboard.press('Backspace'); await p.keyboard.type(code(w.py).slice(-1)); }
      await p.click(`.cand[data-zh="${w.zh}"]`);
      await p.locator('.foot .main').click();
    }
    await p.locator('text=Gõ được ngay 10/10 từ').waitFor();
    ok((await doneOf(p)).go === 1 && !p.errors.length, 'gõ pinyin: phím trên màn hình và bàn phím thật, 10 từ');
    await go(p, '');
    await p.click('text=Luyện thêm');
    await p.click('text=Tình huống >> nth=0');
    await p.locator('h1:has-text("Tình huống")').waitFor();
    ok((await p.locator('.covers .cover').count()) === 10, 'trang đầu: vào được danh sách tình huống');
  }
  await p.context().close();
}
// found by the seven reviewers: nothing of a review is lost, no blank page, no hidden button
if (part === 2 || parts === 1) {
  const p = await open();
  const old = { box: 4, due: '2020-01-01' };
  await p.addInitScript((o) => { if (location.protocol !== 'about:' && !localStorage.getItem('tiengtrung.v1')) localStorage.setItem('tiengtrung.v1', JSON.stringify({ done: { 'bai-1': 1 }, cards: { 呢: o, 吗: o, 你: o, 好: o } })); }, old);
  const st = () => p.evaluate(() => JSON.parse(localStorage.getItem('tiengtrung.v1')));
  await go(p, '#/on');
  await p.locator('.opt[data-ok]').click();
  ok(Object.values((await st()).cards).filter((c) => c.box === 5).length === 1, 'ôn: từ thanh nhẹ không làm trắng trang, trả lời câu nào lưu ngay câu đó');
  const q = await p.context().newPage();
  await q.goto(p.url().split('#')[0] + '#/cai-dat');
  await p.locator('.foot .btn.main').click();
  await p.locator('.opt[data-ok]:enabled').click();
  await q.locator('text=Có phần viết chữ').click();
  const s = await st();
  ok(Object.values(s.cards).filter((c) => c.box === 5).length === 2 && s.settings.write === false, 'hai cửa sổ cùng mở: không ghi đè tiến độ của nhau');
  await q.close();
  await go(p, '#/bai/2');
  ok(await p.locator('.seg').last().isDisabled(), 'chạm nhầm vạch cuối không làm bài thành đã học');
  await p.locator('.seg').nth(3).click();
  await go(p, '');
  await p.click('text=Học tiếp bài 2');
  await p.waitForTimeout(300);
  ok((await st()).at.step === 'Ngữ pháp', 'bài bỏ dở: trang đầu mời học tiếp đúng bước');
  for (const [w, hh] of [[390, 844], [320, 568], [844, 390]]) {
    await p.setViewportSize({ width: w, height: hh });
    await go(p, '#/am/s1');
    await p.locator('.quizbox .btn.main').click();
    await p.locator('.quizbox .opt[data-ok]').click();
    await p.waitForTimeout(500);
    const hit = await p.evaluate(() => { const b = document.querySelector('.quizbox .foot .btn'), r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; });
    if (!hit) throw new Error(`nút Tiếp bị che ở ${w}`);
  }
  ok(!p.errors.length, `phát âm: nút Tiếp của phần thử tai không bị che ở ba cỡ màn hình ${p.errors}`);
  await p.context().close();
}

if (part > 1) { await browser.close(); console.log('ALL OK'); process.exit(); }

// speaking: partial, refused; word order: a wrong try, a second accepted order
{
  const p = await open();
  await withOrders(p);
  await go(p, '#/bai/2');
  await p.locator('.seg').nth(4).click();
  await p.evaluate(() => { window.__voice = '我是中国人'; });
  await p.click('.mic');
  await p.locator('text=Máy nghe: 我是中国人').waitFor();
  ok((await p.locator('.speak .ch.ok').count()) === 3, 'nói sai chữ: chỉ đánh dấu chữ nghe được');
  await p.evaluate(() => { window.__voice = 'denied'; });
  await p.click('.mic');
  await p.locator('text=Micro đang bị chặn').waitFor();
  ok(true, 'micro bị chặn: có hướng dẫn');
  await p.locator('.seg').nth(5).click();
  await p.locator('.pad svg').waitFor();
  // write 人 with two strokes
  const b = await p.locator('.pad svg').boundingBox();
  const draw = async (pts) => { await p.mouse.move(b.x + pts[0][0] * b.width, b.y + pts[0][1] * b.height); await p.mouse.down(); for (const [x, y] of pts) await p.mouse.move(b.x + x * b.width, b.y + y * b.height, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(250); };
  await draw([[0.49, 0.13], [0.46, 0.45], [0.3, 0.72], [0.1, 0.88]]);
  await p.locator('text=Còn 1 nét').waitFor();
  await draw([[0.48, 0.45], [0.62, 0.68], [0.9, 0.87]]);
  await p.locator('text=/^Xong/').waitFor();
  ok(true, 'viết chữ 人 đúng nét được nhận');
  await p.context().close();

  const q = await open();
  await withOrders(q);
  await go(q, '#/bai/4');
  await q.locator('.seg').nth(3).click();
  for (let i = 0; i < 12 && !(await q.locator('.bank').count()); i++) { await q.locator('.opt[data-ok]').click(); await q.locator('.foot .main').click(); }
  for (const x of ['学校', '去', '我', '明天']) await q.locator(`.bank .piece[data-p="${x}"]`).click();
  await q.locator('text=Chưa đúng thứ tự').waitFor();
  for (let i = 0; i < 4; i++) await q.locator('.slots .piece').first().click();
  for (const x of ['明天', '我', '去', '学校']) await q.locator(`.bank .piece[data-p="${x}"]`).click();
  await q.locator('text=Đúng rồi.').waitFor();
  ok(true, 'xếp câu: báo sai rồi cho xếp lại, nhận cả 明天我去学校');
  await q.context().close();
}

// sounds: every page, its quizzes, and the tone lab with a real recording and real decoding
await Promise.all(['s1', 's2', 's3', 's4', 's5'].map(async (id) => {
  const p = await open();
  await go(p, `#/am/${id}`);
  const n = await p.locator('.quizbox').count();
  for (let i = 0; i < n; i++) {
    const box = p.locator('.quizbox').nth(i);
    await box.locator('.btn').click();
    for (let k = 0; k < 30 && !(await box.locator('text=Đúng ngay lần đầu').count()); k++) { await box.locator(k ? '.opt[data-ok]' : '.opt:not([data-ok])').first().click(); await box.locator('.foot .main').click(); }
    ok(/(\d+)\/(\d+)/.test(await box.innerText()), `phát âm ${id}: phần thử tai chạy hết`);
  }
  if (await p.locator('.lab').count()) {
    await p.waitForFunction(() => (document.querySelector('.chart .mod').getAttribute('d') ?? '').length > 100);
    await p.click('.rec');
    await p.locator('text=Đang thu').waitFor();
    await p.waitForTimeout(700);
    await p.click('.rec');
    await p.locator('text=Nghe lại tôi').waitFor();
    ok(true, `phát âm ${id}: thu, vẽ đường và nghe lại`);
  }
  await p.locator('.page > .foot .btn').last().click();
  ok(await p.evaluate((k) => !!JSON.parse(localStorage.getItem('tiengtrung.v1')).done[k], `am-${id}`), `phát âm ${id}: đánh dấu đã học`);
  ok(!p.errors.length, `phát âm ${id}: không lỗi ${p.errors}`);
  await p.context().close();
}));

// reviews: right → later, wrong → tomorrow; settings; layouts
{
  const p = await open();
  await p.addInitScript(() => { if (!localStorage.getItem('tiengtrung.v1')) localStorage.setItem('tiengtrung.v1', JSON.stringify({ cards: { 你: { box: 1, due: '2020-01-01' }, 好: { box: 2, due: '2020-01-01' }, 是: { box: 4, due: '2020-01-02' }, 钱: { box: 3, due: '2020-01-02' } } })); });
  await go(p, '');
  await p.click('text=Ôn 4 từ đến hạn');
  await answer(p, 'h1:has-text("Nhớ ngay")', true);
  const c = await p.evaluate(() => JSON.parse(localStorage.getItem('tiengtrung.v1')).cards);
  ok(c['你'].box === 1 && c['好'].box === 3 && c['是'].box === 5 && c['钱'].box === 4, 'ôn: sai về đầu, đúng giãn ra');
  await go(p, '#/on');
  await p.locator('text=Hôm nay không có từ nào đến hạn').waitFor();
  await go(p, '#/cai-dat');
  await p.locator('text=Có phần viết chữ').click();
  await go(p, '#/bai/1');
  ok((await p.locator('.seg').count()) === 6, 'tắt phần viết thì bài còn 6 bước');
  for (const w of [320, 390, 768]) {
    await p.setViewportSize({ width: w, height: w === 320 ? 568 : 844 });
    for (const h of ['', '#/am/s1', '#/am/s3', '#/am/s5', '#/bai/1', '#/tu', '#/nghe', '#/thi', '#/trinh-do', '#/cai-dat', '#/ranh', '#/quen']) {
      await go(p, h);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (over > 0) throw new Error(`tràn ngang ${over}px ở ${w} ${h}`);
    }
    for (const id of [5, 31]) {
    await go(p, `#/bai/${id}`);
    for (let i = 0; i < 5; i++) { await p.locator('.seg').nth(i).click(); const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) throw new Error(`tràn ngang ${over}px ở ${w}, bài ${id} bước ${i + 1}`); }
    }
  }
  ok(true, 'không màn hình nào tràn ngang ở 320, 390, 768');
  await p.context().close();
}

// hands-free listening, forgotten words, theme, moving to another device
if (part === 1) {
  const p = await open({ acceptDownloads: true });
  await p.addInitScript(() => { if (location.protocol !== 'about:' && !localStorage.getItem('tiengtrung.v1')) localStorage.setItem('tiengtrung.v1', JSON.stringify({ done: { 'bai-1': 1, 'bai-2': 1 }, cards: { 你: { box: 2, due: '2099-01-01' }, 是: { box: 2, due: '2099-01-01' } }, slips: { 你: 4, 是: 3 } })); });
  const st = () => p.evaluate(() => JSON.parse(localStorage.getItem('tiengtrung.v1')));
  await go(p, '');
  await p.click('text=Nghe rảnh tay');
  for (const m of ['Từ và câu', 'Hội thoại', 'Truyện']) {
    await p.getByRole('radio', { name: m }).check();
    const was = await p.locator('.playing').innerText();
    if (await p.locator('.round[aria-label="Phát"]').count()) await p.click('.round');
    await p.waitForFunction((t) => document.querySelector('.playing').innerText !== t, was);
    if (!(await p.evaluate(() => window.__played.length))) throw new Error('không phát: ' + m);
  }
  await p.click('.round');
  const n = await p.evaluate(() => window.__played.length);
  await p.waitForTimeout(1500);
  ok((await p.evaluate(() => window.__played.length)) === n, 'nghe rảnh tay: ba kiểu tự chạy sang câu sau, bấm dừng là dừng');
  await p.click('.round');
  await p.click('.top .ibtn');
  await p.locator('.home').waitFor();
  const k = await p.evaluate(() => window.__played.length);
  await p.waitForTimeout(1500);
  ok((await p.evaluate(() => window.__played.length)) === k, 'nghe rảnh tay: rời trang thì im');
  await p.click('text=Từ hay quên');
  await p.click('text=Luyện 2 từ');
  await answer(p, 'h1:has-text("Đúng ngay 6/6")');
  ok((await st()).slips['是'] === 2 && (await st()).slips['你'] === 3 && (await st()).cards['你'].due === '2099-01-01', 'từ hay quên: luyện đúng thì bớt dần, lịch ôn giữ nguyên');
  await go(p, '#/cai-dat');
  await p.getByRole('radio', { name: 'Tối' }).check();
  await go(p, '');
  ok((await p.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)) === 'rgb(20, 25, 37)', 'màu nền tối được nhớ');
  await go(p, '#/cai-dat');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('text=Lưu ra tệp')]);
  const file = await dl.path(), q = await open();
  await go(q, '#/cai-dat');
  await q.setInputFiles('input[type=file]', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"bix-english"}') });
  await q.locator('text=không phải tệp tiến độ').waitFor();
  await q.setInputFiles('input[type=file]', file);
  await q.locator('text=Giờ có 2 bài đã học, 2 từ').waitFor();
  ok(/^tieng-trung-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()) && !p.errors.length && !q.errors.length, `chuyển máy: lưu ra tệp, mở ở máy khác, tệp lạ bị từ chối ${p.errors}${q.errors}`);
  await p.context().close();
  await q.context().close();
}

// dictionary, and the placement test
{
  const p = await open();
  await go(p, '');
  await p.click('.links >> text=Sổ từ');
  await p.fill('.search', 'benh vien');
  await p.locator('.wordlist li:has-text("bệnh viện")').first().waitFor();
  await p.locator('.wordlist .more').first().click();
  await p.locator('.detail .card').waitFor();
  ok((await p.locator('.examples li').count()) > 1, 'tra từ: gõ không dấu vẫn ra, có thẻ từ và câu ví dụ');
  await p.fill('.search', 'zzz');
  await p.locator('text=Không có trong sổ').waitFor();
  await p.fill('.search', '');
  await p.locator('.fold summary').nth(21).click();
  await p.locator('.fold[open] .wordlist li').first().waitFor();
  ok((await p.locator('.fold[open] .wordlist li').count()) > 10, 'sổ từ: mở từng bài');
  await go(p, '');
  await p.click('text=Kiểm tra trình độ >> nth=0');
  await p.click('.foot .main');
  // two groups known, the third not
  for (let i = 0; i < 12; i++) { await p.locator(i < 8 ? '.opt[data-ok]' : 'text=Tôi không biết').click(); await p.locator('.foot .main').click(); }
  await p.locator('h1:has-text("Bạn vào được bài 10")').waitFor();
  await p.click('text=Đánh dấu bài 1 đến 9');
  await p.waitForFunction(() => location.hash === '#/bai/10');
  const s = await p.evaluate(() => JSON.parse(localStorage.getItem('tiengtrung.v1')));
  ok(s.done['bai-9'] === 1 && !s.done['bai-10'] && Object.values(s.cards).every((c) => c.box === 4), 'trình độ: xếp vào bài 10, đánh dấu bài 1 đến 9');
  await go(p, '#/trinh-do');
  await p.click('.foot .main');
  for (let i = 0; i < 4; i++) { await p.locator('text=Tôi không biết').click(); await p.locator('.foot .main').click(); }
  await p.locator('h1:has-text("Bắt đầu từ bài 1")').waitFor();
  ok(!p.errors.length, `trình độ: người mới vào bài 1, không lỗi ${p.errors}`);
  await p.context().close();
}

// both apps on one address: each has its own worker and data, both open offline
{
  const p = await open({ serviceWorkers: 'allow' }, false);
  const other = [];
  p.on('request', (r) => { if (!r.url().startsWith(root)) other.push(r.url()); });
  await p.goto(root);
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => 0));
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
  await p.goto(base);
  ok((await p.title()) === 'Tiếng Trung mỗi ngày', 'service worker của Bix không chặn /zh/');
  await p.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.endsWith('/zh/sw.js'), null, { timeout: 20000 });
  await go(p, '#/bai/2');
  await p.waitForFunction(async () => (await (await caches.open('tiengtrung-audio')).keys()).length > 30, null, { timeout: 20000 });
  await go(p, '#/cai-dat');
  await p.click('text=Tải hết giọng đọc về máy');
  await p.locator('text=Đã có đủ giọng đọc').waitFor({ timeout: 120000 });
  ok(true, 'mở bài thì tải giọng của bài; cài đặt tải được hết');
  await p.context().setOffline(true);
  await go(p, '#/bai/1');
  await p.locator('text=Chào hỏi, giới thiệu tên').waitFor();
  const st = await p.evaluate(async () => { const m = (await (await fetch('./audio/manifest.json')).json()).lines; const r = await fetch('./audio/' + m['你好！'], { headers: { Range: 'bytes=0-99' } }); return [r.status, (await r.arrayBuffer()).byteLength, (await fetch('./strokes/4f60.json')).ok]; });
  ok(st[0] === 206 && st[1] === 100 && st[2], 'mất mạng: mở bài, có giọng đọc và nét chữ');
  await p.goto(root);
  ok((await p.title()) !== 'Tiếng Trung mỗi ngày', 'mất mạng: Bix English vẫn mở như cũ');
  const keys = await p.evaluate(async () => [await caches.keys(), Object.keys(localStorage)]);
  ok(keys[0].some((k) => k.startsWith('efk-')) && keys[0].some((k) => k.startsWith('tiengtrung-')), `mỗi app một kho: ${keys[0]}`);
  ok(!other.length, `không gọi ra ngoài: ${other}`);
  await p.context().close();
}
await browser.close();
console.log('ALL OK');
