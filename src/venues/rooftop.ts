/**
 * The city rooftop: the flat roof of an office tower, 70 m above the streets, built in code for Studio's `city-rooftop`.
 *
 * Plan (metres, Studio's frame; the roof is at y 0 and runs x -22…22, z -18…48 inside a parapet):
 * - North (z -18…-4): the stair and lift core with the roof door, the air-handling units and the radio mast.
 * - West: the staff terrace on timber decking (benches, planters, a parasol), the water tank on its stand and the solar array.
 * - East: the cooling tower, skylights over the atrium, satellite dishes and the window-cleaning gantry on its rail.
 * - The middle (x -4…4, z 8…46) is a clear run along concrete pavers for chases, crossed once at z 19 by a low duct to
 *   vault (Studio's rooftop chase vaults it).
 * - Around: the tower's own glass faces dropping to the street, a lower roof next door to the east, a taller glass tower
 *   to the west, and the city's towers and streets in every direction.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look, type Rect } from './kit';
import { GLASS } from './architecture';
import { bench, plant, parasol, outdoorTable } from './furniture';
import { sign } from './harbour';

/** Inside the parapet. */
export const ROOF: Rect = { minX: -21.6, maxX: 21.6, minZ: -17.6, maxZ: 47.6 };
/** Where the street is, below the roof. */
const STREET = -72;

const MEMBRANE: Look = { surface: 'concrete', color: '#a9a8a2', rough: .95 };
const GRAVEL: Look = { surface: 'gravel', color: '#b9b4aa', rough: 1 };
const PAVER: Look = { surface: 'paving', color: '#cfcbc2', rough: .9 };
const DECK: Look = { surface: 'deck', color: '#a7835c', rough: .8 };
const RENDER: Look = { surface: 'stucco', color: '#dcd8cf', rough: .9 };
const CONCRETE: Look = { surface: 'concrete', color: '#c4c1b9', rough: .9 };
const COPING: Look = { surface: 'brushed', color: '#9ea4a8', rough: .4, metal: .8 };
const STEEL: Look = { surface: 'brushed', color: '#b9bec2', rough: .35, metal: .85 };
const STEEL_DARK: Look = { surface: 'brushed', color: '#50575c', rough: .45, metal: .8 };
const GALV: Look = { surface: 'brushed', color: '#9aa1a3', rough: .5, metal: .7 };
const UNIT: Look = { color: '#d9dcd8', rough: .55, metal: .3 };
const GRILLE: Look = { color: '#2c3033', rough: .6, metal: .5 };
const YELLOW: Look = { color: '#e3b72f', rough: .6 };
const RED: Look = { color: '#c94f3b', rough: .6 };
const TIMBER: Look = { surface: 'deck', color: '#7b5f45', rough: .9 };
const FACADE_GLASS: Look = { color: '#5f7480', rough: .08, metal: .5, env: 1.6 };
const SPANDREL: Look = { color: '#c9ccc8', rough: .6, metal: .2 };

export function buildRooftop(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('city-rooftop');
  roof(b);
  core(b);
  plantDeck(b);
  terrace(b);
  waterTank(b);
  solar(b);
  eastSide(b);
  chaseDuct(b);
  details(b);
  tower(b);
  neighbours(b);
  city(b);
  b.regions.push({ id: 'roof-run', kind: 'walkway', bounds: [-1.6, -2, 1.6, 47], y: 0 }, { id: 'staff-terrace', kind: 'court', bounds: [-20.5, -2.5, -9.5, 8.5], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { ...ROOF };
  g.userData.performanceBounds = { ...ROOF };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

// ---- The roof itself ----

function roof(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOF, w = maxX - minX, d = maxZ - minZ, cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  // The waterproofed slab, gravel ballast over most of it, and concrete pavers for the walking routes.
  b.box([w, .1, d], [cx, -.05, cz], MEMBRANE, { cast: false });
  for (const [x0, x1, z0, z1] of [[minX + .6, -4.2, 9.5, maxZ - .6], [4.2, maxX - .6, 9.5, maxZ - .6]]) b.box([x1 - x0, .03, z1 - z0], [(x0 + x1) / 2, .005, (z0 + z1) / 2], GRAVEL, { cast: false });
  b.box([3.2, .04, maxZ - 1.5], [0, .01, (maxZ - 2 + .5) / 2], PAVER, { cast: false });
  b.box([w - 1.2, .04, 2.4], [cx, .01, -2.5], PAVER, { cast: false });
  for (let z = .5; z < maxZ - 1; z += .6) b.box([3.2, .002, .02], [0, .031, z], { color: '#a9a59c', rough: 1 }, { cast: false });
  // Drains and the falls painted on the membrane; yellow hazard lines along the plant deck.
  for (const [x, z] of [[-10, 20], [10, 20], [-10, 40], [10, 40]]) b.cylinder(.18, .18, .02, [x, .03, z], GRILLE, { seg: 12, cast: false });
  b.box([24, .004, .12], [9, .03, -3.75], YELLOW, { cast: false });
  // The parapet all round: rendered, capped in metal, with lightning-rod finials at its corners.
  const t = .35, h = 1.1;
  for (const [x, z, sx, sz] of [[cx, minZ - t / 2, w + 2 * t, t], [cx, maxZ + t / 2, w + 2 * t, t], [minX - t / 2, cz, t, d], [maxX + t / 2, cz, t, d]]) {
    b.box([sx, h, sz], [x, h / 2, z], RENDER);b.box([sx + .08, .06, sz + .08], [x, h + .03, z], COPING);
    b.solid(x, z, sx, sz, h, { id: 'parapet', kind: 'wall' });
  }
  for (const x of [minX - .17, maxX + .17]) for (const z of [minZ - .17, maxZ + .17]) b.cylinder(.012, .012, 1.4, [x, h + .7, z], COPING, { seg: 6 });
  // A guard rail inside the parapet where people work by the edge.
  for (const z of [minZ + .5]) { b.box([20, .05, .05], [9, 1.25, z], YELLOW);for (let x = -1; x <= 19; x += 2.5) b.box([.05, 1.25, .05], [x, .62, z], YELLOW); }
}

/** The stair and lift core: a rendered block with the roof door, a canopy, a wall light and the lift motor room above. */
function core(b: VenueBuilder) {
  b.section('core', 'static', () => {
    const x0 = -15, x1 = -3.5, z0 = -17.2, z1 = -7;
    b.box([x1 - x0, 4.2, z1 - z0], [(x0 + x1) / 2, 2.1, (z0 + z1) / 2], RENDER);
    b.box([x1 - x0 + .3, .25, z1 - z0 + .3], [(x0 + x1) / 2, 4.32, (z0 + z1) / 2], CONCRETE);
    // The lift motor room, higher, and its louvres.
    b.box([5, 2.2, 5], [-6.5, 5.5, -12], RENDER);b.box([5.3, .2, 5.3], [-6.5, 6.7, -12], CONCRETE);
    for (let y = 4.9; y < 6.2; y += .2) b.box([2.4, .04, .12], [-6.5, y, -9.44], GRILLE, { rx: .5 });
    // The door to the stairs: steel, in a frame, under a canopy, with a light and a sign.
    const dx = -9.5;
    b.box([1.3, 2.25, .06], [dx, 1.125, z1 + .02], { color: '#4f5b60', rough: .45, metal: .6 });
    b.box([1.5, .1, .1], [dx, 2.3, z1 + .04], STEEL_DARK);for (const s of [-1, 1]) b.box([.1, 2.3, .1], [dx + s * .7, 1.15, z1 + .04], STEEL_DARK);
    b.box([.05, .05, .2], [dx + .45, 1.05, z1 + .12], STEEL);
    b.box([2.4, .12, 1.3], [dx, 2.65, z1 + .62], STEEL_DARK);
    b.box([.3, .18, .14], [dx + 1.05, 2.4, z1 + .08], { color: '#fff4dc', emissive: '#ffe2a8', glow: 1.2 }, { cast: false });
    b.panel(1.6, .3, [dx, 2.95, z1 + .03], sign('ROOF ACCESS', '#2f4f5d'));
    b.panel(1.6, .3, [-5.2, 1.7, z1 + .03], sign('NO UNAUTHORISED ACCESS', '#a7473e'));
    // Steps up to a fixed ladder and the motor room's hatch.
    for (let y = .4; y < 4.2; y += .3) b.box([.5, .03, .03], [-3.3, y, -11], STEEL_DARK);for (const s of [-1, 1]) b.box([.04, 4.4, .04], [-3.3, 2.2, -11 + s * .25], STEEL_DARK);
    b.solid((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, 6.6, { id: 'core', kind: 'building' });
  });
  b.spot('roof-door', -9.5, -6, { yaw: 0 });
}

/** The air-handling units and their ducts, the radio mast and the cable tray, on the plant deck behind a yellow line. */
function plantDeck(b: VenueBuilder) {
  b.section('plant', 'static', () => {
    for (const [x, z] of [[4.5, -12.5], [11, -12.5], [17.5, -12.5]] as const) {
      // A packaged unit on a steel frame: fans on top behind round grilles, access panels down the sides.
      b.box([5.6, .3, 3.6], [x, .15, z], GALV);
      b.box([5.4, 2, 3.4], [x, 1.3, z], UNIT, { round: .04 });
      for (const dx of [-1.6, 0, 1.6]) { b.cylinder(.72, .72, .2, [x + dx, 2.4, z], GRILLE, { seg: 20 });b.cylinder(.06, .06, .24, [x + dx, 2.45, z], STEEL, { seg: 8 }); }
      for (const dx of [-2, -.7, .6, 1.9]) b.box([1.1, 1.6, .03], [x + dx + .1, 1.3, z + 1.71], { color: '#c9ccc8', rough: .5, metal: .3 }, { cast: false });
      for (const dx of [-2, -.7, .6, 1.9]) b.box([.04, .25, .05], [x + dx + .55, 1.3, z + 1.74], STEEL_DARK, { cast: false });
      b.solid(x, z, 5.6, 3.6, 2.5, { id: 'air-handler', kind: 'crate' });
    }
    // Supply ducts from the units into the core, on low stands.
    b.box([14, .9, .9], [8, 3.1, -15.6], GALV);for (const x of [2, 8, 14]) b.box([.1, 3.1, .1], [x, 1.55, -15.6], STEEL_DARK);
    b.box([1, .9, 4], [-3, 3.1, -14], GALV);
    // The radio mast in the north-east corner, braced, with antennas and a red aircraft light.
    const mx = 18.5, mz = -16.2;
    for (let y = 0; y < 14; y += 1.4) { b.box([.9, .05, .05], [mx, y + .7, mz - .45], STEEL);b.box([.9, .05, .05], [mx, y + .7, mz + .45], STEEL);b.box([.05, .05, .9], [mx - .45, y + .7, mz], STEEL);b.box([.05, .05, .9], [mx + .45, y + .7, mz], STEEL); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box([.07, 14, .07], [mx + sx * .45, 7, mz + sz * .45], STEEL);
    for (const [y, yaw] of [[10, 0], [11.5, 2.1], [12.6, 4.2]] as const) { const a = b.box([.3, 1.4, .12], [mx + Math.sin(yaw) * .7, y, mz + Math.cos(yaw) * .7], { color: '#eeeeea', rough: .5 });a.rotation.y = yaw; }
    b.cylinder(.03, .03, 3, [mx, 15.5, mz], STEEL, { seg: 6 });b.sphere(.12, [mx, 17.1, mz], { color: '#ff4a3a', emissive: '#ff3a2a', glow: 2 }, { cast: false });
    b.solid(mx, mz, 1, 1, 14, { id: 'mast', kind: 'wall' });
    // A cable tray on posts from the mast to the core.
    b.box([18, .08, .4], [9, .7, -17], STEEL_DARK);for (let x = 1; x <= 17; x += 4) b.box([.06, .7, .06], [x, .35, -17], STEEL_DARK);
  });
}

/** The staff terrace on the west side: decking, benches, tables under a parasol, planters with grasses. */
function terrace(b: VenueBuilder) {
  b.section('terrace', 'static', () => {
    b.box([11, .12, 11], [-15, .06, 3], DECK, { cast: false });
    for (let x = -20.4; x < -9.5; x += .16) b.box([.012, .002, 11], [x, .121, 3], { color: '#8a6a4c', rough: 1 }, { cast: false });
    // Planters edging the deck, with grasses and small trees.
    for (const [x, z, w, d] of [[-15, -2.2, 11, .8], [-9.8, 3.5, .8, 9]] as const) {
      b.box([w, .7, d], [x, .35, z], { surface: 'concrete', color: '#8f9294', rough: .85 });b.box([w - .1, .05, d - .1], [x, .69, z], { color: '#4b3a2c', rough: 1 });
      b.solid(x, z, w, d, .7, { id: 'planter' });
      const n = Math.max(w, d) / 1.1;for (let i = 0; i < n; i++) { const px = w > d ? x - w / 2 + .55 + i * 1.1 : x, pz = w > d ? z : z - d / 2 + .55 + i * 1.1;b.sphere(.38, [px, .95, pz], { surface: 'leaves', color: i % 2 ? '#8aa267' : '#6f8f55', rough: .9 }, { scale: [1, .8, 1] }); }
    }
    plant(b, -19.6, -1.4, 2.4, { color: '#5d6063', rough: .6 });plant(b, -10.4, 7.8, 2.2, { color: '#5d6063', rough: .6 });
    bench(b, -17, .2, 0);bench(b, -13, .2, 0);
    outdoorTable(b, -16.5, 4.6, 4);parasol(b, -16.5, 4.6, '#e9e3d4', 1.5);
    outdoorTable(b, -12.8, 5.4, 2);
    // A smokers' bin and a lamp on a short post.
    b.cylinder(.18, .2, .8, [-19.8, .4, 7.8], STEEL_DARK, { seg: 12 });
  });
  b.spot('terrace', -15, 2.5, { yaw: 0 });
}

/** The old water tank on its steel stand: timber staves, iron hoops, a conical roof and a ladder. */
function waterTank(b: VenueBuilder) {
  b.section('water-tank', 'static', () => {
    const x = -16, z = 15, top = 3.2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box([.18, top, .18], [x + sx * 1.6, top / 2, z + sz * 1.6], STEEL_DARK);
    for (const y of [1.1, 2.2]) { b.box([3.4, .08, .08], [x, y, z - 1.6], STEEL_DARK);b.box([3.4, .08, .08], [x, y, z + 1.6], STEEL_DARK);b.box([.08, .08, 3.4], [x - 1.6, y, z], STEEL_DARK);b.box([.08, .08, 3.4], [x + 1.6, y, z], STEEL_DARK); }
    b.box([3.8, .2, 3.8], [x, top + .1, z], STEEL_DARK);
    b.cylinder(1.9, 1.95, 3.6, [x, top + 2, z], TIMBER, { seg: 28 });
    for (const y of [.5, 1.3, 2.1, 2.9, 3.6]) b.cylinder(1.97, 1.97, .06, [x, top + .2 + y, z], STEEL_DARK, { seg: 28, open: true });
    const cap = new THREE.ConeGeometry(2.15, 1.3, 28);cap.translate(x, top + 4.45, z);b.mesh(cap, { surface: 'roof', color: '#6b5a4a', rough: .8 });
    b.cylinder(.12, .12, .3, [x, top + 5.2, z], STEEL_DARK, { seg: 8 });
    for (let y = .3; y < top + 3.8; y += .3) b.box([.45, .03, .03], [x + 2.05, y, z], STEEL_DARK);for (const s of [-1, 1]) b.box([.04, top + 4, .04], [x + 2.05, (top + 4) / 2, z + s * .22], STEEL_DARK);
    b.cylinder(.1, .1, top, [x + .8, top / 2, z + .8], GALV, { seg: 8 });
    b.solid(x, z, 4, 4, 9, { id: 'water-tank', kind: 'wall' });
  });
}

/** Rows of solar panels on tilted frames over the gravel. */
function solar(b: VenueBuilder) {
  b.section('solar', 'static', () => {
    const panel: Look = { color: '#1f2c3d', rough: .15, metal: .6, env: 1.5 };
    for (let z = 22; z <= 44; z += 3.2) {
      const g = new THREE.BoxGeometry(5.8, .04, 1.9);g.rotateX(-.45);g.translate(-17.6, .75, z);b.mesh(g, panel);
      for (let i = 1; i < 6; i++) b.box([.015, .01, 1.72], [-20.5 + i * .97, .77, z], { color: '#c7ccd0', rough: .5 }, { cast: false, rx: -.45 });
      for (const x of [-20, -15.2]) { b.box([.06, .5, .06], [x, .25, z + .7], GALV);b.box([.06, 1.05, .06], [x, .52, z - .7], GALV); }
      b.solid(-17.6, z, 5.8, 1.9, 1.15, { id: 'solar', kind: 'crate' });
    }
  });
}

/** The east side: the cooling tower, skylights over the atrium, the satellite dishes and the window-cleaning gantry. */
function eastSide(b: VenueBuilder) {
  b.section('cooling-tower', 'static', () => {
    const x = 17.5, z = 6, s = 4.8, h = 3.4;
    b.box([s + .3, .3, s + .3], [x, .15, z], GALV);
    b.box([s, h - .3, s], [x, .3 + (h - .3) / 2, z], { color: '#c3c8c4', rough: .55, metal: .3 });
    for (let y = .5; y < h - .4; y += .16) for (const k of [-1, 1]) { b.box([s * .9, .05, .06], [x, y, z + k * (s / 2 + .02)], GRILLE, { cast: false, rx: k * .5 });b.box([.06, .05, s * .9], [x + k * (s / 2 + .02), y, z], GRILLE, { cast: false, rz: k * .5 }); }
    b.lathe([[0, 0], [1.9, 0], [1.6, .9], [0, .9]], [x, h, z], { color: '#b9bfbc', rough: .5, metal: .4 }, 28);
    b.cylinder(1.5, 1.5, .1, [x, h + .9, z], GRILLE, { seg: 24 });
    b.solid(x, z, s + .3, s + .3, h + .9, { id: 'cooling-tower', kind: 'crate' });
    // Its pipework to the plant deck.
    b.box([.3, .3, 8], [15.2, .5, 1], STEEL_DARK);b.box([.3, .3, 8], [15.7, .5, 1], { color: '#3d6b8f', rough: .5, metal: .4 });
  });
  b.section('skylights', 'static', () => {
    // Glazed ridges over the atrium below: aluminium frames and glass you can see the floor through.
    for (const [x, z] of [[7.5, 27], [7.5, 36]] as const) {
      b.box([3.6, .5, 6], [x, .25, z], CONCRETE);
      for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(1.9, .03, 5.8);g.rotateZ(s * -.6);g.translate(x + s * .78, 1.05, z);b.mesh(g, { ...GLASS, opacity: .45 }); }
      b.box([.08, .08, 6], [x, 1.6, z], STEEL);for (let dz = -2.9; dz <= 2.9; dz += .97) for (const s of [-1, 1]) b.box([1.9, .05, .05], [x + s * .78, 1.05, z + dz], STEEL, { rz: s * -.6 });
      b.solid(x, z, 3.6, 6, 1.65, { id: 'skylight', kind: 'crate' });
    }
  });
  b.section('dishes', 'static', () => {
    for (const [x, z, r] of [[17.8, 31, 1.2], [18.5, 40.5, .9]] as const) {
      b.box([1.4, .3, 1.4], [x, .15, z], CONCRETE);b.cylinder(.08, .08, 1.4, [x, .9, z], STEEL, { seg: 8 });
      const g = new THREE.SphereGeometry(r, 20, 8, 0, Math.PI * 2, 0, .55);g.rotateX(Math.PI / 2 + .7);g.rotateY(-2.4);g.translate(x, 1.7, z);b.mesh(g, { color: '#e9e9e4', rough: .4, side: 'double' });
      b.solid(x, z, 1.6, 1.6, 2.5, { id: 'dish', kind: 'wall' });
    }
  });
  b.section('gantry', 'static', () => {
    // The window-cleaning gantry on its rail by the east parapet, its jib out over the edge.
    for (const x of [20.3, 21.1]) b.box([.12, .12, 50], [x, .3, 20], STEEL_DARK);
    for (let z = -4; z <= 44; z += 4) b.box([1.2, .25, .3], [20.7, .12, z], CONCRETE);
    const z = 22;
    b.box([2, 1.6, 3], [20.7, 1.2, z], { color: '#e1e3df', rough: .5, metal: .3 });b.box([.9, 1.7, .9], [20.7, 2.85, z], { color: '#e1e3df', rough: .5, metal: .3 });
    b.box([3.2, .4, .4], [21.3, 3.9, z], YELLOW);for (const dz of [-1.2, 1.2]) b.box([.03, 7.4, .03], [22.6, .2, z + dz], STEEL);
    // The cradle, hanging a few floors down the tower's face.
    b.box([.8, 1, 3], [22.6, -3.9, z], { color: '#d8d8d2', rough: .5, metal: .4 });b.box([.82, .06, 3.02], [22.6, -3.35, z], YELLOW);
    b.box([2.2, .12, .12], [21.6, 3.9, z], YELLOW);b.box([.12, .12, .12], [22.6, 3.9, z], STEEL_DARK);
    for (const dz of [-1.1, 1.1]) b.cylinder(.22, .22, .2, [20.7, .32, z + dz], GRILLE, { rz: Math.PI / 2, seg: 14 });
    b.solid(20.6, z, 1.9, 3, 3.7, { id: 'gantry', kind: 'crate' });
  });
}

/** The low duct across the run, at a height to vault (Studio's rooftop chase vaults it at z 18…20). */
function chaseDuct(b: VenueBuilder) {
  b.section('chase-duct', 'static', () => {
    const z = 19, x0 = -5.5, x1 = 7.4, top = .85;
    b.box([x1 - x0, .55, .7], [(x0 + x1) / 2, top - .275, z], GALV, { round: .03 });
    for (let x = x0 + .6; x < x1; x += 1.5) b.box([.04, .57, .72], [x, top - .275, z], STEEL, { cast: false });
    for (let x = x0 + .5; x < x1; x += 2) b.box([.7, .3, .85], [x, .15, z], STEEL_DARK);
    // Its riser down into the roof by the skylights, and a stencil on its side.
    b.box([.9, 1.6, .9], [x1 + .3, .8, z], GALV);b.box([1.2, .15, 1.2], [x1 + .3, 1.65, z], STEEL);
    b.box([.6, .12, .01], [0, top - .25, z + .36], { color: '#2f4f5d', rough: .7 }, { cast: false });
    b.solid((x0 + x1) / 2 + .2, z, x1 - x0 + .6, .9, top, { id: 'duct', kind: 'crate' });
  });
}

/** Vent stacks, a roof hatch, the fire hose cabinet and lights on posts. */
function details(b: VenueBuilder) {
  b.section('roof-details', 'static', () => {
    for (const [x, z, h] of [[-7, 30, 1.6], [-7.6, 38, 1.2], [5.5, 43.5, 1.4], [9.5, 3.5, 1.8], [-6, 12, 1]] as const) {
      b.cylinder(.16, .16, h, [x, h / 2, z], GALV, { seg: 12 });const cap = new THREE.ConeGeometry(.32, .3, 12);cap.translate(x, h + .2, z);b.mesh(cap, GALV);
      b.solid(x, z, .4, .4, h, { id: 'vent', kind: 'wall' });
    }
    // A mushroom extract fan and the roof hatch.
    b.lathe([[0, 0], [.45, 0], [.45, .5], [.75, .6], [.7, .8], [0, .95]], [-6.8, 0, 22], { color: '#c8ccc8', rough: .5, metal: .5 }, 18);b.solid(-6.8, 22, 1.5, 1.5, .95, { id: 'fan', kind: 'wall' });
    b.box([1.4, .5, 1.4], [-5.5, .25, 44.5], CONCRETE);b.box([1.3, .08, 1.3], [-5.5, .54, 44.5], { color: '#6c7377', rough: .5, metal: .5 });b.solid(-5.5, 44.5, 1.4, 1.4, .6, { id: 'hatch' });
    // A fire hose cabinet and an emergency light on the core.
    b.box([.8, 1, .3], [-14, .9, -6.85], RED);b.box([.6, .7, .02], [-14, .95, -6.69], { ...GLASS, opacity: .5 });
    // Low bollard lights along the run.
    for (let z = 2; z < 46; z += 8) for (const s of [-1, 1]) { b.cylinder(.07, .08, .5, [s * 2, .25, z], STEEL_DARK, { seg: 10 });b.cylinder(.075, .075, .08, [s * 2, .45, z], { color: '#fff4dc', emissive: '#ffd99a', glow: 1.5 }, { seg: 10, cast: false }); }
  });
}

// ---- The tower below and the city around ----

/** The tower's own faces, dropping from the parapet to the street: glass bands between spandrels, a crown band at the top. */
function tower(b: VenueBuilder) {
  b.section('tower', 'static', () => {
    const { minX, maxX, minZ, maxZ } = ROOF, x0 = minX - .4, x1 = maxX + .4, z0 = minZ - .4, z1 = maxZ + .4, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const depth = -STREET;
    b.box([w - .2, depth, d - .2], [cx, STREET / 2 - .2, cz], { color: '#8f979b', rough: .6 }, { cast: false });
    for (let y = -2.2; y > STREET + 2; y -= 3.6) {
      for (const [x, z, sx, sz] of [[cx, z0, w, .06], [cx, z1, w, .06], [x0, cz, .06, d], [x1, cz, .06, d]] as const) {
        b.box([sx, 2.5, sz], [x, y, z], FACADE_GLASS, { cast: false });b.box([sx + .02, 1.1, sz + .02], [x, y - 1.8, z], SPANDREL, { cast: false });
      }
    }
    b.box([w + .1, 1.4, d + .1], [cx, -.84, cz], { color: '#c9ccc8', rough: .5, metal: .3 }, { cast: false });
  });
}

/** Close neighbours: a lower roof next door to the east with its own plant, a taller glass tower to the west. */
function neighbours(b: VenueBuilder) {
  b.section('neighbours', 'static', () => {
    // East, 8 m below across a light well: a brick building's roof with a water tank and a stair hut.
    const ey = -8;
    b.box([26, -STREET + ey, 50], [38, (STREET + ey) / 2, 14], { surface: 'brick', color: '#a8705a', rough: .9 }, { cast: false });
    b.box([26, .1, 50], [38, ey, 14], { surface: 'gravel', color: '#a49f96', rough: 1 }, { cast: false });
    for (const [x, z, sx, sz] of [[38, -11, 26.6, .3], [38, 39, 26.6, .3], [25.2, 14, .3, 50], [50.8, 14, .3, 50]] as const) b.box([sx, .9, sz], [x, ey + .45, z], { surface: 'brick', color: '#94604c', rough: .9 }, { cast: false });
    b.box([5, 3, 4], [42, ey + 1.5, 2], { surface: 'brick', color: '#94604c', rough: .9 }, { cast: false });b.box([5.4, .2, 4.4], [42, ey + 3.1, 2], CONCRETE, { cast: false });
    b.cylinder(1.6, 1.6, 3, [34, ey + 4.5, 28], TIMBER, { seg: 20, cast: false });for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box([.15, 3, .15], [34 + sx * 1.2, ey + 1.5, 28 + sz * 1.2], STEEL_DARK, { cast: false });
    const cap = new THREE.ConeGeometry(1.8, 1, 20);cap.translate(34, ey + 6.5, 28);b.mesh(cap, { surface: 'roof', color: '#6b5a4a', rough: .8 }, { cast: false });
    for (let y = ey - 3; y > STREET + 3; y -= 3.4) for (let z = -8; z < 38; z += 3.2) b.box([.05, 1.6, 1.4], [24.97, y, z], { color: '#3c4a50', rough: .2, metal: .4 }, { cast: false });
    // West, across the street: a glass tower rising 30 m above the roof, its faces banded.
    const wx = -52, wz = 12, ww = 30, wd = 34, top = 30;
    b.box([ww, top - STREET, wd], [wx, (top + STREET) / 2, wz], { color: '#57707d', rough: .08, metal: .55, env: 1.8 }, { cast: false });
    for (let y = top - 2; y > STREET; y -= 3.6) b.box([ww + .1, .5, wd + .1], [wx, y, wz], { color: '#b8c0c2', rough: .5, metal: .3 }, { cast: false });
    for (let x = wx - ww / 2 + 1.5; x < wx + ww / 2; x += 1.5) b.box([.06, top - STREET, .06], [x, (top + STREET) / 2, wz + wd / 2 + .04], { color: '#9ba5a8', rough: .4, metal: .6 }, { cast: false });
    for (let z = wz - wd / 2 + 1.5; z < wz + wd / 2; z += 1.5) b.box([.06, top - STREET, .06], [wx + ww / 2 + .04, (top + STREET) / 2, z], { color: '#9ba5a8', rough: .4, metal: .6 }, { cast: false });
  });
}

/** The city: streets 72 m down, and towers on every side at many heights, lit windows beginning to show at dusk. */
function city(b: VenueBuilder) {
  b.section('city', 'static', () => {
    b.box([1200, .1, 1200], [0, STREET, 0], { surface: 'asphalt', color: '#6d6f70', rough: .95 }, { cast: false });
    for (const x of [-30, 60, -130, 150]) b.box([14, .12, 1200], [x, STREET + .02, 0], { color: '#55585a', rough: .95 }, { cast: false });
    const palette = ['#a7adb0', '#c9c2b4', '#8f9ca3', '#b9a690', '#d6d2c8', '#7f8c94', '#b48a70'];
    let i = 0;
    for (let gx = -7; gx <= 7; gx++) for (let gz = -7; gz <= 7; gz++) {
      const x = gx * 48 + ((gx * 7 + gz * 3) % 5) * 2, z = gz * 46 + ((gx * 3 + gz * 5) % 4) * 3;
      if (Math.abs(x) < 95 && Math.abs(z - 14) < 85) continue;
      // Most of the city sits below the roof; one block in five rises above it.
      const k = Math.abs((Math.sin(gx * 12.9 + gz * 78.2) * 43758.5) % 1), tall = (gx * 5 + gz * 3 + 40) % 5 === 0;
      const h = -STREET + (tall ? 8 + k * 50 : -50 + k * 44), w = 18 + (i % 3) * 6, d = 18 + ((i + 1) % 3) * 6, look: Look = { color: palette[i % palette.length], rough: .75 };
      if (h < 10) { i++;continue; }
      b.box([w, h, d], [x, STREET + h / 2, z], look, { cast: false });
      const glass: Look = i % 3 === 0 ? { color: '#6f8591', rough: .12, metal: .45, env: 1.4 } : { color: '#55626a', rough: .3, metal: .3, emissive: i % 4 === 1 ? '#ffd8a0' : undefined, glow: i % 4 === 1 ? .2 : undefined };
      for (let y = STREET + 5; y < STREET + h - 2; y += 3.6) b.box([w + .06, 1.1, d + .06], [x, y, z], glass, { cast: false });
      if (i % 3 === 0) b.box([w * .5, 4, d * .5], [x, STREET + h + 2, z], look, { cast: false });
      i++;
    }
  });
}
