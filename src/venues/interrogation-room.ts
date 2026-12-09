/**
 * The interrogation room: a police interview room at night, built in code for Studio's `interrogation-room` set.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside walls x -4…4, z -4…4, 2.9 m to the ceiling):
 * - The steel interview table in the middle at (0, -1.6), bolted down, with a cuff ring; the interviewee's chair on
 *   its far side at (0, -2.45) facing +Z, two interviewers' chairs at (-.45, -.75) and (.45, -.75) facing -Z.
 * - West (x -4): the one-way mirror into the observation room.
 * - Back (z -4): acoustic panels, the camera high in the corner with its red light.
 * - East (x 4): the door with its wired-glass panel and keypad, a spare chair, the clock.
 * - Overhead: a hanging shade over the table and a strip light.
 * - The floor in front (x -2.6…2.6, z .2…3.4) is open for entrances and pacing.
 * Walls and the ceiling are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { CHROME } from './architecture';
import { sign } from './harbour';

const ROOM = { minX: -4, maxX: 4, minZ: -4, maxZ: 4 }, H = 2.9;

const FLOOR: Look = { color: '#5d625f', rough: .55 };
const BLOCK: Look = { surface: 'concrete', color: '#9aa39c', rough: .85 };
const LOWER: Look = { color: '#5f6e6a', rough: .6 };
const STEEL: Look = { surface: 'brushed', color: '#9ea4a8', rough: .35, metal: .8 };
const DARK: Look = { color: '#24282b', rough: .5 };
const PANEL: Look = { surface: 'linen', color: '#4f5b5e', rough: .95 };
const MIRROR: Look = { color: '#44525a', rough: .08, metal: .3, env: 1.5 };

export function buildInterrogationRoom(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('interrogation-room');
  floor(b);
  walls(b);
  ceiling(b);
  table(b);
  b.regions.push({ id: 'interview-floor', kind: 'court', bounds: [-2.6, .2, 2.6, 3.4], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: ROOM.minX + .1, maxX: ROOM.maxX - .1, minZ: ROOM.minZ + .1, maxZ: ROOM.maxZ - .1 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

function floor(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM;
  b.box([maxX - minX, .1, maxZ - minZ], [0, -.05, 0], FLOOR, { cast: false });
  b.cylinder(.08, .08, .006, [1.2, .003, -1.2], CHROME, { seg: 14, cast: false });
}

/** A painted block wall: darker to the dado, a steel kick strip. */
function dado(b: VenueBuilder, len: number, at: (y: number, inset: number) => number[], alongX: boolean) {
  const size = (h: number, d: number) => alongX ? [len, h, d] : [d, h, len];
  // Both run through the wall's thickness, so they hide with the wall when it is cut away.
  b.box(size(1, .22), at(.5, -.1), LOWER, { cast: false });
  b.box(size(.12, .24), at(.06, -.1), STEEL, { cast: false });
}

function walls(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM, w = maxX - minX, d = maxZ - minZ;
  b.section('wall-back', 'wall', () => {
    b.box([w + .4, H, .2], [0, H / 2, minZ - .1], BLOCK);
    dado(b, w, (y, i) => [0, y, minZ + i], true);
    // Acoustic panels in a grid, the camera high in the corner.
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) b.box([.9, .9, .05], [-2.2 + i * 1.1, 1.55 + j * 1, minZ + .045], PANEL, { round: .02 });
    b.at(3.6, 2.55, minZ + .15, -.6, () => {
      b.box([.06, .06, .2], [0, .08, -.08], DARK);b.box([.16, .12, .28], [0, 0, .06], { color: '#e8e8e4', rough: .4 }, { round: .02 });
      b.cylinder(.04, .04, .03, [0, 0, .21], { color: '#101418', rough: .1 }, { rx: Math.PI / 2, seg: 14, cast: false });
      b.sphere(.012, [.05, .045, .2], { color: '#ff4a3a', emissive: '#ff3a2a', glow: 2 }, { seg: 8, cast: false });
    });
    b.solid(0, minZ - .1, w + .4, .2, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-west', 'wall', () => {
    const x = minX - .1;
    b.box([.2, H, d], [x, H / 2, 0], BLOCK);
    dado(b, d, (y, i) => [minX + i, y, 0], false);
    // The one-way mirror in a steel frame.
    b.box([.03, 1.2, 3.4], [minX + .02, 1.75, -1.3], MIRROR);
    for (const y of [1.13, 2.37]) b.box([.06, .06, 3.5], [minX + .04, y, -1.3], STEEL);
    for (const z of [-3.03, .43]) b.box([.06, 1.3, .06], [minX + .04, 1.75, z], STEEL);
    // Soft highlights across the glass.
    for (const [z, w] of [[-2.4, .12], [-2.15, .05], [-.4, .1]] as const) b.box([.005, 1.1, w], [minX + .036, 1.75, z], { color: '#9aaab2', rough: .05, opacity: .35 }, { cast: false, rx: .35 });
    b.solid(x, 0, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-east', 'wall', () => {
    const x = maxX + .1, dz = 1.8, dw = 1.1;
    b.box([.2, H, dz - dw / 2 - minZ], [x, H / 2, (minZ + dz - dw / 2) / 2], BLOCK);b.box([.2, H, maxZ - dz - dw / 2], [x, H / 2, (dz + dw / 2 + maxZ) / 2], BLOCK);
    b.box([.2, H - 2.15, dw], [x, 2.15 + (H - 2.15) / 2, dz], BLOCK);
    dado(b, dz - dw / 2 - minZ, (y, i) => [maxX - i, y, (minZ + dz - dw / 2) / 2], false);dado(b, maxZ - dz - dw / 2, (y, i) => [maxX - i, y, (dz + dw / 2 + maxZ) / 2], false);
    // The steel door: a wired-glass panel, a lever, a keypad beside it, a sign.
    b.box([.06, 2.1, dw - .06], [x - .1, 1.05, dz], { color: '#6f7b80', rough: .45, metal: .4 });
    b.box([.02, .45, .25], [x - .14, 1.55, dz + .2], { color: '#aab8bc', rough: .15, opacity: .6, clear: true }, { cast: false });
    for (let k = 0; k < 4; k++) b.box([.005, .45, .004], [x - .15, 1.55, dz + .1 + k * .07], DARK, { cast: false });
    b.box([.08, .03, .16], [x - .16, 1.0, dz - .35], STEEL);
    for (const s of [-1, 1]) b.box([.1, 2.18, .06], [x - .1, 1.09, dz + s * dw / 2], STEEL);b.box([.1, .06, dw + .06], [x - .1, 2.15, dz], STEEL);
    b.box([.03, .16, .1], [x - .12, 1.25, dz - .85], DARK, { cast: false });b.box([.005, .1, .06], [x - .14, 1.26, dz - .85], { color: '#3fae6a', emissive: '#3fae6a', glow: .6 }, { cast: false });
    b.panel(.9, .18, [x - .12, 2.4, dz], sign('INTERVIEW 2', '#2c3a40'), -Math.PI / 2);
    // The clock.
    b.cylinder(.17, .17, .05, [x - .13, 2.35, -1.6], { color: '#f1f1ec', rough: .5 }, { rz: Math.PI / 2, seg: 24 });
    b.box([.005, .1, .012], [x - .16, 2.39, -1.6], DARK, { cast: false });b.box([.005, .012, .08], [x - .16, 2.35, -1.57], DARK, { cast: false });
    b.solid(x, 0, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-front', 'wall', () => {
    b.box([w + .4, H, .2], [0, H / 2, maxZ + .1], BLOCK);
    dado(b, w, (y, i) => [0, y, maxZ - i], true);
    b.solid(0, maxZ + .1, w + .4, .2, H, { id: 'wall', kind: 'wall' });
  });
}

/** A low ceiling of painted panels, a strip light, and the shade hanging over the table. */
function ceiling(b: VenueBuilder) {
  b.section('ceiling', 'ceiling', () => {
    const air = (m: THREE.Object3D) => { m.userData.ceiling = true;return m; };
    air(b.box([8.4, .08, 8.4], [0, H + .04, 0], { color: '#cfd3cf', rough: .9 }, { cast: false }));
    air(b.box([.25, .06, 1.6], [2.2, H - .03, 1.4], { color: '#f4f6f2', emissive: '#eef4ee', glow: .6 }, { cast: false }));
    air(b.cylinder(.006, .006, .8, [0, H - .4, -1.6], DARK, { seg: 4, cast: false }));
    air(b.cylinder(.08, .32, .22, [0, H - .9, -1.6], { color: '#3d4548', rough: .4, metal: .5, side: 'double' }, { seg: 24, open: true, cast: false }));
    air(b.sphere(.07, [0, H - .98, -1.6], { color: '#fff6e2', emissive: '#ffe9c0', glow: 2.2 }, { seg: 10, cast: false }));
  });
}

/** The interview table, its chairs, the recorder, a folder, a cup; a spare chair by the wall. */
function table(b: VenueBuilder) {
  b.section('table', 'static', () => {
    const z = -1.6;
    b.box([1.6, .04, .9], [0, .76, z], STEEL, { round: .01 });b.box([1.5, .1, .8], [0, .69, z], STEEL);
    for (const sx of [-.7, .7]) b.box([.06, .7, .7], [sx, .35, z], STEEL);
    for (const sx of [-.7, .7]) b.box([.2, .01, .76], [sx, .005, z], STEEL, { cast: false });
    b.box([.12, .05, .06], [0, .8, z - .3], STEEL);
    const ring = new THREE.TorusGeometry(.045, .008, 6, 16);ring.translate(0, .83, z - .3);b.mesh(ring, CHROME, { cast: false });
    b.solid(0, z, 1.6, .9, .8, { id: 'table' });
    // On the table: the recorder with its light, a folder, photographs, a paper cup.
    b.box([.2, .05, .12], [.5, .805, z + .1], DARK, { round: .01 });b.sphere(.008, [.57, .83, z + .14], { color: '#ff4a3a', emissive: '#ff3a2a', glow: 2 }, { seg: 6, cast: false });
    b.box([.32, .015, .24], [-.35, .787, z + .18], { color: '#c9b48a', rough: .8 }, { cast: false, ry: -.1 });
    for (let i = 0; i < 3; i++) b.box([.15, .004, .1], [-.1 + i * .17, .782, z - .05 + (i % 2) * .04], { color: ['#d8d2c4', '#c4ccd4', '#d6cfc0'][i], rough: .5 }, { cast: false, ry: (i - 1) * .2 });
    b.cylinder(.04, .03, .1, [.25, .83, z - .25], { color: '#efeae0', rough: .7 }, { seg: 12, cast: false });
    // Chairs: plain steel-framed chairs, the interviewee's facing +Z, the interviewers' facing -Z.
    for (const [x, cz, yaw] of [[0, -2.45, 0], [-.45, -.75, Math.PI], [.45, -.75, Math.PI]] as const) chair(b, x, cz, yaw);
    chair(b, 3.5, -3.4, -Math.PI / 4, false);
  });
}

function chair(b: VenueBuilder, x: number, z: number, yaw: number, seat = true) {
  b.at(x, 0, z, yaw, () => {
    b.box([.44, .04, .42], [0, .46, 0], { color: '#3a4448', rough: .5 }, { round: .01 });
    b.box([.42, .34, .03], [0, .74, -.2], { color: '#3a4448', rough: .5 }, { round: .01, rx: -.08 });
    for (const sx of [-.2, .2]) for (const sz of [-.18, .18]) b.cylinder(.012, .012, .45, [sx, .225, sz], STEEL, { seg: 6 });
    for (const sx of [-.2, .2]) b.cylinder(.012, .012, .36, [sx, .62, -.19], STEEL, { seg: 6 });
    if (seat) b.seat(0, .5, .03, 0);
    b.solid(0, 0, .46, .46, .9, { id: 'chair' });
  });
}
