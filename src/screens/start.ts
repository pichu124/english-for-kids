import { landscape } from '../art/painted';
import { Bix } from '../art/bix';
import { h } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { applyPendingLevel, takePendingPart, takePendingUnit } from '../lib/level';
import { limitReached, setCounting } from '../lib/usage';
import type { Ctx } from '../router';
import { primeSpeech } from '../lib/tts';
import { getState, needsWelcome, profileAnimal, profiles, switchProfile } from '../lib/storage';

/** First screen: one big Play button. The tap also unlocks audio + speech on Android. */
export function startScreen(ctx: Ctx): HTMLElement {
  // first time on this device: the parents' set-up (one short card for a teacher's link)
  if (needsWelcome()) {
    queueMicrotask(() => ctx.go('welcome'));
    return h('main');
  }
  const bix = new Bix({ size: 'lg', bubble: false }).setMood('hello');
  const start = () => {
    primeSpeech(); // must happen inside the tap (Android drops the first line otherwise)
    sfx.unlock();
    sfx.tap();
    setCounting(true);
    applyPendingLevel();
    if (limitReached()) return ctx.go('rest');
    const unit = takePendingUnit();
    const part = takePendingPart();
    ctx.go(unit ? 'lesson' : 'home', unit ? { topic: unit, ...(part ? { part } : {}) } : {});
  };
  const kids = profiles();
  // Several children on this device: each taps their own animal to start.
  const play =
    kids.length > 1
      ? h(
          'div',
          { class: 'who' },
          kids.map((k, i) =>
            h(
              'button',
              {
                class: 'who-btn',
                'aria-label': k.name || `Player ${i + 1}`,
                'data-profile': k.id,
                onclick: () => {
                  switchProfile(k.id);
                  bix.wear(getState().outfit ?? {});
                  start();
                },
              },
              h('span', { class: 'who-animal', 'aria-hidden': 'true' }, profileAnimal(k.id)),
              h('span', { class: 'who-name' }, k.name || `Player ${i + 1}`),
            ),
          ),
        )
      : h('button', { class: 'btn btn-play', 'aria-label': 'Play', onclick: start }, h('span', { class: 'play-icon', 'aria-hidden': 'true' }));
  return h(
    'main',
    { class: 'start' },
    landscape(),
    h('div', { class: 'start-wrap' }, bix.el, h('div', { class: 'start-side' }, h('h1', { class: 'logo' }, 'Bix', h('span', {}, 'English')), play)),
  );
}
