import { Bix } from '../art/bix';
import { blockSVG } from '../art/blocks';
import { blockDefs, topicById } from '../content';
import { fromHTML, h } from '../lib/dom';
import { sfx } from '../lib/sfx';
import { getState, update, type PlacedBlock } from '../lib/storage';
import { say } from '../lib/tts';
import type { Ctx } from '../router';
import { homeButton } from './widgets';
import { currentLevel } from '../lib/level';
import { suggestedTopic } from '../lib/today';

export const COLS = 12;
export const ROWS = 7;

type Drag = {
  type: string;
  /** Set when moving an already placed block. */
  placed?: PlacedBlock;
  ghost: HTMLElement;
  pointerId: number;
  startX: number;
  startY: number;
  moved: boolean;
  source: HTMLElement;
};
/** A finger down on a tray block: not yet a drag (it may be a sideways swipe of the tray, or a tap). */
type Press = { type: string; pointerId: number; x: number; y: number; source: HTMLElement };

/**
 * "My World": a simple sandbox. The child drags an earned block onto the grid, or taps the block
 * and then a square. The tray is one row that slides sideways, with only the blocks the child owns
 * (newest first) and the next one to earn — so the building ground keeps the screen.
 */
export function worldScreen(ctx: Ctx): HTMLElement {
  const defs = blockDefs();
  const defOf = (type: string) => defs.find((d) => d.type === type) ?? { type, name: type, style: 'plain' as const, color: '#9aa3b5' };
  const fresh = ctx.params.fresh;

  const bix = new Bix({ size: 'sm' }).setMood('hello');
  const grid = h('div', { class: 'world-grid', style: `--cols:${COLS};--rows:${ROWS}` });
  const marker = h('div', { class: 'world-marker', hidden: true });
  grid.appendChild(marker);
  const area = h('div', { class: 'world-area' }, h('div', { class: 'world-frame' }, grid, h('div', { class: 'world-ground', 'aria-hidden': 'true' })));
  const tray = h('div', { class: 'world-tray', 'aria-label': 'Blocks' });

  const el = h(
    'main',
    { class: 'world' },
    h('header', { class: 'world-top' }, homeButton(ctx), h('h1', { class: 'world-title' }, 'My World'), h('div', { class: 'world-bix' }, bix.el)),
    area,
    tray,
  );

  // ----- layout: largest square cells that fit -----
  const fit = () => {
    const r = area.getBoundingClientRect();
    const cell = Math.max(24, Math.floor(Math.min((r.width - 16) / COLS, (r.height - 30) / ROWS)));
    grid.style.width = `${cell * COLS}px`;
    grid.style.height = `${cell * ROWS}px`;
    grid.style.setProperty('--cell', `${cell}px`);
  };
  const ro = new ResizeObserver(fit);
  ro.observe(area);
  ctx.onCleanup(() => ro.disconnect());

  // ----- rendering -----
  const blockEl = (type: string) => {
    const d = defOf(type);
    return fromHTML<SVGElement>(blockSVG(d.style, d.color));
  };

  function renderGrid() {
    grid.querySelectorAll('.world-block').forEach((n) => n.remove());
    for (const p of getState().blocks.placed) {
      const b = h('div', { class: 'world-block', style: `--x:${p.x};--y:${p.y}`, 'data-id': p.id }, blockEl(p.type));
      b.addEventListener('pointerdown', (e) => startDrag(e, p.type, b, p));
      grid.appendChild(b);
    }
  }

  function renderTray() {
    const { blocks, topics } = getState();
    const inv = blocks.inventory;
    const last = (type: string) => topics[type]?.lastDone ?? '';
    const owned = defs.filter((d) => (inv[d.type] ?? 0) > 0).sort((a, b) => Number(b.type === fresh) - Number(a.type === fresh) || last(b.type).localeCompare(last(a.type)));
    // the next block to earn: the picture of its lesson shows how
    const nextUnit = suggestedTopic(currentLevel().id);
    const next = nextUnit && !topics[nextUnit.id]?.completed ? defs.filter((d) => d.type === nextUnit.id && !inv[d.type]) : [];
    if (picked && !(inv[picked] ?? 0)) picked = null;
    tray.replaceChildren(
      ...[...owned, ...next].map((d) => {
        const n = inv[d.type] ?? 0;
        const item = h(
          'button',
          { class: `tray-item ${n ? '' : 'is-empty'} ${d.type === fresh && n ? 'is-fresh' : ''} ${d.type === picked ? 'is-picked' : ''}`, 'data-type': d.type, 'aria-label': `${d.name}: ${n}` },
          blockEl(d.type),
          h('span', { class: 'tray-count' }, n ? String(n) : (topicById(d.type)?.icon ?? '?')),
        );
        if (n) item.addEventListener('pointerdown', (e) => press(e, d.type, item));
        else
          item.addEventListener('click', () => {
            const t = topicById(d.type);
            sfx.soft();
            void bix.talk(t ? `Finish ${t.title} to get this block!` : 'Learn more to get this block!', 'encourage', t ? `${t.icon} → ${d.name}` : d.name);
          });
        return item;
      }),
    );
  }

  // ----- drag & drop -----
  let drag: Drag | null = null;
  let picked: string | null = null; // the block chosen by a tap, waiting for a square

  /** Finger down in the tray: up or down = lift the block; sideways = the browser slides the row; no move = pick. */
  function press(e: PointerEvent, type: string, source: HTMLElement) {
    if (drag || e.button) return;
    const p: Press = { type, pointerId: e.pointerId, x: e.clientX, y: e.clientY, source };
    const mouse = e.pointerType === 'mouse';
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== p.pointerId) return;
      const dx = Math.abs(ev.clientX - p.x);
      const dy = Math.abs(ev.clientY - p.y);
      if (mouse ? Math.hypot(dx, dy) > 6 : dy > 8 && dy > dx) {
        off();
        startDrag(ev, type, source);
      }
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== p.pointerId) return;
      off();
      if (Math.hypot(ev.clientX - p.x, ev.clientY - p.y) > 12) return;
      picked = picked === type ? null : type;
      sfx.tap();
      renderTray();
      grid.classList.toggle('is-waiting', !!picked);
    };
    const off = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', off);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', off); // the row is sliding
    ctx.onCleanup(off);
  }

  /** Put a block from the tray on a square. */
  function place(type: string, c: { x: number; y: number }) {
    update((s) => {
      if ((s.blocks.inventory[type] ?? 0) <= 0) return;
      s.blocks.inventory[type]--;
      s.blocks.placed.push({ id: Math.random().toString(36).slice(2, 9), type, x: c.x, y: c.y });
    });
    sfx.place();
    const count = getState().blocks.placed.length;
    if (count === 1 || count % 5 === 0) void bix.talk(count === 1 ? 'Wow! Keep building!' : 'So cool!', 'happy');
  }
  // tap a block, then tap a square
  grid.addEventListener('click', (e) => {
    if (!picked || (e.target as HTMLElement).closest('.world-block')) return;
    const c = cellAt(e.clientX, e.clientY);
    if (!c || occupied(c.x, c.y)) return;
    place(picked, c);
    renderGrid();
    renderTray();
    grid.classList.toggle('is-waiting', !!picked);
  });

  function cellAt(clientX: number, clientY: number): { x: number; y: number } | null {
    const r = grid.getBoundingClientRect();
    if (clientX < r.left || clientX >= r.right || clientY < r.top || clientY >= r.bottom) return null;
    return { x: Math.floor(((clientX - r.left) / r.width) * COLS), y: Math.floor(((clientY - r.top) / r.height) * ROWS) };
  }
  const occupied = (x: number, y: number, except?: PlacedBlock) =>
    getState().blocks.placed.some((p) => p !== except && p.x === x && p.y === y);

  function startDrag(e: PointerEvent, type: string, source: HTMLElement, placed?: PlacedBlock) {
    if (drag) return;
    e.preventDefault();
    const size = parseFloat(grid.style.getPropertyValue('--cell')) || 60;
    const ghost = h('div', { class: 'world-ghost', style: `width:${size}px;height:${size}px` }, blockEl(type));
    document.body.appendChild(ghost);
    drag = { type, placed, ghost, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, moved: false, source };
    source.setPointerCapture?.(e.pointerId);
    source.classList.add('is-lifted');
    moveGhost(e.clientX, e.clientY);
    source.addEventListener('pointermove', onMove);
    source.addEventListener('pointerup', onUp);
    source.addEventListener('pointercancel', onCancel);
    sfx.tap();
  }

  function moveGhost(x: number, y: number) {
    if (!drag) return;
    drag.ghost.style.transform = `translate(${x}px, ${y}px) translate(-50%, -60%)`;
    const c = cellAt(x, y);
    if (c && !occupied(c.x, c.y, drag.placed)) {
      marker.hidden = false;
      marker.style.setProperty('--x', String(c.x));
      marker.style.setProperty('--y', String(c.y));
    } else marker.hidden = true;
  }

  function onMove(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 8) drag.moved = true;
    moveGhost(e.clientX, e.clientY);
  }

  function endDrag() {
    if (!drag) return;
    const d = drag;
    drag = null;
    d.ghost.remove();
    d.source.classList.remove('is-lifted');
    d.source.removeEventListener('pointermove', onMove);
    d.source.removeEventListener('pointerup', onUp);
    d.source.removeEventListener('pointercancel', onCancel);
    marker.hidden = true;
  }

  function onCancel() {
    endDrag();
  }

  function onUp(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const d = drag;
    endDrag();
    const c = cellAt(e.clientX, e.clientY);

    if (d.placed) {
      const p = d.placed;
      if (!d.moved) {
        // a tap on a placed block: little hop
        const node = grid.querySelector(`[data-id="${p.id}"]`);
        node?.classList.remove('hop');
        void (node as HTMLElement | null)?.offsetWidth;
        node?.classList.add('hop');
        sfx.pop();
        return;
      }
      if (c && !occupied(c.x, c.y, p)) {
        // looked up by id: another window may have saved meanwhile, and `p` is then an old copy
        update((s) => {
          const q = s.blocks.placed.find((x) => x.id === p.id);
          if (q) Object.assign(q, { x: c.x, y: c.y });
        });
        sfx.place();
      } else if (!c) {
        // dragged off the world → back to the tray
        update((s) => {
          if (!s.blocks.placed.some((q) => q.id === p.id)) return;
          s.blocks.placed = s.blocks.placed.filter((q) => q.id !== p.id);
          s.blocks.inventory[p.type] = (s.blocks.inventory[p.type] ?? 0) + 1;
        });
        sfx.soft();
      }
    } else if (c && !occupied(c.x, c.y)) {
      place(d.type, c);
    }
    renderGrid();
    renderTray();
  }
  ctx.onCleanup(endDrag);

  renderGrid();
  renderTray();
  requestAnimationFrame(fit);

  setTimeout(() => {
    if (!ctx.alive()) return;
    const st = getState();
    const unplaced = Object.values(st.blocks.inventory).reduce((a, b) => a + b, 0);
    if (fresh && unplaced) void bix.talk('Drag your new block into your world!', 'encourage', 'Drag it here!');
    else if (!st.blocks.totalEarned) void bix.talk('Finish a lesson to get blocks!', 'encourage', 'Learn to get blocks!');
    else void say('Let’s build!');
  }, 400);

  return el;
}
