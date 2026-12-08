/**
 * The prison cell: a two-person cell on a cell block, by day, built in code for Studio's `prison-cell` set.
 *
 * Plan (metres, Studio's frame; the floor is at y 0; the cell x -2.6…2.6, z -3.4…2, 2.8 m high; the landing outside
 * it z 2…4.6):
 * - West (x -2.6): the steel bunk beds along the wall (z -2.9…-.9); sit on the lower bunk facing +X.
 * - Back (z -3.4): a narrow barred window high up, the steel toilet and basin in the corner (x 2, z -3).
 * - East (x 2.6): the fixed desk and shelf with a stool, sitting facing +X; photographs and letters on the wall.
 * - Front (z 2): the bars with the sliding door (x .5…1.6) onto the landing; across the landing, the railing over
 *   the drop and the cell block beyond.
 * - The floor x -1.6…1.6, z -.8…1.6 is open.
 * Walls and the bars are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { sign } from './harbour';

const CELL = { minX: -2.6, maxX: 2.6, minZ: -3.4, maxZ: 2 }, H = 2.8;

const FLOOR: Look = { surface: 'concrete', color: '#8f938c', rough: .6 };
const WALL: Look = { surface: 'concrete', color: '#c9cbbf', rough: .85 };
const LOWER: Look = { color: '#7d8f86', rough: .6 };
const STEEL: Look = { surface: 'brushed', color: '#a4aaac', rough: .35, metal: .8 };
const BAR: Look = { color: '#5c666b', rough: .4, metal: .7 };
const DARK: Look = { color: '#2b2f31', rough: .5 };
const MATTRESS: Look = { color: '#5f7480', rough: .85 };
const BLANKET: Look = { surface: 'linen', color: '#8a8f7a', rough: .95 };

export function buildPrisonCell(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('prison-cell');
  floor(b);
  walls(b);
  ceiling(b);
  bunks(b);
  fixtures(b);
  landing(b);
  b.regions.push({ id: 'cell-floor', kind: 'court', bounds: [-1.6, -.8, 1.6, 1.6], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: CELL.minX + .1, maxX: CELL.maxX - .1, minZ: CELL.minZ + .1, maxZ: 4.5 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

function floor(b: VenueBuilder) {
  b.box([5.2, .1, 8.4], [0, -.05, .6], FLOOR, { cast: false });
  b.box([5.2, .006, .12], [0, .003, 3.9], { color: '#d8c45a', rough: .6 }, { cast: false });
}

function walls(b: VenueBuilder) {
  const { maxX, minZ, maxZ } = CELL, d = maxZ - minZ, zc = (minZ + maxZ) / 2;
  b.section('wall-back', 'wall', () => {
    const z = minZ - .1;
    b.box([.95, H, .2], [-2.15, H / 2, z], WALL);b.box([3.7, H, .2], [.75, H / 2, z], WALL);
    b.box([.6, H - 2.45, .2], [-1.4, 2.45 + (H - 2.45) / 2, z], WALL);b.box([.6, 1.7, .2], [-1.4, .85, z], WALL);
    b.box([5.6, 1.1, .22], [0, .55, z], LOWER, { cast: false });
    // The barred window high in the wall, daylight behind it.
    b.box([.6, .75, .02], [-1.4, 2.08, z - .05], { color: '#eef3f6', emissive: '#e8f0f4', glow: .9 }, { cast: false });
    for (let x = -1.62; x <= -1.17; x += .11) b.cylinder(.012, .012, .75, [x, 2.08, minZ - .02], BAR, { seg: 6, cast: false });
    b.box([.66, .04, .2], [-1.4, 1.7, minZ + .02], WALL);
    b.solid(0, z, 5.6, .2, H, { id: 'wall', kind: 'wall' });
  });
  for (const side of [-1, 1]) b.section(side < 0 ? 'wall-west' : 'wall-east', 'wall', () => {
    const x = side * (maxX + .1);
    b.box([.2, H, d + .2], [x, H / 2, zc], WALL);b.box([.22, 1.1, d + .2], [x, .55, zc], LOWER, { cast: false });
    // The landing walls between this cell and the next.
    b.box([.2, H, 2.6], [x, H / 2, maxZ + 1.3], WALL);
    b.solid(x, zc + 1.3, .2, d + 2.6, H, { id: 'wall', kind: 'wall' });
  });
  // The front: bars from floor to ceiling and the sliding door, open.
  b.section('wall-front', 'wall', () => {
    const z = maxZ;
    b.box([5.2, .14, .12], [0, H - .07, z], BAR);
    for (const [x0, x1] of [[-2.6, .45], [1.7, 2.6]] as const) { b.box([x1 - x0, .08, .12], [(x0 + x1) / 2, .04, z], BAR);b.box([x1 - x0, .06, .1], [(x0 + x1) / 2, 1.1, z], BAR); }
    for (let x = -2.5; x <= .4; x += .145) b.cylinder(.018, .018, H - .14, [x, (H - .14) / 2, z], BAR, { seg: 8 });
    for (let x = 1.75; x <= 2.55; x += .14) b.cylinder(.018, .018, H - .14, [x, (H - .14) / 2, z], BAR, { seg: 8 });
    // The door slid open behind the bars to the east.
    const dz = z + .12;
    b.box([1.05, .06, .06], [2.05, 2.1, dz], BAR);b.box([1.05, .06, .06], [2.05, 1.1, dz], BAR);b.box([1.05, .06, .06], [2.05, .08, dz], BAR);
    for (let x = 1.6; x <= 2.55; x += .14) b.cylinder(.018, .018, 2.08, [x, 1.1, dz], BAR, { seg: 8 });
    b.box([.12, .3, .1], [1.55, 1.15, dz], DARK);b.box([.95, .1, .1], [2.12, 2.22, dz], BAR);
    b.panel(.6, .14, [-1.2, 2.45, z + .07], sign('C 14', '#3f4a50'), 0);
    b.solid(-1.05, z, 2.9, .12, H, { id: 'bars', kind: 'wall' });b.solid(2.08, z + .06, 1, .24, H, { id: 'bars', kind: 'wall' });
  });
}

function ceiling(b: VenueBuilder) {
  b.section('ceiling', 'ceiling', () => {
    const air = (m: THREE.Object3D) => { m.userData.ceiling = true;return m; };
    air(b.box([5.6, .1, 8.4], [0, H + .05, .6], { surface: 'concrete', color: '#c6c8be', rough: .9 }, { cast: false }));
    air(b.box([.5, .08, .5], [0, H - .04, -.6], { color: '#dfe3e0', rough: .4 }, { cast: false }));
    air(b.box([.4, .02, .4], [0, H - .085, -.6], { color: '#f6f7f0', emissive: '#f0f4ea', glow: .9 }, { cast: false }));
    air(b.box([.3, .04, 1.4], [0, H - .02, 3.3], { color: '#f6f7f0', emissive: '#f0f4ea', glow: .7 }, { cast: false }));
  });
}

/** Steel bunks on the west wall: posts, frames, thin mattresses, a pillow, a folded blanket, a ladder. */
function bunks(b: VenueBuilder) {
  b.section('bunks', 'static', () => {
    const x = -2.1, z0 = -2.9, z1 = -.9, zc = (z0 + z1) / 2, len = z1 - z0;
    for (const zz of [z0, z1]) b.box([.06, 1.9, .06], [x + .4, .95, zz], STEEL);
    for (const zz of [z0, z1]) b.box([.06, 1.9, .06], [x - .4, .95, zz], STEEL);
    for (const y of [.38, 1.42]) {
      b.box([.86, .06, len], [x, y, zc], STEEL);
      b.box([.78, .1, len - .1], [x, y + .08, zc], MATTRESS, { round: .03 });
      b.box([.5, .1, .3], [x, y + .17, z0 + .25], { color: '#e8e6dc', rough: .9 }, { round: .04 });
    }
    b.box([.82, .06, .9], [x, .5, zc + .5], BLANKET, { round: .02 });b.box([.5, .12, .4], [x - .1, 1.55, z1 - .35], BLANKET, { round: .03 });
    b.box([.86, .05, .05], [x, 1.7, z1], STEEL);
    for (let y = .6; y < 1.4; y += .25) b.box([.03, .03, .3], [x + .42, y, z1 + .15], STEEL);
    b.solid(x, zc, .86, len + .06, 1.9, { id: 'bunk' });
    for (const z of [zc - .45, zc + .45]) b.seat(x + .2, .5, z, Math.PI / 2);
  });
}

/** The toilet and basin, the desk, shelf and stool; photographs and letters on the wall. */
function fixtures(b: VenueBuilder) {
  b.section('fixtures', 'static', () => {
    const { maxX, minZ } = CELL;
    // The steel combination unit in the back corner.
    b.box([.6, .9, .35], [1.95, .45, minZ + .18], STEEL, { round: .02 });b.box([.45, .06, .25], [1.95, .92, minZ + .3], { color: '#c8cdd0', rough: .2, metal: .9 }, { cast: false });
    b.box([.44, .4, .5], [1.95, .2, minZ + .55], STEEL, { round: .05 });b.box([.38, .03, .42], [1.95, .41, minZ + .58], { color: '#c8cdd0', rough: .2, metal: .9 }, { cast: false });
    b.box([.04, .08, .06], [1.95, 1.0, minZ + .18], STEEL);
    b.solid(1.95, minZ + .45, .62, .9, .95, { id: 'toilet' });
    // The fixed desk and shelf on the east wall, the stool before it.
    const dz = -.9;
    b.box([.55, .04, 1.1], [maxX - .28, .76, dz], STEEL);b.box([.05, .74, .05], [maxX - .52, .37, dz - .5], STEEL);b.box([.05, .74, .05], [maxX - .52, .37, dz + .5], STEEL);
    b.box([.3, .03, 1.1], [maxX - .15, 1.5, dz], STEEL);
    for (let i = 0; i < 5; i++) b.box([.2, .22 + (i % 3) * .03, .04], [maxX - .17, 1.63 + (i % 3) * .015, dz - .4 + i * .06], { color: ['#3f5a6e', '#7a5a3a', '#5a6e4a', '#6e4a4a', '#e8e2d0'][i], rough: .7 }, { cast: false });
    b.box([.22, .015, .3], [maxX - .3, .785, dz + .2], { color: '#f2efe6', rough: .9 }, { cast: false, ry: .2 });b.cylinder(.04, .035, .1, [maxX - .25, .83, dz - .35], { color: '#d8d4c6', rough: .6 }, { seg: 10, cast: false });
    b.solid(maxX - .28, dz, .56, 1.1, .8, { id: 'desk' });
    b.cylinder(.17, .17, .04, [maxX - .95, .46, dz], STEEL, { seg: 16 });b.cylinder(.04, .04, .44, [maxX - .95, .22, dz], STEEL, { seg: 8 });b.cylinder(.16, .16, .02, [maxX - .95, .01, dz], STEEL, { seg: 14 });
    b.seat(maxX - .95, .5, dz, Math.PI / 2);
    // Photographs and letters taped up above the desk.
    for (let i = 0; i < 6; i++) b.box([.005, .13 + (i % 2) * .04, .1], [maxX - .01, 1.95 + (i % 3) * .2, dz - .4 + i * .16], { color: ['#c9b9a0', '#f2efe6', '#a7b9c4', '#f2efe6', '#d4bfa8', '#b9c4a7'][i], rough: .8 }, { cast: false });
  });
}

/** The landing outside the cell: the railing over the drop, the cell block across the void. */
function landing(b: VenueBuilder) {
  b.section('landing', 'wall', () => {
    const z = 4.6;
    b.box([5.2, .06, .06], [0, 1.05, z], BAR);b.box([5.2, .04, .04], [0, .55, z], BAR);
    for (let x = -2.4; x <= 2.41; x += .4) b.box([.04, 1.05, .04], [x, .525, z], BAR);
    b.box([5.2, .15, .1], [0, -.075, z + .05], { color: '#6b706c', rough: .6 });
    // The safety net across the void and the opposite landing with its cell doors.
    b.box([5.2, .01, 3], [0, -.4, z + 1.6], { color: '#4a5257', rough: .9, opacity: .5 }, { cast: false });
    b.box([5.6, 6, .3], [0, 0, z + 6.5], WALL, { cast: false });
    for (const y of [-2.6, .4]) for (let x = -2; x <= 2; x += 2) { b.box([1.2, 2.1, .04], [x, y + 1.05, z + 6.33], { color: '#6f7a7e', rough: .5 }, { cast: false });b.box([.3, .15, .02], [x, y + 1.6, z + 6.3], { color: '#2f3436', rough: .4 }, { cast: false }); }
    b.box([5.6, .15, 1.2], [0, .3, z + 5.8], { color: '#6b706c', rough: .6 }, { cast: false });b.box([5.6, .05, .05], [0, 1.35, z + 5.2], BAR, { cast: false });
    b.solid(0, z, 5.2, .1, 1.1, { id: 'railing', kind: 'wall' });
  });
}
