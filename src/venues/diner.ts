/**
 * The diner: a roadside diner late at night, built in code for Studio's `diner` set.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside walls x -8…8, z -5.6…5.6, 3.2 m to the ceiling):
 * - Back (z -5.6): the kitchen pass with its heat lamps and lit menu boards, the back counter with coffee machines,
 *   a milkshake mixer and a pie case, the kitchen door.
 * - The counter along z -3.8 (x -4.6…4) with nine stools in front of it (seats face the counter).
 * - West (x -8): three tan leather booths under the windows (tables at z -2.6, -0.2, 2.2), two seats a side.
 * - The floor: two tables for two at (0.6, 2.6) and (3.4, 2.6); open floor between the counter and the door.
 * - East (x 8): the jukebox, the door (z 3.4) and a gumball machine.
 * - Outside the windows: the car park under lamps, the road and the diner's sign on its pole.
 * Walls and the ceiling are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { GLASS } from './architecture';
import { car, chair, lampPost } from './furniture';
import { sign } from './harbour';

const ROOM = { minX: -8, maxX: 8, minZ: -5.6, maxZ: 5.6 }, H = 3.2;

const CHECK: Look = { surface: 'marble-check', color: '#ffffff', rough: .35 };
const VINYL: Look = { surface: 'leather', color: '#c4a27c', rough: .55 };
const CHROME: Look = { color: '#dfe3e6', rough: .12, metal: 1, env: 1.5 };
const FORMICA: Look = { color: '#e9e4d6', rough: .3 };
const TEAL: Look = { surface: 'tile-white', color: '#5fa7a3', rough: .3 };
const CREAM: Look = { surface: 'plaster', color: '#efe6d2', rough: .85 };
const STEEL: Look = { surface: 'brushed', color: '#b9bec1', rough: .35, metal: .85 };
const DARK: Look = { color: '#1f2124', rough: .5 };
const RED: Look = { color: '#c23a30', rough: .4 };
const BASE: Look = { color: '#8c6f55', rough: .6 };
const SAGE: Look = { color: '#93ab9a', rough: .45 };
const GLOW_WARM: Look = { color: '#fff1d6', emissive: '#ffe2b0', glow: 1.6 };

export function buildDiner(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('diner');
  floor(b);
  walls(b);
  ceiling(b);
  kitchenSide(b);
  counter(b);
  booths(b);
  tables(b);
  eastSide(b);
  outside(b);
  b.regions.push({ id: 'diner-floor', kind: 'court', bounds: [-4.6, -2.4, 6.4, 1.6], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: ROOM.minX + .3, maxX: ROOM.maxX - .3, minZ: ROOM.minZ + .3, maxZ: ROOM.maxZ - .3 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

function floor(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM;
  b.box([maxX - minX, .1, maxZ - minZ], [0, -.05, 0], CHECK, { cast: false });
  b.box([60, .04, 50], [0, -.09, 0], { surface: 'asphalt', color: '#3a3c40', rough: .9 }, { cast: false });
}

/** The walls: teal tile to the dado with a chrome strip, cream above; windows on the west and front, the door east. */
function walls(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM, w = maxX - minX, d = maxZ - minZ;
  const lower = (len: number, pos: number[], alongX: boolean) => { b.box(alongX ? [len, 1, .2] : [.2, 1, len], [pos[0], .5, pos[1]], TEAL);b.box(alongX ? [len, .05, .24] : [.24, .05, len], [pos[0], 1.02, pos[1]], CHROME, { cast: false }); };
  b.section('wall-back', 'wall', () => {
    b.box([w + .4, H, .2], [0, H / 2, minZ - .1], CREAM);
    b.solid(0, minZ - .1, w + .4, .2, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-west', 'wall', () => {
    const x = minX - .1;
    lower(d, [x, 0], false);b.box([.2, .45, d], [x, H - .225, 0], CREAM);
    b.box([.02, H - 1.5, d], [x, 1.05 + (H - 1.5) / 2, 0], GLASS, { cast: false });
    for (let z = minZ; z <= maxZ + .01; z += 2.4) b.box([.24, H - 1.5, .1], [x, 1.05 + (H - 1.5) / 2, Math.min(Math.max(z, minZ + .05), maxZ - .05)], CHROME);
    b.solid(x, 0, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-front', 'wall', () => {
    const z = maxZ + .1;
    lower(w, [0, z], true);b.box([w + .4, .45, .2], [0, H - .225, z], CREAM);
    b.box([w, H - 1.5, .02], [0, 1.05 + (H - 1.5) / 2, z], GLASS, { cast: false });
    for (let x = minX; x <= maxX + .01; x += 2.6) b.box([.1, H - 1.5, .24], [Math.min(Math.max(x, minX + .05), maxX - .05), 1.05 + (H - 1.5) / 2, z], CHROME);
    // The neon OPEN LATE in the window, facing in.
    b.panel(1.8, .32, [-3.6, 2.2, z - .04], sign('OPEN LATE', '#8f2b4b'), Math.PI);
    b.solid(0, z, w, .2, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-east', 'wall', () => {
    const x = maxX + .1;
    b.box([.2, H, 8.4], [x, H / 2, minZ + 4.2], CREAM);lower(8.4, [x - .02, minZ + 4.2], false);
    b.box([.2, H, 1.2], [x, H / 2, maxZ - .6], CREAM);b.box([.2, H - 2.3, 1.6], [x, 2.3 + (H - 2.3) / 2, 3.4], CREAM);
    // The door: a glass door in a chrome frame, its push bar and an OPEN sign.
    b.box([.04, 2.2, 1.4], [x - .02, 1.1, 3.4], GLASS, { cast: false });
    for (const dz of [-.72, .72]) b.box([.08, 2.3, .08], [x - .04, 1.15, 3.4 + dz], CHROME);b.box([.08, .08, 1.52], [x - .04, 2.3, 3.4], CHROME);
    b.box([.05, .05, .9], [x - .12, 1.05, 3.4], CHROME);
    b.solid(x, minZ + 4.2, .2, 8.4, H, { id: 'wall', kind: 'wall' });b.solid(x, maxZ - .6, .2, 1.2, H, { id: 'wall', kind: 'wall' });
  });
}

function ceiling(b: VenueBuilder) {
  b.section('ceiling', 'ceiling', () => {
    const c = b.box([16, .12, 11.2], [0, H + .06, 0], { surface: 'plaster', color: '#f2ede2', rough: .9 }, { cast: false });c.userData.ceiling = true;
    for (const [x, z] of [[-6.9, -2.6], [-6.9, -.2], [-6.9, 2.2], [-3.4, -3.8], [-.6, -3.8], [2.2, -3.8], [.6, 2.6], [3.4, 2.6], [5.4, -1]] as const) {
      const rod = b.box([.015, .55, .015], [x, H - .28, z], CHROME, { cast: false });rod.userData.ceiling = true;
      const g = b.sphere(.17, [x, H - .65, z], GLOW_WARM, { cast: false });g.userData.ceiling = true;
    }
    for (const z of [-4.9, 4.9]) { const s = b.box([15.6, .06, .06], [0, H - .03, z], SAGE, { cast: false });s.userData.ceiling = true; }
  });
}

/** The back: kitchen pass and heat lamps, menu boards, coffee, a mixer, the pie case, the kitchen door. */
function kitchenSide(b: VenueBuilder) {
  b.section('kitchen-side', 'static', () => {
    const z = ROOM.minZ;
    // Back counter along the wall.
    b.box([8.4, .9, .6], [-.3, .45, z + .3], STEEL);b.box([8.5, .05, .65], [-.3, .92, z + .32], FORMICA);
    b.solid(-.3, z + .3, 8.5, .65, .95, { id: 'back-counter' });
    // The pass: an opening onto the lit kitchen, its shelf, heat lamps and order tickets.
    b.box([2.6, 1, .02], [.6, 1.75, z + .01], { color: '#f4f1ea', emissive: '#fff4e0', glow: .7 }, { cast: false });
    b.box([2.8, .06, .4], [.6, 1.25, z + .2], STEEL);for (const dx of [-.8, 0, .8]) { b.cylinder(.12, .08, .16, [.6 + dx, 2.15, z + .2], { color: '#ff8a40', emissive: '#ff6a20', glow: .9 }, { seg: 12, cast: false });b.box([.3, .2, .02], [.6 + dx, 1.36, z + .3], { color: '#f6f2e4', rough: .9 }, { cast: false }); }
    b.box([2.8, .04, .06], [.6, 2.3, z + .05], CHROME);
    // Menu boards above the back counter.
    for (const [x, title] of [[-3.6, 'BREAKFAST ALL DAY'], [4.6, 'BURGERS  ·  SHAKES']] as const) {
      b.box([2.6, .9, .05], [x, 2.45, z + .03], DARK);b.panel(2.4, .26, [x, 2.75, z + .06], sign(title, '#1f2124'));
      for (let i = 0; i < 4; i++) b.box([1.6 - (i % 2) * .4, .04, .005], [x - .2, 2.52 - i * .13, z + .06], { color: '#e8e2d2', rough: .8 }, { cast: false });
    }
    // On the back counter: two coffee machines with jugs, a mixer, a pie case, cups.
    for (const x of [-3.9, -3.1]) { b.box([.5, .6, .4], [x, 1.25, z + .3], STEEL);b.box([.4, .06, .3], [x, 1.0, z + .38], DARK);b.cylinder(.08, .09, .2, [x, 1.05, z + .4], { color: '#3a2a1e', rough: .2, opacity: .85 }, { seg: 12 }); }
    b.box([.25, .45, .25], [-2.2, 1.17, z + .3], { color: '#6fb6c9', rough: .3 });b.cylinder(.06, .06, .2, [-2.2, 1.06, z + .42], CHROME, { seg: 10 });
    b.box([.9, .55, .5], [2.8, 1.22, z + .32], { ...GLASS, opacity: .35 });for (const y of [1.05, 1.32]) for (const dx of [-.22, .22]) b.cylinder(.16, .16, .08, [2.8 + dx, y, z + .32], { color: '#e0b46a', rough: .7 }, { seg: 16 });
    for (let i = 0; i < 5; i++) b.cylinder(.045, .04, .09, [-1.4 + i * .14, .99, z + .2], { color: '#f4f1ea', rough: .4 }, { seg: 10, cast: false });
    // The kitchen door with its porthole.
    b.box([1, 2.1, .06], [5.6, 1.05, z + .03], STEEL);b.cylinder(.16, .16, .07, [5.6, 1.55, z + .03], { color: '#f4f1ea', emissive: '#fff4e0', glow: .5 }, { rx: Math.PI / 2, seg: 18 });
    b.box([1.6, .3, .04], [-.3, 3.0, z + .03], SAGE);
  });
}

/** The counter: a chrome-trimmed bar with a pale top, nine stools before it, the register and a cake stand. */
function counter(b: VenueBuilder) {
  b.section('counter', 'static', () => {
    const z = -3.8, x0 = -4.6, x1 = 4, cx = (x0 + x1) / 2, w = x1 - x0;
    b.box([w, 1, .6], [cx, .5, z], SAGE);b.box([w + .02, .06, .62], [cx, .3, z], CHROME, { cast: false });b.box([w + .02, .04, .62], [cx, .85, z], CHROME, { cast: false });
    b.box([w + .1, .06, .8], [cx, 1.03, z + .05], FORMICA);b.box([w + .12, .04, .82], [cx, 1.0, z + .05], CHROME, { cast: false });
    b.box([w, .08, .08], [cx, .15, z + .36], CHROME);
    b.solid(cx, z, w + .1, .8, 1.06, { id: 'counter' });
    for (let i = 0; i < 9; i++) {
      const x = x0 + .45 + i * .95;
      b.cylinder(.2, .2, .03, [x, .015, z + .8], CHROME, { seg: 16 });b.cylinder(.04, .04, .66, [x, .35, z + .8], CHROME, { seg: 10 });
      b.cylinder(.2, .19, .09, [x, .72, z + .8], VINYL, { seg: 18 });b.cylinder(.205, .205, .02, [x, .67, z + .8], CHROME, { seg: 18, cast: false });
      b.seat(x, .76, z + .8, Math.PI);
    }
    // The register, napkin holders and sauces, a cake under a dome.
    b.box([.4, .25, .35], [3.4, 1.19, z], { color: '#3a3d42', rough: .4 });b.box([.3, .12, .04], [3.4, 1.35, z + .1], { color: '#6fd08a', emissive: '#4fb06a', glow: .5 }, { rx: -.4, cast: false });
    for (const x of [-3.3, -.5, 2.1]) { b.box([.12, .1, .08], [x, 1.11, z + .15], CHROME);b.cylinder(.025, .025, .14, [x + .14, 1.13, z + .15], RED, { seg: 8, cast: false });b.cylinder(.025, .025, .14, [x + .2, 1.13, z + .15], { color: '#e3b72f', rough: .4 }, { seg: 8, cast: false }); }
    b.cylinder(.17, .14, .02, [.9, 1.07, z], CHROME, { seg: 16 });b.cylinder(.13, .13, .12, [.9, 1.14, z], { color: '#e8c9a0', rough: .7 }, { seg: 16 });b.sphere(.17, [.9, 1.1, z], { ...GLASS, opacity: .25 }, { scale: [1, 1.2, 1], cast: false });
  });
}

/** Three booths under the west windows: a table on a chrome post between two high-backed red benches. */
function booths(b: VenueBuilder) {
  b.section('booths', 'static', () => {
    for (const z0 of [-2.6, -.2, 2.2]) {
      const x0 = -7.85, len = 1.75, cx = x0 + len / 2;
      b.box([len, .05, .8], [cx, .76, z0], FORMICA, { round: .01 });b.box([len, .04, .82], [cx, .735, z0], CHROME, { cast: false });
      b.cylinder(.05, .05, .72, [cx + .2, .37, z0], CHROME, { seg: 10 });b.cylinder(.22, .22, .02, [cx + .2, .01, z0], CHROME, { seg: 16 });
      b.solid(cx, z0, len, .82, .8, { id: 'booth-table' });
      for (const s of [-1, 1] as const) {
        const z = z0 + s * .78;
        b.box([len + .1, .42, .5], [cx, .21, z], BASE);b.box([len + .1, .12, .5], [cx, .47, z], VINYL, { round: .04 });
        b.box([len + .1, .75, .16], [cx, .9, z + s * .3], VINYL, { round: .05 });b.box([len + .12, .04, .2], [cx, 1.28, z + s * .3], CHROME, { cast: false });
        for (const x of [-7.4, -6.6]) b.seat(x, .53, z, s < 0 ? 0 : Math.PI);
        b.solid(cx, z + s * .08, len + .1, .66, 1.3, { id: 'booth' });
      }
      // On each table: napkins, salt and pepper, a sugar pourer, menus.
      b.box([.1, .1, .08], [-7.7, .83, z0], CHROME);b.cylinder(.025, .025, .09, [-7.7, .83, z0 + .12], { color: '#f4f1ea', rough: .4 }, { seg: 8, cast: false });b.cylinder(.025, .025, .09, [-7.7, .83, z0 - .12], DARK, { seg: 8, cast: false });
      b.box([.24, .01, .34], [-6.7, .79, z0 + .2], SAGE, { cast: false, ry: .2 });
    }
  });
}

/** Two tables for two in the middle of the floor. */
function tables(b: VenueBuilder) {
  b.section('tables', 'static', () => {
    for (const x of [.6, 3.4]) {
      const z = 2.6;
      b.cylinder(.4, .4, .04, [x, .76, z], FORMICA, { seg: 24 });b.cylinder(.41, .41, .03, [x, .735, z], CHROME, { seg: 24, cast: false });
      b.cylinder(.04, .04, .72, [x, .37, z], CHROME, { seg: 10 });b.cylinder(.24, .24, .02, [x, .01, z], CHROME, { seg: 16 });
      b.solid(x, z, .82, .82, .78, { id: 'table' });
      chair(b, x, z - .68, 0, '#c4a27c');chair(b, x, z + .68, Math.PI, '#c4a27c');
      b.cylinder(.11, .1, .02, [x - .1, .79, z - .15], { color: '#f4f1ea', rough: .4 }, { seg: 16, cast: false });b.cylinder(.04, .035, .09, [x + .15, .83, z + .1], { color: '#f4f1ea', rough: .4 }, { seg: 10, cast: false });
    }
  });
}

/** East: the jukebox, a gumball machine, a coat stand by the door, a photo wall. */
function eastSide(b: VenueBuilder) {
  b.section('east', 'static', () => {
    const x = ROOM.maxX;
    // The jukebox: an arched cabinet with a lit dome and bubble tubes.
    b.at(x - .4, 0, -1, -Math.PI / 2, () => {
      b.box([.9, 1.1, .6], [0, .55, 0], { color: '#7a3b2a', rough: .3, clear: true });
      const arch = new THREE.CylinderGeometry(.45, .45, .6, 24, 1, false, -Math.PI / 2, Math.PI);arch.rotateX(Math.PI / 2);arch.translate(0, 1.1, 0);b.mesh(arch, { color: '#7a3b2a', rough: .3, clear: true });
      const dome = new THREE.CylinderGeometry(.36, .36, .02, 24, 1, false, -Math.PI / 2, Math.PI);dome.rotateX(Math.PI / 2);dome.translate(0, 1.1, .31);b.mesh(dome, { color: '#ffd28a', emissive: '#ffb050', glow: 1.2 }, { cast: false });
      for (const dx of [-.38, .38]) b.box([.07, .9, .03], [dx, .65, .31], { color: '#ff7a5a', emissive: '#ff5a3a', glow: 1 }, { cast: false });
      b.box([.6, .3, .02], [0, .75, .31], { color: '#f4ecd8', emissive: '#e8dcc0', glow: .4 }, { cast: false });b.box([.7, .25, .02], [0, .25, .31], CHROME, { cast: false });
      b.solid(0, 0, .9, .6, 1.55, { id: 'jukebox' });
    });
    b.cylinder(.16, .16, .9, [x - .35, .45, .4], RED, { seg: 14 });b.sphere(.2, [x - .35, 1.1, .4], { ...GLASS, opacity: .4 }, { cast: false });
    for (let i = 0; i < 9; i++) b.sphere(.04, [x - .35 + (i % 3 - 1) * .08, 1.0 + Math.floor(i / 3) * .07, .4 + ((i * 7) % 3 - 1) * .07], { color: ['#e4572e', '#e3b72f', '#3d8bd0', '#4fb06a'][i % 4], rough: .3 }, { cast: false });
    b.solid(x - .35, .4, .4, .4, 1.3, { id: 'gumball' });
    b.cylinder(.025, .025, 1.8, [x - .35, .9, 4.8], CHROME, { seg: 8 });b.cylinder(.2, .2, .02, [x - .35, .01, 4.8], CHROME, { seg: 12 });
    b.box([.3, .6, .1], [x - .35, 1.4, 4.9], { color: '#5a3b2e', rough: .8 }, { cast: false, rz: .1 });
    // Framed photos on the east wall.
    for (const [z, y] of [[-4.2, 2.1], [-3.2, 2.3], [-2.2, 2.05]] as const) { b.box([.03, .5, .6], [x - .02, y, z], DARK);b.box([.01, .4, .5], [x - .04, y, z], { color: ['#c9b49a', '#9fb4c4', '#d8c0a0'][Math.round(z) % 3 === 0 ? 0 : 1], rough: .8 }, { cast: false }); }
  });
}

/** Outside at night: the car park under lamps, the diner's sign on its pole, the road beyond. */
function outside(b: VenueBuilder) {
  b.section('outside', 'static', () => {
    for (let z = -4; z <= 4; z += 2.8) b.box([.1, .005, 2.5], [-11.5, .01, z], { color: '#e8e6dc', rough: .8 }, { cast: false });
    car(b, -10.2, -2.6, Math.PI / 2, '#6b2f2a');car(b, -10.2, 3, Math.PI / 2, '#2f4a5f', 'suv');
    lampPost(b, -14, -6, 6);lampPost(b, -14, 6, 6);
    // The sign on its pole by the road: DINER in red neon over EAT.
    b.box([.25, 7, .25], [-15, 3.5, 9], { color: '#3a3d42', rough: .5, metal: .5 });
    b.box([3.6, 1.2, .3], [-15, 7.4, 9], { color: '#e9e4d6', rough: .5 });b.panel(3.3, 1, [-15, 7.4, 8.84], sign('DINER', '#b5302b'), Math.PI);
    b.box([3.6, .08, .32], [-15, 6.76, 9], { color: '#ff5a4a', emissive: '#ff3a2a', glow: 1.6 }, { cast: false });
    b.box([40, .02, 6], [-10, -.01, 13], { surface: 'asphalt', color: '#2f3134', rough: .8 }, { cast: false });
    for (let x = -28; x < 10; x += 5) b.box([2.2, .006, .12], [x, .012, 13], { color: '#d9d6c8', rough: .8 }, { cast: false });
    // Trees and low buildings dark against the night beyond.
    for (const [x, z] of [[-24, -10], [-28, 2], [-26, 18], [6, 20], [14, 18]] as const) { b.cylinder(.15, .2, 2.4, [x, 1.2, z], { color: '#3a2e26', rough: .9 });b.sphere(2, [x, 3.6, z], { surface: 'leaves', color: '#25331f', rough: 1 }, { cast: false }); }
    b.box([30, 5, 6], [-8, 2.5, 22], { color: '#2a2d33', rough: .9 }, { cast: false });
    for (let i = 0; i < 8; i++) b.box([1.2, .9, .02], [-20 + i * 3.4, 2.6, 18.98], { color: '#ffd9a0', emissive: '#ffcf80', glow: i % 3 ? .2 : .8 }, { cast: false });
  });
}
