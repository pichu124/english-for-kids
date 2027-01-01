import { definable, writable, type Word } from '../../content';
import { recordTap } from '../../lib/adapt';
import { h, shuffle } from '../../lib/dom';
import { letterName } from '../../lib/letters';
import { markSpelled, noteSlip } from '../../lib/progress';
import { recordIfDue } from '../../lib/review';
import { sfx } from '../../lib/sfx';
import { wordKey } from '../../lib/storage';
import { say } from '../../lib/tts';
import { confetti } from '../widgets';
import { actOut, pick, PRAISE, wordPicture, type LessonUI } from './shared';

export const WRITE_WORDS = 3;
export const writeWords = (words: Word[]) => shuffle(words.filter(writable)).slice(0, WRITE_WORDS);
export const defineWords = (words: Word[]) => shuffle(words.filter(definable)).slice(0, WRITE_WORDS);
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('');

/**
 * Step "write" (Movers): look at the picture and type the word on a big a–z keyboard —
 * no letters given. A wrong letter is not typed; it wiggles. After two slips at the
 * same place the right key glows. 🔊 says the word.
 */
export async function runWrite(ui: LessonUI): Promise<void> {
  const list = writeWords(ui.topic.words);
  if (!list.length) return;
  await ui.talk("Let's write! Look and type the word.", 'happy', 'Write it! ⌨️');
  await typeWords(ui, list, (w) => ({ shown: h('div', { class: 'read-pic spell-pic' }, wordPicture(w)), hearText: w.text, cls: '' }));
}

/**
 * Step "define" (Flyers, "read and write"): read a short definition — "You can see old
 * and interesting things here." — and type the word (museum). 🔊 reads the definition,
 * never the word. Same keyboard and gentle hints as "write".
 */
export async function runDefine(ui: LessonUI): Promise<void> {
  const list = defineWords(ui.topic.words);
  if (!list.length) return;
  await ui.talk('Read and write! What is it?', 'happy', 'Read and write 📝');
  await typeWords(ui, list, (w) => ({ shown: h('p', { class: 'def-card', lang: 'en' }, w.def!), hearText: w.def!, cls: 'define' }));
}

async function typeWords(ui: LessonUI, list: Word[], show: (w: Word) => { shown: HTMLElement; hearText: string; cls: string }): Promise<void> {
  for (const target of list) {
    const word = target.text.toLowerCase();
    const { shown: pic, hearText, cls } = show(target);
    const boxes = word.split('').map(() => h('span', { class: 'spell-slot wr-box' }));
    const allKeys = LETTERS.map((c) => h('button', { class: 'wr-key', 'data-key': c, 'aria-label': c, lang: 'en' }, c));
    const hear = h('button', { class: 'btn btn-round btn-sun btn-ear', 'aria-label': 'Listen' }, h('span', { class: 'icon-speaker' }));
    ui.stage.replaceChildren(
      h('div', { class: `write ${cls}`, 'data-word': word }, h('div', { class: 'spell-top' }, pic, hear), h('div', { class: `spell-slots ${word.length > 8 ? 'is-long' : ''}` }, boxes), h('div', { class: 'wr-keys' }, allKeys)),
    );
    if (cls === 'define') void say(hearText);
    let slips = 0;
    let here = 0;
    let typed = { key: '', at: 0 };
    for (let i = 0; i < word.length; ) {
      const tapped = await ui.tapAny<HTMLElement>([...allKeys, hear]);
      if (tapped === hear) {
        sfx.tap();
        await say(hearText);
        continue;
      }
      const c = tapped.dataset.key!;
      if (c !== word[i] && c === typed.key && Date.now() - typed.at < 350) continue; // a finger that bounced, not a mistake
      if (c === word[i]) {
        typed = { key: c, at: Date.now() };
        sfx.pop();
        allKeys.forEach((k) => k.classList.remove('is-hint'));
        boxes[i].textContent = c;
        boxes[i].classList.add('is-filled', 'pop');
        void say(letterName(c));
        i++;
        here = 0;
        continue;
      }
      sfx.soft();
      slips++;
      here++;
      tapped.classList.remove('shake');
      void tapped.offsetWidth;
      tapped.classList.add('shake');
      if (here >= 2) allKeys.find((k) => k.dataset.key === word[i])?.classList.add('is-hint');
    }
    ui.guard();
    sfx.success();
    confetti(document.body, 14);
    actOut(pic, target);
    recordTap(slips === 0);
    if (slips === 0) markSpelled(ui.topic.id, target.id);
    else noteSlip(wordKey(ui.topic.id, target.id));
    recordIfDue(wordKey(ui.topic.id, target.id), slips === 0);
    await ui.talk(`${target.text}! ${pick(PRAISE)}`, 'happy', `${target.text}! ⭐`);
    await ui.pause(300);
    ui.tick();
  }
}
