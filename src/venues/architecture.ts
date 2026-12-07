/**
 * Architecture for the venue sets: walls with doors and windows, floors and ceilings, stairs, columns, balustrades,
 * railings and gates. Each piece draws its art and adds the solids Ara Play walks against.
 */
import * as THREE from 'three';
import type { Look, VenueBuilder } from './kit';

export interface Opening {
  /** Centre along the wall, in metres from its start. */
  at: number; w: number;
  kind: 'door' | 'double' | 'glass' | 'window' | 'arch' | 'open' | 'french';
  /** Window sill and top (doors start at the floor). */
  sill?: number; top?: number;
  /** A door's leaves: open (swung back against the wall) or shut (still passable in Play only when open). */
  shut?: boolean;
}
export interface WallSpec {
  /** Start and end of the wall's centre line: along X (same z) or along Z (same x). */
  a: [number, number]; b: [number, number];
  y0?: number; y1: number; t?: number;
  /** Surfaces: `in` faces +X/+Z's opposite... see `outSide`. */
  inner: Look; outer?: Look;
  /** Which side the outer look faces: +1 is +Z for a wall along X, +X for a wall along Z. */
  outSide?: 1 | -1;
  openings?: Opening[];
  /** A skirting board and a cornice on the inner side. */
  trim?: boolean;
  /** Adds no solids (a decorative skin). */
  ghost?: boolean;
  frame?: Look; glass?: Look; door?: Look;
}

export const GLASS: Look = { color: '#a9c4cc', rough: .04, metal: .1, opacity: .28, clear: true, env: 2 };
export const FRAME_WHITE: Look = { color: '#f2f0ea', rough: .45 };
export const BRASS: Look = { color: '#c9a45c', rough: .28, metal: .9 };
export const IRON: Look = { color: '#1d1f21', rough: .5, metal: .6 };
export const CHROME: Look = { color: '#d9dcdf', rough: .15, metal: 1 };

/** A wall along X or Z, split around its openings, with frames, glass and door leaves in them. */
export function wall(b: VenueBuilder, s: WallSpec) {
  const alongX = Math.abs(s.a[1] - s.b[1]) < 1e-6, start = alongX ? Math.min(s.a[0], s.b[0]) : Math.min(s.a[1], s.b[1]), end = alongX ? Math.max(s.a[0], s.b[0]) : Math.max(s.a[1], s.b[1]);
  const fixed = alongX ? s.a[1] : s.a[0], y0 = s.y0 ?? 0, y1 = s.y1, t = s.t ?? .22, len = end - start, out = s.outSide ?? 1;
  // Box helpers in "along / up / across" terms.
  const piece = (u0: number, u1: number, v0: number, v1: number, look: Look, depth = t, offset = 0) => {
    if (u1 - u0 < 1e-3 || v1 - v0 < 1e-3) return;
    const c = start + (u0 + u1) / 2, size = alongX ? [u1 - u0, v1 - v0, depth] : [depth, v1 - v0, u1 - u0], pos = alongX ? [c, (v0 + v1) / 2, fixed + offset] : [fixed + offset, (v0 + v1) / 2, c];
    b.box(size, pos, look);
  };
  const skin = (u0: number, u1: number, v0: number, v1: number) => {
    piece(u0, u1, v0, v1, s.inner);
    if (s.outer) piece(u0, u1, v0, v1, s.outer, .02, out * (t / 2 + .009));
  };
  const open = [...(s.openings ?? [])].sort((p, q) => p.at - q.at);
  let u = 0;
  for (const o of open) {
    const l = o.at - o.w / 2, r = o.at + o.w / 2, door = o.kind !== 'window', top = o.top ?? (door ? Math.min(y1 - y0 - .3, o.kind === 'arch' || o.kind === 'double' || o.kind === 'french' ? 2.9 : 2.3) : 2.3), sill = door ? 0 : o.sill ?? .9;
    skin(u, l, y0, y1);
    skin(l, r, y0 + top, y1);
    if (!door) skin(l, r, y0, y0 + sill);
    u = r;
    inserts(b, s, o, alongX, start, fixed, y0, t, out, sill, top);
  }
  skin(u, len, y0, y1);
  if (s.trim) {
    // Skirting and cornice on the inner face, broken at doors.
    let v = 0;
    const doors = open.filter((o) => o.kind !== 'window');
    for (const o of [...doors, { at: len + 10, w: 0 } as Opening]) {
      const l = Math.min(len, o.at - o.w / 2);
      if (l - v > .05) piece(v, l, y0, y0 + .14, { color: '#f4f1ea', rough: .5 }, .02, -out * (t / 2 + .01));
      v = o.at + o.w / 2;
    }
    piece(0, len, y1 - .12, y1, { color: '#f6f3ec', rough: .55 }, .06, -out * (t / 2 + .03));
  }
  if (s.ghost) return;
  // Solids: the wall between its doorways; windows stay solid.
  let w0 = 0;
  for (const o of [...open.filter((o) => o.kind !== 'window' && !o.shut), { at: len + 10, w: 0 } as Opening]) {
    const l = Math.min(len, o.at - o.w / 2);
    if (l - w0 > .05) {
      const c = start + (w0 + l) / 2;
      b.solid(alongX ? c : fixed, alongX ? fixed : c, alongX ? l - w0 : t, alongX ? t : l - w0, y1, { kind: 'wall', ...(y0 > 0 ? { baseY: y0 } : {}), id: 'wall' });
    }
    w0 = o.at + o.w / 2;
  }
}

function inserts(b: VenueBuilder, s: WallSpec, o: Opening, alongX: boolean, start: number, fixed: number, y0: number, t: number, out: number, sill: number, top: number) {
  const frame = s.frame ?? FRAME_WHITE, c = start + o.at, glass = s.glass ?? GLASS;
  const put = (along: number, up: number, across: number, size: number[], look: Look) => {
    const pos = alongX ? [c + along, y0 + up, fixed + across] : [fixed + across, y0 + up, c + along], sz = alongX ? size : [size[2], size[1], size[0]];
    b.box(sz, pos, look);
  };
  const ft = .07, fd = t + .04;
  if (o.kind === 'open') return;
  // Architrave around the opening.
  put(-o.w / 2 - ft / 2, (sill + top) / 2, 0, [ft, top - sill + (o.kind === 'window' ? 0 : 0), fd], frame);
  put(o.w / 2 + ft / 2, (sill + top) / 2, 0, [ft, top - sill, fd], frame);
  put(0, top + ft / 2, 0, [o.w + ft * 2, ft, fd], frame);
  if (o.kind === 'arch') { put(0, top + .25, 0, [o.w + .3, .12, fd + .04], frame);return; }
  if (o.kind === 'window') {
    // Sill outside, frame, a cross of glazing bars and glass.
    put(0, sill - .03, out * (t / 2 + .04), [o.w + .2, .06, .14], frame);
    put(0, (sill + top) / 2, 0, [o.w, top - sill, .02], glass);
    const panes = Math.max(1, Math.round(o.w / .7));
    for (let i = 1; i < panes; i++) put(-o.w / 2 + i * o.w / panes, (sill + top) / 2, 0, [.04, top - sill, .05], frame);
    put(0, sill + (top - sill) * .62, 0, [o.w, .04, .05], frame);
    return;
  }
  const leaf = s.door ?? { surface: 'walnut', color: '#9a7f66', rough: .45 }, leaves = o.kind === 'door' ? 1 : 2, lw = o.w / leaves;
  for (let i = 0; i < leaves; i++) {
    const hingeAlong = leaves === 1 ? -o.w / 2 : i === 0 ? -o.w / 2 : o.w / 2, dir = hingeAlong < 0 ? 1 : -1;
    const glassDoor = o.kind === 'glass' || o.kind === 'french';
    // A shut leaf sits in the opening; an open one stands back against the wall, swung 90° into the room.
    const across = -out * (t / 2 + lw / 2 + .02), alongPos = o.shut ? hingeAlong + dir * lw / 2 : hingeAlong + dir * .04;
    const size = o.shut ? [lw - .02, top - .02, .05] : [.05, top - .02, lw - .02], acrossPos = o.shut ? 0 : across;
    if (glassDoor) {
      const rail = o.kind === 'glass' ? CHROME : frame;
      if (o.shut) { put(alongPos, top / 2, acrossPos, [lw - .02, top - .02, .03], glass);for (const y of [.05, top - .05]) put(alongPos, y, acrossPos, [lw - .02, .08, .05], rail);for (const e of [-1, 1]) put(alongPos + e * (lw / 2 - .04), top / 2, acrossPos, [.06, top, .05], rail); }
      else { put(alongPos, top / 2, acrossPos, [.03, top - .02, lw - .02], glass);for (const y of [.05, top - .05]) put(alongPos, y, acrossPos, [.05, .08, lw - .02], rail); }
    } else {
      put(alongPos, top / 2, acrossPos, size, leaf);
      // Raised panels and a brass handle.
      for (const y of [top * .28, top * .7]) put(alongPos, y, acrossPos + (o.shut ? out * .03 : 0), o.shut ? [lw * .7, top * .3, .02] : [.02, top * .3, lw * .7], { ...leaf, rough: .4 });
      put(alongPos + (o.shut ? -dir * (lw / 2 - .1) : 0), 1.02, acrossPos + (o.shut ? 0 : -out * (lw / 2 - .1)) , [.04, .2, .06], BRASS);
    }
  }
}

/** A floor slab from y-th to y: its top surface, its underside a ceiling (cut away from above), and its solid. */
export function floorSlab(b: VenueBuilder, rect: [number, number, number, number], y: number, top: Look, opts: { th?: number; ceiling?: Look; solid?: boolean; holes?: number[][][] } = {}) {
  const [x0, z0, x1, z1] = rect, th = opts.th ?? .25;
  if (opts.holes?.length) b.slab([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y - .02, .02, top, opts.holes);
  else b.box([x1 - x0, .02, z1 - z0], [(x0 + x1) / 2, y - .01, (z0 + z1) / 2], top);
  if (opts.ceiling) {
    const c = b.box([x1 - x0, th - .02, z1 - z0], [(x0 + x1) / 2, y - .02 - (th - .02) / 2, (z0 + z1) / 2], opts.ceiling, { cast: false });
    c.userData.ceiling = true;
  }
  if (opts.solid !== false && y > .05) b.solid((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y, { baseY: y - th, kind: 'crate', id: 'floor' });
}

/**
 * A straight flight of stairs from (x, z) at y0, climbing in direction dir to y1: treads with nosing, risers, closed
 * strings and a solid mass beneath. Each step is a solid in Play.
 */
export function stairs(b: VenueBuilder, s: { x: number; z: number; dir: 'x+' | 'x-' | 'z+' | 'z-'; width: number; y0: number; y1: number; tread?: number; look: Look; riser?: Look; string?: Look; rails?: ('left' | 'right')[]; railLook?: Look; carpet?: Look }) {
  const rise = s.y1 - s.y0, steps = Math.max(1, Math.round(rise / .18)), r = rise / steps, tr = s.tread ?? .3, len = steps * tr;
  const sx = s.dir === 'x+' ? 1 : s.dir === 'x-' ? -1 : 0, sz = s.dir === 'z+' ? 1 : s.dir === 'z-' ? -1 : 0, alongX = sx !== 0;
  const at = (d: number, side: number) => alongX ? [s.x + sx * d, s.z + side] : [s.x + side, s.z + sz * d];
  for (let i = 0; i < steps; i++) {
    const top = s.y0 + r * (i + 1), [cx, cz] = at((i + .5) * tr, 0);
    const size = alongX ? [tr, top, s.width] : [s.width, top, tr];
    b.box([size[0], r, size[2]], [cx, top - r / 2, cz], s.riser ?? s.look);
    b.box(alongX ? [tr + .03, .035, s.width + .02] : [s.width + .02, .035, tr + .03], [cx + sx * .015, top + .0175 - .035, cz + sz * .015], s.look);
    if (s.carpet) {
      // The runner covers the tread and turns down over the riser.
      b.box(alongX ? [tr + .01, .012, s.width * .7] : [s.width * .7, .012, tr + .01], [cx, top + .006, cz], s.carpet);
      const [fx, fz] = at(i * tr, 0);b.box(alongX ? [.012, r, s.width * .7] : [s.width * .7, r, .012], [fx - sx * .006, top - r / 2, fz - sz * .006], s.carpet, { cast: false });
    }
    b.solid(cx, cz, alongX ? tr : s.width, alongX ? s.width : tr, top + .001, { kind: 'crate', id: 'step' });
  }
  // The mass beneath: a sloped string wall each side, closing the stair down to the floor below.
  for (const side of [-1, 1]) {
    const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(len, 0), new THREE.Vector2(len, s.y1 + .12), new THREE.Vector2(0, s.y0 + .12)].map((p) => p));
    const g = new THREE.ExtrudeGeometry(shape, { depth: .06, bevelEnabled: false });
    // Shape x runs along the flight, y is up; place it at the side.
    g.translate(0, 0, -.03);
    const m = new THREE.Matrix4().makeRotationY(alongX ? (sx > 0 ? 0 : Math.PI) : sz > 0 ? -Math.PI / 2 : Math.PI / 2);
    g.applyMatrix4(m);const [px, pz] = at(0, side * (s.width / 2 + .03));g.translate(px, 0, pz);
    b.mesh(g, s.string ?? s.riser ?? s.look);
  }
  if (s.y0 > .05) {
    // Under a raised flight, its landing's height continues down to the floor.
    const [cx, cz] = at(len / 2, 0);
    b.box(alongX ? [len, s.y0, s.width] : [s.width, s.y0, len], [cx, s.y0 / 2, cz], s.string ?? s.riser ?? s.look);
  }
  for (const side of s.rails ?? []) {
    const off = (side === 'left' ? -1 : 1) * (s.width / 2 - .05) * (alongX ? (sx > 0 ? -1 : 1) : sz > 0 ? 1 : -1);
    const [ax, az] = at(0, off), [bx, bz] = at(len, off);
    balustrade(b, [ax, az, s.y0 + r], [bx, bz, s.y1 + .02], { look: s.railLook ?? { color: '#f3f1eb', rough: .4 }, rail: { surface: 'walnut', color: '#8a6a50', rough: .35 }, solid: false });
  }
  return { len, end: at(len, 0) };
}

/** A turned baluster's profile, .9 m tall. */
const BALUSTER = [[.0, 0], [.055, 0], [.055, .06], [.035, .1], [.03, .16], [.06, .32], [.065, .42], [.04, .52], [.028, .62], [.03, .72], [.045, .78], [.045, .84], [0, .84]];
/**
 * A balustrade from [x, y, z] to [x, y, z] (a sloping one follows a stair): turned balusters, a handrail and a bottom
 * rail. Adds a solid along it unless told not to.
 */
export function balustrade(b: VenueBuilder, from: number[], to: number[], opts: { look: Look; rail?: Look; height?: number; spacing?: number; solid?: boolean; iron?: boolean }) {
  const h = opts.height ?? .95, dx = to[0] - from[0], dz = to[2] - from[2], dy = to[1] - from[1], len = Math.hypot(dx, dz), n = Math.max(2, Math.round(len / (opts.spacing ?? .16)));
  const ang = Math.atan2(dx, dz);
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = from[0] + dx * t, z = from[2] + dz * t, y = from[1] + dy * t;
    if (opts.iron) b.box([.02, h - .06, .02], [x, y + h / 2, z], opts.look);
    else b.lathe(BALUSTER.map(([r, v]) => [r * .9, v * (h - .1) / .84]), [x, y + .03, z], opts.look, 8, { cast: i % 2 === 0 });
  }
  // Newel posts at the ends.
  for (const p of [from, to]) b.box([.16, h + .12, .16], [p[0], p[1] + (h + .12) / 2, p[2]], opts.rail ?? opts.look);
  const rail = (y: number, size: number[], look: Look) => {
    const g = new THREE.BoxGeometry(size[0], size[1], Math.hypot(len, dy));g.rotateX(-Math.atan2(dy, len));g.rotateY(ang);
    g.translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + y, (from[2] + to[2]) / 2);b.mesh(g, look);
  };
  rail(h, [.09, .07, 0], opts.rail ?? opts.look);rail(.04, [.07, .06, 0], opts.look);
  if (opts.solid !== false && Math.abs(dy) < .01) {
    const minX = Math.min(from[0], to[0]) - .05, maxX = Math.max(from[0], to[0]) + .05, minZ = Math.min(from[2], to[2]) - .05, maxZ = Math.max(from[2], to[2]) + .05;
    b.solid((minX + maxX) / 2, (minZ + maxZ) / 2, maxX - minX, maxZ - minZ, from[1] + h, { kind: 'wall', ...(from[1] > .05 ? { baseY: from[1] } : {}), id: 'rail' });
  }
}

/** A classical column: square plinth, moulded base, a fluted shaft that narrows a little, and a capital. */
export function column(b: VenueBuilder, x: number, z: number, y0: number, h: number, r: number, look: Look, opts: { solid?: boolean; order?: 'doric' | 'ionic' } = {}) {
  b.box([r * 2.6, r * .6, r * 2.6], [x, y0 + r * .3, z], look);
  b.lathe([[0, 0], [r * 1.25, 0], [r * 1.25, r * .18], [r * 1.12, r * .28], [r * 1.05, r * .45], [0, r * .45]], [x, y0 + r * .6, z], look, 24);
  const shaftH = h - r * 1.05 - r * 1.1, g = new THREE.CylinderGeometry(r * .88, r, shaftH, 24, 1, true);
  // Flutes: push every other ring of vertices in a little.
  const p = g.attributes.position;for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 - .035 * Math.max(0, Math.cos(a * 12));p.setX(i, p.getX(i) * k);p.setZ(i, p.getZ(i) * k); }
  g.computeVertexNormals();g.translate(x, y0 + r * 1.05 + shaftH / 2, z);b.mesh(g, look);
  const top = y0 + r * 1.05 + shaftH;
  b.lathe([[0, 0], [r * .92, 0], [r * .95, r * .08], [r * 1.3, r * .38], [r * 1.35, r * .45], [0, r * .45]], [x, top, z], look, 24);
  b.box([r * 2.8, r * .32, r * 2.8], [x, top + r * .45 + r * .16, z], look);
  if (opts.order === 'ionic') for (const side of [-1, 1]) { b.cylinder(r * .3, r * .3, r * 2.6, [x + side * r * 1.25, top + r * .45, z], look, { rx: Math.PI / 2, seg: 16 }); }
  if (opts.solid !== false) b.solid(x, z, r * 2.6, r * 2.6, y0 + h, { kind: 'wall', ...(y0 > .05 ? { baseY: y0 } : {}), id: 'column' });
}

/** Iron railings with spear finials between square stone piers. */
export function ironFence(b: VenueBuilder, a: [number, number], c: [number, number], h: number, opts: { pier?: Look; spacing?: number; plinth?: number } = {}) {
  const dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz), n = Math.max(1, Math.round(len / .14)), plinth = opts.plinth ?? .45;
  const pier = opts.pier ?? { surface: 'ashlar', color: '#e6dccb', rough: .85 };
  b.box(Math.abs(dx) > Math.abs(dz) ? [len, plinth, .4] : [.4, plinth, len], [(a[0] + c[0]) / 2, plinth / 2, (a[1] + c[1]) / 2], pier);
  for (let i = 1; i < n; i++) {
    const t = i / n, x = a[0] + dx * t, z = a[1] + dz * t;
    b.box([.022, h - plinth, .022], [x, plinth + (h - plinth) / 2, z], IRON, { cast: i % 2 === 0 });
    b.cylinder(0, .03, .1, [x, h + .05, z], BRASS, { seg: 4, cast: false });
  }
  for (const y of [plinth + .12, h - .12]) b.box(Math.abs(dx) > Math.abs(dz) ? [len, .03, .035] : [.035, .03, len], [(a[0] + c[0]) / 2, y, (a[1] + c[1]) / 2], IRON);
  const piers = Math.max(1, Math.round(len / 6));
  for (let i = 0; i <= piers; i++) { const t = i / piers, x = a[0] + dx * t, z = a[1] + dz * t;b.box([.55, h + .25, .55], [x, (h + .25) / 2, z], pier);b.box([.68, .1, .68], [x, h + .3, z], pier);b.sphere(.17, [x, h + .5, z], pier, { seg: 12 }); }
}
