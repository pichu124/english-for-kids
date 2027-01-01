import { Bix } from '../art/bix';
import { LEVELS } from '../content';
import { hintAfter } from '../lib/adapt';
import { h, shuffle, wait } from '../lib/dom';
import { fixEmoji } from '../lib/emoji';
import { currentLevel } from '../lib/level';
import { normalize } from '../lib/match';
import { landscape, PEOPLE, painted } from '../art/painted';
import { play, sfx } from '../lib/sfx';
import { compare, inBag, MAX_OF, orderFor, qty, shelfFor, SHOPS, shopById, shopDays, shopDone, shopOpen, type Good } from '../lib/shop';
import { dayLog, update } from '../lib/storage';
import { say } from '../lib/tts';
import type { Ctx } from '../router';
import { finish, shell } from './games2';
import { micTurn, spoke } from './mic';

const goodPic = (x: Good) => h('span', { class: 'sh-pic', 'data-hue': x.hue ?? '', 'aria-hidden': 'true' }, fixEmoji(x.icon));

const SHOP_HOUSE = { fruit: 'house', cake: 'house2', toy: 'house3' };

/** 🛒 The street with the shops: the next one opens after a good day in the one before. */
function shopStreet(ctx: Ctx): HTMLElement {
  const bix = new Bix({ size: 'sm', bubble: false }).setMood('hello');
  const cards = SHOPS.map((s) => {
    const open = shopOpen(s);
    const n = shopDays(s.id);
    return h(
      'button',
      { class: `mg-door sh-door ${open ? '' : 'is-locked'}`, 'data-shop': s.id, 'aria-label': s.title, style: `--shop:${s.color}`, onclick: () => (open ? (sfx.tap(), ctx.go('games', { game: 'shop', id: s.id })) : (sfx.soft(), void say('First, work in the other shop!'))) },
      h('span', { class: 'sh-house', 'aria-hidden': 'true' }, painted(SHOP_HOUSE[s.id]), h('b', {}, open ? fixEmoji(s.icon) : '🔒')),
      h('span', {}, s.title),
      n ? h('span', { class: 'mg-badge', 'aria-hidden': 'true' }, `⭐ ${n}`) : null,
    );
  });
  setTimeout(() => ctx.alive() && void bix.talk('Which shop do we open today?', 'happy'), 300);
  const street = shell(ctx, 'sh-street', 'My Shop', h('div', { class: 'sh-doors' }, cards), bix);
  street.prepend(landscape());
  return street;
}

/** One day in a shop: listen to the customer, fill the bag, "Here you are!". */
export function shopGame(ctx: Ctx): HTMLElement {
  const shop = shopById(ctx.params.id ?? '');
  if (!shop || !shopOpen(shop)) return shopStreet(ctx);
  const level = currentLevel();
  const lv = Math.max(0, LEVELS.findIndex((l) => l.id === level.id));
  const many = lv === 0 ? 4 : 5;
  const bix = new Bix({ size: 'sm', bubble: false }).setMood('hello');
  const who = h('button', { class: 'sh-who', 'aria-label': 'Listen again' });
  const words = h('p', { class: 'sh-words', lang: 'en' });
  const shelf = h('div', { class: 'sh-shelf' });
  const bagEl = h('div', { class: 'sh-bag', 'aria-label': 'Bag' });
  const give = h('button', { class: 'btn btn-good sh-give', 'aria-label': 'Here you are!' }, h('span', { 'aria-hidden': 'true' }, '🛍️'), level.showText ? h('span', { lang: 'en' }, 'Here you are!') : '✓');
  const mic = h('div', { class: 'tell-mic sh-mic' });
  const stars = h('div', { class: 'qs-path', 'aria-hidden': 'true' }, Array.from({ length: many }, () => h('i')));
  const host = h('div', { class: 'sh-body', style: `--shop:${shop.color}` }, h('div', { class: 'sh-left' }, who, h('div', { class: 'sh-bubble' }, h('span', { class: 'icon-speaker', 'aria-hidden': 'true' }), level.showText ? words : null)), h('div', { class: 'sh-right' }, shelf, h('div', { class: 'sh-counter' }, bagEl, give, mic)));
  const el = shell(ctx, 'shop', shop.title, host, bix);
  el.querySelector('.game-bix')!.before(stars);

  const run = async () => {
    let spoken = 0;
    const faces = shuffle(PEOPLE).slice(0, many);
    await bix.talk('The shop is open!', 'happy');
    for (const [i, face] of faces.entries()) {
      if (!ctx.alive()) return;
      stars.children[i].classList.add('is-now');
      const order = orderFor(shop, lv, i);
      const goods = shelfFor(shop, order, lv);
      const bag: Record<string, number> = {};
      let misses = 0;
      const ask = (first = false) => say(`${first ? 'Hello! ' : ''}${order.lines.join(' ')}`);
      const hints = () => {
        const { more, less } = misses >= hintAfter() ? compare(order.want, bag) : { more: [], less: [] };
        for (const b of shelf.children) b.classList.toggle('is-hint', more.includes((b as HTMLElement).dataset.good!));
        for (const b of bagEl.children) b.classList.toggle('is-hint', less.includes((b as HTMLElement).dataset.good!));
      };
      const drawBag = () => {
        bagEl.replaceChildren(
          ...goods.flatMap((x) =>
            Array.from({ length: bag[x.id] ?? 0 }, () =>
              h('button', { class: 'sh-in', 'data-good': x.id, 'aria-label': `Take out: ${x.one}`, onclick: () => (sfx.tap(), bag[x.id]--, drawBag()) }, goodPic(x)),
            ),
          ),
        );
        give.disabled = !Object.values(bag).some(Boolean);
        hints();
      };
      shelf.className = `sh-shelf is-${goods.length}`;
      shelf.replaceChildren(
        ...goods.map((x) =>
          h('button', { class: 'sh-good', 'data-good': x.id, 'aria-label': x.one, onclick: () => {
            if ((bag[x.id] ?? 0) >= MAX_OF || (!bag[x.id] && Object.values(bag).filter(Boolean).length >= 4)) return sfx.soft();
            sfx.place();
            bag[x.id] = (bag[x.id] ?? 0) + 1;
            drawBag();
            // the child hears the count grow: "An apple!" "Two apples!"
            void say(inBag(bag[x.id], x));
          } }, goodPic(x)),
        ),
      );
      drawBag();
      host.dataset.want = JSON.stringify(order.want);
      who.replaceChildren(h('span', { class: 'sh-face pop', 'aria-hidden': 'true' }, painted(face)));
      words.textContent = order.lines.join(' ');
      who.onclick = () => (sfx.tap(), void ask());
      play('door');
      await ask(true);
      // handed over by saying "Here you are!", or with the button
      for (;;) {
        if (!ctx.alive()) return;
        let tapped!: () => void;
        const button = new Promise<'tap'>((r) => (tapped = () => r('tap')));
        give.onclick = () => (sfx.tap(), tapped());
        mic.replaceChildren();
        const voice = micTurn(ctx, mic, { expect: 'Here you are!', check: (alts) => alts.some((a) => /\b(here|you are|hear)\b/.test(normalize(a))), tries: 2, next: give, again: () => void ask() });
        const got = await Promise.race([button, voice]);
        voice.cancel();
        give.classList.remove('is-hint');
        if (!ctx.alive()) return;
        if (got !== 'tap' && spoke(got)) spoken++;
        if (!Object.values(bag).some(Boolean)) {
          await say('The bag is empty! Listen again!');
          await ask();
          continue;
        }
        const { more, less } = compare(order.want, bag);
        if (!more.length && !less.length) break;
        sfx.soft();
        misses++;
        hints();
        who.classList.remove('shake');
        void who.offsetWidth;
        who.classList.add('shake');
        await say(`Look in the bag again, please! ${order.lines.join(' ')}`);
      }
      give.disabled = true;
      play('coin');
      await bix.talk('Here you are!', 'happy');
      if (!ctx.alive()) return;
      // the whole order once more, in short: what went into the bag
      words.textContent = goods.filter((x) => order.want[x.id]).map((x) => qty(order.want[x.id], x)).join(', ');
      bagEl.replaceChildren();
      who.classList.add('is-going');
      await say(i % 2 ? 'Thank you! Goodbye!' : 'Thank you very much! Have a nice day!');
      await wait(300);
      who.classList.remove('is-going', 'shake');
      stars.children[i].classList.replace('is-now', 'is-done');
    }
    if (!ctx.alive()) return;
    shopDone(shop);
    if (spoken) update(() => void (dayLog().talk = (dayLog().talk ?? 0) + 1));
    host.replaceChildren();
    finish(ctx, host, bix, 'shop', 'The shop is closed. What a good day! Play again?');
  };
  setTimeout(() => ctx.alive() && void run(), 400);
  return el;
}
