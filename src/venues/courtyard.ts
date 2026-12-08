/**
 * The golden-hour courtyard, built in code for Studio's `courtyard`: a warm stone cloister with arcades on three
 * sides, a fountain, olive trees and lemon trees in pots, climbing flowers, a café corner, the low sun.
 *
 * Plan (metres, Studio's frame; +Z is the open south side):
 * - The courtyard floor x -14…14, z -17…10. The open square x -5…5, z -4…5 is kept clear for the cast.
 * - Arcades along the west (x -14…-17.4), east (x 14…17.4) and north (z -17…-20.4) sides: arches every 3.6 m, a
 *   covered walk behind them, an upper floor with shuttered windows, a tiled roof.
 * - The fountain at (0, -9.5); stone benches at (±6.5, -5); olive trees at (±8.5, 4); a café corner with tables
 *   under the east arcade; lanterns hanging in the arches.
 * - The south side is a low wall with an open gate (x -2…2) onto a lane, olive groves and hills beyond.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { fountain, outdoorTable, plant, tree, IRON } from './furniture';

const STONE: Look = { surface: 'paving', color: '#d8c8aa', rough: .9 };
const COBBLE: Look = { surface: 'cobble', color: '#c4ae8c', rough: .9 };
const PLASTER: Look = { surface: 'stucco', color: '#e2c79c', rough: .95 };
const TRIM: Look = { surface: 'ashlar', color: '#cdb38a', rough: .9 };
const ROOF: Look = { surface: 'roof', color: '#b3664a', rough: .85 };
const SHUTTER: Look = { color: '#5f7d74', rough: .6 };
const DOOR: Look = { surface: 'oak', color: '#6b4a32', rough: .6 };
const GLOW: Look = { color: '#ffe0a8', emissive: '#ffc878', glow: 1.6 };
const LAWN: Look = { surface: 'grass', color: '#8a9a5a', rough: 1 };
const TERRACOTTA: Look = { color: '#b8704e', rough: .8 };

export function buildCourtyard(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('courtyard');
  ground(b);
  arcade(b, 'arcade-west', -14, -17, 10, 'x-');arcade(b, 'arcade-east', 14, -17, 10, 'x+');arcade(b, 'arcade-north', -17, -17.4, 17.4, 'z-');
  centre(b);cafe(b);southWall(b);beyond(b);
  b.regions.push(
    { id: 'square', kind: 'court', bounds: [-5, -4, 5, 5], y: 0 },
    { id: 'cross-walk', kind: 'walkway', bounds: [-13, 6, 13, 8], y: 0 },
    { id: 'gate-lane', kind: 'walkway', bounds: [-1.6, 6, 1.6, 40], y: 0 },
  );
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.performanceBounds = { minX: -180, maxX: 180, minZ: -180, maxZ: 180 };
  g.userData.waterAreas = b.water.map((w) => ({ ...w }));
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  sun(g);
  return b;
}

function ground(b: VenueBuilder) {
  b.section('ground', 'static', () => {
    b.box([37, .04, 32], [0, -.02, -5.5], STONE, { cast: false });
    // A cobbled band round the fountain and a cross of paving lines.
    const ring = new THREE.RingGeometry(2.7, 4.2, 48);ring.rotateX(-Math.PI / 2);ring.translate(0, .002, -9.5);b.mesh(ring, COBBLE, { cast: false });
    for (const x of [-7, 7]) b.box([.25, .006, 27], [x, .003, -3.5], { surface: 'paving', color: '#c2ae8c', rough: .9 }, { cast: false });
    b.box([28, .006, .25], [0, .003, 1], { surface: 'paving', color: '#c2ae8c', rough: .9 }, { cast: false });
    for (const [x0, z0, x1, z1] of [[-400, -400, 400, -21.5], [-400, 10.5, 400, 400], [-400, -21.5, -18.5, 10.5], [18.5, -21.5, 400, 10.5]] as const)
      b.box([x1 - x0, .06, z1 - z0], [(x0 + x1) / 2, -.03, (z0 + z1) / 2], LAWN, { cast: false });
    b.box([3.4, .03, 40], [0, -.01, 30], COBBLE, { cast: false });
  });
}

/**
 * One arcade: a front wall pierced by round arches along `along`, a covered walk behind it, a back wall with doors,
 * an upper floor with shuttered windows, a tiled roof. `face` is the side it lines; it runs from a to c.
 */
function arcade(b: VenueBuilder, name: string, fixed: number, a: number, c: number, face: 'x-' | 'x+' | 'z-') {
  const len = c - a, mid = (a + c) / 2, depth = 3.4, h1 = 4.4, h2 = 3.4, archW = 2.6, archH = 3.3, step = 3.6;
  const out = face === 'x-' ? -1 : face === 'x+' ? 1 : -1, alongX = face === 'z-';
  // Local frame: arches along local X, the front at local z 0, the walk behind it towards local -z.
  const yaw = face === 'x-' ? Math.PI / 2 : face === 'x+' ? -Math.PI / 2 : 0;
  const ox = alongX ? mid : fixed, oz = alongX ? fixed : mid;
  void out;
  b.section(name, 'wall', () => b.at(ox, 0, oz, yaw, () => {
    const n = Math.floor(len / step), start = -(n - 1) * step / 2;
    const shape = new THREE.Shape();shape.moveTo(-len / 2, -.06);shape.lineTo(len / 2, -.06);shape.lineTo(len / 2, h1);shape.lineTo(-len / 2, h1);shape.closePath();
    for (let i = 0; i < n; i++) {
      const x = start + i * step, r = archW / 2, hole = new THREE.Path();
      hole.moveTo(x - r, -.02);hole.lineTo(x - r, archH - r);hole.absarc(x, archH - r, r, Math.PI, 0, true);hole.lineTo(x + r, -.02);hole.closePath();shape.holes.push(hole);
    }
    const front = new THREE.ExtrudeGeometry(shape, { depth: .5, bevelEnabled: false, curveSegments: 16 });front.translate(0, 0, -.5);b.mesh(front, PLASTER);
    // Pilasters and imposts between the arches, a moulding along the top of the arcade.
    for (let i = 0; i <= n; i++) { const x = start - step / 2 + i * step;b.box([.6, h1, .12], [x, h1 / 2, .06], TRIM);b.box([.75, .16, .2], [x, archH - archW / 2, .1], TRIM); }
    b.box([len + .2, .25, .3], [0, h1 + .12, .05], TRIM);
    // The walk behind: its floor, ceiling and back wall with doors and lanterns.
    b.box([len, .04, depth], [0, -.01, -depth / 2 - .5], { surface: 'paving', color: '#cdbb9b', rough: .9 }, { cast: false });
    b.box([len, .2, depth], [0, h1 - .1, -depth / 2 - .5], { surface: 'oak', color: '#7a5a3e', rough: .8 }, { cast: false });
    b.box([len, h1 + h2, .4], [0, (h1 + h2) / 2, -depth - .7], PLASTER);
    for (let i = 0; i < n; i++) {
      const x = start + i * step;
      if (i % 2 === 0) { b.box([1.3, 2.5, .08], [x, 1.25, -depth - .48], DOOR);b.box([1.5, .2, .12], [x, 2.6, -depth - .46], TRIM); }
      else { b.box([1.2, 1.5, .06], [x, 1.8, -depth - .48], { color: '#2e2a26', emissive: '#ffcf8a', glow: .35 }, { cast: false });for (const s of [-1, 1]) b.box([.6, 1.6, .06], [x + s * .95, 1.8, -depth - .44], SHUTTER); }
      b.cylinder(.012, .012, .7, [x, archH + .35, -.25], IRON, { seg: 4, cast: false });
      b.box([.26, .38, .26], [x, archH - .2, -.25], { color: '#2b2622', rough: .5, metal: .4 });b.box([.18, .3, .18], [x, archH - .2, -.25], GLOW, { cast: false });
    }
    // The upper floor: wall, shuttered windows, a balcony rail at the corners, the roof.
    b.box([len, h2, .5], [0, h1 + h2 / 2, -.25], PLASTER);
    for (let i = 0; i < n; i++) {
      const x = start + i * step;
      b.box([1.1, 1.6, .06], [x, h1 + 1.7, .02], { color: '#3a3430', rough: .3, metal: .2 }, { cast: false });
      for (const s of [-1, 1]) b.box([.55, 1.65, .06], [x + s * .86, h1 + 1.7, .06], SHUTTER, { ry: s * .2 });
      b.box([1.4, .1, .25], [x, h1 + .85, .12], TRIM);
      // Flowers in a window box on every other window.
      if (i % 2) { b.box([1.1, .2, .25], [x, h1 + .98, .25], TERRACOTTA);for (let k = 0; k < 6; k++) b.sphere(.11, [x - .45 + k * .18, h1 + 1.12, .28], { color: ['#d65a8c', '#f2e6c8', '#d65a8c'][k % 3], rough: .8 }, { seg: 6, cast: false }); }
    }
    const roof = new THREE.BufferGeometry(), y0 = h1 + h2, d = depth + 1.4;
    roof.setAttribute('position', new THREE.Float32BufferAttribute([-len / 2 - .3, y0, .6, len / 2 + .3, y0, .6, len / 2 + .3, y0 + 1.6, -d, -len / 2 - .3, y0, .6, len / 2 + .3, y0 + 1.6, -d, -len / 2 - .3, y0 + 1.6, -d], 3));roof.computeVertexNormals();
    const uv = new Float32Array(12);for (let k = 0; k < 6; k++) { uv[k * 2] = roof.attributes.position.getX(k) / 2;uv[k * 2 + 1] = roof.attributes.position.getZ(k) / 2; }roof.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    b.mesh(roof, { ...ROOF, side: 'double' });
    b.box([len + .6, .18, .3], [0, y0 + .05, .45], ROOF);
    // Bougainvillea climbing the pilasters at both ends.
    for (const x of [start - step / 2 + .1, start + (n - .5) * step - .1]) for (let k = 0; k < 28; k++) b.sphere(.12 + (k % 3) * .04, [x + Math.sin(k * 2.3) * .45, .5 + k * .2, .25 + (k % 3) * .08], { color: k % 3 ? '#c9457e' : '#4f7038', rough: .9 }, { seg: 5, cast: false });
    // Solids: the piers between the arches and the back wall; the walk itself is open.
    for (let i = 0; i <= n; i++) b.solid(start - step / 2 + i * step, -.25, .6, .5, h1, { id: 'pier', kind: 'wall' });
    b.solid(0, -depth - .7, len, .4, h1 + h2, { id: 'arcade-back', kind: 'wall' });
  }));
}

/** The fountain, benches, olive trees, lemon trees in pots. */
function centre(b: VenueBuilder) {
  b.section('centre', 'static', () => {
    fountain(b, 0, -9.5, 2.5);
    for (const s of [-1, 1]) {
      const x = s * 6.5, z = -5;
      b.box([2.2, .4, .6], [x, .2, z], TRIM);b.box([2.4, .08, .7], [x, .44, z], { surface: 'travertine', color: '#e0d2b6', rough: .8 });
      for (const dx of [-.55, .55]) b.seat(x + dx, .48, z + .05, 0);
      b.solid(x, z, 2.4, .7, .5, { id: 'bench' });
    }
    for (const [x, z] of [[-8.5, 4], [8.5, 4], [-10.5, -13], [10.5, -13]] as const) {
      b.cylinder(1.1, 1.1, .5, [x, .25, z], TRIM, { seg: 24 });b.cylinder(1, 1, .02, [x, .5, z], { color: '#6b5a44', rough: 1 }, { seg: 24, cast: false });
      tree(b, x, z, 4.6, Math.round(x * 3 + z));b.solid(x, z, 2.2, 2.2, .5, { id: 'planter' });
    }
    // Lemon trees in terracotta pots along the arcades.
    for (const [x, z] of [[-12.4, -2], [12.4, -9], [-12.4, -10], [-5, -15.6], [5, -15.6]] as const) {
      b.lathe([[0, 0], [.4, 0], [.5, .6], [.55, .64], [0, .64]], [x, 0, z], TERRACOTTA, 20);
      b.cylinder(.05, .06, .8, [x, 1, z], { surface: 'oak', color: '#6b4a32' }, { seg: 6 });b.sphere(.6, [x, 1.7, z], { surface: 'leaves', color: '#4f7a3a', rough: 1 }, { seg: 10 });
      for (let k = 0; k < 6; k++) b.sphere(.07, [x + Math.cos(k) * .5, 1.55 + (k % 3) * .2, z + Math.sin(k) * .5], { color: '#f2c94a', rough: .5 }, { seg: 6, cast: false });
      b.solid(x, z, 1.1, 1.1, 2.2, { id: 'lemon-tree' });
    }
  });
}

/** Café tables under and in front of the east arcade, a menu board by the door. */
function cafe(b: VenueBuilder) {
  b.section('cafe', 'static', () => {
    for (const z of [-11.5, -5.5, .5]) outdoorTable(b, 11.2, z, 2);
    for (const z of [-8.5, -2.5]) outdoorTable(b, 15.8, z, 2);
    b.box([.6, 1, .05], [13.3, .5, 3.4], { color: '#2b2622', rough: .6 }, { ry: -.3 });b.box([.06, 1.1, .5], [13.3, .55, 3.4], { surface: 'oak', color: '#6b4a32' }, { ry: -.3 });
    plant(b, 13.2, 8.2, 1.4, TERRACOTTA);plant(b, -13.2, 8.2, 1.4, TERRACOTTA);
  });
}

/** The low south wall with its open gate, and the lane beyond. */
function southWall(b: VenueBuilder) {
  b.section('south-wall', 'static', () => {
    for (const [x0, x1] of [[-17.4, -2], [2, 17.4]] as const) {
      b.box([x1 - x0, 1.2, .5], [(x0 + x1) / 2, .6, 10.25], PLASTER);b.box([x1 - x0 + .1, .12, .65], [(x0 + x1) / 2, 1.26, 10.25], TRIM);
      b.solid((x0 + x1) / 2, 10.25, x1 - x0, .5, 1.3, { id: 'south-wall', kind: 'wall' });
    }
    for (const x of [-2.2, 2.2]) { b.box([.5, 2.6, .6], [x, 1.3, 10.25], TRIM);b.sphere(.25, [x, 2.85, 10.25], TRIM, { seg: 12 });b.solid(x, 10.25, .5, .6, 2.6, { id: 'gate-pier', kind: 'wall' }); }
    for (const s of [-1, 1]) b.box([1.6, 1.8, .05], [s * 2.6 + s * -.2 - s * 1.4, .95, 10.6 + 1.2], IRON, { ry: s * 1.1 });
  });
}

/** Beyond the walls: olive groves, cypresses and hills in the evening light. */
function beyond(b: VenueBuilder) {
  b.section('beyond', 'static', () => {
    for (let i = 0; i < 26; i++) {
      const s = i % 2 ? 1 : -1, x = s * (6 + (i % 6) * 6), z = 16 + Math.floor(i / 6) * 7;
      tree(b, x, z, 3.6 + (i % 3) * .4, i + 20);
    }
    for (let i = 0; i < 12; i++) {
      const x = -40 + i * 7.5, z = i % 2 ? -32 : -28;
      b.cylinder(0, .9, 8 + (i % 3), [x, 4 + (i % 3) / 2, z], { color: '#3f5a36', rough: 1 }, { seg: 8 });
    }
    for (let i = 0; i < 7; i++) b.sphere(70 + (i % 3) * 20, [-220 + i * 75, -40, 170 + (i % 2) * 40], { color: '#9a9a6a', rough: 1 }, { scale: [1.6, .7, 1], seg: 16, cast: false });
  });
}

function sun(group: THREE.Group) {
  const disc = new THREE.Mesh(new THREE.SphereGeometry(16, 24, 12), new THREE.MeshBasicMaterial({ color: '#ffd9a0', fog: false }));
  disc.position.set(-260, 40, 380);disc.name = 'sun';group.add(disc);
}
