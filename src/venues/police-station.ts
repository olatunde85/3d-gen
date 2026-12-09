/**
 * The police station: the front office of a town police station on a weekday, built in code for Studio's
 * `police-station` set.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside walls x -7…7, z -6…6, 3.2 m to the ceiling):
 * - The front counter across the room at z -1.1 (x -5.6…3.2) with a glass screen over it; the lift-up flap and gap
 *   at x 3.2…4.4 lead behind.
 * - Behind the counter (z -6…-1.6): four desks with screens, the staff facing the counter; filing cabinets, the duty
 *   board, a street map and the doors to CUSTODY and INTERVIEW on the back wall.
 * - The public side (z 0…6): a row of waiting seats along the west wall facing +X, the noticeboard and leaflets above
 *   them, a water cooler; the glass entrance doors in the east wall (z 3.4).
 * Walls and the ceiling are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { CHROME, GLASS } from './architecture';
import { desk, plant } from './furniture';
import { screenMaterial } from './screens';
import { sign } from './harbour';

const ROOM = { minX: -7, maxX: 7, minZ: -6, maxZ: 6 }, H = 3.2;

const FLOOR: Look = { color: '#b9bdbd', rough: .5 };
const UPPER: Look = { surface: 'plaster', color: '#eef0ee', rough: .85 };
const LOWER: Look = { color: '#5d7488', rough: .55 };
const NAVY: Look = { color: '#22344a', rough: .45 };
const LAMINATE: Look = { color: '#d9dcd8', rough: .35 };
const GREY: Look = { color: '#8f979d', rough: .5, metal: .3 };
const DARK: Look = { color: '#25282b', rough: .45 };
const WOOD: Look = { surface: 'oak', color: '#c7a882', rough: .45 };
const CHECK = '#2f4f7a';

export function buildPoliceStation(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('police-station');
  floor(b);
  walls(b);
  ceiling(b);
  counter(b);
  office(b);
  publicSide(b);
  b.regions.push({ id: 'public-area', kind: 'court', bounds: [-5.2, 0, 5.6, 5.4], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

function floor(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM;
  b.box([maxX - minX, .1, maxZ - minZ], [0, -.05, 0], FLOOR, { cast: false });
  for (let x = minX + .6; x < maxX; x += .6) b.box([.008, .002, maxZ - minZ], [x, .001, 0], { color: '#a7abab', rough: .6 }, { cast: false });
  for (let z = minZ + .6; z < maxZ; z += .6) b.box([maxX - minX, .002, .008], [0, .001, z], { color: '#a7abab', rough: .6 }, { cast: false });
  // A barrier mat inside the doors.
  b.box([1.6, .012, 2.2], [6.1, .006, 3.4], { color: '#33373a', rough: .95 }, { cast: false });
}

/** Walls: blue-grey to the dado, pale above; a chequered band at shoulder height (the force's trim). */
function dado(b: VenueBuilder, len: number, at: (y: number, inset: number) => number[], alongX: boolean) {
  const size = (h: number, d: number) => alongX ? [len, h, d] : [d, h, len];
  b.box(size(1.1, .03), at(.55, .015), LOWER);
  b.box(size(.04, .05), at(1.12, .025), CHROME, { cast: false });
  b.box(size(.12, .02), at(1.75, .01), { color: CHECK, rough: .5 }, { cast: false });
}

function walls(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM, w = maxX - minX, d = maxZ - minZ;
  b.section('wall-back', 'wall', () => {
    const z = minZ - .1;
    b.box([w + .4, H, .2], [0, H / 2, z], UPPER);
    dado(b, w, (y, i) => [0, y, minZ + i], true);
    // The doors to CUSTODY and INTERVIEW: heavy grey doors with vision panels and keypads.
    for (const [x, label] of [[4.4, 'CUSTODY'], [6.1, 'INTERVIEW']] as const) {
      b.box([1, 2.15, .06], [x, 1.075, minZ + .03], GREY);b.box([.16, .5, .02], [x + .22, 1.55, minZ + .065], GLASS, { cast: false });
      for (const s of [-1, 1]) b.box([.08, 2.25, .1], [x + s * .54, 1.12, minZ + .05], DARK);b.box([1.16, .08, .1], [x, 2.22, minZ + .05], DARK);
      b.box([.03, .14, .08], [x - .38, 1.05, minZ + .1], CHROME);b.box([.1, .14, .03], [x + .65, 1.3, minZ + .02], DARK, { cast: false });
      b.panel(1, .2, [x, 2.45, minZ + .02], sign(label, '#22344a'));
    }
    // The duty board and the street map.
    b.box([2.4, 1.2, .03], [-1.4, 1.9, minZ + .02], { color: '#f6f7f4', rough: .3 });b.box([2.46, 1.26, .02], [-1.4, 1.9, minZ + .01], GREY, { cast: false });
    b.panel(2.2, .2, [-1.4, 2.35, minZ + .04], sign('DUTY  ·  TODAY', '#22344a'));
    for (let i = 0; i < 5; i++) { b.box([.9, .025, .004], [-2.0, 2.12 - i * .16, minZ + .04], { color: '#3a4a5a', rough: .8 }, { cast: false });b.box([.7, .025, .004], [-.9, 2.12 - i * .16, minZ + .04], { color: i % 2 ? '#3f7a4f' : '#3a4a5a', rough: .8 }, { cast: false }); }
    b.panel(1.8, 1.2, [1.6, 1.9, minZ + .03], streetMap());b.box([1.86, 1.26, .02], [1.6, 1.9, minZ + .015], DARK, { cast: false });
    b.solid(0, z, w + .4, .2, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-west', 'wall', () => {
    const x = minX - .1;
    b.box([.2, H, d], [x, H / 2, 0], UPPER);
    dado(b, d, (y, i) => [minX + i, y, 0], false);
    // The noticeboard over the waiting seats, with posters and notices.
    b.box([.03, 1.1, 2.6], [minX + .02, 1.9, 2.6], { color: '#a98d6a', rough: .9 });b.box([.02, 1.16, 2.66], [minX + .01, 1.9, 2.6], WOOD, { cast: false });
    const posters: [number, number, number, number, string][] = [[1.6, 2.1, .5, .62, 'STAY SAFE'], [2.35, 1.95, .42, .55, 'LOST PROPERTY'], [3.1, 2.08, .5, .62, 'NEIGHBOURHOOD WATCH'], [3.65, 1.72, .32, .4, '']];
    for (const [z, y, pw, ph, title] of posters) {
      b.box([.006, ph, pw], [minX + .04, y, z], { color: '#f7f5ee', rough: .9 }, { cast: false });
      if (title) b.panel(pw - .06, .1, [minX + .045, y + ph / 2 - .1, z], sign(title, CHECK), Math.PI / 2);
      for (let i = 0; i < 3; i++) b.box([.004, .02, pw - .14], [minX + .045, y - .02 - i * .07, z], { color: '#8a9298', rough: .8 }, { cast: false });
    }
    b.solid(x, 0, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-east', 'wall', () => {
    const x = maxX + .1, dz = 3.4, dw = 2.2;
    b.box([.2, H, dz - dw / 2 - minZ], [x, H / 2, (minZ + dz - dw / 2) / 2], UPPER);b.box([.2, H, maxZ - dz - dw / 2], [x, H / 2, (dz + dw / 2 + maxZ) / 2], UPPER);
    b.box([.2, H - 2.4, dw], [x, 2.4 + (H - 2.4) / 2, dz], UPPER);
    dado(b, dz - dw / 2 - minZ, (y, i) => [maxX - i, y, (minZ + dz - dw / 2) / 2], false);
    // The glass entrance doors in an aluminium frame, push plates and a sign.
    b.box([.03, 2.35, dw - .1], [x - .1, 1.18, dz], GLASS, { cast: false });
    for (const s of [-1, 0, 1]) b.box([.08, 2.4, .07], [x - .1, 1.2, dz + s * (dw / 2 - .03)], GREY);
    b.box([.08, .08, dw], [x - .1, 2.38, dz], GREY);
    for (const s of [-1, 1]) b.box([.04, .3, .1], [x - .14, 1.1, dz + s * .2], CHROME, { cast: false });
    b.panel(1.4, .24, [x - .12, 2.7, dz], sign('POLICE  ·  FRONT OFFICE', CHECK), -Math.PI / 2);
    b.solid(x, minZ + (dz - dw / 2 - minZ) / 2, .2, dz - dw / 2 - minZ, H, { id: 'wall', kind: 'wall' });b.solid(x, (dz + dw / 2 + maxZ) / 2, .2, maxZ - dz - dw / 2, H, { id: 'wall', kind: 'wall' });b.solid(x, dz, .2, dw, H, { id: 'door', kind: 'wall' });
  });
  b.section('wall-front', 'wall', () => {
    const z = maxZ + .1;
    b.box([w + .4, H, .2], [0, H / 2, z], UPPER);
    dado(b, w, (y, i) => [0, y, maxZ - i], true);
    b.solid(0, z, w + .4, .2, H, { id: 'wall', kind: 'wall' });
  });
}

function streetMap() {
  if (typeof document === 'undefined') return new THREE.MeshBasicMaterial({ color: '#e8e4d8' });
  const c = document.createElement('canvas');c.width = 300;c.height = 200;const g = c.getContext('2d')!;
  try {
    g.fillStyle = '#ece8dc';g.fillRect(0, 0, 300, 200);
    g.fillStyle = '#c9dcb8';g.fillRect(190, 20, 70, 50);g.fillStyle = '#b8d0e0';g.beginPath();g.moveTo(0, 160);g.bezierCurveTo(80, 140, 160, 190, 300, 150);g.lineTo(300, 200);g.lineTo(0, 200);g.fill();
    g.strokeStyle = '#ffffff';g.lineWidth = 7;
    for (const [a, b_, c_, d] of [[0, 40, 300, 60], [0, 110, 300, 95], [60, 0, 80, 200], [150, 0, 140, 200], [230, 0, 250, 150]]) { g.beginPath();g.moveTo(a, b_);g.lineTo(c_, d);g.stroke(); }
    g.strokeStyle = '#e6c27a';g.lineWidth = 9;g.beginPath();g.moveTo(0, 75);g.lineTo(300, 78);g.stroke();
    for (const [x, y, col] of [[120, 60, '#c0504a'], [200, 100, '#3f6fb0'], [70, 130, '#c0504a'], [240, 40, '#3f9050']]) { g.fillStyle = col as string;g.beginPath();g.arc(x as number, y as number, 6, 0, Math.PI * 2);g.fill(); }
  } catch { /* Node's canvas stand-in */ }
  const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: '#e8e8e8' });
}

function ceiling(b: VenueBuilder) {
  b.section('ceiling', 'ceiling', () => {
    const air = (m: THREE.Object3D) => { m.userData.ceiling = true;return m; };
    air(b.box([14.4, .08, 12.4], [0, H + .04, 0], { color: '#f2f2ef', rough: .9 }, { cast: false }));
    for (let x = -6.4; x < 7; x += .6) air(b.box([.025, .02, 12], [x, H - .01, 0], { color: '#e6e8e4', rough: .6 }, { cast: false }));
    for (let z = -5.4; z < 6; z += .6) air(b.box([14, .02, .025], [0, H - .01, z], { color: '#e6e8e4', rough: .6 }, { cast: false }));
    for (const x of [-4.6, -1.6, 1.4, 4.4]) for (const z of [-3.6, 1.2, 4.2]) air(b.box([1.18, .02, .58], [x, H - .015, z], { color: '#fbfbf6', emissive: '#fbf8ee', glow: .9 }, { cast: false }));
  });
}

/** The front counter: a navy-fronted counter with a laminate top, a glass screen over it, the flap and the gap. */
function counter(b: VenueBuilder) {
  b.section('counter', 'static', () => {
    const z = -1.1, x0 = -5.6, x1 = 3.2, cx = (x0 + x1) / 2, w = x1 - x0;
    b.box([w, 1.05, .7], [cx, .525, z], NAVY);b.box([w + .04, .05, .82], [cx, 1.075, z + .03], LAMINATE);
    b.box([w, .1, .02], [cx, .08, z + .36], { color: '#16212f', rough: .5 }, { cast: false });
    for (let k = 0; k < 4; k++) b.box([1.9, .03, .02], [x0 + 1.1 + k * 2.2, .7, z + .36], { color: CHECK, rough: .5 }, { cast: false });
    b.panel(2.2, .3, [cx, .55, z + .362], sign('POLICE  ·  ENQUIRIES', '#22344a'));
    // The screen: glass panes between steel posts, speaking grilles and a slot at the counter.
    b.box([w, 1, .02], [cx, 1.6, z + .02], { ...GLASS, opacity: .2 }, { cast: false });
    for (let k = 0; k <= 4; k++) b.box([.05, 1.06, .06], [x0 + k * w / 4, 1.6, z + .02], GREY);
    b.box([w, .05, .07], [cx, 2.12, z + .02], GREY);
    for (const k of [0, 1, 2, 3]) { const px = x0 + (k + .5) * w / 4;b.cylinder(.06, .06, .025, [px, 1.55, z + .035], GREY, { rx: Math.PI / 2, seg: 16, cast: false });b.box([.4, .02, .08], [px, 1.11, z + .06], DARK, { cast: false }); }
    b.panel(1.6, .22, [x0 + w / 8, 1.98, z + .035], sign('PLEASE WAIT TO BE CALLED', '#22344a'));
    b.solid(cx, z, w + .04, .82, 2.15, { id: 'counter', kind: 'wall' });
    // Staff side: a bell, a tray of forms, a desk phone; on the public side a pen on a chain.
    b.cylinder(.05, .055, .04, [-.6, 1.12, z + .3], CHROME, { seg: 14, cast: false });b.box([.3, .04, .22], [-2.8, 1.12, z + .28], GREY, { cast: false });b.box([.24, .01, .18], [-2.8, 1.14, z + .28], { color: '#f4f2ea', rough: .9 }, { cast: false });
    b.box([.22, .06, .18], [1.4, 1.13, z - .2], DARK, { cast: false });b.box([.06, .04, .18], [1.32, 1.18, z - .2], DARK, { cast: false });
    // The lift-up flap, raised, at the gap.
    b.box([.05, .8, .7], [x1 + .03, 1.45, z], LAMINATE, { cast: false });
    b.box([.1, 1.05, .7], [4.45, .525, z], NAVY);b.box([.12, .05, .76], [4.45, 1.075, z], LAMINATE);b.solid(4.45, z, .12, .76, 1.1, { id: 'counter-end' });
  });
}

/** Behind the counter: four desks facing the counter, the filing cabinets, a printer, a kettle corner. */
function office(b: VenueBuilder) {
  b.section('office', 'static', () => {
    const screen = screenMaterial('study');
    for (const x of [-4.4, -1.6]) for (const z of [-2.9, -4.6]) desk(b, x, z, Math.PI, { w: 1.6, screen, top: LAMINATE, chairColor: '#2e3a48' });
    // The filing cabinets along the back wall, west of the doors.
    for (let i = 0; i < 4; i++) {
      const x = -6.6 + i * .52;
      b.box([.5, 1.32, .62], [x, .66, -5.65], GREY);
      for (let k = 0; k < 4; k++) { b.box([.46, .3, .01], [x, .2 + k * .32, -5.335], { color: '#9aa3a8', rough: .45, metal: .3 }, { cast: false });b.box([.14, .025, .03], [x, .3 + k * .32, -5.32], CHROME, { cast: false }); }
    }
    b.solid(-5.82, -5.65, 2.1, .62, 1.32, { id: 'cabinets', kind: 'wall' });
    b.box([.5, .32, .4], [-6.1, 1.48, -5.65], { color: '#e8e9e6', rough: .4 }, { round: .02 });b.box([.36, .02, .2], [-6.1, 1.65, -5.6], DARK, { cast: false });
    b.box([.4, .03, .3], [-5.5, 1.335, -5.65], { color: '#f4f2ea', rough: .9 }, { cast: false });
    // The tea corner: a low cupboard with a kettle and mugs, a fridge.
    b.box([1.4, .9, .6], [1.7, .45, -5.65], WOOD);b.box([1.44, .04, .64], [1.7, .92, -5.63], LAMINATE);
    b.cylinder(.08, .09, .22, [1.3, 1.05, -5.6], { color: '#e9ecec', rough: .3, metal: .3 }, { seg: 14, cast: false });
    for (let i = 0; i < 3; i++) b.cylinder(.04, .035, .09, [1.7 + i * .14, .985, -5.5], { color: ['#f3f1ea', '#2f4f7a', '#d9b45a'][i], rough: .4 }, { seg: 10, cast: false });
    b.box([.6, 1.7, .62], [2.8, .85, -5.65], { color: '#eef0ef', rough: .35 }, { round: .02 });b.box([.02, .3, .03], [2.55, 1.2, -5.33], CHROME, { cast: false });
    b.solid(2.0, -5.65, 2, .64, 1.7, { id: 'kitchen', kind: 'wall' });
    plant(b, 6.5, -1.6, 1.2, { color: '#3a3f44', rough: .5 });
  });
}

/** The public side: a row of waiting seats, a leaflet rack, a water cooler, a bin. */
function publicSide(b: VenueBuilder) {
  b.section('public', 'static', () => {
    const x = ROOM.minX + .45;
    // Beam seating: moulded seats on a steel beam, facing +X.
    b.box([.08, .06, 3.3], [x - .05, .32, 2.6], GREY);
    for (const z of [1.2, 4]) { b.box([.06, .34, .06], [x - .05, .17, z], GREY);b.box([.5, .03, .06], [x - .05, .015, z], GREY); }
    for (let i = 0; i < 5; i++) {
      const z = 1.1 + i * .7;
      b.box([.46, .06, .48], [x + .02, .44, z], { color: '#355a7a', rough: .4 }, { round: .03 });
      b.box([.06, .48, .48], [x - .23, .72, z], { color: '#355a7a', rough: .4 }, { round: .03, rz: -.12 });
      b.box([.26, .04, .05], [x - .11, .4, z], GREY, { cast: false });b.box([.04, .22, .05], [x - .22, .5, z], GREY, { cast: false });
      b.seat(x + .06, .48, z, Math.PI / 2);
    }
    b.solid(x - .02, 2.5, .6, 3.6, .9, { id: 'seats' });
    // The leaflet rack on the wall by the counter end, the water cooler and a bin.
    b.box([.05, .8, .6], [ROOM.minX + .03, 1.3, .4], { color: '#e8eaea', rough: .4 });
    for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) b.box([.02, .2, .22], [ROOM.minX + .07, 1.0 + k * .26, .25 + j * .3], { color: ['#f2d36a', '#9fc2e0', '#f3f1ea'][(k + j) % 3], rough: .8 }, { cast: false, rz: -.15 });
    b.at(5.6, 0, .4, Math.PI, () => {
      b.box([.34, .95, .34], [0, .475, 0], { color: '#eef0ef', rough: .35 }, { round: .03 });
      b.cylinder(.15, .15, .4, [0, 1.15, 0], { color: '#bcd8ea', rough: .05, opacity: .6, clear: true }, { seg: 18, cast: false });
      b.box([.08, .06, .04], [0, .9, .19], { color: '#3a6fa8', rough: .4 }, { cast: false });
      b.solid(0, 0, .36, .36, 1.35, { id: 'cooler' });
    });
    b.cylinder(.18, .16, .5, [6.2, .25, .4], DARK, { seg: 16 });
    plant(b, -6.4, 5.4, 1.3, { color: '#3a3f44', rough: .5 });
  });
}
