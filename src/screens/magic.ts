import { Bix } from '../art/bix';
import { h, wait } from '../lib/dom';
import { fixEmoji } from '../lib/emoji';
import { currentLevel } from '../lib/level';
import { ASK, chipsFor, DOES, grant, layout, MAX_ITEMS, nameLine, nextAsk, pics, savePic, SKIES, thing, understand, type Ask, type Scene, type Wish } from '../lib/magic';
import { QUESTS, questOpen } from '../lib/quest';
import { endingsOf, FILMS, seenEndings } from '../lib/film';
import { SHOPS, shopDays } from '../lib/shop';
import { sfx } from '../lib/sfx';
import { dayLog, getState, update } from '../lib/storage';
import { wordsTaught } from '../lib/teach';
import { say } from '../lib/tts';
import { limitReached } from '../lib/usage';
import type { Ctx } from '../router';
import { finish, once, shell } from './games2';
import { micTurn, spoke } from './mic';
import { homeButton } from './widgets';

/** ✨ Magic: the room where the child's voice makes things happen. */
export function magicScreen(ctx: Ctx): HTMLElement {
  if (limitReached()) {
    queueMicrotask(() => ctx.go('rest'));
    return h('main');
  }
  const bix = new Bix({ size: 'md', bubble: false }).setMood('hello');
  const door = (game: string, icon: string, label: string, badge = '') =>
    h(
      'button',
      { class: 'mg-door', 'data-game': game, 'aria-label': label, onclick: () => (sfx.tap(), ctx.go('games', { game })) },
      h('span', { class: 'mg-door-icon', 'aria-hidden': 'true' }, fixEmoji(icon)),
      h('span', {}, label),
      badge ? h('span', { class: 'mg-badge', 'aria-hidden': 'true' }, badge) : null,
    );
  const mine = pics().reverse();
  const n = wordsTaught();
  setTimeout(() => ctx.alive() && void bix.talk('What do you want to do?', 'happy'), 300);
  return h(
    'main',
    { class: 'magic' },
    h('header', { class: 'book-top' }, homeButton(ctx), h('h1', { class: 'world-title' }, 'Magic')),
    h(
      'div',
      { class: 'mg-hall' },
      h('div', { class: 'mg-bix' }, bix.el),
      h('div', { class: 'mg-doors' }, door('magic', '✨', 'Magic Words'), door('teach', '🎓', 'Teach Bix', n ? `🧠 ${n}` : ''), door('quest', '🗺️', 'Adventures', `${QUESTS.filter((q) => getState().quests?.[q.id]).length}/${QUESTS.length}`), door('shop', '🛒', 'My Shop', `${SHOPS.filter((x) => shopDays(x.id)).length}/${SHOPS.length}`), door('film', '🎬', 'Bix Films', `${FILMS.reduce((n, f) => n + seenEndings(f).length, 0)}/${FILMS.reduce((n, f) => n + endingsOf(f).length, 0)}`), door('cards', '📷', 'Magic Cards')),
    ),
    mine.length
      ? h(
          'div',
          { class: 'mg-album', 'aria-label': 'My pictures' },
          mine.map((p) => h('button', { class: 'mg-thumb', 'data-pic': p.id, 'aria-label': 'My picture', onclick: () => (sfx.tap(), ctx.go('games', { game: 'magic', pic: p.id })) }, sceneView(p.scene))),
        )
      : null,
  );
}

/** The picture. `--h` (its height) is set by CSS: the same drawing works big and as a thumbnail. */
export function sceneView(scene: Scene, changed: number[] = [], onTouch?: (n: number) => void): HTMLElement {
  return h(
    'div',
    { class: 'mg-scene', 'data-sky': scene.sky ?? '' },
    scene.sky === 'rain' || scene.sky === 'snow' ? h('div', { class: 'mg-fall', 'aria-hidden': 'true' }, Array.from({ length: 14 }, (_, i) => h('i', { style: `--i:${i};left:${(i * 37) % 100}%` }, scene.sky === 'rain' ? '💧' : fixEmoji(SKIES.snow.icon)))) : null,
    layout(scene).map(({ item, x, y, k, z }) => {
      const el = h(
        onTouch ? 'button' : 'span',
        { class: `mg-item ${changed.includes(item.n) ? 'is-new' : ''}`, 'data-t': item.t, 'data-n': String(item.n), 'data-act': item.act ?? '', style: `left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--k:${k.toFixed(1)};z-index:${z}`, ...(onTouch ? { 'aria-label': nameLine(item), onclick: () => onTouch(item.n) } : {}) },
        h('span', { class: 'mg-pic', 'data-hue': item.hue ?? '', 'aria-hidden': 'true' }, fixEmoji(thing(item.t)!.e)),
        item.act ? h('span', { class: 'mg-act', 'aria-hidden': 'true' }, fixEmoji(DOES[item.act].icon)) : null,
      );
      return el;
    }),
  );
}

/** ✨ Magic Words: say it and it is there. */
export function magicWords(ctx: Ctx): HTMLElement {
  const level = currentLevel();
  const old = pics().find((p) => p.id === ctx.params.pic);
  let scene: Scene = old ? { ...old.scene, items: old.scene.items.map((x) => ({ ...x })) } : { items: [] };
  const bix = new Bix({ size: 'sm', bubble: false }).setMood('happy');
  const view = h('div', { class: 'mg-view' });
  const question = h('p', { class: 'mg-q', lang: 'en' });
  const chips = h('div', { class: 'mg-chips' });
  const mic = h('div', { class: 'mg-mic' });
  const host = h('div', { class: 'game-body mg-body' }, view, h('div', { class: 'mg-panel' }, level.showText ? question : null, h('div', { class: 'mg-row' }, mic, chips)));
  const el = shell(ctx, 'mg-game', 'Magic Words', host, bix);
  const done = h('button', { class: 'btn btn-round btn-good mg-done', 'aria-label': 'Finish', hidden: true }, '✓');
  el.querySelector('.book-top')!.insertBefore(done, el.querySelector('.game-bix'));
  let wishes = 0;
  let spoken = 0;
  let touch: ((n: number) => void) | undefined;
  const draw = (changed: number[] = []) => view.replaceChildren(sceneView(scene, changed, (n) => touch?.(n)));
  draw();

  const turn = async (ask: Ask, first: boolean): Promise<'done' | { wish: Wish; voice: boolean } | 'next'> => {
    const list = chipsFor(ask, scene);
    const buttons = list.map((c) => h('button', { class: 'mg-chip', 'data-chip': c.id, 'aria-label': c.say }, c.hue ? h('span', { class: 'mg-dot', 'data-hue': c.hue }) : h('span', { class: `mg-chip-icon ${ask === 'size' ? `is-${c.id}` : ''}`, 'aria-hidden': 'true' }, fixEmoji(c.icon)), level.showText ? h('span', { class: 'mg-chip-word', lang: 'en' }, c.say.replace(/[!.]$/, '')) : null));
    // another handful of things, or on to the next thing
    const skip = h('button', { class: 'mg-chip mg-skip', 'aria-label': ask === 'more' ? 'Other things' : 'Next' }, ask === 'more' ? '🔀' : '▶');
    chips.replaceChildren(...buttons, skip);
    question.textContent = ASK[ask];
    void bix.talk(first ? 'What do you want to see? Tell me!' : ASK[ask], 'listen');
    if (first) question.textContent = 'What do you want to see? Tell me!';
    let heard: Wish | null = null;
    const usable = (alts: string[]) => {
      const w = understand(alts);
      return !!w && !!grant(scene, w, ask !== 'more') && !!(heard = w);
    };
    const voice = micTurn(ctx, mic, { expect: list[0].say, check: usable, tries: 2, again: () => void say('Tell me, or touch a picture!') });
    const touched = new Promise<number>((r) => (touch = r));
    const got = await Promise.race([
      once([...buttons, skip]).then((b) => (b === skip ? ('next' as const) : { wish: list[buttons.indexOf(b)].wish, voice: false })),
      once([done]).then(() => 'done' as const),
      touched.then((n) => ({ wish: {} as Wish, voice: false, n })),
      voice.then((r) => (heard ? { wish: heard, voice: spoke(r) } : ('next' as const))),
    ]);
    touch = undefined;
    voice.cancel();
    if (typeof got === 'object' && 'n' in got) {
      // touched in the picture: now we talk about this one
      scene = { ...scene, it: got.n };
      const x = scene.items.find((i) => i.n === got.n)!;
      draw([x.n]);
      await say(nameLine(x));
      return 'next';
    }
    return got;
  };

  const run = async () => {
    let first = !old;
    let quiet = 0; // turns in a row with nothing understood
    let skipTo = false;
    while (ctx.alive()) {
      const ask: Ask = skipTo ? 'more' : nextAsk(scene, level.id);
      const it = scene.it;
      const got = await turn(ask, first);
      first = false;
      if (!ctx.alive()) return;
      if (got === 'done') break;
      if (got === 'next') {
        skipTo = ask !== 'more' && scene.it === it; // (a thing just touched: ask about it)
        if (++quiet === 2) await say('Tell me, or touch a picture!');
        continue;
      }
      quiet = 0;
      skipTo = false;
      const r = grant(scene, got.wish, ask !== 'more');
      if (!r) continue;
      scene = r.scene;
      wishes++;
      if (got.voice) spoken++;
      if (scene.items.length >= 2) done.hidden = false;
      if (scene.items.length >= MAX_ITEMS || wishes >= 12) done.classList.add('is-hint');
      sfx.success();
      draw(r.changed);
      chips.replaceChildren();
      // said back in full, the English way
      if (level.showText) question.textContent = r.lines.join(' ');
      await bix.talk(r.lines.join(' '), 'happy');
      await wait(350);
    }
    if (!ctx.alive()) return;
    done.remove();
    mic.remove();
    chips.remove();
    savePic(scene, old?.id);
    if (spoken) update(() => void (dayLog().talk = (dayLog().talk ?? 0) + 1));
    el.classList.add('is-show');
    for (const x of scene.items.slice(-4)) {
      draw([x.n]);
      if (level.showText) question.textContent = nameLine(x);
      await bix.talk(nameLine(x), 'happy');
      if (!ctx.alive()) return;
    }
    question.textContent = '';
    finish(ctx, host, bix, 'magic', 'What a beautiful picture! Play again?');
  };
  setTimeout(() => ctx.alive() && void run(), 400);
  return el;
}

/** 🗺️ The journeys: the next one opens when the one before was made. */
export function questMap(ctx: Ctx): HTMLElement {
  const bix = new Bix({ size: 'sm', bubble: false }).setMood('hello');
  const cards = QUESTS.map((q) => {
    const open = questOpen(q);
    return h(
      'button',
      { class: `mg-door qs-card ${open ? '' : 'is-locked'}`, 'data-quest': q.id, 'aria-label': q.title, style: `--sky:${q.sky};--ground:${q.ground}`, onclick: () => (open ? (sfx.tap(), ctx.go('games', { game: 'quest', id: q.id })) : (sfx.soft(), void say('First, finish the other adventure!'))) },
      h('span', { class: 'mg-door-icon', 'aria-hidden': 'true' }, open ? fixEmoji(q.icon) : '🔒'),
      h('span', {}, q.title),
      getState().quests?.[q.id] ? h('span', { class: 'mg-badge', 'aria-hidden': 'true' }, fixEmoji(q.prize)) : null,
    );
  });
  setTimeout(() => ctx.alive() && void bix.talk("Where do we go today? Let's go!", 'happy'), 300);
  return shell(ctx, 'qs-map', 'Adventures', h('div', { class: 'qs-cards' }, cards), bix);
}
