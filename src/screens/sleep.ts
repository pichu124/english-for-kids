import { Bix } from '../art/bix';
import { h, wait } from '../lib/dom';
import { fixEmoji } from '../lib/emoji';
import { NIGHT_LINES, NIGHT_MINUTES, nightList, nightVolume, type NightItem } from '../lib/bedtime';
import { currentLevel } from '../lib/level';
import { musicMode, playTune, setBackground, type Player } from '../lib/music';
import { sfx } from '../lib/sfx';
import { playInBackground, say, stopSpeaking } from '../lib/tts';
import { tuneFor } from '../lib/tunes';
import { setVoiceVolume } from '../lib/voice';
import type { Ctx } from '../router';
import { homeButton } from './widgets';

/** Slower than in the day (the speed slider's normal is 0.8). */
const RATE = 0.66;
/** The buttons are put out after this long without a touch. */
const DIM_MS = 8000;

/**
 * 🌙 Bedtime: a dark screen. Bix tells stories the child knows, with a quiet song now and then, softer
 * and softer, and stops by itself after 10, 15 or 20 minutes (the last story is finished first).
 * Nothing to look at, so it does not count as screen time.
 */
export function sleepScreen(ctx: Ctx): HTMLElement {
  const bix = new Bix({ size: 'md', bubble: false }).setMood('sleep');
  const title = h('p', { class: 'sl-title', lang: 'en' });
  const el = h('main', { class: 'sleep' });
  let music: Player | null = null;
  let paused = false;
  let skip = false;
  let wake: (() => void) | null = null;
  let dimmer = 0;

  const media = (nav: MediaSession | undefined, set: boolean) => {
    for (const [a, fn] of [['play', () => pause(false)], ['pause', () => pause(true)], ['nexttrack', next]] as const)
      try {
        nav?.setActionHandler(a, set ? fn : null);
      } catch {
        /* this phone has no such button */
      }
  };
  ctx.onCleanup(() => {
    clearTimeout(dimmer);
    playInBackground(false);
    setVoiceVolume(1);
    music?.stop();
    wake?.();
    media(navigator.mediaSession, false);
    document.body.classList.remove('is-night');
  });

  const lit = () => {
    el.classList.remove('is-dim');
    clearTimeout(dimmer);
    dimmer = window.setTimeout(() => !paused && el.classList.add('is-dim'), DIM_MS);
  };
  const playBtn = h('button', { class: 'btn btn-round sl-btn sl-pause', 'aria-label': 'Pause', onclick: () => pause(!paused) }, '⏸');
  function pause(on: boolean) {
    paused = on;
    playBtn.textContent = on ? '▶' : '⏸';
    playBtn.setAttribute('aria-label', on ? 'Play' : 'Pause');
    lit();
    if (on) {
      stopSpeaking();
      music?.stop();
      music = null;
    } else wake?.();
  }
  function next() {
    skip = true;
    stopSpeaking();
    if (paused) pause(false);
  }

  const play = async (minutes: number) => {
    const from = Date.now();
    const total = minutes * 60_000;
    const over = () => Date.now() - from >= total;
    playInBackground(true);
    setBackground(false);
    document.body.classList.add('is-night');
    media(navigator.mediaSession, true);
    el.classList.add('is-on');
    el.replaceChildren(h('div', { class: 'sl-sky' }, h('div', { class: 'sl-bix' }, bix.el), title), h('div', { class: 'sl-bar' }, h('button', { class: 'btn btn-round sl-btn sl-stop', 'aria-label': 'Stop', onclick: () => ctx.go('home') }, '✕'), playBtn, h('button', { class: 'btn btn-round sl-btn sl-next', 'aria-label': 'Next', onclick: () => (next(), lit()) }, '⏭')));
    el.addEventListener('pointerdown', lit);
    lit();

    /** One line; said again from its start after a pause. False: this story is skipped. */
    const line = async (text: string): Promise<boolean> => {
      for (;;) {
        while (paused && ctx.alive()) await new Promise<void>((r) => (wake = r));
        if (!ctx.alive() || skip) return false;
        setVoiceVolume(nightVolume(Date.now() - from, total));
        await say(text, { rate: RATE });
        if (!ctx.alive() || skip) return false;
        if (!paused) return true;
      }
    };
    const tell = async (x: NightItem) => {
      skip = false;
      title.textContent = `${fixEmoji(x.icon)} ${x.title}`;
      try {
        if (navigator.mediaSession && 'MediaMetadata' in window) navigator.mediaSession.metadata = new MediaMetadata({ title: x.title, artist: 'Bix English' });
      } catch {
        /* nothing on the lock screen then */
      }
      const tune = x.topic && musicMode() !== 'off' ? tuneFor(x.topic.id, x.topic.chant!.tune) : null;
      for (const text of x.kind === 'song' ? [...x.lines, ...x.lines] : x.lines) {
        // (paused or not: the tune starts again with the next line)
        if (tune && !paused && !music) music = playTune({ ...tune, bpm: tune.bpm * 0.7 }, { vol: 0.16 * nightVolume(Date.now() - from, total), quiet: true });
        if (!(await line(text))) break;
        await wait(x.kind === 'song' ? 900 : 1300);
      }
      music?.stop();
      music = null;
      if (!skip) await wait(2200);
    };

    await line(NIGHT_LINES.hello);
    let list: NightItem[] = [];
    while (ctx.alive() && !over()) {
      if (!list.length) list = nightList(currentLevel().id);
      await tell(list.shift()!);
    }
    if (!ctx.alive()) return;
    skip = false;
    await line(NIGHT_LINES.bye);
    if (!ctx.alive()) return;
    // all dark; the screen may now switch itself off
    playInBackground(false);
    el.classList.remove('is-on');
    el.classList.add('is-over', 'is-dim');
    el.replaceChildren(h('button', { class: 'sl-all', 'aria-label': 'Home', onclick: () => ctx.go('home') }, '🌙'));
  };

  el.append(
    h('header', { class: 'book-top' }, homeButton(ctx), h('h1', { class: 'world-title' }, 'Bedtime')),
    h(
      'div',
      { class: 'sl-start' },
      h('div', { class: 'sl-bix' }, bix.el),
      h(
        'div',
        { class: 'sl-pick' },
        h('p', { class: 'sl-vi', lang: 'vi' }, 'Màn hình sẽ tối đi. Bix kể truyện bé đã học, nhỏ tiếng dần rồi tự tắt sau:'),
        h('div', { class: 'sl-times' }, NIGHT_MINUTES.map((m) => h('button', { class: 'btn sl-time', 'data-min': String(m), 'aria-label': `${m} minutes`, onclick: () => (sfx.unlock(), void play(m)) }, h('span', { 'aria-hidden': 'true' }, '🌙'), h('b', {}, String(m)), h('small', { lang: 'vi' }, 'phút')))),
        h('p', { class: 'sl-vi sl-note', lang: 'vi' }, 'Cứ để máy mở, đặt úp hoặc xa tầm mắt bé. Chạm màn hình để hiện nút dừng.'),
      ),
    ),
  );
  return el;
}
