/**
 * The public restroom: a clean washroom in a city building by day, built in code for Studio's `public-restroom` set.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside walls x -4…4, z -3.5…3.5, 2.8 m to the ceiling):
 * - Back (z -3.5), west half: three toilet stalls x -4…-.4, 1.5 m deep, laminate partitions on steel feet; the east
 *   stall's door stands open, the other two are shut.
 * - East (x 4): the vanity counter z -2.6…1 with three basins under one long mirror, soap dispensers and a hand dryer.
 * - West (x -4): two urinals at z -.2 and 1.2 with a privacy screen between them.
 * - Front (z 3.5): the entrance door at x 2.4; a bin by the counter.
 * - The floor x -2.6…2.6, z -1.6…3 is open for entrances and conversations at the mirror.
 * Walls and the ceiling are cut away when they stand between the camera and the cast.
 */
import { VenueBuilder, type Look } from './kit';

const ROOM = { minX: -4, maxX: 4, minZ: -3.5, maxZ: 3.5 }, H = 2.8, TILE_H = 1.5;

const FLOOR: Look = { surface: 'tile-white', color: '#a9aeaa', rough: .4 };
const TILE: Look = { surface: 'tile-white', color: '#e2ebe8', rough: .3 };
const PAINT: Look = { surface: 'plaster', color: '#e4e7e3', rough: .85 };
const LAMINATE: Look = { color: '#5d7876', rough: .45 };
const STEEL: Look = { surface: 'brushed', color: '#b8bec1', rough: .3, metal: .85 };
const PORCELAIN: Look = { color: '#f4f4f0', rough: .12 };
const BOWL: Look = { color: '#c9d1d0', rough: .15 };
const COUNTER: Look = { surface: 'marble-grey', color: '#8e9492', rough: .2 };
const MIRROR: Look = { color: '#aebbc2', rough: .06, metal: .55, env: 1.6 };
const DARK: Look = { color: '#26292b', rough: .5 };
const LIGHT: Look = { color: '#f6f6f2', emissive: '#f4f8ff', glow: 1 };

export function buildPublicRestroom(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('public-restroom');
  b.box([ROOM.maxX - ROOM.minX, .1, ROOM.maxZ - ROOM.minZ], [0, -.05, 0], FLOOR, { cast: false });
  b.cylinder(.07, .07, .006, [0, .003, -.6], STEEL, { seg: 14, cast: false });
  walls(b);
  stalls(b);
  vanity(b);
  b.regions.push({ id: 'restroom-floor', kind: 'court', bounds: [-2.6, -1.6, 2.6, 3], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: ROOM.minX + .1, maxX: ROOM.maxX - .1, minZ: ROOM.minZ + .1, maxZ: ROOM.maxZ - .1 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

/** A wall: painted above, tiled to 1.5 m; the tiles run through its thickness so they hide with it. */
function wall(b: VenueBuilder, len: number, at: (y: number) => number[], alongX: boolean, from = 0, to = H) {
  const size = (h: number, d: number) => alongX ? [len, h, d] : [d, h, len];
  if (to > TILE_H) b.box(size(to - Math.max(from, TILE_H), .2), at((Math.max(from, TILE_H) + to) / 2), PAINT);
  if (from < TILE_H) b.box(size(Math.min(to, TILE_H) - from, .22), at((from + Math.min(to, TILE_H)) / 2), TILE);
}

function walls(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM, w = maxX - minX + .4, d = maxZ - minZ;
  b.section('wall-back', 'wall', () => {
    wall(b, w, (y) => [0, y, minZ - .1], true);
    b.box([w, .04, .23], [0, TILE_H, minZ - .1], STEEL, { cast: false });
    b.solid(0, minZ - .1, w, .2, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-west', 'wall', () => {
    const x = minX - .1;
    wall(b, d, (y) => [x, y, 0], false);
    b.box([.23, .04, d], [x, TILE_H, 0], STEEL, { cast: false });
    // The urinals, their flush valves and the screen between them.
    for (const z of [-.2, 1.2]) {
      b.box([.3, .62, .4], [minX + .15, .82, z], PORCELAIN, { round: .1 });
      b.box([.02, .42, .28], [minX + .3, .8, z], BOWL, { cast: false });
      b.cylinder(.018, .018, .45, [minX + .07, 1.35, z], STEEL, { seg: 10 });b.box([.1, .06, .06], [minX + .08, 1.58, z], STEEL);
    }
    b.box([.55, 1.1, .03], [minX + .28, 1.05, .5], LAMINATE, { round: .01 });
    b.solid(x, 0, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-east', 'wall', () => {
    const x = maxX + .1;
    wall(b, d, (y) => [x, y, 0], false);
    // One long mirror over the counter in a steel frame, a soap dispenser over each basin, the hand dryer.
    b.box([.02, 1.05, 3.3], [maxX - .01, 1.62, -.8], MIRROR, { cast: false });
    for (const y of [1.08, 2.16]) b.box([.04, .04, 3.36], [maxX - .02, y, -.8], STEEL, { cast: false });
    for (const z of [-2.47, .87]) b.box([.04, 1.12, .04], [maxX - .02, 1.62, z], STEEL, { cast: false });
    for (const z of [-2, -.8, .4]) b.box([.1, .16, .09], [maxX - .05, .98, z + .28], STEEL, { round: .02 });
    b.box([.2, .3, .3], [maxX - .1, 1.2, 1.9], { color: '#e9eaea', rough: .3, metal: .3 }, { round: .05 });b.box([.08, .02, .16], [maxX - .14, 1.04, 1.9], DARK, { cast: false });
    b.solid(x, 0, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-front', 'wall', () => {
    const z = maxZ + .1, d0 = 1.95, d1 = 2.85, dh = 2.1;
    wall(b, d0 - (minX - .2), (y) => [(minX - .2 + d0) / 2, y, z], true);
    wall(b, maxX + .2 - d1, (y) => [(d1 + maxX + .2) / 2, y, z], true);
    wall(b, d1 - d0, (y) => [(d0 + d1) / 2, y, z], true, dh, H);
    // The door, shut, in a steel frame; its push plate and kick plate.
    b.box([.88, 2.08, .05], [2.4, 1.04, maxZ + .02], LAMINATE);
    b.box([.1, .3, .01], [2.0 + .12, 1.15, maxZ - .01], STEEL, { cast: false });b.box([.84, .25, .01], [2.4, .14, maxZ - .01], STEEL, { cast: false });
    for (const x of [d0 - .02, d1 + .02]) b.box([.04, dh + .04, .24], [x, dh / 2, z], STEEL);
    b.box([d1 - d0 + .08, .04, .24], [2.4, dh + .02, z], STEEL);
    b.solid((minX - .2 + d0) / 2, z, d0 - minX + .2, .2, H, { id: 'wall', kind: 'wall' });b.solid((d1 + maxX + .2) / 2, z, maxX + .2 - d1, .2, H, { id: 'wall', kind: 'wall' });
  });
  b.section('ceiling', 'ceiling', () => {
    const air = <T extends { userData: Record<string, unknown> }>(m: T) => { m.userData.ceiling = true;return m; };
    air(b.box([maxX - minX + .4, .1, d + .4], [0, H + .05, 0], { color: '#eef0ec', rough: .9 }, { cast: false }));
    for (const [x, z] of [[-2.2, -2.75], [-2.2, .4], [1.4, -1.6], [1.4, 1.6]] as const) air(b.box([1.2, .03, .6], [x, H - .015, z], LIGHT, { cast: false }));
    air(b.box([.4, .03, .4], [0, H - .015, 2.6], { color: '#cfd3d2', rough: .6 }, { cast: false }));
  });
}

/** Three toilet stalls along the back wall: partitions, pilasters, doors and the toilets inside. */
function stalls(b: VenueBuilder) {
  b.section('stalls', 'static', () => {
    const z0 = ROOM.minZ, z1 = z0 + 1.5, y0 = .15, y1 = 1.95, h = y1 - y0;
    for (const x of [-2.8, -1.6, -.4]) {
      b.box([.03, h, 1.5], [x, y0 + h / 2, z0 + .75], LAMINATE);
      for (const z of [z0 + .3, z1 - .05]) b.cylinder(.02, .02, y0, [x, y0 / 2, z], STEEL, { seg: 8 });
    }
    b.box([3.6, .04, .05], [-2.2, y1 + .02, z1], STEEL);
    [-3.4, -2.2, -1].forEach((c, i) => {
      for (const s of [-1, 1]) {
        b.box([.29, h, .03], [c + s * .445, y0 + h / 2, z1], LAMINATE);
        b.cylinder(.02, .02, y0, [c + s * .445, y0 / 2, z1], STEEL, { seg: 8 });
      }
      if (i < 2) {
        // A shut door with its latch.
        b.box([.6, h - .05, .03], [c, y0 + h / 2, z1 + .005], LAMINATE);
        b.box([.04, .1, .03], [c + .24, 1.1, z1 + .03], STEEL, { cast: false });
      } else {
        // The open door, swung in against the partition.
        b.box([.03, h - .05, .58], [c + .27, y0 + h / 2, z1 - .31], LAMINATE);
      }
      toilet(b, c, z0);
      // The paper holder on the partition.
      b.cylinder(.06, .06, .12, [c - .57, .7, z0 + .7], { color: '#f2f2ee', rough: .8 }, { rz: Math.PI / 2, seg: 14, cast: false });
      b.box([.03, .04, .16], [c - .58, .77, z0 + .7], STEEL, { cast: false });
    });
    b.solid(-3.4, z0 + .75, 1.2, 1.5, y1, { id: 'stall' });b.solid(-2.2, z0 + .75, 1.2, 1.5, y1, { id: 'stall' });
    b.solid(-1, z0 + .4, .5, .7, .9, { id: 'toilet' });
  });
}

function toilet(b: VenueBuilder, x: number, wallZ: number) {
  const z = wallZ + .45;
  b.lathe([[0, 0], [.15, 0], [.14, .18], [.19, .36], [.2, .4], [0, .4]], [x, 0, z], PORCELAIN, 20);
  b.box([.32, .32, .2], [x, .24, wallZ + .14], PORCELAIN, { round: .05 });
  b.cylinder(.2, .2, .025, [x, .415, z], { color: '#f9f9f6', rough: .3 }, { seg: 20 });
  b.box([.36, .05, .06], [x, .44, wallZ + .2], { color: '#f9f9f6', rough: .3 });
  b.cylinder(.018, .018, .5, [x, .68, wallZ + .05], STEEL, { seg: 10 });b.box([.1, .06, .07], [x + .05, .95, wallZ + .06], STEEL);
}

/** The vanity counter on the east wall, three basins with sensor taps, and the bin. */
function vanity(b: VenueBuilder) {
  b.section('vanity', 'static', () => {
    const x = ROOM.maxX - .3;
    b.box([.6, .08, 3.4], [x, .86, -.8], COUNTER);
    b.box([.03, .16, 3.4], [x - .29, .74, -.8], COUNTER, { cast: false });
    for (const z of [-2.4, .8]) b.cylinder(.025, .025, .82, [x - .22, .41, z], STEEL, { seg: 10 });
    for (const z of [-2, -.8, .4]) {
      b.lathe([[0, 0], [.08, 0], [.16, .06], [.2, .15], [.185, .155], [.14, .08], [0, .065]], [x - .02, .9, z], PORCELAIN, 22);
      b.cylinder(.02, .022, .2, [x + .2, 1, z], STEEL, { seg: 12 });b.box([.14, .03, .035], [x + .14, 1.1, z], STEEL);
    }
    b.cylinder(.19, .17, .62, [ROOM.maxX - .35, .31, 2.6], STEEL, { seg: 20 });b.cylinder(.2, .2, .03, [ROOM.maxX - .35, .63, 2.6], DARK, { seg: 20, cast: false });
    b.solid(x, -.8, .6, 3.4, .9, { id: 'counter' });
  });
}
