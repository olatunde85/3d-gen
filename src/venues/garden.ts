/**
 * The garden sets, built in code for Studio's `wedding-garden` and `veranda`.
 *
 * Plan (metres, Studio's frame; +Z is towards the camera's usual side):
 * - Wedding garden (clear day): a lawn ceremony. The floral arch at z -4.4 with the ceremony spot x -3…3, z -5.6…-2.4
 *   in front of it; an aisle runner x -0.8…0.8 from z -2.4 to 8; rows of white chairs either side facing the arch;
 *   flower stands at the row ends. Behind the arch: hedges, a pond and the manor's garden front. South of the chairs:
 *   the reception under festoon lights, round tables, the cake table and a small dance floor; a path x -1.5…1.5 runs
 *   through it to the lane.
 * - Veranda (clear day): the front of a timber house. The veranda deck x -9…9, z -4…0.5 under its roof, posts and
 *   a railing at z 0.3 with steps down at x -1…1; a porch swing, wicker chairs round a low table and a rocking
 *   chair on it. The front garden runs to a picket fence at z 14 with a gate at x -1…1; a country lane beyond.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { hedge, lampPost, outdoorTable, plant, tree, IRON } from './furniture';

const LAWN: Look = { surface: 'grass', color: '#7e9f58', rough: 1 };
const GRAVEL: Look = { surface: 'gravel', color: '#cfc5b0', rough: 1 };
const PAVING: Look = { surface: 'paving', color: '#d6cdbb', rough: .85 };
const WHITE: Look = { color: '#f4f1ea', rough: .55 };
const LINEN: Look = { surface: 'linen', color: '#f5f1e8', rough: .95 };
const TIMBER: Look = { surface: 'deck', color: '#9b7b58', rough: .8 };
const BOARDS: Look = { surface: 'deck', color: '#b89a76', rough: .8 };
const SIDING: Look = { color: '#e8ebe5', rough: .8 };
const TRIM: Look = { color: '#f4f2ec', rough: .5 };
const STONE: Look = { surface: 'ashlar', color: '#ebe4d8', rough: .85 };
const ROOF: Look = { surface: 'roof', color: '#6f6a66', rough: .9 };
const GLASS: Look = { color: '#7f97a0', rough: .08, metal: .3 };
const GLOW: Look = { color: '#fff1c8', emissive: '#ffd890', glow: 2 };
const LEAF: Look = { surface: 'leaves', color: '#5f8a48', rough: .9 };
const BLOOMS = ['#f4e9ef', '#f2d6dc', '#f6efe0', '#e9c9d6', '#fbf6ee', '#d9c4e2'];

const rand = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;return x - Math.floor(x); };

function finish(b: VenueBuilder, opts: { compact?: boolean }) {
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.performanceBounds = { minX: -180, maxX: 180, minZ: -180, maxZ: 180 };
  g.userData.waterAreas = b.water.map((w) => ({ ...w }));
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

/** A cluster of flowers: soft blooms among leaves, centred at (x, y, z). */
function blooms(b: VenueBuilder, x: number, y: number, z: number, r: number, n: number, seed: number) {
  for (let i = 0; i < n; i++) {
    const a = rand(seed + i) * Math.PI * 2, d = Math.sqrt(rand(seed + i + 50)) * r, h = (rand(seed + i + 90) - .3) * r * .8;
    const leaf = i % 3 === 0;
    b.sphere(leaf ? r * .22 : r * .16, [x + Math.cos(a) * d, y + h, z + Math.sin(a) * d], leaf ? LEAF : { color: BLOOMS[(seed + i) % BLOOMS.length], rough: .8 }, { seg: 7, cast: false });
  }
}

// ——— Wedding garden ———

export function buildWedding(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('wedding-garden');
  b.box([900, .06, 900], [0, -.03, 0], LAWN, { cast: false });
  ceremony(b);
  guests(b);
  reception(b);
  weddingGrounds(b);
  b.regions.push(
    { id: 'ceremony', kind: 'court', bounds: [-3, -5.6, 3, -2.4], y: 0 },
    { id: 'aisle', kind: 'walkway', bounds: [-.8, -2.4, .8, 8], y: 0 },
    { id: 'reception-path', kind: 'walkway', bounds: [-1.5, 8, 1.5, 60], y: 0 },
    { id: 'garden-walk', kind: 'walkway', bounds: [-40, 9.2, 40, 11.2], y: 0 },
  );
  return finish(b, opts);
}

/** The floral arch over the ceremony spot, a low stage of stone flags, flower stands either side. */
function ceremony(b: VenueBuilder) {
  b.section('ceremony', 'static', () => {
    const z = -4.4;
    b.box([6.4, .03, 3.4], [0, .0, -4], PAVING, { cast: false });
    // The arch: two posts and a curved top of white timber, wrapped in greenery and blooms.
    const curve = new THREE.TorusGeometry(1.6, .07, 8, 28, Math.PI);curve.translate(0, 2.4, z);b.mesh(curve, WHITE);
    for (const s of [-1, 1]) { b.box([.14, 2.4, .14], [s * 1.6, 1.2, z], WHITE);b.solid(s * 1.6, z, .3, .3, 2.4, { id: 'arch-post', kind: 'wall' }); }
    for (let i = 0; i <= 16; i++) {
      const a = i / 16 * Math.PI, x = Math.cos(a) * 1.6, y = 2.4 + Math.sin(a) * 1.6;
      if (i < 4 || i > 12 || i % 3 === 0) blooms(b, x, y, z, .36, 9, i * 13);
    }
    for (const s of [-1, 1]) { blooms(b, s * 1.6, .5, z, .5, 12, 300 + s);blooms(b, s * 1.6, 1.4, z, .3, 6, 320 + s); }
    // Drapes of chiffon from the arch's top, tied to each post.
    for (const s of [-1, 1]) b.box([.28, 2.4, .02], [s * 1.38, 2.2, z + .08], { ...LINEN, opacity: .45, clear: true, side: 'double' }, { rz: s * .06, cast: false });
    // Pedestals with arrangements either side of the arch.
    for (const s of [-1, 1]) {
      b.lathe([[0, 0], [.22, 0], [.16, .1], [.12, .9], [.2, 1], [0, 1]], [s * 2.6, 0, z + .4], STONE, 16);
      blooms(b, s * 2.6, 1.25, z + .4, .4, 14, 400 + s * 7);
      b.solid(s * 2.6, z + .4, .5, .5, 1.5, { id: 'pedestal' });
    }
  });
}

/** Rows of white chairs either side of the aisle, facing the arch; petals on the runner; flower stands at row ends. */
function guests(b: VenueBuilder) {
  b.section('guests', 'static', () => {
    b.box([1.4, .012, 10.4], [0, .007, 2.8], { surface: 'linen', color: '#f7f3ea', rough: 1 }, { cast: false });
    for (let i = 0; i < 70; i++) b.box([.05, .004, .04], [(rand(i) - .5) * 1.2, .016, -2.2 + rand(i + 7) * 10], { color: BLOOMS[i % 3 + 1], rough: .9 }, { ry: rand(i + 3) * 3, cast: false });
    for (let row = 0; row < 6; row++) {
      const z = -1 + row * 1.25;
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) whiteChair(b, s * (1.35 + k * .62), z, Math.PI);
      for (const s of [-1, 1]) b.solid(s * 2.28, z, 2.5, .55, .95, { id: 'chair-row' });
      if (row % 2 === 0) for (const s of [-1, 1]) {
        b.cylinder(.025, .025, 1.1, [s * .98, .55, z + .3], IRON, { seg: 6, cast: false });
        b.sphere(.06, [s * .98, 1.12, z + .3], IRON, { seg: 6, cast: false });blooms(b, s * .98, 1.2, z + .3, .2, 8, 500 + row * 3 + s);
      }
    }
  });
}

/** A white folding chair with a slatted back; the seat faces yaw. */
function whiteChair(b: VenueBuilder, x: number, z: number, yaw: number) {
  b.at(x, 0, z, yaw, () => {
    b.box([.44, .04, .42], [0, .45, 0], WHITE);
    for (const sx of [-.2, .2]) { b.box([.03, .9, .03], [sx, .45, -.2], WHITE);b.box([.03, .45, .03], [sx, .225, .18], WHITE); }
    for (let i = 0; i < 3; i++) b.box([.4, .05, .02], [0, .62 + i * .12, -.2], WHITE);
    b.seat(0, .48, .02, 0);
  });
}

/** The reception: round tables in white under festoon lights, the cake table and a dance floor. */
function reception(b: VenueBuilder) {
  b.section('reception', 'static', () => {
    b.box([3, .02, 52], [0, -.005, 34], GRAVEL, { cast: false });
    // The dance floor of pale boards at the head of the reception.
    b.box([5.2, .05, 4.2], [-6.8, .02, 15.4], { surface: 'parquet', color: '#d8c3a2', rough: .4 }, { cast: false });
    for (const [x, z] of [[-6.8, 20.8], [6.4, 15], [6.4, 20.8], [-7.2, 26.6], [6.4, 26.6]] as const) {
      outdoorTable(b, x, z, 6);
      b.cylinder(.58, .6, .3, [x, .6, z], LINEN, { seg: 28, open: true, cast: false });b.cylinder(.58, .58, .01, [x, .765, z], LINEN, { seg: 28, cast: false });
      b.cylinder(.06, .08, .22, [x, .87, z], { color: '#e8e4dc', rough: .1, opacity: .6, clear: true }, { seg: 12, cast: false });blooms(b, x, 1.04, z, .16, 7, Math.round(x * 10 + z));
    }
    // The cake on a little table to the east of the path.
    const cx = 3.2, cz = 12.6;
    b.cylinder(.45, .45, .76, [cx, .38, cz], LINEN, { seg: 24 });
    for (let i = 0; i < 3; i++) b.cylinder(.24 - i * .06, .24 - i * .06, .16, [cx, .84 + i * .16, cz], { color: '#fbf8f1', rough: .7 }, { seg: 24 });
    blooms(b, cx, 1.32, cz, .1, 5, 77);b.solid(cx, cz, .9, .9, .8, { id: 'cake-table' });
    // Festoon lights on poles round the reception.
    const poles = [[-10, 12], [10, 12], [10, 30], [-10, 30]] as const;
    for (const [x, z] of poles) { b.cylinder(.06, .07, 4, [x, 2, z], { surface: 'deck', color: '#7d6448' }, { seg: 8 });b.solid(x, z, .3, .3, 4, { id: 'light-pole' }); }
    for (let k = 0; k < 4; k++) {
      const [ax, az] = poles[k], [bx, bz] = poles[(k + 1) % 4];
      for (let i = 1; i < 22; i++) { const t = i / 22;b.sphere(.06, [ax + (bx - ax) * t, 3.9 - Math.sin(t * Math.PI) * .7, az + (bz - az) * t], GLOW, { seg: 6, cast: false }); }
    }
    for (let i = 1; i < 22; i++) { const t = i / 22;b.sphere(.06, [-10 + 20 * t, 3.9 - Math.sin(t * Math.PI) * .9, 21], GLOW, { seg: 6, cast: false }); }
  });
}

/** Hedges, a pond and the manor's garden front behind the arch; trees and lamps round the lawn. */
function weddingGrounds(b: VenueBuilder) {
  b.section('grounds', 'static', () => {
    // A clipped hedge behind the arch with an opening onto the pond garden.
    for (const s of [-1, 1]) hedge(b, s * 6.4, -7.4, 9, .9, 1.6);
    b.box([2.6, .02, 7], [0, -.005, -10.6], GRAVEL, { cast: false });
    // The pond: a stone rim round still water, lilies on it.
    const px = 0, pz = -17;
    b.box([12, .3, 6], [px, .15, pz], STONE);b.box([11, .02, 5], [px, .305, pz], { surface: 'water', color: '#5e8f8a', rough: .03, opacity: .85, clear: true, normal: .3, env: 1.6 }, { cast: false, receive: false });
    for (let i = 0; i < 9; i++) { b.cylinder(.22, .22, .01, [px - 4 + rand(i) * 8, .32, pz - 1.8 + rand(i + 4) * 3.6], LEAF, { seg: 10, cast: false });if (i % 3 === 0) b.sphere(.06, [px - 4 + rand(i) * 8, .35, pz - 1.8 + rand(i + 4) * 3.6], { color: '#f3e3ea' }, { seg: 6, cast: false }); }
    b.solid(px, pz, 12, 6, .3, { id: 'pond' });
    b.water.push({ minX: px - 5.5, maxX: px + 5.5, minZ: pz - 2.5, maxZ: pz + 2.5 });
    // The manor's garden front: stone, tall windows, a terrace and steps.
    const mz = -30;
    b.box([40, 9, 8], [0, 4.5, mz - 4], STONE);b.box([41, .6, 9], [0, 9.3, mz - 4], { surface: 'ashlar', color: '#cbbfa9' });
    for (const h of [0, 1]) for (let x = -17; x <= 17; x += 3.4) b.box([1.3, 2.4, .1], [x, 2 + h * 4, mz + .02], GLASS, { cast: false });
    b.box([20, .5, 3], [0, .25, mz + 1.5], STONE);for (let i = 0; i < 2; i++) b.box([6, .17, .4], [0, .085 + i * .17, mz + 3.2 - i * .4], STONE);
    b.solid(0, mz - 4, 40, 8, 9, { id: 'manor', kind: 'wall' });b.solid(0, mz + 1.5, 20, 3, .5, { id: 'manor-terrace' });
    for (const [x, z] of [[-14, -8], [14, -9], [-18, 2], [18, 3], [-17, 16], [17, 18], [-24, -18], [24, -16], [-22, 32], [22, 34], [-30, 6], [30, 8]] as const) tree(b, x, z, 8 + rand(x + z) * 3, Math.round(x + z));
    for (const [x, z] of [[-7.5, 8.4], [7.5, 8.4], [-4.6, -6.6], [4.6, -6.6]] as const) lampPost(b, x, z, 3.2);
  });
}

// ——— Veranda ———

export function buildVeranda(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('veranda');
  b.box([900, .06, 900], [0, -.03, 0], LAWN, { cast: false });
  house(b);
  veranda(b);
  porchFurniture(b);
  frontGarden(b);
  b.regions.push(
    { id: 'veranda-deck', kind: 'court', bounds: [-2.6, -3.4, 2.6, -.2], y: 0 },
    { id: 'front-path', kind: 'walkway', bounds: [-1, .6, 1, 14], y: 0 },
    { id: 'lane', kind: 'road', bounds: [-170, 18, 170, 23], y: 0 },
  );
  return finish(b, opts);
}

/** The house: white timber siding, windows with shutters, the front door, a pitched roof. */
function house(b: VenueBuilder) {
  b.section('house', 'wall', () => {
    const z = -4, w = 18, h = 5.6;
    b.box([w, h, 9], [0, h / 2, z - 4.5], SIDING);
    for (let y = .3; y < h; y += .3) b.box([w + .02, .025, .02], [0, y, z + .005], { color: '#c9cec6', rough: .8 }, { cast: false });
    // The roof: two slopes and gable ends.
    const ridge = 3.2, run = 5.1;
    for (const s of [-1, 1]) b.box([w + .8, .16, Math.hypot(run, ridge) + .3], [0, h + ridge / 2, z - 4.5 + s * run / 2], ROOF, { rx: s * Math.atan2(ridge, run) });
    const gable = new THREE.Shape([new THREE.Vector2(-4.6, 0), new THREE.Vector2(4.6, 0), new THREE.Vector2(0, ridge)]);
    for (const s of [-1, 1]) { const g = new THREE.ShapeGeometry(gable);g.rotateY(Math.PI / 2);g.translate(s * w / 2, h, z - 4.5);b.mesh(g, { ...SIDING, side: 'double' }); }
    // The front door with a fanlight, windows with shutters either side.
    b.box([1.1, 2.3, .08], [0, 1.15 + .11, z + .02], { color: '#5d7a73', rough: .5 });b.box([1.3, .12, .1], [0, 2.5, z + .04], TRIM);b.box([.06, .06, .04], [.4, 1.2, z + .08], { color: '#c9a45c', metal: .8, rough: .3 });
    for (const x of [-6, -3.2, 3.2, 6]) {
      b.box([1.1, 1.5, .06], [x, 1.75, z + .02], GLASS, { cast: false });b.box([1.25, .1, .1], [x, 2.55, z + .04], TRIM);b.box([1.3, .08, .14], [x, .96, z + .06], TRIM);
      b.box([.04, 1.5, .03], [x, 1.75, z + .055], TRIM, { cast: false });b.box([1.1, .04, .03], [x, 1.75, z + .055], TRIM, { cast: false });
      for (const s of [-1, 1]) b.box([.45, 1.55, .05], [x + s * .8, 1.75, z + .04], { color: '#5d7a73', rough: .6 });
    }
    for (const x of [-6, -3.2, 3.2, 6]) b.box([1, 1.1, .06], [x, 4.3, z + .02], GLASS, { cast: false });
    b.solid(0, z - 4.5, w, 9, h, { id: 'house', kind: 'wall' });
  });
}

/** The veranda: a deck along the front, posts and a railing, a roof with a boarded ceiling, a fan and lanterns. */
function veranda(b: VenueBuilder) {
  b.section('veranda', 'static', () => {
    b.box([18, .1, 4.5], [0, .06, -1.75], BOARDS, { cast: false });
    b.box([18.1, .1, .1], [0, .06, .5], TIMBER, { cast: false });
    for (let i = 0; i < 2; i++) b.box([2, .055, .35], [0, .028, .7 + i * .3], TIMBER, { cast: false });
    // Posts and the railing (open at the steps), vines climbing the posts.
    for (const x of [-8.85, -5.9, -2.95, -1.1, 1.1, 2.95, 5.9, 8.85]) {
      b.box([.16, 2.75, .16], [x, 1.43, .3], TRIM);b.solid(x, .3, .25, .25, 2.75, { id: 'post', kind: 'wall' });
      if (Math.abs(x) > 2 && Math.abs(x) < 7) for (let i = 0; i < 7; i++) b.sphere(.12 + rand(x * 7 + i) * .08, [x + (rand(x + i) - .5) * .25, .4 + i * .34, .3 + (rand(x * 3 + i) - .5) * .25], LEAF, { seg: 6, cast: false });
    }
    for (const [x0, x1] of [[-8.85, -1.1], [1.1, 8.85]] as const) {
      const cx = (x0 + x1) / 2, l = x1 - x0;
      b.box([l, .07, .1], [cx, .95, .3], TRIM);b.box([l, .05, .06], [cx, .2, .3], TRIM, { cast: false });
      for (let x = x0 + .15; x < x1; x += .15) b.box([.035, .75, .035], [x, .58, .3], TRIM, { cast: false });
      b.solid(cx, .3, l, .15, 1, { id: 'railing', kind: 'wall' });
    }
    // The side rails.
    for (const s of [-1, 1]) { b.box([.1, .07, 4.2], [s * 8.95, .95, -1.85], TRIM);b.solid(s * 8.95, -1.85, .15, 4.2, 1, { id: 'railing', kind: 'wall' }); }
  });
  b.section('veranda-roof', 'ceiling', () => {
    b.box([18.6, .12, 5], [0, 2.9, -1.8], TRIM);b.box([18.4, .03, 4.6], [0, 2.82, -1.85], { surface: 'deck', color: '#cdd9da', rough: .8 }, { cast: false });
    b.box([18.8, .14, 5.3], [0, 3.05, -1.8], ROOF, { rx: -.12 });
    // A ceiling fan and two lanterns.
    b.cylinder(.02, .02, .3, [-.2, 2.65, -1.9], IRON, { seg: 6, cast: false });b.cylinder(.14, .14, .12, [-.2, 2.48, -1.9], IRON, { seg: 12, cast: false });
    for (let i = 0; i < 4; i++) b.box([.62, .02, .13], [-.2 + Math.cos(i * Math.PI / 2) * .38, 2.45, -1.9 + Math.sin(i * Math.PI / 2) * .38], TIMBER, { ry: -i * Math.PI / 2, cast: false });
    for (const x of [-4.4, 4.4]) { b.box([.2, .3, .2], [x, 2.55, -1.8], GLOW, { cast: false });b.box([.24, .04, .24], [x, 2.72, -1.8], IRON, { cast: false }); }
  });
}

/** A wicker armchair with a cushion; the seat faces yaw. */
function wickerChair(b: VenueBuilder, x: number, z: number, yaw: number) {
  const cane: Look = { surface: 'linen', color: '#c09a68', rough: .9 };
  b.at(x, .11, z, yaw, () => {
    b.box([.78, .36, .72], [0, .2, 0], cane, { round: .08 });b.box([.78, .5, .14], [0, .62, -.3], cane, { round: .07, rx: -.15 });
    for (const s of [-1, 1]) b.box([.12, .26, .7], [s * .35, .45, 0], cane, { round: .05 });
    b.box([.56, .1, .56], [0, .42, .05], { surface: 'linen', color: '#e9e0cf', rough: .95 }, { round: .04 });
    b.seat(0, .47, .08, 0);b.solid(0, 0, .8, .75, .8, { id: 'wicker-chair' });
  });
}

/** The porch swing, wicker chairs round a low table, a rocking chair, plants and a rug. */
function porchFurniture(b: VenueBuilder) {
  b.section('porch', 'static', () => {
    // The swing hangs from the roof on chains, facing the garden.
    const sx = -5.6, sz = -2.9;
    b.at(sx, .11, sz, 0, () => {
      b.box([1.7, .06, .55], [0, .45, 0], BOARDS);b.box([1.7, .5, .05], [0, .72, -.26], BOARDS, { rx: -.12 });
      for (const s of [-1, 1]) { b.box([.05, .3, .55], [s * .85, .6, 0], BOARDS);b.cylinder(.008, .008, 2.25, [s * .85, 1.6, .02], IRON, { seg: 4, cast: false }); }
      b.box([1.5, .08, .48], [0, .5, .02], { surface: 'linen', color: '#d6dccf', rough: .95 }, { round: .03 });
      for (const s of [-1, 1]) b.box([.36, .32, .1], [s * .5, .72, -.18], { surface: 'linen', color: '#b9c7c0', rough: .95 }, { round: .04, rx: -.3 });
      b.seat(-.4, .53, .05, 0);b.seat(.4, .53, .05, 0);b.solid(0, 0, 1.8, .6, .9, { id: 'porch-swing' });
    });
    // Two wicker chairs and a low table on a rug, east of the door.
    b.box([3, .01, 2.2], [4.3, .115, -2], { surface: 'carpet-sand', color: '#d9cdb6', rough: 1 }, { cast: false });
    wickerChair(b, 3.4, -2.4, .45);wickerChair(b, 5.2, -2.4, -.45);
    b.box([.8, .04, .5], [4.3, .53, -1.5], TIMBER);for (const sx of [-.35, .35]) for (const sz of [-.2, .2]) b.box([.04, .4, .04], [4.3 + sx, .31, -1.5 + sz], TIMBER);
    b.cylinder(.06, .05, .12, [4.1, .61, -1.5], { color: '#e9e4d8', rough: .4 }, { seg: 12, cast: false });b.cylinder(.04, .04, .14, [4.45, .62, -1.45], { color: '#d8e4e6', rough: .1, opacity: .6, clear: true }, { seg: 10, cast: false });
    b.solid(4.3, -1.5, .85, .55, .55, { id: 'porch-table' });
    // A rocking chair at the east end, turned towards the steps.
    b.at(7.6, .11, -2.2, -1.1, () => {
      for (const s of [-1, 1]) { const r = new THREE.TorusGeometry(1.3, .025, 6, 20, .9);r.rotateY(Math.PI / 2);r.rotateX(Math.PI / 2 - .45);r.translate(s * .24, 1.33, -.06);b.mesh(r, TIMBER, { cast: false }); }
      b.box([.52, .05, .48], [0, .44, 0], TIMBER);b.box([.5, .75, .04], [0, .85, -.25], TIMBER, { rx: -.2 });
      for (const sx of [-.24, .24]) { b.box([.04, .45, .04], [sx, .24, .2], TIMBER);b.box([.04, .45, .04], [sx, .24, -.2], TIMBER);b.box([.05, .04, .5], [sx, .66, 0], TIMBER); }
      b.box([.44, .06, .42], [0, .48, .02], { surface: 'linen', color: '#c9b6a0', rough: .95 }, { round: .03 });
      b.seat(0, .53, .05, 0);b.solid(0, 0, .6, .8, 1.1, { id: 'rocking-chair' });
    });
    // Plants in pots by the door and along the rail.
    for (const [x, z] of [[-1.1, -3.5], [1.1, -3.5], [-8.3, -.3], [8.3, -.3]] as const) plant(b, x, z, 1.1, { color: '#b9876a', rough: .8 }, .11);
    b.box([1.2, .01, .7], [0, .115, -3.4], { surface: 'carpet-sand', color: '#b7a58a', rough: 1 }, { cast: false });
  });
}

/** The front garden: a stone path to the gate, flower borders, a picket fence, trees, the lane beyond. */
function frontGarden(b: VenueBuilder) {
  b.section('front-garden', 'static', () => {
    for (let i = 0; i < 18; i++) b.box([1.6 - (i % 2) * .3, .03, .6], [(rand(i) - .5) * .2, .0, 1.4 + i * .72], PAVING, { ry: (rand(i + 5) - .5) * .2, cast: false });
    // Flower borders along the veranda's front.
    for (const s of [-1, 1]) {
      b.box([6.8, .08, 1.1], [s * 5.2, .03, 1.2], { color: '#5a4636', rough: 1 }, { cast: false });
      for (let i = 0; i < 9; i++) blooms(b, s * (2.3 + i * .72), .3, 1.2, .3, 7, 600 + i * 11 + (s > 0 ? 3 : 0));
    }
    // The picket fence at z 14 with a gate at x -1…1 (open, swung inward).
    for (const [x0, x1] of [[-40, -1.2], [1.2, 40]] as const) {
      const cx = (x0 + x1) / 2, l = x1 - x0;
      for (const y of [.35, .8]) b.box([l, .07, .04], [cx, y, 14], TRIM, { cast: false });
      for (let x = x0 + .1; x < x1; x += .2) b.box([.08, 1, .03], [x, .5, 14.03], TRIM, { cast: false });
      b.solid(cx, 14, l, .15, 1, { id: 'fence', kind: 'wall' });
    }
    for (const s of [-1, 1]) b.box([.14, 1.25, .14], [s * 1.12, .62, 14], TRIM);
    b.at(1.12, 0, 14, -1.94, () => { for (let k = 0; k < 9; k++) b.box([.08, .95, .03], [-.12 - k * .2, .5, 0], TRIM, { cast: false });for (const y of [.35, .8]) b.box([1.8, .07, .04], [-.95, y, -.03], TRIM, { cast: false }); });
    // The lane beyond the fence, a verge and a mailbox post.
    b.box([340, .03, 5], [0, -.012, 20.5], GRAVEL, { cast: false });
    b.box([.1, 1.1, .1], [2.2, .55, 15.2], TIMBER);b.box([.3, .26, .5], [2.2, 1.2, 15.2], { color: '#5d7a73', rough: .5 }, { round: .06 });b.solid(2.2, 15.2, .35, .55, 1.3, { id: 'mailbox' });
    // Trees in the garden and along the lane, hedges at the sides of the house.
    for (const [x, z] of [[-8.5, 7.5], [9, 9], [-14, 3], [15, 2], [-14, -10], [15, -12], [-22, 12], [24, 11], [-30, 26], [-12, 28], [8, 30], [26, 27], [-20, -16], [22, -18]] as const) tree(b, x, z, 7 + rand(x * 3 + z) * 3, Math.round(x - z));
    for (const s of [-1, 1]) hedge(b, s * 11, -4, 1, 8, 1.4);
    // A bird bath on the lawn.
    b.lathe([[0, 0], [.25, 0], [.12, .1], [.09, .8], [.4, .85], [.42, .95], [0, .9]], [-4.6, 0, 7.4], STONE, 18);b.cylinder(.37, .37, .01, [-4.6, .93, 7.4], { surface: 'water', color: '#7fa7ad', rough: .05 }, { seg: 18, cast: false });
    b.solid(-4.6, 7.4, .8, .8, 1, { id: 'bird-bath' });
  });
}
