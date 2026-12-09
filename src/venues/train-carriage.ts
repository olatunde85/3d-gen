/**
 * The train carriage: inside an intercity coach by day, built in code for Studio's `train-carriage` set.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside the coach x -1.45…1.45, z -9…9, 2.4 m to the ceiling;
 * the train's front is +Z):
 * - Four bays of four seats around tables, at z -7.1, -4.6, -2.1 and 5.35; seats at x ±.58 and ±1.08, the near pair
 *   facing +Z at z - .72, the far pair facing -Z at z + .72; a window over each table.
 * - The vestibule z 0…3: sliding doors on both sides at z 1.5, grab poles at x ±.6; a luggage stack at the front of it.
 * - Overhead luggage racks along both walls with bags on them; lights along the ceiling.
 * - The end door at the back (z -9) with the coach letter over it; the front end (z 9) with its door.
 * The walls, ends and ceiling are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { sign } from './harbour';

const COACH = { minX: -1.45, maxX: 1.45, minZ: -9, maxZ: 9 }, H = 2.4, BAYS = [-7.1, -4.6, -2.1, 5.35], DOOR_Z = 1.5;

const FLOOR: Look = { color: '#55595d', rough: .7 };
const CARPET: Look = { surface: 'linen', color: '#4d5868', rough: 1 };
const WALL: Look = { color: '#dcd9d0', rough: .6 };
const MOQUETTE: Look = { surface: 'linen', color: '#3f5f7c', rough: .95 };
const HEADREST: Look = { surface: 'linen', color: '#d9d4c6', rough: .9 };
const TRIM: Look = { color: '#2e3439', rough: .5 };
const STEEL: Look = { surface: 'brushed', color: '#b4babd', rough: .3, metal: .85 };
const POLE: Look = { color: '#d2ad45', rough: .35, metal: .5 };
const TABLE: Look = { surface: 'oak', color: '#9a8468', rough: .45 };
const DOOR: Look = { color: '#47606a', rough: .45, metal: .2 };
const LIGHT: Look = { color: '#f3f1e8', emissive: '#f6f3e8', glow: .95 };

export function buildTrainCarriage(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('train-carriage');
  const { minX, maxX, minZ, maxZ } = COACH;
  b.box([maxX - minX, .1, maxZ - minZ], [0, -.05, 0], FLOOR, { cast: false });
  b.box([.7, .008, maxZ - minZ - .4], [0, .004, 0], CARPET, { cast: false });
  const view = countryView();
  for (const side of [-1, 1] as const) b.section(side < 0 ? 'wall-west' : 'wall-east', 'wall', () => sideWall(b, side, view));
  ends(b);
  ceiling(b);
  b.section('seats', 'static', () => {
    for (const zc of BAYS) for (const side of [-1, 1] as const) {
      for (const x of [side * .58, side * 1.08]) { seat(b, x, zc - .72, 0, side);seat(b, x, zc + .72, Math.PI, side); }
      // The table off the wall, on its pedestal.
      b.box([.95, .04, .62], [side * .87, .74, zc], TABLE, { round: .015 });
      b.box([.95, .03, .64], [side * .87, .705, zc], TRIM, { cast: false });
      b.cylinder(.035, .035, .7, [side * .87, .35, zc], STEEL, { seg: 10 });b.box([.3, .02, .3], [side * .87, .01, zc], STEEL, { cast: false });
      b.solid(side * .87, zc, .95, .62, .76, { id: 'table' });
    }
  });
  b.section('vestibule', 'static', () => {
    for (const [x, z] of [[-.6, .4], [.6, .4], [-.6, 2.6], [.6, 2.6]] as const) {
      b.cylinder(.02, .02, H, [x, H / 2, z], POLE, { seg: 10 });b.solid(x, z, .06, .06, H, { id: 'pole' });
    }
    // The luggage stack at the front of the vestibule, with cases on its shelves.
    const x = -1.05, z = 3.4;
    for (const y of [.05, .7, 1.35]) b.box([.75, .03, .5], [x, y, z], STEEL);
    for (const dx of [-.36, .36]) for (const dz of [-.23, .23]) b.box([.03, 1.4, .03], [x + dx, .7, z + dz], STEEL);
    for (const [y, w, h, c] of [[.07, .5, .55, '#2f3a46'], [.72, .55, .4, '#5a4a3e'], [.72, .15, .3, '#7d6b55']] as const) b.box([w, h, .38], [x + (w > .3 ? -.08 : .25), y + h / 2, z], { color: c, rough: .6 }, { round: .04 });
    b.solid(x, z, .75, .5, 1.4, { id: 'luggage' });
  });
  b.regions.push({ id: 'vestibule', kind: 'court', bounds: [-1.2, .2, 1.2, 2.8], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: minX + .05, maxX: maxX - .05, minZ: minZ + .05, maxZ: maxZ - .05 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

/** The painted view through the windows: sky, far hills, near fields and hedgerows (flat bands; no gradients). */
function countryView() {
  const c = document.createElement('canvas');c.width = 256;c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    const band = (color: string, y: number, h: number) => { g.fillStyle = color;g.fillRect(0, y, 256, h); };
    ['#94bad8', '#a6c6df', '#b9d2e5'].forEach((col, i) => band(col, i * 18, 18));
    band('#8aa595', 54, 12);band('#7fa06a', 66, 22);band('#6a9150', 88, 40);
    g.fillStyle = '#4e7040';for (let i = 0; i < 12; i++) g.fillRect(i * 23, 60 - (i % 4) * 3, 14, 12 + (i % 4) * 3);
    g.fillStyle = '#c8b27a';for (let i = 0; i < 5; i++) g.fillRect(i * 56 + 8, 96, 30, 6);
  }
  const map = new THREE.CanvasTexture(c);map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .85, roughness: .4 });
}

/** A side wall: the lining, the windows over the tables, the door at the vestibule, the luggage rack and bags. */
function sideWall(b: VenueBuilder, side: -1 | 1, view: THREE.Material) {
  const { minZ, maxZ } = COACH, x = side * (COACH.maxX + .05), inner = side * COACH.maxX, len = maxZ - minZ;
  const yaw = side < 0 ? Math.PI / 2 : -Math.PI / 2, d0 = DOOR_Z - .6, d1 = DOOR_Z + .6;
  // The wall in two pieces either side of the door opening, the panel over it.
  b.box([.1, H, d0 - minZ], [x, H / 2, (minZ + d0) / 2], WALL);
  b.box([.1, H, maxZ - d1], [x, H / 2, (d1 + maxZ) / 2], WALL);
  b.box([.1, H - 2.05, d1 - d0], [x, 2.05 + (H - 2.05) / 2, DOOR_Z], WALL);
  // The dado under the windows and the heater duct along the floor.
  b.box([.03, .12, len], [inner - side * .06, .06, 0], TRIM, { cast: false });
  for (const zc of BAYS) {
    b.panel(1.75, .85, [inner - side * .012, 1.32, zc], view, yaw);
    for (const dz of [-.9, .9]) b.box([.06, .95, .06], [inner - side * .03, 1.32, zc + dz], TRIM, { cast: false });
    for (const dy of [-.45, .45]) b.box([.07, .06, 1.86], [inner - side * .03, 1.32 + dy, zc], TRIM, { cast: false });
    b.box([.12, .03, 1.8], [inner - side * .06, .87, zc], TRIM, { cast: false });
  }
  // The sliding door: two leaves with windows, the yellow edge strips, the open button.
  for (const s of [-1, 1]) {
    const z = DOOR_Z + s * .3;
    b.box([.05, 2.03, .58], [inner - side * .02, 1.015, z], DOOR);
    b.panel(.38, .6, [inner - side * .05, 1.4, z], view, yaw);
  }
  for (const z of [d0 + .02, d1 - .02]) b.box([.06, 2.05, .03], [inner - side * .03, 1.025, z], POLE, { cast: false });
  b.cylinder(.04, .04, .02, [inner - side * .02, 1.15, d1 + .2], { color: '#62b06a', emissive: '#4fa257', glow: .8 }, { rz: Math.PI / 2, seg: 14, cast: false });
  // The luggage rack above the windows, its lip, and bags along it.
  b.box([.42, .03, len - 1], [inner - side * .24, 1.95, 0], STEEL);
  b.box([.02, .1, len - 1], [inner - side * .45, 1.99, 0], STEEL, { cast: false });
  const bags = ['#5d4c3f', '#3c4a57', '#6b6355', '#2e4250'];
  BAYS.forEach((zc, i) => b.box([.36, .3 + (i % 2) * .08, .55], [inner - side * .25, 2.12 + (i % 2) * .04, zc - .3 + side * .2], { color: bags[i % 4], rough: .7 }, { round: .05 }));
  b.solid(x, (minZ + d0) / 2, .1, d0 - minZ, H, { id: 'wall', kind: 'wall' });b.solid(x, (d1 + maxZ) / 2, .1, maxZ - d1, H, { id: 'wall', kind: 'wall' });
}

/** A seat facing +Z at yaw 0: the frame, the cushion, a tall back with a pale headrest cover, an armrest on the aisle. */
function seat(b: VenueBuilder, x: number, z: number, yaw: number, side: number) {
  b.at(x, 0, z, yaw, () => {
    b.box([.48, .3, .44], [0, .2, 0], TRIM);
    b.box([.48, .12, .5], [0, .42, .02], MOQUETTE, { round: .04 });
    b.box([.48, .78, .12], [0, .86, -.24], MOQUETTE, { round: .04, rx: -.1 });
    b.box([.34, .16, .03], [0, 1.16, -.19], HEADREST, { rx: -.1, cast: false });
  });
  // The armrest on the aisle side of the aisle seats.
  if (Math.abs(x) < .8) b.box([.05, .06, .4], [x - side * .26, .66, z + (yaw ? .03 : -.03)], TRIM);
  b.seat(x, .49, z + (yaw ? -.02 : .02), yaw);
  b.solid(x, z, .48, .5, 1.2, { id: 'seat' });
}

/** The two ends: the gangway doors with their windows, the coach letter, the information screen. */
function ends(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = COACH, w = maxX - minX + .1;
  for (const [name, z, s] of [['wall-back', minZ - .05, 1], ['wall-front', maxZ + .05, -1]] as const) b.section(name, 'wall', () => {
    const face = z + s * .05;
    b.box([w, H, .1], [0, H / 2, z], WALL);
    b.box([.9, 1.95, .04], [0, .975, face + s * .02], DOOR);
    b.box([.5, .5, .01], [0, 1.45, face + s * .045], { color: '#2a3238', rough: .1, metal: .4 }, { cast: false });
    for (const dx of [-.47, .47]) b.box([.04, 2, .05], [dx, 1, face + s * .02], STEEL, { cast: false });
    if (s > 0) {
      b.panel(.6, .26, [0, 2.15, face + .012], sign('COACH C', '#2d3a46'));
      b.box([.9, .14, .05], [0, 2.15, face + .03], TRIM, { cast: false });
    } else b.panel(.8, .14, [0, 2.15, face - .012], sign('NEXT STOP  ·  HILLCREST', '#101417'), Math.PI);
    b.solid(0, z, w, .1, H, { id: 'wall', kind: 'wall' });
  });
}

function ceiling(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = COACH, len = maxZ - minZ;
  b.section('ceiling', 'ceiling', () => {
    const air = <T extends { userData: Record<string, unknown> }>(m: T) => { m.userData.ceiling = true;return m; };
    air(b.box([maxX - minX + .1, .08, len], [0, H + .04, 0], { color: '#e7e5dd', rough: .8 }, { cast: false }));
    // The curved coves over the racks, the light strip down the middle.
    for (const s of [-1, 1]) air(b.box([.5, .04, len], [s * 1.08, H - .12, 0], { color: '#e7e5dd', rough: .8 }, { rz: s * .4, cast: false }));
    for (let z = minZ + 1; z < maxZ; z += 2.2) air(b.box([.45, .02, 1.6], [0, H - .012, z], LIGHT, { cast: false }));
  });
}
