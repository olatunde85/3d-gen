/**
 * The mansion: a walled estate with a two-storey house. Built in code, shared by Studio (the `mansion` set) and Ara Play
 * (the `mansion` mission location).
 *
 * Plan (metres; +z is south, toward the main gates):
 * - Forecourt (z -5…26): iron fence and main gates on the south side, gatehouse, a cobbled drive up the middle, the
 *   fountain lawn to the west, garage and parking to the east.
 * - Garden wall (z -5) with an iron gate in the middle: Play's mission gate.
 * - House (x -27…-7, z -35…-9), front door facing the drive under a portico with a balcony above. Ground floor: grand
 *   hall with an imperial stair to a gallery, dining room, living room, study, kitchen and an indoor pool under a glass
 *   roof. Upper floor: master bedroom, family room (with the stair to the roof), guest suite, south balcony. Roof terrace.
 * - Pool garden east of the drive (x 4…30, z -38…-5): outdoor pool, loungers, parasols, pergola, gazebo, pool house.
 * - The drive runs on to the service gate in the north wall.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look, type Rect } from './kit';
import { wall, floorSlab, stairs, balustrade, column, ironFence, GLASS, IRON, BRASS, type Opening } from './architecture';
import {
  sofa, armchair, coffeeTable, rug, diningSet, bed, wardrobe, desk, bookshelf, grandPiano, chandelier, pendant, sconce,
  painting, plant, tree, palm, hedge, topiary, fountain, WATER_LOOK, lounger, parasol, outdoorTable, lampPost, bench, car,
  wallScreen, fireplace, vase, floorLamp, chair,
} from './furniture';
import { screenMaterial } from './screens';

export const MANSION_BOUNDS: Rect = { minX: -30, maxX: 30, minZ: -38, maxZ: 26 };
const G = 0, U = 3.6, R = 7.2;
const STUCCO: Look = { surface: 'stucco', color: '#f3eee6', rough: .9 };
const PLASTER: Look = { surface: 'plaster', color: '#f3eee4', rough: .92 };
const PLASTER_WARM: Look = { surface: 'plaster', color: '#eadfcc', rough: .92 };
const PLASTER_GREEN: Look = { surface: 'plaster', color: '#c9d2c3', rough: .92 };
const PLASTER_BLUE: Look = { surface: 'plaster', color: '#cfd8de', rough: .92 };
const STONE: Look = { surface: 'ashlar', color: '#ece3d3', rough: .85 };
const TRAVERTINE: Look = { surface: 'travertine', color: '#efe5d4', rough: .6 };
// Ceilings glow a little: the light bouncing off the floors that a real-time renderer doesn't trace.
const CEILING: Look = { surface: 'plaster', color: '#f7f4ee', rough: .95, emissive: '#fff6e8', glow: .22 };
const MARBLE_FLOOR: Look = { surface: 'marble-check', rough: .12, env: 1.2 };
const PARQUET: Look = { surface: 'parquet', rough: .38 };
const OAKF: Look = { surface: 'oak', rough: .45 };
const TILE_W: Look = { surface: 'tile-white', rough: .25 };
const CARPET: Look = { surface: 'carpet-sand', rough: .95 };
const RAIL: Look = { color: '#f3f1eb', rough: .4 };
const HANDRAIL: Look = { surface: 'walnut', color: '#8a6a50', rough: .35 };
const MARBLE_STEP: Look = { surface: 'marble', rough: .15, env: 1.2 };
const RUNNER: Look = { surface: 'carpet-red', rough: .95 };
const ROOF_TILE: Look = { surface: 'roof', color: '#b56a4a', rough: .8 };
const COBBLE: Look = { surface: 'cobble', color: '#cfc4b2', rough: .85 };
const GRAVEL: Look = { surface: 'gravel', color: '#d8cfbd', rough: .95 };
const GRASS: Look = { surface: 'grass', rough: .95 };
const PAVING: Look = { surface: 'paving', color: '#e2d8c6', rough: .8 };
const POOL_TILE: Look = { surface: 'pool-tile', rough: .2 };
const POOL_FLOOR: Look = { surface: 'pool-floor', rough: .3 };

/** measure: shapes and solids only, with no textures painted (Play's collision). */
export interface VenueOptions { compact?: boolean; night?: boolean; play?: boolean; measure?: boolean }

export function buildMansion(opts: VenueOptions = {}) {
  const b = new VenueBuilder('mansion', !opts.measure);partitions = 0;
  grounds(b);
  house(b);
  forecourt(b);
  poolGarden(b, opts);
  perimeter(b);
  if (!opts.play) surroundings(b);
  b.regions.push(
    { id: 'drive', kind: 'road', bounds: [-3.5, -38, 3.5, 26], y: 0 },
    { id: 'grand-hall', kind: 'court', bounds: [-17, -29, -7, -15], y: 0 },
    { id: 'roof-terrace', kind: 'court', bounds: [-17, -35, -7, -9], y: R },
  );
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { ...MANSION_BOUNDS };
  g.userData.performanceBounds = { ...MANSION_BOUNDS };
  g.userData.waterAreas = b.water.map((w) => ({ ...w }));
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

/** Ground surfaces: lawn everywhere, the drive, terraces and paths on top; holes for the pools. */
function grounds(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = MANSION_BOUNDS;
  const outer = [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]];
  const pools = [rectPath(9, -26, 23, -17), rectPath(-25.5, -33, -21, -25.5)];
  b.slab(outer, -.06, .06, GRASS, pools);
  // The drive: cobbles with granite kerbs, from the main gates to the service gate.
  b.box([7, .02, maxZ - minZ], [0, .01, (minZ + maxZ) / 2], COBBLE, { cast: false });
  for (const s of [-1, 1]) b.box([.25, .06, maxZ - minZ], [s * 3.62, .03, (minZ + maxZ) / 2], { surface: 'concrete', color: '#bdb6a8' }, { cast: false });
  // Pool garden terrace (with the pool cut out), house terraces and paths.
  b.slab([[3.75, -37.8], [29.8, -37.8], [29.8, -5.2], [3.75, -5.2]], 0, .02, TRAVERTINE, [pools[0]]);
  b.box([22.8, .02, 3.8], [-15.6, .01, -7.1], PAVING, { cast: false });
  b.box([2.6, .02, 33], [-28.5, .01, -21.4], GRAVEL, { cast: false });
  b.box([24, .02, 2.6], [-15, .01, -36.5], GRAVEL, { cast: false });
  // Parking apron in front of the garage.
  b.box([10, .02, 12], [17.5, .01, 8], GRAVEL, { cast: false });
  // Fountain circle.
  b.cylinder(6.2, 6.2, .02, [-14, .01, 10], GRAVEL, { seg: 64, cast: false });
  b.box([10.5, .02, 2.2], [-8.6, .012, 10], GRAVEL, { cast: false });
}
const rectPath = (x0: number, z0: number, x1: number, z1: number) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];

/** The house: walls, floors, the hall and its stair, rooms, balconies, roof terrace and the pool hall's glass roof. */
function house(b: VenueBuilder) {
  shell(b);
  b.section('house-ground', 'static', () => { groundFloors(b);hall(b);rooms(b); });
  b.section('house-upper', 'upper', () => upperFloor(b));
  b.section('portico', 'static', () => portico(b));
  b.section('house-roof', 'roof', () => roof(b));
}

function ext(a: [number, number], c: [number, number], y0: number, y1: number, outSide: 1 | -1, openings: Opening[], inner: Look = PLASTER) {
  return { a, b: c, y0, y1, t: .3, inner, outer: STUCCO, outSide, openings, trim: true };
}

/** Outside walls (cut away in Studio when they hide the cast) with string courses, cornice, quoins and pediments. */
function shell(b: VenueBuilder) {
  const tall = (at: number, w = 2.4): Opening => ({ at, w, kind: 'window', sill: .6, top: 5.8 });
  const win = (at: number, w = 1.5, sill = .9, top = 2.5): Opening => ({ at, w, kind: 'window', sill, top });
  b.section('wall-east', 'wall', () => {
    wall(b, ext([-7, -35], [-7, -9], G, U, 1, [win(3, 1.6), win(9.2, 1.3), { at: 13, w: 2.4, kind: 'double' }, win(16.8, 1.3), win(24, 1.6)]));
    wall(b, ext([-7, -35], [-7, -9], U, R, 1, [win(3, 1.6, .9, 2.6), win(8.8, 1.3, .9, 2.6), { at: 13, w: 2.2, kind: 'french' }, win(17.2, 1.3, .9, 2.6), win(23.7, 1.6, .9, 2.6)], PLASTER_WARM));
    // Pediments over the ground-floor windows.
    for (const z of [-32, -25.8, -18.2, -11]) pediment(b, -6.82, 2.75, z, Math.PI / 2, 1.7);
  });
  b.section('wall-south', 'wall', () => {
    wall(b, ext([-27, -9], [-7, -9], G, U, 1, [{ at: 5, w: 1.8, kind: 'french' }, win(8, 1.2), { at: 16, w: 2.4, kind: 'french' }, win(18.6, 1.2)]));
    wall(b, ext([-27, -9], [-7, -9], U, R, 1, [win(4.5, 1.6, .9, 2.6), win(8, 1.2, .9, 2.6), { at: 15, w: 2.2, kind: 'french' }, win(18.5, 1.2, .9, 2.6)], PLASTER_BLUE));
  });
  b.section('wall-west', 'wall', () => {
    wall(b, ext([-27, -35], [-27, -22], G, R, -1, [tall(3.5), tall(8.5)], { surface: 'tile-white', rough: .3 }));
    wall(b, ext([-27, -22], [-27, -9], G, U, -1, [{ at: 2, w: 1.2, kind: 'door' }, win(5, 1.4, 1.1), win(10, 1.6)]));
    wall(b, ext([-27, -22], [-27, -9], U, R, -1, [win(3.5, 1.6, .9, 2.6), win(10, 1.6, .9, 2.6)], PLASTER_GREEN));
  });
  b.section('wall-north', 'wall', () => {
    wall(b, ext([-27, -35], [-17, -35], G, R, -1, [tall(3), tall(7)], { surface: 'tile-white', rough: .3 }));
    wall(b, ext([-17, -35], [-7, -35], G, U, -1, [win(3, 1.6), win(7, 1.6)], PLASTER_WARM));
    wall(b, ext([-17, -35], [-7, -35], U, R, -1, [win(3, 1.6, .9, 2.6), win(7, 1.6, .9, 2.6)], PLASTER_WARM));
  });
  b.section('house-trim', 'static', () => {
    // String course at the upper floor, cornice and parapet at the roof, rusticated quoins at the corners.
    const band = (y: number, h: number, out: number) => {
      b.box([20 + out * 2, h, out], [-17, y, -9 + out / 2 - .02], STONE);b.box([20 + out * 2, h, out], [-17, y, -35 - out / 2 + .02], STONE);
      b.box([out, h, 26], [-7 + out / 2 - .02, y, -22], STONE);b.box([out, h, 26], [-27 - out / 2 + .02, y, -22], STONE);
    };
    band(U - .05, .22, .34);band(R + .08, .3, .5);
    for (const [x, z] of [[-27, -35], [-7, -35], [-27, -9], [-7, -9]]) for (let y = .3; y < R; y += .6) b.box([.66 + (Math.round(y / .6) % 2) * .2, .5, .66 + (Math.round(y / .6) % 2) * .2], [x, y + .25, z], STONE);
    // A stone plinth round the base.
    b.box([20.5, .5, .2], [-17, .25, -8.8], STONE);b.box([20.5, .5, .2], [-17, .25, -35.2], STONE);b.box([.2, .5, 26.4], [-27.2, .25, -22], STONE);b.box([.2, .5, 26.4], [-6.8, .25, -22], STONE);
  });
}
function pediment(b: VenueBuilder, x: number, y: number, z: number, yaw: number, w: number) {
  b.at(x, y, z, yaw, () => {
    b.box([w, .12, .18], [0, 0, .09], STONE);
    const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, .38)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: .14, bevelEnabled: false });g.translate(0, .06, 0);b.mesh(g, STONE);
  });
}

/** An inside wall, in a section of its own so it alone is cut away (Studio) or fades (Play) when it hides the cast. */
let partitions = 0;
function partition(b: VenueBuilder, spec: Parameters<typeof wall>[1]) { b.section(`inner-wall-${++partitions}`, 'wall', () => wall(b, spec)); }

function groundFloors(b: VenueBuilder) {
  const floor = (x0: number, z0: number, x1: number, z1: number, look: Look) => b.box([x1 - x0, .03, z1 - z0], [(x0 + x1) / 2, .015, (z0 + z1) / 2], look, { cast: false });
  floor(-17, -29, -7, -15, MARBLE_FLOOR);
  floor(-17, -35, -7, -29, PARQUET);
  floor(-17, -15, -7, -9, PARQUET);
  floor(-27, -15, -17, -9, OAKF);
  floor(-27, -22, -17, -15, TILE_W);
  b.slab(rectPath(-27, -35, -17, -22), 0, .03, TRAVERTINE, [rectPath(-25.5, -33, -21, -25.5)]);
  // Indoor pool basin: tiled walls and floor, water, an underwater glow and a step ladder.
  poolBasin(b, -25.5, -33, -21, -25.5, 1.5);
  // Interior walls (plaster both sides).
  const inner = (a: [number, number], c: [number, number], y0: number, y1: number, openings: Opening[], look = PLASTER, outer?: Look, side: 1 | -1 = 1) => partition(b, { a, b: c, y0, y1, t: .2, inner: look, outer: outer ?? look, outSide: side, openings, trim: true });
  inner([-17, -35], [-17, -22], G, R, [{ at: 3, w: 1.8, kind: 'double' }], PLASTER_WARM, { surface: 'tile-white', rough: .3 }, -1);
  inner([-17, -22], [-17, -15], G, U, [], PLASTER_WARM, { surface: 'tile-white', rough: .3 }, -1);
  inner([-17, -15], [-17, -9], G, U, [{ at: 3, w: 1.6, kind: 'arch' }]);
  inner([-17, -29], [-7, -29], G, U, [{ at: 7, w: 2, kind: 'double' }], PLASTER_WARM);
  inner([-17, -15], [-7, -15], G, U, [{ at: 8, w: 2.4, kind: 'arch' }], PLASTER_WARM);
  inner([-27, -22], [-17, -22], G, U, [{ at: 7, w: 1.6, kind: 'glass' }], { surface: 'tile-white', rough: .3 });
  inner([-27, -15], [-17, -15], G, U, [{ at: 5, w: 1.2, kind: 'door' }], PLASTER_GREEN);
}

function poolBasin(b: VenueBuilder, x0: number, z0: number, x1: number, z1: number, depth: number) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  b.box([w, .04, d], [cx, -depth, cz], POOL_FLOOR, { cast: false });
  for (const s of [-1, 1]) { b.box([.1, depth, d], [cx + s * (w / 2 + .05), -depth / 2, cz], POOL_TILE, { cast: false });b.box([w + .2, depth, .1], [cx, -depth / 2, cz + s * (d / 2 + .05)], POOL_TILE, { cast: false }); }
  // Lane line and a glowing band under the coping.
  b.box([.25, .01, d - 1], [cx, -depth + .03, cz], { color: '#1f4f7a', rough: .3 }, { cast: false });
  for (const s of [-1, 1]) b.box([w - .2, .05, .02], [cx, -.3, cz + s * (d / 2 - .01)], { color: '#bff4ff', emissive: '#7fe6ff', glow: 1.4 }, { cast: false });
  b.box([w, .02, d], [cx, -.14, cz], WATER_LOOK, { cast: false, receive: false });
  // Coping and a ladder.
  for (const s of [-1, 1]) { b.box([w + .8, .06, .4], [cx, .03, cz + s * (d / 2 + .2)], TRAVERTINE);b.box([.4, .06, d], [cx + s * (w / 2 + .2), .03, cz], TRAVERTINE); }
  for (const s of [-.25, .25]) { const t = new THREE.TorusGeometry(.35, .025, 6, 16, Math.PI);t.rotateY(Math.PI / 2);t.translate(x1 - .25, .1, cz + s * 2.4 + s);b.mesh(t, { color: '#d9dcdf', rough: .15, metal: 1 }); }
  b.water.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
  b.solid(cx, cz, w, d, .45, { kind: 'wall', id: 'pool' });
}

/** The grand hall: an imperial stair up to a landing, two return flights to the galleries, a chandelier. */
function hall(b: VenueBuilder) {
  // Central flight, west from the hall floor to the landing at 1.8 m.
  stairs(b, { x: -11.5, z: -22, dir: 'x-', width: 3.6, y0: 0, y1: 1.8, look: MARBLE_STEP, riser: { surface: 'marble', color: '#f1ece4', rough: .2 }, string: { surface: 'marble', rough: .2 }, carpet: RUNNER });
  // Landing across the back wall.
  b.box([2.5, 1.8, 13.4], [-15.75, .9, -22], { surface: 'marble', rough: .2 });b.box([2.54, .04, 13.44], [-15.75, 1.82, -22], MARBLE_STEP);
  b.solid(-15.75, -22, 2.5, 13.4, 1.8, { id: 'landing' });
  // Return flights east along the side walls, up to the galleries.
  for (const z of [-27.8, -16.2]) stairs(b, { x: -14.5, z, dir: 'x+', width: 1.8, y0: 1.8, y1: U, look: MARBLE_STEP, riser: { surface: 'marble', color: '#f1ece4', rough: .2 }, string: PLASTER_WARM, carpet: RUNNER });
  // Balustrades: up the central flight, along the landing's edge, up the return flights and round the galleries.
  for (const z of [-23.85, -20.15]) balustrade(b, [-11.5, .03, z], [-14.5, 1.83, z], { look: RAIL, rail: HANDRAIL, solid: false });
  balustrade(b, [-14.45, 1.83, -26.85], [-14.45, 1.83, -23.85], { look: RAIL, rail: HANDRAIL });
  balustrade(b, [-14.45, 1.83, -20.15], [-14.45, 1.83, -17.15], { look: RAIL, rail: HANDRAIL });
  for (const z of [-26.85, -17.15]) balustrade(b, [-14.45, 1.83, z], [-11.5, U + .02, z], { look: RAIL, rail: HANDRAIL, solid: false });
  balustrade(b, [-11.5, U, -26.55], [-9.05, U, -26.55], { look: RAIL, rail: HANDRAIL });
  balustrade(b, [-9.05, U, -26.55], [-9.05, U, -17.45], { look: RAIL, rail: HANDRAIL });
  balustrade(b, [-9.05, U, -17.45], [-11.5, U, -17.45], { look: RAIL, rail: HANDRAIL });
  // Galleries (their undersides are the hall's lower ceiling there).
  for (const r of [[-11.5, -29, -7, -26.6], [-11.5, -17.4, -7, -15], [-9, -26.6, -7, -17.4]] as const) floorSlab(b, [r[0], r[1], r[2], r[3]], U, MARBLE_STEP, { ceiling: CEILING, th: .3 });
  // A coffered ceiling over the hall at the roof.
  b.section('hall-ceiling', 'ceiling', () => {
    for (let x = -16.5; x <= -7.5; x += 1.5) { const c = b.box([.18, .3, 13.6], [x, R - .45, -22], CEILING, { cast: false });c.userData.ceiling = true; }
    for (let z = -28.5; z <= -15.5; z += 1.5) { const c = b.box([9.6, .3, .18], [-12, R - .45, z], CEILING, { cast: false });c.userData.ceiling = true; }
  });
  chandelier(b, -12.5, R - .3, -22, 1.7);
  // Columns at the gallery corners, a round table with flowers, paintings and sconces.
  for (const z of [-26.6, -17.4]) column(b, -9.05, z, 0, U - .3, .2, { surface: 'marble', rough: .2 });
  b.lathe([[0, 0], [.3, 0], [.15, .1], [.12, .7], [.75, .74], [.75, .8], [0, .8]], [-8.6, 0, -24.8], { surface: 'marble-black', rough: .15 }, 32);
  vase(b, -8.6, .8, -24.8, '#2f5560', .6);b.solid(-8.6, -24.8, 1.5, 1.5, .8, { id: 'hall-table' });
  painting(b, -16.88, 4.6, -22, Math.PI / 2, 3.4, 2.2, 11);
  painting(b, -16.88, 3.2, -26.5, Math.PI / 2, 1.2, 1.5, 12);painting(b, -16.88, 3.2, -17.5, Math.PI / 2, 1.2, 1.5, 13);
  for (const z of [-24.6, -19.4]) sconce(b, -16.9, 4.2, z, Math.PI / 2);
  for (const z of [-28.4, -15.6]) plant(b, -7.7, z, 1.6, { color: '#2f5560', rough: .2 });
  // A grand piano in the nook beside the stair.
  grandPiano(b, -13.3, -18.6, Math.PI / 2);
  b.spot('front-door', -6, -22, { yaw: -Math.PI / 2 });b.spot('grand-stair', -10.5, -22, { yaw: Math.PI / 2 });b.spot('gallery', -8, -22, { y: U, yaw: -Math.PI / 2 });
}

function rooms(b: VenueBuilder) {
  // Dining room.
  diningSet(b, -12, -32, Math.PI / 2, { length: 4, chairs: 10, top: { surface: 'walnut', rough: .25, clear: true, env: .8 }, chair: '#d9cdb8' });
  chandelier(b, -12, U - .05, -32, 1.1);
  b.box([2.4, .9, .5], [-12, .45, -34.55], { surface: 'walnut', rough: .3 });for (const x of [-12.8, -11.2]) b.lathe([[0, 0], [.12, 0], [.14, .3], [.03, .32], [0, .32]], [x, .9, -34.55], BRASS, 12);
  b.solid(-12, -34.55, 2.4, .5, .9, { id: 'sideboard' });
  painting(b, -12, 2.2, -34.83, 0, 2.2, 1.3, 21);painting(b, -16.88, 1.9, -30.2, Math.PI / 2, 1, 1.3, 22);
  // Living room.
  rug(b, -14.4, -12, 4.6, 3.6, 'carpet-blue');
  fireplace(b, -14.4, -14.62, 0);painting(b, -14.4, 2.4, -14.88, 0, 1.8, 1.1, 31);
  sofa(b, -14.4, -10.4, Math.PI, { seats: 3, color: '#ece5d8' });coffeeTable(b, -14.4, -12, 0, 1.4, .8);
  armchair(b, -16.3, -12.2, Math.PI / 2, { color: '#6d4d47' });armchair(b, -12.5, -12.2, -Math.PI / 2, { color: '#6d4d47' });
  floorLamp(b, -16.5, -9.6);plant(b, -7.7, -14.4, 1.5);plant(b, -7.7, -9.7, 1.2);
  b.spot('living-room', -14.4, -12.6, { yaw: 0 });
  // Study.
  bookshelf(b, -25.2, -14.65, 0, 2.6, 3.2);bookshelf(b, -19.2, -14.65, 0, 2.6, 3.2);
  desk(b, -22, -11.2, 0, { w: 1.9, screen: screenMaterial('study'), top: { surface: 'walnut', rough: .3 }, chairColor: '#4a2f26' });
  armchair(b, -25.6, -10, Math.PI * .75, { color: '#4a2f26', surface: 'leather' });armchair(b, -18.4, -10, -Math.PI * .75, { color: '#4a2f26', surface: 'leather' });
  rug(b, -22, -12, 4, 3, 'carpet-red');painting(b, -26.83, 2, -12, Math.PI / 2, 1.1, 1.4, 41);
  b.spot('study-desk', -22, -10.2, { yaw: Math.PI });
  // Kitchen: island with stools, counters along the north wall, a range and a tall larder.
  const counter: Look = { surface: 'oak', color: '#e9e3d8', rough: .5 }, top: Look = { surface: 'marble', rough: .12, env: 1.1 };
  b.box([3.2, .88, 1.2], [-22, .44, -18.4], counter);b.box([3.4, .05, 1.4], [-22, .905, -18.4], top);b.solid(-22, -18.4, 3.4, 1.4, .93, { id: 'island' });
  for (const x of [-23.2, -22, -20.8]) { b.cylinder(.2, .2, .06, [x, .75, -17.2], { color: '#3b3f44', rough: .5 }, { seg: 16 });b.cylinder(.02, .02, .75, [x, .37, -17.2], BRASS, { seg: 6 });b.seat(x, .78, -17.2, Math.PI); }
  for (const [x0, x1] of [[-26.85, -21.2], [-18.8, -17.15]]) b.piece(() => {
    const w = x1 - x0, cx = (x0 + x1) / 2;
    b.box([w, .88, .62], [cx, .44, -21.55], counter);b.box([w, .04, .66], [cx, .9, -21.53], top);b.box([w, .7, .36], [cx, 2.05, -21.7], counter);
    b.solid(cx, -21.55, w, .62, .93, { id: 'counter' });
  });
  b.box([.9, .02, .5], [-24, .93, -21.55], { color: '#121314', rough: .2 });b.box([1, .5, .5], [-24, 2.25, -21.6], { color: '#cfd2d4', rough: .25, metal: .9 });
  b.piece(() => { b.box([.9, 2.3, .65], [-26.4, 1.15, -16], { color: '#d7dadc', rough: .25, metal: .8 });b.solid(-26.4, -16, .9, .65, 2.3, { id: 'larder', kind: 'wall' }); });
  for (const x of [-23, -21]) pendant(b, x, U - .05, -18.4, BRASS);
  vase(b, -22.6, .93, -18.4, '#c9a45c', .3);
  // Pool hall: loungers, plants, and a glass lantern roof (in roof()).
  for (const z of [-28.6, -25.8]) lounger(b, -17.95, z, Math.PI);
  for (const [x, z] of [[-26.2, -34.2], [-26.2, -22.8], [-17.8, -34.2], [-17.8, -22.8]]) plant(b, x, z, 2, { color: '#2f5560', rough: .2 });
  b.spot('indoor-pool', -19.5, -30, { yaw: -Math.PI / 2 });
}

function upperFloor(b: VenueBuilder) {
  floorSlab(b, [-17, -35, -7, -29], U, CARPET, { ceiling: CEILING });
  floorSlab(b, [-27, -15, -7, -9], U, PARQUET, { ceiling: CEILING });
  floorSlab(b, [-27, -22, -17, -15], U, CARPET, { ceiling: CEILING });
  const inner = (a: [number, number], c: [number, number], openings: Opening[], look = PLASTER, outer?: Look, side: 1 | -1 = 1) => partition(b, { a, b: c, y0: U, y1: R, t: .2, inner: look, outer: outer ?? look, outSide: side, openings, trim: true });
  inner([-17, -29], [-7, -29], [{ at: 8, w: 1.1, kind: 'door' }], PLASTER_WARM);
  inner([-17, -15], [-7, -15], [{ at: 8, w: 1.1, kind: 'door' }], PLASTER_WARM);
  inner([-17, -15], [-17, -9], [{ at: 4, w: 1.2, kind: 'door' }], PLASTER_GREEN, PLASTER_BLUE);
  inner([-27, -22], [-17, -22], [{ at: 5, w: 3, kind: 'window', sill: 1, top: 2.6 }], PLASTER_GREEN, { surface: 'tile-white', rough: .3 }, -1);
  inner([-17, -22], [-17, -15], [], PLASTER_GREEN, PLASTER_WARM);
  // Master bedroom.
  // Furniture is placed on its floor: the frame lifts it (and its solids and seats) to the upper storey.
  b.at(0, U, 0, 0, () => {
  bed(b, -12, -33.65, 0, { w: 2.1, color: '#e8e1d4', throw: '#3e4f63' });rug(b, -12, -32.4, 4, 3, 'carpet-blue');
  wardrobe(b, -16.55, -31, Math.PI / 2, 2.4);armchair(b, -8.3, -30.3, -Math.PI * .8, { color: '#a88f72' });
  // Family room: sofa and screen, and the stair to the roof along its north wall.
  sofa(b, -12.5, -10.2, Math.PI, { seats: 4, color: '#3f5368', surface: 'velvet' });coffeeTable(b, -12.5, -11.8, 0, 1.6, .8, { surface: 'walnut', rough: .3 });
  rug(b, -12.5, -11.5, 5, 3.4, 'carpet-sand');armchair(b, -9, -9.9, Math.PI * .9, { color: '#b49a7c' });plant(b, -16.4, -9.6, 1.3);
  bed(b, -22, -20.55, 0, { w: 1.8, color: '#e9e6df', throw: '#6b7f5c' });
  desk(b, -25.9, -11.5, Math.PI / 2, { w: 1.5, papers: false });sofa(b, -21.5, -9.8, Math.PI, { seats: 2, color: '#d8c8ae' });
  outdoorTable(b, -5.8, -22, 2);
  });
  chandelier(b, -12, R - .05, -32, .7);painting(b, -12, U + 2.4, -34.83, 0, 2, 1, 51);
  // It starts in the open middle of the room (near the landing's door) and climbs west, off onto the guest wing's roof.
  stairs(b, { x: -10.6, z: -14.1, dir: 'x-', width: 1.3, y0: U, y1: R, look: OAKF, riser: PLASTER, string: PLASTER });
  balustrade(b, [-10.6, U + .2, -13.42], [-16.6, R + .02, -13.42], { look: { color: '#2a2c2e', rough: .4, metal: .5 }, rail: HANDRAIL, solid: false, iron: true });
  wallScreen(b, -7.17, U + 1.5, -12.3, -Math.PI / 2, 1.8, screenMaterial('family'));
  // Guest suite.
  painting(b, -26.83, U + 1.8, -18.5, Math.PI / 2, 1.3, 1, 61);pendant(b, -22, R - .05, -12.5);
  // Balconies: east over the portico (front), south over the living room terrace.
  floorSlab(b, [-7, -26.5, -4.4, -17.5], U, TRAVERTINE, { ceiling: CEILING, th: .35 });
  balustrade(b, [-4.55, U, -26.4], [-4.55, U, -17.6], { look: STONE, rail: STONE, spacing: .2 });
  for (const z of [-26.4, -17.6]) balustrade(b, [-6.85, U, z], [-4.55, U, z], { look: STONE, rail: STONE, spacing: .2 });
  floorSlab(b, [-16, -9, -8, -7.6], U, TRAVERTINE, { ceiling: STONE, th: .3 });
  balustrade(b, [-15.9, U, -7.7], [-8.1, U, -7.7], { look: STONE, rail: STONE, spacing: .2 });
  for (const x of [-15.9, -8.1]) balustrade(b, [x, U, -8.85], [x, U, -7.7], { look: STONE, rail: STONE, spacing: .2 });
  for (let x = -15.5; x <= -8.5; x += 2.33) b.box([.3, .5, 1.3], [x, U - .55, -8.3], STONE, { round: .05 });
  plant(b, -5.1, -25.8, 1, STONE, U);plant(b, -5.1, -18.2, 1, STONE, U);
  b.spot('front-balcony', -5.5, -22, { y: U, yaw: -Math.PI / 2 });b.spot('south-balcony', -12, -8.3, { y: U, yaw: 0 });b.spot('master-bedroom', -12, -30.5, { y: U, yaw: Math.PI });
}

function portico(b: VenueBuilder) {
  // The portico below the front balcony: columns on a stone floor level with the drive.
  for (const z of [-26, -23.5, -20.5, -18]) column(b, -4.9, z, .1, U - .14, .24, STONE, { order: 'ionic' });
  b.box([2.9, .1, 9], [-5.55, .05, -22], TRAVERTINE);
  for (const z of [-26.3, -17.7]) { b.lathe([[0, 0], [.4, 0], [.45, .2], [.35, .7], [.42, .8], [0, .8]], [-6.6, .1, z], STONE, 20);b.solid(-6.6, z, .9, .9, .9, { id: 'urn' }); }
  sconce(b, -6.82, 2.6, -24, -Math.PI / 2 + Math.PI);sconce(b, -6.82, 2.6, -20, Math.PI / 2);
}

function roof(b: VenueBuilder) {
  const piece = (x0: number, z0: number, x1: number, z1: number) => floorSlab(b, [x0, z0, x1, z1], R, PAVING, { ceiling: CEILING, th: .3 });
  piece(-17, -35, -7, -14.8);piece(-27, -22, -17, -9);piece(-17, -13.4, -7, -9);piece(-10.6, -14.8, -7, -13.4);piece(-17, -14.8, -16.6, -13.4);
  // Parapet with balusters round the terrace, and round the pool hall's glass lantern.
  const P = R;
  balustrade(b, [-26.85, P, -9.15], [-7.15, P, -9.15], { look: STONE, rail: STONE, spacing: .22 });
  balustrade(b, [-7.15, P, -34.85], [-7.15, P, -9.15], { look: STONE, rail: STONE, spacing: .22 });
  balustrade(b, [-26.85, P, -21.9], [-26.85, P, -9.15], { look: STONE, rail: STONE, spacing: .22 });
  balustrade(b, [-17.1, P, -34.85], [-7.15, P, -34.85], { look: STONE, rail: STONE, spacing: .22 });
  balustrade(b, [-26.85, P, -21.9], [-17.1, P, -21.9], { look: STONE, rail: STONE, spacing: .22 });
  balustrade(b, [-17.1, P, -34.85], [-17.1, P, -21.9], { look: STONE, rail: STONE, spacing: .22 });
  balustrade(b, [-16.6, P, -13.3], [-10.6, P, -13.3], { look: STONE, rail: STONE, spacing: .22 });
  // The stair hole's other sides.
  balustrade(b, [-16.6, P, -14.9], [-10.7, P, -14.9], { look: STONE, rail: STONE, spacing: .22 });
  // Glass lantern over the pool hall: a hipped glass roof on iron ribs.
  const gx0 = -27, gx1 = -17, gz0 = -35, gz1 = -22, ridge = 9.2, base = R + .2;
  const glass: Look = { ...GLASS, opacity: .22, side: 'double' };
  const tri = (pts: number[][]) => { const g = new THREE.BufferGeometry();g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));g.computeVertexNormals();return g; };
  const a = [gx0, base, gz0], c = [gx1, base, gz0], d = [gx1, base, gz1], e = [gx0, base, gz1], r0 = [-22, ridge, -30], r1 = [-22, ridge, -27];
  for (const g of [tri([a, r0, c]), tri([d, r1, e]), tri([c, r0, r1, c, r1, d]), tri([e, r1, r0, e, r0, a])]) b.mesh(g, glass, { cast: false });
  const V = (p: number[]) => new THREE.Vector3(p[0], p[1], p[2]);
  // Ribs: hips from the corners, rafters up each slope, the ridge.
  for (const [p, q] of [[a, r0], [c, r0], [d, r1], [e, r1], [r0, r1]]) b.mesh(rib(V(p), V(q)), BRASS, { cast: false });
  for (let i = 1; i < 6; i++) { const x = gx0 + i * (gx1 - gx0) / 6;b.mesh(rib(V([x, base, gz0]), V(r0)), IRON, { cast: false });b.mesh(rib(V([x, base, gz1]), V(r1)), IRON, { cast: false }); }
  for (const z of [-33, -31, -29, -27, -25, -23.5]) for (const x of [gx0, gx1]) { const zz = Math.min(-27, Math.max(-30, z));b.mesh(rib(V([x, base, z]), V([-22, ridge, zz])), IRON, { cast: false }); }
  b.box([10.2, .25, 13.2], [-22, R + .08, -28.5], STONE);
  b.solid(-22, -28.5, 10, 13, ridge, { baseY: R - .3, kind: 'building', id: 'lantern' });
  // Roof terrace: loungers, a table under a pergola, planters, and the top of the stair under a little glass canopy.
  b.at(0, R, 0, 0, () => {
    for (const x of [-15, -13, -11]) lounger(b, x, -32.6, 0, '#f4efe4');
    parasol(b, -9, -32.4, '#efe6d2');
    outdoorTable(b, -22, -12, 4);
    const timber: Look = { surface: 'oak', color: '#c8a77f', rough: .6 };
    for (const [x, z] of [[-25.5, -14.5], [-18.5, -14.5], [-25.5, -9.8], [-18.5, -9.8]]) { b.box([.18, 2.6, .18], [x, 1.3, z], timber);b.solid(x, z, .2, .2, 2.6, { id: 'pergola', kind: 'wall' }); }
    for (let x = -25.8; x <= -18.2; x += .5) b.box([.08, .16, 5.2], [x, 2.68, -12.15], timber);
    for (const z of [-14.5, -9.8]) b.box([7.4, .2, .16], [-22, 2.5, z], timber);
    for (const [x, z] of [[-26.2, -21.3], [-17.8, -21.3], [-7.8, -15.4], [-7.8, -28]]) { b.box([1.2, .6, 1.2], [x, .3, z], STONE);hedge(b, x, z, 1, 1, .35, false);b.solid(x, z, 1.2, 1.2, .95, { id: 'planter' }); }
    sofa(b, -9.6, -24, -Math.PI / 2, { seats: 3, color: '#f0ebe0' });sofa(b, -13.6, -24, Math.PI / 2, { seats: 3, color: '#f0ebe0' });coffeeTable(b, -11.6, -24, Math.PI / 2, 1.4, .8, { surface: 'travertine', rough: .5 });
  });
  // The seats above were given floor-relative heights; the frame lifted them to the roof.
  b.spot('roof-terrace', -12, -20, { y: R, yaw: Math.PI });
}
function rib(from: THREE.Vector3, to: THREE.Vector3) {
  const dir = to.clone().sub(from), len = dir.length(), g = new THREE.BoxGeometry(.05, .07, len);
  const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), dir, new THREE.Vector3(0, 1, 0));g.applyMatrix4(m);g.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);return g;
}

/** Forecourt: lawns, the fountain garden, trees, lamps, the gatehouse, garage and parked cars, the garden wall. */
function forecourt(b: VenueBuilder) {
  b.section('forecourt', 'static', () => {
    fountain(b, -14, 10, 3.2);
    for (const [x, z, w, d] of [[-21.5, 4.5, .9, 5], [-21.5, 15.5, .9, 5], [-6.5, 4.5, .9, 5], [-6.5, 15.5, .9, 5], [-18.5, 2.5, 5, .9], [-9.5, 2.5, 5, .9], [-18.5, 17.5, 5, .9], [-9.5, 17.5, 5, .9]]) hedge(b, x, z, w, d, 1.05);
    for (const [x, z] of [[-20.2, 3.8], [-7.8, 3.8], [-20.2, 16.2], [-7.8, 16.2]]) topiary(b, x, z);
    for (const [x, z, yaw] of [[-14, 5, Math.PI], [-14, 15, 0], [-19.2, 10, -Math.PI / 2]]) b.at(x, 0, z, 0, () => bench(b, 0, 0, yaw));
    // Trees round the lawns; a line of lamps up the drive.
    for (const [i, [x, z]] of ([[-27, 23], [-27, 16], [-27, 8], [-26.5, -1.5], [-20, 23], [-11, 23.2], [26.5, 23], [26.5, 16.5], [12, 23.2], [20, 23.2], [9, -1.8], [26.8, -2.2]] as const).entries()) tree(b, x, z, 5.5 + (i % 3) * .8, i);
    for (let z = 22; z >= -34; z -= 8) for (const s of [-1, 1]) if (!(z < -5 && s < 0 && z > -28)) lampPost(b, s * 4.3, z);
    // Gatehouse by the main gates.
    b.section('gatehouse', 'wall', () => gatehouse(b, 7.5, 23.2));
    // Garage with three bays, and cars on the apron.
    b.section('garage', 'wall', () => garage(b));
    car(b, 15.5, 5, Math.PI / 2, '#1d2c3c', 'saloon');car(b, 15.5, 9, Math.PI / 2, '#e9e7e2', 'suv');
  });
  b.section('garden-wall', 'static', () => {
    const wallLook: Look = { surface: 'ashlar', color: '#e7dcc8', rough: .85 };
    for (const s of [-1, 1]) {
      const x0 = s * 3.35, x1 = s * 29.8, cx = (x0 + x1) / 2, w = Math.abs(x1 - x0);
      b.box([w, 2.2, .4], [cx, 1.1, -5], wallLook);b.box([w + .1, .12, .52], [cx, 2.26, -5], STONE);
      for (let x = x0; Math.abs(x) <= 29.8; x += s * 6.5) { b.box([.6, 2.6, .6], [x, 1.3, -5], STONE);b.box([.72, .1, .72], [x, 2.65, -5], STONE);b.lathe([[0, 0], [.16, 0], [.22, .14], [.1, .3], [.14, .42], [0, .5]], [x, 2.7, -5], STONE, 12); }
    }
    for (const s of [-1, 1]) { b.box([.75, 3.4, .75], [s * 3.35, 1.7, -5], STONE);b.box([.9, .14, .9], [s * 3.35, 3.47, -5], STONE);b.sphere(.26, [s * 3.35, 3.8, -5], STONE, { seg: 14 }); }
    b.box([7.4, .3, .3], [0, 3.55, -5], IRON);
    for (let x = -3.1; x <= 3.1; x += .25) b.cylinder(.012, .012, .5, [x, 3.9, -5], IRON, { seg: 4, cast: false });
  });
  // The iron wings either side of Play's gate (taken away for getaway missions, when the gate is 6 m wide).
  b.section('gate-wings', 'static', () => { for (const s of [-1, 1]) { ironPanel(b, s * 2.23, -5, 1.55, 2.6); } });
  b.spot('fountain', -14, 6, { yaw: 0 });b.spot('forecourt', 0, 12, { yaw: 0 });b.spot('garden-gate', 0, -3.5, { yaw: 0 });
}
function ironPanel(b: VenueBuilder, x: number, z: number, w: number, h: number) {
  b.box([w, .08, .06], [x, .3, z], IRON);b.box([w, .08, .06], [x, h - .2, z], IRON);
  for (let i = 0; i <= Math.round(w / .14); i++) { const px = x - w / 2 + i * w / Math.round(w / .14);b.box([.025, h - .1, .025], [px, h / 2, z], IRON, { cast: false });b.cylinder(0, .03, .12, [px, h + .02, z], BRASS, { seg: 4, cast: false }); }
  const t = new THREE.TorusGeometry(w * .22, .02, 6, 24);t.translate(x, h * .6, z);b.mesh(t, BRASS, { cast: false });
}
function gatehouse(b: VenueBuilder, x: number, z: number) {
  b.at(x, 0, z, 0, () => {
    wall(b, { a: [-2, -1.6], b: [2, -1.6], y1: 2.8, t: .25, inner: PLASTER, outer: STUCCO, outSide: -1, openings: [{ at: 2, w: 1.6, kind: 'window', sill: 1, top: 2.2 }] });
    wall(b, { a: [-2, 1.6], b: [2, 1.6], y1: 2.8, t: .25, inner: PLASTER, outer: STUCCO, outSide: 1, openings: [] });
    wall(b, { a: [-2, -1.6], b: [-2, 1.6], y1: 2.8, t: .25, inner: PLASTER, outer: STUCCO, outSide: -1, openings: [{ at: 1.6, w: 1.6, kind: 'window', sill: 1, top: 2.2 }] });
    wall(b, { a: [2, -1.6], b: [2, 1.6], y1: 2.8, t: .25, inner: PLASTER, outer: STUCCO, outSide: 1, openings: [{ at: 1.2, w: .95, kind: 'door', shut: true }] });
    hipRoof(b, 0, 2.8, 0, 4.8, 3.9, 1.3, ROOF_TILE);
    b.box([4.3, .03, 3.5], [0, .015, 0], TILE_W, { cast: false });
    b.box([1.6, .78, .6], [-.6, .39, -1.1], { color: '#41464b', rough: .5 });
    b.solid(0, 0, 4.3, 3.45, 2.8, { kind: 'building', id: 'gatehouse' });
  });
}
function garage(b: VenueBuilder) {
  b.at(26, 0, 8, 0, () => {
    const W = 7.4, D = 10.4;
    wall(b, { a: [-W / 2, -D / 2], b: [W / 2, -D / 2], y1: 3.4, t: .3, inner: PLASTER, outer: STUCCO, outSide: -1, openings: [] });
    wall(b, { a: [-W / 2, D / 2], b: [W / 2, D / 2], y1: 3.4, t: .3, inner: PLASTER, outer: STUCCO, outSide: 1, openings: [] });
    wall(b, { a: [W / 2, -D / 2], b: [W / 2, D / 2], y1: 3.4, t: .3, inner: PLASTER, outer: STUCCO, outSide: 1, openings: [] });
    // Three bays facing the drive, with panelled up-and-over doors.
    const front = -W / 2;
    for (const [i, z] of [-3.4, 0, 3.4].entries()) {
      b.box([.3, 3.4, .4], [front, 1.7, z - 1.7], STUCCO);
      b.box([.12, 2.5, 2.9], [front + .02, 1.25, z], { color: '#e9e4da', rough: .55 });
      for (let k = 0; k < 6; k++) b.box([.14, .03, 2.8], [front, .25 + k * .42, z], { color: '#d6d0c4', rough: .6 }, { cast: false });
      b.box([.3, .9, 3.2], [front, 2.95, z], STUCCO);
      if (i === 2) b.box([.3, 3.4, .4], [front, 1.7, z + 1.7], STUCCO);
    }
    hipRoof(b, 0, 3.4, 0, W + .8, D + .8, 1.6, ROOF_TILE);
    for (const z of [-3.4, 0, 3.4]) sconce(b, front - .17, 2.75, z - 1.55, -Math.PI / 2);
    b.solid(0, 0, W, D, 3.4, { kind: 'building', id: 'garage' });
  });
}
/** A hipped tiled roof over a w × d footprint centred at (x, z), eaves at y. */
export function hipRoof(b: VenueBuilder, x: number, y: number, z: number, w: number, d: number, h: number, look: Look) {
  const ridge = Math.max(0, (Math.max(w, d) - Math.min(w, d)) / 2), alongX = w >= d;
  const g = new THREE.ConeGeometry(1, 1, 4, 1, false, Math.PI / 4);g.scale(Math.SQRT1_2 * 2, 1, Math.SQRT1_2 * 2);
  // A pyramid stretched along its long side becomes a hip roof (good enough at these sizes).
  g.scale(w / 2, h, d / 2);g.translate(x, y + h / 2, z);
  const uv = g.attributes.uv;for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 1.2, uv.getY(i) * h / .6);
  void ridge;void alongX;
  b.mesh(g, look);
  b.box([w + .1, .2, d + .1], [x, y + .05, z], { color: '#f2efe8', rough: .6 });
}

/** The pool garden: pool, loungers, parasols, palms, pergola dining, gazebo and the pool house. */
function poolGarden(b: VenueBuilder, opts: VenueOptions) {
  void opts;
  b.section('pool-garden', 'static', () => {
    poolBasin(b, 9, -26, 23, -17, 1.6);
    // Steps into the pool at the shallow end.
    for (let i = 0; i < 4; i++) b.box([2.4, .02, .35], [21.6, -.35 - i * .3, -24.9 + i * .35], { surface: 'pool-tile', rough: .2 }, { cast: false });
    for (let i = 0; i < 6; i++) { const x = 10.6 + i * 2.25;lounger(b, x, -28.6, 0);if (i % 2 === 0) parasol(b, x + 1.12, -29.4, i % 4 === 0 ? '#f1ece1' : '#2f5d74', 1.3); }
    for (const [x, z] of [[6.5, -14.8], [25.8, -14.8], [6.5, -27.8], [25.8, -27.8], [6.5, -21], [25.8, -21]]) palm(b, x, z, 6.2);
    // Pergola dining terrace.
    const timber: Look = { surface: 'oak', color: '#c8a77f', rough: .6 };
    for (const [x, z] of [[9, -12.5], [19, -12.5], [9, -7.8], [19, -7.8]]) { b.box([.22, 2.8, .22], [x, 1.4, z], timber);b.solid(x, z, .24, .24, 2.8, { id: 'pergola', kind: 'wall' }); }
    for (let x = 8.6; x <= 19.4; x += .55) b.box([.08, .16, 5.4], [x, 2.88, -10.15], timber, { cast: x % 1.1 < .55 });
    for (const z of [-12.5, -7.8]) b.box([10.6, .22, .18], [14, 2.7, z], timber);
    for (let i = 0; i < 10; i++) b.sphere(.05, [9.5 + i * 1.05, 2.55 + Math.sin(i) * .05, -10.2], { color: '#fff2d6', emissive: '#ffd58a', glow: 2.2 }, { seg: 6, cast: false });
    outdoorTable(b, 11.5, -10.2, 4);outdoorTable(b, 16.5, -10.2, 4);
    gazebo(b, 9, -33);
    b.section('pool-house', 'wall', () => poolHouse(b));
  });
  b.spot('pool', 16, -14.8, { yaw: Math.PI });b.spot('pool-house', 25.5, -32, { yaw: Math.PI });b.spot('gazebo', 9, -33, { yaw: 0 });
}
function gazebo(b: VenueBuilder, x: number, z: number) {
  const r = 2.6, white: Look = { color: '#f4f1ea', rough: .5 };
  b.cylinder(r + .3, r + .4, .3, [x, .15, z], TRAVERTINE, { seg: 8 });b.solid(x, z, 2, 2, .3, { id: 'gazebo-floor' });
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8;column(b, x + Math.cos(a) * r, z + Math.sin(a) * r, .3, 2.7, .11, white); }
  const ring = new THREE.TorusGeometry(r, .14, 8, 8);ring.rotateX(Math.PI / 2);ring.rotateY(Math.PI / 8);ring.translate(x, 3.1, z);b.mesh(ring, white);
  b.lathe([[r + .35, 0], [r * .7, .9], [r * .25, 1.6], [.12, 1.9], [.05, 2.25], [0, 2.3]], [x, 3.15, z], { color: '#7d9aa0', rough: .5, metal: .4 }, 8);
  b.cylinder(.25, .25, .9, [x, .75, z], white, { seg: 16 });b.cylinder(.7, .7, .05, [x, 1.2, z], { surface: 'marble', rough: .15 }, { seg: 24 });
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2;b.at(x + Math.sin(a) * 1.45, .3, z + Math.cos(a) * 1.45, a + Math.PI, () => chair(b, 0, 0, 0, '#e9e2d3')); }
}
function poolHouse(b: VenueBuilder) {
  b.at(25.4, 0, -34.6, 0, () => {
    const W = 8.6, D = 6;
    wall(b, { a: [-W / 2, -D / 2], b: [W / 2, -D / 2], y1: 3.3, t: .3, inner: PLASTER, outer: STUCCO, outSide: -1, openings: [] });
    wall(b, { a: [-W / 2, -D / 2], b: [-W / 2, D / 2], y1: 3.3, t: .3, inner: PLASTER, outer: STUCCO, outSide: -1, openings: [{ at: 3, w: 1.6, kind: 'window', sill: 1, top: 2.4 }] });
    wall(b, { a: [W / 2, -D / 2], b: [W / 2, D / 2], y1: 3.3, t: .3, inner: PLASTER, outer: STUCCO, outSide: 1, openings: [] });
    for (const x of [-W / 2 + .3, -1.4, 1.4, W / 2 - .3]) column(b, x, D / 2 - .2, 0, 3.3, .17, STONE);
    b.box([W + .4, .4, .5], [0, 3.1, D / 2 - .2], STONE);
    hipRoof(b, 0, 3.3, 0, W + 1, D + 1, 1.5, ROOF_TILE);
    b.box([W, .03, D], [0, .015, 0], { surface: 'tile-white', rough: .3 }, { cast: false });
    // Bar counter with stools, shelves of bottles, a sofa.
    b.box([3.6, 1.05, .6], [1.6, .525, -1.4], { surface: 'walnut', rough: .35 });b.box([3.8, .05, .75], [1.6, 1.07, -1.35], { surface: 'marble', rough: .15 });
    b.solid(1.6, -1.4, 3.8, .75, 1.1, { id: 'bar' });
    for (let i = 0; i < 4; i++) { const x = .2 + i * .95;b.cylinder(.19, .19, .06, [x, .78, -.6], { color: '#2b2d30' }, { seg: 14 });b.cylinder(.02, .02, .78, [x, .39, -.6], BRASS, { seg: 6 });b.seat(x, .81, -.6, Math.PI); }
    for (let i = 0; i < 12; i++) b.lathe([[0, 0], [.04, 0], [.04, .18], [.015, .24], [0, .26]], [.2 + i * .28, 1.6, -2.7], { color: ['#2c5b3c', '#7b2d26', '#c9a45c'][i % 3], rough: .1, opacity: .85 }, 8, { cast: false });
    b.box([3.6, .04, .3], [1.6, 1.58, -2.7], { surface: 'walnut' });
    sofa(b, -2.6, -2, 0, { seats: 2, color: '#f2ede2' });plant(b, -3.9, 2.2, 1.3);
  });
}

/** Perimeter: iron fence and main gates on the south, a stone wall elsewhere, the service gate in the north wall. */
function perimeter(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = MANSION_BOUNDS;
  b.section('perimeter-south', 'wall', () => {
    ironFence(b, [minX, maxZ], [-3.6, maxZ], 2.5);ironFence(b, [3.6, maxZ], [maxX, maxZ], 2.5);
    // Main gates (shut), between tall piers with lanterns.
    for (const s of [-1, 1]) {
      b.box([1, 3.4, 1], [s * 4.1, 1.7, maxZ], STONE);b.box([1.15, .16, 1.15], [s * 4.1, 3.48, maxZ], STONE);
      b.cylinder(.18, .14, .5, [s * 4.1, 3.85, maxZ], { color: '#fff4dc', emissive: '#ffd99a', glow: 1.4, opacity: .9 }, { seg: 8, cast: false });b.lathe([[0, 0], [.22, 0], [.1, .2], [0, .3]], [s * 4.1, 4.1, maxZ], IRON, 8);
      ironPanel(b, s * 1.8, maxZ, 3.6, 2.9);
    }
    const arc = new THREE.TorusGeometry(3.6, .04, 6, 32, Math.PI);arc.scale(1, .25, 1);arc.translate(0, 2.9, maxZ);b.mesh(arc, IRON, { cast: false });
    b.cylinder(.35, .35, .04, [0, 3.35, maxZ], BRASS, { rx: Math.PI / 2, seg: 24, cast: false });
  });
  b.section('service-gate', 'static', () => {
    const look: Look = { surface: 'ashlar', color: '#e4d9c5', rough: .85 };
    const stoneWall = (a: [number, number], c: [number, number], skipFrom?: number, skipTo?: number) => {
      const alongX = a[1] === c[1], len = alongX ? c[0] - a[0] : c[1] - a[1];
      const segs = skipFrom !== undefined ? [[0, skipFrom], [skipTo!, len]] : [[0, len]];
      for (const [u0, u1] of segs) {
        const m = (u0 + u1) / 2, l = u1 - u0;
        b.box(alongX ? [l, 2.7, .4] : [.4, 2.7, l], alongX ? [a[0] + m, 1.35, a[1]] : [a[0], 1.35, a[1] + m], look);
        b.box(alongX ? [l + .1, .12, .55] : [.55, .12, l + .1], alongX ? [a[0] + m, 2.76, a[1]] : [a[0], 2.76, a[1] + m], STONE);
      }
    };
    b.section('perimeter-west', 'wall', () => stoneWall([minX, minZ], [minX, maxZ]));b.section('perimeter-east', 'wall', () => stoneWall([maxX, minZ], [maxX, maxZ]));
    b.section('perimeter-north', 'wall', () => stoneWall([minX, minZ], [maxX, minZ], 26.6, 33.4));
    for (const s of [-1, 1]) { b.box([.8, 3.2, .8], [s * 3.4, 1.6, minZ], STONE);b.sphere(.24, [s * 3.4, 3.45, minZ], STONE, { seg: 12 }); }
    ironPanel(b, -1.5, minZ, 3, 2.6);ironPanel(b, 1.5, minZ, 3, 2.6);
  });
  b.spot('main-gates', 0, 23, { yaw: 0 });b.spot('service-gate', 0, -35, { yaw: Math.PI });
}

/** Studio only: the world beyond the walls (lanes, fields, trees, distant hills). */
function surroundings(b: VenueBuilder) {
  b.section('surroundings', 'static', () => {
    const { minX, maxX, minZ, maxZ } = MANSION_BOUNDS;
    b.slab([[-240, -240], [240, -240], [240, 240], [-240, 240]], -.1, .06, { surface: 'grass', color: '#c6d2ad', rough: 1 }, [rectPath(minX, minZ, maxX, maxZ)]);
    b.box([480, .02, 9], [0, -.03, maxZ + 6], { surface: 'asphalt', rough: .9 }, { cast: false });
    b.box([480, .03, 1.8], [0, -.02, maxZ + 1.3], PAVING, { cast: false });
    for (let i = 0; i < 26; i++) {
      const side = i % 4, t = (i * 37 % 100) / 100;
      const [x, z] = side === 0 ? [minX - 5 - (i % 3) * 3, minZ + t * (maxZ - minZ)] : side === 1 ? [maxX + 5 + (i % 3) * 3, minZ + t * (maxZ - minZ)] : side === 2 ? [minX + t * (maxX - minX), minZ - 5 - (i % 3) * 3] : [minX - 30 + t * 120, maxZ + 16 + (i % 3) * 4];
      tree(b, x, z, 6 + (i % 4), i + 3);
    }
  });
  // Seats and solids from the surroundings don't concern Play (which never builds them).
}

/** Ara Play's mission layout for the mansion: these points pass the mission's route checks. */
export const MANSION_PLAY = {
  gate: { x: 0, z: -5 },
  starts: [{ x: -23.5, z: 20 }, { x: 18, z: 18 }, { x: -23.5, z: 20 }],
  keys: [{ x: -17, z: -2 }, { x: 17, z: -2 }, { x: -17, z: -3.3 }],
  exits: [{ x: 14, z: -35.5 }, { x: 0, z: -34 }, { x: -18, z: -36.6 }],
  patrol: [{ x: 0, z: -12 }, { x: 16, z: -12.8 }, { x: 1, z: -30 }, { x: -28.5, z: -20 }],
  guards: [{ x: 5.5, z: -12 }, { x: 18, z: -31.5 }, { x: -12, z: -6.5 }],
  enemySpawns: [{ x: 12, z: -14.5 }, { x: 2, z: -16 }, { x: -20, z: -6.4 }, { x: -28.5, z: -26 }, { x: 18, z: -31 }, { x: 0, z: -26 }],
  captives: [{ x: -8.2, z: -19.6 }, { x: 24.5, z: -35.6 }, { x: -22.4, z: -13 }],
  supplyRows: [-14, -31, 1, -7, 8, -24, 19],
  supplyLanes: [-12, 12, 6, -6, 20, -20],
};
