import { Bix } from '../art/bix';
import type { Word } from '../content';
import { cardWord } from '../lib/cards';
import { h, shuffle, wait } from '../lib/dom';
import { currentLevel } from '../lib/level';
import { sfx } from '../lib/sfx';
import { getState } from '../lib/storage';
import { say } from '../lib/tts';
import type { Ctx } from '../router';
import { finish, shell } from './games2';
import { pick, PRAISE, wordPicture } from './lesson/shared';
import { confetti } from './widgets';

/** So many different cards are shown first; then Bix asks for so many of them. */
const MEET = 4;
const FIND = 4;
const EVERY_MS = 220;

/**
 * 📷 Magic Cards: the child shows paper cards to the camera and Bix knows them; then Bix asks for one
 * and the child runs to fetch it. Each camera picture is looked at for its code and dropped at once.
 * The camera is off until a parent allows it (parent area → printables) and stops with the screen.
 */
export function cardsGame(ctx: Ctx): HTMLElement {
  const bix = new Bix({ size: 'md' }).setMood('hello');
  const level = currentLevel();
  const video = h('video', { class: 'cd-video', muted: true, playsinline: true, 'aria-label': 'Camera' }) as HTMLVideoElement;
  video.muted = true;
  const seenRow = h('div', { class: 'cd-seen', 'aria-hidden': 'true' });
  const ask = h('div', { class: 'cd-ask' });
  const flip = h('button', { class: 'btn btn-round btn-sun cd-flip', 'aria-label': 'Other camera', hidden: true }, '🔄');
  const frame = h('div', { class: 'cd-frame' }, video, h('div', { class: 'cd-aim', 'aria-hidden': 'true' }), flip);
  const side = h('div', { class: 'cd-side' }, h('div', { class: 'cd-bix' }, bix.el), ask, seenRow);
  const el = shell(ctx, 'cards', 'Magic Cards', h('div', { class: 'cd-body' }, frame, side), new Bix({ size: 'sm', bubble: false }));
  el.querySelector('.game-bix')?.remove();
  let stream: MediaStream | undefined;
  let facing: 'user' | 'environment' = 'user';
  let onCard: ((w: Word) => void) | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const stop = () => {
    clearTimeout(timer);
    stream?.getTracks().forEach((t) => t.stop());
    stream = undefined;
    video.srcObject = null;
  };
  ctx.onCleanup(stop);

  /** No camera: grown-ups read what to do; the child hears "ask Mum or Dad". */
  const parents = (why: string, button = true) => {
    stop();
    el.querySelector('.cd-body')!.replaceChildren(
      h('div', { class: 'cd-help', lang: 'vi' }, h('div', { class: 'cd-bix' }, bix.el), h('div', {}, h('h2', {}, 'Dành cho bố mẹ'), h('p', {}, why), button ? h('button', { class: 'p-btn p-btn-main cd-parent', onclick: () => ctx.go('parent') }, '🔒 Mở khu bố mẹ') : null)),
    );
    void bix.talk('Ask Mum or Dad, please!', 'idle', '');
  };

  const open = async (): Promise<boolean> => {
    stop();
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } } });
      if (!ctx.alive()) {
        s.getTracks().forEach((t) => t.stop());
        return false;
      }
      stream = s;
      video.srcObject = s;
      video.classList.toggle('is-mirror', facing === 'user');
      await video.play().catch(() => undefined);
      return true;
    } catch (e) {
      const name = (e as Error)?.name;
      if (ctx.alive()) parents(name === 'NotAllowedError' ? 'Camera đang bị chặn. Chạm biểu tượng bên trái địa chỉ trang → Quyền → Camera → Cho phép, rồi mở lại trò này. (Nếu máy không hỏi gì, người quản lý máy chủ cần cho phép camera.)' : 'Không mở được camera trên máy này. Hãy đóng app khác đang dùng camera rồi thử lại.', false);
      return false;
    }
  };

  const scan = async () => {
    const { default: jsQR } = await import('jsqr');
    const canvas = document.createElement('canvas');
    const g = canvas.getContext('2d', { willReadFrequently: true })!;
    const look = () => {
      if (!ctx.alive() || !stream) return;
      if (onCard && video.videoWidth) {
        const k = Math.min(1, 960 / video.videoWidth);
        canvas.width = Math.round(video.videoWidth * k);
        canvas.height = Math.round(video.videoHeight * k);
        g.drawImage(video, 0, 0, canvas.width, canvas.height);
        const hit = jsQR(g.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: 'dontInvert' });
        g.clearRect(0, 0, canvas.width, canvas.height);
        const w = hit ? cardWord(hit.data, level.id) : undefined;
        if (w) onCard?.(w);
      }
      timer = setTimeout(look, EVERY_MS);
    };
    look();
  };
  /** The next card that `ok` accepts. */
  const nextCard = (ok: (w: Word) => boolean) =>
    new Promise<Word>((resolve) => {
      onCard = (w) => {
        if (!ok(w)) return;
        onCard = undefined;
        resolve(w);
      };
    });

  const run = async () => {
    if (!getState().settings.camera) return parents('Trò này dùng thẻ giấy. Mở Khu bố mẹ → Phiếu bài tập in → 📷 Thẻ phép thuật: in thẻ, cắt ra, rồi bật “Cho phép camera”. Bé giơ thẻ trước máy, Bix nhận ra và đọc tên. Hình từ camera chỉ xử lý ngay trên máy, không lưu, không gửi.');
    if (!navigator.mediaDevices?.getUserMedia) return parents('Trình duyệt này không cho web dùng camera.', false);
    if (!(await open())) return;
    void navigator.mediaDevices.enumerateDevices().then((d) => (flip.hidden = d.filter((x) => x.kind === 'videoinput').length < 2)).catch(() => undefined);
    void scan();
    const met: Word[] = [];
    await bix.talk('Show me a card!', 'listen');
    while (met.length < MEET) {
      const w = await nextCard((x) => !met.some((m) => m.text === x.text));
      if (!ctx.alive()) return;
      met.push(w);
      sfx.success();
      ask.replaceChildren(h('div', { class: 'cd-card pop', 'data-word': w.text }, wordPicture(w), level.showText ? h('b', { lang: 'en' }, w.text) : null));
      seenRow.appendChild(h('span', { class: 'tc-mini pop' }, wordPicture(w)));
      await bix.talk(`I see it! ${w.text}!`, 'happy', level.showText ? w.text : '👀');
      if (!ctx.alive()) return;
      if (met.length < MEET) await bix.talk('Show me another card!', 'listen');
    }
    await wait(300);
    seenRow.replaceChildren();
    for (const w of shuffle(met).slice(0, FIND)) {
      if (!ctx.alive()) return;
      // listening only: no picture of what is asked for
      ask.replaceChildren(h('button', { class: 'btn btn-round btn-sun btn-ear', 'aria-label': 'Listen again', onclick: () => void say(`Find this card! ${w.text}!`) }, h('span', { class: 'icon-speaker' })), h('span', { class: 'cd-q', 'data-want': w.text }, '❓'));
      await bix.talk(`Find this card! ${w.text}!`, 'listen', 'Find it!');
      let last = '';
      for (;;) {
        const got = await nextCard((x) => x.text !== last);
        if (!ctx.alive()) return;
        if (got.text === w.text) break;
        last = got.text;
        sfx.soft();
        // the other card has its name too
        await bix.talk(`This is another card. ${got.text}. Find this card! ${w.text}!`, 'listen', 'Find it!');
      }
      sfx.success();
      confetti(document.body, 16);
      ask.replaceChildren(h('div', { class: 'cd-card pop', 'data-word': w.text }, wordPicture(w), level.showText ? h('b', { lang: 'en' }, w.text) : null));
      seenRow.appendChild(h('span', { class: 'tc-mini pop' }, wordPicture(w)));
      await bix.talk(`${pick(PRAISE)} ${w.text}!`, 'happy');
    }
    if (!ctx.alive()) return;
    stop();
    ask.replaceChildren();
    finish(ctx, side, bix, 'cards', 'You found all the cards! Play again?');
  };
  flip.addEventListener('click', () => {
    sfx.tap();
    facing = facing === 'user' ? 'environment' : 'user';
    void open().then((ok) => ok && void scan());
  });
  // the camera is never on behind another app
  const hidden = () => {
    if (document.hidden) stop();
    else if (getState().settings.camera && !stream && video.isConnected && !el.querySelector('.game-done')) void open().then((ok) => ok && void scan());
  };
  document.addEventListener('visibilitychange', hidden);
  ctx.onCleanup(() => document.removeEventListener('visibilitychange', hidden));
  setTimeout(() => ctx.alive() && void run(), 400);
  return el;
}
