import { Bix } from '../art/bix';
import { islandSVG } from '../art/cube';
import { landscape } from '../art/painted';
import { hasPart2, unitsToShow, type Topic } from '../content';
import { currentLevel, simpleHome } from '../lib/level';
import { buildPrep, buildReview, PREP_ID, REVIEW_ID } from '../lib/review';
import { fromHTML, h } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { getState, today } from '../lib/storage';
import { growingMap, stopTodayRun, suggestedTopic, todayFinished } from '../lib/today';
import { say } from '../lib/tts';
import { limitReached } from '../lib/usage';
import type { Ctx, ScreenName } from '../router';
import { learningDays, lessonsDone } from '../lib/progress';
import { gardenHasNew } from './garden';
import { storyOpen } from './stories';
import { storiesOfLevel } from '../content';
import { unlockedItems } from '../art/outfit';
import { confetti, parentButton, whoButton } from './widgets';
import { hasTest, TEST_NAME } from '../lib/mocktest';
import { fixEmoji } from '../lib/emoji';
import { greeting, levelToCelebrate, markCelebrated } from '../lib/memory';

let greetedThisSession = false;

export function homeScreen(ctx: Ctx): HTMLElement {
  if (limitReached()) {
    queueMicrotask(() => ctx.go('rest'));
    return h('main');
  }
  const s = getState();
  const level = currentLevel();
  const simple = simpleHome(); // 3–5 years: Today, a few big buttons, a map that grows
  const topics = simple ? growingMap(unitsToShow(level.id)) : unitsToShow(level.id);
  const name = s.childName.trim();
  const bix = new Bix({ size: 'md' }).setMood('hello');
  const hi = name ? `Hi, ${name}!` : 'Hi there!';
  bix.show(hi);

  // Suggest the first topic not yet done, else the least practiced one.
  const next = suggestedTopic(level.id);
  stopTodayRun(); // back home: whatever was started from Today was left
  const islands = topics.map((t, i) => {
    const done = (s.topics[t.id]?.completed ?? 0) > 0;
    const btn = h(
      'button',
      {
        class: `island ${done ? 'is-done' : ''} ${t === next ? 'is-next' : ''}`,
        'data-unit': t.id,
        style: `--i:${i}`,
        'aria-label': t.title,
        onclick: () => {
          sfx.tap();
          if (done && hasPart2(t)) return choosePart(t);
          ctx.go('lesson', { topic: t.id });
        },
      },
      fromHTML(islandSVG(t.color)),
      h('span', { class: 'island-icon', 'aria-hidden': 'true' }, t.icon),
      done ? h('span', { class: 'island-star', 'aria-label': 'done' }, '⭐') : null,
      s.topics[t.id]?.readDone ? h('span', { class: 'island-pen', 'aria-label': 'read and write done' }, '✏️') : null,
      h('span', { class: 'island-name' }, t.title),
    );
    return btn;
  });

  // Starters: a practice-test island at the end of the map, and before it "practice" with the hardest words.
  const prep = hasTest(level.id) ? buildPrep(level.id) : null;
  if (prep) {
    islands.push(
      h(
        'button',
        { class: 'island island-prep', style: `--i:${islands.length}`, 'aria-label': 'Practice', onclick: () => (sfx.tap(), ctx.go('lesson', { topic: PREP_ID })) },
        fromHTML(islandSVG('#9bf6ff')),
        h('span', { class: 'island-icon', 'aria-hidden': 'true' }, '🎯'),
        h('span', { class: 'island-name' }, `Practice · ${prep.topic.words.length}`),
      ),
    );
  }
  if (hasTest(level.id)) {
    islands.push(
      h(
        'button',
        { class: 'island island-test', style: `--i:${islands.length}`, 'aria-label': TEST_NAME[level.id], onclick: () => (sfx.tap(), ctx.go('test')) },
        fromHTML(islandSVG('#ffd166')),
        h('span', { class: 'island-icon', 'aria-hidden': 'true' }, '🎓'),
        h('span', { class: 'island-name' }, 'Test'),
      ),
    );
  }

  // Words due for review: a special island first on the map.
  const review = buildReview(level.id);
  if (review) {
    islands.unshift(
      h(
        'button',
        {
          class: 'island island-review',
          style: '--i:0',
          'aria-label': 'Review',
          onclick: () => {
            sfx.tap();
            ctx.go('lesson', { topic: REVIEW_ID });
          },
        },
        fromHTML(islandSVG('#ffd166')),
        h('span', { class: 'island-icon', 'aria-hidden': 'true' }, '🔁'),
        h('span', { class: 'island-name' }, `Review · ${review.topic.words.length}`),
      ),
    );
  }

  const totalBlocks = s.blocks.totalEarned;
  const dockBtn = (icon: string, label: string, go: ScreenName, isNew = false) =>
    h(
      'button',
      {
        class: `dock-btn ${isNew ? 'is-new' : ''}`,
        'aria-label': label,
        onclick: () => {
          sfx.tap();
          ctx.go(go);
        },
      },
      h('span', { class: 'dock-icon', 'aria-hidden': 'true' }, icon),
      h('span', {}, label),
    );
  const newStories = storiesOfLevel(level.id).filter((st) => storyOpen(st) && !getState().storiesRead?.[st.id]).length;
  // Bix's clothes: touch Bix (a small T-shirt shows there is something to wear)
  const clothes = unlockedItems(lessonsDone()).length;
  const newClothes = clothes - (getState().outfitSeen ?? 0);
  // a door opens when there is something in the room: the first day shows few buttons
  // two groups, always in the same place: things to do, then the child's own things
  const group = (...doors: (HTMLElement | null)[]) => (doors.some(Boolean) ? h('div', { class: 'dock-group' }, ...doors) : null);
  const dock = h(
    'nav',
    { class: 'home-dock', 'aria-label': 'Menu' },
    simple ? group(
      // a door opens when there is something behind it: after the first lesson, then more
      lessonsDone() ? dockBtn('📚', 'Stories', 'stories', newStories > 0) : null,
      dockBtn('🎮', 'Games', 'games'),
      lessonsDone() ? dockBtn('✨', 'Magic', 'magic') : null,
      lessonsDone() >= 2 ? dockBtn('🧠', 'Brain Lab', 'lab') : null,
      totalBlocks ? dockBtn(fixEmoji('🧱'), 'My World', 'world') : null,
    ) : null,
    simple ? null : group(
      dockBtn('📚', 'Stories', 'stories', newStories > 0),
      dockBtn('🎮', 'Games', 'games'),
      dockBtn('✨', 'Magic', 'magic'),
      dockBtn('🧠', 'Brain Lab', 'lab'),
      level.id !== 'L0' ? dockBtn('💬', 'Talk', 'talk') : null,
      level.showText ? dockBtn('🔤', 'ABC', 'abc') : null,
      Object.keys(s.words).length ? dockBtn('📖', 'My Words', 'book') : null,
    ),
    simple ? null : group(
      totalBlocks ? dockBtn(fixEmoji('🧱'), 'My World', 'world') : null,
      learningDays().length ? dockBtn('🌻', 'Garden', 'garden', gardenHasNew()) : null,
    ),
  );

  const plan = getState().today?.day === today() ? getState().today : undefined;
  const todayDone = todayFinished();
  const todayBtn = h(
    'button',
    { class: `btn btn-good home-today ${todayDone ? '' : 'is-fresh'}`, 'aria-label': 'Today', onclick: () => (sfx.tap(), ctx.go('today')) },
    h('span', { class: 'today-play', 'aria-hidden': 'true' }, todayDone ? '🌟' : '▶'),
    h(
      'span',
      { class: 'today-text' },
      h('span', {}, 'Today'),
      plan ? h('span', { class: 'today-dots', 'aria-hidden': 'true' }, plan.steps.map((st) => h('i', { class: st.done ? 'on' : '' }))) : null,
    ),
  );

  const go = h('div', { class: 'home-go' }, todayBtn); // the one big thing to press, right beside Bix
  const el = h(
    'main',
    { class: `home ${todayDone ? '' : 'is-today'} ${simple ? 'is-simple' : ''}` },
    h('header', { class: 'home-top' }, clothes
      ? h('button', { class: `home-bix ${newClothes > 0 ? 'is-new' : ''}`, 'aria-label': "Bix's clothes", onclick: () => (sfx.tap(), ctx.go('wardrobe')) }, bix.el, h('span', { class: 'home-bix-tag', 'aria-hidden': 'true' }, '👕'))
      : h('div', { class: 'home-bix', onclick: () => void say(hi) }, bix.el), go, whoButton(ctx), parentButton(ctx), h('div', { class: 'home-level', 'aria-label': 'Level' }, level.name)),
    h('section', { class: `map map-n${Math.min(topics.length, 6)} ${islands.length >= 8 ? 'map-many' : ''}`, 'aria-label': 'Topics', style: `--n:${islands.length}` }, h('div', { class: 'map-path', 'aria-hidden': 'true' }), islands),
    dock,
  );
  el.prepend(landscape());

  // the map opens on the child's next island (review comes by itself in Today)
  requestAnimationFrame(() => (el.querySelector('.island.is-next') ?? el.querySelector('.island-review'))?.scrollIntoView({ inline: 'center', block: 'nearest' }));
  setTimeout(async () => {
    if (!ctx.alive()) return;
    if (levelToCelebrate(level)) {
      markCelebrated(level);
      confetti(document.body, 60);
      sfx.reward();
      await bix.talk(`Wow! You finished all the ${level.name} islands! You are a star!`, 'happy', '🌟 You are a star!');
      if (!ctx.alive()) return;
      // the cup stands beside the Today button (never on top of the islands)
      const cert = h('button', { class: 'cert-btn home-cert pop', 'aria-label': 'Certificate', onclick: () => (sfx.tap(), ctx.go('certificate', { level: level.id, from: 'home' })) }, '🏆');
      go.appendChild(cert);
      await bix.talk('Here is your certificate! Tap the cup!', 'happy', 'Tap the cup!');
      return;
    }
    const first = !greetedThisSession;
    greetedThisSession = true;
    // Today is the way in: Bix says so until it is done; after that the map is free play
    await bix.talk(`${first ? greeting(hi) : hi} ${todayDone ? 'Pick an island!' : 'Tap the green button!'}`, 'idle', hi);
  }, 350);

  /** A unit whose first part is done: Listen & Say again, or Read & Write. */
  function choosePart(t: Topic) {
    el.querySelector('.part-pick')?.remove();
    const readDone = (getState().topics[t.id]?.readDone ?? 0) > 0;
    const option = (part: '1' | '2', icons: string, text: string, glow: boolean) =>
      h(
        'button',
        { class: `part-btn ${glow ? 'is-next' : ''}`, 'data-part': part, 'aria-label': text, onclick: (e: Event) => (e.stopPropagation(), sfx.tap(), ctx.go('lesson', part === '2' ? { topic: t.id, part } : { topic: t.id })) },
        h('span', { class: 'part-icons', 'aria-hidden': 'true' }, icons),
        h('span', {}, text),
      );
    const box = h(
      'div',
      { class: 'part-pick', role: 'dialog', 'aria-label': t.title, onclick: () => box.remove() },
      h(
        'div',
        { class: 'part-card pop', onclick: (e: Event) => e.stopPropagation() },
        h('div', { class: 'part-title' }, h('span', { 'aria-hidden': 'true' }, t.icon), ` ${t.title}`),
        h('div', { class: 'part-row' }, option('1', '👂🎤', 'Listen & Say', readDone), option('2', '📖✏️', 'Read & Write', !readDone)),
      ),
    );
    el.appendChild(box);
    void bix.talk(readDone ? 'Listen and say, or read and write?' : "Now let's read and write!", 'happy', readDone ? 'Which one?' : 'Read & Write! 📖');
  }

  return el;
}
