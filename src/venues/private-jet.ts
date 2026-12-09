/**
 * The private jet: the cabin of a business jet above the clouds at sunset, built in code for Studio's `private-jet` set.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside the cabin x -1.3…1.3, z -5…5, 2 m to the ceiling; the
 * jet's front is +Z):
 * - The club: four cream leather seats at x ±.78 in facing pairs (z -1.55 facing forward, z .15 facing back) around
 *   walnut tables at z -.7; an oval window by each.
 * - Aft: the divan along the right wall at x .88, z -3.9…-2.7 facing across the cabin; a single seat on the left at
 *   (-.82, -3.6) facing it, a side table with a lamp; the washroom door in the rear bulkhead.
 * - Forward: the open entry area z 1…4.5, the airstair door on the left at z 3.3, the galley at the front left with
 *   a coffee machine and glasses, a cabinet opposite.
 * - Walnut side ledges along both walls under the windows; the arched ceiling with its light coves.
 * The sides, ends and ceiling are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';

const CABIN = { minX: -1.3, maxX: 1.3, minZ: -5, maxZ: 5 }, H = 2, WIN_Y = 1.15, DOOR_Z = 3.3;

const FLOOR: Look = { surface: 'carpet-sand', color: '#8a7a66', rough: 1 };
const LINING: Look = { surface: 'leather', color: '#d9cfbd', rough: .6 };
const WALNUT: Look = { surface: 'walnut', color: '#6a4a33', rough: .3 };
const LEATHER: Look = { surface: 'leather', color: '#e6dcc8', rough: .55 };
const PIPING: Look = { color: '#8f7a5c', rough: .5 };
const BRASS: Look = { color: '#c3a265', rough: .3, metal: .9 };
const COVE: Look = { color: '#fff1d8', emissive: '#ffd9a0', glow: 1.1 };

export function buildPrivateJet(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('private-jet');
  const { minX, maxX, minZ, maxZ } = CABIN;
  b.box([maxX - minX, .1, maxZ - minZ], [0, -.05, 0], FLOOR, { cast: false });
  b.box([.6, .006, maxZ - minZ - .6], [0, .003, 0], { surface: 'carpet-sand', color: '#6f6252', rough: 1 }, { cast: false });
  const view = sunsetView();
  for (const side of [-1, 1] as const) b.section(side < 0 ? 'wall-west' : 'wall-east', 'wall', () => sideWall(b, side, view));
  ends(b);
  ceiling(b);
  b.section('club', 'static', () => {
    for (const side of [-1, 1] as const) {
      const x = side * .78;
      seat(b, x, -1.55, 0);seat(b, x, .15, Math.PI);
      // The table folds out of the side ledge: a walnut leaf on a brass post.
      b.box([.66, .04, .55], [side * .8, .72, -.7], WALNUT, { round: .02 });
      b.cylinder(.03, .03, .68, [side * .8, .34, -.7], BRASS, { seg: 10 });
      b.cylinder(.03, .03, .1, [side * .7, .79, -.55], { color: '#f2ead8', rough: .2, opacity: .6 }, { seg: 12, cast: false });
      b.solid(side * .8, -.7, .66, .55, .74, { id: 'table' });
    }
  });
  b.section('aft', 'static', () => {
    // The divan along the right wall, facing across the cabin.
    const x = .95;
    b.box([.6, .36, 1.9], [x, .18, -3.3], WALNUT);
    b.box([.6, .12, 1.9], [x - .02, .42, -3.3], LEATHER, { round: .04 });
    b.box([.14, .5, 1.9], [x + .26, .74, -3.3], LEATHER, { round: .05, rz: -.12 });
    for (const z of [-3.95, -2.65]) b.box([.6, .22, .12], [x, .55, z], LEATHER, { round: .04 });
    for (const z of [-3.85, -3.3, -2.75]) b.seat(x - .05, .48, z, -Math.PI / 2);
    b.solid(x, -3.3, .6, 1.9, .7, { id: 'divan' });
    // The single seat facing it, the side table and its lamp.
    seat(b, -.82, -3.6, Math.PI / 2);
    b.box([.45, .5, .45], [-.98, .25, -2.75], WALNUT, { round: .02 });
    b.cylinder(.05, .07, .22, [-.98, .61, -2.75], BRASS, { seg: 14 });b.cylinder(.1, .14, .16, [-.98, .8, -2.75], { color: '#f6ecd8', emissive: '#ffdfa8', glow: .6 }, { seg: 16, open: true });
    b.solid(-.98, -2.75, .45, .45, .9, { id: 'side-table' });
  });
  b.section('galley', 'static', () => {
    const x = -.78, z = 4.62;
    b.box([1, .95, .7], [x, .475, z], WALNUT);
    b.box([1.02, .04, .72], [x, .97, z], { surface: 'marble', color: '#ece6da', rough: .2 });
    b.box([.26, .34, .3], [x - .25, 1.16, z + .1], { color: '#2d2b29', rough: .3, metal: .5 }, { round: .02 });
    for (let i = 0; i < 4; i++) b.cylinder(.035, .03, .14, [x + .1 + i * .09, 1.06, z - .15], { color: '#e8eef0', rough: .05, opacity: .5 }, { seg: 12, cast: false });
    b.box([1, .45, .35], [x, 1.6, z + .15], WALNUT);
    b.solid(x, z, 1, .7, 2, { id: 'galley' });
    // The cabinet opposite, a tray of fruit on it.
    b.box([.6, .8, .7], [.95, .4, 4.55], WALNUT);b.box([.62, .03, .72], [.95, .815, 4.55], { surface: 'marble', color: '#ece6da', rough: .2 });
    for (const [dx, dz, c] of [[-.08, -.05, '#d79a3a'], [.06, .02, '#8db04a'], [0, .1, '#c9a23e']] as const) b.sphere(.045, [.95 + dx, .87, 4.55 + dz], { color: c, rough: .5 }, { seg: 10 });
    b.solid(.95, 4.55, .6, .7, .85, { id: 'cabinet' });
  });
  b.regions.push({ id: 'entry', kind: 'court', bounds: [-.4, 1, .4, 4], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: minX + .05, maxX: maxX - .05, minZ: minZ + .05, maxZ: maxZ - .05 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

/** The painted view through the windows: a sunset sky over a deck of cloud (flat bands; no gradients). */
function sunsetView() {
  const c = document.createElement('canvas');c.width = 128;c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    ['#7e8fb8', '#b49ab0', '#dba58a', '#efbd88', '#f6d29e'].forEach((col, i) => { g.fillStyle = col;g.fillRect(0, i * 14, 128, 14); });
    g.fillStyle = '#f3dfc0';g.fillRect(0, 70, 128, 14);g.fillStyle = '#e6c7a4';g.fillRect(0, 84, 128, 44);
    g.fillStyle = '#fbe9d0';for (let i = 0; i < 5; i++) g.fillRect(i * 29 - 6, 64 + (i % 3) * 5, 34, 8);
  }
  const map = new THREE.CanvasTexture(c);map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .9, roughness: .4 });
}

/** A side: the lining, the oval windows with their shades, the walnut ledge; the airstair door on the left. */
function sideWall(b: VenueBuilder, side: -1 | 1, view: THREE.Material) {
  const { minZ, maxZ } = CABIN, x = side * (CABIN.maxX + .05), inner = side * CABIN.maxX, yaw = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  const door = side < 0, d0 = DOOR_Z - .45, d1 = DOOR_Z + .45;
  if (door) {
    b.box([.1, H, d0 - minZ], [x, H / 2, (minZ + d0) / 2], LINING);b.box([.1, H, maxZ - d1], [x, H / 2, (d1 + maxZ) / 2], LINING);
    b.box([.1, H - 1.75, d1 - d0], [x, 1.75 + (H - 1.75) / 2, DOOR_Z], LINING);
    // The airstair door, shut: its handle and the seal around it.
    b.box([.05, 1.75, .9], [inner - side * .01, .875, DOOR_Z], { color: '#e9e2d4', rough: .5 }, { round: .04 });
    b.box([.04, .04, .2], [inner - side * .045, 1, DOOR_Z - .15], BRASS, { cast: false });
    b.box([.03, .5, .3], [inner - side * .04, 1.25, DOOR_Z + .1], { color: '#d2c8b6', rough: .5 }, { cast: false });
    b.solid(x, (minZ + d0) / 2, .1, d0 - minZ, H, { id: 'wall', kind: 'wall' });b.solid(x, (d1 + maxZ) / 2, .1, maxZ - d1, H, { id: 'wall', kind: 'wall' });
  } else {
    b.box([.1, H, maxZ - minZ], [x, H / 2, 0], LINING);
    b.solid(x, 0, .1, maxZ - minZ, H, { id: 'wall', kind: 'wall' });
  }
  // The walnut ledge under the windows, on its own panel; the windows above it.
  const ledge = (z0: number, z1: number) => {
    b.box([.22, .55, z1 - z0], [inner - side * .11, .275, (z0 + z1) / 2], LINING);
    b.box([.24, .04, z1 - z0], [inner - side * .12, .57, (z0 + z1) / 2], WALNUT, { cast: false });
  };
  // The aft seats stand against the bare wall on both sides.
  ledge(-2.4, door ? d0 - .1 : 3.9);
  for (const z of [-4, -3.3, -2.6, -1.55, -.7, .15, 1.3, 2.3]) {
    if (!door && z < -2.4 && z > -4.2) continue;
    b.panel(.3, .38, [inner - side * .04, WIN_Y, z], view, yaw);
    b.cylinder(.24, .24, .02, [inner - side * .02, WIN_Y, z], { color: '#cdbfa8', rough: .5 }, { rz: Math.PI / 2, seg: 24, cast: false });
    b.box([.035, .14, .36], [inner - side * .03, WIN_Y + .22, z], { color: '#e8e0d0', rough: .6 }, { cast: false });
  }
  // The divan's side of the cabin keeps its windows over it.
  if (!door) for (const z of [-4, -3.3, -2.6]) {
    b.panel(.3, .38, [inner - side * .04, WIN_Y + .1, z], view, yaw);
    b.cylinder(.24, .24, .02, [inner - side * .02, WIN_Y + .1, z], { color: '#cdbfa8', rough: .5 }, { rz: Math.PI / 2, seg: 24, cast: false });
  }
}

/** A club seat facing +Z at yaw 0: a wide leather armchair with rolled arms on a walnut swivel base. */
function seat(b: VenueBuilder, x: number, z: number, yaw: number) {
  b.at(x, 0, z, yaw, () => {
    b.cylinder(.2, .24, .18, [0, .09, 0], WALNUT, { seg: 18 });
    b.box([.62, .16, .56], [0, .33, .02], LEATHER, { round: .05 });
    b.box([.6, .12, .52], [0, .45, .03], LEATHER, { round: .05 });
    b.box([.58, .72, .16], [0, .86, -.24], LEATHER, { round: .07, rx: -.14 });
    b.box([.4, .14, .08], [0, 1.18, -.27], PIPING, { round: .03, rx: -.14, cast: false });
    for (const s of [-1, 1]) b.box([.08, .2, .5], [s * .27, .58, 0], LEATHER, { round: .03 });
  });
  b.seat(x, .51, z + Math.cos(yaw) * .03, yaw);
  b.solid(x, z, .62, .62, 1.25, { id: 'seat' });
}

/** The ends: the rear bulkhead with the washroom door, the forward bulkhead behind the galley. */
function ends(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = CABIN, w = maxX - minX + .1;
  b.section('wall-back', 'wall', () => {
    b.box([w, H, .1], [0, H / 2, minZ - .05], WALNUT);
    b.box([.75, 1.8, .03], [0, .9, minZ + .015], { color: '#e3d9c6', rough: .5 });
    for (const dx of [-.39, .39]) b.box([.04, 1.82, .05], [dx, .91, minZ + .02], BRASS, { cast: false });
    b.box([.03, .14, .03], [.28, 1, minZ + .045], BRASS, { cast: false });
    b.solid(0, minZ - .05, w, .1, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-front', 'wall', () => {
    b.box([w, H, .1], [0, H / 2, maxZ + .05], WALNUT);
    b.box([.6, .35, .02], [0, 1.65, maxZ - .01], { color: '#151a1f', emissive: '#4a6c8a', glow: .35 }, { cast: false });
    b.solid(0, maxZ + .05, w, .1, H, { id: 'wall', kind: 'wall' });
  });
}

function ceiling(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = CABIN, len = maxZ - minZ;
  b.section('ceiling', 'ceiling', () => {
    const air = <T extends { userData: Record<string, unknown> }>(m: T) => { m.userData.ceiling = true;return m; };
    air(b.box([maxX - minX + .1, .06, len], [0, H + .03, 0], { color: '#efe6d6', rough: .8 }, { cast: false }));
    for (const s of [-1, 1]) {
      // The arched shoulders of the cabin, the warm cove light along them, the reading lights.
      air(b.box([.6, .05, len], [s * 1.02, H - .14, 0], LINING, { rz: s * .45, cast: false }));
      air(b.box([.05, .02, len - .4], [s * .68, H - .02, 0], COVE, { cast: false }));
      for (const z of [-3.3, -1.55, .15]) air(b.cylinder(.03, .03, .02, [s * .82, H - .1, z], { color: '#fff3dc', emissive: '#ffe1b0', glow: 1.2 }, { seg: 10, cast: false }));
    }
  });
}
