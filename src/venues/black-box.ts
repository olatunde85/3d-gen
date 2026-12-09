/**
 * The black box: a small studio theatre with the working lights low, built in code for Studio's `black-box` set.
 * Lessons use it as a plain studio: the board hangs on the back wall (z -6), the floor in front of it is clear.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside walls x -8…8, z -6…7, 6 m to the lighting grid; the
 * camera's side is +Z):
 * - The playing space x -4.5…4.5, z -5.5…4.5: a matt black floor with faint tape marks; nothing stands on it.
 * - Back (z -6) and sides: black drapes on tracks in front of black walls; the side drapes leave wing gaps.
 * - Warm practical lamps on stands at x ±5.2, z -4, 0, 4; stacking chairs and an apple box in the west wing.
 * - Overhead: the pipe grid with lanterns hung on it, aimed at the playing space, a work light in each corner.
 * Walls are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';

const ROOM = { minX: -8, maxX: 8, minZ: -6, maxZ: 7 }, H = 6;

const FLOOR: Look = { color: '#34373d', rough: .9 };
const WALL: Look = { color: '#1d2026', rough: .95 };
const DRAPE: Look = { surface: 'velvet', color: '#2c2f37', rough: 1 };
const PIPE: Look = { color: '#2e3136', rough: .5, metal: .6 };
const LANTERN: Look = { color: '#1c1e22', rough: .45, metal: .4 };
const TAPE: Look = { color: '#8d8a7e', rough: .8 };
const WARM: Look = { color: '#f6dfb0', emissive: '#ffc878', glow: 1.3 };

export function buildBlackBox(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('black-box');
  const { minX, maxX, minZ, maxZ } = ROOM;
  b.box([maxX - minX, .1, maxZ - minZ], [0, -.05, .5], FLOOR, { cast: false });
  // Spike marks on the floor: crosses and an arc of tape.
  for (const [x, z] of [[-2, -1], [2, -1], [0, 1.5], [0, -3]] as const) {
    b.box([.2, .003, .03], [x, .0015, z], TAPE, { cast: false });b.box([.03, .003, .2], [x, .0015, z], TAPE, { cast: false });
  }
  b.box([9, .003, .04], [0, .0015, 4.5], TAPE, { cast: false });
  // The pool the lanterns throw on the floor, warm in the middle of the playing space.
  const pool = new THREE.PlaneGeometry(8, 8);pool.rotateX(-Math.PI / 2);pool.translate(0, .003, -.6);
  b.mesh(pool, poolMaterial(), { cast: false });
  walls(b);
  grid(b);
  b.section('wings', 'static', () => {
    // Practical lamps on stands either side of the playing space.
    for (const x of [-5.2, 5.2]) for (const z of [-4, 0, 4]) {
      b.cylinder(.2, .22, .03, [x, .015, z], PIPE, { seg: 16 });
      b.cylinder(.015, .015, 1.6, [x, .8, z], PIPE, { seg: 8 });
      b.lathe([[.1, 0], [.2, 0], [.14, .26], [.1, .26]], [x, 1.55, z], { color: '#e8c98f', emissive: '#ffbf6a', glow: .9, side: 'double', rough: .9 }, 20, { cast: false });
      b.solid(x, z, .44, .44, 1.85, { id: 'lamp' });
    }
    // Stacking chairs and an apple box in the west wing.
    for (let i = 0; i < 4; i++) {
      const y = i * .06;
      b.box([.44, .03, .42], [-6.6, .45 + y, 2.4], { color: '#24272c', rough: .5 });
      b.box([.42, .32, .03], [-6.6, .68 + y, 2.2], { color: '#24272c', rough: .5 }, { rx: -.08 });
    }
    for (const dx of [-.19, .19]) for (const dz of [-.18, .18]) b.box([.02, .45, .02], [-6.6 + dx, .225, 2.4 + dz], PIPE, { cast: false });
    b.solid(-6.6, 2.4, .5, .5, .9, { id: 'chairs' });
    b.box([.5, .2, .3], [-6.5, .1, 3.3], { surface: 'oak', color: '#8a6f52', rough: .7 });
    b.box([.6, .9, .6], [6.6, .45, 2.6], { color: '#1a1c20', rough: .5 }, { round: .03 });
    for (const dz of [-.22, .22]) b.box([.62, .02, .04], [6.6, .78, 2.6 + dz], { color: '#9aa0a4', rough: .4, metal: .6 }, { cast: false });
    b.solid(6.6, 2.6, .6, .6, .9, { id: 'case' });
  });
  b.regions.push({ id: 'stage', kind: 'stage', bounds: [-4.5, -5.5, 4.5, 4.5], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: minX + .1, maxX: maxX - .1, minZ: minZ + .1, maxZ: maxZ - .1 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

/** The pool of warm light: a soft round fade, brightest in the middle. */
function poolMaterial() {
  const c = document.createElement('canvas');c.width = c.height = 256;
  const g = c.getContext('2d'), fade = g?.createRadialGradient?.(128, 128, 8, 128, 128, 128);
  if (g && fade) {
    fade.addColorStop(0, 'rgba(255, 206, 140, .34)');fade.addColorStop(.55, 'rgba(255, 196, 128, .16)');fade.addColorStop(1, 'rgba(255, 190, 120, 0)');
    g.fillStyle = fade;g.fillRect(0, 0, 256, 256);
  }
  const map = new THREE.CanvasTexture(c);map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
}

/** A drape on its track: folds as a run of slim boxes, a little in and out. */
function drape(b: VenueBuilder, x0: number, x1: number, h: number, at: (x: number, depth: number) => number[], alongX: boolean) {
  const n = Math.max(2, Math.round(Math.abs(x1 - x0) / .25)), step = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const c = x0 + step * (i + .5), depth = (i % 2 ? .04 : -.04);
    b.box(alongX ? [Math.abs(step) + .02, h, .06] : [.06, h, Math.abs(step) + .02], at(c, depth), DRAPE, { cast: false });
  }
}

function walls(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM, w = maxX - minX + .4, d = maxZ - minZ;
  b.section('wall-back', 'wall', () => {
    // The wall face stands at z -6 (lessons hang their board on it), the drapes beside the board's place.
    b.box([w, H, .2], [0, H / 2, minZ - .1], WALL);
    for (const s of [-1, 1]) drape(b, s * 3, s * 7.8, 5.2, (x, dd) => [x, 2.6, minZ + .12 + dd], true);
    b.box([w - .4, .06, .06], [0, 5.25, minZ + .12], PIPE, { cast: false });
    b.solid(0, minZ - .1, w, .2, H, { id: 'wall', kind: 'wall' });
  });
  for (const side of [-1, 1] as const) b.section(side < 0 ? 'wall-west' : 'wall-east', 'wall', () => {
    const x = side * (maxX + .1), inner = side * maxX;
    b.box([.2, H, d], [x, H / 2, (minZ + maxZ) / 2], WALL);
    // Side drapes in legs, leaving wing gaps.
    for (const [z0, z1] of [[-5.6, -2.8], [-1.6, 1.4], [2.6, 6.6]] as const) drape(b, z0, z1, 5.2, (z, dd) => [inner - side * (.15 + dd), 2.6, z], false);
    b.solid(x, (minZ + maxZ) / 2, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-front', 'wall', () => {
    b.box([w, H, .2], [0, H / 2, maxZ + .1], WALL);
    b.solid(0, maxZ + .1, w, .2, H, { id: 'wall', kind: 'wall' });
  });
}

/** The lighting grid: pipes across the room with lanterns clamped to them, aimed at the playing space. */
function grid(b: VenueBuilder) {
  b.section('grid', 'ceiling', () => {
    const air = <T extends { userData: Record<string, unknown> }>(m: T) => { m.userData.ceiling = true;return m; };
    for (const z of [-4, -1, 2, 5]) air(b.cylinder(.03, .03, 15.6, [0, H - .3, z], PIPE, { rz: Math.PI / 2, seg: 8, cast: false }));
    for (const x of [-6, 0, 6]) air(b.cylinder(.03, .03, 12.6, [x, H - .25, .5], PIPE, { rx: Math.PI / 2, seg: 8, cast: false }));
    for (const z of [-4, -1, 2, 5]) for (const x of [-4.5, -1.5, 1.5, 4.5]) {
      const tilt = z > 0 ? -.5 : .5;
      air(b.box([.03, .25, .03], [x, H - .45, z], PIPE, { cast: false }));
      air(b.cylinder(.11, .13, .38, [x, H - .65, z], LANTERN, { rx: tilt, seg: 12, cast: false }));
      air(b.cylinder(.1, .1, .01, [x, H - .65 - Math.cos(tilt) * .19, z + Math.sin(tilt) * .19], WARM, { rx: tilt, seg: 12, cast: false }));
    }
    for (const [x, z] of [[-7.5, -5.5], [7.5, -5.5], [-7.5, 6.5], [7.5, 6.5]] as const) air(b.box([.3, .12, .3], [x, H - .5, z], { color: '#e9e4d8', emissive: '#fff1d6', glow: .5 }, { cast: false }));
  });
}
