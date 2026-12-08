/**
 * The back alley: a service lane between old brick buildings, built in code for Studio's `back-alley`.
 *
 * Plan (metres, Studio's frame; the alley runs along Z, the building faces at x ±4):
 * - The passage x -2…2 is clear from z -40 to 40 (the reel's Fight is at z 4.8…5.7), with a drain down its middle.
 * - Along the walls (x ±2.4…4): back doors under lamps, a loading door, dumpsters and bins, crates, pallets, gas meters,
 *   pipes, air-conditioning units, and a fire escape on each side climbing the façades.
 * - Overhead: cables, a string of lamps and laundry lines across the alley.
 * - At the south end (z 42) the alley opens onto a lit street; at the north end (z -42) a chain-link gate closes it.
 * The walls are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { sign } from './harbour';

const HALF = 4, LEN = 84;
const COBBLE: Look = { surface: 'cobble', color: '#8f8a82', rough: .85 };
const ASPHALT: Look = { surface: 'asphalt', color: '#5d6062', rough: .7 };
const BRICKS: Look[] = [{ surface: 'brick', color: '#9a5f4a', rough: .9 }, { surface: 'brick', color: '#7f6a5c', rough: .9 }, { surface: 'brick', color: '#b07a5c', rough: .9 }, { surface: 'stucco', color: '#b8ada0', rough: .95 }];
const IRON: Look = { color: '#2a2d2f', rough: .55, metal: .6 };
const STEEL: Look = { surface: 'brushed', color: '#8f989b', rough: .45, metal: .7 };
const RUST: Look = { color: '#6b4a3a', rough: .8, metal: .3 };
const SILL: Look = { surface: 'concrete', color: '#c7c0b2', rough: .9 };
const GLASS_DARK: Look = { color: '#2f3a40', rough: .15, metal: .35, env: 1.2 };
const GLOW: Look = { color: '#fff1cf', emissive: '#ffd99a', glow: 1.8 };

export function buildAlley(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('back-alley');
  ground(b);
  for (const s of [-1, 1] as const) facades(b, s);
  doors(b);
  clutter(b);
  fireEscapes(b);
  overhead(b);
  ends(b);
  b.regions.push({ id: 'alley', kind: 'walkway', bounds: [-2, -40, 2, 40], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.performanceBounds = { minX: -180, maxX: 180, minZ: -180, maxZ: 180 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

function ground(b: VenueBuilder) {
  b.box([HALF * 2, .06, LEN], [0, -.03, 0], COBBLE, { cast: false });
  // Patches of newer asphalt, the drain channel and its grates, and puddles.
  for (const [z, l, x] of [[-22, 7, -.8], [9, 5, 1], [27, 6, -.5]] as const) b.box([3.2, .01, l], [x, .006, z], ASPHALT, { cast: false });
  b.box([.35, .012, LEN], [0, .004, 0], { surface: 'concrete', color: '#7d7a74', rough: .7 }, { cast: false });
  for (let z = -38; z < 40; z += 8) b.box([.45, .016, .6], [0, .008, z], IRON, { cast: false });
  for (const [x, z, w, d] of [[-.9, -3, 1.6, 1.1], [1.1, 14, 1.2, .8], [.4, -15, 2, 1.3], [-1, 22, 1.1, .7]] as const) b.box([w, .004, d], [x, .014, z], { color: '#3c4246', rough: .05, metal: .4, env: 1.6, opacity: .8 }, { cast: false, receive: false });
  b.box([600, .04, 600], [0, -.08, 0], { surface: 'asphalt', color: '#6d6f70', rough: .95 }, { cast: false });
}

/** One side's buildings: a run of old brick backs, four to six storeys, windows with sills, drainpipes and vents. */
function facades(b: VenueBuilder, side: -1 | 1) {
  let z = -LEN / 2, i = side > 0 ? 1 : 0;
  while (z < LEN / 2) {
    const w = 10 + (i * 7 % 3) * 3, cz = Math.min(z + w / 2, LEN / 2 - .01), h = 13 + (i * 5 % 4) * 3, look = BRICKS[i % BRICKS.length], x = side * (HALF + 4);
    const face = side * HALF, out = -side;
    b.section(`facade-${side > 0 ? 'e' : 'w'}-${i}`, 'wall', () => {
      b.box([8, h, w], [x, h / 2, cz], look);
      b.box([8.3, .45, w + .1], [x, h + .2, cz], SILL);
      // Windows: sills and lintels, some with a light on, some boarded.
      for (let y = 4.2; y < h - 1.5; y += 3.1) for (let k = -w / 2 + 1.6; k < w / 2 - 1; k += 2.4) {
        const wz = cz + k, lit = (i * 3 + Math.round(y) + Math.round(k)) % 7 === 0, boarded = (i + Math.round(y * 2) + Math.round(k)) % 11 === 0;
        b.box([.05, 1.6, 1.1], [face + out * .02, y, wz], boarded ? { surface: 'deck', color: '#8a7a64' } : lit ? { ...GLASS_DARK, emissive: '#ffd9a0', glow: .5 } : GLASS_DARK, { cast: false });
        b.box([.18, .1, 1.3], [face + out * .08, y - .85, wz], SILL, { cast: false });b.box([.12, .14, 1.3], [face + out * .05, y + .87, wz], SILL, { cast: false });
      }
      // A drainpipe down the wall, and a band of soot along the bottom.
      b.cylinder(.06, .06, h, [face + out * .12, h / 2, cz + w / 2 - .5], { color: '#3a3d40', rough: .6, metal: .4 }, { seg: 8 });
      b.box([.02, 1, w], [face + out * .01, .5, cz], { color: '#3a3532', rough: 1, opacity: .35 }, { cast: false });
      b.solid(x, cz, 8, w, h, { id: 'building', kind: 'building' });
    });
    z += w;i++;
  }
}

/** Back doors under their lamps, a loading door with a roller shutter, a café's kitchen door with its step. */
function doors(b: VenueBuilder) {
  b.section('doors', 'static', () => {
    for (const [side, z, kind, label] of [[-1, -6, 'door', 'NO PARKING'], [1, 1, 'door', 'DELIVERIES'], [-1, 15, 'shutter', ''], [1, 20, 'door', 'KITCHEN'], [-1, -26, 'door', ''], [1, -18, 'shutter', '']] as const) {
      const face = side * HALF, out = -side;
      if (kind === 'door') {
        b.box([.08, 2.2, 1.05], [face + out * .03, 1.1, z], { color: ['#3f5a5e', '#6b3f3a', '#4a4f52'][Math.abs(z) % 3], rough: .5, metal: .3 });
        b.box([.1, 2.35, .1], [face + out * .05, 1.17, z - .58], IRON);b.box([.1, 2.35, .1], [face + out * .05, 1.17, z + .58], IRON);b.box([.1, .1, 1.25], [face + out * .05, 2.32, z], IRON);
        b.box([.05, .05, .18], [face + out * .12, 1.05, z + .38], STEEL);
        b.box([.5, .15, 1.4], [face + out * .25, .07, z], { surface: 'concrete', color: '#a9a59c', rough: .9 });
        b.box([.25, .2, .3], [face + out * .15, 2.75, z], IRON);b.box([.2, .08, .2], [face + out * .2, 2.64, z], GLOW, { cast: false });
        if (label) b.panel(.8, .22, [face + out * .06, 1.75, z], sign(label, '#a7473e'), side > 0 ? -Math.PI / 2 : Math.PI / 2);
      } else {
        b.box([.1, 3.2, 3.2], [face + out * .04, 1.6, z], STEEL);for (let y = .2; y < 3.2; y += .16) b.box([.12, .02, 3.2], [face + out * .06, y, z], { color: '#6f777b', rough: .5, metal: .5 }, { cast: false });
        b.box([.3, .35, 3.4], [face + out * .12, 3.35, z], IRON);
      }
    }
  });
}

/** Along the walls: dumpsters, wheelie bins, crates, pallets, gas meters, pipework and air-conditioning units. */
function clutter(b: VenueBuilder) {
  b.section('clutter', 'static', () => {
    for (const [side, z, color] of [[-1, 3, '#2f5d3f'], [1, -9, '#2f4f6a'], [-1, 24, '#5a5f52']] as const) {
      const x = side * (HALF - .9);
      b.box([1.5, 1.2, 2.1], [x, .75, z], { color, rough: .55, metal: .3 }, { round: .04 });
      const lid = new THREE.BoxGeometry(1.55, .06, 2.15);lid.rotateZ(side * .08);lid.translate(x, 1.39, z);b.mesh(lid, { color: '#2b2d2e', rough: .6 });
      for (const dz of [-.8, .8]) b.cylinder(.08, .08, .06, [x, .08, z + dz], IRON, { rz: Math.PI / 2, seg: 10 });
      b.solid(x, z, 1.5, 2.1, 1.4, { id: 'dumpster', kind: 'crate' });
    }
    for (const [side, z] of [[1, 5.6], [1, 6.4], [-1, -11], [-1, -11.7], [1, 23]] as const) {
      const x = side * (HALF - .45);b.box([.58, 1, .7], [x, .5, z], { color: ['#3d6b4f', '#2b2d2e', '#5a7f9a'][Math.abs(Math.round(z)) % 3], rough: .6 }, { round: .03 });b.box([.62, .06, .74], [x, 1.03, z], { color: '#2b2d2e', rough: .6 });
      b.solid(x, z, .6, .7, 1.05, { id: 'bin' });
    }
    // Crates and boxes by the kitchen door, pallets against the wall, cardboard flattened in a stack.
    for (let i = 0; i < 3; i++) b.box([.55, .4, .45], [HALF - .5, .2 + i * .41, 18.6 + (i % 2) * .05], { color: ['#3d6b8a', '#c94f3b', '#3d6b8a'][i], rough: .7 });b.solid(HALF - .5, 18.6, .6, .5, 1.23, { id: 'crates' });
    for (let i = 0; i < 3; i++) b.box([.14, 1.2, 1], [-HALF + .15 + i * .15, .6, -14], { surface: 'deck', color: '#a78a64', rough: .9 }, { rz: -.12 });b.solid(-HALF + .3, -14, .5, 1, 1.2, { id: 'pallets' });
    for (let i = 0; i < 6; i++) b.box([.9, .02, 1.2], [HALF - .55, .01 + i * .025, -2], { color: '#b89a6e', rough: 1 }, { cast: false, ry: i * .1 });
    // Gas meters and pipes on the walls, condensing units on brackets.
    for (const [side, z] of [[-1, -9], [1, 12]] as const) { const face = side * HALF, out = -side;for (let k = 0; k < 3; k++) b.box([.25, .5, .4], [face + out * .13, 1.1, z + k * .5], { color: '#d9d6cc', rough: .6 });b.cylinder(.04, .04, 1.6, [face + out * .1, 1.9, z + .5], { color: '#d9a92a', rough: .5, metal: .4 }, { seg: 6, rz: Math.PI / 2 }); }
    for (const [side, z, y] of [[1, -4, 3.4], [-1, 9, 3.6], [1, 14, 6.6], [-1, -20, 3.4], [1, 30, 3.5]] as const) {
      const face = side * HALF, out = -side;
      b.box([.65, .7, .9], [face + out * .38, y, z], { color: '#d8dad6', rough: .5, metal: .3 });b.cylinder(.27, .27, .02, [face + out * .71, y, z], IRON, { seg: 16, rz: Math.PI / 2 });
      for (const dz of [-.35, .35]) b.box([.7, .05, .05], [face + out * .35, y - .42, z + dz], IRON);
    }
    b.box([.12, .12, 30], [-HALF + .1, 4.8, 0], { color: '#3a3d40', rough: .6, metal: .4 }, { cast: false });
  });
}

/** A fire escape on each side: landings with railings at each floor and stairs zig-zagging between them, the drop ladder up. */
function fireEscapes(b: VenueBuilder) {
  b.section('fire-escapes', 'static', () => {
    for (const [side, z0] of [[1, -2], [-1, 9]] as const) {
      const face = side * HALF, out = -side, depth = 1.3, len = 5;
      for (let f = 1; f <= 3; f++) {
        const y = 3.6 + (f - 1) * 3.1, x = face + out * depth / 2;
        b.box([depth, .06, len], [x, y, z0], { ...IRON, metal: .5 });
        for (let k = 0; k <= len; k += .5) b.box([.03, .5, .03], [face + out * depth, y + .5, z0 - len / 2 + k], IRON, { cast: false });
        b.box([.05, .05, len], [face + out * depth, y + 1, z0], IRON);for (const dz of [-len / 2, len / 2]) b.box([depth, .05, .05], [x, y + 1, z0 + dz], IRON);
        for (let k = -len / 2 + .2; k < len / 2; k += .25) b.box([depth, .02, .02], [x, y + .04, z0 + k], RUST, { cast: false });
        if (f < 3) { for (const dx of [-.4, .4]) { const s = new THREE.BoxGeometry(.04, .14, Math.hypot(3.1, 3.4));s.rotateX((f % 2 ? 1 : -1) * Math.atan2(3.1, 3.4));s.translate(x + dx, y + 1.55, z0);b.mesh(s, IRON); }for (let k = 0; k < 10; k++) b.box([.8, .03, .2], [x, y + .3 + k * .31, z0 + (f % 2 ? -1 : 1) * (1.7 - k * .34)], RUST, { cast: false }); }
        b.box([.04, 1.8, 1], [face + out * .03, y + 1.1, z0 + 1.4], GLASS_DARK, { cast: false });
      }
      // The drop ladder, raised, below the first landing.
      for (const dz of [-.22, .22]) b.box([.04, 2.4, .04], [face + out * (depth - .1), 3.6 + .3, z0 + 2 + dz], IRON);
      for (let y = 2.8; y < 5; y += .3) b.box([.03, .03, .44], [face + out * (depth - .1), y, z0 + 2], IRON, { cast: false });
      for (const dz of [-len / 2, len / 2]) { const g = new THREE.BoxGeometry(.04, .04, 1.8);g.rotateX(dz > 0 ? .9 : -.9);g.translate(face + out * .7, 3.0, z0 + dz * .82);b.mesh(g, IRON); }
    }
  });
}

/** Across the alley: power and phone cables, a string of lamps, a laundry line with washing. */
function overhead(b: VenueBuilder) {
  b.section('overhead', 'static', () => {
    for (const [z, y, sag] of [[-30, 7.5, .5], [-12, 8.2, .6], [-4, 6.8, .4], [16, 7.8, .7], [33, 8.4, .5]] as const) {
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-HALF, y, z), new THREE.Vector3(0, y - sag * 2, z + .5), new THREE.Vector3(HALF, y + .2, z + 1));
      b.mesh(new THREE.TubeGeometry(curve, 12, .015, 4), IRON, { cast: false });
    }
    // The string of lamps that lights the middle of the alley.
    const lamps = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-HALF, 5.6, -8), new THREE.Vector3(0, 4.6, 6), new THREE.Vector3(HALF, 5.6, 20));
    b.mesh(new THREE.TubeGeometry(lamps, 20, .012, 4), IRON, { cast: false });
    for (let k = 1; k < 12; k++) { const p = lamps.getPoint(k / 12);b.sphere(.07, [p.x, p.y - .1, p.z], GLOW, { cast: false }); }
    // Washing on a line between two windows.
    const line = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-HALF, 9.3, 26), new THREE.Vector3(0, 8.8, 26), new THREE.Vector3(HALF, 9.3, 26));
    b.mesh(new THREE.TubeGeometry(line, 12, .01, 4), { color: '#d9d6cc', rough: 1 }, { cast: false });
    for (let k = 1; k < 7; k++) { const p = line.getPoint(k / 7);b.box([.5, .7, .02], [p.x, p.y - .38, p.z], { color: ['#f1eee6', '#c94f3b', '#5a7f9a', '#e8c56a', '#f1eee6', '#3d6b4f'][k - 1], rough: 1, side: 'double' }, { cast: false }); }
  });
}

/** The ends: a street at the south end with a lit shopfront across it, a chain-link gate at the north. */
function ends(b: VenueBuilder) {
  b.section('ends', 'static', () => {
    const zs = LEN / 2;
    b.box([60, .05, 10], [0, -.02, zs + 5], { surface: 'asphalt', color: '#5f6364', rough: .9 }, { cast: false });
    for (let x = -28; x < 30; x += 5) b.box([2.4, .006, .14], [x, .01, zs + 5], { color: '#eeede4', rough: .7 }, { cast: false });
    b.box([60, 10, 2], [0, 5, zs + 11], { surface: 'stucco', color: '#d9d2c4', rough: .9 });
    b.box([10, 2.8, .05], [0, 1.7, zs + 9.97], { color: '#ffe8c0', emissive: '#ffd99a', glow: .5, opacity: .8 });
    b.box([10.4, .7, .25], [0, 3.5, zs + 9.9], { color: '#a7473e', rough: .5 });b.panel(5, .5, [0, 3.5, zs + 9.76], sign('LATE NIGHT GROCERY', '#a7473e'), Math.PI);
    for (const x of [-15, 15]) { b.box([10, 8, 2], [x, 4, zs + 11], { surface: 'brick', color: '#9a5f4a', rough: .9 }); }
    // The north gate: chain link on posts, padlocked.
    const zn = -LEN / 2;
    for (const x of [-HALF, -.05, HALF]) b.box([.1, 2.6, .1], [x, 1.3, zn], STEEL);
    for (const s of [-1, 1]) {
      b.box([HALF - .1, .05, .05], [s * HALF / 2, 2.5, zn], STEEL);b.box([HALF - .1, .05, .05], [s * HALF / 2, .1, zn], STEEL);
      b.box([HALF - .1, 2.4, .01], [s * HALF / 2, 1.3, zn], { color: '#9aa1a3', rough: .5, metal: .6, opacity: .35 }, { cast: false });
    }
    b.box([.1, .14, .06], [0, 1.2, zn + .05], { color: '#c9a45c', rough: .3, metal: .9 });
    b.solid(0, zn, HALF * 2, .2, 2.6, { id: 'gate', kind: 'wall' });
    b.box([60, 12, 2], [0, 6, zn - 12], { surface: 'brick', color: '#7f6a5c', rough: .9 });
  });
}
