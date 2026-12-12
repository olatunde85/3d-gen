/**
 * The bank: a classical city bank on a plaza, built in code and shared by Studio (the `bank` set) and Ara Play (the
 * `bank` mission location).
 *
 * Plan (metres; +z is south, toward the street):
 * - Street (z 10…26): shopfronts across the road, a pavement, the road with parked cars, bollards.
 * - Plaza (z -5…10): steps and a portico of columns before the bank, flagpoles, benches, ATMs in the front wall.
 * - The bank (x -27…-4, z -36…-5). Ground floor: the double-height banking hall (teller counter with glass screens,
 *   queue ropes, waiting seats, personal bankers' desks, chandeliers under a skylight); behind it the vault (a round
 *   door, safe-deposit boxes, cash and gold), the security room (camera monitors), the staff office and the stair hall.
 *   Upper floor: boardroom, director's office (windows over the hall), open office. Roof: helipad, plant, the skylight.
 * - Secure yard east of the service lane (x 3…30, z -40…-5): guard booth, armoured vans, the loading dock, staff parking.
 * - Service lane up the middle (Play's mission gate at z -5), back alley and gate on the north side.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look, type Rect } from './kit';
import { wall, floorSlab, stairs, balustrade, column, GLASS, IRON, BRASS, CHROME, type Opening } from './architecture';
import { sofa, armchair, coffeeTable, rug, desk, bookshelf, chandelier, pendant, painting, plant, tree, lampPost, bench, car, wallScreen, monitor, officeChair, floorLamp } from './furniture';
import { screenMaterial } from './screens';
import type { VenueOptions } from './mansion';

export const BANK_BOUNDS: Rect = { minX: -30, maxX: 30, minZ: -40, maxZ: 26 };
const U = 4.2, R = 8.4;
const STONE: Look = { surface: 'ashlar', color: '#e8e2d6', rough: .8 };
const STONE_DARK: Look = { surface: 'ashlar', color: '#bdb5a6', rough: .85 };
const PLASTER: Look = { surface: 'plaster', color: '#f1ede5', rough: .92 };
const PLASTER_GREEN: Look = { surface: 'plaster', color: '#d3dccf', rough: .92 };
const PLASTER_GREY: Look = { surface: 'plaster', color: '#d9dcdf', rough: .92 };
const CEILING: Look = { surface: 'plaster', color: '#f7f4ee', rough: .95, emissive: '#fff6e8', glow: .22 };
const MARBLE: Look = { surface: 'marble', rough: .1, env: 1.3 };
const MARBLE_DARK: Look = { surface: 'marble-black', rough: .12, env: 1.2 };
const MARBLE_FLOOR: Look = { surface: 'marble-check', color: '#e9e4da', rough: .1, env: 1.2 };
const WALNUT: Look = { surface: 'walnut', rough: .3 };
const STEEL: Look = { surface: 'brushed', color: '#b9bec3', rough: .32, metal: .9 };
const STEEL_DARK: Look = { surface: 'brushed', color: '#6d757c', rough: .4, metal: .85 };
const CONCRETE: Look = { surface: 'concrete', color: '#c9c6bf', rough: .9 };
const PAVING: Look = { surface: 'paving', color: '#d8d3c8', rough: .85 };
const ASPHALT: Look = { surface: 'asphalt', rough: .9 };
const BRICK: Look = { surface: 'brick', color: '#c48a6c', rough: .9 };
const CARPET: Look = { surface: 'carpet-blue', rough: .95 };
const PAINT_LINE: Look = { color: '#f1efe6', rough: .7 };
const YELLOW: Look = { color: '#e3b72f', rough: .6 };

export function buildBank(opts: VenueOptions = {}) {
  const b = new VenueBuilder('bank', !opts.measure);walls = 0;
  ground(b);
  street(b);
  plaza(b);
  building(b);
  yard(b);
  perimeter(b);
  if (!opts.play) surroundings(b);
  b.regions.push(
    { id: 'road', kind: 'road', bounds: [-30, 10, 30, 20], y: 0 },
    { id: 'service-lane', kind: 'road', bounds: [-3.5, -40, 3.5, 10], y: 0 },
    { id: 'banking-hall', kind: 'court', bounds: [-27, -19, -4, -5], y: 0 },
    { id: 'roof', kind: 'court', bounds: [-27, -36, -4, -19], y: R },
  );
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { ...BANK_BOUNDS };
  g.userData.performanceBounds = { ...BANK_BOUNDS };
  g.userData.waterAreas = [];
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

let walls = 0;
/** A wall in a section of its own: cut away (Studio) or faded (Play) alone when it hides the cast. */
function cutWall(b: VenueBuilder, spec: Parameters<typeof wall>[1]) { b.section(`wall-${++walls}`, 'wall', () => wall(b, spec)); }

function ground(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = BANK_BOUNDS;
  b.box([maxX - minX, .06, maxZ - minZ], [0, -.03, (minZ + maxZ) / 2], CONCRETE, { cast: false });
  // Plaza and pavements in granite paving; the road and the service lane in asphalt.
  b.box([60, .02, 15], [0, .01, 2.5], PAVING, { cast: false });
  b.box([60, .02, 6], [0, .01, 23], PAVING, { cast: false });
  b.box([60, .02, 10], [0, .005, 15], ASPHALT, { cast: false });
  b.box([7, .02, 35], [0, .005, -22.5], ASPHALT, { cast: false });
  for (const z of [10, 20]) b.box([60, .12, .3], [0, .06, z], { surface: 'concrete', color: '#bfbab0' }, { cast: false });
  for (let x = -28; x < 30; x += 4) b.box([2, .005, .15], [x, .013, 15], PAINT_LINE, { cast: false });
  // Zebra crossing from the pavement to the plaza.
  for (let i = 0; i < 8; i++) b.box([.5, .005, 9.4], [-9.5 + i * 1, .014, 15], PAINT_LINE, { cast: false });
  // Yard: concrete, with parking bays and a hatched loading zone.
  b.box([26.6, .02, 35], [16.7, .008, -22.5], CONCRETE, { cast: false });
  for (let i = 0; i <= 4; i++) b.box([.12, .005, 5], [18 + i * 2.8, .02, -14], PAINT_LINE, { cast: false });
  for (let i = 0; i < 10; i++) b.box([.2, .005, 3], [9 + i * .6, .02, -29], YELLOW, { cast: false, ry: .6 });
  // The back alley.
  b.box([60, .02, 4], [0, .012, -38], { surface: 'asphalt', color: '#9b9a96' }, { cast: false });
}

/** The road, its parked cars and the shopfronts across it. */
function street(b: VenueBuilder) {
  b.section('street', 'static', () => {
    car(b, -24, 12, Math.PI / 2, '#8a1f24', 'saloon');car(b, -15, 12, Math.PI / 2, '#d9d6cf', 'suv');
    car(b, 12, 18, -Math.PI / 2, '#20324a', 'saloon');car(b, 22, 18, -Math.PI / 2, '#5d6d55', 'van');
    for (let x = -28; x <= 28; x += 2.5) if (Math.abs(x) > 4) { b.cylinder(.11, .13, .9, [x, .45, 9.4], STEEL_DARK, { seg: 10 });b.cylinder(.12, .12, .05, [x, .92, 9.4], STEEL, { seg: 10 });b.solid(x, 9.4, .3, .3, .9, { id: 'bollard', kind: 'wall' }); }
    for (const x of [-26, -14, 9, 21]) lampPost(b, x, 20.6, 5);
    // A bus shelter on the far pavement.
    b.at(15, 0, 22.5, Math.PI, () => {
      for (const x of [-1.8, 1.8]) b.box([.08, 2.5, .08], [x, 1.25, .6], STEEL);b.box([4, .08, 1.6], [0, 2.52, 0], STEEL_DARK);
      b.box([3.7, 2.2, .03], [0, 1.25, .7], { ...GLASS, opacity: .2 });b.box([3.4, .06, .4], [0, .48, .4], WALNUT);
      for (const x of [-1, 0, 1]) b.seat(x, .5, .35, 0);
      b.box([1.1, 1.8, .1], [2.2, 1.1, .7], { color: '#e4e0d6', emissive: '#fff6e0', glow: .35 });
      b.solid(0, .4, 3.9, 1, 2.5, { id: 'shelter' });
    });
  });
}

/** The plaza: steps, the portico, flagpoles, benches, planters, lamps and the ATMs. */
function plaza(b: VenueBuilder) {
  b.section('plaza', 'static', () => {
    // Steps across the bank's front, between its portico columns.
    for (let i = 0; i < 3; i++) { const d = 2.6 - i * .8;b.box([22, .15, d], [-15.5, .075 + i * .15, -5 + d / 2], STONE);b.solid(-15.5, -5 + d / 2, 22, d, .15 * (i + 1), { id: 'front-step' }); }
    for (const x of [-24.5, -20.5, -10.5, -6.5]) column(b, x, -3.6, .45, 7.4, .36, STONE, { order: 'ionic' });
    // Entablature and pediment over the columns.
    b.box([20, .9, 2.2], [-15.5, 8.3, -4], STONE);b.box([20.6, .25, 2.5], [-15.5, 8.85, -4], STONE);
    const s = new THREE.Shape([new THREE.Vector2(-10.3, 0), new THREE.Vector2(10.3, 0), new THREE.Vector2(0, 2.2)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: 2.2, bevelEnabled: false });g.translate(-15.5, 8.95, -5.1);b.mesh(g, STONE);
    // The name over the door: "BANK" in brass letters on the frieze.
    b.panel(5, .7, [-15.5, 8.3, -2.88], letters('BANK'));
    for (const x of [-20, -16, -12]) { b.cylinder(.05, .07, 9, [x, 4.5, 3], STEEL, { seg: 8 });b.box([1.6, 1, .02], [x + .82, 8.3, 3], { color: ['#2f5d74', '#e9e5da', '#a7473e'][(x + 20) / 4], rough: .9, side: 'double' });b.solid(x, 3, .3, .3, 9, { id: 'flagpole', kind: 'wall' }); }
    for (const [x, yaw] of [[-24, 0], [-7, 0]] as const) bench(b, x, 5.5, yaw);
    for (const x of [-26, -5]) { b.box([2, .6, 2], [x, .3, 1.5], STONE_DARK);b.box([1.8, .06, 1.8], [x, .58, 1.5], { color: '#4a3a2c', rough: 1 });plant(b, x, 1.5, 1.6, STONE, .6);b.solid(x, 1.5, 2, 2, .6, { id: 'planter' }); }
    tree(b, 8, 4, 6, 3);tree(b, 24, 4, 6.5, 4);tree(b, -28, 6, 6, 5);
    for (const x of [-20, -11]) lampPost(b, x, 6.5, 4.2);
    // Two cash machines set into the front wall, by the service lane.
    for (const x of [-9.1, -7.9]) atm(b, x, -4.82);
  });
  b.spot('bank-steps', -15.5, -1, { yaw: 0 });b.spot('plaza', -15, 4, { yaw: 0 });b.spot('atm', -8.5, -4.15, { yaw: Math.PI });
}

/** Letters painted in brass on stone, as a texture. */
function letters(text: string) {
  if (typeof document === 'undefined') return new THREE.MeshStandardMaterial({ color: '#c9a45c' });
  const c = document.createElement('canvas');c.width = 512;c.height = 72;const g = c.getContext('2d')!;
  g.fillStyle = '#e8e2d6';g.fillRect(0, 0, 512, 72);g.fillStyle = '#9c7a3c';g.font = '600 54px Georgia, "Times New Roman", serif';g.textAlign = 'center';g.textBaseline = 'middle';
  g.letterSpacing = '22px';g.fillText(text, 256 + 11, 38);g.fillStyle = 'rgba(255,240,200,.35)';g.fillText(text, 256 + 10, 37);
  const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: .5, metalness: .2 });
}

function atm(b: VenueBuilder, x: number, z: number) {
  b.at(x, 0, z, 0, () => {
    b.box([1.2, 2.2, .5], [0, 1.1, .1], STONE_DARK);b.box([.9, 1.5, .1], [0, 1.2, .35], STEEL);
    b.box([.5, .36, .02], [0, 1.55, .41], { color: '#0d2c3c', emissive: '#4fb3e0', glow: .9 });
    b.box([.5, .06, .25], [0, 1.08, .48], STEEL_DARK, { rx: -.4 });b.box([.22, .02, .02], [.18, 1.3, .41], { color: '#111' });
    b.box([.9, .22, .1], [0, 2.05, .36], { color: '#2f5d74', emissive: '#2f5d74', glow: .6 });
    b.solid(0, .2, 1.2, .6, 2.2, { id: 'atm', kind: 'wall' });
  });
}

/** The bank building. */
function building(b: VenueBuilder) {
  shell(b);
  b.section('bank-ground', 'static', () => { floors(b);hall(b);back(b); });
  b.section('bank-upper', 'upper', () => upper(b));
  b.section('bank-roof', 'roof', () => roof(b));
}

function ext(a: [number, number], c: [number, number], y0: number, y1: number, outSide: 1 | -1, openings: Opening[], inner: Look = PLASTER) {
  return { a, b: c, y0, y1, t: .35, inner, outer: STONE, outSide, openings, trim: true };
}
function shell(b: VenueBuilder) {
  const tall = (at: number, w = 2): Opening => ({ at, w, kind: 'window', sill: 1, top: 3.6 });
  const up = (at: number, w = 1.6): Opening => ({ at, w, kind: 'window', sill: .9, top: 3.2 });
  // Each face carries its own rusticated base, floor band and cornice, so it is cut away with its wall.
  const bands = (side: 'south' | 'north' | 'east' | 'west') => {
    for (const [y, h, out, look] of [[.4, .8, .12, STONE_DARK], [U, .3, .3, STONE], [R - .1, .5, .55, STONE], [R + .55, .8, .25, STONE]] as [number, number, number, Look][]) {
      if (side === 'south') b.box([23 + out * 2, h, out], [-15.5, y, -5 + out / 2 - .02], look);
      if (side === 'north') b.box([23 + out * 2, h, out], [-15.5, y, -36 - out / 2 + .02], look);
      if (side === 'east') b.box([out, h, 31], [-4 + out / 2 - .02, y, -20.5], look);
      if (side === 'west') b.box([out, h, 31], [-27 - out / 2 + .02, y, -20.5], look);
    }
  };
  b.section('wall-south', 'wall', () => {
    wall(b, ext([-27, -5], [-4, -5], 0, U, 1, [tall(3), tall(7), { at: 11, w: 2.6, kind: 'double', shut: true }, tall(15), tall(19)]));
    wall(b, ext([-27, -5], [-4, -5], U, R, 1, [up(3, 2), up(7, 2), { at: 11, w: 3, kind: 'window', sill: .4, top: 3.4 }, up(15, 2), up(19, 2)]));
    bands('south');
  });
  b.section('wall-east', 'wall', () => {
    wall(b, ext([-4, -36], [-4, -5], 0, U, 1, [tall(5, 1.4), { at: 9, w: 1.2, kind: 'door' }, { at: 23, w: 2.2, kind: 'glass' }, tall(27.6, 1.6)]));
    wall(b, ext([-4, -36], [-4, -5], U, R, 1, [up(4), up(10), up(14), up(20), up(26)]));
    bands('east');
  });
  b.section('wall-west', 'wall', () => {
    wall(b, ext([-27, -36], [-27, -5], 0, U, -1, [tall(23), tall(27)]));
    wall(b, ext([-27, -36], [-27, -5], U, R, -1, [up(5), up(10), up(14), up(23), up(27)]));
    bands('west');
  });
  b.section('wall-north', 'wall', () => {
    wall(b, ext([-27, -36], [-4, -36], 0, U, -1, [tall(5, 1.2), tall(17, 1.4)]));
    wall(b, ext([-27, -36], [-4, -36], U, R, -1, [up(4), up(9), up(14), up(19)]));
    bands('north');
  });
  b.section('bank-corners', 'static', () => { for (const [x, z] of [[-27, -36], [-4, -36], [-27, -5], [-4, -5]]) b.box([.9, R, .9], [x, R / 2, z], STONE); });
}

function floors(b: VenueBuilder) {
  const floor = (x0: number, z0: number, x1: number, z1: number, look: Look) => b.box([x1 - x0, .03, z1 - z0], [(x0 + x1) / 2, .015, (z0 + z1) / 2], look, { cast: false });
  floor(-27, -19, -4, -5, MARBLE_FLOOR);floor(-27, -36, -15, -19, { surface: 'tile-white', color: '#d6d8da', rough: .4 });
  floor(-15, -26, -4, -19, CARPET);floor(-15, -36, -4, -26, { surface: 'marble-grey', rough: .3 });
  // Inside walls.
  cutWall(b, { a: [-27, -19], b: [-4, -19], y1: R, t: .3, inner: PLASTER, outer: PLASTER, outSide: 1, trim: true, openings: [{ at: 6, w: 1.4, kind: 'door' }, { at: 17, w: 1.2, kind: 'door' }, { at: 21, w: 1.2, kind: 'door' }] });
  cutWall(b, { a: [-15, -36], b: [-15, -19], y1: U, t: .25, inner: PLASTER_GREY, outer: PLASTER_GREY, outSide: 1, trim: true, openings: [] });
  cutWall(b, { a: [-9, -26], b: [-9, -19], y1: U, t: .2, inner: PLASTER_GREEN, outer: PLASTER_GREY, outSide: 1, trim: true, openings: [] });
  cutWall(b, { a: [-15, -26], b: [-4, -26], y1: U, t: .2, inner: PLASTER_GREY, outer: PLASTER_GREEN, outSide: 1, trim: true, openings: [{ at: 3, w: 1.2, kind: 'door' }, { at: 9, w: 1.2, kind: 'door' }] });
}

/** The banking hall: columns, the teller counter, queue ropes, seats, bankers' desks, chandeliers. */
function hall(b: VenueBuilder) {
  for (const x of [-22, -15.5, -9]) for (const z of [-9, -14]) column(b, x, z, 0, R - .9, .34, MARBLE, { order: 'ionic' });
  // Teller counter: walnut and marble, glass screens, a window for each teller with a monitor and a stool behind.
  const x0 = -24.2, x1 = -11.4, cz = -16.6, len = x1 - x0, mid = (x0 + x1) / 2;
  b.box([len, 1.05, .7], [mid, .525, cz], WALNUT);b.box([len + .1, .06, .85], [mid, 1.08, cz + .05], MARBLE_DARK);
  for (let x = x0 + .2; x < x1; x += .6) b.box([.04, .8, .02], [x, .5, cz + .36], { color: '#5a3f2c' }, { cast: false });
  b.box([len, .04, .3], [mid, 2.42, cz], BRASS);
  const windows = 5;
  for (let i = 0; i < windows; i++) {
    const wx = x0 + (i + .5) * len / windows;
    b.box([len / windows - .08, 1.3, .02], [wx, 1.76, cz], { ...GLASS, opacity: .18 });
    b.box([.05, 1.35, .06], [wx - len / windows / 2, 1.76, cz], BRASS);
    b.box([.5, .03, .2], [wx, 1.12, cz + .3], BRASS);b.box([.6, .1, .03], [wx, 2.25, cz + .02], { color: '#1d3a2c', emissive: '#7fe0b8', glow: .6 });
    monitor(b, wx + .35, 1.11, cz - .2, screenMaterial('teller'), .45);
    b.at(wx, 0, cz - .85, Math.PI, () => officeChair(b, 0, 0, 0, '#3b4a5a'));
  }
  b.solid(mid, cz, len, .85, 2.45, { id: 'counter', kind: 'wall' });
  b.spot('teller-window', -18.5, -15.4, { yaw: Math.PI });
  // Queue ropes from the door to the counter.
  for (const z of [-11.4, -12.8]) { for (let x = -21; x <= -13; x += 2) stanchion(b, x, z);for (let x = -21; x < -13; x += 2) rope(b, x, z, x + 2, z); }
  b.solid(-17, -12.1, 8.3, 1.7, .95, { id: 'queue' });
  // Waiting seats, a writing table, plants, a rates board and chandeliers.
  sofa(b, -25.4, -9.5, Math.PI / 2, { seats: 3, color: '#2b3a4c', surface: 'leather' });sofa(b, -25.4, -13.3, Math.PI / 2, { seats: 2, color: '#2b3a4c', surface: 'leather' });
  coffeeTable(b, -23.9, -11, 0, .7, 1.2, MARBLE_DARK);
  b.box([2.4, .06, .9], [-15.5, 1.1, -7.6], MARBLE_DARK);b.box([.3, 1.08, .5], [-15.5, .54, -7.6], WALNUT);b.solid(-15.5, -7.6, 2.4, .9, 1.15, { id: 'writing-table' });
  for (const [x, z] of [[-26.3, -5.8], [-4.8, -5.8], [-26.3, -18.2]]) plant(b, x, z, 1.8, { color: '#2b3a4c', rough: .2 });
  wallScreen(b, -4.2, 3.3, -16.6, -Math.PI / 2, 2.2, screenMaterial('rates'));
  clock(b, -15.5, 6.4, -18.83);
  for (const x of [-21.5, -15.5, -9.5]) chandelier(b, x, R - .1, -12, 1.4);
  // Personal bankers: two desks by the east wall.
  for (const z of [-16, -9.8]) { desk(b, -6.4, z, Math.PI / 2, { w: 1.6, screen: screenMaterial('teller'), top: WALNUT, chairColor: '#2b3a4c' });b.at(-8.1, 0, z, Math.PI / 2, () => { for (const s of [-.35, .35]) armchair(b, s * 1.6, -.2, 0, { color: '#8b2e2e', surface: 'leather' }); }); }
  // The entrance vestibule: a glass box inside the front doors.
  const vx = -15.5;
  for (const s of [-1, 1]) b.box([.04, 2.8, 2.2], [vx + s * 2, 1.4, -6.2], { ...GLASS, opacity: .2 });
  b.box([4, .15, 2.3], [vx, 2.85, -6.2], WALNUT);b.box([1.6, 2.7, .03], [vx, 1.35, -7.3], { ...GLASS, opacity: .18 });
  for (const s of [-1, 1]) { b.box([.06, 2.7, .06], [vx + s * 2, 1.35, -7.3], BRASS);b.box([1.1, 2.7, .03], [vx + s * 1.4, 1.35, -7.3], { ...GLASS, opacity: .18 }); }
  b.solid(vx, -6.2, 4.1, 2.3, 2.9, { id: 'vestibule', kind: 'wall' });
  rug(b, vx, -9.2, 3, 1.6, 'carpet-red');
  b.spot('banking-hall', -15.5, -10.5, { yaw: Math.PI });
  // The hall's ceiling: coffers round a skylight (in roof()).
  b.section('hall-ceiling', 'ceiling', () => {
    for (let x = -26; x <= -5; x += 3) { const c = b.box([.25, .4, 13.6], [x, R - .25, -12], CEILING, { cast: false });c.userData.ceiling = true; }
    for (let z = -18; z <= -6; z += 3) { const c = b.box([22.6, .4, .25], [-15.5, R - .25, z], CEILING, { cast: false });c.userData.ceiling = true; }
  });
}
function stanchion(b: VenueBuilder, x: number, z: number) {
  b.cylinder(.16, .18, .04, [x, .02, z], BRASS, { seg: 16 });b.cylinder(.025, .025, .92, [x, .48, z], BRASS, { seg: 8 });b.sphere(.045, [x, .96, z], BRASS, { seg: 8 });
}
function rope(b: VenueBuilder, x0: number, z0: number, x1: number, z1: number) {
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x0, .9, z0), new THREE.Vector3((x0 + x1) / 2, .7, (z0 + z1) / 2), new THREE.Vector3(x1, .9, z1));
  b.mesh(new THREE.TubeGeometry(curve, 10, .025, 6), { color: '#8b1e2a', rough: .7, surface: 'velvet' }, { cast: false });
}
function clock(b: VenueBuilder, x: number, y: number, z: number) {
  b.cylinder(.7, .7, .1, [x, y, z + .05], BRASS, { rx: Math.PI / 2, seg: 40 });b.cylinder(.62, .62, .02, [x, y, z + .11], { color: '#f6f2e8', rough: .5 }, { rx: Math.PI / 2, seg: 40 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2;b.box([.04, .1, .01], [x + Math.sin(a) * .52, y + Math.cos(a) * .52, z + .125], { color: '#222' }, { rz: -a, cast: false }); }
  b.box([.035, .36, .01], [x + .08, y + .16, z + .13], { color: '#222' }, { rz: -.5, cast: false });b.box([.03, .5, .01], [x - .2, y + .1, z + .135], { color: '#222' }, { rz: 1.2, cast: false });
}

/** Behind the hall: the vault and its antechamber, the security room, the staff office and the stair hall. */
function back(b: VenueBuilder) {
  // The vault: a steel-lined room with walls a metre thick, its round door swung open.
  const vx0 = -25.5, vx1 = -16.5, vz0 = -34.5, vz1 = -26;
  b.section('vault', 'wall', () => {
    const t = .9, h = 3.4, doorX = -21, r = 1.15;
    for (const [a, c] of [[[vx0, vz0], [vx1, vz0]], [[vx0, vz0], [vx0, vz1]], [[vx1, vz0], [vx1, vz1]]] as [number, number][][]) {
      const alongX = a[1] === c[1], len = alongX ? c[0] - a[0] : c[1] - a[1], cx = alongX ? (a[0] + c[0]) / 2 : a[0], cz = alongX ? a[1] : (a[1] + c[1]) / 2;
      b.box(alongX ? [len + t, h, t] : [t, h, len], [cx, h / 2, cz], CONCRETE);b.box(alongX ? [len - t, h - .1, .02] : [.02, h - .1, len - t], [cx + (alongX ? 0 : Math.sign(-22 - cx) * (t / 2 + .01)), h / 2, cz + (alongX ? Math.sign(-30 - cz) * (t / 2 + .01) : 0)], STEEL_DARK);
      b.solid(cx, cz, alongX ? len + t : t, alongX ? t : len, h, { kind: 'wall', id: 'vault-wall' });
    }
    // The front wall with its round doorway.
    const front = new THREE.Shape([new THREE.Vector2(vx0 - t / 2, 0), new THREE.Vector2(vx1 + t / 2, 0), new THREE.Vector2(vx1 + t / 2, h), new THREE.Vector2(vx0 - t / 2, h)]);
    const hole = new THREE.Path();hole.absarc(doorX, r + .05, r, 0, Math.PI * 2, false);front.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(front, { depth: t, bevelEnabled: false });g.translate(0, 0, vz1 - t / 2);b.mesh(g, CONCRETE);
    for (const [x0, x1] of [[vx0 - t / 2, doorX - r], [doorX + r, vx1 + t / 2]]) b.solid((x0 + x1) / 2, vz1, x1 - x0, t, h, { kind: 'wall', id: 'vault-wall' });
    b.solid(doorX, vz1, r * 2, t, h, { kind: 'wall', id: 'vault-lintel', baseY: 2.32 });
    // Frame ring, and the door itself: a thick steel disc on a hinge, open against the wall, with bolts and a wheel.
    const ring = new THREE.TorusGeometry(r + .08, .12, 12, 48);ring.translate(doorX, r + .05, vz1 + t / 2 + .02);b.mesh(ring, STEEL);
    b.at(doorX + r + .1, 0, vz1 + t / 2 + .7, 0, () => {
      b.cylinder(r + .05, r + .05, .55, [0, r + .05, 0], STEEL, { rz: Math.PI / 2, seg: 48 });
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2;b.cylinder(.07, .07, .3, [-.4, r + .05 + Math.sin(a) * (r - .12), Math.cos(a) * (r - .12)], CHROME, { rz: Math.PI / 2, seg: 10 }); }
      b.cylinder(.65, .65, .04, [.3, r + .05, 0], STEEL_DARK, { rz: Math.PI / 2, seg: 40 });
      for (let i = 0; i < 3; i++) b.box([.05, 1.2, .07], [.34, r + .05, 0], CHROME, { rx: i * Math.PI / 3 });
      b.cylinder(.12, .12, .12, [.38, r + .05, 0], CHROME, { rz: Math.PI / 2, seg: 16 });
      b.box([.3, .5, .3], [-.1, r + .05 + .6, -r + .05], STEEL_DARK);b.box([.3, .5, .3], [-.1, r + .05 - .6, -r + .05], STEEL_DARK);
      b.solid(0, 0, .6, r * 2.1, 2.4, { kind: 'wall', id: 'vault-door' });
    });
    // Inside: walls of safe-deposit boxes, cash on trolleys, gold on shelves, a steel table.
    depositWall(b, -21, vz0 + t / 2 + .2, 0, 7.4);
    depositWall(b, vx0 + t / 2 + .2, -30.3, Math.PI / 2, 6.4);depositWall(b, vx1 - t / 2 - .2, -30.3, -Math.PI / 2, 6.4);
    b.box([2.4, .05, 1], [-21, .9, -30.3], STEEL);for (const s of [-1, 1]) b.box([.05, .88, .9], [-21 + s * 1.1, .44, -30.3], STEEL_DARK);b.solid(-21, -30.3, 2.4, 1, .95, { id: 'vault-table' });
    for (const [i, x] of [-23.7, -18.3].entries()) cashTrolley(b, x, -28.2, i);
    for (let i = 0; i < 9; i++) b.box([.24, .07, .11], [-21.6 + (i % 3) * .3, .955 + Math.floor(i / 3) * .072, -30.2 + (i % 2) * .05], { color: '#f2c64f', rough: .18, metal: 1, env: 1.8, emissive: '#6a4600', glow: .35 });
    for (let i = 0; i < 6; i++) b.box([.16, .025, .07], [-20.2 + (i % 3) * .19, .94 + Math.floor(i / 3) * .03, -30.5], { color: '#6d8f5f', rough: .8 });
    pendant(b, -21, h, -30.3, STEEL);
    b.box([vx1 - vx0 - t, .03, vz1 - vz0 - t], [(vx0 + vx1) / 2, .02, (vz0 + vz1) / 2], { surface: 'brushed', color: '#8e959b', rough: .45, metal: .7 }, { cast: false });
    const cap = b.box([vx1 - vx0 + t, .3, vz1 - vz0 + t], [(vx0 + vx1) / 2, h + .15, (vz0 + vz1) / 2], CONCRETE, { cast: false });cap.userData.ceiling = true;
  });
  b.spot('vault-door', -21, -24.5, { yaw: Math.PI });b.spot('vault', -21, -29, { yaw: 0 });
  // The antechamber: a barred gate, lockers and a guard's desk.
  for (let x = -26.6; x <= -24.2; x += .12) b.box([.03, 2.6, .03], [x, 1.3, -22.2], IRON, { cast: false });
  b.box([2.5, .08, .06], [-25.4, 2.6, -22.2], IRON);b.box([2.5, .08, .06], [-25.4, .1, -22.2], IRON);
  b.solid(-25.4, -22.2, 2.5, .1, 2.6, { kind: 'wall', id: 'cage' });
  for (let i = 0; i < 6; i++) { b.box([.55, 1.9, .5], [-18.8 + i * .58, .95, -19.45], { color: '#7f8a93', rough: .45, metal: .6 });b.box([.03, .14, .02], [-18.6 + i * .58, 1.1, -19.19], CHROME); }
  b.solid(-17.35, -19.45, 3.5, .5, 1.9, { id: 'lockers', kind: 'wall' });
  // Security room: a wall of camera monitors and a desk facing them.
  b.piece(() => {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) wallScreen(b, -13.4 + i * 1.5, 1.55 + j * .95, -25.88, 0, 1.4, screenMaterial(i === 1 && j === 1 ? 'vault' : 'security'));
    b.box([4.8, .06, .9], [-12, .76, -24.6], { color: '#2b2f33', rough: .5 });b.box([4.8, .74, .1], [-12, .37, -24.2], { color: '#3a3f44', rough: .5 });
    b.solid(-12, -24.6, 4.8, .9, .8, { id: 'console' });
    for (const x of [-13.2, -10.8]) b.at(x, 0, -23.6, Math.PI, () => officeChair(b, 0, 0, 0, '#22262a'));
    monitor(b, -12, .79, -24.85, screenMaterial('security'), .7);
  });
  b.spot('security-room', -12, -22.4, { yaw: Math.PI });
  // Staff office: desks with screens.
  for (const z of [-24.4, -21.4]) desk(b, -6.5, z, Math.PI / 2, { w: 1.5, screen: screenMaterial('teller'), chairColor: '#3b4a5a' });
  b.box([.4, 1.2, .4], [-8.4, .6, -25.4], { color: '#e9ecef', rough: .3 });b.box([.3, .4, .3], [-8.4, 1.4, -25.4], { color: '#9fd3ee', rough: .1, opacity: .7 });b.solid(-8.4, -25.4, .4, .4, 1.6, { id: 'cooler' });
  // Stair hall: two flights, to the upper floor along the north wall, then on up to the roof.
  stairs(b, { x: -5.4, z: -35.1, dir: 'x-', width: 1.4, y0: 0, y1: U, tread: .3, look: { surface: 'marble-grey', rough: .3 }, string: PLASTER_GREY });
  balustrade(b, [-5.4, .2, -34.35], [-12.4, U + .02, -34.35], { look: STEEL_DARK, rail: WALNUT, solid: false, iron: true });
  b.spot('stair-hall', -8, -29, { yaw: Math.PI });
}
function depositWall(b: VenueBuilder, x: number, z: number, yaw: number, w: number) {
  b.at(x, 0, z, yaw, () => {
    b.box([w, 2.9, .45], [0, 1.45, 0], STEEL_DARK);
    const cols = Math.floor(w / .4), rows = 7;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const bw = w / cols - .03, bh = j < 2 ? .5 : .28, y = j < 2 ? .3 + j * .53 : 1.36 + (j - 2) * .31;
      b.box([bw, bh, .02], [-w / 2 + (i + .5) * w / cols, y, .235], { surface: 'brushed', color: (i + j) % 5 === 0 ? '#c9a45c' : '#aab1b7', rough: .3, metal: .9 }, { cast: false });
      b.box([.05, .02, .02], [-w / 2 + (i + .5) * w / cols, y, .255], { color: '#2a2c2e' }, { cast: false });
    }
    b.solid(0, 0, w, .45, 2.9, { id: 'deposit-boxes', kind: 'wall' });
  });
}
function cashTrolley(b: VenueBuilder, x: number, z: number, seed: number) {
  b.box([.9, .05, .6], [x, .3, z], STEEL);b.box([.9, .05, .6], [x, .85, z], STEEL);for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.box([.03, .85, .03], [x + sx * .43, .43, z + sz * .28], CHROME);b.sphere(.05, [x + sx * .4, .05, z + sz * .25], { color: '#222' }, { seg: 6 }); }
  for (let i = 0; i < 12; i++) b.box([.16, .06, .08], [x - .32 + (i % 4) * .21, .9 + Math.floor(i / 4) * .062, z - .15 + ((i + seed) % 3) * .15], { color: ['#6d8f5f', '#7e9c6c', '#5f7f8f'][(i + seed) % 3], rough: .85 }, { cast: false });
  b.solid(x, z, .9, .6, 1.1, { id: 'trolley' });
}

/** Upper floor (4.2 m): boardroom, director's office over the hall, open office round the stair. */
function upper(b: VenueBuilder) {
  floorSlab(b, [-27, -36, -15, -19], U, CARPET, { ceiling: CEILING, th: .3 });
  floorSlab(b, [-15, -34.4, -4, -19], U, { surface: 'oak', rough: .45 }, { ceiling: CEILING, th: .3 });
  floorSlab(b, [-12.4, -36, -4, -34.4], U, { surface: 'oak', rough: .45 }, { ceiling: CEILING, th: .3 });
  // The hall's back wall continues up with windows from the director's office and the open office.
  cutWall(b, { a: [-27, -26], b: [-15, -26], y0: U, y1: R, t: .2, inner: PLASTER, outer: PLASTER_GREEN, outSide: 1, trim: true, openings: [{ at: 6, w: 1.2, kind: 'door' }] });
  cutWall(b, { a: [-15, -36], b: [-15, -19], y0: U, y1: R, t: .2, inner: PLASTER_GREEN, outer: PLASTER, outSide: 1, trim: true, openings: [{ at: 6, w: 1.2, kind: 'door' }, { at: 14, w: 1.2, kind: 'door' }] });
  b.section('hall-windows', 'wall', () => { for (const x of [-24, -20, -11, -7]) { b.box([2, 1.6, .04], [x, U + 1.9, -18.84], { ...GLASS, opacity: .2 });b.box([2.1, .08, .12], [x, U + 1.06, -18.8], BRASS); } });
  b.at(0, U, 0, 0, () => {
    // Boardroom: a long table, twelve chairs, a screen and paintings.
    b.box([6.4, .07, 1.8], [-21, .76, -31], { surface: 'walnut', rough: .2, clear: true, env: .8 });for (const x of [-23.5, -18.5]) b.box([.5, .72, 1.2], [x, .37, -31], WALNUT);
    b.solid(-21, -31, 6.4, 1.8, .8, { id: 'board-table' });
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.at(-23.6 + i * 1.3, 0, -31 + s * 1.35, s > 0 ? Math.PI : 0, () => officeChair(b, 0, 0, 0, '#4a2f26'));
    for (const s of [-1, 1]) b.at(-21 + s * 3.9, 0, -31, s > 0 ? -Math.PI / 2 : Math.PI / 2, () => officeChair(b, 0, 0, 0, '#4a2f26'));
    bookshelf(b, -26.6, -31, Math.PI / 2, 3, 2.6);
    // Director's office.
    desk(b, -21, -21.4, Math.PI, { w: 2.1, screen: screenMaterial('study'), top: WALNUT, chairColor: '#4a2f26' });
    sofa(b, -25.9, -23.4, Math.PI / 2, { seats: 2, color: '#6b4d3a', surface: 'leather' });coffeeTable(b, -24.4, -23.4, Math.PI / 2, 1, .6, WALNUT);
    floorLamp(b, -26.4, -20);plant(b, -15.7, -25.4, 1.5);rug(b, -21, -22.5, 4, 3, 'carpet-red');
    // Open office: rows of desks with screens.
    for (const x of [-12.5, -9.2]) for (const z of [-30.6, -27.8, -24, -21.2]) desk(b, x, z, 0, { w: 1.5, screen: screenMaterial(z > -26 ? 'teller' : 'rates'), chairColor: '#3b4a5a', papers: (x + z) % 2 === 0 });
  });
  painting(b, -21, U + 2.2, -35.78, 0, 3, 1.4, 71);painting(b, -26.78, U + 2, -21.8, Math.PI / 2, 1.4, 1, 72);
  wallScreen(b, -15.16, U + 1.7, -31, Math.PI / 2, 2.2, screenMaterial('rates'));
  chandelier(b, -21, R - .1, -31, .8);pendant(b, -21, R - .1, -22.4);for (const z of [-29, -23]) pendant(b, -10.8, R - .1, z, CHROME);
  // Upper flight to the roof, above the first flight's landing, along the open office's north side.
  stairs(b, { x: -12.4, z: -33.4, dir: 'x+', width: 1.4, y0: U, y1: R, tread: .3, look: { surface: 'marble-grey', rough: .3 }, string: PLASTER_GREY });
  balustrade(b, [-12.4, U + .2, -32.65], [-5.4, R + .02, -32.65], { look: STEEL_DARK, rail: WALNUT, solid: false, iron: true });
  balustrade(b, [-12.4, U, -34.35], [-5.4, U, -34.35], { look: STEEL_DARK, rail: WALNUT, iron: true });
  b.spot('boardroom', -21, -29, { y: U, yaw: Math.PI });b.spot('director', -21, -23, { y: U, yaw: 0 });
}

/** Roof: slab round the hall's skylight, a parapet, a helipad, plant and the stair's housing. */
function roof(b: VenueBuilder) {
  const slab = (x0: number, z0: number, x1: number, z1: number) => floorSlab(b, [x0, z0, x1, z1], R, { surface: 'concrete', color: '#bdbab2', rough: .9 }, { ceiling: CEILING, th: .35 });
  slab(-27, -36, -4, -34.4);slab(-27, -34.4, -12.4, -19);slab(-5.4, -34.4, -4, -19);slab(-12.4, -32, -5.4, -19);
  // Over the hall: the roof round a long skylight.
  slab(-27, -19, -4, -16.5);slab(-27, -7.5, -4, -5);slab(-27, -16.5, -24, -7.5);slab(-7, -16.5, -4, -7.5);
  const glass: Look = { ...GLASS, opacity: .22, side: 'double' };
  for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(17, 5.1);g.rotateX(-Math.PI / 2);g.rotateX(s * .5);g.translate(-15.5, R + 1.15, -12 + s * 2.25);b.mesh(g, glass, { cast: false }); }
  for (let x = -24; x <= -7; x += 1.7) for (const s of [-1, 1]) { b.box([.06, .08, 5.1], [x, R + 1.15, -12 + s * 2.25], IRON, { rx: s * .5, cast: false }); }
  b.box([17.2, .1, .1], [-15.5, R + 2.3, -12], BRASS);
  // The skylight's curb: a stone kerb round the opening, open in the middle so the hall sees the sky.
  for (const z of [-16.4, -7.6]) b.box([17.4, .5, .4], [-15.5, R + .2, z], STONE);for (const x of [-24.1, -6.9]) b.box([.4, .5, 9.2], [x, R + .2, -12], STONE);
  b.solid(-15.5, -12, 17, 9, R + 2.3, { baseY: R - .35, kind: 'building', id: 'skylight' });
  for (const [a, c] of [[[-26.8, -35.8], [-4.2, -35.8]], [[-26.8, -5.2], [-4.2, -5.2]], [[-26.8, -35.8], [-26.8, -5.2]], [[-4.2, -35.8], [-4.2, -5.2]]] as number[][][]) {
    const alongX = a[1] === c[1], len = alongX ? c[0] - a[0] : c[1] - a[1];
    b.box(alongX ? [len, 1, .3] : [.3, 1, len], alongX ? [(a[0] + c[0]) / 2, R + .5, a[1]] : [a[0], R + .5, (a[1] + c[1]) / 2], STONE);
    b.solid(alongX ? (a[0] + c[0]) / 2 : a[0], alongX ? a[1] : (a[1] + c[1]) / 2, alongX ? len : .3, alongX ? .3 : len, R + 1, { baseY: R, kind: 'wall', id: 'parapet' });
  }
  balustrade(b, [-12.4, R, -32.1], [-5.4, R, -32.1], { look: STEEL_DARK, rail: STEEL_DARK, iron: true });
  // Helipad.
  b.at(0, R, 0, 0, () => {
    b.cylinder(5.2, 5.2, .04, [-20.5, .03, -27.5], { color: '#4a5056', rough: .8 }, { seg: 48, cast: false });
    const ring = new THREE.TorusGeometry(4.8, .08, 4, 64);ring.rotateX(Math.PI / 2);ring.translate(-20.5, .055, -27.5);b.mesh(ring, YELLOW, { cast: false });
    for (const [w, d, x, z] of [[.4, 3, -21.6, -27.5], [.4, 3, -19.4, -27.5], [1.8, .4, -20.5, -27.5]]) b.box([w, .01, d], [x, .056, z], PAINT_LINE, { cast: false });
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2;b.sphere(.08, [-20.5 + Math.cos(a) * 5.3, .1, -27.5 + Math.sin(a) * 5.3], { color: '#ffd36a', emissive: '#ffb020', glow: 1.5 }, { seg: 6, cast: false }); }
    // Plant: air handlers, a water tank, an aerial.
    for (const z of [-22, -24.5]) { b.box([2.2, 1.3, 1.6], [-9, .65, z], STEEL);for (let i = 0; i < 2; i++) b.cylinder(.5, .5, .06, [-9.5 + i, 1.33, z], STEEL_DARK, { seg: 20 });b.solid(-9, z, 2.2, 1.6, 1.3, { id: 'air-handler' }); }
    b.cylinder(1, 1, 2.2, [-25.5, 1.1, -21], STEEL, { seg: 24 });b.solid(-25.5, -21, 2, 2, 2.2, { id: 'tank', kind: 'wall' });
    b.cylinder(.04, .04, 5, [-5.2, 2.5, -20.5], STEEL, { seg: 6 });b.sphere(.5, [-5.6, 1.4, -21.2], { color: '#e9e9e4', rough: .5, side: 'double' }, { scale: [1, 1, .35], seg: 16 });
    // The stair's roof housing over the top of the upper flight.
    b.box([1.8, 2.6, .2], [-8.8, 1.3, -34.3], STONE);b.box([7.6, .2, 2.6], [-8.9, 2.6, -33.1], STONE_DARK);b.box([.2, 2.6, 2.6], [-12.6, 1.3, -33.1], STONE);
  });
  b.spot('helipad', -20.5, -27.5, { y: R, yaw: 0 });b.spot('roof', -10, -27, { y: R, yaw: Math.PI });
}

/** The secure yard: fence, guard booth, armoured vans, loading dock, staff parking, plant. */
function yard(b: VenueBuilder) {
  b.section('yard', 'static', () => {
    // Palisade fence on the yard's south side (Play's partition), with the gate's piers.
    for (let x = 3.6; x < 29.8; x += .16) b.box([.05, 2.3, .03], [x, 1.15, -5], STEEL_DARK, { cast: Math.round(x / .16) % 3 === 0 });
    for (const y of [.4, 2]) b.box([26.2, .06, .05], [16.7, y, -5.05], STEEL_DARK);
    for (let x = 6; x < 30; x += 3) b.box([.12, 2.5, .12], [x, 1.25, -5.1], STEEL_DARK);
    const coil = new THREE.TorusGeometry(.18, .012, 4, 10);for (let x = 4; x < 29.6; x += .3) { const g = coil.clone();g.rotateY(Math.PI / 2);g.translate(x, 2.5, -5);b.mesh(g, CHROME, { cast: false }); }
    coil.dispose();
    for (const s of [-1, 1]) { b.box([.7, 3, .7], [s * 3.35, 1.5, -5], CONCRETE);b.box([.5, .3, .3], [s * 3.35, 3.1, -4.7], { color: '#1d1f21' });b.sphere(.08, [s * 3.35, 3, -4.55], { color: '#ff3b30', emissive: '#ff3b30', glow: 2 }, { seg: 8 }); }
    // Guard booth by the gate.
    b.at(5.6, 0, -8.6, 0, () => {
      b.box([2.2, .9, 2.6], [0, .45, 0], CONCRETE);for (const s of [-1, 1]) b.box([.08, 1.6, 2.6], [s * 1.06, 1.7, 0], STEEL_DARK);
      b.box([2.1, 1.5, .03], [0, 1.65, 1.28], { ...GLASS, opacity: .25 });b.box([.03, 1.5, 2.5], [-1.08, 1.65, 0], { ...GLASS, opacity: .25 });b.box([2.4, .2, 2.8], [0, 2.6, 0], STEEL_DARK);
      b.box([2.1, .05, 2.5], [0, 2.48, 0], { color: '#fff', emissive: '#e9f2ff', glow: .4 });
      b.solid(0, 0, 2.3, 2.7, 2.7, { kind: 'building', id: 'guard-booth' });
    });
    // Armoured vans.
    armouredVan(b, 9.6, -17, Math.PI);armouredVan(b, 9.6, -24.5, Math.PI);
    // Staff parking.
    car(b, 19.4, -14, 0, '#3d4a55', 'suv');car(b, 25, -14, 0, '#c9c2b2', 'saloon');
    // Generator and bins along the fence and the alley.
    b.box([3, 1.8, 1.4], [26.5, .9, -7], { color: '#4a6b52', rough: .6, metal: .3 });for (let i = 0; i < 6; i++) b.box([.04, 1.2, 1.2], [25.3 + i * .4, 1, -6.28], { color: '#2b3d30' }, { cast: false });b.solid(26.5, -7, 3, 1.4, 1.8, { id: 'generator' });
    for (const x of [-26, -24.2, 6, 7.8]) { b.box([1.6, 1.3, 1.1], [x, .65, -38.9], { color: x > 0 ? '#2f5d3f' : '#5b5f64', rough: .7 });b.box([1.7, .08, 1.2], [x, 1.34, -38.9], { color: '#202326' });b.solid(x, -38.9, 1.6, 1.1, 1.3, { id: 'bin' }); }
    for (let x = 5; x <= 28; x += 4.6) for (const z of [-21]) { b.cylinder(.13, .13, .9, [x, .45, z], YELLOW, { seg: 10 });b.solid(x, z, .3, .3, .9, { id: 'bollard', kind: 'wall' }); }
  });
  b.section('dock', 'wall', () => loadingDock(b));
  b.spot('yard', 12, -12, { yaw: Math.PI });b.spot('loading-dock', 15.5, -30, { yaw: -Math.PI / 2 });
}
function armouredVan(b: VenueBuilder, x: number, z: number, yaw: number) {
  const body: Look = { color: '#d9dcd6', rough: .3, metal: .5, clear: true, env: 1.2 }, dark: Look = { color: '#1d262c', rough: .08, metal: .3, clear: true, env: 2 };
  b.at(x, 0, z, yaw, () => {
    b.box([2.3, 2.3, 4.4], [0, 1.55, -.9], body, { round: .08 });b.box([2.2, 1.5, 1.7], [0, 1.15, 2.1], body, { round: .12 });
    b.box([2, .6, .05], [0, 1.55, 2.96], dark, { rx: -.25 });for (const s of [-1, 1]) b.box([.04, .45, .8], [s * 1.11, 1.5, 2.1], dark);
    b.box([2.32, .35, 4.42], [0, 1.4, -.9], { color: '#2f5d74', rough: .5 });b.box([.05, .25, .25], [1.16, 1.9, -1.5], { color: '#1d262c' });
    for (const sx of [-1, 1]) for (const zz of [1.9, -2.2]) { b.cylinder(.48, .48, .34, [sx * 1.0, .48, zz], { color: '#151617', rough: .85 }, { rz: Math.PI / 2, seg: 20 });b.cylinder(.27, .27, .35, [sx * 1.0, .48, zz], CHROME, { rz: Math.PI / 2, seg: 12, cast: false }); }
    for (const s of [-1, 1]) { b.box([.3, .14, .05], [s * .8, .85, 2.97], { color: '#f8f4e8', emissive: '#ffffff', glow: .3 });b.box([.25, .2, .05], [s * .9, 1, -3.12], { color: '#8a1616', emissive: '#a01010', glow: .3 }); }
    b.box([.03, 1.9, .03], [0, 1.45, -3.11], { color: '#90958f' });b.box([.16, .05, .06], [.2, 1.5, -3.13], CHROME);
    b.solid(0, -.1, 2.3, 6.1, 2.7, { id: 'armoured-van', kind: 'container' });
  });
}
function loadingDock(b: VenueBuilder) {
  const x0 = 15, x1 = 29.8, z0 = -36, z1 = -22, h = 5;
  cutWall(b, { a: [x0, z0], b: [x1, z0], y1: h, t: .3, inner: PLASTER_GREY, outer: CONCRETE, outSide: -1, openings: [] });
  cutWall(b, { a: [x0, z1], b: [x1, z1], y1: h, t: .3, inner: PLASTER_GREY, outer: CONCRETE, outSide: 1, openings: [{ at: 7, w: 1.4, kind: 'door' }] });
  // The front: two roller doors (one up, one down) over the dock.
  const front = (za: number, zb: number) => cutWall(b, { a: [x0, za], b: [x0, zb], y1: h, t: .3, inner: PLASTER_GREY, outer: CONCRETE, outSide: -1, openings: [] });
  front(z0, -34.4);front(-30.6, -29.4);front(-25.6, z1);
  for (const [zc, open] of [[-32.5, false], [-27.5, true]] as const) {
    if (!open) { for (let i = 0; i < 18; i++) b.box([.06, .19, 3.8], [x0, .1 + i * .2, zc], { color: '#b8bcbf', rough: .45, metal: .6 }, { cast: i % 3 === 0 });b.solid(x0, zc, .2, 3.8, h, { kind: 'wall', id: 'roller-door' }); }
    b.box([.5, h - 3.6, 3.8], [x0, 3.6 + (h - 3.6) / 2, zc], CONCRETE);b.box([.5, .5, 4.2], [x0 + .1, 3.85, zc], { color: '#9ba0a4', rough: .5, metal: .6 });
    b.box([.5, .3, 3.9], [x0 - .9, 3.8, zc], { color: '#e3b72f', rough: .6 });
  }
  // Dock platform outside the doors (with a ramp at its south end), bumpers and a canopy.
  b.box([1.6, 1.2, 7.2], [x0 - .8, .6, -32.4], CONCRETE);b.solid(x0 - .8, -32.4, 1.6, 7.2, 1.2, { id: 'dock' });
  for (const zc of [-32.5]) for (const s of [-1, 1]) b.box([.2, .4, .3], [x0 - 1.65, .9, zc + s * 1.5], { color: '#111' });
  b.box([3, .15, 14.4], [x0 - 1.4, h - .2, -29], STEEL_DARK);
  // Inside: shelving of cash cages, a forklift-style pallet truck, a desk.
  for (const z of [-34.5, -33]) for (let i = 0; i < 4; i++) { b.box([1.2, 1.8, .9], [18 + i * 2.6, .9, z - .3], { color: '#7f8a93', rough: .5, metal: .7, opacity: .9 });b.solid(18 + i * 2.6, z - .3, 1.2, .9, 1.8, { id: 'cage' }); }
  b.box([1.2, .15, 1.6], [24, .2, -27.5], YELLOW);b.box([.1, 1.1, .1], [24, .75, -26.8], { color: '#1d1f21' });b.solid(24, -27.5, 1.2, 1.6, .4, { id: 'pallet-truck' });
  desk(b, 27.6, -24, -Math.PI / 2, { w: 1.4, screen: screenMaterial('security') });
  b.box([x1 - x0, .2, z1 - z0], [(x0 + x1) / 2, h + .1, (z0 + z1) / 2], CONCRETE);
  b.solid((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, h + .2, { baseY: h - .05, kind: 'building', id: 'dock-roof' });
  b.box([x1 - x0, .03, z1 - z0], [(x0 + x1) / 2, .02, (z0 + z1) / 2], { surface: 'concrete', color: '#a9a8a2', rough: .9 }, { cast: false });
  for (const z of [-30, -26]) pendant(b, 22, h, z, STEEL_DARK);
}

/** Perimeter: shopfronts across the street (south), neighbouring buildings (east and west), the alley wall and gate. */
function perimeter(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = BANK_BOUNDS;
  b.section('perimeter-south', 'wall', () => {
    const shops = [['CAFÉ', '#2f5d3f'], ['BOOKS', '#7a3b2e'], ['PHARMACY', '#2f6d74'], ['FLOWERS', '#9b5a72'], ['BAKERY', '#a2773a'], ['TAILOR', '#3a4a6b']];
    for (let i = 0; i < 6; i++) {
      const x = minX + 5 + i * 10, [name, color] = shops[i];
      b.box([10, 7, .6], [x, 3.5, maxZ + .3], i % 2 ? BRICK : STONE);
      b.box([8, 2.8, .05], [x, 1.6, maxZ - .02], { ...GLASS, opacity: .55, color: '#3c4a50', lit: '#ffc98a' });
      b.box([8.4, .7, .15], [x, 3.4, maxZ - .08], { color, rough: .6 });b.panel(5, .5, [x, 3.4, maxZ - .16], sign(name), Math.PI);
      const awning = new THREE.PlaneGeometry(8.4, 1.4, 1, 1);awning.rotateX(-Math.PI / 2 + .45);awning.translate(x, 3.85, maxZ - .7);b.mesh(awning, { color, rough: .9, side: 'double', surface: 'linen' });
      for (const k of [-1, 1]) b.box([1.4, 1.2, .05], [x + k * 2.4, 5.4, maxZ - .02], { ...GLASS, opacity: .6, color: '#56656b', ...((i + k) % 3 ? { lit: '#ffe8c4' } : {}) });
    }
  });
  b.section('perimeter-west', 'wall', () => sideBuilding(b, minX, -1));
  b.section('perimeter-east', 'wall', () => sideBuilding(b, maxX, 1));
  b.section('perimeter-north', 'wall', () => {
    for (const [x0, x1] of [[minX, -3.4], [3.4, maxX]]) { b.box([x1 - x0, 3, .4], [(x0 + x1) / 2, 1.5, minZ], BRICK);b.box([x1 - x0 + .1, .1, .5], [(x0 + x1) / 2, 3.05, minZ], CONCRETE); }
  });
  b.section('alley-gate', 'static', () => {
    for (const s of [-1, 1]) b.box([.7, 3.2, .7], [s * 3.4, 1.6, minZ], CONCRETE);
    for (let x = -3; x <= 3; x += .15) b.box([.04, 2.6, .04], [x, 1.35, minZ], STEEL_DARK, { cast: false });for (const y of [.2, 2.6]) b.box([6.2, .08, .08], [0, y, minZ], STEEL_DARK);
  });
  // The side passage's gate (west of the bank) and the low wall between the bank and Play's gate.
  b.section('front-gates', 'static', () => {
    b.box([3, 2.3, .35], [-28.5, 1.15, -5], STONE);for (let x = -29.6; x <= -27.4; x += .14) b.box([.03, 1.6, .03], [x, 1.45, -4.8], IRON, { cast: false });
    b.box([.6, 2.3, .4], [-3.7, 1.15, -5], STONE);
  });
  b.section('gate-wings', 'static', () => { for (const s of [-1, 1]) { for (let x = 1.5; x <= 3; x += .15) b.box([.04, 2.3, .04], [s * x, 1.15, -5], STEEL_DARK, { cast: false });b.box([1.6, .08, .08], [s * 2.25, 2.2, -5], STEEL_DARK);b.box([1.6, .08, .08], [s * 2.25, .2, -5], STEEL_DARK); } });
  b.spot('main-street', 0, 22, { yaw: Math.PI });b.spot('alley-gate', 0, -37.5, { yaw: Math.PI });
}
function sign(text: string) {
  if (typeof document === 'undefined') return new THREE.MeshBasicMaterial({ color: '#fff' });
  const c = document.createElement('canvas');c.width = 512;c.height = 64;const g = c.getContext('2d')!;
  g.fillStyle = '#f6f2e8';g.font = '700 40px system-ui, sans-serif';g.textAlign = 'center';g.textBaseline = 'middle';g.fillText(text, 256, 34);
  const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false });
}
function sideBuilding(b: VenueBuilder, x: number, side: 1 | -1) {
  // From the back alley to the plaza's pavement: the main street (z 10 to 20) stays open and runs on out of the set.
  const { minZ } = BANK_BOUNDS, end = 8.6, len = end - minZ, cz = (minZ + end) / 2;
  b.box([.6, 14, len], [x + side * .3, 7, cz], BRICK);
  for (let z = minZ + 3; z < end - 2; z += 4) for (let y = 4; y < 13; y += 3.2) b.box([.05, 1.6, 1.2], [x - side * .02, y, z], { ...GLASS, opacity: .65, color: '#4c5a60' });
  b.box([.8, .4, len], [x + side * .2, 14.1, cz], CONCRETE);
}

/** Studio only: the city beyond (more buildings, a distant skyline). */
function surroundings(b: VenueBuilder) {
  b.section('surroundings', 'static', () => {
    const { minX, maxX, minZ, maxZ } = BANK_BOUNDS;
    b.box([480, .02, 480], [0, -.08, 0], { surface: 'asphalt', color: '#8d8c88', rough: .95 }, { cast: false });
    b.box([480, .02, 10], [0, -.02, 15], ASPHALT, { cast: false });
    for (let i = 0; i < 22; i++) {
      const h = 14 + (i * 37 % 30), w = 10 + (i % 4) * 3, side = i % 3;
      // Towers beside the block stand behind the pavement (z < 8), so the main street runs on past the bank both ways.
      const [x, z0] = side === 0 ? [minX - 12 - (i % 2) * 14, minZ + (i * 13 % 60)] : side === 1 ? [maxX + 12 + (i % 2) * 14, minZ + (i * 17 % 60)] : [minX - 20 + (i * 23 % 100), minZ - 14 - (i % 2) * 16];
      const z = side === 2 ? z0 : Math.min(z0, 8 - w / 2);
      b.box([w, h, w], [x, h / 2, z], { surface: 'concrete', color: ['#b9b4aa', '#a4a9ad', '#c8bfb0'][i % 3], rough: .85 }, { cast: false });
      for (let y = 3; y < h - 2; y += 3.4) b.box([w + .02, 1.2, w + .02], [x, y, z], { color: '#56656d', rough: .2, metal: .4, opacity: .7 }, { cast: false });
    }
    // The main street runs on past the set both ways: pavements, lamps and a frontage of buildings along both sides.
    for (const s of [-1, 1]) {
      b.box([210, .12, 1.4], [s * 135, .06, 9.3], CONCRETE, { cast: false });b.box([210, .12, 6], [s * 135, .06, 23], CONCRETE, { cast: false });
      for (let x = 36; x < 130; x += 14) { lampPost(b, s * x, 9.7, 5);lampPost(b, s * (x + 7), 20.6, 5); }
      for (let i = 0; i < 9; i++) {
        const w = 9 + (i % 3) * 2, h = 9 + (i * 5 % 4) * 3, x = s * (32 + i * 11 + w / 2), look = { surface: i % 2 ? 'brick' : 'concrete', color: ['#b9806a', '#cfc8bb', '#a98f7a'][i % 3], rough: .85 } as Look;
        b.box([w, h, 8], [x, h / 2, 30], look, { cast: false });
        for (let y = 3.5; y < h - 1; y += 3.2) b.box([w - 1.4, 1.3, .05], [x, y, 25.96], { color: '#56656d', rough: .2, metal: .4, opacity: .7 }, { cast: false });
        if (i < 3) continue; // nearer the set, the towers beside the block line the street
        b.box([w, h, 9], [x, h / 2, 3.5], look, { cast: false });
        for (let y = 3.5; y < h - 1; y += 3.2) b.box([w - 1.4, 1.3, .05], [x, y, 8.04], { color: '#56656d', rough: .2, metal: .4, opacity: .7 }, { cast: false });
      }
    }
    for (let i = 0; i < 8; i++) { const h = 10 + (i % 3) * 3;b.box([9, h, 8], [minX - 6 + i * 10, h / 2, maxZ + 9], { surface: i % 2 ? 'brick' : 'concrete', color: i % 2 ? '#b9806a' : '#cfc8bb', rough: .85 }, { cast: false }); }
  });
}

/** Ara Play's mission layout for the bank: these points pass the mission's route checks. */
export const BANK_PLAY = {
  gate: { x: 0, z: -5 },
  starts: [{ x: -18, z: 22 }, { x: 18, z: 22.5 }, { x: -18, z: 22 }],
  keys: [{ x: -21, z: 1.5 }, { x: 17, z: -1.5 }, { x: -9, z: 3.5 }],
  exits: [{ x: 1.5, z: -38 }, { x: 22, z: -38 }, { x: -20, z: -37.5 }],
  patrol: [{ x: 0, z: -12 }, { x: 16, z: -11 }, { x: 1, z: -30 }, { x: -28.5, z: -20 }],
  guards: [{ x: 5.5, z: -12 }, { x: 12, z: -33 }, { x: -12, z: -11 }],
  enemySpawns: [{ x: 13, z: -11 }, { x: 2, z: -16 }, { x: -20, z: -9 }, { x: -28.5, z: -26 }, { x: 20, z: -19 }, { x: 0, z: -26 }],
  captives: [{ x: -21, z: -28.2 }, { x: 21, z: -29.5 }, { x: -12.5, z: -22 }],
  supplyRows: [-10, -22, -31, 2, 7, -16, -28],
  supplyLanes: [-12, 12, 6, -6, 20, -20],
  // A helicopter lands in the main street, lengthways between the crossing's bollards and the parked cars, door towards the bank.
  helipad: { x: 1, z: 15, yaw: Math.PI / 2 },
};
