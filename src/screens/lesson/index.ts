import { Bix } from '../../art/bix';
import { gapCount, hasPart2, levelById, partSteps, sentenceCount, topicById, type StepType } from '../../content';
import { h } from '../../lib/dom';
import { limitReached } from '../../lib/usage';
import { currentLevel } from '../../lib/level';
import { buildPrep, buildReview, PREP_ID, recordIfDue, recordReview, REVIEW_ID } from '../../lib/review';
import { markKnown, noteSlip, unSlip } from '../../lib/progress';
import { getState, today, update, wordKey } from '../../lib/storage';
import { runReviewReward } from './reward';
import type { Ctx } from '../../router';
import { inVisits, VISIT_STEPS, type Visit } from '../../lib/today';
import { homeButton } from '../widgets';
import { runListen } from './listen';
import { runPlay } from './play';
import { runRecall } from './recall';
import { peekRounds, runPeek } from './peek';
import { runDoIt } from './doit';
import { runChant } from './chant';
import { readRounds, runRead } from './read';
import { runSpell, spellWords } from './spell';
import { runSentence } from './sentence';
import { defineWords, runDefine, runWrite, writeWords } from './write';
import { runText } from './text';
import { runGap } from './gap';
import { runReward } from './reward';
import { Aborted, makeUI } from './shared';
import { runSpeak } from './speak';

export function lessonScreen(ctx: Ctx): HTMLElement {
  // review (words due) and practice before the test (hardest words) are both built on the fly
  const review = ctx.params.topic === REVIEW_ID ? buildReview(currentLevel().id) : ctx.params.topic === PREP_ID ? buildPrep(currentLevel().id) : null;
  const topic = review ? review.topic : topicById(ctx.params.topic ?? '');
  if (!topic || limitReached()) {
    queueMicrotask(() => ctx.go(topic ? 'rest' : 'home'));
    return h('main');
  }

  const level = levelById(topic.level)!;
  // Starters units come in two parts: 1 = Listen & Say, 2 = Read & Write.
  const part: 1 | 2 = !review && ctx.params.part === '2' && hasPart2(topic) ? 2 : 1;
  // from Today, 3–5 years: a third of the unit (listen / play / say); from the map: all of it
  const visit = !review && inVisits(topic.level) && /^[123]$/.test(ctx.params.visit ?? '') ? (Number(ctx.params.visit) as Visit) : undefined;
  const steps = review ? topic.steps : visit ? VISIT_STEPS[visit].filter((s) => s !== 'chant' || topic.chant) : partSteps(topic, part);
  const STEP_ICON: Record<StepType, string> = { listen: '👂', say: '🎤', 'tap-picture': '🎯', 'do-it': '🤸', chant: '🥁', read: '📖', spell: '🔤', sentence: '✍️', write: '⌨️', text: '📃', gap: '🧩', define: '📝', recall: '🗣️', peek: '📦' };
  const STEP_UNITS: Record<StepType, number> = { listen: topic.words.length, say: topic.words.length, 'tap-picture': topic.playRounds ?? level.playRounds, 'do-it': topic.actions.length, chant: (topic.chant?.lines.length ?? 0) * 2, read: readRounds(topic.words), spell: spellWords(topic.words).length, sentence: sentenceCount(topic.words), write: writeWords(topic.words).length, text: topic.text?.questions.length ?? 0, gap: topic.gaps?.length ? Math.min(3, topic.gaps.length) : gapCount(topic.words), define: defineWords(topic.words).length, recall: topic.recall?.length ?? 0, peek: peekRounds(topic.words) };
  const total = steps.reduce((n, s) => n + STEP_UNITS[s], 0);
  let done = 0;
  const fill = h('div', { class: 'progress-fill' });
  const stepIcons = [...steps.map((s) => STEP_ICON[s]), '🎁'].map((icon) => h('span', { class: 'progress-step' }, icon));
  const bar = h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': total }, h('div', { class: 'progress-track' }, fill), h('div', { class: 'progress-steps' }, stepIcons));
  const bix = new Bix({ size: 'md' }).setMood('hello');
  const stage = h('section', { class: 'stage' });
  const parentBar = h('div', { class: 'parent-slot' });

  const el = h(
    'main',
    { class: 'lesson', style: `--topic:${topic.color}` },
    h('header', { class: 'lesson-top' }, homeButton(ctx), bar, h('div', { class: 'lesson-topic' }, topic.icon)),
    h('div', { class: 'lesson-body' }, h('div', { class: 'lesson-bix' }, bix.el), stage),
    parentBar,
  );

  const ui = makeUI({
    ctx,
    topic,
    level,
    bix,
    stage,
    parentBar,
    setStep(i) {
      stepIcons.forEach((s, j) => {
        s.classList.toggle('is-current', j === i);
        s.classList.toggle('is-past', j < i);
      });
    },
    onPlayResult: (w, firstTry) => {
      const key = review ? review.keys.get(w.id) ?? '' : wordKey(topic.id, w.id);
      if (!firstTry) noteSlip(key);
      if (ctx.params.topic === PREP_ID) {
        // extra practice: never pushes the review far into the future; right first time = one slip less
        recordIfDue(key, firstTry);
        if (firstTry) unSlip(key);
      } else if (review) recordReview(key, firstTry);
      else if (firstTry) markKnown(topic.id, w.id);
    },
    onAlone: (w) => update((s) => ((s.words[review?.keys.get(w.id) ?? wordKey(topic.id, w.id)] ??= { said: false, tries: 0 }).alone = today())),
    tick() {
      done = Math.min(total, done + 1);
      fill.style.width = `${(done / total) * 100}%`;
      bar.setAttribute('aria-valuenow', String(done));
    },
  });

  (async () => {
    try {
      await ui.pause(300);
      const RUN: Record<StepType, (u: typeof ui) => Promise<void>> = { listen: runListen, say: runSpeak, 'tap-picture': runPlay, 'do-it': runDoIt, chant: runChant, read: runRead, spell: runSpell, sentence: runSentence, write: runWrite, text: runText, gap: runGap, define: runDefine, recall: runRecall, peek: runPeek };
      // left half-way today (time was up, the tablet was closed): go on from that step
      const key = `${topic.id}#${part}${visit ? `v${visit}` : ''}`;
      const at = getState().lessonAt;
      const from = !review && at?.key === key && at.day === today() && at.step < steps.length ? at.step : 0;
      if (from) {
        done = steps.slice(0, from).reduce((n, s) => n + STEP_UNITS[s], 0) - 1;
        ui.tick();
      }
      for (const [i, step] of steps.entries()) {
        if (i < from) continue;
        if (!review && i) update((s) => void (s.lessonAt = { key, step: i, day: today() }));
        ui.setStep(i);
        if (i > from) stage.replaceChildren(); // the last card of the step before must not look tappable
        await RUN[step](ui);
      }
      ui.setStep(steps.length);
      if (!review) update((s) => void delete s.lessonAt);
      await (review ? runReviewReward(ui) : runReward(ui, part));
    } catch (e) {
      if (!(e instanceof Aborted)) console.error(e);
    }
  })();

  return el;
}
