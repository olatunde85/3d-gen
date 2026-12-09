/**
 * The airliner cabin: the economy cabin of a passenger jet in flight by day, built in code for Studio's
 * `airliner-cabin` set.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside the cabin x -1.8…1.8, z -8…8, 2.3 m to the ceiling; the
 * plane's front is +Z):
 * - Nine rows of three-and-three seats facing +Z from z -7.5 to -.78 (.84 apart), seats at x ±.5, ±.98, ±1.46;
 *   the aisle x -.25…25; a window by each row; overhead bins above with reading lights and air vents under them.
 * - The galley area z 0…7: exit doors on both sides at z 2.6 with crew jump seats folded beside them, the exit
 *   signs; the galley at the front with its carts, ovens and counter.
 * - The rear bulkhead (z -8) with the two lavatory doors.
 * The sides, ends and ceiling are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { sign } from './harbour';

const CABIN = { minX: -1.8, maxX: 1.8, minZ: -8, maxZ: 8 }, H = 2.3, ROWS = 9, ROW0 = -7.5, PITCH = .84, DOOR_Z = 2.6;

const FLOOR: Look = { surface: 'linen', color: '#3f4b60', rough: 1 };
const LINING: Look = { color: '#eceae4', rough: .5 };
const FABRIC: Look = { surface: 'linen', color: '#2d4766', rough: .95 };
const COVER: Look = { surface: 'linen', color: '#d8dcdf', rough: .9 };
const TRIM: Look = { color: '#2a2f36', rough: .45 };
const PLASTIC: Look = { color: '#d9dad6', rough: .4 };
const STEEL: Look = { surface: 'brushed', color: '#b8bdc0', rough: .3, metal: .85 };
const DARK: Look = { color: '#22262b', rough: .45 };
const LIGHT: Look = { color: '#f4f4f0', emissive: '#f2f4f6', glow: .6 };

const rowZ = (row: number) => ROW0 + row * PITCH;

export function buildAirlinerCabin(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('airliner-cabin');
  const { minX, maxX, minZ, maxZ } = CABIN;
  b.box([maxX - minX, .1, maxZ - minZ], [0, -.05, 0], FLOOR, { cast: false });
  b.box([.5, .006, maxZ - minZ], [0, .003, 0], { surface: 'linen', color: '#56637a', rough: 1 }, { cast: false });
  // The floor-path lights along the aisle.
  for (const s of [-1, 1]) b.box([.02, .008, -ROW0], [s * .27, .004, ROW0 / 2], { color: '#f6efe0', emissive: '#f6e4c0', glow: .5 }, { cast: false });
  const view = skyView();
  for (const side of [-1, 1] as const) b.section(side < 0 ? 'wall-west' : 'wall-east', 'wall', () => sideWall(b, side, view));
  ends(b);
  ceiling(b);
  b.section('rows', 'static', () => {
    for (let row = 0; row < ROWS; row++) for (const side of [-1, 1] as const) {
      const z = rowZ(row);
      for (const x of [.5, .98, 1.46]) seat(b, side * x, z);
      // The armrests between and at the ends of the row, the leg frame.
      for (const x of [.26, .74, 1.22, 1.7]) b.box([.05, .06, .42], [side * x, .64, z - .02], TRIM, { cast: false });
      for (const x of [.6, 1.36]) b.box([.04, .3, .5], [side * x, .15, z - .05], STEEL, { cast: false });
      b.solid(side * .98, z - .05, 1.44, .55, 1.15, { id: 'row' });
    }
  });
  galley(b);
  b.regions.push({ id: 'galley-area', kind: 'court', bounds: [-1.2, .2, 1.2, 6.6], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: minX + .05, maxX: maxX - .05, minZ: minZ + .05, maxZ: maxZ - .05 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

/** The painted view through the windows: blue sky over white cloud tops (flat bands; no gradients). */
function skyView() {
  const c = document.createElement('canvas');c.width = 128;c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    ['#6f9fd0', '#82afd9', '#98bfe0', '#b2d0e8'].forEach((col, i) => { g.fillStyle = col;g.fillRect(0, i * 16, 128, 16); });
    g.fillStyle = '#eef3f6';g.fillRect(0, 64, 128, 22);g.fillStyle = '#dfe8ee';g.fillRect(0, 86, 128, 42);
    g.fillStyle = '#ffffff';for (let i = 0; i < 4; i++) g.fillRect(i * 36 - 8, 58 + (i % 3) * 5, 40, 9);
  }
  const map = new THREE.CanvasTexture(c);map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .85, roughness: .4 });
}

/** A side: the lining with a window by each row, the door at the galley with its jump seat and exit sign. */
function sideWall(b: VenueBuilder, side: -1 | 1, view: THREE.Material) {
  const { minZ, maxZ } = CABIN, x = side * (CABIN.maxX + .05), inner = side * CABIN.maxX, yaw = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  const d0 = DOOR_Z - .5, d1 = DOOR_Z + .5;
  b.box([.1, H, d0 - minZ], [x, H / 2, (minZ + d0) / 2], LINING);b.box([.1, H, maxZ - d1], [x, H / 2, (d1 + maxZ) / 2], LINING);
  b.box([.1, H - 1.95, d1 - d0], [x, 1.95 + (H - 1.95) / 2, DOOR_Z], LINING);
  // The sidewall bulges in at shoulder height over the seats.
  b.box([.14, .7, -ROW0 + .4], [inner - side * .07, .55, ROW0 / 2], LINING, { cast: false });
  for (let row = 0; row < ROWS; row++) {
    const z = rowZ(row) - .1;
    b.panel(.24, .34, [inner - side * .15, 1.22, z], view, yaw);
    b.box([.04, .44, .32], [inner - side * .13, 1.22, z], { color: '#d9dbd8', rough: .5 }, { cast: false });
    b.box([.03, .08, .26], [inner - side * .16, 1.43, z], { color: '#e8e8e4', rough: .5 }, { cast: false });
  }
  b.box([.12, .3, -ROW0 + .4], [inner - side * .07, 1.25, ROW0 / 2], LINING, { cast: false });
  // The door, shut: its frame, the arming handle and the window; the folded jump seat; the exit sign over it.
  b.box([.06, 1.93, 1], [inner - side * .02, .965, DOOR_Z], { color: '#d8d9d5', rough: .45 }, { round: .05 });
  b.box([.05, .1, .45], [inner - side * .06, 1.05, DOOR_Z], STEEL, { cast: false });
  b.panel(.22, .26, [inner - side * .055, 1.4, DOOR_Z], view, yaw);
  b.box([.12, .6, .42], [inner - side * .1, 1.1, d1 + .35], PLASTIC, { round: .03 });
  b.panel(.5, .16, [inner - side * .04, 2.08, DOOR_Z], sign('EXIT', '#2f7a50'), yaw);
  b.solid(x, (minZ + d0) / 2, .1, d0 - minZ, H, { id: 'wall', kind: 'wall' });b.solid(x, (d1 + maxZ) / 2, .1, maxZ - d1, H, { id: 'wall', kind: 'wall' });
}

/** An economy seat facing +Z: the shell, the cushion, a tall back with a headrest cover, the tray table behind. */
function seat(b: VenueBuilder, x: number, z: number) {
  b.box([.44, .1, .46], [x, .42, z], FABRIC, { round: .03 });
  b.box([.44, .2, .4], [x, .27, z - .02], TRIM);
  b.box([.44, .76, .1], [x, .85, z - .25], FABRIC, { round: .03, rx: -.1 });
  b.box([.3, .2, .02], [x, 1.12, z - .19], COVER, { rx: -.1, cast: false });
  b.box([.44, .74, .03], [x, .84, z - .31], { color: '#3a3f46', rough: .5 }, { rx: -.1, cast: false });
  b.box([.36, .02, .22], [x, .78, z - .35], { color: '#4a4f56', rough: .5 }, { rx: -.1 + Math.PI / 2, cast: false });
  b.seat(x, .47, z + .02, 0);
}

/** The rear bulkhead with the two lavatory doors and their signs; the forward bulkhead behind the galley. */
function ends(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = CABIN, w = maxX - minX + .1;
  b.section('wall-back', 'wall', () => {
    b.box([w, H, .1], [0, H / 2, minZ - .05], LINING);
    for (const x of [-.5, .5]) {
      b.box([.7, 1.9, .03], [x, .95, minZ + .015], PLASTIC, { round: .02 });
      b.box([.03, .14, .03], [x + (x < 0 ? .27 : -.27), 1, minZ + .04], STEEL, { cast: false });
      b.panel(.3, .1, [x, 1.75, minZ + .035], sign('VACANT', '#3f7a4f'));
    }
    b.solid(0, minZ - .05, w, .1, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-front', 'wall', () => {
    b.box([w, H, .1], [0, H / 2, maxZ + .05], LINING);
    b.solid(0, maxZ + .05, w, .1, H, { id: 'wall', kind: 'wall' });
  });
}

/** The overhead bins over the rows, the passenger service units under them, the lights down the middle. */
function ceiling(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = CABIN, len = maxZ - minZ, binLen = -ROW0 + .3, binZ = ROW0 / 2 - .05;
  b.section('ceiling', 'ceiling', () => {
    const air = <T extends { userData: Record<string, unknown> }>(m: T) => { m.userData.ceiling = true;return m; };
    air(b.box([maxX - minX + .1, .06, len], [0, H + .03, 0], { color: '#f0f0ec', rough: .8 }, { cast: false }));
    air(b.box([.4, .02, len - .5], [0, H - .01, 0], LIGHT, { cast: false }));
    for (const s of [-1, 1]) {
      air(b.box([.62, .42, binLen], [s * (CABIN.maxX - .31), 1.95, binZ], { color: '#f2f2ee', rough: .4 }, { cast: false }));
      air(b.box([.6, .02, binLen], [s * (CABIN.maxX - .31), 1.73, binZ], { color: '#d4d6d2', rough: .5 }, { cast: false }));
      air(b.box([.02, .03, binLen], [s * (CABIN.maxX - .62), 1.76, binZ], { color: '#a9c8f0', emissive: '#a9c8f0', glow: .5 }, { cast: false }));
      for (let row = 0; row < ROWS; row++) for (const x of [.6, 1.1]) air(b.cylinder(.025, .025, .015, [s * x, 1.715, rowZ(row) + .1], { color: '#fbf8f0', emissive: '#fff1d0', glow: .4 }, { seg: 10, cast: false }));
      // The bins over the galley: a shelf of crew stowage, closed.
      air(b.box([.5, .32, 4], [s * (CABIN.maxX - .25), 2.0, 4.9], { color: '#f2f2ee', rough: .4 }, { cast: false }));
    }
  });
}

/** The galley at the front: carts under a counter, ovens and lockers above, a coffee maker; a curtain rail. */
function galley(b: VenueBuilder) {
  b.section('galley', 'static', () => {
    const z = 7.55;
    for (const x of [-1.1, 1.1]) {
      b.box([1.2, 1.05, .6], [x, .525, z], { color: '#c8cbc8', rough: .4, metal: .3 });
      for (const dx of [-.3, .3]) {
        b.box([.56, .95, .02], [x + dx, .5, z - .31], STEEL, { cast: false });
        b.box([.4, .04, .02], [x + dx, .82, z - .33], DARK, { cast: false });
      }
      b.box([1.2, .04, .62], [x, 1.07, z], { color: '#9ea3a6', rough: .3, metal: .5 });
      b.box([1.2, .6, .4], [x, 1.75, z + .1], { color: '#d2d4d1', rough: .4 });
      for (const dx of [-.3, .3]) b.box([.5, .45, .02], [x + dx, 1.75, z - .11], { color: '#bfc2bf', rough: .35, metal: .3 }, { cast: false });
      b.solid(x, z, 1.2, .6, 2.05, { id: 'galley' });
    }
    b.box([.24, .3, .22], [-1.3, 1.24, z - .05], DARK, { round: .02 });
    for (let i = 0; i < 5; i++) b.cylinder(.035, .03, .1, [.7 + i * .09, 1.14, z - .1], { color: '#f4f4f0', rough: .4 }, { seg: 10, cast: false });
    // The curtain rail between galley and cabin, the curtain drawn back.
    b.cylinder(.012, .012, 3.4, [0, 2.15, 6.6], STEEL, { rz: Math.PI / 2, seg: 8, cast: false });
    for (const s of [-1, 1]) b.box([.35, 1.95, .06], [s * 1.55, 1.15, 6.6], { surface: 'linen', color: '#3a5574', rough: 1 });
  });
}
