/**
 * The warehouse: a steel-framed distribution shed, built in code for Studio's `warehouse` set.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside walls x -15…15, z -18…12):
 * - The middle (x -6…6, z -8…8) is a clear marked floor where the action plays (the Warehouse comedy's agents come in
 *   at z 5 and face the thugs at z -5), with crate stacks at its corners for cover.
 * - West and east: aisles of pallet racking, three levels high, loaded with boxes and wrapped pallets.
 * - North wall (z -18): the loading docks: three roller shutters, one open onto a lorry backed up to the dock.
 * - South-east corner: the two-storey office, the mezzanine over it with a glazed front, and its stair.
 * - South wall (z 12): the personnel door and a roller door to the yard.
 * Walls and the roof are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look, type Rect } from './kit';
import { GLASS } from './architecture';
import { desk, monitor, officeChair } from './furniture';
import { sign } from './harbour';

export const WAREHOUSE: Rect = { minX: -15, maxX: 15, minZ: -18, maxZ: 12 };
const EAVES = 8, RIDGE = 10.5;

const FLOOR: Look = { surface: 'concrete', color: '#b3b2ab', rough: .55 };
const PLINTH: Look = { surface: 'concrete', color: '#a9a69d', rough: .9 };
const CLADDING: Look = { surface: 'brushed', color: '#c4c9c6', rough: .5, metal: .4 };
const CLADDING_OUT: Look = { surface: 'brushed', color: '#8f9a9c', rough: .5, metal: .4 };
const STEEL: Look = { surface: 'brushed', color: '#3f6a8a', rough: .45, metal: .6 };
const STEEL_DARK: Look = { surface: 'brushed', color: '#4b5257', rough: .45, metal: .8 };
const GALV: Look = { surface: 'brushed', color: '#a7aeb1', rough: .45, metal: .75 };
const RACK_UP: Look = { color: '#2f5d8a', rough: .5, metal: .4 };
const RACK_BEAM: Look = { color: '#e07a2c', rough: .5, metal: .3 };
const PALLET: Look = { surface: 'deck', color: '#b89a6e', rough: .9 };
const CARTON: Look = { color: '#c8a678', rough: .9 };
const CARTON_DARK: Look = { color: '#a88458', rough: .9 };
const WRAP: Look = { color: '#d9dde0', rough: .2, opacity: .85, metal: .1 };
const CRATE: Look = { surface: 'deck', color: '#a7865c', rough: .85 };
const YELLOW: Look = { color: '#e3b72f', rough: .6 };
const YELLOW_DARK: Look = { color: '#d9a92a', rough: .55, metal: .2 };
const SHUTTER: Look = { surface: 'brushed', color: '#9aa2a4', rough: .5, metal: .5 };
const OFFICE: Look = { surface: 'plaster', color: '#e9e6dd', rough: .9 };

export function buildWarehouse(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('warehouse');
  floor(b);
  shell(b);
  roof(b);
  racking(b);
  docks(b);
  office(b);
  floorKit(b);
  outside(b);
  b.regions.push({ id: 'warehouse-floor', kind: 'court', bounds: [-6, -8, 6, 8], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: WAREHOUSE.minX + .4, maxX: WAREHOUSE.maxX - .4, minZ: WAREHOUSE.minZ + .4, maxZ: WAREHOUSE.maxZ - .4 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

// ---- The floor ----

function floor(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = WAREHOUSE;
  b.box([maxX - minX, .1, maxZ - minZ], [0, -.05, (minZ + maxZ) / 2], FLOOR, { cast: false });
  // Saw cuts in the slab every 6 m.
  for (let x = minX + 6; x < maxX; x += 6) b.box([.02, .002, maxZ - minZ], [x, .001, (minZ + maxZ) / 2], { color: '#8d8c86', rough: 1 }, { cast: false });
  for (let z = minZ + 6; z < maxZ; z += 6) b.box([maxX - minX, .002, .02], [0, .001, z], { color: '#8d8c86', rough: 1 }, { cast: false });
  // Yellow lines: the pedestrian walkway round the middle, the racking aisles, the dock apron hatched.
  const ring = (x0: number, z0: number, x1: number, z1: number, look: Look) => {
    b.box([x1 - x0, .004, .12], [(x0 + x1) / 2, .004, z0], look, { cast: false });b.box([x1 - x0, .004, .12], [(x0 + x1) / 2, .004, z1], look, { cast: false });
    b.box([.12, .004, z1 - z0], [x0, .004, (z0 + z1) / 2], look, { cast: false });b.box([.12, .004, z1 - z0], [x1, .004, (z0 + z1) / 2], look, { cast: false });
  };
  ring(-6, -8, 6, 8, YELLOW);ring(-6.4, -8.4, 6.4, 8.4, YELLOW);
  for (const x of [-7.4, 7.4]) b.box([.12, .004, 24], [x, .004, -4], YELLOW, { cast: false });
  for (let x = -12; x <= 12; x += 1.2) b.box([.14, .004, 2.6], [x, .004, -16], YELLOW, { cast: false, ry: .6 });
}

/** The walls: a concrete plinth, profiled cladding above it on a steel frame, windows high on the long sides. */
function shell(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = WAREHOUSE, w = maxX - minX, d = maxZ - minZ, cz = (minZ + maxZ) / 2;
  const side = (name: string, along: 'x' | 'z', at: number, from: number, to: number, out: number, gaps: [number, number][]) => b.section(name, 'wall', () => {
    // Solid stretches between the gaps (doors), each a plinth, cladding with ribs, and the outer skin.
    const spans: [number, number][] = [];let s = from;for (const [g0, g1] of [...gaps].sort((a, c) => a[0] - c[0])) { if (g0 > s) spans.push([s, g0]);s = g1; }if (s < to) spans.push([s, to]);
    for (const [a, c] of spans) {
      const len = c - a, mid = (a + c) / 2, pos = (y: number, off = 0) => along === 'x' ? [mid, y, at + off] : [at + off, y, mid], size = (h: number, t: number) => along === 'x' ? [len, h, t] : [t, h, len];
      b.box(size(1.2, .3), pos(.6), PLINTH);b.box(size(EAVES - 1.2, .06), pos(1.2 + (EAVES - 1.2) / 2, -out * .05), CLADDING);
      b.box(size(EAVES - 1.2, .06), pos(1.2 + (EAVES - 1.2) / 2, out * .12), CLADDING_OUT, { cast: false });
      for (let r = a + .25; r < c; r += .5) b.box(along === 'x' ? [.05, EAVES - 1.3, .05] : [.05, EAVES - 1.3, .05], along === 'x' ? [r, 1.2 + (EAVES - 1.2) / 2, at - out * .1] : [at - out * .1, 1.2 + (EAVES - 1.2) / 2, r], { color: '#b9beba', rough: .5, metal: .4 }, { cast: false });
      if (along === 'x') b.solid(mid, at, len, .4, EAVES); else b.solid(at, mid, .4, len, EAVES);
    }
    // Over the gaps, the wall runs on above the door heads.
    for (const [g0, g1] of gaps) { const len = g1 - g0, mid = (g0 + g1) / 2, y0 = 4.6;b.box(along === 'x' ? [len, EAVES - y0, .3] : [.3, EAVES - y0, len], along === 'x' ? [mid, (EAVES + y0) / 2, at] : [at, (EAVES + y0) / 2, mid], CLADDING); }
    // A band of windows high up on the long sides.
    if (along === 'z') for (let z = from + 2; z < to - 1; z += 4) b.box([.08, 1, 3], [at, 6.4, z], { ...GLASS, opacity: .55, color: '#cfe0e6', emissive: '#eef6f8', glow: .3 }, { cast: false });
  });
  side('wall-north', 'x', minZ, minX, maxX, -1, [[-11, -7], [-2, 2], [7, 11]]);
  side('wall-south', 'x', maxZ, minX, maxX, 1, [[-3, 1], [-8.5, -7.3]]);
  // The south wall's roller door (shut) and the personnel door beside it.
  b.section('south-doors', 'wall', () => {
    b.box([4, 4.6, .08], [-1, 2.3, maxZ + .05], SHUTTER);for (let y = .2; y < 4.6; y += .18) b.box([4, .02, .02], [-1, y, maxZ - .01], { color: '#7f8789', rough: .5, metal: .5 }, { cast: false });
    for (const s of [-1, 1]) b.box([.16, 4.6, .2], [-1 + s * 2.08, 2.3, maxZ - .05], YELLOW_DARK);
    b.box([1.1, 2.15, .06], [-7.9, 1.075, maxZ], { color: '#3f6a8a', rough: .45, metal: .4 });b.box([.04, .04, .16], [-7.5, 1.05, maxZ - .08], GALV);
    b.box([1.2, 2.5, .3], [-7.9, 3.55, maxZ], CLADDING);
    b.panel(1, .26, [-7.9, 2.35, maxZ - .1], sign('FIRE EXIT', '#2f8a4f'), Math.PI);
    b.solid(-1, maxZ, 4, .3, 4.6);b.solid(-7.9, maxZ, 1.2, .3, 2.2);
  });
  side('wall-west', 'z', minX, minZ, maxZ, -1, []);
  side('wall-east', 'z', maxX, minZ, maxZ, 1, []);
  // The steel frame: columns down both long walls and on the gables, every 6 m.
  b.section('frame', 'static', () => {
    for (let z = minZ; z <= maxZ + .01; z += 6) for (const x of [minX + .35, maxX - .35]) { b.box([.3, EAVES, .2], [x, EAVES / 2, z], STEEL);b.box([.04, EAVES, .4], [x, EAVES / 2, z], STEEL); }
    for (const x of [-9, -3, 3, 9]) for (const z of [minZ + .35, maxZ - .35]) b.box([.2, EAVES + (RIDGE - EAVES) * (1 - Math.abs(x) / 15), .3], [x, (EAVES + (RIDGE - EAVES) * (1 - Math.abs(x) / 15)) / 2, z], STEEL);
    // Safety signs and kit on the columns.
    b.panel(1.2, .36, [minX + .52, 2.2, -6], sign('HI-VIS IN THIS AREA', '#2f6a4f'), Math.PI / 2);
    b.panel(1.2, .36, [maxX - .52, 2.2, -12], sign('FORKLIFT ROUTE', '#c94f3b'), -Math.PI / 2);
    for (const [x, z, yaw] of [[minX + .55, 0, Math.PI / 2], [maxX - .55, -6, -Math.PI / 2]] as const) {
      b.cylinder(.1, .1, .55, [x, .7, z], { color: '#c42e2a', rough: .4 }, { seg: 12 });b.panel(.3, .3, [x - Math.sin(yaw) * .02, 1.3, z], sign('FIRE', '#c42e2a'), yaw);
    }
    void w;void d;void cz;
  });
}

/** The roof: two slopes from the eaves to the ridge with rooflight strips, rafters, purlins and high-bay lights. */
function roof(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = WAREHOUSE, d = maxZ - minZ, cz = (minZ + maxZ) / 2, half = (maxX - minX) / 2, slope = Math.atan2(RIDGE - EAVES, half), run = Math.hypot(half, RIDGE - EAVES);
  b.section('roof', 'roof', () => {
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(run + .3, .12, d + .4);g.rotateZ(-s * slope);g.translate(s * half / 2, (EAVES + RIDGE) / 2 + .1, cz);b.mesh(g, { surface: 'brushed', color: '#9aa1a3', rough: .55, metal: .4 });
      // Translucent rooflights let daylight in along each slope.
      for (let z = minZ + 3; z < maxZ - 1; z += 6) { const l = new THREE.BoxGeometry(2.4, .02, 2.6);l.rotateZ(-s * slope);l.translate(s * half * .45, EAVES + (RIDGE - EAVES) * .55 + .02, z);b.mesh(l, { color: '#eef4f2', emissive: '#f4f8f2', glow: .8, opacity: .9 }, { cast: false }); }
    }
    // Gable ends above the eaves.
    for (const z of [minZ, maxZ]) { const shape = new THREE.Shape([new THREE.Vector2(minX, EAVES), new THREE.Vector2(maxX, EAVES), new THREE.Vector2(0, RIDGE)]);const g = new THREE.ShapeGeometry(shape);g.translate(0, 0, z);b.mesh(g, { ...CLADDING, side: 'double' }); }
    // Portal rafters every 6 m, purlins along the slopes, and the lights hanging from them.
    for (let z = minZ; z <= maxZ + .01; z += 6) for (const s of [-1, 1]) { const r = new THREE.BoxGeometry(run, .45, .18);r.rotateZ(-s * slope);r.translate(s * half / 2, (EAVES + RIDGE) / 2 - .3, z);b.mesh(r, STEEL); }
    for (let k = 1; k < 6; k++) for (const s of [-1, 1]) { const x = s * half * k / 6, y = RIDGE - (RIDGE - EAVES) * k / 6 - .25;b.box([.1, .18, d], [x, y, cz], GALV, { cast: false }); }
    for (let z = minZ + 3; z < maxZ; z += 6) for (const x of [-9, -3, 3, 9]) {
      const y = 6.6;b.box([.02, RIDGE - y - .6 - Math.abs(x) / 15 * (RIDGE - EAVES), .02], [x, y + (RIDGE - y - .6 - Math.abs(x) / 15 * (RIDGE - EAVES)) / 2, z], STEEL_DARK, { cast: false });
      b.lathe([[0, 0], [.45, 0], [.3, .35], [.1, .4], [0, .4]], [x, y - .4, z], { color: '#6f777b', rough: .4, metal: .6 }, 14, { cast: false });
      b.cylinder(.42, .42, .02, [x, y - .41, z], { color: '#fffaf0', emissive: '#fff6e0', glow: 1.6 }, { seg: 14, cast: false });
    }
  });
}

/** Pallet racking down both sides: blue uprights, orange beams, three levels of loads. */
function racking(b: VenueBuilder) {
  b.section('racking', 'static', () => {
    const loads = [CARTON, CARTON_DARK, WRAP];
    for (const cx of [-11.6, -8.9, 8.9, 11.6]) {
      const z0 = -13, z1 = cx < 0 ? 6.6 : 1, levels = [0, 1.9, 3.8, 5.7], depth = 1.1;
      for (let z = z0; z <= z1 + .01; z += 2.8) for (const dx of [-depth / 2, depth / 2]) b.box([.08, 6.6, .08], [cx + dx, 3.3, z], RACK_UP);
      for (let z = z0; z <= z1 + .01; z += 2.8) for (let y = .4; y < 6.4; y += 1.2) b.box([depth, .04, .04], [cx, y, z], RACK_UP, { cast: false });
      for (const y of levels.slice(1)) for (const dx of [-depth / 2, depth / 2]) b.box([.06, .12, z1 - z0], [cx + dx, y, (z0 + z1) / 2], RACK_BEAM);
      // A load in most bays: a pallet with cartons or a wrapped stack.
      let n = 0;
      for (const y of levels) for (let z = z0 + 1.4; z < z1; z += 2.8) {
        if ((n++ * 7 + Math.round(cx)) % 5 === 0) continue;
        const base = y + (y ? .06 : 0);b.box([1, .14, 1.2], [cx, base + .07, z - .55], PALLET);b.box([1, .14, 1.2], [cx, base + .07, z + .55], PALLET);
        const h = .8 + (n % 3) * .3;
        for (const dz of [-.55, .55]) b.box([.95, h, 1.15], [cx, base + .14 + h / 2, z + dz], loads[(n + (dz > 0 ? 1 : 0)) % 3], { round: .02 });
      }
      b.solid(cx, (z0 + z1) / 2, depth + .2, z1 - z0 + .2, 6.6, { id: 'racking', kind: 'wall' });
      // Bay labels on the beam ends.
      b.panel(.6, .2, [cx, 1.65, z1 + .05], sign(`AISLE ${cx < 0 ? (cx < -10 ? 'A' : 'B') : (cx < 10 ? 'C' : 'D')}`, '#2f5d8a'), 0);
    }
  });
}

/** The loading docks in the north wall: roller shutters, dock levellers, bumpers and traffic lights; dock 2 is open. */
function docks(b: VenueBuilder) {
  const z = WAREHOUSE.minZ;
  b.section('docks', 'static', () => {
    for (const [x, open] of [[-9, false], [0, true], [9, false]] as const) {
      const w = 4, h = 4.6, top = open ? 4.2 : 0;
      if (!open) { b.box([w, h, .08], [x, h / 2, z - .05], SHUTTER);for (let y = .2; y < h; y += .18) b.box([w, .02, .02], [x, y, z + .01], { color: '#7f8789', rough: .5, metal: .5 }, { cast: false });b.solid(x, z, w, .3, h, { id: 'shutter' }); }
      else { b.box([w, .5, .3], [x, top + .25, z - .05], SHUTTER);b.box([w + .2, .25, .25], [x, h - .1, z + .1], SHUTTER); }
      for (const s of [-1, 1]) { b.box([.16, h, .2], [x + s * (w / 2 + .08), h / 2, z + .05], YELLOW_DARK);for (let y = .2; y < 1.4; y += .3) b.box([.17, .12, .21], [x + s * (w / 2 + .08), y, z + .05], { color: '#2b2d2e', rough: .6 }, { cast: false }); }
      // The dock leveller plate, bumpers and the red/green light beside the door.
      b.box([2.2, .04, 2], [x, .02, z + 1], { color: '#5d6468', rough: .6, metal: .6 }, { cast: false });
      for (const s of [-1, 1]) b.box([.35, .5, .25], [x + s * 1.3, .45, z + .2], { color: '#1f2122', rough: .9 });
      b.box([.25, .6, .15], [x + 2.6, 2.4, z + .25], { color: '#2b2d2e', rough: .6 });b.sphere(.08, [x + 2.6, 2.55, z + .33], open ? { color: '#4cd06a', emissive: '#3ac05a', glow: 1.5 } : { color: '#d44a3a', emissive: '#d03a2a', glow: 1.5 }, { cast: false });
    }
  });
}

/** The two-storey office in the south-east corner: a glazed ground floor, the mezzanine office above it, its stair. */
function office(b: VenueBuilder) {
  b.section('office', 'static', () => {
    const x0 = 5.5, x1 = 14.6, z0 = 6, z1 = 11.6, top = 3.2;
    // Ground floor: block walls with windows onto the floor, a door.
    b.box([x1 - x0, top, .2], [(x0 + x1) / 2, top / 2, z0], OFFICE);
    for (const x of [7.5, 11.5]) b.box([2.6, 1.2, .22], [x, 1.6, z0], { ...GLASS, opacity: .4 });
    b.box([.2, top, z1 - z0], [x0, top / 2, (z0 + z1) / 2], OFFICE);b.box([.22, 2.1, .95], [x0, 1.05, 8.2], { color: '#5e6b70', rough: .5 });
    b.panel(1.4, .3, [9.5, 2.75, z0 - .12], sign('GOODS IN · OFFICE', '#2f5d8a'), Math.PI);
    b.solid((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, top, { id: 'office', kind: 'building' });
    // The mezzanine floor over it, with a glass balustrade and the upper office's glazed front.
    b.box([x1 - x0 + .2, .25, z1 - z0 + 1.5], [(x0 + x1) / 2, top + .12, (z0 + z1) / 2 - .75], { surface: 'concrete', color: '#9fa29d', rough: .8 });
    b.box([x1 - x0, .06, .06], [(x0 + x1) / 2, top + 1.25, z0 - 1.45], YELLOW);for (let x = x0; x <= x1; x += 1.5) b.box([.05, 1.1, .05], [x, top + .7, z0 - 1.45], YELLOW);
    b.box([x1 - x0 - 2, 2.6, .08], [(x0 + x1) / 2 + 1, top + 1.55, z0 + .2], { ...GLASS, opacity: .35 });
    for (let x = x0 + 2; x <= x1; x += 1.8) b.box([.06, 2.6, .1], [x, top + 1.55, z0 + .2], STEEL_DARK, { cast: false });
    b.box([x1 - x0, .2, z1 - z0], [(x0 + x1) / 2, top + 2.95, (z0 + z1) / 2], OFFICE);
    // A desk with a screen behind the glass, the shift board, a chair.
    desk(b, 10.5, 8.2, Math.PI, { w: 1.6 });officeChair(b, 10.5, 7.2, Math.PI);
    void monitor;
    // The stair up: a steel straight flight with handrails, against the office's west wall.
    const steps = 16, rise = top / steps, tread = .28;
    for (let i = 0; i < steps; i++) b.box([1.1, .05, tread], [x0 - .7, rise * (i + 1), z1 - .3 - i * tread], { color: '#6f777b', rough: .5, metal: .6 });
    for (const dx of [-.55, .55]) { const g = new THREE.BoxGeometry(.05, .05, steps * tread + .4);g.rotateX(Math.atan2(top, steps * tread));g.translate(x0 - .7 + dx, top / 2 + 1, z1 - .3 - steps * tread / 2);b.mesh(g, YELLOW); }
    for (const dx of [-.58, .58]) { const g = new THREE.BoxGeometry(.06, .3, Math.hypot(top, steps * tread));g.rotateX(Math.atan2(top, steps * tread));g.translate(x0 - .7 + dx, top / 2, z1 - .3 - steps * tread / 2 + .14);b.mesh(g, STEEL_DARK); }
    for (const dx of [-.55, .55]) { const g = new THREE.BoxGeometry(.05, top, .05);g.translate(x0 - .7 + dx, top / 2, z1 - .3 - steps * tread / 2);b.mesh(g, STEEL_DARK); }
    b.solid(x0 - .7, z1 - .3 - steps * tread / 2, 1.2, steps * tread, top, { id: 'stair', kind: 'wall' });
  });
}

/** On the floor: crate stacks for cover round the middle, the forklift, a pallet truck, drums, empty pallets, a bin. */
function floorKit(b: VenueBuilder) {
  b.section('floor-kit', 'static', () => {
    // Crate stacks at the corners of the clear floor (beside the agents at z 4, behind the thugs at z -6).
    for (const [x, z, n] of [[2.7, 3.6, 1], [-3.9, 4.2, 1], [-3.8, -6.6, 3], [3.9, -6.4, 2]] as const) {
      for (let i = 0; i < n; i++) crate(b, x + (i % 2) * .08, .45 + i * .9, z + (i % 2) * .06, i);
      b.solid(x, z, 1.25, 1.25, n * .9, { id: 'crates', kind: 'crate' });
    }
    // The forklift, parked facing the racking with its forks down.
    forklift(b, -4.6, -11.6, -Math.PI / 2);
    // A pallet truck, stacked empty pallets, oil drums on a spill tray, a wheelie bin.
    b.box([.55, .08, 1.15], [5.6, .08, -10.5], { color: '#c94f3b', rough: .5 });b.box([.08, 1.1, .08], [5.6, .65, -9.9], STEEL_DARK);b.solid(5.6, -10.4, .6, 1.3, .3, { id: 'pallet-truck' });
    for (let i = 0; i < 6; i++) b.box([1, .14, 1.2], [-1.5, .07 + i * .15, -12.2], PALLET);b.solid(-1.5, -12.2, 1, 1.2, .9, { id: 'pallets' });
    b.box([2.6, .2, 1.4], [12.5, .1, -16.4], YELLOW);for (let i = 0; i < 3; i++) b.cylinder(.3, .3, .9, [11.6 + i * .9, .65, -16.4], { color: ['#2f5d74', '#a7473e', '#3d6b4f'][i], rough: .5, metal: .3 }, { seg: 14 });
    b.solid(12.5, -16.4, 2.6, 1.4, 1.1, { id: 'drums' });
    b.box([.6, 1.05, .7], [-13.9, .53, 10.9], { color: '#2f6a4f', rough: .6 });b.solid(-13.9, 10.9, .6, .7, 1.05, { id: 'bin' });
    // Barriers by the office stair, and a first aid point by the personnel door.
    b.box([.5, .5, .04], [-9.6, 1.5, 11.75], { color: '#2f8a4f', rough: .5 });
  });
}
function crate(b: VenueBuilder, x: number, y: number, z: number, seed: number) {
  b.box([1.2, .88, 1.2], [x, y, z], CRATE);
  for (const s of [-1, 1]) { b.box([1.22, .1, .1], [x, y + s * .36, z + .6], { surface: 'deck', color: '#8e6f48', rough: .9 }, { cast: false });b.box([.1, .1, 1.22], [x + .6, y + s * .36, z], { surface: 'deck', color: '#8e6f48', rough: .9 }, { cast: false }); }
  if (seed % 2 === 0) b.panel(.6, .14, [x, y + .05, z + .61], sign('THIS WAY UP', '#7a5a3a'), 0);
}
function forklift(b: VenueBuilder, x: number, z: number, yaw: number) {
  b.at(x, 0, z, yaw, () => {
    b.box([1.15, .9, 1.9], [0, .75, 0], YELLOW_DARK, { round: .06 });b.box([1.1, .5, .7], [0, 1, -.7], { color: '#2b2d2e', rough: .6 }, { round: .08 });
    for (const dx of [-.5, .5]) b.box([.07, 2.1, .07], [dx, 1.45, -.35], STEEL_DARK);b.box([1.1, .07, .07], [0, 2.5, -.35], STEEL_DARK);b.box([1.1, .07, .07], [0, 2.5, .6], STEEL_DARK);
    for (const dx of [-.5, .5]) b.box([.07, .07, .95], [dx, 2.5, .12], STEEL_DARK);
    b.box([.5, .45, .4], [0, 1.4, .3], { color: '#2b2d2e', rough: .8 });
    for (const dx of [-.4, .4]) b.box([.06, 2.4, .1], [dx, 1.3, 1.02], STEEL_DARK);for (const dx of [-.25, .25]) b.box([.12, .05, 1.1], [dx, .05, 1.65], STEEL_DARK);
    for (const [dx, dz, r] of [[-.55, .65, .3], [.55, .65, .3], [-.55, -.6, .24], [.55, -.6, .24]] as const) b.cylinder(r, r, .22, [dx, r, dz], { color: '#151617', rough: .85 }, { rz: Math.PI / 2, seg: 16 });
    b.cylinder(.03, .03, .3, [-.2, 1.65, .55], STEEL_DARK, { seg: 6 });
  });
  b.solid(x, z, 2.3, 1.2, 2.5, { id: 'forklift', kind: 'crate' });
}

/** Outside dock 2: the yard in daylight and a lorry trailer backed up to the dock. */
function outside(b: VenueBuilder) {
  b.section('yard', 'static', () => {
    const z = WAREHOUSE.minZ;
    b.box([80, .05, 40], [0, -.05, z - 20], { surface: 'asphalt', color: '#7c7f80', rough: .95 }, { cast: false });
    b.box([2.6, 2.8, 12], [0, 2.6, z - 6.3], { color: '#e9e7e0', rough: .6, metal: .2 });
    b.box([2.6, .3, 12], [0, 1.05, z - 6.3], STEEL_DARK);
    for (const dz of [-9.5, -10.8]) for (const s of [-1, 1]) b.cylinder(.5, .5, .3, [s * 1.05, .5, z + dz], { color: '#151617', rough: .85 }, { rz: Math.PI / 2, seg: 16 });
    // Its back open to the dock: the dark load space and the first pallets inside.
    b.box([2.4, 2.5, .02], [0, 2.6, z - .32], { color: '#26282a', rough: .9 }, { cast: false });
    for (const dx of [-.6, .6]) b.box([1, 1.3, 1.1], [dx, 1.85, z - 1], CARTON);
    for (const s of [-1, 1]) b.box([1, 6, 40], [s * 30, 3, z - 20], CLADDING_OUT, { cast: false });
    b.box([60, 6, 1], [0, 3, z - 40], CLADDING_OUT, { cast: false });
  });
}
