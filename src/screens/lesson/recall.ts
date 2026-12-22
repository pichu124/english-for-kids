import { h } from '../../lib/dom';
import { matchSpeech } from '../../lib/match';
import { sfx } from '../../lib/sfx';
import { confetti } from '../widgets';
import { micTurn } from '../mic';
import { actOut, type LessonUI, pick, PRAISE, wordCard } from './shared';

/**
 * "What's this?" (review of words known for a while): the child sees only the picture and says the
 * word alone — the step from "I know it when I hear it" to "I can say it". No word is said before,
 * nothing is wrong, and every word ends the same warm way: Bix says it in its sentence.
 */
export async function runRecall(ui: LessonUI): Promise<void> {
  const words = ui.topic.words.filter((w) => ui.topic.recall?.includes(w.id));
  for (const w of words) {
    const card = wordCard(w, { cls: 'word-card-md pop', label: false });
    const box = h('div', { class: 'speak recall', 'data-word': w.text }, card);
    ui.stage.replaceChildren(box);
    await ui.talk("What's this?", 'encourage', '❓');
    const r = await micTurn(ui.ctx, box, { expect: w.text, check: (alts) => matchSpeech(w.text, w.accept ?? [], alts).ok, tries: 1, again: () => void ui.bix.talk("What's this?", 'listen', '❓') });
    ui.guard();
    const alone = r.result === 'ok' || r.result === 'parent';
    if (alone) {
      ui.onAlone?.(w);
      sfx.success();
      confetti(document.body, 16);
    }
    actOut(card, w);
    await ui.talk(alone ? `${pick(PRAISE)} ${w.sentence}` : `${w.text}! ${w.sentence}`, 'happy', w.text);
    await ui.pause(300);
    ui.tick();
  }
}
