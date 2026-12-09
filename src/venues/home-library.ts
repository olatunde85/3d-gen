/**
 * The home library: a panelled reading room in a family home at sunset, built in code for Studio's `home-library` set.
 * (Lessons use their own layout of this room: see lesson-rooms.ts.)
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside walls x -6…6, z -5.5…5.5, 3.4 m to the ceiling; the
 * camera's side is +Z):
 * - Back (z -5.5): floor-to-ceiling bookshelves either side of the tall window with its curtains drawn back, the
 *   sunset through it; the rolling ladder on the west shelves.
 * - The reading corner in front of the window: two leather armchairs angled toward each other at (-1.4, -3.4) and
 *   (1.4, -3.4), a side table between them with a lamp and a stack of books, a floor lamp, a rug.
 * - West (x -6): the fireplace with a painting over it; the writing desk with its green-shaded lamp and a chair
 *   in front of the shelves at z 2.
 * - East (x 6): more shelves; the chesterfield sofa facing across the room at x 4.7, z .5; a globe on its stand.
 * - The floor x -2.6…2.6, z -2.4…4 is open.
 * Walls and the ceiling are cut away when they stand between the camera and the cast.
 */
import { VenueBuilder, type Look } from './kit';
import { armchair, bookshelf, fireplace, floorLamp, painting, sofa, tableLamp } from './furniture';

const ROOM = { minX: -6, maxX: 6, minZ: -5.5, maxZ: 5.5 }, H = 3.4, WIN = { x: 0, w: 2, sill: .6, head: 3 };

const FLOOR: Look = { surface: 'parquet', color: '#8a6b4f', rough: .5 };
const PANEL: Look = { surface: 'walnut', color: '#6a4a35', rough: .45 };
const PAPER: Look = { surface: 'plaster', color: '#4d5f52', rough: .9 };
const TRIM: Look = { surface: 'walnut', color: '#5a3d2b', rough: .4 };
const BRASS: Look = { color: '#b8955a', rough: .3, metal: .9 };
const CURTAIN: Look = { surface: 'velvet', color: '#3f5a4c', rough: .9 };

export function buildHomeLibrary(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('home-library');
  b.box([ROOM.maxX - ROOM.minX, .1, ROOM.maxZ - ROOM.minZ], [0, -.05, 0], FLOOR, { cast: false });
  walls(b);
  ceiling(b);
  b.section('reading', 'static', () => {
    // The rug: a deep green field inside a sand border.
    b.box([4.6, .012, 3], [0, .006, -3.1], { surface: 'linen', color: '#b59f78', rough: 1 }, { cast: false });
    b.box([4.1, .014, 2.5], [0, .007, -3.1], { surface: 'linen', color: '#2f4a3e', rough: 1 }, { cast: false });
    armchair(b, -1.4, -3.4, .6, { color: '#6b3f2a', surface: 'leather' });armchair(b, 1.4, -3.4, -.6, { color: '#6b3f2a', surface: 'leather' });
    // The side table between them, its lamp and a stack of books.
    b.cylinder(.3, .3, .04, [0, .6, -3.9], TRIM, { seg: 24 });b.cylinder(.04, .05, .58, [0, .3, -3.9], TRIM, { seg: 10 });b.cylinder(.2, .2, .03, [0, .015, -3.9], TRIM, { seg: 18 });
    tableLamp(b, .1, .62, -4);
    for (let i = 0; i < 3; i++) b.box([.24, .045, .17], [-.12, .645 + i * .046, -3.82], { color: ['#5a3a2e', '#2f4a5a', '#7a6a48'][i], rough: .7 }, { ry: i * .15 });
    b.solid(0, -3.9, .6, .6, .7, { id: 'table' });
    floorLamp(b, -2.3, -4.2);b.solid(-2.3, -4.2, .4, .4, 1.8, { id: 'lamp' });
    // An open book left on the west chair's arm.
    b.box([.26, .02, .2], [-1.72, .62, -3.05], { color: '#f1e9d6', rough: .9 }, { ry: .6 });
  });
  b.section('west', 'static', () => {
    // The writing desk in front of the shelves, its lamp, papers and the chair.
    const x = -4.9, z = 2;
    b.box([.8, .05, 1.5], [x, .76, z], PANEL, { round: .01 });
    for (const dz of [-.68, .68]) b.box([.72, .74, .08], [x, .37, z + dz], PANEL);
    b.box([.7, .5, .5], [x, .5, z + .4], PANEL);for (let i = 0; i < 3; i++) b.box([.02, .03, .1], [x + .36, .35 + i * .15, z + .4], BRASS, { cast: false });
    b.box([.6, .006, .9], [x, .787, z], { surface: 'leather', color: '#2f4a3a', rough: .6 }, { cast: false });
    b.cylinder(.06, .07, .03, [x - .15, .8, z - .5], BRASS, { seg: 14 });b.cylinder(.01, .01, .32, [x - .15, .96, z - .5], BRASS, { seg: 8 });
    b.box([.14, .1, .34], [x - .1, 1.12, z - .5], { color: '#2f6b4a', emissive: '#e8d9a0', glow: .2, rough: .3 }, { round: .04 });
    b.box([.22, .01, .3], [x + .05, .795, z + .1], { color: '#f2ede0', rough: .9 }, { ry: .2 });b.cylinder(.006, .006, .14, [x + .1, .8, z - .1], { color: '#1e1e22', rough: .4 }, { rx: Math.PI / 2, seg: 6, cast: false });
    b.solid(x, z, .8, 1.5, .8, { id: 'desk' });
    const cx = x + .62;
    b.box([.48, .08, .48], [cx, .47, z], { surface: 'leather', color: '#6b3f2a', rough: .5 }, { round: .03 });
    b.box([.06, .55, .46], [cx + .24, .8, z], TRIM, { rz: -.08 });
    for (const dx of [-.2, .2]) for (const dz of [-.2, .2]) b.box([.04, .45, .04], [cx + dx, .225, z + dz], TRIM);
    b.seat(cx - .04, .51, z, -Math.PI / 2);
    b.solid(cx, z, .5, .5, 1, { id: 'chair' });
  });
  b.section('east', 'static', () => {
    sofa(b, 4.7, .5, -Math.PI / 2, { seats: 3, color: '#5a3324', surface: 'leather' });
    b.solid(4.7, .5, .95, 2.4, .9, { id: 'sofa' });
    // The globe on its stand by the sofa.
    const gx = 4.6, gz = 2.6;
    for (let i = 0; i < 3; i++) { const a = i * 2.09;b.box([.03, .6, .03], [gx + Math.cos(a) * .18, .3, gz + Math.sin(a) * .18], TRIM, { rx: Math.sin(a) * .25, rz: -Math.cos(a) * .25 }); }
    b.cylinder(.28, .28, .03, [gx, .62, gz], TRIM, { seg: 24, open: true });
    b.sphere(.25, [gx, .82, gz], { color: '#c9b78a', rough: .6 }, { seg: 22 });
    b.solid(gx, gz, .6, .6, 1.1, { id: 'globe' });
  });
  b.regions.push({ id: 'library-floor', kind: 'court', bounds: [-2.6, -2.4, 2.6, 4], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: ROOM.minX + .1, maxX: ROOM.maxX - .1, minZ: ROOM.minZ + .1, maxZ: ROOM.maxZ - .1 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

/** Panelling to the dado, paper above, a picture rail; it runs through the wall so it hides with it. */
function panelled(b: VenueBuilder, len: number, at: (y: number) => number[], alongX: boolean, from = 0, to = H) {
  const size = (h: number, d: number) => alongX ? [len, h, d] : [d, h, len], dado = 1.1;
  if (to > dado) b.box(size(to - Math.max(from, dado), .2), at((Math.max(from, dado) + to) / 2), PAPER);
  if (from < dado) b.box(size(Math.min(to, dado) - from, .24), at((from + Math.min(to, dado)) / 2), PANEL);
  if (from <= dado && to >= dado) b.box(size(.06, .26), at(dado), TRIM, { cast: false });
  if (to >= H) b.box(size(.12, .24), at(H - .06), TRIM, { cast: false });
}

function walls(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM, w = maxX - minX + .4, d = maxZ - minZ;
  b.section('wall-back', 'wall', () => {
    const z = minZ - .1, x0 = WIN.x - WIN.w / 2, x1 = WIN.x + WIN.w / 2;
    panelled(b, x0 - (minX - .2), (y) => [(minX - .2 + x0) / 2, y, z], true);
    panelled(b, maxX + .2 - x1, (y) => [(x1 + maxX + .2) / 2, y, z], true);
    panelled(b, WIN.w, (y) => [WIN.x, y, z], true, 0, WIN.sill);panelled(b, WIN.w, (y) => [WIN.x, y, z], true, WIN.head, H);
    // The window: the sunset beyond, glazing bars, the deep sill, curtains drawn back on a brass pole.
    b.box([WIN.w, WIN.head - WIN.sill, .04], [WIN.x, (WIN.sill + WIN.head) / 2, z - .05], { color: '#f2c890', emissive: '#f3b878', glow: .8 }, { cast: false });
    for (const dx of [-WIN.w / 2, 0, WIN.w / 2]) b.box([.06, WIN.head - WIN.sill, .08], [WIN.x + dx, (WIN.sill + WIN.head) / 2, minZ - .02], TRIM, { cast: false });
    for (const y of [WIN.sill, 1.4, 2.2, WIN.head]) b.box([WIN.w, .05, .08], [WIN.x, y, minZ - .02], TRIM, { cast: false });
    b.box([WIN.w + .3, .06, .3], [WIN.x, WIN.sill - .03, minZ + .1], TRIM);
    b.cylinder(.02, .02, WIN.w + 1.4, [WIN.x, WIN.head + .15, minZ + .12], BRASS, { rz: Math.PI / 2, seg: 10, cast: false });
    for (const s of [-1, 1]) b.box([.3, WIN.head + .1, .1], [WIN.x + s * (WIN.w / 2 + .1), (WIN.head + .1) / 2, minZ + .46], CURTAIN, { round: .04 });
    // The shelves either side, the rolling ladder on the west run.
    for (const s of [-1, 1]) bookshelf(b, s * 3.45, minZ + .22, 0, 4.1, H - .2);
    const lx = -2.4;
    for (const dx of [-.22, .22]) b.box([.05, 3.1, .05], [lx + dx, 1.55, minZ + .62], TRIM, { rx: -.12 });
    for (let y = .3; y < 3; y += .3) b.box([.44, .03, .05], [lx, y, minZ + .62 - y * .12], TRIM, { cast: false });
    b.cylinder(.012, .012, 8, [-3.45, 3.08, minZ + .45], BRASS, { rz: Math.PI / 2, seg: 8, cast: false });
    b.solid(0, z, w, .2, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-west', 'wall', () => {
    const x = minX - .1;
    panelled(b, d, (y) => [x, y, 0], false);
    fireplace(b, minX + .23, -1.4, Math.PI / 2);
    painting(b, minX + .01, 2.3, -1.4, Math.PI / 2, 1.2, .85, 11);
    bookshelf(b, minX + .22, 2, Math.PI / 2, 2.6, H - .2);
    b.solid(x, 0, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-east', 'wall', () => {
    const x = maxX + .1;
    panelled(b, d, (y) => [x, y, 0], false);
    bookshelf(b, maxX - .22, -2.6, -Math.PI / 2, 3.2, H - .2);
    painting(b, maxX - .01, 1.9, .5, -Math.PI / 2, 1.5, 1, 7);
    b.solid(x, 0, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-front', 'wall', () => {
    const z = maxZ + .1, d0 = -4.6, d1 = -3.6, dh = 2.3;
    panelled(b, d0 - (minX - .2), (y) => [(minX - .2 + d0) / 2, y, z], true);
    panelled(b, maxX + .2 - d1, (y) => [(d1 + maxX + .2) / 2, y, z], true);
    panelled(b, d1 - d0, (y) => [(d0 + d1) / 2, y, z], true, dh, H);
    b.box([.96, 2.28, .05], [-4.1, 1.14, maxZ + .03], PANEL);b.sphere(.035, [-3.76, 1.05, maxZ - .02], BRASS, { seg: 10 });
    for (const x of [d0 - .04, d1 + .04]) b.box([.08, dh + .08, .26], [x, dh / 2, z], TRIM);
    b.box([d1 - d0 + .16, .08, .26], [-4.1, dh + .04, z], TRIM);
    b.solid((minX - .2 + d0) / 2, z, d0 - minX + .2, .2, H, { id: 'wall', kind: 'wall' });b.solid((d1 + maxX + .2) / 2, z, maxX + .2 - d1, .2, H, { id: 'wall', kind: 'wall' });
  });
}

function ceiling(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM;
  b.section('ceiling', 'ceiling', () => {
    const air = <T extends { userData: Record<string, unknown> }>(m: T) => { m.userData.ceiling = true;return m; };
    air(b.box([maxX - minX + .4, .1, maxZ - minZ + .4], [0, H + .05, 0], { color: '#efe6d6', rough: .9 }, { cast: false }));
    // Coffers: beams across the ceiling.
    for (const x of [-3, 0, 3]) air(b.box([.2, .18, maxZ - minZ], [x, H - .09, 0], TRIM, { cast: false }));
    for (const z of [-2.75, 0, 2.75]) air(b.box([maxX - minX, .14, .16], [0, H - .07, z], TRIM, { cast: false }));
    // The pendant lantern over the reading corner.
    air(b.cylinder(.008, .008, .7, [0, H - .35, -3.1], BRASS, { seg: 6, cast: false }));
    air(b.cylinder(.16, .2, .3, [0, H - .85, -3.1], { color: '#f6e2b8', emissive: '#ffd08a', glow: .9, opacity: .9 }, { seg: 8, cast: false }));
    air(b.cylinder(.06, .18, .06, [0, H - .67, -3.1], BRASS, { seg: 8, cast: false }));
  });
}
