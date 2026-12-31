/** All pictures of the app, drawn here as flat shapes: one motif per topic on a coloured ground, and the people of the dialogues. */
import { fromHTML } from '../../src/lib/dom';

const R = '#c23b2a', Y = '#e8b04a', J = '#1f7265', B = '#34568f', P = '#5c3a5e', K = '#dfa79c', S = '#a5c8d3', I = '#1d2438', W = '#fffdf8', C = '#f6e7cb', N = '#8f5a34', O = '#d9793f', L = '#b9cfa4', D = '#d5d8dc';
const GROUND = { r: ['#b83526', '#a22c1f'], y: ['#e3aa45', '#d69a33'], j: ['#1c6a5e', '#165a50'], b: ['#2d4c82', '#243f6e'], p: ['#573659', '#48294b'], k: ['#d99d91', '#cd8d80'], s: ['#9cc1cd', '#87b1bf'] } as const;
export type Ground = keyof typeof GROUND;

const rect = (x: number, y: number, w: number, h: number, f: string, r = 0, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${more}/>`;
const circ = (x: number, y: number, r: number, f: string, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${more}/>`;
const oval = (x: number, y: number, a: number, b: number, f: string) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"/>`;
const path = (d: string, f: string, more = '') => `<path d="${d}" fill="${f}" ${more}/>`;
const line = (d: string, c: string, w = 4) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const char = (c: string, x: number, y: number, s: number, f: string) => `<text x="${x}" y="${y}" font-size="${s}" fill="${f}" text-anchor="middle" font-family="Chu Han, Kaiti SC, serif">${c}</text>`;
const tilt = (deg: number, s: string) => `<g transform="rotate(${deg} 60 60)">${s}</g>`;
const many = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');
const steam = (x: number, y: number) => line(`M${x} ${y}q-5-6 0-12t0-12`, W, 3.5);
const star = (x: number, y: number, r: number, f: string) => path('M' + many(10, (i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; return `${i ? 'L' : ''}${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; }) + 'Z', f);
const heart = (x: number, y: number, s: number, f: string) => path(`M${x} ${y + s}C${x - s * 1.7} ${y - s * 0.1} ${x - s} ${y - s * 1.2} ${x} ${y - s * 0.4}C${x + s} ${y - s * 1.2} ${x + s * 1.7} ${y - s * 0.1} ${x} ${y + s}Z`, f);
const cloud = (x: number, y: number, k: number, f: string) => `<g transform="translate(${x} ${y}) scale(${k})">${circ(0, 0, 11, f)}${circ(15, -6, 14, f)}${circ(31, 1, 10, f)}${rect(-10, 0, 50, 11, f, 5.5)}</g>`;

/** name → [grounds it looks good on, drawing]. The picture is 120 × 120. */
const MOTIF: Record<string, [string, string]> = {
  tones: ['bjr', many(5, (i) => line(`M14 ${28 + i * 16}h92`, 'rgba(255,255,255,.35)', 2)) + line('M18 32h17', Y, 7) + line('M42 62l17-28', W, 7) + line('M65 60q9 40 19 4', K, 7) + line('M90 32l14 58', O, 7)],
  letters: ['jrb', tilt(-7, rect(18, 30, 46, 58, W, 5) + `<text x="41" y="72" font-size="40" font-weight="700" fill="${R}" text-anchor="middle">q</text>`) + tilt(8, rect(58, 34, 46, 58, C, 5) + `<text x="81" y="76" font-size="40" font-weight="700" fill="${B}" text-anchor="middle">ü</text>`)],
  hello: ['bjp', path('M18 26h50a8 8 0 0 1 8 8v26a8 8 0 0 1-8 8H42L28 80V68H18a8 8 0 0 1-8-8V34a8 8 0 0 1 8-8Z', W) + char('你', 43, 58, 34, I) + path('M62 56h40a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8h-4v12L84 96H62a8 8 0 0 1-8-8V64a8 8 0 0 1 8-8Z', Y) + char('好', 82, 87, 32, I)],
  globe: ['ykr', circ(60, 58, 34, S) + path('M36 36q14-10 24-8t6 12-12 6-4 14-14 2-10-10ZM66 60q14-6 24 2-2 18-14 26-8-4-6-14t-4-14Z', J) + line('M60 96v10M42 106h36', I, 5) + line('M84 24a44 44 0 0 1 0 68', I, 4)],
  family: ['yks', oval(60, 112, 54, 20, J) + circ(38, 50, 15, '#f7c9a3') + path('M22 50a16 17 0 0 1 32-2q-14 1-18-6-4 8-14 8Z', I) + path('M18 100q0-34 20-34t20 34Z', R) + circ(82, 46, 16, '#f7c9a3') + path('M65 60V44a17 17 0 0 1 34 0v16q-4-6-4-16-14 0-20-7-2 8-6 9Z', '#4a2d20') + path('M61 100q0-38 21-38t21 38Z', B) + circ(60, 76, 11, '#f7c9a3') + path('M49 75a11 11 0 0 1 22 0q-12 0-15-6-2 5-7 6Z', I) + path('M46 106q0-20 14-20t14 20Z', Y)],
  clock: ['rjk', line('M34 96l-8 10M86 96l8 10', I, 6) + circ(32, 32, 13, Y) + circ(88, 32, 13, Y) + circ(60, 64, 38, I) + circ(60, 64, 31, W) + line('M60 42v22l15 9', I, 5) + circ(60, 64, 4, R) + line('M60 37v2M60 89v2M33 64h2M85 64h2', I, 3)],
  basket: ['bpj', circ(44, 46, 15, R) + circ(66, 40, 16, O) + circ(82, 50, 13, L) + path('M50 30q2-12 14-14-1 12-14 14Z', L) + path('M18 54h84l-9 44a8 8 0 0 1-8 6H35a8 8 0 0 1-8-6Z', N) + many(3, (i) => line(`M${26 + i * 3} ${68 + i * 13}h${68 - i * 6}`, '#b37a4b', 5))],
  phone: ['ykj', tilt(-10, rect(34, 12, 52, 96, I, 10) + rect(39, 21, 42, 74, S, 3) + path('M39 80l14-18 12 12 7-7 9 11v17H39Z', J) + circ(68, 40, 7, Y) + circ(60, 101, 3.5, W))],
  bag: ['yjs', path('M42 34a18 18 0 0 1 36 0', 'none', `stroke="${I}" stroke-width="6"`) + rect(26, 32, 68, 72, R, 18) + rect(34, 66, 52, 30, '#962a1c', 8) + rect(34, 48, 52, 7, Y, 3) + rect(54, 62, 12, 14, Y, 3)],
  tea: ['rjb', steam(50, 34) + steam(64, 30) + path('M26 52q0-12 30-12t30 12q8 34-10 48H36Q18 86 26 52Z', W) + path('M86 58q18-4 14 14-3 12-18 14', 'none', `stroke="${W}" stroke-width="7"`) + path('M27 62 8 50l-2 7 20 20Z', W) + oval(56, 42, 20, 5, D) + circ(56, 36, 5, D) + char('茶', 55, 86, 32, J)],
  noodles: ['bjr', steam(44, 32) + steam(60, 28) + line('M74 62 104 14M82 64 112 20', '#ffd9a0', 5) + oval(56, 60, 44, 13, C) + many(4, (i) => line(`M${26 + i * 13} 62q7-10 14 0`, Y, 5)) + circ(40, 57, 6, L) + oval(66, 56, 9, 6, O) + path('M12 60h88q0 40-32 44H44Q12 100 12 60Z', R) + rect(38, 102, 36, 7, '#962a1c', 2) + line('M22 74q34 14 68 0', Y, 4)],
  calendar: ['jbp', rect(20, 26, 80, 78, W, 8) + path('M28 26h64a8 8 0 0 1 8 8v16H20V34a8 8 0 0 1 8-8Z', R) + rect(36, 16, 7, 18, I, 3.5) + rect(77, 16, 7, 18, I, 3.5) + many(8, (i) => circ(34 + (i % 4) * 17, 66 + Math.floor(i / 4) * 20, 5.5, i === 5 ? R : D))],
  apple: ['ysb', path('M60 38c-10-10-38-8-38 24 0 26 20 46 32 42 4-2 8-2 12 0 12 4 32-16 32-42 0-32-28-34-38-24Z', R) + path('M36 56q2-12 12-12', 'none', `stroke="${K}" stroke-width="5" stroke-linecap="round"`) + line('M60 40q-2-12 4-20', N, 5) + path('M64 28q8-16 26-12-6 16-26 12Z', J)],
  shirt: ['yks', path('M42 24 16 40l10 24 12-5v42h44V59l12 5 10-24-26-16q-18 16-36 0Z', B) + path('M42 24q18 16 36 0l-4-2q-14 10-28 0Z', I) + star(60, 66, 12, Y)],
  sunrise: ['bpj', circ(60, 72, 27, Y) + many(7, (i) => { const a = Math.PI * (1 + i / 6); return line(`M${(60 + Math.cos(a) * 36).toFixed(1)} ${(72 + Math.sin(a) * 36).toFixed(1)}L${(60 + Math.cos(a) * 47).toFixed(1)} ${(72 + Math.sin(a) * 47).toFixed(1)}`, Y, 6); }) + path('M0 78q30-14 60 0t60-2v44H0Z', J) + path('M0 96q34-14 70 2t50-6v28H0Z', '#165a50')],
  work: ['jsy', path('M44 40V30a6 6 0 0 1 6-6h20a6 6 0 0 1 6 6v10', 'none', `stroke="${I}" stroke-width="6"`) + rect(14, 40, 92, 62, N, 10) + path('M14 62h92v4q-46 16-92 0Z', '#6f4224') + rect(52, 62, 16, 14, Y, 3)],
  cat: ['yjs', path('M28 54 26 18l22 14h24l22-14-2 36a34 32 0 0 1-64 0Z', I) + oval(60, 58, 34, 30, I) + path('M31 28l3 14 9-7ZM89 28l-3 14-9-7Z', K) + oval(47, 56, 7, 8, Y) + oval(73, 56, 7, 8, Y) + rect(45.5, 50, 3, 12, I, 1.5) + rect(71.5, 50, 3, 12, I, 1.5) + path('M56 68h8l-4 5Z', K) + line('M60 73q-3 6-9 4M60 73q3 6 9 4', W, 2.5) + line('M22 64l14 3M20 74l16-1M98 64l-14 3M100 74l-16-1', W, 2) + path('M24 120q0-34 36-34t36 34Z', I)],
  book: ['rbj', path('M60 34Q40 20 14 26v66q26-6 46 8Z', W) + path('M60 34q20-14 46-8v66q-26-6-46 8Z', C) + char('汉', 37, 74, 32, R) + char('字', 83, 74, 32, I) + line('M60 34v66', D, 3)],
  call: ['yks', path('M30 24q8-8 16 0l10 13q4 7-3 12l-6 5q6 16 22 24l6-6q6-5 12-1l12 10q8 8-1 16-12 12-32 2Q32 80 24 52q-4-18 6-28Z', J) + line('M74 40q10 4 12 14M80 22q20 8 24 28', I, 5)],
  music: ['pbr', path('M24 72V62a36 36 0 0 1 72 0v10', 'none', `stroke="${W}" stroke-width="8"`) + rect(14, 64, 20, 36, Y, 9) + rect(86, 64, 20, 36, Y, 9) + circ(50, 86, 8, K) + circ(72, 80, 8, K) + line('M57 85V60l22-6v25', K, 4)],
  rain: ['sbj', path('M12 62a48 44 0 0 1 96 0q-8-8-16 0-8-8-16 0-8-8-16 0-8-8-16 0-8-8-16 0-8-8-16 0Z', R) + path('M44 60q2-34 16-42 14 8 16 42-8-8-16 0-8-8-16 0Z', Y) + line('M60 58v38q0 10-9 10t-9-8', I, 5) + line('M22 82l-4 10M92 78l-4 10M80 96l-4 10M106 90l-4 10', W, 4)],
  plane: ['srj', cloud(20, 98, 0.9, W) + cloud(76, 30, 0.7, W) + tilt(-24, path('M12 60q2-10 16-10h22L36 20h12l28 30h20q14 0 14 10t-14 10H76L48 100H36l14-30H28L18 82H9l4-16Z', W) + many(3, (i) => circ(62 + i * 12, 60, 3.4, B)) + path('M96 50q14 0 14 10H98Z', B) + path('M18 82H9l4-16 12 2Z', R))],
  pills: ['ysb', rect(26, 38, 46, 66, W, 8) + rect(24, 22, 50, 18, B, 5) + rect(26, 58, 46, 26, K) + rect(45, 62, 8, 18, W, 2) + rect(40, 67, 18, 8, W, 2) + `<g transform="rotate(38 88 88)">${rect(70, 78, 36, 18, R, 9)}${path('M88 78h9a9 9 0 0 1 0 18h-9Z', W)}</g>`],
  sign: ['jbs', rect(56, 18, 8, 92, N, 3) + path('M24 26h62l14 13-14 13H24Z', Y) + path('M96 58H40L26 71l14 13h56Z', W) + char('东', 56, 47, 22, I) + char('西', 66, 79, 22, I) + path('M30 112q30-14 60 0Z', L)],
  metro: ['ypk', rect(28, 14, 64, 78, W, 16) + path('M28 60h64v16a16 16 0 0 1-16 16H44a16 16 0 0 1-16-16Z', J) + rect(36, 28, 48, 28, I, 6) + path('M40 32h18L46 52h-6Z', '#46536f') + circ(42, 77, 6, Y) + circ(78, 77, 6, Y) + rect(48, 18, 24, 6, R, 3) + line('M42 96 30 112M78 96l12 16M36 104h48', I, 5)],
  suitcase: ['sjk', path('M46 30V16h28v14', 'none', `stroke="${I}" stroke-width="6"`) + rect(22, 30, 76, 72, O, 12) + rect(36, 30, 7, 72, '#b85f2c') + rect(77, 30, 7, 72, '#b85f2c') + rect(30, 102, 12, 8, I, 3) + rect(78, 102, 12, 8, I, 3) + circ(60, 58, 12, Y) + tilt(0, star(60, 58, 8, R)) + rect(50, 80, 20, 9, W, 2)],
  coffee: ['krj', steam(48, 34) + steam(64, 30) + oval(56, 102, 44, 8, D) + path('M24 46h64v24a32 30 0 0 1-64 0Z', W) + path('M88 52q18-2 16 12t-20 14', 'none', `stroke="${W}" stroke-width="7"`) + oval(56, 46, 32, 8, N)],
  shopping: ['bjy', path('M66 40a14 16 0 0 1 28 0', 'none', `stroke="${I}" stroke-width="4"`) + rect(56, 38, 48, 58, K, 4) + path('M30 48a17 20 0 0 1 34 0', 'none', `stroke="${I}" stroke-width="4"`) + rect(16, 46, 62, 60, R, 4) + char('大', 47, 88, 36, Y)],
  portrait: ['yjb', rect(16, 16, 88, 88, W, 4) + rect(24, 24, 72, 72, S) + path('M32 96q0-26 28-26t28 26Z', R) + circ(60, 54, 18, '#f7c9a3') + path('M40 62V50a20 20 0 0 1 40 0v12q-6-4-7-16-16 0-22-6-2 14-11 22Z', I) + circ(54, 56, 2, I) + circ(67, 56, 2, I) + line('M55 63q5 4 10 0', R, 2.5)],
  health: ['sjy', rect(20, 34, 80, 66, W, 10) + path('M46 34V24a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4v10', 'none', `stroke="${I}" stroke-width="6"`) + rect(52, 46, 16, 42, R, 3) + rect(39, 59, 42, 16, R, 3)],
  ball: ['bjs', circ(60, 60, 42, O) + line('M60 18v84M18 60h84M30 30q26 30 0 60M90 30q-26 30 0 60', I, 4)],
  exam: ['bjp', tilt(-6, rect(28, 14, 60, 88, W, 5) + char('100', 72, 34, 18, R) + many(4, (i) => circ(40, 46 + i * 14, 4, D) + rect(50, 43.5 + i * 14, 28 - (i % 2) * 8, 5, D, 2.5))) + `<g transform="rotate(40 88 84)">${rect(82, 46, 12, 52, Y)}${path('M82 98h12l-6 14Z', C)}${rect(82, 40, 12, 9, K, 3)}</g>`],
  cake: ['pbs', rect(20, 62, 80, 40, K, 6) + path('M20 68q0-10 8-10h64q8 0 8 10-7 10-13 0-7 10-14 0-7 10-13 0-7 10-14 0-7 10-13 0-7 9-13 0Z', W) + rect(12, 100, 96, 7, Y, 3) + many(3, (i) => rect(38 + i * 20, 38, 5, 20, [B, R, J][i], 1) + path(`M${40.5 + i * 20} 22q8 10 0 14-8-4 0-14Z`, Y))],
  ask: ['jbr', path('M22 20h76a10 10 0 0 1 10 10v44a10 10 0 0 1-10 10H62l-20 20V84H22a10 10 0 0 1-10-10V30a10 10 0 0 1 10-10Z', W) + line('M48 42q0-12 12-12t12 11q0 7-8 10-4 2-4 8', R, 7) + circ(60, 71, 4.5, R)],
  laptop: ['yjk', rect(24, 24, 72, 52, I, 6) + rect(30, 30, 60, 40, S) + char('学', 60, 63, 32, I) + path('M12 82h96l-6 14a5 5 0 0 1-5 3H23a5 5 0 0 1-5-3Z', D) + rect(48, 82, 24, 5, '#a5abb8', 2)],
  box: ['sbk', path('M60 30 104 46 60 62 16 46Z', '#d9ab78') + path('M16 46 60 62v46L16 92Z', '#b97b44') + path('M104 46 60 62v46l44-16Z', N) + path('M36 38.500 80 54v12l-8 3V57L28 41.500Z', Y) + line('M28 80l18 7M28 88l12 5', C, 3)],
  house: ['syk', path('M60 16 106 56H14Z', R) + rect(24, 54, 72, 50, C) + rect(50, 70, 20, 34, N, 2) + circ(65, 88, 2, Y) + rect(30, 66, 14, 14, S, 2) + rect(76, 66, 14, 14, S, 2) + rect(80, 24, 10, 18, I)],
  tree: ['syk', rect(55, 66, 10, 42, N, 3) + circ(42, 54, 20, J) + circ(78, 54, 20, O) + circ(60, 36, 22, K) + circ(60, 60, 18, Y) + path('M20 112q40-14 80 0Z', L)],
  map: ['jrb', path('M14 30 44 20l32 10 30-10v70l-30 10-32-10-30 10Z', C) + path('M44 20v70l32 10V30Z', L) + line('M24 78q14-18 28-8t22-10 18-14', R, 4) + path('M84 22a13 13 0 0 1 13 13q0 9-13 23-13-14-13-23a13 13 0 0 1 13-13Z', R) + circ(84, 35, 5, W)],
  panda: ['jks', circ(32, 34, 14, I) + circ(88, 34, 14, I) + oval(60, 60, 40, 36, W) + `<g transform="rotate(24 43 58)">${oval(43, 58, 9, 12, I)}</g><g transform="rotate(-24 77 58)">${oval(77, 58, 9, 12, I)}</g>` + circ(45, 57, 3, W) + circ(75, 57, 3, W) + oval(60, 72, 6, 4, I) + line('M60 76q-3 6-9 3M60 76q3 6 9 3', I, 2.500) + path('M26 120q0-28 34-28t34 28Z', I) + line('M88 118 104 70', J, 5) + path('M100 82q12-8 18 0-10 6-18 0Z', L)],
  dumpling: ['rjb', steam(46, 32) + steam(62, 28) + steam(78, 32) + many(3, (i) => path(`M${20 + i * 26} 60q2-20 14-20t14 20Z`, W) + line(`M${30 + i * 26} 46l4 6 4-6`, D, 2.500)) + rect(12, 58, 96, 20, '#c98f58', 5) + rect(12, 82, 96, 20, '#b97b44', 5) + line('M16 68h88M16 92h88', N, 3)],
  money: ['rjp', rect(12, 36, 80, 46, L, 5) + circ(52, 59, 14, J) + char('元', 52, 67, 20, W) + circ(86, 84, 19, Y) + circ(86, 84, 13, '#cf9430') + rect(81, 79, 10, 10, Y, 1)],
  shoes: ['yks', path('M12 44q12 6 20-4l24 22 38 6q14 4 14 18v4H12Z', R) + rect(10, 86, 100, 11, W, 5) + line('M42 52l8-8M50 59l8-8M58 65l7-9', W, 4) + path('M12 70h30q8 0 10 16H12Z', '#962a1c')],
  grad: ['yrj', path('M60 26 112 48 60 70 8 48Z', I) + path('M30 58v24q30 18 60 0V58L60 70Z', '#2e3852') + line('M100 52v30', Y, 4) + circ(100, 86, 5, Y) + `<g transform="rotate(-8 60 102)">${rect(34, 94, 52, 13, C, 6)}${rect(54, 94, 9, 13, R)}</g>`],
  heart: ['ybs', heart(60, 58, 36, R) + path('M34 48q2-12 14-14', 'none', `stroke="${K}" stroke-width="6" stroke-linecap="round"`) + line('M10 64h32l7-14 11 28 8-14h42', W, 5)],
  mood: ['bjp', circ(44, 52, 30, Y) + circ(35, 48, 3.500, I) + circ(53, 48, 3.500, I) + line('M32 60q12 12 24 0', I, 4) + circ(82, 76, 26, K) + circ(74, 74, 3.200, I) + circ(90, 74, 3.200, I) + line('M73 88q9-8 18 0', I, 4)],
  notebook: ['kjb', rect(26, 16, 66, 90, Y, 6) + rect(26, 16, 14, 90, O, 4) + rect(48, 30, 36, 22, W, 3) + char('作业', 66, 47, 15, I) + many(4, (i) => circ(33, 30 + i * 20, 3, W)) + `<g transform="rotate(28 92 78)">${rect(87, 44, 10, 50, R)}${path('M87 94h10l-5 12Z', C)}</g>`],
  school: ['syk', rect(14, 54, 92, 50, C) + path('M38 54 60 32l22 22v50H38Z', R) + rect(52, 78, 16, 26, I, 2) + circ(60, 58, 8, W) + line('M60 54v4l3 2', I, 2) + many(2, (i) => rect(20 + i * 68, 64, 12, 12, S, 1) + rect(20 + i * 68, 82, 12, 12, S, 1)) + line('M60 32V12', I, 3) + path('M60 12h18l-5 6 5 6H60Z', Y)],
  chart: ['pyj', rect(14, 18, 92, 66, W, 6) + rect(28, 56, 12, 18, S) + rect(46, 46, 12, 28, B) + rect(64, 38, 12, 36, J) + rect(82, 28, 12, 46, R) + line('M60 84v12M38 108l22-14 22 14', I, 5)],
  medal: ['bjp', path('M38 10h16l14 34H52ZM82 10H66L52 44h16Z', R) + circ(60, 72, 32, Y) + circ(60, 72, 24, '#cf9430') + star(60, 72, 16, W)],
  tv: ['pjk', line('M44 12l16 16 16-16', I, 5) + rect(14, 28, 92, 66, O, 12) + rect(23, 37, 58, 48, S, 8) + circ(94, 50, 5, W) + circ(94, 66, 5, W) + path('M46 50l18 11-18 11Z', W) + line('M34 94l-6 12M86 94l6 12', I, 6)],
  lantern: ['jbp', line('M60 6v12', Y, 4) + rect(44, 18, 32, 8, Y, 3) + oval(60, 54, 40, 30, R) + oval(60, 54, 24, 30, '#d05240') + oval(60, 54, 8, 30, R) + char('福', 60, 65, 30, Y) + rect(44, 82, 32, 8, Y, 3) + line('M52 92v18M60 92v22M68 92v18', Y, 4)],
  wallet: ['sjy', rect(24, 24, 60, 40, L, 3) + rect(14, 36, 86, 64, N, 10) + path('M14 46h86v8H14Z', '#6f4224') + rect(70, 58, 38, 22, '#6f4224', 8) + circ(82, 69, 5, Y)],
  brush: ['ryb', rect(14, 30, 66, 74, W, 3) + char('永', 47, 86, 54, I) + `<g transform="rotate(32 88 48)">${rect(83, 2, 10, 58, N, 4)}${path('M81 60h14l-2 14q-5 12-5 16-2-6-6-16Z', I)}${rect(82, 54, 12, 8, Y)}</g>`],
  key: ['jpb', circ(38, 46, 26, Y) + circ(38, 46, 11, '#165a50') + path('M54 60 64 50l44 44v12H94l-4-8-10-2-2-10Z', Y) + circ(38, 46, 26, 'none', `stroke="#cf9430" stroke-width="4"`)],
  pot: ['jsy', steam(46, 32) + steam(66, 28) + rect(22, 48, 76, 52, R, 12) + rect(16, 42, 88, 12, '#962a1c', 5) + rect(4, 58, 18, 9, I, 4) + rect(98, 58, 18, 9, I, 4) + circ(60, 40, 6, Y) + path('M14 104h92v6H14Z', I)],
  taxi: ['bps', rect(50, 24, 20, 10, W, 3) + path('M30 56 40 36h40l12 20 14 6v26H12V62Z', Y) + path('M38 54l7-12h13v12ZM64 54V42h12l7 12Z', S) + many(8, (i) => rect(14 + i * 11.500, 66 + (i % 2) * 5, 11.500, 5, I)) + circ(34, 90, 12, I) + circ(86, 90, 12, I) + circ(34, 90, 5, D) + circ(86, 90, 5, D)],
  storm: ['pbs', cloud(30, 48, 1.500, W) + path('M58 60h18l-9 15h13l-26 32 7-23H47Z', Y) + line('M32 74l-5 14M92 74l-5 14M40 94l-3 10', S, 5)],
  leaf: ['ysk', path('M18 96Q10 26 102 16q6 84-68 76Z', J) + line('M14 108Q36 60 82 36M44 72l-4-20M60 56l-3-16M50 74l22 2M64 58l20 1', L, 4)],
  gym: ['ysr', rect(28, 54, 64, 12, D, 4) + rect(16, 32, 18, 56, I, 6) + rect(86, 32, 18, 56, I, 6) + rect(8, 44, 10, 32, B, 4) + rect(102, 44, 10, 32, B, 4)],
  idea: ['bpr', circ(60, 52, 32, Y) + path('M44 76h32v10H44Z', Y) + rect(46, 86, 28, 7, D, 3) + rect(49, 96, 22, 7, D, 3) + line('M50 54l6 6 8-10 6 6M56 60v16M64 60v16', O, 4) + line('M14 50H6M114 50h-8M27 17l-6-6M93 17l6-6', W, 5)],
  lock: ['ysk', rect(34, 10, 52, 100, I, 10) + rect(39, 20, 42, 78, B, 3) + path('M50 56v-8a10 10 0 0 1 20 0v8', 'none', `stroke="${W}" stroke-width="5"`) + rect(45, 55, 30, 24, Y, 4) + circ(60, 66, 4, I)],
  moon: ['bpj', path('M74 18a44 44 0 1 0 26 66A38 38 0 0 1 74 18Z', Y) + star(88, 36, 9, W) + star(104, 62, 6, W) + star(30, 18, 5, W)],
  love: ['kys', path('M14 34h92v66H14Z', W) + path('M14 34l46 38 46-38Z', D) + heart(60, 60, 22, R) + heart(96, 20, 8, R) + heart(24, 18, 6, R)],
  gift: ['jbs', rect(18, 50, 84, 54, R, 4) + rect(12, 38, 96, 18, '#d05240', 4) + rect(52, 38, 16, 66, Y) + path('M60 38Q30 34 36 18t24 20q18-36 26-18T60 38Z', 'none', `stroke="${Y}" stroke-width="7" stroke-linejoin="round"`)],
  opera: ['ybj', path('M24 30q36-22 72 0 4 50-36 78-40-28-36-78Z', W) + path('M60 24v30q-4 12-20 10-14-4-10-20 14-14 30-20ZM60 24v30q4 12 20 10 14-4 10-20-14-14-30-20Z', R) + oval(44, 50, 8, 4.500, W) + oval(76, 50, 8, 4.500, W) + circ(44, 50, 3.200, I) + circ(76, 50, 3.200, I) + line('M32 38q10-8 20 2M88 38q-10-8-20 2', I, 5) + path('M50 82q10-6 20 0-10 10-20 0Z', R) + path('M60 56l5 14H55Z', D)],
  books: ['yjk', rect(18, 82, 84, 18, R, 3) + rect(24, 62, 74, 18, B, 3) + rect(16, 42, 80, 18, J, 3) + rect(80, 82, 10, 18, Y) + rect(34, 62, 10, 18, W) + rect(74, 42, 10, 18, Y) + `<g transform="rotate(-8 60 32)">${rect(28, 24, 66, 15, P, 3)}</g>`],
  mooncake: ['bpj', circ(86, 30, 18, C) + path('M' + many(12, (i) => { const a = (i * Math.PI) / 6; return `${i ? '' : `${(54 + 40).toFixed(1)} 70`}A11 11 0 0 1 ${(54 + Math.cos(a + Math.PI / 6) * 40).toFixed(1)} ${(70 + Math.sin(a + Math.PI / 6) * 40).toFixed(1)}`; }) + 'Z', '#c4823c') + circ(54, 70, 31, O) + circ(54, 70, 31, 'none', `stroke="${N}" stroke-width="3"`) + char('月', 54, 86, 42, N)],
  shop: ['ybp', rect(18, 46, 84, 58, C) + many(6, (i) => path(`M${12 + i * 16} 24h16v24a8 8 0 0 1-16 0Z`, i % 2 ? W : R)) + rect(28, 64, 30, 40, J, 2) + rect(66, 64, 28, 22, S, 2) + circ(52, 86, 2.500, Y)],
  rocket: ['bpj', star(20, 30, 6, W) + star(102, 84, 7, W) + star(98, 22, 4, W) + tilt(35, path('M60 8q22 22 20 62H40Q38 30 60 8Z', W) + path('M60 8q12 12 17 28H43Q48 20 60 8Z', R) + circ(60, 50, 9, S) + path('M40 52 26 76l14-3ZM80 52l14 24-14-3Z', R) + path('M48 72h24q0 22-12 36-12-14-12-36Z', Y))],
  chef: ['rjb', path('M34 60a20 20 0 0 1 4-38 24 24 0 0 1 44 0 20 20 0 0 1 4 38v34H34Z', W) + rect(34, 84, 52, 16, D, 3) + line('M48 62v14M60 60v16M72 62v14', D, 4)],
  washer: ['yjk', rect(22, 12, 76, 96, W, 8) + rect(22, 12, 76, 20, D, 8) + circ(36, 22, 4, R) + rect(62, 18, 26, 8, I, 3) + circ(60, 68, 27, I) + circ(60, 68, 21, S) + path('M39 70q10-10 21 0t21 0a21 21 0 0 1-42 0Z', B)],
  run: ['jyr', path('M30 14v96', 'none', `stroke="${I}" stroke-width="6" stroke-linecap="round"`) + path('M30 18q22-12 40 0t36 0v44q-18 12-36 0t-40 0Z', W) + char('加油', 68, 52, 28, R)],
  mountain: ['ysk', circ(88, 32, 14, R) + path('M4 104 46 30l42 74Z', J) + path('M46 30 60 55l-8-3-6 7-7-7-7 3Z', W) + path('M52 104 84 58l32 46Z', '#165a50') + path('M0 100q60-10 120 0v20H0Z', L)],
  search: ['jpy', rect(16, 40, 56, 60, R, 4) + path('M30 42a14 16 0 0 1 28 0', 'none', `stroke="${I}" stroke-width="4"`) + circ(74, 54, 25, I) + circ(74, 54, 18, '#dff2fc') + line('M92 74l16 20', I, 9) + char('?', 74, 64, 26, R)],
  tent: ['sky', circ(94, 26, 12, Y) + path('M60 28 106 98H14Z', O) + path('M60 28 74 98H46Z', I) + path('M60 28 14 98h32Z', '#e39a68') + path('M0 96h120v24H0Z', J) + line('M60 28l-5-9M60 28l5-9', N, 4)],
  picture: ['jrp', rect(12, 18, 96, 80, Y, 3) + rect(21, 27, 78, 62, S) + path('M21 72 44 46l16 18 12-12 27 28v9H21Z', J) + circ(80, 42, 8, W) + path('M21 80q38-10 78 0v9H21Z', L)],
  bell: ['rjb', rect(14, 90, 92, 12, N, 4) + path('M24 86a36 36 0 0 1 72 0Z', Y) + rect(20, 84, 80, 8, '#cf9430', 3) + circ(60, 46, 6, '#cf9430') + path('M38 74q4-14 16-16', 'none', `stroke="${W}" stroke-width="5" stroke-linecap="round"`) + line('M22 40l-8-8M98 40l8-8M60 30V18', W, 5)],
  party: ['bpj', path('M22 104 44 48l32 32Z', Y) + path('M36 68l22 22-10 4-18-18Z', R) + star(86, 30, 11, R) + star(58, 24, 7, W) + star(102, 62, 7, Y) + circ(74, 52, 4, K) + circ(40, 30, 4, S) + circ(94, 86, 4, K) + line('M62 60q4-20 20-14t18-10M78 76q14-8 24 2', K, 4)],
  mic: ['prj', rect(44, 12, 32, 56, W, 16) + line('M52 28h16M52 38h16M52 48h16', D, 3) + path('M32 52a28 28 0 0 0 56 0', 'none', `stroke="${Y}" stroke-width="6" stroke-linecap="round"`) + line('M60 80v20M42 104h36', Y, 6)],
  keys: ['ybk', rect(8, 34, 104, 56, I, 9) + many(18, (i) => rect(16 + (i % 6) * 15, 42 + Math.floor(i / 6) * 12, 12, 9, [W, W, Y, W, K, W, S][i % 7], 2)) + rect(38, 79, 44, 6, W, 2)],
};

/** Lesson 1 to 100. */
const LESSONS = `hello globe family clock basket phone bag tea noodles calendar apple shirt sunrise work cat book call music rain plane pills
sign metro suitcase coffee shopping portrait health ball exam coffee cake ask laptop
box house tree map panda plane dumpling money shoes portrait heart mood hello notebook school chart medal tv lantern clock key wallet laptop globe brush phone
house shopping pot dumpling family mood work chart taxi suitcase storm leaf health gym grad idea exam lock box moon
love gift opera books mooncake chart shop rocket chef washer run idea mountain search tent picture clock bell metro party`.split(/\s+/);
const MORE: Record<string, string> = {
  d1: 'house', d2: 'dumpling', d3: 'book', d4: 'mountain', d5: 'metro', d6: 'cat', d7: 'cake', d8: 'box', d9: 'basket', d10: 'wallet', d11: 'brush', d12: 'globe', d13: 'key', d14: 'work', d15: 'leaf', d16: 'medal', d17: 'tree', d18: 'phone', d19: 'rain', d20: 'clock',
  n1: 'noodles', n2: 'shirt', n3: 'taxi', n4: 'bell', n5: 'health', n6: 'call', n7: 'map', n8: 'shopping', n9: 'pills', n10: 'work',
  g1: 'dumpling', g2: 'shirt', g3: 'rain', g4: 'call', g5: 'sign', g6: 'health', g7: 'phone', g8: 'gift', g9: 'washer', g10: 'shoes', g11: 'mountain', g12: 'wallet', g13: 'calendar', g14: 'box', g15: 'school', g16: 'plane', g17: 'apple', g18: 'hello',
};
/** The picture of a lesson ("24"), a reading, role play or talk ("d3"), or a motif by name. */
export const drawn = (id: string): string | undefined => LESSONS[+id - 1] ?? MORE[id] ?? (MOTIF[id] ? id : undefined);
export const motifOf = (id: string): string => drawn(id) ?? 'book';
/** The ground of every lesson: neighbours in the list never share one, as far as the motif allows. */
const grounds: Ground[] = [];
LESSONS.forEach((m, i) => { const all = [...MOTIF[m][0]] as Ground[], from = i % all.length, turn = [...all.slice(from), ...all.slice(0, from)]; grounds.push(turn.find((g) => g !== grounds[i - 1] && g !== grounds[i - 2]) ?? turn.find((g) => g !== grounds[i - 1]) ?? turn[0]); });
const pick = (id: string): Ground => { const g = MOTIF[motifOf(id)][0]; return grounds[+id - 1] ?? (g[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % g.length] as Ground); };
export const groundOf = (id: string): string => GROUND[pick(id)][0];
let serial = 0;
export function picture(id: string, shape: 'square' | 'card' | 'wide' = 'square'): SVGElement {
  const [a, b] = GROUND[pick(id)], n = ++serial, wide = shape === 'wide';
  // the ground: a low sun of a deeper shade behind the motif
  const x = wide ? -90 : shape === 'card' ? -28 : -6, w = 120 - 2 * x, view = `${x} -6 ${w} 132`;
  return fromHTML(`<svg class="pic" viewBox="${view}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><clipPath id="pic${n}"><rect x="${x}" y="-6" width="${w + 60}" height="132"/></clipPath><g clip-path="url(#pic${n})"><rect x="${x}" y="-6" width="${w + 60}" height="132" fill="${a}"/>${wide ? `<circle cx="-60" cy="118" r="52" fill="${b}"/><circle cx="184" cy="8" r="40" fill="${b}"/>` : ''}<circle cx="60" cy="66" r="${wide ? 66 : 56}" fill="${b}"/>${MOTIF[motifOf(id)][1]}</g></svg>`);
}
export const motifs = Object.keys(MOTIF);

/** People: skin, hair, clothes, ground; `long`, `bun`, `grey`, `glasses`, `cap` change the cut. */
type Look = { bg: string; hair: string; top: string; cut: 'long' | 'short' | 'bob' | 'bun' | 'side'; glasses?: boolean; mark?: 'coat' | 'tie' | 'chef' };
const LOOK: Record<string, Look> = {
  Lan: { bg: Y, hair: I, top: R, cut: 'long' }, 'Vương Minh': { bg: S, hair: '#2b2320', top: J, cut: 'short' }, 'Tiểu Mỹ': { bg: K, hair: '#5d3525', top: P, cut: 'bob' },
  'Anh Lý': { bg: L, hair: '#2b2320', top: B, cut: 'side', glasses: true }, 'Thầy Trương': { bg: '#dcae8c', hair: '#8d93a8', top: '#4a5a86', cut: 'side', glasses: true, mark: 'tie' }, Mẹ: { bg: K, hair: I, top: J, cut: 'bun' }, 'Cô giáo': { bg: L, hair: '#4a2d20', top: O, cut: 'bun', glasses: true },
};
const ANY: Record<'f' | 'm', Look[]> = {
  f: [{ bg: S, hair: I, top: O, cut: 'bun' }, { bg: L, hair: '#4a2d20', top: B, cut: 'bob' }, { bg: '#dcae8c', hair: I, top: J, cut: 'long' }],
  m: [{ bg: K, hair: I, top: B, cut: 'side' }, { bg: Y, hair: '#4a2d20', top: P, cut: 'short' }, { bg: '#dcae8c', hair: '#2b2320', top: J, cut: 'side' }],
};
export function face(name: string, v: 'm' | 'f'): SVGElement {
  const l = LOOK[name] ?? ANY[v][[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 3], skin = '#efc29c', n = ++serial;
  const mark = /Bác sĩ/.test(name) ? 'coat' : /bếp|quán/.test(name) ? 'chef' : /Giám đốc|Lễ tân|Quản lý/.test(name) ? 'tie' : l.mark;
  const back = l.cut === 'long' ? path('M14 30a18 19 0 0 1 36 0l2 26H12Z', l.hair) : l.cut === 'bob' ? path('M13 29a19 19 0 0 1 38 0v14q-3 4-8 3H21q-5 1-8-3Z', l.hair) : l.cut === 'bun' ? circ(32, 9, 7, l.hair) : '';
  const front = l.cut === 'short' ? path('M16 29q-3-19 16-19t16 19l-3-1q0-7-4-9-10 4-18 0-4 2-4 9Z', l.hair)
    : l.cut === 'side' ? path('M16 30q-4-20 15-20 20 0 17 20l-3-1q0-6-3-9-12 2-18-3-5 4-5 12Z', l.hair)
      : l.cut === 'bob' ? path('M15 31q-2-20 17-20t17 20q-3-2-3-8-14 0-28 0 0 6-3 8Z', l.hair) : path('M15 32q-2-21 17-21t17 21q-4-2-5-10-9-1-14-6-4 8-10 8-2 5-5 8Z', l.hair);
  const top = mark === 'coat' ? W : mark === 'chef' ? W : l.top;
  const cap = mark === 'chef' ? path('M18 15q-7-9 4-12 10-6 20 0 11 3 4 12Z', W) : '';
  const collar = mark === 'tie' ? path('M23 50l9 8 9-8 3 2-7 13H27l-7-13Z', W) + path('M30 56h4l2 9h-8Z', R)
    : mark === 'coat' ? path('M25 49l7 9 7-9 3 2-8 14h-4l-8-14Z', S) + line('M24 51q0 11 7 11t8-10', I, 1.6)
      : mark === 'chef' ? path('M24 50q8 7 16 0l1 4q-9 7-18 0Z', R)
        : v === 'm' ? path('M24 49l8 8-5 4-6-9ZM40 49l-8 8 5 4 6-9Z', W) : path('M26 48q6 12 12 0l2 1q-8 16-16 0Z', skin);
  const brow = l.cut === 'side' && l.hair === '#8d93a8' ? '#8d93a8' : I;
  return fromHTML(`<svg class="face" viewBox="0 0 64 64" aria-hidden="true"><clipPath id="face${n}"><circle cx="32" cy="32" r="32"/></clipPath><g clip-path="url(#face${n})">${rect(0, 0, 64, 64, l.bg)}${back}${path('M5 68q1-17 27-19 26 2 27 19Z', top)}${path('M27 39h10v11q-5 5-10 0Z', '#d9a27c')}${collar}${path('M19 26q0-13 13-13t13 13q0 12-5 17-4 4-8 4t-8-4q-5-5-5-17Z', skin)}${oval(18.8, 31, 2, 3.4, skin)}${oval(45.2, 31, 2, 3.4, skin)}${front}${line('M23.500 27.500q2.500-1.500 5 0M35.500 27.500q2.500-1.500 5 0', brow, 1.5)}${oval(26, 31, 1.5, 1.7, I)}${oval(38, 31, 1.5, 1.7, I)}${line('M32 32l-1.400 4h2', '#cf9670', 1.3)}${line('M28.500 40.500q3.500 2 7 0', v === 'f' ? '#a93a2b' : '#9a5a48', v === 'f' ? 2 : 1.6)}${l.glasses ? `<g fill="none" stroke="${I}" stroke-width="1.3"><rect x="21" y="27.500" width="9.500" height="7.500" rx="2.500"/><rect x="33.500" y="27.500" width="9.500" height="7.500" rx="2.500"/><path d="M30.500 30h3"/></g>` : ''}${cap}</g></svg>`);
}
