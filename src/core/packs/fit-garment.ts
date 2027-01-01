/**
 * Fits a garment made on one of Ara's bodies to the base mesh, the way MakeHuman fits its own clothes: each point of
 * the garment follows a triangle of the tights helper (a smooth suit over the skin) by three weights plus an offset,
 * so it takes the shape of any body Ara builds. The skin the garment covers is listed for hiding.
 *
 * The garment comes in metres, worn by the reference body standing as Ara exports it (feet on the floor at y = 0,
 * facing +z): the default character, or its female form (`body: 'female'`). Run in Node by `ara3d pack build`.
 */
import type { AssetLibrary, ProxyMeta } from '../assets';
import { REGION } from '../garments/body';
import { archFeet } from '../garments/heels';
import { applyTargets, targetWeights } from '../morph';
import { encodePack, type TypedArray } from '../pack';
import { DEFAULT_PARAMS } from '../params';
import type { GarmentSlot } from './format';

export interface GarmentMesh {
  /** xyz per point, in metres. */
  positions: Float32Array;
  /** Points per face (3 or 4), and the faces' points. */
  faceSizes: Uint8Array;
  faceVerts: Uint32Array;
  /** uv pairs, and the uv of each face corner (in faceVerts order). */
  uvs: Float32Array;
  faceUVs: Uint32Array;
}

export interface FitOptions {
  /** The body the garment was made on. */
  body?: 'male' | 'female';
  /** Trousers or shorts: two leg tubes, never treated as a skirt, and the crotch follows the groin. */
  legs?: boolean;
  /**
   * Where it is worn (default `outfit`): cloth (an outfit, a top, a bottom, an outer layer, a dress) follows the tights
   * as above; shoes (`feet`) the feet and shins; glasses the skin of the head and a hat the skull above the ears; a
   * belt the waist and hips; a bag worn on the body the trunk. Only cloth and shoes hide the skin under them. A bag
   * carried in the hand isn't fitted (see heldGarment).
   */
  slot?: GarmentSlot;
  /** Shoes with a heel (metres): made on the body with its feet arched to stand on it (see referenceBodyObj). */
  heel?: number;
  /** Wristwear that doesn't bend (a bangle, a cuff): all of it follows the skin where it rests on the wrist. */
  rigid?: boolean;
}

/** Slots whose garments are cloth, settled on the body as sewn pieces are. */
const CLOTH: readonly GarmentSlot[] = ['outfit', 'top', 'bottom', 'outer', 'dress'];

export interface FittedGarment {
  meta: Omit<ProxyMeta, 'id' | 'material'>;
  arrays: Record<string, TypedArray>;
  /** Body points the garment hides. */
  hidden: number;
  /** The furthest any point sits from the body, in centimetres. */
  reach: number;
}

type Vec = [number, number, number];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Closest point on triangle abc to p, as barycentric weights (Ericson). */
function closest(p: Vec, a: Vec, b: Vec, c: Vec): Vec {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
  const d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return [1, 0, 0];
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return [0, 1, 0];
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [1 - v, v, 0]; }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return [0, 0, 1];
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [1 - w, 0, w]; }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return [0, 1 - w, w]; }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
  return [1 - v - w, v, w];
}

/** Points in cells of a uniform grid, for nearby-point searches. */
class Cells {
  private map = new Map<string, number[]>();
  constructor(private size: number) {}
  private key(x: number, y: number, z: number) { return `${Math.floor(x / this.size)},${Math.floor(y / this.size)},${Math.floor(z / this.size)}`; }
  add(i: number, x: number, y: number, z: number) { const k = this.key(x, y, z), l = this.map.get(k); if (l) l.push(i); else this.map.set(k, [i]); }
  /** Calls fn for every point in the cells within `r` cells of p. */
  near(x: number, y: number, z: number, r: number, fn: (i: number) => void) {
    const cx = Math.floor(x / this.size), cy = Math.floor(y / this.size), cz = Math.floor(z / this.size);
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) for (const i of this.map.get(`${cx + a},${cy + b},${cz + c}`) ?? []) fn(i);
  }
}

// Body parts, coarsely: what a garment point may follow.
const ARM = 1, LEG = 2, FOOT = 3, TORSO = 4, NECK = 5, HEAD = 6;
const coarse = (r: number) => r === REGION.upperarm || r === REGION.lowerarm || r === REGION.hand ? ARM
  : r === REGION.upperleg || r === REGION.lowerleg ? LEG : r === REGION.foot ? FOOT
  : r === REGION.torso || r === REGION.hips ? TORSO : r === REGION.neck ? NECK : HEAD;

/** The convex hull of points in a plane, anticlockwise. */
function hull2(pts: [number, number][]): [number, number][] {
  pts = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: [number, number][] = [], hi: [number, number][] = [];
  for (const p of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.reverse()) { while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
const insideHull = (h: [number, number][], x: number, z: number) => h.length > 2 && h.every((a, i) => {
  const b = h[(i + 1) % h.length];
  return (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0;
});

/** Which connected piece of cloth each point belongs to. */
export function pieces(n: number, faceSizes: Uint8Array, faceVerts: Uint32Array): Uint32Array {
  const up = Uint32Array.from({ length: n }, (_, i) => i);
  const root = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]];return i; };
  for (let f = 0, c = 0; f < faceSizes.length; c += faceSizes[f], f++) for (let k = 1; k < faceSizes[f]; k++) up[root(faceVerts[c + k])] = root(faceVerts[c]);
  for (let i = 0; i < n; i++) up[i] = root(i);
  return up;
}

/** MakeHuman's scale references (as its own clothes use them): hip width, torso height and depth. */
const SCALE_REFS: [number, number, 0 | 1 | 2][] = [[5399, 11998, 0], [791, 881, 1], [962, 5320, 2]];

/**
 * How shoes follow the feet: every point of a shoe follows the same three points of its foot's skin (the back of the
 * heel, the tip of the toes and the top of the instep), so the whole shoe stretches as one piece to the foot's length and height,
 * and its width keeps the foot's width (see the scale points). Following the skin nearest each point, points a little
 * apart follow the sole, the sides or the toes, and on a foot of another shape the shoe crumples. Also the points that
 * measure a foot (its width across the ball, its height and its length) for scaling.
 */
function footFrame(V: ArrayLike<number>, foot: number[]) {
  const at = (v: number): Vec => [V[v * 3], V[v * 3 + 1], V[v * 3 + 2]];
  const sides = [1, -1].map((s) => {
    const vs = foot.filter((v) => V[v * 3] * s > 0);
    const z = (v: number) => V[v * 3 + 2];
    const heel = vs.reduce((m, v) => (z(v) < z(m) ? v : m)), toe = vs.reduce((m, v) => (z(v) > z(m) ? v : m));
    const z0 = z(heel), L = z(toe) - z0;
    const mid = vs.filter((v) => z(v) > z0 + 0.45 * L && z(v) < z0 + 0.6 * L);
    const instep = mid.reduce((m, v) => (V[v * 3 + 1] > V[m * 3 + 1] ? v : m));
    // The shoe pivots on the back of the heel at the ground (up to 7 mm up), not at its fullest point higher up: a
    // woman's heel is rounder and fuller low down than a man's and her instep lower, and held at the top the shoe's
    // heel cup would sit inside her heel and its sole above the bottom of it.
    const y0 = Math.min(...vs.map((v) => V[v * 3 + 1]));
    const lowBack = vs.filter((v) => V[v * 3 + 1] > y0 + 0.02 && V[v * 3 + 1] < y0 + 0.07 && z(v) < z0 + 0.15 * L);
    const back = lowBack.length ? lowBack.reduce((m, v) => (z(v) < z(m) ? v : m)) : heel;
    return { vs, heel, toe, z0, L, frame: [back, toe, instep] as [number, number, number] };
  });
  /** The weights of p's foot frame at the point of its plane nearest p (they may lie outside 0 to 1). */
  const bind = (p: Vec) => {
    const f = sides[p[0] >= 0 ? 0 : 1], [a, b, c] = f.frame.map(at);
    const e1 = sub(b, a), e2 = sub(c, a), ap = sub(p, a);
    const d11 = dot(e1, e1), d12 = dot(e1, e2), d22 = dot(e2, e2), d1 = dot(ap, e1), d2 = dot(ap, e2), den = d11 * d22 - d12 * d12;
    const v = (d22 * d1 - d12 * d2) / den, w = (d11 * d2 - d12 * d1) / den;
    return { v: f.frame, w: [1 - v - w, v, w] as Vec };
  };
  const l = sides[0], z = (v: number) => V[v * 3 + 2];
  const ball = l.vs.filter((v) => z(v) > l.z0 + 0.62 * l.L && z(v) < l.z0 + 0.78 * l.L);
  const wide = ball.reduce((m, v) => (V[v * 3] > V[m * 3] ? v : m)), narrow = ball.reduce((m, v) => (V[v * 3] < V[m * 3] ? v : m));
  const low = l.vs.reduce((m, v) => (V[v * 3 + 1] < V[m * 3 + 1] ? v : m)), high = l.vs.reduce((m, v) => (V[v * 3 + 1] > V[m * 3 + 1] ? v : m));
  const refs: [number, number, 0 | 1 | 2][] = [[narrow, wide, 0], [low, high, 1], [l.heel, l.toe, 2]];
  return { bind, refs };
}

/** The reference body in decimetres (Ara's unit) and the height of its feet; `heel`, its feet arched to stand on one. */
export function referenceBody(lib: AssetLibrary, body: 'male' | 'female' = 'male', heel?: number) {
  const sliders = new Map(lib.catalog.sliders.flatMap((g) => g.sliders.map((s) => [s.id, s] as const)));
  const V = applyTargets(lib, targetWeights({ ...DEFAULT_PARAMS, gender: body === 'female' ? 0 : 1 }, sliders));
  if (heel) archFeet(V, lib.base.arrays.regions as Uint8Array, lib.base.meta.joints, heel);
  const faces = lib.base.arrays.faceVerts as Uint32Array;
  let floor = Infinity;
  for (let i = 0; i < faces.length; i++) floor = Math.min(floor, V[faces[i] * 3 + 1]);
  return { V, floor };
}

/**
 * The body garments are made on, as OBJ text: metres, feet on the floor at y = 0, facing +z, with its UVs. `heel`
 * (metres): its feet arched to stand on a heel that high, its toes on the floor, for shoes with that heel.
 */
export function referenceBodyObj(lib: AssetLibrary, body: 'male' | 'female' = 'male', heel?: number): string {
  const { V, floor } = referenceBody(lib, body, heel), faces = lib.base.arrays.faceVerts as Uint32Array, fuv = lib.base.arrays.faceUVs as Uint32Array, uvs = lib.base.arrays.uvs as Float32Array;
  const used = new Map<number, number>(), lines = [`# Ara's ${body} body: make garments on it for ara3d pack build (metres, feet at y = 0, facing +z)`, 'o body'];
  for (let i = 0; i < faces.length; i++) if (!used.has(faces[i])) { used.set(faces[i], used.size + 1);const v = faces[i];lines.push(`v ${(V[v * 3] / 10).toFixed(5)} ${((V[v * 3 + 1] - floor) / 10).toFixed(5)} ${(V[v * 3 + 2] / 10).toFixed(5)}`); }
  for (let i = 0; i < uvs.length; i += 2) lines.push(`vt ${uvs[i].toFixed(5)} ${uvs[i + 1].toFixed(5)}`);
  for (let f = 0; f < faces.length; f += 4) lines.push(`f ${[0, 1, 2, 3].map((k) => `${used.get(faces[f + k])}/${fuv[f + k] + 1}`).join(' ')}`);
  return lines.join('\n') + '\n';
}

/** Fits `mesh` to the base mesh: the proxy meta and arrays of an outfit. */
export function fitGarment(lib: AssetLibrary, mesh: GarmentMesh, options: FitOptions = {}): FittedGarment {
  const tq = lib.base.arrays.tights as Uint16Array | undefined;
  if (!tq?.length) throw Error('These assets are too old to fit garments (base.pack has no tights helper). Update Ara.');
  const regions = lib.base.arrays.regions as Uint8Array, bodyFaces = lib.base.arrays.faceVerts as Uint32Array;
  const { V, floor } = referenceBody(lib, options.body, options.slot === 'feet' ? options.heel : undefined);
  const vtx = (i: number): Vec => [V[i * 3], V[i * 3 + 1], V[i * 3 + 2]];

  const n = mesh.positions.length / 3;
  if (!n || n > 120_000) throw Error(`A garment has 1 to 120,000 points (this one has ${n}).`);
  const P = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) { P[i * 3] = mesh.positions[i * 3] * 10; P[i * 3 + 1] = mesh.positions[i * 3 + 1] * 10 + floor; P[i * 3 + 2] = mesh.positions[i * 3 + 2] * 10; }
  const at = (i: number): Vec => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];

  // Body points by part, for the parts nearest each tights point and each garment point.
  const skin = new Cells(0.3);
  const onBody = new Uint8Array(V.length / 3);
  for (let i = 0; i < bodyFaces.length; i++) onBody[bodyFaces[i]] = 1;
  for (let v = 0; v < onBody.length; v++) if (onBody[v] && regions[v] !== 255) skin.add(v, V[v * 3], V[v * 3 + 1], V[v * 3 + 2]);
  const partNear = (p: Vec) => {
    let best = -1, bd = Infinity;
    for (let r = 1; best < 0 && r < 12; r++) skin.near(p[0], p[1], p[2], r, (v) => { const d = Math.hypot(V[v * 3] - p[0], V[v * 3 + 1] - p[1], V[v * 3 + 2] - p[2]); if (d < bd) { bd = d; best = v; } });
    return best < 0 ? HEAD : coarse(regions[best]);
  };

  // The tights' triangles, each with its body part. A hat, glasses or earrings follow the head's own skin (the tights
  // stop at the neck).
  const slot = options.slot ?? 'outfit', onHead = slot === 'hat' || slot === 'glasses' || slot === 'ears';
  const headQuads: number[] = [];
  if (onHead) for (let f = 0; f < bodyFaces.length; f += 4) if ([0, 1, 2, 3].every((k) => regions[bodyFaces[f + k]] === REGION.head)) for (let k = 0; k < 4; k++) headQuads.push(bodyFaces[f + k]);
  const quads: ArrayLike<number> = onHead ? headQuads : tq;
  const tris: [number, number, number][] = [];
  for (let q = 0; q < quads.length; q += 4) tris.push([quads[q], quads[q + 1], quads[q + 2]], [quads[q], quads[q + 2], quads[q + 3]]);
  const triPart = tris.map((t) => { const c = t.map(vtx); return partNear([(c[0][0] + c[1][0] + c[2][0]) / 3, (c[0][1] + c[1][1] + c[2][1]) / 3, (c[0][2] + c[1][2] + c[2][2]) / 3]); });
  const triGrid = new Map<string, number[]>(), CELL = 0.5;
  tris.forEach((t, i) => {
    const ps = t.map(vtx);
    const lo = [0, 1, 2].map((d) => Math.floor(Math.min(...ps.map((p) => p[d])) / CELL)), hi = [0, 1, 2].map((d) => Math.floor(Math.max(...ps.map((p) => p[d])) / CELL));
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
      const k = `${x},${y},${z}`, l = triGrid.get(k);
      if (l) l.push(i); else triGrid.set(k, [i]);
    }
  });
  const nearestTri = (p: Vec, ok: (t: number) => boolean) => {
    let best = { t: -1, w: [1, 0, 0] as Vec, d: Infinity };
    const c = p.map((x) => Math.floor(x / CELL));
    for (let r = 0; r < 12; r++) {
      for (let x = c[0] - r; x <= c[0] + r; x++) for (let y = c[1] - r; y <= c[1] + r; y++) for (let z = c[2] - r; z <= c[2] + r; z++) {
        if (Math.max(Math.abs(x - c[0]), Math.abs(y - c[1]), Math.abs(z - c[2])) !== r) continue;
        for (const t of triGrid.get(`${x},${y},${z}`) ?? []) {
          if (!ok(t)) continue;
          const [a, b, cc] = tris[t].map(vtx), w = closest(p, a, b, cc);
          const q: Vec = [0, 1, 2].map((d) => w[0] * a[d] + w[1] * b[d] + w[2] * cc[d]) as Vec, dd = dot(sub(p, q), sub(p, q));
          if (dd < best.d) best = { t, w, d: dd };
        }
      }
      if (best.t >= 0 && Math.sqrt(best.d) < (r - 0.5) * CELL) break;
    }
    if (best.t < 0) best = nearestTri(p, () => true);
    return best;
  };

  // What each point may follow. Each separate piece of cloth (a tee, a pair of jeans) is legwear when much of it lies on
  // the legs: legwear follows the legs and hips, all of it, so the waistband moves as one. The rest follows the torso,
  // neck and arms, a sleeve the arm or the torso, so a tee's hem stays on the hips as the legs stride under it.
  // Legwear never follows the bottom of the legs (the feet change shape far more than the shins between bodies, and
  // hide in shoes): hems follow the ankle.
  const piece = pieces(n, mesh.faceSizes, mesh.faceVerts), part = new Uint8Array(n), onLegs = new Map<number, number>(), size = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    part[i] = partNear(at(i));
    size.set(piece[i], (size.get(piece[i]) ?? 0) + 1);
    if (part[i] === LEG || part[i] === FOOT) onLegs.set(piece[i], (onLegs.get(piece[i]) ?? 0) + 1);
  }
  const legwear = (i: number) => (onLegs.get(piece[i]) ?? 0) > 0.3 * size.get(piece[i])!;
  const ANKLE = floor + 0.93, low = tris.map((t) => t.every((v) => V[v * 3 + 1] < ANKLE));
  const allow: ((t: number) => boolean)[] = [];
  // A hat follows the skull above the ears, not the ears: a brim or band passing near an ear would otherwise take the
  // shape of that ear, which differs far more between bodies than the skull does, and ripple.
  let headTop = -Infinity;
  for (const t of tris) for (const v of t) headTop = Math.max(headTop, V[v * 3 + 1]);
  const skullTri = tris.map((t) => (V[t[0] * 3 + 1] + V[t[1] * 3 + 1] + V[t[2] * 3 + 1]) / 3 > headTop - 0.75);
  const only = slot === 'feet' ? (t: number) => triPart[t] === FOOT || triPart[t] === LEG
    : slot === 'hat' ? (t: number) => skullTri[t]
    : onHead ? () => true
    : slot === 'belt' ? (t: number) => triPart[t] === TORSO
    : slot === 'neck' ? (t: number) => triPart[t] === TORSO || triPart[t] === NECK
    : slot === 'pocket' ? (t: number) => triPart[t] === TORSO
    : slot === 'necklace' ? (t: number) => triPart[t] === TORSO || triPart[t] === NECK
    : slot === 'bag' ? (t: number) => triPart[t] === TORSO || triPart[t] === NECK || triPart[t] === ARM
    : undefined;
  for (let i = 0; i < n; i++) {
    allow.push(only ?? (legwear(i) ? (t) => ((triPart[t] === LEG || triPart[t] === FOOT) && !low[t]) || triPart[t] === TORSO
      : part[i] === ARM ? (t) => triPart[t] === ARM || triPart[t] === TORSO
      : (t) => triPart[t] === TORSO || triPart[t] === NECK || triPart[t] === ARM));
  }
  // Cloth spanning between the thighs follows the groin, which moves with the pelvis as the body's own crotch does:
  // bound to either thigh, it would stretch into a fin as the legs part.
  if (options.legs && CLOTH.includes(slot)) {
    let cy = Infinity, cz = 0;
    for (let i = 0; i < n; i++) if (Math.abs(P[i * 3]) < 0.1 && P[i * 3 + 1] < cy && P[i * 3 + 1] > floor + 4) { cy = P[i * 3 + 1]; cz = P[i * 3 + 2]; }
    if (Number.isFinite(cy)) {
      const mid = tris.map((t) => { const c = t.map(vtx), x = (c[0][0] + c[1][0] + c[2][0]) / 3, y = (c[0][1] + c[1][1] + c[2][1]) / 3; return Math.abs(x) < 0.4 && y > cy - 0.5 && y < cy + 1.5; });
      for (let i = 0; i < n; i++) if (Math.hypot(P[i * 3], P[i * 3 + 1] - cy, P[i * 3 + 2] - cz) < 0.6) allow[i] = (t) => mid[t];
    }
  }

  // Layers lying together (a turned hem's lip and facing, a band) follow the same spot on the body: each point binds
  // from the middle of the cloth within 1.2 cm of it, so the layers keep their order as the body changes.
  const LR = 0.12, cloth = new Cells(LR);
  for (let i = 0; i < n; i++) cloth.add(i, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  const refs = new Uint32Array(n * 3), weights = new Float32Array(n * 3), offsets = new Float32Array(n * 3);
  const feet = slot === 'feet' ? footFrame(V, [...onBody.keys()].filter((v) => onBody[v] && regions[v] !== 255 && coarse(regions[v]) === FOOT)) : undefined;
  let reach = 0;
  // A boot's shaft (a shoe reaching 14 cm up the leg): its points above 8.5 cm follow the shin as cloth does, so the
  // shaft bends with the ankle instead of standing rigid on the foot (where the shin would come through it). On a heel
  // both are measured from the heel up: a pump's heel cup stands that much higher without being a shaft.
  let top = -Infinity;
  if (feet) for (let i = 0; i < n; i++) top = Math.max(top, P[i * 3 + 1]);
  const lift = slot === 'feet' ? (options.heel ?? 0) * 10 : 0;
  const shaft = feet && top > floor + lift + 1.4 ? floor + lift + 0.85 : Infinity;
  // Earrings keep their shape: each ear's piece follows one spot, the lobe's skin by its highest point, so a drop hangs
  // straight whatever the jaw and neck below it do between bodies.
  const earTop = new Map<number, Vec>();
  if (slot === 'ears') for (let i = 0; i < n; i++) { const s = Math.sign(P[i * 3]), q = earTop.get(s); if (!q || P[i * 3 + 1] > q[1]) earTop.set(s, at(i)); }
  // A bow tie (a neck piece under 10 cm tall) keeps its shape too: all of it follows the throat under its middle. Each
  // point following the skin nearest it, the points of its wings would go each their own way between bodies, and
  // its edges come out notched.
  let bowAt: Vec | undefined;
  if (slot === 'neck' && n) {
    let y0 = Infinity, y1 = -Infinity; const C: Vec = [0, 0, 0];
    for (let i = 0; i < n; i++) { y0 = Math.min(y0, P[i * 3 + 1]); y1 = Math.max(y1, P[i * 3 + 1]); for (let d = 0; d < 3; d++) C[d] += P[i * 3 + d] / n; }
    if (y1 - y0 < 1) bowAt = C;
  }
  // A necklace's small pieces keep their shape: each one under 6 cm across (a link, a bead, a stone in its setting, a
  // pendant) follows the skin under its middle, all of it, so its links stay round and a pendant flat on every body. A
  // larger piece (a collar) follows the skin under each point, as cloth does, and keeps its points as made (see rest
  // below), from which it moves evenly on other bodies.
  let pieceAt: Map<number, Vec> | undefined;
  if (slot === 'necklace' && n) {
    const box = new Map<number, number[]>();
    for (let i = 0; i < n; i++) {
      const b = box.get(piece[i]) ?? box.set(piece[i], [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity, 0, 0, 0]).get(piece[i])!;
      for (let d = 0; d < 3; d++) { b[d] = Math.min(b[d], P[i * 3 + d]); b[d + 3] = Math.max(b[d + 3], P[i * 3 + d]); b[d + 6] += P[i * 3 + d] / size.get(piece[i])!; }
    }
    pieceAt = new Map();
    for (const [k, b] of box) if (Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) < 0.6) pieceAt.set(k, [b[6], b[7], b[8]]);
  }
  // A watch's head keeps its shape too: the points round the one standing furthest off the wrist (the case, its lugs and
  // crown, and the strap as it leaves them) all follow the skin under that point, and further out each point eases
  // over a centimetre and a half to the skin under itself, so the strap stays joined to the lugs on every body.
  // Chains and bead bracelets follow the same rule; a bangle or a cuff (`rigid`) follows the skin where it rests, all of it.
  let wristTo: ((i: number, own: Vec) => Vec) | undefined, wristAllow: ((t: number) => boolean) | undefined;
  if (slot === 'wrist' && n) {
    const off = Float64Array.from({ length: n }, (_, i) => Math.sqrt(nearestTri(at(i), allow[i]).d));
    let top = 0;
    for (let i = 1; i < n; i++) if (off[i] > off[top]) top = i;
    wristAllow = allow[top];
    // the middle of what stands highest (a watch's case top), not one point at its edge; for a piece that doesn't bend,
    // the middle of where it rests on the skin
    let low = 0;
    for (let i = 1; i < n; i++) if (off[i] < off[low]) low = i;
    const T: Vec = [0, 0, 0]; let c = 0;
    const near = (i: number, j: number) => Math.hypot(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]) < 0.5;
    for (let i = 0; i < n; i++) if (options.rigid ? off[i] <= off[low] + 0.01 && near(i, low) : off[i] >= 0.85 * off[top] && near(i, top)) { for (let d = 0; d < 3; d++) T[d] += P[i * 3 + d]; c++; }
    for (let d = 0; d < 3; d++) T[d] /= c;
    const dist = (i: number) => Math.hypot(P[i * 3] - T[0], P[i * 3 + 1] - T[1], P[i * 3 + 2] - T[2]);
    let r0 = 0;
    for (let i = 0; i < n; i++) if (off[i] >= 0.6 * off[top] && dist(i) < 0.3) r0 = Math.max(r0, dist(i));
    r0 = Math.min(r0 + 0.05, 0.3);
    const r1 = r0 + 0.15;
    wristTo = options.rigid ? () => T : (i, own) => {
      const x = Math.min(Math.max((dist(i) - r0) / (r1 - r0), 0), 1), a = x * x * (3 - 2 * x);
      return [T[0] + (own[0] - T[0]) * a, T[1] + (own[1] - T[1]) * a, T[2] + (own[2] - T[2]) * a];
    };
  }
  // A hat's points standing more than 1.5 cm off the skull (a brim, a visor) follow the skull where they would rest if
  // drawn in towards the head's middle until 1.5 cm off it: the skin nearest a point far out jumps between spots on the
  // head from one point to the next, and on a head shaped unlike this one a brim would ripple there.
  let hatTo: ((p: Vec) => Vec) | undefined;
  if (slot === 'hat' && n) {
    const H: Vec = [0, headTop - 0.9, 0];
    let c = 0;
    tris.forEach((t, k) => { if (skullTri[k]) for (const v of t) { H[0] += V[v * 3]; H[2] += V[v * 3 + 2]; c++; } });
    H[0] /= c; H[2] /= c;
    hatTo = (p) => {
      const d = Math.sqrt(nearestTri(p, allow[0]).d) - 0.15, r = Math.hypot(p[0] - H[0], p[1] - H[1], p[2] - H[2]);
      if (d <= 0 || r < 1e-6) return p;
      const s = Math.max(0, r - d) / r;
      return [H[0] + (p[0] - H[0]) * s, H[1] + (p[1] - H[1]) * s, H[2] + (p[2] - H[2]) * s];
    };
  }
  for (let i = 0; i < n; i++) {
    const p = at(i);
    // A shoe follows its foot's frame (see footFrame).
    const hit = p[1] < shaft ? feet?.bind(p) : undefined;
    if (p[1] >= shaft) allow[i] = (t) => triPart[t] === LEG;
    if (hit) {
      const [a, bb, cc] = hit.v.map(vtx);
      for (let k = 0; k < 3; k++) { refs[i * 3 + k] = hit.v[k]; weights[i * 3 + k] = hit.w[k]; }
      for (let d = 0; d < 3; d++) offsets[i * 3 + d] = p[d] - (hit.w[0] * a[d] + hit.w[1] * bb[d] + hit.w[2] * cc[d]);
      reach = Math.max(reach, Math.sqrt(nearestTri(p, allow[i]).d));
      continue;
    }
    let sx = 0, sy = 0, sz = 0, c = 0;
    cloth.near(p[0], p[1], p[2], 1, (j) => {
      if (Math.hypot(P[j * 3] - p[0], P[j * 3 + 1] - p[1], P[j * 3 + 2] - p[2]) > LR) return;
      sx += P[j * 3]; sy += P[j * 3 + 1]; sz += P[j * 3 + 2]; c++;
    });
    const own: Vec = c ? [sx / c, sy / c, sz / c] : p;
    const b = nearestTri(bowAt ?? earTop.get(Math.sign(p[0])) ?? pieceAt?.get(piece[i]) ?? (wristTo ? wristTo(i, own) : hatTo ? hatTo(own) : own), wristAllow ?? allow[i]);
    const t = tris[b.t], [a, bb, cc] = t.map(vtx);
    for (let k = 0; k < 3; k++) { refs[i * 3 + k] = t[k]; weights[i * 3 + k] = b.w[k]; }
    for (let d = 0; d < 3; d++) offsets[i * 3 + d] = p[d] - (b.w[0] * a[d] + b.w[1] * bb[d] + b.w[2] * cc[d]);
    reach = Math.max(reach, Math.hypot(offsets[i * 3], offsets[i * 3 + 1], offsets[i * 3 + 2]));
  }

  // Hidden skin: body points the garment covers, away from its open edges. A point is covered when it lies inside the
  // cloth nearest it, or when cloth lies in front of it along its normal, as under a roomy sleeve at the armpit, where
  // the nearest cloth can be several centimetres off. Skin near an opening with the cloth standing well off it stays,
  // as does skin round the base of the neck the cloth doesn't touch (a collar, a lowered hood): there the gap is seen
  // into, and it would show the hole.
  const edges = new Map<string, number>();
  for (let f = 0, c = 0; f < mesh.faceSizes.length; c += mesh.faceSizes[f], f++) for (let k = 0; k < mesh.faceSizes[f]; k++) {
    const a = mesh.faceVerts[c + k], b = mesh.faceVerts[c + ((k + 1) % mesh.faceSizes[f])], e = a < b ? `${a},${b}` : `${b},${a}`;
    edges.set(e, (edges.get(e) ?? 0) + 1);
  }
  const open = new Uint8Array(n);
  for (const [e, c] of edges) if (c === 1) for (const v of e.split(',')) open[+v] = 1;
  // A shoe's edges in its sole (the upper's, stitched in) are no openings: the skin over them is covered.
  if (slot === 'feet') for (let i = 0; i < n; i++) if (P[i * 3 + 1] < floor + 0.4) open[i] = 0;
  const N = new Float64Array(n * 3);
  for (let f = 0, c = 0; f < mesh.faceSizes.length; c += mesh.faceSizes[f], f++) {
    const s = mesh.faceSizes[f], a = at(mesh.faceVerts[c]);
    for (let k = 1; k + 1 < s; k++) {
      const u = sub(at(mesh.faceVerts[c + k]), a), w = sub(at(mesh.faceVerts[c + k + 1]), a);
      const nn: Vec = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      for (let q = 0; q < s; q++) for (let d = 0; d < 3; d++) N[mesh.faceVerts[c + q] * 3 + d] += nn[d];
    }
  }
  // The skin's normals, and the height of the base of the neck.
  const SN = new Float64Array(V.length);
  let neckBase = Infinity;
  for (let f = 0; f < bodyFaces.length; f += 4) {
    const q = [bodyFaces[f], bodyFaces[f + 1], bodyFaces[f + 2], bodyFaces[f + 3]], a = vtx(q[0]);
    for (const [j, k] of [[1, 2], [2, 3]]) {
      const u = sub(vtx(q[j]), a), w = sub(vtx(q[k]), a);
      const nn: Vec = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      for (const v of q) for (let d = 0; d < 3; d++) SN[v * 3 + d] += nn[d];
    }
  }
  for (let v = 0; v < onBody.length; v++) if (onBody[v] && regions[v] !== 255 && coarse(regions[v]) === NECK) neckBase = Math.min(neckBase, V[v * 3 + 1]);
  const NEAR = 0.5, FAR = 1, CLEAR = 0.2, SNUG = 0.12, OPEN = 0.3, DEEP = 0.8, COLLAR = neckBase - 0.5;
  const coarseCloth = new Cells(0.3);
  for (let i = 0; i < n; i++) coarseCloth.add(i, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  const hidden: number[] = [], deep = new Set<number>();
  // A shoe hides only skin 1.5 cm or more below its own top there (seen from above, within a centimetre): the shin over
  // the collar stays, though the shoe lies in front of it along its normal, and so does the ankle seen in the opening.
  // Behind the front half of the shoe it hides skin only from 4.5 cm below the top: Ara hides the skin a little past
  // what a shoe hides, and the ankle seen down the gap inside the collar stays whole.
  // The top is the uppers' (pieces of a tenth of the shoe or more), not a tongue or laces standing up in front of the shin.
  const column = (p: Vec) => `${Math.round(p[0] / 0.1)},${Math.round(p[2] / 0.1)}`, shoeTop = new Map<string, number>(), topHere = new Map<string, number>();
  const big = (i: number) => size.get(piece[i])! >= 0.1 * n, anyBig = [...size.values()].some((c) => c >= 0.1 * n);
  if (slot === 'feet') for (let i = 0; i < n; i++) {
    if (anyBig && !big(i)) continue;
    const cx = Math.round(P[i * 3] / 0.1), cz = Math.round(P[i * 3 + 2] / 0.1);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = `${cx + a},${cz + b}`; shoeTop.set(k, Math.max(shoeTop.get(k) ?? -Infinity, P[i * 3 + 1])); }
    topHere.set(`${cx},${cz}`, Math.max(topHere.get(`${cx},${cz}`) ?? -Infinity, P[i * 3 + 1]));
  }
  // Each shoe's length (from its uppers), to tell its front half from the back
  const zLo = [Infinity, Infinity], zHi = [-Infinity, -Infinity];
  if (slot === 'feet') for (let i = 0; i < n; i++) {
    if (anyBig && !big(i)) continue;
    const sd = P[i * 3] > 0 ? 0 : 1;
    zLo[sd] = Math.min(zLo[sd], P[i * 3 + 2]); zHi[sd] = Math.max(zHi[sd], P[i * 3 + 2]);
  }
  // Where each shoe stands, its outline in plan: skin low down inside it is in the sole, however far from its surface.
  const outline = [0, 1].map((sd) => slot === 'feet' ? hull2([...Array(n).keys()].filter((i) => (P[i * 3] > 0 ? 0 : 1) === sd).map((i) => [P[i * 3], P[i * 3 + 2]] as [number, number])) : []);
  const inOutline = (p: Vec) => insideHull(outline[p[0] > 0 ? 0 : 1], p[0], p[2]);
  // Whether any of the shoe lies straight above a point: skin with nothing over it is seen from above, down the mouth
  // of a slip-on or between a sandal's straps, though the shoe is all round it.
  const roofCells = new Map<string, number[]>(), ROOF = 0.2, rkey = (x: number, z: number) => `${Math.floor(x / ROOF)},${Math.floor(z / ROOF)}`;
  if (slot === 'feet') for (let f = 0, c = 0; f < mesh.faceSizes.length; c += mesh.faceSizes[f], f++) for (let k = 1; k + 1 < mesh.faceSizes[f]; k++) {
    const t = [mesh.faceVerts[c], mesh.faceVerts[c + k], mesh.faceVerts[c + k + 1]];
    const xs = t.map((i) => P[i * 3]), zs = t.map((i) => P[i * 3 + 2]);
    for (let gx = Math.floor(Math.min(...xs) / ROOF); gx <= Math.floor(Math.max(...xs) / ROOF); gx++)
      for (let gz = Math.floor(Math.min(...zs) / ROOF); gz <= Math.floor(Math.max(...zs) / ROOF); gz++) {
        const key = `${gx},${gz}`; if (!roofCells.has(key)) roofCells.set(key, []); roofCells.get(key)!.push(...t);
      }
  }
  const roofed = (p: Vec) => {
    const t = roofCells.get(rkey(p[0], p[2])) ?? [];
    for (let j = 0; j < t.length; j += 3) {
      const [a, b, c] = [t[j], t[j + 1], t[j + 2]];
      const ax = P[a * 3], az = P[a * 3 + 2], bx = P[b * 3] - ax, bz = P[b * 3 + 2] - az, cx = P[c * 3] - ax, cz = P[c * 3 + 2] - az;
      const det = bx * cz - bz * cx; if (Math.abs(det) < 1e-12) continue;
      const px = p[0] - ax, pz = p[2] - az, u = (px * cz - pz * cx) / det, w = (bx * pz - bz * px) / det;
      if (u < 0 || w < 0 || u + w > 1) continue;
      if (P[a * 3 + 1] + u * (P[b * 3 + 1] - P[a * 3 + 1]) + w * (P[c * 3 + 1] - P[a * 3 + 1]) > p[1] + 0.02) return true;
    }
    return false;
  };
  const hides = slot === 'feet' ? [LEG, FOOT] : CLOTH.includes(slot) ? [TORSO, ARM, LEG, NECK] : [];
  // An open-toed shoe (a sandal, a slide): most of the skin at the front of the foot has none of the shoe over it. Its
  // foot stands on the sole rather than in it, so low skin inside its outline isn't taken for skin in the sole.
  let toes = 0, roofedToes = 0;
  if (slot === 'feet') for (let v = 0; v < onBody.length; v++) {
    if (!onBody[v] || regions[v] === 255 || coarse(regions[v]) !== FOOT) continue;
    const p = vtx(v), sd = p[0] > 0 ? 0 : 1;
    if (p[1] >= floor + 0.4 || !inOutline(p) || (p[2] - zLo[sd]) / Math.max(1e-6, zHi[sd] - zLo[sd]) < 0.85) continue;
    toes++; if (roofed(p)) roofedToes++;
  }
  const openToed = toes > 0 && roofedToes < 0.3 * toes;
  // An open-toed shoe's straps and buckles follow the skin under them instead of the foot's frame: a frame drawn on three
  // points keeps the made foot's width and the shape of its instep, and on a narrower foot or a lower instep the straps
  // stand off it. A strap is a piece clear of the bottom of the sole by 1.5 cm whose every point lies within 2.5 cm of the top or sides of the
  // foot (a footbed lies on its sole and stays with the frame).
  if (slot === 'feet' && openToed) {
    const footX = [0, 1].map((sd) => { let s = 0, c = 0; for (let v = 0; v < onBody.length; v++) if (onBody[v] && regions[v] !== 255 && coarse(regions[v]) === FOOT && (V[v * 3] > 0 ? 0 : 1) === sd) { s += V[v * 3]; c++; } return c ? s / c : 0; });
    const downward = (t: number) => {
      const [a, b, c] = tris[t].map(vtx), m: Vec = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
      const e1 = sub(b, a), e2 = sub(c, a);
      let nrm: Vec = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      if (dot(nrm, [m[0] - footX[m[0] > 0 ? 0 : 1], m[1] - (floor + 0.3), 0]) < 0) nrm = [-nrm[0], -nrm[1], -nrm[2]];
      return nrm[1] < -0.6 * Math.hypot(...nrm);
    };
    let shoeLow = Infinity; for (let i = 0; i < n; i++) shoeLow = Math.min(shoeLow, P[i * 3 + 1]);
    const members = new Map<number, number[]>();
    for (let i = 0; i < n; i++) { const l = members.get(piece[i]); if (l) l.push(i); else members.set(piece[i], [i]); }
    for (const ids of members.values()) {
      if (Math.min(...ids.map((i) => P[i * 3 + 1])) < shoeLow + 0.15) continue;
      const hits = ids.map((i) => nearestTri(at(i), allow[i]));
      if (hits.some((h) => h.d > 0.25 * 0.25) || hits.filter((h) => downward(h.t)).length > 0.2 * ids.length) continue;
      ids.forEach((i, k) => {
        const t = tris[hits[k].t], w = hits[k].w, [a, bb, cc] = t.map(vtx);
        for (let j = 0; j < 3; j++) { refs[i * 3 + j] = t[j]; weights[i * 3 + j] = w[j]; }
        for (let d = 0; d < 3; d++) offsets[i * 3 + d] = P[i * 3 + d] - (w[0] * a[d] + w[1] * bb[d] + w[2] * cc[d]);
      });
    }
  }
  for (let v = 0; v < onBody.length; v++) {
    if (!onBody[v] || regions[v] === 255) continue;
    const part = coarse(regions[v]);
    if (!hides.includes(part)) continue;
    const p = vtx(v);
    let best = -1, bd = Infinity, edge = Infinity;
    coarseCloth.near(p[0], p[1], p[2], 3, (i) => {
      const d = Math.hypot(P[i * 3] - p[0], P[i * 3 + 1] - p[1], P[i * 3 + 2] - p[2]);
      if (d < bd) { bd = d; best = i; }
      if (open[i] && d < 0.9) edge = Math.min(edge, d);
    });
    if (best < 0 || bd > FAR || (edge <= OPEN && !(slot === 'feet' && p[1] < floor + 0.4))) continue;
    let covered = bd <= NEAR && dot(sub(p, at(best)), [N[best * 3], N[best * 3 + 1], N[best * 3 + 2]]) < 0;
    if (!covered) {
      const l = Math.hypot(SN[v * 3], SN[v * 3 + 1], SN[v * 3 + 2]) || 1, sn: Vec = [SN[v * 3] / l, SN[v * 3 + 1] / l, SN[v * 3 + 2] / l];
      coarseCloth.near(p[0], p[1], p[2], 3, (i) => {
        if (covered) return;
        const d = sub(at(i), p), along = dot(d, sn);
        if (along > 0 && along <= FAR && Math.hypot(d[0] - along * sn[0], d[1] - along * sn[1], d[2] - along * sn[2]) < 0.12 + 0.1 * along) covered = true;
      });
    }
    const inSole = slot === 'feet' && !openToed && p[1] < floor + 0.4 && inOutline(p);
    if (inSole) covered = true;
    else if (covered && bd > CLEAR && edge < DEEP) covered = false;
    if (covered && p[1] > COLLAR && bd > SNUG) covered = false;
    if (covered && slot === 'feet') {
      const top = shoeTop.get(column(p)) ?? -Infinity;
      const sd = p[0] > 0 ? 0 : 1, front = (p[2] - zLo[sd]) / Math.max(1e-6, zHi[sd] - zLo[sd]) > 0.55;
      if (!(p[1] < top - (front ? 0.15 : 0.45))) covered = false;
      // Ara hides the skin a ring or two past what it's told, so skin within about a centimetre of open sky in the shoe
      // stays too (beyond the shoe's outline is no opening)
      // (an open-toed shoe's straps are seen under from the side too: within 2.5 cm)
      const sky = openToed ? [[0, 0], [0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12], [0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25], [0.18, 0.18], [-0.18, 0.18], [0.18, -0.18], [-0.18, -0.18]]
        : [[0, 0], [0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]];
      if (covered && !inSole && sky.some(([dx, dz]) => {
        const q: Vec = [p[0] + dx, p[1], p[2] + dz];
        return inOutline(q) && !roofed(q);
      })) covered = false;
    }
    if (covered) { hidden.push(v); if (p[1] < (topHere.get(column(p)) ?? Infinity) - 0.35) deep.add(v); }
  }
  // A shoe's hidden skin keeps a ring of the body's faces clear of its top: Ara hides a face with two corners hidden, and
  // the faces are large on the foot, so skin hidden up to the line would show a ragged gap above a low shoe's edge. A
  // point stays hidden where every face round it is hidden too, or 3.5 cm or more below the shoe straight over it.
  // A heeled shoe keeps two rings: it is made snug, on feet arched to stand on it, and on a fuller foot its edge lies
  // further up the instep (Ara eases it out over the skin, so the skin kept doesn't come through).
  if (slot === 'feet' && hidden.length) for (let ring = 0; ring < (options.heel ? 2 : 1); ring++) {
    const hid = new Uint8Array(onBody.length), edge = new Uint8Array(onBody.length);
    for (const v of hidden) hid[v] = 1;
    for (let f = 0; f < bodyFaces.length; f += 4) {
      const q = [bodyFaces[f], bodyFaces[f + 1], bodyFaces[f + 2], bodyFaces[f + 3]];
      if (q.some((v) => !hid[v])) for (const v of q) edge[v] = 1;
    }
    const kept = hidden.filter((v) => deep.has(v) || !edge[v]);
    hidden.length = 0; hidden.push(...kept);
  }

  // Shoes keep their size by the foot's (its width, height and length), as MakeHuman's own shoes do; cloth by the hips
  // and torso.
  // Jewellery keeps its shape: one scale for all three axes (by the hips and torso a round case would come out oval),
  // the wrist's girth for wristwear (across the forearm by the piece, at its widest), the head's width for earrings,
  // the neck's at its base for a necklace.
  const jewellery = slot === 'wrist' || slot === 'ears' || slot === 'necklace';
  const scale = jewellery ? [null, null, null]
    : (feet?.refs ?? SCALE_REFS).map(([a, b, d]) => [a, b, Math.abs(V[a * 3 + d] - V[b * 3 + d])] as [number, number, number]);
  let uniform: [number, number, number] | undefined;
  if (jewellery) {
    const J = lib.base.meta.joints, joint = (nm: string): Vec => { const s: Vec = [0, 0, 0]; for (const v of J[nm]) for (let d = 0; d < 3; d++) s[d] += V[v * 3 + d] / J[nm].length; return s; };
    let ids: number[] = [];
    if (slot === 'wrist') {
      let cx = 0, cy = 0, cz = 0;
      for (let i = 0; i < n; i++) { cx += P[i * 3] / n; cy += P[i * 3 + 1] / n; cz += P[i * 3 + 2] / n; }
      const el = joint('lowerarm01.L____head'), wj = joint('wrist.L____head'), ax = sub(wj, el), al = Math.hypot(...ax);
      const along = (q: Vec) => dot(sub(q, el), ax) / al, at0 = along([cx, cy, cz]);
      for (let v = 0; v < onBody.length; v++) if (onBody[v] && regions[v] === REGION.lowerarm && V[v * 3] > 0 && Math.abs(along(vtx(v)) - at0) < 0.06) ids.push(v);
    } else if (slot === 'necklace') {
      // (the neck's skin within 2 cm of its lowest point)
      let y0 = Infinity;
      for (let v = 0; v < onBody.length; v++) if (onBody[v] && regions[v] === REGION.neck) y0 = Math.min(y0, V[v * 3 + 1]);
      for (let v = 0; v < onBody.length; v++) if (onBody[v] && regions[v] === REGION.neck && V[v * 3 + 1] < y0 + 0.2) ids.push(v);
    } else for (let v = 0; v < onBody.length; v++) if (onBody[v] && regions[v] === REGION.head) ids.push(v);
    let best: [number, number, number] | undefined;
    for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) {
      const q = Math.hypot(...sub(vtx(ids[a]), vtx(ids[b])));
      if (!best || q > best[2]) best = [ids[a], ids[b], q];
    }
    uniform = best;
  }
  return {
    meta: { kind: slot === 'feet' ? 'shoes' : slot === 'hat' ? 'hat' : 'outfit', zDepth: 50, scale, ...(uniform ? { uniform } : {}), vertexCount: n, ...(slot === 'glasses' ? { whole: { body: options.body ?? 'male' } } : {}), ...(shaft < Infinity ? { shaft: { line: shaft - floor, body: options.body ?? 'male', ...(options.heel ? { heel: options.heel } : {}) } } : {}), ...(options.legs && CLOTH.includes(slot) ? { legs: true } : {}), ...(CLOTH.includes(slot) ? { sewn: true } : {}) },
    arrays: {
      refs, weights, offsets,
      faceSizes: mesh.faceSizes, faceVerts: mesh.faceVerts, faceUVs: mesh.faceUVs, uvs: mesh.uvs,
      deleteVerts: Uint32Array.from(hidden),
      // A bag worn on the body, and a pocket square, keep their shape on every body: their points as made (decimetres,
      // on the reference body). So does a necklace with a large piece (a collar), which moves from there evenly.
      ...(slot === 'bag' || slot === 'pocket' || (pieceAt && pieceAt.size < new Set(piece).size) ? { rest: Float32Array.from(P) } : {}),
    },
    hidden: hidden.length,
    reach: reach * 10,
  };
}

/**
 * A bag carried in the hand, as made: metres, its handle's grip at the origin, hanging down (-y), its front toward +z.
 * Ara holds it in the left hand as it holds its own bags.
 */
export function heldGarment(mesh: GarmentMesh): FittedGarment {
  const n = mesh.positions.length / 3;
  if (!n || n > 120_000) throw Error(`A garment has 1 to 120,000 points (this one has ${n}).`);
  let reach = 0;
  for (let i = 0; i < n; i++) reach = Math.max(reach, Math.hypot(mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2]));
  if (reach > 1) throw Error(`A bag carried in the hand is made with its handle at the origin; this one reaches ${reach.toFixed(2)} m from it.`);
  return {
    meta: { kind: 'carry', zDepth: 50, scale: [null, null, null], vertexCount: n },
    arrays: { rest: Float32Array.from(mesh.positions), faceSizes: mesh.faceSizes, faceVerts: mesh.faceVerts, faceUVs: mesh.faceUVs, uvs: mesh.uvs },
    hidden: 0,
    reach: reach * 100,
  };
}

/** The fitted garment as proxy bytes (the `mesh` of a pack garment). */
export function encodeGarment(id: string, fitted: FittedGarment): Uint8Array {
  return encodePack({ id, ...fitted.meta }, fitted.arrays);
}
