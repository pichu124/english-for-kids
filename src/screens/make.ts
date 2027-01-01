import { Bix } from '../art/bix';
import { h, wait } from '../lib/dom';
import { fixEmoji } from '../lib/emoji';
import { currentLevel } from '../lib/level';
import { ASKS, buildMine, saveMine, toldLong } from '../lib/mystory';
import { sfx } from '../lib/sfx';
import { say } from '../lib/tts';
import { limitReached } from '../lib/usage';
import type { Ctx } from '../router';
import { confetti, homeButton } from './widgets';

/** ✏️ Make a story: four questions with pictures, then the child's own book opens. */
export function makeScreen(ctx: Ctx): HTMLElement {
  if (limitReached()) {
    queueMicrotask(() => ctx.go('rest'));
    return h('main');
  }
  const level = currentLevel();
  const picked: string[] = [];
  const bix = new Bix({ size: 'sm', bubble: false }).setMood('hello');
  const shelf = h('button', { class: 'btn btn-round btn-sun', 'aria-label': 'Stories', onclick: () => (sfx.tap(), ctx.go('stories')) }, '📚');
  // the story so far: what was chosen stays in view; tap one to choose it again
  const strip = h('div', { class: 'mk-strip' });
  const stage = h('div', { class: 'mk-stage' });
  let busy = false;

  const show = (first = false) => {
    const i = picked.length;
    strip.replaceChildren(
      ...ASKS.map((q, k) => {
        const x = q.list.find((o) => o.id === picked[k]);
        return x
          ? h('button', { class: 'mk-spot is-full', 'aria-label': `Change: ${x.say}`, onclick: () => !busy && (sfx.tap(), picked.splice(k), show()) }, fixEmoji(x.icon))
          : h('span', { class: `mk-spot ${k === i ? 'is-now' : ''}`, 'aria-hidden': 'true' }, '?');
      }),
    );
    const q = ASKS[i];
    const cards = q.list.map((x) => {
      const c = h('button', { class: 'mk-card', 'data-pick': x.id, 'aria-label': x.say }, h('span', { class: 'mk-icon', 'aria-hidden': 'true' }, fixEmoji(x.icon)), level.showText ? h('span', { class: 'mk-word', lang: 'en' }, x.say.replace(/[!.].*$/, '')) : null);
      c.addEventListener('click', async () => {
        if (busy || !ctx.alive()) return;
        busy = true;
        sfx.pop();
        c.classList.add('is-right');
        cards.forEach((o) => o !== c && o.classList.add('is-faded'));
        await say(x.say);
        if (!ctx.alive()) return;
        picked.push(x.id);
        busy = false;
        if (picked.length < ASKS.length) show();
        else void done();
      });
      return c;
    });
    stage.replaceChildren(
      h('div', { class: 'mk-ask' }, h('div', { class: 'mk-bix' }, bix.el), h('button', { class: 'btn btn-round btn-sun btn-ear', 'aria-label': 'Listen again', onclick: () => (sfx.tap(), void say(q.ask)) }, h('span', { class: 'icon-speaker' })), level.showText ? h('p', { class: 'mk-q', lang: 'en' }, q.ask) : null),
      h('div', { class: `mk-cards is-${q.list.length}` }, cards),
    );
    void bix.talk(first ? `Let's make a story! ${q.ask}` : q.ask, 'idle');
  };

  const done = async () => {
    busy = true;
    const [who, where, what, end] = picked;
    const m = saveMine({ who, where, what, end }, toldLong(level.id));
    const b = buildMine(m, level.id)!;
    sfx.reward();
    confetti(document.body, 40);
    stage.replaceChildren(h('div', { class: 'mk-cover pop' }, h('span', { class: 'mk-cover-pics', 'aria-hidden': 'true' }, `${fixEmoji(b.icon)}${fixEmoji(ASKS[2].list.find((x) => x.id === what)!.icon)}`), h('span', { class: 'mk-cover-title', lang: 'en' }, b.title)));
    await say(`Here is your story! ${b.title}.`);
    await wait(500);
    if (ctx.alive()) ctx.go('story', { mine: m.id });
  };

  setTimeout(() => ctx.alive() && show(true), 200);
  return h('main', { class: 'make' }, h('header', { class: 'book-top' }, homeButton(ctx), shelf, h('h1', { class: 'world-title' }, 'Make a story'), strip), stage);
}
