/**
 * The forest trail: a walking trail through mixed woodland on a clear day, built in code for Studio's `forest-trail`.
 *
 * Plan (metres, Studio's frame; the ground is at y 0):
 * - The trail runs north–south along x 0 (2.6 m of packed earth), the whole length of the set.
 * - A gravel forest track crosses it east–west along z 24 (5 m wide), wide enough to drive; a signpost at the junction.
 * - A brook runs east–west along z -12; the trail crosses it on a timber footbridge.
 * - A clearing at (-9, 4) west of the trail with log seats round a ring of stones; a bench by the trail at (2.6, 8).
 * - Pines and broadleaf trees all round, ferns, rocks, a fallen trunk and mushrooms; hills beyond.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { VenueBuilder, type Look } from './kit';
import { bench, tree } from './furniture';
import { sign } from './harbour';

const FLOOR: Look = { surface: 'grass', color: '#5f7d46', rough: 1 };
const LITTER: Look = { surface: 'concrete', color: '#7a6448', rough: 1 };
const EARTH: Look = { surface: 'gravel', color: '#9c8364', rough: 1 };
const GRAVEL: Look = { surface: 'gravel', color: '#b5aa96', rough: 1 };
const BARK: Look = { surface: 'concrete', color: '#5b4636', rough: 1 };
const PINE: Look = { surface: 'leaves', color: '#3f6b3c', rough: .95 };
const PINE_DARK: Look = { surface: 'leaves', color: '#33573a', rough: .95 };
const FERN: Look = { surface: 'leaves', color: '#6f9a48', rough: .9, side: 'double' };
const MOSS_ROCK: Look = { color: '#8a8a7c', rough: 1, flat: true };
const TIMBER: Look = { surface: 'deck', color: '#8f7454', rough: .9 };

const BUSH: Look = { color: '#3d6230', rough: 1 }, BUSH_DARK: Look = { color: '#32522a', rough: 1 };
const TRACK_Z = 24, BROOK_Z = -12, CLEARING = { x: -9, z: 4, r: 6 };
const rand = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;return v - Math.floor(v); };

export function buildForest(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('forest-trail');
  ground(b);
  brook(b);
  bridge(b);
  clearing(b);
  junction(b);
  woodland(b);
  undergrowth(b);
  hills(b);
  b.regions.push(
    { id: 'forest-path', kind: 'walkway', bounds: [-1.3, -170, 1.3, 170], y: 0 },
    { id: 'forest-track', kind: 'road', bounds: [-170, TRACK_Z - 2.5, 170, TRACK_Z + 2.5], y: 0 },
    { id: 'clearing', kind: 'court', bounds: [CLEARING.x - 4, CLEARING.z - 4, CLEARING.x + 4, CLEARING.z + 4], y: 0 },
  );
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.performanceBounds = { minX: -180, maxX: 180, minZ: -180, maxZ: 180 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

function ground(b: VenueBuilder) {
  b.box([1200, .04, 1200], [0, -.06, 0], FLOOR, { cast: false });
  // Leaf litter either side of the trail, the trail itself and the track.
  b.box([5.2, .02, 340], [0, -.035, 0], LITTER, { cast: false });
  b.box([2.6, .03, 340], [0, -.02, 0], EARTH, { cast: false });
  b.box([340, .03, 5], [0, -.015, TRACK_Z], GRAVEL, { cast: false });
  for (const z of [TRACK_Z - 1.2, TRACK_Z + 1.2]) b.box([340, .01, .5], [0, 0, z], { surface: 'grass', color: '#7c8f55', rough: 1 }, { cast: false });
  // Roots and stones along the trail's edges.
  for (let i = 0; i < 80; i++) {
    const side = i % 2 ? 1 : -1, z = -160 + i * 4 + rand(i) * 3;
    if (Math.abs(z - BROOK_Z) < 3.5 || Math.abs(z - TRACK_Z) < 3.5) continue;
    b.sphere(.08 + rand(i + 5) * .08, [side * (1.35 + rand(i + 9) * .3), .02, z], MOSS_ROCK, { scale: [1.4, .5, 1], seg: 6, cast: false });
  }
}

/** The brook: a shallow ribbon of water between stony banks, east–west across the woods. */
function brook(b: VenueBuilder) {
  b.section('brook', 'static', () => {
    for (let i = 0; i < 34; i++) {
      const x0 = -170 + i * 10, wob = (x: number) => Math.sin(x * .07) * 1.6 + Math.sin(x * .19) * .5, x1 = x0 + 10;
      const z0 = BROOK_Z + wob(x0), z1 = BROOK_Z + wob(x1), len = Math.hypot(10, z1 - z0), yaw = -Math.atan2(z1 - z0, 10);
      b.box([len + .2, .04, 3.2], [(x0 + x1) / 2, -.04, (z0 + z1) / 2], { color: '#6b5a44', rough: 1 }, { ry: yaw, cast: false });
      b.box([len + .2, .02, 2.4], [(x0 + x1) / 2, -.005, (z0 + z1) / 2], { color: '#3b5f63', rough: .25, metal: .1 }, { ry: yaw, cast: false, receive: false });
    }
    // Stones in and along the water.
    for (let i = 0; i < 70; i++) {
      const x = -60 + rand(i + 40) * 120, z = BROOK_Z + Math.sin(x * .07) * 1.6 + Math.sin(x * .19) * .5 + (rand(i + 70) - .5) * 3.4;
      if (Math.abs(x) < 2.4) continue;
      b.sphere(.12 + rand(i + 90) * .22, [x, .02, z], MOSS_ROCK, { scale: [1.3, .55, 1], seg: 7 });
    }
  });
}

/** The footbridge where the trail crosses the brook: a timber deck on beams, with a handrail each side. */
function bridge(b: VenueBuilder) {
  b.section('bridge', 'static', () => {
    const z = BROOK_Z + Math.sin(0) * 1.6, len = 5.4;
    for (let i = 0; i < 18; i++) b.box([1.9, .05, .28], [0, .16, z - len / 2 + .15 + i * .3], TIMBER, { cast: false });
    for (const x of [-.75, .75]) b.box([.16, .14, len], [x, .07, z], { surface: 'deck', color: '#6e5a43', rough: .95 });
    for (const x of [-1, 1]) {
      for (const dz of [-2.5, -.8, .8, 2.5]) b.box([.1, 1, .1], [x, .6, z + dz], TIMBER);
      b.box([.08, .08, len], [x, 1.08, z], TIMBER);b.box([.05, .05, len], [x, .62, z], TIMBER, { cast: false });
    }
  });
}

/** The clearing: log seats round a ring of stones, a stump with an axe-cut top. */
function clearing(b: VenueBuilder) {
  b.section('clearing', 'static', () => {
    const { x, z } = CLEARING;
    const disc = new THREE.CircleGeometry(4.6, 40);disc.rotateX(-Math.PI / 2);disc.translate(x, -.01, z);b.mesh(disc, { surface: 'grass', color: '#86a058', rough: 1 }, { cast: false });
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2;b.sphere(.16, [x + Math.cos(a) * .75, .05, z + Math.sin(a) * .75], MOSS_ROCK, { scale: [1.2, .6, 1], seg: 6 }); }
    b.cylinder(.6, .6, .02, [x, .01, z], { color: '#3a3430', rough: 1 }, { seg: 20, cast: false });
    // Three logs round the ring, seats on each facing the middle.
    for (const a of [Math.PI * .1, Math.PI * .8, Math.PI * 1.45]) {
      const r = 2.4, lx = x + Math.cos(a) * r, lz = z + Math.sin(a) * r;
      log(b, .25, 2, lx, .25, lz, -a + Math.PI / 2);
      for (const t of [-.45, .45]) { const sx = lx + Math.sin(a) * t, sz = lz - Math.cos(a) * t;b.seat(sx, .5, sz, Math.atan2(x - sx, z - sz)); }
      b.solid(lx, lz, 1.4, 1.4, .5, { id: 'log-seat' });
    }
    b.cylinder(.35, .4, .5, [x + 3.6, .25, z - 2.6], BARK, { seg: 14 });b.cylinder(.33, .33, .01, [x + 3.6, .505, z - 2.6], { color: '#c9a77a', rough: .9 }, { seg: 14, cast: false });
    b.solid(x + 3.6, z - 2.6, .8, .8, .5, { id: 'stump' });
    bench(b, 2.6, 8, -Math.PI / 2);
  });
}

/** The junction of trail and track: a signpost with three arms, a waymarker post and a log barrier. */
function junction(b: VenueBuilder) {
  b.section('junction', 'static', () => {
    const x = 3.4, z = TRACK_Z - 3.4;
    b.box([.14, 2.4, .14], [x, 1.2, z], TIMBER);
    for (const [y, yaw, text] of [[2.1, 0, 'RIDGE TRAIL'], [1.8, Math.PI / 2, 'LAKE VIEW'], [1.5, Math.PI, 'CAR PARK']] as const) {
      b.at(x, y, z, yaw, () => { b.box([1.1, .22, .04], [.6, 0, 0], TIMBER);b.panel(1, .17, [.6, 0, .025], sign(text, '#5a4632'), 0); });
    }
    b.solid(x, z, .3, .3, 2.4, { id: 'signpost' });
    // Waymarker posts along the trail, a band of colour on each.
    for (let zz = -150; zz <= 150; zz += 25) {
      if (Math.abs(zz - TRACK_Z) < 6 || Math.abs(zz - BROOK_Z) < 6) continue;
      b.box([.12, .9, .12], [1.75, .45, zz], TIMBER);b.box([.13, .1, .13], [1.75, .78, zz], { color: '#d9a62e', rough: .6 }, { cast: false });
    }
  });
}

/** A log lying on its side, centred at (x, y, z), turned by yaw about its own middle. */
export function log(b: VenueBuilder, r: number, len: number, x: number, y: number, z: number, yaw: number) {
  const g = new THREE.CylinderGeometry(r * .92, r, len, 12);g.rotateZ(Math.PI / 2);g.rotateY(yaw);g.translate(x, y, z);b.mesh(g, BARK);
  for (const e of [-1, 1]) {
    const c = new THREE.CircleGeometry(r * (e < 0 ? .92 : 1) - .01, 12);c.rotateY(Math.PI / 2 * e);c.translate(e * (len / 2 + .005), 0, 0);c.rotateY(yaw);c.translate(x, y, z);
    b.mesh(c, { color: '#b89568', rough: .9 }, { cast: false });
  }
}

/** A pine: a straight trunk and stacked cones of needles. */
export function pine(b: VenueBuilder, x: number, z: number, h: number, seed: number) {
  b.cylinder(.12 * h / 10, .2 * h / 10, h * .45, [x, h * .225, z], BARK, { seg: 7 });
  const look = seed % 3 ? PINE : PINE_DARK;
  // The three tiers of needles are one piece, so Studio's maps see one canopy rather than three.
  const tiers = [0, 1, 2].map((i) => {
    const r = h * (.25 - i * .06), ch = h * (.34 - i * .05), y = h * (.24 + i * .2);
    const c = new THREE.ConeGeometry(r, ch, 8);c.rotateY(seed);c.translate(x, y + ch / 2, z);return c;
  });
  b.mesh(mergeGeometries(tiers, false)!, look);tiers.forEach((t) => t.dispose());
  b.solid(x, z, .4, .4, h * .45, { id: 'tree', kind: 'wall' });
}

/** The woods: trees on a jittered grid, denser near the trail, clear of the trail, track, brook and clearing. */
function woodland(b: VenueBuilder) {
  b.section('woodland', 'static', () => {
    let n = 0;
    const place = (x: number, z: number, near: boolean) => {
      if (Math.abs(x) < 5 || Math.abs(z - TRACK_Z) < 6.5 || Math.abs(z - BROOK_Z) < 4) return;
      if (Math.hypot(x - CLEARING.x, z - CLEARING.z) < CLEARING.r) return;
      const k = n++, broad = near && rand(k + 3) < .3;
      if (broad) tree(b, x, z, 8 + rand(k) * 3, k);else pine(b, x, z, 11 + rand(k + 1) * 7, k);
    };
    for (let gx = -60; gx <= 60; gx += 6.5) for (let gz = -90; gz <= 90; gz += 6.5) place(gx + (rand(gx * 3 + gz) - .5) * 4, gz + (rand(gx + gz * 7) - .5) * 4, true);
    for (let gx = -170; gx <= 170; gx += 15) for (let gz = -170; gz <= 170; gz += 15) {
      if (Math.abs(gx) <= 62 && Math.abs(gz) <= 92) continue;
      place(gx + (rand(gx * 5 + gz) - .5) * 7, gz + (rand(gx + gz * 11) - .5) * 7, false);
    }
  });
}

/** Ferns, rocks, a fallen trunk and mushrooms near the trail. */
function undergrowth(b: VenueBuilder) {
  b.section('undergrowth', 'static', () => {
    for (let i = 0; i < 90; i++) {
      const side = i % 2 ? 1 : -1, x = side * (2.6 + rand(i + 11) * 9), z = -70 + rand(i + 21) * 140;
      if (Math.abs(z - TRACK_Z) < 4 || Math.abs(z - BROOK_Z) < 3 || Math.hypot(x - CLEARING.x, z - CLEARING.z) < 4.8) continue;
      fern(b, x, z, .5 + rand(i + 31) * .4, i);
    }
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1, x = side * (4 + rand(i + 51) * 14), z = -60 + rand(i + 61) * 120;
      if (Math.abs(z - TRACK_Z) < 5 || Math.hypot(x - CLEARING.x, z - CLEARING.z) < 5) continue;
      b.sphere(.4 + rand(i + 71) * .5, [x, .1, z], MOSS_ROCK, { scale: [1.3, .65, 1], seg: 8 });
    }
    // Low bushes between the trees.
    for (let i = 0; i < 60; i++) {
      const side = i % 2 ? 1 : -1, x = side * (3.4 + rand(i + 131) * 22), z = -80 + rand(i + 141) * 160;
      if (Math.abs(z - TRACK_Z) < 4.5 || Math.abs(z - BROOK_Z) < 3.5 || Math.hypot(x - CLEARING.x, z - CLEARING.z) < 5.4 || Math.hypot(x - 6.5, z + 4) < 4.5) continue;
      const r = .55 + rand(i + 151) * .6;
      b.sphere(r, [x, r * .45, z], i % 3 ? BUSH : BUSH_DARK, { scale: [1.3, .8, 1.1], seg: 9 });
      if (r > .9) b.solid(x, z, r * 2.2, r * 2, r * .9, { id: 'bush' });
    }
    // A fallen trunk east of the trail, mushrooms along it.
    const fx = 6.5, fz = -4;
    log(b, .36, 7, fx, .34, fz, .5);
    b.solid(fx, fz, 6.4, 3.6, .7, { id: 'fallen-trunk' });
    for (let i = 0; i < 7; i++) {
      const t = -2.5 + i * .8, mx = fx + Math.cos(.5) * t, mz = fz - Math.sin(.5) * t + .45;
      b.cylinder(.025, .03, .1, [mx, .05, mz], { color: '#efe6d2' }, { seg: 6, cast: false });
      b.sphere(.07, [mx, .1, mz], { color: i % 3 ? '#b4643a' : '#d9c7a4', rough: .7 }, { scale: [1, .5, 1], seg: 8, cast: false });
    }
  });
}

/** A fern: a crown of arching fronds. */
export function fern(b: VenueBuilder, x: number, z: number, s: number, seed: number) {
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2 + seed, g = new THREE.PlaneGeometry(.22 * s, 1.1 * s, 1, 4), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const v = (p.getY(k) + .55 * s) / (1.1 * s);p.setX(k, p.getX(k) * Math.sin(Math.PI * Math.min(1, v + .1)));p.setZ(k, Math.pow(v, 2) * .5 * s); }
    g.translate(0, .55 * s, 0);g.rotateX(-1.05);g.rotateY(a);g.translate(x, .02, z);g.computeVertexNormals();b.mesh(g, FERN, { cast: false });
  }
}

/** Wooded hills beyond the set, far enough not to crowd it. */
function hills(b: VenueBuilder) {
  b.section('hills', 'static', () => {
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, r = 480 + (i % 3) * 50, x = Math.cos(a) * r, z = Math.sin(a) * r;
      b.sphere(90 + (i % 3) * 25, [x, -30, z], { surface: 'leaves', color: i % 2 ? '#4d6b45' : '#5b7a4f', rough: 1 }, { scale: [1.6, .55, 1], seg: 16, cast: false });
    }
  });
}
