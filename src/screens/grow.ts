import { Bix } from '../art/bix';
import { hintAfter, recordTap } from '../lib/adapt';
import { h, shuffle, wait } from '../lib/dom';
import { fixEmoji } from '../lib/emoji';
import { ACTS, decoys, grew, growLine, pickGrows, pieces, PLACES, type Look } from '../lib/grow';
import { currentLevel } from '../lib/level';
import { readScore, wordHits } from '../lib/readcheck';
import { sfx } from '../lib/sfx';
import { dayLog, update } from '../lib/storage';
import { say } from '../lib/tts';
import type { Ctx } from '../router';
import { finish, once, shell } from './games2';
import { pick, PRAISE } from './lesson/shared';
import { micTurn, spoke } from './mic';
import { confetti } from './widgets';

/** The little picture at each length: the animal, then its size or colour, what it does, where it is. */
export function growPic(x: Look, size: number): HTMLElement {
  const adj = size >= 2 ? x.adj : '';
  const place = size >= 4 ? PLACES[x.place] : null;
  return h(
    'div',
    { class: `gw-pic ${adj === 'big' || adj === 'small' ? `is-${adj}` : ''} ${x.dye ? 'is-dyed' : ''}`, 'data-act': size >= 3 ? x.act : '', 'data-pos': place?.pos ?? '', 'aria-hidden': 'true' },
    place ? h('span', { class: 'gw-place' }, fixEmoji(place.icon)) : null,
    h('span', { class: 'gw-body' }, h('span', { class: 'gw-animal' }, fixEmoji(x.e)), size >= 3 ? h('span', { class: 'gw-act' }, fixEmoji(ACTS[x.act].icon)) : null),
  );
}

const pieceArt = (x: Look, kind: ReturnType<typeof pieces>[number]['kind']) =>
  kind === 'adj' ? h('span', { class: 'gw-dot', 'data-adj': x.adj }) : h('span', { class: 'gw-tile-pic' }, fixEmoji(kind === 'n' ? x.e : kind === 'act' ? ACTS[x.act].icon : PLACES[x.place].icon));

/**
 * 🌱 Grow it!: three sentences. For each: Bix lets it grow piece by piece, the child finds its picture
 * among others that differ in one thing, puts the pieces in order, and says it.
 */
export function growGame(ctx: Ctx): HTMLElement {
  const level = currentLevel();
  const readers = level.showText;
  const bix = new Bix({ size: 'sm', bubble: false }).setMood('happy');
  const list = pickGrows(level.id);
  const dots = h('div', { class: 'play-stars gw-stars', 'aria-hidden': 'true' }, list.map(() => h('span', {}, '★')));
  const stage = h('div', { class: 'gw-stage' });
  const host = h('div', { class: 'game-body gw' }, stage);
  const el = shell(ctx, 'grow', 'Grow it!', host, bix);
  el.querySelector('.book-top')!.insertBefore(dots, el.querySelector('.game-bix'));
  const ear = (line: () => string) => h('button', { class: 'btn btn-round btn-sun btn-ear', 'aria-label': 'Listen again', onclick: () => (sfx.tap(), void say(line())) }, h('span', { class: 'icon-speaker' }));
  const wiggle = (e: HTMLElement) => {
    e.classList.remove('shake');
    void e.offsetWidth;
    e.classList.add('shake');
  };
  const caption = (line: string) => (readers ? h('p', { class: 'gw-line', lang: 'en' }, line) : null);

  /** 1. It grows: each length is shown and said. */
  const watch = async (x: Look, size: number) => {
    for (let n = 1; n <= size; n++) {
      stage.replaceChildren(...[h('div', { class: 'gw-show pop', 'data-size': String(n) }, growPic(x, n)), caption(growLine(x, n))].filter((e) => !!e));
      if (n > 1) sfx.pop();
      await bix.talk(growLine(x, n), 'happy');
      if (!ctx.alive()) return;
      await wait(450);
    }
  };

  /** 2. Find it: the others differ in one thing only. Returns true when right the first time. */
  const find = async (x: Look, size: number) => {
    const line = growLine(x, size);
    const cards = shuffle([x, ...decoys(x, size)]).map((y) => h('button', { class: 'gw-card', 'aria-label': y === x ? line : 'Another picture', 'data-right': y === x ? '1' : '0' }, growPic(y, size)));
    stage.replaceChildren(h('div', { class: 'gw-cards' }, cards, ear(() => line)));
    await say(`Listen! ${line}`);
    let misses = 0;
    for (;;) {
      const c = await once(cards);
      if (!ctx.alive()) return false;
      if (c.dataset.right === '1') {
        sfx.success();
        c.classList.add('is-right');
        cards.forEach((o) => o !== c && o.classList.add('is-faded'));
        await wait(700);
        return misses === 0;
      }
      sfx.soft();
      wiggle(c);
      misses++;
      if (misses >= hintAfter()) cards.find((o) => o.dataset.right === '1')?.classList.add('is-hint');
      void say(`Listen again! ${line}`);
    }
  };

  /** 3. Put the pieces in order: "small" goes before "cat". */
  const build = async (x: Look, size: number) => {
    const parts = pieces(x, size);
    const line = growLine(x, size);
    let order = shuffle(parts);
    while (order.every((p, i) => p === parts[i])) order = shuffle(parts);
    const gaps = parts.map(() => h('span', { class: 'gw-gap' }));
    const tiles = order.map((p) => h('button', { class: 'gw-tile', 'aria-label': p.say, 'data-piece': p.kind }, pieceArt(x, p.kind), readers ? h('span', { class: 'gw-tile-word', lang: 'en' }, p.say) : null));
    stage.replaceChildren(h('div', { class: 'gw-row' }, h('div', { class: 'gw-mini' }, growPic(x, size)), h('div', { class: 'gw-gaps' }, gaps), ear(() => line)), h('div', { class: 'gw-tiles' }, tiles));
    await say(`Now you make it! ${line}`);
    let here = 0;
    let slips = 0;
    for (let i = 0; i < parts.length; ) {
      const t = await once(tiles.filter((b) => !b.classList.contains('is-used')));
      if (!ctx.alive()) return false;
      if (t.dataset.piece === parts[i].kind) {
        sfx.pop();
        tiles.forEach((b) => b.classList.remove('is-hint'));
        t.classList.add('is-used');
        gaps[i].replaceChildren(...[...t.childNodes].map((n) => n.cloneNode(true)));
        gaps[i].classList.add('is-full', 'pop');
        void say(parts[i].say);
        i++;
        here = 0;
        continue;
      }
      sfx.soft();
      wiggle(t);
      slips++;
      if (++here >= hintAfter()) tiles.find((b) => b.dataset.piece === parts[i].kind)?.classList.add('is-hint');
      void say(`Listen again! ${line}`);
    }
    await wait(650);
    return slips === 0;
  };

  /** 4. Say it: any try is welcome. */
  const speak = async (x: Look, size: number) => {
    const line = growLine(x, size);
    const mic = h('div', { class: 'gw-mic' });
    stage.replaceChildren(...[h('div', { class: 'gw-show' }, growPic(x, size)), caption(line), h('div', { class: 'gw-say' }, ear(() => line), mic)].filter((e) => !!e));
    await say(`Your turn! ${line}`);
    if (!ctx.alive()) return;
    const r = await micTurn(ctx, mic, { expect: line, check: (alts) => readScore(wordHits(line, alts)) >= 0.6, tries: 2, again: () => void say(`Your turn! ${line}`) });
    if (!ctx.alive()) return;
    const good = r.result === 'ok' || r.result === 'parent';
    if (good) {
      sfx.success();
      confetti(document.body, 16);
      update(() => {
        const d = dayLog();
        d.talk = (d.talk ?? 0) + 1;
      });
    }
    await bix.talk(`${good ? pick(PRAISE) : spoke(r) ? 'Good try!' : ''} ${line}`.trim(), 'happy');
  };

  const run = async () => {
    await bix.talk("Let's make a sentence grow!", 'happy');
    for (const [i, { look, size }] of list.entries()) {
      if (!ctx.alive()) return;
      await watch(look, size);
      if (!ctx.alive()) return;
      const a = await find(look, size);
      if (!ctx.alive()) return;
      const b = await build(look, size);
      if (!ctx.alive()) return;
      await speak(look, size);
      if (!ctx.alive()) return;
      recordTap(a && b);
      grew(look, size, level.id);
      dots.children[i]?.classList.add('on');
      await wait(300);
    }
    if (ctx.alive()) finish(ctx, host, bix, 'grow', 'Your sentences are growing! Play again?');
  };
  setTimeout(() => ctx.alive() && void run(), 350);
  return el;
}
