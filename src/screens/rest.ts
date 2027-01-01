import { Bix } from '../art/bix';
import { h } from '../lib/dom';
import { say } from '../lib/tts';
import type { Ctx } from '../router';
import { parentButton, whoButton } from './widgets';
import { lastLesson } from '../lib/memory';
import { tonightCard } from './tonight';

/** Shown when today's time limit is used up. */
export function restScreen(ctx: Ctx): HTMLElement {
  // Bix waves goodbye first, then falls asleep: an ending, not a door slammed shut
  const bix = new Bix({ size: 'lg' }).setMood('hello');
  bix.show('Time to rest! See you tomorrow!');
  setTimeout(async () => {
    if (!ctx.alive()) return;
    await say('Time to rest! See you tomorrow!');
    if (ctx.alive()) setTimeout(() => ctx.alive() && bix.setMood('sleep'), 1500);
  }, 400);
  return h(
    'main',
    { class: 'rest' },
    parentButton(ctx),
    whoButton(ctx),
    h('div', { class: 'rest-wrap' }, bix.el),
    tonightCard(lastLesson()?.topic),
    h('button', { class: 'btn rest-night', 'aria-label': 'Bedtime', onclick: () => ctx.go('sleep') }, '🌙 ', h('span', { lang: 'vi' }, 'Nghe kể chuyện')),
    h('p', { class: 'parent-note' }, 'Hết giờ học hôm nay. Bố mẹ có thể thêm giờ trong khu vực bố mẹ.'),
  );
}
