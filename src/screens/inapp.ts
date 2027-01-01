import { Bix } from '../art/bix';
import { h } from '../lib/dom';
import { isIOS } from '../lib/env';
import { openedAddress } from '../lib/level';
import type { Ctx } from '../router';

/**
 * The link was opened inside Zalo, Messenger or Facebook. Their built-in browser has no
 * microphone and may forget the child's progress, so the first card (for the parent, in
 * Vietnamese) moves the link — with its lesson — to Chrome or Safari.
 */
export function inAppScreen(ctx: Ctx): HTMLElement {
  const url = openedAddress();
  const browser = isIOS ? 'Safari' : 'Chrome';
  const copy = h('button', { class: `p-btn ${isIOS ? 'p-btn-main' : ''}`, 'data-inapp': 'copy' }, 'Chép link');
  const field = h('input', { class: 'p-input inapp-link', readonly: true, value: url, 'aria-label': 'Link', hidden: true }) as HTMLInputElement;
  const note = h('p', { class: 'p-saved', hidden: true });
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(url);
      note.textContent = `✓ Đã chép. Mở ${browser}, dán link vào ô địa chỉ.`;
    } catch {
      // no clipboard here: show the link, already selected
      field.hidden = false;
      field.select();
      note.textContent = `Chạm giữ vào link để chép, rồi dán vào ${browser}.`;
    }
    note.hidden = false;
  });
  const { host, pathname, search } = new URL(url);
  const chrome = `intent://${host}${pathname}${search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
  return h(
    'main',
    { class: 'welcome', lang: 'vi' },
    h('div', { class: 'wl-side' }, new Bix({ size: 'md', bubble: false }).setMood('hello').el),
    h(
      'section',
      { class: 'wl-body' },
      h(
        'div',
        { class: 'wl-card pop', 'data-step': 'inapp' },
        h('h1', { class: 'wl-title' }, `Mở bằng ${browser} để bé nói được`),
        h('p', { class: 'wl-lead' }, 'Trang đang mở bên trong Zalo, Facebook hoặc Messenger. Ở đây micro không chạy và tiến độ của bé có thể bị mất.'),
        isIOS
          ? h('ol', { class: 'p-steps' }, h('li', {}, 'Bấm nút ⋯ hoặc biểu tượng la bàn ở góc màn hình.'), h('li', {}, 'Chọn “Mở bằng Safari”.'), h('li', {}, 'Không thấy? Chép link rồi dán vào Safari.'))
          : null,
        h('div', { class: 'p-row' }, isIOS ? null : h('a', { class: 'p-btn p-btn-main', 'data-inapp': 'chrome', href: chrome }, '🌐 Mở bằng Chrome'), copy),
        field,
        note,
        h('div', { class: 'wl-nav' }, h('button', { class: 'p-btn wl-skip', 'data-inapp': 'stay', onclick: () => ctx.go('start') }, 'Vẫn dùng tạm ở đây')),
      ),
    ),
  );
}
