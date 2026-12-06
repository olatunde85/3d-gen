/**
 * A Father Christmas suit: a red velvet coat to mid-thigh with plush white fur down the front, round the hem, the
 * cuffs and the collar, a broad black belt with a big gold buckle; matching trousers; a stocking cap with a fur brim
 * that flops over to one side with a fur pom-pom; and tall black boots with turned-down tops.
 */
import type { PolyMesh } from '../geometry';
import type { Vec3 } from '../math';
import { cm, noise3, REGION } from './body';
import { crotchY, dressPts, knee } from './drape';
import { skirtMix } from './gowns';
import { cloth, GOLD, hplane, isTrunk, mat, points, ringAt, shellPart, torsoY, Y, type GarmentDef, type GarmentStyle, type GCtx, type GPart } from './kit';
import { capRing, feetMask, last, rigidFeet, soleOutline } from './last';
import { Caster } from './project';
import { cord, frameOf, hullRing, loftRings, merge, orientOutward, rayRing, solidBand, v3 } from './ring';
import { buildShell, cutShell } from './shell';

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const centroid = (r: Vec3[]): Vec3 => r.reduce<Vec3>((c, p) => v3.add(c, v3.scale(p, 1 / r.length)), [0, 0, 0]);

/** Fur's colours: a warm white, the deeper colour of the pile between the tufts. */
const FUR = '#ebe6dc', FUR_DEEP = '#cfc7b8';
const fur = (g: GCtx, name: string) => cloth(g, name, { pattern: 'shearling', color: FUR, color2: FUR_DEEP }, { roughness: 1 });

/**
 * How far plush fur stands off at a point: its full depth `thick` across the middle of the band, rounding off to the
 * edges (s from 0 to 1 across), in soft uneven tufts.
 */
function pile(p: Vec3, s: number, thick: number): number {
  const round = Math.pow(Math.sin(Math.PI * (0.04 + 0.92 * clamp01(s))), 0.5);
  const tufts = 0.82 + 0.3 * noise3(p[0] * 3.1 + 7, p[1] * 3.1, p[2] * 3.1) + 0.12 * noise3(p[0] * 11, p[1] * 11 + 3, p[2] * 11);
  return thick * round * tufts;
}

/**
 * A plush band round something (a hem, a cuff, a collar, a hat's brim): rings in order across the band (each a loop
 * with the same number of points) lifted off their own middle by the pile, and tucked back in at each edge.
 */
function plushRings(base: Vec3[][], thick: number): PolyMesh {
  const n = base.length;
  const lift = (ring: Vec3[], s: number, extra: number) => {
    const c = centroid(ring);
    return ring.map((p) => v3.madd(p, v3.norm(v3.sub(p, c)), s < 0 ? extra : pile(p, s, thick) + extra));
  };
  const rings = [lift(base[0], -1, -cm(0.3)), ...base.map((r, i) => lift(r, i / (n - 1), 0)), lift(base[n - 1], -1, -cm(0.3))];
  const all = rings.flat();
  return orientOutward(loftRings(rings, { closedAround: true, tileU: 0.12, tileV: 0.12 }), centroid(all));
}

/**
 * A plush strip down the front of something already built (`surface`, cast from the front): `half` wide each side of
 * the middle, from yTop down to yBot.
 */
function plushStrip(surface: Caster, half: number, yTop: number, yBot: number, thick: number): PolyMesh | null {
  const cols = 11, rows = Math.max(4, Math.ceil((yTop - yBot) / cm(1.5)));
  const grid: Vec3[][] = [];
  let prev: { p: Vec3; n: Vec3 }[] = [];
  for (let i = 0; i <= rows; i++) {
    const y = yTop + ((yBot - yTop) * i) / rows, row: { p: Vec3; n: Vec3 }[] = [];
    for (let j = 0; j <= cols; j++) {
      const x = -half + (2 * half * j) / cols, h = surface.hit(x, y);
      row.push(h ? { p: h.p, n: v3.norm([h.n[0] * 0.5, h.n[1] * 0.3, Math.max(0.3, h.n[2])]) } : prev[j] ? { p: [x, y, prev[j].p[2]], n: prev[j].n } : { p: [x, y, 0], n: [0, 0, 1] });
    }
    if (row.some((q) => q.p[2] === 0) && !prev.length) continue;
    grid.push(row.map((q, j) => ({ p: v3.madd(q.p, q.n, pile(q.p, j / cols, thick) + cm(0.15)), n: q.n })).map((q) => q.p));
    // The edges tuck back down to the surface.
    const last = grid[grid.length - 1];
    last.unshift(v3.madd(row[0].p, row[0].n, -cm(0.2)));
    last.push(v3.madd(row[cols].p, row[cols].n, -cm(0.2)));
    prev = row;
  }
  if (grid.length < 2) return null;
  // Rows run down the strip, each across it.
  return orientOutward(loftRings(grid, { closedAround: false, tileU: 0.12, tileV: 0.12 }), [0, (yTop + yBot) / 2, -cm(20)]);
}

/** The coat: body and sleeves, a skirt to mid-thigh, its fur and its belt. */
function santaCoat(g: GCtx, st: GarmentStyle): GPart[] {
  const b = g.body, L = b.L;
  const velvet = cloth(g, 'Coat', st, { roughness: 0.88 });
  // The body and sleeves: from just below the belt to the base of the neck, the sleeves to the wrists.
  const coat = cutShell(b, g.faceVerts, {
    field: (v) => {
      if (isTrunk(v)) return Math.min(v.tt - 0.2, 1.01 - v.tt);
      if (v.region === REGION.upperarm) return 1;
      if (v.region === REGION.lowerarm) return 0.95 - v.t;
      return -1;
    },
    // Padded over the belly (round at the front, from below the chest to the belt and on down under the skirt) and a
    // little over the chest, so the cloth bridges it smoothly.
    offset: (v) => cm(2.0) + (v.region === REGION.lowerarm ? cm(0.6) * v.t : 0) +
      (isTrunk(v) ? (cm(5.5) * Math.sin(Math.PI * clamp01((v.tt - 0.1) / 0.62)) ** 1.5 + cm(1.6) * Math.sin(Math.PI * clamp01((v.tt - 0.45) / 0.5))) * Math.max(0, Math.cos(v.theta)) ** 2 : 0),
    tile: 0.3, relax: 7, edgeSmooth: 3,
  });
  if (!coat) return [];
  const parts: GPart[] = [{ mesh: coat.mesh, material: velvet, hides: coat.covered, smooth: true }];
  // The skirt: from the belt to mid-thigh, all the way round, lying over the coat at the top and the belly and hips
  // (and the trousers) below, falling straight from the widest point and flaring a little.
  // (The coat's trunk, not its sleeves, which hang beside the hips.)
  let hipX = 0;
  for (const v of b.verts(REGION.hips)) hipX = Math.max(hipX, Math.abs(b.coords[v * 3]));
  const cp = coat.mesh.positions, coatPts: Vec3[] = [];
  for (let i = 0; i < cp.length; i += 3) if (cp[i + 1] < torsoY(b, 0.4) && Math.abs(cp[i]) < hipX + cm(3)) coatPts.push([cp[i], cp[i + 1], cp[i + 2]]);
  const yTop = torsoY(b, 0.28), crotch = crotchY(b), yEnd = crotch - 0.45 * (crotch - knee(b));
  const src = [...dressPts(b), ...(g.worn ?? []), ...coatPts];
  const c: Vec3 = [0, 0, L.torsoZ], M = 72, step = cm(1);
  const rows: Vec3[][] = [];
  let prevR: number[] = [];
  for (let y = yTop; y >= yEnd - 1e-6; y -= step) {
    const near = src.filter((q) => Math.abs(q[1] - y) < cm(2.5));
    const h = hullRing(near, hplane(b, y), { slab: cm(2.5), samples: 96, offset: cm(1.2) });
    const row: Vec3[] = [], rr: number[] = [];
    for (let j = 0; j < M; j++) {
      const a = -Math.PI + (2 * Math.PI * j) / M, d: Vec3 = [Math.sin(a), 0, Math.cos(a)];
      const hr = h ? rayRing(h, [c[0], y, c[2]], d) ?? 0 : 0;
      const rad = Math.max(prevR.length ? prevR[j] + step * 0.1 : 0, hr);
      rr.push(rad);
      // Soft folds, deepening toward the hem.
      const depth = (yTop - y) / (yTop - yEnd), fold = rad * (1 + 0.035 * depth * Math.sin(a * 7 + 0.8 * Math.sin(a * 3)));
      row.push([c[0] + d[0] * fold, y, c[2] + d[2] * fold]);
    }
    prevR = rr;
    rows.push(row);
  }
  // Even out the columns round the body (the hull's facets).
  for (const row of rows)
    for (let it = 0; it < 3; it++) {
      const was = row.map((q) => [...q] as Vec3);
      for (let j = 0; j < M; j++) row[j] = v3.scale(v3.add(v3.add(was[(j + M - 1) % M], v3.scale(was[j], 2)), was[(j + 1) % M]), 0.25);
    }
  const skirt = orientOutward(loftRings(rows, { closedAround: true, tileU: 0.3, tileV: 0.3 }), [0, (yTop + yEnd) / 2, L.torsoZ]);
  // The skirt, its hem and the front strip move as one: fitted at the belt, below it shared smoothly between the
  // pelvis and each thigh (most of the way to the thigh at the hem), and from one thigh to the other gradually across
  // the whole front and back, so nothing tears or juts out at the middle as the legs part.
  const moves = (m: PolyMesh) => skirtMix(b, m.positions, yEnd, 0.8, 2 * hipX);
  parts.push({ mesh: skirt, material: velvet, skinMix: moves(skirt) });
  const plush = fur(g, 'Fur trim');
  // Round the hem: the bottom 11 cm of the skirt.
  const hemRows = rows.slice(-12);
  const hem = plushRings(hemRows, cm(2.3));
  parts.push({ mesh: hem, material: plush, skinMix: moves(hem) });
  // Down the front, from the collar to the hem.
  const front = new Caster(merge([coat.mesh, skirt])!, null, () => true, 'front');
  const strip = plushStrip(front, cm(4.6), L.neckY - cm(1), yEnd + cm(9), cm(2.2));
  if (strip) parts.push({ mesh: strip, material: plush, skinMix: moves(strip) });
  // The cuffs: over the ends of the sleeves.
  for (const s of [1, -1]) {
    const [a0, a1] = b.axis(REGION.lowerarm, s), pts = b.verts(REGION.lowerarm, s).map((v) => b.p(v));
    const base: Vec3[][] = [];
    for (let k = 0; k <= 6; k++) {
      const t = 0.79 + 0.17 * (k / 6);
      const r = hullRing(pts, { origin: v3.lerp(a0, a1, t), normal: v3.sub(a1, a0) }, { slab: cm(1.4), samples: 32, offset: cm(2.7) + cm(0.6) * t });
      if (r) base.push(r);
    }
    if (base.length > 3) parts.push({ mesh: plushRings(base, cm(1.9)), material: plush });
  }
  // The collar: a plush roll round the base of the neck, lower at the front.
  const neck = points(b, (v) => v.region === REGION.neck || (isTrunk(v) && v.tt > 0.92));
  let nz = 0;
  for (const v of b.verts(REGION.neck)) nz += b.coords[v * 3 + 2] / b.verts(REGION.neck).length;
  const tilt = v3.norm([0, 1, 0.42]), collarBase: Vec3[][] = [];
  for (let k = 0; k <= 4; k++) {
    const r = hullRing(neck, { origin: [0, L.neckY - cm(1.5) + cm(1) * k, nz], normal: tilt, ref: [0, 0, 1] }, { slab: cm(1.2), samples: 48, offset: cm(2.2) });
    if (r) collarBase.push(r);
  }
  if (collarBase.length > 3) parts.push({ mesh: plushRings(collarBase, cm(1.5)), material: plush });
  // The belt: broad black leather over the coat, the fur and the top of the skirt, with a big square gold buckle.
  const beltY = torsoY(b, 0.3);
  const under = [...coatPts, ...rows.slice(0, 8).flat(), ...(strip ? Array.from({ length: strip.positions.length / 3 }, (_, i) => [strip.positions[i * 3], strip.positions[i * 3 + 1], strip.positions[i * 3 + 2]] as Vec3) : [])];
  const beltPlane = hplane(b, beltY);
  const band = solidBand(under, beltPlane, cm(7.5), cm(0.6), cm(0.2), { samples: 72, tileU: 0.1, slab: cm(4) });
  if (band) parts.push({ mesh: band, material: cloth(g, 'Belt', { pattern: 'leather', color: '#121110', color2: '#000000' }, { roughness: 0.38 }) });
  const ring = hullRing(under, beltPlane, { slab: cm(4), samples: 72, offset: cm(0.9) });
  if (ring) {
    const f = ringAt(ring, 0), fr = frameOf(v3.madd(f.p, f.out, cm(0.3)), f.out, Y);
    const w = cm(5.6), h = cm(4.8), rr = cm(1.4), loop: Vec3[] = [];
    // A rounded square, corner by corner.
    for (const [cx, cy, a0] of [[w - rr, h - rr, 0], [-(w - rr), h - rr, Math.PI / 2], [-(w - rr), -(h - rr), Math.PI], [w - rr, -(h - rr), 1.5 * Math.PI]] as const)
      for (let k = 0; k <= 4; k++) {
        const a = a0 + (k / 4) * (Math.PI / 2);
        loop.push(v3.add(fr.o, v3.add(v3.scale(fr.x, cx + Math.cos(a) * rr), v3.scale(fr.y, cy + Math.sin(a) * rr))));
      }
    const frameBar = cord(loop, cm(0.75), true, 10);
    // The prong across the middle, from one side of the frame, and the bar it hinges on.
    const prong = cord([v3.add(fr.o, v3.scale(fr.x, -(w - cm(0.6)))), v3.madd(v3.add(fr.o, v3.scale(fr.x, cm(1.4))), fr.z, cm(0.25))], cm(0.38), false, 8);
    parts.push({ mesh: merge([frameBar, prong])!, material: mat('Belt buckle', null, { ...GOLD, roughness: 0.26 }) });
  }
  return parts;
}

/** Trousers in the coat's velvet, roomy, tucked into the boots. */
function santaTrousers(g: GCtx, st: GarmentStyle): GPart[] {
  return shellPart(g, {
    covers: (v) => (isTrunk(v) && v.t < 0.3) || v.region === REGION.upperleg || (v.region === REGION.lowerleg && v.t < 0.6),
    offset: (v) => cm(1.2) + (v.region === REGION.lowerleg ? cm(0.4) : 0), tile: 0.3, relax: 3,
  }, cloth(g, 'Trousers', st, { roughness: 0.8 }));
}

/**
 * The stocking cap: a plush fur brim round the head, and a velvet cap rising from it that bends over to the back and
 * the wearer's right, its tip hanging down beside the head with a fur pom-pom.
 */
function santaHat(g: GCtx, st: GarmentStyle): GPart[] {
  const b = g.body, H = b.L.crownY - b.L.chinY;
  const head = points(b, (v) => v.region === REGION.head);
  const n = v3.norm([0, 1, -0.3]), centre: Vec3 = [0, b.L.chinY + 0.8 * H, b.L.headZ];
  // The brim: one ring round the widest part of the head across its height, repeated up the band.
  const brimRing = hullRing(head, { origin: centre, normal: n, ref: [0, 0, 1] }, { slab: cm(3.2), samples: 48, offset: cm(0.7) });
  if (!brimRing) return [];
  const brimBase: Vec3[][] = [];
  for (let k = 0; k <= 6; k++) brimBase.push(brimRing.map((p) => v3.madd(p, n, -cm(2.4) + cm(4.8) * (k / 6))));
  const brim = plushRings(brimBase, cm(2.1));
  // The cap's middle line: up from the brim, over and down (a cubic curve), and its cross-section shrinking to a point.
  const c0 = v3.madd(centroid(brimRing), n, cm(2)), side = v3.norm([-0.55, 0, -0.84]);
  const P = [c0, v3.madd(c0, n, cm(12)), v3.add(v3.madd(c0, n, cm(16)), v3.scale(side, cm(15))), v3.add(v3.madd(c0, n, -cm(1)), v3.scale(side, cm(25)))];
  const bez = (t: number): Vec3 => {
    const u = 1 - t;
    return v3.add(v3.add(v3.scale(P[0], u * u * u), v3.scale(P[1], 3 * u * u * t)), v3.add(v3.scale(P[2], 3 * u * t * t), v3.scale(P[3], t * t * t)));
  };
  // The brim ring's shape in the brim's plane, carried along the line (turning with it as little as it can).
  let fx = v3.norm(v3.cross(Y, [0, 0, 1])), fz = v3.cross(fx, n);
  fx = v3.norm(v3.cross(n, fz));
  const shape = brimRing.map((p) => { const d = v3.sub(p, centroid(brimRing)); return [v3.dot(d, fx), v3.dot(d, fz)] as [number, number]; });
  const R = 28, rings: Vec3[][] = [];
  let T = n, ux = fx, uz = fz;
  for (let i = 0; i <= R; i++) {
    const t = i / R, p = bez(t), next = bez(Math.min(1, t + 1e-3)), prev = bez(Math.max(0, t - 1e-3));
    const T1 = v3.norm(v3.sub(next, prev));
    // Turn the frame by the smallest rotation taking the last direction to this one.
    const axis = v3.cross(T, T1), sin = v3.len(axis);
    if (sin > 1e-6) {
      const k = v3.scale(axis, 1 / sin), cos = v3.dot(T, T1);
      const rot = (q: Vec3) => v3.add(v3.add(v3.scale(q, cos), v3.scale(v3.cross(k, q), sin)), v3.scale(k, v3.dot(k, q) * (1 - cos)));
      ux = rot(ux); uz = rot(uz);
    }
    T = T1;
    // Full width at the brim, narrowing fast at first, then slowly to the tip; soft folds where it bends.
    const k = 0.05 + 0.95 * Math.pow(1 - t, 1.15) * (1 + 0.06 * Math.sin(t * Math.PI));
    rings.push(shape.map(([a, c], j) => {
      const fold = 1 + 0.035 * Math.sin((j / shape.length) * Math.PI * 6 + t * 7) * Math.sin(Math.PI * t);
      return v3.add(p, v3.add(v3.scale(ux, a * k * fold), v3.scale(uz, c * k * fold)));
    }));
  }
  const capMesh = merge([loftRings(rings, { closedAround: true, tileU: 0.25, tileV: 0.25 }), capRing(rings[R], true)])!;
  const cap = orientOutward(capMesh, bez(0.5));
  // The pom-pom: a ball of fur at the tip, tufted.
  const tip = bez(1), lat: Vec3[][] = [];
  for (let i = 0; i <= 24; i++) {
    const phi = 0.02 + (Math.PI - 0.04) * (i / 24), row: Vec3[] = [];
    for (let j = 0; j < 40; j++) { const th = (j / 40) * Math.PI * 2; row.push([tip[0] + Math.sin(phi) * Math.cos(th) * cm(4.8), tip[1] + Math.cos(phi) * cm(4.6), tip[2] + Math.sin(phi) * Math.sin(th) * cm(4.8)]); }
    lat.push(row);
  }
  const ball = merge([loftRings(lat, { closedAround: true, tileU: 0.06, tileV: 0.06 }), capRing(lat[0], true), capRing(lat[24], false)])!;
  const bp = new Float32Array(ball.positions);
  for (let i = 0; i < bp.length; i += 3) {
    const q: Vec3 = [bp[i], bp[i + 1], bp[i + 2]], d = v3.norm(v3.sub(q, tip));
    const lump = cm(1.3) * (noise3(q[0] * 6, q[1] * 6, q[2] * 6) - 0.5) + cm(0.35) * (noise3(q[0] * 16 + 2, q[1] * 16, q[2] * 16) - 0.5);
    for (let k = 0; k < 3; k++) bp[i + k] += d[k] * lump;
  }
  ball.positions = bp;
  const pom = orientOutward(ball, tip);
  // The whole hat moves with the head.
  const onHead = (m: PolyMesh) => { const at = new Float32Array(m.positions.length); for (let i = 0; i < at.length; i += 3) at.set(centre, i); return at; };
  const plush = fur(g, 'Hat fur');
  return [
    { mesh: cap, material: { ...cloth(g, 'Stocking cap', st, { roughness: 0.9 }), doubleSided: true }, headwear: true, skinAt: onHead(cap), smooth: true },
    { mesh: brim, material: plush, headwear: true, skinAt: onHead(brim), smooth: true },
    { mesh: pom, material: plush, skinAt: onHead(pom), smooth: true },
  ];
}

/**
 * Tall black leather boots: a roomy last round the foot with a stacked sole and heel, a shaft up the leg to just below
 * the knee and a turned-down top.
 */
function tallBoots(g: GCtx, st: GarmentStyle): GPart[] {
  const b = g.body, leather = cloth(g, 'Boot leather', st, { roughness: 0.36 });
  const feet: { upper: PolyMesh; sole: PolyMesh; mid: Vec3 }[] = [];
  for (const s of [1, -1]) {
    const l = last(b, s, { margin: cm(1.2), toeH: cm(4.8), instep: cm(1.5), toe: cm(1.8), heel: cm(1.2), collarRise: cm(9), toeFrom: 0.72 });
    if (!l) return [];
    const { level, zMid } = soleOutline(l, cm(0.45), 0.68);
    const { minY, sx0, sx1, world } = l;
    const sTop = minY + cm(0.3), sBot = minY - cm(1.6);
    const soleRings = [level(sTop, cm(0.1)), level(sTop - cm(0.1), 0), level(sBot + cm(0.2), 0), level(sBot, cm(0.25))];
    const sole = orientOutward(merge([loftRings(soleRings, { closedAround: true, tileU: 0.12, tileV: 0.05 }), capRing(soleRings[0], true), capRing(soleRings[soleRings.length - 1], false)])!, world(sx0 + (sx1 - sx0) / 2, minY - cm(0.5), zMid));
    feet.push({ upper: l.upper, sole, mid: l.mid });
  }
  // The shafts: from the ankle (inside the foot's top) to just below the knee, roomy enough for the trousers tucked
  // inside at the top.
  const shaft = buildShell(b, g.faceVerts, { covers: (v) => v.region === REGION.lowerleg && v.t > 0.1, offset: (v) => cm(1.0) + cm(1.3) * (1 - v.t), tile: 0.15, relax: 3 });
  const parts: GPart[] = [];
  const rigid = (mesh: PolyMesh) => rigidFeet(mesh, feet.map((f) => f.mid));
  const uppers = merge(feet.map((f) => f.upper))!, soles = merge(feet.map((f) => f.sole))!;
  parts.push({ mesh: uppers, material: leather, hides: feetMask(b, g.faceVerts), skinAt: rigid(uppers) });
  parts.push({ mesh: soles, material: mat('Boot soles', null, { color: '#151312', roughness: 0.7 }), ground: true, skinAt: rigid(soles) });
  if (shaft) parts.push({ mesh: shaft.mesh, material: leather, hides: shaft.covered, smooth: true });
  // The turned-down tops: a cuff round each shaft's top edge.
  for (const s of [1, -1]) {
    const [a0, a1] = b.axis(REGION.lowerleg, s), pts = b.verts(REGION.lowerleg, s).map((v) => b.p(v));
    const top = solidBand(pts, { origin: v3.lerp(a0, a1, 0.15), normal: v3.sub(a1, a0) }, cm(7), cm(0.5), cm(2.2), { samples: 40, tileU: 0.12, slab: cm(4) });
    if (top) parts.push({ mesh: top, material: leather });
  }
  return parts;
}

export const SANTA: GarmentDef[] = [
  { id: 'santa_coat', label: 'Father Christmas coat (fur trim, belt)', slot: 'top', patterns: ['velvet', 'solid'], color: '#b3141c', color2: '#e0505a', setOnly: true, build: santaCoat },
  { id: 'santa_trousers', label: 'Father Christmas trousers', slot: 'bottom', patterns: ['velvet', 'solid'], color: '#b3141c', color2: '#e0505a', setOnly: true, build: santaTrousers },
  { id: 'santa_hat', label: 'Stocking cap (fur brim, pom-pom)', slot: 'hat', patterns: ['velvet', 'solid'], color: '#b3141c', color2: '#e0505a', build: santaHat },
  { id: 'tall_boots', label: 'Tall leather boots (turned-down tops)', slot: 'feet', patterns: ['nappa', 'leather', 'patent'], color: '#141211', color2: '#000000', build: tallBoots },
];
