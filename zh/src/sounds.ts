/** Pronunciation lessons: one scrolling page of explanations, sounds to tap, listening quizzes and the tone lab. */
import { h, shuffle } from '../../src/lib/dom';
import { sounds, toneOf, toneSets, withTone, type Block, type Sound, type Syl } from './content';
import { fetchLines, say } from './audio';
import { finish } from './store';
import { btn, contour, han, hanzi, iconBtn, listenBtns, para, pinyin, quiz, type Question } from './ui';
import { toneLab } from './tonelab';

/** Which tone do you hear? Syllables from every tone set, tones shared out evenly. */
export function toneQuestions(tones: number[], n: number): Question[] {
  const bases = shuffle(Object.keys(toneSets));
  return shuffle(Array.from({ length: n }, (_, i) => tones[i % tones.length])).map((t, i) => {
    const base = bases[i % bases.length], zh = toneSets[base][t - 1];
    return {
      audio: zh, answer: String(t), cols: 2 as const, fixed: true,
      prompt: () => h('p', { class: 'ask' }, 'Bạn nghe thanh nào?'),
      options: tones.map((k) => ({ value: String(k), label: () => h('span', { class: 'toneopt' }, contour([k]), pinyin(withTone(base, k))) })),
      why: () => h('span', {}, hanzi(zh, withTone(base, t)), ` thanh ${t}`),
    };
  });
}
export function pairQuestions(pairs: [Syl, Syl][], n: number): Question[] {
  const list = shuffle([...pairs, ...pairs]).slice(0, n);
  return list.map((p) => {
    const it = p[Math.random() < 0.5 ? 0 : 1];
    return {
      audio: it.zh, answer: it.py, cols: 2 as const, prompt: () => h('p', { class: 'ask' }, 'Bạn nghe âm nào?'),
      options: p.map((x) => ({ value: x.py, label: () => pinyin(x.py) })),
      why: () => h('span', {}, hanzi(it.zh, it.py), ` ${it.tip ?? ''}`),
    };
  });
}

function quizBlock(make: () => Question[], label: string): HTMLElement {
  const host = h('section', { class: 'quizbox' });
  // the bar at the bottom of the page steps aside: it would cover the answers
  const busy = (on: boolean) => { host.closest('.step')?.classList.toggle('busy', on); host.scrollIntoView({ block: 'start' }); };
  const start = () => { quiz(host, make(), (r) => { host.replaceChildren(h('p', { class: 'ask' }, `Đúng ngay lần đầu ${r.right}/${r.total} câu.`), h('p', {}, r.right >= r.total * 0.8 ? 'Tai bạn bắt được rồi.' : 'Nghe thêm một lượt nữa, tai sẽ quen dần.'), btn('Luyện lượt nữa', start)); busy(false); }); busy(true); };
  host.append(h('p', { class: 'ask' }, label), btn('Bắt đầu', start, 'main'));
  return host;
}

function block(b: Block, all: Block[]): HTMLElement {
  switch (b.type) {
    case 'text': return h('div', { class: 'prose' }, b.body.map(para));
    case 'tones': return h('ul', { class: 'tones' }, b.items.map((x) => h('li', {}, contour([toneOf(x.py)], 'wide'), hanzi(x.zh, x.py, 'big'), listenBtns(x.zh), h('p', {}, h('strong', {}, `Thanh ${toneOf(x.py)}. `), x.tip ?? ''))));
    case 'words': return h('ul', { class: 'examples' }, b.items.map((x) => h('li', {}, hanzi(x.zh, x.py), listenBtns(x.zh), h('p', { class: 'vi' }, x.tip ?? ''))));
    case 'table': return h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, b.head.map((c) => h('th', { scope: 'col' }, c)))), h('tbody', {}, b.rows.map((r) => h('tr', {}, r.map((c, i) => h(i ? 'td' : 'th', i ? {} : { scope: 'row', lang: 'zh-Latn' }, c.split(/([\u4e00-\u9fff]+)/).map((p) => (/[\u4e00-\u9fff]/.test(p) ? han(p) : p)))))))));
    case 'pairs': return h('ul', { class: 'pairs' }, b.pairs.map((p) => h('li', {}, p.map((x) => h('button', { type: 'button', onclick: () => void say(x.zh), 'aria-label': `Nghe ${x.py}, ${x.tip}` }, hanzi(x.zh, x.py), h('small', {}, x.tip ?? ''))))));
    case 'pairquiz': return quizBlock(() => pairQuestions(all.flatMap((x) => (x.type === 'pairs' ? x.pairs : [])), b.n), 'Thử tai: nghe rồi chọn');
    case 'tonequiz': return quizBlock(() => toneQuestions(b.tones, b.n), b.tones.length === 2 ? 'Thử tai: thanh 1 hay thanh 4?' : 'Thử tai: thanh mấy?');
    case 'tonelab': return h('div', {}, h('h2', {}, 'Soi giọng của bạn'), toneLab(b.items.map((zh) => ({ zh, py: pyFor(zh, all) }))));
  }
}
function pyFor(zh: string, all: Block[]): string {
  for (const b of all) {
    const l = b.type === 'words' || b.type === 'tones' ? b.items : b.type === 'pairs' ? b.pairs.flat() : [];
    const hit = l.find((x) => x.zh === zh);
    if (hit) return hit.py;
  }
  return '';
}

export function soundScreen(s: Sound, app: HTMLElement): void {
  void fetchLines([...Object.values(toneSets).flatMap((x) => [...x]), ...s.blocks.flatMap((b) => (b.type === 'tones' || b.type === 'words' ? b.items : b.type === 'pairs' ? b.pairs.flat() : []).map((x) => x.zh))]);
  const nx = sounds[sounds.indexOf(s) + 1];
  const end = (href: string) => () => { finish(`am-${s.id}`); location.hash = href; };
  app.replaceChildren(
    h('div', { class: 'top' }, iconBtn('back', 'Về trang đầu', () => { location.hash = '#/'; }), h('span', { class: 'stepname' }, 'Phát âm')),
    h('main', { class: 'step page' }, h('header', { class: 'steph' }, h('h1', {}, s.title)), s.blocks.map((b) => block(b, s.blocks)),
      h('div', { class: 'foot two' }, btn('Xong, về trang đầu', end('#/'), nx ? 'ghost' : 'main'), nx ? btn(`Tiếp: ${nx.title}`, end(`#/am/${nx.id}`), 'main') : null)));
}
