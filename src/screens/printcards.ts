import { Bix } from '../art/bix';
import { topicsOfLevel, type Story, type Topic, type Word } from '../content';
import { cardCode, codeSVG } from '../lib/cards';
import { fromHTML, h } from '../lib/dom';
import { fixEmoji } from '../lib/emoji';
import { dayLog, today, update } from '../lib/storage';
import { seededRandom, seededShuffle } from '../lib/worksheet';
import { wordPicture } from './lesson/shared';

/**
 * Printables for one unit (parent area → Phiếu bài tập in):
 *  - Word cards: 6 big picture cards per A4 page, to cut out (wall, games, "show me the cat").
 *  - Bingo: 4 different 3×3 boards (2 per page) and a caller list for the parent.
 * The same unit on the same day prints the same cards (seeded by unit + day).
 */
/** One card per word and per picture (bed and bedroom both show 🛏️: only one of them). */
const pictureOf = (w: Word) => JSON.stringify(w.image);
const uniq = (ws: Word[]) => ws.filter((w, i) => ws.findIndex((x) => x.text.toLowerCase() === w.text.toLowerCase() || pictureOf(x) === pictureOf(w)) === i);

/** The unit's words; bingo needs 9+, so it borrows words from the same level when a unit is small. */
function wordsFor(topic: Topic, min = 0): Word[] {
  const own = uniq(topic.words);
  if (own.length >= min) return own;
  // borrow from the units next to this one first (nearest in the level's order)
  const units = topicsOfLevel(topic.level);
  const at = units.findIndex((t) => t.id === topic.id);
  const near = units.filter((t) => t.id !== topic.id).sort((a, b) => Math.abs(units.indexOf(a) - at) - Math.abs(units.indexOf(b) - at));
  const more = uniq([...own, ...near.flatMap((t) => t.words)]).filter((w) => !own.includes(w));
  return [...own, ...more.slice(0, min - own.length)];
}

function countSheet(key: string): void {
  // counted once per printable (unit + kind) and day in the weekly report
  update(() => {
    const d = dayLog();
    if (d.sheetUnits?.includes(key)) return;
    d.sheetUnits = [...(d.sheetUnits ?? []), key];
    d.sheets = (d.sheets ?? 0) + 1;
  });
}

function page(title: string, note: string, back: () => void, printKey: string, sheets: HTMLElement[]): HTMLElement {
  return h(
    'main',
    { class: 'ws-page pc-page-wrap', lang: 'vi' },
    h(
      'div',
      { class: 'ws-actions' },
      h('button', { class: 'p-btn ws-back', onclick: back }, '← Khu bố mẹ'),
      h('span', { class: 'ws-actions-note' }, note),
      h('button', { class: 'p-btn p-btn-main ws-print', onclick: () => (countSheet(printKey), window.print()) }, `🖨️ In ${title}`),
    ),
    sheets,
  );
}

const cardText = (w: Word) => h('div', { class: 'pc-word', lang: 'en' }, w.text);

/** Big picture word cards, 6 per A4 page, with dashed cutting lines. */
export function wordCards(topic: Topic, back: () => void): HTMLElement {
  const words = wordsFor(topic);
  const pages: HTMLElement[] = [];
  for (let i = 0; i < words.length; i += 6) {
    pages.push(
      h(
        'article',
        { class: 'ws-sheet pc-sheet', 'aria-label': 'Word cards' },
        h('div', { class: 'pc-grid' }, words.slice(i, i + 6).map((w) => h('div', { class: 'pc-card', 'data-word': w.text }, h('div', { class: 'pc-pic' }, wordPicture(w)), cardText(w)))),
        h('p', { class: 'pc-foot', lang: 'en' }, `Bix English · ${topic.icon} ${topic.title}`),
      ),
    );
  }
  pages.push(
    h(
      'article',
      { class: 'ws-sheet pc-sheet pc-tips', lang: 'vi' },
      h('h2', {}, '🃏 Chơi với thẻ từ'),
      h(
        'ul',
        {},
        h('li', {}, 'Cắt theo đường nét đứt. Dán lên tường hoặc tủ lạnh, mỗi ngày chỉ vào và nói cùng con.'),
        h('li', {}, '“Show me the …!”: trải thẻ ra bàn, bố mẹ nói một từ, bé tìm và giơ thẻ lên.'),
        h('li', {}, '“What’s missing?”: bày 4–5 thẻ, bé nhắm mắt, bố mẹ giấu một thẻ, bé đoán thẻ nào biến mất.'),
        h('li', {}, 'Lật úp hai bộ thẻ (in 2 lần) để chơi lật hình tìm cặp, lật thẻ nào nói tên thẻ đó.'),
      ),
    ),
  );
  return page('thẻ từ', `${words.length} thẻ · ${pages.length - 1} trang A4 + 1 trang gợi ý chơi`, back, `${topic.id}:cards`, pages);
}

/** Cards for the camera game (screens/cards.ts): picture, word and a square code, 6 per A4 page. */
export function magicCards(topic: Topic, back: () => void): HTMLElement {
  const words = wordsFor(topic);
  const pages: HTMLElement[] = [];
  for (let i = 0; i < words.length; i += 6)
    pages.push(
      h(
        'article',
        { class: 'ws-sheet pc-sheet', 'aria-label': 'Magic cards' },
        h(
          'div',
          { class: 'pc-grid' },
          words.slice(i, i + 6).map((w) => {
            const code = h('div', {});
            void codeSVG(cardCode(w)).then((svg) => code.replaceChildren(fromHTML(svg)));
            return h('div', { class: 'pc-card qc-card', 'data-word': w.text, 'data-code': cardCode(w) }, h('div', { class: 'qc-top' }, h('div', { class: 'pc-pic' }, wordPicture(w)), code), cardText(w));
          }),
        ),
        h('p', { class: 'pc-foot', lang: 'en' }, `Bix English · ${topic.icon} ${topic.title}`),
      ),
    );
  return page('thẻ phép thuật', `${words.length} thẻ · ${pages.length} trang A4. Cắt theo đường nét đứt; giơ cả thẻ trước camera, cách máy khoảng 30–50 cm.`, back, `${topic.id}:magic`, pages);
}

/** Four different 3×3 bingo boards (2 per page) and a caller list. */
export function bingoCards(topic: Topic, back: () => void): HTMLElement {
  // 12+ words, so the four boards differ and nobody wins at the same moment
  const words = wordsFor(topic, 12);
  const rnd = seededRandom(`${topic.id}|bingo|${today()}`);
  const boards = [0, 1, 2, 3].map((n) => {
    const nine = seededShuffle(words, rnd).slice(0, 9);
    return h(
      'div',
      { class: 'bg-board', 'data-board': String(n + 1) },
      h('div', { class: 'bg-head', lang: 'en' }, h('b', {}, 'BINGO'), h('span', {}, `Player ${n + 1}: `, h('span', { class: 'ws-line' }))),
      h('div', { class: 'bg-grid' }, nine.map((w) => h('div', { class: 'bg-cell', 'data-word': w.text }, h('div', { class: 'bg-pic' }, wordPicture(w)), h('div', { class: 'bg-word', lang: 'en' }, w.text)))),
    );
  });
  const caller = h(
    'article',
    { class: 'ws-sheet pc-sheet bg-caller', lang: 'vi' },
    h('h2', {}, '🎱 Bingo cả nhà: cách chơi'),
    h(
      'ol',
      {},
      h('li', {}, 'Mỗi người một bảng. Cắt các thẻ nhỏ ở danh sách dưới (hoặc đọc theo danh sách).'),
      h('li', {}, 'Bố mẹ đọc to từng từ tiếng Anh theo thứ tự bất kỳ: “Can you find the … ?”. Ai có hình đó thì đặt một hạt đậu/đánh dấu vào ô.'),
      h('li', {}, 'Đủ 3 ô thẳng hàng (ngang, dọc hoặc chéo) thì hô “BINGO!” và đọc lại 3 từ đó bằng tiếng Anh.'),
      h('li', {}, 'Đổi vai: để bé làm người đọc từ. Ai cũng được khen, không có người thua.'),
    ),
    h('h3', {}, 'Danh sách từ để đọc'),
    h('div', { class: 'bg-list' }, words.map((w) => h('span', { class: 'bg-list-item', lang: 'en' }, h('span', { class: 'bg-list-pic' }, wordPicture(w)), h('span', { class: 'bg-list-txt' }, w.text, w.vi ? h('small', { class: 'bg-list-vi', lang: 'vi' }, w.vi) : null)))),
  );
  const sheets = [
    h('article', { class: 'ws-sheet pc-sheet bg-sheet' }, boards[0], boards[1]),
    h('article', { class: 'ws-sheet pc-sheet bg-sheet' }, boards[2], boards[3]),
    caller,
  ];
  return page('Bingo', `4 bảng Bingo (2 trang) + 1 trang cách chơi · ${words.length} từ`, back, `${topic.id}:bingo`, sheets);
}

/** A story the child made, as a little book: two A4 pages of four parts to cut out and staple. */
export function storyBook(story: Story, back: () => void): HTMLElement {
  const part = (cls: string, n: number, ...kids: HTMLElement[]) => h('div', { class: `sb-part ${cls}` }, ...kids, n ? h('span', { class: 'sb-num' }, String(n)) : null);
  const pic = (e: string, bix = false) => h('div', { class: 'sb-scene', 'aria-hidden': 'true' }, fixEmoji(e), bix ? new Bix({ size: 'sm', bubble: false }).setMood('happy').el : null);
  const parts = [
    part('is-cover', 0, h('div', { class: 'sb-title', lang: 'en' }, story.title), pic(story.icon), h('p', { class: 'sb-by', lang: 'en' }, 'by ', h('span', { class: 'ws-line' }))),
    ...story.pages.map((p, i) => part('', i + 1, pic(p.scene, p.bix), h('p', { class: 'sb-text', lang: 'en' }, p.text))),
    part('is-draw', 0, h('p', { class: 'sb-text', lang: 'en' }, 'The End'), h('div', { class: 'sb-draw' }), h('p', { class: 'sb-hint', lang: 'vi' }, 'Bé vẽ cảnh mình thích nhất')),
  ];
  const sheets = [parts.slice(0, 4), parts.slice(4)].map((four) => h('article', { class: 'ws-sheet pc-sheet', 'aria-label': 'Story book' }, h('div', { class: 'sb-grid' }, four)));
  return page('truyện', '2 trang A4. Cắt theo đường nét đứt, xếp bìa lên trên rồi bấm ghim cạnh trái.', back, `${story.id}:story`, sheets);
}
