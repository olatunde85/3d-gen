/**
 * Places on a body found from its shape, and the proportions Ara's bodies keep, for guessing the rigger's marks.
 *
 * The body stands on the floor (y = 0), Y up, facing +Z, its middle at x = `cx`.
 */
import type { Vec3 } from '../math';

/**
 * Heights from the floor as fractions of the chin's, over Ara's bodies (men and women, young and old, thin and
 * heavy): each within about 1% of the chin's height.
 */
export const PROPORTIONS = {
  /** The crotch (the hip joints are at 0.611). */
  crotch: 0.544,
  /** The knee joints. */
  knee: 0.34,
  /** The shoulder joints, and how far out they are from the middle. */
  shoulder: 0.919, shoulderOut: 0.118,
  /** Lengths, also against the chin's height: the upper arm, the arm (shoulder to wrist joint, straight on), and the
   *  hand (wrist joint to fingertips). */
  upperArm: 0.158, arm: 0.31, hand: 0.118,
};

/** The z values of the vertices near the centre line, by row of height. */
function centreRows(p: Float32Array, H: number, half: number, step: number, cx: number): number[][] {
  const rows: number[][] = Array.from({ length: Math.ceil(H / step) + 1 }, () => []);
  for (let i = 0; i < p.length; i += 3) {
    if (Math.abs(p[i] - cx) > half) continue;
    const r = Math.floor(p[i + 1] / step);
    if (r >= 0 && r < rows.length) rows[r].push(p[i + 2]);
  }
  return rows;
}
const most = (xs: number[]) => { let m = -Infinity;for (const x of xs) if (x > m) m = x;return m; };

/**
 * The chin's height: seen from the side, the front of the body steps back from the jaw to the throat, with the face
 * (the mouth and nose, at least as far forward) above. The lowest such step on the upper body is the chin (the nose's
 * underside is higher; a hat's brim has no face above it, a pendant only the chest). Undefined where nothing steps
 * back (a beard down the chest, a helmet).
 */
export function findChin(p: Float32Array, H: number, cx = 0): number | undefined {
  const step = 0.004 * H, front = centreRows(p, H, 0.015 * H, step, cx).map(most);
  const span = Math.round(0.03 * H / step), face = Math.round(0.06 * H / step);
  // (No chin sits below 0.79 of the height, even under a chef's hat: lower down, a collar or armour's edge.)
  for (let r = Math.floor(0.79 * H / step); r < Math.min(front.length - face, Math.floor(0.97 * H / step)); r++) {
    if (front[r] === -Infinity) continue;
    let below = -Infinity, above = -Infinity;
    for (let k = 1; k <= span; k++) below = Math.max(below, front[r - k]);
    for (let k = 1; k <= face; k++) above = Math.max(above, front[r + k]);
    if (below > -Infinity && front[r] - below >= 0.012 * H && above >= front[r] - 0.005 * H) return (r + 0.5) * step;
  }
  return undefined;
}

/** The crotch's height on a bare body: the lowest point of the centre line between the knees and the waist. */
export function bareCrotch(p: Float32Array, H: number, cx = 0): number {
  return lowestBetweenLegs(p, H, cx) ?? 0.47 * H;
}

/**
 * The lowest point on the centre line between the hips and the knees: a bare body's crotch, or the crotch of the
 * clothes over it (or a skirt's hem), so never above the body's own.
 */
export function lowestBetweenLegs(p: Float32Array, H: number, cx = 0): number | undefined {
  let y = Infinity;
  for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i] - cx) < 0.006 * H && p[i + 1] > 0.3 * H && p[i + 1] < 0.65 * H) y = Math.min(y, p[i + 1]);
  return Number.isFinite(y) ? y : undefined;
}

/** The middle of the body front to back at (x, y): halfway between the nearest and furthest points within `r`. */
export function middleAt(p: Float32Array, x: number, y: number, r: number): Vec3 {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i] - x) < r && Math.abs(p[i + 1] - y) < r) { lo = Math.min(lo, p[i + 2]);hi = Math.max(hi, p[i + 2]); }
  return [x, y, lo <= hi ? (lo + hi) / 2 : 0];
}

/**
 * Whether a model standing on the floor (centred, `H` tall) faces -Z: by its feet, which reach further past the
 * ankles at the toes than at the heels. Each strip of floor across is set against the same strip just above the
 * foot, so a foot set back in a stride, a sword or a cloak's hem (in both alike) don't decide it. Undefined where
 * feet can't be told (a dress or a robe to the floor: something on the centre line at the floor).
 */
export function facesBack(p: Float32Array, H: number): boolean | undefined {
  const strips = new Map<number, { f0: number; f1: number; a0: number; a1: number }>();
  let between = 0;
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2];
    const floor = y < H * 0.04, ankle = y > H * 0.05 && y < H * 0.09;
    if (!floor && !ankle) continue;
    if (floor && Math.abs(x) < H * 0.015) between++;
    const k = Math.round(x / (H * 0.03));
    let s = strips.get(k);
    if (!s) strips.set(k, (s = { f0: Infinity, f1: -Infinity, a0: Infinity, a1: -Infinity }));
    if (floor) { s.f0 = Math.min(s.f0, z);s.f1 = Math.max(s.f1, z); } else { s.a0 = Math.min(s.a0, z);s.a1 = Math.max(s.a1, z); }
  }
  if (between) return undefined;
  let lean = 0, n = 0;
  for (const s of strips.values()) if (s.f0 <= s.f1 && s.a0 <= s.a1) { lean += (s.f1 - s.a1) - (s.a0 - s.f0);n++; }
  return n ? lean / n < -H * 0.004 : undefined;
}

