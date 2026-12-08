/**
 * The parking garage: one level of a concrete multi-storey car park at night, built in code for Studio's `parking-garage`.
 *
 * Plan (metres, Studio's frame; the deck is at y 0, 2.7 m to the slab above, x -24…24, z -9…12):
 * - The drive aisle runs along X through the middle (z -3.2…3.2), arrows painted on it, a speed bump at x 9.
 * - Bays either side: north z -8.4…-3.2 (cars nose to the parapet), south z 3.2…8.4 (x -18.2…18.2), lines every 2.6 m;
 *   columns stand on the bay lines at the aisle's edges (z ±3.45, x -20.8, -13, -5.2, 2.6, 10.4, 18.2).
 * - A green pedestrian walkway is painted along the aisle's south edge (z 2.3…3).
 * - North (z -9): the open side, a parapet with the city at night beyond.
 * - South-west corner: the lift and stair lobby behind glass, the pay machine. South-east: the ramp up to the next level.
 * Walls and the slab above are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { GLASS } from './architecture';
import { car } from './furniture';
import { sign } from './harbour';

const DECK = { minX: -24, maxX: 24, minZ: -9, maxZ: 12 }, H = 2.7;

const CONCRETE: Look = { surface: 'concrete', color: '#b9b7b0', rough: .85 };
const CONCRETE_DARK: Look = { surface: 'concrete', color: '#a6a49e', rough: .9 };
const PAINT_WHITE: Look = { color: '#e9e8e0', rough: .8 };
const PAINT_YELLOW: Look = { color: '#e3b72f', rough: .7 };
const STEEL: Look = { surface: 'brushed', color: '#a7aeb1', rough: .4, metal: .8 };
const TUBE: Look = { color: '#ffffff', emissive: '#eef6ff', glow: 1.8 };
const RED_PIPE: Look = { color: '#b8322a', rough: .5, metal: .3 };
const PAINTS = ['#1d2c3c', '#8a1f1f', '#e6e6e2', '#2f2f33', '#5b6b74', '#2f5a3f', '#b9b2a2', '#14161a', '#3b4f7a', '#7a6a55'];

export function buildParking(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('parking-garage');
  deck(b);
  structure(b);
  slab(b);
  parked(b);
  lobby(b);
  ramp(b);
  city(b);
  b.regions.push({ id: 'drive-aisle', kind: 'road', bounds: [-23.6, -3.2, 23.6, 2.25], y: 0 }, { id: 'pedestrian-walkway', kind: 'walkway', bounds: [-23.6, 2.3, 23.6, 3], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: DECK.minX + .4, maxX: DECK.maxX - .4, minZ: DECK.minZ + .4, maxZ: DECK.maxZ - .4 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

const COLUMNS_X = [-20.8, -13, -5.2, 2.6, 10.4, 18.2];

/** The deck: concrete with bay lines, aisle arrows, a hatched walkway, oil stains, wheel stops and a speed bump. */
function deck(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = DECK;
  b.box([maxX - minX, .2, maxZ - minZ], [0, -.1, (minZ + maxZ) / 2], CONCRETE, { cast: false });
  // Bay lines and the aisle's edge lines.
  for (let x = -20.8; x <= 20.9; x += 2.6) b.box([.1, .004, 5], [x, .003, -5.8], PAINT_WHITE, { cast: false });
  for (let x = -18.2; x <= 18.3; x += 2.6) b.box([.1, .004, 5], [x, .003, 5.8], PAINT_WHITE, { cast: false });
  for (const z of [-3.2, 3.2]) b.box([47.2, .004, .1], [0, .003, z], PAINT_WHITE, { cast: false });
  // Arrows down the aisle, both ways.
  for (const [x, dir] of [[-12, 1], [-1, 1], [6, -1], [15, -1]] as const) {
    const z = dir > 0 ? -1.4 : 1.4;b.box([1.6, .004, .18], [x - dir * .4, .004, z], PAINT_WHITE, { cast: false });
    const head = new THREE.Shape([new THREE.Vector2(0, -.4), new THREE.Vector2(.6, 0), new THREE.Vector2(0, .4)]);const g = new THREE.ShapeGeometry(head);g.rotateX(-Math.PI / 2);if (dir < 0) g.rotateY(Math.PI);g.translate(x + dir * .4, .005, z);b.mesh(g, PAINT_WHITE, { cast: false });
  }
  // A speed bump in yellow and black across the aisle.
  b.box([.4, .06, 6.2], [9, .03, 0], { color: '#2a2b2d', rough: .7 }, { cast: false });for (let z = -2.8; z <= 2.8; z += .8) b.box([.42, .062, .38], [9, .031, z], PAINT_YELLOW, { cast: false });
  // Concrete wheel stops at the head of the bays, and oil stains on the floor.
  for (let x = -19.5; x < 20; x += 2.6) b.box([1.6, .1, .15], [x, .05, -7.9], CONCRETE_DARK, { cast: false });
  for (let x = -16.9; x < 17; x += 2.6) b.box([1.6, .1, .15], [x, .05, 7.9], CONCRETE_DARK, { cast: false });
  for (const [x, z, r] of [[-11.5, -5.6, .5], [-3.6, -6, .4], [4.4, 5.2, .55], [12.2, -5.4, .35], [-6.5, 5.6, .45], [1, -.6, .3]] as const) b.cylinder(r, r, .002, [x, .004, z], { color: '#4a4a4a', rough: .6, opacity: .5 }, { seg: 16, cast: false });
  // The green pedestrian walkway along the aisle, with walking figures, and the hatched path to the lobby.
  b.box([47.2, .004, .7], [0, .0035, 2.65], { color: '#3f7a4f', rough: .8 }, { cast: false });
  for (let x = -20; x <= 20; x += 8) { b.sphere(.07, [x, .006, 2.65], PAINT_WHITE, { scale: [1, .05, 1], cast: false });b.box([.08, .004, .3], [x + .02, .006, 2.65 - .02], PAINT_WHITE, { cast: false, ry: .3 }); }
  // The path to the lobby, hatched.
  for (let z = 3.6; z < 8.4; z += .45) b.box([1.4, .004, .12], [-20.6, .004, z], PAINT_YELLOW, { cast: false, ry: .6 });
}

/** Columns with their level numbers and yellow-and-black guards, the parapet on the open side, the south wall. */
function structure(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = DECK;
  b.section('columns', 'static', () => {
    for (const x of COLUMNS_X) for (const z of [-3.45, 3.45, -8.6]) {
      b.box([.5, H, .5], [x, H / 2, z], CONCRETE);
      for (let i = 0; i < 4; i++) b.box([.52, .12, .52], [x, .1 + i * .24, z], i % 2 ? { color: '#222', rough: .7 } : PAINT_YELLOW, { cast: false });
      if (z !== -8.6) for (const s of [-1, 1]) b.panel(.48, .075, [x, 1.65, z + s * .255], sign('LEVEL 2', '#2f5a8a'), s > 0 ? 0 : Math.PI);
      b.solid(x, z, .5, .5, H, { id: 'column' });
    }
    // Fire extinguishers and a CCTV camera.
    for (const x of [-5.2, 10.4]) { b.box([.3, .5, .14], [x, 1.1, 3.77], { color: '#b8322a', rough: .5 });b.box([.24, .08, .02], [x, 1.42, 3.85], { color: '#f4f1ea', rough: .8 }, { cast: false }); }
    b.box([.12, .1, .24], [2.6, 2.35, -3.15], { color: '#e9e8e0', rough: .5 });b.cylinder(.04, .04, .05, [2.6, 2.33, -3.0], { color: '#111', rough: .3 }, { rx: Math.PI / 2, seg: 10, cast: false });
  });
  // The parapet on the north side, open above to the city.
  b.section('parapet', 'wall', () => {
    b.box([maxX - minX, 1.1, .25], [0, .55, minZ - .12], CONCRETE);b.box([maxX - minX, .06, .3], [0, 1.13, minZ - .12], CONCRETE_DARK, { cast: false });
    for (const y of [.3, .75]) b.box([maxX - minX, .12, .05], [0, y, minZ + .02], { color: '#c9c9c4', rough: .4, metal: .7 }, { cast: false });
    b.solid(0, minZ - .12, maxX - minX, .25, 1.15, { id: 'parapet', kind: 'wall' });
  });
  b.section('wall-south', 'wall', () => {
    b.box([maxX - minX, H, .25], [0, H / 2, maxZ + .12], CONCRETE);b.box([maxX - minX, .5, .02], [0, .25, maxZ - .01], PAINT_YELLOW, { cast: false });
    b.panel(2.4, .4, [-6, 1.9, maxZ - .02], sign('LEVEL 2', '#2f5a8a'), Math.PI);
    b.solid(0, maxZ + .12, maxX - minX, .25, H, { id: 'wall', kind: 'wall' });
  });
  for (const [name, x] of [['wall-west', minX - .12], ['wall-east', maxX + .12]] as const) b.section(name, 'wall', () => {
    b.box([.25, H, maxZ - minZ], [x, H / 2, (minZ + maxZ) / 2], CONCRETE);b.solid(x, (minZ + maxZ) / 2, .25, maxZ - minZ, H, { id: 'wall', kind: 'wall' });
  });
}

/** The slab above: downstand beams on the column lines, fluorescent tubes over the aisle and bays, sprinkler pipes. */
function slab(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = DECK, cz = (minZ + maxZ) / 2;
  b.section('slab', 'ceiling', () => {
    const top = b.box([maxX - minX + .5, .3, maxZ - minZ + .5], [0, H + .15, cz], CONCRETE_DARK, { cast: false });top.userData.ceiling = true;
    for (const x of COLUMNS_X) { const beam = b.box([.4, .45, maxZ - minZ], [x, H - .22, cz], CONCRETE, { cast: false });beam.userData.ceiling = true; }
    for (const z of [-3.45, 3.45]) { const beam = b.box([maxX - minX, .35, .3], [0, H - .17, z], CONCRETE, { cast: false });beam.userData.ceiling = true; }
    for (let x = -20.4; x <= 20.5; x += 3.4) for (const z of [-6, 0, 6]) {
      const housing = b.box([1.3, .06, .14], [x, H - .05, z], { color: '#d9d9d4', rough: .5 }, { cast: false });housing.userData.ceiling = true;
      const tube = b.box([1.2, .04, .07], [x, H - .1, z], TUBE, { cast: false });tube.userData.ceiling = true;
    }
    for (const z of [-1.6, 4.8]) { const p = b.cylinder(.05, .05, maxX - minX, [0, H - .5, z], RED_PIPE, { rz: Math.PI / 2, seg: 8, cast: false });p.userData.ceiling = true; }
    const duct = b.cylinder(.08, .08, maxX - minX, [0, H - .42, -7.5], STEEL, { rz: Math.PI / 2, seg: 10, cast: false });duct.userData.ceiling = true;
    // Signs hanging over the aisle: the exit and the way to the lifts.
    for (const [x, text, color] of [[-8, 'LIFTS  ·  STAIRS', '#2f5a8a'], [12, 'EXIT  →', '#2f7a4a']] as const) {
      const s = b.box([2.2, .45, .06], [x, H - .55, 0], { color: '#1d1f22', rough: .5 }, { cast: false });s.userData.ceiling = true;
      for (const yaw of [0, Math.PI]) { const p = b.panel(2.1, .38, [x, H - .55, yaw ? -.035 : .035], sign(text, color), yaw);p.userData.ceiling = true; }
    }
  });
}

/** Cars in most of the bays: saloons and SUVs, a van, nose in. */
function parked(b: VenueBuilder) {
  b.section('cars', 'static', () => {
    let i = 0;
    for (let x = -19.5; x < 20; x += 2.6, i++) if (![2, 6, 7, 11].includes(i)) car(b, x, -5.9, Math.PI, PAINTS[i % PAINTS.length], i % 4 === 1 ? 'suv' : 'saloon');
    i = 0;
    for (let x = -16.9; x < 17; x += 2.6, i++) if (![1, 4, 9].includes(i)) car(b, x, 6.15, 0, PAINTS[(i * 3 + 2) % PAINTS.length], i === 6 ? 'van' : i % 3 === 2 ? 'suv' : 'saloon');
  });
}

/** The lift and stair lobby in the south-west corner: glass front, lift doors, the stair door, the pay machine. */
function lobby(b: VenueBuilder) {
  b.section('lobby', 'static', () => {
    const x0 = -23.8, x1 = -19.6, z0 = 8.6, z1 = 11.8, cx = (x0 + x1) / 2;
    b.box([x1 - x0, .02, z1 - z0], [cx, .01, (z0 + z1) / 2], { surface: 'tile-white', color: '#d9d6cc', rough: .5 }, { cast: false });
    b.box([x1 - x0, H - .3, .02], [cx, (H - .3) / 2, z0], GLASS, { cast: false });b.box([.02, H - .3, z1 - z0], [x1, (H - .3) / 2, (z0 + z1) / 2], GLASS, { cast: false });
    for (const x of [x0 + .1, cx, x1]) b.box([.06, H - .3, .06], [x, (H - .3) / 2, z0], STEEL);b.box([x1 - x0, .08, .08], [cx, H - .3, z0], STEEL);
    // Lift doors on the west wall, the call button, the stair door with its green sign.
    b.box([.06, 2.1, 1.1], [x0 + .05, 1.05, 10.6], STEEL);b.box([.07, 2.1, .01], [x0 + .06, 1.05, 10.6], { color: '#555', rough: .4 }, { cast: false });
    b.box([.04, .2, .1], [x0 + .06, 1.1, 9.85], { color: '#e9e8e0', rough: .4 });b.box([.04, .3, 1], [x0 + .06, 2.35, 10.6], { color: '#1d1f22', emissive: '#ff8a30', glow: .3 }, { cast: false });
    b.box([1, 2.1, .06], [-22.2, 1.05, z1 - .04], { color: '#2f5a3f', rough: .5 });b.panel(.9, .22, [-22.2, 2.35, z1 - .08], sign('EXIT', '#2f7a4a'), Math.PI);
    b.solid(cx, (z0 + z1) / 2, x1 - x0, z1 - z0, H, { id: 'lobby', kind: 'wall' });
    // The pay machine outside the lobby.
    b.box([.6, 1.6, .45], [-19, .8, 9.2], { color: '#2f5a8a', rough: .4 });b.box([.4, .3, .02], [-19, 1.25, 8.97], { color: '#9fd0e8', emissive: '#6fb6d8', glow: .6 }, { cast: false });
    b.box([.5, .2, .04], [-19, 1.75, 8.95], { color: '#f4f1ea', rough: .5 });b.panel(.48, .16, [-19, 1.75, 8.92], sign('PAY HERE', '#2f5a8a'), Math.PI);
    b.solid(-19, 9.2, .6, .45, 1.6, { id: 'pay-machine' });
  });
}

/** The ramp up to the next level in the south-east corner, between low walls, under a height bar. */
function ramp(b: VenueBuilder) {
  b.section('ramp', 'static', () => {
    const x0 = 19.6, x1 = 23.8, z0 = 3.4, z1 = 12, cx = (x0 + x1) / 2, len = z1 - z0, rise = H + .3;
    const g = new THREE.BoxGeometry(x1 - x0, .25, Math.hypot(len, rise));g.rotateX(-Math.atan2(rise, len));g.translate(cx, rise / 2 - .12, (z0 + z1) / 2);b.mesh(g, CONCRETE);
    for (let k = 1; k < 10; k++) { const t = k / 10, z = z0 + t * len;b.box([x1 - x0 - .4, .02, .1], [cx, t * rise + .02, z], { color: '#7d7b76', rough: .9 }, { cast: false, rx: -Math.atan2(rise, len) }); }
    b.box([.2, 1, len], [x0, .5, (z0 + z1) / 2], CONCRETE);for (let z = z0; z < z1; z += .5) b.box([.22, .1, .25], [x0, .95, z], PAINT_YELLOW, { cast: false });
    b.box([x1 - x0, .2, .1], [cx, 2.15, z0 + .1], PAINT_YELLOW);b.panel(2, .18, [cx, 2.15, z0 + .04], sign('MAX HEIGHT 2.1 m', '#1d1f22'), Math.PI);
    for (const x of [x0 + .1, x1 - .1]) b.box([.08, 2.2, .08], [x, 1.1, z0 + .1], STEEL);
    b.solid(cx, (z0 + z1) / 2, x1 - x0, len, 1.2, { id: 'ramp', kind: 'wall' });
  });
}

/** The city at night beyond the open side: towers with lit windows, a road far below. */
function city(b: VenueBuilder) {
  b.section('city', 'static', () => {
    b.box([400, .1, 200], [0, -12, -110], { surface: 'asphalt', color: '#1d1f22', rough: .9 }, { cast: false });
    for (let i = 0; i < 26; i++) {
      const x = -130 + i * 10.5 + (i * 37 % 7), z = -40 - (i * 53 % 5) * 14, w = 8 + (i * 7 % 3) * 3, h = 10 + (i * 29 % 7) * 8;
      b.box([w, h, w], [x, h / 2 - 12, z], { color: ['#22262d', '#2a2e36', '#1d2128'][i % 3], rough: .8 }, { cast: false });
      for (let y = -10; y < h - 13; y += 3) if ((i + Math.round(y)) % 3) b.box([w * .8, .8, .02], [x, y, z + w / 2 + .02], { color: '#ffd9a0', emissive: '#ffcf80', glow: (i + Math.round(y)) % 4 ? .25 : .7 }, { cast: false, receive: false });
    }
  });
}
