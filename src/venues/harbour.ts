/**
 * The harbour: a working quay on the sea, built in code and shared by Studio (the `harbour` set) and Ara Play (the
 * `harbour` mission location, where a motorboat at the pier can be the getaway).
 *
 * Plan (metres, Play's frame; +z is south, toward the street; the sea is north of z -40):
 * - Street (z 10…26): a chandlery, a seafood restaurant, boat hire and other shopfronts across the road, parked cars.
 * - Promenade (z -5…10): the harbour café's kiosk and terrace, benches, palms, the boat-trip ticket booth, parking.
 * - The port fence (z -5) with its gate on the harbour road (Play's mission gate), which runs up the middle to the quay.
 * - Working port (z -40…-5). West: the fish market hall (open sides, stalls on ice, a cold room). East: the harbour
 *   stores (a brick warehouse with racks and a forklift), the harbour master's office (two storeys, a clock, a balcony
 *   over the water) and container stacks. On the quay: a crane on rails, bollards, nets and fish boxes.
 * - The water: the boarding pier at the end of the harbour road (where a motorboat ties up), a pontoon with small boats
 *   in the west, a trawler alongside the east quay, and (in Studio) the breakwater and its lighthouse out in the bay.
 *
 * In Studio the set is moved 32.5 m south so the quay's edge lies at z -7.5 and the pier runs from there to z -14, as
 * the staging maps and boat boarding expect.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look, type Rect } from './kit';
import { wall, floorSlab, balustrade, GLASS, IRON, BRASS, CHROME, type Opening } from './architecture';
import { lampPost, bench, car, parasol, outdoorTable, palm, plant, desk, monitor, officeChair, pendant, WATER_LOOK } from './furniture';
import type { VenueOptions } from './mansion';

export const HARBOUR_BOUNDS: Rect = { minX: -30, maxX: 30, minZ: -40, maxZ: 26 };
/** Where Studio's frame starts: the quay's edge at z -7.5. */
export const HARBOUR_STUDIO_Z = 32.5;
/** The quay's edge, the water's level (just under the quay, where Studio's boats float), and the pier the boats tie up to (Play's frame). */
export const QUAY = -40;
export const SEA_LEVEL = -.12;
export const PIER = { minX: -1.2, maxX: 1.2, minZ: -46.5, maxZ: QUAY };

const STONE: Look = { surface: 'ashlar', color: '#cfc8ba', rough: .85 };
const STONE_WET: Look = { surface: 'ashlar', color: '#6f6d66', rough: .55 };
const COPING: Look = { surface: 'ashlar', color: '#bdb6a8', rough: .8 };
const SETTS: Look = { surface: 'cobble', color: '#b4ada1', rough: .85 };
const PAVING: Look = { surface: 'paving', color: '#d9d2c4', rough: .85 };
const CONCRETE: Look = { surface: 'concrete', color: '#bdbab2', rough: .9 };
const ASPHALT: Look = { surface: 'asphalt', rough: .9 };
const DECK: Look = { surface: 'deck', color: '#9b8160', rough: .8 };
const DECK_DARK: Look = { surface: 'deck', color: '#6d5a45', rough: .85 };
const TIMBER: Look = { surface: 'deck', color: '#7b644b', rough: .85 };
const BRICK: Look = { surface: 'brick', color: '#b47a5e', rough: .9 };
const BRICK_DARK: Look = { surface: 'brick', color: '#8e5a46', rough: .9 };
const RENDER: Look = { surface: 'stucco', color: '#f0ebe0', rough: .9 };
const RENDER_BLUE: Look = { surface: 'stucco', color: '#c9dbe0', rough: .9 };
const PLASTER: Look = { surface: 'plaster', color: '#eeeae1', rough: .92 };
const ROOF: Look = { surface: 'roof', color: '#7c8a8f', rough: .75 };
const ROOF_RED: Look = { surface: 'roof', color: '#a85f45', rough: .8 };
const STEEL: Look = { surface: 'brushed', color: '#aeb4b8', rough: .35, metal: .85 };
const STEEL_DARK: Look = { surface: 'brushed', color: '#4b5257', rough: .45, metal: .8 };
const CRANE: Look = { color: '#d59a2b', rough: .55, metal: .3 };
const ROPE: Look = { color: '#c9b48a', rough: 1 };
const ICE: Look = { color: '#eef6f7', rough: .25, opacity: .92 };
const LINE: Look = { color: '#f1efe6', rough: .7 };
const YELLOW: Look = { color: '#e3b72f', rough: .6 };
const SEA: Look = { ...WATER_LOOK, color: '#2e7f93', opacity: .9, normal: .5 };

export function buildHarbour(opts: VenueOptions & { studio?: boolean } = {}) {
  const b = new VenueBuilder('harbour', !opts.measure), dz = opts.studio ? HARBOUR_STUDIO_Z : 0;
  b.at(0, 0, dz, 0, () => {
    ground(b);
    water(b);
    pier(b, !opts.studio);
    pontoon(b);
    quay(b);
    fishMarket(b);
    warehouse(b);
    office(b);
    yard(b);
    promenade(b);
    street(b);
    perimeter(b);
    if (!opts.play) surroundings(b);
  });
  // Water and regions in the set's own frame (Studio's when moved).
  const at = (x0: number, z0: number, x1: number, z1: number): [number, number, number, number] => [x0, z0 + dz, x1, z1 + dz];
  b.water.push({ minX: -400, maxX: 400, minZ: QUAY - 420 + dz, maxZ: QUAY + dz });
  b.regions.push(
    // The boarding pier, from the promenade's edge out to its end: walkable over the water.
    { id: 'boarding-pier', kind: 'dock', bounds: at(PIER.minX, PIER.minZ, PIER.maxX, QUAY + 3.5), y: 0 },
    { id: 'west-pontoon', kind: 'dock', bounds: at(-24, -44.2, -8, -42.6), y: 0 },
    { id: 'quay', kind: 'walkway', bounds: at(-30, QUAY, 30, -31), y: 0 },
    { id: 'harbour-road', kind: 'road', bounds: at(-3.5, QUAY, 3.5, 10), y: 0 },
    { id: 'street', kind: 'road', bounds: at(-30, 10, 30, 20), y: 0 },
    { id: 'fish-market', kind: 'court', bounds: at(-27, -33, -7, -13), y: 0 },
  );
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.performanceBounds = opts.studio ? { minX: -180, maxX: 180, minZ: -180, maxZ: 180 } : { ...HARBOUR_BOUNDS };
  if (!opts.studio) g.userData.roomBounds = { ...HARBOUR_BOUNDS };
  g.userData.waterAreas = b.water.map((w) => ({ ...w }));
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

// ---- Ground and water ----

function ground(b: VenueBuilder) {
  const { minX, maxX } = HARBOUR_BOUNDS;
  // The working port in concrete, the quay in granite setts with a coping along its edge.
  b.box([maxX - minX, .06, 35], [0, -.03, -22.5], CONCRETE, { cast: false });
  b.box([maxX - minX, .02, 8.4], [0, .006, QUAY + 4.6], SETTS, { cast: false });
  b.box([maxX - minX, .05, .7], [0, .015, QUAY + .35], COPING, { cast: false });
  // Crane rails set in the quay, and a yellow safety line along the edge.
  for (const z of [-38.4, -35.6]) b.box([maxX - minX, .012, .1], [0, .02, z], STEEL_DARK, { cast: false });
  b.box([maxX - minX, .006, .12], [0, .022, QUAY + 1.1], YELLOW, { cast: false });
  // The promenade and the far pavement in paving; the street and the harbour road in asphalt.
  b.box([maxX - minX, .06, 15], [0, -.02, 2.5], PAVING, { cast: false });
  b.box([maxX - minX, .06, 6], [0, -.02, 23], PAVING, { cast: false });
  b.box([maxX - minX, .02, 10], [0, .004, 15], ASPHALT, { cast: false });
  b.box([7, .02, 50], [0, .008, -15], ASPHALT, { cast: false });
  for (const z of [10, 20]) b.box([maxX - minX, .12, .3], [0, .06, z], { surface: 'concrete', color: '#bfbab0' }, { cast: false });
  for (let x = -28; x < 30; x += 4) b.box([2, .005, .15], [x, .013, 15], LINE, { cast: false });
  for (let z = -36; z < 8; z += 5) b.box([.15, .005, 2.4], [0, .016, z], LINE, { cast: false });
  for (const x of [-3.4, 3.4]) b.box([.12, .005, 46], [x, .016, -17], { color: '#d9c46a', rough: .7 }, { cast: false });
  // A zebra crossing from the far pavement to the promenade.
  for (let i = 0; i < 8; i++) b.box([.5, .005, 9.4], [-14.5 + i, .014, 15], LINE, { cast: false });
}

function water(b: VenueBuilder) {
  b.section('sea', 'static', () => {
    // The quay wall: dressed stone, dark and wet at the water line, with weed along it.
    b.box([60, 2.4, .8], [0, -1.2, QUAY - .4], STONE, { cast: false });
    b.box([60.02, .3, .82], [0, SEA_LEVEL - .16, QUAY - .4], STONE_WET, { cast: false });
    b.box([60.03, .05, .83], [0, SEA_LEVEL + .02, QUAY - .4], { color: '#4f5b3c', rough: 1 }, { cast: false });
    // Ladders down the quay face.
    for (const x of [-9.5, 6.5, 24]) {
      for (const s of [-1, 1]) b.box([.05, 2, .05], [x + s * .25, -.9, QUAY - .86], STEEL_DARK, { cast: false });
      for (let y = -1.7; y < 0; y += .3) b.box([.5, .03, .03], [x, y, QUAY - .86], STEEL_DARK, { cast: false });
      for (const s of [-1, 1]) { const g = new THREE.TorusGeometry(.25, .025, 6, 10, Math.PI);g.rotateY(Math.PI / 2);g.translate(x + s * .25, .02, QUAY - .6);b.mesh(g, STEEL_DARK, { cast: false }); }
    }
    // The sea, and the harbour bed seen through it near the quay.
    b.box([800, .02, 420], [0, SEA_LEVEL, QUAY - 210.8], SEA, { cast: false, receive: false });
    b.box([800, .02, 420], [0, -3.2, QUAY - 210.8], { color: '#3c5a55', rough: 1 }, { cast: false });
  });
}

/** The boarding pier at the end of the harbour road: plank deck on piles, flush cleats, a light and a lifebuoy at its end. */
function pier(b: VenueBuilder, chain: boolean) {
  b.section('pier', 'static', () => {
    const { minX, maxX, minZ, maxZ } = PIER, cx = (minX + maxX) / 2, len = maxZ - minZ;
    for (let z = minZ + .12; z < maxZ; z += .24) b.box([maxX - minX, .06, .21], [cx, -.03, z], DECK, { cast: false });
    for (const x of [minX + .06, maxX - .06]) b.box([.12, .1, len], [x, -.05, (minZ + maxZ) / 2], DECK_DARK, { cast: false });
    // Piles under the deck, a cross-brace and fenders down to the water.
    for (let z = minZ + .3; z < maxZ; z += 2.05) for (const x of [minX + .1, maxX - .1]) {
      b.cylinder(.13, .14, 3, [x, -1.62, z], TIMBER, { seg: 10, cast: false });
      b.box([.18, .55, .1], [x + Math.sign(x) * .12, -.4, z], { color: '#2a2b2c', rough: .9 }, { cast: false });
    }
    for (let z = minZ + .3; z < maxZ - 2; z += 2.05) b.box([maxX - minX - .2, .12, .1], [cx, -.5, z + 1], TIMBER, { cast: false, rz: .35 });
    // Cleats along the edges (low enough to step over), and a light and a lifebuoy at the end.
    for (let z = minZ + 1.2; z < maxZ - 1; z += 3) for (const x of [minX + .16, maxX - .16]) { b.box([.08, .05, .36], [x, .025, z], STEEL_DARK, { cast: false });b.box([.06, .03, .5], [x, .065, z], STEEL_DARK, { cast: false }); }
    for (const x of [minX + .62, maxX - .62]) { b.cylinder(.13, .16, .46, [x, .23, minZ + .3], { color: '#3a3d40', rough: .5, metal: .5 }, { seg: 12 });b.solid(x, minZ + .3, .32, .32, .5, { id: 'pier-bollard', kind: 'wall' }); }
    b.cylinder(.05, .05, 2.6, [minX + .22, 1.5, minZ + .95], STEEL, { seg: 8 });b.box([.24, .3, .24], [minX + .22, 2.9, minZ + .95], { color: '#fff3d6', emissive: '#ffd890', glow: 1.2 });
    b.solid(minX + .22, minZ + .95, .2, .2, 3, { id: 'pier-light', kind: 'wall' });
    lifebuoy(b, minX + .22, 1.4, minZ + 1.04, 0);
  });
  // A chain across the pier's root in Play (taken down when a boat waits there); Studio's cast walk out on it.
  if (chain) b.section('pier-chain', 'static', () => {
    for (const x of [PIER.minX - .2, PIER.maxX + .2]) { b.cylinder(.08, .1, .9, [x, .45, QUAY + .55], STEEL_DARK, { seg: 10 });b.sphere(.1, [x, .92, QUAY + .55], STEEL_DARK); }
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(PIER.minX - .2, .82, QUAY + .55), new THREE.Vector3(0, .55, QUAY + .55), new THREE.Vector3(PIER.maxX + .2, .82, QUAY + .55)]);
    b.mesh(new THREE.TubeGeometry(c, 16, .025, 5, false), { color: '#c9a640', rough: .5, metal: .6 }, { cast: false });
  });
  b.spot('pier', 0, PIER.minZ + 2.5, { yaw: Math.PI });b.spot('pier-root', 0, QUAY + 1.5, { yaw: Math.PI });
}

/** A floating pontoon in the west with its gangway, and small boats along it. */
function pontoon(b: VenueBuilder) {
  b.section('pontoon', 'static', () => {
    const y = SEA_LEVEL + .1;
    b.box([16, .12, 1.6], [-16, y, -43.4], DECK, { cast: false });
    for (let x = -23.5; x <= -8.5; x += 2.5) b.box([.9, .3, 1.5], [x, y - .2, -43.4], { color: '#d8d8d2', rough: .6 }, { cast: false });
    // The gangway from the quay, sloping down to the pontoon, with its handrails.
    const g0 = new THREE.Vector3(-16, -.02, QUAY - .1), g1 = new THREE.Vector3(-16, y + .06, -42.6), len = g0.distanceTo(g1), tilt = Math.atan2(g0.y - g1.y, g0.z - g1.z);
    b.box([1.1, .06, len], [-16, (g0.y + g1.y) / 2, (g0.z + g1.z) / 2], STEEL, { rx: -tilt + Math.PI, cast: false });
    for (const s of [-1, 1]) b.box([.04, .04, len], [-16 + s * .55, (g0.y + g1.y) / 2 + .9, (g0.z + g1.z) / 2], STEEL, { rx: -tilt + Math.PI, cast: false });
    for (let x = -23; x <= -9; x += 3) { b.box([.1, .1, .2], [x, y + .1, -42.7], STEEL_DARK, { cast: false });b.box([.1, .1, .2], [x, y + .1, -44.1], STEEL_DARK, { cast: false }); }
    boat(b, -21.5, -46, Math.PI / 2, 'launch', '#2d5d7c');
    boat(b, -14, -46.4, Math.PI / 2 + .05, 'yacht', '#f2f0ea');
    boat(b, -10.5, -41.6, -Math.PI / 2, 'dinghy', '#c94f3b');
  });
  b.spot('pontoon', -16, -43.4, { yaw: Math.PI });
}

// ---- The quay ----

function quay(b: VenueBuilder) {
  b.section('quay', 'static', () => {
    // Bollards along the edge, with ropes to the moored boats.
    for (const x of [-27, -21, -12, -5, 5.5, 11, 17, 23, 28]) bollard(b, x, QUAY + .55);
    rope(b, [11, .45, QUAY + .55], [12.5, SEA_LEVEL + 1.1, QUAY - 2.2]);rope(b, [23, .45, QUAY + .55], [21.5, SEA_LEVEL + 1.1, QUAY - 2.2]);
    // A rail along the quay where people walk, with openings at the pier, the gangway and the ladders.
    const rails: [number, number][] = [[-30, -17.4], [-14.6, -10.6], [-8.4, -2.6]];
    for (const [x0, x1] of rails) balustrade(b, [x0, 0, QUAY + .25], [x1, 0, QUAY + .25], { look: STEEL, height: 1.05, spacing: 1.6, iron: true });
    for (const x of [-17.4, -14.6]) b.cylinder(.06, .06, 1.1, [x, .55, QUAY + .25], STEEL, { seg: 8 });
    // Lifebuoys on posts, a fish-box stack, nets drying on a frame, coiled ropes and lobster pots.
    for (const x of [-24, -4]) { b.cylinder(.05, .05, 1.6, [x, .8, QUAY + 1.1], { color: '#d9d6cc', rough: .5 }, { seg: 8 });lifebuoy(b, x, 1.2, QUAY + 1.17, 0);b.solid(x, QUAY + 1.1, .25, .25, 1.6, { id: 'buoy-post', kind: 'wall' }); }
    fishBoxes(b, 26.5, -36.5, 4);fishBoxes(b, -28.4, -34.6, 3);
    netFrame(b, -24, -36);
    for (const [x, z] of [[19.6, -37.2], [-6.4, -36.6], [27.6, -38.8]] as const) coil(b, x, z);
    for (const [x, z, n] of [[-27.8, -38.4, 3], [17.6, -38.4, 2]] as const) for (let i = 0; i < n; i++) pot(b, x + i * .7, z);
    for (const x of [-20, -2, 8.5, 20]) lampPost(b, x, QUAY + 1.6, 4.2);
    for (const x of [-27, -11]) bench(b, x, QUAY + 2.2, Math.PI);
    b.seat(-27.4, .47, QUAY + 2.2, Math.PI);
  });
  crane(b, 12, -37);
  b.section('trawler', 'static', () => boat(b, 16.8, -42.6, -Math.PI / 2, 'trawler', '#2f4f6a'));
  b.spot('quay', -10, -37, { yaw: Math.PI });b.spot('trawler', 16.8, -38.8, { yaw: Math.PI });
}

function bollard(b: VenueBuilder, x: number, z: number) {
  b.lathe([[0, 0], [.2, 0], [.18, .3], [.14, .38], [.22, .44], [.22, .5], [0, .52]], [x, 0, z], { color: '#2f3336', rough: .45, metal: .55 }, 14);
  b.solid(x, z, .44, .44, .52, { id: 'bollard', kind: 'wall' });
}
function lifebuoy(b: VenueBuilder, x: number, y: number, z: number, yaw: number) {
  const g = new THREE.TorusGeometry(.3, .07, 8, 20);g.rotateY(yaw);g.translate(x, y, z);b.mesh(g, { color: '#e9592f', rough: .6 });
  for (let i = 0; i < 4; i++) { const t = new THREE.TorusGeometry(.3, .073, 8, 3, .35);t.rotateZ(i * Math.PI / 2 + .6);t.rotateY(yaw);t.translate(x, y, z);b.mesh(t, { color: '#f3f0e6', rough: .6 }, { cast: false }); }
}
function rope(b: VenueBuilder, from: number[], to: number[]) {
  const a = new THREE.Vector3(...from), c = new THREE.Vector3(...to), mid = a.clone().lerp(c, .5);mid.y -= .35;
  b.mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, c), 12, .025, 5, false), ROPE, { cast: false });
}
function coil(b: VenueBuilder, x: number, z: number) {
  for (let i = 0; i < 3; i++) { const g = new THREE.TorusGeometry(.3 - i * .06, .04, 6, 18);g.rotateX(Math.PI / 2);g.translate(x, .04 + i * .07, z);b.mesh(g, ROPE, { cast: false }); }
}
/** A lobster pot: a timber base, hoops and netting. */
function pot(b: VenueBuilder, x: number, z: number) {
  b.box([.6, .02, .5], [x, .01, z], TIMBER);
  for (let i = 0; i < 4; i++) { const g = new THREE.TorusGeometry(.26, .015, 4, 10, Math.PI);g.rotateY(Math.PI / 2);g.translate(x - .24 + i * .16, .02, z);b.mesh(g, { color: '#3e5a5e', rough: .8 }, { cast: false }); }
  b.box([.6, .26, .5], [x, .15, z], { color: '#36504f', rough: .9, opacity: .35 }, { cast: false });
  b.solid(x, z, .6, .5, .3, { id: 'pot' });
}
function fishBoxes(b: VenueBuilder, x: number, z: number, n: number) {
  const colours = ['#3d79a6', '#d06a3a', '#e0c44c', '#5a9a6a'];
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) {
    const y = i * .28, xx = x + (k ? .02 : -.6), c = colours[(i + k) % 4];
    b.box([.56, .26, .4], [xx, y + .13, z], { color: c, rough: .6 }, { round: .03 });
  }
  b.solid(x - .29, z, 1.2, .42, n * .28, { id: 'fish-boxes' });
}
function netFrame(b: VenueBuilder, x: number, z: number) {
  for (const s of [-1, 1]) b.cylinder(.06, .07, 2.4, [x + s * 1.6, 1.2, z], TIMBER, { seg: 8 });
  b.box([3.4, .08, .08], [x, 2.35, z], TIMBER);
  const g = new THREE.PlaneGeometry(3.1, 2, 12, 8);const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 2.4) * .08 + (1 - (p.getY(i) + 1) / 2) * .12);
  g.computeVertexNormals();g.translate(x, 1.3, z);b.mesh(g, { color: '#5c7a6b', rough: 1, side: 'double', opacity: .75 }, { cast: false });
  for (let i = 0; i < 7; i++) b.sphere(.06, [x - 1.4 + i * .46, 2.3, z + .04], { color: '#e8a33a', rough: .5 }, { seg: 8, cast: false });
  b.solid(x, z, 3.4, .3, 2.4, { id: 'net-frame', kind: 'wall' });
}

/** A level-luffing quay crane on rails: four legs, the machinery house and cab, and its jib over the water. */
function crane(b: VenueBuilder, x: number, z: number) {
  b.section('crane', 'wall', () => {
    const legs = [[-1.6, -1.4], [1.6, -1.4], [-1.6, 1.4], [1.6, 1.4]];
    for (const [dx, dzz] of legs) {
      b.box([.36, 6, .36], [x + dx, 3.4, z + dzz], CRANE, { rz: -dx * .03, rx: dzz * .03 });
      b.box([.7, .4, .5], [x + dx, .2, z + dzz], STEEL_DARK);
      b.solid(x + dx, z + dzz, .7, .5, 6.4, { id: 'crane-leg', kind: 'wall' });
    }
    for (const dzz of [-1.4, 1.4]) b.box([3.6, .3, .3], [x, 6.2, z + dzz], CRANE);
    for (const dx of [-1.6, 1.6]) { b.box([.3, .3, 3.1], [x + dx, 6.2, z], CRANE);b.box([.08, 4.8, .08], [x + dx, 3.8, z], CRANE, { rx: .52 }); }
    b.cylinder(1.1, 1.3, .6, [x, 6.6, z], CRANE, { seg: 20 });
    // The machinery house with its cab facing the water, and the counterweight.
    b.box([3, 2.4, 3.4], [x, 8.1, z + .4], { color: '#e0a73c', rough: .55, metal: .2 });
    b.box([3.1, .14, 3.5], [x, 9.37, z + .4], { color: '#545c60', rough: .6 });
    b.box([1.4, 1.6, 1.3], [x - .6, 7.7, z - 1.75], { color: '#e0a73c', rough: .55 });
    b.box([1.3, .9, .03], [x - .6, 8, z - 2.41], { ...GLASS, opacity: .5, color: '#3c4a50' });
    b.box([2.2, 1.3, 1.1], [x, 7.9, z + 2.4], { color: '#55595c', rough: .7, metal: .4 });
    // The jib, its stays and the hook over the sea.
    const jib = new THREE.Vector3(x, 9.6, z - 1.2), tip = new THREE.Vector3(x - 2, 14.5, z - 17);
    const len = jib.distanceTo(tip), mid = jib.clone().lerp(tip, .5);
    b.at(mid.x, mid.y, mid.z, Math.atan2(tip.x - jib.x, tip.z - jib.z), () => {
      const pitch = Math.asin((tip.y - jib.y) / len);
      for (const s of [-1, 1]) b.box([.12, .12, len], [s * .4, 0, 0], CRANE, { rx: -pitch });
      for (let i = 0; i < 9; i++) b.box([.8, .06, .06], [0, Math.sin(pitch) * (-len / 2 + i * len / 8), Math.cos(pitch) * (-len / 2 + i * len / 8)], CRANE);
    });
    for (const s of [-1, 1]) { const a = new THREE.Vector3(x + s * .4, 11.6, z + 1.6), c = tip.clone();c.x += s * .3;b.mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a, c), 1, .025, 4, false), STEEL_DARK, { cast: false }); }
    b.box([.12, 2.2, .12], [x + .3, 11, z + 1.6], CRANE);
    b.mesh(new THREE.TubeGeometry(new THREE.LineCurve3(tip.clone().setY(tip.y - .1), new THREE.Vector3(tip.x, 4.2, tip.z)), 1, .015, 4, false), STEEL_DARK, { cast: false });
    b.box([.5, .4, .3], [tip.x, 4, tip.z], { color: '#e3b72f', rough: .5 });
    const hook = new THREE.TorusGeometry(.18, .04, 6, 12, Math.PI * 1.4);hook.translate(tip.x, 3.6, tip.z);b.mesh(hook, STEEL_DARK, { cast: false });
  });
  b.spot('crane', x, z + 2.6, { yaw: 0 });
}

// ---- Boats ----

type BoatKind = 'trawler' | 'yacht' | 'launch' | 'dinghy' | 'tug';
/** A boat afloat at (x, z), bow toward its yaw: a hull from a plan outline, a deck, and what that kind carries. */
function boat(b: VenueBuilder, x: number, z: number, yaw: number, kind: BoatKind, paint: string) {
  const [L, B, H] = { trawler: [13, 4.2, 1.9], yacht: [10, 3.2, 1.3], launch: [6.5, 2.4, 1], dinghy: [3.4, 1.5, .55], tug: [11, 4, 2] }[kind];
  b.at(x, SEA_LEVEL - .35, z, yaw, () => {
    const s = new THREE.Shape();
    s.moveTo(-B / 2, -L / 2);s.lineTo(B / 2, -L / 2);s.lineTo(B / 2, L * .12);s.quadraticCurveTo(B / 2, L * .38, 0, L / 2);s.quadraticCurveTo(-B / 2, L * .38, -B / 2, L * .12);s.lineTo(-B / 2, -L / 2);
    const hull = new THREE.ExtrudeGeometry(s, { depth: H, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 2, curveSegments: 10 });
    hull.rotateX(-Math.PI / 2);hull.rotateY(Math.PI);b.mesh(hull, { color: paint, rough: .35, metal: .1, clear: kind === 'yacht', env: 1.2 });
    // Boot stripe at the waterline, the rubbing strake and the deck.
    const stripe = new THREE.ExtrudeGeometry(s, { depth: .14, bevelEnabled: true, bevelSize: .135, bevelThickness: .01, bevelSegments: 1, curveSegments: 10 });
    stripe.rotateX(-Math.PI / 2);stripe.rotateY(Math.PI);stripe.translate(0, .3, 0);b.mesh(stripe, { color: kind === 'yacht' ? '#20324a' : '#c9c4b6', rough: .5 }, { cast: false });
    const deck = new THREE.ShapeGeometry(s, 10);deck.rotateX(-Math.PI / 2);deck.rotateY(Math.PI);deck.scale(.94, 1, .94);deck.translate(0, H + .13, 0);b.mesh(deck, kind === 'dinghy' ? { color: '#d9d4c7', rough: .7 } : DECK, { cast: false });
    const top = H + .13;
    if (kind === 'trawler') {
      b.box([B - 1, 2.2, 3.6], [0, top + 1.1, L * .12], { color: '#f0ece2', rough: .6 });
      b.box([B - .9, .12, 3.8], [0, top + 2.26, L * .12], { color: '#2f4f6a', rough: .6 });
      b.box([B - 1.02, .7, .03], [0, top + 1.6, L * .12 + 1.81], { ...GLASS, opacity: .6, color: '#2c3a40' });
      b.cylinder(.1, .12, 5, [0, top + 3.5, L * .12 - .8], { color: '#e6e2d6', rough: .5 }, { seg: 8 });
      b.box([3.2, .08, .08], [0, top + 4.6, L * .12 - .8], { color: '#e6e2d6', rough: .5 });
      // The gantry, its net drum and floats at the stern.
      for (const sx of [-1, 1]) b.box([.16, 3.2, .16], [sx * (B / 2 - .5), top + 1.6, -L / 2 + 1], { color: '#d59a2b', rough: .5 });
      b.box([B - .8, .18, .18], [0, top + 3.2, -L / 2 + 1], { color: '#d59a2b', rough: .5 });
      b.cylinder(.6, .6, B - 1.6, [0, top + .7, -L / 2 + 2.6], { color: '#4d6e62', rough: .9 }, { rz: Math.PI / 2, seg: 16 });
      for (let i = 0; i < 6; i++) b.sphere(.18, [-1.2 + i * .48, top + .2, -L / 2 + 4.2], { color: '#e8a33a', rough: .5 }, { seg: 8 });
      for (const sz of [-2, 0, 2]) b.box([.04, .5, .6], [B / 2 + .14, H * .55, sz], { color: '#2a2b2c', rough: .9 });
    } else if (kind === 'tug') {
      b.box([B - 1, 2.6, 4], [0, top + 1.3, L * .1], { color: '#e8e2d2', rough: .6 });
      b.cylinder(.35, .4, 1.6, [0, top + 3.4, L * .1 - 1.4], { color: '#b33b2e', rough: .5 }, { seg: 12 });
      for (let i = 0; i < 8; i++) b.cylinder(.22, .22, .3, [(i % 2 ? 1 : -1) * (B / 2 + .1), H * .6, -L / 2 + 1 + i * 1.2], { color: '#1e1f20', rough: .9 }, { rz: Math.PI / 2, seg: 10 });
    } else if (kind === 'yacht') {
      b.box([B - 1.2, .7, 3.6], [0, top + .35, L * .02], { color: '#f2f0ea', rough: .3 }, { round: .2 });
      b.box([B - 1.25, .3, 3], [0, top + .55, L * .02 + .2], { ...GLASS, opacity: .7, color: '#1d262c' });
      b.cylinder(.07, .08, 13, [0, top + 6.5, L * .1], { color: '#d9dcdf', rough: .3, metal: .8 }, { seg: 8 });
      b.box([.08, .08, 4.2], [0, top + 1.6, L * .1 - 2.1], { color: '#d9dcdf', rough: .3, metal: .8 });
      b.box([.3, .4, 4], [0, top + 1.85, L * .1 - 2.1], { color: '#2e4d74', rough: .8 }, { round: .12 });
      for (const sx of [-1, 1]) b.mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(0, top + 12.8, L * .1), new THREE.Vector3(sx * (B / 2 - .1), top + .1, L * .05)), 1, .01, 4, false), CHROME, { cast: false });
      b.mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(0, top + 12.8, L * .1), new THREE.Vector3(0, top + .1, L / 2 - .2)), 1, .01, 4, false), CHROME, { cast: false });
    } else if (kind === 'launch') {
      b.box([B - .5, .9, 1.2], [0, top + .45, L * .08], { color: '#f2f0ea', rough: .4 });
      b.box([B - .55, .5, .03], [0, top + .95, L * .08 + .6], { ...GLASS, opacity: .55, color: '#2c3a40' }, { rx: -.4 });
      b.box([B - .5, .4, 1.4], [0, top + .2, -L * .28], { color: '#cdbb98', rough: .9 }, { round: .1 });
      b.box([.3, .7, .4], [0, top + .2, -L / 2 + .1], { color: '#2b2d2e', rough: .4, metal: .5 });
    } else {
      b.box([B - .3, .06, .25], [0, top - .25, 0], TIMBER);
      for (const sx of [-1, 1]) b.box([.04, .04, 1.4], [sx * .9, top + .1, -.3], TIMBER, { ry: sx * .2 });
    }
  });
  b.solid(x, z, Math.abs(Math.cos(yaw)) > .7 ? B : L, Math.abs(Math.cos(yaw)) > .7 ? L : B, 2.4, { id: 'boat', kind: 'wall' });
}

// ---- The fish market ----

const MARKET = { x0: -27, x1: -7, z0: -33, z1: -13, h: 5.2 };
function fishMarket(b: VenueBuilder) {
  const { x0, x1, z0, z1, h } = MARKET, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  b.section('market-floor', 'static', () => {
    b.box([x1 - x0, .03, z1 - z0], [cx, .015, cz], { surface: 'tile-white', color: '#d8ddd9', rough: .35 }, { cast: false });
    // Drains down the aisles.
    for (const z of [-28, -18]) b.box([x1 - x0 - 2, .005, .2], [cx, .032, z], STEEL_DARK, { cast: false });
  });
  // Columns all round (open sides) and the trusses.
  b.section('market-frame', 'static', () => {
    for (let x = x0; x <= x1 + .01; x += 4) for (const z of [z0, z1]) { b.box([.3, h, .3], [x, h / 2, z], { color: '#3f6b6f', rough: .5, metal: .5 });b.solid(x, z, .3, .3, h, { id: 'market-column', kind: 'wall' }); }
    for (let z = z0 + 5; z < z1; z += 5) for (const x of [x0, x1]) { b.box([.3, h, .3], [x, h / 2, z], { color: '#3f6b6f', rough: .5, metal: .5 });b.solid(x, z, .3, .3, h, { id: 'market-column', kind: 'wall' }); }
    for (let x = x0; x <= x1 + .01; x += 4) {
      b.box([.2, .3, z1 - z0], [x, h, cz], { color: '#3f6b6f', rough: .5, metal: .5 });
      // Rafters under the roof's slopes, and a king post.
      const half = (z1 - z0) / 2 + .6, rise = 2.4, pitch = Math.atan2(rise, half), len = Math.hypot(half, rise);
      for (const s of [-1, 1]) b.box([.12, .16, len], [x, h + .2 + rise / 2 - .2, cz + s * half / 2], { color: '#3f6b6f', rough: .5, metal: .5 }, { rx: s * pitch });
      b.box([.1, rise - .3, .1], [x, h + .2 + (rise - .3) / 2, cz], { color: '#3f6b6f', rough: .5, metal: .5 });
    }
    // The sign over the end facing the harbour road.
    b.panel(5.6, .9, [x1 + .2, h - .6, cz], sign('FISH MARKET', '#2f5d74'), Math.PI / 2);
    b.panel(5.6, .9, [cx, h - .6, z0 - .2], sign('FISH MARKET', '#2f5d74'), Math.PI);
    for (let x = x0 + 2; x < x1; x += 4) for (const z of [-28, -18]) pendant(b, x, h, z, { color: '#2f5d74', rough: .4, metal: .3 });
  });
  b.section('market-roof', 'roof', () => {
    const half = (z1 - z0) / 2 + .6, rise = 2.4, slope = Math.hypot(half, rise), pitch = Math.atan2(rise, half);
    for (const s of [-1, 1]) b.box([x1 - x0 + 1.2, .14, slope], [cx, h + .2 + rise / 2, cz + s * half / 2], ROOF, { rx: s * pitch });
    b.box([x1 - x0 + 1.2, .5, 1.2], [cx, h + .2 + rise + .1, cz], { ...GLASS, opacity: .45, color: '#b6cdd3' });
    // Louvred gables.
    for (const x of [x0 - .05, x1 + .05]) {
      const g = new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, rise)]), geo = new THREE.ShapeGeometry(g);
      geo.rotateY(Math.PI / 2);geo.translate(x, h + .2, cz);b.mesh(geo, { color: '#3f6b6f', rough: .6, side: 'double' });
    }
  });
  // Stalls in two rows either side of the middle aisle: counters on ice, price boards, scales and the fish.
  b.section('market-stalls', 'static', () => {
    for (const z of [-27.5, -18.5]) for (let x = x0 + 3; x < x1 - 2; x += 5) stall(b, x, z, z < cz ? 0 : Math.PI, x + z);
    // The cold room at the back, its door, and crates stacked by it.
    b.box([6, 3.2, 3.6], [x0 + 3.4, 1.6, z1 - 2.1], { color: '#e4e8e6', rough: .4, metal: .3 });
    b.box([1.2, 2.2, .06], [x0 + 3.4, 1.1, z1 - 4.0], { color: '#bfc7c8', rough: .3, metal: .6 });
    b.box([.06, .5, .06], [x0 + 3.9, 1.1, z1 - 4.05], CHROME);
    b.solid(x0 + 3.4, z1 - 2.1, 6, 3.6, 3.2, { id: 'cold-room', kind: 'building' });
    fishBoxes(b, x0 + 8, z1 - 1.4, 3);fishBoxes(b, x1 - 2.4, z0 + 1.2, 2);
    // A forklift pallet of ice and the auction bell by the aisle.
    b.box([1.2, .14, 1], [x1 - 3, .07, z1 - 1.5], TIMBER);b.box([1.1, .7, .9], [x1 - 3, .5, z1 - 1.5], ICE);b.solid(x1 - 3, z1 - 1.5, 1.2, 1, .85, { id: 'ice-pallet' });
    b.cylinder(.03, .03, 2.2, [x0 + 1.2, 1.1, cz], BRASS, { seg: 8 });b.lathe([[0, 0], [.16, 0], [.12, .25], [0, .3]], [x0 + 1.2, 2.2, cz], BRASS, 12);
  });
  b.spot('fish-market', cx, cz, { yaw: Math.PI / 2 });b.spot('market-aisle', cx + 4, cz, { yaw: -Math.PI / 2 });
}
function stall(b: VenueBuilder, x: number, z: number, yaw: number, seed: number) {
  b.at(x, 0, z, yaw, () => {
    b.box([3.6, .85, 1.3], [0, .425, 0], { color: '#dfe4e2', rough: .4, metal: .4 });
    b.box([3.4, .12, 1.1], [0, .9, -.05], ICE, { cast: false });
    // Fish laid on the ice: long silver ones, pink ones, and a row of shellfish.
    const kinds = ['#aeb8bd', '#d79a8f', '#7f8f97', '#c6b07a'];
    for (let i = 0; i < 9; i++) { const c = kinds[(i + Math.round(seed)) % 4];b.sphere(.08, [-1.45 + i * .36, 1.0, -.25 + (i % 2) * .3], { color: c, rough: .25, metal: .2 }, { scale: [1, .6, 3.2], seg: 10, cast: false }); }
    for (let i = 0; i < 6; i++) b.sphere(.06, [-1.2 + i * .45, .99, .35], { color: '#38363f', rough: .3 }, { scale: [1.4, .7, 1], seg: 8, cast: false });
    // The price board and a hanging scale.
    for (const s of [-1, 1]) b.box([.05, 1.3, .05], [s * 1.75, 1.5, -.6], STEEL);
    b.box([3.5, .5, .04], [0, 2.1, -.6], { color: '#22302c', rough: .9 });
    b.panel(3.2, .4, [0, 2.1, -.57], sign(['TODAY’S CATCH', 'FRESH FROM THE BOATS', 'SHELLFISH', 'SMOKED & SALTED'][Math.abs(Math.round(seed)) % 4], '#22302c'));
    b.cylinder(.012, .012, .5, [1.2, 1.7, -.1], STEEL, { seg: 6 });b.cylinder(.18, .18, .03, [1.2, 1.42, -.1], CHROME, { seg: 14, cast: false });
    b.solid(0, 0, 3.6, 1.3, .95, { id: 'stall' });
  });
}

// ---- The harbour stores (warehouse) ----

const STORE = { x0: 6, x1: 20, z0: -31, z1: -13, h: 6.5 };
function warehouse(b: VenueBuilder) {
  const { x0, x1, z0, z1, h } = STORE, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  b.section('stores-floor', 'static', () => b.box([x1 - x0, .03, z1 - z0], [cx, .015, cz], { surface: 'concrete', color: '#a9a8a2', rough: .9 }, { cast: false }));
  // Brick walls: the roller door on the harbour road (raised), a door to the quay, and high windows.
  const high = (at: number) => ({ at, w: 2.4, kind: 'window' as const, sill: 3.8, top: 5.4 });
  b.section('stores-west', 'wall', () => wall(b, { a: [x0, z0], b: [x0, z1], y1: h, t: .3, inner: PLASTER, outer: BRICK, outSide: -1, openings: [{ at: (z1 - z0) / 2 + 1, w: 5, kind: 'door', top: 4.6 }, high(3), high(15)] }));
  b.section('stores-east', 'wall', () => wall(b, { a: [x1, z0], b: [x1, z1], y1: h, t: .3, inner: PLASTER, outer: BRICK, openings: [high(4), high(9), high(14)] }));
  b.section('stores-north', 'wall', () => wall(b, { a: [x0, z0], b: [x1, z0], y1: h, t: .3, inner: PLASTER, outer: BRICK, outSide: -1, openings: [{ at: 8, w: 2.6, kind: 'double' }, high(3), high(12)] }));
  b.section('stores-south', 'wall', () => wall(b, { a: [x0, z1], b: [x1, z1], y1: h, t: .3, inner: PLASTER, outer: BRICK, openings: [high(4), high(10)] }));
  b.section('stores-front', 'static', () => {
    // The rolled-up door's drum, the name over it, and a lamp.
    const dz = z0 + (z1 - z0) / 2 + 1;
    b.cylinder(.35, .35, 5.4, [x0 - .45, 4.95, dz], { color: '#6b7378', rough: .5, metal: .6 }, { rx: Math.PI / 2, seg: 14 });
    b.panel(7, 1, [x0 - .18, 5.9, cz], sign('HARBOUR STORES · 3', '#7a3b2e'), -Math.PI / 2);
    for (let i = 0; i < 6; i++) b.box([.2, .005, 1.2], [x0 - 1.5, .02, dz - 2.5 + i], YELLOW, { cast: false, ry: .7 });
  });
  b.section('stores-roof', 'roof', () => {
    const half = (x1 - x0) / 2 + .4, rise = 1.6, slope = Math.hypot(half, rise), pitch = Math.atan2(rise, half);
    for (const s of [-1, 1]) b.box([slope, .14, z1 - z0 + .8], [cx + s * half / 2, h + rise / 2, cz], ROOF_RED, { rz: -s * pitch });
    for (const z of [cz - 5, cz + 3]) b.box([1.6, .1, 2.4], [cx - 3.2, h + .85, z], { ...GLASS, opacity: .5 }, { rz: pitch });
  });
  b.section('stores-inside', 'static', () => {
    // Pallet racking along the east wall, loaded with crates and sacks.
    for (let i = 0; i < 3; i++) rack(b, x1 - 1, z0 + 3.2 + i * 5.2);
    // Crates and barrels in the middle, a forklift, and the foreman's office in the corner.
    for (const [x, z, n] of [[11, -26.5, 3], [13.4, -26.5, 2], [11, -16.5, 2]] as const) for (let i = 0; i < n; i++) b.box([1.2, 1, 1.2], [x, .5 + i, z], { surface: 'deck', color: ['#a0805e', '#8c6d4f', '#b08e68'][i % 3], rough: .85 }, { round: .03 });
    b.solid(11, -26.5, 1.2, 1.2, 3, { id: 'crates' });b.solid(13.4, -26.5, 1.2, 1.2, 2, { id: 'crates' });b.solid(11, -16.5, 1.2, 1.2, 2, { id: 'crates' });
    for (let i = 0; i < 4; i++) { b.cylinder(.3, .3, .9, [14.2 + (i % 2) * .65, .45, -16.4 + Math.floor(i / 2) * .65], { color: ['#3a6b8a', '#b04a3a'][i % 2], rough: .5, metal: .3 }, { seg: 14 });b.solid(14.2 + (i % 2) * .65, -16.4 + Math.floor(i / 2) * .65, .6, .6, .9, { id: 'barrel' }); }
    forklift(b, 15.4, -21.5, 0);
    b.box([3.2, 2.6, .1], [x0 + 1.75, 1.3, z0 + 3.2], { color: '#e6e1d4', rough: .8 });b.box([2, 1, .03], [x0 + 1.4, 1.6, z0 + 3.26], { ...GLASS, opacity: .45 });
    b.solid(x0 + 1.75, z0 + 3.2, 3.2, .1, 2.6, { id: 'office-partition', kind: 'wall' });
    desk(b, x0 + 1.7, z0 + 1.4, 0, { w: 1.4, papers: true });
    for (let x = x0 + 3; x < x1; x += 4) pendant(b, x, h - .2, cz, STEEL_DARK);
  });
  b.spot('stores', x0 + 3, z0 + (z1 - z0) / 2 + 1, { yaw: -Math.PI / 2 });b.spot('stores-door', x0 - 1.5, z0 + (z1 - z0) / 2 + 1, { yaw: Math.PI / 2 });
}
function rack(b: VenueBuilder, x: number, z: number) {
  for (const dz of [-2.2, 2.2]) for (const dx of [-.55, .55]) b.box([.08, 4.6, .08], [x + dx, 2.3, z + dz], { color: '#3c6e9b', rough: .5, metal: .4 });
  for (const y of [.2, 1.7, 3.2]) {
    for (const dx of [-.55, .55]) b.box([.06, .12, 4.5], [x + dx, y, z], { color: '#e07b2c', rough: .5, metal: .3 });
    for (const dz of [-1.1, 1.1]) b.box([1, .8, 1.6], [x, y + .5, z + dz], { surface: 'deck', color: (y * 10 + dz) % 2 ? '#a0805e' : '#c2b79c', rough: .85 });
  }
  b.solid(x, z, 1.2, 4.5, 4.6, { id: 'rack', kind: 'wall' });
}
function forklift(b: VenueBuilder, x: number, z: number, yaw: number) {
  b.at(x, 0, z, yaw, () => {
    b.box([1.1, .8, 2], [0, .65, 0], { color: '#e3b72f', rough: .5 }, { round: .08 });
    b.box([1, .5, .6], [0, 1.2, -.6], { color: '#3a3d40', rough: .6 });
    for (const sx of [-1, 1]) { b.box([.06, 2, .06], [sx * .45, 1.95, .2], STEEL_DARK);b.box([.06, 1.4, .06], [sx * .45, 2.5, -.7], STEEL_DARK); }
    b.box([1, .06, 1.1], [0, 2.95, -.25], STEEL_DARK);
    for (const sx of [-1, 1]) { b.box([.08, 2.3, .1], [sx * .35, 1.2, 1.05], STEEL_DARK);b.box([.12, .05, 1.1], [sx * .3, .12, 1.6], STEEL_DARK); }
    for (const [sx, sz] of [[-1, .6], [1, .6], [-1, -.6], [1, -.6]]) b.cylinder(.28, .28, .22, [sx * .55, .28, sz], { color: '#151617', rough: .9 }, { rz: Math.PI / 2, seg: 14 });
    b.solid(0, .3, 1.2, 2.6, 2.95, { id: 'forklift', kind: 'container' });
  });
}

// ---- The harbour master's office ----

const OFFICE = { x0: 22, x1: 29, z0: -31.5, z1: -24, h: 3.4 };
function office(b: VenueBuilder) {
  const { x0, x1, z0, z1, h } = OFFICE, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, top = 2 * h;
  b.section('office-floor', 'static', () => b.box([x1 - x0, .03, z1 - z0], [cx, .015, cz], { surface: 'oak', rough: .5 }, { cast: false }));
  // Each side in two storeys: the ground floor's door and windows, the upper floor's windows and the balcony's doors.
  const side = (name: string, a: [number, number], c: [number, number], out: 1 | -1, ground: Opening[], upper: Opening[]) => b.section(`office-${name}`, 'wall', () => {
    wall(b, { a, b: c, y1: h, t: .25, inner: PLASTER, outer: RENDER, outSide: out, openings: ground });
    wall(b, { a, b: c, y0: h, y1: top, t: .25, inner: PLASTER, outer: RENDER, outSide: out, openings: upper });
  });
  const win = (at: number, w = 1.2): Opening => ({ at, w, kind: 'window' });
  side('west', [x0, z0], [x0, z1], -1, [win(1.4), { at: 3.75, w: 1.8, kind: 'door' }, win(6.1)], [win(1.6), win(5.9)]);
  side('north', [x0, z0], [x1, z0], -1, [win(1.4, 1.4), win(5.6, 1.4)], [{ at: 3.5, w: 2.4, kind: 'french' }]);
  side('east', [x1, z0], [x1, z1], 1, [win(3.75)], [win(3.75)]);
  side('south', [x0, z1], [x1, z1], 1, [win(3.5, 1.6)], [win(3.5, 1.6)]);
  b.section('office-upper', 'upper', () => floorSlab(b, [x0, z0, x1, z1], h, { surface: 'oak', rough: .5 }, { ceiling: PLASTER }));
  b.section('office-roof', 'roof', () => {
    b.box([x1 - x0 + .6, .3, z1 - z0 + .6], [cx, top + .15, cz], { color: '#5d6a70', rough: .7 });
    // The clock tower on the roof, facing the water, with its weather vane.
    b.box([1.8, 2.4, 1.8], [cx, top + 1.5, z0 + 1.4], RENDER_BLUE);b.box([2.1, .2, 2.1], [cx, top + 2.8, z0 + 1.4], { color: '#5d6a70', rough: .7 });
    const cone = new THREE.ConeGeometry(1.4, 1.4, 4);cone.rotateY(Math.PI / 4);cone.translate(cx, top + 3.6, z0 + 1.4);b.mesh(cone, ROOF);
    b.cylinder(.72, .72, .06, [cx, top + 1.6, z0 + .48], { color: '#f5f1e6', rough: .5 }, { rx: Math.PI / 2, seg: 24 });
    for (const [a, l] of [[.5, .5], [2.1, .35]] as const) b.box([.04, l, .02], [cx + Math.sin(a) * l / 2, top + 1.6 + Math.cos(a) * l / 2, z0 + .44], IRON, { rz: -a });
    b.cylinder(.02, .02, 1.2, [cx, top + 4.8, z0 + 1.4], IRON, { seg: 6 });b.box([.7, .2, .02], [cx + .2, top + 5.2, z0 + 1.4], IRON);
  });
  // The balcony over the quay, its railing and the radio mast.
  b.section('office-balcony', 'static', () => {
    b.box([3.6, .16, 1.4], [cx, h, z0 - .7], { color: '#e8e2d6', rough: .7 });
    balustrade(b, [cx - 1.8, h + .08, z0 - 1.36], [cx + 1.8, h + .08, z0 - 1.36], { look: { color: '#f3f1eb', rough: .4 }, height: 1, spacing: .14, iron: true, solid: false });
    for (const s of [-1, 1]) b.box([.15, h, .15], [cx + s * 1.7, h / 2, z0 - 1.3], RENDER);
    b.solid(cx - 1.7, z0 - 1.3, .2, .2, h, { id: 'balcony-post', kind: 'wall' });b.solid(cx + 1.7, z0 - 1.3, .2, .2, h, { id: 'balcony-post', kind: 'wall' });
    b.panel(4.2, .6, [cx, 2.95, z0 - .14], sign('HARBOUR MASTER', '#2f5d74'), Math.PI);
    b.cylinder(.04, .05, 6, [x1 - .4, top + 3, z1 - .4], STEEL, { seg: 8 });
  });
  b.section('office-inside', 'static', () => {
    // The counter, the charts on the wall and the radio desk.
    b.box([3, 1.05, .6], [cx + .4, .52, z1 - 2.6], { surface: 'walnut', rough: .4 });b.solid(cx + .4, z1 - 2.6, 3, .6, 1.05, { id: 'counter' });
    desk(b, x1 - 1.1, z0 + 1.6, -Math.PI / 2, { w: 1.6, papers: true });
    monitor(b, x1 - 1, .78, z0 + 1.1, new THREE.MeshBasicMaterial({ color: '#1f5a4f' }), .5);
    officeChair(b, x1 - 2, z0 + 1.6, Math.PI / 2);
    b.box([.5, .35, .35], [x1 - .9, .95, z0 + 2.3], { color: '#3a3d40', rough: .5, metal: .4 });
    for (let i = 0; i < 3; i++) b.box([1, .7, .02], [x0 + 1.2 + i * 1.6, 1.9, z0 + .15], { color: ['#e7dfc8', '#d8e4e0', '#eadcc4'][i], rough: .9 });
    plant(b, x0 + .6, z0 + .6, 1.2);
  });
  b.spot('harbour-office', x0 + 2.4, cz, { yaw: Math.PI / 2 });b.spot('office-balcony', cx, z0 - .8, { y: h, yaw: Math.PI });
}

// ---- The yard, the fence and the promenade ----

function yard(b: VenueBuilder) {
  b.section('containers', 'wall', () => {
    const colours = ['#2f5d74', '#a7473e', '#3d6b4f', '#c58a2c', '#5c4f7a'];
    for (let i = 0; i < 3; i++) for (let k = 0; k < (i === 1 ? 3 : 2); k++) container(b, 25.6, -19.6 + i * 3.4, k, colours[(i * 2 + k) % 5]);
    b.solid(25.6, -16.2, 6.1, 9.6, 7.8, { id: 'container-stack', kind: 'container' });
  });
  b.section('yard-kit', 'static', () => {
    // Pallets, a hand truck and oil drums by the stores; traffic barriers along the harbour road.
    for (let i = 0; i < 3; i++) b.box([1.2, .14, 1], [21.6, .07 + i * .14, -9], TIMBER);b.solid(21.6, -9, 1.2, 1, .42, { id: 'pallets' });
    for (let i = 0; i < 3; i++) { b.cylinder(.3, .3, .9, [-5.8, .45, -9.4 - i * .7], { color: ['#2f5d74', '#a7473e', '#3d6b4f'][i], rough: .5, metal: .3 }, { seg: 14 }); }
    b.solid(-5.8, -10.1, .7, 2.1, .9, { id: 'drums' });
    for (const [x, z] of [[-14, -8], [14.5, -10.5]] as const) { b.box([2, .8, .5], [x, .4, z], { color: '#d8d4c8', rough: .8 }, { round: .05 });b.box([2.02, .2, .52], [x, .6, z], { color: '#c94f3b', rough: .6 });b.solid(x, z, 2, .5, .8, { id: 'barrier' }); }
  });
  // The port fence along z -5 either side of the gate, and its gatehouse.
  b.section('fence-west', 'wall', () => palisade(b, -30, -3));
  b.section('fence-east', 'wall', () => palisade(b, 3, 30));
  b.section('gate-wings', 'static', () => { for (const s of [-1, 1]) { palisade(b, s * 1.45, s * 3, false);b.box([.24, 2.5, .24], [s * 1.45, 1.25, -5], STEEL_DARK); } });
  b.section('gatehouse', 'static', () => {
    const x = 5.4, z = -2.4;
    b.box([2.6, 2.6, 2.4], [x, 1.3, z], RENDER);b.box([3, .2, 2.8], [x, 2.7, z], { color: '#2f5d74', rough: .6 });
    b.box([.04, 1, 1.7], [x - 1.32, 1.6, z], { ...GLASS, opacity: .6 }, { cast: false });b.box([.9, 2, .04], [x + .6, 1, z + 1.22], { color: '#2f5d74', rough: .6 });
    b.panel(2, .4, [x - 1.33, 2.35, z], sign('PORT SECURITY', '#2f5d74'), -Math.PI / 2);
    b.solid(x, z, 2.6, 2.4, 2.6, { id: 'gatehouse', kind: 'building' });
  });
}
function container(b: VenueBuilder, x: number, z: number, level: number, colour: string) {
  const y = level * 2.6 + 1.3, w = 6.1, d = 2.44;
  b.box([w, 2.59, d], [x, y, z], { color: colour, rough: .55, metal: .3 });
  for (let i = -2.8; i <= 2.8; i += .35) for (const s of [-1, 1]) b.box([.12, 2.3, .03], [x + i, y, z + s * (d / 2 + .01)], { color: colour, rough: .6, metal: .3 }, { cast: false });
  for (const s of [-1, 1]) b.box([.04, 2.4, d - .1], [x + s * (w / 2 + .02), y, z], { color: '#3a3d40', rough: .6, metal: .5 }, { cast: false });
}
function palisade(b: VenueBuilder, x0: number, x1: number, posts = true) {
  const z = -5, h = 2.3;
  for (const y of [.3, 1.9]) b.box([Math.abs(x1 - x0), .06, .06], [(x0 + x1) / 2, y, z], STEEL_DARK);
  for (let x = Math.min(x0, x1) + .07; x < Math.max(x0, x1); x += .16) { b.box([.05, h, .03], [x, h / 2, z], { color: '#3d5a5e', rough: .5, metal: .5 }, { cast: false });b.box([.07, .1, .02], [x, h + .02, z], { color: '#3d5a5e', rough: .5, metal: .5 }, { cast: false, rz: Math.PI / 4 }); }
  if (posts) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1) + .01; x += 2.7) b.box([.1, h + .1, .1], [x, (h + .1) / 2, z], STEEL_DARK);
}

function promenade(b: VenueBuilder) {
  b.section('cafe', 'static', () => {
    // The harbour café's kiosk, with a serving hatch and awning, and its terrace of tables and parasols.
    const x = -16, z = -1.4;
    b.box([5.4, 3, 3.2], [x, 1.5, z], { surface: 'deck', color: '#e8e2d2', rough: .7 });
    b.box([5.8, .2, 3.6], [x, 3.1, z], { color: '#2f5d3f', rough: .6 });
    b.box([3.6, 1.1, .04], [x, 1.55, z + 1.62], { ...GLASS, opacity: .35 });b.box([3.8, .1, .5], [x, 1, z + 1.8], { surface: 'walnut', rough: .4 });
    const awn = new THREE.PlaneGeometry(5.4, 1.2);awn.rotateX(-Math.PI / 2 + .4);awn.translate(x, 2.75, z + 2.1);b.mesh(awn, { color: '#2f5d3f', rough: .9, side: 'double', surface: 'linen' });
    b.panel(3.6, .5, [x, 2.55, z + 1.63], sign('HARBOUR CAFÉ', '#2f5d3f'));
    b.solid(x, z, 5.4, 3.2, 3, { id: 'cafe-kiosk', kind: 'building' });
    for (const [tx, tz] of [[-11, 3], [-7.5, 3.6], [-11.5, 6.6], [-20, 4.6]] as const) { outdoorTable(b, tx, tz, 4);parasol(b, tx, tz, ['#f1ece1', '#2f5d3f'][Math.round(tx) % 2 ? 1 : 0], 1.4); }
    for (const [px, pz] of [[-25, 8], [-5.5, 8.4], [9.5, 8.4], [26, 8]] as const) palm(b, px, pz, 6.5);
    bench(b, -24.5, 5, Math.PI / 2);
  });
  b.section('boat-trips', 'static', () => {
    // The boat-trip ticket booth and its timetable board; parking for the port's cars.
    const x = 12.5, z = -1.6;
    b.box([2.2, 2.6, 1.8], [x, 1.3, z], { color: '#2f5d74', rough: .6 });b.box([2.5, .16, 2.1], [x, 2.68, z], { color: '#f1efe6', rough: .6 });
    b.box([1.5, .9, .04], [x, 1.5, z + .92], { ...GLASS, opacity: .4 });b.panel(2, .4, [x, 2.3, z + .92], sign('BOAT TRIPS', '#2f5d74'));
    b.solid(x, z, 2.2, 1.8, 2.6, { id: 'ticket-booth', kind: 'building' });
    b.box([1.4, 1.9, .08], [x + 2.2, .95, z + .4], { color: '#efe9da', rough: .8 });b.box([.08, 1.9, .08], [x + 2.2, .95, z + .45], STEEL_DARK);
    b.solid(x + 2.2, z + .4, 1.4, .2, 1.9, { id: 'timetable', kind: 'wall' });
    for (let i = 0; i < 4; i++) b.box([.12, .005, 4.6], [16.4 + i * 2.8, .02, 5.6], LINE, { cast: false });
    car(b, 17.8, 5.6, 0, '#d9d6cf', 'saloon');car(b, 23.4, 5.6, Math.PI, '#5d6d55', 'van');
  });
  b.spot('cafe', -16, 1.6, { yaw: Math.PI });b.spot('promenade', -10, 1, { yaw: Math.PI });b.spot('boat-trips', 12.5, -.2, { yaw: Math.PI });
}

/** The street, its parked cars, lamps and the shopfronts across it. */
function street(b: VenueBuilder) {
  b.section('street', 'static', () => {
    car(b, -24, 12, Math.PI / 2, '#2f5d74', 'saloon');car(b, -5.5, 12, Math.PI / 2, '#c9c2b2', 'suv');
    car(b, 9, 18, -Math.PI / 2, '#8a1f24', 'saloon');car(b, 24, 18, -Math.PI / 2, '#2c2e33', 'van');
    for (let x = -28; x <= 28; x += 2.5) if (Math.abs(x) > 4.5) { b.cylinder(.11, .13, .9, [x, .45, 9.4], STEEL_DARK, { seg: 10 });b.solid(x, 9.4, .3, .3, .9, { id: 'bollard', kind: 'wall' }); }
    for (const x of [-26, -12, 12, 26]) lampPost(b, x, 20.6, 5);
  });
  b.spot('street', 0, 22, { yaw: Math.PI });
}

/** The shopfronts across the street (south), the boatyard wall (west) and the warehouses beside the stores (east). */
function perimeter(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = HARBOUR_BOUNDS;
  b.section('perimeter-south', 'wall', () => {
    const shops = [['CHANDLERY', '#2f5d74'], ['SEAFOOD', '#a7473e'], ['BOAT HIRE', '#2f6d74'], ['ICE', '#5a7f9a'], ['BAIT & TACKLE', '#3d6b4f'], ['SAILMAKER', '#8a6a3a']];
    for (let i = 0; i < 6; i++) {
      const x = minX + 5 + i * 10, [name, color] = shops[i], h = 7 + (i % 3) * 1.2;
      b.box([10, h, .6], [x, h / 2, maxZ + .3], i % 2 ? BRICK : RENDER);
      b.box([8, 2.8, .05], [x, 1.6, maxZ - .02], { ...GLASS, opacity: .55, color: '#3c4a50' });
      b.box([8.4, .7, .15], [x, 3.4, maxZ - .08], { color, rough: .6 });b.panel(5, .5, [x, 3.4, maxZ - .16], sign(name, color), Math.PI);
      const awning = new THREE.PlaneGeometry(8.4, 1.4);awning.rotateX(-Math.PI / 2 + .45);awning.translate(x, 3.85, maxZ - .7);b.mesh(awning, { color, rough: .9, side: 'double', surface: 'linen' });
      for (const k of [-1, 1]) b.box([1.4, 1.2, .05], [x + k * 2.4, 5.4, maxZ - .02], { ...GLASS, opacity: .6, color: '#56656b' });
      b.box([10.2, .3, .7], [x, h, maxZ + .3], { color: '#e9e3d6', rough: .8 });
    }
  });
  b.section('perimeter-west', 'wall', () => {
    // The boatyard's wall and its shed beyond, from the quay to the promenade.
    const len = 9.6 - minZ, cz = (minZ + 9.6) / 2;
    b.box([.6, 3.2, len], [minX - .3, 1.6, cz], STONE);b.box([.8, .16, len], [minX - .3, 3.25, cz], COPING);
    b.box([8, 7.5, 22], [minX - 4.6, 3.75, -26], { surface: 'brick', color: '#9c6a52', rough: .9 });
    b.box([8.6, .3, 22.6], [minX - 4.6, 7.6, -26], ROOF);
    b.box([.05, 5, 6], [minX - .58, 2.5, -32], { color: '#3d5a5e', rough: .6 });
  });
  b.section('perimeter-east', 'wall', () => {
    const end = 8.6, len = end - minZ, cz = (minZ + end) / 2;
    b.box([.6, 10, len], [maxX + .3, 5, cz], BRICK_DARK);
    // Windows on both faces: the inner one over the yard, the outer one seen from beyond the set.
    for (let z = minZ + 3; z < end - 2; z += 4) for (let y = 3; y < 9.5; y += 3) for (const x of [maxX - .02, maxX + .62]) b.box([.05, 1.4, 1.6], [x, y, z], { ...GLASS, opacity: .65, color: '#4c5a60' });
    b.box([.8, .4, len], [maxX + .2, 10.1, cz], CONCRETE);
  });
  b.spot('boatyard', minX + 2, -26, { yaw: -Math.PI / 2 });
}

/** Studio only (and Play's view beyond the walls): the bay, the breakwater and its lighthouse, the town along the shore. */
function surroundings(b: VenueBuilder) {
  b.section('surroundings', 'static', () => {
    const { minX, maxX, maxZ } = HARBOUR_BOUNDS;
    b.box([700, .02, 400], [0, -.08, QUAY + 200.4], { surface: 'asphalt', color: '#8d8c88', rough: .95 }, { cast: false });
    // The quay runs on both ways, with its coping, bollards and more boats alongside.
    for (const s of [-1, 1]) {
      b.box([240, .06, 45], [s * 150, -.02, QUAY + 22.5], CONCRETE, { cast: false });
      b.box([240, 2.4, .8], [s * 150, -1.2, QUAY - .4], STONE, { cast: false });b.box([240, .05, .7], [s * 150, .015, QUAY + .35], COPING, { cast: false });
      for (let x = 36; x < 260; x += 9) b.lathe([[0, 0], [.2, 0], [.18, .3], [.22, .44], [0, .5]], [s * x, 0, QUAY + .55], { color: '#2f3336', rough: .45, metal: .55 }, 10);
      for (let i = 0; i < 8; i++) {
        const w = 14 + (i % 3) * 4, h = 8 + (i * 7 % 5) * 1.6, x = s * (40 + i * 26), look = { surface: i % 2 ? 'brick' : 'stucco', color: ['#b47a5e', '#e9e3d6', '#a9b8bd', '#c9b48a'][i % 4], rough: .85 } as Look;
        b.box([w, h, 14], [x, h / 2, QUAY + 22 + (i % 2) * 6], look, { cast: false });
        b.box([w + .6, .4, 14.6], [x, h + .2, QUAY + 22 + (i % 2) * 6], { color: '#6e7478', rough: .8 }, { cast: false });
        for (let y = 3; y < h - 1; y += 3) b.box([w - 2, 1.2, .05], [x, y, QUAY + 14.96 + (i % 2) * 6], { color: '#56656d', rough: .2, metal: .4, opacity: .7 }, { cast: false });
      }
      for (let i = 0; i < 5; i++) boat(b, s * (48 + i * 34), QUAY - 3.4, s > 0 ? -Math.PI / 2 : Math.PI / 2, (['tug', 'trawler', 'launch', 'yacht', 'trawler'] as BoatKind[])[i], ['#2f4f6a', '#a7473e', '#2d5d7c', '#f2f0ea', '#3d6b4f'][i]);
    }
    // The town up the hill behind the street.
    for (let i = 0; i < 16; i++) {
      const h = 7 + (i * 5 % 4) * 2.2, w = 9 + (i % 3) * 3, x = minX - 70 + i * 13.5, z = maxZ + 12 + (i % 3) * 10, y = (i % 3) * 2.5;
      b.box([w, h, 9], [x, y + h / 2, z], { surface: i % 2 ? 'stucco' : 'brick', color: ['#efe8da', '#d9c6a6', '#c9dbe0', '#b47a5e'][i % 4], rough: .85 }, { cast: false });
      const r = new THREE.ConeGeometry(w * .72, 2.2, 4);r.rotateY(Math.PI / 4);r.scale(1, 1, 9 / w);r.translate(x, y + h + 1.1, z);b.mesh(r, ROOF_RED, { cast: false });
    }
    b.box([700, 30, 160], [0, -14, maxZ + 110], { color: '#7d8b6a', rough: 1 }, { cast: false, rx: -.12 });
    // The breakwater out in the bay, its lighthouse, and the far shore.
    b.box([150, 2.4, 9], [70, -.8, QUAY - 95], { surface: 'ashlar', color: '#a9a397', rough: .95 }, { cast: false, ry: .18 });
    // Rock armour along its seaward side.
    for (let i = 0; i < 40; i++) { const t = -72 + i * 3.7, r = 1.3 + (i * 7 % 5) * .25;b.sphere(r, [70 + Math.cos(.18) * t + Math.sin(.18) * 5.5, -.2, QUAY - 95 - Math.sin(.18) * t + Math.cos(.18) * 5.5 - 11], { color: ['#8f8a80', '#a29c90', '#7f7a72'][i % 3], rough: 1, flat: true }, { scale: [1.3, .7, 1], seg: 6, cast: false }); }
    const lx = 140, lz = QUAY - 108;
    b.lathe([[0, 0], [2.4, 0], [2.4, 1.2], [1.8, 1.4], [1.5, 13], [2, 13.2], [2, 13.6], [0, 13.6]], [lx, 0, lz], { color: '#f2efe6', rough: .6 }, 20, { cast: false });
    for (const y of [4, 8.5]) b.cylinder(1.72 - y * .012, 1.75 - y * .012, 1.4, [lx, y, lz], { color: '#b33b2e', rough: .6 }, { seg: 20, cast: false });
    b.cylinder(1.1, 1.1, 1.6, [lx, 14.4, lz], { ...GLASS, opacity: .5, emissive: '#fff2c8', glow: .9 }, { seg: 16, cast: false });
    const cap = new THREE.ConeGeometry(1.5, 1.4, 16);cap.translate(lx, 15.9, lz);b.mesh(cap, { color: '#b33b2e', rough: .6 }, { cast: false });
    for (let i = 0; i < 7; i++) { const r = 60 + (i % 3) * 30, g = new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);g.scale(1.6, .32, 1);g.translate(-260 + i * 90, -2, QUAY - 380 - (i % 2) * 30);b.mesh(g, { color: ['#7b8c74', '#8d9a80', '#71836e'][i % 3], rough: 1 }, { cast: false }); }
    // Boats out on the water: one under sail, one making for the harbour.
    boat(b, -60, QUAY - 70, .4, 'yacht', '#f2f0ea');boat(b, 30, QUAY - 55, Math.PI - .3, 'launch', '#a7473e');
    void maxX;
  });
}

/** A sign's lettering, painted on a canvas: light letters on the given colour. */
export function sign(text: string, ground: string) {
  if (typeof document === 'undefined') return new THREE.MeshBasicMaterial({ color: ground });
  const c = document.createElement('canvas');c.width = 512;c.height = 80;const g = c.getContext('2d')!;
  g.fillStyle = ground;g.fillRect(0, 0, 512, 80);g.fillStyle = '#f6f2e8';g.font = '700 44px system-ui, sans-serif';g.textAlign = 'center';g.textBaseline = 'middle';
  const w = g.measureText(text).width;if (w > 480) g.font = `700 ${Math.floor(44 * 480 / w)}px system-ui, sans-serif`;g.fillText(text, 256, 42);
  const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;t.anisotropy = 4;return new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
}

/** Ara Play's mission layout for the harbour: these points pass the mission's route checks. */
export const HARBOUR_PLAY = {
  gate: { x: 0, z: -5 },
  starts: [{ x: -18, z: 22.5 }, { x: 18, z: 22.5 }, { x: -10, z: 22.5 }],
  keys: [{ x: -24, z: 2.5 }, { x: 19.5, z: -1.5 }, { x: -9, z: 8.6 }],
  exits: [{ x: -6, z: -37.5 }, { x: 22, z: -36.5 }, { x: -20, z: -37.5 }],
  patrol: [{ x: 0, z: -12 }, { x: 14, z: -34 }, { x: -16, z: -35.5 }, { x: -28.6, z: -20 }],
  guards: [{ x: 5.2, z: -9 }, { x: 24, z: -34.5 }, { x: -12, z: -9.5 }],
  enemySpawns: [{ x: 12, z: -9 }, { x: 2, z: -18 }, { x: -20, z: -9 }, { x: -28.6, z: -26 }, { x: 25, z: -35 }, { x: 0, z: -28 }],
  captives: [{ x: -12, z: -23 }, { x: 25.5, z: -27.5 }, { x: -22, z: -23 }],
  supplyRows: [-9, -23, -35, 2, 7, -16, -28],
  supplyLanes: [-12, 12, 6, -6, 20, -20],
};

/**
 * Play's boat getaway: the motorboat waits off the pier's east edge, bow to the open sea (where Studio's boarding anchor
 * has it). The boat is fitted to the hero, so Play moves it until the pilot boards from standX on the pier (its hull
 * then clears the pier for every size of hero). The mission's bounds reach north to take in the pier, and the water
 * either side of it and past its end is solid (nobody walks on the sea); these blocks are named for the venue, so Play
 * draws the harbour's art for them.
 */
export const HARBOUR_BOAT = { x: 2.47, z: PIER.minZ + 2.08, yaw: Math.PI, minZ: PIER.minZ - 1.5, standX: .97 };
export function harbourWater() {
  const { minX, maxX } = HARBOUR_BOUNDS, z0 = HARBOUR_BOAT.minZ, edge = .35, sea = (id: string, x0: number, x1: number, za: number, zb: number) =>
    ({ id: `harbour-${id}`, x: (x0 + x1) / 2, z: (za + zb) / 2, w: x1 - x0, d: zb - za, h: 1, kind: 'wall' as const, color: '#2e7f93' });
  return [sea('sea-west', minX, PIER.minX - edge, z0, QUAY), sea('sea-east', PIER.maxX + edge, maxX, z0, QUAY), sea('sea-north', PIER.minX - edge, PIER.maxX + edge, z0, PIER.minZ)];
}
