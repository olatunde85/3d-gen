/**
 * Two studio sets built in code for Studio's `portrait` and `runway`.
 *
 * Plan (metres, Studio's frame; the floor is at y 0; the camera side, +Z, is open):
 * - The portrait: a photographer's daylight studio, inside walls x -7…7, z -5…6, 4.8 m high. A paper backdrop on a
 *   roll against the back wall (z -5) behind a plaster portico (columns at x ±3.2, z -3.5); a tall steel window along
 *   the west wall; a softbox and a reflector on stands, a camera on a tripod, a stool, a window bench, a clothes rail
 *   on the east wall, the plinth with a bronze sphere at (-2.6, 0.5), plants, oak beams and a skylight.
 *   The open floor x -2.5…2.5, z -2.5…3 is kept clear for the cast. Kept lean: it is the set every new film opens on.
 * - The runway ("After hours"): a fashion show in an old hall at night, inside walls x -8…8, z -12…15, 7 m high.
 *   The runway runs along x -0.83…0.83 from the lit doorway in the backdrop (z -12) to its end at z 13.4, level with
 *   the floor; two rows of audience benches on each side face it (x ±2, ±3); lighting trusses run overhead.
 * Walls and ceilings are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { GLASS, IRON } from './architecture';
import { painting, plant } from './furniture';
import { neonSign } from './neon';

type StudioId = 'portrait' | 'runway';

export function buildStudio(id: StudioId, opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder(id);
  if (id === 'portrait') portrait(b);else runway(b);
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = id === 'portrait' ? { minX: -6.7, maxX: 6.7, minZ: -4.7, maxZ: 6 } : { minX: -7.7, maxX: 7.7, minZ: -11.7, maxZ: 15 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  if (id === 'runway') {
    g.userData.viewDistance = [18, 70];
    for (const z of [-8, 0, 8]) { const l = new THREE.PointLight('#ffe9c8', 14, 14, 2);l.position.set(0, 5.4, z);g.add(l); }
  }
  return b;
}

const air = (m: THREE.Mesh) => { m.userData.ceiling = true;return m; };
function wallRun(b: VenueBuilder, name: string, size: number[], pos: number[], look: Look, run?: () => void) {
  b.section(name, 'wall', () => { b.box(size, pos, look);b.solid(pos[0], pos[2], size[0], size[2], size[1], { id: 'wall', kind: 'wall' });run?.(); });
}

// ——— The portrait ———

const PH = 4.8;
const PLASTER: Look = { surface: 'plaster', color: '#d8d0c3', rough: .9 };
const COLUMN: Look = { surface: 'plaster', color: '#c6c0b4', rough: .85 };
const PAPER: Look = { color: '#9d968b', rough: 1, side: 'double' };
const OAK: Look = { surface: 'oak', color: '#b9976c', rough: .55 };
const LINEN = '#e9e2d3';
const BLACK: Look = { color: '#1c1d1f', rough: .5, metal: .3 };

function portrait(b: VenueBuilder) {
  wallRun(b, 'wall-back', [14.4, PH, .2], [0, PH / 2, -5.1], PLASTER, () => {
    // The paper backdrop on its roll, swept down onto the floor.
    b.box([5.4, 3.1, .02], [0, 2.05, -4.98], PAPER, { cast: false });
    const sweep = new THREE.CylinderGeometry(.5, .5, 5.4, 10, 1, true, Math.PI, Math.PI / 2);sweep.rotateZ(Math.PI / 2);sweep.translate(0, .5, -4.47);
    b.mesh(sweep, PAPER, { cast: false });
    b.box([5.4, .006, .9], [0, .003, -4.02], PAPER, { cast: false });
    b.cylinder(.1, .1, 5.7, [0, 3.65, -4.9], PAPER, { rz: Math.PI / 2, seg: 14 });
  });
  wallRun(b, 'wall-east', [.2, PH, 11.4], [7.1, PH / 2, .5], PLASTER, () => {
    painting(b, 6.98, 2.5, 2.6, -Math.PI / 2, 1.3, 1, 7);
  });
  wallRun(b, 'wall-west', [.2, .6, 11.4], [-7.1, .3, .5], PLASTER, () => {
    // The tall north window: plaster around a steel grid.
    b.box([.2, .8, 11.4], [-7.1, PH - .4, .5], PLASTER);
    for (const [z, w] of [[-4.6, 1.2], [5.1, 1.8]] as const) b.box([.2, 3.4, w], [-7.1, 2.3, z], PLASTER);
    b.box([.04, 3.4, 8], [-7.08, 2.3, 0], GLASS, { cast: false });
    for (let k = 0; k <= 8; k++) b.box([.07, 3.4, .06], [-7.04, 2.3, -4 + k], IRON);
    for (const y of [.62, 1.75, 2.9, 3.98]) b.box([.07, .06, 8], [-7.04, y, 0], IRON);
    // Daylight beyond the glass.
    b.box([.05, 6, 14], [-9.5, 2.4, 0], { color: '#eef1ee', emissive: '#eef1ea', glow: .9 }, { cast: false });
  });
  b.section('ceiling', 'ceiling', () => {
    air(b.box([14.4, .2, 11.4], [0, PH + .1, .5], { surface: 'plaster', color: '#ece6dc', rough: .9 }, { cast: false }));
    for (let x = -6; x <= 6; x += 2) air(b.box([.22, .3, 11.4], [x, PH - .15, .5], OAK, { cast: false }));
    air(b.box([3, .04, 2.2], [1, PH - .02, -.5], { color: '#f6f8f6', emissive: '#f4f6f2', glow: 1 }, { cast: false }));
  });
  b.section('studio', 'static', () => {
    b.box([14.4, .05, 11.4], [0, -.025, .5], { surface: 'concrete', color: '#cbc3b6', rough: .65 }, { cast: false });
    // The stands holding the backdrop roll, the window sill.
    for (const x of [-2.95, 2.95]) b.cylinder(.025, .025, 3.75, [x, 1.88, -4.9], IRON, { seg: 8 });
    b.box([.36, .05, 8.2], [-6.88, .62, 0], OAK);
    // A clothes rail with the day's looks.
    b.cylinder(.02, .02, 2.4, [6.45, 1.7, -1], IRON, { rx: Math.PI / 2, seg: 8 });
    for (const z of [-2.2, .2]) b.cylinder(.02, .02, 1.7, [6.45, .85, z], IRON, { seg: 8 });
    for (const [z, c, h] of [[-1.8, LINEN, 1.05], [-1.4, '#2f3a4a', .95], [-1, '#b98f6a', 1.15], [-.6, '#2f3a4a', .9], [-.2, LINEN, 1.1]] as const) b.box([.48, h, .09], [6.45, 1.65 - h / 2, z], { surface: 'linen', color: c, rough: 1 }, { round: .03 });
    // The plaster portico framing the backdrop.
    for (const x of [-3.2, 3.2]) {
      b.box([.75, 3.8, .75], [x, 1.9, -3.5], COLUMN);b.box([.95, .2, .95], [x, .1, -3.5], COLUMN);b.box([.95, .16, .95], [x, 3.62, -3.5], COLUMN);
      b.solid(x, -3.5, .75, .75, 3.8, { id: 'column', kind: 'wall' });
    }
    b.box([7.2, .6, .75], [0, 4, -3.5], COLUMN);
    // The plinth with the bronze sphere.
    b.box([1, .8, 1], [-2.6, .4, .5], COLUMN);b.sphere(.32, [-2.6, 1.12, .5], { color: '#817366', rough: .35, metal: .2 }, { seg: 32 });
    b.solid(-2.6, .5, 1, 1, 1.45, { id: 'plinth' });
    // The softbox and the reflector on stands, both turned to the middle of the floor.
    stand(b, 3.6, 1.4, 2.1, () => {
      b.box([.95, .95, .4], [0, 0, -.1], { color: '#3a3c40', rough: .8 });b.box([.9, .9, .02], [0, 0, .11], { color: '#fbf8f2', emissive: '#fff6e6', glow: 1.1 }, { cast: false });
    });
    stand(b, -3.7, 2.2, 1.4, () => {
      b.cylinder(.55, .55, .02, [0, 0, 0], { color: '#e0e2e4', rough: .25, metal: .8 }, { rx: Math.PI / 2, seg: 28 });
    });
    // The camera on its tripod.
    stand(b, 4.4, 3.6, 1.45, () => {
      b.box([.16, .11, .1], [0, .05, 0], BLACK);b.cylinder(.04, .045, .12, [0, .04, .1], BLACK, { rx: Math.PI / 2, seg: 12 });
    });
    // A wooden stool for sitting portraits.
    b.cylinder(.2, .2, .04, [1.4, .66, -1.8], OAK, { seg: 20 });
    for (const [dx, dz] of [[-.13, -.13], [.13, -.13], [-.13, .13], [.13, .13]] as const) b.box([.035, .64, .035], [1.4 + dx, .32, -1.8 + dz], OAK);
    b.seat(1.4, .68, -1.8, 0);b.solid(1.4, -1.8, .4, .4, .68, { id: 'stool' });
    // The window bench.
    b.box([.6, .42, 3.4], [-6.55, .21, 1.6], OAK);b.box([.56, .1, 3.3], [-6.55, .47, 1.6], { surface: 'linen', color: LINEN, rough: 1 }, { round: .04 });
    for (const z of [.7, 1.6, 2.5]) b.seat(-6.5, .52, z, Math.PI / 2);
    b.solid(-6.55, 1.6, .6, 3.4, .52, { id: 'bench' });
    // A side table with a vase, plants in the corners.
    b.cylinder(.3, .3, .04, [-5.9, .55, -1.2], OAK, { seg: 20 });b.cylinder(.05, .05, .55, [-5.9, .27, -1.2], OAK, { seg: 8 });b.lathe([[0, 0], [.08, 0], [.1, .12], [.06, .26], [.05, .3], [0, .3]], [-5.9, .57, -1.2], COLUMN, 16);
    b.solid(-5.9, -1.2, .6, .6, .9, { id: 'side-table' });
    plant(b, -5.9, -4.2, 2.1);plant(b, 6.2, -4.2, 1.7);plant(b, 6.2, 4.6, 1.4);
  });
  b.regions.push(
    { id: 'studio-floor', kind: 'court', bounds: [-2.5, -2.5, 2.5, 3], y: 0 },
    { id: 'studio-walk', kind: 'walkway', bounds: [-5.5, 3.6, 5.5, 4.6], y: 0 },
  );
}

/** A tripod stand at (x, z), its head at height h turned towards the middle of the floor. */
function stand(b: VenueBuilder, x: number, z: number, h: number, head: () => void) {
  for (let k = 0; k < 3; k++) { const a = k * 2.094;b.box([.025, .93, .025], [x + Math.cos(a) * .11, .45, z + Math.sin(a) * .11], IRON, { rx: -Math.sin(a) * .24, rz: Math.cos(a) * .24 }); }
  b.cylinder(.03, .03, .08, [x, .9, z], IRON, { seg: 10 });b.cylinder(.018, .018, h - .85, [x, .85 + (h - .85) / 2, z], IRON, { seg: 8 });
  b.at(x, h, z, Math.atan2(-x, -z), head);
  b.solid(x, z, .5, .5, h, { id: 'stand' });
}

// ——— The runway ———

const RZ0 = -11.6, RZ1 = 13.4, RL = RZ1 - RZ0, RC = (RZ0 + RZ1) / 2;
const RH = 7;
const HALL: Look = { surface: 'brick', color: '#4a3d36', rough: .95 };
const STEEL: Look = { color: '#2b2e33', rough: .45, metal: .6 };
const WARM: Look = { color: '#fff1da', emissive: '#ffe6bf', glow: 1.4 };

function runway(b: VenueBuilder) {
  b.section('floor', 'static', () => {
    b.box([16.4, .05, 27.4], [0, -.025, 1.5], { surface: 'concrete', color: '#25272b', rough: .45 }, { cast: false });
    b.box([1.65, .012, RL], [0, .006, RC], { color: '#2d3035', rough: .18, metal: .2 }, { cast: false });
    for (const x of [-.85, .85]) b.box([.03, .014, RL], [x, .008, RC], WARM, { cast: false });
    b.box([1.7, .014, .04], [0, .008, RZ1], WARM, { cast: false });
  });
  wallRun(b, 'wall-back', [16.4, RH, .3], [0, RH / 2, -12.15], { color: '#121317', rough: .6 }, () => {
    // The lit doorway the models step out of, the show's name above it, light bars either side.
    b.box([2.4, 3.3, .05], [0, 1.65, -11.98], { color: '#050506', rough: 1 }, { cast: false });
    for (const x of [-1.25, 1.25]) b.box([.08, 3.4, .06], [x, 1.7, -11.96], WARM, { cast: false });
    b.box([2.58, .08, .06], [0, 3.4, -11.96], WARM, { cast: false });
    b.panel(5, .8, [0, 4.6, -11.95], neonSign('AFTER HOURS', '#ffe0b0'));
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) b.box([.05, 4.6 - k * .5, .05], [s * (2.4 + k * .9), 2.3 - k * .25, -11.96], WARM, { cast: false });
  });
  for (const s of [-1, 1]) wallRun(b, s < 0 ? 'wall-west' : 'wall-east', [.3, RH, 27.4], [s * 8.15, RH / 2, 1.5], HALL, () => {
    // Tall factory windows onto the night.
    for (let z = -9; z <= 12; z += 4.2) {
      b.box([.05, 3.6, 2.4], [s * 7.99, 4, z], { color: '#14203a', emissive: '#1d2d4c', glow: .35 }, { cast: false });
      for (const dz of [-.6, 0, .6]) b.box([.06, 3.6, .05], [s * 7.97, 4, z + dz], STEEL);
      for (const dy of [-.9, 0, .9]) b.box([.06, .05, 2.4], [s * 7.97, 4 + dy, z], STEEL);
    }
  });
  b.section('ceiling', 'ceiling', () => {
    air(b.box([16.4, .2, 27.4], [0, RH + .1, 1.5], { color: '#16171a', rough: .9 }, { cast: false }));
    for (let z = -10; z <= 14; z += 4) air(b.box([16, .4, .2], [0, RH - .2, z], STEEL, { cast: false }));
    // Lighting trusses along the runway, spotlights hanging under them.
    for (const x of [-1.8, 1.8]) {
      for (const dy of [0, .5]) for (const dx of [-.22, .22]) air(b.box([.05, .05, RL], [x + dx, 5.6 + dy, RC], STEEL, { cast: false }));
      for (let z = RZ0; z <= RZ1; z += 1) air(b.box([.04, .5, .04], [x, 5.85, z], STEEL, { cast: false }));
      for (let z = RZ0 + 1.2; z < RZ1; z += 2.5) {
        air(b.cylinder(.13, .1, .32, [x - Math.sign(x) * .15, 5.32, z], BLACK, { rz: Math.sign(x) * .5, seg: 12 }));
        air(b.cylinder(.1, .1, .02, [x - Math.sign(x) * .23, 5.17, z], WARM, { rz: Math.sign(x) * .5, seg: 12, cast: false }));
      }
    }
    for (const z of [-10, 4]) for (const x of [-1.8, 1.8]) air(b.box([.06, RH - 5.6, .06], [x, 5.6 + (RH - 5.6) / 2, z], STEEL, { cast: false }));
  });
  b.section('audience', 'static', () => {
    // Two rows of benches each side, facing the runway, with aisles between blocks.
    for (const s of [-1, 1]) for (const x of [2, 3]) for (const z0 of [-9.6, -4.2, 1.2, 6.6]) {
      const n = 7, pitch = .62, len = n * pitch, cz = z0 + len / 2;
      b.box([.5, .1, len], [s * x, .44, cz], { surface: 'velvet', color: '#2b2c33', rough: .9 }, { round: .03 });
      for (const dz of [-len / 2 + .2, len / 2 - .2]) b.box([.42, .4, .05], [s * x, .2, cz + dz], STEEL);
      for (let i = 0; i < n; i++) {
        const z = z0 + (i + .5) * pitch;
        b.seat(s * x, .5, z, s < 0 ? Math.PI / 2 : -Math.PI / 2);
        if ((i + x) % 3 === 0) b.box([.15, .01, .21], [s * x, .5, z], { color: '#f2ede2', rough: .8 }, { cast: false, rz: .1 });
      }
      b.solid(s * x, cz, .5, len, .55, { id: 'bench' });
    }
    // Floor lights at the runway's end.
    for (const x of [-1.3, 1.3]) { b.cylinder(.16, .2, .3, [x, .15, RZ1 + .4], BLACK, { seg: 14 });b.cylinder(.13, .13, .02, [x, .31, RZ1 + .4], WARM, { seg: 14, cast: false });b.solid(x, RZ1 + .4, .4, .4, .32, { id: 'floor-light' }); }
  });
  b.regions.push(
    { id: 'runway', kind: 'walkway', bounds: [-.8, RZ0 + .2, .8, RZ1], y: 0 },
  );
}
