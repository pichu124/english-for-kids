/** Pictures of the Brain Lab: shapes, houses, scales, towers, charts, the flower pot, the water tank. */
import { h } from '../lib/dom';
import { fixEmoji, wordEmoji } from '../lib/emoji';
import { COLOURS, type Pic, type Scene, type Shape } from '../lib/lab';

const INK = '#1d2440';
const S = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
const safe = (e: string) => wordEmoji(e) ?? fixEmoji(e);
const poly = (n: number, r = 42, turn = -90) => Array.from({ length: n }, (_, i) => ((a) => `${(50 + r * Math.cos(a)).toFixed(1)},${(52 + r * Math.sin(a)).toFixed(1)}`)(((360 / n) * i + turn) * (Math.PI / 180))).join(' ');
const SHAPES: Record<Shape, string> = {
  circle: '<circle cx="50" cy="50" r="42"/>',
  square: '<rect x="12" y="12" width="76" height="76"/>',
  triangle: '<polygon points="50,10 92,86 8,86"/>',
  rectangle: '<rect x="5" y="26" width="90" height="48"/>',
  oval: '<ellipse cx="50" cy="50" rx="45" ry="29"/>',
  diamond: '<polygon points="50,6 84,50 50,94 16,50"/>',
  star: `<polygon points="${Array.from({ length: 10 }, (_, i) => ((a, r) => `${(50 + r * Math.cos(a)).toFixed(1)},${(53 + r * Math.sin(a)).toFixed(1)}`)((36 * i - 90) * (Math.PI / 180), i % 2 ? 20 : 46)).join(' ')}"/>`,
  heart: '<path d="M50 88 C10 60 4 38 14 24 C26 8 44 14 50 30 C56 14 74 8 86 24 C96 38 90 60 50 88 Z"/>',
  pentagon: `<polygon points="${poly(5, 46)}"/>`,
  hexagon: `<polygon points="${poly(6, 46, 0)}"/>`,
};
const svg = (w: number, hg: number, body: string, cls = '') => `<svg class="lb-svg ${cls}" viewBox="0 0 ${w} ${hg}" aria-hidden="true">${body}</svg>`;
const boxBody = (c: string, x: number, y: number, s: number) => `<g ${S}><polygon points="${x},${y} ${x + s * 0.22},${y - s * 0.22} ${x + s * 1.22},${y - s * 0.22} ${x + s},${y}" fill="${c}" /><polygon points="${x + s},${y} ${x + s * 1.22},${y - s * 0.22} ${x + s * 1.22},${y + s * 0.78} ${x + s},${y + s}" fill="${c}"/><rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${c}"/><path d="M${x + s / 2} ${y} V${y + s}" stroke="#fff" stroke-width="6"/></g>`;
const pencil = (len: number, c: string, unit = 30) => {
  const w = len * unit;
  return `<g ${S}><rect x="2" y="8" width="${w - 26}" height="26" fill="${c}"/><polygon points="${w - 24},8 ${w - 2},21 ${w - 24},34" fill="#ffe2b8"/><polygon points="${w - 9},16.5 ${w - 2},21 ${w - 9},25.5" fill="${INK}"/><rect x="2" y="8" width="14" height="26" fill="#ff8fab"/></g>`;
};
const sector = (from: number, to: number, r: number) => {
  const p = (a: number) => `${(50 + r * Math.sin(a * 2 * Math.PI)).toFixed(2)} ${(50 - r * Math.cos(a * 2 * Math.PI)).toFixed(2)}`;
  return `M50 50 L${p(from)} A${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 1 ${p(to)} Z`;
};
const PARTS = {
  seed: `<ellipse cx="50" cy="52" rx="20" ry="30" fill="#a0672f" ${S} transform="rotate(25 50 52)"/><path d="M44 36 Q54 44 52 62" stroke="#fff" stroke-width="4" fill="none" opacity=".6"/>`,
  roots: `<path d="M50 8 V44 M50 30 Q30 40 22 70 M50 40 Q46 64 40 90 M50 36 Q70 46 78 74 M50 44 Q58 66 64 92 M30 52 Q20 56 12 54 M71 54 Q82 54 90 50" stroke="#a0672f" stroke-width="7" stroke-linecap="round" fill="none"/>`,
  stem: `<path d="M50 96 Q46 50 52 6" stroke="#2c8f3c" stroke-width="12" stroke-linecap="round" fill="none"/>`,
  leaf: `<path d="M12 84 Q6 20 88 12 Q92 84 24 84 Z" fill="#5cc46a" ${S}/><path d="M14 88 Q40 50 74 26" stroke="${INK}" stroke-width="4" fill="none"/>`,
  flower: `<g ${S} fill="#ff8fab">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="50" cy="24" rx="16" ry="21" transform="rotate(${a} 50 50)"/>`).join('')}</g><circle cx="50" cy="50" r="14" fill="#ffca3a" ${S}/>`,
};
const sizeOf = (p: Pic) => (p.k === 'e' && p.size ? ` is-size-${p.size}` : '');

export function picEl(p: Pic): HTMLElement {
  const box = (html: string, cls = '') => h('span', { class: `lb-pic lb-k-${p.k} ${cls}`, 'aria-hidden': 'true', html });
  switch (p.k) {
    case 'e':
      return h('span', { class: `lb-pic lb-k-e${sizeOf(p)}`, 'aria-hidden': 'true' }, safe(p.e));
    case 'text':
      return h('span', { class: `lb-pic lb-k-text ${p.text.length > 3 ? 'is-word' : ''}` }, p.text);
    case 'dot':
      return box(svg(100, 100, `<circle cx="50" cy="50" r="42" fill="${COLOURS[p.c]}" ${S}/>`));
    case 'shape':
      return box(svg(100, 100, `<g fill="${COLOURS[p.c]}" ${S}>${SHAPES[p.shape]}</g>`));
    case 'house':
      return box(svg(100, 100, `<g ${S}><rect x="16" y="44" width="68" height="50" fill="#fff8e7"/><polygon points="50,6 96,48 4,48" fill="${COLOURS[p.c]}"/><rect x="40" y="62" width="20" height="32" fill="${COLOURS[p.c]}"/></g>`));
    case 'box':
      return box(svg(100, 100, boxBody(COLOURS[p.c], 10, 26, 66)));
    case 'pencil':
      return box(svg(p.len * 30, 42, pencil(p.len, COLOURS[p.c])), 'is-wide');
    case 'tower':
      return box(svg(60, 7 * 24 + 8, `<g ${S}>${Array.from({ length: p.n }, (_, i) => `<rect x="10" y="${7 * 24 + 4 - (i + 1) * 24}" width="40" height="24" fill="${COLOURS[p.c]}"/>`).join('')}</g>`));
    case 'pizza':
      return box(svg(100, 100, p.parts === 1 ? `<circle cx="50" cy="50" r="44" fill="#ffb347" ${S}/><circle cx="36" cy="38" r="7" fill="#d1495b"/><circle cx="64" cy="44" r="7" fill="#d1495b"/><circle cx="48" cy="68" r="7" fill="#d1495b"/>` : `<circle cx="50" cy="50" r="44" fill="#eef1f7" ${S}/>${Array.from({ length: p.parts }, (_, i) => `<path d="${sector(i / p.parts, (i + 1) / p.parts, 44)}" fill="${i < p.on ? '#ffb347' : '#fff'}" ${S}/>${i < p.on ? ((a) => `<circle cx="${(50 + 26 * Math.sin(a)).toFixed(1)}" cy="${(50 - 26 * Math.cos(a)).toFixed(1)}" r="6.5" fill="#d1495b"/>`)(((i + 0.5) / p.parts) * 2 * Math.PI) : ''}`).join('')}`));
    case 'part':
      return box(svg(100, 100, PARTS[p.part]));
    case 'coin':
      return h('span', { class: `lb-pic lb-coin c${p.n}` }, String(p.n));
  }
}

const balance = ([a, b]: [Pic, Pic]) => {
  const col = (p: Pic) => (p.k === 'box' ? COLOURS[p.c] : '#ccc');
  // the first one is the heavier: its side hangs lower
  const flip = a.k === 'box' && b.k === 'box' && a.c < b.c;
  const [l, r, ly, ry] = flip ? [a, b, 96, 64] : [b, a, 64, 96];
  const pan = (x: number, y: number, c: string) => `<path d="M${x} ${y - 26} L${x - 34} ${y + 24} H${x + 34} Z" fill="none" stroke="${INK}" stroke-width="3"/>${boxBody(c, x - 20, y - 14, 36)}<path d="M${x - 40} ${y + 24} H${x + 40} Q${x + 30} ${y + 40} ${x} ${y + 40} Q${x - 30} ${y + 40} ${x - 40} ${y + 24}" fill="#cfd6e6" ${S}/>`;
  return svg(260, 170, `<path d="M130 36 V156 M96 158 H164" ${S} stroke-width="8"/><path d="M50 ${ly - 26} L210 ${ry - 26}" ${S} stroke-width="8"/><circle cx="130" cy="54" r="8" fill="#ffca3a" ${S}/>${pan(50, ly, col(l))}${pan(210, ry, col(r))}`, 'lb-balance');
};
const plant = (stage: number, night: boolean) => {
  const g: string[] = [];
  g.push(`<rect x="0" y="0" width="240" height="210" rx="18" fill="${night ? '#3b4470' : '#d9f2ff'}"/>`);
  if (stage >= 3) g.push(`<circle cx="204" cy="36" r="20" fill="#ffca3a" ${S}/>`);
  if (stage >= 2) g.push(`<path d="M120 148 Q117 ${stage >= 4 ? 90 : stage >= 3 ? 104 : 128} 121 ${stage >= 4 ? 66 : stage >= 3 ? 88 : 120}" stroke="#2c8f3c" stroke-width="8" stroke-linecap="round" fill="none"/>`);
  const leaf = (x: number, y: number, f: 1 | -1, s: number) => `<path transform="translate(${x} ${y}) scale(${f * s} ${s})" d="M0 0 Q14 -24 40 -18 Q34 10 0 0 Z" fill="#5cc46a" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
  if (stage >= 2) g.push(leaf(120, stage === 2 ? 124 : 126, 1, 0.8), leaf(120, stage === 2 ? 124 : 130, -1, 0.8));
  if (stage >= 3) g.push(leaf(120, 104, 1, 1), leaf(119, 108, -1, 1));
  if (stage >= 4) g.push(`<g transform="translate(84 18) scale(.74)">${PARTS.flower}</g>`);
  // a glass pot, so the seed and the roots can be seen
  g.push(`<path d="M76 146 H164 L154 202 H86 Z" fill="#c68b59" ${S}/><path d="M80 152 H160 L152 198 H88 Z" fill="#8a5a33"/>`);
  if (stage === 1) g.push(`<ellipse cx="120" cy="172" rx="9" ry="13" fill="#e8b777" stroke="${INK}" stroke-width="3" transform="rotate(20 120 172)"/>`);
  if (stage >= 2) g.push(`<path d="M120 150 V174 M120 158 Q108 166 102 184 M120 164 Q132 170 138 186 M120 172 Q120 184 116 192" stroke="#ffe2b8" stroke-width="4" stroke-linecap="round" fill="none"/>`);
  return svg(240, 210, g.join(''), 'lb-plant');
};

export function sceneEl(s: Scene): HTMLElement {
  switch (s.s) {
    case 'row':
      return h('div', { class: `lb-row n${s.pics.length}` }, s.pics.map((p) => h('span', { class: 'lb-cell' }, picEl(p))), h('span', { class: 'lb-cell lb-gap' }, '?'));
    case 'pic':
      return h('div', { class: 'lb-big' }, picEl(s.pic));
    case 'ear':
      return h('div', { class: 'lb-big' }, picEl({ k: 'e', e: '🤔' }));
    case 'groups':
      return h('div', { class: 'lb-groups' }, Array.from({ length: s.n }, () => h('div', { class: 'lb-bag' }, h('div', { class: 'lb-in', style: `--c:${Math.min(3, s.each)}` }, Array.from({ length: s.each }, () => h('span', {}, safe(s.e)))))));
    case 'chart':
      return h('div', { class: 'lb-chart' }, s.rows.map((r) => h('div', { class: 'lb-chart-row', 'data-n': String(r.n) }, h('span', { class: 'lb-chart-head' }, safe(r.e)), Array.from({ length: 6 }, (_, i) => h('span', { class: `lb-chart-cell ${i < r.n ? 'on' : ''}` }, i < r.n ? safe('🙂') : '')))));
    case 'balance':
      return h('div', { class: `lb-scales n${s.pairs.length}`, html: s.pairs.map(balance).join('') });
    case 'ruler': {
      const u = 30;
      const ticks = Array.from({ length: 11 }, (_, i) => `<path d="M${i * u + 10} 62 v${i % 5 ? 12 : 18}" stroke="${INK}" stroke-width="3"/><text x="${i * u + 10}" y="98" text-anchor="middle" font-size="17" font-weight="800" fill="${INK}">${i}</text>`).join('');
      const blocks = Array.from({ length: s.len }, (_, i) => `<rect x="${i * u + 10}" y="56" width="${u}" height="30" fill="${i % 2 ? '#8ecae6' : '#ffca3a'}" ${S}/>`).join('');
      return h('div', { class: 'lb-ruler', html: svg(330, 106, `<g transform="translate(10 4)">${pencil(s.len, COLOURS.red, u)}</g>${s.cm ? `<rect x="0" y="62" width="328" height="42" rx="5" fill="#fff4b8" ${S}/>${ticks}` : blocks}`) });
    }
    case 'plant':
      return h('div', { class: 'lb-plantbox', 'data-stage': String(s.stage), html: plant(s.stage, !!s.night) });
    case 'tank':
      return h('div', { class: `lb-tank is-${s.at}` }, h('span', { class: 'lb-thing', 'aria-hidden': 'true' }, safe(s.e)), h('div', { class: 'lb-water' }));
    case 'sky':
      return h('div', { class: `lb-sky ${s.night ? 'is-night' : ''}` }, h('span', { class: 'lb-sky-light' }, safe(s.night ? '🌙' : '☀️')), s.e ? h('span', { class: 'lb-sky-e' }, safe(s.e)) : null);
    case 'clues':
      return h('div', { class: 'lb-clues' }, s.clues.map((c) =>
        h('div', { class: `lb-clue is-${c.rel}` }, picEl({ k: 'e', e: c.e }), h('b', { 'aria-hidden': 'true' }, c.rel === 'is' ? '✓' : c.rel === 'not' ? '✗' : '↔'), c.rel === 'next' ? picEl({ k: 'e', e: c.e2! }) : picEl({ k: 'house', c: c.c! })),
      ));
  }
}
