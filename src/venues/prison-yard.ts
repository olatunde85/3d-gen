/**
 * The prison yard: the exercise yard of a prison on a clear day, built in code for Studio's `prison-yard` set.
 *
 * Plan (metres, Studio's frame; the ground is at y 0; the yard x -24…24, z -16…14 inside its walls):
 * - Back (z -18…-30): the cell block, four storeys of narrow barred windows, the yard door at (0, -18).
 * - West: the basketball half-court (x -22…-8, z -12…2), its hoop at x -21.
 * - East: the workout area (x 9…21, z -12…-3): pull-up and dip bars, weight benches.
 * - Front: steel picnic tables with fixed stools at z 7, x -8, 0 and 8 (sit facing the table).
 * - Around it: an inner chain-link fence topped with razor wire, the high concrete perimeter wall, guard towers in the
 *   corners, floodlight masts and cameras; fields and hills beyond.
 * - The walkway down the middle (x -2…2, z -16…14) and the open yard (x -6…6, z -12…3) are clear for the cast.
 * Walls and towers are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { sign } from './harbour';

const YARD = { minX: -24, maxX: 24, minZ: -16, maxZ: 14 };

const ASPHALT: Look = { surface: 'asphalt', color: '#8d8f8c', rough: .9 };
const CONCRETE: Look = { surface: 'concrete', color: '#b9b8b0', rough: .85 };
const BLOCK: Look = { surface: 'concrete', color: '#c7c1b3', rough: .85 };
const STEEL: Look = { color: '#7a8286', rough: .45, metal: .7 };
const DARK: Look = { color: '#2a2e31', rough: .5 };
const PAINT: Look = { color: '#e9e6da', rough: .7 };
const YELLOW: Look = { color: '#d8b84a', rough: .6 };
const GRASS: Look = { surface: 'grass', color: '#8d9f6e', rough: 1 };
const MESH: Look = { color: '#9aa2a6', rough: .5, metal: .6, opacity: .35, side: 'double' };

export function buildPrisonYard(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('prison-yard');
  ground(b);
  cellBlock(b);
  court(b);
  workout(b);
  tables(b);
  fences(b);
  perimeter(b);
  beyond(b);
  b.regions.push(
    { id: 'yard-walkway', kind: 'walkway', bounds: [-2, -16, 2, 14], y: 0 },
    { id: 'yard-cross', kind: 'walkway', bounds: [-20, 3.5, 20, 5.5], y: 0 },
    { id: 'yard', kind: 'court', bounds: [-6, -12, 6, 3], y: 0 },
    { id: 'basketball-court', kind: 'court', bounds: [-22, -12, -8, 2], y: 0 },
  );
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.viewDistance = [120, 600];
  g.userData.roomBounds = { minX: -60, maxX: 60, minZ: -40, maxZ: 60 };
  g.userData.performanceBounds = { minX: -180, maxX: 180, minZ: -180, maxZ: 180 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

const flat = (b: VenueBuilder, w: number, d: number, x: number, z: number, look: Look, y = .012) => b.box([w, .01, d], [x, y, z], look, { cast: false });

function ground(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = YARD;
  b.box([maxX - minX + 4, .1, maxZ - minZ + 4], [0, -.05, (minZ + maxZ) / 2], ASPHALT, { cast: false });
  // The painted walkway lines and the out-of-bounds strip inside the fence.
  for (const x of [-2, 2]) flat(b, .12, maxZ - minZ, x, (minZ + maxZ) / 2, PAINT);
  for (const s of [-1, 1]) flat(b, .2, maxZ - minZ, s * (maxX - 1.4), (minZ + maxZ) / 2, YELLOW);
  flat(b, maxX - minX - 2.8, .2, 0, maxZ - 1.4, YELLOW);
}

/** The cell block behind the yard: a long concrete block with rows of narrow barred windows and the yard door. */
function cellBlock(b: VenueBuilder) {
  b.section('cell-block', 'static', () => {
    const z = -24, w = 56, d = 12, h = 14;
    b.box([w, h, d], [0, h / 2, z], BLOCK);
    b.box([w + .4, .6, d + .4], [0, h + .3, z], CONCRETE);
    const front = z + d / 2;
    for (let floor = 0; floor < 4; floor++) for (let x = -26; x <= 26; x += 2.2) {
      if (floor === 0 && Math.abs(x) < 3) continue;
      const y = 2 + floor * 3.2;
      b.box([.5, 1.3, .06], [x, y, front + .01], { color: '#3c4246', rough: .4 }, { cast: false });
      for (const dx of [-.12, 0, .12]) b.box([.03, 1.3, .03], [x + dx, y, front + .05], STEEL, { cast: false });
      b.box([.7, .08, .2], [x, y - .7, front + .1], CONCRETE, { cast: false });
    }
    // The yard door: a steel door in a recessed frame, a light and a sign over it.
    b.box([3, 3.4, .3], [0, 1.7, front + .1], CONCRETE);
    b.box([1.6, 2.4, .08], [0, 1.2, front + .28], { color: '#5d6a70', rough: .45, metal: .4 });
    b.box([.02, 2.4, .1], [0, 1.2, front + .3], DARK, { cast: false });
    b.box([.5, .12, .2], [0, 2.85, front + .35], DARK);b.box([.4, .03, .12], [0, 2.78, front + .36], { color: '#fff4de', emissive: '#ffefc8', glow: .8 }, { cast: false });
    b.panel(2.2, .3, [0, 3.2, front + .26], sign('BLOCK C  ·  YARD', '#3a4a52'));
    b.solid(0, z, w, d, h, { id: 'cell-block', kind: 'building' });
  });
}

/** The basketball half-court: painted lines on the asphalt, the hoop on its pole. */
function court(b: VenueBuilder) {
  b.section('court', 'static', () => {
    const cx = -15, cz = -5, w = 14, d = 14, line: Look = { color: '#f1efe6', rough: .7 };
    flat(b, w, d, cx, cz, { surface: 'asphalt', color: '#6e7a74', rough: .85 }, .008);
    for (const s of [-1, 1]) flat(b, w, .08, cx, cz + s * d / 2, line);
    for (const s of [-1, 1]) flat(b, .08, d, cx + s * w / 2, cz, line);
    // The key and the three-point arc, opening toward +X.
    const hx = -21;
    for (const s of [-1, 1]) flat(b, 5.8, .08, hx + 2.9, cz + s * 2.45, line);flat(b, .08, 4.9, hx + 5.8, cz, line);
    const ring = (r: number, th: number, a0: number, a1: number) => { const g = new THREE.RingGeometry(r - th / 2, r + th / 2, 48, 1, a0, a1);g.rotateX(-Math.PI / 2);g.translate(hx, .014, cz);b.mesh(g, line, { cast: false }); };
    ring(1.8, .08, -Math.PI / 2, Math.PI);ring(6.75, .08, -Math.PI / 2 + .25, Math.PI - .5);
    // The hoop: a padded pole, the backboard and the ring with a chain net.
    b.box([.25, 3.4, .25], [hx - 1.3, 1.7, cz], { color: '#2f4a5a', rough: .5 });b.box([1.1, .15, .15], [hx - .75, 3.2, cz], { color: '#2f4a5a', rough: .5 });
    b.box([.06, 1.05, 1.8], [hx - .2, 3.5, cz], { color: '#eef0ec', rough: .4 });b.box([.07, .45, .6], [hx - .18, 3.3, cz], { color: '#2f4a5a', rough: .5 }, { cast: false });
    const hoop = new THREE.TorusGeometry(.23, .015, 6, 24);hoop.rotateX(Math.PI / 2);hoop.translate(hx + .1, 3.05, cz);b.mesh(hoop, { color: '#c4643a', rough: .4, metal: .5 });
    b.cylinder(.23, .15, .4, [hx + .1, 2.85, cz], { color: '#c8cccf', rough: .4, metal: .6, opacity: .5, side: 'double' }, { seg: 12, open: true, cast: false });
    b.solid(hx - 1.3, cz, .3, .3, 3.4, { id: 'hoop' });
    // A ball resting by the pole.
    b.sphere(.12, [hx - .9, .12, cz + .5], { color: '#b8653a', rough: .7 }, { seg: 14 });
  });
}

/** The workout area: pull-up and dip bars on steel posts, weight benches. */
function workout(b: VenueBuilder) {
  b.section('workout', 'static', () => {
    flat(b, 12, 9, 15, -7.5, { color: '#5f6461', rough: .95 }, .02);
    for (const [x, z] of [[11, -10.5], [14, -10.5]] as const) {
      for (const dx of [-.6, .6]) b.cylinder(.05, .05, 2.4, [x + dx, 1.2, z], STEEL, { seg: 10 });
      b.cylinder(.025, .025, 1.3, [x, 2.3, z], STEEL, { rz: Math.PI / 2, seg: 8 });
      b.solid(x, z, 1.3, .2, 2.4, { id: 'bars' });
    }
    for (const z of [-10.5, -9.8]) b.cylinder(.03, .03, 1.2, [18, 1.2, z], STEEL, { rz: Math.PI / 2, seg: 8 });
    for (const [dx, z] of [[-.55, -10.5], [.55, -10.5], [-.55, -9.8], [.55, -9.8]] as const) b.cylinder(.04, .04, 1.2, [18 + dx, .6, z], STEEL, { seg: 8 });
    b.solid(18, -10.15, 1.2, .8, 1.2, { id: 'dip-bars' });
    // Weight benches with a bar on the rack, plates beside.
    for (const x of [12, 16, 20]) {
      const z = -5.5;
      b.box([.32, .1, 1.2], [x, .45, z], { surface: 'leather', color: '#2b2e31', rough: .5 }, { round: .03 });
      for (const dz of [-.45, .45]) b.box([.06, .4, .3], [x, .2, z + dz], STEEL);
      for (const dx of [-.45, .45]) b.box([.05, 1.1, .05], [x + dx, .55, z - .6], STEEL);
      b.cylinder(.015, .015, 1.8, [x, 1.05, z - .6], STEEL, { rz: Math.PI / 2, seg: 8 });
      for (const dx of [-.75, .75]) b.cylinder(.2, .2, .05, [x + dx, 1.05, z - .6], DARK, { rz: Math.PI / 2, seg: 18 });
      b.seat(x, .5, z + .3, 0);
      b.solid(x, z - .1, 1, 1.4, 1.1, { id: 'bench' });
    }
  });
}

/** Steel picnic tables bolted down, each with four fixed round stools. */
function tables(b: VenueBuilder) {
  b.section('tables', 'static', () => {
    for (const x of [-8, 0, 8]) {
      const z = 7;
      b.box([1.8, .05, .8], [x, .76, z], STEEL);b.box([.12, .74, .12], [x, .37, z], STEEL);b.box([1.4, .06, .1], [x, .1, z], STEEL);
      for (const [dx, dz] of [[-.55, -.75], [.55, -.75], [-.55, .75], [.55, .75]] as const) {
        b.cylinder(.18, .18, .05, [x + dx, .46, z + dz], STEEL, { seg: 16 });b.cylinder(.04, .04, .44, [x + dx, .22, z + dz], STEEL, { seg: 8 });
        b.seat(x + dx, .5, z + dz, dz < 0 ? 0 : Math.PI);
      }
      b.solid(x, z, 1.8, .8, .8, { id: 'table' });
    }
  });
}

/** The inner fence: chain-link on steel posts, coiled razor wire along the top; a gate by the walkway. */
function fences(b: VenueBuilder) {
  const run = (name: string, a: [number, number], c: [number, number], gap?: [number, number]) => b.section(name, 'wall', () => {
    const alongX = a[1] === c[1], h = 4, len = alongX ? c[0] - a[0] : c[1] - a[1];
    const spans: [number, number][] = gap ? [[0, gap[0]], [gap[1], len]] : [[0, len]];
    for (const [u0, u1] of spans) {
      const mid = (u0 + u1) / 2, l = u1 - u0, at = (u: number) => alongX ? [a[0] + u, a[1]] : [a[0], a[1] + u];
      const [mx, mz] = at(mid);
      b.box(alongX ? [l, h, .02] : [.02, h, l], [mx, h / 2, mz], MESH, { cast: false });
      b.box(alongX ? [l, .05, .05] : [.05, .05, l], [mx, h, mz], STEEL);
      for (let u = u0; u <= u1 + .01; u += Math.max(2.5, l / Math.ceil(l / 3))) { const [px, pz] = at(Math.min(u, u1));b.cylinder(.045, .045, h + .6, [px, (h + .6) / 2, pz], STEEL, { seg: 8 }); }
      const coil = new THREE.TorusGeometry(.28, .012, 4, 12);
      for (let u = u0 + .3; u < u1; u += .6) { const [px, pz] = at(u), g = coil.clone();if (alongX) g.rotateY(Math.PI / 2);g.translate(px, h + .35, pz);b.mesh(g, STEEL, { cast: false }); }
      b.solid(mx, mz, alongX ? l : .1, alongX ? .1 : l, h, { id: 'fence', kind: 'wall' });
    }
  });
  run('fence-west', [YARD.minX, YARD.minZ], [YARD.minX, YARD.maxZ]);
  run('fence-east', [YARD.maxX, YARD.minZ], [YARD.maxX, YARD.maxZ]);
  run('fence-front', [YARD.minX, YARD.maxZ], [YARD.maxX, YARD.maxZ], [22, 26]);
}

/** The perimeter: the high concrete wall beyond the fence, towers in the corners, floodlights and cameras. */
function perimeter(b: VenueBuilder) {
  const wall = (name: string, size: number[], pos: number[]) => b.section(name, 'wall', () => {
    b.box(size, pos, CONCRETE);b.box([size[0] + .3, .3, size[2] + .3], [pos[0], size[1] + .15, pos[2]], CONCRETE);
    b.solid(pos[0], pos[2], size[0], size[2], size[1], { id: 'perimeter', kind: 'wall' });
  });
  wall('wall-west', [.6, 6, 50], [-30, 3, -5]);wall('wall-east', [.6, 6, 50], [30, 3, -5]);wall('wall-front', [60.6, 6, .6], [0, 3, 20]);
  for (const [x, z] of [[-30, 20], [30, 20], [-30, -18], [30, -18]] as const) b.section(`tower-${x}-${z}`, 'wall', () => {
    b.box([2.6, 9, 2.6], [x, 4.5, z], CONCRETE);
    b.box([4, .3, 4], [x, 9.15, z], CONCRETE);
    for (const s of [-1, 1]) { b.box([4, 1.1, .1], [x, 9.85, z + s * 1.95], CONCRETE);b.box([.1, 1.1, 4], [x + s * 1.95, 9.85, z], CONCRETE); }
    b.box([3.8, 1.5, 3.8], [x, 11.1, z], { color: '#9fb4bd', rough: .1, metal: .2, opacity: .5, clear: true }, { cast: false });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box([.1, 1.5, .1], [x + sx * 1.9, 11.1, z + sz * 1.9], STEEL);
    b.cylinder(2.8, 2.8, .25, [x, 12, z], DARK, { seg: 4 });
    b.box([.3, .2, .5], [x + 1.8, 9.1, z], DARK);b.box([.2, .2, .1], [x + 1.8, 9.1, z + .3], { color: '#fff4de', emissive: '#fff0cc', glow: .5 }, { cast: false });
    b.solid(x, z, 2.6, 2.6, 12, { id: 'tower', kind: 'building' });
  });
  b.section('lights', 'static', () => {
    for (const [x, z] of [[-24.5, -3], [24.5, -3], [-12, 14.5], [12, 14.5]] as const) {
      b.cylinder(.12, .16, 12, [x, 6, z], STEEL, { seg: 10 });
      b.box([1.6, .5, .3], [x, 12.1, z], DARK);for (const dx of [-.5, 0, .5]) b.box([.4, .3, .02], [x + dx, 12.1, z + (z > 0 ? -.16 : .16)], { color: '#f4f2e8', emissive: '#f0eedf', glow: .4 }, { cast: false });
      b.box([.2, .16, .3], [x, 8, z], { color: '#e8e9e6', rough: .4 });b.cylinder(.05, .05, .05, [x, 8, z + (z > 0 ? -.18 : .18)], DARK, { rx: Math.PI / 2, seg: 10, cast: false });
      b.solid(x, z, .35, .35, 12, { id: 'mast' });
    }
  });
}

/** Beyond the walls: a strip of grass, fields and low hills, a service road. */
function beyond(b: VenueBuilder) {
  b.section('beyond', 'static', () => {
    b.box([400, .1, 400], [0, -.12, 0], GRASS, { cast: false });
    b.box([400, .02, 8], [0, -.06, 34], { surface: 'asphalt', color: '#6f726f', rough: .9 }, { cast: false });
    for (const [x, z, r] of [[-120, -160, 60], [40, -190, 80], [160, -140, 50], [-200, 60, 70], [210, 80, 60]] as const) b.sphere(r, [x, -r * .55, z], { color: '#8a9a76', rough: 1 }, { seg: 20, cast: false });
    for (let i = 0; i < 14; i++) { const x = -90 + i * 14 + (i % 3) * 3, z = 60 + (i % 4) * 9;b.cylinder(.3, .4, 3, [x, 1.5, z], { color: '#5c4a3a', rough: .9 });b.sphere(2.6, [x, 4.6, z], { surface: 'leaves', color: '#6f8a52', rough: 1 }, { seg: 10, cast: false }); }
  });
}
