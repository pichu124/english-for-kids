/** Placement test: four questions per group of lessons, easy to hard. It stops at the first group that is not known. */
import { h, shuffle } from '../../src/lib/dom';
import { hanOf, lessons, words, type Lesson } from './content';
import { wordQuestion } from './lesson';
import { known } from './store';
import { btn, han, icon, others, quiz, type Question, poster } from './ui';

export const GROUPS = [[1, 5], [6, 9], [10, 13], [14, 17], [18, 21], [22, 25], [26, 29], [30, 34], [35, 40], [41, 46], [47, 53], [54, 60], [61, 70], [71, 80], [81, 90], [91, 100]].map(([a, b]) => lessons.filter((l) => +l.id >= a && +l.id <= b));
/** Known = at least 3 of 4 right. */
export const NEED = 3;
const unsure = { value: '?', label: () => 'Tôi không biết' };

export function groupQuestions(group: Lesson[]): Question[] {
  const mine = shuffle(words.filter((w) => group.some((l) => l.id === w.lesson) && !w.group));
  const qs = (['nghia', 'nghe', 'nghia'] as const).map((k, i) => wordQuestion(mine[i], k, words));
  const lines = group.flatMap((l) => l.dialogue.filter((d) => hanOf(d.zh).length > 4));
  const line = shuffle(lines)[0];
  qs.push({ answer: line.vi, prompt: () => h('div', {}, h('p', { class: 'ask' }, 'Câu này nghĩa là gì?'), h('p', {}, han(line.zh, 'mid'))), options: shuffle([line.vi, ...others(line.vi, lines.map((d) => d.vi), 3)]).map((v) => ({ value: v, label: () => v })) });
  return qs.map((q) => ({ ...q, why: undefined, options: [...q.options, unsure] }));
}

export function levelScreen(app: HTMLElement): void {
  const host = h('main', { class: 'step' }), bar = h('i', {});
  app.replaceChildren(h('div', { class: 'top' }, h('a', { class: 'ibtn', href: '#/', 'aria-label': 'Thoát' }, icon('close')), h('div', { class: 'segs' }, h('span', { class: 'seg now' }, bar)), h('span', { class: 'stepname' }, 'Trình độ')), host);
  const result = (passed: number) => {
    bar.style.setProperty('--p', '1');
    const before = GROUPS.slice(0, passed).flat(), next = lessons[before.length];
    const go = () => { location.hash = next ? `#/bai/${next.id}` : '#/'; };
    const title = !passed ? 'Bắt đầu từ bài 1' : next ? `Bạn vào được bài ${next.id}` : 'Bạn đã vững HSK 1 đến HSK 4';
    const mark = btn(next ? `Đánh dấu bài 1 đến ${before.length} là đã biết` : 'Đánh dấu tất cả là đã biết', () => { known(before.map((l) => l.id), before.flatMap((l) => l.words.map((w) => w.zh))); go(); }, 'main');
    host.replaceChildren(poster(next ? next.id : 'grad', [], 'done'), h('header', { class: 'steph' }, h('h1', {}, title), h('p', {}, !passed ? 'Nếu chưa quen thanh điệu, học phần Phát âm trước sẽ nhanh hơn.' : next ? `${next.titleVi}. ${next.goal}` : 'App dạy đến HSK 4. Bạn có thể ôn từ hoặc nghe lại hội thoại.')),
      passed ? h('div', { class: 'prose' }, h('p', {}, 'Nếu đánh dấu, từ của các bài đó vào sổ từ và quay lại rải rác, mỗi ngày khoảng 12 từ, để tìm ra từ nào bạn đã quên. Bài nào cũng vẫn mở học lại được.'), h('p', { class: 'small' }, 'Bài kiểm tra ngắn, chỉ đủ để chọn chỗ bắt đầu, không phải điểm HSK.')) : '',
      h('div', { class: 'foot' }, ...(passed ? [mark, btn(next ? `Vào bài ${next.id}, không đánh dấu` : 'Về trang đầu', go, 'ghost')] : [btn('Vào bài 1', go, 'main')])));
  };
  const run = (g: number, again = false): void => {
    if (g >= GROUPS.length) return result(g);
    quiz(host, groupQuestions(GROUPS[g]), (r) => { scrollTo(0, 0); if (r.right >= NEED) run(g + 1); else if (r.right === NEED - 1 && !again) run(g, true); else result(g); }, (p) => bar.style.setProperty('--p', String((g + p) / GROUPS.length)), true);
  };
  host.replaceChildren(poster('sign'), h('header', { class: 'steph' }, h('h1', {}, 'Bạn đang ở đâu?'), h('p', {}, `Từ 4 đến ${GROUPS.length * 4} câu, từ dễ đến khó. Gặp phần chưa biết là dừng, thường mất 2 đến 10 phút.`)), h('p', {}, 'Không chắc thì chọn "Tôi không biết", đoán mò sẽ xếp bạn vào bài quá khó.'), h('div', { class: 'foot' }, btn('Bắt đầu', () => run(0), 'main')));
}
