/**
 * The subway platform, built in code for Studio's `subway`: an underground station late at night, a tiled vault over
 * a side platform and one track, tunnel mouths at both ends, signs, benches and strip lights.
 *
 * Plan (metres, Studio's frame; the track lies to -Z):
 * - The platform x -30…30, z -4…5, level with the ground (y 0); its edge at z -4 (the yellow line at z -3.45; no one
 *   can step off). The track bed is 1.1 m down at z -6.2; the far wall at z -9 carries the station name and posters.
 * - The back wall at z 5: benches against it (z 4.3) facing the track, the way out (a stair opening) at x 12…16,
 *   a route map, a vending machine. The vault rises to 6.1 m; strip lights run along it.
 * - The open platform x -5…5, z -3…3 is kept clear for the cast; people walk along z -1.6…0.
 * - Tunnel mouths at x ±30.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { neonSign } from './neon';

const BED = -1.1, TRACK = -6.2, X0 = -30, X1 = 30;
const TILE: Look = { surface: 'tile-white', color: '#e6e8e2', rough: .35 };
const TILE_BAND: Look = { surface: 'tile-white', color: '#2f6f78', rough: .35 };
const FLOOR: Look = { surface: 'paving', color: '#8f8d88', rough: .6, metal: .1 };
const EDGE: Look = { surface: 'concrete', color: '#cfcac0', rough: .7 };
const YELLOW: Look = { color: '#e3c14a', rough: .7 };
const BALLAST: Look = { surface: 'gravel', color: '#5e5a54', rough: 1 };
const RAIL: Look = { color: '#8f8f8d', rough: .35, metal: .8 };
const STEEL: Look = { color: '#3f4a52', rough: .45, metal: .6 };
const DARK: Look = { color: '#121417', rough: .9 };
const LIGHT: Look = { color: '#f4f8ff', emissive: '#eef4ff', glow: 1.6 };

export function buildSubway(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('subway');
  platform(b);track(b);walls(b);vault(b);furniture(b);
  b.regions.push(
    { id: 'platform', kind: 'court', bounds: [-5, -3, 5, 3], y: 0 },
    { id: 'platform-walk', kind: 'walkway', bounds: [-27, -1.6, 27, 0], y: 0 },
  );
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.performanceBounds = { minX: X0, maxX: X1, minZ: -9, maxZ: 5 };
  g.userData.roomBounds = { minX: X0 + .2, maxX: X1 - .2, minZ: -3.95, maxZ: 4.9 };
  g.userData.waterAreas = [];
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  for (const [x, c] of [[-14, '#e8f0ff'], [0, '#e8f0ff'], [14, '#e8f0ff']] as const) { const l = new THREE.PointLight(c, 18, 18, 2);l.position.set(x, 4, 0);g.add(l); }
  return b;
}

function platform(b: VenueBuilder) {
  b.section('platform', 'static', () => {
    b.box([X1 - X0, .05, 9], [0, -.025, .5], FLOOR, { cast: false });
    b.box([X1 - X0, .06, .5], [0, 0, -3.75], EDGE, { cast: false });
    b.box([X1 - X0, .012, .1], [0, .032, -3.45], YELLOW, { cast: false });b.box([X1 - X0, .01, .55], [0, .028, -3.05], { surface: 'concrete', color: '#cdbf86', rough: .9 }, { cast: false });
    const guard = b.box([X1 - X0, 1.1, .1], [0, .45, -4.05], { color: '#000000', opacity: 0, clear: true }, { cast: false, receive: false });
    guard.material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });guard.userData.keep = true;
  });
}

function track(b: VenueBuilder) {
  b.section('track', 'static', () => {
    b.box([X1 - X0, .1, 5], [0, BED - .05, -6.5], BALLAST, { cast: false });
    b.box([X1 - X0, -BED, .3], [0, BED / 2, -4.15], { surface: 'concrete', color: '#6b6862', rough: .9 }, { cast: false });
    for (let x = X0 + .3; x < X1; x += .65) b.box([.24, .14, 2.5], [x, BED + .07, TRACK], { surface: 'concrete', color: '#7a766f', rough: .9 }, { cast: false });
    for (const s of [-1, 1]) b.box([X1 - X0, .15, .07], [0, BED + .21, TRACK + s * .72], RAIL, { cast: false });
    // The third rail under its cover, on the far side.
    b.box([X1 - X0, .12, .3], [0, BED + .2, TRACK - 1.6], { color: '#c9b46a', rough: .6 }, { cast: false });
  });
}

/** Tiled walls: the far wall over the track with the station name and posters, the back wall with the way out. */
function walls(b: VenueBuilder) {
  b.section('far-wall', 'static', () => {
    b.box([X1 - X0, 6.4, .3], [0, BED + 3.2, -9.15], TILE);
    for (const y of [1.2, 2.6]) b.box([X1 - X0, .28, .02], [0, y, -8.99], TILE_BAND, { cast: false });
    for (const x of [-18, 0, 18]) { b.box([5.2, .7, .06], [x, 2.05, -8.96], { color: '#1f2a30' });b.panel(5, .6, [x, 2.05, -8.92], neonSign('MARKET HILL', '#4fd8ff')); }
    for (const [x, c] of [[-9, '#e2a33b'], [9, '#8f6fb8'], [-27, '#5aa06a'], [27, '#3f8fb0']] as const) {
      b.box([3.2, 2, .06], [x, 1.5, -8.96], { color: '#e9e4d8', rough: .4 });b.box([2.9, 1.7, .02], [x, 1.5, -8.92], { color: c, emissive: c, glow: .25 }, { cast: false });
      b.box([1.6, .2, .02], [x - .4, 2, -8.9], { color: '#f6f2e8' }, { cast: false });b.box([2, .12, .02], [x, 1.1, -8.9], { color: '#f6f2e8' }, { cast: false });
    }
    // Tunnel mouths at both ends.
    for (const s of [-1, 1]) { b.box([.3, 6.4, 5.4], [s * X1, BED + 3.2, -6.5], TILE);b.box([.1, 4, 4.2], [s * (X1 - .1), BED + 2, -6.5], DARK, { cast: false }); }
    for (const s of [-1, 1]) b.box([.3, 6.4, 9.4], [s * (X1 + .15), 2.6, .5], TILE);
  });
  b.section('back-wall', 'wall', () => {
    const z = 5;
    b.box([X1 - X0, 5.4, .3], [0, 2.7, z + .15], TILE);
    for (const y of [1.2, 2.6]) b.box([X1 - X0, .28, .02], [0, y, z - .01], TILE_BAND, { cast: false });
    // The way out: an opening with stairs rising out of sight, a lit sign above.
    b.box([4, 3, .32], [14, 1.5, z + .15], DARK, { cast: false });
    for (let k = 0; k < 8; k++) b.box([3.8, .18, .32], [14, .09 + k * .18, z + .3 + k * .3], { surface: 'concrete', color: '#7d7a74' }, { cast: false });
    b.box([3, .5, .08], [14, 3.4, z - .05], { color: '#1f2a30' });b.panel(2.8, .42, [14, 3.4, z - .1], neonSign('WAY OUT  →', '#6dffb0'), Math.PI);
    // The route map.
    b.box([3.6, 1.6, .06], [-6, 1.8, z - .03], { color: '#f4f1ea', rough: .4 });
    for (const [y, c] of [[2.3, '#2f6f78'], [1.9, '#e2a33b'], [1.5, '#8f6fb8']] as const) { b.box([3.2, .05, .02], [-6, y, z - .07], { color: c }, { cast: false });for (let k = 0; k < 7; k++) b.cylinder(.05, .05, .02, [-7.5 + k * .5, y, z - .08], { color: '#f4f1ea' }, { rx: Math.PI / 2, seg: 10, cast: false }); }
    b.solid(0, z + .15, X1 - X0, .3, 5.4, { id: 'back-wall', kind: 'wall' });
  });
}

/** The vault over platform and track, with strip lights along it. */
function vault(b: VenueBuilder) {
  b.section('vault', 'ceiling', () => {
    const r = 9, cz = -2, g = new THREE.CylinderGeometry(r, r, X1 - X0, 32, 1, true, 0, Math.PI);
    g.rotateZ(Math.PI / 2);g.scale(1, .55, 1);g.translate(0, 1.2, cz);
    const m = b.mesh(g, { ...TILE, side: 'double', color: '#d9dcd6' }, { cast: false });m.userData.ceiling = true;
    for (const z of [-5.5, -1, 3]) { const l = b.box([X1 - X0 - 2, .06, .18], [0, 1.2 + .55 * Math.sqrt(r * r - (z - cz) ** 2) - .12, z], LIGHT, { cast: false });l.userData.ceiling = true; }
  });
}

function furniture(b: VenueBuilder) {
  b.section('furniture', 'static', () => {
    // Benches against the back wall, facing the track.
    for (const x of [-22, -14, -2.5, 4.5, 22]) {
      b.box([2.2, .06, .5], [x, .46, 4.3], { surface: 'brushed', color: '#9aa2a6', rough: .4, metal: .7 });b.box([2.2, .5, .05], [x, .78, 4.58], { surface: 'brushed', color: '#9aa2a6', rough: .4, metal: .7 });
      for (const dx of [-.9, .9]) b.box([.06, .46, .45], [x + dx, .23, 4.3], STEEL);
      for (const dx of [-.6, 0, .6]) b.seat(x + dx, .49, 4.22, Math.PI);
      b.solid(x, 4.3, 2.2, .6, .9, { id: 'bench' });
    }
    // The departure indicator hanging over the platform, a clock beside it.
    b.box([.05, 1, .05], [-6, 4.1, 0], STEEL);b.box([3, .5, .2], [-6, 3.4, 0], { color: '#14171a' });
    for (const s of [-1, 1]) b.panel(2.8, .36, [-6, 3.4, s * .11], neonSign('2 MIN  ·  NORTHGATE', '#ffb347'), s < 0 ? Math.PI : 0);
    b.box([.05, 1, .05], [6, 4.1, 0], STEEL);b.cylinder(.35, .35, .1, [6, 3.35, 0], STEEL, { rx: Math.PI / 2, seg: 28 });
    for (const s of [-1, 1]) b.cylinder(.3, .3, .01, [6, 3.35, s * .055], { color: '#f6f3ea', emissive: '#f6f3ea', glow: .2 }, { rx: Math.PI / 2, seg: 28, cast: false });
    // A vending machine and bins.
    b.box([.95, 1.9, .8], [9, .95, 4.45], { color: '#d9dde0', rough: .4 }, { round: .03 });b.box([.75, 1.2, .02], [9, 1.15, 4.04], { color: '#20262c', emissive: '#ff5fb4', glow: .7 }, { cast: false });b.solid(9, 4.45, .95, .8, 1.9, { id: 'vending' });
    for (const x of [-10, 18]) { b.cylinder(.24, .22, .85, [x, .43, 4.5], STEEL, { seg: 12 });b.solid(x, 4.5, .5, .5, .85, { id: 'bin' }); }
  });
}
