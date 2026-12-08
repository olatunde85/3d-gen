/**
 * The kitchen: a family kitchen on a bright morning, built in code for Studio's `kitchen` set.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside walls x -6…6, z -5…5, 2.8 m to the ceiling):
 * - Back (z -5): the run of cupboards with the sink under the window (x -1.2), the range and its hood (x 1.8),
 *   wall cupboards and open shelves, the tall fridge at the east end (x 5.4).
 * - The island at (0, -1.9), 2.8 × 1.1, worktop 0.92 m high; three bar stools on its front side at z -0.95
 *   (x -0.9, 0, 0.9), seats facing the island (-Z); pendants above it.
 * - West (x -6): the breakfast table under the window at (-4.2, 1.6) with four chairs.
 * - East (x 6): the door to the hall (z 2.6), a dresser with plates.
 * - The open floor between the island and the front (z -0.4…4.4) is clear for walking.
 * - Outside the windows: the lawn, a hedge and trees in daylight.
 * Walls and the ceiling are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { GLASS } from './architecture';
import { chair, plant, vase } from './furniture';

const ROOM = { minX: -6, maxX: 6, minZ: -5, maxZ: 5 }, H = 2.8;

const FLOOR: Look = { surface: 'travertine', color: '#e6dccb', rough: .55 };
const WALL: Look = { surface: 'plaster', color: '#f0ebe1', rough: .9 };
const TILE: Look = { surface: 'tile-white', color: '#f4f1ea', rough: .25 };
const CUPBOARD: Look = { color: '#9fb3a8', rough: .55 };
const CUPBOARD_LINE: Look = { color: '#8aa094', rough: .6 };
const WORKTOP: Look = { surface: 'marble', color: '#f1eee8', rough: .2 };
const OAK: Look = { surface: 'oak', color: '#d2b58f', rough: .45 };
const STEEL: Look = { surface: 'brushed', color: '#c4c8ca', rough: .3, metal: .85 };
const BRASS: Look = { color: '#b8924f', rough: .3, metal: .9 };
const TRIM: Look = { color: '#f6f3ec', rough: .6 };
const DARK: Look = { color: '#24262a', rough: .4 };
const GRASS: Look = { surface: 'grass', color: '#6f9a56', rough: 1 };
const DAY: Look = { color: '#eef4f6', emissive: '#e9f1f5', glow: .55 };
const CERAMIC: Look = { color: '#f4f1ea', rough: .3 };

export function buildKitchen(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('kitchen');
  floor(b);
  walls(b);
  ceiling(b);
  backRun(b);
  island(b);
  breakfast(b);
  east(b);
  outside(b);
  b.regions.push({ id: 'kitchen-floor', kind: 'court', bounds: [-2.6, -.4, 4.6, 4.4], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: ROOM.minX + .3, maxX: ROOM.maxX - .3, minZ: ROOM.minZ + .3, maxZ: ROOM.maxZ - .3 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

function floor(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM;
  b.box([maxX - minX, .1, maxZ - minZ], [0, -.05, 0], FLOOR, { cast: false });
}

/** A window opening in a wall along x (at z) or along z (at x): glass, sill and glazing bars. */
function windowAt(b: VenueBuilder, c: number, at: number, w: number, y0: number, y1: number, alongX: boolean, inward: number) {
  const h = y1 - y0, y = (y0 + y1) / 2, p = (u: number, v: number): [number, number] => alongX ? [u, v] : [v, u];
  const [gx, gz] = p(c, at);b.box(alongX ? [w, h, .02] : [.02, h, w], [gx, y, gz], GLASS, { cast: false });
  const [sx, sz] = p(c, at + inward * .1);b.box(alongX ? [w + .1, .04, .2] : [.2, .04, w + .1], [sx, y0, sz], TRIM);
  for (const d of [-w / 2, 0, w / 2]) { const [fx, fz] = p(c + d, at + inward * .02);b.box(alongX ? [.05, h, .06] : [.06, h, .05], [fx, y, fz], TRIM); }
  const [tx, tz] = p(c, at + inward * .02);b.box(alongX ? [w, .05, .06] : [.06, .05, w], [tx, y + h * .15, tz], TRIM, { cast: false });
}

/** Builds a wall run with one window hole; the wall is `thick` deep, centred on `at`. */
function wallWithWindow(b: VenueBuilder, from: number, to: number, at: number, win: { c: number; w: number; y0: number; y1: number }, alongX: boolean, look: Look) {
  const box = (u0: number, u1: number, v0: number, v1: number) => {
    const len = u1 - u0, h = v1 - v0, u = (u0 + u1) / 2, v = (v0 + v1) / 2;
    if (len <= 0 || h <= 0) return;
    b.box(alongX ? [len, h, .2] : [.2, h, len], alongX ? [u, v, at] : [at, v, u], look);
  };
  box(from, win.c - win.w / 2, 0, H);box(win.c + win.w / 2, to, 0, H);
  box(win.c - win.w / 2, win.c + win.w / 2, 0, win.y0);box(win.c - win.w / 2, win.c + win.w / 2, win.y1, H);
}

function walls(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM, w = maxX - minX, d = maxZ - minZ;
  b.section('wall-back', 'wall', () => {
    const z = minZ - .1;
    wallWithWindow(b, minX - .2, maxX + .2, z, { c: -1.2, w: 1.8, y0: 1.1, y1: 2.3 }, true, WALL);
    windowAt(b, -1.2, z, 1.8, 1.1, 2.3, true, 1);
    // The tiled splashback between worktop and wall cupboards.
    for (const [x0, x1] of [[-5.85, -2.1], [-.3, 4.9]] as const) b.box([x1 - x0, .62, .01], [(x0 + x1) / 2, 1.24, minZ + .005], TILE, { cast: false });
    b.box([1.8, .18, .01], [-1.2, 1.01, minZ + .005], TILE, { cast: false });
    b.solid(0, z, w + .4, .2, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-west', 'wall', () => {
    const x = minX - .1;
    wallWithWindow(b, minZ, maxZ, x, { c: 1.6, w: 2.4, y0: .8, y1: 2.3 }, false, WALL);
    windowAt(b, 1.6, x, 2.4, .8, 2.3, false, 1);
    b.solid(x, 0, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-east', 'wall', () => {
    const x = maxX + .1, door = 2.6;
    b.box([.2, H, door - .5 - minZ], [x, H / 2, (minZ + door - .5) / 2], WALL);
    b.box([.2, H, maxZ - door - .5], [x, H / 2, (maxZ + door + .5) / 2], WALL);
    b.box([.2, H - 2.1, 1], [x, 2.1 + (H - 2.1) / 2, door], WALL);
    b.box([.02, 2.1, 1], [x + .9, 1.05, door], { color: '#f4efe4', emissive: '#efe6d4', glow: .35 }, { cast: false });
    for (const dz of [-.52, .52]) b.box([.08, 2.15, .06], [x - .1, 1.07, door + dz], TRIM);b.box([.08, .06, 1.1], [x - .1, 2.13, door], TRIM);
    b.solid(x, (minZ + door - .5) / 2, .2, door - .5 - minZ, H, { id: 'wall', kind: 'wall' });
    b.solid(x, (maxZ + door + .5) / 2, .2, maxZ - door - .5, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-front', 'wall', () => {
    const z = maxZ + .1;
    b.box([w + .4, H, .2], [0, H / 2, z], WALL);
    b.solid(0, z, w + .4, .2, H, { id: 'wall', kind: 'wall' });
  });
}

function ceiling(b: VenueBuilder) {
  b.section('ceiling', 'ceiling', () => {
    const c = b.box([12.4, .12, 10.4], [0, H + .06, 0], { surface: 'plaster', color: '#f6f3ec', rough: .95 }, { cast: false });c.userData.ceiling = true;
    // Three glass pendants over the island and flush lights over the room.
    for (const x of [-.9, 0, .9]) {
      const rod = b.cylinder(.005, .005, .9, [x, H - .45, -1.9], DARK, { seg: 4, cast: false });rod.userData.ceiling = true;
      const shade = b.sphere(.16, [x, H - 1.05, -1.9], { color: '#f2ead8', rough: .2, opacity: .55, clear: true }, { seg: 18, cast: false });shade.userData.ceiling = true;
      const bulb = b.sphere(.05, [x, H - 1.05, -1.9], { color: '#fff7e6', emissive: '#ffe3b0', glow: 1.6 }, { seg: 10, cast: false });bulb.userData.ceiling = true;
      const cap = b.cylinder(.05, .07, .05, [x, H - .88, -1.9], BRASS, { seg: 12, cast: false });cap.userData.ceiling = true;
    }
    for (const [x, z] of [[-3.8, -3.6], [3.8, -3.6], [-3.8, 1.6], [3.8, 1.6], [0, 2.8]] as const) { const l = b.cylinder(.1, .1, .02, [x, H - .01, z], { color: '#fbf7ee', emissive: '#fff2dc', glow: .7 }, { seg: 16, cast: false });l.userData.ceiling = true; }
  });
}

/** A run of base cupboards from x0 to x1 against the back wall, with its plinth, doors and handles. */
function baseRun(b: VenueBuilder, x0: number, x1: number) {
  const z = ROOM.minZ, w = x1 - x0, cx = (x0 + x1) / 2, n = Math.max(1, Math.round(w / .6));
  b.box([w, .78, .6], [cx, .49, z + .3], CUPBOARD);b.box([w - .04, .1, .56], [cx, .05, z + .28], { color: '#5f6e66', rough: .8 });
  for (let i = 0; i < n; i++) {
    const dx = x0 + (i + .5) * w / n;
    b.box([w / n - .03, .7, .015], [dx, .5, z + .605], CUPBOARD_LINE, { cast: false });
    b.box([.14, .015, .025], [dx, .78, z + .625], BRASS, { cast: false });
  }
}

/** The back: cupboards, sink and window, range and hood, wall cupboards and shelves, the fridge. */
function backRun(b: VenueBuilder) {
  b.section('back', 'static', () => {
    const z = ROOM.minZ;
    baseRun(b, -5.85, -2.15);baseRun(b, -.25, .9);baseRun(b, 2.7, 4.9);
    // The sink cupboards under the window and the double sink.
    baseRun(b, -2.15, -.25);
    b.box([6.75, .04, .64], [-2.475, .9, z + .32], WORKTOP);b.box([2.2, .04, .64], [3.8, .9, z + .32], WORKTOP);
    b.box([.8, .02, .45], [-1.2, .915, z + .32], STEEL, { cast: false });for (const dx of [-.2, .2]) b.box([.34, .01, .38], [-1.2 + dx, .922, z + .32], { color: '#9aa0a3', rough: .25, metal: .9 }, { cast: false });
    b.cylinder(.015, .015, .32, [-1.2, 1.07, z + .1], STEEL, { seg: 8 });b.cylinder(.012, .012, .22, [-1.2, 1.22, z + .2], STEEL, { rx: Math.PI / 2, seg: 8 });
    b.box([.36, .03, .28], [-.4, .935, z + .32], { color: '#e3e3df', rough: .4 }, { cast: false });for (let i = 0; i < 4; i++) b.cylinder(.1, .1, .01, [-.48 + i * .05, 1.02, z + .32], CERAMIC, { rx: Math.PI / 2, rz: .15, seg: 18, cast: false });
    // The range: oven doors, the hob and two pans, the hood above.
    b.box([1.8, .88, .62], [1.8, .45, z + .31], { color: '#e9e4da', rough: .3, metal: .2 });
    for (const dx of [-.45, .45]) { b.box([.8, .5, .015], [1.8 + dx, .42, z + .625], { color: '#2b2d30', rough: .15, metal: .3 }, { cast: false });b.box([.6, .02, .03], [1.8 + dx, .72, z + .64], BRASS, { cast: false }); }
    for (let i = 0; i < 5; i++) b.cylinder(.025, .025, .03, [1.2 + i * .3, .8, z + .64], BRASS, { rx: Math.PI / 2, seg: 10, cast: false });
    b.box([1.8, .02, .62], [1.8, .9, z + .31], DARK, { cast: false });
    for (const [dx, dz] of [[-.45, .18], [.45, .18], [-.45, .44], [.45, .44]] as const) b.cylinder(.1, .1, .01, [1.8 + dx, .915, z + dz], { color: '#3c3e42', rough: .5 }, { seg: 16, cast: false });
    b.cylinder(.13, .12, .12, [1.35, .98, z + .2], STEEL, { seg: 18 });b.cylinder(.11, .1, .05, [2.25, .945, z + .44], DARK, { seg: 18 });b.box([.25, .02, .03], [2.48, .96, z + .5], DARK, { cast: false });
    b.box([1.6, .5, .5], [1.8, 2.15, z + .25], { color: '#e9e4da', rough: .35 });b.box([.6, .45, .3], [1.8, 2.6, z + .15], { color: '#e9e4da', rough: .35 });b.box([1.64, .04, .54], [1.8, 1.92, z + .27], BRASS, { cast: false });
    b.solid(-.475, z + .31, 10.75, .64, .95, { id: 'worktop' });
    // Wall cupboards west of the window, open shelves east of the hood.
    b.box([3.6, .75, .35], [-4, 2.12, z + .175], CUPBOARD);for (let i = 0; i < 6; i++) { b.box([.57, .7, .015], [-5.5 + i * .6, 2.12, z + .355], CUPBOARD_LINE, { cast: false });b.box([.015, .12, .025], [-5.5 + i * .6 + (i % 2 ? -.22 : .22), 1.86, z + .37], BRASS, { cast: false }); }
    for (const y of [1.65, 2.1]) b.box([1.9, .04, .28], [3.8, y, z + .14], OAK);
    for (let i = 0; i < 5; i++) b.cylinder(.1, .1, .02, [3.1 + i * .12, 1.79, z + .1], CERAMIC, { rx: Math.PI / 2 + .2, seg: 18, cast: false });
    for (let i = 0; i < 4; i++) b.cylinder(.06, .06, .18, [4.1 + i * .17, 1.76, z + .14], { color: '#e6dcc7', rough: .25, opacity: .8 }, { seg: 14, cast: false });
    for (let i = 0; i < 5; i++) b.cylinder(.04, .035, .1, [2.95 + i * .2, 2.17, z + .14], [CERAMIC, { color: '#7d9aa6', rough: .3 }, { color: '#d3a36c', rough: .3 }][i % 3], { seg: 12, cast: false });
    vase(b, 4.5, 2.12, z + .14, '#c9b48a', .3);
    // Worktop dressing: kettle, chopping board, knife block, a bowl of lemons, a plant on the sill.
    b.lathe([[0, 0], [.1, 0], [.11, .08], [.09, .2], [.04, .23], [0, .23]], [-3.4, .92, z + .3], STEEL, 18);b.box([.03, .12, .05], [-3.29, 1.05, z + .3], DARK);
    b.box([.5, .025, .32], [.3, .932, z + .32], OAK, { ry: -.1, cast: false });for (let i = 0; i < 3; i++) b.sphere(.04, [.2 + i * .08, .97, z + .3], { color: '#e9c46a', rough: .6 }, { seg: 10, cast: false });
    b.box([.14, .24, .12], [-4.6, 1.04, z + .2], { surface: 'walnut', rough: .4 }, { rx: -.2 });for (let i = 0; i < 3; i++) b.box([.015, .1, .02], [-4.64 + i * .04, 1.2, z + .16], DARK, { cast: false });
    b.lathe([[0, 0], [.08, 0], [.17, .07], [.19, .1], [0, .04]], [-2.7, .92, z + .32], { color: '#3d6b6f', rough: .25 }, 20);for (let i = 0; i < 5; i++) b.sphere(.045, [-2.7 + Math.cos(i * 1.3) * .07, 1.0, z + .32 + Math.sin(i * 1.3) * .07], { color: '#f0cf4a', rough: .5 }, { seg: 10, cast: false });
    for (const dx of [-.55, .5]) { b.cylinder(.07, .055, .12, [-1.2 + dx, .98, z + .1], { color: '#c97f5a', rough: .7 }, { seg: 14 });for (let i = 0; i < 6; i++) b.sphere(.045, [-1.2 + dx + Math.cos(i * 1.1) * .04, 1.07 + (i % 3) * .03, z + .1 + Math.sin(i * 1.1) * .04], { surface: 'leaves', color: '#5f8f4a', rough: .8 }, { seg: 8, cast: false }); }
    // The tall fridge.
    b.box([.9, 2.1, .68], [5.4, 1.05, z + .34], { surface: 'brushed', color: '#d3d6d7', rough: .3, metal: .7 });
    b.box([.005, 2.04, .02], [5.4, 1.05, z + .685], DARK, { cast: false });for (const dx of [-.06, .06]) b.box([.025, .7, .04], [5.4 + dx, 1.2, z + .71], STEEL);
    b.solid(5.4, z + .34, .9, .68, 2.1, { id: 'fridge' });
    for (const [dx, y, c] of [[-.25, 1.6, '#e4572e'], [.2, 1.45, '#3d8bd0'], [-.18, 1.3, '#f2f2ef']] as const) b.box([.14, .1, .005], [5.4 + dx, y, z + .69], { color: c, rough: .8 }, { cast: false });
  });
}

/** The island with its oak worktop overhang, three stools, a fruit bowl and an open cookbook. */
function island(b: VenueBuilder) {
  b.section('island', 'static', () => {
    const x = 0, z = -1.9;
    b.box([2.6, .86, .8], [x, .47, z - .1], CUPBOARD);b.box([2.56, .08, .76], [x, .04, z - .1], { color: '#5f6e66', rough: .8 });
    for (let i = 0; i < 4; i++) b.box([.6, .72, .015], [x - .96 + i * .64, .5, z - .505], CUPBOARD_LINE, { cast: false });
    for (let i = 0; i < 4; i++) b.box([.6, .72, .015], [x - .96 + i * .64, .5, z + .305], CUPBOARD_LINE, { cast: false });
    b.box([2.8, .05, 1.1], [x, .925, z], WORKTOP);
    b.solid(x, z, 2.8, 1.1, .95, { id: 'island' });
    for (const dx of [-.9, 0, .9]) stool(b, x + dx, z + .95);
    // On top: a bowl of fruit, an open book, a jug of flowers, two mugs.
    b.lathe([[0, 0], [.1, 0], [.2, .08], [.22, .12], [0, .05]], [x + .5, .95, z - .15], { color: '#e8e2d6', rough: .3 }, 22);
    for (let i = 0; i < 6; i++) b.sphere(.05, [x + .5 + Math.cos(i) * .09, 1.03 + (i % 2) * .03, z - .15 + Math.sin(i) * .09], { color: ['#c0412f', '#7aa040', '#e0b23c'][i % 3], rough: .5 }, { seg: 10, cast: false });
    for (const s of [-1, 1]) b.box([.22, .01, .3], [x - .5 + s * .11, .955, z + .05], { color: '#f6f1e4', rough: .9 }, { rz: s * -.06, cast: false });
    vase(b, x - 1, .95, z - .2, '#e8e2d6', .3);
    for (const dx of [-.15, .15]) b.cylinder(.045, .04, .1, [x + dx, 1.0, z + .3], CERAMIC, { seg: 14, cast: false });
  });
}

/** A bar stool: an oak seat on a black steel frame with a footrest, its seat facing -Z. */
function stool(b: VenueBuilder, x: number, z: number) {
  b.cylinder(.19, .19, .05, [x, .655, z], OAK, { seg: 20 });
  for (const [dx, dz] of [[-.13, -.13], [.13, -.13], [-.13, .13], [.13, .13]] as const) b.cylinder(.014, .018, .64, [x + dx * .85, .32, z + dz * .85], DARK, { seg: 6 });
  const ring = new THREE.TorusGeometry(.15, .01, 6, 24);ring.rotateX(Math.PI / 2);ring.translate(x, .26, z);b.mesh(ring, DARK, { cast: false });
  b.seat(x, .68, z, Math.PI);
}

/** The breakfast table by the west window: an oak table, four chairs, a teapot. */
function breakfast(b: VenueBuilder) {
  b.section('breakfast', 'static', () => {
    const x = -4.2, z = 1.6;
    b.box([1.5, .05, .9], [x, .75, z], OAK, { round: .01 });for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box([.06, .72, .06], [x + sx * .66, .36, z + sz * .36], OAK);
    b.solid(x, z, 1.5, .9, .78, { id: 'table' });
    for (const dx of [-.38, .38]) { chair(b, x + dx, z - .7, 0, '#d9cdb8');chair(b, x + dx, z + .7, Math.PI, '#d9cdb8'); }
    b.lathe([[0, 0], [.07, 0], [.1, .06], [.09, .12], [.04, .15], [0, .16]], [x, .775, z], { color: '#7d9aa6', rough: .25 }, 18);b.cylinder(.012, .02, .1, [x + .1, .86, z], { color: '#7d9aa6', rough: .25 }, { rz: -.9, seg: 8, cast: false });
    for (const [dx, dz] of [[-.38, -.22], [.38, .22]] as const) { b.cylinder(.12, .11, .015, [x + dx, .78, z + dz], CERAMIC, { seg: 20, cast: false });b.cylinder(.045, .04, .09, [x + dx + .18, .82, z + dz], CERAMIC, { seg: 14, cast: false }); }
    // A runner under the table.
    b.box([2.4, .01, 1.9], [x, .006, z], { surface: 'carpet-sand', rough: .95 }, { cast: false });
    plant(b, -5.6, -.4, 1.3, { color: '#c97f5a', rough: .7 });
  });
}

/** East: a dresser with plates and a clock by the door, a bin by the door. */
function east(b: VenueBuilder) {
  b.section('east', 'static', () => {
    const x = ROOM.maxX, z = -1.2;
    b.box([.5, .9, 1.6], [x - .25, .45, z], CUPBOARD);b.box([.54, .04, 1.64], [x - .27, .92, z], OAK);
    for (const dz of [-.4, .4]) b.box([.015, .7, .76], [x - .505, .46, z + dz], CUPBOARD_LINE, { cast: false });
    b.box([.25, 1.1, 1.6], [x - .125, 1.5, z], CUPBOARD);for (const y of [1.25, 1.62]) b.box([.25, .03, 1.55], [x - .13, y, z], OAK, { cast: false });
    for (let i = 0; i < 6; i++) b.cylinder(.11, .11, .015, [x - .18, 1.38, z - .62 + i * .25], [CERAMIC, { color: '#7d9aa6', rough: .3 }][i % 2], { rz: Math.PI / 2 - .2, seg: 20, cast: false });
    for (let i = 0; i < 5; i++) b.cylinder(.04, .035, .09, [x - .14, 1.69, z - .5 + i * .25], CERAMIC, { seg: 12, cast: false });
    b.solid(x - .25, z, .5, 1.6, 2.05, { id: 'dresser' });
    const face = new THREE.CircleGeometry(.18, 28);face.rotateY(-Math.PI / 2);face.translate(x - .02, 2.2, 1.2);b.mesh(face, CERAMIC, { cast: false });
    const rim = new THREE.TorusGeometry(.19, .015, 6, 28);rim.rotateY(-Math.PI / 2);rim.translate(x - .02, 2.2, 1.2);b.mesh(rim, BRASS, { cast: false });
    for (const [a, l] of [[.6, .12], [2.2, .08]] as const) b.box([.005, l, .012], [x - .03, 2.2 + Math.cos(a) * l / 2, 1.2 + Math.sin(a) * l / 2], DARK, { rx: -a, cast: false });
    b.box([.4, .65, .35], [x - .25, .33, 4.3], STEEL);b.solid(x - .25, 4.3, .4, .35, .65, { id: 'bin' });
    plant(b, x - .5, -3.8, 1.2, { color: '#e8e2d6', rough: .35 });
  });
}

/** Outside the windows: the lawn, a hedge and trees in daylight. */
function outside(b: VenueBuilder) {
  b.section('outside', 'static', () => {
    b.box([60, .04, 60], [0, -.06, 0], GRASS, { cast: false });
    b.box([1.6, .04, 30], [-6.9, -.02, 0], { surface: 'paving', color: '#cfc6b4', rough: .8 }, { cast: false });
    b.box([30, .04, 1.6], [0, -.02, -5.9], { surface: 'paving', color: '#cfc6b4', rough: .8 }, { cast: false });
    b.box([1, 1.2, 24], [-14, .6, 0], { surface: 'hedge', color: '#4d7a3e', rough: 1 }, { cast: false, round: .2 });
    b.box([24, 1.2, 1], [0, .6, -13], { surface: 'hedge', color: '#4d7a3e', rough: 1 }, { cast: false, round: .2 });
    for (const [x, z, r] of [[-11, -12, 1.8], [-12, 4, 2], [4, -15, 1.9], [-4, -16, 1.6]] as const) { b.cylinder(.14, .2, 2.6, [x, 1.3, z], { color: '#5b4a3c', rough: .95 }, { seg: 10 });b.sphere(r, [x, 3.4 + r * .5, z], { surface: 'leaves', color: '#6c9254', rough: .95 }, { cast: false, scale: [1, .85, 1] }); }
    b.box([.02, 12, 40], [-17, 6, 0], DAY, { cast: false, receive: false });
    b.box([40, 12, .02], [0, 6, -16], DAY, { cast: false, receive: false });
  });
}
