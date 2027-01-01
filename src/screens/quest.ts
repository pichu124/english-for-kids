import { Bix } from '../art/bix';
import { LEVELS } from '../content';
import { h, shuffle, wait } from '../lib/dom';
import { fixEmoji } from '../lib/emoji';
import { currentLevel } from '../lib/level';
import { levenshtein, normalize } from '../lib/match';
import { questById, questDone, type QuestStep } from '../lib/quest';
import { sfx } from '../lib/sfx';
import { dayLog, update } from '../lib/storage';
import type { Ctx } from '../router';
import { finish, once, shell } from './games2';
import { questMap } from './magic';
import { micTurn, spoke } from './mic';
import { COMMANDS } from './tell';
import { hintAfter } from '../lib/adapt';

type Choice = { kind: 'go' | 'alt' | 'fun'; say: string; icon: string; words: string[]; fun?: (typeof COMMANDS)[number] };

/** One step's buttons: what helps, something else that is understood, and a thing Bix does just for fun. */
function choices(st: QuestStep, long: boolean): Choice[] {
  const clash = (c: (typeof COMMANDS)[number]) => c.move === st.move || c.words.some((w) => st.go.words.includes(w) || st.alt.words.includes(w));
  const fun = shuffle(COMMANDS.filter((c) => !clash(c))).slice(0, long ? 1 : 2).map((c): Choice => ({ kind: 'fun', say: c.say, icon: c.emoji, words: c.words, fun: c }));
  return shuffle([{ kind: 'go', say: long ? st.go.say : st.go.short, icon: st.go.icon, words: st.go.words }, ...(long ? [{ kind: 'alt' as const, ...st.alt }] : []), ...fun]);
}

/** 🗺️ One adventure: five things in the way, and the child's words are the key to each. */
export function questGame(ctx: Ctx): HTMLElement {
  const q = questById(ctx.params.id ?? '');
  if (!q) return questMap(ctx);
  const level = currentLevel();
  const long = LEVELS.findIndex((l) => l.id === level.id) >= 2; // from Starters: whole sentences
  const bix = new Bix({ size: 'md', bubble: false }).setMood('hello');
  const pic = h('div', { class: 'qs-pic', 'aria-hidden': 'true' });
  const path = h('div', { class: 'qs-path', 'aria-hidden': 'true' }, q.steps.map(() => h('i')), h('b', {}, fixEmoji(q.prize)));
  const scene = h('div', { class: 'qs-scene', style: `--sky:${q.sky};--ground:${q.ground}` }, pic, h('div', { class: 'qs-bix' }, bix.el));
  const text = h('p', { class: 'mg-q', lang: 'en' });
  const chips = h('div', { class: 'qs-chips' });
  const mic = h('div', { class: 'tell-mic' });
  const host = h('div', { class: 'qs-side' }, level.showText ? text : null, chips, mic);
  const el = shell(ctx, 'quest', q.title, h('div', { class: 'qs-body' }, scene, host), new Bix({ size: 'sm', bubble: false }));
  el.querySelector('.game-bix')!.replaceWith(path);
  const show = (p: string) => pic.replaceChildren(h('span', { class: 'pop' }, fixEmoji(p)));
  const tell = async (line: string) => {
    text.textContent = line;
    await bix.talk(line, 'happy');
  };

  const run = async () => {
    let spoken = 0;
    for (const [i, st] of q.steps.entries()) {
      path.children[i].classList.add('is-now');
      show(st.pic);
      chips.replaceChildren();
      await tell(st.line);
      if (!ctx.alive()) return;
      let list = choices(st, long);
      for (let tries = 0; ; ) {
        const buttons = list.map((c) => h('button', { class: 'talk-chip', 'aria-label': c.say, 'data-go': c.kind === 'go' ? '1' : '0' }, h('span', { class: 'talk-chip-emoji', 'aria-hidden': 'true' }, fixEmoji(c.icon)), level.showText ? h('span', { lang: 'en' }, c.say) : null));
        if (tries >= hintAfter()) buttons[list.findIndex((c) => c.kind === 'go')].classList.add('is-hint');
        chips.replaceChildren(...buttons);
        void bix.talk('What do I do? Tell me!', 'listen');
        const has = (c: { words: string[] }, a: string) => c.words.some((w) => ` ${normalize(a)} `.includes(` ${normalize(w)} `));
        const find = (alts: string[]): Choice | undefined => {
          // what helps comes first: a child's sentence may hold other words too
          const mine = [...list].sort((a) => (a.kind === 'go' ? -1 : 1)).find((c) => alts.some((a) => has(c, a)));
          const fun = mine ? undefined : COMMANDS.find((c) => alts.some((a) => has(c, a)));
          // a child's "opem" is "open": one letter away from the word that helps
          const go = list.find((c) => c.kind === 'go')!;
          const near = mine || fun ? undefined : alts.some((a) => normalize(a).split(' ').some((x) => go.words.some((w) => w.length >= 4 && levenshtein(x, w) <= 1))) ? go : undefined;
          return mine ?? near ?? (fun && { kind: 'fun', say: fun.say, icon: fun.emoji, words: fun.words, fun });
        };
        let heard: Choice | undefined;
        const go = list.find((c) => c.kind === 'go')!;
        const voice = micTurn(ctx, mic, { expect: go.say, check: (alts) => !!(heard = find(alts)), tries: 2, again: () => void bix.talk('What do I do? Tell me!', 'listen') });
        const got = await Promise.race([once(buttons).then((b) => ({ c: list[buttons.indexOf(b)], voice: false })), voice.then((r) => ({ c: heard, voice: spoke(r) }))]);
        voice.cancel();
        if (!ctx.alive()) return;
        // not understood, or the child went on with ▶: Bix has an idea himself
        const c = got.c ?? go;
        if (got.c && got.voice) spoken++;
        buttons.forEach((b, k) => b.classList.add(list[k].say === c.say ? 'is-now' : 'is-faded'));
        if (c.kind === 'go') {
          sfx.success();
          // the whole sentence, whatever the child managed to say
          await bix.talk(got.c ? st.go.say : `I know! ${st.go.say}`, 'happy');
          if (!ctx.alive()) return;
          if (st.move) bix.act(st.move);
          show(st.after);
          await tell(st.then);
          await wait(700);
          bix.act(null);
          break;
        }
        tries++;
        if (c.fun) {
          bix.act(c.fun.move);
          await bix.talk(c.fun.does, 'happy');
          await wait(600);
          bix.act(null);
          await bix.talk('That was fun! But we are still here.', 'idle');
        } else await bix.talk('Hmm, that does not help. Look again!', 'idle');
        if (!ctx.alive()) return;
        text.textContent = st.line;
        list = shuffle(list);
      }
      if (!ctx.alive()) return;
      path.children[i].classList.replace('is-now', 'is-done');
    }
    chips.remove();
    mic.remove();
    path.lastElementChild!.classList.add('is-won', 'pop');
    show(q.prize);
    questDone(q);
    if (spoken) update(() => void (dayLog().talk = (dayLog().talk ?? 0) + 1));
    text.textContent = '';
    finish(ctx, host, bix, 'quest', 'We did it! You are a hero! Play again?');
  };
  setTimeout(() => ctx.alive() && void run(), 400);
  return el;
}
