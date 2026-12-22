import { playPromptFor, type Word } from '../../content';
import { h, shuffle } from '../../lib/dom';
import { sfx } from '../../lib/sfx';
import { confetti } from '../widgets';
import { choicesFor, hintAfter, recordTap } from '../../lib/adapt';
import { actOut, type LessonUI, PRAISE, pick, wordCard } from './shared';


/** Step 3 — Play: Bix says a word, the child taps the right picture. */
export async function runPlay(ui: LessonUI): Promise<void> {
  await ui.talk("Let's play a game! Listen and touch.", 'happy', "Let's play!");

  const words = ui.topic.words;
  const PLAY_ROUNDS = ui.topic.playRounds ?? ui.level.playRounds;
  // Each word once (repeat if a topic has fewer than 6 words).
  let order: Word[] = [];
  while (order.length < PLAY_ROUNDS) order = order.concat(shuffle(words));
  order = order.slice(0, PLAY_ROUNDS);
  for (let round = 0; round < PLAY_ROUNDS; round++) {
    const nOptions = choicesFor(ui.level, words.length);
    const target = order[round];
    const others = shuffle(words.filter((w) => w.id !== target.id && w.text !== target.text)).slice(0, nOptions - 1);
    const options = shuffle([target, ...others]);
    const cards = options.map((w) => {
      const c = wordCard(w, { label: false, cls: 'word-card-play pop' });
      c.dataset.id = w.id;
      return c;
    });
    const again = h('button', { class: 'btn btn-round btn-sun btn-ear', 'aria-label': 'Listen again' }, h('span', { class: 'icon-speaker' }));
    const stars = h('div', { class: 'play-stars', 'aria-hidden': 'true' }, Array.from({ length: PLAY_ROUNDS }, (_, i) => h('span', { class: i < round ? 'on' : '' }, '★')));
    ui.stage.replaceChildren(h('div', { class: 'play' }, h('div', { class: 'play-cards' }, cards), h('div', { class: 'play-side' }, again, stars)));

    const prompt = playPromptFor(ui.topic, target);
    // the cards work while Bix is still talking: a quick child is never ignored
    const askedAt = Date.now();
    void ui.talk(prompt, 'idle').catch(() => undefined); // leaving the lesson is handled by tapAny below
    let misses = 0;
    for (;;) {
      const tapped = await ui.tapAny<HTMLElement>([...cards, again]);
      if (tapped === again) {
        sfx.tap();
        void ui.talk(prompt, 'idle').catch(() => undefined);
        continue;
      }
      if (tapped.dataset.id === target.id) {
        sfx.success();
        tapped.classList.add('is-right');
        actOut(tapped, target);
        cards.forEach((c) => c !== tapped && c.classList.add('is-faded'));
        stars.children[round]?.classList.add('on');
        confetti(document.body, 14);
        ui.onPlayResult?.(target, misses === 0);
        recordTap(misses === 0);
        await ui.talk(`${pick(PRAISE)} ${target.text}!`, 'happy');
        await ui.pause(500);
        break;
      }
      // Not this one — gentle wobble, no "wrong".
      sfx.soft();
      const early = Date.now() - askedAt < 900; // tapped before hearing the word: does not count
      tapped.classList.remove('shake');
      void tapped.offsetWidth;
      tapped.classList.add('shake');
      if (early) continue;
      misses++;
      if (misses >= hintAfter()) cards.find((c) => c.dataset.id === target.id)?.classList.add('is-hint');
      void ui.talk(`Try again! ${prompt}`, 'encourage', 'Try again!').catch(() => undefined);
    }
    ui.tick();
  }
}
