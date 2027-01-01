import { storyPlace } from '../art/scene';
import { Bix } from '../art/bix';
import { h, shuffle, wait } from '../lib/dom';
import { fixEmoji } from '../lib/emoji';
import { currentLevel } from '../lib/level';
import { setBackground } from '../lib/music';
import { buildMine, myStory } from '../lib/mystory';
import { countActivity, practicePool } from '../lib/progress';
import { canRecord, dropRecording, playTake, record, stopTake, type Take } from '../lib/recorder';
import { sfx } from '../lib/sfx';
import { dayLog, update } from '../lib/storage';
import { say, stopSpeaking } from '../lib/tts';
import { limitReached } from '../lib/usage';
import { storyById } from '../content';
import type { Ctx } from '../router';
import { finish, shell } from './games2';
import { wordPicture } from './lesson/shared';
import { confetti, homeButton } from './widgets';

/*
 * 🦜 Echo: hear Bix, say it, hear yourself. 🎙️ My voice: the child reads a whole story, then watches
 * it with their own voice. Nobody judges: the child's own ears do the work.
 * The recordings live in the memory of these two screens only (src/lib/recorder.ts).
 */

/** Everything stops when the child leaves, or the recordings would go on sounding. */
function quietOnLeave(ctx: Ctx): void {
  setTimeout(() => ctx.alive() && setBackground(false), 50);
  ctx.onCleanup(() => (dropRecording(), stopTake()));
}

function helpBox(ctx: Ctx, why: string, to: 'games' | 'stories'): HTMLElement {
  return h('div', { class: 'cd-help ec-help', lang: 'vi' }, h('div', {}, h('h2', {}, 'Dành cho bố mẹ'), h('p', {}, why), h('button', { class: 'btn btn-round btn-good', 'aria-label': 'Back', onclick: () => (sfx.tap(), ctx.go(to)) }, '▶')));
}
const NO_MIC = 'Trò này cần micro để bé nghe lại giọng mình, nhưng trình duyệt chưa cho dùng. Hãy cho phép micro ở biểu tượng cạnh địa chỉ trang, hoặc mở app bằng Chrome. Giọng bé chỉ nằm trong bộ nhớ tạm: rời màn hình là mất, không lưu, không gửi.';

/**
 * One line: Bix says it, the child records it and hears both. Resolves with the child's take when
 * they go on with ▶, null when there is no microphone.
 */
function oneLine(ctx: Ctx, host: HTMLElement, line: string, speak: () => Promise<void>, prompt = ''): Promise<Take | 'none' | null> {
  const ring = h('span', { class: 'ec-ring', 'aria-hidden': 'true' });
  const rec = h('button', { class: 'btn btn-round mic-btn ec-rec', 'aria-label': 'Say it', 'data-line': line }, ring, h('span', { class: 'mic-icon', 'aria-hidden': 'true' }, '🎤'));
  const hearBix = h('button', { class: 'btn btn-round btn-sun ec-bix', 'aria-label': 'Hear Bix' }, '🤖');
  const hearMe = h('button', { class: 'btn btn-round btn-sun ec-me', 'aria-label': 'Hear me', disabled: true }, '🧒');
  const next = h('button', { class: 'btn btn-round btn-good ec-next', 'aria-label': 'Next', hidden: true }, '▶');
  host.replaceChildren(hearBix, rec, hearMe, next);
  let take: Take | undefined;
  let quiet = 0;
  let turn = 0; // a newer tap ends what the one before was playing
  const hush = () => (turn++, stopSpeaking(), stopTake());
  const glow = async (b: HTMLElement, sound: () => Promise<void>) => {
    b.classList.add('is-now');
    await sound();
    b.classList.remove('is-now');
  };
  return new Promise((resolve) => {
    hearBix.onclick = () => (hush(), void glow(hearBix, speak));
    hearMe.onclick = () => take && (hush(), void glow(hearMe, () => playTake(take!)));
    next.onclick = () => (sfx.tap(), hush(), resolve(take ?? 'none'));
    const control: { done?: () => void } = {};
    let busy = false;
    rec.onclick = async () => {
      if (busy) return void control.done?.(); // a second tap: I have finished
      busy = true;
      hush();
      rec.classList.remove('is-hint');
      for (const b of [hearBix, hearMe, next]) b.disabled = true;
      const r = await record({ control, onStart: () => rec.classList.add('is-listening'), onLevel: (v) => ring.style.setProperty('--v', v.toFixed(2)) });
      control.done = undefined;
      rec.classList.remove('is-listening');
      ring.style.removeProperty('--v');
      busy = false;
      if (!ctx.alive()) return;
      hearBix.disabled = next.disabled = false;
      hearMe.disabled = !take;
      if (r.status === 'denied' || r.status === 'nomic') return resolve(null);
      if (r.status === 'stopped') return;
      if (r.status !== 'ok') {
        if (++quiet >= 2) next.hidden = false; // never stuck here
        rec.classList.add('is-hint');
        return void say("I can't hear you. Try again!");
      }
      take = r.take;
      hearMe.disabled = false;
      // Bix, then the child: two voices, one after the other
      const mine = turn;
      await glow(hearBix, speak);
      if (!ctx.alive() || mine !== turn) return void (next.hidden = false);
      await wait(250);
      if (mine === turn) await glow(hearMe, () => playTake(take!));
      if (!ctx.alive()) return;
      next.hidden = false;
      if (mine === turn) next.classList.add('is-hint');
    };
    void (async () => {
      const mine = turn;
      if (prompt) await say(prompt);
      if (!ctx.alive() || mine !== turn) return;
      await glow(hearBix, speak);
      if (ctx.alive() && mine === turn) rec.classList.add('is-hint');
    })();
  });
}

/** What Bix says before the first line (recorded through scripts/voice-code-lines.mjs). */
export const ECHO_HOW = 'Listen to me. Then you say it, and listen to you!';
export const DUB_HOW = 'Tell the story with your voice!';

const LINES = 5;
/** 🦜 Echo: five lines from what the child is learning, then all five in the child's own voice. */
export function echoGame(ctx: Ctx): HTMLElement {
  quietOnLeave(ctx);
  const level = currentLevel();
  const words = shuffle(practicePool(level.id, 16)).slice(0, LINES);
  const bix = new Bix({ size: 'md', bubble: false }).setMood('hello');
  const card = h('div', { class: 'ec-card' });
  const text = h('p', { class: 'ec-text', lang: 'en' });
  const keys = h('div', { class: 'ec-keys' });
  const dots = h('div', { class: 'qs-path', 'aria-hidden': 'true' }, words.map(() => h('i')));
  const host = h('div', { class: 'game-body ec-body' }, h('div', { class: 'ec-bixbox' }, bix.el), h('div', { class: 'ec-main' }, card, level.showText ? text : null, keys));
  const el = shell(ctx, 'echo', 'Echo', host, new Bix({ size: 'sm', bubble: false }));
  el.querySelector('.game-bix')!.replaceWith(dots);

  const run = async () => {
    if (!canRecord()) return void host.replaceChildren(helpBox(ctx, NO_MIC, 'games'));
    const mine: { take: Take; i: number }[] = [];
    for (const [i, w] of words.entries()) {
      dots.children[i].classList.add('is-now');
      const line = level.id === 'L0' ? `${w.text}!` : w.sentence;
      card.replaceChildren(wordPicture(w));
      text.textContent = line;
      const got = await oneLine(ctx, keys, line, () => bix.talk(line, 'listen'), i ? '' : ECHO_HOW);
      if (!ctx.alive()) return;
      if (!got) return void (host.replaceChildren(helpBox(ctx, NO_MIC, 'games')), say('Ask Mum or Dad, please!'));
      if (got !== 'none') mine.push({ take: got, i });
      dots.children[i].classList.replace('is-now', 'is-done');
    }
    keys.replaceChildren();
    if (mine.length) {
      update(() => void (dayLog().talk = (dayLog().talk ?? 0) + 1));
      await bix.talk('And now, your show!', 'happy');
      for (const m of mine) {
        if (!ctx.alive()) return;
        card.replaceChildren(wordPicture(words[m.i]));
        text.textContent = level.id === 'L0' ? words[m.i].text : words[m.i].sentence;
        await playTake(m.take);
        await wait(300);
      }
    }
    if (!ctx.alive()) return;
    finish(ctx, host, bix, 'echo', 'That was you! What a lovely voice! Play again?');
  };
  setTimeout(() => ctx.alive() && void run(), 400);
  return el;
}

/** 🎙️ My voice: the child reads a story they know, page by page; then it plays like a film with their voice. */
export function dubScreen(ctx: Ctx): HTMLElement {
  const own = ctx.params.mine ? myStory(ctx.params.mine) : undefined;
  const story = own ? buildMine(own, currentLevel().id) : storyById(ctx.params.story ?? '');
  if (!story || limitReached()) {
    queueMicrotask(() => ctx.go(story ? 'rest' : 'stories'));
    return h('main');
  }
  quietOnLeave(ctx);
  const level = currentLevel();
  const stage = h('div', { class: 'db-stage' });
  const dots = h('div', { class: 'story-dots', 'aria-hidden': 'true' }, story.pages.map(() => h('span')));
  const shelf = h('button', { class: 'btn btn-round btn-sun', 'aria-label': 'Stories', onclick: () => (sfx.tap(), ctx.go('stories')) }, '📚');
  const el = h('main', { class: 'dub' }, h('header', { class: 'book-top' }, homeButton(ctx), shelf, h('h1', { class: 'world-title story-h1' }, story.title), dots), stage);
  const view = (i: number) => {
    const p = story.pages[i];
    [...dots.children].forEach((d, k) => d.classList.toggle('on', k <= i));
    const bix = p.bix ? new Bix({ size: 'sm', bubble: false }).setMood('happy') : null;
    return h('div', { class: 'story-page pop' }, h('div', { class: 'story-scene', 'data-place': storyPlace(p.scene) }, bix ? h('div', { class: 'story-bix' }, bix.el) : null, h('span', { class: 'story-emoji', 'aria-hidden': 'true' }, fixEmoji(p.scene))), level.showText ? h('p', { class: 'story-text', lang: 'en' }, p.text) : null);
  };
  const takes: (Take | undefined)[] = [];

  const show = async () => {
    stage.classList.add('is-show');
    for (const [i, p] of story.pages.entries()) {
      if (!ctx.alive()) return;
      stage.replaceChildren(view(i));
      const t = takes[i];
      await (t ? playTake(t) : say(p.text));
      await wait(500);
    }
    if (!ctx.alive()) return;
    sfx.reward();
    confetti(document.body, 40);
    const again = h('button', { class: 'btn btn-sun', 'aria-label': 'Watch again', onclick: () => (sfx.tap(), void show()) }, '🎬 Again');
    const out = h('button', { class: 'btn btn-good', 'aria-label': 'Stories', onclick: () => (sfx.tap(), ctx.go('stories')) }, '📚 Stories');
    stage.replaceChildren(h('div', { class: 'story-end pop' }, h('div', { class: 'review-star' }, '🎙️'), h('div', { class: 'reward-name' }, 'The End'), h('div', { class: 'reward-actions' }, again, out)));
    void say('The end! That was your voice! Show Mum and Dad!');
  };

  const run = async () => {
    const help = () => stage.replaceChildren(helpBox(ctx, NO_MIC, 'stories'));
    if (!canRecord()) return void help();
    for (const [i, p] of story.pages.entries()) {
      const keys = h('div', { class: 'ec-keys' });
      stage.replaceChildren(view(i), keys);
      const got = await oneLine(ctx, keys, p.text, () => say(p.text), i ? '' : DUB_HOW);
      if (!ctx.alive()) return;
      if (!got) return void (help(), say('Ask Mum or Dad, please!'));
      takes[i] = got === 'none' ? undefined : got;
    }
    countActivity();
    update(() => void (dayLog().read = (dayLog().read ?? 0) + 1));
    await say('And now, your show!');
    if (ctx.alive()) await show();
  };
  setTimeout(() => ctx.alive() && void run(), 400);
  return el;
}
