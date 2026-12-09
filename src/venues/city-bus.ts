/**
 * The city bus: inside a low-floor city bus by day, built in code for Studio's `city-bus` set.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside the bus x -1.25…1.25, z -5.5…5.5, 2.3 m to the ceiling;
 * the bus's front is +Z):
 * - The back: paired seats facing +Z in four rows at z -1.3, -2.1, -2.9 and -3.7 (x ±.46, ±.92); the raised rear bench
 *   of five at z -4.75 over the engine.
 * - The middle: the open standing area z -.6…3 by the exit door (right side, z .7), grab poles at x ±.62, straps along
 *   two rails overhead, a fold-up seat bay for buggies on the left.
 * - The front: two single priority seats on the left at z 3.1 and 3.9 (x -.9); the entrance door on the right at
 *   z 4.25; the driver's cab at the front left, the seat at (-.72, 4.75), the wheel, the dashboard and the screen.
 * - Windows along both sides with the painted city going by; the route sign over the back window.
 * The sides, ends and ceiling are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { sign } from './harbour';

const BUS = { minX: -1.25, maxX: 1.25, minZ: -5.5, maxZ: 5.5 }, H = 2.3, WIN_Y = 1.45, WIN_H = .95;
const ENTRANCE = 4.25, EXIT = .7, DOOR_W = 1.15;

const FLOOR: Look = { color: '#585d61', rough: .85 };
const WALL: Look = { color: '#e4e4dc', rough: .55 };
const MOQUETTE: Look = { surface: 'linen', color: '#2f5a8c', rough: .95 };
const SHELL: Look = { color: '#3a3e44', rough: .45 };
const YELLOW: Look = { color: '#d8b23a', rough: .35, metal: .4 };
const STEEL: Look = { surface: 'brushed', color: '#b4babd', rough: .3, metal: .85 };
const GLASS: Look = { color: '#cfe0e6', rough: .05, opacity: .25 };
const DARK: Look = { color: '#22262a', rough: .45 };
const LIGHT: Look = { color: '#f4f2ea', emissive: '#f6f4ea', glow: .9 };
const STOP: Look = { color: '#c25a48', rough: .4 };

export function buildCityBus(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('city-bus');
  const { minX, maxX, minZ, maxZ } = BUS;
  b.box([maxX - minX, .1, maxZ - minZ], [0, -.05, 0], FLOOR, { cast: false });
  for (const s of [-1, 1]) b.box([.04, .006, maxZ - minZ - 1], [s * .32, .004, 0], YELLOW, { cast: false });
  const view = cityView();
  for (const side of [-1, 1] as const) b.section(side < 0 ? 'wall-west' : 'wall-east', 'wall', () => sideWall(b, side, view));
  ends(b, view);
  ceiling(b);
  b.section('seats', 'static', () => {
    for (const z of [-1.3, -2.1, -2.9, -3.7]) for (const x of [-.92, -.46, .46, .92]) seat(b, x, z);
    for (const z of [3.1, 3.9]) seat(b, -.9, z);
    // The rear bench on its raised platform over the engine.
    b.box([maxX - minX, .25, 1.15], [0, .125, minZ + .575], { color: '#4e5357', rough: .85 });
    b.box([maxX - minX, .02, .04], [0, .25, minZ + 1.15], YELLOW, { cast: false });
    b.box([2.3, .25, .5], [0, .5, -4.85], SHELL);
    for (const x of [-.92, -.46, 0, .46, .92]) {
      b.box([.44, .12, .48], [x, .69, -4.75], MOQUETTE, { round: .03 });
      b.box([.44, .6, .1], [x, 1.05, -5.03], MOQUETTE, { round: .03, rx: -.1 });
      b.seat(x, .76, -4.73, 0);
    }
    b.solid(0, -4.95, 2.5, 1.1, 1.3, { id: 'bench' });
    // The wheel arches, boxed in under the seats.
    for (const s of [-1, 1]) b.box([.38, .45, 1.1], [s * 1.06, .225, -3.3], SHELL, { round: .05 });
    // The buggy bay opposite the exit: a fold-up seat and its padded rest.
    b.box([.1, .5, .9], [minX + .1, 1, 1.1], MOQUETTE, { round: .03 });b.box([.45, .06, .12], [minX + .25, .55, 1.1], SHELL);
  });
  b.section('poles', 'static', () => {
    for (const [x, z] of [[-.62, -.6], [.62, -.6], [.62, 1.45], [-.62, 1.9], [.62, 2.9], [-.62, 2.9]] as const) {
      b.cylinder(.02, .02, H, [x, H / 2, z], YELLOW, { seg: 10 });
      b.box([.05, .08, .04], [x, 1.35, z + .03], STOP, { cast: false });
      b.solid(x, z, .06, .06, H, { id: 'pole' });
    }
    // The overhead rails and their straps.
    for (const x of [-.5, .5]) {
      b.cylinder(.017, .017, 8.6, [x, 1.98, -.6], YELLOW, { rx: Math.PI / 2, seg: 10, cast: false });
      for (let z = -.6; z < 3; z += .45) {
        b.box([.012, .24, .012], [x, 1.85, z], DARK, { cast: false });
        b.box([.012, .09, .1], [x, 1.69, z], DARK, { cast: false });
      }
    }
  });
  cab(b);
  b.regions.push({ id: 'standing-area', kind: 'court', bounds: [-.5, -.5, .5, 3], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: minX + .05, maxX: maxX - .05, minZ: minZ + .05, maxZ: maxZ - .05 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

/** The painted street through the windows: sky, towers with lit windows, the pavement (flat bands; no gradients). */
function cityView() {
  const c = document.createElement('canvas');c.width = 256;c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    ['#95b8d3', '#a8c5dc', '#bdd2e2'].forEach((col, i) => { g.fillStyle = col;g.fillRect(0, i * 14, 256, 14); });
    for (let i = 0; i < 10; i++) {
      const top = 18 + (i * 37 % 40), x = i * 27;
      g.fillStyle = ['#8b8f96', '#a09a90', '#7d8792'][i % 3];g.fillRect(x, top, 25, 128 - top);
      g.fillStyle = '#c7d5df';for (let y = top + 6; y < 100; y += 12) for (let wx = x + 4; wx < x + 22; wx += 7) g.fillRect(wx, y, 3, 5);
    }
    g.fillStyle = '#6c7075';g.fillRect(0, 100, 256, 28);
    g.fillStyle = '#9a9c9a';g.fillRect(0, 98, 256, 4);
  }
  const map = new THREE.CanvasTexture(c);map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .85, roughness: .4 });
}

/** A side: the lower panel, the window band with pillars, the doors on the right, the stop buttons. */
function sideWall(b: VenueBuilder, side: -1 | 1, view: THREE.Material) {
  const { minZ, maxZ } = BUS, x = side * (BUS.maxX + .05), inner = side * BUS.maxX;
  const yaw = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  const doors = side > 0 ? [ENTRANCE, EXIT] : [];
  // Runs of wall between the doors, from back to front.
  const cuts = [minZ, ...doors.slice().sort((a, c) => a - c).flatMap((z) => [z - DOOR_W / 2, z + DOOR_W / 2]), maxZ];
  for (let i = 0; i < cuts.length; i += 2) {
    const z0 = cuts[i], z1 = cuts[i + 1], len = z1 - z0, zc = (z0 + z1) / 2;
    b.box([.1, WIN_Y - WIN_H / 2, len], [x, (WIN_Y - WIN_H / 2) / 2, zc], WALL);
    b.box([.1, H - WIN_Y - WIN_H / 2, len], [x, (H + WIN_Y + WIN_H / 2) / 2, zc], WALL);
    b.box([.03, .1, len], [inner - side * .02, .05, zc], SHELL, { cast: false });
    // The window band: the painted street in panes between black pillars.
    const panes = Math.max(1, Math.round(len / 1.3)), pw = len / panes;
    for (let p = 0; p < panes; p++) {
      const z = z0 + pw * (p + .5);
      b.panel(pw - .08, WIN_H, [inner - side * .02, WIN_Y, z], view, yaw);
    }
    for (let p = 0; p <= panes; p++) b.box([.1, WIN_H, .08], [x, WIN_Y, z0 + pw * p], DARK, { cast: false });
    b.solid(x, zc, .1, len, H, { id: 'wall', kind: 'wall' });
  }
  for (const z of doors) {
    // The folding doors: glass leaves in black frames, the yellow edges and the header with the door light.
    for (const s of [-1, 1]) {
      const dz = z + s * DOOR_W / 4;
      b.box([.04, 2, DOOR_W / 2 - .04], [inner - side * .02, 1, dz], GLASS, { cast: false });
      for (const e of [-1, 1]) b.box([.05, 2, .04], [inner - side * .02, 1, dz + e * (DOOR_W / 4 - .02)], DARK, { cast: false });
    }
    b.box([.1, H - 2, DOOR_W], [x, 2 + (H - 2) / 2, z], WALL);
    for (const e of [-1, 1]) b.box([.06, 2, .03], [inner - side * .04, 1, z + e * DOOR_W / 2], YELLOW, { cast: false });
    b.box([.04, .06, .3], [inner - side * .06, 2.08, z], { color: '#7fc47e', emissive: '#5fb35e', glow: .6 }, { cast: false });
  }
  // Stop buttons on the pillars along the seats.
  for (const z of [-3.3, -1.7]) b.box([.03, .08, .06], [inner - side * .02, 1.05, z], STOP, { cast: false });
}

/** A low-backed bus seat facing +Z: the shell, the cushion, the back with a grab handle on top. */
function seat(b: VenueBuilder, x: number, z: number) {
  b.box([.44, .36, .4], [x, .18, z - .02], SHELL, { round: .03 });
  b.box([.44, .1, .46], [x, .41, z], MOQUETTE, { round: .03 });
  b.box([.44, .52, .08], [x, .74, z - .25], MOQUETTE, { round: .03, rx: -.12 });
  b.box([.44, .56, .03], [x, .72, z - .3], SHELL, { rx: -.12, cast: false });
  b.cylinder(.015, .015, .3, [x, 1.04, z - .32], STEEL, { rz: Math.PI / 2, seg: 8, cast: false });
  b.seat(x, .46, z + .02, 0);
  b.solid(x, z - .05, .44, .5, 1.05, { id: 'seat' });
}

/** The ends: the back wall with its window and the route sign, the front with the windscreen. */
function ends(b: VenueBuilder, view: THREE.Material) {
  const { minX, maxX, minZ, maxZ } = BUS, w = maxX - minX + .1;
  b.section('wall-back', 'wall', () => {
    const z = minZ - .05;
    b.box([w, H, .1], [0, H / 2, z], WALL);
    b.panel(1.8, .6, [0, 1.55, minZ + .012], view);
    b.box([w - .2, .3, .05], [0, 2.05, minZ + .03], DARK, { cast: false });
    b.panel(1.6, .22, [0, 2.05, minZ + .06], sign('41  CITY CENTRE', '#20262c'));
    b.solid(0, z, w, .1, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-front', 'wall', () => {
    const z = maxZ + .05;
    b.box([w, .9, .1], [0, .45, z], WALL);b.box([w, .25, .1], [0, H - .125, z], WALL);
    b.panel(w - .2, 1.15, [0, 1.48, maxZ - .012], view, Math.PI);
    b.box([w, .08, .12], [0, .92, z - .02], DARK, { cast: false });
    b.solid(0, z, w, .1, H, { id: 'wall', kind: 'wall' });
  });
}

/** The driver's cab at the front left: the seat, the dashboard and wheel, the screen, the ticket reader. */
function cab(b: VenueBuilder) {
  b.section('cab', 'static', () => {
    const x = -.72, z = 4.75;
    b.box([.5, .4, .48], [x, .2, z], DARK, { round: .03 });
    b.box([.5, .12, .5], [x, .46, z + .02], { surface: 'leather', color: '#33363b', rough: .6 }, { round: .04 });
    b.box([.5, .75, .12], [x, .92, z - .24], { surface: 'leather', color: '#33363b', rough: .6 }, { round: .04, rx: -.12 });
    b.seat(x, .52, z + .04, 0);
    b.box([1.1, .9, .4], [x, .45, 5.3], SHELL, { round: .04 });
    b.box([1.1, .05, .45], [x, .92, 5.27], DARK, { rx: -.2, cast: false });
    b.box([.3, .12, .02], [x - .2, .98, 5.12], { color: '#1a2a33', emissive: '#69a8c7', glow: .5 }, { rx: -.2, cast: false });
    b.cylinder(.03, .03, .35, [x, .95, 5.12], DARK, { rx: -1.1, seg: 8 });
    b.cylinder(.2, .2, .03, [x, 1.08, 5.02], DARK, { rx: -1.1, seg: 24 });b.cylinder(.16, .16, .032, [x, 1.08, 5.02], { color: '#3a3e44', rough: .5 }, { rx: -1.1, seg: 24, cast: false });
    // The cab screen beside the driver, the ticket reader on it.
    b.box([.05, 1.25, .95], [-.18, .625, 4.75], { color: '#9aa3a8', rough: .3, metal: .3 });
    b.box([.05, .55, .9], [-.18, 1.55, 4.75], GLASS, { cast: false });
    b.box([.14, .2, .1], [-.11, 1.1, 4.45], { color: '#2b3034', rough: .4 }, { round: .02 });
    b.box([.1, .06, .01], [-.11, 1.14, 4.395], { color: '#1a2a33', emissive: '#7ac08a', glow: .6 }, { cast: false });
    b.solid(x, 5.05, 1.1, 1, 1, { id: 'cab' });b.solid(-.18, 4.75, .05, .95, 1.85, { id: 'screen' });
  });
}

function ceiling(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = BUS;
  b.section('ceiling', 'ceiling', () => {
    const air = <T extends { userData: Record<string, unknown> }>(m: T) => { m.userData.ceiling = true;return m; };
    air(b.box([maxX - minX + .1, .08, maxZ - minZ], [0, H + .04, 0], { color: '#eeeee8', rough: .8 }, { cast: false }));
    for (let z = minZ + 1; z < maxZ; z += 2) for (const x of [-.75, .75]) air(b.box([.25, .02, 1.3], [x, H - .012, z], LIGHT, { cast: false }));
  });
}
