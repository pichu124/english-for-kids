import { Bix } from '../art/bix';
import { levelById, storiesOfLevel, storyById, topicById, type Story, type Word } from '../content';
import { h, shuffle, wait } from '../lib/dom';
import { currentLevel } from '../lib/level';
import { countActivity, markKnown } from '../lib/progress';
import { choicesFor, hintAfter, recordTap } from '../lib/adapt';
import { canRecord } from '../lib/recorder';
import { storyPlace } from '../art/scene';
import { play, sfx } from '../lib/sfx';
import { dayLog, getState, today, update } from '../lib/storage';
import { say, stopSpeaking } from '../lib/tts';
import { readScore, tokenHits, wordHits } from '../lib/readcheck';
import type { MicTurn } from './mic';
import { micTurn } from './mic';
import { limitReached } from '../lib/usage';
import type { Ctx } from '../router';
import { actOut, pick, PRAISE, wordCard } from './lesson/shared';
import { confetti, homeButton } from './widgets';
import { fixEmoji } from '../lib/emoji';
import { buildMine, myStories, myStory } from '../lib/mystory';
import { todayRunning } from '../lib/today';
import { todayNextButton } from './today';

/** A story opens once its unit has been finished — the words are already known. */
export const storyOpen = (s: Story) => (getState().topics[s.unit]?.completed ?? 0) > 0;

/** Shelf of stories for the current level. */
export function storiesScreen(ctx: Ctx): HTMLElement {
  const list = storiesOfLevel(currentLevel().id);
  const read = getState().storiesRead ?? {};
  const bix = new Bix({ size: 'sm' }).setMood('hello');
  const books = list.map((s) => {
    const open = storyOpen(s);
    const unit = topicById(s.unit);
    const b = h(
      'button',
      { class: `story-book ${open ? '' : 'is-locked'} ${read[s.id] ? 'is-read' : ''}`, 'aria-label': open ? s.title : 'Locked', 'data-story': s.id },
      h('span', { class: 'story-cover', 'aria-hidden': 'true' }, s.icon),
      h('span', { class: 'story-title' }, open ? s.title : `🔒 ${unit?.icon ?? ''}`),
      read[s.id] ? h('span', { class: 'story-star', 'aria-hidden': 'true' }, '⭐') : null,
    );
    b.addEventListener('click', () => {
      if (!open) {
        sfx.soft();
        void bix.talk(`Finish the lesson ${unit?.title ?? ''} first!`, 'encourage', `${unit?.icon ?? ''} first!`);
        return;
      }
      sfx.tap();
      ctx.go('story', { story: s.id });
    });
    return b;
  });
  // the child's own books: first the one that makes a new story, then the newest
  const make = h('button', { class: 'story-book story-make', 'aria-label': 'Make a story', onclick: () => (sfx.tap(), ctx.go('make')) }, h('span', { class: 'story-cover', 'aria-hidden': 'true' }, '✏️'), h('span', { class: 'story-title' }, 'Make a story'));
  const mine = myStories().reverse().map((m) => {
    const b = buildMine(m, currentLevel().id)!;
    return h('button', { class: 'story-book story-mine-book', 'aria-label': b.title, 'data-mine': m.id, onclick: () => (sfx.tap(), ctx.go('story', { mine: m.id })) }, h('span', { class: 'story-cover', 'aria-hidden': 'true' }, fixEmoji(b.icon)), h('span', { class: 'story-title' }, b.title));
  });
  setTimeout(() => {
    if (!ctx.alive()) return;
    if (!list.length) void bix.talk('Stories are coming soon!', 'idle');
    else if (list.some(storyOpen)) void bix.talk('Pick a story!', 'happy');
    else void bix.talk('Finish a lesson to open a story!', 'idle', 'Finish a lesson!');
  }, 300);
  return h(
    'main',
    { class: 'stories' },
    h('header', { class: 'book-top' }, homeButton(ctx), h('h1', { class: 'world-title' }, 'Stories'), h('button', { class: 'btn btn-round night-door', 'aria-label': 'Bedtime', onclick: () => (sfx.tap(), ctx.go('sleep')) }, '🌙'), h('div', { class: 'stories-bix' }, bix.el)),
    h('div', { class: 'story-shelf' }, make, mine.slice(0, 2), books, mine.slice(2)),
  );
}

/** Read one story: Bix reads each page, every word can be tapped, then 2 picture questions. */
export function storyScreen(ctx: Ctx): HTMLElement {
  // one of the child's own stories (src/lib/mystory.ts), or one from the shelf
  const own = ctx.params.mine ? myStory(ctx.params.mine) : undefined;
  const story = own ? buildMine(own, currentLevel().id) : storyById(ctx.params.story ?? '');
  if (!story || limitReached()) {
    queueMicrotask(() => ctx.go(story ? 'rest' : 'stories'));
    return h('main');
  }
  const unit = topicById(story.unit);
  const level = levelById(unit?.level ?? currentLevel().id)!;
  let page = 0;
  /** Third time with this book: the child reads each page, Bix only helps (🔊). */
  const mineFirst = !own && (getState().storiesRead?.[story.id] ?? 0) >= 2;

  const stage = h('section', { class: 'story-stage' });
  const dots = h('div', { class: 'story-dots', 'aria-hidden': 'true' }, story.pages.map(() => h('span')));
  const back = h('button', { class: 'btn btn-round btn-sun', 'aria-label': 'Stories', onclick: () => (sfx.tap(), ctx.go('stories')) }, '📚');
  const el = h(
    'main',
    { class: 'story' },
    h('header', { class: 'book-top' }, homeButton(ctx), back, h('h1', { class: 'world-title story-h1' }, story.title), dots),
    stage,
  );

  const readPage = async (words: HTMLElement[], text: string) => {
    const starts: number[] = [];
    let at = 0;
    for (const w of words) {
      at = text.indexOf(w.textContent ?? '', at);
      starts.push(at);
      at += (w.textContent ?? '').length;
    }
    stage.classList.add('is-reading');
    await say(text, {
      onWord: (i) => {
        let k = starts.findIndex((s, j) => i >= s && (j === starts.length - 1 || i < starts[j + 1]));
        if (k < 0) k = 0;
        words.forEach((w, j) => w.classList.toggle('is-now', j === k));
      },
    });
    words.forEach((w) => w.classList.remove('is-now'));
    stage.classList.remove('is-reading');
  };

  let turn: MicTurn | null = null;
  const showPage = () => {
    const p = story.pages[page];
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i <= page));
    const shownAt = Date.now();
    const words = p.text.split(/\s+/).map((tok) => {
      const clean = tok.replace(/^[^\w']+|[^\w']+$/g, '');
      const b = h('button', { class: 'story-word', 'aria-label': clean || tok }, tok);
      b.addEventListener('click', () => {
        if (!clean) return;
        sfx.tap();
        b.classList.remove('is-tapped');
        void b.offsetWidth;
        b.classList.add('is-tapped');
        void say(clean);
      });
      return b;
    });
    const bix = p.bix ? new Bix({ size: 'sm', bubble: false }).setMood(page === story.pages.length - 1 ? 'happy' : 'hello') : null;
    const again = h('button', { class: 'btn btn-round btn-sun btn-ear', 'aria-label': 'Read again', onclick: () => (sfx.tap(), turn?.pause(), void readPage(words, p.text)) }, h('span', { class: 'icon-speaker' }));
    const prev = h('button', { class: 'btn btn-round story-nav', 'aria-label': 'Back', disabled: page === 0, onclick: () => (play('page'), page--, showPage()) }, '◀');
    const next = h('button', { class: 'btn btn-round btn-good story-nav story-next', 'aria-label': 'Next', onclick: () => {
      // quick taps on the same place must not turn pages nobody has seen or heard
      if (Date.now() - shownAt < 700) return;
      play('page');
      page++;
      if (page < story.pages.length) showPage();
      else void quiz();
    } }, '▶');
    // Reading aloud by themselves (readers from Starters up): the words they say turn green.
    const canRead = own || level.showText && level.id !== 'L0' && level.id !== 'L1';
    const mine = canRead ? h('button', { class: 'btn btn-accent story-mine', 'aria-label': 'My turn' }, '🎤 My turn') : null;
    const controls = h('div', { class: 'story-controls' }, prev, again, mine, next);
    mine?.addEventListener('click', async () => {
      sfx.tap();
      stopSpeaking();
      mine.remove();
      const here = page;
      const tokens = words.map((w) => w.textContent ?? '');
      turn = micTurn(ctx, controls, {
        expect: p.text,
        check: (alts) => readScore(wordHits(p.text, alts)) >= 0.6,
        onHeard: (alts) => tokenHits(tokens, alts).forEach((hit, j) => words[j]?.classList.toggle('is-read', !!hit)),
        prompt: 'Your turn! Tap and read.',
        next, // the page's own ▶
      });
      // the mic sits where "My turn" was, before ▶
      const box = controls.querySelector('.mic-turn');
      if (box) controls.insertBefore(box, next);
      const r = await turn;
      if (!ctx.alive() || page !== here) return;
      // not read this time ("Good try!", or a parent skipped): "My turn" comes back for another go
      if (r.result === 'tried' || r.result === 'skip') {
        controls.insertBefore(mine, next);
        return;
      }
      if (r.result === 'ok' || r.result === 'parent') {
        words.forEach((w) => w.classList.add('is-read'));
        update((s) => {
          s.readAloud = { ...(s.readAloud ?? {}), [story.id]: (s.readAloud?.[story.id] ?? 0) + 1 };
          const d = dayLog();
          d.read = (d.read ?? 0) + 1;
        });
        sfx.success();
        await say(`${pick(PRAISE)} You can read!`);
      }
    });
    stage.replaceChildren(
      h('div', { class: 'story-page pop' }, h('div', { class: 'story-scene', 'data-place': storyPlace(p.scene) }, bix ? h('div', { class: 'story-bix' }, bix.el) : null, h('span', { class: 'story-emoji', 'aria-hidden': 'true' }, p.scene)), h('p', { class: 'story-text', lang: 'en' }, words)),
      controls,
    );
    turn?.cancel(); // a page turn ends any reading turn on the previous page
    turn = null;
    if (mineFirst && mine) mine.click();
    else void readPage(words, p.text).then(() => own && mine?.isConnected && mine.classList.add('is-hint')); // their own story: say it too
  };

  const quiz = async () => {
    if (!unit) return end(); // the child's own story has no questions
    const bix = new Bix({ size: 'sm', bubble: false }).setMood('happy');
    for (const [qi, q] of story.questions.entries()) {
      if (!ctx.alive()) return;
      const others = shuffle(unit.words.filter((w) => w.id !== q.answer.id)).slice(0, choicesFor(level, unit.words.length) - 1);
      const cards = shuffle<Word>([q.answer, ...others]).map((w) => {
        const c = wordCard(w, { label: false, cls: 'word-card-play pop' });
        c.dataset.id = w.id;
        return c;
      });
      const again = h('button', { class: 'btn btn-round btn-sun btn-ear', 'aria-label': 'Listen again' }, h('span', { class: 'icon-speaker' }));
      // the question has its own line above the cards (Bix's bubble used to cover two of them)
      const ask = h('p', { class: 'story-ask', lang: 'en' }, level.showText ? q.ask : '👂');
      stage.replaceChildren(h('div', { class: 'story-quiz' }, h('div', { class: 'story-quiz-bix' }, bix.el), h('div', { class: 'story-quiz-main' }, ask, h('div', { class: 'play-cards' }, cards)), again));
      again.onclick = () => (sfx.tap(), void bix.talk(q.ask, 'idle'));
      await bix.talk(qi === 0 ? `Let's see! ${q.ask}` : q.ask, 'idle', q.ask);
      let misses = 0;
      let answered = false;
      const right = await new Promise<HTMLElement>((resolve) => {
        for (const c of cards) {
          c.addEventListener('click', () => {
            if (!ctx.alive() || answered) return; // tapping on while Bix praises is not a mistake
            if (c.dataset.id === q.answer.id) {
              answered = true;
              return resolve(c);
            }
            sfx.soft();
            misses++;
            c.classList.remove('shake');
            void c.offsetWidth;
            c.classList.add('shake');
            if (misses >= hintAfter()) cards.find((x) => x.dataset.id === q.answer.id)?.classList.add('is-hint');
            void bix.talk(`Try again! ${q.ask}`, 'encourage', 'Try again!');
          });
        }
      });
      if (!ctx.alive()) return;
      sfx.success();
      right.classList.add('is-right');
      cards.forEach((c) => c !== right && c.classList.add('is-faded'));
      actOut(right, q.answer);
      if (misses === 0) markKnown(unit.id, q.answer.id);
      recordTap(misses === 0);
      await bix.talk(`${pick(PRAISE)} ${q.answer.text}!`, 'happy');
      await wait(400);
    }
    end();
  };

  const end = () => {
    if (!ctx.alive()) return;
    countActivity();
    update((s) => {
      s.storiesRead ??= {};
      s.storiesRead[story.id] = (s.storiesRead[story.id] ?? 0) + 1;
      s.storyLast = { ...(s.storyLast ?? {}), [story.id]: today() };
    });
    sfx.reward();
    confetti(document.body, 40);
    const again = h('button', { class: 'btn btn-sun', 'aria-label': 'Read again', onclick: () => (sfx.tap(), ctx.go('story', own ? { mine: story.id } : { story: story.id })) }, '🔁 Again');
    const shelf = h('button', { class: 'btn btn-good', 'aria-label': 'Stories', onclick: () => (sfx.tap(), ctx.go('stories')) }, '📚 Stories');
    // read it into the microphone, then watch it with one's own voice
    const voice = canRecord() ? h('button', { class: 'btn btn-accent story-dub', 'aria-label': 'My voice', onclick: () => (sfx.tap(), ctx.go('dub', own ? { mine: story.id } : { story: story.id })) }, '🎙️ My voice') : null;
    const actions = todayRunning() ? [todayNextButton(ctx)] : [again, voice, shelf];
    stage.replaceChildren(h('div', { class: 'story-end pop' }, h('div', { class: 'review-star' }, '🌟'), h('div', { class: 'reward-name' }, 'The End'), h('div', { class: 'reward-actions' }, actions)));
    void say('The end! Great reading!');
  };

  setTimeout(() => ctx.alive() && showPage(), 300);
  return el;
}
