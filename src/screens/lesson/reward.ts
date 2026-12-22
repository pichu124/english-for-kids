import { blockSVG } from '../../art/blocks';
import { fromHTML, h } from '../../lib/dom';
import { sfx } from '../../lib/sfx';
import { dayLog, today, update } from '../../lib/storage';
import { scheduleUnit } from '../../lib/review';
import { lessonsDone } from '../../lib/progress';
import { ITEMS } from '../../art/outfit';
import { confetti } from '../widgets';
import { fixEmoji } from '../../lib/emoji';
import { completeTodayStep, todayRunning } from '../../lib/today';
import { todayNextButton } from '../today';
import type { LessonUI } from './shared';
import { hasPart2 } from '../../content';

/** Step 4 — Reward: one building block for "My World". */
export async function runReward(ui: LessonUI, part: 1 | 2 = 1): Promise<void> {
  const t = ui.topic;
  update((s) => {
    const tp = (s.topics[t.id] ??= { completed: 0 });
    if (part === 2) tp.readDone = (tp.readDone ?? 0) + 1;
    else tp.completed++;
    tp.lastDone = today();
    s.blocks.inventory[t.id] = (s.blocks.inventory[t.id] ?? 0) + 1;
    s.blocks.totalEarned++;
    dayLog().lessons++;
  });
  scheduleUnit(t);

  const block = h('div', { class: 'reward-block' }, fromHTML(blockSVG(t.block.style, t.block.color)));
  const chest = h('div', { class: 'reward-chest', 'aria-hidden': 'true' }, h('div', { class: 'chest-lid' }), h('div', { class: 'chest-box' }));
  const world = h('button', { class: 'btn btn-sun', 'aria-label': 'My World' }, `${fixEmoji('🧱')} My World`);
  const home = h('button', { class: 'btn btn-good', 'aria-label': 'Home' }, h('span', { class: 'icon-home', style: 'width:36px' }), 'Home');
  const newItem = ITEMS.find((i) => i.at === lessonsDone());
  const clothes = newItem ? h('button', { class: 'btn btn-sun', 'aria-label': 'Bix' }, `${newItem.icon} New for Bix!`) : null;
  // Started from Today: one big "Next" instead of World/Home.
  const next = todayRunning() ? todayNextButton(ui.ctx) : null;
  // Part 1 done and the unit has Read & Write: offer it right here (no trip back to the map).
  const part2 = !next && part === 1 && hasPart2(t) ? h('button', { class: 'btn btn-accent btn-part2', 'aria-label': 'Read and Write' }, '📖 Read & Write') : null;
  const actions = h('div', { class: 'reward-actions', hidden: true }, clothes, ...(next ? [next] : [part2, world, home].filter((b): b is HTMLButtonElement => !!b)));
  ui.stage.replaceChildren(h('div', { class: 'reward' }, h('div', { class: 'reward-stage' }, chest, block), h('div', { class: 'reward-name' }, t.block.name), actions));

  sfx.reward();
  confetti(document.body, 40);
  await ui.pause(150);
  chest.classList.add('is-open');
  block.classList.add('is-out');
  await ui.talk(part === 2 ? 'You can read and write it! Here is a block for you!' : 'You did it! Here is a block for you!', 'happy', part === 2 ? '📖✏️ You did it!' : 'You did it!');
  actions.hidden = false;
  actions.classList.add('pop');
  // the buttons work while Bix is still talking
  if (clothes) void ui.talk('And new clothes for me!', 'happy').catch(() => undefined);

  if (next) {
    // the Next button navigates by itself; the clothes button still works
    if (clothes) {
      await ui.tap(clothes);
      sfx.tap();
      completeTodayStep(); // the lesson is done even if the child goes to see the new clothes
      ui.ctx.go('wardrobe');
    }
    return;
  }
  const tapped = await ui.tapAny([clothes, part2, world, home].filter((b): b is HTMLButtonElement => !!b));
  sfx.tap();
  if (tapped === clothes) ui.ctx.go('wardrobe');
  else if (tapped === part2) ui.ctx.go('lesson', { topic: t.id, part: '2', t: String(Date.now()) });
  else ui.ctx.go(tapped === world ? 'world' : 'home', tapped === world ? { fresh: t.id } : {});
}

/** End of a review session: no block, just a big star and back home. */
export async function runReviewReward(ui: LessonUI): Promise<void> {
  update(() => dayLog().lessons++);
  const star = h('div', { class: 'review-star pop', 'aria-hidden': 'true' }, '🌟');
  const home = h('button', { class: 'btn btn-good', 'aria-label': 'Home' }, h('span', { class: 'icon-home', style: 'width:36px' }), 'Home');
  const next = todayRunning() ? todayNextButton(ui.ctx) : null;
  const tapped = next ? null : ui.tap(home);
  tapped?.catch(() => undefined);
  ui.stage.replaceChildren(h('div', { class: 'reward' }, star, h('div', { class: 'reward-name' }, 'Great remembering!'), h('div', { class: 'reward-actions' }, next ?? home)));
  sfx.reward();
  confetti(document.body, 30);
  await ui.talk('Great remembering! You are a star!', 'happy', 'You are a star!');
  if (next) return;
  await tapped;
  sfx.tap();
  ui.ctx.go('home');
}
