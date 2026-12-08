/**
 * Homes built in code for Studio: the `dining-room`, the `bedroom` by day and the `bedroom-night`, the `apartment-loft`.
 *
 * Plan (metres, Studio's frame; the floor is at y 0; the +Z side is open to the camera):
 * - The dining room at sunset, inside walls x -6…6, z -5.5…6, 3 m high. The set table at (0, -3) along X with three
 *   chairs a side and one at each end, pendant lamps over it; a sideboard with a painting and candles on the back wall
 *   (z -5.5); tall windows with sheer curtains on the west wall onto the low sun; a glass-fronted cabinet on the east
 *   wall; a rug, plants, a wall of panelling below a dado rail. The open floor x -2.5…2.5, z -0.8…4 is kept clear.
 * - The bedroom (one room by morning light or by lamplight at night), inside walls x -5.5…5.5, z -5…5.5, 2.9 m high. The
 *   double bed at (-.8, -3.85) with its head to the back wall (z -5), nightstands with lamps either side, a painting above
 *   and an upholstered bench at its foot; a wardrobe and a dressing table with a mirror on the west wall; a window with
 *   curtains on the east wall (sunlit sky and trees by day, a moonlit night), a reading chair and floor lamp beside it;
 *   a chest of drawers on the back wall. The open floor x -2.5…3, z -1…4 is kept clear.
 * - The city loft at night, inside walls x -7…7, z -6…6, 4 m high: a converted warehouse floor with brick walls, steel
 *   factory windows along the back wall (z -6) onto the lit city, cast-iron columns, timber beams and a duct overhead.
 *   The lounge to the west (a sofa facing +X across a coffee table to an armchair, on a rug, a floor lamp, a bookcase);
 *   the kitchen to the east (an island at (3.6, -2.6) with stools on its +Z side, counters and open shelves on the
 *   east wall, pendants over the island). The open floor x -2.5…2.5, z -.5…4.5 is kept clear.
 * Walls and ceilings are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { BRASS, GLASS } from './architecture';
import { armchair, bed, bookshelf, chair, coffeeTable, diningSet, floorLamp, painting, plant, rug, sconce, sofa, vase } from './furniture';
import { city } from './workplace';

type HomeId = 'dining-room' | 'bedroom' | 'bedroom-night' | 'apartment-loft';

const BOUNDS: Record<HomeId, { minX: number; maxX: number; minZ: number; maxZ: number }> = {
  'dining-room': { minX: -5.7, maxX: 5.7, minZ: -5.2, maxZ: 6 },
  'bedroom': { minX: -5.3, maxX: 5.3, minZ: -4.8, maxZ: 5.5 },
  'bedroom-night': { minX: -5.3, maxX: 5.3, minZ: -4.8, maxZ: 5.5 },
  'apartment-loft': { minX: -6.8, maxX: 6.8, minZ: -5.7, maxZ: 6 },
};

export function buildHome(id: HomeId, opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder(id);
  ({ 'dining-room': dining, bedroom: (v: VenueBuilder) => bedroom(v, false), 'bedroom-night': (v: VenueBuilder) => bedroom(v, true), 'apartment-loft': loft })[id](b);
  if (id === 'apartment-loft') b.group.userData.viewDistance = [120, 900];
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = BOUNDS[id];
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

const air = (m: THREE.Mesh) => { m.userData.ceiling = true;return m; };
function wallRun(b: VenueBuilder, name: string, size: number[], pos: number[], look: Look, run?: () => void) {
  b.section(name, 'wall', () => { b.box(size, pos, look);b.solid(pos[0], pos[2], size[0], size[2], size[1], { id: 'wall', kind: 'wall' });run?.(); });
}

// ——— The dining room ———

const WALL: Look = { surface: 'plaster', color: '#e2d6c4', rough: .9 };
const PANEL: Look = { color: '#5f6b62', rough: .6 };
const TRIM: Look = { color: '#f2ede2', rough: .5 };
const WOODEN: Look = { surface: 'walnut', rough: .4 };
const SUNSET: Look = { color: '#f6c48e', emissive: '#f2b27a', glow: .9 };

/** Panelling below a dado rail along one wall run (along X when alongX, else along Z), facing the room. */
function wainscot(b: VenueBuilder, len: number, at: number, alongX: boolean, side: number, from = -len / 2, to = len / 2) {
  const c = (from + to) / 2, l = to - from;
  if (alongX) { b.box([l, .95, .03], [c, .475, at + side * .02], PANEL);b.box([l, .05, .06], [c, .97, at + side * .03], TRIM);b.box([l, .12, .04], [c, .06, at + side * .03], TRIM); }
  else { b.box([.03, .95, l], [at + side * .02, .475, c], PANEL);b.box([.06, .05, l], [at + side * .03, .97, c], TRIM);b.box([.04, .12, l], [at + side * .03, .06, c], TRIM); }
}

function dining(b: VenueBuilder) {
  const H = 3;
  b.section('floor', 'static', () => {
    b.box([12.4, .05, 11.9], [0, -.025, .25], { surface: 'parquet', color: '#b9b8b2', rough: .5 }, { cast: false });
    rug(b, 0, -3, 5, 3.2, 'carpet-sand');
  });
  wallRun(b, 'wall-back', [12.4, H, .2], [0, H / 2, -5.6], WALL, () => {
    wainscot(b, 12, -5.5, true, 1);
    // The sideboard with a painting, candles and a bowl.
    b.box([2.6, .85, .5], [0, .425, -5.2], WOODEN);b.box([2.66, .04, .54], [0, .87, -5.2], WOODEN);
    for (const dx of [-.87, 0, .87]) b.box([.8, .6, .01], [dx, .45, -4.945], { surface: 'walnut', rough: .35 });
    painting(b, 0, 1.95, -5.48, 0, 1.6, .95, 41);
    for (const x of [-1, 1]) { b.lathe([[0, 0], [.07, 0], [.025, .05], [.02, .3], [.04, .32], [0, .32]], [x, .89, -5.2], BRASS, 12);b.cylinder(.014, .014, .16, [x, 1.29, -5.2], { color: '#f7f1e3', emissive: '#ffd79a', glow: .5 }, { seg: 8, cast: false }); }
    b.lathe([[0, 0], [.14, 0], [.22, .08], [.22, .1], [0, .08]], [.5, .89, -5.2], { color: '#e8e3d6', rough: .3 }, 20);
    b.solid(0, -5.2, 2.6, .5, .9, { id: 'sideboard' });
  });
  wallRun(b, 'wall-west', [.2, .8, 11.9], [-6.1, .4, .25], WALL, () => {
    // Two tall windows with sheer curtains onto the sunset.
    b.box([.2, .5, 11.9], [-6.1, H - .25, .25], WALL);
    for (const [z, w] of [[-4.9, 1.6], [-.5, 2.2], [4.75, 2.9]] as const) b.box([.2, H - 1.3, w], [-6.1, .8 + (H - 1.3) / 2, z], WALL);
    for (const [z0, z1] of [[-4.1, -1.6], [.6, 3.3]] as const) {
      const w = z1 - z0, cz = (z0 + z1) / 2;
      b.box([.04, H - 1.3, w], [-6.08, .8 + (H - 1.3) / 2, cz], GLASS, { cast: false });
      for (const dz of [-w / 2, 0, w / 2]) b.box([.08, H - 1.3, .05], [-6.03, .8 + (H - 1.3) / 2, cz + dz], TRIM);
      for (const y of [.8, 1.75, H - .5]) b.box([.08, .05, w], [-6.03, y, cz], TRIM);
      b.box([.22, .04, w + .2], [-5.95, .8, cz], TRIM);
      for (const s of [-1, 1]) b.box([.04, H - .4, .5], [-5.85, (H - .4) / 2 + .2, cz + s * (w / 2 + .1)], { surface: 'linen', color: '#efe6d6', rough: 1, opacity: .85 }, { cast: false });
      b.cylinder(.015, .015, w + 1.2, [-5.82, H - .35, cz], BRASS, { rx: Math.PI / 2, seg: 8 });
    }
    b.box([.05, 10, 22], [-12, 3, 0], { color: '#f3c99a', emissive: '#f0b98a', glow: .85 }, { cast: false });
    b.sphere(1, [-11.8, 1.6, -2.4], SUNSET, { seg: 18, cast: false });
    for (const [z, h, x] of [[-6, 2.2, -10], [-2.5, 1.4, -10.5], [1.5, 2.6, -10], [5, 1.8, -10.4]] as const) b.sphere(h, [x, -.4, z], { color: '#5d6b4a', rough: 1 }, { seg: 10, cast: false });
  });
  wallRun(b, 'wall-east', [.2, H, 11.9], [6.1, H / 2, .25], WALL, () => {
    wainscot(b, 11.9, 6, false, -1, -5.6, 6);
    // The glass-fronted cabinet with plates and glasses.
    b.box([.55, 2.2, 1.6], [5.7, 1.1, -2.6], WOODEN);
    b.box([.02, 1.1, 1.4], [5.42, 1.55, -2.6], { ...GLASS, opacity: .2 }, { cast: false });
    for (const y of [1.2, 1.6, 2]) { b.box([.45, .02, 1.45], [5.7, y, -2.6], WOODEN);for (let k = 0; k < 4; k++) b.cylinder(.13, .13, .02, [5.62, y + .14, -3.15 + k * .36], { color: '#f6f4ef', rough: .25 }, { rx: Math.PI / 2, rz: Math.PI / 2, seg: 18 }); }
    b.solid(5.7, -2.6, .55, 1.6, 2.2, { id: 'cabinet' });
    painting(b, 5.98, 1.75, 1.6, -Math.PI / 2, 1, 1.2, 42);
  });
  b.section('ceiling', 'ceiling', () => {
    air(b.box([12.4, .2, 11.9], [0, H + .1, .25], { surface: 'plaster', color: '#f6f2ea', rough: .9 }, { cast: false }));
    for (const x of [-1.1, 0, 1.1]) {
      air(b.box([.01, .9, .01], [x, H - .45, -3], { color: '#2a2420' }, { cast: false }));
      air(b.lathe([[.0, .0], [.2, 0], [.18, .06], [.06, .24], [.02, .26], [0, .26]], [x, H - 1.16, -3], BRASS, 20, { cast: false }));
      air(b.sphere(.06, [x, H - 1.13, -3], { color: '#fff4e0', emissive: '#ffd9a8', glow: 1.4 }, { seg: 10, cast: false }));
    }
  });
  b.section('table', 'static', () => {
    diningSet(b, 0, -3, 0, { length: 3.4, chairs: 3, chair: '#8a7560' });
    chair(b, -2.15, -3, Math.PI / 2, '#8a7560');chair(b, 2.15, -3, -Math.PI / 2, '#8a7560');
    // A linen runner, bread and a jug of water.
    b.box([2.8, .006, .4], [0, .783, -3], { surface: 'linen', color: '#efe6d6', rough: 1 }, { cast: false });
    b.box([.32, .1, .16], [-1, .84, -3], { color: '#c89a5e', rough: .8 }, { round: .05 });
    b.cylinder(.07, .06, .24, [1.05, .9, -3], { ...GLASS, opacity: .4 }, { seg: 14, cast: false });
    vase(b, -.6, .89, -5.2, '#5f6b62', .4);
    plant(b, -5.2, -4.8, 1.8);plant(b, 5.2, 5.3, 1.5);plant(b, -5.3, 5.3, 1.3);
  });
  b.regions.push(
    { id: 'dining-floor', kind: 'court', bounds: [-2.5, -.8, 2.5, 4], y: 0 },
  );
}

// ——— The bedroom, by day and by night ———

function bedroom(b: VenueBuilder, night: boolean) {
  const H = 2.9;
  const wall: Look = { surface: 'plaster', color: night ? '#d8cbbb' : '#e6ddd0', rough: .9 };
  const linen = (color: string): Look => ({ surface: 'linen', color, rough: 1 });
  const oak: Look = { color: night ? '#cfd2cc' : '#dfe2dc', rough: .45 };
  b.section('floor', 'static', () => {
    b.box([11.4, .05, 10.9], [0, -.025, .25], { surface: 'oak', color: '#cfd3d3', rough: .5 }, { cast: false });
    for (const [w, d, x, z] of [[11, .03, 0, -4.98], [.03, 10.5, -5.48, .25], [.03, 10.5, 5.48, .25]] as const) b.box([w, .1, d], [x, .05, z], TRIM, { cast: false });
    rug(b, -.8, -2.9, 3.6, 3.4, 'carpet-sand');
  });
  wallRun(b, 'wall-back', [11.4, H, .2], [0, H / 2, -5.1], wall, () => {
    painting(b, -.8, 1.95, -4.98, 0, 1.3, .62, night ? 52 : 51);
    for (const x of [-2.2, .6]) sconce(b, x, 1.6, -5, 0);
    // The chest of drawers with a mirror, a vase and a framed photo.
    b.box([1.5, .85, .5], [3.4, .425, -4.72], oak, { round: .01 });
    for (const y of [.2, .46, .72]) { b.box([1.42, .22, .01], [3.4, y, -4.465], oak, { round: .005 });b.box([.16, .02, .03], [3.4, y + .02, -4.45], BRASS); }
    b.solid(3.4, -4.72, 1.5, .5, .9, { id: 'chest' });
    b.box([.9, 1.1, .04], [3.4, 1.55, -4.98], { color: '#b8b2a6', rough: .3, metal: .5 });
    b.box([.8, 1, .01], [3.4, 1.55, -4.955], { color: '#eef2f2', emissive: '#c9d3d6', glow: .35, rough: .05, metal: .6, env: 1.5 });
    vase(b, 3.9, .86, -4.72, '#8aa39b', .32);
    b.box([.2, .25, .03], [2.95, .98, -4.7], { color: '#2a2622' }, { rx: -.2 });
  });
  wallRun(b, 'wall-west', [.2, H, 10.9], [-5.6, H / 2, .25], wall, () => {
    // A painted wardrobe: three panelled doors, brass handles and a cornice.
    b.box([.6, 2.3, 2.4], [-5.2, 1.15, -2.4], oak);b.box([.66, .06, 2.48], [-5.2, 2.33, -2.4], oak);
    for (const k of [-1, 0, 1]) {
      const z = -2.4 + k * .8;
      for (const [y, h] of [[.62, .95], [1.68, 1]] as const) b.box([.02, h, .62], [-4.9, y, z], { ...oak, color: night ? '#c3c6c0' : '#d4d7d1' }, { round: .01 });
      b.box([.03, .3, .02], [-4.88, 1.15, z + (k < 1 ? .32 : -.32)], BRASS);
    }
    b.solid(-5.2, -2.4, .6, 2.4, 2.3, { id: 'wardrobe', kind: 'wall' });
    // The dressing table, its round mirror and stool.
    b.box([.5, .05, 1.3], [-5.2, .76, 1.4], { surface: 'walnut', rough: .35 });
    for (const dz of [-.6, .6]) b.box([.46, .74, .05], [-5.2, .37, 1.4 + dz], oak);
    b.box([.44, .16, 1.15], [-5.2, .66, 1.4], oak);b.box([.02, .02, .2], [-4.97, .66, 1.4], BRASS);
    b.solid(-5.2, 1.4, .5, 1.3, .8, { id: 'dresser' });
    b.cylinder(.5, .5, .03, [-5.47, 1.48, 1.4], BRASS, { rz: Math.PI / 2, seg: 32 });
    b.cylinder(.46, .46, .01, [-5.45, 1.48, 1.4], { color: '#dfe3e3', rough: .05, metal: .9, env: 1.5 }, { rz: Math.PI / 2, seg: 32 });
    for (const [dz, c, h] of [[-.35, '#e8c9b8', .14], [-.25, '#a9c1c8', .1], [.3, '#f2ede2', .08]] as const) b.cylinder(.035, .035, h, [-5.15, .785 + h / 2, 1.4 + dz], { color: c, rough: .1, clear: true }, { seg: 10 });
    plant(b, -5, 4.6, 1.3);
  });
  wallRun(b, 'wall-east', [.2, .85, 10.9], [5.6, .425, .25], wall, () => {
    // The window onto the morning garden or the moonlit night.
    const z0 = -3.2, z1 = -.2, w = z1 - z0, cz = (z0 + z1) / 2, top = H - .35;
    b.box([.2, H - top, 10.9], [5.6, (H + top) / 2, .25], wall);
    b.box([.2, top - .85, 5.6 - z1], [5.6, (top + .85) / 2, (z1 + 5.6) / 2], wall);
    b.box([.2, top - .85, z0 + 5.1], [5.6, (top + .85) / 2, (z0 - 5.1) / 2], wall);
    b.box([.04, top - .85, w], [5.6, (top + .85) / 2, cz], { ...GLASS, opacity: .1 }, { cast: false });
    for (const dz of [-w / 2, 0, w / 2]) b.box([.08, top - .85, .05], [5.53, (top + .85) / 2, cz + dz], TRIM);
    for (const y of [.85, top]) b.box([.08, .05, w], [5.53, y, cz], TRIM);
    b.box([.24, .04, w + .2], [5.44, .85, cz], TRIM);
    for (const sd of [-1, 1]) b.box([.05, H - .25, .55], [5.35, (H - .25) / 2 + .05, cz + sd * (w / 2 + .15)], linen(night ? '#d6cfc4' : '#efe6d6'), { cast: false });
    b.cylinder(.015, .015, w + 1.4, [5.32, H - .2, cz], BRASS, { rx: Math.PI / 2, seg: 8 });
    if (night) {
      b.box([.05, 30, 80], [40, 10, -1.5], { color: '#1b2433', emissive: '#1d2a40', glow: .6 }, { cast: false });
      b.sphere(1.4, [39, 9, -6], { color: '#f4f1e6', emissive: '#f1eedd', glow: 1.6 }, { seg: 16, cast: false });
      for (const [x, z, r] of [[30, -16, 3.4], [34, -9, 4], [31, -3, 3], [36, 2, 4.4], [32, 7, 3.6], [38, -6, 4.2], [33, 13, 3.8]] as const) b.sphere(r, [x, r * .5 - 1.2, z], { surface: 'hedge', color: '#2a3438', rough: 1 }, { seg: 20, cast: false });
      b.box([34, .05, 80], [23, -1.2, -1.5], { color: '#0f1518', rough: 1 }, { cast: false });
    } else {
      b.box([.05, 30, 80], [40, 10, -1.5], { color: '#cfe2ee', emissive: '#d8e9f2', glow: .9 }, { cast: false });
      for (const [x, z, r] of [[30, -16, 3.4], [34, -9, 4], [31, -3, 3], [36, 2, 4.4], [32, 7, 3.6], [38, -6, 4.2], [33, 13, 3.8]] as const) b.sphere(r, [x, r * .5 - 1.2, z], { surface: 'hedge', color: '#a9c49a', rough: 1 }, { seg: 20, cast: false });
      b.box([34, .05, 80], [23, -1.2, -1.5], { color: '#88a36a', rough: 1 }, { cast: false });
    }
    // The reading corner.
    armchair(b, 4.4, 1.5, -Math.PI * .8, { color: '#8c9a8f', surface: 'linen' });
    floorLamp(b, 5.1, 2.4);
    b.cylinder(.25, .25, .03, [4.85, .55, .55], oak, { seg: 24 });b.cylinder(.03, .03, .54, [4.85, .27, .55], BRASS, { seg: 8 });
    b.box([.22, .04, .16], [4.85, .585, .55], { color: '#5f6b62' });
    b.solid(4.85, .55, .5, .5, .58, { id: 'side-table' });
    plant(b, 5, -4.4, 1.6);
  });
  b.section('ceiling', 'ceiling', () => {
    air(b.box([11.4, .2, 10.9], [0, H + .1, .25], { surface: 'plaster', color: '#f6f2ea', rough: .9 }, { cast: false }));
    air(b.cylinder(.3, .26, .08, [0, H - .04, -1], { color: '#f6f1e6', emissive: '#ffe7c2', glow: night ? .2 : .5 }, { seg: 24, cast: false }));
  });
  b.section('bed', 'static', () => {
    bed(b, -.8, -3.85, 0, { color: night ? '#c9cdd6' : '#ece6da', throw: night ? '#4a5568' : '#8c9a8f' });
    // The upholstered bench at the foot of the bed.
    b.box([1.5, .1, .45], [-.8, .44, -2.45], { surface: 'velvet', color: night ? '#8b8f9c' : '#c9bca6', rough: .85 }, { round: .04 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cylinder(.02, .02, .4, [-.8 + sx * .68, .2, -2.45 + sz * .18], BRASS, { seg: 8 });
    b.seat(-.8, .48, -2.4, 0);b.solid(-.8, -2.45, 1.5, .45, .5, { id: 'bench' });
    // Slippers by the bed.
    for (const dx of [-.1, .1]) b.box([.1, .04, .26], [-1.95 + dx, .02, -2.95], linen('#e8e2d6'), { round: .02 });
  });
  b.regions.push({ id: 'bedroom-floor', kind: 'court', bounds: [-2.5, -1, 3, 4], y: 0 });
}

// ——— The city loft at night ———

const IRON: Look = { color: '#2a2c2f', rough: .45, metal: .6 };

function loft(b: VenueBuilder) {
  const H = 4;
  const brick: Look = { surface: 'brick', color: '#aaa69f', rough: .9 };
  const timber: Look = { surface: 'oak', color: '#8c8a84', rough: .7 };
  b.section('floor', 'static', () => {
    b.box([14.4, .05, 12.4], [0, -.025, 0], { surface: 'concrete', color: '#a9a7a2', rough: .55 }, { cast: false });
    rug(b, -3.6, -2.6, 4, 3, 'carpet-sand');
  });
  wallRun(b, 'wall-back', [14.4, .6, .3], [0, .3, -6.15], brick, () => {
    // Steel factory windows in three bays between brick piers.
    b.box([14.4, .5, .3], [0, H - .25, -6.15], brick);
    for (const x of [-7, -2.35, 2.35, 7]) b.box([.7, H, .3], [x, H / 2, -6.15], brick);
    for (const cx of [-4.7, 0, 4.7]) {
      const w = 4, h = H - 1.1, y0 = .6;
      b.box([w, h, .03], [cx, y0 + h / 2, -6.12], { ...GLASS, opacity: .08 }, { cast: false });
      for (let k = 0; k <= 5; k++) b.box([.05, h, .06], [cx - w / 2 + k * w / 5, y0 + h / 2, -6.06], IRON);
      for (let k = 0; k <= 4; k++) b.box([w, .05, .06], [cx, y0 + k * h / 4, -6.06], IRON);
    }
  });
  wallRun(b, 'wall-west', [.3, H, 12.4], [-7.15, H / 2, 0], brick, () => {
    painting(b, -6.98, 2.1, -2.6, Math.PI / 2, 2, 1.2, 61);
    bookshelf(b, -6.78, 2.2, Math.PI / 2, 2.2, 2.4);
    plant(b, -6.3, -5.3, 2);
  });
  wallRun(b, 'wall-east', [.3, H, 12.4], [7.15, H / 2, 0], brick, () => {
    // The kitchen wall: base cabinets, a worktop, a range with a hood and open shelves.
    const front: Look = { color: '#3c4a48', rough: .5 };
    b.box([.65, .86, 4.4], [6.67, .43, -2.6], front);b.box([.68, .04, 4.44], [6.66, .88, -2.6], { surface: 'marble', rough: .2 });
    for (let k = 0; k < 6; k++) b.box([.02, .7, .68], [6.335, .45, -4.43 + k * .73], { ...front, color: '#465654' });
    for (let k = 0; k < 6; k++) b.box([.03, .02, .2], [6.32, .78, -4.43 + k * .73], BRASS);
    b.box([.6, .02, .7], [6.66, .905, -2.6], { color: '#1d1f21', rough: .3, metal: .5 });
    b.lathe([[.42, 0], [.42, .02], [.12, .5], [.12, 1.2], [0, 1.2]], [6.75, 1.65, -2.6], { color: '#c4c8ca', rough: .3, metal: .8 }, 4);
    for (const z of [-4.3, -.9]) for (const y of [1.55, 2.05]) b.box([.3, .04, 1.2], [6.85, y, z], timber);
    for (const [z, y, c] of [[-4.6, 1.6, '#e9e5dc'], [-4.3, 1.6, '#e9e5dc'], [-3.9, 1.6, '#6f8a8c'], [-1.2, 2.1, '#e9e5dc'], [-.8, 2.1, '#c9a45c'], [-.5, 1.6, '#e9e5dc']] as const) b.cylinder(.08, .07, .16, [6.85, y + .1, z], { color: c, rough: .3 }, { seg: 14 });
    b.solid(6.67, -2.6, .65, 4.4, .9, { id: 'counter' });
    b.box([.9, 2.1, 1.1], [6.6, 1.05, 2.6], { color: '#2a2c2f', rough: .4, metal: .5 });
    b.solid(6.6, 2.6, .9, 1.1, 2.1, { id: 'fridge', kind: 'wall' });
    plant(b, 6.4, 5.2, 1.6);
  });
  b.section('ceiling', 'ceiling', () => {
    air(b.box([14.4, .2, 12.4], [0, H + .1, 0], { surface: 'concrete', color: '#8a8984', rough: .9 }, { cast: false }));
    for (const z of [-4, -1, 2, 5]) air(b.box([14.4, .3, .25], [0, H - .15, z], timber, { cast: false }));
    air(b.cylinder(.2, .2, 13.6, [0, H - .28, -5.4], { color: '#b9bcbe', rough: .35, metal: .8 }, { rz: Math.PI / 2, seg: 16, cast: false }));
    for (const x of [2.8, 3.6, 4.4]) {
      air(b.box([.01, 1.6, .01], [x, H - .8, -2.6], IRON, { cast: false }));
      air(b.lathe([[0, 0], [.04, 0], [.16, -.16], [.17, -.18], [0, -.18]], [x, H - 1.6, -2.6], { ...IRON, side: 'double' }, 20, { cast: false }));
      air(b.sphere(.05, [x, H - 1.75, -2.6], { color: '#fff4e0', emissive: '#ffd9a8', glow: 1.6 }, { seg: 10, cast: false }));
    }
    air(b.box([.05, .05, 8], [-3.6, H - .35, -1], IRON, { cast: false }));
    for (const z of [-3.5, -1.5]) air(b.cylinder(.05, .06, .18, [-3.6, H - .45, z], IRON, { seg: 12, cast: false }));
  });
  b.section('furniture', 'static', () => {
    // Cast-iron columns.
    for (const x of [-2.35, 2.35]) { b.cylinder(.13, .13, H, [x, H / 2, -4.6], IRON, { seg: 16 });b.cylinder(.22, .22, .1, [x, .05, -4.6], IRON, { seg: 16 });b.solid(x, -4.6, .3, .3, H, { id: 'column', kind: 'wall' }); }
    // The lounge.
    sofa(b, -5.1, -2.6, Math.PI / 2, { color: '#6f6a63', surface: 'leather', legs: IRON });
    armchair(b, -2.1, -2.6, -Math.PI / 2, { color: '#8a7b6a', surface: 'linen' });
    coffeeTable(b, -3.6, -2.6, Math.PI / 2, 1.3, .7, { surface: 'walnut', rough: .35 });
    floorLamp(b, -5.4, -4.4);
    b.box([.5, .5, .5], [-5.2, .25, -.6], timber);b.solid(-5.2, -.6, .5, .5, .5, { id: 'side-table' });vase(b, -5.2, .5, -.6, '#3c4a48', .3);
    // The kitchen island and its stools.
    b.box([2.8, .9, .9], [3.6, .45, -2.6], { color: '#3c4a48', rough: .5 });b.box([2.9, .05, 1.1], [3.6, .925, -2.5], { surface: 'marble', rough: .2 });
    b.solid(3.6, -2.55, 2.9, 1.1, .95, { id: 'island' });
    b.lathe([[0, 0], [.16, 0], [.22, .08], [.22, .1], [0, .08]], [3, .95, -2.7], { color: '#e8e3d6', rough: .3 }, 20);
    for (const dx of [-.12, 0, .12]) b.sphere(.05, [3 + dx, 1.02, -2.7 + (dx ? .04 : -.04)], { color: dx ? '#c9a45c' : '#8aa37a', rough: .6 }, { seg: 10 });
    for (const x of [2.8, 3.6, 4.4]) {
      b.cylinder(.19, .19, .06, [x, .74, -1.62], { color: '#5a4636', rough: .5 }, { seg: 20 });
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4;b.cylinder(.015, .015, .74, [x + Math.cos(a) * .14, .37, -1.62 + Math.sin(a) * .14], IRON, { seg: 6 }); }
      b.cylinder(.16, .16, .015, [x, .3, -1.62], IRON, { seg: 16, open: true });
      b.seat(x, .78, -1.62, Math.PI);
    }
  });
  city(b, true);
  b.regions.push({ id: 'loft-floor', kind: 'court', bounds: [-2.5, -.5, 2.5, 4.5], y: 0 });
}
