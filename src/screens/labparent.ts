import { h } from '../lib/dom';
import { EXPERIMENTS } from '../lib/experiments';
import { actsFor, playedAs, STRANDS, type Act } from '../lib/lab';
import { LEVELS, levelsWithContent } from '../content';
import { currentLevel } from '../lib/level';
import { labStep } from '../lib/labstep';
import { getState } from '../lib/storage';
import type { Ctx } from '../router';

const lvOf = (id: string) => Math.max(0, LEVELS.findIndex((l) => l.id === id));
const played = (a: Act) => getState().gamesPlayed?.[playedAs(a)] ?? 0;
/** How it goes, from the last rounds (right at the first try); null = too early to say. */
export function labState(a: { id: string }): 'well' | 'help' | 'ok' | null {
  const r = getState().lab?.[a.id];
  if (!r || r.asked < 5) return null;
  const share = r.right / r.asked;
  return share >= 0.8 ? 'well' : share < 0.5 ? 'help' : 'ok';
}
const STATE = { well: ['👍', 'làm tốt'], ok: ['🙂', 'đang quen dần'], help: ['🤝', 'nên làm cùng bé'] } as const;

/** One line for the weekly report. */
export function labWeek(n: number): string {
  if (!n) return 'Tuần này bé chưa vào 🧠 Brain Lab. Mỗi lượt khoảng 3 phút: quy luật, hình khối, nổi hay chìm…';
  const acts = actsFor(lvOf(currentLevel().id));
  const names = (s: 'well' | 'help') => acts.filter((a) => labState(a) === s).map((a) => a.vi);
  const well = names('well');
  const help = names('help');
  return `Tuần này bé làm ${n} hoạt động Brain Lab.${well.length ? ` Đang làm tốt: ${well.join(', ')}.` : ''}${help.length ? ` Nên làm cùng bé: ${help.join(', ')}.` : ''}`;
}

/** Parent area: what the child did in the Brain Lab, a printable sheet, experiments for home. */
export function labField(ctx: Ctx): HTMLElement {
  const acts = actsFor(lvOf(currentLevel().id));
  const level = h('select', { class: 'p-input', 'aria-label': 'Bậc của phiếu' }, levelsWithContent().map((l) => h('option', { value: l.id, selected: l.id === currentLevel().id }, l.nameVi))) as HTMLSelectElement;
  return h(
    'div',
    { class: 'p-lab' },
    h('p', { class: 'p-muted' }, 'Bé làm toán, tư duy và khoa học khi nghe và nói tiếng Anh. Nên là những điều bé đã hiểu bằng tiếng Việt: cái mới là tiếng Anh. Phần này không thay môn Toán ở trường.'),
    h(
      'div',
      { class: 'p-lab-grid' },
      STRANDS.map((s) =>
        h(
          'section',
          { class: 'p-lab-strand' },
          h('h3', {}, `${s.icon} ${s.vi}`),
          h(
            'ul',
            {},
            acts
              .filter((a) => a.strand === s.id)
              .map((a) => {
                const st = labState(a);
                const step = labStep(a.id, a.from);
                return h('li', { 'data-act': a.id }, h('b', { lang: 'en' }, a.title), ` (${a.vi}): `, played(a) ? `${played(a)} lượt` : 'chưa chơi', st ? h('span', { class: `p-lab-state is-${st}` }, ` ${STATE[st][0]} ${STATE[st][1]}`) : null, step ? h('span', { class: 'p-lab-step' }, step > 0 ? ' ⬆️ đang khó hơn bậc' : ' ⬇️ đang dễ hơn bậc') : null);
              }),
            s.id === 'home' ? h('li', {}, h('b', { lang: 'en' }, 'Try it!'), ' (thí nghiệm nhỏ): ', getState().gamesPlayed?.['lab-try'] ? `${getState().gamesPlayed!['lab-try']} lượt` : 'chưa làm') : null,
          ),
        ),
      ),
    ),
    h('p', { class: 'p-muted' }, 'Nhận xét tính theo số câu bé làm đúng ngay lần đầu trong khoảng 30 câu gần nhất, không phải điểm. Bix tự chỉnh độ khó riêng từng trò: hai lượt liền làm tốt thì khó hơn một nấc, lượt nào thấy khó thì dễ lại ngay. Đổi bậc học thì mọi trò về đúng bậc mới.'),
    h('div', { class: 'p-row' }, level, h('button', { class: 'p-btn p-btn-main', 'data-ws': 'lab', onclick: () => ctx.go('worksheet', { kind: 'lab', level: level.value }) }, '🖨️ Phiếu toán & tư duy')),
    h(
      'details',
      { class: 'p-details p-lab-try' },
      h('summary', {}, `🧪 ${EXPERIMENTS.length} thí nghiệm làm tại nhà (đồ cần chuẩn bị, giải thích)`),
      EXPERIMENTS.map((x) =>
        h(
          'article',
          { class: 'p-lab-exp' },
          h('h4', {}, `${x.icon} ${x.vi.title} · `, h('span', { lang: 'en' }, x.title)),
          h('p', {}, h('b', {}, 'Chuẩn bị: '), x.vi.need),
          h('ol', { lang: 'en' }, x.steps.map(([, t]) => h('li', {}, t))),
          h('p', {}, h('b', {}, 'Hỏi bé: '), h('i', { lang: 'en' }, x.ask)),
          h('p', {}, h('b', {}, 'Vì sao: '), x.vi.why),
          x.vi.careful ? h('p', { class: 'p-lab-care' }, `⚠️ ${x.vi.careful}`) : null,
        ),
      ),
    ),
  );
}
