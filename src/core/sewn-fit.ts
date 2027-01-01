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
  // (cells keyed by number: a cell's three indices, each offset to be positive, packed into one integer)
  const cells = new Map<number, number[]>(), cell = (c: number) => Math.floor(c / r) + 2048, key = (a: number, b: number, c: number) => (a * 4096 + b) * 4096 + c;
  for (let i = 0; i < P.length / 3; i++) { const k = key(cell(P[i * 3]), cell(P[i * 3 + 1]), cell(P[i * 3 + 2])); (cells.get(k) ?? cells.set(k, []).get(k)!).push(i); }
  return (x: number, y: number, z: number, f: (j: number, d: number) => void) => {
    const cx = cell(x), cy = cell(y), cz = cell(z);
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (let e = -1; e <= 1; e++)
      for (const j of cells.get(key(cx + a, cy + c, cz + e)) ?? []) {
        const d = Math.hypot(P[j * 3] - x, P[j * 3 + 1] - y, P[j * 3 + 2] - z);
        if (d < r) f(j, d);
      }
  };
}

/**
 * Sets an outer layer (`P`, its body vertices `near`) outside the cloth it is worn over (`inner`, its points): wherever
 * it is not 6 mm outside the inner cloth lying under it (within 1.5 cm of the line from the point down its body
 * vertex's normal and at most `reach` outside it, over skin within 4 cm of that vertex: cloth on another limb doesn't
 * count), it moves out along that normal. The moves are then spread (over `spread`) and smoothed over the outer cloth
 * by distance, not along its mesh, so the two sides of a seam, a hem and its facing, move as one and the cloth keeps
 * its shape.
 */
export function overInner(P: Float32Array, near: Int32Array, inner: Float32Array[], b: BodyFrame, gap = 0.06, most = 0.3, reach = 0.4, spread = 0.2) {
  // (only the cloth within reach of the points' box can be under any of them)
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
  const kept: number[] = [];
  for (const a of inner) for (let i = 0; i < a.length; i += 3)
    if (a[i] > lo[0] - reach && a[i] < hi[0] + reach && a[i + 1] > lo[1] - reach && a[i + 1] < hi[1] + reach && a[i + 2] > lo[2] - reach && a[i + 2] < hi[2] + reach) kept.push(a[i], a[i + 1], a[i + 2]);
  const Q = Float32Array.from(kept);
  const inQ = cloud(Q, reach), nearQ = bodyUnder(Q, b), n = near.length, need = new Float32Array(n), N = b.normals, C = b.coords;
  for (let i = 0; i < n; i++) {
    const v = near[i];
    if (v < 0) continue;
    const off = offset(P, i, v, b), nx = N[v * 3], ny = N[v * 3 + 1], nz = N[v * 3 + 2];
    let under = -Infinity;
    inQ(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], (j) => {
      const wx = Q[j * 3] - P[i * 3], wy = Q[j * 3 + 1] - P[i * 3 + 1], wz = Q[j * 3 + 2] - P[i * 3 + 2], a = wx * nx + wy * ny + wz * nz;
      const u = nearQ[j];
      if (u < 0 || a > reach || Math.hypot(wx - a * nx, wy - a * ny, wz - a * nz) > 0.15) return;
      if (Math.hypot(C[u * 3] - C[v * 3], C[u * 3 + 1] - C[v * 3 + 1], C[u * 3 + 2] - C[v * 3 + 2]) > 0.4) return;
      under = Math.max(under, (Q[j * 3] - C[v * 3]) * nx + (Q[j * 3 + 1] - C[v * 3 + 1]) * ny + (Q[j * 3 + 2] - C[v * 3 + 2]) * nz);
    });
    if (under > -Infinity) need[i] = Math.min(most, Math.max(0, under + gap - off));
  }
  if (!need.some((x) => x > 0)) return;
  const inP = cloud(P, spread), wide = new Float32Array(n);
  for (let i = 0; i < n; i++) inP(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], (j) => { if (need[j] > wide[i]) wide[i] = need[j]; });
  const move = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const v = near[i]; if (v >= 0) for (let k = 0; k < 3; k++) move[i * 3 + k] = wide[i] * N[v * 3 + k]; }
  const inR = cloud(P, spread * 1.5), out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    let wsum = 0;
    const acc = [0, 0, 0];
    inR(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], (j, d) => { const w = 1 - d / (spread * 1.5); wsum += w; for (let k = 0; k < 3; k++) acc[k] += move[j * 3 + k] * w; });
    if (wsum) for (let k = 0; k < 3; k++) out[i * 3 + k] = acc[k] / wsum;
  }
  for (let i = 0; i < n * 3; i++) P[i] += out[i];
}

/** Points on the open edges of a mesh (its boundary: hems, cuffs, a neckline, an open front), by their faces' edges. */
export function openEdgePoints(m: PolyMesh): number[] {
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

const COVERABLE: readonly number[] = [REGION.neck, REGION.torso, REGION.hips, REGION.upperarm, REGION.lowerarm];
const ARMS: readonly number[] = [REGION.upperarm, REGION.lowerarm, REGION.hand];

/**
 * The open edges of a mesh, each point with the way into the cloth from it (a unit vector towards the cloth within
 * 3 cm that isn't on an edge): up from a hem, up the arm from a cuff, down from a neckline or a hood's rim, across
 * from an open front's edge. Returns a lookup of the nearest edge point within `r` of a place.
 */
function edgesInward(m: PolyMesh, r: number, b: BodyFrame, wristOnly = false) {
  const P = m.positions, isEdge = new Uint8Array(P.length / 3), nearM = bodyUnder(P, b), all = cloud(P, 0.4), N = b.normals;
  // An edge with more of the cloth just under it (a pocket's mouth on the garment's front) opens onto that cloth, not
  // onto what is worn underneath: it doesn't count.
  const backed = (i: number) => {
    const v = nearM[i];
    if (v < 0) return false;
    let hit = false;
    all(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], (j) => {
      if (hit) return;
      const wx = P[j * 3] - P[i * 3], wy = P[j * 3 + 1] - P[i * 3 + 1], wz = P[j * 3 + 2] - P[i * 3 + 2], a = wx * N[v * 3] + wy * N[v * 3 + 1] + wz * N[v * 3 + 2];
      if (a < -0.04 && Math.hypot(wx - a * N[v * 3], wy - a * N[v * 3 + 1], wz - a * N[v * 3 + 2]) < 0.15) hit = true;
    });
    return hit;
  };
  // `wristOnly`: a long sleeve's cuffs alone (see `wrist` below).
  const pts = openEdgePoints(m).filter((i) => !backed(i) && (!wristOnly || (nearM[i] >= 0 && (b.regions[nearM[i]] === REGION.lowerarm || b.regions[nearM[i]] === REGION.hand))));
  for (const i of openEdgePoints(m)) isEdge[i] = 1;
  // The way in: from the point to the middle of its neighbours along the mesh that aren't on an edge.
  const ring = new Map<number, Set<number>>();
  for (let f = 0, c = 0; f < m.faceSizes.length; c += m.faceSizes[f], f++)
    for (let k = 0; k < m.faceSizes[f]; k++) {
      const a = m.faceVerts[c + k];
      if (!isEdge[a]) continue;
      for (let q = 0; q < m.faceSizes[f]; q++) { const o = m.faceVerts[c + q]; if (!isEdge[o]) (ring.get(a) ?? ring.set(a, new Set()).get(a)!).add(o); }
    }
  // A cuff's way in leads up the sleeve, towards the middle of the garment: a turned cuff's raw edge, inside, has its
  // neighbours down towards the fold.
  const mid = [0, 0, 0];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) mid[k] += P[i + k] / (P.length / 3);
  const dir = new Float32Array(pts.length * 3);
  pts.forEach((i, k) => {
    let x = 0, y = 0, z = 0;
    for (const j of ring.get(i) ?? []) { x += P[j * 3] - P[i * 3]; y += P[j * 3 + 1] - P[i * 3 + 1]; z += P[j * 3 + 2] - P[i * 3 + 2]; }
    const l = Math.hypot(x, y, z) || 1, v = nearM[i];
    const flip = v >= 0 && ARMS.includes(b.regions[v]) && x * (mid[0] - P[i * 3]) + y * (mid[1] - P[i * 3 + 1]) + z * (mid[2] - P[i * 3 + 2]) < 0 ? -1 : 1;
    dir[k * 3] = (flip * x) / l; dir[k * 3 + 1] = (flip * y) / l; dir[k * 3 + 2] = (flip * z) / l;
  });
  const E = Float32Array.from(pts.flatMap((i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]])), inE = cloud(E, r);
  // Averaged along the edge (over 3 cm), so a ragged edge reads as the line it follows.
  {
    const near3 = cloud(E, 0.3), was = Float32Array.from(dir);
    for (let k = 0; k < pts.length; k++) {
      const acc = [0, 0, 0];
      near3(E[k * 3], E[k * 3 + 1], E[k * 3 + 2], (q) => { if (was[q * 3] * was[k * 3] + was[q * 3 + 1] * was[k * 3 + 1] + was[q * 3 + 2] * was[k * 3 + 2] > 0) for (let d = 0; d < 3; d++) acc[d] += was[q * 3 + d]; });
      const l = Math.hypot(acc[0], acc[1], acc[2]) || 1;
      for (let d = 0; d < 3; d++) dir[k * 3 + d] = acc[d] / l;
    }
  }
  // How upright the edge runs there (0 level, 1 upright): the main direction of the edge's points within 3 cm. A hem
  // or a neckline runs round the body, an open front's edge down it.
  const upright = new Float32Array(pts.length);
  {
    const near3 = cloud(E, 0.3);
    for (let k = 0; k < pts.length; k++) {
      const q: number[] = [];
      near3(E[k * 3], E[k * 3 + 1], E[k * 3 + 2], (j) => q.push(j));
      const c = [0, 0, 0];
      for (const j of q) for (let d = 0; d < 3; d++) c[d] += E[j * 3 + d] / q.length;
      const M = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (const j of q) for (let a = 0; a < 3; a++) for (let d = 0; d < 3; d++) M[a * 3 + d] += (E[j * 3 + a] - c[a]) * (E[j * 3 + d] - c[d]);
      let w = [0.577, 0.577, 0.577];
      for (let it = 0; it < 12; it++) {
        const x = [0, 1, 2].map((a) => M[a * 3] * w[0] + M[a * 3 + 1] * w[1] + M[a * 3 + 2] * w[2]), l = Math.hypot(x[0], x[1], x[2]);
        if (!l) break;
        w = x.map((t) => t / l);
      }
      upright[k] = Math.abs(w[1]);
    }
  }
  const offE = Float32Array.from(pts, (i) => (nearM[i] < 0 ? 0 : offset(P, i, nearM[i], b)));
  // A cuff: an edge round an arm.
  const cuff = Uint8Array.from(pts, (i) => (nearM[i] >= 0 && ARMS.includes(b.regions[nearM[i]]) ? 1 : 0));
  // A long sleeve's: on the forearm or the hand.
  const wrist = Uint8Array.from(pts, (i) => (nearM[i] >= 0 && (b.regions[nearM[i]] === REGION.lowerarm || b.regions[nearM[i]] === REGION.hand) ? 1 : 0));
  const near = (x: number, y: number, z: number): { at: [number, number, number]; inward: [number, number, number]; off: number; cuff: boolean; wrist: boolean; upright: number } | undefined => {
    let best = -1, bd = Infinity;
    inE(x, y, z, (k, d) => { if (d < bd) { bd = d; best = k; } });
    return best < 0 ? undefined : { at: [E[best * 3], E[best * 3 + 1], E[best * 3 + 2]], inward: [dir[best * 3], dir[best * 3 + 1], dir[best * 3 + 2]], off: offE[best], cuff: !!cuff[best], wrist: !!wrist[best], upright: upright[best] };
  };
  // (its points, for finding the hem: an edge round the trunk with the cloth leading up from it)
  return Object.assign(near, { pts, E, dir, cuff, upright });
}

/**
 * A test for a mesh's faces along a line: `ray(x, y, z, dx, dy, dz, lo, hi, ok)` is whether the line from the place
 * along the unit direction meets a face between `lo` and `hi` (decimetres) whose first corner passes `ok`.
 */
function faceRay(m: PolyMesh) {
  const P = m.positions, r = 0.25, tris: number[] = [], cells = new Map<string, number[]>();
  for (let f = 0, c = 0; f < m.faceSizes.length; c += m.faceSizes[f], f++)
    for (let k = 1; k + 1 < m.faceSizes[f]; k++) tris.push(m.faceVerts[c], m.faceVerts[c + k], m.faceVerts[c + k + 1]);
  for (let t = 0; t < tris.length / 3; t++) {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < 3; k++) for (let d = 0; d < 3; d++) { const q = P[tris[t * 3 + k] * 3 + d]; lo[d] = Math.min(lo[d], q); hi[d] = Math.max(hi[d], q); }
    for (let a = Math.floor(lo[0] / r); a <= Math.floor(hi[0] / r); a++)
      for (let c = Math.floor(lo[1] / r); c <= Math.floor(hi[1] / r); c++)
        for (let e = Math.floor(lo[2] / r); e <= Math.floor(hi[2] / r); e++) { const key = `${a},${c},${e}`; (cells.get(key) ?? cells.set(key, []).get(key)!).push(t); }
  }
  const seen = new Uint32Array(tris.length / 3);
  let stamp = 0;
  return (x: number, y: number, z: number, dx: number, dy: number, dz: number, lo: number, hi: number, ok: (j: number) => boolean) => {
    stamp++;
    for (let s = lo; s <= hi + r / 2; s += r / 2) {
      const q = Math.min(s, hi), key = `${Math.floor((x + q * dx) / r)},${Math.floor((y + q * dy) / r)},${Math.floor((z + q * dz) / r)}`;
      for (const t of cells.get(key) ?? []) {
        if (seen[t] === stamp) continue;
        seen[t] = stamp;
        const a = tris[t * 3] * 3, b = tris[t * 3 + 1] * 3, c = tris[t * 3 + 2] * 3;
        const e1x = P[b] - P[a], e1y = P[b + 1] - P[a + 1], e1z = P[b + 2] - P[a + 2], e2x = P[c] - P[a], e2y = P[c + 1] - P[a + 1], e2z = P[c + 2] - P[a + 2];
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-12) continue;
        const sx = x - P[a], sy = y - P[a + 1], sz = z - P[a + 2], u = (sx * px + sy * py + sz * pz) / det;
        if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, w = (dx * qx + dy * qy + dz * qz) / det;
        if (w < 0 || u + w > 1) continue;
        const d = (e2x * qx + e2y * qy + e2z * qz) / det;
        if (d >= lo && d <= hi && ok(tris[t * 3])) return true;
      }
    }
    return false;
  };
}

/** The mesh without its turned points (a pack's `turned` array) and the faces on them. */
function withoutTurned(m: PolyMesh, turned: Uint8Array): PolyMesh {
  const map = new Int32Array(turned.length).fill(-1);
  let k = 0;
  for (let i = 0; i < turned.length; i++) if (!turned[i]) map[i] = k++;
  const positions = new Float32Array(k * 3);
  for (let i = 0; i < turned.length; i++) if (map[i] >= 0) positions.set(m.positions.subarray(i * 3, i * 3 + 3), map[i] * 3);
  const sizes: number[] = [], verts: number[] = [], uvs: number[] = [];
  for (let f = 0, c = 0; f < m.faceSizes.length; c += m.faceSizes[f], f++) {
    const n = m.faceSizes[f];
    let keep = true;
    for (let j = 0; j < n; j++) if (map[m.faceVerts[c + j]] < 0) keep = false;
    if (!keep) continue;
    sizes.push(n);
    for (let j = 0; j < n; j++) { verts.push(map[m.faceVerts[c + j]]); uvs.push(m.faceUVs[c + j]); }
  }
  return { positions, faceSizes: Uint8Array.from(sizes), faceVerts: Uint32Array.from(verts), faceUVs: Uint32Array.from(uvs), uvs: m.uvs };
}

/**
 * What an outer layer covers, for hiding the cloth under it (see hideUnder): its points and the body vertex under
 * each; per body vertex over the neck, trunk and arms (on the legs a coat's skirt swings away from them), how far off
 * the skin its innermost layer is; its open edges; and the height below which the trunk counts as the base of the
 * neck (4 cm under the neck's lowest point).
 */
export function outerCover(outer: PolyMesh, b: BodyFrame, turned?: Uint8Array) {
  // A collar and lapels turned back over the outer's own front lie on the outer, not over what it covers: they are
  // left out, so the cloth in the V between the lapels shows, and the V's edge (the lapels' roll line) is an open edge.
  const lapels = !!turned && turned.length === outer.positions.length / 3 && turned.some((x) => x);
  if (lapels) outer = withoutTurned(outer, turned!);
  // (Vertices the outer's points don't reach, deep in a crease, are left to the test along the normal in hideUnder.)
  const off = layerOff([outer.positions], b, false, 1).map((x) => (Number.isFinite(x) ? x : -Infinity));
  for (let v = 0; v < off.length; v++) if (!COVERABLE.includes(b.regions[v])) off[v] = -Infinity;
  let neck = Infinity;
  for (let v = 0; v < b.regions.length; v++) if (b.regions[v] === REGION.neck) neck = Math.min(neck, b.coords[v * 3 + 1]);
  const P = outer.positions, near = bodyUnder(P, b);
  // Its hem round the trunk, for keeping what hangs below it (hideUnder): in each of 96 directions about its centre,
  // the lowest of its cloth over the trunk within 5 cm of the skin. Not a sleeve's end hanging beside the hips: the
  // cloth reached along the faces from a cuff's edge without going over 20 cm from where it set out.
  const edge = edgesInward(outer, 0.4, b);
  const sleeveEnd = new Uint8Array(near.length);
  {
    const adj: number[][] = Array.from({ length: near.length }, () => []);
    for (let f = 0, c = 0; f < outer.faceSizes.length; c += outer.faceSizes[f], f++)
      for (let k = 0; k < outer.faceSizes[f]; k++) {
        const u = outer.faceVerts[c + k], w = outer.faceVerts[c + ((k + 1) % outer.faceSizes[f])];
        adj[u].push(w); adj[w].push(u);
      }
    const from = new Int32Array(near.length).fill(-1), queue: number[] = [];
    edge.pts.forEach((i, k) => { if (edge.cuff[k] && from[i] < 0) { from[i] = i; sleeveEnd[i] = 1; queue.push(i); } });
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q], o = from[i];
      for (const j of adj[i]) {
        if (from[j] >= 0 || Math.hypot(P[j * 3] - P[o * 3], P[j * 3 + 1] - P[o * 3 + 1], P[j * 3 + 2] - P[o * 3 + 2]) > 2) continue;
        from[j] = o; sleeveEnd[j] = 1; queue.push(j);
      }
    }
  }
  const A = 96, low = new Float32Array(A).fill(-Infinity);
  let cx = 0, cz = 0, n = 0;
  for (let i = 0; i < near.length; i++) if (near[i] >= 0 && !ARMS.includes(b.regions[near[i]])) { cx += P[i * 3]; cz += P[i * 3 + 2]; n++; }
  cx /= n || 1; cz /= n || 1;
  {
    const lo = new Float32Array(A).fill(Infinity);
    for (let i = 0; i < near.length; i++) {
      const u = near[i];
      if (u < 0 || sleeveEnd[i] || ARMS.includes(b.regions[u]) || Math.hypot(P[i * 3] - b.coords[u * 3], P[i * 3 + 1] - b.coords[u * 3 + 1], P[i * 3 + 2] - b.coords[u * 3 + 2]) > 0.5) continue;
      const q = ((Math.round((Math.atan2(P[i * 3 + 2] - cz, P[i * 3] - cx) / (2 * Math.PI)) * A) % A) + A) % A;
      lo[q] = Math.min(lo[q], P[i * 3 + 1]);
    }
    for (let k = 0; k < A; k++) if (Number.isFinite(lo[k])) low[k] = lo[k];
  }
  return { off, P, near, low, cx, cz, around: cloud(P, 0.5), far: cloud(P, 1.5), ray: faceRay(outer), edge, wide: edgesInward(outer, 0.8, b), cuffs: edgesInward(outer, 1.2, b, true), neck: neck - 0.4, lapels };
}

/**
 * The cloth under an outer layer without the faces the outer hides. A face goes when it comes through the outer (any
 * corner with outer cloth up to 4 cm further in along the body's normal: the outer lies just under it; in an open
 * front's opening and up to 4 cm in past its edge, only outer cloth on the corner's own line counts, as the front's
 * free edge beside it isn't behind it), or when each
 * of its corners lies over covered skin and under the outer cloth. Under means either of: no more than 1.5 cm outside
 * the outer's innermost layer over the same skin (cloth the outer is meant to cover, where the fit leaves it a little
 * out), or with outer cloth up to 10 cm further out along the body's normal, within 2 cm of the line, over skin within
 * 15 cm (round an armhole, where the outer's sleeve lies over the inner top's body; under a roomy hem).
 *
 * Within 4 cm of the outer's open edges, cloth under it still goes once it lies past the edge into the outer: inside a
 * hem, a cuff or a neckline (where it would show as a sliver as the layers move), and over 4 cm in past an open
 * front's edge (nearer that, the cut would show through the opening, also where the front stands well off the body and
 * at a hem's corner beside it); up to 8 cm from an open front's edge, cloth goes only with outer cloth out along its
 * normal, as the front stands off the body over the opening. Round the back and sides of the base of the
 * neck, cloth with outer cloth in a cone out along the normal goes too (a collar inside a hood); where it goes, the skin under
 * it is marked in `shown`, to show again. A sleeve's end that would show round a cuff goes as well. Under an outer
 * flagged `cuffsShow` (a sweater over a shirt), the cloth within 4 cm down inside its neckline and its cuffs stays,
 * tucked in under it, and the collar above the neckline stays as made. `collar`: the part
 * is a top's collar, which goes whole or not at all.
 */
export function hideUnder(m: PolyMesh, cover: ReturnType<typeof outerCover> & { cuffsShow?: boolean }, b: BodyFrame, shown?: Uint8Array, collar = false): PolyMesh {
  const P = m.positions, near = bodyUnder(P, b), hidden = new Uint8Array(near.length), wrist = new Uint8Array(near.length), through = new Uint8Array(near.length), { P: O, near: on } = cover, N = b.normals, C = b.coords;
  // Outer cloth along the point's normal, from `lo` to `hi` (decimetres, outward), within 2 cm of the line, over skin
  // within 15 cm.
  // Out from the skin (hi > 0), the cloth must lie on both sides of the line, across the body: a cord (a drawstring)
  // hanging in front of the point doesn't cover it.
  const along = (i: number, v: number, lo: number, hi: number, straight = false, own = false) => {
    const nx = N[v * 3], ny = N[v * 3 + 1], nz = N[v * 3 + 2];
    // Across the body: the normal crossed with up.
    let tx = -nz, tz = nx;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl; tz /= tl;
    const over = (j: number) => { const u = on[j]; return u >= 0 && Math.hypot(C[u * 3] - C[v * 3], C[u * 3 + 1] - C[v * 3 + 1], C[u * 3 + 2] - C[v * 3 + 2]) < 1.5; };
    // Rays 1.5 cm to either side of the point, across the body, must both meet outer cloth (and, `straight`, the ray
    // from the point itself).
    if (hi > 0) return (straight ? [-0.15, 0, 0.15] : [-0.15, 0.15]).every((k) => cover.ray(P[i * 3] + k * tx, P[i * 3 + 1], P[i * 3 + 2] + k * tz, nx, ny, nz, lo, hi, over));
    // In from the point, its faces as well as its points: between the rows of a coarse band (a hoodie's rib hem), the
    // points can lie further off the line than the cloth they span. `own`: the faces on the point's own line only.
    if (cover.ray(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], nx, ny, nz, lo, hi, over)) return true;
    if (own) return false;
    let hit = false;
    cover.around(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], (j) => {
      if (hit || on[j] < 0) return;
      const wx = O[j * 3] - P[i * 3], wy = O[j * 3 + 1] - P[i * 3 + 1], wz = O[j * 3 + 2] - P[i * 3 + 2], a = wx * nx + wy * ny + wz * nz;
      if (a < lo || a > hi || Math.hypot(wx - a * nx, wy - a * ny, wz - a * nz) > 0.2) return;
      const u = on[j];
      hit = Math.hypot(C[u * 3] - C[v * 3], C[u * 3 + 1] - C[v * 3 + 1], C[u * 3 + 2] - C[v * 3 + 2]) < 1.5;
    });
    return hit;
  };
  // Outer cloth out along the point's normal within a cone (2 cm across at the point, widening by 1 cm for every 2 cm
  // out, to 15 cm): a hood behind the neck.
  const inCone = (i: number, v: number) => {
    let hit = false;
    const nx = N[v * 3], ny = N[v * 3 + 1], nz = N[v * 3 + 2];
    cover.far(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], (j) => {
      if (hit) return;
      const wx = O[j * 3] - P[i * 3], wy = O[j * 3 + 1] - P[i * 3 + 1], wz = O[j * 3 + 2] - P[i * 3 + 2], a = wx * nx + wy * ny + wz * nz;
      if (a > 0.02 && a < 1.5 && Math.hypot(wx - a * nx, wy - a * ny, wz - a * nz) < 0.2 + a / 2) hit = true;
    });
    return hit;
  };
  // Draws a point in along the normal to 4 mm inside the outer's innermost layer over the same skin where it lies
  // further out (not closer than 1 mm to the skin); over skin the outer's layer wasn't measured on, its innermost point
  // over skin within 3 cm.
  // Under a sweater over a shirt (`cuffsShow`): its neckline's top all round the neck, in 32 slices about the neck's
  // centre (the highest outer cloth within 14 cm of it, from 10 cm under the base of the neck up), whether the rib
  // there is a raw edge or a fold.
  let rim: { cx: number; cz: number; top: Float32Array } | undefined;
  const SL = 32, rimBin = (x: number, z: number) => (Math.floor(((Math.atan2(x - rim!.cx, z - rim!.cz) / Math.PI + 1) / 2) * SL) + SL) % SL;
  if (cover.cuffsShow) {
    let cx = 0, cz = 0, n = 0;
    for (let v = 0; v < b.regions.length; v++) if (b.regions[v] === REGION.neck) { cx += C[v * 3]; cz += C[v * 3 + 2]; n++; }
    if (n) {
      rim = { cx: cx / n, cz: cz / n, top: new Float32Array(SL).fill(-Infinity) };
      for (let j = 0; j < O.length / 3; j++) {
        const oy = O[j * 3 + 1];
        if (oy < cover.neck - 0.6 || Math.hypot(O[j * 3] - rim.cx, O[j * 3 + 2] - rim.cz) > 1.4) continue;
        const k = rimBin(O[j * 3], O[j * 3 + 2]);
        if (oy > rim.top[k]) rim.top[k] = oy;
      }
    }
  }
  const tuck = (i: number, v: number) => {
    let inner = cover.off[v];
    if (!Number.isFinite(inner))
      cover.around(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], (j) => {
        const u = on[j];
        if (u >= 0 && Math.hypot(C[u * 3] - C[v * 3], C[u * 3 + 1] - C[v * 3 + 1], C[u * 3 + 2] - C[v * 3 + 2]) < 0.3) inner = Math.min(Number.isFinite(inner) ? inner : Infinity, offset(O, j, u, b));
      });
    const off = offset(P, i, v, b), under = inner - 0.04;
    if (Number.isFinite(inner) && off > under) {
      const d = Math.max(under, Math.min(off, 0.01)) - off;
      for (let k = 0; k < 3; k++) P[i * 3 + k] += d * N[v * 3 + k];
    }
  };
  for (let i = 0; i < near.length; i++) {
    const v = near[i];
    if (v < 0) continue;
    // A sleeve's end round a long sleeve's cuff (a shirt's under a hoodie's), up to 6 cm beyond it, and over the hand
    // inside it: it would show round the wrist. The skin under it shows again.
    if (ARMS.includes(b.regions[v])) {
      // Under an outer whose cuffs the sleeve under it shows past (`cuffsShow`, a sweater's over a shirt's), the sleeve
      // past the outer's cuff, towards the hand, stays: over 1 mm beyond the nearest long sleeve's cuff within 12 cm.
      // Within 8 cm inside that cuff, it stays too, drawn in along the normal to 4 mm inside the outer's innermost layer
      // over the same skin where it lies further out (a shirt's cuff, stiffer and wider than a sweater's rib; not
      // closer than 1 mm to the skin): its faces down to the cloth past the cuff tuck under the outer's.
      if (cover.cuffsShow) {
        const c = cover.cuffs(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
        const past = c ? (P[i * 3] - c.at[0]) * c.inward[0] + (P[i * 3 + 1] - c.at[1]) * c.inward[1] + (P[i * 3 + 2] - c.at[2]) * c.inward[2] : Infinity;
        if (past < -0.01) continue;
        if (past < 0.8) { tuck(i, v); continue; }
      }
      const e = cover.edge(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      const past = e?.cuff ? (P[i * 3] - e.at[0]) * e.inward[0] + (P[i * 3 + 1] - e.at[1]) * e.inward[1] + (P[i * 3 + 2] - e.at[2]) * e.inward[2] : NaN;
      // (Not under an outer whose cuffs the sleeve under it shows past, `cuffsShow`, a sweater's over a shirt's: there
      // the sleeve past its cuff stays, and inside it goes as under the rest of the outer.)
      if (e?.wrist && !cover.cuffsShow && past > -0.6 && (past <= 0.02 || b.regions[v] === REGION.hand)) { hidden[i] = 1; wrist[i] = 1; continue; }
    }
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    // Under a turned-back collar and lapels (a jacket's), cloth from the base of the neck up stays (a shirt's collar,
    // which the jacket's collar lies round): cut along the faces it would show as notches where the jacket's collar
    // crosses it. Behind the neck it goes as under a hood.
    if (cover.lapels && y > cover.neck + 0.4) {
      if (N[v * 3 + 2] < -0.5 && (b.regions[v] === REGION.neck || b.regions[v] === REGION.torso) && inCone(i, v)) hidden[i] = 1;
      continue;
    }
    // Under a sweater over a shirt (`cuffsShow`), the cloth within 4 cm down inside its neckline stays, tucked in under
    // it as a shirt's sleeve inside its cuff: where the neckline's rib stands off the neck, the inner top shows down
    // inside it, not the skin.
    if (rim && (b.regions[v] === REGION.neck || b.regions[v] === REGION.torso)) {
      const r = Math.hypot(x - rim.cx, z - rim.cz), top = rim.top[rimBin(x, z)];
      // Above the rib it is the shirt's collar, which stands round the neck as made; within 4 cm down inside it, the
      // cloth stays, tucked under it.
      if (r < 1.4 && y > top) continue;
      if (r < 1.4 && y > top - 0.4) { tuck(i, v); continue; }
    }
    // How far in past an open front's edge within 8 cm (Infinity with none): nearer than 4 cm, the cut would show
    // through the opening, where the front stands off the body.
    const f = cover.wide(x, y, z), front = !!f && !f.cuff && f.upright >= 0.6;
    const pastFront = front ? (x - f.at[0]) * f.inward[0] + (y - f.at[1]) * f.inward[1] + (z - f.at[2]) * f.inward[2] : Infinity;
    // Through the outer anywhere (a top's hem hanging over the thighs, out past a hoodie's band), otherwise only over
    // the skin the outer covers. In an open front's opening, only with the outer on the point's own line: the front's
    // free edge beside it (on the inner slope of the bust) isn't behind it.
    if (along(i, v, -0.4, 0, false, pastFront < 0.4)) { hidden[i] = through[i] = 1; continue; }
    if (!COVERABLE.includes(b.regions[v])) continue;
    const under = offset(P, i, v, b) < cover.off[v] + 0.15 || along(i, v, 0, 1);
    const e = cover.edge(x, y, z);
    if (e) {
      // How far past the edge into the outer. A cuff leads up the sleeve. A ring's edge round the trunk (a hem, a
      // neckline) leads up or down the body: cloth above a hem is inside it. An open front's edge leads across.
      const ring = e.cuff || e.upright < 0.6;
      const past = ring && !e.cuff ? y - e.at[1] : (x - e.at[0]) * e.inward[0] + (y - e.at[1]) * e.inward[1] + (z - e.at[2]) * e.inward[2];
      // Inside a hem or a cuff is under it too where it lies within the edge's width; and just below a hem (up to
      // 1.5 cm), within its width, is a sliver that would show under it. High on the chest (a V neck's tip, where a
      // collar's facing ends inside it), cloth goes only with the outer's cloth out over it and to either side: the cloth
      // in the V shows.
      // Above a hem, cloth beside an open front's edge (a hem's corner) shows in the opening as it does higher up.
      const within = ring && offset(P, i, v, b) < e.off + 0.02, high = !e.cuff && e.at[1] > cover.neck - 3;
      if (past > (ring ? 0.02 : 0.4) && (under || within) && (!high || along(i, v, 0, 1, true)) && (!ring || e.cuff || high || pastFront > 0.4)) hidden[i] = 1;
      else if (within && !e.cuff && e.inward[1] > 0 && past > -0.15 && !high) hidden[i] = 1;
    } else {
      // Further from an open front's edge (up to 8 cm away, the front standing well off the body), 4 cm or more in
      // past it and only with outer cloth out along the normal: cloth in the opening lies over skin the outer covers
      // just inside its edge.
      if (front ? pastFront > 0.4 && along(i, v, 0, 1) : under) hidden[i] = 1;
    }
    if (!hidden[i] && y > cover.neck && N[v * 3 + 2] < 0.2 && (b.regions[v] === REGION.neck || b.regions[v] === REGION.torso) && inCone(i, v)) hidden[i] = 1;
  }
  // Cloth below the outer's hem (its lowest cloth round the trunk in that direction, `low`), more than 3 mm, on a top
  // that hangs on over 2 cm below the hem there (a tank longer than a cropped jacket): nothing covers it, though skin under the
  // outer's band, drawn in, may be the skin under it too. It stays, or it would leave a strip of holes under the hem.
  {
    const A = cover.low.length, lowest = new Float32Array(A).fill(Infinity);
    const bin = (i: number) => ((Math.round((Math.atan2(P[i * 3 + 2] - cover.cz, P[i * 3] - cover.cx) / (2 * Math.PI)) * A) % A) + A) % A;
    const trunk = (i: number) => near[i] >= 0 && !ARMS.includes(b.regions[near[i]]);
    for (let i = 0; i < near.length; i++) if (trunk(i)) lowest[bin(i)] = Math.min(lowest[bin(i)], P[i * 3 + 1]);
    for (let i = 0; i < near.length; i++) {
      if (!hidden[i] || !trunk(i)) continue;
      const k = bin(i), y = P[i * 3 + 1];
      if (lowest[k] >= cover.low[k] - 0.2) continue;
      if (y < cover.low[k] - 0.03) hidden[i] = through[i] = 0;
      else if (y < cover.low[k] + 0.1) through[i] = 0;
    }
  }
  if (!hidden.some(Boolean)) return m;
  // A collar (a separate part of a generated top) goes whole once a third of it would, or stays as it is.
  if (collar) {
    let n = 0;
    for (const h of hidden) n += h;
    if (n < near.length / 3) return m;
    hidden.fill(1);
  }
  // Specks left among hidden cloth (a few points the tests miss, which would keep every face round them) go too.
  dropSpecks(m, hidden, 12);
  if (shown) for (let i = 0; i < near.length; i++) if (hidden[i] && near[i] >= 0 && (wrist[i] || P[i * 3 + 1] > cover.neck)) shown[near[i]] = 1;
  return compact(m, (_f, c) => !c.every((v) => hidden[v]) && !c.some((v) => through[v]));
}

/** Marks as hidden the kept points of `m` in pieces of at most `most` points joined along its faces. */
function dropSpecks(m: PolyMesh, hidden: Uint8Array, most: number) {
  const n = hidden.length, up = Int32Array.from({ length: n }, (_, i) => i);
  const root = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let f = 0, c = 0; f < m.faceSizes.length; c += m.faceSizes[f], f++)
    for (let k = 0; k < m.faceSizes[f]; k++) {
      const a = m.faceVerts[c + k], d = m.faceVerts[c + ((k + 1) % m.faceSizes[f])];
      if (!hidden[a] && !hidden[d]) up[root(a)] = root(d);
    }
  const size = new Map<number, number>();
  for (let i = 0; i < n; i++) if (!hidden[i]) size.set(root(i), (size.get(root(i)) ?? 0) + 1);
  for (let i = 0; i < n; i++) if (!hidden[i] && size.get(root(i))! <= most) hidden[i] = 1;
}

/**
 * Tucks a top (`P`, its body vertices `near`) into the bottom worn under it (`bottom`, its points, and `faces`, its
 * faces where known): round the waist,
 * read as the bottom's top edge by direction round its centre, the top is drawn in along the body's normal to 3 mm
 * inside the bottom's innermost layer there, fully to 5 mm above the edge and eased out by 3 cm above it, where the cloth blouses out a little. Its
 * sleeves are left as they are. Returns, per point, how deep under the edge it lies (`depth`, decimetres, 0 above it),
 * for the caller to cut away what lies well inside, and how far it is drawn in (`pull`, 0 to 1 once under the edge).
 *
 * `half`: a half tuck, only the wearer's left front tail going in. From just left of centre front to the left side the
 * cloth is tucked as above; right of centre front, and from the left side round to the back, it hangs as it was
 * (outside the bottom). Between, over about 45 degrees at centre front and 80 from the side to the back, its hem rises from where
 * it hangs to the waistband: below the edge, cloth deeper than the hem's drop times the share left out goes in, so
 * the hem runs across in a slant, as the tail pulled into the waistband draws it.
 */
export function tuckInto(P: Float32Array, near: Int32Array, bottom: Float32Array, b: BodyFrame, half = false, faces?: Pick<PolyMesh, 'faceSizes' | 'faceVerts'>, own?: Pick<PolyMesh, 'faceSizes' | 'faceVerts'>): { depth: Float32Array; pull: Float32Array } {
  const A = 48, ease = 0.3;
  // The bottom's cloth, without points left inside the body (more than 1 cm under the skin): a sewn piece can keep a
  // few there, gathered out of sight, and they are no part of its waistband.
  const nearB = bodyUnder(bottom, b);
  const offB = Float32Array.from(nearB, (u, j) => (u < 0 ? Infinity : offset(bottom, j, u, b)));
  const cloth = (j: number) => offB[j] > -0.1;
  let hi = -Infinity;
  for (let i = 1; i < bottom.length; i += 3) if (cloth((i - 1) / 3)) hi = Math.max(hi, bottom[i]);
  // The waist's centre: the middle of the bottom's top 3 cm.
  let cx = 0, cz = 0, n = 0;
  for (let i = 0; i < bottom.length; i += 3) if (bottom[i + 1] > hi - 0.3 && cloth(i / 3)) { cx += bottom[i]; cz += bottom[i + 2]; n++; }
  const depth = new Float32Array(near.length), pull = new Float32Array(near.length);
  if (!n) return { depth, pull };
  cx /= n; cz /= n;
  const angle = (x: number, z: number) => ((Math.atan2(z - cz, x - cx) / (2 * Math.PI)) * A + A) % A;
  // The top edge by direction, among the bottom's points near the waist (not its legs): the highest in each. Given the
  // bottom's faces, along its edges too, a point every few millimetres, so a coarse waistband (round the back, a
  // direction can hold only a point or two, lower ones) still gives its top's line between its points.
  const edge = new Float32Array(A).fill(-Infinity);
  const mark = (x: number, y: number, z: number) => { if (y < hi - 1.5) return; const k = Math.round(angle(x, z)) % A; if (y > edge[k]) edge[k] = y; };
  for (let i = 0; i < bottom.length; i += 3) if (cloth(i / 3)) mark(bottom[i], bottom[i + 1], bottom[i + 2]);
  for (let f = 0, c = 0; faces && f < faces.faceSizes.length; c += faces.faceSizes[f], f++)
    for (let k = 0; k < faces.faceSizes[f]; k++) {
      const u = faces.faceVerts[c + k] * 3, w = faces.faceVerts[c + ((k + 1) % faces.faceSizes[f])] * 3;
      if ((bottom[u + 1] < hi - 1.5 && bottom[w + 1] < hi - 1.5) || !cloth(u / 3) || !cloth(w / 3)) continue;
      const len = Math.hypot(bottom[w] - bottom[u], bottom[w + 1] - bottom[u + 1], bottom[w + 2] - bottom[u + 2]);
      if (len > 0.4) continue;
      const steps = Math.ceil(len / 0.03);
      for (let t = 1; t < steps; t++) { const r = t / steps; mark(bottom[u] + (bottom[w] - bottom[u]) * r, bottom[u + 1] + (bottom[w + 1] - bottom[u + 1]) * r, bottom[u + 2] + (bottom[w + 2] - bottom[u + 2]) * r); }
    }
  for (let k = 0; k < A; k++) if (!Number.isFinite(edge[k])) edge[k] = hi;
  // A belt loop stands over the band in a direction or two: where a direction is over 1.5 cm above the middle of those
  // round it, it takes that instead.
  const median = (t: Float32Array) => Float32Array.from(t, (_, k) => { const w: number[] = []; for (let d = -3; d <= 3; d++) w.push(t[(k + d + A) % A]); return w.sort((x, y) => x - y)[3]; });
  const mid = median(edge);
  for (let k = 0; k < A; k++) if (edge[k] > mid[k] + 0.15) edge[k] = mid[k];
  const smooth = (t: Float32Array) => Float32Array.from(t, (_, k) => { let s = 0; for (let d = -2; d <= 2; d++) s += t[(k + d + A) % A]; return s / 5; });
  const top = smooth(edge);
  // How far in the bottom's innermost layer is round the waistband, by direction: the least over the skin just under
  // its edge.
  const inner = new Float32Array(b.coords.length / 3).fill(Infinity);
  nearB.forEach((v, j) => { if (v >= 0 && cloth(j) && offB[j] <= 0.6) inner[v] = Math.min(inner[v], offB[j]); });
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
  const inB = cloud(bottom, 0.4);
  const sm = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
  // The share of the tuck round the waist: 1 throughout, or for a half tuck, the wearer's left front (+x) only. From
  // centre front (0) round towards the left side (pi/2).
  const share = (x: number, z: number) => {
    if (!half) return 1;
    const t = Math.atan2(x - cx, z - cz);
    return sm((t + 0.5) / 0.8) * (1 - sm((t - 0.9) / 1.4));
  };
  // How far the hem hangs below the edge, at most.
  let drop = 0;
  for (let i = 0; half && i < near.length; i++) if (near[i] >= 0 && trunk.includes(b.regions[near[i]])) drop = Math.max(drop, at(top, angle(P[i * 3], P[i * 3 + 2])) - P[i * 3 + 1]);
  // A half tuck's slant (where it runs over 1 cm under the edge) runs through points of the cloth, not across its faces
  // (which would show their steps where the cloth meets the bottom): along every edge of the cloth that crosses it, the
  // end nearer it is moved along the edge onto the crossing. Where it turns steep (from the side round to the back), a
  // point moved straight up or down onto it would go far; along the edge it stays on the cloth.
  const slantAt = (i: number) => {
    const v = near[i];
    if (v < 0 || !trunk.includes(b.regions[v])) return NaN;
    const e = at(top, angle(P[i * 3], P[i * 3 + 2])), share0 = share(P[i * 3], P[i * 3 + 2]), y = P[i * 3 + 1];
    return y < e && share0 > 0 && (1 - share0) * drop > (own ? 0.02 : 0.1) ? e - (1 - share0) * drop : NaN;
  };
  const onLine = new Uint8Array(near.length);
  if (half && own && drop > 0.1) {
    const g = new Float32Array(near.length);
    for (let i = 0; i < near.length; i++) { const sl = slantAt(i); g[i] = Number.isFinite(sl) ? P[i * 3 + 1] - sl : NaN; }
    for (let f = 0, c = 0; f < own.faceSizes.length; c += own.faceSizes[f], f++)
      for (let k = 0; k < own.faceSizes[f]; k++) {
        const u = own.faceVerts[c + k], w = own.faceVerts[c + ((k + 1) % own.faceSizes[f])];
        if (!(g[u] * g[w] < 0)) continue;
        const m = Math.abs(g[u]) <= Math.abs(g[w]) ? u : w;
        if (onLine[m] || onLine[m === u ? w : u]) continue;
        const t = g[u] / (g[u] - g[w]);
        if (Math.hypot(P[w * 3] - P[u * 3], P[w * 3 + 1] - P[u * 3 + 1], P[w * 3 + 2] - P[u * 3 + 2]) > 0.5) continue;
        for (let d = 0; d < 3; d++) P[m * 3 + d] = P[u * 3 + d] + (P[w * 3 + d] - P[u * 3 + d]) * t;
        onLine[m] = 1;
      }
  }
  for (let i = 0; i < near.length; i++) {
    const v = near[i];
    if (v < 0 || !trunk.includes(b.regions[v])) continue;
    const a = angle(P[i * 3], P[i * 3 + 2]), e = at(top, a), share0 = share(P[i * 3], P[i * 3 + 2]);
    let y = P[i * 3 + 1];
    // On the slant: the points moved onto it above, and any others within 3 mm of it (put on it); those on it are laid
    // just outside the bottom's cloth, so it is their line that shows, and those under it go in.
    const slant = half && y < e && share0 > 0 && (1 - share0) * drop > (own ? 0.02 : 0.1) ? e - (1 - share0) * drop : undefined;
    const on = slant !== undefined && (!!onLine[i] || Math.abs(y - slant) < (own ? 0.03 : 0.08));
    if (on) P[i * 3 + 1] = y = slant!;
    // Above the edge, the share; below it, in where the cloth lies deeper than the hem's slant (over 2 cm).
    const q = !half || y >= e ? share0 : share0 <= 0 ? 0 : slant !== undefined ? (on || y < slant ? 1 : 0) : sm((e - y - (1 - share0) * drop) / 0.2 + 1);
    // Round the sides and back, where the cloth hangs further out than the bottom, it is held in 1 cm further up before
    // it eases out and blouses: a face starting out from right on the edge would cross the waistband's lip.
    const front = Math.max(0, (P[i * 3 + 2] - cz) / (Math.hypot(P[i * 3] - cx, P[i * 3 + 2] - cz) || 1)), up = 0.1 * (1 - front);
    if (y > e + up + ease || q <= 0) continue;
    depth[i] = Math.max(0, e - y) * q;
    const w = Math.min(1, Math.max(0, (e + up + ease - y) / (ease - 0.05))), s = w * w * (3 - 2 * w) * q;
    pull[i] = s;
    // Under the waistband's depth, and under the bottom's own cloth where it sits closer lower down (its nearest points
    // by distance: not every body vertex has one of its own).
    let local = inner[v];
    inB(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], (j) => { if (cloth(j)) local = Math.min(local, offB[j]); });
    const d = offset(P, i, v, b), want = on ? Math.max(0.012, local + (own ? 0.01 : -0.005)) : Math.max(0.012, Math.min(at(to, a), local - 0.03));
    // Above the edge the cloth blouses: it eases out a few millimetres, most about 1 cm up and gone by 5 cm, as
    // fabric does where it is pulled down into a waistband; more at the back and sides (9 mm) than the front (4 mm).
    const h = y - e - up;
    const rise = Math.min(1, Math.max(0, h / 0.08)), fall = Math.min(1, Math.max(0, (h - 0.12) / 0.38));
    const blouse = h > 0 ? q * (0.09 - 0.05 * front) * rise * rise * (3 - 2 * rise) * (1 - fall * fall * (3 - 2 * fall)) : 0;
    const by = (d > want ? (want - d) * s : 0) + blouse;
    if (by) for (let k = 0; k < 3; k++) P[i * 3 + k] += by * b.normals[v * 3 + k];
  }
  return { depth, pull };
}

/**
 * Sets a belt (`P`, decimetres) in a bottom's waistband (`bottom`, its points): round the waist, angle by angle, the
 * belt is raised or lowered so its top edge lies `inset` below the waistband's top, and it is laid round the bottom's
 * outline at its new height `gap` out (its own relief, a buckle or a keeper, kept on top). Where a top hangs over the
 * bottom there (worn out, or the right side of a half tuck; `over`, its points), the belt stays under it; a tucked top
 * lies inside the bottom and the belt goes over both. Its belt loops (`loops`, from the piece) move out over the belt; true
 * when they did. With loops the belt's top lies 2 mm under the band's top (`inset` unset), so it keeps inside the loops'
 * feet sewn under the band.
 */
export function intoWaistband(P: Float32Array, bottom: Float32Array, over: Float32Array[] = [], loops?: Uint8Array, inset?: number, gap = 0.03): boolean {
  const A = 48, n = P.length / 3;
  const sewn = loops?.length === bottom.length / 3 && loops.some(Boolean);
  inset ??= sewn ? 0.02 : 0.05;
  let top = -Infinity;
  for (let i = 1; i < bottom.length; i += 3) top = Math.max(top, bottom[i]);
  // The waist's centre, from the bottom's top 1.5 dm.
  let cx = 0, cz = 0, c = 0;
  for (let i = 0; i < bottom.length; i += 3) if (bottom[i + 1] > top - 1.5) { cx += bottom[i]; cz += bottom[i + 2]; c++; }
  if (!c || !n) return false;
  cx /= c; cz /= c;
  const angle = (x: number, z: number) => (((Math.atan2(x - cx, z - cz) / (2 * Math.PI)) * A) % A + A) % A;
  const bin = (x: number, z: number) => Math.round(angle(x, z)) % A;
  /** Per angle, filled where empty from the nearest filled angles and smoothed round. */
  const round = (v: Float64Array, passes: number) => {
    const ok = [...v].map(Number.isFinite);
    if (!ok.some(Boolean)) return false;
    for (let a = 0; a < A; a++) if (!ok[a]) {
      let l = 1; while (!ok[(a - l + A) % A]) l++;
      let r = 1; while (!ok[(a + r) % A]) r++;
      v[a] = (v[(a - l + A) % A] * r + v[(a + r) % A] * l) / (l + r);
    }
    for (let k = 0; k < passes; k++) { const w = Float64Array.from(v); for (let a = 0; a < A; a++) v[a] = (w[(a + A - 1) % A] + 2 * w[a] + w[(a + 1) % A]) / 4; }
    return true;
  };
  const at = (v: Float64Array, x: number, z: number) => { const t = angle(x, z), a = Math.floor(t) % A, f = t - Math.floor(t); return v[a] * (1 - f) + v[(a + 1) % A] * f; };
  // Height: the waistband's top and the belt's, angle by angle.
  const band = new Float64Array(A).fill(-Infinity), belt = new Float64Array(A).fill(-Infinity);
  for (let i = 0; i < bottom.length; i += 3) { const a = bin(bottom[i], bottom[i + 2]); band[a] = Math.max(band[a], bottom[i + 1]); }
  for (let i = 0; i < n; i++) { const a = bin(P[i * 3], P[i * 3 + 2]); belt[a] = Math.max(belt[a], P[i * 3 + 1]); }
  for (const v of [band, belt]) for (let a = 0; a < A; a++) if (v[a] === -Infinity) v[a] = NaN;
  if (!round(band, 3) || !round(belt, 2)) return false;
  const lift = new Float64Array(A);
  for (let a = 0; a < A; a++) lift[a] = Math.max(-2, Math.min(2, band[a] - inset - belt[a]));
  for (let i = 0; i < n; i++) P[i * 3 + 1] += at(lift, P[i * 3], P[i * 3 + 2]);
  // Round: the belt moves out or in as made, `gap` outside the bottom's outline, or under a top worn out over it.
  const lo = new Float64Array(A).fill(Infinity), hi = new Float64Array(A).fill(-Infinity);
  for (let i = 0; i < n; i++) { const a = bin(P[i * 3], P[i * 3 + 2]), y = P[i * 3 + 1]; lo[a] = Math.min(lo[a], y); hi[a] = Math.max(hi[a], y); }
  for (let a = 0; a < A; a++) { if (lo[a] === Infinity) lo[a] = NaN; if (hi[a] === -Infinity) hi[a] = NaN; }
  if (!round(lo, 0) || !round(hi, 0)) return false;
  // At three heights across the belt (its bottom edge, middle and top), per angle: the bottom's outline there and the
  // belt's own innermost point, so the belt follows the waistband's taper and keeps its relief.
  const T = [0, 0.5, 1], H = 0.1, out = T.map(() => new Float64Array(A).fill(NaN)), own = T.map(() => new Float64Array(A).fill(Infinity));
  // Across the belt, read between angles (not by the nearest one), or the belt steps where its height range changes,
  // as beside a buckle taller than the strap.
  const level = (y: number, x: number, z: number) => { const l = at(lo, x, z), h = at(hi, x, z); return h > l ? Math.min(1, Math.max(0, (y - l) / (h - l))) : 0.5; };
  // Belt loops (`loops`, each point's share of standing off the band, as sewn): the belt lies on the band, under them.
  const F = 144, fine = (x: number, z: number) => Math.round((angle(x, z) / A) * F) % F;
  const loop = loops?.length === bottom.length / 3 ? loops : new Uint8Array(bottom.length / 3);
  for (let i = 0; i < bottom.length; i += 3) {
    if (loop[i / 3]) continue;
    const a = bin(bottom[i], bottom[i + 2]), d = Math.hypot(bottom[i] - cx, bottom[i + 2] - cz);
    T.forEach((t, k) => { if (Math.abs(bottom[i + 1] - (lo[a] + t * (hi[a] - lo[a]))) < H && !(out[k][a] >= d)) out[k][a] = d; });
  }
  for (let i = 0; i < n; i++) {
    const a = bin(P[i * 3], P[i * 3 + 2]), t = level(P[i * 3 + 1], P[i * 3], P[i * 3 + 2]), d = Math.hypot(P[i * 3] - cx, P[i * 3 + 2] - cz);
    T.forEach((tk, k) => { if (Math.abs(t - tk) <= 0.3) own[k][a] = Math.min(own[k][a], d); });
  }
  for (const v of own) for (let a = 0; a < A; a++) if (v[a] === Infinity) v[a] = NaN;
  // A plain strap has points only along its edges: across its middle it lies between them, so what is there (a prong,
  // a tail's tip) is relief on it, never the strap itself; where a level has nothing, it lies between the others.
  for (let a = 0; a < A; a++) {
    if (Number.isFinite(own[0][a]) && Number.isFinite(own[2][a])) own[1][a] = Math.min(Number.isFinite(own[1][a]) ? own[1][a] : Infinity, (own[0][a] + own[2][a]) / 2);
    const has = own.map((v) => Number.isFinite(v[a]));
    if (has.every(Boolean) || !has.some(Boolean)) continue;
    const known = own.filter((_, k) => has[k]).map((v) => v[a]), mid = known.reduce((s, x) => s + x, 0) / known.length;
    own.forEach((v, k) => { if (!has[k]) v[a] = mid; });
  }
  // A pocket's lip or a seam standing out in a direction or two would put a kink in the belt: the outline is the middle
  // of the five directions round each.
  for (const v of out) { const w = Float64Array.from(v); for (let a = 0; a < A; a++) { const r = [-2, -1, 0, 1, 2].map((d) => w[(a + d + A) % A]).filter(Number.isFinite).sort((x, y) => x - y); if (r.length) v[a] = r[r.length >> 1]; } }
  if (!out.every((v) => round(v, 2)) || !own.every((v) => round(v, 1))) return false;
  const shift = T.map((_, k) => { const v = new Float64Array(A); for (let a = 0; a < A; a++) v[a] = out[k][a] + gap - own[k][a]; round(v, 3); return v; });
  // A top hanging over the bottom across the belt's height: the belt stays under it. It is told by its cloth outside
  // the belt's lower three quarters (a curved shirttail rises at the sides, so it may cover only the belt's upper part
  // there), as a top tucked in bulges only over the waistband's top edge.
  const hang = new Float64Array(A).fill(Infinity);
  for (const Q of over) for (let i = 0; i < Q.length; i += 3) {
    const a = bin(Q[i], Q[i + 2]);
    if (!(Q[i + 1] > lo[a] - 0.05 && Q[i + 1] < hi[a])) continue;
    const d = Math.hypot(Q[i] - cx, Q[i + 2] - cz);
    if (d > Math.max(out[0][a], out[1][a], out[2][a]) + 0.005) hang[a] = Math.min(hang[a], d);
  }
  // A top worn out may lie so close over the waistband that it is not told above: it is still worn out where, below the
  // belt, its cloth lies outside the bottom's (a tucked top lies inside it there); the belt then goes in under it.
  const below = new Float64Array(A).fill(-Infinity), topBelow = new Float64Array(A).fill(-Infinity);
  const under = (y: number, a: number) => y < lo[a] - 0.05 && y > lo[a] - 0.5;
  for (let i = 0; i < bottom.length; i += 3) {
    if (loop[i / 3]) continue;
    const a = bin(bottom[i], bottom[i + 2]);
    if (under(bottom[i + 1], a)) below[a] = Math.max(below[a], Math.hypot(bottom[i] - cx, bottom[i + 2] - cz));
  }
  for (const Q of over) for (let i = 0; i < Q.length; i += 3) {
    const a = bin(Q[i], Q[i + 2]);
    if (under(Q[i + 1], a)) topBelow[a] = Math.max(topBelow[a], Math.hypot(Q[i] - cx, Q[i + 2] - cz));
  }
  for (let a = 0; a < A; a++)
    if (!Number.isFinite(hang[a]) && Number.isFinite(below[a]) && topBelow[a] > below[a] - 0.005) hang[a] = Math.max(out[0][a], out[1][a], out[2][a]) + 0.01;
  // Under such a top, each belt point also keeps under the top's own nearest cloth (within 2 cm round it), as the top
  // dips between the directions read above.
  const G = 0.2, grid = new Map<string, number[]>(), gk = (x: number, y: number, z: number) => `${Math.floor(x / G)},${Math.floor(y / G)},${Math.floor(z / G)}`;
  for (const Q of over) for (let i = 0; i < Q.length; i += 3) {
    const a = bin(Q[i], Q[i + 2]);
    if (!Number.isFinite(hang[a]) || Q[i + 1] < lo[a] - 0.3 || Q[i + 1] > hi[a] + 0.3) continue;
    const k = gk(Q[i], Q[i + 1], Q[i + 2]); (grid.get(k) ?? grid.set(k, []).get(k)!).push(Math.hypot(Q[i] - cx, Q[i + 2] - cz), Q[i], Q[i + 1], Q[i + 2]);
  }
  const nearTop = (x: number, y: number, z: number) => {
    let m = Infinity; const gx = Math.floor(x / G), gy = Math.floor(y / G), gz = Math.floor(z / G);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const c = grid.get(`${gx + dx},${gy + dy},${gz + dz}`); if (!c) continue;
      for (let j = 0; j < c.length; j += 4) if (Math.hypot(c[j + 1] - x, c[j + 3] - z) < G && Math.abs(c[j + 2] - y) < G) m = Math.min(m, c[j]);
    }
    return m;
  };
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], z = P[i * 3 + 2], d = Math.hypot(x - cx, z - cz);
    if (d < 1e-6) continue;
    const a = bin(x, z), t = level(P[i * 3 + 1], x, z), k = t < 0.5 ? 0 : 1, f0 = (t - T[k]) / 0.5;
    let want = d + at(shift[k], x, z) * (1 - f0) + at(shift[k + 1], x, z) * f0;
    if (Number.isFinite(hang[a])) want = Math.min(want, hang[a] - 0.06, nearTop(x, P[i * 3 + 1], z) - 0.06);
    P[i * 3] = cx + ((x - cx) * want) / d;
    P[i * 3 + 2] = cz + ((z - cz) * want) / d;
  }
  // The loops go over the belt: across its height each loop point moves out to 1.5 mm past the belt's outer face there
  // (the strap's, not a buckle's: the most usual of the belt's outermost in the directions round it). Their ends, sewn
  // to the band above and below the belt, stay, so each loop bridges the belt.
  if (!loop.some(Boolean)) return false;
  let moved = false;
  const face = new Float64Array(F).fill(-Infinity);
  for (let i = 0; i < n; i++) { const f = fine(P[i * 3], P[i * 3 + 2]); face[f] = Math.max(face[f], Math.hypot(P[i * 3] - cx, P[i * 3 + 2] - cz)); }
  const strap = Float64Array.from(face, (_, f) => { const w: number[] = []; for (let d = -6; d <= 6; d++) { const r = face[(f + d + F) % F]; if (Number.isFinite(r)) w.push(r); } w.sort((x, y) => x - y); return w.length ? w[w.length >> 1] : NaN; });
  for (let i = 0; i < bottom.length; i += 3) {
    if (!loop[i / 3]) continue;
    // (and under a top worn out over them, like the belt)
    const x = bottom[i], z = bottom[i + 2], d = Math.hypot(x - cx, z - cz), a = bin(x, z), want = Math.min(strap[fine(x, z)] + 0.015, Number.isFinite(hang[a]) ? hang[a] - 0.06 : Infinity);
    if (!(want > d) || bottom[i + 1] < lo[a] - 0.02 || bottom[i + 1] > hi[a] + 0.02) continue;
    // standing full across the middle, easing down to its sewn ends
    const r = d + (want - d) * Math.min(1, loop[i / 3] / 160);
    bottom[i] = cx + ((x - cx) * r) / d; bottom[i + 2] = cz + ((z - cz) * r) / d; moved = true;
  }
  return moved;
}

/**
 * Cloth moving with the layer it lies on: each point's skin is mixed with the nearest point's of `other` (another
 * garment, its points and skin), fully where they touch and fading out by `R` (decimetres), times the point's `amount`
 * (1 throughout without one). The inner layer so stays under the outer as the body moves. With `many`, the skins of
 * that many nearest points are mixed (the nearer, the more), so a small piece lying between them moves as the cloth
 * between them does, not as one of its points.
 */
export function followLayer(m: PolyMesh, skin: Skin, other: { positions: Float32Array; skin: Skin }, R = 0.3, amount?: Float32Array, many = 1): Skin {
  const P = m.positions, Q = other.positions, n = P.length / 3, cells = new Map<string, number[]>();
  const key = (x: number, y: number, z: number) => `${Math.floor(x / R)},${Math.floor(y / R)},${Math.floor(z / R)}`;
  for (let i = 0; i < Q.length / 3; i++) { const k = key(Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2]); (cells.get(k) ?? cells.set(k, []).get(k)!).push(i); }
  const j = Uint16Array.from(skin.j), w = Float32Array.from(skin.w), acc = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    const a = amount ? amount[i] : 1;
    if (a <= 0) continue;
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], cx = Math.floor(x / R), cy = Math.floor(y / R), cz = Math.floor(z / R);
    const near: [number, number][] = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++)
      for (const q of cells.get(`${cx + dx},${cy + dy},${cz + dz}`) ?? []) {
        const d = Math.hypot(Q[q * 3] - x, Q[q * 3 + 1] - y, Q[q * 3 + 2] - z);
        if (d < R) near.push([d, q]);
      }
    if (!near.length) continue;
    near.sort((p, q) => p[0] - q[0]); near.length = Math.min(near.length, many);
    const bd = near[0][0], f = a * Math.min(1, (1 - bd / R) * 1.5), ws = near.map(([d]) => 1 / (d + 0.02)), wt = ws.reduce((s, x) => s + x, 0);
    acc.clear();
    for (let k = 0; k < 4; k++) if (skin.w[i * 4 + k]) acc.set(skin.j[i * 4 + k], (acc.get(skin.j[i * 4 + k]) ?? 0) + skin.w[i * 4 + k] * (1 - f));
    near.forEach(([, q], e) => {
      for (let k = 0; k < 4; k++) {
        const ow = other.skin.w[q * 4 + k];
        if (ow) acc.set(other.skin.j[q * 4 + k], (acc.get(other.skin.j[q * 4 + k]) ?? 0) + ow * f * ws[e] / wt);
      }
    });
    blendInfluences(acc, j, w, i * 4);
  }
  return { j, w };
}
