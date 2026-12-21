/**
 * Chunky white sneakers on a roomy last (see last.ts) with a padded collar round the ankle; a
 * cupsole follows the same outline with rounded edges, under a thin outsole. Laces criss-cross the
 * instep. The shoe moves rigidly with the foot.
 */
import type { PolyMesh } from '../geometry';
import type { Vec3 } from '../math';
import { cm, REGION, type Body } from './body';
import { capRing, feetMask, insideShoe, last, rigidFeet, soleOutline, surfaceAt, type Last } from './last';
import { cloth, hplane, mat, type GarmentDef, type GarmentStyle, type GCtx, type GPart } from './kit';
import { cord, hullRing, loftRings, merge, orientOutward, v3 } from './ring';

interface Shoe {
  upper: PolyMesh;
  sole: PolyMesh;
  outsole: PolyMesh;
  laces: PolyMesh;
  collar: PolyMesh;
  /** Middle of the foot (skin lookup for the rigid shoe). */
  mid: Vec3;
  last: Last;
  /** The collar's ring round the leg. */
  cuff: Vec3[] | null;
}

function shoe(b: Body, s: number): Shoe | null {
  // A chunky last: a roomy toe box at least 4.4 cm tall, the collar 1.2 cm above the ankle joint.
  const l = last(b, s, { margin: cm(0.9), toeH: cm(4.4), instep: cm(1.4), toe: cm(1.8), heel: cm(1.2), collarRise: cm(1.2), toeFrom: 0.78 });
  if (!l) return null;
  const { rings, N, M, X, Z, world, minY, sx0, sx1, collarY, legLow, foot } = l;
  const L = sx1 - sx0;
  // Cupsole: the footprint 1.3 cm outside the foot, walls up 1.5 cm, a rounded bottom edge.
  const { level, zMid } = soleOutline(l, cm(1.3));
  const sTop = minY + cm(1.5), sBot = minY - cm(2.4);
  const soleRings = [level(sTop, cm(0.25)), level(sTop - cm(0.15), 0), level(sBot + cm(0.4), 0), level(sBot + cm(0.1), cm(0.2)), level(sBot, cm(0.5))];
  const sole = orientOutward(merge([loftRings(soleRings, { closedAround: true, tileU: 0.12, tileV: 0.05 }), capRing(soleRings[0], true), capRing(soleRings[soleRings.length - 1], false)])!, world(sx0 + L / 2, minY - cm(0.5), zMid));
  const oRings = [level(sBot, cm(0.45)), level(sBot - cm(0.45), cm(0.6))];
  const outsole = orientOutward(merge([loftRings(oRings, { closedAround: true, tileU: 0.12, tileV: 0.05 }), capRing(oRings[1], false)])!, world(sx0 + L / 2, sBot, zMid));
  // Laces: six rows of eyelets either side of the instep's top; the lace criss-crosses between
  // them and runs straight across each row, standing proud of the upper with a little sag.
  const lacesParts: PolyMesh[] = [];
  const kL = M * 0.17, kR = M * 0.33;
  const rowAt = (i: number) => N * (0.3 + i * 0.065);
  // A lace from (row a, side ka) to (row b, side kb), following the upper's curve just above it.
  const lace = (a: number, ka: number, bRow: number, kb: number) => {
    const pts: Vec3[] = [];
    for (let t = 0; t <= 1.0001; t += 0.25) pts.push(surfaceAt(l, rowAt(a) + (rowAt(bRow) - rowAt(a)) * t, ka + (kb - ka) * t, cm(0.45) + cm(0.15) * Math.sin(Math.PI * t)));
    return cord(pts, cm(0.26), false, 5);
  };
  const rows: [Vec3, Vec3][] = [];
  for (let i = 0; i < 6; i++) {
    rows.push([surfaceAt(l, rowAt(i), kL, cm(0.25)), surfaceAt(l, rowAt(i), kR, cm(0.25))]);
    lacesParts.push(lace(i, kL, i, kR));
    if (i < 5) lacesParts.push(lace(i, kL, i + 1, kR), lace(i, kR, i + 1, kL));
  }
  // Eyelets: small rings round each lace hole.
  for (const [a, z] of rows)
    for (const p of [a, z]) {
      const loop: Vec3[] = [];
      for (let k = 0; k <= 10; k++) {
        const t = (k / 10) * Math.PI * 2;
        loop.push(v3.add(p, v3.add(v3.scale(X, Math.cos(t) * cm(0.45)), v3.scale(Z, Math.sin(t) * cm(0.45)))));
      }
      lacesParts.push(cord(loop, cm(0.1), false, 5));
    }
  // Tongue: a padded flap rising from under the laces in front of the shin.
  const tr = rings[Math.round(N * 0.33)];
  const tTop = tr[Math.round(M * 0.25)];
  const lift = (p: Vec3) => [p[0], p[1] + cm(0.35), p[2]] as Vec3;
  // The leg, for keeping the tongue and the collar clear of it (and of cloth on it).
  const leg = [...b.verts(REGION.lowerleg, s), ...b.verts(REGION.foot, s)].map((v) => b.p(v));
  const shin = b.verts(REGION.lowerleg, s).map((v) => b.p(v));
  // How far the leg reaches from c in direction d (horizontal) at height y, within a narrow wedge.
  const reach = (c: Vec3, d: Vec3, y: number) => {
    let r = -Infinity;
    for (const q of leg) {
      if (Math.abs(q[1] - y) > cm(0.6)) continue;
      const e: Vec3 = [q[0] - c[0], 0, q[2] - c[2]], along = v3.dot(e, d);
      if (along > 0 && Math.abs(e[0] * d[2] - e[2] * d[0]) < Math.max(cm(1.2), along * 0.27)) r = Math.max(r, along);
    }
    return r;
  };
  const tPath: Vec3[] = [lift(rings[Math.round(N * 0.42)][Math.round(M * 0.25)]), lift(tTop), [tTop[0] - X[0] * cm(0.6), collarY + cm(1.6), tTop[2] - X[2] * cm(0.6)]];
  // A flat padded flap, 3 cm wide and 9 mm thick: above the laces it stands in front of the shin, clear of
  // close-fitting cloth on it (up to 6 mm off the skin).
  const [tw, tt] = [cm(1.5), cm(0.45)];
  // Both its upper points move forward together, so it keeps leaning back against the shin.
  let shift = 0;
  for (const i of [1, 2]) {
    const q = tPath[i], near = shin.filter((v) => Math.abs(v[1] - q[1]) < cm(0.6));
    if (!near.length) continue;
    const c = near.reduce((a, v) => v3.add(a, v3.scale(v, 1 / near.length)), [0, 0, 0] as Vec3);
    let front = -Infinity;
    for (const v of near) if (Math.abs(v3.dot(v3.sub(v, c), Z)) < tw) front = Math.max(front, v3.dot([v[0] - c[0], 0, v[2] - c[2]], X));
    if (Number.isFinite(front)) shift = Math.max(shift, front + cm(0.65) + tt - v3.dot([q[0] - c[0], 0, q[2] - c[2]], X));
  }
  for (const i of [1, 2]) tPath[i] = v3.madd(tPath[i], X, shift);
  const tongue = flap(tPath, Z, tw, tt, cm(0.7));
  // Samples of the upper's top half, with where they are on it.
  const top: { p: Vec3; ri: number; k: number }[] = [];
  for (let ri = 0; ri <= N; ri += 0.25) for (let k = 0; k <= M / 2; k += 0.25) top.push({ p: surfaceAt(l, ri, k, 0), ri, k });
  // Padded collar round the ankle, on the upper's top edge. Towards the laces the upper rises above it: there it rides
  // up over the upper to the tongue, rather than sinking into it short of the laces.
  const flat = hullRing(legLow.length ? legLow : foot, hplane(b, collarY + cm(0.2)), { slab: cm(1.2), samples: 32, offset: cm(0.7) });
  let legRing: Vec3[] | null = null;
  if (flat) {
    const n = flat.length;
    const need = flat.map((p) => {
      let y = -Infinity;
      for (const s of top) if (Math.hypot(s.p[0] - p[0], s.p[2] - p[2]) < cm(0.5)) y = Math.max(y, s.p[1]);
      return Math.max(0, y + cm(0.25) - p[1]);
    });
    let rise = need;
    for (let it = 0; it < 4; it++) {
      const r = rise;
      rise = r.map((x, j) => Math.max(need[j], (r[(j - 1 + n) % n] + 2 * x + r[(j + 1) % n]) / 4));
    }
    // Raised, it stays clear of the leg there and of close-fitting cloth on it (up to 6 mm off the skin).
    let mx = 0, mz = 0;
    for (const p of flat) [mx, mz] = [mx + p[0] / n, mz + p[2] / n];
    const mid: Vec3 = [mx, 0, mz];
    let out = flat.map((p, j) => {
      if (rise[j] <= 0) return 0;
      const d = v3.norm([p[0] - mx, 0, p[2] - mz]), now = reach(mid, d, p[1] + rise[j]);
      return Number.isFinite(now) ? Math.min(cm(0.8), Math.max(0, now + cm(1.1) - v3.dot([p[0] - mx, 0, p[2] - mz], d))) : 0;
    });
    for (let it = 0; it < 3; it++) {
      const r = out;
      out = r.map((x, j) => Math.max(x, (r[(j - 1 + n) % n] + 2 * x + r[(j + 1) % n]) / 4));
    }
    legRing = flat.map((p, j): Vec3 => {
      const d = v3.norm([p[0] - mx, 0, p[2] - mz]);
      return [p[0] + d[0] * out[j], p[1] + rise[j], p[2] + d[2] * out[j]];
    });
  }
  // It's open across the front, where the tongue is: its ends stop beside the tongue's edges, rounded off.
  let arc = legRing, open = false;
  if (legRing) {
    const n = legRing.length;
    let [mx, mz] = [0, 0];
    for (const p of legRing) [mx, mz] = [mx + p[0] / n, mz + p[2] / n];
    const rel = (p: Vec3): Vec3 => [p[0] - mx, 0, p[2] - mz];
    const tz = v3.dot(rel(tPath[2]), Z);
    const front = legRing.map((p) => v3.dot(rel(p), X) > 0 && Math.abs(v3.dot(rel(p), Z) - tz) < tw + cm(0.4));
    const last = front.findIndex((f, j) => f && !front[(j + 1) % n]);
    if (last >= 0) {
      arc = [];
      for (let j = 1; j < n && !front[(last + j) % n]; j++) arc.push(legRing[(last + j) % n]);
      open = arc.length >= 4;
      if (!open) arc = legRing;
    }
    // Smoothed, so the rise towards the laces doesn't show as kinks.
    for (let it = 0; it < 3; it++) {
      const r: Vec3[] = arc!, m = r.length, at = (j: number) => r[open ? Math.min(m - 1, Math.max(0, j)) : (j + m) % m];
      arc = r.map((p, j) => (open && (j === 0 || j === m - 1) ? p : v3.scale(v3.add(v3.add(at(j - 1), v3.scale(p, 2)), at(j + 1)), 0.25)));
    }
  }
  // The heel rounds off below the collar at the back and the sides: a band of the upper's leather rises from the
  // upper to the collar there, or the leg shows through the gap between them. It leaves the upper along its surface
  // and curves up into the collar, so it shades as part of the upper instead of a separate wall.
  let band: PolyMesh | null = null;
  if (arc) {
    const rows: Vec3[][] = Array.from({ length: 6 }, () => []);
    const at = (ri: number, k: number) => surfaceAt(l, Math.min(N, Math.max(0, ri)), Math.min(M / 2, Math.max(0, k)), 0);
    const ends: { p: Vec3; foot: Vec3; t: Vec3 }[] = [];
    // Open, it runs on under the collar's rounded ends too.
    const past = (a: Vec3, b: Vec3) => v3.madd(a, v3.norm(v3.sub(a, b)), cm(0.6));
    const path = open ? [past(arc[0], arc[1]), ...arc, past(arc[arc.length - 1], arc[arc.length - 2])] : arc;
    for (const ring of path) {
      const p: Vec3 = [ring[0], ring[1] - cm(0.3), ring[2]];
      // The point of the upper nearest the collar: the nearest sample, then refined.
      let hit = top[0], d = Infinity;
      for (const s of top) { const e = v3.len(v3.sub(s.p, p)); if (e < d) [d, hit] = [e, s]; }
      let foot: Vec3 = [p[0], p[1] - cm(0.2), p[2]], t: Vec3 = [0, cm(0.2), 0];
      let { ri, k } = hit;
      for (let it = 0; it < 6; it++) {
        const q = at(ri, k), du = v3.scale(v3.sub(at(ri + 0.1, k), at(ri - 0.1, k)), 5), dk = v3.scale(v3.sub(at(ri, k + 0.1), at(ri, k - 0.1)), 5);
        const [a11, a12, a22] = [v3.dot(du, du), v3.dot(du, dk), v3.dot(dk, dk)], det = a11 * a22 - a12 * a12;
        if (Math.abs(det) < 1e-12) break;
        const e = v3.sub(p, q), [b1, b2] = [v3.dot(du, e), v3.dot(dk, e)];
        const step = (x: number) => Math.max(-0.5, Math.min(0.5, x));
        ri = Math.min(N, Math.max(0, ri + step((b1 * a22 - b2 * a12) / det)));
        k = Math.min(M / 2, Math.max(0, k + step((a11 * b2 - a12 * b1) / det)));
      }
      const q = at(ri, k);
      let n = v3.norm(v3.cross(v3.sub(at(ri + 0.1, k), at(ri - 0.1, k)), v3.sub(at(ri, k + 0.1), at(ri, k - 0.1))));
      if (v3.dot(n, v3.sub(surfaceAt(l, ri, k, cm(0.1)), q)) < 0) n = v3.scale(n, -1);
      // Where the upper comes up level with the collar, the band still closes the seam between them, so the leg
      // doesn't show through it.
      if (q[1] >= p[1] - cm(0.2) && q[1] < p[1] + cm(0.5)) {
        foot = v3.madd(q, n, -cm(0.05));
        t = v3.sub(p, foot);
      } else if (q[1] < p[1] - cm(0.2)) {
        foot = v3.madd(q, n, -cm(0.05));
        const h = v3.len(v3.sub(p, foot));
        // Up the upper's surface where it slopes; straight up where it's flat on top.
        const slope = v3.sub([0, 1, 0], v3.scale(n, n[1]));
        t = v3.len(slope) > 0.3 ? v3.scale(v3.norm(slope), h) : [0, h, 0];
      }
      ends.push({ p, foot, t });
    }
    // Smoothed round the ring, so the band doesn't pinch to nothing where the upper comes close to the collar.
    for (let it = 0; it < 2; it++) {
      const was = ends.map((x) => ({ ...x }));
      const m = was.length, nb = (j: number) => (open ? Math.min(m - 1, Math.max(0, j)) : (j + m) % m);
      const avg = (j: number, f: (x: (typeof ends)[number]) => Vec3) => v3.scale(v3.add(v3.add(f(was[nb(j - 1)]), v3.scale(f(was[j]), 2)), f(was[nb(j + 1)])), 0.25);
      ends.forEach((x, j) => [x.foot, x.t] = [avg(j, (y) => y.foot), avg(j, (y) => y.t)]);
    }
    for (const { p, foot, t } of ends) {
      const h = v3.len(v3.sub(p, foot));
      rows.forEach((row, r) => {
        const u = 1 - r / (rows.length - 1);
        const [a, b, c, e] = [2 * u ** 3 - 3 * u ** 2 + 1, u ** 3 - 2 * u ** 2 + u, -2 * u ** 3 + 3 * u ** 2, u ** 3 - u ** 2];
        row.push(v3.add(v3.add(v3.scale(foot, a), v3.scale(t, b)), v3.add(v3.scale(p, c), [0, h * e, 0])));
      });
    }
    band = loftRings(rows, { closedAround: !open, tileU: 0.12, tileV: 0.12 });
  }
  const fine = arc && subdivide(arc, !open);
  const pad = fine && (open ? merge([cord(fine, cm(0.6), false, 12), roundEnd(fine, cm(0.6), 12, cm(0.5)), roundEnd([...fine].reverse(), cm(0.6), 12, cm(0.5))]) : cord(fine, cm(0.6), true, 12));
  const collar = merge([pad, band, tongue])!;
  // Side stitching: a line along each side above the sole, from the toe box to the heel.
  const stitch: PolyMesh[] = [];
  for (const k of [Math.round(M * 0.03), Math.round(M * 0.47)]) {
    const line: Vec3[] = [];
    for (let i = Math.round(N * 0.12); i <= Math.round(N * 0.86); i++) {
      const r = rings[i], p = r[k];
      let c: Vec3 = [0, 0, 0];
      for (const q of r) c = v3.add(c, v3.scale(q, 1 / r.length));
      line.push(v3.madd(p, v3.norm([p[0] - c[0], 0, p[2] - c[2]]), cm(0.05)));
    }
    stitch.push(cord(line, cm(0.06), false, 4));
  }
  return { upper: l.upper, sole, outsole, laces: merge([...lacesParts, ...stitch])!, collar, mid: l.mid, last: l, cuff: legRing };
}

/**
 * `st`: the upper's finish (smooth leather, or worn canvas) and colour; color2 tints the sole
 * (a worn pair's sole is grubby too).
 */
export function sneakers(g: GCtx, st: GarmentStyle): GPart[] {
  const b = g.body;
  // A worn pair: grubby laces and a darker outsole too.
  const worn = st.pattern !== 'nappa';
  const sole = st.color2, outsole = worn ? '#8f8a80' : '#cfcdc8', laces = worn ? '#b3ada1' : '#e9e6df';
  const leather = cloth(g, 'Sneaker leather', st, { roughness: st.pattern === 'nappa' ? 0.45 : 0.85 });
  const shoes = [1, -1].map((s) => shoe(b, s)).filter((x): x is Shoe => !!x);
  if (shoes.length < 2) return [];
  const part = (pick: (x: Shoe) => PolyMesh, extra: Partial<GPart> & { material: GPart['material'] }): GPart => {
    const mesh = merge(shoes.map(pick))!;
    return { mesh, skinAt: rigidFeet(mesh, shoes.map((x) => x.mid)), ...extra };
  };
  const hides = feetMask(b, g.faceVerts);
  return [
    part((x) => x.upper, { material: leather, hides, encloses: (p) => shoes.some((x) => insideShoe(x.last, x.cuff, p)) }),
    part((x) => x.sole, { material: mat('Sneaker midsole', null, { color: sole, roughness: 0.6 }), ground: true }),
    part((x) => x.outsole, { material: mat('Sneaker outsole', null, { color: outsole, roughness: 0.85 }), ground: true }),
    part((x) => x.laces, { material: mat('Sneaker laces', null, { color: laces, roughness: 0.9 }) }),
    part((x) => x.collar, { material: { ...leather, doubleSided: true } }),
  ];
}

export const SNEAKERS: GarmentDef = {
  id: 'sneakers', label: 'Sneakers', slot: 'feet', patterns: ['nappa', 'workwear'], color: '#f3f2ee', color2: '#f7f7f5',
  build: sneakers,
};

/** A flat padded strip along `poly`, `w` either side across `side` and `t` thick, its far end rounded off over `h`. */
function flap(poly: Vec3[], side: Vec3, w: number, t: number, h: number): PolyMesh {
  const n = poly.length, sides = 14;
  const section = (c: Vec3, dir: Vec3, sw: number, st: number) => {
    const a = v3.norm(v3.sub(side, v3.scale(dir, v3.dot(side, dir)))), b = v3.cross(dir, a);
    const ring: Vec3[] = [];
    for (let j = 0; j < sides; j++) {
      const th = (j / sides) * Math.PI * 2;
      ring.push(v3.add(c, v3.add(v3.scale(a, Math.cos(th) * sw), v3.scale(b, Math.sin(th) * st))));
    }
    return ring;
  };
  const rings = poly.map((p, i) => section(p, v3.norm(v3.sub(poly[Math.min(n - 1, i + 1)], poly[Math.max(0, i - 1)])), w, t));
  const dir = v3.norm(v3.sub(poly[n - 1], poly[n - 2]));
  for (const deg of [30, 55, 75, 88]) {
    const f = (deg * Math.PI) / 180;
    rings.push(section(v3.madd(poly[n - 1], dir, h * Math.sin(f)), dir, w * Math.cos(f), t * Math.cos(f)));
  }
  return loftRings(rings, { closedAround: true, uRepeats: 1, tileV: 0.05 });
}

/** A rounded end for a cord along `poly` (its last point), matching the cord's last ring: a dome `h` long. */
// A Catmull-Rom point between each pair, for a rounder path.
function subdivide(poly: Vec3[], closed: boolean): Vec3[] {
  const m = poly.length, at = (j: number) => poly[closed ? (j + m) % m : Math.min(m - 1, Math.max(0, j))], out: Vec3[] = [];
  for (let j = 0; j < (closed ? m : m - 1); j++) {
    out.push(poly[j]);
    const [a, b, c, d] = [at(j - 1), at(j), at(j + 1), at(j + 2)];
    out.push(v3.scale(v3.sub(v3.scale(v3.add(b, c), 9), v3.add(a, d)), 1 / 16));
  }
  if (!closed) out.push(poly[m - 1]);
  return out;
}

function roundEnd(poly: Vec3[], radius: number, sides: number, h: number): PolyMesh {
  const n = poly.length, end = poly[n - 1];
  const t = v3.norm(v3.sub(end, poly[n - 2]));
  const a = v3.norm(v3.cross(t, Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  const b = v3.cross(t, a);
  const rings: Vec3[][] = [];
  for (const deg of [0, 30, 55, 75, 88]) {
    const f = (deg * Math.PI) / 180, c = v3.madd(end, t, h * Math.sin(f)), r = radius * Math.cos(f);
    const ring: Vec3[] = [];
    for (let j = 0; j < sides; j++) {
      const th = (j / sides) * Math.PI * 2;
      ring.push(v3.add(c, v3.add(v3.scale(a, Math.cos(th) * r), v3.scale(b, Math.sin(th) * r))));
    }
    rings.push(ring);
  }
  return loftRings(rings, { closedAround: true, uRepeats: 1, tileV: 0.05 });
}
