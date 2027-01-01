import { Bix } from '../art/bix';
import { LEVELS, type Word } from '../content';
import { hintAfter } from '../lib/adapt';
import { h, shuffle, wait } from '../lib/dom';
import { currentLevel } from '../lib/level';
import { matchSpeech } from '../lib/match';
import { sfx } from '../lib/sfx';
import { dayLog, update } from '../lib/storage';
import { claim, claims, taught, teachable, teachRound, wordsTaught } from '../lib/teach';
import { say } from '../lib/tts';
import type { Ctx } from '../router';
import { finish, once, shell } from './games2';
import { wordPicture } from './lesson/shared';
import { micTurn, spoke } from './mic';

/**
 * 🎓 Teach Bix: the child teaches four words, then Bix tries them himself and mixes some up;
 * the child says ✓ or ✗ and tells him what it really is.
 */
export function teachGame(ctx: Ctx): HTMLElement {
  const level = currentLevel();
  const readers = LEVELS.findIndex((l) => l.id === level.id) >= 2;
  const round = teachRound(level.id);
  const words = round.map((r) => r.word);
  const pool = teachable(level.id);
  const bix = new Bix({ size: 'lg' }).setMood('hello');
  const head = h('div', { class: 'tc-head', 'aria-label': 'Words Bix knows' }, h('span', { class: 'tc-brain', 'aria-hidden': 'true' }, '🧠'), h('b', { class: 'tc-count' }, String(wordsTaught())), h('span', { class: 'tc-known' }));
  const stage = h('div', { class: 'tc-stage' });
  const mic = h('div', { class: 'tell-mic' });
  const host = h('div', { class: 'tell-side' }, stage, mic);
  const el = shell(ctx, 'teach', 'Teach Bix', h('div', { class: 'tell-body' }, h('div', { class: 'tell-stage tc-bix' }, bix.el), host), new Bix({ size: 'sm', bubble: false }));
  el.querySelector('.game-bix')!.replaceWith(head);
  let spoken = 0;

  const others = (w: Word, n: number) => shuffle(pool.filter((x) => x !== w && x.text !== w.text)).slice(0, n);
  const card = (w: Word, cls = '') => h('div', { class: `tc-card ${cls}` }, wordPicture(w));
  const wiggle = (e: HTMLElement) => {
    e.classList.remove('shake');
    void e.offsetWidth;
    e.classList.add('shake');
  };
  /** The child says the word (any try is welcome; ▶ goes on). */
  const sayIt = async (w: Word) => {
    const r = await micTurn(ctx, mic, { expect: w.text, check: (alts) => matchSpeech(w.text, w.accept ?? [], alts).ok, tries: 2, again: () => void say('Say it, teacher!') });
    if (spoke(r)) spoken++;
  };
  const learned = (w: Word) => {
    taught(w);
    head.querySelector('.tc-count')!.textContent = String(wordsTaught());
    head.querySelector('.tc-known')!.appendChild(h('span', { class: 'tc-mini pop' }, wordPicture(w)));
  };

  /** Before reading: Bix asks for a word, the child shows him its picture, then says it. */
  const show = async (w: Word) => {
    const cards = shuffle([w, ...others(w, 2)]).map((x) => h('button', { class: 'tc-card', 'aria-label': x === w ? w.text : 'Another picture', 'data-right': x === w ? '1' : '0' }, wordPicture(x)));
    stage.replaceChildren(h('div', { class: 'tc-cards' }, cards));
    await bix.talk(`Show me, teacher! ${w.text}!`, 'listen', '❓');
    for (let miss = 0; ; ) {
      const c = await once(cards);
      if (!ctx.alive()) return;
      if (c.dataset.right === '1') {
        sfx.success();
        cards.forEach((o) => o !== c && o.remove());
        break;
      }
      sfx.soft();
      wiggle(c);
      if (++miss >= hintAfter()) cards.find((o) => o.dataset.right === '1')!.classList.add('is-hint');
      void say(`Listen again! ${w.text}!`);
    }
    void bix.talk('Say it, teacher!', 'listen', '👂');
    await sayIt(w);
  };
  /** Readers: only the picture; the child finds the word alone, or picks it from three written ones. */
  const recall = async (w: Word, forgot: boolean) => {
    const buttons = shuffle([w, ...others(w, 2)]).map((x) => h('button', { class: 'tc-word', lang: 'en', 'data-right': x === w ? '1' : '0' }, x.text));
    stage.replaceChildren(card(w, 'is-big'), h('div', { class: 'tc-words' }, buttons));
    void bix.talk(forgot ? "I forgot this one! What's this, teacher?" : "What's this, teacher?", 'listen', forgot ? 'I forgot!' : "What's this?");
    const voice = micTurn(ctx, mic, { expect: w.text, check: (alts) => matchSpeech(w.text, w.accept ?? [], alts).ok, tries: 2, again: () => void say('Say it, or touch the word!') });
    const tapped = (async () => {
      for (let miss = 0; ; ) {
        const b = await once(buttons);
        if (b.dataset.right === '1') return;
        sfx.soft();
        wiggle(b);
        if (++miss >= hintAfter()) buttons.find((o) => o.dataset.right === '1')!.classList.add('is-hint');
        void say('Hmm, are you sure?');
      }
    })();
    await Promise.race([tapped, voice.then((r) => void (spoke(r) && spoken++))]);
    voice.cancel();
  };

  const run = async () => {
    await bix.talk(wordsTaught() ? 'Hello, teacher! Teach me more words!' : 'Hello, teacher! I come from far away. Teach me English!', 'happy', 'Hello, teacher!');
    for (const { word, forgot } of round) {
      if (!ctx.alive()) return;
      await (readers ? recall(word, forgot) : show(word));
      if (!ctx.alive()) return;
      sfx.success();
      stage.replaceChildren(card(word, 'is-big'));
      learned(word);
      await bix.talk(`${word.text}! Now I know it! Thank you, teacher!`, 'happy', word.text);
      await wait(250);
    }
    if (!ctx.alive()) return;
    // the other way round: Bix tries, and the child checks him
    await bix.talk('Now I try! Am I right?', 'happy');
    for (const { shown, said } of claims(words)) {
      if (!ctx.alive()) return;
      const right = shown === said;
      const yes = h('button', { class: 'btn tc-yes', 'aria-label': 'Yes', 'data-ok': right ? '1' : '0' }, '✓');
      const no = h('button', { class: 'btn tc-no', 'aria-label': 'No', 'data-ok': right ? '0' : '1' }, '✗');
      const pic = card(shown, 'is-big');
      stage.replaceChildren(pic, h('div', { class: 'tc-check' }, yes, no));
      await bix.talk(claim(said), 'listen', readers ? claim(said) : '❓');
      for (let miss = 0; ; ) {
        const b = await once([yes, no]);
        if (!ctx.alive()) return;
        if (b.dataset.ok === '1') break;
        sfx.soft();
        wiggle(b);
        if (++miss >= hintAfter()) (right ? yes : no).classList.add('is-hint');
        void bix.talk(`Look again, teacher! ${claim(said)}`, 'listen', readers ? claim(said) : '❓');
      }
      sfx.success();
      stage.replaceChildren(pic); // (the buttons have done their work)
      if (right) await bix.talk('Yes! I am learning!', 'happy');
      else {
        void bix.talk('Oh! What is it, teacher?', 'listen', 'What is it?');
        await sayIt(shown);
        if (!ctx.alive()) return;
        await bix.talk(`Oh, I see! ${claim(shown)} Thank you, teacher!`, 'happy', readers ? claim(shown) : '💡');
      }
      await wait(200);
    }
    if (!ctx.alive()) return;
    stage.remove();
    mic.remove();
    if (spoken) update(() => void (dayLog().talk = (dayLog().talk ?? 0) + 1));
    finish(ctx, host, bix, 'teach', 'You are a great teacher! Play again?');
  };
  setTimeout(() => ctx.alive() && void run(), 400);
  return el;
}
