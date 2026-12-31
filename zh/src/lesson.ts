/** One lesson: review → dialogue → words → grammar → practice → speaking → writing → summary. */
import HanziWriter from 'hanzi-writer';
import { h, shuffle } from '../../src/lib/dom';
import { cancelListening, recognitionSupported, recognizeOnce } from '../../src/shared/listen-core';
import { bestMatch, confusable, hanOf, isHan, lessons, plainPy, readings, situations, talks, toneOf, withTone, words, wordOf, type Lesson, type Line, type Word } from './content';
import { fetchLines, hush, say } from './audio';
import { due, finish, get, grade, learn, note, save } from './store';
import { face, groundOf } from './art';
import { btn, cover, han, hanzi, icon, iconBtn, listenBtns, others, para, pinyin, playAll, poster, quiz, type Question } from './ui';

type Step = { name: string; run: (host: HTMLElement, next: () => void, part: (p: number) => void) => void };
const head = (title: string, sub?: string) => h('header', { class: 'steph' }, h('h1', {}, title), sub ? h('p', {}, sub) : null);

const explain = (w: Word) => h('span', {}, hanzi(w.zh, w.py), ' ', w.vi);
/** Word questions, used in lessons and reviews. Distractors come from words already met. */
export function wordQuestion(w: Word, kind: 'nghe' | 'chu' | 'nghia' | 'thanh', pool: Word[]): Question {
  // a word with neutral tones only has no tone to ask for
  if (kind === 'thanh' && !w.py.split(' ').some((s) => toneOf(s) < 5)) kind = 'nghia';
  const base = { key: w.zh, answer: w.zh, why: () => explain(w) };
  if (kind === 'nghe') return { ...base, audio: w.zh, prompt: () => h('p', { class: 'ask' }, 'Bạn nghe thấy từ nào?'), options: shuffle([w, ...pick(w, pool)]).map((x) => ({ value: x.zh, label: () => x.vi })) };
  if (kind === 'nghia') return { ...base, prompt: () => h('div', {}, h('p', { class: 'ask' }, 'Từ này nghĩa là gì?'), han(w.zh, 'huge')), options: shuffle([w, ...pick(w, pool)]).map((x) => ({ value: x.zh, label: () => x.vi })) };
  if (kind === 'chu') return { ...base, cols: 2, prompt: () => h('div', {}, h('p', { class: 'ask' }, 'Chọn chữ đúng'), h('p', { class: 'mean' }, w.vi)), options: shuffle([w, ...pick(w, pool)]).map((x) => ({ value: x.zh, label: () => han(x.zh, 'mid') })) };
  const syl = w.py.split(' '), // of two third tones the first is said as a second: ask for the other one
    i = syl.findIndex((s, k) => toneOf(s) < 5 && !(toneOf(s) === 3 && toneOf(syl[k + 1] ?? '') === 3)), t = toneOf(syl[i]);
  const alt = [1, 2, 3, 4].map((k) => syl.map((s, j) => (j === i ? withTone(plainPy(s), k) : s)).join(' '));
  return { ...base, answer: alt[t - 1], cols: 2, fixed: true, prompt: () => h('div', {}, h('p', { class: 'ask' }, 'Từ này đọc thế nào?'), han(w.zh, 'huge'), h('p', { class: 'mean' }, w.vi)), options: alt.map((p) => ({ value: p, label: () => pinyin(p) })) };
}
/** Three wrong answers, of the same length where possible. None can be mistaken for the right one, nor for each other. */
export function pick(w: Word, pool: Word[]): Word[] {
  const len = hanOf(w.zh).length, out: Word[] = [];
  const near = (list: Word[]) => { const all = shuffle(list.filter((x) => !!x.group === !!w.group)); return [...all.filter((x) => hanOf(x.zh).length === len), ...all.filter((x) => hanOf(x.zh).length !== len)]; };
  // the whole course steps in only when the pool runs dry
  for (const x of [...near(pool), ...near(words)]) {
    if (out.length === 3) break;
    if (![w, ...out].some((y) => confusable(x, y))) out.push(x);
  }
  return out;
}
/** Every recording a lesson needs. */
export const linesOf = (l: Lesson): string[] => [
  l.title,
  ...l.dialogue.flatMap((d) => (l.cast[d.who].v === 'm' ? [`${d.zh}|m`, d.zh] : [d.zh])),
  ...l.words.flatMap((w) => [w.zh, ...(w.ex ? [w.ex.zh] : [])]), ...l.grammar.examples.map((x) => x.zh), ...l.speak.map((x) => x.zh), ...l.order.map((o) => o.parts.join('') + o.end),
];
/** Words met up to this lesson. */
const met = (l: Lesson) => words.filter((w) => Number(w.lesson) <= Number(l.id));

/** Words the learner has seen: wrong answers nobody has met give the right one away. */
export const seen = (): Word[] => { const s = get(); return words.filter((w) => s.cards[w.zh] || s.done[`bai-${w.lesson}`]); };
export function reviewQuestions(list: string[]): Question[] {
  const pool = seen();
  const kinds = ['nghia', 'nghe', 'chu', 'thanh'] as const;
  return list.flatMap((zh) => { const w = wordOf(zh); if (!w) return []; const k = kinds[((get().cards[zh]?.box ?? 1) - 1) % 4]; return [wordQuestion(w, k, pool)]; });
}

const reviewStep = (list: string[]): Step => {
  const graded = new Set<string>(); // coming back to this step must not count twice
  return { name: 'Ôn', run: (host, next, part) => quiz(host, reviewQuestions(list), next, part, false, (k, ok) => { if (!graded.has(k)) { graded.add(k); grade(k, ok); } }) };
};

/** One turn of a conversation: the face of the speaker and what they say, A on the left, B on the right. */
export const bubble = (side: 'A' | 'B', who: { name: string; v: 'm' | 'f' }, x: { zh: string; py: string; vi: string }, listen: Node = listenBtns(x.zh, who.v)) =>
  h('li', { class: `line bub ${side}` }, face(who.name, who.v), h('div', { class: 'say' }, h('span', { class: 'who' }, who.name), hanzi(x.zh, x.py), h('p', { class: 'vi' }, x.vi), listen));

const dialogueStep = (l: Lesson): Step => ({
  name: 'Hội thoại',
  run: (host, next) => {
    const rows = l.dialogue.map((d) => bubble(d.who as 'A' | 'B', l.cast[d.who], d));
    const box = h('ol', { class: 'dialogue' }, rows);
    const apply = () => { box.classList.toggle('nopy', !get().settings.pinyin); box.classList.toggle('novi', !get().settings.vi); };
    const toggle = (k: 'pinyin' | 'vi', label: string) => { const b = h('button', { class: 'chip', type: 'button', 'aria-pressed': String(get().settings[k]), onclick: () => { save((s) => { s.settings[k] = !s.settings[k]; }); b.setAttribute('aria-pressed', String(get().settings[k])); apply(); } }, label); return b; };
    apply();
    const all = playAll('Nghe cả đoạn', l.dialogue.map((d) => ({ zh: d.zh, v: l.cast[d.who].v })), 350, box, rows);
    host.replaceChildren(poster(l.id, Object.values(l.cast).map((c) => [c.name, c.v])), head(l.titleVi, l.scene), h('div', { class: 'row' }, all, toggle('pinyin', 'Pinyin'), toggle('vi', 'Nghĩa')), box, l.extra ? h('details', { class: 'extra' }, h('summary', {}, 'Từ phụ trong bài'), h('ul', {}, l.extra.map((w) => h('li', {}, hanzi(w.zh, w.py), h('span', { class: 'vi' }, w.vi))))) : '', h('div', { class: 'foot' }, btn('Học từ mới', next, 'main')));
  },
});

export function card(w: Word): HTMLElement {
  return h('article', { class: 'card' },
    hanzi(w.zh, w.py, 'big'), listenBtns(w.zh),
    h('p', { class: 'mean' }, w.vi),
    w.hv ? h('p', { class: 'hv' }, 'Hán Việt: ', h('strong', {}, w.hv)) : null,
    w.ex ? h('div', { class: 'ex' }, hanzi(w.ex.zh, w.ex.py), listenBtns(w.ex.zh), h('p', { class: 'vi' }, w.ex.vi)) : null,
    w.note ? h('p', { class: 'note' }, w.note.split(/([\u4e00-\u9fff]+)/).map((p) => (isHan(p[0] ?? '') ? han(p) : p))) : null);
}
const numbers = (list: Word[]) =>
  h('article', { class: 'card' }, h('p', { class: 'mean' }, 'Số từ 1 đến 10'), h('div', { class: 'nums' }, list.map((w) => h('button', { type: 'button', class: 'num', onclick: () => void say(w.zh) }, hanzi(w.zh, w.py), h('small', {}, w.vi), h('small', { class: 'hvs' }, w.hv ?? '')))), h('p', { class: 'note' }, 'Dòng nhỏ dưới cùng là âm Hán Việt. Bấm vào từng số để nghe.'));

const wordsStep = (l: Lesson): Step => ({
  name: 'Từ mới',
  run: (host, next, part) => {
    const nums = l.words.filter((w) => w.group === 'num');
    const cards: { el: () => HTMLElement; say?: string }[] = l.words.filter((w) => !w.group).map((w) => ({ el: () => card(w), say: w.zh }));
    if (nums.length) cards.push({ el: () => numbers(nums) });
    const show = (i: number) => {
      part(i / cards.length);
      host.replaceChildren(h('p', { class: 'count' }, `Từ mới ${i + 1}/${cards.length}`), cards[i].el(),
        h('div', { class: 'foot two' }, i ? btn('Trước', () => show(i - 1), 'ghost') : null, btn(i + 1 < cards.length ? 'Tiếp' : 'Sang ngữ pháp', () => (i + 1 < cards.length ? show(i + 1) : next()), 'main')));
      const s = cards[i].say;
      if (s) void say(s);
    };
    show(0);
  },
});

const example = (e: Line) => h('li', {}, hanzi(e.zh, e.py), listenBtns(e.zh), h('p', { class: 'vi' }, e.vi));
const grammarStep = (l: Lesson): Step => ({
  name: 'Ngữ pháp',
  run: (host, next, part) => {
    const g = l.grammar;
    const blank = (q: string) => q.split(/(___|[\u4e00-\u9fff，。？！]+)/).map((p) => (p === '___' ? h('span', { class: 'blank' }) : isHan(p[0] ?? '') ? han(p) : p));
    host.replaceChildren(head(g.title), h('div', { class: 'prose' }, g.body.map(para)), h('ul', { class: 'examples' }, g.examples.map(example)),
      h('div', { class: 'foot' }, btn(`Thử ${g.quiz.length} câu`, () => quiz(host, g.quiz.map((q) => ({
        answer: q.answer, cols: 1 as const,
        prompt: () => h('div', {}, h('p', { class: q.plain ? 'ask' : 'fill' }, blank(q.q)), q.vi ? h('p', { class: 'mean' }, q.vi) : null),
        options: shuffle(q.options).map((o) => ({ value: o, label: () => han(o, 'mid') })),
        why: q.q.includes('___') ? () => h('span', {}, blank(q.q.replace('___', q.answer))) : undefined,
      })), next, part), 'main')));
  },
});

/** Put the pieces of a sentence in order. */
export function orderTask(host: HTMLElement, o: Lesson['order'][number], next: () => void): void {
  const want = o.parts.join('');
  const placed: HTMLButtonElement[] = [];
  const line = h('div', { class: 'slots', 'aria-label': 'Câu của bạn' }), bank = h('div', { class: 'bank' }), foot = h('div', { class: 'foot', 'aria-live': 'polite' });
  let tries = 0, over = false;
  const pieces = shuffle(o.parts).map((p) => { const b = h('button', { class: 'piece', type: 'button', 'data-p': p, onclick: () => move(b) }, han(p, 'mid')); return b; });
  const move = (b: HTMLButtonElement) => {
    if (over) return;
    const i = placed.indexOf(b);
    if (i >= 0) { placed.splice(i, 1); bank.append(b); } else { placed.push(b); line.append(b); }
    foot.replaceChildren();
    if (placed.length < o.parts.length) return;
    const got = placed.map((x) => x.dataset.p).join('');
    const flat = (s: string) => hanOf(s).join('');
    if (flat(got) === flat(want) || o.alt?.some((x) => flat(x) === flat(got))) {
      over = true;
      line.classList.add('good');
      void say(want + o.end);
      foot.replaceChildren(h('div', { class: 'verdict good' }, h('strong', {}, 'Đúng rồi. '), han(got + o.end)), btn('Tiếp', next, 'main'));
    } else {
      const show = ++tries > 1;
      foot.replaceChildren(h('div', { class: 'verdict miss' }, h('strong', {}, 'Chưa đúng thứ tự. '), show ? h('span', {}, 'Câu mẫu: ', han(want + o.end)) : 'Bấm vào một mảnh để lấy ra rồi xếp lại.'), ...(show ? [btn('Tiếp', next, 'main')] : []));
    }
  };
  bank.append(...pieces);
  host.replaceChildren(h('div', { class: 'quiz' }, h('div', { class: 'prompt' }, h('p', { class: 'ask' }, 'Xếp thành câu'), h('p', { class: 'mean' }, o.vi)), line, bank, foot));
}

const practiceStep = (l: Lesson): Step => ({
  name: 'Luyện tập',
  run: (host, next, part) => {
    const pool = met(l), mine = shuffle(l.words);
    const kinds = ['nghe', 'nghia', 'chu', 'thanh', 'nghe', 'chu', 'nghe', 'nghia'] as const;
    const usable = (w: Word, k: string) => k !== 'thanh' || w.py.split(' ').some((s) => toneOf(s) < 5);
    const qs: Question[] = [];
    for (const k of kinds) { const i = mine.findIndex((w) => usable(w, k)); if (i >= 0) qs.push(wordQuestion(mine.splice(i, 1)[0], k, pool)); }
    const line = shuffle(l.dialogue.filter((d) => hanOf(d.zh).length > 3))[0];
    qs.push({ audio: line.zh, answer: line.vi, prompt: () => h('p', { class: 'ask' }, 'Câu này nói gì?'), options: shuffle([line.vi, ...others(line.vi, l.dialogue.map((d) => d.vi), 2)]).map((v) => ({ value: v, label: () => v })), why: () => hanzi(line.zh, line.py) });
    const total = qs.length + l.order.length;
    quiz(host, qs, () => {
      const go = (i: number) => { part((qs.length + i) / total); if (i < l.order.length) orderTask(host, l.order[i], () => go(i + 1)); else next(); };
      go(0);
    }, (p) => part((p * qs.length) / total), false, note);
  },
});

/** The microphone for one line: underlines in `text` the characters the browser heard. */
export function speaker(s: { zh: string }, text: HTMLElement, full?: () => void): { mic: HTMLButtonElement; msg: HTMLElement } {
  const chars = [...text.querySelectorAll('.ch')];
  const msg = h('p', { class: 'labmsg', 'aria-live': 'polite' }, recognitionSupported() ? 'Nghe mẫu, rồi bấm nói.' : 'Trình duyệt này chưa nhận dạng được tiếng Trung. Bạn cứ nghe và nói theo nhé.');
  let live = false;
  const mic = h('button', { class: 'mic', type: 'button', 'data-say': s.zh, 'aria-label': `Nói: ${s.zh}` }, h('span', {}, 'Bấm rồi nói'));
  mic.addEventListener('click', async () => {
    if (live) return cancelListening();
    live = true;
    hush();
    chars.forEach((c) => c.classList.remove('ok'));
    mic.classList.add('live');
    mic.firstElementChild!.textContent = 'Đang nghe…';
    msg.textContent = 'Bạn nói đi.';
    const paint = (alts: string[]) => { const b = bestMatch(s.zh, alts); chars.forEach((c, k) => c.classList.toggle('ok', b.ok[k])); return b; };
    const out = await recognizeOnce({ lang: 'zh-CN', timeoutMs: 9000, onTranscript: (a) => a.length > 0 && paint(a).ok.every(Boolean) });
    live = false;
    if (!mic.isConnected) return;
    mic.classList.remove('live');
    mic.firstElementChild!.textContent = 'Nói lại';
    const why: Record<string, string> = {
      nothing: 'Chưa nghe thấy gì. Đợi hiện "Đang nghe" rồi hãy nói.', denied: 'Micro đang bị chặn. Bấm biểu tượng ổ khoá cạnh địa chỉ trang, chọn cho phép micro.',
      nomic: 'Không tìm thấy micro.', offline: 'Nhận dạng giọng nói cần có mạng.', unsupported: 'Trình duyệt này chưa nhận dạng được tiếng Trung. Bạn cứ nghe và nói theo nhé.',
    };
    if (out.status !== 'heard') { msg.textContent = why[out.status] ?? 'Dịch vụ nhận dạng đang trục trặc. Bạn thử lại, hoặc sang câu tiếp.'; return; }
    const b = paint(out.alternatives);
    const n = b.ok.filter(Boolean).length;
    msg.replaceChildren(n === b.ok.length ? 'Máy nghe đủ cả câu.' : n ? 'Chữ có gạch chân là chữ máy nghe được. ' : 'Máy nghe ra khác hẳn. ', n === b.ok.length ? '' : h('span', {}, 'Máy nghe: ', han(b.heard)));
    if (n === b.ok.length) full?.();
  });
  return { mic, msg };
}

const speakStep = (l: Lesson): Step => ({
  name: 'Nói',
  run: (host, next, part) => {
    const show = (i: number) => {
      const s = l.speak[i];
      part(i / l.speak.length);
      const last = i + 1 >= l.speak.length;
      const go = () => { cancelListening(); if (last) next(); else show(i + 1); };
      const text = hanzi(s.zh, s.py, 'big');
      const foot = h('div', { class: 'foot two' }, btn(last ? 'Xong phần nói' : 'Câu tiếp', go, 'ghost'));
      const { mic, msg } = speaker(s, text, () => { foot.firstElementChild!.className = 'btn main'; });
      host.replaceChildren(head('Nói theo', `Câu ${i + 1}/${l.speak.length}`), h('div', { class: 'speak' }, text, h('p', { class: 'vi' }, s.vi), listenBtns(s.zh), recognitionSupported() ? mic : null, msg),
        h('p', { class: 'small' }, 'Phần này chỉ kiểm tra âm, không chấm thanh điệu. Muốn soi thanh điệu, vào mục Soi giọng ở trang đầu.'), foot);
      void say(s.zh);
    };
    show(0);
  },
});

const writeStep = (l: Lesson): Step => ({
  name: 'Viết',
  run: (host, next, part) => {
    const show = async (i: number) => {
      const w = l.write[i];
      part(i / l.write.length);
      const pad = h('div', { class: 'pad' });
      const msg = h('p', { class: 'labmsg', 'aria-live': 'polite' }, 'Xem thứ tự nét, rồi viết theo bằng ngón tay.');
      const last = i + 1 >= l.write.length;
      const go = () => (last ? next() : void show(i + 1));
      const foot = h('div', { class: 'foot two' }, btn(last ? 'Bỏ qua, tổng kết' : 'Bỏ qua chữ này', go, 'ghost'));
      const ctl = h('div', { class: 'row' });
      host.replaceChildren(head(`Viết chữ ${i + 1}/${l.write.length}`), h('div', { class: 'padhead' }, hanzi(w.zh, pyOf(w.zh), 'big'), h('p', { class: 'small' }, w.hint)), pad, ctl, msg, foot);
      let writer: HanziWriter;
      try {
        const data = await (await fetch(`./strokes/${w.zh.codePointAt(0)!.toString(16)}.json`)).json();
        const size = Math.min(300, pad.clientWidth || 300);
        const css = getComputedStyle(document.documentElement), ink = css.getPropertyValue('--ink').trim();
        writer = HanziWriter.create(pad, w.zh, { width: size, height: size, padding: 14, showCharacter: false, showOutline: true, strokeColor: ink, outlineColor: css.getPropertyValue('--line').trim(), drawingColor: ink, highlightColor: '#d98a7b', drawingWidth: 26, strokeAnimationSpeed: 1.1, delayBetweenStrokes: 180, charDataLoader: () => data });
      } catch { msg.textContent = 'Chưa tải được nét chữ. Bạn có thể bỏ qua.'; return; }
      const test = () => {
        msg.textContent = 'Viết từng nét theo đúng thứ tự.';
        void writer.quiz({
          showHintAfterMisses: 2,
          onMistake: () => { msg.textContent = 'Chưa đúng nét. Sai hai lần máy sẽ gợi ý.'; },
          onCorrectStroke: (d) => { msg.textContent = d.strokesRemaining ? `Còn ${d.strokesRemaining} nét.` : ''; },
          onComplete: (d) => { msg.textContent = d.totalMistakes ? 'Xong chữ này. Viết lại lần nữa cho quen tay nhé.' : 'Xong, không lệch nét nào.'; foot.replaceChildren(btn(last ? 'Tổng kết' : 'Chữ tiếp', go, 'main')); },
        });
      };
      ctl.append(btn('Xem viết mẫu', () => { writer.cancelQuiz(); void writer.hideCharacter({ duration: 0 }).then(() => writer.animateCharacter()).then(test); }), btn('Viết lại', () => { writer.cancelQuiz(); test(); }));
      test();
    };
    void show(0);
  },
});
/** The pinyin of one character, from the words of the course. */
function pyOf(c: string): string {
  for (const w of words) { const i = hanOf(w.zh).indexOf(c); if (i >= 0) return w.py.split(' ')[i]; }
  return '';
}

const summaryStep = (l: Lesson): Step => {
  let counted = false;
  return { name: 'Tổng kết', run: (host) => {
    if (!counted) {
      counted = true;
      learn(l.words.map((w) => w.zh));
      finish(`bai-${l.id}`);
      save((s) => { if (s.at?.lesson === l.id) delete s.at; });
      void navigator.storage?.persist?.().catch(() => undefined);
    }
    const nx = lessons[lessons.indexOf(l) + 1];
    const more = [...readings.filter((r) => String(r.after) === l.id).map((r) => ({ id: r.id, href: `#/doc/${r.id}`, t: r.titleVi, k: 'Đọc truyện' })), ...situations.filter((s) => String(s.after) === l.id).map((s) => ({ id: s.id, href: `#/noi/${s.id}`, t: s.titleVi, k: 'Tình huống' })), ...talks.filter((s) => String(s.after) === l.id).map((s) => ({ id: s.id, href: `#/nghe/${s.id}`, t: s.titleVi, k: 'Nghe tốc độ thật' }))];
    host.replaceChildren(poster(l.id, Object.values(l.cast).map((c) => [c.name, c.v]), 'done'), head(`Xong bài ${l.id}`, l.goal), h('p', {}, `${l.words.length} từ của bài này đã vào sổ. Ngày mai quay lại ôn vài phút là nhớ lâu.`),
      more.length ? h('div', { class: 'also' }, h('p', {}, 'Bạn vừa đủ từ cho:'), h('ul', { class: 'covers slim' }, more.map((m) => cover(m.href, m.id, m.t, m.k)))) : '',
      h('ul', { class: 'wordlist' }, l.words.map((w) => h('li', {}, hanzi(w.zh, w.py), h('span', { class: 'vi' }, w.vi), iconBtn('play', `Nghe ${w.zh}`, () => void say(w.zh))))),
      h('div', { class: 'foot two' }, h('a', { class: 'btn ghost', href: '#/' }, 'Về trang đầu'), nx ? h('a', { class: 'btn main', href: `#/bai/${nx.id}` }, `Bài ${nx.id}: ${nx.titleVi}`) : null));
  } };
};

export function lessonScreen(l: Lesson, app: HTMLElement): void {
  void fetchLines(linesOf(l));
  const old = due().filter((zh) => !l.words.some((w) => w.zh === zh)).slice(0, 8);
  const steps = [...(old.length ? [reviewStep(old)] : []), dialogueStep(l), wordsStep(l), grammarStep(l), practiceStep(l), speakStep(l), ...(get().settings.write ? [writeStep(l)] : []), summaryStep(l)];
  const at = get().at, left = at?.lesson === l.id ? steps.findIndex((s) => s.name === at.step) : -1, from = left >= 0 ? left : old.length ? 1 : 0;
  const host = h('main', { class: 'step', style: `--g:${groundOf(l.id)}` });
  const bars = steps.map((s, i) => h('button', { class: 'seg', type: 'button', title: s.name, 'aria-label': `Bước ${i + 1}: ${s.name}`, onclick: () => open(i) }, h('i', {})));
  const name = h('span', { class: 'stepname' });
  // the summary marks the lesson as learnt, so a stray tap on the bar must not open it
  const end = bars[steps.length - 1];
  end.disabled = !get().done[`bai-${l.id}`];
  const open = (i: number) => {
    if (i === steps.length - 1) end.disabled = false;
    else if (steps[i].name !== 'Ôn') save((s) => { s.at = { lesson: l.id, step: steps[i].name }; });
    hush();
    cancelListening();
    name.textContent = steps[i].name;
    const set = (p: number) => (bars[i].firstElementChild as HTMLElement).style.setProperty('--p', String(p));
    bars.forEach((b, j) => { b.classList.toggle('past', j < i); b.classList.toggle('now', j === i); (b.firstElementChild as HTMLElement).style.setProperty('--p', '0'); if (j === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    scrollTo(0, 0);
    steps[i].run(host, () => open(steps[i].name === 'Ôn' ? from : i + 1), (p) => set(p));
  };
  app.replaceChildren(h('div', { class: 'top' }, h('a', { class: 'ibtn', href: '#/', 'aria-label': 'Thoát bài học' }, icon('close')), h('div', { class: 'segs' }, bars), name), host);
  open(old.length ? 0 : from);
}
