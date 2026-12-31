/**
 * Pitch of a short recording, worked out on the device (nothing is sent anywhere).
 * One point every 10 ms: Hz, or null where the voice is not voiced.
 */
export const HOP = 0.01;
const LO = 70, HI = 480;

export function pitchTrack(x: Float32Array, rate: number): (number | null)[] {
  // work at about 12 kHz: enough for a voice, four times faster on a phone
  const k = Math.max(1, Math.round(rate / 12000));
  const sr = rate / k;
  const n = Math.floor(x.length / k);
  const y = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < k; j++) s += x[i * k + j]; y[i] = s / k; }
  const win = Math.round(sr * 0.016), hop = Math.round(sr * HOP);
  const lagMin = Math.floor(sr / HI), lagMax = Math.ceil(sr / LO);
  const energy: number[] = [];
  const raw: (number | null)[] = [];
  let prev = 0; // lag of the last voiced frame
  for (let at = 0; at + win + lagMax < n; at += hop) {
    let e = 0;
    for (let i = 0; i < win; i++) e += y[at + i] * y[at + i];
    energy.push(e);
    if (e < 1e-6 * win) { raw.push(null); prev = 0; continue; }
    // YIN: cumulative mean normalised difference
    let sum = 0, best = -1, bestV = 1;
    const d: number[] = [];
    for (let lag = 1; lag <= lagMax; lag++) {
      let v = 0;
      for (let i = 0; i < win; i++) { const q = y[at + i] - y[at + i + lag]; v += q * q; }
      sum += v;
      d[lag] = sum ? (v * lag) / sum : 1;
    }
    for (let lag = lagMin; lag <= lagMax; lag++) {
      if (d[lag] < 0.2) { while (lag < lagMax && d[lag + 1] < d[lag]) lag++; best = lag; bestV = d[lag]; break; }
      if (d[lag] < bestV) { bestV = d[lag]; best = lag; }
    }
    if (prev && (best < 0 || bestV > 0.35 || Math.abs(Math.log2(best / prev)) > 0.35)) {
      // a fast fall blurs the period: follow it from the last frame
      let near = -1;
      for (let lag = Math.max(lagMin, Math.floor(prev * 0.85)); lag <= Math.min(lagMax, Math.ceil(prev * 1.3)); lag++) if (near < 0 || d[lag] < d[near]) near = lag;
      if (near > 0 && d[near] < Math.min(0.7, bestV + 0.25)) { best = near; bestV = 0; }
    }
    if (best < 0 || bestV > 0.45) { raw.push(null); prev = 0; continue; }
    prev = best;
    const a = d[best - 1] ?? 1, b = d[best], c = d[best + 1] ?? 1, den = a - 2 * b + c;
    raw.push(sr / (best + (den > 0 ? (0.5 * (a - c)) / den : 0)));
  }
  const loud = Math.max(0, ...energy);
  return clean(raw.map((f, i) => (energy[i] < loud * 0.002 ? null : f)));
}

/** Remove specks and jumps of an octave. */
function clean(p: (number | null)[]): (number | null)[] {
  const v = p.filter((f): f is number => f !== null).sort((a, b) => a - b);
  if (!v.length) return p;
  const med = v[Math.floor(v.length / 2)];
  const out = p.map((f) => { if (f === null) return null; while (f > med * 2.2) f /= 2; while (f < med / 3.2) f *= 2; return f; });
  // cut at sudden jumps (a consonant or a creak, not the voice), then drop pieces shorter than 50 ms
  const cutAt = out.map((f, i) => { const g = out[i - 1]; return f !== null && g != null && Math.abs(12 * Math.log2(f / g)) > 4.5; });
  for (let i = 0; i < out.length; ) {
    if (out[i] === null) { i++; continue; }
    let j = i + 1;
    while (j < out.length && out[j] !== null && !cutAt[j]) j++;
    if (j - i < 5) out.fill(null, i, j);
    i = j;
  }
  return out.map((f, i) => { if (f === null) return null; const w = [out[i - 1], f, out[i + 1]].filter((q): q is number => q != null).sort((a, b) => a - b); return w[Math.floor(w.length / 2)]; });
}

export type Curve = { t: number; s: number | null }[];
/** From the first to the last voiced moment, 0…1 in time, in semitones around the speaker's own middle: a deep and a high voice compare. */
export function curve(p: (number | null)[]): Curve {
  const first = p.findIndex((f) => f !== null);
  if (first < 0) return [];
  let last = p.length - 1;
  while (p[last] === null) last--;
  const part = p.slice(first, last + 1);
  const st = part.map((f) => (f === null ? null : 12 * Math.log2(f)));
  const v = st.filter((s): s is number => s !== null);
  const mid = (Math.max(...v) + Math.min(...v)) / 2;
  return st.map((s, i) => ({ t: part.length > 1 ? i / (part.length - 1) : 0, s: s === null ? null : s - mid }));
}

/** The shape of ONE spoken syllable: tone 1–4, or 0 when too short or unclear. A hint, not a mark. */
export function shapeOf(c: Curve): 0 | 1 | 2 | 3 | 4 {
  const v = c.filter((q) => q.s !== null).map((q) => q.s as number);
  if (v.length < 8) return 0;
  const cut = Math.max(1, Math.round(v.length * 0.1));
  const w = v.slice(cut, v.length - cut); // the first and last moments wobble
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const q = Math.max(2, Math.round(w.length * 0.12));
  const start = avg(w.slice(0, q)), end = avg(w.slice(-q));
  const min = Math.min(...w), max = Math.max(...w), at = w.indexOf(min) / (w.length - 1);
  const late = w.slice(Math.round(w.length * 0.4)), swing = Math.max(...late) - Math.min(...late);
  // level: a soft consonant at the start (m, n, w) may come from below
  if (max - min < 2.6 || (swing < 1.3 && Math.abs(end - start) < 4.5 && Math.abs(end - avg(late)) < 1)) return 1;
  // how far it sinks before it climbs again; a rising tone may dip a little at first
  const dip = start - min, climb = end - min;
  if (at > 0.2 && at < 0.9 && climb > 1.3 && dip > 2 && dip > climb * 0.4) return 3;
  if (max - end > 3 && w.indexOf(max) / w.length < 0.65) return 4;
  if (climb > 2.6 && end - start > 1.5) return 2;
  if (start - end > 2.4) return start - end > 3 || at < 0.9 ? 4 : 0;
  return 0;
}
