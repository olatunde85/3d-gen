/**
 * The garden spa, built in code for Studio's `spa`: a quiet walled garden round a long reflecting pool, timber
 * screens, a glass-fronted treatment pavilion, a warm stone pool, an open massage pergola and a sauna cabin.
 *
 * Plan (metres, Studio's frame; +Z is the garden gate, the pool lies to -Z):
 * - The reflecting pool x -5…5, z -12…-5 (water .9 m deep) in a limestone deck; loungers along both sides facing it.
 * - Slatted cedar screens along x ±10.5 (z -17…0), bamboo behind them; the pavilion across the back (z -22…-17).
 * - The warm pool, round, at (7.2, -1.4); the massage pergola at (-7.4, -1.4); the sauna cabin at (14, -1) beyond
 *   the east screen. The open deck x -4…4, z -3.8…2 is kept clear for the cast; a walk runs east–west at z 2.6…4.
 * - The stone path runs south from the deck to the gate (z 24) through raked gravel, lanterns and maples.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { lounger, plant, tree, IRON } from './furniture';

const STONE: Look = { surface: 'paving', color: '#e2e0da', rough: .85 };
const COPING: Look = { surface: 'concrete', color: '#d9d2c4', rough: .7 };
const DARK_STONE: Look = { surface: 'concrete', color: '#5d5b57', rough: .8 };
const GRAVEL: Look = { surface: 'gravel', color: '#d8d3c6', rough: 1 };
const LAWN: Look = { surface: 'grass', color: '#7a9a56', rough: 1 };
const CEDAR: Look = { surface: 'deck', color: '#a7784f', rough: .75 };
const CEDAR_DARK: Look = { surface: 'deck', color: '#7a5638', rough: .75 };
const RENDER: Look = { surface: 'plaster', color: '#e6dfd2', rough: .9 };
const GLASS: Look = { color: '#c8dcdc', rough: .05, metal: .2, opacity: .22, clear: true };
const LINEN: Look = { surface: 'linen', color: '#f3efe6', rough: .95 };
const GLOW: Look = { color: '#ffe6bc', emissive: '#ffd08a', glow: 1.6 };
const BAMBOO: Look = { color: '#8fa35a', rough: .6 };
const POOL_WATER: Look = { surface: 'water', color: '#4f8e8c', rough: .02, metal: .15, opacity: .8, clear: true, normal: .25, env: 2 };

export function buildSpa(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('spa');
  ground(b);reflectingPool(b);screens(b);pavilion(b);warmPool(b);pergola(b);sauna(b);dressing(b);garden(b);
  b.regions.push(
    { id: 'spa-deck', kind: 'court', bounds: [-4, -3.8, 4, 2], y: 0 },
    { id: 'garden-walk', kind: 'walkway', bounds: [-22, 2.6, 22, 4], y: 0 },
    { id: 'gate-path', kind: 'walkway', bounds: [-1, 4, 1, 30], y: 0 },
  );
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.performanceBounds = { minX: -180, maxX: 180, minZ: -180, maxZ: 180 };
  g.userData.waterAreas = b.water.map((w) => ({ ...w }));
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

/** Lawn far out, raked gravel in the garden, the limestone deck round the pool (open where the pools are sunk). */
function ground(b: VenueBuilder) {
  b.section('ground', 'static', () => {
    for (const [x0, z0, x1, z1] of [[-400, -400, 400, -24], [-400, 26, 400, 400], [-400, -24, -24, 26], [24, -24, 400, 26]] as const)
      b.box([x1 - x0, .06, z1 - z0], [(x0 + x1) / 2, -.03, (z0 + z1) / 2], LAWN, { cast: false });
    for (const [x0, z0, x1, z1] of [[-24, -24, 24, -17.5], [-24, 4.6, 24, 26], [-24, -17.5, -10.8, 4.6], [10.8, -17.5, 24, 4.6]] as const)
      b.box([x1 - x0, .04, z1 - z0], [(x0 + x1) / 2, -.02, (z0 + z1) / 2], GRAVEL, { cast: false });
    // The deck: four strips round the pool and the warm pool's cut-out.
    const deck = (x0: number, z0: number, x1: number, z1: number) => b.box([x1 - x0, .04, z1 - z0], [(x0 + x1) / 2, -.005, (z0 + z1) / 2], STONE, { cast: false });
    deck(-10.8, -17.5, 10.8, -12.45);deck(-10.8, .5, 10.8, 4.6);deck(-10.8, -4.55, 5.3, .5);deck(9.1, -4.55, 10.8, .5);deck(5.3, -4.55, 9.1, -3.3);deck(-10.8, -12.45, -5.45, -4.55);deck(5.45, -12.45, 10.8, -4.55);
    // The path to the gate: square stones in the gravel.
    for (let z = 5.4; z < 24; z += 1.1) b.box([1.6, .03, .9], [0, .002, z], STONE, { cast: false });
    // Raked lines in the gravel either side of the path, and a few rocks.
    for (const s of [-1, 1]) for (let i = 0; i < 14; i++) b.box([9, .012, .05], [s * 6.5, .005, 6 + i * .6], { color: '#c9c3b5', rough: 1 }, { cast: false });
    for (const [x, z, r] of [[-7, 10, .9], [-5.4, 10.6, .45], [6.6, 13, .8], [7.6, 12.2, .4], [-8, 15, .6]] as const) {
      b.sphere(r, [x, r * .25, z], { color: '#7d7a73', rough: .9, flat: true }, { scale: [1.4, .7, 1], seg: 8 });
      b.solid(x, z, r * 2.6, r * 2, r * .8, { id: 'rock' });
    }
  });
}

/** The long, still pool: dark tiles so it mirrors the sky, a waterspout at its far end. */
function reflectingPool(b: VenueBuilder) {
  b.section('pool', 'static', () => {
    const x0 = -5, x1 = 5, z0 = -12, z1 = -5, d = .9, cx = 0, cz = (z0 + z1) / 2, w = x1 - x0, l = z1 - z0;
    b.box([w, .04, l], [cx, -d, cz], DARK_STONE, { cast: false });
    for (const [px, pz, sw, sl] of [[x0, cz, .04, l], [x1, cz, .04, l], [cx, z0, w, .04], [cx, z1, w, .04]] as const) b.box([sw, d, sl], [px, -d / 2, pz], DARK_STONE, { cast: false });
    const c = .45;
    for (const pz of [z0 - c / 2, z1 + c / 2]) b.box([w + 2 * c, .06, c], [cx, .03, pz], COPING, { cast: false });
    for (const px of [x0 - c / 2, x1 + c / 2]) b.box([c, .06, l], [px, .03, cz], COPING, { cast: false });
    b.box([w, .02, l], [cx, -.1, cz], POOL_WATER, { cast: false, receive: false });
    // Stepping stones across the middle, just above the water.
    for (let i = 0; i < 5; i++) b.box([.9, .1, .9], [-.0, -.04, z0 + 1.2 + i * 1.15], COPING, { cast: false });
    // A stone waterspout on the far coping: a thin sheet falling into the pool.
    b.box([1.6, 1.1, .5], [0, .55, z0 - .7], DARK_STONE);b.box([.5, .06, .3], [0, .95, z0 - .35], DARK_STONE);
    b.box([.4, .9, .02], [0, .48, z0 - .22], { color: '#dbeeee', opacity: .35, rough: .05 }, { cast: false });
    b.solid(0, z0 - .7, 1.6, .5, 1.1, { id: 'waterspout' });
    b.water.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
  });
}

/** Slatted cedar screens down both sides of the deck, bamboo rising behind them. */
function screens(b: VenueBuilder) {
  for (const s of [-1, 1]) b.section(s < 0 ? 'screen-west' : 'screen-east', 'wall', () => {
    const x = s * 10.5;
    for (let z = -17; z <= 0; z += .16) b.box([.06, 2.4, .08], [x, 1.2, z], CEDAR);
    for (const y of [.05, 2.42]) b.box([.12, .08, 17.2], [x, y, -8.5], CEDAR_DARK);
    for (let z = -17; z <= 0; z += 4.25) b.box([.14, 2.5, .14], [x, 1.25, z], CEDAR_DARK);
    b.solid(x, -8.5, .2, 17.2, 2.5, { id: 'screen', kind: 'wall' });
    // Bamboo beyond the screen.
    for (let i = 0; i < 46; i++) {
      const z = -17 + (i * 7.31) % 17, h = 4 + (i % 5) * .5, bx = x + s * (.5 + (i % 3) * .35);
      b.cylinder(.035, .045, h, [bx, h / 2, z], BAMBOO, { seg: 6, cast: false });
      if (i % 2 === 0) b.sphere(.45 + (i % 3) * .12, [bx, h - .2, z], { surface: 'leaves', color: '#6d8c45', rough: 1 }, { scale: [1, 1.6, 1], seg: 6, cast: false });
    }
  });
}

/** The treatment pavilion across the back: a timber frame, glass front, a deep flat roof, warm light inside. */
function pavilion(b: VenueBuilder) {
  b.section('pavilion', 'wall', () => {
    const z = -17.6, w = 20;
    b.box([w, .12, 5], [0, .06, z - 2.5], CEDAR, { cast: false });
    b.box([w, 3.4, .3], [0, 1.7, z - 5], RENDER);for (const s of [-1, 1]) b.box([.3, 3.4, 5], [s * (w / 2 - .15), 1.7, z - 2.5], RENDER);
    b.box([w + 2.4, .3, 7], [0, 3.55, z - 2.3], { color: '#f0ece3', rough: .7 });b.box([w + 2.4, .04, 7], [0, 3.39, z - 2.3], CEDAR, { cast: false });
    for (let x = -w / 2 + .2; x <= w / 2 - .1; x += 2.5) b.box([.12, 3.3, .12], [x, 1.65, z], CEDAR_DARK);
    for (let x = -w / 2 + 1.45; x < w / 2; x += 2.5) b.box([2.36, 3.2, .04], [x, 1.62, z + .02], GLASS, { cast: false });
    // Inside: two treatment beds under linen, a low cabinet with candles, warm wall light.
    b.box([w - .8, 3, .04], [0, 1.6, z - 4.8], { color: '#efdcbf', emissive: '#f2c98c', glow: .3 }, { cast: false });
    for (const x of [-3.2, 3.2]) {
      b.box([.75, .12, 1.95], [x, .75, z - 2.4], LINEN, { round: .04 });b.box([.7, .7, 1.8], [x, .35, z - 2.4], CEDAR_DARK);
      b.box([.4, .1, .3], [x, .86, z - 3.15], LINEN, { round: .04 });
    }
    b.box([2.4, .6, .45], [0, .3, z - 4.5], CEDAR_DARK);
    for (const dx of [-.6, 0, .6]) b.cylinder(.05, .05, .14, [dx, .67, z - 4.5], GLOW, { seg: 8, cast: false });
    for (const x of [-7, 7]) plant(b, x, z - 3.8, 1.6, { color: '#cfc6b6', rough: .7 });
    b.solid(0, z - 2.6, w, 5.2, 3.6, { id: 'pavilion', kind: 'wall' });
  });
}

/** The warm pool: round, sunk in the deck, a stone ring, steam rising. */
function warmPool(b: VenueBuilder) {
  b.section('warm-pool', 'static', () => {
    const x = 7.2, z = -1.4, r = 1.5;
    const ring = new THREE.RingGeometry(r, r + .4, 40);ring.rotateX(-Math.PI / 2);ring.translate(x, .035, z);b.mesh(ring, COPING, { cast: false });
    const plate = new THREE.RingGeometry(r + .39, 2.75, 40);plate.rotateX(-Math.PI / 2);plate.translate(x, .012, z);b.mesh(plate, STONE, { cast: false });
    b.cylinder(r, r, .9, [x, -.45, z], DARK_STONE, { seg: 40, open: true, cast: false });b.cylinder(r, r, .02, [x, -.9, z], DARK_STONE, { seg: 40, cast: false });
    b.cylinder(r, r, .02, [x, -.12, z], { ...POOL_WATER, color: '#5f9c96', normal: .6 }, { seg: 40, cast: false });
    for (let i = 0; i < 5; i++) b.sphere(.5 + (i % 2) * .2, [x - .6 + i * .3, .35 + (i % 3) * .2, z - .3 + (i % 2) * .5], { color: '#ffffff', opacity: .1, rough: 1 }, { scale: [1.4, .6, 1.4], seg: 8, cast: false });
    // Stacked towels on a stool by the steps.
    b.box([.5, .4, .5], [x + 2.3, .2, z + .8], CEDAR);for (let i = 0; i < 3; i++) b.box([.42, .07, .34], [x + 2.3, .44 + i * .07, z + .8], { surface: 'linen', color: i % 2 ? '#d8d0c0' : '#f3efe6', rough: 1 }, { round: .03 });
    b.solid(x + 2.3, z + .8, .5, .5, .6, { id: 'towel-stool' });
    b.water.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r });
  });
}

/** An open timber pergola with two massage tables, white curtains tied at the posts. */
function pergola(b: VenueBuilder) {
  b.section('pergola', 'static', () => {
    const x = -7.4, z = -1.4;
    b.box([4, .05, 3.6], [x, .01, z], CEDAR, { cast: false });
    for (const sx of [-1.85, 1.85]) for (const sz of [-1.65, 1.65]) {
      b.box([.14, 2.8, .14], [x + sx, 1.4, z + sz], CEDAR_DARK);b.solid(x + sx, z + sz, .2, .2, 2.8, { id: 'pergola-post', kind: 'wall' });
      b.box([.36, 2.4, .06], [x + sx, 1.45, z + sz + (sz < 0 ? .08 : -.08)], LINEN, { cast: false });
    }
    for (const sz of [-1.65, 1.65]) b.box([4.1, .16, .12], [x, 2.86, z + sz], CEDAR_DARK);
    for (let i = 0; i < 9; i++) b.box([.08, .12, 3.7], [x - 1.8 + i * .45, 2.98, z], CEDAR);
    b.box([4.1, .03, 3.7], [x, 3.06, z], { ...LINEN, opacity: .7 }, { cast: false });
    for (const dz of [-.75, .75]) {
      b.box([1.9, .1, .7], [x, .72, z + dz], LINEN, { round: .04 });b.box([1.8, .66, .6], [x, .34, z + dz], CEDAR);
      b.box([.3, .08, .4], [x - .8, .8, z + dz], LINEN, { round: .03 });
      b.solid(x, z + dz, 1.9, .7, .8, { id: 'massage-table' });
    }
  });
}

/** A cedar sauna cabin in the garden beyond the east screen: a glazed door facing the deck, a stovepipe. */
function sauna(b: VenueBuilder) {
  b.section('sauna', 'wall', () => {
    const x = 14.2, z = -1.2;
    b.box([3.4, 2.5, 3], [x, 1.25, z], CEDAR);b.box([3.8, .14, 3.4], [x, 2.57, z], CEDAR_DARK);
    b.box([.05, 2, .9], [x - 1.71, 1.05, z], { color: '#c8a26f', rough: .3, opacity: .55, clear: true }, { cast: false });
    b.box([.05, 2.04, .06], [x - 1.72, 1.05, z - .48], CEDAR_DARK);b.box([.05, 2.04, .06], [x - 1.72, 1.05, z + .48], CEDAR_DARK);
    b.box([.06, .5, .9], [x - 1.7, 1.05, z], { color: '#ffcf8a', emissive: '#ffb860', glow: .6 }, { cast: false });
    b.cylinder(.1, .1, 1, [x + .9, 3.1, z - .7], IRON, { seg: 10 });
    for (const dz of [-.8, .8]) { b.box([.6, .45, .35], [x - 2.1, .22, z + dz * 1.2], CEDAR_DARK);b.seat(x - 2.1, .46, z + dz * 1.2, -Math.PI / 2); }
    b.solid(x, z, 3.4, 3, 2.6, { id: 'sauna', kind: 'wall' });
  });
}

/** Loungers down both sides of the pool, low tables with towels, stone lanterns and candles round the deck. */
function dressing(b: VenueBuilder) {
  b.section('loungers', 'static', () => {
    for (const s of [-1, 1]) {
      for (const z of [-11, -8.5, -6]) lounger(b, s * 7.4, z, -s * Math.PI / 2, '#efeadf');
      for (const z of [-9.75, -7.25]) {
        b.box([.42, .36, .42], [s * 7.3, .18, z], CEDAR);b.box([.36, .06, .28], [s * 7.3, .39, z], { surface: 'linen', color: '#d9d2c3', rough: 1 }, { round: .02 });
        b.solid(s * 7.3, z, .45, .45, .45, { id: 'side-table' });
      }
    }
  });
  b.section('lanterns', 'static', () => {
    // Stone lanterns at the deck's corners and along the path.
    for (const [x, z] of [[-9.6, -15.8], [9.6, -15.8], [-9.6, 1.6], [9.6, 1.6], [-1.8, 9], [1.8, 15], [-1.8, 21]] as const) {
      b.box([.5, .1, .5], [x, .05, z], DARK_STONE);b.cylinder(.1, .12, .6, [x, .4, z], DARK_STONE, { seg: 8 });
      b.box([.46, .34, .46], [x, .87, z], DARK_STONE);b.box([.3, .22, .48], [x, .87, z], GLOW, { cast: false });
      b.cylinder(0, .42, .26, [x, 1.17, z], DARK_STONE, { seg: 4 });b.solid(x, z, .5, .5, 1.3, { id: 'lantern' });
    }
    // Floating candles on the pool.
    for (let i = 0; i < 7; i++) b.cylinder(.06, .06, .05, [-3.6 + i * 1.2, -.07, -6 - (i % 3) * 2.2], GLOW, { seg: 8, cast: false });
  });
}

/** Maples and clipped shrubs in the gravel garden; trees and the garden wall beyond. */
function garden(b: VenueBuilder) {
  b.section('garden', 'static', () => {
    for (const [x, z, h, seed] of [[-6.5, 7.5, 4.6, 3], [6.4, 17, 4.2, 5], [-8.4, 19, 5, 7], [9, 8, 4.4, 9], [-14, -21, 6, 2], [14, -21, 6.4, 4]] as const) tree(b, x, z, h, seed);
    for (const [x, z] of [[-3.2, 6.2], [3.2, 6.6], [-4.4, 13], [4.2, 20], [3.6, 10.2]] as const) {
      b.sphere(.55, [x, .35, z], { surface: 'hedge', color: '#5f8346', rough: 1 }, { scale: [1.3, .75, 1.1], seg: 10 });b.solid(x, z, 1.3, 1.1, .7, { id: 'shrub' });
    }
    // A low rendered wall round the garden, with the gate on the path.
    for (const [x0, z0, x1, z1] of [[-24, 24, -1.2, 24.3], [1.2, 24, 24, 24.3], [-24.3, -24, -24, 24.3], [24, -24, 24.3, 24.3], [-24, -24.3, 24, -24]] as const) {
      b.box([x1 - x0, 1.6, z1 - z0], [(x0 + x1) / 2, .8, (z0 + z1) / 2], RENDER);b.box([x1 - x0 + .1, .08, z1 - z0 + .1], [(x0 + x1) / 2, 1.64, (z0 + z1) / 2], COPING);
      b.solid((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, 1.6, { id: 'garden-wall', kind: 'wall' });
    }
    for (const s of [-1, 1]) { b.box([.4, 2, .4], [s * 1.4, 1, 24.15], CEDAR_DARK);b.box([.4, .2, .4], [s * 1.4, 2.1, 24.15], DARK_STONE); }
    b.box([3.2, .2, .5], [0, 2.3, 24.15], CEDAR_DARK);
    // Woods beyond the wall.
    for (let i = 0; i < 40; i++) {
      const a = i / 40 * Math.PI * 2, r = 32 + (i % 4) * 6;
      tree(b, Math.cos(a) * r, Math.sin(a) * r, 7 + (i % 3), i);
    }
  });
}
