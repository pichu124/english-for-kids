/** Listening at natural speed: hear the whole talk first, answer, and only then see the text. */
import { h, shuffle, wait } from '../../src/lib/dom';
import { talks, type Talk } from './content';
import { fetchLines, hush, keyOf, say } from './audio';
import { finish, get } from './store';
import { face } from './art';
import { bubble } from './lesson';
import { btn, icon, iconBtn, poster, quiz, type Question } from './ui';
import { frame, head, helpers } from './more';

export const talkLines = (t: Talk) => t.lines.map((x) => keyOf(x.zh, t.cast[x.who].v, true));
/** A big play button for the whole talk; pressing it again stops. `onplay` counts the plays. */
export function talkPlayer(t: Talk, onplay?: () => boolean, onstop?: (ms: number) => void): HTMLElement {
  let run = 0, since = 0;
  const faces = Object.values(t.cast).map((c) => face(c.name, c.v));
  const who = h('span', { class: 'who', 'aria-live': 'off' }, ' '), label = h('span', {}, 'Nghe cả đoạn');
  const b = h('button', { class: 'talk', type: 'button', onclick: async () => {
    if (b.classList.contains('live')) { run++; hush(); stop(); onstop?.(Date.now() - since); return; }
    if (onplay && !onplay()) return;
    const me = ++run;
    since = Date.now();
    b.classList.add('live');
    label.textContent = 'Dừng';
    for (const x of t.lines) {
      who.textContent = t.cast[x.who].name;
      faces.forEach((f, i) => f.classList.toggle('on', Object.keys(t.cast)[i] === x.who));
      await say(x.zh, { v: t.cast[x.who].v, fast: true });
      if (me !== run || !b.isConnected) return;
      await wait(250);
      if (me !== run || !b.isConnected) return;
    }
    stop();
  } }, icon('play'), label);
  const stop = () => { b.classList.remove('live'); label.textContent = 'Nghe lại'; who.textContent = ' '; faces.forEach((f) => f.classList.remove('on')); };
  return h('div', { class: 'talkbox' }, h('div', { class: 'speakers' }, faces), b, who);
}
export const talkQuestions = (t: Talk, player: () => HTMLElement): Question[] =>
  t.quiz.map((q) => ({ prompt: () => h('div', {}, player(), h('p', { class: 'ask' }, q.q)), answer: q.options[0], options: shuffle(q.options).map((v) => ({ value: v, label: () => v })) }));

export function hearScreen(t: Talk, app: HTMLElement): void {
  void fetchLines(talkLines(t));
  const { host, part } = frame(app, '#/nghe', 'Nghe');
  const ask = () => {
    scrollTo(0, 0);
    quiz(host, talkQuestions(t, () => talkPlayer(t)), (r) => {
      hush();
      finish(t.id);
      part(1);
      const next = talks[talks.indexOf(t) + 1];
      const s = get().settings;
      host.replaceChildren(head(`Hiểu đúng ${r.right}/${r.total} câu`, 'Giờ xem lời thoại. Câu nào chưa nghe ra thì nghe chậm, rồi nghe lại tốc độ thật.'),
        h('ol', { class: `dialogue${s.pinyin ? '' : ' nopy'}` }, t.lines.map((x) => bubble(x.who as 'A' | 'B', t.cast[x.who], x,
          h('span', { class: 'listen' }, iconBtn('play', 'Nghe tốc độ thật', () => void say(x.zh, { v: t.cast[x.who].v, fast: true })), iconBtn('slow', 'Nghe chậm', () => void say(x.zh, { v: t.cast[x.who].v, fast: true, slow: true })))))),
        helpers(t), h('div', { class: 'foot two' }, btn('Nghe lại từ đầu', () => hearScreen(t, app), 'ghost'), h('a', { class: 'btn main', href: next ? `#/nghe/${next.id}` : '#/nghe' }, next ? next.titleVi : 'Về danh sách')));
      scrollTo(0, 0);
    }, part);
  };
  host.replaceChildren(poster(t.id), head(t.titleVi, 'Người ta nói nhanh như ngoài đời. Nghe cả đoạn một hai lần, chưa cần hiểu hết, rồi trả lời câu hỏi.'), talkPlayer(t), helpers(t), h('div', { class: 'foot' }, btn('Trả lời câu hỏi', ask, 'main')));
}
