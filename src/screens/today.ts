import { Bix } from '../art/bix';
import { storyById, topicById } from '../content';
import { h } from '../lib/dom';
import { REVIEW_ID, buildReview } from '../lib/review';
import { currentLevel } from '../lib/level';
import { sfx } from '../lib/sfx';
import { getState, update } from '../lib/storage';
import { completeTodayStep, currentStep, finishToday, resolveFun, startTodayStep, todayPlan, type TodayStep } from '../lib/today';
import { limitReached } from '../lib/usage';
import type { Ctx } from '../router';
import phonics from '../../content/phonics.json';
import talk from '../../content/talk.json';
import { confetti, homeButton } from './widgets';
import { sayNumber } from '../lib/numbers';
import { actById } from '../lib/lab';
import { lastLesson } from '../lib/memory';
import { missionLine, missionOf, tonightCard } from './tonight';

const GAME_NAME: Record<string, string> = { memory: 'Memory', balloons: 'Balloons', colour: 'Colour', who: 'Who Is Who?', riddle: 'Riddles', pairs: 'Which one?', clock: 'What time?', tower: "Bix's Tower", maths: 'Maths', sort: 'Sort it!', grammar: 'Grammar', tell: 'Tell Bix!', magic: 'Magic Words', teach: 'Teach Bix', quest: 'Adventures', shop: 'My Shop', film: 'Bix Films', echo: 'Echo' };

function label(st: TodayStep): { icon: string; text: string; say: string } {
  if (st.kind === 'hello') return { icon: '👋', text: 'Hello!', say: 'say hello' };
  if (st.kind === 'review') return { icon: '🔁', text: 'Review', say: 'review your words' };
  if (st.kind === 'lesson') {
    const t = topicById(st.id ?? '');
    if (st.part === 2) return { icon: '📖', text: `${t?.title ?? 'Lesson'} · Read`, say: `read and write ${t?.title ?? ''}` };
    if (st.visit === 2) return { icon: t?.icon ?? '⭐', text: `${t?.title ?? 'Lesson'} · Play`, say: 'play with our new words' };
    if (st.visit === 3) return { icon: t?.icon ?? '⭐', text: `${t?.title ?? 'Lesson'} · Say`, say: 'say our new words' };
    return { icon: t?.icon ?? '⭐', text: t?.title ?? 'Lesson', say: `learn ${t?.title ?? 'a new lesson'}` };
  }
  if (st.kind === 'talk') {
    const [k, id] = (st.id ?? '').split(':');
    if (k === 'phonics') return { icon: '🔊', text: phonics.sets.find((x) => x.id === id)?.title ?? 'Sounds', say: 'learn some letter sounds' };
    if (k === 'chat') {
      const c = talk.chats.find((x) => x.id === id);
      return { icon: c?.icon ?? '💬', text: c?.title ?? 'Talk', say: 'talk with me' };
    }
    if (k === 'tell') return { icon: '🤖', text: 'Tell Bix!', say: 'play a game' };
    if (k === 'teach') return { icon: '🎓', text: 'Teach Bix', say: 'teach me some words' };
    return { icon: '🎓', text: 'Speaking practice', say: 'practise speaking' };
  }
  if (st.kind === 'grow') return { icon: '🌱', text: 'Grow it!', say: 'make a sentence grow' };
  const [kind, id] = (st.id ?? '').split(':');
  if (kind === 'story') return { icon: '📚', text: storyById(id)?.title ?? 'Story', say: 'read a story' };
  if (kind === 'lab' || actById(id ?? '')?.game) return { icon: '🧠', text: actById(id)?.title ?? 'Brain Lab', say: 'play in my Brain Lab' };
  if (kind === 'game') return { icon: '🎮', text: GAME_NAME[id] ?? 'Game', say: 'play a game' };
  return { icon: '🎲', text: 'Story or game', say: 'play' };
}

/** The day's path: cards with ✓ for what is done, a big ▶ for what is next, a prize at the end. */
export function todayScreen(ctx: Ctx): HTMLElement {
  // count the finished day before looking at the clock: a child whose time runs out during the
  // last step still gets the star and the goodbye
  const plan = todayPlan();
  const justFinished = finishToday();
  const finished = !!getState().today?.finished;
  if (limitReached() && !justFinished) {
    queueMicrotask(() => ctx.go('rest'));
    return h('main');
  }
  const i = currentStep(plan);
  const unit = topicById(plan.steps.find((x) => x.kind === 'lesson')?.id ?? '') ?? lastLesson()?.topic;
  const bix = new Bix({ size: 'md' }).setMood(finished ? 'happy' : 'hello');

  const cards = plan.steps.map((st, k) => {
    const l = label(st);
    return h(
      'div',
      { class: `today-card ${st.done ? 'is-done' : k === i ? 'is-now' : 'is-later'}`, 'data-kind': st.kind },
      h('span', { class: 'today-icon', 'aria-hidden': 'true' }, l.icon),
      h('span', { class: 'today-label' }, l.text),
      st.done ? h('span', { class: 'today-check', 'aria-label': 'done' }, '✓') : null,
    );
  });
  const prize = h('div', { class: `today-card today-prize ${finished ? 'is-done' : 'is-later'}` }, h('span', { class: 'today-icon', 'aria-hidden': 'true' }, '🌟'), h('span', { class: 'today-label' }, 'Star'));

  const start = () => {
    const st = plan.steps[i];
    sfx.tap();
    startTodayStep(i);
    if (st.kind === 'hello') return ctx.go('circle');
    if (st.kind === 'review') {
      if (!buildReview(currentLevel().id)) {
        completeTodayStep(); // nothing due any more: skip it
        return ctx.go('today');
      }
      return ctx.go('lesson', { topic: REVIEW_ID });
    }
    if (st.kind === 'lesson') return ctx.go('lesson', { topic: st.id!, ...(st.part === 2 ? { part: '2' } : {}), ...(st.visit ? { visit: String(st.visit) } : {}) });
    if (st.kind === 'talk') {
      const [k, id] = (st.id ?? '').split(':');
      if (k === 'phonics') return ctx.go('phonics', { set: id });
      if (k === 'teach') return ctx.go('games', { game: 'teach' });
      if (k === 'tell') return ctx.go('games', { game: 'tell' });
      return ctx.go('talk', k === 'chat' ? { chat: id } : { mode: 'practice' });
    }
    if (st.kind === 'grow') return ctx.go('games', { game: 'grow' });
    const fun = st.id ?? resolveFun(plan);
    update((s) => (s.today!.steps[i].id = fun));
    const [kind, id] = fun.split(':');
    if (kind === 'story') return ctx.go('story', { story: id });
    if (kind === 'lab') return ctx.go('lab', { act: id });
    return ctx.go('games', { game: id });
  };

  const go = finished
    ? h('button', { class: 'btn btn-good today-go', 'aria-label': 'Home', onclick: () => (sfx.tap(), ctx.go('home')) }, h('span', { class: 'icon-home', style: 'width:40px' }), 'Home')
    : h('button', { class: 'btn btn-good today-go', 'aria-label': 'Go', onclick: () => Date.now() - shownAt > 600 && start() }, '▶ Go!');
  // a quick double tap on the previous "▶ Next" (same place) must not start the next activity unseen
  const shownAt = Date.now();

  setTimeout(async () => {
    if (!ctx.alive()) return;
    if (finished) {
      if (justFinished) {
        sfx.reward();
        confetti(document.body, 60);
      }
      const days = getState().todayDays ?? 1;
      await bix.talk(justFinished ? `Hooray! You did everything today! That is ${sayNumber(days)} ${days === 1 ? 'day' : 'days'}! See you tomorrow!` : 'You did everything today! Super!', 'happy', justFinished ? '🌟 You did it!' : '🌟 Done!');
      const m = justFinished ? missionOf(unit) : undefined;
      if (m && ctx.alive()) await bix.talk(missionLine(m), 'happy', m.icon);
      return;
    }
    const l = label({ ...plan.steps[i], id: plan.steps[i].id ?? (plan.steps[i].kind === 'fun' ? resolveFun(plan) : undefined) });
    const line = i === 0 ? `Here is today's plan! First, let's ${l.say}!` : `Great job! Next, let's ${l.say}!`;
    await bix.talk(line, 'happy', i === 0 ? "Today's plan!" : 'Next! ▶');
  }, 300);

  return h(
    'main',
    { class: `today ${finished ? 'is-over' : ''}` },
    h('header', { class: 'book-top' }, homeButton(ctx), h('h1', { class: 'world-title' }, 'Today'), h('div', { class: 'book-count' }, `⭐ ${getState().todayDays ?? 0}`)),
    h('div', { class: 'today-body' }, h('div', { class: 'today-bix' }, bix.el), h('div', { class: 'today-main' }, h('div', { class: 'today-path' }, [...cards, prize]), go, finished ? tonightCard(unit) : null)),
  );
}

/** "▶ Next" for the end of an activity started from Today (lesson, review, story, game). */
export function todayNextButton(ctx: Ctx): HTMLElement {
  // the activity is over when this button appears: leaving by 🏠 or the back button keeps the tick
  completeTodayStep();
  return h(
    'button',
    {
      class: 'btn btn-good today-next',
      'aria-label': 'Next',
      onclick: () => {
        sfx.tap();
        ctx.go('today');
      },
    },
    '▶ Next',
  );
}
