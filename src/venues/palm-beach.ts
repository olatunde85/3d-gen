/**
 * The palm beach: a tropical bay on a bright day, built in code for Studio's `beach`.
 *
 * Plan (metres, Studio's frame; the sea is -Z beyond the waterline at z -3.5, as Studio's swimmers and maps expect):
 * - Wet sand along the waterline (z -3.5…-1), the open sand behind it (x -6…6, z -1…12) kept clear for the cast.
 * - West: a palm grove with a hammock slung between two palms, thatched sunshades over loungers, beach towels.
 * - East: the dive hut with masks and fins, kayaks and paddleboards on the sand, a sandcastle with a bucket.
 * - The jetty runs out to sea at x 34…36.4 (deck level with the beach), a motorboat moored at its end.
 * - Behind (z 15…17): a sand path along the beach; thatched bungalows among palms beyond it.
 * - Out to sea: clear turquoise shallows turning deep blue, a small island with palms, a sailing boat.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { palm, lounger, WATER_LOOK } from './furniture';
import { sign } from './harbour';

const SHORE = -3.5;
const SAND: Look = { surface: 'concrete', color: '#f1e2c4', rough: 1 };
const SAND_WET: Look = { surface: 'concrete', color: '#d2bb94', rough: .45 };
const SHALLOWS: Look = { ...WATER_LOOK, color: '#3fc4c8', opacity: .62, normal: .4 };
const DEEP: Look = { ...WATER_LOOK, color: '#1f7fa8', opacity: .92, normal: .5 };
const TIMBER: Look = { surface: 'deck', color: '#b38d62', rough: .85 };
const TIMBER_GREY: Look = { surface: 'deck', color: '#a29886', rough: .9 };
const THATCH: Look = { surface: 'linen', color: '#b89660', rough: 1 };
const ROCK: Look = { color: '#8f867a', rough: 1, flat: true };
const WHITE: Look = { color: '#f4f2ec', rough: .5 };

export function buildPalmBeach(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('beach');
  sand(b);sea(b);grove(b);sunshades(b);diveHut(b);jetty(b);backdrop(b);
  b.water.push({ minX: -400, maxX: 400, minZ: -420, maxZ: SHORE });
  b.regions.push(
    { id: 'open-sand', kind: 'court', bounds: [-6, -1, 6, 12], y: 0 },
    { id: 'waters-edge', kind: 'walkway', bounds: [-30, -3.4, 30, -1], y: 0 },
    { id: 'beach-path', kind: 'walkway', bounds: [-50, 15, 50, 17], y: 0 },
    { id: 'jetty', kind: 'dock', bounds: [34, -40, 36.4, SHORE], y: 0 },
  );
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.performanceBounds = { minX: -180, maxX: 180, minZ: -180, maxZ: 180 };
  g.userData.waterAreas = b.water.map((w) => ({ ...w }));
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  g.userData.viewDistance = [140, 900];
  return b;
}

const rand = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453;return x - Math.floor(x); };

function sand(b: VenueBuilder) {
  b.section('sand', 'static', () => {
    b.box([900, .06, 450], [0, -.03, SHORE + 225], SAND, { cast: false });
    b.box([900, .01, 2.5], [0, .004, SHORE + 1.25], SAND_WET, { cast: false });
    // Shells, footprints of seaweed and a few coconuts on the sand.
    for (let i = 0; i < 30; i++) b.sphere(.04 + (i % 3) * .015, [-20 + i * 1.4 + rand(i) * .6, .01, SHORE + .5 + rand(i + 9) * 2.2], { color: ['#f6efe4', '#e2c9b0', '#c9b9a8'][i % 3], rough: .8 }, { scale: [1.2, .45, 1], cast: false });
    for (const [x, z] of [[-10.6, 4.4], [-11.1, 4.9], [-7.6, 9.2], [12, 13]] as const) b.sphere(.11, [x, .09, z], { color: '#6e5032', rough: .9 }, { seg: 10 });
    // Low dunes with beach grass behind the beach.
    for (let i = 0; i < 18; i++) {
      const x = -80 + i * 9.5 + rand(i) * 3, z = 40 + rand(i + 3) * 4;
      b.sphere(4 + rand(i + 5) * 2, [x, -2.6, z], { surface: 'concrete', color: '#ecdab6', rough: 1 }, { scale: [1.6, .7, 1], seg: 12, cast: false });
      for (let k = 0; k < 6; k++) b.box([.05, .5 + rand(i * 7 + k) * .4, .05], [x - 2 + k * .8, .35, z - 1 + rand(i + k) * 2], { color: '#9aa25e', rough: 1 }, { rz: (rand(k + i) - .5) * .6, cast: false });
    }
  });
}

function sea(b: VenueBuilder) {
  b.section('sea', 'static', () => {
    b.box([800, .02, 36], [0, .015, SHORE - 18], SHALLOWS, { cast: false, receive: false });
    b.box([800, .02, 384], [0, .015, SHORE - 36 - 192], DEEP, { cast: false, receive: false });
    // Sand under the shallows, sloping away: it shows through as turquoise.
    b.box([800, .02, 40], [0, -.6, SHORE - 20], { color: '#e8d4ac', rough: 1 }, { cast: false });
    b.box([800, .02, 380], [0, -3, SHORE - 230], { color: '#3c6f80', rough: 1 }, { cast: false });
    // The wash at the water's edge and short runs of foam on the small waves behind it.
    b.box([800, .006, .5], [0, .03, SHORE - .05], { color: '#fbfaf6', rough: .6, opacity: .8 }, { cast: false, receive: false });
    for (let i = 0; i < 80; i++) {
      const row = i % 3, x = -80 + rand(i) * 160, l = 2 + rand(i + 50) * 6, z = SHORE - 1.4 - row * 2.6 - rand(i + 90) * 1;
      b.box([l, .006, .12 + rand(i + 7) * .12], [x, .031, z], { color: '#fbfaf6', rough: .6, opacity: .45 - row * .12 }, { cast: false, receive: false, ry: (rand(i + 3) - .5) * .12 });
    }
    // A small island with palms, and rocks off the western point.
    b.sphere(30, [-60, -24, -170], { color: '#e8d4ac', rough: 1 }, { scale: [1.8, 1, 1], seg: 18, cast: false });
    for (let i = 0; i < 9; i++) palm(b, -80 + i * 5 + rand(i) * 3, -170 + (rand(i + 2) - .5) * 14, 6 + rand(i + 4) * 3);
    for (let i = 0; i < 10; i++) b.sphere(.8 + rand(i) * 1.2, [-34 - i * 2.4, -.25, SHORE - 2 - rand(i + 1) * 5], { ...ROCK, color: '#6f675e' }, { scale: [1.5, .55, 1.1], seg: 7, cast: false });
  });
  // A sailing boat out in the bay.
  b.section('sailboat', 'static', () => {
    b.at(30, 0, -90, .4, () => {
      const hull = new THREE.CylinderGeometry(1.2, .8, 9, 12, 1, false, 0, Math.PI);hull.rotateX(Math.PI / 2);hull.rotateZ(Math.PI);hull.scale(1, .7, 1);hull.translate(0, .45, 0);b.mesh(hull, { ...WHITE, side: 'double' }, { cast: false });
      b.box([2.2, .06, 8.6], [0, .45, 0], { surface: 'deck', color: '#c9a77e' }, { cast: false });b.cylinder(.06, .08, 11, [0, 5.9, .6], WHITE, { seg: 8, cast: false });
      const sail = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1.2, .8), new THREE.Vector3(0, 11, .7), new THREE.Vector3(0, 1.2, 4.2)]);sail.computeVertexNormals();b.mesh(sail, { color: '#fbfaf5', rough: .8, side: 'double' }, { cast: false });
      const jib = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1.2, .3), new THREE.Vector3(0, 10, .5), new THREE.Vector3(0, 1.2, -3.6)]);jib.computeVertexNormals();b.mesh(jib, { color: '#f2efe6', rough: .8, side: 'double' }, { cast: false });
    });
  });
}

/** The palm grove to the west: leaning palms, a hammock between two of them, towels on the sand. */
function grove(b: VenueBuilder) {
  b.section('grove', 'static', () => {
    for (const [x, z, h] of [[-9.4, 4, 7.4], [-12.6, 5.6, 7], [-15, 1.8, 8], [-18.4, 6.4, 6.6], [-21, 2.6, 7.8], [-11, 11.4, 6.8], [-16.2, 12.6, 7.6], [-24.6, 9, 7], [9.2, 13.4, 7.2], [15.6, 12, 6.6], [19, 13.2, 7.8], [-4.6, 13.4, 7.4], [4.8, 13.2, 6.8]] as const) {
      palm(b, x, z, h);b.solid(x, z, .5, .5, h, { id: 'palm', kind: 'wall' });
    }
    // The hammock, slung between the palms at (-9.4, 4) and (-12.6, 5.6): a sagging bed of striped cloth.
    const a = new THREE.Vector3(-9.6, 1.55, 4.1), c = new THREE.Vector3(-12.4, 1.55, 5.5), mid = a.clone().add(c).multiplyScalar(.5);mid.y = .62;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, c), yaw = Math.atan2(c.x - a.x, c.z - a.z);
    for (let k = 0; k < 10; k++) {
      const p = curve.getPoint((k + .5) / 10), q = curve.getPoint((k + 1) / 10), r = curve.getPoint(k / 10), tilt = Math.atan2(q.y - r.y, Math.hypot(q.x - r.x, q.z - r.z));
      const g = new THREE.BoxGeometry(.95, .025, r.distanceTo(q) + .02);g.rotateX(-tilt);g.rotateY(yaw);g.translate(p.x, p.y, p.z);
      b.mesh(g, { surface: 'linen', color: k % 2 ? '#e7d9b8' : '#4f8fa6', rough: .95, side: 'double' }, { cast: true });
    }
    for (const end of [a, c]) b.cylinder(.015, .015, .5, [end.x, end.y + .02, end.z], { color: '#d9ccb0' }, { seg: 4, cast: false });
    b.seat(mid.x, mid.y + .1, mid.z, yaw - Math.PI / 2);b.solid(mid.x, mid.z, 1.2, 1.4, .8, { id: 'hammock' });
    // Beach towels laid out on the sand.
    for (const [x, z, r, cols] of [[-6.6, 1.6, .3, ['#f2c14e', '#f4f1e8']], [-4.6, 2.6, -.2, ['#3f8fb0', '#f4f1e8']], [7.4, 2.2, .15, ['#e88a6a', '#f4f1e8']]] as const)
      for (let k = 0; k < 5; k++) b.box([.9, .012, .36], [x + Math.sin(r) * (k - 2) * .36, .008, z + Math.cos(r) * (k - 2) * .36], { surface: 'linen', color: cols[k % 2], rough: 1 }, { ry: r, cast: false });
  });
}

/** Thatched sunshades with loungers beneath, and a sandcastle. */
function sunshades(b: VenueBuilder) {
  b.section('sunshades', 'static', () => {
    for (const [x, z] of [[-16, -.6], [-20.8, .4], [11.6, -.2], [16.2, .8], [20.8, -.4]] as const) {
      b.cylinder(.09, .11, 2.7, [x, 1.35, z], TIMBER_GREY, { seg: 10 });
      const cone = new THREE.ConeGeometry(1.9, .9, 14, 1, true);cone.translate(x, 2.85, z);b.mesh(cone, { ...THATCH, side: 'double' });
      for (let i = 0; i < 14; i++) { const t = i / 14 * Math.PI * 2;b.box([.04, .26, .14], [x + Math.cos(t) * 1.85, 2.48, z + Math.sin(t) * 1.85], THATCH, { ry: -t, cast: false }); }
      b.solid(x, z, .3, .3, 2.7, { id: 'sunshade', kind: 'wall' });
      for (const dx of [-.55, .55]) lounger(b, x + dx, z + 1.6, Math.PI, '#f6f3ec');
    }
    // A sandcastle with a bucket and spade near the water.
    const sx = 4.2, sz = -.2;
    b.cylinder(.55, .7, .3, [sx, .15, sz], { surface: 'concrete', color: '#d9c49e', rough: 1 }, { seg: 16 });
    for (const [dx, dz, h] of [[0, 0, .5], [-.38, -.3, .32], [.38, -.3, .32], [-.38, .3, .32], [.38, .3, .32]] as const) b.cylinder(.12, .15, h, [sx + dx, .3 + h / 2, sz + dz], { surface: 'concrete', color: '#d9c49e', rough: 1 }, { seg: 10 });
    b.cylinder(.14, .11, .22, [sx + .9, .11, sz + .3], { color: '#f2c14e', rough: .5 }, { seg: 12 });b.box([.04, .02, .4], [sx + .9, .02, sz - .25], { color: '#3f8fb0', rough: .5 }, { ry: .5 });
    b.solid(sx, sz, 1.4, 1.4, .8, { id: 'sandcastle' });
  });
}

/** The dive hut on the east of the beach: a timber hut under thatch, masks and fins on a rack, kayaks and boards. */
function diveHut(b: VenueBuilder) {
  b.section('dive-hut', 'wall', () => {
    b.at(14.6, 0, 8.2, -.25, () => {
      b.box([4.4, .12, 3.2], [0, .06, 0], TIMBER);
      b.box([4.2, 2.4, .1], [0, 1.3, -1.5], TIMBER);for (const sx of [-2.05, 2.05]) b.box([.1, 2.4, 3], [sx, 1.3, 0], TIMBER);
      b.box([4.2, 1, .12], [0, .6, 1.45], TIMBER);b.box([4.4, .06, .5], [0, 1.13, 1.5], TIMBER_GREY);
      for (const sx of [-2.05, 2.05]) b.box([.14, 2.9, .14], [sx, 1.45, 1.5], TIMBER_GREY);
      const roof = new THREE.ConeGeometry(3.5, 1.5, 4, 1, true);roof.rotateY(Math.PI / 4);roof.scale(1.05, 1, .8);roof.translate(0, 3.5, 0);b.mesh(roof, { ...THATCH, side: 'double' });
      b.panel(3, .45, [0, 2.6, 1.52], sign('DIVE & SNORKEL', '#2f7f93'));
      // Masks and fins hung on the back wall, a crate of snorkels on the counter.
      for (let k = 0; k < 5; k++) { b.box([.28, .16, .06], [-1.4 + k * .7, 1.8, -1.42], { color: ['#3fb6d8', '#f2c14e', '#3fb6d8', '#e88a6a', '#f2c14e'][k], rough: .3 });b.box([.18, .5, .04], [-1.4 + k * .7, 1.3, -1.42], { color: '#2a2f33', rough: .6 }); }
      b.box([.6, .25, .4], [.9, 1.28, 1.5], { color: '#3f8fb0', rough: .6 });
      b.solid(0, 0, 4.4, 3.2, 2.6, { id: 'dive-hut', kind: 'wall' });
    });
  });
  b.section('boats-on-sand', 'static', () => {
    // Kayaks and paddleboards pulled up on the sand.
    for (const [x, z, color, r] of [[10.4, 4.4, '#f2c14e', .1], [12, 4.8, '#3fb6d8', -.05], [13.6, 4.6, '#e88a6a', .08]] as const) {
      const hull = new THREE.SphereGeometry(1, 16, 8);hull.scale(.36, .18, 1.9);hull.rotateY(r);hull.translate(x, .14, z);b.mesh(hull, { color, rough: .35 });
      b.box([.38, .02, .8], [x, .3, z], { color: '#2a2f33', rough: .6 }, { ry: r });b.solid(x, z, .8, 3.8, .35, { id: 'kayak' });
    }
    b.at(17.6, 0, 4.6, .3, () => {
      for (const k of [0, 1]) b.box([.7, .1, 3], [k * .82, .3 + k * .02, 0], { color: k ? '#f4f2ec' : '#7fc6d0', rough: .3 }, { round: .05 });
      b.box([1.8, .3, .2], [.4, .15, -1], TIMBER_GREY);b.box([1.8, .3, .2], [.4, .15, 1], TIMBER_GREY);
      b.solid(.4, 0, 1.8, 3, .4, { id: 'boards' });
    });
  });
}

/** The jetty running out to sea, a motorboat at its end. */
function jetty(b: VenueBuilder) {
  b.section('jetty', 'static', () => {
    const x0 = 34, x1 = 36.4, z0 = SHORE + .5, z1 = -40, cx = (x0 + x1) / 2;
    for (let z = z0; z > z1; z -= .32) b.box([x1 - x0, .06, .28], [cx, .0, z], TIMBER);
    for (const x of [x0 + .1, x1 - .1]) b.box([.16, .16, z0 - z1], [x, -.11, (z0 + z1) / 2], TIMBER_GREY, { cast: false });
    for (let z = z0 - 1; z > z1; z -= 4) for (const x of [x0, x1]) b.cylinder(.13, .13, 2.4, [x, -.8, z], TIMBER_GREY, { seg: 8, cast: false });
    for (const x of [x0, x1]) { for (let z = z0 - 1; z > z1; z -= 4) b.box([.08, .9, .08], [x, .45, z], TIMBER_GREY);b.box([.08, .06, z0 - z1 - 1], [x, .92, (z0 + z1) / 2 - .5], TIMBER_GREY); }
    for (const x of [x0, x1]) b.solid(x, (z0 + z1) / 2, .2, z0 - z1, .95, { id: 'jetty-rail', kind: 'wall' });
    // The motorboat moored at the end.
    b.at(x1 + 1.9, 0, z1 + 4, 0, () => {
      const hull = new THREE.CylinderGeometry(1.1, .7, 6.4, 12, 1, false, 0, Math.PI);hull.rotateX(Math.PI / 2);hull.rotateZ(Math.PI);hull.scale(1, .6, 1);hull.translate(0, .38, 0);b.mesh(hull, { ...WHITE, side: 'double' });
      b.box([2, .05, 6], [0, .36, 0], { surface: 'deck', color: '#c9a77e' });b.box([1.4, .7, .06], [0, .75, -.6], { color: '#9fc4cf', rough: .05, opacity: .4, clear: true }, { rx: -.4, cast: false });
      b.box([1.9, .1, .1], [0, .4, 3.1], { color: '#2f7f93' });b.solid(0, 0, 2.2, 6.4, 1, { id: 'motorboat', kind: 'wall' });
    });
  });
}

/** Behind the beach: the sand path, thatched bungalows among palms, the green hills. */
function backdrop(b: VenueBuilder) {
  b.section('path', 'static', () => {
    for (let i = 0; i < 40; i++) { const x = -60 + i * 3 + rand(i) * 2, z = 18 + rand(i + 1) * 3;for (let k = 0; k < 5; k++) b.box([.04, .45 + rand(i + k) * .3, .04], [x + k * .12, .3, z + rand(k + i * 3) * .3], { color: '#9aa25e', rough: 1 }, { rz: (rand(k + i) - .5) * .7, cast: false }); }
    for (let x = -60; x < 60; x += 1.4) b.box([1.2, .02, 2], [x, .005, 16], { surface: 'deck', color: '#c8b08a', rough: .9 }, { cast: false });
  });
  b.section('bungalows', 'wall', () => {
    for (const [x, z] of [[-30, 26], [-18, 28], [-6, 27], [8, 29], [22, 27], [34, 26]] as const) {
      b.box([6, 3, 5], [x, 1.7, z], { surface: 'deck', color: '#b9966c', rough: .85 });b.box([6.6, .2, 1.8], [x, .1, z - 3.2], TIMBER);
      const roof = new THREE.ConeGeometry(5.2, 3, 4, 1, true);roof.rotateY(Math.PI / 4);roof.scale(1, 1, .9);roof.translate(x, 4.6, z);b.mesh(roof, { ...THATCH, side: 'double' });
      b.box([1.1, 2.1, .06], [x, 1.25, z - 2.53], { color: '#6b4f36', rough: .7 });for (const dx of [-1.9, 1.9]) b.box([1.1, 1, .06], [x + dx, 1.9, z - 2.53], { color: '#3c5560', rough: .1, metal: .3 });
      b.solid(x, z, 6, 5, 3.2, { id: 'bungalow', kind: 'building' });
      palm(b, x + 4.4, z + 1, 7 + rand(x) * 2);
    }
  });
  b.section('hills', 'static', () => {
    for (let i = 0; i < 9; i++) b.sphere(60 + rand(i) * 30, [-260 + i * 65, -30, 150 + rand(i + 1) * 40], { color: '#5f8a4c', rough: 1 }, { scale: [1.4, .7, 1], seg: 16, cast: false });
  });
}
