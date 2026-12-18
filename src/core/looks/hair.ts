/**
 * Procedural hair: shaved / buzzed scalps and stubble (painted into the skin
 * overlay), plus geometry for punk spikes, cornrows, box braids, beards and
 * buzz cuts (hair cards). Masks are defined on the unmorphed base body (decimetres) and
 * looked up per vertex, so they follow every head shape; geometry is built on
 * the morphed body.
 */
import { hash3, noise3, REGION, type Body } from '../garments/body';
import { rgb } from '../garments/textures';
import type { PolyMesh } from '../geometry';
import { pchip, rng, smoothstep, type Vec3 } from '../math';
import type { Layer, Paint } from './overlay';

export const HAIRSTYLES = [
  { id: 'skin_cut', name: 'Skin cut' },
  { id: 'buzz', name: 'Buzz cut' },
  { id: 'mohawk', name: 'Punk mohawk' },
  { id: 'cornrows', name: 'Cornrows' },
  { id: 'box_braids', name: 'Box braids' },
  { id: 'crop_taper', name: 'Crop with taper' },
  { id: 'waves', name: '360 waves' },
] as const;
export type HairstyleId = (typeof HAIRSTYLES)[number]['id'];
export const isProceduralHair = (id: string): id is HairstyleId => HAIRSTYLES.some((h) => h.id === id);

/** The short cuts, whose sides and hairline can be chosen. */
export const SHORT_CUTS: readonly string[] = ['buzz', 'crop_taper', 'waves'];
export const isShortCut = (hair: string) => SHORT_CUTS.includes(hair);
/**
 * Hairstyles that show the scalp's own skin: the skin cut (shaved clean) and the short cuts. They are drawn on a copy of
 * the skin texture without the short hair some skins have painted on the scalp (the skin material's `bare`).
 */
export const showsScalp = (hair: string) => hair === 'skin_cut' || isShortCut(hair);
/** How a short cut's sides and back are cut: as the style comes (auto), full length, tapered, or faded to the skin. */
export const HAIR_SIDES = ['auto', 'full', 'taper', 'skin'] as const;
export type HairSides = (typeof HAIR_SIDES)[number];
export const HAIR_SIDE_LABELS: Record<HairSides, string> = { auto: 'As styled', full: 'Full', taper: 'Taper', skin: 'Skin fade' };
/** A short cut's front hairline: the natural rounded one, or a straight line-up with sharp corners at the temples. */
export const HAIRLINES = ['natural', 'straight'] as const;
export type Hairline = (typeof HAIRLINES)[number];
export const HAIRLINE_LABELS: Record<Hairline, string> = { natural: 'Natural', straight: 'Straight (line-up)' };
export interface Cut { sides: Exclude<HairSides, 'auto'>; line: Hairline }
/** A short cut as chosen: the buzz cut comes with full sides, the crop and waves tapered. */
export const cutFor = (hair: string, sides: HairSides = 'auto', line: Hairline = 'natural'): Cut => ({ sides: sides === 'auto' ? (hair === 'buzz' ? 'full' : 'taper') : sides, line });
const NATURAL: Cut = { sides: 'full', line: 'natural' };

export const FACIAL_HAIR = ['none', 'stubble', 'mustache', 'mustache_stubble', 'goatee', 'short_beard', 'full_beard', 'long_beard'] as const;
export type FacialHairId = (typeof FACIAL_HAIR)[number];
export const FACIAL_HAIR_LABELS: Record<FacialHairId, string> = {
  none: 'Clean shaven', stubble: 'Stubble', mustache: 'Mustache', mustache_stubble: 'Mustache & stubble', goatee: 'Goatee', short_beard: 'Short beard', full_beard: 'Full beard', long_beard: 'Long beard',
};

// --- Masks on the base body ------------------------------------------------------------------

/** Ear (kept bare) on the base body. */
const isEar = (x: number, y: number, z: number) => x > 0.745 && y > 6.78 && y < 7.45 && z > 0.15 && z < 0.72;

// Hairline height around the head (theta: 0 = front, PI = back).
const hairline = pchip(
  [0, 0.5, 0.85, 1.1, 1.25, 1.45, 1.7, 2.0, 2.4, Math.PI],
  [8.02, 7.98, 7.82, 7.5, 7.22, 7.4, 7.42, 7.15, 6.86, 6.72],
);

// A line-up: level across the forehead (straight seen from the front), turning sharply down at the temples into the
// natural line from the sideburns back.
const straightLine = pchip(
  [0, 0.6, 0.66, 0.74, 0.9, 1.1, 1.25, 1.45, 1.7, 2.0, 2.4, Math.PI],
  [7.99, 7.99, 7.97, 7.78, 7.62, 7.5, 7.22, 7.4, 7.42, 7.15, 6.86, 6.72],
);

/** Scalp coverage 0..1 at a base-body point, inside the natural hairline or a straight (crisp, even) one. */
export function scalpMask(p: Vec3, line: Hairline = 'natural'): number {
  const x = Math.abs(p[0]), y = p[1], z = p[2];
  if (y < 6.55 || isEar(x, y, z)) return 0;
  const th = Math.atan2(x, z - 0.45);
  if (line === 'straight') {
    const h = straightLine(th);
    return smoothstep(h - 0.008, h + 0.014, y);
  }
  const j = (noise3(p[0] * 9, p[1] * 9, p[2] * 9) - 0.5) * 0.07;
  const h = hairline(th) + j;
  return smoothstep(h - 0.04, h + 0.05, y);
}

/** Hair paint over a short cut's scalp: its colour and cover (null where there is none). */
const hairPaint = (c: readonly number[], a: number): Paint => (a > 0.003 ? [c[0], c[1], c[2], a] : null);

/**
 * How long a short cut is at a base-body point, as a share of its length on top: 1 over the top and front. A taper
 * shortens down the sides and back (from just above the ear, lower at the back of the head) to the skin at the
 * hairline; a skin fade is higher, leaves the lower part bare and blends into the hair over a shorter band.
 */
export function sidesKeep(p: Vec3, sides: Cut['sides']): number {
  if (sides === 'full') return 1;
  const x = Math.abs(p[0]), y = p[1], z = p[2];
  const th = Math.atan2(x, z - 0.45);
  // The cut wraps the sides and back, from the temples round.
  const around = smoothstep(0.85, 1.2, th);
  if (around <= 0) return 1;
  const back = smoothstep(1.7, 2.7, th);
  if (sides === 'skin') {
    const top = 7.95 + (7.72 - 7.95) * back, bottom = Math.min(hairline(th), top - 0.2), bare = bottom + 0.45 * (top - bottom);
    return 1 - around * (1 - smoothstep(bare, top, y) ** 1.2);
  }
  const top = 7.82 + (7.6 - 7.82) * back, bottom = Math.min(hairline(th), top - 0.2);
  return 1 - around * (1 - smoothstep(bottom, top, y) ** 1.6);
}

/** The crown, where 360 waves spiral out from (base body, a little behind the top of the head). */
const CROWN: Vec3 = [0, 8.38, 0.05];
/** 360 waves: 1 on a ripple's crest, 0 in the trough between. The ripples ring the crown about 1.2 cm apart and turn a little as they go round. */
export function waveRipple(p: Vec3): number {
  const dx = p[0] - CROWN[0], dy = p[1] - CROWN[1], dz = p[2] - CROWN[2];
  const d = Math.hypot(dx, dy, dz), turn = Math.atan2(dx, dz + 0.4 * dy);
  // One whole turn of the spiral per lap, so the rings meet at the back.
  return 0.5 + 0.5 * Math.cos(2 * Math.PI * (d / 0.12) + turn);
}

const cheekLine = pchip([0, 0.15, 0.25, 0.4, 0.55, 0.68, 0.76], [6.88, 6.87, 6.84, 6.86, 6.95, 7.15, 7.3]);
const mouth = (x: number, y: number, z: number) => (z > 1.2 ? (x / 0.205) ** 2 + ((y - 6.645) / 0.085) ** 2 : 9);

// A mustache is an arch: highest under the nose, its ends drooping past the corners of the mouth.
const mustacheTop = pchip([0, 0.08, 0.14, 0.2, 0.26, 0.3], [6.845, 6.842, 6.83, 6.8, 6.75, 6.7]);
const mustacheBottom = pchip([0, 0.12, 0.18, 0.23, 0.28], [6.69, 6.69, 6.675, 6.64, 6.615]);

/** A mustache, alone or over stubble. */
const isMustache = (style: FacialHairId) => style === 'mustache' || style === 'mustache_stubble';

/**
 * Facial hair coverage 0..1 at a base-body point (head + neck). For 'mustache_stubble' this is
 * the mustache (its cards); the stubble round it uses the stubble mask.
 */
export function beardMask(p: Vec3, style: FacialHairId, region: number): number {
  if (style === 'none') return 0;
  const x = Math.abs(p[0]), y = p[1], z = p[2];
  if (isEar(x, y, z)) return 0;
  const lips = smoothstep(1.0, 1.3, mouth(x, y, z));
  if (region === REGION.neck) {
    if (isMustache(style) || style === 'goatee') return 0;
    return smoothstep(6.08, 6.17, y) * smoothstep(0.45, 0.65, z);
  }
  if (region !== REGION.head) return 0;
  const below = 1 - smoothstep(cheekLine(x) - 0.035, cheekLine(x) + 0.035, y);
  if (isMustache(style)) {
    const top = mustacheTop(x), bottom = mustacheBottom(x);
    return (1 - smoothstep(0.26, 0.3, x)) * smoothstep(bottom, bottom + 0.03, y) * (1 - smoothstep(top - 0.012, top + 0.012, y)) * smoothstep(1.0, 1.12, z) * lips;
  }
  // A goatee's mustache keeps the same edge under the nose.
  const trimmed = (1 - smoothstep(0.23, 0.28, x)) * smoothstep(6.69, 6.72, y) * smoothstep(1.0, 1.12, z) * (1 - smoothstep(mustacheTop(x) - 0.03, mustacheTop(x) - 0.008, y));
  const chin = (1 - smoothstep(0.22, 0.27, x)) * (1 - smoothstep(6.55, 6.6, y)) * smoothstep(0.8, 1.0, z);
  // A goatee stays on the front of the chin, trimmed off underneath the jaw, with a clean edge round
  // the lips. Beside the corners of the mouth the hair runs right up to the lips, joining the mustache to the chin.
  if (style === 'goatee') {
    const sides = smoothstep(0.15, 0.17, x) * (1 - smoothstep(0.27, 0.3, x)) * smoothstep(6.48, 6.52, y) * (1 - smoothstep(6.72, 6.76, y)) * smoothstep(0.85, 0.95, z);
    // Over the upper lip the hair comes down to the lip line, as a mustache does.
    const m = mouth(x, y, z);
    const clean = Math.max(y > 6.645 ? smoothstep(1.0, 1.3, m) : smoothstep(1.2, 1.45, m), smoothstep(0.2, 0.225, x));
    return Math.max(trimmed, chin * smoothstep(1.06, 1.18, z), sides) * clean;
  }
  // Full zone: everything under the cheek line, in front of the ears / jaw angle.
  // (Below the jaw, the same as on the neck: the two regions meet there.)
  const front = y > 6.55 ? smoothstep(0.5, 0.64, z) : smoothstep(0.45, 0.65, z);
  if (style === 'stubble') return below * front * lips;
  // A beard is trimmed under the nose, and stops a little in front of the ears.
  const nose = 1 - (1 - smoothstep(0.13, 0.19, x)) * smoothstep(6.81, 6.835, y);
  const ears = y > 6.55 ? smoothstep(0.58, 0.7, z) : 1;
  return below * front * ears * nose * lips;
}

/** Card length (dm) for a beard style at a base-body point. */
function beardLength(p: Vec3, style: FacialHairId): number {
  const x = Math.abs(p[0]), y = p[1], z = p[2];
  // Longest on the front of the chin; short under the jaw and on the neck.
  const chin = smoothstep(6.62, 6.3, y) * (1 - smoothstep(0.2, 0.55, x)) * smoothstep(0.95, 1.25, z);
  switch (style) {
    case 'mustache':
    case 'mustache_stubble':
      // Longer toward the mouth's corners; the drooping ends are kept short so they stay tidy.
      return (0.085 + 0.055 * Math.min(1, x / 0.24)) * (y < 6.68 ? 0.7 : 1);
    case 'goatee':
      return y > 6.69 ? 0.09 : 0.08 + 0.04 * chin;
    case 'short_beard':
      return 0.065 + 0.03 * chin;
    case 'full_beard':
      return (z < 0.9 ? 0.08 : 0.11) + 0.2 * chin;
    case 'long_beard': {
      // Down to the middle of the chest from the chin, shorter up the cheeks, the hairs under the jaw long enough to
      // hang in behind the front ones and fill the beard out.
      const front = smoothstep(0.6, 1.15, z), low = smoothstep(6.85, 6.4, y);
      return 0.55 + 1.5 * front * low + 0.9 * chin;
    }
    default:
      return 0;
  }
}

// --- Overlay layers (stubble / shaved scalp) ---------------------------------------------------

const speckle = (p: Vec3, k: number, fill: number) => (hash3(Math.floor(p[0] * k), Math.floor(p[1] * k), Math.floor(p[2] * k)) < fill ? 1 : 0.3);

/** Overlay paint for the scalp (buzzed / shaved) and facial stubble under any beard. */
export function hairLayers(hairstyle: string, facial: FacialHairId, color: string, beardColor: string, cut: Cut = NATURAL): Layer[] {
  const c = rgb(color), bc = rgb(beardColor);
  const layers: Layer[] = [];
  const scalpAlpha: Partial<Record<HairstyleId, number>> = { buzz: 0.93, mohawk: 0.42, cornrows: 0.55, box_braids: 0.7 };
  if (hairstyle === 'crop_taper' || hairstyle === 'waves') {
    // The scalp is painted to the same taper as the hairs over it, so the two shorten together down to the skin. Waves
    // are brushed flat: their crests catch the light and the troughs between show darker.
    const waves = hairstyle === 'waves', light = c.map((v) => Math.min(255, v * 1.6 + 18)) as typeof c;
    layers.push({
      key: `scalp:${hairstyle}:${color}:${cut.sides}:${cut.line}`,
      bounds: [-99, 6.5, -99, 99, 99, 99],
      regions: [REGION.head, REGION.neck],
      paint(p): Paint {
        const k = sidesKeep(p, cut.sides), m = scalpMask(p, cut.line) * (waves ? k ** 1.2 : smoothstep(0, 0.55, k));
        if (m <= 0) return null;
        if (!waves) return hairPaint(c, m * 0.95 * speckle(p, 230, 0.8));
        const r = waveRipple(p) * smoothstep(0.35, 0.7, m);
        const shine = r * r * 0.75;
        return hairPaint([c[0] + (light[0] - c[0]) * shine, c[1] + (light[1] - c[1]) * shine, c[2] + (light[2] - c[2]) * shine], m * (0.72 + 0.26 * r) * speckle(p, 260, 0.85));
      },
    });
  }
  const sa = isProceduralHair(hairstyle) ? scalpAlpha[hairstyle] : undefined;
  if (sa)
    layers.push({
      key: `scalp:${hairstyle}:${color}:${beardColor}${hairstyle === 'buzz' ? `:${cut.sides}:${cut.line}` : ''}`,
      bounds: [-99, 6.5, -99, 99, 99, 99],
      regions: [REGION.head, REGION.neck],
      paint(p): Paint {
        // A buzz cut with its sides tapered or its hairline lined up.
        if (hairstyle === 'buzz' && (cut.sides !== 'full' || cut.line !== 'natural')) {
          const covered = scalpMask(p, cut.line) * sidesKeep(p, cut.sides) ** 1.4;
          return hairPaint(c, covered * sa * speckle(p, 230, 0.75));
        }
        let m = scalpMask(p);
        if (m <= 0) return null;
        // Mohawk: (dyed) crest down the middle, shaved sides in the natural colour.
        if (hairstyle === 'mohawk') {
          const crest = 1 - smoothstep(0.13, 0.17, Math.abs(p[0]));
          const col = crest > 0.5 ? c : bc;
          return [col[0], col[1], col[2], m * (sa + (0.95 - sa) * crest) * speckle(p, 230, 0.75)];
        }
        m *= sa * speckle(p, 230, 0.75);
        return [c[0], c[1], c[2], m];
      },
    });
  if (facial !== 'none') {
    const fa = facial === 'stubble' ? 0.5 : 0.72;
    layers.push({
      key: `stubble:${facial}:${beardColor}`,
      bounds: [-99, 5.9, 0, 99, 7.5, 99],
      regions: [REGION.head, REGION.neck],
      paint(p, region): Paint {
        const m = beardMask(p, facial, region);
        // A mustache over stubble: the stubble everywhere else.
        const s = facial === 'mustache_stubble' ? beardMask(p, 'stubble', region) : 0;
        if (m <= 0 && s <= 0) return null;
        const a = Math.max(m * fa * speckle(p, 260, 0.8), s * 0.38 * speckle(p, 260, 0.55));
        return [bc[0], bc[1], bc[2], a];
      },
    });
  }
  return layers;
}

// --- Geometry ----------------------------------------------------------------------------------

export interface HeadCtx {
  base: Body; // unmorphed
  coords: Float32Array; // morphed body (dm)
  normals: Float32Array; // morphed vertex normals
  regions: Uint8Array;
  faceVerts: Uint32Array; // base quads
  seed: number;
  /** Fewer hair cards (low detail). */
  low: boolean;
  /** Base faces under headwear: no hair cards grow there. */
  underHat?: Uint8Array;
}

type V = Vec3;
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V): V => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const at = (arr: Float32Array, v: number): V => [arr[v * 3], arr[v * 3 + 1], arr[v * 3 + 2]];

/** Head landmarks on the morphed body. */
function headFrame(c: HeadCtx) {
  const B = c.base.coords;
  const scalp: number[] = [];
  const ear: V = [0, 0, 0];
  let ne = 0, maxX = 0, crown = -Infinity, minZ = Infinity;
  for (let v = 0; v < c.regions.length; v++) {
    if (c.regions[v] !== REGION.head) continue;
    const bp = at(B, v);
    if (Math.abs(bp[0]) > 0.77 && bp[1] > 6.9 && bp[1] < 7.4) {
      ear[1] += c.coords[v * 3 + 1];
      ear[2] += c.coords[v * 3 + 2];
      ne++;
    }
    if (bp[1] > 6.6) {
      scalp.push(v);
      if (!isEar(Math.abs(bp[0]), bp[1], bp[2])) maxX = Math.max(maxX, Math.abs(c.coords[v * 3]));
      crown = Math.max(crown, c.coords[v * 3 + 1]);
      minZ = Math.min(minZ, c.coords[v * 3 + 2]);
    }
  }
  const centre: V = [0, ear[1] / ne + 0.25, ear[2] / ne + 0.05];
  const faces: number[] = [];
  const fv = c.faceVerts;
  for (let f = 0; f < fv.length / 4; f++) if (c.regions[fv[f * 4]] === REGION.head && B[fv[f * 4] * 3 + 1] > 6.5) faces.push(f);
  return { scalp, faces, centre, halfWidth: maxX, crown, back: minZ, size: (crown - centre[1]) / 1.15 };
}

interface Hit {
  t: number;
  /** Hit point on the morphed head, its normal, and the same point on the base body (for masks). */
  p: V;
  n: V;
  base: V;
  /** Body vertex nearest the hit (skin weights are copied from it). */
  v: number;
}

/** Outermost intersection of a ray with the head surface (exact, per triangle), or null. */
function rayHit(c: HeadCtx, faces: number[], o: V, d: V): Hit | null {
  let best: Hit | null = null;
  const fv = c.faceVerts;
  for (const f of faces)
    for (const [a, b, e] of [[0, 1, 2], [0, 2, 3]]) {
      const ia = fv[f * 4 + a], ib = fv[f * 4 + b], ie = fv[f * 4 + e];
      const A = at(c.coords, ia), e1 = sub(at(c.coords, ib), A), e2 = sub(at(c.coords, ie), A);
      const pv = cross(d, e2);
      const det = dot(e1, pv);
      if (Math.abs(det) < 1e-12) continue;
      const tv = sub(o, A);
      const u = dot(tv, pv) / det;
      if (u < 0 || u > 1) continue;
      const qv = cross(tv, e1);
      const w = dot(d, qv) / det;
      if (w < 0 || u + w > 1) continue;
      const t = dot(e2, qv) / det;
      if (t <= 0 || (best && t <= best.t)) continue;
      const lerp = (arr: Float32Array): V => add(at(arr, ia), add(mul(sub(at(arr, ib), at(arr, ia)), u), mul(sub(at(arr, ie), at(arr, ia)), w)));
      const v = 1 - u - w >= Math.max(u, w) ? ia : u >= w ? ib : ie;
      best = { t, p: add(o, mul(d, t)), n: norm(lerp(c.normals)), base: lerp(c.base.coords), v };
    }
  return best;
}

/** Tube along a path; radius(s, ring angle) gives the cross-section. Normals point outward. */
function tube(path: V[], ups: V[], sides: number, radius: (s: number, a: number) => [number, number], vScale: number, ref = -1): PolyMesh {
  const pos: number[] = [], uvs: number[] = [], fs: number[] = [], fv: number[] = [], fu: number[] = [];
  let len = 0;
  const n = path.length;
  for (let i = 0; i < n; i++) {
    if (i) len += Math.hypot(...sub(path[i], path[i - 1]));
    const T = norm(sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]));
    const u0 = norm(sub(ups[i], mul(T, dot(ups[i], T)))); // "up" across the section
    const w0 = cross(T, u0);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const [ru, rw] = radius(i / (n - 1), a);
      const p = add(path[i], add(mul(u0, Math.cos(a) * ru), mul(w0, Math.sin(a) * rw)));
      if (j < sides) pos.push(...p);
      uvs.push(j / sides, len * vScale);
    }
  }
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < sides; j++) {
      const j2 = (j + 1) % sides;
      fs.push(4);
      // (j -> j+1 around, i -> i+1 along): normal = around x along = outward.
      fv.push(i * sides + j, i * sides + j2, (i + 1) * sides + j2, (i + 1) * sides + j);
      fu.push(i * (sides + 1) + j, i * (sides + 1) + j + 1, (i + 1) * (sides + 1) + j + 1, (i + 1) * (sides + 1) + j);
    }
  return {
    positions: Float32Array.from(pos), faceSizes: Uint8Array.from(fs), faceVerts: Uint32Array.from(fv), faceUVs: Uint32Array.from(fu), uvs: Float32Array.from(uvs),
    ref: new Int32Array(pos.length / 3).fill(ref),
  };
}

function mergeAll(parts: PolyMesh[]): PolyMesh | undefined {
  if (!parts.length) return undefined;
  const pos: number[] = [], uv: number[] = [], fs: number[] = [], fv: number[] = [], fu: number[] = [], ref: number[] = [];
  for (const m of parts) {
    const vo = pos.length / 3, uo = uv.length / 2;
    for (const x of m.positions) pos.push(x);
    for (let i = 0; i < m.positions.length / 3; i++) ref.push(m.ref?.[i] ?? -1);
    for (const x of m.uvs) uv.push(x);
    for (const x of m.faceSizes) fs.push(x);
    for (const v of m.faceVerts) fv.push(v + vo);
    for (const t of m.faceUVs) fu.push(t + uo);
  }
  return {
    positions: Float32Array.from(pos), faceSizes: Uint8Array.from(fs), faceVerts: Uint32Array.from(fv), faceUVs: Uint32Array.from(fu), uvs: Float32Array.from(uv),
    ref: Int32Array.from(ref),
  };
}

/** Punk liberty spikes along the crest. */
export function spikes(c: HeadCtx): PolyMesh | undefined {
  const h = headFrame(c);
  const r = rng(c.seed * 7 + 3);
  const out: PolyMesh[] = [];
  const N = 7;
  for (let i = 0; i < N; i++) {
    const a = 0.8 - (i / (N - 1)) * 2.25; // front hairline -> back of the crown
    const d: V = [0, Math.cos(a), Math.sin(a)];
    const hit = rayHit(c, h.faces, h.centre, d);
    if (!hit || scalpMask(hit.base) < 0.4) continue;
    const P = hit.p;
    const n = hit.n;
    const S = norm(add(add(n, [0, 0.12, 0]), [0, 0, -0.15]));
    const H = h.size * (0.95 + 0.3 * r()) * (0.75 + 0.25 * Math.sin((Math.PI * (i + 0.5)) / N));
    const X: V = [1, 0, 0];
    const wx = 0.085 * h.size, wl = 0.17 * h.size;
    const rings = 7;
    const path: V[] = [], ups: V[] = [];
    for (let k = 0; k < rings; k++) {
      const s = -0.06 + (k / (rings - 1)) * 1.06;
      path.push(add(add(P, mul(S, H * s)), mul([0, 0, -1], 0.12 * H * s * s)));
      ups.push(X);
    }
    out.push(tube(path, ups, 10, (s, ang) => {
      const k = Math.max(0.02, (1 - s) ** 1.25);
      // Ellipse: narrow across the head, long along the crest.
      return [wx * k * (1 + 0.05 * Math.sin(ang * 3)), wl * k];
    }, 1 / 0.6, hit.v));
  }
  return mergeAll(out);
}

/** Cornrows: braids running straight back over the scalp. */
export function cornrows(c: HeadCtx): PolyMesh | undefined {
  const h = headFrame(c);
  const rows = 13;
  const out: PolyMesh[] = [];
  const o = h.centre;
  for (let i = 0; i < rows; i++) {
    // Lateral angle at the crown; rows sweep front-to-back and wrap around the sides above the ears.
    const lat = Math.tan(((-72 + (144 * i) / (rows - 1)) * Math.PI) / 180);
    const hits: { p: V; d: V; t: number; m: number; v: number }[] = [];
    for (let k = 0; k <= 120; k++) {
      const a = 1.25 - (k / 120) * 3.6;
      const s = a > 0 ? 1 - 0.15 * Math.sin(a) : 1 - 0.1 * Math.min(1, -a);
      const d = norm([lat * s, Math.cos(a), Math.sin(a)]);
      const hit = rayHit(c, h.faces, o, d);
      if (!hit) continue;
      hits.push({ p: o, d, t: hit.t, m: scalpMask(hit.base), v: hit.v });
    }
    // Longest run inside the hairline.
    let bestS = 0, bestL = 0;
    for (let s = 0; s < hits.length; ) {
      if (hits[s].m < 0.5) {
        s++;
        continue;
      }
      let e = s;
      while (e < hits.length && hits[e].m >= 0.5) e++;
      if (e - s > bestL) [bestS, bestL] = [s, e - s];
      s = e;
    }
    if (bestL < 8) continue;
    const run = hits.slice(bestS, bestS + bestL);
    const path = run.map((hh) => add(hh.p, mul(hh.d, hh.t + 0.012 * h.size)));
    const ups = run.map((hh) => hh.d);
    const w = 0.045 * h.size, ht = 0.026 * h.size;
    out.push(tube(path, ups, 10, (s) => {
      const k = Math.min(1, s / 0.04) * (s > 0.85 ? 1 - ((s - 0.85) / 0.15) * 0.6 : 1);
      return [ht * k, w * k];
    }, 1 / 0.11, run[run.length >> 1].v));
  }
  return mergeAll(out);
}

/** Box braids: many small braids from a grid of parts, hanging to about chin / neck length. */
export function boxBraids(c: HeadCtx, stopY: number): PolyMesh | undefined {
  const h = headFrame(c);
  const r = rng(c.seed * 13 + 5);
  const out: PolyMesh[] = [];
  const C = h.centre;
  const pad = 0.035 * h.size;
  const R: V = [h.halfWidth + pad, h.crown - C[1] + pad, C[2] - h.back + pad];
  const inside = (p: V) => ((p[0] - C[0]) / R[0]) ** 2 + ((p[1] - C[1]) / R[1]) ** 2 + ((p[2] - C[2]) / R[2]) ** 2;
  const count = c.low ? 160 : 260;
  for (let i = 0; i < count; i++) {
    // Fibonacci directions over the upper part of a sphere.
    const yv = 1 - (i + 0.5) / count * 1.5;
    if (yv < -0.6) break;
    const rad = Math.sqrt(Math.max(0, 1 - yv * yv));
    const phi = i * 2.399963;
    const d = norm([Math.cos(phi) * rad, yv, Math.sin(phi) * rad]);
    const hit = rayHit(c, h.faces, C, d);
    if (!hit || scalpMask(hit.base) < 0.6) continue;
    const P0 = hit.p;
    const n = hit.n;
    // Start along the scalp, heading down (or outward at the crown); front braids are swept back / aside.
    let v = sub([0, -1, 0], mul(n, -n[1]));
    if (Math.hypot(...v) < 0.3) v = [d[0], 0, d[2]];
    v = norm(v);
    // Braids from the front half are swept back over the top (temples go to the side), keeping the face clear.
    if (d[2] > 0.1) v = norm(add(mul(v, 0.3), [Math.sign(d[0] || 1) * (Math.abs(d[0]) > 0.5 ? 0.5 : 0.1), 0, -1]));
    let p = add(P0, mul(n, 0.01));
    const path: V[] = [p], ups: V[] = [n];
    const step = 0.12 * h.size;
    for (let k = 0; k < 24; k++) {
      v = norm(add(v, [0, -0.25, 0]));
      let q = add(p, mul(v, step));
      const e = inside(q);
      if (e < 1) {
        // Push back onto the ellipsoid surface and slide along it.
        const g = norm([(q[0] - C[0]) / (R[0] * R[0]), (q[1] - C[1]) / (R[1] * R[1]), (q[2] - C[2]) / (R[2] * R[2])]);
        q = add(C, mul(sub(q, C), 1 / Math.sqrt(e)));
        v = norm(sub(v, mul(g, Math.min(0, dot(v, g)))));
      }
      if (q[1] < stopY + r() * 0.15) break;
      p = q;
      path.push(p);
      ups.push(norm(sub(p, C)));
    }
    if (path.length < 3) continue;
    const rr = 0.03 * h.size;
    out.push(tube(path, ups, 6, (s) => {
      const k = Math.min(1, 0.3 + s * 25) * (s > 0.88 ? 1 - ((s - 0.88) / 0.12) * 0.55 : 1);
      return [rr * k, rr * k];
    }, 1 / 0.05, hit.v));
  }
  return mergeAll(out);
}

/** One hair card: its centre line (s = 0 at the root, 1 at the tip), half-width vector and taper. */
interface Strand {
  segs: number;
  W: V;
  point(s: number): V;
  taper(s: number): number;
}

interface Scatter {
  seed: number;
  regions: number[];
  /** Hairs per square decimetre of skin. */
  density: number;
  /** Coverage 0..1 at a base-body point. */
  mask(p: V, region: number): number;
  /** Chance of keeping a hair at coverage m (default m). */
  keep?(m: number): number;
  /** Extra chance of keeping a hair at a base-body point (default 1): fewer hairs where they barely show. */
  thin?(p: V): number;
  /** Shape one hair rooted at `root` (normal N), at base-body point bp with coverage m. */
  strand(h: { root: V; N: V; bp: V; m: number; r: () => number }): Strand;
}

/**
 * Hair cards scattered over the skin where a mask allows (beards, buzz cuts): random points on
 * every masked face, each grown into a flat strip that follows the face's base-mesh vertex.
 */
function scatterCards(c: HeadCtx, o: Scatter): PolyMesh | undefined {
  const r = rng(o.seed);
  const B = c.base.coords, P = c.coords, Nn = c.normals, fv = c.faceVerts;
  const pos: number[] = [], uvs: number[] = [], fs: number[] = [], fvs: number[] = [], fu: number[] = [], refs: number[] = [];
  for (let f = 0; f < fv.length / 4; f++) {
    const region = c.regions[fv[f * 4]];
    if (!o.regions.includes(region) || c.underHat?.[f]) continue;
    const ids = [0, 1, 2, 3].map((k) => fv[f * 4 + k]);
    const bc = ids.reduce<V>((s, v) => add(s, mul(at(B, v), 0.25)), [0, 0, 0]);
    // Quick reject (with margin) before sampling.
    if (Math.max(...ids.map((v) => o.mask(at(B, v), region)), o.mask(bc, region)) <= 0) continue;
    for (const [a, b, d] of [[0, 1, 2], [0, 2, 3]]) {
      const pa = at(P, ids[a]), pb = at(P, ids[b]), pd = at(P, ids[d]);
      const area = Math.hypot(...cross(sub(pb, pa), sub(pd, pa))) / 2;
      for (let n = area * o.density; n > 0; n--) {
        if (n < 1 && r() > n) break;
        let u = r(), w = r();
        if (u + w > 1) [u, w] = [1 - u, 1 - w];
        const lerp3 = (A: V, Bv: V, D: V): V => add(A, add(mul(sub(Bv, A), u), mul(sub(D, A), w)));
        const bp = lerp3(at(B, ids[a]), at(B, ids[b]), at(B, ids[d]));
        const m = o.mask(bp, region);
        if (m <= 0 || r() > (o.keep ? o.keep(m) : m) * (o.thin ? o.thin(bp) : 1)) continue;
        const root = lerp3(pa, pb, pd);
        const N = norm(lerp3(at(Nn, ids[a]), at(Nn, ids[b]), at(Nn, ids[d])));
        const h = o.strand({ root, N, bp, m, r });
        const vo = pos.length / 3, uo = uvs.length / 2;
        const rootVert = 1 - u - w >= Math.max(u, w) ? ids[a] : u >= w ? ids[b] : ids[d];
        for (let k = 0; k < (h.segs + 1) * 2; k++) refs.push(rootVert);
        for (let k = 0; k <= h.segs; k++) {
          const s = k / h.segs;
          const c0 = h.point(s), t = h.taper(s);
          pos.push(...add(c0, mul(h.W, -t)), ...add(c0, mul(h.W, t)));
          uvs.push(0, s, 1, s);
        }
        for (let k = 0; k < h.segs; k++) {
          fs.push(4);
          fvs.push(vo + k * 2, vo + k * 2 + 1, vo + k * 2 + 3, vo + k * 2 + 2);
          fu.push(uo + k * 2, uo + k * 2 + 1, uo + k * 2 + 3, uo + k * 2 + 2);
        }
      }
    }
  }
  if (!fs.length) return undefined;
  return {
    positions: Float32Array.from(pos), faceSizes: Uint8Array.from(fs), faceVerts: Uint32Array.from(fvs), faceUVs: Uint32Array.from(fu), uvs: Float32Array.from(uvs),
    ref: Int32Array.from(refs),
  };
}

/**
 * Share of beard hairs kept at a base-body point: fewer under the jaw and on the neck, and a few
 * fewer on the cheeks toward the ears, where they barely show; all of them on the front of the face.
 */
function beardThin(p: V): number {
  const y = p[1], z = p[2];
  const underJaw = (1 - smoothstep(6.45, 6.6, y)) * (1 - smoothstep(0.85, 1.05, z));
  const nearEars = 1 - smoothstep(0.7, 0.88, z);
  return 1 - Math.max(0.6 * underJaw, 0.3 * nearEars);
}

/** Beard / mustache hair cards rooted on the face. */
export function beardCards(c: HeadCtx, style: FacialHairId): PolyMesh | undefined {
  if (style === 'none' || style === 'stubble') return undefined;
  if (style === 'long_beard') return longBeardCards(c);
  const down: V = [0, -1, 0];
  return scatterCards(c, {
    seed: c.seed * 31 + 7,
    regions: [REGION.head, REGION.neck],
    density: (style === 'full_beard' ? 20 : style === 'short_beard' ? 26 : isMustache(style) ? 42 : 34) * (c.low ? 0.5 : 1) * 100,
    mask: (p, region) => beardMask(p, style, region),
    // Goatees and beards have a crisp outline: no thinning, ragged hairs along the edge.
    keep: style === 'goatee' || style === 'short_beard' || style === 'full_beard' ? (m) => smoothstep(0.15, 0.45, m) : undefined,
    thin: style === 'short_beard' || style === 'full_beard' ? beardThin : undefined,
    strand({ root, N, bp, r }) {
      let D = sub(down, mul(N, dot(down, N)));
      if (Math.hypot(...D) < 0.25) D = sub([0, -0.3, 1], mul(N, dot([0, -0.3, 1], N)));
      D = norm(D);
      // Mustache hairs fan out from the midline, more toward the corners of the mouth, and lie
      // close to the lip: a groomed mustache, not a brush.
      // A goatee's mustache lies the same way.
      const mus = isMustache(style) || (style === 'goatee' && bp[1] > 6.69);
      // Beside the mouth a goatee hangs straight down, joining the mustache to the chin in one even band.
      const side = style === 'goatee' && Math.abs(bp[0]) > 0.19 && bp[1] > 6.5 && bp[1] < 6.76;
      if (style !== 'full_beard' && style !== 'short_beard' && bp[1] > 6.69 && !side) D = norm(add(D, [Math.sign(root[0] || 1) * (mus ? 0.1 + (style === 'goatee' ? 0.15 : 0.45) * Math.min(1, Math.abs(bp[0]) / 0.24) : 0.6), 0, 0]));
      let L = beardLength(bp, style) * (0.8 + 0.4 * r());
      // Lift off the skin gives volume; random sway breaks up the "curtain". Round the mouth a goatee
      // lies flat and straight, so nothing pokes out at the corners or over the lower lip.
      const nearMouth = style === 'goatee' && Math.abs(bp[0]) < 0.3 && bp[1] > 6.5 && bp[1] < 6.75;
      // Hairs rooted at the lip line are shorter and even, so the edge over each lip is a clean arc.
      if (side) L = beardLength(bp, style) * (0.95 + 0.1 * r());
      else if (nearMouth) L = beardLength(bp, style) * (0.92 + 0.16 * r()) * ((bp[1] > 6.645 ? 0.7 : 0.45) + (bp[1] > 6.645 ? 0.3 : 0.55) * smoothstep(1.45, 2.4, mouth(Math.abs(bp[0]), bp[1], bp[2])));
      D = norm(add(D, mul(cross(N, D), (r() - 0.5) * (side ? 0.12 : mus || nearMouth ? 0.3 : 0.8))));
      let lift = (mus || nearMouth ? 0.2 : style === 'short_beard' ? 0.32 : 0.3) + (mus || nearMouth ? 0.18 : 0.3) * r();
      // The middle of the upper lip bulges forward; hairs above it stand off a little more to lie over it, not sink behind it.
      if (mus) lift += 0.35 * (1 - smoothstep(0.03, 0.12, Math.abs(bp[0])));
      const S = norm(add(mul(D, Math.cos(lift)), mul(N, Math.sin(lift))));
      const width = (style === 'full_beard' ? 0.046 : style === 'short_beard' ? 0.038 : mus || nearMouth ? 0.03 : style === 'goatee' ? 0.038 : 0.032) * (0.8 + 0.4 * r());
      // Where a beard is thinned, each hair is a little wider so it still looks full.
      const thinned = style === 'short_beard' || style === 'full_beard' ? 1 + 0.5 * (1 - beardThin(bp)) : 1;
      const W = mul(norm(cross(N, S)), (width * thinned) / 2);
      const droop = style === 'full_beard' ? 0.2 : 0.1;
      const curl = (r() - 0.5) * 0.3;
      const base0 = add(root, mul(N, -0.004));
      return {
        segs: 3, W,
        point: (s) => add(add(base0, mul(S, L * s)), add(mul(down, L * droop * s * s), mul(W, curl * s * 8))),
        taper: (s) => 1 - 0.35 * s,
      };
    },
  });
}

/**
 * A long, full beard down to the middle of the chest, with a big mustache sweeping out over the corners of the mouth
 * into it. Long hairs fall in soft waves, spread a little as they go down, and lie over the chest (and whatever is
 * worn on it) rather than through it: below the chin each hair is kept in front of the chest by a margin, wider down
 * the middle, where a coat fastens.
 */
function longBeardCards(c: HeadCtx): PolyMesh | undefined {
  const down: V = [0, -1, 0];
  // The front of the chest and neck: the farthest-forward point of the body in each 1 cm cell across and down.
  const cell = 0.1, front = new Map<string, number>();
  let chinY = Infinity, chestTop = -Infinity;
  for (let v = 0; v < c.regions.length; v++) {
    const r = c.regions[v];
    if (r !== REGION.torso && r !== REGION.neck && r !== REGION.head) continue;
    const x = c.coords[v * 3], y = c.coords[v * 3 + 1], z = c.coords[v * 3 + 2];
    if (r === REGION.head) { if (Math.abs(x) < 0.1 && z > 0.6) chinY = Math.min(chinY, y); continue; }
    const k = `${Math.round(x / cell)},${Math.round(y / cell)}`;
    front.set(k, Math.max(front.get(k) ?? -Infinity, z));
    if (r === REGION.torso) chestTop = Math.max(chestTop, y);
  }
  const frontAt = (x: number, y: number) => {
    let z = -Infinity;
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) z = Math.max(z, front.get(`${Math.round(x / cell) + dx},${Math.round(y / cell) + dy}`) ?? -Infinity);
    return z;
  };
  // Where the hair ends: a broad, rounded bottom about 20 cm below the chin, a little higher at the sides.
  const endY = (x: number) => chinY - 2.0 + 1.1 * (Math.min(1, Math.abs(x) / 0.75)) ** 2;
  /** Kept in front of the chest (and a coat over it) below the chin, `stand` further out. */
  const clear = (p: V, stand: number): V => {
    if (p[1] >= chinY || p[1] > chestTop + 0.3) return p;
    const need = frontAt(p[0], p[1]) + ((Math.abs(p[0]) < 0.6 ? 0.5 : 0.32) + stand) * smoothstep(chinY, chinY - 0.6, p[1]);
    return p[2] < need ? [p[0], p[1], need] : p;
  };
  const isMus = (bp: V) => bp[1] > 6.66 && Math.abs(bp[0]) < 0.3 && bp[2] > 1.0;
  const beard = scatterCards(c, {
    seed: c.seed * 37 + 5,
    regions: [REGION.head, REGION.neck],
    // Fewer, broader locks rather than many fine hairs: the beard is long, and fine hairs at this length would run to
    // hundreds of thousands of vertices.
    density: 16 * (c.low ? 0.5 : 1) * 100,
    mask: (p, region) => (isMus(p) ? 0 : beardMask(p, 'full_beard', region)),
    keep: (m) => smoothstep(0.1, 0.4, m),
    strand({ root, N, bp, r }) {
      const sx = Math.sign(root[0] || 1);
      let D = sub(down, mul(N, dot(down, N)));
      if (Math.hypot(...D) < 0.25) D = sub([0, -0.3, 1], mul(N, dot([0, -0.3, 1], N)));
      D = norm(add(norm(D), mul(cross(N, norm(D)), (r() - 0.5) * 0.7)));
      // Hairs at the back of the jaw stop short, in behind the rest.
      const back = smoothstep(0.55, 0.95, bp[2]);
      const L = Math.max(0.25, (root[1] - endY(root[0])) * (0.55 + 0.45 * back)) * (0.85 + 0.25 * r());
      const lift = 0.45 + 0.5 * r();
      const S = norm(add(mul(D, Math.cos(lift)), mul(N, Math.sin(lift))));
      // Each hair turned a little about its own length, so the cards don't all face the same way.
      const twist = (r() - 0.5) * 1.2, side = norm(cross(N, S)), W = mul(norm(add(mul(side, Math.cos(twist)), mul(N, Math.sin(twist)))), (0.1 * (0.7 + 0.6 * r())) / 2);
      // Hairs grow in locks: neighbours (within about 1.5 cm) share a lock's curl, each a little off it.
      const lk = (k: number) => hash3(Math.floor(root[0] / 0.15) + k * 17, Math.floor(root[1] / 0.15), Math.floor(root[2] / 0.15));
      const phase = lk(1) * Math.PI * 2 + (r() - 0.5) * 0.8, phase2 = lk(2) * Math.PI * 2 + (r() - 0.5) * 0.8;
      const turns = 3 + 3 * lk(3), wave = (0.035 + 0.045 * lk(4)) * L * (0.85 + 0.3 * r());
      const spread = (0.12 + 0.14 * r()) * L, stand = 0.45 * (0.6 * lk(5) + 0.4 * r()) * (0.4 + 0.6 * back);
      const base0 = add(root, mul(N, -0.004));
      const point = (s: number): V => {
        // Out along the lift at first (the beard's volume), then falling.
        let p = add(add(base0, mul(S, L * Math.min(s, 0.35) * (1 - Math.min(s, 0.35)))), mul(down, L * Math.max(0, s - 0.15) * 0.95));
        // The lock's curl: round and round as it falls, side to side and in and out.
        const k = s * Math.PI * turns;
        p = add(p, [Math.sin(k + phase) * wave * Math.min(1, s * 3) + sx * spread * s * s, 0, Math.cos(k + phase2) * wave * 0.8 * Math.min(1, s * 3)]);
        return clear(p, stand);
      };
      return { segs: 8, W, point, taper: (s) => 1 - 0.5 * s };
    },
  });
  // The mustache: thick, rooted over the upper lip, sweeping out and down over the corners of the mouth into the beard.
  const mustache = scatterCards(c, {
    seed: c.seed * 41 + 3,
    regions: [REGION.head],
    density: 55 * (c.low ? 0.5 : 1) * 100,
    mask: (p, region) => (isMus(p) ? beardMask(p, 'full_beard', region) : 0),
    strand({ root, N, bp, r }) {
      const ax = Math.abs(bp[0]), sx = Math.sign(root[0] || 1);
      let D = sub(down, mul(N, dot(down, N)));
      D = norm(add(norm(D), [sx * (0.25 + 1.1 * Math.min(1, ax / 0.24)), 0, 0]));
      D = norm(add(D, mul(cross(N, D), (r() - 0.5) * 0.5)));
      const L = (0.3 + 0.2 * Math.min(1, ax / 0.24)) * (0.8 + 0.4 * r());
      const lift = 0.45 + 0.35 * r();
      const S = norm(add(mul(D, Math.cos(lift)), mul(N, Math.sin(lift))));
      const W = mul(norm(cross(N, S)), (0.045 * (0.7 + 0.6 * r())) / 2);
      // Each side of the mustache sweeps in a few soft locks, curling up a little at the ends.
      const lk = hash3(Math.floor(root[0] / 0.08), Math.floor(root[1] / 0.08), 7), base0 = add(root, mul(N, -0.004));
      const out: V = [sx, 0, 0], curl = (0.15 + 0.2 * lk) * L;
      return {
        segs: 6, W,
        point: (s) => add(add(add(base0, mul(S, L * s * (1 - 0.3 * s))), mul(down, L * 0.6 * s * s)), add(mul(out, curl * s * s), mul(N, L * 0.12 * Math.sin(Math.PI * s)))),
        taper: (s) => 1 - 0.55 * s,
      };
    },
  });
  return mergeAll([beard, mustache].filter((m): m is PolyMesh => !!m));
}

/**
 * Brows grown as hair (with a grey or white beard, whose colour they take): bushy, the hairs at the inner end standing
 * up and the rest lying out along the brow, toward the temple.
 */
export function browCards(c: HeadCtx): PolyMesh | undefined {
  const eye = c.base.joint('eye.L____head'), lidTop = c.base.joint('orbicularis03.L____tail')[1], ex = Math.abs(eye[0]);
  const along = (p: V) => (Math.abs(p[0]) - (ex - 0.2)) / 0.42;
  const mid = (t: number) => lidTop + 0.005 + 0.04 * Math.sin(Math.min(1, t / 0.68) * Math.PI / 2) - (t > 0.68 ? 0.06 * (t - 0.68) / 0.32 : 0);
  return scatterCards(c, {
    seed: c.seed * 43 + 9,
    regions: [REGION.head],
    density: 90 * (c.low ? 0.5 : 1) * 100,
    mask: (p) => {
      const t = along(p);
      if (t < -0.02 || t > 1 || p[2] < 1.15) return 0;
      const half = 0.042 * (1 - 0.45 * t);
      return (1 - smoothstep(half * 0.6, half, Math.abs(p[1] - mid(t)))) * (1 - smoothstep(0.88, 1, t)) * smoothstep(-0.02, 0.06, t);
    },
    strand({ root, N, bp, r }) {
      const t = along(bp), sx = Math.sign(root[0] || 1);
      // Up at the inner end, out along the brow elsewhere.
      const want: V = norm([sx * (0.3 + 0.9 * smoothstep(0.05, 0.3, t)), 1 - 0.75 * smoothstep(0.05, 0.3, t), 0]);
      const D = norm(add(sub(want, mul(N, dot(want, N))), mul(cross(N, want), (r() - 0.5) * 0.5)));
      const L = (0.06 + 0.07 * r()) * (1 - 0.3 * t), lift = 0.45 + 0.45 * r();
      const S = norm(add(mul(D, Math.cos(lift)), mul(N, Math.sin(lift))));
      const W = mul(norm(cross(N, S)), (0.018 * (0.7 + 0.6 * r())) / 2);
      const base0 = add(root, mul(N, -0.003));
      return { segs: 2, W, point: (s) => add(add(base0, mul(S, L * s)), mul(N, -L * 0.3 * s * s)), taper: (s) => 1 - 0.5 * s };
    },
  });
}

/**
 * Buzz cut: very short hair cards (5–9 mm) over the painted scalp. They stand up and curl a
 * little, so the hairline and the head's outline get soft fuzz instead of a flat painted edge.
 * About 8k triangles at medium detail; none at low detail (game LOD), where the painted scalp is enough.
 */
export function buzzCards(c: HeadCtx, cut: Cut = NATURAL): PolyMesh | undefined {
  if (c.low) return undefined;
  const back: V = [0, -0.35, -1];
  return scatterCards(c, {
    seed: c.seed * 53 + 11,
    regions: [REGION.head],
    density: 9 * 100,
    mask: (p) => scalpMask(p, cut.line) * (cut.sides === 'full' ? 1 : Math.max(0, sidesKeep(p, cut.sides) - 0.3) / 0.7),
    // Thinner toward the hairline.
    keep: (m) => m * m,
    strand({ root, N, m, r }) {
      let D = sub(back, mul(N, dot(back, N)));
      D = Math.hypot(...D) < 0.2 ? norm(cross(N, [1, 0, 0])) : norm(D);
      D = norm(add(D, mul(cross(N, D), (r() - 0.5) * 1.6)));
      const lift = 0.3 + 0.4 * r();
      const S = norm(add(mul(D, Math.cos(lift)), mul(N, Math.sin(lift))));
      const L = (0.045 + 0.035 * r()) * (0.6 + 0.4 * m);
      const W = mul(norm(cross(N, S)), (0.016 + 0.008 * r()) / 2);
      const curl = (r() - 0.5) * 2;
      const base0 = add(root, mul(N, -0.003));
      return {
        segs: 1, W,
        // Curls back toward the scalp along the way.
        point: (s) => add(add(base0, mul(S, L * s)), add(mul(N, -L * 0.35 * s * s), mul(W, curl * s * 3))),
        taper: (s) => 1 - 0.4 * s,
      };
    },
  });
}

/**
 * Crop with taper: textured hair about 3 cm long on top, brushed forward into a short fringe, in loose clumps; down
 * the sides and back it shortens with the cut's sides (a taper unless chosen otherwise). Cards rise off the scalp and lie forward, so the top
 * has some volume. None at low detail (game LOD), where the painted scalp is enough.
 */
export function cropCards(c: HeadCtx, cut: Cut): PolyMesh | undefined {
  if (c.low) return undefined;
  return scatterCards(c, {
    seed: c.seed * 61 + 7,
    regions: [REGION.head],
    density: 12 * 100,
    // Thinning out down the taper, the last few hairs short, where the painted scalp takes over.
    mask: (p) => scalpMask(p, cut.line) * smoothstep(0.25, 0.9, sidesKeep(p, cut.sides)),
    keep: (m) => m * m,
    strand({ root, N, bp, m, r }) {
      // Forward over the top, down and back on the sides; clumps (low-frequency noise) turn together.
      const side = smoothstep(0.85, 1.4, Math.atan2(Math.abs(bp[0]), bp[2] - 0.45));
      const want: V = norm(add(mul([Math.sign(bp[0]) * 0.15, -0.1, 1], 1 - side), mul([Math.sign(bp[0]) * 0.2, -1, -0.5], side)));
      let D = sub(want, mul(N, dot(want, N)));
      D = Math.hypot(...D) < 0.2 ? norm(cross(N, [1, 0, 0])) : norm(D);
      const clump = (noise3(bp[0] * 4, bp[1] * 4, bp[2] * 4) - 0.5) * 1.6;
      D = norm(add(D, mul(cross(N, D), clump + (r() - 0.5) * 0.5)));
      const lift = (0.35 + 0.3 * r()) * (0.4 + 0.6 * m);
      const S = norm(add(mul(D, Math.cos(lift)), mul(N, Math.sin(lift))));
      // Longest at the front (the fringe), a little shorter toward the crown.
      const front = smoothstep(0.6, 1.3, bp[2]);
      const L = (0.2 + 0.06 * front + 0.07 * r()) * m ** 1.5;
      const W = mul(norm(cross(N, S)), (0.012 + 0.008 * r()) / 2);
      const base0 = add(root, mul(N, -0.004));
      return {
        segs: 2, W,
        // Rises off the scalp, then bends down to lie along it.
        point: (s) => add(add(base0, mul(S, L * s)), mul(N, -L * 0.55 * s * s)),
        taper: (s) => 1 - 0.55 * s,
      };
    },
  });
}

/**
 * 360 waves: very short hair brushed flat along the ripples (round the crown), over the painted ripple pattern; it
 * shortens on the sides and back like the crop. None at low detail.
 */
export function waveCards(c: HeadCtx, cut: Cut): PolyMesh | undefined {
  if (c.low) return undefined;
  return scatterCards(c, {
    seed: c.seed * 67 + 3,
    regions: [REGION.head],
    density: 8 * 100,
    mask: (p) => scalpMask(p, cut.line) * Math.max(0, sidesKeep(p, cut.sides) - 0.3) / 0.7,
    keep: (m) => m * m,
    strand({ root, N, bp, m, r }) {
      // Along the ripple: round the crown, turning outward a little as the waves do.
      const out = sub(bp, CROWN), around = cross([0, 1, 0.3], out);
      let D = add(norm(around), mul(norm(out), 0.45));
      D = sub(D, mul(N, dot(D, N)));
      D = Math.hypot(...D) < 0.2 ? norm(cross(N, [1, 0, 0])) : norm(D);
      D = norm(add(D, mul(cross(N, D), (r() - 0.5) * 0.4)));
      const S = norm(add(mul(D, Math.cos(0.18)), mul(N, Math.sin(0.18))));
      const L = (0.04 + 0.025 * r()) * (0.5 + 0.5 * m);
      const W = mul(norm(cross(N, S)), (0.014 + 0.006 * r()) / 2);
      const base0 = add(root, mul(N, -0.002));
      return { segs: 1, W, point: (s) => add(add(base0, mul(S, L * s)), mul(N, -L * 0.25 * s * s)), taper: (s) => 1 - 0.4 * s };
    },
  });
}
