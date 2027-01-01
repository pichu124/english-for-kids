import missions from '../../content/missions.json';
import type { Topic } from '../content';
import { h } from '../lib/dom';
import { fixEmoji } from '../lib/emoji';
import { say } from '../lib/tts';

type Mission = { say: string; icon: string; vi: string };
/** A little thing to do away from the screen, about today's unit ("Find something red!"). */
export const missionOf = (t: Topic | undefined): Mission | undefined => (t ? (missions as Record<string, Mission>)[t.id] : undefined);
/** Finding things ends with showing them; the others are said as they are. */
export const missionLine = (m: Mission) => (/^(find|draw) /i.test(m.say) ? `${m.say} Show Mum or Dad!` : m.say);

/**
 * "Tối nay, 1 phút": one English sentence for the parents to ask at dinner, shown where a parent
 * picks up the tablet (the end of Today, the "Bix is asleep" screen) — no gate, nothing to log.
 * The text is the unit's own "Chơi cùng con" tip.
 */
export function tonightCard(t: Topic | undefined): HTMLElement | null {
  const tip = t?.parentTip;
  const m = missionOf(t);
  if (!t || !tip) return null;
  const ask = /\?\s*$/.test(tip.say);
  return h(
    'aside',
    { class: 'tonight', lang: 'vi' },
    m
      ? h(
          'div',
          { class: 'mission' },
          h('button', { class: 'mission-hear', 'aria-label': m.say, onclick: () => void say(missionLine(m)) }, h('span', { 'aria-hidden': 'true' }, fixEmoji(m.icon))),
          h('div', {}, h('b', { lang: 'en' }, missionLine(m)), h('p', { class: 'tonight-tip' }, m.vi)),
        )
      : null,
    h('p', { class: 'tonight-head' }, h('b', {}, `Bố mẹ ơi, ${ask ? 'hỏi con câu này' : 'nói với con câu này'} nhé:`), h('small', {}, ` ${t.icon} ${t.titleVi}`)),
    h(
      'p',
      { class: 'tonight-say' },
      h('button', { class: 'tonight-hear', 'aria-label': 'Nghe câu tiếng Anh', onclick: () => void say(tip.say) }, '🔊'),
      h('b', { lang: 'en' }, `“${tip.say}”`),
    ),
    h('p', { class: 'tonight-tip' }, tip.vi),
  );
}
