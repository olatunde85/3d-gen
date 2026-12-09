/**
 * The private bathroom: a warm stone bathroom in a family home, built in code for Studio's `private-bathroom` set.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside walls x -3.5…3.5, z -3…3, 2.7 m to the ceiling):
 * - Back (z -3): the freestanding bath at (1.6, -2.15) along the wall under a frosted window, its floor-standing
 *   filler at the foot, a teak stool beside it at (1.6, -1.35) facing the bath, a plant in the corner.
 * - West (x -3.5): the walk-in shower x -3.5…-2.1, z -3…-1.3 behind a glass screen; the toilet at z .3 facing +X with
 *   its cistern boxed in against the wall; a laundry basket in the front corner.
 * - East (x 3.5): the double vanity on brass legs, two basins under round mirrors and wall lights, the heated towel
 *   rail at z 2.1.
 * - Front (z 3): the door at x -2.
 * - The floor x -2.4…2.4, z -.9…2.4 is open.
 * Walls and the ceiling are cut away when they stand between the camera and the cast.
 */
import { VenueBuilder, type Look } from './kit';

const ROOM = { minX: -3.5, maxX: 3.5, minZ: -3, maxZ: 3 }, H = 2.7;

const FLOOR: Look = { surface: 'travertine', color: '#c9bea9', rough: .45 };
const PLASTER: Look = { surface: 'plaster', color: '#ebe3d6', rough: .85 };
const STONE: Look = { surface: 'travertine', color: '#d9cfbc', rough: .4 };
const WALNUT: Look = { surface: 'walnut', color: '#7d5c42', rough: .4 };
const TEAK: Look = { surface: 'deck', color: '#9a7350', rough: .55 };
const BRASS: Look = { color: '#b8955a', rough: .3, metal: .9 };
const PORCELAIN: Look = { color: '#f5f4f0', rough: .1 };
const GLASS: Look = { color: '#dcebea', rough: .04, opacity: .2 };
const MIRROR: Look = { color: '#aebbc2', rough: .06, metal: .55, env: 1.6 };
const TOWEL: Look = { surface: 'linen', color: '#e9e2d4', rough: 1 };
const LIGHT: Look = { color: '#fff6e8', emissive: '#ffe9c8', glow: 1.3 };

export function buildPrivateBathroom(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('private-bathroom');
  b.box([ROOM.maxX - ROOM.minX, .1, ROOM.maxZ - ROOM.minZ], [0, -.05, 0], FLOOR, { cast: false });
  walls(b);
  bath(b);
  shower(b);
  toilet(b);
  vanity(b);
  b.regions.push({ id: 'bathroom-floor', kind: 'court', bounds: [-2.4, -.9, 2.4, 2.4], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: ROOM.minX + .1, maxX: ROOM.maxX - .1, minZ: ROOM.minZ + .1, maxZ: ROOM.maxZ - .1 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

function walls(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM, w = maxX - minX + .4, d = maxZ - minZ;
  b.section('wall-back', 'wall', () => {
    const z = minZ - .1;
    // Stone behind the shower and the bath, plaster between; the stone runs through the wall's thickness.
    b.box([w, H, .2], [0, H / 2, z], PLASTER);
    b.box([1.6, H, .22], [-2.9, H / 2, z], STONE);
    b.box([3, 1.1, .22], [1.6, .55, z], STONE);
    // The frosted window over the bath, its sill and frame.
    b.box([1.4, .9, .02], [1.6, 1.75, minZ + .005], { color: '#f4f6f2', emissive: '#eef4f8', glow: .55 }, { cast: false });
    b.box([1.5, .05, .12], [1.6, 1.28, minZ + .05], STONE);
    for (const y of [1.27, 2.23]) b.box([1.5, .05, .05], [1.6, y, minZ + .03], { color: '#f2efe8', rough: .5 }, { cast: false });
    for (const x of [.875, 2.325]) b.box([.05, 1, .05], [x, 1.75, minZ + .03], { color: '#f2efe8', rough: .5 }, { cast: false });
    // A candle and a folded towel on the sill.
    b.cylinder(.04, .04, .1, [1.15, 1.36, minZ + .06], { color: '#f4ecdc', rough: .8 }, { seg: 12 });
    b.box([.32, .08, .1], [2.0, 1.345, minZ + .06], TOWEL, { round: .02 });
    b.solid(0, z, w, .2, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-west', 'wall', () => {
    const x = minX - .1;
    b.box([.2, H, d], [x, H / 2, 0], PLASTER);
    b.box([.22, H, 1.7], [x, H / 2, -2.15], STONE);
    // The shower mixer and a niche with bottles.
    b.cylinder(.06, .06, .03, [minX + .015, 1.1, -2.3], BRASS, { rz: Math.PI / 2, seg: 18, cast: false });b.box([.1, .03, .03], [minX + .05, 1.1, -2.3], BRASS, { cast: false });
    b.box([.02, .35, .6], [minX + .005, 1.45, -1.75], { color: '#b6ab96', rough: .5 }, { cast: false });
    for (const [z, h] of [[-1.9, .2], [-1.78, .16], [-1.64, .22]] as const) b.cylinder(.03, .03, h, [minX + .05, 1.3 + h / 2, z], { color: '#e9e4da', rough: .3 }, { seg: 10, cast: false });
    // The paper holder by the toilet.
    b.cylinder(.055, .055, .11, [minX + .1, .7, .85], { color: '#faf8f3', rough: .8 }, { seg: 14, cast: false });b.box([.08, .015, .13], [minX + .04, .76, .85], BRASS, { cast: false });
    b.solid(x, 0, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-east', 'wall', () => {
    const x = maxX + .1;
    b.box([.2, H, d], [x, H / 2, 0], PLASTER);
    // Two round mirrors over the basins in brass rims, wall lights beside them.
    for (const z of [-.45, .45]) {
      b.cylinder(.37, .37, .015, [maxX - .02, 1.6, z], BRASS, { rz: Math.PI / 2, seg: 36, cast: false });
      b.cylinder(.35, .35, .015, [maxX - .03, 1.6, z], MIRROR, { rz: Math.PI / 2, seg: 36, cast: false });
    }
    for (const z of [-1, 0, 1]) {
      b.box([.04, .12, .06], [maxX - .02, 1.75, z], BRASS, { cast: false });
      b.cylinder(.05, .05, .2, [maxX - .09, 1.8, z], LIGHT, { seg: 14, cast: false });
    }
    // The heated towel rail with a towel over it.
    for (const z of [1.85, 2.35]) b.cylinder(.015, .015, 1.1, [maxX - .06, .85, z], BRASS, { seg: 10 });
    for (let y = .4; y < 1.4; y += .16) b.cylinder(.01, .01, .5, [maxX - .06, y, 2.1], BRASS, { rx: Math.PI / 2, seg: 8, cast: false });
    b.box([.1, .7, .44], [maxX - .06, 1.05, 2.1], TOWEL, { round: .03 });
    b.solid(x, 0, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-front', 'wall', () => {
    const z = maxZ + .1, d0 = -2.45, d1 = -1.55, dh = 2.1, trim: Look = { color: '#f2efe8', rough: .5 };
    b.box([d0 - (minX - .2), H, .2], [(minX - .2 + d0) / 2, H / 2, z], PLASTER);
    b.box([maxX + .2 - d1, H, .2], [(d1 + maxX + .2) / 2, H / 2, z], PLASTER);
    b.box([d1 - d0, H - dh, .2], [(d0 + d1) / 2, (dh + H) / 2, z], PLASTER);
    // The door, shut, in a painted frame; its brass handle and a robe on a hook.
    b.box([.88, 2.08, .05], [-2, 1.04, maxZ + .03], { color: '#e8e2d6', rough: .5 });
    b.box([.12, .02, .04], [-1.7, 1.02, maxZ - .02], BRASS, { cast: false });
    for (const x of [d0 - .03, d1 + .03]) b.box([.06, dh + .06, .24], [x, dh / 2, z], trim);
    b.box([d1 - d0 + .12, .06, .24], [-2, dh + .03, z], trim);
    b.box([.03, .03, .06], [-2, 1.75, maxZ - .02], BRASS, { cast: false });b.box([.34, .85, .08], [-2, 1.3, maxZ - .06], TOWEL, { round: .04 });
    b.solid((minX - .2 + d0) / 2, z, d0 - minX + .2, .2, H, { id: 'wall', kind: 'wall' });b.solid((d1 + maxX + .2) / 2, z, maxX + .2 - d1, .2, H, { id: 'wall', kind: 'wall' });
  });
  b.section('ceiling', 'ceiling', () => {
    const air = <T extends { userData: Record<string, unknown> }>(m: T) => { m.userData.ceiling = true;return m; };
    air(b.box([w, .1, d + .4], [0, H + .05, 0], { color: '#f3eee6', rough: .9 }, { cast: false }));
    for (const [x, z] of [[-2.8, -2.2], [1.6, -2.1], [0, 0], [2.6, 0], [-1.2, 1.8]] as const) air(b.cylinder(.07, .07, .02, [x, H - .01, z], LIGHT, { seg: 14, cast: false }));
  });
}

/** The freestanding bath under the window, its filler, a bath tray, the stool and the plant. */
function bath(b: VenueBuilder) {
  b.section('bath', 'static', () => {
    const x = 1.6, z = -2.15;
    b.box([1.7, .58, .8], [x, .29, z], PORCELAIN, { round: .22 });
    // The hollow, shaded, inside the rim.
    b.box([1.36, .01, .46], [x, .586, z], { color: '#b9c4c5', rough: .08 }, { cast: false, round: .004 });
    b.box([.16, .03, .84], [x + .35, .6, z], TEAK, { cast: false });
    b.cylinder(.035, .035, .08, [x + .32, .66, z - .2], { color: '#f4ecdc', rough: .8 }, { seg: 12, cast: false });
    // The filler stands on the floor at the foot of the bath.
    b.cylinder(.025, .03, .95, [x + 1.05, .475, z], BRASS, { seg: 12 });
    b.box([.24, .03, .03], [x + .94, .94, z], BRASS);b.cylinder(.03, .04, .03, [x + 1.05, .015, z], BRASS, { seg: 12 });
    b.solid(x, z, 1.7, .8, .6, { id: 'bath' });
    // The teak stool beside the bath, a towel on it.
    const sx = x, sz = -1.35;
    b.box([.42, .04, .3], [sx, .44, sz], TEAK);
    for (const dx of [-.17, .17]) b.box([.04, .42, .26], [sx + dx, .21, sz], TEAK);
    b.box([.3, .04, .22], [sx + .02, .48, sz], TOWEL, { round: .015 });
    b.seat(sx, .48, sz, Math.PI);
    b.solid(sx, sz, .42, .3, .46, { id: 'stool' });
    // The plant in the corner by the bath.
    b.cylinder(.17, .14, .38, [3.1, .19, -2.6], { color: '#d9d2c4', rough: .6 }, { seg: 18 });
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, r = .06 + (i % 3) * .04;
      b.box([.09, .45 + (i % 4) * .12, .012], [3.1 + Math.cos(a) * r, .65 + (i % 3) * .08, -2.6 + Math.sin(a) * r], { color: '#4f7a4a', rough: .7 }, { ry: a, rz: Math.cos(a) * .3, rx: Math.sin(a) * .3 });
    }
    b.solid(3.1, -2.6, .4, .4, 1, { id: 'plant' });
  });
}

/** The walk-in shower: a stone tray, the glass screen, the rain head on its arm and a mat outside it. */
function shower(b: VenueBuilder) {
  b.section('shower', 'static', () => {
    const { minX, minZ } = ROOM;
    b.box([1.4, .03, 1.7], [-2.8, .015, -2.15], { surface: 'travertine', color: '#b8ad98', rough: .5 }, { cast: false });
    b.box([.6, .006, .04], [-2.8, .032, -2.6], BRASS, { cast: false });
    b.box([.012, 2, 1.1], [-2.1, 1.04, -2.45], GLASS, { cast: false });
    b.box([.03, .03, 1.1], [-2.1, 2.05, -2.45], BRASS, { cast: false });b.box([.03, .03, .03], [-2.1, .045, -2.45], BRASS, { cast: false });
    b.box([.02, .02, .9], [-2.1, 2.05, minZ + .45], BRASS, { cast: false });
    b.cylinder(.012, .012, .45, [minX + .45, 2.3, minZ + .22], BRASS, { rx: Math.PI / 2, seg: 8, cast: false });
    b.cylinder(.15, .15, .02, [minX + .45, 2.28, minZ + .45], BRASS, { seg: 24, cast: false });
    b.box([.5, .012, .8], [-1.75, .006, -1.5], TOWEL, { cast: false });
    b.solid(-2.1, -2.45, .05, 1.1, 2, { id: 'glass' });
  });
}

/** The toilet against the west wall, its cistern boxed in under a stone shelf; the laundry basket. */
function toilet(b: VenueBuilder) {
  b.section('toilet', 'static', () => {
    const { minX } = ROOM, z = .3;
    b.box([.24, .85, 1.1], [minX + .12, .425, z], PLASTER);b.box([.28, .04, 1.14], [minX + .14, .87, z], STONE);
    b.box([.01, .14, .22], [minX + .245, .65, z], BRASS, { cast: false });
    b.lathe([[0, 0], [.14, 0], [.13, .18], [.18, .37], [.19, .4], [0, .4]], [minX + .55, 0, z], PORCELAIN, 20);
    b.box([.3, .3, .3], [minX + .36, .25, z], PORCELAIN, { round: .06 });
    b.cylinder(.19, .19, .03, [minX + .55, .415, z], { color: '#fbfaf7', rough: .25 }, { seg: 20 });
    b.seat(minX + .5, .44, z, Math.PI / 2);
    b.solid(minX + .35, z, .7, .5, .45, { id: 'toilet' });
    // A vase on the shelf, the laundry basket in the corner.
    b.cylinder(.05, .04, .18, [minX + .14, .98, z + .35], { color: '#5d6f66', rough: .4 }, { seg: 14 });
    b.cylinder(.22, .2, .55, [-3.1, .275, 2.5], { color: '#b49a72', rough: .9 }, { seg: 20 });
    b.cylinder(.23, .23, .03, [-3.1, .565, 2.5], { color: '#a68b63', rough: .9 }, { seg: 20 });
    b.solid(-3.1, 2.5, .46, .46, .58, { id: 'basket' });
  });
}

/** The double vanity on the east wall: a walnut cabinet on brass legs, a stone top, two basins and their taps. */
function vanity(b: VenueBuilder) {
  b.section('vanity', 'static', () => {
    const x = ROOM.maxX - .28;
    b.box([.55, .55, 1.8], [x, .575, 0], WALNUT);
    for (const z of [-.45, .45]) b.box([.01, .4, .82], [x - .28, .575, z], WALNUT, { cast: false });
    for (const z of [-.45, .45]) b.box([.015, .03, .2], [x - .29, .78, z], BRASS, { cast: false });
    for (const [dx, z] of [[-.22, -.85], [-.22, .85], [.22, -.85], [.22, .85]] as const) b.cylinder(.018, .015, .3, [x + dx, .15, z], BRASS, { seg: 10 });
    b.box([.58, .04, 1.9], [x, .87, 0], STONE);
    for (const z of [-.45, .45]) {
      b.lathe([[0, 0], [.1, 0], [.17, .05], [.19, .14], [.18, .145], [.15, .06], [0, .05]], [x - .03, .89, z], PORCELAIN, 22);
      b.cylinder(.015, .018, .24, [x + .2, 1.01, z], BRASS, { seg: 12 });b.box([.16, .025, .03], [x + .13, 1.12, z], BRASS);
    }
    // A soap dish, folded hand towels, a small tray.
    b.box([.1, .02, .14], [x + .14, .9, 0], { color: '#3f4a46', rough: .3 }, { cast: false });
    b.box([.22, .1, .3], [x + .1, .94, .82], TOWEL, { round: .02 });
    b.solid(x, 0, .58, 1.9, .9, { id: 'vanity' });
    // The bath mat in front of the vanity.
    b.box([.6, .012, 1.1], [x - .65, .006, 0], TOWEL, { cast: false });
  });
}
