import { Bix } from '../art/bix';
import type { Move } from '../art/moves';
import { LEVELS } from '../content';
import { h, shuffle, wait } from '../lib/dom';
import { fixEmoji } from '../lib/emoji';
import { currentLevel } from '../lib/level';
import { normalize } from '../lib/match';
import { sfx } from '../lib/sfx';
import { dayLog, update } from '../lib/storage';
import type { Ctx } from '../router';
import { finish, once, shell } from './games2';
import { micTurn, spoke } from './mic';

/**
 * "Tell Bix!": the child is the teacher. They say (or tap) one of four commands and Bix really
 * does it. One word is enough; whoever cannot say it yet taps, hears it and sees what it means.
 */
export const COMMANDS: { say: string; emoji: string; move: Move; words: string[]; does: string }[] = [
  { say: 'Jump!', emoji: '🦘', move: 'jump', words: ['jump', 'jumping', 'jumps'], does: "Jump, jump, jump! I'm jumping!" },
  { say: 'Clap!', emoji: '👏', move: 'clap', words: ['clap', 'clapping', 'claps', 'clap your hands'], does: "Clap, clap, clap! I'm clapping!" },
  { say: 'Dance!', emoji: '💃', move: 'dance', words: ['dance', 'dancing', 'dances'], does: "La la la! I'm dancing!" },
  { say: 'Run!', emoji: '🏃', move: 'run', words: ['run', 'running', 'ran'], does: "Run, run, run! I'm running!" },
  { say: 'Sleep!', emoji: '😴', move: 'sleep', words: ['sleep', 'sleeping', 'go to sleep', 'slip'], does: "Good night! I'm sleeping." },
  { say: 'Wave!', emoji: '👋', move: 'wave', words: ['wave', 'waving', 'waves'], does: "Hello, hello! I'm waving!" },
  { say: 'Swim!', emoji: '🏊', move: 'swim', words: ['swim', 'swimming', 'swam'], does: "Splash, splash! I'm swimming!" },
  { say: 'Fly!', emoji: '🕊️', move: 'fly', words: ['fly', 'flying', 'flies'], does: "Up, up, up! I'm flying!" },
];
const TURNS = 5;

export function tellGame(ctx: Ctx): HTMLElement {
  const level = currentLevel();
  const readers = LEVELS.findIndex((l) => l.id === level.id) >= 2;
  const bix = new Bix({ size: 'lg' }).setMood('hello');
  const chips = h('div', { class: 'tell-chips' });
  const mic = h('div', { class: 'tell-mic' });
  const host = h('div', { class: 'tell-side' }, h('p', { class: 'tell-q', lang: 'en' }, readers ? 'Tell me what to do!' : '🗣️ ➜ 🤖'), chips, mic);
  const el = shell(ctx, 'tell', 'Tell Bix!', h('div', { class: 'tell-body' }, h('div', { class: 'tell-stage' }, bix.el), host), new Bix({ size: 'sm', bubble: false }));
  el.querySelector('.game-bix')?.remove(); // the big Bix is the one who moves

  const run = async () => {
    const order = shuffle(COMMANDS);
    const shown = order.slice(0, 4);
    let next = 4;
    let spoken = 0;
    for (let turn = 0; turn < TURNS; turn++) {
      const buttons = shown.map((c) =>
        h('button', { class: 'talk-chip', 'aria-label': c.say, 'data-move': c.move }, h('span', { class: 'talk-chip-emoji', 'aria-hidden': 'true' }, fixEmoji(c.emoji)), readers ? h('span', { lang: 'en' }, c.say) : null),
      );
      chips.replaceChildren(...buttons);
      const line = turn === 0 ? 'You are the teacher! Tell me what to do!' : 'What now? Tell me!';
      void bix.talk(line, 'listen', turn === 0 ? 'Tell me what to do!' : 'What now?');
      const find = (alts: string[]) => shown.find((c) => alts.some((a) => c.words.some((w) => ` ${normalize(a)} `.includes(` ${w} `))));
      let heard: (typeof COMMANDS)[number] | undefined;
      const voice = micTurn(ctx, mic, { expect: shown[0].say.replace('!', '').toLowerCase(), check: (alts) => !!(heard = find(alts)), tries: 2, again: () => void bix.talk('Tell me what to do!', 'listen') });
      const got = await Promise.race([
        once(buttons).then((b) => ({ c: shown[buttons.indexOf(b)], voice: false })),
        voice.then((r) => ({ c: heard, voice: spoke(r) })),
      ]);
      voice.cancel();
      if (!ctx.alive()) return;
      // not understood, or the child went on with ▶: Bix picks one and shows it
      const c = got.c ?? shown[0];
      if (got.voice && got.c) spoken++;
      sfx.success();
      buttons[shown.indexOf(c)].classList.add('is-now');
      buttons.forEach((b, i) => shown[i] !== c && b.classList.add('is-faded'));
      bix.act(c.move);
      await bix.talk(c.does, 'happy', c.say);
      await wait(1400);
      if (!ctx.alive()) return;
      bix.act(null);
      const fresh = order[next++];
      if (fresh) shown[shown.indexOf(c)] = fresh;
      else shown.push(...shown.splice(shown.indexOf(c), 1));
    }
    chips.remove();
    mic.remove();
    if (spoken) update(() => void (dayLog().talk = (dayLog().talk ?? 0) + 1));
    finish(ctx, host, bix, 'tell', 'You are a great teacher! Play again?');
  };
  setTimeout(() => ctx.alive() && void run(), 400);
  return el;
}
