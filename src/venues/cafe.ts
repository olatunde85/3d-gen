/**
 * The street café: a corner of a city street, built in code for Studio's `street-cafe`.
 *
 * Plan (metres, Studio's frame; +z is the street):
 * - The café (x -7…7) on the ground floor of a four-storey building whose front is at z -6: a glazed shopfront with the
 *   counter, coffee machine and pendants inside, a striped awning over the terrace, apartments above with balconies.
 * - The terrace (z -6…-1): two tables for two at x ±3.4 (chairs at z -3.05 and -1.45, as the café films expect), small
 *   tables against the window, windbreak screens at its ends, a menu board.
 * - The pavement (z -1…4) is clear for passers-by, with trees, lamps and a bench at its kerb edge.
 * - The street (z 4…14), parked cars, and the far pavement and buildings opposite (cut away when they stand between the
 *   camera and the cast). Neighbours either side: a bakery and a bookshop, then the street runs on both ways.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { GLASS } from './architecture';
import { car, lampPost, bench, tree, plant } from './furniture';
import { sign } from './harbour';

const PAVING: Look = { surface: 'paving', color: '#cfc9bd', rough: .85 };
const KERB: Look = { surface: 'concrete', color: '#bdb8ad', rough: .9 };
const ASPHALT: Look = { surface: 'asphalt', color: '#5f6364', rough: .9 };
const LINE: Look = { color: '#eeede4', rough: .7 };
const IRON: Look = { color: '#2a2d2f', rough: .5, metal: .6 };
const BRASS: Look = { color: '#c9a45c', rough: .3, metal: .9 };
const SHOPFRONT: Look = { color: '#2f4f45', rough: .45 };
const BISTRO: Look = { color: '#1f2224', rough: .45, metal: .6 };
const MARBLE: Look = { surface: 'marble', rough: .2 };
const WOOD: Look = { surface: 'walnut', rough: .45 };

export function buildCafe(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('street-cafe');
  ground(b);
  cafeFront(b);
  interior(b);
  terrace(b);
  neighbours(b);
  kerbside(b);
  opposite(b);
  streetBeyond(b);
  b.regions.push(
    { id: 'pavement', kind: 'walkway', bounds: [-200, -1, 200, 3.5], y: 0 },
    { id: 'terrace', kind: 'court', bounds: [-6.5, -6, 6.5, -1], y: 0 },
    { id: 'street', kind: 'road', bounds: [-200, 4, 200, 14], y: 0 },
  );
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.performanceBounds = { minX: -180, maxX: 180, minZ: -180, maxZ: 180 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

function ground(b: VenueBuilder) {
  b.box([420, .06, 10.2], [0, -.03, -1.1], PAVING, { cast: false });
  b.box([420, .16, .3], [0, .02, 4], KERB, { cast: false });
  b.box([420, .04, 10], [0, -.08, 9], ASPHALT, { cast: false });
  for (let x = -200; x < 200; x += 6) b.box([3, .006, .14], [x, -.055, 9], LINE, { cast: false });
  for (const z of [4.6, 13.4]) b.box([420, .006, .12], [0, -.055, z], { color: '#d9c46a', rough: .7 }, { cast: false });
  b.box([420, .06, 5], [0, -.03, 16.6], PAVING, { cast: false });b.box([420, .16, .3], [0, .02, 14.1], KERB, { cast: false });
  // A zebra crossing east of the café.
  for (let i = 0; i < 8; i++) b.box([.5, .006, 9.4], [16 + i, -.05, 9], LINE, { cast: false });
  b.box([900, .04, 900], [0, -.12, 0], { surface: 'paving', color: '#c2bdb2', rough: .9 }, { cast: false });
}

/** The building: the café's shopfront, its awning and sign, and three floors of flats above. */
function cafeFront(b: VenueBuilder) {
  b.section('cafe-front', 'static', () => {
    const z = -6, x0 = -7.5, x1 = 7.5, h = 14;
    // Upper floors: render with stone bands, tall windows with balconies.
    b.box([x1 - x0, h - 4, .5], [0, 4 + (h - 4) / 2, z - .25], { surface: 'stucco', color: '#e8dcc6', rough: .9 });
    for (const y of [4, 7.5, 11]) b.box([x1 - x0 + .2, .25, .65], [0, y, z - .2], { surface: 'ashlar', color: '#d4c8b2', rough: .85 });
    b.box([x1 - x0 + .5, .5, .9], [0, h, z - .1], { surface: 'ashlar', color: '#cfc3ad', rough: .85 });
    for (const y of [5.6, 9.1, 12.4]) for (let x = -5.6; x <= 5.7; x += 2.8) {
      b.box([1.2, 1.9, .05], [x, y, z + .01], { color: '#3d4a50', rough: .15, metal: .3, env: 1.4 });
      b.box([1.4, .12, .2], [x, y - 1, z + .08], { surface: 'ashlar', color: '#d4c8b2' });
      for (const s of [-1, 1]) b.box([.55, 2, .04], [x + s * .9, y, z + .03], { color: '#5d7a6e', rough: .6 });
      if (y < 12) { b.box([1.5, .08, .55], [x, y - 1, z + .3], { color: '#d4c8b2', rough: .8 });for (let k = -.7; k <= .71; k += .14) b.box([.02, .8, .02], [x + k, y - .6, z + .55], IRON, { cast: false });b.box([1.5, .04, .04], [x, y - .2, z + .55], IRON);plant(b, x + .45, z + .3, .6, { color: '#b5653f', rough: .8 }, y - .96); }
    }
    // The shopfront: dark green frame, big windows either side of the door, a fascia with the name.
    b.box([x1 - x0, .9, .3], [0, 3.55, z + .05], SHOPFRONT);b.panel(6, .6, [0, 3.55, z + .21], sign('CAFÉ AURORA', '#2f4f45'));
    for (const x of [-7.3, -1.05, 1.05, 7.3]) b.box([.22, 3.1, .25], [x, 1.55, z + .05], SHOPFRONT);
    b.box([x1 - x0, .5, .3], [0, .25, z + .05], SHOPFRONT);
    for (const [cx, w] of [[-4.17, 6.05], [4.17, 6.05]] as const) { b.box([w, 2.6, .04], [cx, 1.8, z], { ...GLASS, opacity: .3 });b.box([w, .06, .08], [cx, 2.4, z + .02], SHOPFRONT); }
    // The door, propped open, and gold lettering on the glass.
    b.box([.05, 2.5, .95], [-.95, 1.25, z + .5], { ...GLASS, opacity: .35 });b.box([.06, 2.5, .06], [-.95, 1.25, z + .97], SHOPFRONT);
    b.panel(2.2, .3, [-4.2, 2.1, z + .03], sign('COFFEE · BRUNCH · CAKES', '#2f4f45'));
    b.solid(-4.2, z - .1, 6.4, .4, 4);b.solid(4.2, z - .1, 6.4, .4, 4);
    // The awning: green and cream stripes on a sloping frame over the terrace.
    const len = 2.6, drop = .7, slope = Math.atan2(drop, len);
    for (let i = 0; i < 30; i++) { const g = new THREE.BoxGeometry(.5, .02, len / Math.cos(slope));g.rotateX(slope);g.translate(-7.25 + i * .5, 3.1 - drop / 2, z + len / 2);b.mesh(g, { surface: 'linen', color: i % 2 ? '#f1ead8' : '#2f5d4f', rough: .9, side: 'double' }); }
    for (let i = 0; i < 30; i++) b.box([.5, .32, .02], [-7.25 + i * .5, 2.6, z + len], { surface: 'linen', color: i % 2 ? '#f1ead8' : '#2f5d4f', rough: .9 }, { cast: false });
    b.box([15, .06, .06], [0, 2.75, z + len], IRON);for (const x of [-7.4, 7.4]) { const g = new THREE.BoxGeometry(.04, .04, len / Math.cos(slope));g.rotateX(slope);g.translate(x, 3.05 - drop / 2, z + len / 2);b.mesh(g, IRON); }
  });
}

/** Inside the café, seen through the glass: the counter, the coffee machine, cake stands, shelves and pendants. */
function interior(b: VenueBuilder) {
  b.section('cafe-inside', 'static', () => {
    const z = -6;
    b.box([15, .02, 6], [0, .01, z - 3], { surface: 'parquet', rough: .5 }, { cast: false });
    b.box([15, 4, .2], [0, 2, z - 6], { surface: 'brick', color: '#b88a6e', rough: .9 });
    b.box([15, .2, 6], [0, 4, z - 3], { surface: 'plaster', color: '#efe9dd' });
    for (const x of [-7.4, 7.4]) b.box([.2, 4, 6], [x, 2, z - 3], { surface: 'plaster', color: '#efe9dd' });
    // The counter with its marble top, the machine and the cakes under glass.
    b.box([5.5, 1.05, .8], [1.5, .52, z - 3.4], WOOD);b.box([5.7, .05, .9], [1.5, 1.07, z - 3.4], MARBLE);
    b.box([.9, .55, .5], [2.8, 1.37, z - 3.5], { color: '#c9ccd0', rough: .2, metal: .9 });b.box([.3, .3, .3], [2.8, 1.78, z - 3.5], { color: '#2b2d2e', rough: .4 });
    for (const x of [-.4, .4]) { b.cylinder(.22, .22, .02, [x, 1.11, z - 3.3], { color: '#f2efe6', rough: .3 }, { seg: 16 });b.cylinder(.16, .18, .18, [x, 1.21, z - 3.3], { color: ['#8a4f3a', '#e8d2b0'][x < 0 ? 0 : 1], rough: .8 }, { seg: 14 });b.sphere(.24, [x, 1.25, z - 3.3], { ...GLASS, opacity: .2 }, { scale: [1, .9, 1] }); }
    // Shelves of cups and jars on the brick, the menu board over the counter.
    for (const y of [1.6, 2.1]) { b.box([3.6, .04, .25], [1.5, y, z - 5.85], WOOD);for (let x = 0; x < 3.2; x += .32) b.cylinder(.06, .05, .12, [-.1 + x, y + .08, z - 5.85], { color: x % .64 ? '#f2efe6' : '#2f5d4f', rough: .3 }, { seg: 10 }); }
    b.panel(2.6, 1.1, [1.5, 2.8, z - 5.88], sign('ESPRESSO  FLAT WHITE  LATTE', '#2b2d2e'));
    for (const x of [-3, 0, 3]) { b.cylinder(.01, .01, 1.2, [x, 3.4, z - 2.5], IRON, { seg: 6 });b.cylinder(.05, .25, .3, [x, 2.7, z - 2.5], BRASS, { seg: 14, open: true });b.sphere(.08, [x, 2.6, z - 2.5], { color: '#fff4dc', emissive: '#ffd99a', glow: 2 }, { cast: false }); }
    // Tables inside by the window.
    for (const x of [-5.6, -3.2]) { b.cylinder(.35, .35, .03, [x, .75, z - 1.2], MARBLE, { seg: 18 });b.cylinder(.03, .03, .73, [x, .37, z - 1.2], BISTRO, { seg: 8 }); }
  });
}

/** The terrace: the two tables for two the café films use, small tables by the window, screens, a menu board, planters. */
function terrace(b: VenueBuilder) {
  b.section('terrace', 'static', () => {
    for (const x of [-3.4, 3.4]) {
      table(b, x, -2.3, 1.2, .8);
      bistroChair(b, x, -3.05, 0);bistroChair(b, x, -1.45, Math.PI);
      // Cups and a small vase.
      for (const [dx, dz] of [[-.2, -.25], [.15, .25]]) { b.cylinder(.05, .04, .08, [x + dx, .8, -2.3 + dz], { color: '#f2efe6', rough: .3 }, { seg: 10 });b.cylinder(.07, .07, .01, [x + dx, .762, -2.3 + dz], { color: '#f2efe6', rough: .3 }, { seg: 12 }); }
      b.cylinder(.035, .04, .14, [x + .35, .83, -2.4], { ...GLASS, opacity: .5 }, { seg: 8 });for (const [dx, dz, c] of [[0, 0, '#e8a0b0'], [.03, .02, '#f4e3a0'], [-.025, .015, '#e8a0b0']] as const) b.sphere(.022, [x + .35 + dx, .93 + dz * 2, -2.4 + dz], { color: c, rough: .8 }, { cast: false });
    }
    // Small round tables against the window.
    for (const x of [-5.4, 0.2, 5.4]) { round(b, x, -5.2);bistroChair(b, x - .55, -5.2, Math.PI / 2);bistroChair(b, x + .55, -5.2, -Math.PI / 2); }
    // Windbreak screens at the ends of the terrace, with the café's name.
    for (const x of [-6.9, 6.9]) {
      b.box([.05, 1.2, 4], [x, .75, -3.6], { ...GLASS, opacity: .35 });b.box([.06, .15, 4], [x, .07, -3.6], SHOPFRONT);b.box([.06, .06, 4], [x, 1.35, -3.6], SHOPFRONT);
      for (const z of [-5.6, -1.6]) b.box([.08, 1.4, .08], [x, .7, z], SHOPFRONT);
      b.solid(x, -3.6, .2, 4, 1.4, { id: 'screen', kind: 'wall' });
    }
    // The menu board at the terrace's edge, and box planters with lavender.
    b.at(1.8, 0, -.6, -.3, () => { for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(.6, .9, .03);g.rotateX(s * .18);g.translate(0, .45, s * .08);b.mesh(g, { color: '#2b2d2e', rough: .8 }); }b.panel(.5, .6, [0, .5, .17], sign('TODAY', '#2b2d2e'), 0); });
    b.solid(1.8, -.6, .7, .4, .9, { id: 'menu-board' });
    for (const x of [-6.2, 6.2]) { b.box([.9, .45, .45], [x, .22, -.9], { color: '#6c7e70', rough: .7 });b.sphere(.35, [x, .6, -.9], { surface: 'leaves', color: '#8a7fb0', rough: .9 }, { scale: [1.2, .6, .6] });b.solid(x, -.9, .9, .45, .6, { id: 'planter' }); }
  });
  b.spot('terrace', 0, -2.3, { yaw: 0 });
}
function table(b: VenueBuilder, x: number, z: number, w: number, d: number) {
  b.box([w, .04, d], [x, .74, z], MARBLE, { round: .01 });
  b.cylinder(.04, .04, .7, [x, .37, z], BISTRO, { seg: 8 });b.box([.6, .03, .6], [x, .015, z], BISTRO);
  b.solid(x, z, w, d, .76, { id: 'table', kind: 'crate' });
}
function round(b: VenueBuilder, x: number, z: number) {
  b.cylinder(.32, .32, .03, [x, .74, z], MARBLE, { seg: 18 });b.cylinder(.03, .03, .72, [x, .37, z], BISTRO, { seg: 8 });b.cylinder(.22, .22, .02, [x, .01, z], BISTRO, { seg: 14 });
  b.solid(x, z, .64, .64, .76, { id: 'table', kind: 'crate' });
}
/** A bistro chair: woven seat and back on a black frame; its seat registered where Studio's café films sit. */
function bistroChair(b: VenueBuilder, x: number, z: number, yaw: number) {
  b.at(x, 0, z, yaw, () => {
    b.box([.44, .05, .42], [0, .47, 0], { surface: 'linen', color: '#c9b48a', rough: .9 }, { round: .02 });
    const back = new THREE.TorusGeometry(.2, .018, 6, 16, Math.PI);back.translate(0, .72, -.2);b.mesh(back, BISTRO);
    b.box([.36, .2, .03], [0, .72, -.21], { surface: 'linen', color: '#c9b48a', rough: .9 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box([.025, .46, .025], [sx * .18, .23, sz * .18], BISTRO);
    for (const sx of [-1, 1]) b.box([.025, .5, .025], [sx * .19, .72, -.2], BISTRO);
    b.seat(0, .505, .02, 0);
  });
}

/** The bakery to the east, the bookshop to the west: shopfronts with awnings in their own colours, flats above. */
function neighbours(b: VenueBuilder) {
  b.section('neighbours', 'static', () => {
    for (const [cx, name, color, wall, h] of [[13, 'BAKERY', '#a7473e', '#efe3d0', 12], [-13, 'BOOKS', '#2f557e', '#cbb9a0', 15.5], [-24, 'FLOWERS', '#8a6a9a', '#e7e0d3', 11], [24, 'PHARMACY', '#2f8a6a', '#d8cbb6', 13.5]] as const) {
      const w = 11, z = -6;
      b.box([w, h, 12], [cx, h / 2, z - 6], { surface: cx < 0 && cx > -20 ? 'brick' : 'stucco', color: wall, rough: .9 });
      b.box([w + .3, .5, .5], [cx, h, z - .1], { surface: 'ashlar', color: '#cfc3ad' });
      for (let y = 5.5; y < h - 1; y += 3.4) for (let x = cx - 3.6; x <= cx + 3.7; x += 2.4) { b.box([1.1, 1.7, .05], [x, y, z + .01], { color: '#3d4a50', rough: .15, metal: .3, ...(Math.round(x * 3 + y) % 3 ? { lit: '#ffe2b8' } : {}) });b.box([1.3, .1, .18], [x, y - .92, z + .07], { surface: 'ashlar', color: '#d4c8b2' }); }
      b.box([w - .6, 2.7, .04], [cx, 1.65, z + .02], { ...GLASS, opacity: .5, color: '#4c5a60', lit: '#ffc98a' });
      b.box([w, .8, .25], [cx, 3.4, z + .1], { color, rough: .5 });b.panel(4, .5, [cx, 3.4, z + .24], sign(name, color));
      const g = new THREE.PlaneGeometry(w - .4, 1.6);g.rotateX(-Math.PI / 2 + .45);g.translate(cx, 2.85, z + .7);b.mesh(g, { surface: 'linen', color, rough: .9, side: 'double' });
      b.solid(cx, z - 6, w, 12, h, { id: 'shop', kind: 'building' });
    }
    // Bread on a stand outside the bakery, books on a cart outside the bookshop.
    b.box([1.4, .9, .6], [10.6, .45, -5.2], WOOD);for (let i = 0; i < 6; i++) b.sphere(.12, [10.1 + (i % 3) * .5, .98, -5.35 + Math.floor(i / 3) * .3], { color: '#c98a4a', rough: .8 }, { scale: [1.4, .7, 1] });b.solid(10.6, -5.2, 1.4, .6, 1, { id: 'stand' });
    b.box([1.6, .8, .7], [-10.6, .5, -5.1], WOOD);for (let i = 0; i < 12; i++) b.box([.1, .3, .22], [-11.3 + i * .12, 1.05, -5.1], { color: ['#a7473e', '#2f557e', '#e9c46a', '#3d6b4f'][i % 4], rough: .7 }, { cast: false });b.solid(-10.6, -5.1, 1.6, .7, 1.2, { id: 'cart' });
  });
}

/** By the kerb: street trees in their grates, lamps, a bench, a bin, bollards and bicycles' stands. */
function kerbside(b: VenueBuilder) {
  b.section('kerbside', 'static', () => {
    for (const x of [-9.5, 9.5, -28, 28]) { b.box([1.2, .02, 1.2], [x, .02, 3], IRON, { cast: false });tree(b, x, 3, 6.5, Math.abs(x) % 3); }
    for (const x of [-16, 0, 16]) lampPost(b, x, 3.5, 4.2);
    bench(b, -5.5, 3.3, Math.PI);
    b.cylinder(.25, .22, .9, [6, .45, 3.4], { color: '#2f4f45', rough: .5, metal: .3 }, { seg: 14 });b.solid(6, 3.4, .5, .5, .9, { id: 'bin' });
    for (const x of [19, 20]) { const g = new THREE.TorusGeometry(.4, .03, 6, 16, Math.PI);g.translate(x, 0, 3.4);b.mesh(g, IRON); }
  });
}

/** The far side of the street: parked cars and a row of buildings facing the café (cut away between camera and cast). */
function opposite(b: VenueBuilder) {
  b.section('parked', 'static', () => {
    car(b, -12, 5.6, Math.PI / 2, '#8a1f24', 'saloon');car(b, 8.5, 5.6, Math.PI / 2, '#d9d6cf', 'suv');car(b, 24, 5.6, Math.PI / 2, '#2f4f6a', 'saloon');
    car(b, -4, 12.4, -Math.PI / 2, '#3d6b4f', 'van');car(b, 18, 12.4, -Math.PI / 2, '#2c2e33', 'saloon');
  });
  b.section('opposite', 'wall', () => {
    for (let i = 0; i < 8; i++) {
      const w = 12, cx = -42 + i * w, h = 10 + (i * 5 % 4) * 1.8, z = 19.2;
      b.box([w, h, 1], [cx, h / 2, z + .5], { surface: i % 2 ? 'brick' : 'stucco', color: ['#c9b48a', '#e9e3d6', '#b47a5e', '#cfd6d8'][i % 4], rough: .9 });
      for (let y = 4.8; y < h - 1; y += 3.2) for (let x = cx - 4; x <= cx + 4.1; x += 2.6) b.box([1.1, 1.6, .05], [x, y, z - .02], { color: '#3d4a50', rough: .15, metal: .3 }, { cast: false });
      b.box([w - .8, 2.6, .05], [cx, 1.6, z - .02], { ...GLASS, opacity: .5, color: '#4c5a60' }, { cast: false });
      b.box([w - .6, .6, .2], [cx, 3.3, z - .1], { color: ['#2f557e', '#a7473e', '#3d6b4f', '#8a6a3a'][i % 4], rough: .5 }, { cast: false });
    }
  });
}

/** The street running on both ways: more buildings along both sides, out to the edge of Studio's outdoor stage. */
function streetBeyond(b: VenueBuilder) {
  b.section('street-beyond', 'static', () => {
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) {
      const w = 13, x = s * (36 + i * w), h = 11 + (i * 7 % 5) * 2, look: Look = { surface: i % 2 ? 'brick' : 'stucco', color: ['#e8dcc6', '#c9b48a', '#b47a5e', '#d9d2c4', '#a9b8bd'][i % 5], rough: .9 };
      b.box([w, h, 12], [x, h / 2, -12], look, { cast: false });
      for (let y = 4.6; y < h - 1; y += 3.3) b.box([w - 2, 1.5, .05], [x, y, -5.98], { color: '#3d4a50', rough: .2, metal: .3 }, { cast: false });
      b.box([w - 1, 2.6, .05], [x, 1.6, -5.98], { color: '#4c5a60', rough: .1, metal: .3, opacity: .6 }, { cast: false });
      b.box([w, h - 1, 12], [x + s * 6, (h - 1) / 2, 26], { ...look, color: ['#d9d2c4', '#b47a5e', '#e8dcc6', '#a9b8bd', '#c9b48a'][i % 5] }, { cast: false });
      for (let y = 4.6; y < h - 2; y += 3.3) b.box([w - 2, 1.5, .05], [x + s * 6, y, 19.98], { color: '#3d4a50', rough: .2, metal: .3 }, { cast: false });
    }
  });
}
