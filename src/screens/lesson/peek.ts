import { playPromptFor, type Word } from '../../content';
import { h, shuffle } from '../../lib/dom';
import { sfx } from '../../lib/sfx';
import { confetti } from '../widgets';
import { actOut, type LessonUI, PRAISE, pick, wordPicture } from './shared';

/** How many things are looked for (a small child's patience). */
export const peekRounds = (words: Word[]): number => Math.min(4, words.length);

/**
 * Second day of a unit for 3–5 years: the words hide in boxes, Bix looks for one of them. Every box
 * opened says what is in it, so looking in "another" box is hearing one more word: nothing counts
 * as a miss. The boxes keep their places, so after a few rounds the child remembers where to look.
 */
export async function runPeek(ui: LessonUI): Promise<void> {
  const words = shuffle(ui.topic.words).slice(0, 6);
  const rounds = shuffle(words).slice(0, peekRounds(words));
  const boxes = words.map((w, i) => {
    const b = h('button', { class: 'peek-box pop', 'data-id': w.id, 'aria-label': `Box ${i + 1}` }, h('span', { class: 'peek-in' }, wordPicture(w)), h('span', { class: 'peek-lid', 'aria-hidden': 'true' }));
    return { w, b };
  });
  const again = h('button', { class: 'btn btn-round btn-sun btn-ear', 'aria-label': 'Listen again' }, h('span', { class: 'icon-speaker' }));
  ui.stage.replaceChildren(h('div', { class: `peek ${words.length > 4 ? 'is-wide' : ''}`, 'data-find': '' }, h('div', { class: 'peek-boxes', style: `--n:${Math.ceil(words.length / 2)}` }, boxes.map((x) => x.b)), again));
  const root = ui.stage.firstElementChild as HTMLElement;
  await ui.talk('Peekaboo! Open the boxes!', 'happy', 'Peekaboo! 📦');

  for (const target of rounds) {
    boxes.forEach((x) => x.b.classList.remove('is-open', 'is-found'));
    root.dataset.find = target.id;
    const prompt = playPromptFor(ui.topic, target);
    void ui.talk(prompt, 'idle').catch(() => undefined);
    for (;;) {
      const el = await ui.tapAny<HTMLElement>([...boxes.map((x) => x.b), again]);
      if (el === again) {
        sfx.tap();
        void ui.talk(prompt, 'idle').catch(() => undefined);
        continue;
      }
      const { w, b } = boxes.find((x) => x.b === el)!;
      const name = `${w.text[0].toUpperCase()}${w.text.slice(1)}!`;
      b.classList.add('is-open');
      actOut(b, w);
      if (w.id === target.id) {
        b.classList.add('is-found');
        sfx.success();
        confetti(document.body, 12);
        await ui.talk(`${pick(PRAISE)} ${name}`, 'happy');
        await ui.pause(500);
        break;
      }
      sfx.pop();
      void ui.talk(`${name} ${prompt}`, 'happy', `${name} 👀`).catch(() => undefined);
    }
    ui.tick();
  }
}
