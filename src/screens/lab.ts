import { Bix } from '../art/bix';
import { picEl, sceneEl } from '../art/lab';
import { LEVELS } from '../content';
import { hintAfter, recordTap } from '../lib/adapt';
import { h, shuffle, wait } from '../lib/dom';
import { fixEmoji } from '../lib/emoji';
import { EXPERIMENTS, experimentById, type Experiment } from '../lib/experiments';
import { actById, actsFor, candidates, findWay, move, peers, playedAs, STRANDS, type Act, type Dir, type Round } from '../lib/lab';
import { currentLevel } from '../lib/level';
import { numWord } from '../lib/numbers';
import { labLevel, labPlayed, labRound } from '../lib/labstep';
import { countActivity, countGame } from '../lib/progress';
import { readScore, wordHits } from '../lib/readcheck';
import { sfx } from '../lib/sfx';
import { dayLog, getState, update } from '../lib/storage';
import { todayRunning } from '../lib/today';
import { limitReached } from '../lib/usage';
import type { Ctx } from '../router';
import { once } from './games2';
import { pick, PRAISE } from './lesson/shared';
import { micTurn, spoke } from './mic';
import { todayNextButton } from './today';
import { confetti, homeButton } from './widgets';

/**
 * 🧠 Brain Lab: maths, thinking and science in English (rounds: src/lib/lab.ts).
 * Each round: Bix asks → the child does something with the things on the screen → Bix says the whole
 * sentence. Twice per activity (once for 3–4 years) the child says the sentence too.
 * Nobody is told "wrong": Bix gives a clue, then the right card glows.
 */
type Play = { ctx: Ctx; bix: Bix; stage: HTMLElement; hear: HTMLElement; lv: number };
const levelIndex = () => Math.max(0, LEVELS.findIndex((l) => l.id === currentLevel().id));
const shake = (el: HTMLElement) => {
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
};
const top = (ctx: Ctx, title: string, bix: Bix | null, extra: HTMLElement | null, toMenu = true) =>
  h(
    'header',
    { class: 'book-top' },
    homeButton(ctx),
    toMenu ? h('button', { class: 'btn btn-round btn-sun', 'aria-label': 'Brain Lab', onclick: () => (sfx.tap(), ctx.go('lab')) }, '🧠') : null,
    h('h1', { class: 'world-title' }, title),
    bix ? h('div', { class: 'game-bix' }, bix.el) : null,
    extra,
  );

export function labScreen(ctx: Ctx): HTMLElement {
  if (limitReached()) {
    queueMicrotask(() => ctx.go('rest'));
    return h('main');
  }
  if (ctx.params.act === 'try') return tryScreen(ctx);
  const act = actById(ctx.params.act ?? '');
  return act?.make ? playScreen(ctx, act) : menu(ctx);
}

/* ------------------------------------------------------------------ the menu: four shelves */

function menu(ctx: Ctx): HTMLElement {
  const lv = levelIndex();
  const acts = actsFor(lv);
  const last = (a: Act) => getState().gameLast?.[playedAs(a)] ?? '';
  const bix = new Bix({ size: 'sm', bubble: false }).setMood('hello');
  const card = (id: string, icon: string, title: string, go: () => void, fresh = false) =>
    h('button', { class: `lb-card ${fresh ? 'is-new' : ''}`, 'data-act': id, 'aria-label': title, onclick: () => (sfx.tap(), go()) }, h('span', { class: 'lb-card-icon', 'aria-hidden': 'true' }, fixEmoji(icon)), h('span', { class: 'lb-card-name' }, title));
  setTimeout(() => ctx.alive() && void bix.talk('Welcome to my Brain Lab! What do you want to try?', 'happy'), 300);
  return h(
    'main',
    { class: 'lab lab-menu' },
    top(ctx, 'Brain Lab', bix, null, false),
    h(
      'div',
      { class: 'lb-shelves' },
      STRANDS.map((s) =>
        h(
          'section',
          { class: `lb-shelf is-${s.id}`, 'aria-label': s.name },
          h('h2', {}, h('span', { 'aria-hidden': 'true' }, fixEmoji(s.icon)), ` ${s.name}`),
          h(
            'div',
            { class: 'lb-cards' },
            acts.filter((a) => a.strand === s.id).map((a) => card(a.id, a.icon, a.title, () => (a.game ? ctx.go('games', { game: a.id }) : ctx.go('lab', { act: a.id })), !last(a))),
            s.id === 'home' ? card('try', '🧪', 'Try it!', () => ctx.go('lab', { act: 'try' })) : null,
          ),
        ),
      ),
    ),
  );
}

/* ------------------------------------------------------------------ one activity */

function playScreen(ctx: Ctx, act: Act): HTMLElement {
  const lv = levelIndex();
  // the rounds follow the child in this activity; what is written on the screen follows the level
  const rounds = act.make!(Math.random, labLevel(act.id, act.from));
  const score = { right: 0, asked: 0 };
  const bix = new Bix({ size: 'sm', bubble: false }).setMood('idle');
  const hear = h('button', { class: 'btn btn-round btn-sun btn-ear lb-ear', 'aria-label': 'Listen again' }, h('span', { class: 'icon-speaker' }));
  const stage = h('div', { class: 'lb-stage' });
  const host = h('div', { class: 'lb-body' }, stage);
  const bar = h('div', { class: 'play-stars g3-stars', 'aria-hidden': 'true' }, rounds.map(() => h('span', {}, '★')));
  const p: Play = { ctx, bix, stage, hear, lv };
  const sayAt = new Set(lv === 0 ? [rounds.length - 1] : [1, rounds.length - 1]);
  let asking = '';
  hear.addEventListener('click', () => {
    sfx.tap();
    void bix.talk(asking, 'idle');
  });
  const mark = (first: boolean) => {
    recordTap(first);
    labRound(act.id, first);
    score.asked++;
    if (first) score.right++;
  };

  const run = async () => {
    for (let i = 0; i < rounds.length; i++) {
      const x = rounds[i];
      asking = x.prompt;
      const box = h('div', { class: `lb-round v-${x.v}`, 'data-v': x.v, 'data-kind': x.kind, 'data-i': String(i) });
      // children who read (from Starters) see the question too
      stage.replaceChildren(...(lv >= 2 ? [h('p', { class: 'lb-q', lang: 'en' }, x.prompt)] : []), box);
      void bix.talk(x.prompt, 'idle', `${x.prompt} 🤔`);
      const r = await PLAYERS[x.v](p, x as never, box);
      if (!ctx.alive() || !r) return;
      if (x.v !== 'hunt' && !(x.v === 'choice' && x.guess)) mark(r.first);
      bar.children[i]?.classList.add('on');
      sfx.success();
      await bix.talk(`${r.line ?? pick(PRAISE)} ${x.praise}`, 'happy');
      if (!ctx.alive()) return;
      if (sayAt.has(i)) await sayIt(x);
      if (!ctx.alive()) return;
      await wait(250);
    }
    done();
  };
  /** The child says the sentence: seen (from the level that reads), heard, then the microphone. */
  const sayIt = async (x: Round) => {
    const box = h('div', { class: 'lb-say pop' }, h('span', { class: 'lb-say-icon', 'aria-hidden': 'true' }, '🗣️'), currentLevel().showText ? h('p', { class: 'lb-say-text', lang: 'en' }, x.say) : null);
    stage.replaceChildren(box);
    hear.hidden = true;
    await bix.talk(`Now you say it! ${x.say}`, 'listen');
    if (!ctx.alive()) return;
    const turn = micTurn(ctx, box, { expect: x.say, check: (alts) => readScore(wordHits(x.say, alts)) >= 0.6, again: () => void bix.talk(x.say, 'listen') });
    ctx.onCleanup(() => turn.cancel());
    const r = await turn;
    hear.hidden = false;
    if (!ctx.alive()) return;
    if (spoke(r)) await bix.talk(pick(PRAISE), 'happy');
  };
  const done = () => {
    host.classList.add('is-finished');
    countActivity();
    countGame(playedAs(act));
    labPlayed(act.id, score.right, score.asked, act.from);
    update(() => (dayLog().lab = (dayLog().lab ?? 0) + 1));
    sfx.reward();
    confetti(document.body, 40);
    void bix.talk('You have a super brain! Play again?', 'happy', 'Super brain!');
    const again = h('button', { class: 'btn btn-sun', 'aria-label': 'Play again', onclick: () => (sfx.tap(), ctx.go('lab', { act: act.id, n: String(Date.now()) })) }, '🔁 Again');
    const more = h('button', { class: 'btn btn-good', 'aria-label': 'Brain Lab', onclick: () => (sfx.tap(), ctx.go('lab')) }, '🧠 More');
    hear.hidden = true;
    stage.replaceChildren(h('div', { class: 'lb-end pop' }, h('span', { class: 'lb-end-icon', 'aria-hidden': 'true' }, '🧠⭐')), h('div', { class: 'game-done-inline lb-end-btns' }, h('div', { class: 'lb-end-row' }, todayRunning() ? todayNextButton(ctx) : [again, more])));
  };
  setTimeout(() => void run(), 300);
  return h('main', { class: `lab lab-play is-${act.strand}`, 'data-act': act.id }, top(ctx, act.title, bix, h('div', { class: 'lb-tools' }, hear, bar)), host);
}

/* ------------------------------------------------------------------ how each kind of round is played */

type Result = { first: boolean; /** said instead of a praise word */ line?: string } | null;
type Of<V extends Round['v']> = Extract<Round, { v: V }>;
const optEl = (o: { id: string; pic: Parameters<typeof picEl>[0]; label?: string }, cls = '') =>
  h('button', { class: `lb-opt pop ${cls}`, 'data-id': o.id, 'aria-label': o.label ?? o.id }, picEl(o.pic), o.label && currentLevel().showText ? h('span', { class: 'lb-opt-name' }, o.label) : null);
const nudge = (p: Play, line: string) => void p.bix.talk(line, 'encourage', 'Try again!');

async function choice(p: Play, x: Of<'choice'>, box: HTMLElement): Promise<Result> {
  const opts = x.options.map((o) => optEl(o, `o-${o.pic.k}`));
  const scene = h('div', { class: 'lb-scene' }, x.scene ? sceneEl(x.scene) : null);
  box.dataset.answer = x.answer;
  box.append(...(x.scene ? [scene] : []), h('div', { class: `lb-opts n${opts.length}` }, opts));
  for (let misses = 0; ; ) {
    const t = await once(opts);
    if (!p.ctx.alive()) return null;
    const right = t.dataset.id === x.answer;
    if (right || x.guess) {
      opts.forEach((o) => ((o as HTMLButtonElement).disabled = true));
      opts.find((o) => o.dataset.id === x.answer)?.classList.add('is-right');
      if (x.after) {
        scene.replaceChildren(sceneEl(x.after));
        if (x.guess) {
          t.classList.add('is-guess');
          sfx.pop();
          await p.bix.talk("Let's see!", 'idle');
          await wait(900); // it falls into the water
          if (!p.ctx.alive()) return null;
        }
      }
      const gap = box.querySelector('.lb-gap');
      if (gap) gap.replaceChildren(picEl(x.options.find((o) => o.id === x.answer)!.pic)), gap.classList.add('is-full');
      return { first: !misses, line: x.guess ? (right ? 'Yes!' : 'Look!') : undefined };
    }
    sfx.soft();
    shake(t);
    if (++misses >= hintAfter()) opts.find((o) => o.dataset.id === x.answer)?.classList.add('is-hint');
    nudge(p, x.again);
  }
}

async function order(p: Play, x: Of<'order'>, box: HTMLElement): Promise<Result> {
  let mixed = shuffle(x.items);
  while (mixed.every((m, i) => m === x.items[i])) mixed = shuffle(x.items);
  const slots = x.items.map((_, i) => h('div', { class: 'lb-slot' }, String(i + 1)));
  const cards = mixed.map((o) => optEl(o, `o-${o.pic.k}`));
  box.dataset.answer = x.items.map((o) => o.id).join(',');
  box.append(h('div', { class: 'lb-slots' }, slots), h('div', { class: `lb-opts n${cards.length}` }, cards));
  let first = true;
  for (let i = 0, misses = 0; i < x.items.length; ) {
    const t = await once(cards.filter((c) => !c.classList.contains('is-used')));
    if (!p.ctx.alive()) return null;
    if (t.dataset.id === x.items[i].id) {
      t.classList.add('is-used');
      t.classList.remove('is-hint');
      slots[i].replaceChildren(picEl(x.items[i].pic));
      slots[i].classList.add('is-full');
      sfx.pop();
      misses = 0;
      i++;
      if (i < x.items.length) void p.bix.talk(i === x.items.length - 1 ? 'And the last one?' : "What's next?", 'idle');
      continue;
    }
    first = false;
    sfx.soft();
    shake(t);
    if (++misses >= hintAfter()) cards.find((c) => c.dataset.id === x.items[i].id)?.classList.add('is-hint');
    nudge(p, x.again);
  }
  return { first };
}

async function sudoku(p: Play, x: Of<'sudoku'>, box: HTMLElement): Promise<Result> {
  const cells: (number | null)[] = x.grid.map((v, i) => (x.blanks.includes(i) ? null : v));
  const els = cells.map((v, i) => h(v === null ? 'button' : 'div', { class: `lb-sq ${v === null ? 'is-blank' : ''}`, 'data-at': String(i), ...(v === null ? { 'aria-label': 'empty square' } : {}) }, v === null ? '' : fixEmoji(x.symbols[v].e)));
  const keys = x.symbols.map((s, i) => optEl({ id: String(i), pic: { k: 'e', e: s.e }, label: s.name }));
  box.append(h('div', { class: `lb-sudoku n${x.n}` }, els), h('div', { class: `lb-opts n${keys.length}` }, keys));
  let first = true;
  /** The easiest empty square: only one can go there. */
  const easy = () => x.blanks.find((b) => cells[b] === null && candidates(x.n, cells, b).length === 1)!;
  let at = easy();
  const show = () => {
    els.forEach((e, i) => e.classList.toggle('is-at', i === at));
    box.dataset.answer = String(x.grid[at]);
  };
  show();
  for (let misses = 0; cells.includes(null); ) {
    const t = await once([...keys, ...x.blanks.filter((b) => cells[b] === null).map((b) => els[b])]);
    if (!p.ctx.alive()) return null;
    if (t.dataset.at) {
      at = Number(t.dataset.at);
      sfx.tap();
      show();
      continue;
    }
    const v = Number(t.dataset.id);
    if (v === x.grid[at]) {
      cells[at] = v;
      els[at].textContent = fixEmoji(x.symbols[v].e);
      els[at].classList.remove('is-blank', 'is-at');
      keys.forEach((k) => k.classList.remove('is-hint'));
      sfx.pop();
      misses = 0;
      if (cells.includes(null)) {
        void p.bix.talk(`The ${x.symbols[v].name}!`, 'happy');
        at = easy();
        show();
      }
      continue;
    }
    first = false;
    sfx.soft();
    shake(t);
    // show the one that is already in this line
    const same = peers(x.n, at).find((j) => cells[j] === v);
    if (same !== undefined) shake(els[same]);
    if (++misses >= hintAfter()) keys[x.grid[at]].classList.add('is-hint');
    nudge(p, x.again);
  }
  return { first };
}

const ARROW: Record<Dir, string> = { up: '⬆️', down: '⬇️', left: '⬅️', right: '➡️' };
async function path(p: Play, x: Of<'path'>, box: HTMLElement): Promise<Result> {
  const cells = Array.from({ length: x.w * x.h }, (_, i) => h('div', { class: `lb-tile ${x.rocks.includes(i) ? 'is-rock' : ''}` }, x.rocks.includes(i) ? fixEmoji('🪨') : i === x.goal ? h('span', { class: 'lb-goal' }, fixEmoji(x.e)) : ''));
  const walker = h('div', { class: 'lb-walker', 'aria-hidden': 'true' }, new Bix({ size: 'sm', bubble: false }).el);
  const board = h('div', { class: 'lb-board', style: `--w:${x.w};--h:${x.h}`, 'data-start': String(x.start) }, cells, walker);
  const arrows = (['left', 'up', 'down', 'right'] as Dir[]).map((d) => h('button', { class: `lb-opt lb-arrow is-${d}`, 'data-id': d, 'aria-label': `Go ${d}` }, ARROW[d]));
  box.dataset.answer = x.way.join(',');
  const place = (at: number) => walker.setAttribute('style', `--x:${at % x.w};--y:${Math.floor(at / x.w)}`);
  let at = x.start;
  place(at);
  let first = true;
  if (!x.plan) {
    box.append(board, h('div', { class: 'lb-pad' }, arrows));
    for (let misses = 0; at !== x.goal; ) {
      const t = await once(arrows);
      if (!p.ctx.alive()) return null;
      arrows.forEach((a) => a.classList.remove('is-hint'));
      const d = t.dataset.id as Dir;
      const to = move(x, at, d);
      if (to !== null) {
        at = to;
        place(at);
        sfx.pop();
        if (at !== x.goal) void p.bix.talk(`Go ${d}!`, 'happy');
        continue;
      }
      first = false;
      sfx.soft();
      shake(walker);
      if (++misses >= hintAfter()) hint(at);
      nudge(p, x.again);
    }
    return { first };
  }
  // make the whole plan first, then press ▶ and look
  const plan: Dir[] = [];
  const line = h('div', { class: 'lb-plan', 'aria-label': 'Plan' });
  const go = h('button', { class: 'btn btn-good lb-go', 'aria-label': 'Go' }, '▶ Go!');
  const undo = h('button', { class: 'btn btn-round btn-sun lb-undo', 'aria-label': 'Take one back' }, '⌫');
  box.append(h('div', { class: 'lb-boardcol' }, board, line), h('div', { class: 'lb-padcol' }, h('div', { class: 'lb-pad' }, arrows), h('div', { class: 'lb-padrow' }, undo, go)));
  const MAX = 14;
  const draw = (now = -1) => {
    // from 9 years: the same arrow again and again becomes one arrow with a number (a loop)
    const chips: { d: Dir; n: number; from: number }[] = [];
    plan.forEach((d, i) => {
      const l = chips[chips.length - 1];
      if (x.stack && l?.d === d) l.n++;
      else chips.push({ d, n: 1, from: i });
    });
    line.replaceChildren(...chips.map((c) => h('span', { class: `lb-chip ${now >= c.from && now < c.from + c.n ? 'is-now' : ''}` }, ARROW[c.d], c.n > 1 ? h('b', {}, `×${c.n}`) : null)));
  };
  function hint(from: number) {
    // the first step of a way from here
    const d = findWay(x, from, x.goal)?.[0];
    arrows.find((a) => a.dataset.id === d)?.classList.add('is-hint');
  }
  for (let misses = 0; ; ) {
    const t = await once([...arrows, go, undo]);
    if (!p.ctx.alive()) return null;
    arrows.forEach((a) => a.classList.remove('is-hint'));
    if (t === undo) {
      sfx.tap();
      plan.pop();
      draw();
      continue;
    }
    if (t !== go) {
      if (plan.length >= MAX) {
        shake(line);
        continue;
      }
      plan.push(t.dataset.id as Dir);
      sfx.tap();
      draw();
      void p.bix.talk(x.stack && plan.length > 1 && plan[plan.length - 2] === t.dataset.id ? `${numWord(runLength(plan))} times!` : `Go ${t.dataset.id}!`, 'idle');
      continue;
    }
    if (!plan.length) {
      shake(line);
      hint(x.start);
      nudge(p, 'Touch the arrows!');
      continue;
    }
    box.classList.add('is-running');
    let bump = false;
    for (let i = 0; i < plan.length && at !== x.goal; i++) {
      draw(i);
      const to = move(x, at, plan[i]);
      if (to === null) {
        bump = true;
        break;
      }
      at = to;
      place(at);
      sfx.pop();
      await wait(430);
      if (!p.ctx.alive()) return null;
    }
    box.classList.remove('is-running');
    if (at === x.goal) return { first };
    first = false;
    sfx.soft();
    shake(walker);
    nudge(p, bump ? x.again : 'Not there yet! Add more arrows!');
    await wait(900);
    if (!p.ctx.alive()) return null;
    at = x.start;
    place(at);
    draw();
    if (++misses >= hintAfter()) ghost();
  }
  /** After some tries: small dots show a way. */
  function ghost() {
    let g: number | null = x.start;
    for (const d of x.way) {
      g = move(x, g!, d);
      if (g !== null && g !== x.goal) cells[g].classList.add('is-way');
    }
  }
}
const runLength = (xs: Dir[]) => {
  let n = 1;
  while (xs[xs.length - 1 - n] === xs[xs.length - 1]) n++;
  return n;
};

async function share(p: Play, x: Of<'share'>, box: HTMLElement): Promise<Result> {
  const has = Array.from({ length: x.plates }, () => 0);
  let pile = x.total;
  const friends = ['🧒', '👧', '👦', '👶'];
  const pileEl = h('div', { class: `lb-pile ${x.total > 10 ? 'is-many' : ''}` });
  const plates = has.map((_, i) => h('button', { class: 'lb-plate', 'data-id': String(i), 'aria-label': `Plate ${i + 1}` }));
  const draw = () => {
    pileEl.replaceChildren(...Array.from({ length: pile }, () => h('span', {}, fixEmoji(x.e))));
    plates.forEach((pl, i) => pl.replaceChildren(h('span', { class: 'lb-friend', 'aria-hidden': 'true' }, friends[i]), h('span', { class: 'lb-dish' }, Array.from({ length: has[i] }, () => h('span', {}, fixEmoji(x.e))))));
    box.dataset.left = String(pile);
  };
  draw();
  box.dataset.answer = String(x.total / x.plates);
  box.append(pileEl, h('div', { class: `lb-plates n${x.plates}` }, plates));
  let first = true;
  for (;;) {
    const t = await once(plates);
    if (!p.ctx.alive()) return null;
    const i = Number(t.dataset.id);
    plates.forEach((q) => q.classList.remove('is-hint'));
    if (pile > 0) {
      pile--;
      has[i]++;
      sfx.pop();
    } else if (has[i] > 0) {
      has[i]--; // everything is given out but not fair: take one back
      pile++;
      sfx.tap();
    }
    draw();
    if (pile) continue;
    if (has.every((n) => n === has[0])) return { first };
    first = false;
    sfx.soft();
    plates[has.indexOf(Math.max(...has))].classList.add('is-hint');
    nudge(p, `${x.again} Take one back!`);
  }
}

async function shop(p: Play, x: Of<'shop'>, box: HTMLElement): Promise<Result> {
  const paid: number[] = [];
  const sum = () => paid.reduce((a, b) => a + b, 0);
  const tray = h('div', { class: 'lb-tray', 'aria-label': 'Money' });
  const total = h('b', { class: 'lb-total' });
  const coins = x.coins.map((n) => h('button', { class: 'lb-opt lb-coinbtn', 'data-id': String(n), 'aria-label': `${n}` }, picEl({ k: 'coin', n })));
  const back = h('button', { class: 'btn btn-round btn-sun lb-undo', 'aria-label': 'Take one back' }, '⌫');
  box.dataset.answer = String(x.price);
  box.append(
    h('div', { class: 'lb-stall' }, h('div', { class: 'lb-big' }, picEl({ k: 'e', e: x.e })), h('div', { class: 'lb-price' }, String(x.price))),
    h('div', { class: 'lb-paycol' }, h('div', { class: 'lb-payrow' }, tray, total, back), h('div', { class: 'lb-opts lb-purse' }, coins)),
  );
  const draw = () => {
    tray.replaceChildren(...paid.map((n) => picEl({ k: 'coin', n })));
    total.textContent = `${sum()} / ${x.price}`;
    total.classList.toggle('is-over', sum() > x.price);
  };
  draw();
  let first = true;
  while (sum() !== x.price) {
    const t = await once([...coins, back]);
    if (!p.ctx.alive()) return null;
    back.classList.remove('is-hint');
    if (t === back) {
      paid.pop();
      sfx.tap();
      draw();
      continue;
    }
    if (sum() > x.price || paid.length >= 20) {
      shake(tray);
      back.classList.add('is-hint');
      continue;
    }
    paid.push(Number(t.dataset.id));
    sfx.pop();
    draw();
    if (sum() === x.price) break;
    if (sum() > x.price) {
      first = false;
      sfx.soft();
      back.classList.add('is-hint');
      nudge(p, x.again);
    } else void p.bix.talk(`${numWord(sum())}…`, 'idle');
  }
  return { first };
}

/** A walk around the room: Bix waits, the child taps ✓ for each thing found. */
async function hunt(p: Play, x: Of<'hunt'>, box: HTMLElement): Promise<Result> {
  const dots = Array.from({ length: x.count }, () => h('span', { class: 'lb-found' }, '★'));
  const ok = h('button', { class: 'btn btn-good lb-foundbtn', 'aria-label': 'I found it' }, '✓');
  box.append(h('div', { class: 'lb-big' }, picEl({ k: 'e', e: x.e })), h('div', { class: 'lb-huntcol' }, h('div', { class: 'lb-founds' }, dots), ok));
  for (let n = 0; n < x.count; n++) {
    await once([ok]);
    if (!p.ctx.alive()) return null;
    dots[n].classList.add('on');
    sfx.pop();
    if (n < x.count - 1) await p.bix.talk(`${numWord(n + 1)}! Find one more!`, 'happy');
  }
  return { first: true };
}
const PLAYERS: { [V in Round['v']]: (p: Play, x: Of<V>, box: HTMLElement) => Promise<Result> } = { choice, order, sudoku, path, share, shop, hunt };

/* ------------------------------------------------------------------ Try it! */

function tryScreen(ctx: Ctx): HTMLElement {
  const x = experimentById(ctx.params.id ?? '');
  const bix = new Bix({ size: 'sm', bubble: false }).setMood('hello');
  if (!x) {
    setTimeout(() => ctx.alive() && void bix.talk('Get Mum or Dad! Pick one to try together!', 'happy'), 300);
    return h(
      'main',
      { class: 'lab lab-menu' },
      top(ctx, 'Try it!', bix, null),
      h('div', { class: 'lb-shelves' }, h('section', { class: 'lb-shelf is-home' }, h('div', { class: 'lb-cards' }, EXPERIMENTS.map((e) => h('button', { class: 'lb-card', 'data-try': e.id, 'aria-label': e.title, onclick: () => (sfx.tap(), ctx.go('lab', { act: 'try', id: e.id })) }, h('span', { class: 'lb-card-icon', 'aria-hidden': 'true' }, fixEmoji(e.icon)), h('span', { class: 'lb-card-name' }, e.title)))))),
    );
  }
  return trySteps(ctx, x, bix);
}
function trySteps(ctx: Ctx, x: Experiment, bix: Bix): HTMLElement {
  const stage = h('div', { class: 'lb-stage' });
  const showText = currentLevel().showText;
  let i = 0;
  const all = x.steps.length;
  const show = () => {
    const last = i >= all;
    const text = last ? x.ask : x.steps[i][1];
    const say = () => void bix.talk(text, last ? 'listen' : 'idle');
    const back = h('button', { class: 'btn btn-round btn-sun', 'aria-label': 'Back', hidden: i === 0, onclick: () => (sfx.tap(), i--, show()) }, '◀');
    const next = h('button', { class: 'btn btn-good lb-foundbtn', 'aria-label': last ? 'Done' : 'Next', onclick: () => (last ? end() : (sfx.tap(), i++, show())) }, last ? '✓' : '▶');
    stage.replaceChildren(
      h(
        'div',
        { class: 'lb-round lb-try', 'data-step': String(i) },
        h('div', { class: 'lb-big' }, picEl({ k: 'e', e: last ? x.icon : x.steps[i][0] })),
        h('div', { class: 'lb-trycol' }, h('div', { class: 'lb-trydots', 'aria-hidden': 'true' }, x.steps.map((_, k) => h('i', { class: k < i ? 'on' : k === i ? 'now' : '' }))), showText ? h('p', { class: 'lb-say-text', lang: 'en' }, text) : null, h('div', { class: 'lb-end-row' }, back, h('button', { class: 'btn btn-round btn-sun btn-ear', 'aria-label': 'Listen again', onclick: () => (sfx.tap(), say()) }, h('span', { class: 'icon-speaker' })), next)),
      ),
    );
    say();
  };
  const end = () => {
    countActivity();
    countGame('lab-try');
    update(() => (dayLog().lab = (dayLog().lab ?? 0) + 1));
    sfx.reward();
    confetti(document.body, 40);
    void bix.talk('You are a scientist! Well done!', 'happy');
    stage.replaceChildren(h('div', { class: 'lb-end pop' }, h('span', { class: 'lb-end-icon', 'aria-hidden': 'true' }, '🧪⭐')), h('div', { class: 'lb-end-row' }, h('button', { class: 'btn btn-good', 'aria-label': 'Brain Lab', onclick: () => (sfx.tap(), ctx.go('lab')) }, '🧠 More')));
  };
  setTimeout(() => ctx.alive() && show(), 300);
  return h('main', { class: 'lab lab-play is-home', 'data-act': 'try' }, top(ctx, x.title, bix, null), h('div', { class: 'lb-body' }, stage));
}
