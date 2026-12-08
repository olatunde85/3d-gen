/**
 * The sunset beach: a sandy bay at golden hour, built in code for Studio's `sunset-beach`.
 *
 * Plan (metres, Studio's frame; the sea is -Z beyond the waterline at z -3.5, as Studio's swimmers and maps expect):
 * - The waterline and wet sand (z -3.5…-1), the open sand behind it (z -1…14) where the cast gathers (the reel's
 *   Finale stands at z 5.5…7.5 between x -3 and 3.5), clear of everything in the middle.
 * - West: the beach bar (a thatched shack, its counter and stools under string lights), surfboards, a fire pit.
 * - East: the lifeguard tower, loungers under parasols, the volleyball net further on.
 * - Behind (z 14…17): the boardwalk on posts, dunes with grass, palms and beach houses.
 * - Out to sea: the low sun on the horizon and its glitter on the water, sailing boats, a headland of rocks to the west.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { palm, lounger, parasol, WATER_LOOK } from './furniture';
import { sign } from './harbour';

const SHORE = -3.5;
const SAND: Look = { surface: 'concrete', color: '#e4c9a0', rough: 1 };
const SAND_WET: Look = { surface: 'concrete', color: '#b99c74', rough: .45 };
const SAND_DUNE: Look = { surface: 'concrete', color: '#e9d2ab', rough: 1 };
const SEA: Look = { ...WATER_LOOK, color: '#5f9aa6', opacity: .9, normal: .45 };
const TIMBER: Look = { surface: 'deck', color: '#a7835c', rough: .85 };
const TIMBER_GREY: Look = { surface: 'deck', color: '#9b9182', rough: .9 };
const THATCH: Look = { surface: 'hedge', color: '#b49a62', rough: 1 };
const ROCK: Look = { color: '#8a7f72', rough: 1, flat: true };
const RED: Look = { color: '#c9473a', rough: .6 };
const WHITE: Look = { color: '#f1eee6', rough: .6 };
const GLOW: Look = { color: '#fff1c8', emissive: '#ffd890', glow: 2 };

export function buildBeach(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('sunset-beach');
  sand(b);
  sea(b);
  bar(b);
  firePit(b);
  lifeguard(b);
  loungers(b);
  volleyball(b);
  boardwalk(b);
  backdrop(b);
  headland(b);
  b.water.push({ minX: -400, maxX: 400, minZ: -420, maxZ: SHORE });
  b.regions.push({ id: 'boardwalk', kind: 'walkway', bounds: [-60, 14.2, 60, 16.6], y: 0 }, { id: 'open-sand', kind: 'court', bounds: [-6, -1, 6, 13], y: 0 }, { id: 'waters-edge', kind: 'walkway', bounds: [-40, -3.4, 40, -1], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  sun(g);
  g.userData.performanceBounds = { minX: -180, maxX: 180, minZ: -180, maxZ: 180 };
  g.userData.waterAreas = b.water.map((w) => ({ ...w }));
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

function sand(b: VenueBuilder) {
  b.box([900, .06, 450], [0, -.03, SHORE + 225], SAND, { cast: false });
  b.box([900, .01, 2.5], [0, .004, SHORE + 1.25], SAND_WET, { cast: false });
  // Shells and pebbles scattered near the waterline.
  for (let i = 0; i < 26; i++) b.sphere(.04 + (i % 3) * .015, [-18 + i * 1.4 + (i * 13 % 7) * .2, .01, SHORE + .6 + (i * 5 % 9) * .25], { color: ['#f2ebe0', '#cdb8a2', '#8c8478'][i % 3], rough: .8 }, { scale: [1.2, .45, 1], cast: false });
}

function sea(b: VenueBuilder) {
  b.section('sea', 'static', () => {
    b.box([800, .02, 420], [0, .015, SHORE - 210], SEA, { cast: false, receive: false });
    b.box([800, .02, 420], [0, -1.4, SHORE - 210], { color: '#c9b088', rough: 1 }, { cast: false });
    // The wash at the water's edge, and broken crests of the small waves behind it: short, uneven runs, never straight lines.
    b.box([800, .006, .45], [0, .03, SHORE - .05], { color: '#f4f1ea', rough: .6, opacity: .75 }, { cast: false, receive: false });
    const rand = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453;return x - Math.floor(x); };
    for (let i = 0; i < 70; i++) {
      const row = i % 2, x = -70 + rand(i) * 140, l = 2 + rand(i + 50) * 7, z = SHORE - 1.6 - row * 3.2 - rand(i + 90) * 1.2;
      b.box([l, .006, .14 + rand(i + 7) * .12], [x, .031, z], { color: '#f4f1ea', rough: .6, opacity: .4 - row * .12 }, { cast: false, receive: false, ry: (rand(i + 3) - .5) * .12 });
    }
    // The sun's glitter: small scattered flecks in a path that widens towards the shore.
    for (let i = 0; i < 150; i++) {
      const t = rand(i + 200), z = SHORE - 14 - t * 380, spread = 3 + (1 - t) * 26, x = -2 - t * 58 + (rand(i + 400) - .5) * spread;
      b.box([.6 + rand(i + 600) * 1.6, .004, .12 + rand(i + 800) * .2], [x, .032, z], { color: '#ffe2a8', emissive: '#ffcf80', glow: 1, opacity: t < .4 ? .55 : .4 }, { cast: false, receive: false });
    }
  });
}

/** The beach bar: a timber shack under a thatched roof, its counter and stools, shelves of bottles and string lights. */
function bar(b: VenueBuilder) {
  b.section('beach-bar', 'static', () => {
    const x = -13, z = 8;
    b.box([6, .25, 4.5], [x, .12, z], TIMBER);
    b.box([5.4, 2.4, .15], [x, 1.45, z + 2.1], TIMBER_GREY);for (const s of [-1, 1]) b.box([.15, 2.4, 4.2], [x + s * 2.7, 1.45, z], TIMBER_GREY);
    // The counter facing the sea, with its stools.
    b.box([5.2, 1.05, .6], [x, .77, z - 1.6], TIMBER);b.box([5.5, .06, .8], [x, 1.32, z - 1.65], { surface: 'walnut', rough: .4 });
    for (let i = 0; i < 4; i++) { const sx = x - 1.8 + i * 1.2;b.cylinder(.2, .2, .06, [sx, .78, z - 2.4], { color: '#2f5d74', rough: .5 }, { seg: 14 });b.cylinder(.03, .05, .75, [sx, .4, z - 2.4], TIMBER_GREY, { seg: 8 });b.seat(sx, .81, z - 2.45, Math.PI); }
    // Shelves of bottles and the blackboard.
    for (const y of [1.5, 1.95]) { b.box([3.6, .04, .25], [x, y, z + 1.9], TIMBER);for (let k = 0; k < 10; k++) b.cylinder(.04, .045, .26, [x - 1.6 + k * .35, y + .15, z + 1.9], { color: ['#2f7a4a', '#a7473e', '#e8c56a', '#5a7f9a'][k % 4], rough: .15, metal: .2, opacity: .85 }, { seg: 8 }); }
    b.panel(1.4, .8, [x + 2.2, 1.9, z + 2], sign('COCKTAILS', '#2b2d2e'), Math.PI);
    // Posts and the thatched roof, with an overhang over the counter.
    for (const [px, pz] of [[-2.9, -2.4], [2.9, -2.4], [-2.9, 2.2], [2.9, 2.2]] as const) b.cylinder(.1, .12, 3.3, [x + px, 1.65, z + pz], TIMBER_GREY, { seg: 8 });
    const roof = new THREE.ConeGeometry(4.8, 1.8, 4);roof.rotateY(Math.PI / 4);roof.scale(1.2, 1, 1);roof.translate(x, 4.1, z - .1);b.mesh(roof, THATCH);
    b.panel(3, .5, [x, 2.95, z - 2.45], sign('THE DRIFTWOOD BAR', '#2f5d74'));
    // String lights from the roof to posts on the sand.
    for (const [px, pz] of [[-3, -6], [3, -5.5]] as const) { b.cylinder(.06, .06, 2.6, [x + px, 1.3, z + pz], TIMBER_GREY, { seg: 6 });
      for (let k = 0; k <= 8; k++) { const t = k / 8, lx = x + px * t + (px < 0 ? -2.9 : 2.9) * (1 - t), lz = z - 2.4 + (pz + 2.4) * t, ly = 3.2 - (3.2 - 2.55) * t - Math.sin(t * Math.PI) * .35;b.sphere(.05, [lx, ly, lz], GLOW, { cast: false }); } }
    b.solid(x, z, 6, 4.6, 3.3, { id: 'beach-bar', kind: 'building' });
    // Surfboards stuck in the sand beside it.
    for (let i = 0; i < 3; i++) { const g = new THREE.CapsuleGeometry(.28, 1.8, 4, 10);g.scale(1, 1, .18);g.rotateZ((i - 1) * .12);g.translate(x + 3.6 + i * .7, 1.15, z - 1.2);b.mesh(g, { color: ['#e8c56a', '#2f7a8a', '#d9604a'][i], rough: .35 }); }
    b.solid(x + 4.3, z - 1.2, 2.2, .4, 2, { id: 'surfboards' });
  });
  b.spot('bar', -13, 5.2, { yaw: Math.PI });
}

/** A ring of stones with driftwood logs to sit on, the fire glowing low. */
function firePit(b: VenueBuilder) {
  b.section('fire-pit', 'static', () => {
    const x = -6, z = 12;
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5;b.sphere(.16, [x + Math.cos(a) * .7, .08, z + Math.sin(a) * .7], ROCK, { scale: [1.2, .7, 1] }); }
    for (let i = 0; i < 5; i++) { const g = new THREE.CylinderGeometry(.05, .06, .8, 6);g.rotateZ(Math.PI / 2 - .5);g.rotateY(i * 1.25);g.translate(x, .2, z);b.mesh(g, { color: '#4a3a2c', rough: 1 }); }
    for (const [dx, dz, h, r] of [[0, 0, .75, .2], [.15, .1, .5, .14], [-.14, .08, .55, .13], [.02, -.15, .45, .12]] as const) { const f = new THREE.ConeGeometry(r, h, 6);f.translate(x + dx, .2 + h / 2, z + dz);b.mesh(f, { color: '#a8380a', emissive: '#ff4a00', glow: .75 }, { cast: false }); }
    const core = new THREE.ConeGeometry(.1, .4, 6);core.translate(x, .38, z);b.mesh(core, { color: '#c88a10', emissive: '#ffb000', glow: .9 }, { cast: false });
    b.cylinder(.32, .36, .06, [x, .05, z], { color: '#2a2420', rough: 1, emissive: '#ff6a20', glow: .5 }, { cast: false });
    for (const [a, len] of [[0, 2.2], [2.1, 2], [4.2, 2.2]] as const) {
      const lx = x + Math.cos(a) * 1.9, lz = z + Math.sin(a) * 1.9, g = new THREE.CylinderGeometry(.2, .22, len, 10);g.rotateZ(Math.PI / 2);g.rotateY(-a + Math.PI / 2);g.translate(lx, .2, lz);b.mesh(g, { surface: 'deck', color: '#9b8a76', rough: .95 });
      for (const t of [-.45, .45]) b.seat(lx + Math.cos(a + Math.PI / 2) * t * len * .6, .42, lz + Math.sin(a + Math.PI / 2) * t * len * .6, Math.atan2(x - lx, z - lz));
      b.solid(lx, lz, Math.abs(Math.cos(a)) * .4 + Math.abs(Math.sin(a)) * len, Math.abs(Math.sin(a)) * .4 + Math.abs(Math.cos(a)) * len, .42, { id: 'log' });
    }
  });
}

/** The lifeguard tower on its stilts, its ramp, the flag and the rescue board. */
function lifeguard(b: VenueBuilder) {
  b.section('lifeguard', 'static', () => {
    const x = 11, z = 3, y = 2.2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box([.16, y, .16], [x + sx * 1, y / 2, z + sz * 1], WHITE);
    for (const sx of [-1, 1]) { const g = new THREE.BoxGeometry(.06, .06, 2.9);g.rotateX(.75);g.translate(x + sx * 1, y / 2, z);b.mesh(g, WHITE); }
    b.box([2.6, .12, 2.6], [x, y, z], TIMBER);
    b.box([2.2, 1.9, 2.2], [x, y + 1.05, z + .1], { color: '#e6d4a4', rough: .7 });
    b.box([1.8, .9, .04], [x, y + 1.3, z - 1.01], { color: '#2b3a40', rough: .15, metal: .3 });
    const roof = new THREE.ConeGeometry(1.9, .6, 4);roof.rotateY(Math.PI / 4);roof.translate(x, y + 2.3, z + .1);b.mesh(roof, RED);
    b.panel(1.8, .35, [x, y + 2.15, z - 1.03], sign('LIFEGUARD', '#c9473a'), Math.PI);
    // The ramp down to the sand and the rescue board leaning on a stilt.
    const ramp = new THREE.BoxGeometry(.9, .06, 3.6);ramp.rotateX(-Math.atan2(y, 3.2));ramp.translate(x, y / 2, z + 2.9);b.mesh(ramp, TIMBER);
    b.cylinder(.03, .03, 3, [x + 1.3, y + 2.4, z + 1.2], WHITE, { seg: 6 });b.box([.7, .45, .02], [x + 1.66, y + 3.6, z + 1.2], RED);
    const board = new THREE.CapsuleGeometry(.25, 1.9, 4, 10);board.scale(1, 1, .15);board.rotateZ(.25);board.translate(x - 1.45, 1.1, z - 1.1);b.mesh(board, RED);
    b.solid(x, z, 2.6, 2.6, 4.6, { id: 'lifeguard-tower', kind: 'building' });b.solid(x, z + 2.9, 1, 3.2, y, { id: 'ramp' });
  });
}

/** Loungers in pairs under parasols, towels on some, a cool box. */
function loungers(b: VenueBuilder) {
  b.section('loungers', 'static', () => {
    for (const [x, z, c] of [[6.5, 4.5, '#f0ebe0'], [9.2, 9, '#2f7a8a'], [15.5, 6.5, '#e8c56a'], [18.4, 10.5, '#f0ebe0']] as const) {
      parasol(b, x, z, c, 1.5);lounger(b, x - .8, z + .3, Math.PI, '#f2efe8');lounger(b, x + .8, z + .3, Math.PI, '#e8e2d2');
      b.box([.6, .01, 1.6], [x - .8, .48, z + .45], { surface: 'linen', color: c === '#f0ebe0' ? '#d9604a' : '#f0ebe0', rough: .9 }, { cast: false });
    }
    b.box([.6, .4, .4], [7.9, .2, 3.2], { color: '#2f5d74', rough: .4 }, { round: .04 });b.box([.62, .06, .42], [7.9, .42, 3.2], WHITE);b.solid(7.9, 3.2, .6, .4, .45, { id: 'cool-box' });
  });
}

function volleyball(b: VenueBuilder) {
  b.section('volleyball', 'static', () => {
    const x = 26, z = 5;
    for (const s of [-1, 1]) { b.cylinder(.06, .06, 2.6, [x, 1.3, z + s * 4.5], WHITE, { seg: 8 });b.solid(x, z + s * 4.5, .2, .2, 2.6, { id: 'net-post' }); }
    b.box([.02, .9, 9], [x, 2, z], { color: '#2b2d2e', rough: .9, opacity: .55 }, { cast: false });b.box([.04, .06, 9], [x, 2.45, z], WHITE, { cast: false });
    for (const [dx, dz, w, d] of [[-8, 0, .06, 8], [8, 0, .06, 8], [0, -4, 16, .06], [0, 4, 16, .06]] as const) b.box([w, .01, d], [x + dx, .01, z + dz], { color: '#2f7a8a', rough: .7 }, { cast: false });
    b.sphere(.11, [x - 3, .11, z + 1], { color: '#f2e9c6', rough: .5 });
  });
}

/** The boardwalk along the top of the beach, steps down to the sand, dunes with marram grass and palms behind. */
function boardwalk(b: VenueBuilder) {
  b.section('boardwalk', 'static', () => {
    const z0 = 14.2, z1 = 16.6, y = .45;
    b.box([120, .08, z1 - z0], [0, y, (z0 + z1) / 2], TIMBER);
    for (let x = -60; x <= 60; x += .3) b.box([.012, .002, z1 - z0], [x, y + .041, (z0 + z1) / 2], { color: '#7c6044', rough: 1 }, { cast: false });
    for (let x = -60; x <= 60; x += 2.4) for (const z of [z0 + .1, z1 - .1]) b.box([.14, y, .14], [x, y / 2, z], TIMBER_GREY);
    // Steps down to the sand in two places, and a rope rail on posts along the seaward edge.
    for (const sx of [-3, 4]) for (let i = 0; i < 3; i++) b.box([1.6, .15, .3], [sx, y - .15 * (i + 1) + .07, z0 - .15 - i * .3], TIMBER);
    for (let x = -59; x <= 59; x += 2) if (Math.abs(x + 3) > 1.2 && Math.abs(x - 4) > 1.2) b.box([.1, .8, .1], [x, y + .4, z0 + .05], TIMBER_GREY);
    for (const [a, c] of [[-60, -4], [-2, 3], [5, 60]] as const) b.box([c - a, .05, .05], [(a + c) / 2, y + .7, z0 + .05], { color: '#8a6f4a', rough: 1 }, { cast: false });
    b.solid(-32, (z0 + z1) / 2, 56, z1 - z0, y + .8, { id: 'boardwalk' });b.solid(34, (z0 + z1) / 2, 52, z1 - z0, y + .8, { id: 'boardwalk' });
    // Dunes and grass behind it.
    for (let i = 0; i < 16; i++) { const g = new THREE.SphereGeometry(8 + (i % 3) * 3, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2);g.scale(1.6, .28, .5);g.translate(-75 + i * 10 + (i % 2) * 3, -.5, 24 + (i % 3) * 3);b.mesh(g, SAND_DUNE, { cast: false }); }
    for (let i = 0; i < 70; i++) { const x = -70 + i * 2.1 + (i * 7 % 5) * .3, z = 19 + (i * 11 % 7) * .9, g = new THREE.ConeGeometry(.35, .8 + (i % 3) * .2, 5);g.translate(x, .8 + (i % 4) * .25, z);b.mesh(g, { surface: 'leaves', color: i % 2 ? '#9aa36a' : '#b1ae78', rough: 1 }, { cast: false }); }
    for (const [x, z, h] of [[-22, 18.5, 7], [-9, 19.5, 6.5], [7, 18.8, 7.5], [19, 19.2, 6], [31, 18.4, 7], [-36, 19, 6.5]] as const) palm(b, x, z, h);
  });
}

/** Beach houses on stilts behind the dunes, and the hills beyond. */
function backdrop(b: VenueBuilder) {
  b.section('backdrop', 'static', () => {
    for (let i = 0; i < 9; i++) {
      const x = -64 + i * 16, z = 34 + (i % 2) * 6, w = 9, h = 5;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box([.2, 2, .2], [x + sx * 4, 1, z + sz * 3], TIMBER_GREY, { cast: false });
      b.box([w, h, 7], [x, 2 + h / 2, z], { surface: 'deck', color: ['#f1eee6', '#cfe0e0', '#f0dfc0', '#e0c8c0'][i % 4], rough: .8 }, { cast: false });
      const r = new THREE.ConeGeometry(w * .75, 2.4, 4);r.rotateY(Math.PI / 4);r.scale(1, 1, 7 / w);r.translate(x, 2 + h + 1.2, z);b.mesh(r, { surface: 'roof', color: ['#5f7a80', '#a85f45', '#7c8a8f'][i % 3], rough: .8 }, { cast: false });
      b.box([w - 2, 1.4, .05], [x, 4.2, z - 3.52], { color: '#3d4a50', rough: .15, metal: .3, emissive: i % 3 === 0 ? '#ffd8a0' : undefined, glow: i % 3 === 0 ? .4 : undefined }, { cast: false });
      b.box([w, .1, 2], [x, 2, z - 4.5], TIMBER, { cast: false });
    }
    for (let i = 0; i < 7; i++) { const g = new THREE.SphereGeometry(70 + (i % 3) * 25, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);g.scale(1.6, .3, .5);g.translate(-240 + i * 80, -2, 240 + (i % 2) * 20);b.mesh(g, { color: ['#8a8f68', '#9a9a70', '#7d865f'][i % 3], rough: 1 }, { cast: false }); }
  });
}

/** The rocky headland closing the bay to the west, and boats out on the water. */
function headland(b: VenueBuilder) {
  b.section('headland', 'static', () => {
    for (let i = 0; i < 34; i++) { const t = i / 33, x = -98 - t * 100 + (i % 2) * 6, z = -14 - t * 120, r = 3 + (i * 7 % 5) * 1.1 + t * 7;b.sphere(r, [x, r * .2 - 1, z], { ...ROCK, color: ['#8a7f72', '#9a8e7e', '#776d62'][i % 3] }, { scale: [1.5, .7 + (i % 3) * .2, 1.2], cast: false });if (t > .3 && i % 2) b.sphere(r * .8, [x + 2, r * .55, z - 1], { surface: 'leaves', color: '#6f7a4a', rough: 1 }, { scale: [1.5, .35, 1.2], cast: false }); }
    for (let i = 0; i < 10; i++) b.sphere(.8 + (i % 3) * .5, [-40 - i * 2.6, .1, SHORE - 1 - (i % 4) * 1.8], { ...ROCK, color: '#6f665c' }, { scale: [1.3, .6, 1] });
    // Sailing boats out on the water.
    for (const [x, z, s] of [[30, -90, 1], [-25, -140, .8], [70, -200, .7]] as const) {
      const hull = new THREE.CapsuleGeometry(.6 * s, 4 * s, 4, 8);hull.rotateZ(Math.PI / 2);hull.scale(1, .5, .5);hull.translate(x, .25, z);b.mesh(hull, WHITE, { cast: false });
      const sail = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, .6, z), new THREE.Vector3(x, 6 * s, z), new THREE.Vector3(x + 2.4 * s, .7, z)]);sail.computeVertexNormals();b.mesh(sail, { color: '#f6f2e8', rough: .7, side: 'double' }, { cast: false });
    }
  });
}

/** The low sun on the horizon, out of the fog so it glows at any distance. */
function sun(group: THREE.Group) {
  const disc = new THREE.Mesh(new THREE.SphereGeometry(16, 24, 12), new THREE.MeshBasicMaterial({ color: '#ffd9a0', fog: false }));
  disc.position.set(-60, 9, -430);disc.name = 'sun';group.add(disc);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 12), new THREE.MeshBasicMaterial({ color: '#ffc890', transparent: true, opacity: .25, fog: false, depthWrite: false }));
  halo.position.copy(disc.position);group.add(halo);
}
