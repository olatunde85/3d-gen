/**
 * Homes built in code for Studio: the `dining-room`.
 *
 * Plan (metres, Studio's frame; the floor is at y 0; the +Z side is open to the camera):
 * - The dining room at sunset, inside walls x -6…6, z -5.5…6, 3 m high. The set table at (0, -3) along X with three
 *   chairs a side and one at each end, pendant lamps over it; a sideboard with a painting and candles on the back wall
 *   (z -5.5); tall windows with sheer curtains on the west wall onto the low sun; a glass-fronted cabinet on the east
 *   wall; a rug, plants, a wall of panelling below a dado rail. The open floor x -2.5…2.5, z -0.8…4 is kept clear.
 * Walls and ceilings are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { BRASS, GLASS } from './architecture';
import { chair, diningSet, painting, plant, rug, vase } from './furniture';

type HomeId = 'dining-room';

const BOUNDS: Record<HomeId, { minX: number; maxX: number; minZ: number; maxZ: number }> = {
  'dining-room': { minX: -5.7, maxX: 5.7, minZ: -5.2, maxZ: 6 },
};

export function buildHome(id: HomeId, opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder(id);
  ({ 'dining-room': dining })[id](b);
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
