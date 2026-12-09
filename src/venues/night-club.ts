/**
 * The night club: a club in full swing late at night, built in code for Studio's `night-club` set.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside walls x -9…9, z -7…7, 5 m to the ceiling):
 * - Back (z -7): the DJ stage (z -7…-4.6, .6 m up) with the booth, decks and mixer, a video wall behind and
 *   speaker stacks either side.
 * - The dance floor of lit tiles in the middle, x -3.15…3.15, z -2.7…2.7, under a lighting truss with moving
 *   heads and a mirror ball.
 * - East (x 9): the bar along x 7.2 (z -4.5…3) with its backlit shelves, stools in front facing the bar.
 * - West (x -9): the raised VIP area (x -9…-6.2, z -5.4…3.4) behind a rail, with two booths and low tables.
 * - Front (z 7): the entrance and the cloakroom hatch.
 * Walls and the ceiling are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { CHROME } from './architecture';
import { sign } from './harbour';

const ROOM = { minX: -9, maxX: 9, minZ: -7, maxZ: 7 }, H = 5;

const FLOOR: Look = { surface: 'concrete', color: '#2a2b30', rough: .35 };
const WALL: Look = { color: '#1a1b21', rough: .9 };
const SLAT: Look = { surface: 'walnut', color: '#3a2f2a', rough: .6 };
const BLACK: Look = { color: '#111215', rough: .45 };
const SATIN: Look = { color: '#1c1d22', rough: .25, metal: .4 };
const TRUSS: Look = { color: '#b8bcc2', rough: .35, metal: .9 };
const VELVET: Look = { surface: 'velvet', color: '#4a3d63', rough: .85 };
const TOP: Look = { surface: 'marble-black', color: '#2a2a2e', rough: .15 };
const VIOLET = '#8a6ad8', TEAL = '#3fb4c4', BLUE = '#4a6ee0', ORCHID = '#c062b4';
const neon = (c: string, glow = 2.2): Look => ({ color: c, emissive: c, glow });

export function buildNightClub(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('night-club');
  floor(b);
  walls(b);
  ceiling(b);
  stage(b);
  danceFloor(b);
  bar(b);
  vip(b);
  b.regions.push({ id: 'dance-floor', kind: 'court', bounds: [-3.1, -2.6, 3.1, 2.6], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

function floor(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM;
  b.box([maxX - minX, .1, maxZ - minZ], [0, -.05, 0], FLOOR, { cast: false });
}

/** Dark walls with timber acoustic slats, neon lines running along them. */
function walls(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM, w = maxX - minX, d = maxZ - minZ;
  b.section('wall-back', 'wall', () => {
    b.box([w + .4, H, .2], [0, H / 2, minZ - .1], WALL);
    b.solid(0, minZ - .1, w + .4, .2, H, { id: 'wall', kind: 'wall' });
  });
  for (const side of [-1, 1]) {
    b.section(side < 0 ? 'wall-west' : 'wall-east', 'wall', () => {
      const x = side * (maxX + .1);
      b.box([.2, H, d], [x, H / 2, 0], WALL);
      for (let z = minZ + .3; z < maxZ - .2; z += .3) b.box([.06, 3.4, .14], [x - side * .13, 2.1, z], SLAT, { cast: false });
      b.box([.05, .05, d], [x - side * .18, 3.95, 0], neon(side < 0 ? ORCHID : TEAL), { cast: false });
      b.box([.05, .05, d], [x - side * .18, .35, 0], neon(side < 0 ? VIOLET : BLUE, 1.6), { cast: false });
      b.solid(x, 0, .2, d, H, { id: 'wall', kind: 'wall' });
    });
  }
  b.section('wall-front', 'wall', () => {
    const z = maxZ + .1;
    b.box([w - 2.4, H, .2], [-1.2, H / 2, z], WALL);b.box([2.4, H - 2.6, .2], [maxX - 1.2 + .2, 2.6 + (H - 2.6) / 2, z], WALL);
    // The entrance: padded double doors with an EXIT sign over them.
    for (const s of [-1, 1]) b.box([.95, 2.5, .08], [maxX - 1.2 + s * .48, 1.25, z - .06], { surface: 'leather', color: '#26242a', rough: .5 });
    b.panel(.9, .2, [maxX - 1.2, 2.8, z - .12], sign('EXIT', '#1f6b45'), Math.PI);
    // The cloakroom hatch.
    b.box([2, .08, .5], [-4, 1.05, z - .3], SATIN);b.box([2, 1.2, .02], [-4, 1.7, z - .11], { color: '#d9b98a', emissive: '#c79a60', glow: .5 }, { cast: false });
    b.panel(1.4, .24, [-4, 2.55, z - .12], sign('CLOAKROOM', '#1a1b21'), Math.PI);
    b.solid(-1.2, z, w - 2.4, .2, H, { id: 'wall', kind: 'wall' });b.solid(maxX - 1.2, z, 2.4, .2, H, { id: 'door', kind: 'wall' });
  });
}

/** The black ceiling, the lighting truss over the floor with moving heads and beams, the mirror ball. */
function ceiling(b: VenueBuilder) {
  b.section('ceiling', 'ceiling', () => {
    const c = b.box([18.4, .12, 14.4], [0, H + .06, 0], BLACK, { cast: false });c.userData.ceiling = true;
  });
  b.section('rig', 'static', () => {
    const y = 4.2, x0 = -4, x1 = 4, z0 = -3.6, z1 = 3.6;
    // Box truss: four tubes on each side, braced by diagonals.
    const side = (alongX: boolean, at: number, from: number, to: number) => {
      const len = to - from, mid = (from + to) / 2;
      for (const oy of [.15, -.15]) for (const os of [.15, -.15]) b.box(alongX ? [len, .05, .05] : [.05, .05, len], alongX ? [mid, y + oy, at + os] : [at + os, y + oy, mid], TRUSS, { cast: false });
      const n = Math.round(len / .5);
      for (let i = 0; i < n; i++) {
        const u = from + (i + .5) * len / n;
        for (const os of [.15, -.15]) b.box([.02, .42, .02], alongX ? [u, y, at + os] : [at + os, y, u], TRUSS, { cast: false, ...(alongX ? { rz: i % 2 ? .62 : -.62 } : { rx: i % 2 ? .62 : -.62 }) });
      }
    };
    side(true, z0, x0, x1);side(true, z1, x0, x1);side(false, x0, z0, z1);side(false, x1, z0, z1);
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) b.cylinder(.015, .015, H - y, [x, y + (H - y) / 2, z], TRUSS, { seg: 4, cast: false });
    // Moving heads under the truss, each throwing a soft beam to the floor.
    const heads: [number, number, string, number, number][] = [
      [-4, -1.8, VIOLET, .35, .3], [-4, 1.8, TEAL, .3, -.25], [4, -1.8, BLUE, -.35, .25], [4, 1.8, ORCHID, -.3, -.3],
      [-2, -3.6, TEAL, .15, .35], [2, -3.6, VIOLET, -.15, .35], [-2, 3.6, BLUE, .2, -.35], [2, 3.6, TEAL, -.2, -.35],
    ];
    for (const [x, z, c, tx, tz] of heads) {
      b.box([.32, .06, .14], [x, y - .25, z], BLACK, { cast: false });
      for (const s of [-1, 1]) b.box([.04, .26, .1], [x + s * .15, y - .4, z], BLACK, { cast: false });
      const tilt = new THREE.Euler(tz, 0, -tx), down = new THREE.Vector3(0, -1, 0).applyEuler(tilt), cy = y - .5;
      b.cylinder(.11, .13, .3, [x, cy, z], BLACK, { seg: 14, cast: false, rx: tz, rz: -tx });
      b.cylinder(.09, .09, .02, [x + down.x * .16, cy + down.y * .16, z + down.z * .16], neon(c, 3), { seg: 14, cast: false, rx: tz, rz: -tx });
      // The beam: a long faint cone from the lens toward the floor.
      const len = 3.4, geom = new THREE.CylinderGeometry(.06, .7, len, 20, 1, true);
      geom.translate(0, -len / 2, 0);geom.applyQuaternion(new THREE.Quaternion().setFromEuler(tilt));geom.translate(x + down.x * .17, cy + down.y * .17, z + down.z * .17);
      b.mesh(geom, { color: c, emissive: c, glow: 1.2, opacity: .1, side: 'double' }, { cast: false, receive: false });
    }
    // The mirror ball.
    b.cylinder(.008, .008, H - 3.6 - .35, [0, (H + 3.95) / 2, 0], TRUSS, { seg: 4, cast: false });
    b.sphere(.35, [0, 3.6, 0], { color: '#d9dde2', rough: .12, metal: 1, flat: true, env: 2 }, { seg: 14, cast: false });
  });
}

/** The DJ stage: a riser with a lit edge, the booth with two decks and a mixer, the video wall, speaker stacks. */
function stage(b: VenueBuilder) {
  b.section('stage', 'static', () => {
    const z0 = ROOM.minZ, z1 = -4.6, zc = (z0 + z1) / 2, h = .6;
    b.box([8, h, z1 - z0], [0, h / 2, zc], SATIN);
    b.box([8, .04, .04], [0, h - .02, z1 + .02], neon(VIOLET, 2.5), { cast: false });
    b.box([8, .04, .04], [0, .06, z1 + .02], neon(TEAL, 1.6), { cast: false });
    // Steps up at the front corner.
    for (let i = 1; i <= 3; i++) b.box([1, h - i * .15, .3], [-3.3, (h - i * .15) / 2, z1 + .15 + (i - 1) * .3], SATIN);
    b.solid(0, zc, 8, z1 - z0, h, { id: 'stage' });
    // The booth: a desk faced with a lit panel, the decks and mixer on top.
    const dz = -5.5, top = h + 1.05;
    b.box([3, 1.05, .8], [0, h + .525, dz], BLACK);
    b.box([2.9, .8, .02], [0, h + .5, dz + .41], { color: '#2b2350', emissive: VIOLET, glow: .6 }, { cast: false });
    for (let i = 0; i < 12; i++) b.box([.04, .7, .02], [-1.32 + i * .24, h + .5, dz + .42], neon(i % 2 ? TEAL : ORCHID, 1.6), { cast: false });
    b.box([3.1, .05, .9], [0, top + .025, dz], SATIN);
    for (const s of [-1, 1]) {
      b.box([.36, .1, .45], [s * .62, top + .1, dz - .05], { color: '#2a2c31', rough: .3 });
      b.cylinder(.13, .13, .03, [s * .62, top + .165, dz - .02], { color: '#3a3d44', rough: .2, metal: .6 }, { seg: 24, cast: false });
      b.cylinder(.03, .03, .032, [s * .62, top + .17, dz - .02], neon(TEAL, 1.5), { seg: 12, cast: false });
      b.box([.24, .01, .07], [s * .62, top + .155, dz - .23], neon(BLUE, 1.2), { cast: false });
    }
    b.box([.42, .09, .42], [0, top + .095, dz - .05], { color: '#25272c', rough: .3 });
    for (let i = 0; i < 4; i++) b.box([.015, .01, .24], [-.12 + i * .08, top + .145, dz - .05], neon(i % 2 ? ORCHID : TEAL, 1.4), { cast: false });
    // A laptop on its stand at the end of the desk, its screen toward the DJ.
    b.box([.05, .22, .05], [1.15, top + .16, dz - .05], SATIN);b.box([.34, .015, .24], [1.15, top + .28, dz - .1], { color: '#b9bec4', rough: .3, metal: .8 }, { rx: .3 });
    b.box([.34, .22, .012], [1.15, top + .4, dz + .05], { color: '#b9bec4', rough: .3, metal: .8 }, { rx: -.2 });
    b.box([.31, .19, .004], [1.15, top + .4, dz + .042], { color: '#1a2a40', emissive: '#4a6ee0', glow: .5 }, { rx: -.2, cast: false });
    b.solid(0, dz, 3.1, .9, top + .05, { id: 'booth', kind: 'wall' });
    // The video wall behind the stage: soft bands of colour.
    b.panel(8, 3, [0, 2.8, ROOM.minZ + .02], videoWall());
    b.box([8.2, .1, .08], [0, 1.25, ROOM.minZ + .05], BLACK);b.box([8.2, .1, .08], [0, 4.35, ROOM.minZ + .05], BLACK);
    // The speaker stacks: subs below, tops above, either side of the stage.
    for (const s of [-1, 1]) {
      const x = s * 5.5, z = -5.6;
      for (const [y, hh] of [[0, 1.1], [1.1, .9], [2, .9]] as const) {
        b.box([1.1, hh - .04, .8], [x, y + hh / 2, z], BLACK, { round: .02 });
        const cone = hh > 1 ? [[0, .45, .4]] : [[-.25, .42, .17], [.25, .42, .17]];
        for (const [cx, cy, r] of cone) b.cylinder(r, r * .8, .05, [x + cx, y + cy, z + .41], { color: '#202226', rough: .7 }, { rx: Math.PI / 2, seg: 20, cast: false });
        if (hh < 1) b.box([.5, .12, .02], [x, y + .75, z + .41], { color: '#2a2c31', rough: .4 }, { cast: false });
      }
      b.solid(x, z, 1.1, .8, 2.9, { id: 'speaker', kind: 'wall' });
    }
  });
}

function videoWall() {
  if (typeof document === 'undefined') return new THREE.MeshBasicMaterial({ color: '#3a2f6a' });
  const c = document.createElement('canvas');c.width = 512;c.height = 192;const g = c.getContext('2d')!;
  const grad = g.createLinearGradient?.(0, 0, 512, 192);
  if (grad) for (const [t, c] of [[0, '#2a1f5c'], [.45, '#6a3f9c'], [.7, '#2f7d9a'], [1, '#1d2a5c']] as const) grad.addColorStop(t, c);
  g.fillStyle = grad ?? '#4a3a8c';g.fillRect(0, 0, 512, 192);
  for (let i = 0; i < 9; i++) { g.strokeStyle = `rgba(220,230,255,${.08 + (i % 3) * .05})`;g.lineWidth = 6 + i * 2;g.beginPath();g.ellipse(256, 210, 60 + i * 34, 40 + i * 22, 0, Math.PI, 0);g.stroke(); }
  // The LED grid.
  g.fillStyle = 'rgba(0,0,0,.25)';for (let x = 0; x < 512; x += 8) g.fillRect(x, 0, 1, 192);for (let y = 0; y < 192; y += 8) g.fillRect(0, y, 512, 1);
  const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: '#c8c8c8' });
}

/** The dance floor: lit tiles in a soft pattern, a chrome edge. */
function danceFloor(b: VenueBuilder) {
  b.section('dance-floor', 'static', () => {
    const n = 7, m = 6, s = .9, x0 = -n * s / 2, z0 = -m * s / 2;
    const palette = ['#5a46a8', '#2f8c9a', '#3a56b0', '#8a4a92', '#2a2b48'];
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const k = (i * 3 + j * 2 + ((i + j) % 2) * 2) % palette.length, c = palette[k];
      b.box([s - .04, .06, s - .04], [x0 + (i + .5) * s, .03, z0 + (j + .5) * s], { color: c, emissive: c, glow: k === 4 ? .3 : .9, rough: .2 }, { cast: false });
    }
    b.box([n * s + .1, .04, m * s + .1], [0, .01, 0], BLACK, { cast: false });
    for (const sz of [-1, 1]) b.box([n * s + .12, .07, .05], [0, .035, sz * (m * s / 2 + .03)], CHROME, { cast: false });
    for (const sx of [-1, 1]) b.box([.05, .07, m * s + .12], [sx * (n * s / 2 + .03), .035, 0], CHROME, { cast: false });
  });
}

/** The bar along the east wall: a lit counter, the back bar with its glowing shelves, stools before it. */
function bar(b: VenueBuilder) {
  b.section('bar', 'static', () => {
    const x = 7.2, z0 = -4.5, z1 = 3, zc = (z0 + z1) / 2, len = z1 - z0;
    b.box([.7, 1.05, len], [x, .525, zc], BLACK);
    b.box([.02, .9, len - .1], [x - .36, .52, zc], { color: '#1d2f3a', emissive: TEAL, glow: .35 }, { cast: false });
    for (let z = z0 + .3; z < z1 - .1; z += .3) b.box([.03, .9, .03], [x - .37, .52, z], { color: '#14161a', rough: .5 }, { cast: false });
    b.box([.85, .06, len + .1], [x - .05, 1.08, zc], TOP);
    b.box([.04, .04, len], [x - .48, 1.03, zc], neon(TEAL, 2), { cast: false });
    b.box([.06, .06, len], [x - .55, .2, zc], CHROME, { cast: false });
    b.solid(x - .05, zc, .85, len + .1, 1.1, { id: 'bar' });
    // Glasses and a few bottles on the counter.
    for (const z of [-3.6, -1.2, 1.4]) { b.cylinder(.035, .03, .12, [x - .15, 1.17, z], { color: '#e4eef0', rough: .05, opacity: .4, clear: true }, { seg: 10, cast: false });b.cylinder(.035, .03, .12, [x - .15, 1.17, z + .14], { color: '#e4eef0', rough: .05, opacity: .4, clear: true }, { seg: 10, cast: false }); }
    // The back bar: glowing shelves of bottles under a mirror.
    const bx = ROOM.maxX - .3;
    b.box([.6, .95, len], [bx, .475, zc], SATIN);b.box([.62, .04, len], [bx, .97, zc], TOP);
    b.box([.02, 2, len], [ROOM.maxX - .02, 2.1, zc], { color: '#f2d29a', emissive: '#d9a860', glow: .55 }, { cast: false });
    const colours = ['#3e5a36', '#6b4a2a', '#d9cfb8', '#2f4a5c', '#8a6a3a', '#5a2f3a'];
    for (const y of [1.35, 1.95, 2.55]) {
      b.box([.32, .03, len], [ROOM.maxX - .18, y - .02, zc], { color: '#cfd6dc', rough: .05, opacity: .5, clear: true }, { cast: false });
      for (let z = z0 + .15; z < z1 - .1; z += .19) {
        const k = Math.floor((z * 7 + y * 11) * 10) % colours.length, h = .26 + (k % 3) * .04;
        b.cylinder(.04, .04, h, [ROOM.maxX - .18, y + h / 2, z], { color: colours[(k + colours.length) % colours.length], rough: .15, clear: true }, { seg: 8, cast: false });
        b.cylinder(.012, .02, .08, [ROOM.maxX - .18, y + h + .04, z], { color: '#2a2a2a', rough: .3 }, { seg: 6, cast: false });
      }
    }
    b.solid(bx, zc, .62, len, 1, { id: 'back-bar' });
    b.panel(2.6, .4, [ROOM.maxX - .05, 3.5, zc], sign('AFTER HOURS', '#1a1b21'), -Math.PI / 2);
    // Stools in front of the bar, facing it.
    for (let z = z0 + .4; z < z1 - .2; z += .85) {
      const sx = x - 1.05;
      b.cylinder(.2, .22, .03, [sx, .015, z], CHROME, { seg: 16 });b.cylinder(.035, .035, .72, [sx, .38, z], CHROME, { seg: 8 });
      b.cylinder(.19, .18, .08, [sx, .76, z], { surface: 'leather', color: '#2a2630', rough: .5 }, { seg: 18 });
      b.cylinder(.16, .16, .02, [sx, .3, z], CHROME, { seg: 16, cast: false, open: true });
      b.seat(sx, .8, z, Math.PI / 2);
    }
  });
}

/** The VIP area: a raised deck behind a chrome rail with two booths, low tables and ice buckets. */
function vip(b: VenueBuilder) {
  b.section('vip', 'static', () => {
    const x0 = ROOM.minX, x1 = -6.2, z0 = -5.4, z1 = 3.4, h = .3, xc = (x0 + x1) / 2;
    b.box([x1 - x0, h, z1 - z0], [xc, h / 2, (z0 + z1) / 2], { surface: 'carpet-blue', color: '#3a3550', rough: .95 });
    b.box([.05, .04, z1 - z0], [x1, .05, (z0 + z1) / 2], neon(ORCHID, 2), { cast: false });
    // Two steps up at the gap in the rail.
    b.box([.4, .15, 1.2], [x1 + .2, .075, -1], SATIN);
    // The rail with a gap at z -1.6…-.4.
    for (const [a, c] of [[z0, -1.6], [-.4, z1]] as const) {
      b.box([.05, .05, c - a], [x1 + .05, h + .95, (a + c) / 2], CHROME, { cast: false });
      for (let z = a; z <= c + .01; z += (c - a) / Math.max(1, Math.round((c - a) / 1.1))) b.cylinder(.025, .025, .95, [x1 + .05, h + .475, z], CHROME, { seg: 8, cast: false });
      b.solid(x1 + .05, (a + c) / 2, .1, c - a, 1.25, { id: 'rail', kind: 'wall' });
    }
    b.solid(xc, (z0 + z1) / 2, x1 - x0, z1 - z0, h, { id: 'vip-deck' });
    for (const zc of [-3.3, 1.5]) {
      const bx = x0 + .5, len = 2.6;
      // The booth: a high padded back on the wall, its seat, and short returns at either end.
      b.box([.65, .45, len], [bx + .1, h + .225, zc], SATIN);
      b.box([.65, .14, len], [bx + .12, h + .52, zc], VELVET, { round: .05 });
      b.box([.22, 1.2, len], [bx - .2, h + .6, zc], VELVET, { round: .06 });
      for (let k = 0; k < 4; k++) b.box([.02, .9, .02], [bx - .08, h + .75, zc - len / 2 + .3 + k * (len - .6) / 3], { color: '#2e2640', rough: .8 }, { cast: false });
      for (const s of [-1, 1]) {
        b.box([1.2, .45, .6], [bx + .6, h + .225, zc + s * (len / 2 + .3)], SATIN);b.box([1.2, .14, .6], [bx + .62, h + .52, zc + s * (len / 2 + .3)], VELVET, { round: .05 });
        b.box([1.2, .7, .2], [bx + .6, h + .8, zc + s * (len / 2 + .5)], VELVET, { round: .06 });
        b.seat(bx + .9, h + .6, zc + s * (len / 2 + .3), s < 0 ? 0 : Math.PI);
        b.solid(bx + .6, zc + s * (len / 2 + .4), 1.2, .8, .9, { id: 'booth' });
      }
      for (const dz of [-.65, .65]) b.seat(bx + .15, h + .6, zc + dz, Math.PI / 2);
      b.solid(bx, zc, .9, len, 1.4, { id: 'booth' });
      b.box([1.2, .9, .03], [x0 + .04, h + 2.2, zc], neon(zc < 0 ? VIOLET : TEAL, .4), { cast: false });
      // The low table with an ice bucket and glasses.
      const tx = bx + 1.25;
      b.cylinder(.45, .45, .05, [tx, h + .45, zc], TOP, { seg: 28 });b.cylinder(.12, .2, .42, [tx, h + .21, zc], SATIN, { seg: 16 });
      b.solid(tx, zc, .9, .9, .5, { id: 'table' });
      b.cylinder(.11, .09, .2, [tx, h + .57, zc], { color: '#cdd2d8', rough: .15, metal: 1 }, { seg: 16, cast: false });
      b.cylinder(.04, .04, .3, [tx + .02, h + .72, zc + .02], { color: '#2f4a3c', rough: .15, clear: true }, { seg: 10, cast: false });
      for (const a of [0, 2, 4]) b.cylinder(.035, .03, .12, [tx + Math.cos(a) * .28, h + .53, zc + Math.sin(a) * .28], { color: '#e4eef0', rough: .05, opacity: .4, clear: true }, { seg: 10, cast: false });
    }
  });
}
