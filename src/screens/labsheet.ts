import { Bix } from '../art/bix';
import { picEl, sceneEl } from '../art/lab';
import { LEVELS } from '../content';
import { h } from '../lib/dom';
import { fixEmoji } from '../lib/emoji';
import { actById, seeded, type Pic, type Round, type Shape } from '../lib/lab';
import { dayLog, today, update } from '../lib/storage';

/**
 * Printable Brain Lab sheet for one level: patterns, a puzzle, the way through the rocks, maths and
 * science to circle. Made by the same rounds as the app, the same sheet all day; answers on page 2.
 */
type Choice = Extract<Round, { v: 'choice' }>;
type Sudoku = Extract<Round, { v: 'sudoku' }>;
type Way = Extract<Round, { v: 'path' }>;
const PUZZLE: Shape[] = ['circle', 'triangle', 'square', 'star'];
const MATHS = [['shapes', 'measure'], ['chart', 'measure'], ['groups', 'chart'], ['groups', 'chart', 'measure'], ['chart', 'share', 'shapes', 'house']];
const SCIENCE = [['alive'], ['senses', 'alive'], ['made', 'alive'], ['made', 'alive'], ['alive', 'day']];
const ARROWS = { up: '↑', down: '↓', left: '←', right: '→' } as const;

export function labRounds(lv: number, day: string) {
  const r = seeded([...`${day}-${lv}`].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7));
  const make = <T extends Round>(id: string) => actById(id)!.make!(r, lv) as T[];
  const choices = (ids: string[], n: number) => {
    const sets = ids.map((id) => make<Round>(id).filter((x): x is Choice => x.v === 'choice' && !x.guess));
    return Array.from({ length: n }, (_, i) => sets[i % sets.length][Math.floor(i / sets.length)]).filter(Boolean);
  };
  return {
    patterns: make<Choice>('pattern').slice(0, 4),
    puzzles: make<Sudoku>('sudoku').slice(0, 2),
    ways: make<Way>('path').slice(0, 2),
    maths: choices(MATHS[lv], 4),
    science: choices(SCIENCE[lv], lv < 2 ? 2 : 4),
  };
}

export function labSheet(levelId: string, back: () => void): HTMLElement {
  const lv = Math.max(0, LEVELS.findIndex((l) => l.id === levelId));
  const level = LEVELS[lv];
  const d = labRounds(lv, today());
  const numbers = lv >= 2; // from 6–7 years: 1–4 in the puzzle, little ones draw shapes
  const sym = (i: number): Pic => (numbers ? { k: 'text', text: String(i + 1) } : { k: 'shape', shape: PUZZLE[i], c: (['red', 'green', 'blue', 'yellow'] as const)[i] });
  const puzzle = (x: Sudoku, full: boolean) => h('div', { class: `ls-sudoku n${x.n}` }, x.grid.map((v, i) => h('span', { class: full && x.blanks.includes(i) ? 'is-answer' : '' }, full || !x.blanks.includes(i) ? picEl(sym(v)) : '')));
  const way = (x: Way) => h('div', { class: 'ls-board', style: `--w:${x.w}` }, Array.from({ length: x.w * x.h }, (_, i) => h('span', {}, i === x.start ? fixEmoji('🤖') : x.rocks.includes(i) ? fixEmoji('🪨') : i === x.goal ? fixEmoji(x.e) : '')));
  const quiz = (x: Choice, i: number) =>
    h('div', { class: 'ls-q' }, h('p', { lang: 'en' }, h('b', {}, `${i + 1}. `), x.prompt), h('div', { class: 'ls-q-row' }, x.scene ? h('div', { class: 'ls-scene' }, sceneEl(x.scene)) : null, h('div', { class: 'ls-opts' }, x.options.map((o) => h('span', { class: 'ls-opt' }, picEl(o.pic), o.label ? h('small', { lang: 'en' }, o.label) : null)))));
  const parts: [string, string, HTMLElement, HTMLElement][] = [
    ['What comes next?', lv >= 3 ? 'Viết số tiếp theo vào ô trống.' : 'Vẽ hoặc tô hình tiếp theo vào ô trống.', h('div', { class: 'ls-patterns' }, d.patterns.map((x) => h('div', { class: 'ls-pattern' }, x.scene && x.scene.s === 'row' ? [...x.scene.pics.map((p) => h('span', {}, picEl(p))), h('span', { class: 'is-gap' })] : null))), h('p', { class: 'ls-ans' }, d.patterns.map((x, i) => h('span', {}, `${i + 1}) ${x.answer}   `)))],
    ['Every line has one of each.', numbers ? 'Mỗi hàng, mỗi cột, mỗi ô vuông 2×2 có đủ số 1, 2, 3, 4.' : 'Mỗi hàng và mỗi cột có đủ ba hình. Vẽ hình còn thiếu.', h('div', { class: 'ls-pair' }, d.puzzles.map((x) => puzzle(x, false))), h('div', { class: 'ls-pair is-small' }, d.puzzles.map((x) => puzzle(x, true)))],
    ['Help Bix! Draw the way.', 'Vẽ đường đi, không đi qua tảng đá. Vừa vẽ vừa nói: Go right! Go up!', h('div', { class: 'ls-pair' }, d.ways.map(way)), h('p', { class: 'ls-ans' }, d.ways.map((x, i) => h('span', {}, `${i + 1}) ${x.way.map((k) => ARROWS[k]).join(' ')}   `)), '(một cách đi ngắn nhất)')],
    ['Look, think and circle.', 'Toán: khoanh câu trả lời.', h('div', { class: 'ls-quiz' }, d.maths.map(quiz)), h('ol', { class: 'ls-ans', lang: 'en' }, d.maths.map((x) => h('li', {}, x.praise)))],
    ['Think like a scientist.', 'Khoa học: khoanh câu trả lời.', h('div', { class: 'ls-quiz' }, d.science.map(quiz)), h('ol', { class: 'ls-ans', lang: 'en' }, d.science.map((x) => h('li', {}, x.praise)))],
  ];
  const print = () => {
    update(() => {
      const log = dayLog();
      const id = `lab-${level.id}`;
      if (log.sheetUnits?.includes(id)) return;
      log.sheetUnits = [...(log.sheetUnits ?? []), id];
      log.sheets = (log.sheets ?? 0) + 1;
    });
    window.print();
  };
  return h(
    'main',
    { class: 'ws-page', lang: 'vi' },
    h('div', { class: 'ws-actions' }, h('button', { class: 'p-btn ws-back', onclick: back }, '← Khu bố mẹ'), h('span', { class: 'ws-actions-note' }, 'Khổ A4 dọc, có trang đáp án. Ngày mai ra phiếu khác.'), h('button', { class: 'p-btn p-btn-main ws-print', onclick: print }, '🖨️ In phiếu')),
    h(
      'article',
      { class: 'ws-sheet ls-sheet', 'aria-label': 'Worksheet' },
      h(
        'header',
        { class: 'ws-head' },
        h('div', { class: 'ws-bix' }, new Bix({ size: 'sm', bubble: false }).setMood('happy').el),
        h('div', { class: 'ws-title' }, h('p', { class: 'ws-brand' }, `Bix English, ${level.name}`), h('h1', { lang: 'en' }, '🧠 Brain Lab'), h('p', { class: 'ws-title-vi' }, 'Toán, tư duy và khoa học bằng tiếng Anh')),
        h('div', { class: 'ws-name', lang: 'en' }, h('p', {}, 'Name: ', h('span', { class: 'ws-line' })), h('p', {}, 'Date: ', h('span', { class: 'ws-line' }))),
      ),
      parts.map(([t, vi, body], i) => h('section', { class: 'ws-sec' }, h('h2', { class: 'ws-h' }, h('span', { class: 'ws-h-num' }, `${i + 1}`), h('span', { lang: 'en' }, t)), h('p', { class: 'ws-vi' }, vi), body)),
    ),
    h('article', { class: 'ws-sheet ws-key', 'aria-label': 'Đáp án cho bố mẹ' }, h('header', { class: 'ws-key-head' }, h('h2', {}, '🔑 Đáp án cho bố mẹ'), h('p', {}, `Brain Lab, ${level.nameVi}`)), parts.map(([t, , , key], i) => h('section', { class: 'ws-key-sec' }, h('h3', {}, `${i + 1}. `, h('span', { lang: 'en' }, t)), key)), h('p', { class: 'ws-key-tip' }, 'Đọc to câu tiếng Anh cho bé trước, chỉ vào hình, để bé tự nghĩ. Bé có thể nói cách làm bằng tiếng Việt, rồi bố mẹ nói lại câu tiếng Anh ở trên.')),
  );
}
