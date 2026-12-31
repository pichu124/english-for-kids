/** Word book and dictionary: everything in the course, searchable by characters, pinyin, Vietnamese or Hán Việt. */
import { h } from '../../src/lib/dom';
import { say } from './audio';
import { lessons, search, words, type Word } from './content';
import { card } from './lesson';
import { addDays, BOXES, dayKey, get } from './store';
import { hanzi, iconBtn, listenBtns } from './ui';

export function dictScreen(): HTMLElement {
  const cards = get().cards, today = dayKey();
  const when = (zh: string) => { const c = cards[zh]; return !c ? 'chưa học' : c.due <= today ? 'ôn hôm nay' : c.due === addDays(1) ? 'ôn ngày mai' : `ôn ${c.due.slice(8)}/${c.due.slice(5, 7)}`; };
  const row = (w: Word) => {
    const li = h('li', { class: cards[w.zh] ? '' : 'new' }, hanzi(w.zh, w.py), h('button', { class: 'vi more', type: 'button', 'aria-expanded': 'false', onclick: (e: Event) => {
      const open = li.nextElementSibling?.classList.contains('detail');
      (e.currentTarget as HTMLElement).setAttribute('aria-expanded', String(!open));
      if (open) li.nextElementSibling!.remove(); else li.after(h('li', { class: 'detail' }, card(w)));
    } }, w.vi, w.hv ? h('small', {}, `Hán Việt: ${w.hv}`) : null, h('small', {}, when(w.zh))), iconBtn('play', `Nghe ${w.zh}`, () => void say(w.zh)));
    return li;
  };
  // a lesson's list is built when it is opened: 500 rows at once would be slow on an old phone
  const book = h('div', {}, lessons.map((l) => {
    const n = l.words.filter((w) => cards[w.zh]).length;
    const box: HTMLDetailsElement = h('details', { class: 'fold', ontoggle: () => { if (box.open && !box.querySelector('ul')) box.append(h('ul', { class: 'wordlist' }, l.words.map(row))); } }, h('summary', {}, h('span', {}, `Bài ${l.id}. ${l.titleVi}`), h('small', {}, `${n}/${l.words.length}`)));
    return box;
  }));
  const out = h('div', { 'aria-live': 'polite' });
  const input = h('input', { class: 'search', type: 'search', placeholder: 'Chữ Hán, pinyin hoặc tiếng Việt', 'aria-label': 'Tra từ', autocomplete: 'off', autocapitalize: 'off', spellcheck: false });
  input.addEventListener('input', () => {
    const on = !!input.value.trim();
    book.hidden = on;
    if (!on) return out.replaceChildren();
    const r = search(input.value);
    out.replaceChildren(...(r.words.length
      ? [h('ul', { class: 'wordlist' }, r.words.map(row))]
      : [h('p', { class: 'none' }, 'Không có trong sổ. App mới có từ của HSK 1 đến HSK 4.')]),
    ...(r.lines.length ? [h('h2', {}, 'Câu có từ này'), h('ul', { class: 'examples' }, r.lines.map((x) => h('li', {}, hanzi(x.zh, x.py), listenBtns(x.zh), h('p', { class: 'vi' }, x.vi, ' ', h('a', { href: `#/bai/${x.lesson}` }, `Bài ${x.lesson}`)))))] : []));
  });
  const learnt = Object.keys(cards).length;
  return h('main', { class: 'step page' }, h('header', { class: 'steph' }, h('h1', {}, 'Tra từ và sổ từ'), h('p', {}, `Đã học ${learnt}/${words.length} từ. Trả lời đúng thì từ quay lại sau ${BOXES.slice(1).join(', ')} ngày.`)), input, out, book);
}
