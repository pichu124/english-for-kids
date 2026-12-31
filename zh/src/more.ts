/** Beside the lessons: short readings, role plays and typing. */
import { h, shuffle, wait } from '../../src/lib/dom';
import { cancelListening, recognitionSupported } from '../../src/shared/listen-core';
import { readings as docs, situations, talks, words, wordOf, type Reading, type Situation, type Talk, type Word } from './content';
import { fetchLines, hush, say } from './audio';
import { speaker } from './lesson';
import { finish, get } from './store';
import { btn, han, hanzi, icon, iconBtn, listenBtns, quiz } from './ui';
import { candidates, codeOf } from './typing';

export const frame = (app: HTMLElement, back: string, name: string) => {
  const host = h('main', { class: 'step' }), bar = h('i', {}), tag = h('span', { class: 'stepname' }, name);
  app.replaceChildren(h('div', { class: 'top' }, h('a', { class: 'ibtn', href: back, 'aria-label': 'Thoát' }, icon('close')), h('div', { class: 'segs' }, h('span', { class: 'seg now' }, bar)), tag), host);
  return { host, bar: tag, part: (p: number) => bar.style.setProperty('--p', String(p)) };
};
export const head = (t: string, sub?: string) => h('header', { class: 'steph' }, h('h1', {}, t), sub ? h('p', {}, sub) : null);
export const helpers = (x: { extra?: Word[] }) => (x.extra ? h('details', { class: 'extra' }, h('summary', {}, 'Từ phụ trong bài'), h('ul', {}, x.extra.map((w) => h('li', {}, hanzi(w.zh, w.py), h('span', { class: 'vi' }, w.vi))))) : '');

/** The list of readings (`doc`), role plays (`noi`) or talks at natural speed (`nghe`). */
export function listScreen(kind: 'doc' | 'noi' | 'nghe'): HTMLElement {
  const s = get();
  const item = (x: Reading | Situation | Talk) => h('li', {}, h('a', { href: `#/${kind}/${x.id}`, class: 'item' }, h('span', { class: 'txt' }, 'title' in x ? han(x.title, 'mid') : null, h('strong', {}, x.titleVi), h('span', { class: 'sub' }, s.done[`bai-${x.after}`] ? 'Bạn đã học đủ từ' : `Đủ từ sau bài ${x.after}`)), s.done[x.id] ? h('span', { class: 'tick' }, 'Đã làm') : null));
  return h('main', { class: 'step page' }, kind === 'doc' ? head('Đọc truyện ngắn', 'Từ bài tự giới thiệu vài câu đến truyện dài của người học HSK 4.') : kind === 'nghe' ? head('Nghe tốc độ thật', 'Những cuộc nói chuyện nhanh như ngoài đời. Nghe trước, xem lời sau.') : head('Tình huống', 'Bạn đóng một vai, chọn câu hợp ý rồi nói thành tiếng.'), h('ul', { class: 'list' }, (kind === 'doc' ? docs : kind === 'nghe' ? talks : situations).map(item)));
}

export function readingScreen(r: Reading, app: HTMLElement): void {
  void fetchLines(r.lines.map((x) => (r.v === 'm' ? `${x.zh}|m` : x.zh)));
  const { host, part } = frame(app, '#/doc', 'Đọc');
  let run = 0;
  const rows = r.lines.map((x) => {
    const peek = h('button', { class: 'peek', type: 'button', 'aria-expanded': 'false', onclick: () => peek.setAttribute('aria-expanded', String(li.classList.toggle('show'))) }, hanzi(x.zh, x.py), h('span', { class: 'vi' }, x.vi));
    const li = h('li', { class: 'line' }, peek, listenBtns(x.zh, r.v));
    return li;
  });
  const box = h('ol', { class: 'dialogue reading' }, rows);
  box.addEventListener('click', () => { run++; rows.forEach((x) => x.classList.remove('on')); });
  const all = btn('Nghe cả bài', async () => {
    const me = ++run;
    for (const [i, x] of r.lines.entries()) {
      if (me !== run || !box.isConnected) return;
      rows.forEach((y, j) => y.classList.toggle('on', i === j));
      rows[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      await say(x.zh, { v: r.v });
      await wait(400);
    }
    if (me === run) rows.forEach((x) => x.classList.remove('on'));
  }, 'ghost');
  const ask = () => {
    run++;
    hush();
    scrollTo(0, 0);
    quiz(host, r.quiz.map((q) => ({ prompt: () => h('p', { class: 'ask' }, q.q), answer: q.options[0], options: shuffle(q.options).map((v) => ({ value: v, label: () => v })) })), (res) => {
      finish(r.id);
      part(1);
      const next = docs[docs.indexOf(r) + 1];
      host.replaceChildren(head(`Hiểu đúng ${res.right}/${res.total} câu`, res.right === res.total ? 'Bạn nắm được cả bài.' : 'Đọc lại một lượt, bấm vào câu còn lạ để xem nghĩa.'),
        h('div', { class: 'foot two' }, btn('Đọc lại', () => readingScreen(r, app), 'ghost'), h('a', { class: 'btn main', href: next ? `#/doc/${next.id}` : '#/doc' }, next ? next.titleVi : 'Về danh sách')));
    }, part);
  };
  host.replaceChildren(head(r.titleVi, 'Đọc thử trước. Bấm vào câu nào thì hiện pinyin và nghĩa của câu đó.'), h('p', { class: 'doctitle' }, han(r.title, 'mid')), h('div', { class: 'row' }, all), box, helpers(r), h('div', { class: 'foot' }, btn('Trả lời câu hỏi', ask, 'main')));
}

export function situationScreen(s: Situation, app: HTMLElement): void {
  const mine = s.turns.filter((t) => t.say);
  void fetchLines([...s.turns.flatMap((t) => (t.they ? [s.v === 'm' ? `${t.they.zh}|m` : t.they.zh] : [])), ...mine.map((t) => t.say!.zh)]);
  const { host, part } = frame(app, '#/noi', 'Tình huống');
  const log = h('ol', { class: `dialogue${get().settings.pinyin ? '' : ' nopy'}` });
  const desk = h('div', { class: 'desk' });
  let first = 0, n = 0;
  const line = (who: string, side: 'A' | 'B', x: { zh: string; py: string; vi: string }, v: 'm' | 'f') => { const li = h('li', { class: `line ${side}` }, h('span', { class: 'who' }, who), h('div', { class: 'say' }, hanzi(x.zh, x.py), h('p', { class: 'vi' }, x.vi)), listenBtns(x.zh, v)); log.append(li); return li; };
  const show = (i: number): void => {
    cancelListening();
    const t = s.turns[i];
    if (!t) return end();
    if (t.they) {
      line(s.who, 'A', t.they, s.v);
      void say(t.they.zh, { v: s.v });
      return show(i + 1);
    }
    const good = t.say!;
    let missed = false;
    part(n++ / mine.length);
    const why = h('p', { class: 'labmsg', 'aria-live': 'polite' });
    const opts = shuffle([{ ...good, why: '' }, ...t.no!]).map((o) => {
      const b = h('button', { class: 'opt', type: 'button', 'data-ok': o.why ? null : '1', onclick: () => {
        if (o.why) { missed = true; b.disabled = true; b.classList.add('miss'); why.replaceChildren(...o.why.split(/([\u4e00-\u9fff]+)/).map((p) => (/[\u4e00-\u9fff]/.test(p) ? han(p) : p))); return; }
        if (!missed) first++;
        void say(good.zh);
        const text = hanzi(good.zh, good.py, 'big');
        const sp = speaker(good, text);
        desk.replaceChildren(h('div', { class: 'speak' }, text, listenBtns(good.zh), recognitionSupported() ? sp.mic : null, sp.msg), h('div', { class: 'foot' }, btn(s.turns[i + 1] ? 'Nghe trả lời' : 'Xong', () => { line('Bạn', 'B', good, 'f'); show(i + 1); }, 'main')));
        desk.scrollIntoView({ block: 'end' });
      } }, hanzi(o.zh, o.py));
      return b;
    });
    desk.replaceChildren(h('p', { class: 'ask want' }, h('small', {}, 'Bạn muốn'), t.want), h('div', { class: `opts c1${get().settings.pinyin ? '' : ' nopy'}` }, opts), why);
    desk.scrollIntoView({ block: 'end' });
  };
  const end = () => {
    finish(s.id);
    part(1);
    let run = 0;
    const lines = s.turns.map((t) => (t.they ? { zh: t.they.zh, v: s.v } : { zh: t.say!.zh, v: 'f' as const }));
    const all = btn('Nghe lại cả đoạn', async () => { const me = ++run; for (const x of lines) { if (me !== run || !log.isConnected) return; await say(x.zh, { v: x.v }); await wait(350); } }, 'ghost');
    desk.replaceChildren(h('div', { class: 'verdict' }, h('strong', {}, `Chọn hợp ngay lần đầu ${first}/${mine.length} câu.`)), h('div', { class: 'row' }, all, btn('Làm lại', () => situationScreen(s, app), 'ghost')), h('div', { class: 'foot' }, h('a', { class: 'btn main', href: '#/noi' }, 'Về danh sách')));
    desk.scrollIntoView({ block: 'end' });
  };
  host.replaceChildren(head(s.titleVi, s.scene), helpers(s), log, desk, h('div', { class: 'foot' }));
  desk.replaceChildren(h('div', { class: 'foot' }, btn('Bắt đầu', () => show(0), 'main')));
}

const KEYS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
/** Ten words of the learner's own word book; a new learner gets the first lessons. */
export function typingScreen(app: HTMLElement): void {
  const book = Object.keys(get().cards).flatMap((zh) => { const w = wordOf(zh); return w ? [w] : []; });
  const list = shuffle(book.length >= 10 ? book : words.filter((w) => +w.lesson <= 2)).slice(0, 10);
  const { host, part } = frame(app, '#/', 'Gõ pinyin');
  void fetchLines(list.map((w) => w.zh));
  let first = 0;
  const show = (i: number): void => {
    part(i / list.length);
    const w = list[i];
    if (!w) {
      finish('go');
      host.replaceChildren(head(`Gõ được ngay ${first}/${list.length} từ`, 'Trên điện thoại, thêm bàn phím "Tiếng Trung giản thể, Pinyin" trong phần cài đặt bàn phím là gõ được y như ở đây.'), h('div', { class: 'foot two' }, h('a', { class: 'btn ghost', href: '#/' }, 'Về trang đầu'), btn('10 từ nữa', () => typingScreen(app), 'main')));
      return;
    }
    let typed = '', missed = false, over = false;
    const field = h('div', { class: 'typed', role: 'status', 'aria-label': 'Đang gõ' }), row = h('div', { class: 'cands' });
    const msg = h('p', { class: 'labmsg', 'aria-live': 'polite' }, i ? '' : 'Gõ liền, không dấu, rồi chọn chữ. Âm ü gõ bằng chữ v.');
    const keys = h('div', { class: 'keys' });
    const paint = () => {
      field.textContent = typed || ' ';
      row.replaceChildren(...candidates(typed, words).map((c) => h('button', { class: 'cand', type: 'button', 'data-zh': c.zh, onclick: () => choose(c) }, han(c.zh, 'mid'))));
      if (typed && !row.childElementCount) msg.textContent = 'Không có từ nào bắt đầu như vậy. Xoá bớt rồi thử lại.';
    };
    const press = (k: string) => { if (over) return; if (k === '<') typed = typed.slice(0, -1); else if (typed.length < 24) typed += k; msg.textContent = ''; paint(); };
    const choose = (c: Word) => {
      if (over) return;
      if (c.zh !== w.zh) { missed = true; msg.replaceChildren(han(c.zh), ` là "${c.vi}". Bạn tìm lại nhé.`); return; }
      over = true;
      if (!missed) first++;
      removeEventListener('keydown', typing);
      void say(w.zh);
      keys.replaceWith(h('div', { class: 'verdict' }, hanzi(w.zh, w.py), ' ', w.vi));
      row.replaceChildren();
      msg.textContent = '';
      foot.replaceChildren(btn(i + 1 < list.length ? 'Tiếp' : 'Xem kết quả', () => show(i + 1), 'main'));
      foot.querySelector('button')!.focus({ preventScroll: true });
    };
    const typing = (e: KeyboardEvent) => {
      if (!host.isConnected || !keys.isConnected) return removeEventListener('keydown', typing);
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[a-z]$/i.test(e.key)) press(e.key.toLowerCase());
      else if (e.key === 'Backspace') { e.preventDefault(); press('<'); }
      else if (/^[1-9]$/.test(e.key)) (row.children[+e.key - 1] as HTMLElement | undefined)?.click();
    };
    addEventListener('keydown', typing);
    // our own keys: a Vietnamese keyboard would turn "wo" into "ươ"
    keys.append(...KEYS.map((r, k) => h('div', {}, [...r].map((c) => h('button', { class: 'key', type: 'button', 'data-k': c, onclick: () => press(c) }, c)), k === 2 ? h('button', { class: 'key wide', type: 'button', 'data-k': '<', 'aria-label': 'Xoá', onclick: () => press('<') }, icon('back')) : null)));
    const hint = btn('Xem pinyin', () => { missed = true; msg.replaceChildren('Gõ ', h('strong', {}, codeOf(w.py)), ', đọc là ', w.py, '.'); }, 'ghost');
    const foot = h('div', { class: 'foot' }, hint);
    host.replaceChildren(h('div', { class: 'prompt' }, h('p', { class: 'ask' }, `Gõ từ này (${i + 1}/${list.length})`), h('p', { class: 'mean' }, w.vi), iconBtn('play', 'Nghe từ cần gõ', () => void say(w.zh))), field, row, msg, keys, foot);
    paint();
    void say(w.zh);
  };
  show(0);
}
