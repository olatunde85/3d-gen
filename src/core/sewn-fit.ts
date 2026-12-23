/**
 * Layering sewn pieces on each other: an outer layer kept outside what it is worn over (and what it covers hidden), a
 * top tucked into a bottom, and cloth moving with the layer it lies on. Positions are in decimetres, as fitted, and
 * measured off the body along its normals by the nearest body vertex under each point.
 */
import { blendInfluences, compact, type PolyMesh, type Skin } from './geometry';
import type { VertexGrid } from './rig/rig';
import { REGION } from './garments/body';

/** The body cloth is measured against: its points and normals, regions (see garments/body) and a lookup of its skin. */
export interface BodyFrame {
  coords: Float32Array;
  normals: Float32Array;
  regions: Uint8Array;
  grid: VertexGrid;
}

/** The body vertex under each point (-1 where none is near). */
export function bodyUnder(P: Float32Array, b: BodyFrame): Int32Array {
  const near = new Int32Array(P.length / 3).fill(-1);
  for (let i = 0; i < near.length; i++) near[i] = b.grid.nearest([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], 1)[0]?.v ?? -1;
  return near;
}

/** How far point i lies off the skin at body vertex v, along its normal. */
const offset = (P: Float32Array, i: number, v: number, b: BodyFrame) =>
  (P[i * 3] - b.coords[v * 3]) * b.normals[v * 3] + (P[i * 3 + 1] - b.coords[v * 3 + 1]) * b.normals[v * 3 + 1] + (P[i * 3 + 2] - b.coords[v * 3 + 2]) * b.normals[v * 3 + 2];

/** Per body vertex, the outermost (or innermost) cloth over it, within `reach` of the skin; -Infinity (Infinity) where none. */
function layerOff(layers: Float32Array[], b: BodyFrame, outermost: boolean, reach = 0.6): Float32Array {
  const n = b.coords.length / 3, out = new Float32Array(n).fill(outermost ? -Infinity : Infinity);
  for (const Q of layers) {
    const near = bodyUnder(Q, b);
    for (let i = 0; i < near.length; i++) {
      const v = near[i];
      if (v < 0) continue;
      const d = offset(Q, i, v, b);
      if (d > reach) continue;
      out[v] = outermost ? Math.max(out[v], d) : Math.min(out[v], d);
    }
  }
  return out;
}

/** Points (decimetres) by cell of size `r`, and a walk over those within `r` of a place. */
function cloud(P: Float32Array, r: number) {
  const cells = new Map<string, number[]>(), key = (x: number, y: number, z: number) => `${Math.floor(x / r)},${Math.floor(y / r)},${Math.floor(z / r)}`;
  for (let i = 0; i < P.length / 3; i++) { const k = key(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); (cells.get(k) ?? cells.set(k, []).get(k)!).push(i); }
  return (x: number, y: number, z: number, f: (j: number, d: number) => void) => {
    const cx = Math.floor(x / r), cy = Math.floor(y / r), cz = Math.floor(z / r);
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (let e = -1; e <= 1; e++)
      for (const j of cells.get(`${cx + a},${cy + c},${cz + e}`) ?? []) {
        const d = Math.hypot(P[j * 3] - x, P[j * 3 + 1] - y, P[j * 3 + 2] - z);
        if (d < r) f(j, d);
      }
  };
}

/**
 * Sets an outer layer (`P`, its body vertices `near`) outside the cloth it is worn over (`inner`, its points): wherever
 * it is not 6 mm outside the inner cloth lying under it (within 1.5 cm of the line from the point down its body
 * vertex's normal, over skin within 4 cm of that vertex: cloth on another limb doesn't count), it moves out along
 * that normal. The moves
 * are then spread and smoothed over the outer cloth by distance, not along its mesh, so the two sides of a seam, a hem
 * and its facing, move as one and the cloth keeps its shape.
 */
export function overInner(P: Float32Array, near: Int32Array, inner: Float32Array[], b: BodyFrame, gap = 0.06, most = 0.3) {
  const Q = new Float32Array(inner.reduce((n, a) => n + a.length, 0));
  inner.reduce((at, a) => (Q.set(a, at), at + a.length), 0);
  const inQ = cloud(Q, 0.4), nearQ = bodyUnder(Q, b), n = near.length, need = new Float32Array(n), N = b.normals, C = b.coords;
  for (let i = 0; i < n; i++) {
    const v = near[i];
    if (v < 0) continue;
    const off = offset(P, i, v, b), nx = N[v * 3], ny = N[v * 3 + 1], nz = N[v * 3 + 2];
    let under = -Infinity;
    inQ(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], (j) => {
      const wx = Q[j * 3] - P[i * 3], wy = Q[j * 3 + 1] - P[i * 3 + 1], wz = Q[j * 3 + 2] - P[i * 3 + 2], a = wx * nx + wy * ny + wz * nz;
      const u = nearQ[j];
      if (u < 0 || a > 0.4 || Math.hypot(wx - a * nx, wy - a * ny, wz - a * nz) > 0.15) return;
      if (Math.hypot(C[u * 3] - C[v * 3], C[u * 3 + 1] - C[v * 3 + 1], C[u * 3 + 2] - C[v * 3 + 2]) > 0.4) return;
      under = Math.max(under, (Q[j * 3] - C[v * 3]) * nx + (Q[j * 3 + 1] - C[v * 3 + 1]) * ny + (Q[j * 3 + 2] - C[v * 3 + 2]) * nz);
    });
    if (under > -Infinity) need[i] = Math.min(most, Math.max(0, under + gap - off));
  }
  if (!need.some((x) => x > 0)) return;
  const inP = cloud(P, 0.2), wide = new Float32Array(n);
  for (let i = 0; i < n; i++) inP(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], (j) => { if (need[j] > wide[i]) wide[i] = need[j]; });
  const move = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const v = near[i]; if (v >= 0) for (let k = 0; k < 3; k++) move[i * 3 + k] = wide[i] * N[v * 3 + k]; }
  const inR = cloud(P, 0.3), out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    let wsum = 0;
    const acc = [0, 0, 0];
    inR(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], (j, d) => { const w = 1 - d / 0.3; wsum += w; for (let k = 0; k < 3; k++) acc[k] += move[j * 3 + k] * w; });
    if (wsum) for (let k = 0; k < 3; k++) out[i * 3 + k] = acc[k] / wsum;
  }
  for (let i = 0; i < n * 3; i++) P[i] += out[i];
}

/** Points on the open edges of a mesh (its boundary: hems, cuffs, a neckline, an open front), by their faces' edges. */
function openEdgePoints(m: PolyMesh): number[] {
  const count = new Map<number, number>(), n = m.positions.length / 3;
  for (let f = 0, c = 0; f < m.faceSizes.length; c += m.faceSizes[f], f++)
    for (let k = 0; k < m.faceSizes[f]; k++) {
      const a = m.faceVerts[c + k], d = m.faceVerts[c + ((k + 1) % m.faceSizes[f])], key = Math.min(a, d) * n + Math.max(a, d);
      count.set(key, (count.get(key) ?? 0) + 1);
    }
  const out = new Set<number>();
  for (const [key, c] of count) if (c === 1) { out.add(Math.floor(key / n)); out.add(key % n); }
  return [...out];
}

/** Whether a point lies within `r` of any of `pts` (indices into P). */
function nearAny(P: Float32Array, pts: number[], r: number): (x: number, y: number, z: number) => boolean {
  const cells = new Map<string, number[]>(), key = (x: number, y: number, z: number) => `${Math.floor(x / r)},${Math.floor(y / r)},${Math.floor(z / r)}`;
  for (const i of pts) { const k = key(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); (cells.get(k) ?? cells.set(k, []).get(k)!).push(i); }
  return (x, y, z) => {
    const cx = Math.floor(x / r), cy = Math.floor(y / r), cz = Math.floor(z / r);
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (let d = -1; d <= 1; d++)
      for (const i of cells.get(`${cx + a},${cy + c},${cz + d}`) ?? []) if (Math.hypot(P[i * 3] - x, P[i * 3 + 1] - y, P[i * 3 + 2] - z) < r) return true;
    return false;
  };
}

const COVERABLE: readonly number[] = [REGION.neck, REGION.torso, REGION.hips, REGION.upperarm, REGION.lowerarm];

/**
 * What an outer layer covers, for hiding the cloth under it (see hideUnder): its points and the body vertex under
 * each; per body vertex over the neck, trunk and arms (on the legs a coat's skirt swings away from them), how far off
 * the skin its innermost layer is; and whether a place is near its open edges.
 */
export function outerCover(outer: PolyMesh, b: BodyFrame) {
  // (Vertices the outer's points don't reach, deep in a crease, are left to the test along the normal in hideUnder.)
  const off = layerOff([outer.positions], b, false, 1).map((x) => (Number.isFinite(x) ? x : -Infinity));
  for (let v = 0; v < off.length; v++) if (!COVERABLE.includes(b.regions[v])) off[v] = -Infinity;
  const P = outer.positions;
  return { off, P, near: bodyUnder(P, b), around: cloud(P, 0.5), edge: nearAny(P, openEdgePoints(outer), 0.4) };
}

/**
 * The cloth under an outer layer without the faces the outer hides: a face goes when each of its corners lies over
 * covered skin, under the outer cloth, and over 4 cm from the outer's open edges, where it could show past them or come
 * through as the layers move apart. Under means either of: no more than 1.5 cm outside the outer's innermost layer
 * over the same skin (cloth the outer is meant to cover, where the fit leaves it a little out), or with outer cloth
 * up to 6 cm further out along the body's normal, within 2 cm of the line, over skin within 10 cm (round an armhole,
 * where the outer's sleeve lies over the inner top's body). Cloth come through the outer (outer cloth up to 4 cm
 * further in along the normal) goes wherever it is, by an opening too: the outer lies just under it.
 */
export function hideUnder(m: PolyMesh, cover: ReturnType<typeof outerCover>, b: BodyFrame): PolyMesh {
  const P = m.positions, near = bodyUnder(P, b), hidden = new Uint8Array(near.length), { P: O, near: on } = cover, N = b.normals, C = b.coords;
  // Outer cloth along the point's normal, from `lo` to `hi` (decimetres, outward), within 2 cm of the line, over skin
  // within 10 cm.
  const along = (i: number, v: number, lo: number, hi: number) => {
    let hit = false;
    const nx = N[v * 3], ny = N[v * 3 + 1], nz = N[v * 3 + 2];
    cover.around(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], (j) => {
      if (hit || on[j] < 0) return;
      const wx = O[j * 3] - P[i * 3], wy = O[j * 3 + 1] - P[i * 3 + 1], wz = O[j * 3 + 2] - P[i * 3 + 2], a = wx * nx + wy * ny + wz * nz;
      if (a < lo || a > hi || Math.hypot(wx - a * nx, wy - a * ny, wz - a * nz) > 0.2) return;
      const u = on[j];
      hit = Math.hypot(C[u * 3] - C[v * 3], C[u * 3 + 1] - C[v * 3 + 1], C[u * 3 + 2] - C[v * 3 + 2]) < 1;
    });
    return hit;
  };
  for (let i = 0; i < near.length; i++) {
    const v = near[i];
    if (v < 0 || !COVERABLE.includes(b.regions[v])) continue;
    // Through the outer cloth (it lies just under the point): hidden, near an opening too.
    if (along(i, v, -0.4, 0)) { hidden[i] = 1; continue; }
    if (cover.edge(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])) continue;
    if (offset(P, i, v, b) < cover.off[v] + 0.15 || along(i, v, 0, 0.6)) hidden[i] = 1;
  }
  if (!hidden.some(Boolean)) return m;
  return compact(m, (_f, c) => !c.every((v) => hidden[v]));
}

/**
 * Tucks a top (`P`, its body vertices `near`) into the bottom worn under it (`bottom`, its points): round the waist,
 * read as the bottom's top edge by direction round its centre, the top is drawn in along the body's normal to 3 mm
 * inside the bottom's innermost layer there, eased in over the 3 cm above the edge (the top blouses over it). Its
 * sleeves are left as they are. Returns, per point, how deep under the edge it lies (`depth`, decimetres, 0 above it),
 * for the caller to cut away what lies well inside, and how far it is drawn in (`pull`, 0 to 1 once under the edge).
 */
export function tuckInto(P: Float32Array, near: Int32Array, bottom: Float32Array, b: BodyFrame): { depth: Float32Array; pull: Float32Array } {
  const A = 48, ease = 0.3;
  let hi = -Infinity;
  for (let i = 1; i < bottom.length; i += 3) hi = Math.max(hi, bottom[i]);
  // The waist's centre: the middle of the bottom's top 3 cm.
  let cx = 0, cz = 0, n = 0;
  for (let i = 0; i < bottom.length; i += 3) if (bottom[i + 1] > hi - 0.3) { cx += bottom[i]; cz += bottom[i + 2]; n++; }
  const depth = new Float32Array(near.length), pull = new Float32Array(near.length);
  if (!n) return { depth, pull };
  cx /= n; cz /= n;
  const angle = (x: number, z: number) => ((Math.atan2(z - cz, x - cx) / (2 * Math.PI)) * A + A) % A;
  // The top edge by direction, among the bottom's points near the waist (not its legs).
  const edge = new Float32Array(A).fill(-Infinity);
  for (let i = 0; i < bottom.length; i += 3) {
    if (bottom[i + 1] < hi - 1.5) continue;
    const k = Math.round(angle(bottom[i], bottom[i + 2])) % A;
    edge[k] = Math.max(edge[k], bottom[i + 1]);
  }
  for (let k = 0; k < A; k++) if (!Number.isFinite(edge[k])) edge[k] = hi;
  const smooth = (t: Float32Array) => Float32Array.from(t, (_, k) => { let s = 0; for (let d = -2; d <= 2; d++) s += t[(k + d + A) % A]; return s / 5; });
  // A coarse waistband leaves some directions with only lower points (a leg, a crease) and others with a spike: the
  // median of the directions round each one keeps the band's own line.
  const median = (t: Float32Array) => Float32Array.from(t, (_, k) => { const w: number[] = []; for (let d = -3; d <= 3; d++) w.push(t[(k + d + A) % A]); return w.sort((x, y) => x - y)[3]; });
  const top = smooth(median(edge));
  // How far in the bottom's innermost layer is round the waistband, by direction: the least over the skin just under
  // its edge.
  const inner = layerOff([bottom], b, false);
  const inside = new Float32Array(A).fill(Infinity);
  const nv = b.coords.length / 3;
  for (let v = 0; v < nv; v++) {
    if (!Number.isFinite(inner[v])) continue;
    const x = b.coords[v * 3], y = b.coords[v * 3 + 1], z = b.coords[v * 3 + 2], k = Math.round(angle(x, z)) % A;
    if (y < top[k] - 0.4 || y > top[k]) continue;
    inside[k] = Math.min(inside[k], inner[v]);
  }
  const fill = Float32Array.from(inside, (x) => (Number.isFinite(x) ? x : 0.1));
  const to = smooth(fill).map((x) => Math.max(0.012, x - 0.03));
  const at = (t: Float32Array, a: number) => { const k0 = Math.floor(a) % A, k1 = (k0 + 1) % A, f = a - Math.floor(a); return t[k0] * (1 - f) + t[k1] * f; };
  const trunk: readonly number[] = [REGION.torso, REGION.hips, REGION.upperleg];
  const nearB = bodyUnder(bottom, b), inB = cloud(bottom, 0.4);
  const offB = Float32Array.from(nearB, (u, j) => (u < 0 ? Infinity : offset(bottom, j, u, b)));
  for (let i = 0; i < near.length; i++) {
    const v = near[i];
    if (v < 0 || !trunk.includes(b.regions[v])) continue;
    const a = angle(P[i * 3], P[i * 3 + 2]), y = P[i * 3 + 1], e = at(top, a);
    if (y > e + ease) continue;
    depth[i] = Math.max(0, e - y);
    const w = Math.min(1, Math.max(0, (e + ease - y) / (ease + 0.05))), s = w * w * (3 - 2 * w);
    pull[i] = s;
    // Under the waistband's depth, and under the bottom's own cloth where it sits closer lower down (its nearest points
    // by distance: not every body vertex has one of its own).
    let local = inner[v];
    inB(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], (j) => { local = Math.min(local, offB[j]); });
    const d = offset(P, i, v, b), want = Math.max(0.012, Math.min(at(to, a), local - 0.03));
    if (d <= want) continue;
    const by = (want - d) * s;
    for (let k = 0; k < 3; k++) P[i * 3 + k] += by * b.normals[v * 3 + k];
  }
  return { depth, pull };
}

/**
 * Cloth moving with the layer it lies on: each point's skin is mixed with the nearest point's of `other` (another
 * garment, its points and skin), fully where they touch and fading out by `R` (decimetres), times the point's `amount`
 * (1 throughout without one). The inner layer so stays under the outer as the body moves.
 */
export function followLayer(m: PolyMesh, skin: Skin, other: { positions: Float32Array; skin: Skin }, R = 0.3, amount?: Float32Array): Skin {
  const P = m.positions, Q = other.positions, n = P.length / 3, cells = new Map<string, number[]>();
  const key = (x: number, y: number, z: number) => `${Math.floor(x / R)},${Math.floor(y / R)},${Math.floor(z / R)}`;
  for (let i = 0; i < Q.length / 3; i++) { const k = key(Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2]); (cells.get(k) ?? cells.set(k, []).get(k)!).push(i); }
  const j = Uint16Array.from(skin.j), w = Float32Array.from(skin.w), acc = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    const a = amount ? amount[i] : 1;
    if (a <= 0) continue;
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], cx = Math.floor(x / R), cy = Math.floor(y / R), cz = Math.floor(z / R);
    let best = -1, bd = R;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++)
      for (const q of cells.get(`${cx + dx},${cy + dy},${cz + dz}`) ?? []) {
        const d = Math.hypot(Q[q * 3] - x, Q[q * 3 + 1] - y, Q[q * 3 + 2] - z);
        if (d < bd) { bd = d; best = q; }
      }
    if (best < 0) continue;
    const f = a * Math.min(1, (1 - bd / R) * 1.5);
    acc.clear();
    for (let k = 0; k < 4; k++) {
      if (skin.w[i * 4 + k]) acc.set(skin.j[i * 4 + k], (acc.get(skin.j[i * 4 + k]) ?? 0) + skin.w[i * 4 + k] * (1 - f));
      const ow = other.skin.w[best * 4 + k];
      if (ow) acc.set(other.skin.j[best * 4 + k], (acc.get(other.skin.j[best * 4 + k]) ?? 0) + ow * f);
    }
    blendInfluences(acc, j, w, i * 4);
  }
  return { j, w };
}
