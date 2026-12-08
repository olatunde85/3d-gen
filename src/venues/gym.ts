/**
 * The gym: a fitness club's training hall, built in code for Studio's `gym` set.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside walls x -9…9, z -5.6…8, 4.4 m to the ceiling):
 * - The middle: the open training floor x -2.2…2.2, z -1.3…3.3 with three exercise mats (x -1.2, 0, 1.2), where the
 *   Gym class film's coach (0, -2.3) faces the class.
 * - Back wall (z -5.6): the mirror wall with the dumbbell rack along it, plyo boxes and a cable tower either side.
 * - West: the squat rack (-4.4, -3.4) with a bench before it (-4.4, -0.6), a lifting platform (-3.4, 1.6) for the
 *   deadlift, a second rack, a lat pulldown and the kettlebell shelf by the wall, the turf lane with its sled.
 * - East: treadmills (x 4.9, z -3.4, -1, 1.4), bikes and rowers by the windows, a bench (3.2, 3.6), a punch bag.
 * - Front (z 8): the glass doors, a bench and cubbies, a water cooler and the towel shelf.
 * Walls and the ceiling are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { GLASS } from './architecture';
import { sign } from './harbour';

const ROOM = { minX: -9, maxX: 9, minZ: -5.6, maxZ: 8 }, H = 4.4;

const RUBBER: Look = { surface: 'concrete', color: '#2c2f32', rough: .95 };
const TURF: Look = { surface: 'grass', color: '#4f7a46', rough: 1 };
const OAK: Look = { surface: 'oak', color: '#c9a173', rough: .6 };
const IRON: Look = { color: '#232528', rough: .55, metal: .5 };
const FRAME: Look = { color: '#34373c', rough: .45, metal: .55 };
const STEEL: Look = { surface: 'brushed', color: '#b4bbc1', rough: .3, metal: .9 };
const PAD: Look = { surface: 'leather', color: '#1d1f22', rough: .6 };
const ACCENT: Look = { color: '#e4572e', rough: .5 };
const MAT: Look = { color: '#2f4b6b', rough: .85 };
const WALL_DARK: Look = { surface: 'plaster', color: '#3a3e43', rough: .9 };
const WALL_BRICK: Look = { surface: 'brick', color: '#e4e0d8', rough: .9 };
const WALL_LIGHT: Look = { surface: 'plaster', color: '#d9d8d2', rough: .9 };
const MIRROR: Look = { color: '#a9bac2', rough: .06, metal: .55, env: 2.2 };
const LIGHT: Look = { color: '#ffffff', emissive: '#fff6e8', glow: 1.6 };

export function buildGym(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('gym');
  floor(b);
  walls(b);
  ceiling(b);
  backWall(b);
  west(b);
  east(b);
  front(b);
  b.regions.push({ id: 'training-floor', kind: 'court', bounds: [-2.2, -1.3, 2.2, 3.3], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: ROOM.minX + .3, maxX: ROOM.maxX - .3, minZ: ROOM.minZ + .2, maxZ: ROOM.maxZ - .3 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

// ---- Equipment ----

/** A hex dumbbell lying along X, centred at (x, y, z). */
function dumbbell(b: VenueBuilder, x: number, y: number, z: number, size = 1) {
  const r = .055 * size, half = .15 * size;
  for (const s of [-1, 1]) b.cylinder(r, r, .08 * size, [x + s * (half - .04 * size), y, z], IRON, { seg: 6, rz: Math.PI / 2, cast: false });
  b.cylinder(.016, .016, half * 2 - .1 * size, [x, y, z], STEEL, { seg: 8, rz: Math.PI / 2, cast: false });
}
function kettlebell(b: VenueBuilder, x: number, y: number, z: number, look: Look = IRON, s = 1) {
  b.sphere(.1 * s, [x, y + .095 * s, z], look, { scale: [1, .92, 1], seg: 14 });
  const handle = new THREE.TorusGeometry(.07 * s, .015 * s, 6, 14, Math.PI);handle.translate(x, y + .17 * s, z);b.mesh(handle, look);
}
/** A weight plate standing on edge (its face along X when `alongX`). */
function plate(b: VenueBuilder, x: number, y: number, z: number, r: number, alongX = true, look: Look = IRON) {
  b.cylinder(r, r, .05, [x, y, z], look, alongX ? { rz: Math.PI / 2, seg: 24 } : { rx: Math.PI / 2, seg: 24 });
  b.cylinder(r * .3, r * .3, .056, [x, y, z], { color: '#3c3f44', rough: .5, metal: .5 }, alongX ? { rz: Math.PI / 2, seg: 12, cast: false } : { rx: Math.PI / 2, seg: 12, cast: false });
}
function barbell(b: VenueBuilder, x: number, y: number, z: number, length = 2.1, loaded = true) {
  b.cylinder(.014, .014, length, [x, y, z], STEEL, { rz: Math.PI / 2, seg: 8 });
  if (loaded) for (const s of [-1, 1]) { plate(b, x + s * .58, y, z, .22, true, { color: '#1f2023', rough: .6 });plate(b, x + s * .64, y, z, .16, true, ACCENT); }
}
/** A flat bench along local Z, its seat on the pad. */
function bench(b: VenueBuilder, x: number, z: number, yaw = 0) {
  b.at(x, 0, z, yaw, () => {
    b.box([.3, .1, 1.2], [0, .46, 0], PAD, { round: .03 });
    for (const dz of [-.45, .45]) { b.box([.06, .4, .06], [0, .21, dz], FRAME);b.box([.46, .04, .07], [0, .02, dz], FRAME); }
    b.seat(0, .51, .25);
    b.solid(0, 0, .46, 1.2, .52, { id: 'bench' });
  });
}
/** A treadmill facing +Z: deck and belt, rails and a lit console. */
function treadmill(b: VenueBuilder, x: number, z: number) {
  b.box([.82, .18, 1.9], [x, .09, z], FRAME);b.box([.56, .012, 1.66], [x, .186, z - .05], { color: '#141516', rough: .9 }, { cast: false });
  for (const s of [-1, 1]) { b.box([.05, 1.15, .05], [x + s * .37, .72, z + .82], FRAME, { rx: -.12 });b.box([.04, .04, .6], [x + s * .39, 1.02, z + .55], STEEL); }
  b.box([.76, .3, .1], [x, 1.34, z + .9], IRON, { rx: -.45 });b.box([.44, .14, .012], [x, 1.36, z + .845], { color: '#6fc3d9', emissive: '#4fb3d0', glow: .9 }, { rx: -.45, cast: false });
  b.solid(x, z, .82, 1.95, 1.45, { id: 'treadmill' });
}
/** A power rack: four uprights, a pull-up bar, J-hooks with a loaded bar and plates stored on its pegs. */
function powerRack(b: VenueBuilder, x: number, z: number) {
  for (const dx of [-.6, .6]) for (const dz of [-.6, .6]) b.box([.075, 2.35, .075], [x + dx, 1.175, z + dz], FRAME);
  for (const dz of [-.6, .6]) b.box([1.28, .075, .075], [x, 2.3, z + dz], FRAME);
  for (const dx of [-.6, .6]) { b.box([.075, .075, 1.28], [x + dx, 2.3, z], FRAME);b.box([.075, .06, 1.28], [x + dx, .05, z], FRAME);b.box([.08, .06, .14], [x + dx, 1.36, z + .66], ACCENT); }
  b.cylinder(.016, .016, 1.3, [x, 2.22, z + .62], STEEL, { rz: Math.PI / 2, seg: 8 });
  b.box([1.5, .02, 1.5], [x, .01, z], { color: '#202225', rough: .9 }, { cast: false });
  barbell(b, x, 1.43, z + .68);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) plate(b, x + s * (.72 + i * .06), .35 - i * .05, z - .4, .22 - i * .05);
  b.solid(x, z, 1.4, 1.5, 2.35, { id: 'power-rack' });
}
/** A cable tower against a wall, facing local +Z: twin columns, a weight stack and handles. */
function cableTower(b: VenueBuilder, x: number, z: number, yaw: number) {
  b.at(x, 0, z, yaw, () => {
    for (const dx of [-.35, .35]) b.box([.1, 2.3, .1], [dx, 1.15, 0], FRAME);
    b.box([.8, .1, .3], [0, 2.3, 0], FRAME);b.box([.9, .05, .6], [0, .025, .1], FRAME);
    for (let i = 0; i < 14; i++) b.box([.26, .055, .14], [0, .1 + i * .06, -.02], i % 5 ? IRON : ACCENT);
    b.box([.24, .36, .02], [0, 1.6, .06], { color: '#2a2c30', rough: .5 });
    b.cylinder(.06, .06, .04, [0, 2.18, .12], STEEL, { rx: Math.PI / 2 });b.box([.006, 1.2, .006], [0, 1.6, .14], { color: '#111', rough: .5 }, { cast: false });b.box([.3, .03, .03], [0, 1.0, .16], STEEL);
    b.solid(0, 0, .9, .6, 2.35, { id: 'cable-tower' });
  });
}
/** An upright exercise bike facing local +Z. */
function bike(b: VenueBuilder, x: number, z: number, yaw: number) {
  b.at(x, 0, z, yaw, () => {
    b.box([.5, .06, .12], [0, .03, -.45], FRAME);b.box([.5, .06, .12], [0, .03, .45], FRAME);b.box([.08, .08, .95], [0, .1, 0], FRAME);
    b.cylinder(.24, .24, .08, [0, .38, .3], ACCENT, { rz: Math.PI / 2, seg: 20 });
    b.box([.08, .9, .08], [0, .55, -.2], FRAME, { rx: -.25 });b.box([.24, .07, .3], [0, 1.0, -.32], PAD, { round: .02 });
    b.box([.07, .95, .07], [0, .6, .42], FRAME, { rx: .2 });b.box([.5, .04, .04], [0, 1.08, .55], STEEL);b.box([.22, .14, .04], [0, 1.18, .5], { color: '#6fc3d9', emissive: '#4fb3d0', glow: .6 }, { rx: -.5, cast: false });
    b.solid(0, 0, .55, 1.05, 1.2, { id: 'bike' });
  });
}
/** A rowing machine along local Z, the flywheel at +Z. */
function rower(b: VenueBuilder, x: number, z: number, yaw: number) {
  b.at(x, 0, z, yaw, () => {
    b.box([.12, .06, 2.2], [0, .3, -.15], STEEL, { rx: -.08 });b.box([.5, .05, .1], [0, .03, -1.2], FRAME);
    b.cylinder(.27, .27, .2, [0, .38, 1.0], IRON, { rz: Math.PI / 2, seg: 22 });b.box([.24, .55, .3], [0, .28, .98], FRAME);
    b.box([.32, .07, .3], [0, .4, -.4], PAD, { round: .02 });for (const s of [-1, 1]) b.box([.14, .03, .26], [s * .17, .25, .6], IRON, { rx: -.6 });
    b.box([.18, .14, .03], [0, .85, .8], { color: '#6fc3d9', emissive: '#4fb3d0', glow: .5 }, { rx: -.4, cast: false });b.box([.04, .5, .04], [0, .6, .85], FRAME);
    b.solid(0, -.1, .55, 2.5, .7, { id: 'rower' });
  });
}

// ---- The room ----

function floor(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM, cz = (minZ + maxZ) / 2;
  b.box([maxX - minX, .1, maxZ - minZ], [0, -.05, cz], RUBBER, { cast: false });
  for (let x = Math.ceil(minX); x < maxX; x++) b.box([.015, .003, maxZ - minZ], [x, .0015, cz], { color: '#1e2022', rough: 1 }, { cast: false });
  for (let z = Math.ceil(minZ); z < maxZ; z++) b.box([maxX - minX, .003, .015], [0, .0015, z], { color: '#1e2022', rough: 1 }, { cast: false });
  // The training floor's orange border and its three mats.
  for (const [w, d, x, z] of [[4.4, .06, 0, -1.3], [4.4, .06, 0, 3.3], [.06, 4.66, -2.2, 1], [.06, 4.66, 2.2, 1]] as const) b.box([w, .006, d], [x, .004, z], ACCENT, { cast: false });
  for (const x of [-1.2, 0, 1.2]) b.box([.62, .012, 1.8], [x, .007, .1], MAT, { cast: false, round: .004 });
  // The lifting platform: oak in the middle, rubber either side.
  b.box([1.2, .02, 2.4], [-3.4, .01, 1.6], OAK, { cast: false });for (const dx of [-.8, .8]) b.box([.4, .02, 2.4], [-3.4 + dx, .01, 1.6], { color: '#1a1b1d', rough: .95 }, { cast: false });
  // The turf lane along the west wall.
  b.box([1.8, .015, 4.6], [-7.8, .008, 5.2], TURF, { cast: false });for (const z of [3.4, 5.2, 7]) b.box([1.8, .004, .05], [-7.8, .017, z], { color: '#f2f2ef', rough: .8 }, { cast: false });
}

function walls(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM, w = maxX - minX, d = maxZ - minZ, cz = (minZ + maxZ) / 2;
  b.section('wall-back', 'wall', () => { b.box([w + .4, H, .2], [0, H / 2, minZ - .1], WALL_DARK);b.box([w, .12, .02], [0, 3.05, minZ + .01], ACCENT, { cast: false });b.solid(0, minZ - .1, w + .4, .2, H, { id: 'wall', kind: 'wall' }); });
  b.section('wall-west', 'wall', () => { b.box([.2, H, d], [minX - .1, H / 2, cz], WALL_BRICK);b.solid(minX - .1, cz, .2, d, H, { id: 'wall', kind: 'wall' }); });
  // East: tall windows onto a bright day, between piers.
  b.section('wall-east', 'wall', () => {
    const x = maxX + .1;
    b.box([.2, .7, d], [x, .35, cz], WALL_LIGHT);b.box([.2, .5, d], [x, H - .25, cz], WALL_LIGHT);
    for (let z = minZ; z <= maxZ + .01; z += 2.7) b.box([.22, H, .3], [x, H / 2, Math.min(Math.max(z, minZ + .15), maxZ - .15)], WALL_LIGHT);
    b.box([.02, H - 1.2, d], [x, .7 + (H - 1.2) / 2, cz], GLASS, { cast: false });
    b.box([.02, H - 1.2, d], [x + 1.5, .7 + (H - 1.2) / 2, cz], { color: '#eaf2f4', emissive: '#e6f0f4', glow: .7 }, { cast: false, receive: false });
    b.solid(x, cz, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  // Front: glass doors at the east end, wall with a bench and cubbies along the rest.
  b.section('wall-front', 'wall', () => {
    const z = maxZ + .1;
    b.box([12.6, H, .2], [-2.7, H / 2, z], WALL_LIGHT);b.box([2.6, H, .2], [7.7, H / 2, z], WALL_LIGHT);
    b.box([3.4, 1.2, .2], [4.7, H - .6, z], WALL_LIGHT);b.box([3.4, H - 1.2, .02], [4.7, (H - 1.2) / 2, z], GLASS, { cast: false });
    for (const x of [3, 4.7, 6.4]) b.box([.06, H - 1.2, .08], [x, (H - 1.2) / 2, z - .02], FRAME);
    for (const x of [4.45, 4.95]) b.box([.03, .9, .04], [x, 1.1, z - .12], STEEL);
    b.solid(-2.7, z, 12.6, .2, H, { id: 'wall', kind: 'wall' });b.solid(7.7, z, 2.6, .2, H, { id: 'wall', kind: 'wall' });
  });
}

function ceiling(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM, cz = (minZ + maxZ) / 2;
  b.section('ceiling', 'ceiling', () => {
    const c = b.box([maxX - minX, .2, maxZ - minZ], [0, H + .1, cz], { color: '#1f2124', rough: .9 }, { cast: false });c.userData.ceiling = true;
    // Exposed ducts, cable trays and long light strips.
    for (const x of [-4.5, 4.5]) { const d = b.cylinder(.32, .32, maxZ - minZ, [x, H - .5, cz], { surface: 'brushed', color: '#9aa1a5', rough: .4, metal: .7 }, { rx: Math.PI / 2, seg: 18, cast: false });d.userData.ceiling = true; }
    for (const x of [-6.6, -2.2, 2.2, 6.6]) for (const z of [-3.2, .6, 4.4]) { const l = b.box([.18, .06, 3], [x, H - .25, z], LIGHT, { cast: false });l.userData.ceiling = true;const h = b.box([.24, .08, 3.06], [x, H - .2, z], FRAME, { cast: false });h.userData.ceiling = true; }
    for (const [x, z] of [[-8.4, -5], [8.4, -5], [-8.4, 7.4], [8.4, 7.4]] as const) { const s = b.box([.3, .45, .3], [x, H - .5, z], IRON, { cast: false });s.userData.ceiling = true; }
  });
}

/** The mirror wall and the dumbbell rack along it, the slogan above, plyo boxes and cable towers at its ends. */
function backWall(b: VenueBuilder) {
  b.section('mirror-wall', 'static', () => {
    const z = ROOM.minZ;
    b.box([7.6, 2, .02], [0, 1.55, z + .13], MIRROR, { cast: false });
    for (const y of [.53, 2.57]) b.box([7.7, .05, .04], [0, y, z + .15], FRAME, { cast: false });
    b.panel(4.2, .5, [0, 3.45, z + .12], sign('TRAIN  ·  RECOVER  ·  REPEAT', '#e4572e'));
    // The rack: two angled shelves of hex dumbbells, light to heavy.
    for (const [y, dz] of [[.78, -.12], [.5, .18]] as const) b.box([5, .05, .24], [0, y, -4.95 + dz], FRAME, { rx: dz < 0 ? .18 : .1 });
    for (const dx of [-2.4, 0, 2.4]) b.box([.06, .82, .5], [dx, .41, -4.92], FRAME);
    for (let i = 0; i < 9; i++) { const x = -2.2 + i * .55, s = .75 + i * .06;dumbbell(b, x, .84 + .055 * s, -5.07, s * .8);dumbbell(b, x, .56 + .055 * s, -4.77, s * .8); }
    b.solid(0, -4.95, 5, .6, .9, { id: 'dumbbell-rack' });
    // Plyo boxes stacked at the east end; cable towers at both corners.
    for (const [x, y, s, look] of [[3.6, .3, .6, ACCENT], [3.6, .75, .45, IRON], [4.3, .25, .5, IRON]] as const) b.box([s * 1.2, s, s], [x, y, -4.8], look, { round: .02 });
    b.solid(3.9, -4.8, 1.5, .7, 1, { id: 'plyo-boxes' });
    cableTower(b, -7.2, -5.15, 0);cableTower(b, 7.2, -5.15, 0);
    // The workout of the day on a board by the east tower.
    b.box([1.4, 1, .04], [5.6, 1.8, z + .12], { color: '#1d1f22', rough: .5 });b.panel(1.3, .2, [5.6, 2.15, z + .145], sign('TODAY: 5 ROUNDS', '#1d1f22'));
    for (let i = 0; i < 4; i++) b.box([.9 - (i % 2) * .2, .035, .005], [5.5, 1.85 - i * .17, z + .145], { color: '#e8e6df', rough: .8 }, { cast: false });
  });
}

/** West: the squat rack and its bench, a second rack, the lat pulldown, kettlebells, med balls, the sled. */
function west(b: VenueBuilder) {
  b.section('west', 'static', () => {
    powerRack(b, -4.4, -3.4);bench(b, -4.4, -.6);
    powerRack(b, -7.4, -2.6);
    // A plate tree between the racks.
    b.box([.5, .04, .5], [-6, .02, -4.6], FRAME);b.box([.06, 1.2, .06], [-6, .6, -4.6], FRAME);for (let i = 0; i < 4; i++) plate(b, -6 + (i % 2 ? .1 : -.1), .3 + i * .22, -4.6, .22 - i * .03);
    b.solid(-6, -4.6, .6, .6, 1.2, { id: 'plate-tree' });
    // The lat pulldown facing into the room.
    b.at(-8.4, 0, -.2, Math.PI / 2, () => {
      b.box([.1, 2.3, .1], [0, 1.15, -.35], FRAME);b.box([.12, .1, 1.4], [0, 2.25, .25], FRAME, { rx: Math.PI / 2 });
      for (let i = 0; i < 12; i++) b.box([.24, .055, .14], [0, .12 + i * .06, -.45], i % 4 ? IRON : ACCENT);
      b.box([.4, .08, .4], [0, .5, .45], PAD, { round: .02 });b.box([.06, .45, .06], [0, .25, .45], FRAME);b.box([.4, .08, .12], [0, .78, .65], PAD);
      b.box([1.1, .03, .03], [0, 1.9, .55], STEEL);b.box([.006, .35, .006], [0, 2.07, .55], { color: '#111', rough: .5 }, { cast: false });
      b.seat(0, .54, .45, 0);
      b.solid(0, .1, .6, 1.3, 2.3, { id: 'lat-pulldown' });
    });
    // Kettlebells on a two-tier shelf by the wall, med balls in a rack above.
    b.box([.5, .04, 2.6], [-8.65, .36, 2.1], FRAME);b.box([.5, .04, 2.6], [-8.65, .02, 2.1], FRAME);for (const z of [.85, 3.35]) b.box([.5, .4, .04], [-8.65, .2, z], FRAME);
    for (let i = 0; i < 6; i++) { kettlebell(b, -8.65, .04, 1.1 + i * .4, i % 2 ? ACCENT : IRON, .8 + i * .06);kettlebell(b, -8.65, .38, 1.1 + i * .4, IRON, .7); }
    b.box([.4, .04, 2.6], [-8.75, 1.4, 2.1], FRAME);for (let i = 0; i < 6; i++) b.sphere(.15, [-8.75, 1.57, 1.1 + i * .4], { color: ['#2a2c30', '#2f4b6b', '#e4572e'][i % 3], rough: .7 });
    b.solid(-8.65, 2.1, .6, 2.6, 1.75, { id: 'kettlebell-shelf' });
    // The sled on the turf lane, battle ropes anchored by the front wall.
    b.box([.7, .08, 1], [-7.8, .05, 6.6], FRAME);b.box([.06, .9, .06], [-7.6, .5, 6.3], FRAME);b.box([.06, .9, .06], [-8, .5, 6.3], FRAME);for (const dx of [-.15, .15]) plate(b, -7.8 + dx, .3, 6.8, .22, false);
    b.solid(-7.8, 6.6, .8, 1.1, 1, { id: 'sled' });
    b.box([.25, .3, .25], [-5.6, .15, 7.7], FRAME);
    for (const dx of [-.15, .15]) { const pts = [new THREE.Vector3(-5.6 + dx * .3, .15, 7.6), new THREE.Vector3(-5.6 + dx * 2, .03, 6.4), new THREE.Vector3(-5.6 + dx * 4, .03, 5.2), new THREE.Vector3(-5.6 + dx * 3, .03, 4.4)];b.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, .025, 6), { color: '#1d1f22', rough: .9 }, { cast: false }); }
  });
}

/** East: the treadmills, bikes and rowers by the windows, a bench and the punch bag. */
function east(b: VenueBuilder) {
  b.section('east', 'static', () => {
    for (const z of [-3.4, -1, 1.4]) treadmill(b, 4.9, z);
    for (const z of [-3.6, -2.2, -.8]) bike(b, 7.5, z, 0);
    for (const z of [1.6, 3.2]) rower(b, 7.3, z + .8, Math.PI);
    bench(b, 3.2, 3.6, Math.PI / 2);
    // The punch bag on its chain from a ceiling bracket.
    b.cylinder(.18, .18, 1.1, [6.2, 1.25, 5.8], { surface: 'leather', color: '#8b2f2a', rough: .6 }, { seg: 18 });
    b.cylinder(.18, .18, .06, [6.2, 1.83, 5.8], IRON, { seg: 18 });b.box([.02, H - 1.86, .02], [6.2, 1.86 + (H - 1.86) / 2, 5.8], STEEL, { cast: false });
    b.solid(6.2, 5.8, .4, .4, 1.85, { baseY: .7, id: 'punch-bag' });
    // A screen on the east wall above the bikes.
    b.box([.06, .9, 1.6], [8.84, 2.6, -2.2], { color: '#111214', rough: .3 });b.box([.01, .8, 1.5], [8.8, 2.6, -2.2], { color: '#2b4f6a', emissive: '#4a8ab0', glow: .6 }, { cast: false });
  });
}

/** Front: a bench and cubbies along the wall, the water cooler and towels by the doors, a plant. */
function front(b: VenueBuilder) {
  b.section('front', 'static', () => {
    const z = ROOM.maxZ;
    b.box([3.2, .08, .45], [-1.8, .45, z - .3], OAK, { round: .01 });for (const x of [-3.2, -1.8, -.4]) b.box([.06, .42, .4], [x, .21, z - .3], FRAME);
    for (const x of [-2.9, -2.1, -1.3, -.6]) b.seat(x, .49, z - .38, Math.PI);
    b.solid(-1.8, z - .3, 3.2, .45, .5, { id: 'bench' });
    // Cubbies above it with bags and towels.
    b.box([3.2, 1, .35], [-1.8, 1.7, z - .2], { surface: 'oak', color: '#d8c3a2', rough: .7 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) b.box([.7, .4, .02], [-3 + i * .8, 1.45 + j * .5, z - .375], { color: '#2a2c2f', rough: .9 }, { cast: false });
    for (const [i, j, c] of [[0, 0, '#2f4b6b'], [2, 1, '#e4572e'], [3, 0, '#3d6b4f'], [1, 1, '#f2f2ef']] as const) b.box([.5, .25, .2], [-3 + i * .8, 1.38 + j * .5, z - .25], { color: c, rough: .9 }, { round: .04, cast: false });
    // Water cooler, towel shelf and a plant by the doors.
    b.cylinder(.16, .16, .95, [2.4, .48, z - .4], { color: '#d9dcdc', rough: .4 });b.cylinder(.13, .13, .4, [2.4, 1.15, z - .4], { color: '#8fc1dc', rough: .1, opacity: .7 });
    b.solid(2.4, z - .4, .35, .35, 1.35, { id: 'water-cooler' });
    b.box([.9, .04, .4], [7.6, 1, z - .3], OAK);b.box([.9, .04, .4], [7.6, .55, z - .3], OAK);for (const x of [7.15, 8.05]) b.box([.04, 1, .4], [x, .5, z - .3], OAK);
    for (let i = 0; i < 4; i++) for (const y of [.62, 1.07]) b.box([.18, .09, .3], [7.3 + i * .2, y, z - .3], { color: i % 2 ? '#f2f2ef' : '#e4572e', rough: 1 }, { cast: false, round: .03 });
    b.solid(7.6, z - .3, .95, .45, 1.05, { id: 'towel-shelf' });
    b.cylinder(.22, .18, .45, [8.5, .23, z - .5], { color: '#2a2c2f', rough: .6 });for (let i = 0; i < 7; i++) { const a = i * .9;b.sphere(.22, [8.5 + Math.cos(a) * .12, .7 + (i % 3) * .2, z - .5 + Math.sin(a) * .12], { surface: 'leaves', color: '#4d7a46', rough: .9 }, { scale: [1, .7, 1], cast: false }); }
  });
}
