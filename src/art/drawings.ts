/**
 * Pictures for words that have no (old enough) emoji: a child with one body part
 * circled, and simple household things and landscapes. Same ink and stroke as the
 * rest of the app. `image.body` / `image.icon` in the word bank.
 */
const INK = '#1d2440';
const S = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;

export const BODY_PARTS = ['head', 'neck', 'shoulder', 'stomach', 'knee', 'teeth'] as const;
export const ICONS = ['stairs', 'roof', 'towel', 'blanket', 'toothbrush', 'toothpaste', 'river', 'lake', 'waterfall', 'rock', 'above', 'below', 'near', 'opposite', 'inside', 'outside', 'climb', 'hop', 'skip', 'kick', 'catch', 'throw', 'planet', 'cup', 'rice-cake', 'jump', 'street', 'park', 'doll'] as const;

const child = `
  <rect x="38" y="122" width="10" height="12" rx="3" fill="#3d4a8a" ${S}/><rect x="52" y="122" width="10" height="12" rx="3" fill="#3d4a8a" ${S}/>
  <rect x="38" y="90" width="10" height="34" fill="#4361ee" ${S}/><rect x="52" y="90" width="10" height="34" fill="#4361ee" ${S}/>
  <rect x="20" y="52" width="10" height="34" rx="5" fill="#f6c89f" ${S}/><rect x="70" y="52" width="10" height="34" rx="5" fill="#f6c89f" ${S}/>
  <rect x="30" y="50" width="40" height="44" rx="10" fill="#4cc9f0" ${S}/>
  <rect x="45" y="40" width="10" height="12" fill="#f6c89f" ${S}/>
  <circle cx="50" cy="24" r="17" fill="#f6c89f" ${S}/>
  <path d="M33 22 Q35 5 50 6 Q65 5 67 22 Q58 14 50 15 Q42 14 33 22 Z" fill="#6b4226" ${S}/>
  <circle cx="44" cy="25" r="2.2" fill="${INK}"/><circle cx="56" cy="25" r="2.2" fill="${INK}"/>
  <path d="M44 32 Q50 37 56 32" fill="none" ${S}/>`;
const SPOT: Record<string, [number, number, number]> = { head: [50, 22, 22], neck: [50, 46, 10], shoulder: [30, 56, 12], stomach: [50, 76, 16], knee: [43, 108, 10] };

export function bodySVG(part: string): string {
  if (part === 'teeth') {
    return `<svg class="drawing" viewBox="0 0 100 100" role="img" aria-label="teeth">
      <path d="M12 40 Q50 20 88 40 Q80 82 50 86 Q20 82 12 40 Z" fill="#e2553f" ${S}/>
      <path d="M18 42 Q50 30 82 42 L80 52 Q50 46 20 52 Z" fill="#fff" ${S}/>
      <path d="M30 40 V50 M42 37 V48 M54 37 V48 M66 39 V50" stroke="${INK}" stroke-width="2"/>
      <path d="M24 66 Q50 76 76 66 L74 58 Q50 64 26 58 Z" fill="#fff" ${S}/>
      <path d="M36 61 V70 M50 63 V72 M64 61 V70" stroke="${INK}" stroke-width="2"/></svg>`;
  }
  const [x, y, r] = SPOT[part] ?? [50, 70, 10];
  // an arrow from the side pointing at the part
  const left = x < 50 || part === 'knee';
  const tipX = left ? x - r - 2 : x + r + 2;
  const tailX = left ? tipX - 20 : tipX + 20;
  const dir = left ? 1 : -1;
  return `<svg class="drawing" viewBox="0 0 100 140" role="img" aria-label="${part}">
    ${child}
    <circle cx="${x}" cy="${y}" r="${r}" fill="rgba(255,214,10,.4)" stroke="#ef476f" stroke-width="4.5" stroke-dasharray="6 3"/>
    <path d="M${tailX} ${y - 12} L${tipX} ${y}" stroke="#ef476f" stroke-width="5" stroke-linecap="round"/>
    <path d="M${tipX} ${y} l${-8 * dir} -1 l${4 * dir} -7 Z" fill="#ef476f" stroke="#ef476f" stroke-width="2" stroke-linejoin="round"/>
  </svg>`;
}

// Little pieces for the "where is it?" pictures (Movers prepositions).
const cat = (x: number, y: number, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">
  <path d="M10 2 Q22 0 20 14 Q12 18 0 14 Q-2 4 10 2 Z" fill="#ff9f1c" ${S}/>
  <path d="M18 8 Q28 4 26 -4" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M-8 -6 L-9 -16 L-3 -10 M3 -10 L8 -16 L8 -6" fill="#ff9f1c" ${S}/>
  <circle cx="0" cy="-3" r="9" fill="#ff9f1c" ${S}/>
  <circle cx="-3.5" cy="-4" r="1.4" fill="${INK}"/><circle cx="3.5" cy="-4" r="1.4" fill="${INK}"/><path d="M-2 0 Q0 2 2 0" stroke="${INK}" stroke-width="1.5" fill="none"/></g>`;
const box = (front = true) => `<path d="M24 56 L76 56 L76 90 L24 90 Z" fill="#c9a26b" ${S}/>${front ? `<path d="M24 56 L14 44 M76 56 L86 44" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` : ''}<path d="M24 70 H76" stroke="${INK}" stroke-width="2" opacity=".25"/>`;
const house = (x: number, y: number, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-18" y="0" width="36" height="28" fill="#f1f3f8" ${S}/><path d="M-24 2 L0 -20 L24 2 Z" fill="#e2553f" ${S}/><rect x="-5" y="12" width="10" height="16" fill="#8d5a2b" ${S}/></g>`;
const tree = (x: number, y: number, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-4" y="6" width="8" height="22" fill="#8d5a2b" ${S}/><circle cx="0" cy="-4" r="16" fill="#52b788" ${S}/></g>`;
const bird = (x: number, y: number) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="0" rx="10" ry="7" fill="#4cc9f0" ${S}/><path d="M-2 -2 L-12 -12 L4 -5 Z" fill="#90e0ef" ${S}/><path d="M9 -1 L15 1 L9 3 Z" fill="#ffd166" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/><circle cx="4" cy="-2" r="1.3" fill="${INK}"/></g>`;
const ground = `<path d="M4 90 H96" stroke="#8ed16f" stroke-width="5" stroke-linecap="round"/>`;

// A child in different poses (Movers action verbs). Limbs are [x,y] points from the joint out.
type Pt = [number, number];
const limb = (pts: Pt[], skin = '#f6c89f') => {
  const d = 'M' + pts.map((p) => p.join(' ')).join(' L');
  return `<path d="${d}" stroke="${INK}" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" stroke="${skin}" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
};
const kidPose = (o: { armL: Pt[]; armR: Pt[]; legL: Pt[]; legR: Pt[]; dx?: number; dy?: number }) => {
  const legs = (pts: Pt[]) => limb(pts, '#577590');
  return `<g transform="translate(${o.dx ?? 0} ${o.dy ?? 0})">
    ${legs(o.legL)}${legs(o.legR)}${limb(o.armL)}${limb(o.armR)}
    <path d="M40 40 Q40 35 46 35 H54 Q60 35 60 40 V64 H40 Z" fill="#ef476f" ${S}/>
    <circle cx="50" cy="24" r="10" fill="#f6c89f" ${S}/>
    <path d="M40 23 Q40 12 50 12 Q60 12 60 23 Q55 17 50 18 Q45 17 40 23 Z" fill="#8d5a2b" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="46.5" cy="24" r="1.4" fill="${INK}"/><circle cx="53.5" cy="24" r="1.4" fill="${INK}"/><path d="M47 28.5 Q50 31 53 28.5" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
  </g>`;
};
const ball = (x: number, y: number, r = 6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffd166" ${S}/><path d="M${x - r} ${y} Q${x} ${y - r / 2} ${x + r} ${y}" stroke="${INK}" stroke-width="1.5" fill="none"/>`;
const whoosh = (pts: string) => `<path d="${pts}" stroke="#4cc9f0" stroke-width="3" fill="none" stroke-linecap="round"/>`;

const ICON_SVG: Record<string, string> = {
  // bánh chưng: a square cake in green leaves, tied with bamboo string
  'rice-cake': `<path d="M14 30 L50 14 L88 28 L86 74 L50 90 L14 74 Z" fill="#2f8f46" ${S}/><path d="M14 30 L50 44 L88 28 M50 44 V90" fill="none" ${S}/><path d="M50 44 L88 28 L86 74 L50 90 Z" fill="#256f37" opacity=".55"/><path d="M22 34 L50 24 M30 38 L62 26 M20 46 V70 M34 52 V78" stroke="#66bb6a" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M26 25 L62 39 V85 M38 19 L75 33 V79 M62 19.500 L26 35 V79 M76 23.500 L38 40 V85" fill="none" stroke="#f4d58d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 52 L50 66 L87 51" fill="none" stroke="#f4d58d" stroke-width="3"/>`,
  cup: `<path d="M22 34 H70 V62 Q70 82 46 82 Q22 82 22 62 Z" fill="#4cc9f0" ${S}/><path d="M70 42 Q88 42 88 54 Q88 66 70 66" fill="none" stroke="${INK}" stroke-width="7"/><path d="M70 42 Q84 42 84 54 Q84 64 70 64" fill="none" stroke="#4cc9f0" stroke-width="3"/><path d="M14 88 H82" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M30 44 V58" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>`,
  planet: `<circle cx="50" cy="50" r="26" fill="#ff9f1c" ${S}/><path d="M28 40 Q50 34 72 42 M26 54 Q50 50 74 58" stroke="#e76f51" stroke-width="4" fill="none" opacity=".7"/><ellipse cx="50" cy="52" rx="44" ry="11" fill="none" stroke="${INK}" stroke-width="7" transform="rotate(-14 50 52)"/><ellipse cx="50" cy="52" rx="44" ry="11" fill="none" stroke="#ffd166" stroke-width="3.5" transform="rotate(-14 50 52)"/><path d="M27 63 Q50 76 74 60" stroke="#ff9f1c" stroke-width="9" fill="none" transform="rotate(-6 50 60)" opacity="0"/><circle cx="14" cy="18" r="2.5" fill="#ffd166"/><circle cx="86" cy="82" r="2" fill="#ffd166"/><circle cx="84" cy="16" r="1.8" fill="#ffd166"/>`,
  climb: `<path d="M30 4 V98 M70 4 V98" stroke="#8d5a2b" stroke-width="5" stroke-linecap="round"/>${[14, 30, 46, 62, 78, 94].map((y) => `<path d="M30 ${y} H70" stroke="#bc8a5f" stroke-width="4" stroke-linecap="round"/>`).join('')}${kidPose({ armL: [[42, 40], [36, 28], [34, 14]], armR: [[58, 40], [64, 34], [66, 30]], legL: [[45, 63], [38, 72], [36, 78]], legR: [[55, 63], [60, 78], [62, 94]], dy: 0 })}`,
  hop: `${ground}${kidPose({ armL: [[42, 40], [32, 46], [26, 40]], armR: [[58, 40], [68, 46], [74, 40]], legL: [[46, 63], [46, 76], [46, 84]], legR: [[54, 63], [62, 72], [68, 66]], dy: -2 })}${whoosh('M38 92 Q46 86 54 92')}`,
  skip: `<path d="M27 58 Q50 116 73 58" stroke="#9b5de5" stroke-width="3" fill="none"/>${kidPose({ armL: [[42, 40], [34, 50], [28, 58]], armR: [[58, 40], [66, 50], [72, 58]], legL: [[46, 63], [42, 74], [45, 84]], legR: [[54, 63], [58, 74], [55, 84]], dy: -2 })}${whoosh('M34 96 L40 92 M66 96 L60 92')}`,
  kick: `${ground}${kidPose({ armL: [[42, 40], [32, 50], [28, 58]], armR: [[58, 40], [66, 32], [70, 24]], legL: [[46, 63], [42, 76], [40, 88]], legR: [[54, 63], [64, 70], [74, 72]], dx: -10 })}${ball(76, 74, 7)}${whoosh('M86 66 L94 62 M88 74 L96 74 M86 82 L94 86')}`,
  catch: `${ground}${kidPose({ armL: [[42, 40], [56, 50], [76, 44]], armR: [[58, 40], [70, 40], [78, 34]], legL: [[46, 63], [43, 76], [42, 88]], legR: [[54, 63], [57, 76], [58, 88]], dx: -10 })}${ball(80, 33)}${whoosh('M89 27 L97 23 M89 37 L97 39')}`,
  throw: `${ground}${kidPose({ armL: [[42, 40], [34, 48], [30, 56]], armR: [[58, 40], [64, 28], [68, 18]], legL: [[46, 63], [40, 76], [36, 88]], legR: [[54, 63], [60, 76], [64, 88]], dx: -10 })}${ball(84, 10)}${whoosh('M64 12 Q70 4 76 8')}`,
  above: `${ground}${house(50, 60, 1.1)}${bird(50, 16)}<path d="M50 28 V34" stroke="#ef476f" stroke-width="3" stroke-dasharray="3 3"/>`,
  below: `${ground}<rect x="14" y="40" width="72" height="8" rx="2" fill="#bc8a5f" ${S}/><path d="M20 48 V90 M80 48 V90" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>${cat(46, 76)}`,
  near: `${ground}${tree(36, 58, 1.3)}${cat(66, 76)}`,
  opposite: `<rect x="4" y="42" width="92" height="20" fill="#adb5bd" ${S}/><path d="M10 52 H90" stroke="#fff" stroke-width="3" stroke-dasharray="7 6"/>${house(50, 18, 0.8)}${tree(50, 76, 0.75)}<path d="M50 40 V64" stroke="#ef476f" stroke-width="2.5" stroke-dasharray="3 3" opacity=".8"/>`,
  inside: `${ground}<path d="M30 56 L30 40 L70 40 L70 56" fill="#a47148" ${S}/>${cat(48, 54, 1.1)}${box()}`,
  outside: `${ground}<g transform="translate(-4 13) scale(.85)">${box()}<path d="M24 56 L76 56" stroke="${INK}" stroke-width="3"/></g>${cat(78, 78, 0.78)}`,
  stairs: `<path d="M10 90 H30 V72 H48 V54 H66 V36 H84 V18 H92 V90 Z" fill="#c9a26b" ${S}/><path d="M30 90 V72 M48 90 V54 M66 90 V36 M84 90 V18" stroke="${INK}" stroke-width="2" opacity=".35"/>`,
  roof: `<rect x="22" y="48" width="56" height="42" fill="#f1f3f8" ${S}/><rect x="44" y="64" width="12" height="26" fill="#8d5a2b" ${S}/><path d="M10 52 L50 14 L90 52 Z" fill="#e2553f" ${S}/><path d="M24 40 H76" stroke="${INK}" stroke-width="2" opacity=".4"/>`,
  towel: `<path d="M12 18 H88" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><rect x="24" y="18" width="52" height="66" rx="4" fill="#4cc9f0" ${S}/><path d="M24 68 H76 M24 74 H76" stroke="#fff" stroke-width="3"/>`,
  blanket: `<rect x="12" y="30" width="76" height="46" rx="8" fill="#ffafcc" ${S}/><path d="M12 45 H88 M12 60 H88 M31 30 V76 M50 30 V76 M69 30 V76" stroke="#ef476f" stroke-width="2" opacity=".6"/><path d="M12 64 Q30 84 50 70 Q70 84 88 64 L88 76 Q88 84 80 84 H20 Q12 84 12 76 Z" fill="#ff8fab" ${S}/>`,
  toothbrush: `<g transform="rotate(-22 50 55)"><rect x="6" y="56" width="62" height="11" rx="5" fill="#4cc9f0" ${S}/><rect x="60" y="48" width="32" height="12" rx="3" fill="#fff" ${S}/><path d="M65 47 V34 M71 47 V34 M77 47 V34 M83 47 V34 M89 47 V34" stroke="#90e0ef" stroke-width="4" stroke-linecap="round"/></g>`,
  toothpaste: `<path d="M14 40 H70 L84 46 V56 L70 62 H14 Q8 62 8 51 Q8 40 14 40 Z" fill="#fff" ${S}/><rect x="84" y="44" width="10" height="14" rx="2" fill="#ef476f" ${S}/><path d="M22 46 H56" stroke="#4cc9f0" stroke-width="5" stroke-linecap="round"/><path d="M8 51 Q2 40 10 32" stroke="#4cc9f0" stroke-width="6" fill="none" stroke-linecap="round"/>`,
  river: `<rect x="6" y="10" width="88" height="80" rx="10" fill="#8ed16f" ${S}/><path d="M6 60 Q30 40 50 52 Q70 64 94 40 V58 Q70 82 50 70 Q30 58 6 78 Z" fill="#4cc9f0" ${S}/><path d="M24 62 Q30 58 36 60 M62 64 Q68 62 74 58" stroke="#fff" stroke-width="2.5" fill="none"/>`,
  lake: `<rect x="6" y="10" width="88" height="80" rx="10" fill="#8ed16f" ${S}/><ellipse cx="54" cy="62" rx="32" ry="18" fill="#4cc9f0" ${S}/><path d="M42 60 Q48 56 54 60 M58 68 Q64 64 70 68" stroke="#fff" stroke-width="2.5" fill="none"/><path d="M18 50 L24 26 L30 50 Z" fill="#2d6a4f" ${S}/><rect x="22" y="50" width="4" height="8" fill="#8d5a2b"/>`,
  waterfall: `<path d="M6 90 V30 Q6 14 22 14 H40 V90 Z" fill="#8d99ae" ${S}/><path d="M60 90 V24 Q60 14 74 14 H94 V90 Z" fill="#8d99ae" ${S}/><rect x="40" y="14" width="20" height="62" fill="#4cc9f0" ${S}/><path d="M45 18 V72 M50 18 V72 M55 18 V72" stroke="#fff" stroke-width="2"/><ellipse cx="50" cy="82" rx="26" ry="8" fill="#4cc9f0" ${S}/>`,
  // jump: both feet off the ground, arms up
  jump: `${ground}${kidPose({ armL: [[42, 40], [32, 30], [27, 18]], armR: [[58, 40], [68, 30], [73, 18]], legL: [[46, 63], [36, 68], [34, 78]], legR: [[54, 63], [64, 68], [66, 78]], dy: -3 })}${whoosh('M30 86 Q34 90 38 86 M46 84 Q50 88 54 84 M62 86 Q66 90 70 86')}`,
  // street: a road between houses, with a car
  street: `${house(22, 32, 0.95)}${house(50, 32, 0.95)}${house(78, 32, 0.95)}<rect x="2" y="60" width="96" height="30" fill="#adb5bd" ${S}/><path d="M8 75 H92" stroke="#fff" stroke-width="3" stroke-dasharray="9 7"/><path d="M30 78 V71 H37 L42 64 H56 L61 71 H68 V78 Z" fill="#ef476f" ${S}/><circle cx="39" cy="79" r="4.5" fill="${INK}"/><circle cx="59" cy="79" r="4.5" fill="${INK}"/>`,
  // park: trees, a slide and a path on the grass
  park: `<rect x="4" y="52" width="92" height="40" rx="8" fill="#8ed16f" ${S}/>${tree(18, 36, 1.05)}${tree(84, 34, 1.05)}<path d="M40 74 V34 H52 V74 M40 46 H52 M40 56 H52 M40 66 H52" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/><path d="M52 36 Q60 40 64 56 Q67 70 78 72" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M52 36 Q60 40 64 56 Q67 70 78 72" fill="none" stroke="#ffd166" stroke-width="5.5" stroke-linecap="round"/><path d="M16 84 H32 M18 84 V89 M30 84 V89 M16 78 H32" stroke="#8d5a2b" stroke-width="3.5" stroke-linecap="round"/>`,
  // doll: a rag doll with button eyes, plaits and a dress
  doll: `<path d="M42 74 V88 M58 74 V88" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M42 74 V88 M58 74 V88" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M36 52 L20 64 M64 52 L80 64" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M36 52 L20 64 M64 52 L80 64" stroke="#f6c89f" stroke-width="5" stroke-linecap="round"/><path d="M38 44 H62 L74 78 Q50 86 26 78 Z" fill="#ff8fc7" ${S}/><path d="M31 68 Q50 76 69 68" stroke="#fff" stroke-width="3" fill="none"/><path d="M28 22 Q12 30 18 48 M72 22 Q88 30 82 48" stroke="${INK}" stroke-width="11" fill="none" stroke-linecap="round"/><path d="M28 22 Q12 30 18 48 M72 22 Q88 30 82 48" stroke="#e07a2f" stroke-width="6" fill="none" stroke-linecap="round" stroke-dasharray="5 5"/><circle cx="50" cy="27" r="20" fill="#f6c89f" ${S}/><path d="M30 26 Q30 6 50 6 Q70 6 70 26 Q60 16 50 17 Q40 16 30 26 Z" fill="#e07a2f" ${S}/><circle cx="43" cy="29" r="3.4" fill="${INK}"/><circle cx="57" cy="29" r="3.4" fill="${INK}"/><circle cx="43" cy="29" r="1" fill="#fff"/><circle cx="57" cy="29" r="1" fill="#fff"/><circle cx="37" cy="35" r="2.6" fill="#ff8fab"/><circle cx="63" cy="35" r="2.6" fill="#ff8fab"/><path d="M44 37 Q50 42 56 37" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`,
  rock: `<path d="M12 78 L22 44 L44 28 L70 34 L88 58 L84 80 Z" fill="#9aa0a6" ${S}/><path d="M44 28 L50 56 L88 58 M22 44 L50 56 L40 80" stroke="${INK}" stroke-width="2" fill="none" opacity=".35"/>`,
};

export function iconSVG(name: string): string {
  return `<svg class="drawing" viewBox="0 0 100 100" role="img" aria-label="${name}">${ICON_SVG[name] ?? ''}</svg>`;
}

/** A small family tree; the person (or people) to learn is circled, "me" has a star. */
export const FAMILY = ['aunt', 'uncle', 'cousin', 'parents', 'grandparents'] as const;
export function familySVG(who: string): string {
  const T = `stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"`;
  const person = (x: number, y: number, shirt: string, hair: string, long = false, grey = false) => `
    <path d="M${x - 9} ${y + 20} Q${x - 9} ${y + 8} ${x} ${y + 8} Q${x + 9} ${y + 8} ${x + 9} ${y + 20} Z" fill="${shirt}" ${T}/>
    ${long ? `<path d="M${x - 8} ${y + 7} Q${x - 9.5} ${y - 8} ${x} ${y - 8} Q${x + 9.5} ${y - 8} ${x + 8} ${y + 7} Z" fill="${hair}" ${T}/>` : ''}
    <circle cx="${x}" cy="${y}" r="7" fill="#f6c89f" ${T}/>
    <circle cx="${x - 2.4}" cy="${y}" r="0.9" fill="${INK}"/><circle cx="${x + 2.4}" cy="${y}" r="0.9" fill="${INK}"/>
    ${long ? `<path d="M${x - 7} ${y - 2} Q${x} ${y - 9} ${x + 7} ${y - 2}" fill="${hair}" ${T}/>` : `<path d="M${x - 7} ${y - 1.5} Q${x} ${y - 10.5} ${x + 7} ${y - 1.5}" fill="${grey ? '#e3e6ee' : hair}" ${T}/>`}`;
  const P: Record<string, [number, number]> = { grandpa: [48, 14], grandma: [72, 14], dad: [18, 52], mum: [42, 52], aunt: [78, 52], uncle: [102, 52], me: [30, 90], cousin: [90, 90] };
  const ring: Record<string, string> = {
    aunt: `<circle cx="78" cy="60" r="15"/>`, uncle: `<circle cx="102" cy="60" r="15"/>`, cousin: `<circle cx="90" cy="98" r="15"/>`,
    parents: `<ellipse cx="30" cy="60" rx="27" ry="16"/>`, grandparents: `<ellipse cx="60" cy="22" rx="27" ry="16"/>`,
  };
  return `<svg class="drawing" viewBox="0 0 120 118" role="img" aria-label="${who}">
    <path d="M60 30 V40 M42 40 H78 M42 40 V44 M78 40 V44 M30 62 V82 M18 66 H42 M90 62 V82 M78 66 H102" stroke="#8d99ae" stroke-width="2.5" fill="none"/>
    ${person(...P.grandpa, '#8d99ae', '', false, true)}${person(...P.grandma, '#c77dff', '#e3e6ee', true)}
    ${person(...P.dad, '#4361ee', '#8d5a2b')}${person(...P.mum, '#ef476f', '#a0522d', true)}
    ${person(...P.aunt, '#ff9f1c', '#f4c95d', true)}${person(...P.uncle, '#2a9d8f', '#5c4033')}
    ${person(...P.me, '#ffd166', '#8d5a2b')}${person(...P.cousin, '#90be6d', '#f4c95d', true)}
    <text x="30" y="117" font-size="9" font-weight="800" text-anchor="middle" fill="${INK}">me ⭐</text>
    <g fill="rgba(255,214,10,.3)" stroke="#ef476f" stroke-width="3" stroke-dasharray="5 3">${ring[who] ?? ''}</g>
  </svg>`;
}
