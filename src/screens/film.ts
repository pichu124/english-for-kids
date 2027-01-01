import { Bix } from '../art/bix';
import type { Move } from '../art/moves';
import { LEVELS } from '../content';
import { h, wait } from '../lib/dom';
import { fixEmoji } from '../lib/emoji';
import { endingsOf, FILMS, filmById, readCast, sawEnding, seenEndings, SETS, type Option, type Shot } from '../lib/film';
import { currentLevel } from '../lib/level';
import { levenshtein, normalize } from '../lib/match';
import { ambience } from '../lib/ambience';
import { PAINTED, painted } from '../art/painted';
import { play, sfx, type SoundId } from '../lib/sfx';
import { dayLog, update } from '../lib/storage';
import type { Ctx } from '../router';
import { finish, once, shell } from './games2';
import { micTurn, spoke } from './mic';

/** 🎬 The films. Every ending already found is shown: there are four of them in each. */
function cinema(ctx: Ctx): HTMLElement {
  const bix = new Bix({ size: 'sm', bubble: false }).setMood('hello');
  const cards = FILMS.map((f) => {
    const seen = seenEndings(f);
    return h(
      'button',
      { class: 'mg-door fm-card', 'data-film': f.id, 'aria-label': f.title, style: `--film:${f.color}`, onclick: () => (sfx.tap(), ctx.go('games', { game: 'film', id: f.id })) },
      h('span', { class: 'mg-door-icon', 'aria-hidden': 'true' }, fixEmoji(f.icon)),
      h('span', {}, f.title),
      h('span', { class: 'fm-ends', 'aria-hidden': 'true' }, endingsOf(f).map((e) => h('i', { class: seen.includes(e.id) ? 'is-seen' : '' }, seen.includes(e.id) ? fixEmoji(e.icon) : '?'))),
    );
  });
  setTimeout(() => ctx.alive() && void bix.talk('Pick a film!', 'happy'), 300);
  return shell(ctx, 'fm-list', 'Bix Films', h('div', { class: 'fm-cards' }, cards), bix);
}

/** One moving picture. Everything is placed in % of the picture, sizes in % of its height (--h). */
export function shotView(s: Shot, bix: Bix): HTMLElement {
  const set = SETS[s.set];
  const put = (cast: string, cls: string) =>
    readCast(cast).map((a, i) => {
      const me = a.e === 'bix';
      if (me) bix.act((a.act || null) as Move | null);
      const moves = a.toX !== a.x || a.toY !== a.y;
      // most animals and cars are drawn facing left: going right they are turned round
      const turn = !me && a.toX > a.x;
      return h(
        'div',
        { class: `fm-actor ${cls} ${moves ? 'is-moving' : ''} ${me ? 'is-bix' : ''}`, style: `--x:${a.x}%;--y:${a.y}%;--tx:${a.toX}%;--ty:${a.toY}%;--k:${a.k};z-index:${cls ? 1 : 2 + i}` },
        h('div', { class: `${turn ? 'is-turned' : ''}` }, me ? bix.el : h('div', { class: 'fm-e', 'data-act': a.act }, PAINTED[a.e] ? painted(PAINTED[a.e]) : fixEmoji(a.e))),
      );
    });
  return h('div', { class: 'fm-shot', 'data-set': s.set, 'aria-hidden': 'true', style: `--sky:${set.sky};--ground:${set.ground};--line:${100 - set.line}%` }, put(set.deco, 'is-deco'), put(s.cast, ''));
}

/** What is heard when this is in the picture (the first one that fits). */
const SOUND_OF: Record<string, SoundId> = { '💥': 'boom', '💦': 'splash', '💧': 'drip', '🌧️': 'drip', '🎵': 'notes', '🎶': 'notes', '🚌': 'beep', '🌈': 'magic', '❤️': 'magic', '💡': 'pop', ':hop': 'hop' };

export function filmGame(ctx: Ctx): HTMLElement {
  const film = filmById(ctx.params.id ?? '');
  if (!film) return cinema(ctx);
  const level = currentLevel();
  const long = LEVELS.findIndex((l) => l.id === level.id) >= 2;
  const bix = new Bix({ size: 'md', bubble: false });
  const screen = h('div', { class: 'fm-screen' });
  const caption = h('p', { class: 'fm-caption', lang: 'en' });
  const chips = h('div', { class: 'qs-chips fm-chips' });
  const mic = h('div', { class: 'tell-mic' });
  const ask = h('div', { class: 'fm-ask', hidden: true }, chips, mic);
  const host = h('div', { class: 'fm-body' }, h('div', { class: 'fm-frame' }, screen, level.showText ? caption : null, ask));
  const el = shell(ctx, 'film', film.title, host, new Bix({ size: 'sm', bubble: false }));
  el.querySelector('.game-bix')?.remove();

  const choose = async (line: string, options: [Option, Option]): Promise<{ o: Option; voice: boolean } | null> => {
    const buttons = options.map((o) => h('button', { class: 'talk-chip', 'data-to': o.to, 'aria-label': long ? o.say : o.short }, h('span', { class: 'talk-chip-emoji', 'aria-hidden': 'true' }, fixEmoji(o.icon)), level.showText ? h('span', { lang: 'en' }, long ? o.say : o.short) : null));
    chips.replaceChildren(...buttons);
    ask.hidden = false;
    caption.textContent = line;
    await bix.talk(line, 'listen');
    if (!ctx.alive()) return null;
    let heard: Option | undefined;
    const find = (alts: string[]) => {
      const said = alts.map((a) => ` ${normalize(a)} `);
      return options.find((o) => said.some((a) => o.words.some((w) => a.includes(` ${normalize(w)} `)))) ?? options.find((o) => said.some((a) => a.trim().split(' ').some((x) => o.words.some((w) => w.length >= 4 && levenshtein(x, w) <= 1))));
    };
    const voice = micTurn(ctx, mic, { expect: long ? options[0].say : options[0].short, check: (alts) => !!(heard = find(alts)), tries: 2, again: () => void bix.talk('What happens now? Tell me!', 'listen') });
    const got = await Promise.race([once(buttons).then((b) => ({ o: options[buttons.indexOf(b)], voice: false })), voice.then((r) => ({ o: heard, voice: spoke(r) }))]);
    voice.cancel();
    if (!ctx.alive()) return null;
    // not understood, or ▶: the film goes on, towards an ending that is still new if there is one
    const o = got.o ?? options.find((x) => !seenEndings(film).includes(x.to)) ?? options[0];
    buttons.forEach((b, k) => b.classList.add(options[k] === o ? 'is-now' : 'is-faded'));
    sfx.success();
    await bix.talk(got.o ? o.say : `I know! ${o.say}`, 'happy');
    ask.hidden = true;
    return { o, voice: !!got.o && got.voice };
  };

  ctx.onCleanup(() => ambience(null));
  const run = async () => {
    let spoken = 0;
    screen.append(h('div', { class: 'fm-title pop' }, h('span', { 'aria-hidden': 'true' }, fixEmoji(film.icon)), h('b', { lang: 'en' }, film.title)));
    await bix.talk(`${film.title.replace(/!$/, '')}!`, 'happy');
    await wait(500);
    for (let id = 'start'; ctx.alive(); ) {
      const part = film.parts[id];
      for (const s of part.shots) {
        screen.replaceChildren(shotView(s, bix));
        ambience(s.set);
        const heard = Object.keys(SOUND_OF).find((e) => s.cast.includes(e));
        if (heard) play(SOUND_OF[heard]);
        caption.textContent = s.say;
        // a shot is never shorter than its movement
        await Promise.all([bix.talk(s.say, 'idle'), wait(2000)]);
        await wait(350);
        if (!ctx.alive()) return;
      }
      if (!part.ask) {
        bix.act(null);
        ambience(null);
        sawEnding(film, id);
        const all = endingsOf(film);
        const seen = seenEndings(film);
        caption.textContent = '';
        screen.replaceChildren(h('div', { class: 'fm-title pop' }, h('b', { lang: 'en' }, 'The End'), h('span', { class: 'fm-ends' }, all.map((e) => h('i', { class: `${seen.includes(e.id) ? 'is-seen' : ''} ${e.id === id ? 'is-now' : ''}` }, seen.includes(e.id) ? fixEmoji(e.icon) : '?')))));
        if (spoken) update(() => void (dayLog().talk = (dayLog().talk ?? 0) + 1));
        finish(ctx, host, bix, 'film', seen.length < all.length ? 'The end! This film has other endings, too. Watch again?' : 'The end! You found all the endings! Hooray!');
        return;
      }
      const got = await choose(part.ask.line, part.ask.options);
      if (!got) return;
      if (got.voice) spoken++;
      id = got.o.to;
    }
  };
  setTimeout(() => ctx.alive() && void run(), 400);
  return el;
}
