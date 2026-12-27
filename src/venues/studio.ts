/**
 * The studio sets built in code for Studio's `portrait`, `runway`, `cyclorama`, `art-gallery` and `photo-loft`.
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
 * - The cyclorama: a white infinity cove, the floor sweeping up into the back wall at z -14 (far wider than the eye can see). Lights hang
 *   from a grid overhead and stand at the edges, the kit sits at the sides; the floor x -9…9, z -10…10 stays empty
 *   (vehicles, stunts and flights are reviewed on it).
 * - The art gallery: a white room x -9…9, z -6…7, 4.5 m high on a pale oak floor. Paintings on the walls, the show's
 *   title on the back wall (z -6), sculptures on plinths, a bench facing the large painting, a reception desk by the
 *   east wall, a doorway to the next room, track lights. The open floor x -3…3, z -1…4 is kept clear for the cast.
 * - The photo loft: a brick loft at sunset, inside walls x -8…8, z -6…7, 5.2 m high. Steel windows along the west wall
 *   onto the low sun; a paper backdrop on a roll against the back wall (z -6) lit by two softboxes; a leather sofa
 *   under the windows, a make-up table with a bulb mirror on the east wall, a tethering desk with a laptop, a clothes
 *   rack, a ladder, steel beams and a duct overhead. The open floor x -3…3, z -3.5…3.5 is kept clear for the cast.
 * Walls and ceilings are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { GLASS, IRON } from './architecture';
import { coffeeTable, painting, plant, rug, sofa } from './furniture';
import { neonSign } from './neon';

type StudioId = 'portrait' | 'runway' | 'cyclorama' | 'art-gallery' | 'photo-loft';

const BOUNDS: Record<StudioId, { minX: number; maxX: number; minZ: number; maxZ: number }> = {
  portrait: { minX: -6.7, maxX: 6.7, minZ: -4.7, maxZ: 6 }, runway: { minX: -7.7, maxX: 7.7, minZ: -11.7, maxZ: 15 },
  cyclorama: { minX: -19, maxX: 19, minZ: -12, maxZ: 16 }, 'art-gallery': { minX: -8.7, maxX: 8.7, minZ: -5.7, maxZ: 7 },
  'photo-loft': { minX: -7.7, maxX: 7.7, minZ: -5.7, maxZ: 7 },
};

export function buildStudio(id: StudioId, opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder(id);
  ({ portrait, runway, cyclorama, 'art-gallery': gallery, 'photo-loft': loft })[id](b);
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = BOUNDS[id];
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  if (id === 'cyclorama') g.userData.viewDistance = [40, 160];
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
/** The runway's half width: wide enough for five models side by side at its end, clear of the benches. */
const RW = 1.85;
const RH = 7;
const HALL: Look = { surface: 'brick', color: '#4a3d36', rough: .95 };
const STEEL: Look = { color: '#2b2e33', rough: .45, metal: .6 };
const WARM: Look = { color: '#fff1da', emissive: '#ffe6bf', glow: 1.4 };

function runway(b: VenueBuilder) {
  b.section('floor', 'static', () => {
    b.box([16.4, .05, 27.4], [0, -.025, 1.5], { surface: 'concrete', color: '#25272b', rough: .45 }, { cast: false });
    b.box([RW * 2 - .05, .012, RL], [0, .006, RC], { color: '#2d3035', rough: .18, metal: .2 }, { cast: false });
    for (const x of [-RW, RW]) b.box([.03, .014, RL], [x, .008, RC], WARM, { cast: false });
    b.box([RW * 2 + .03, .014, .04], [0, .008, RZ1], WARM, { cast: false });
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
    for (const x of [-RW - .55, RW + .55]) {
      for (const dy of [0, .5]) for (const dx of [-.22, .22]) air(b.box([.05, .05, RL], [x + dx, 5.6 + dy, RC], STEEL, { cast: false }));
      for (let z = RZ0; z <= RZ1; z += 1) air(b.box([.04, .5, .04], [x, 5.85, z], STEEL, { cast: false }));
      for (let z = RZ0 + 1.2; z < RZ1; z += 2.5) {
        air(b.cylinder(.13, .1, .32, [x - Math.sign(x) * .15, 5.32, z], BLACK, { rz: Math.sign(x) * .5, seg: 12 }));
        air(b.cylinder(.1, .1, .02, [x - Math.sign(x) * .23, 5.17, z], WARM, { rz: Math.sign(x) * .5, seg: 12, cast: false }));
      }
    }
    for (const z of [-10, 4]) for (const x of [-RW - .55, RW + .55]) air(b.box([.06, RH - 5.6, .06], [x, 5.6 + (RH - 5.6) / 2, z], STEEL, { cast: false }));
  });
  b.section('audience', 'static', () => {
    // Two rows of benches each side, facing the runway, with aisles between blocks.
    for (const s of [-1, 1]) for (const x of [RW + .9, RW + 1.9]) for (const z0 of [-9.6, -4.2, 1.2, 6.6]) {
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
    for (const x of [-RW - .45, RW + .45]) { b.cylinder(.16, .2, .3, [x, .15, RZ1 + .4], BLACK, { seg: 14 });b.cylinder(.13, .13, .02, [x, .31, RZ1 + .4], WARM, { seg: 14, cast: false });b.solid(x, RZ1 + .4, .4, .4, .32, { id: 'floor-light' }); }
  });
  b.regions.push(
    { id: 'runway', kind: 'walkway', bounds: [-RW + .05, RZ0 + .2, RW - .05, RZ1], y: 0 },
  );
}

// ——— The cyclorama ———

const CYC: Look = { color: '#eceae4', rough: .9, side: 'double' };

function cyclorama(b: VenueBuilder) {
  b.section('cove', 'static', () => {
    // The floor, the curve and the wall in one white sweep.
    b.box([400, .05, 211], [0, -.025, 94.5], CYC, { cast: false });
    const cove = new THREE.CylinderGeometry(3, 3, 400, 20, 1, true, Math.PI, Math.PI / 2);cove.rotateZ(Math.PI / 2);cove.translate(0, 3, -11);
    b.mesh(cove, CYC, { cast: false });
    b.box([400, 40.5, .1], [0, 22.75, -14.1], CYC, { cast: false });
    b.solid(0, -14.05, 100, .2, 16, { id: 'cove', kind: 'wall' });
  });
  b.section('grid', 'ceiling', () => {
    // The lighting grid, with soft lights hanging from it.
    for (let x = -16; x <= 16; x += 4) air(b.box([.08, .08, 26], [x, 9, -1], IRON, { cast: false }));
    for (let z = -12; z <= 10; z += 4) air(b.box([32.2, .08, .08], [0, 9, z], IRON, { cast: false }));
    for (const [x, z] of [[-8, -6], [0, -6], [8, -6], [-8, 2], [8, 2]] as const) {
      air(b.box([.04, 1.2, .04], [x, 8.4, z], IRON, { cast: false }));
      air(b.box([1.6, .3, 1.2], [x, 7.7, z], { color: '#3a3c40', rough: .8 }, { cast: false }));
      air(b.box([1.5, .02, 1.1], [x, 7.54, z], { color: '#fbf8f2', emissive: '#fff8ee', glow: 1.2 }, { cast: false }));
    }
  });
  b.section('kit', 'static', () => {
    // Big lights on stands, scrims and flags along the sides, aimed at the middle.
    for (const [x, z] of [[-12, -3], [12, -3], [-12, 5], [12, 5]] as const) stand(b, x, z, 2.6, () => {
      b.box([1.3, 1.3, .45], [0, 0, -.1], { color: '#3a3c40', rough: .8 });b.box([1.24, 1.24, .02], [0, 0, .13], { color: '#fbf8f2', emissive: '#fff6e6', glow: 1.1 }, { cast: false });
    });
    for (const [x, z] of [[-15, 0], [15, 0]] as const) {
      b.at(x, 0, z, Math.atan2(-x, -z), () => {
        b.box([2, 2.4, .03], [0, 1.6, 0], { color: '#f6f4ee', rough: 1 });for (const dx of [-1, 1]) b.cylinder(.02, .02, 2.8, [dx, 1.4, 0], IRON, { seg: 8 });
        b.box([2.1, .03, .5], [0, .02, 0], IRON);
      });
      b.solid(x, z, 2.2, .6, 2.8, { id: 'scrim' });
    }
    // Apple boxes, a director's chair and a camera on a dolly by the east side.
    for (const [x, z, h] of [[14.5, 8, .2], [14.5, 8.6, .2], [14.5, 8.3, .4]] as const) b.box([.5, .2, .3], [x, h - .1, z], { surface: 'oak', color: '#c8a77a' });
    b.solid(14.5, 8.3, .6, .9, .5, { id: 'apple-boxes' });
    b.at(12.5, 0, 9, -2.3, () => {
      for (const dx of [-.25, .25]) for (const dz of [-.2, .2]) b.box([.03, .9, .03], [dx, .45, dz], OAK, { rz: dx * .25 });
      b.box([.56, .03, .42], [0, .46, 0], { color: '#1f2a36', rough: .9 });b.box([.56, .3, .02], [0, .85, -.21], { color: '#1f2a36', rough: .9 });
      for (const dx of [-.28, .28]) b.box([.04, .04, .45], [dx, .7, 0], OAK);
      b.seat(0, .48, .02, 0);
    });
    b.solid(12.5, 9, .6, .5, 1, { id: 'chair' });
    b.box([1.2, .2, .9], [-13, .25, 8], { color: '#2b2e33', rough: .5, metal: .4 });for (const dx of [-.5, .5]) for (const dz of [-.35, .35]) b.cylinder(.08, .08, .06, [-13 + dx, .08, 8 + dz], { color: '#111' }, { rz: Math.PI / 2, seg: 10 });
    b.cylinder(.05, .05, 1.1, [-13, .9, 8], IRON, { seg: 8 });b.at(-13, 1.5, 8, Math.atan2(13, -8), () => { b.box([.3, .25, .45], [0, 0, 0], BLACK);b.cylinder(.09, .1, .25, [0, 0, .33], BLACK, { rx: Math.PI / 2, seg: 14 }); });
    b.solid(-13, 8, 1.2, .9, 1.7, { id: 'dolly' });
  });
  b.regions.push({ id: 'stage', kind: 'court', bounds: [-9, -10, 9, 10], y: 0 }, { id: 'stage-walk', kind: 'walkway', bounds: [-1, -9, 1, 12], y: 0 }, { id: 'stage-walk-east', kind: 'walkway', bounds: [3, -9, 5, 12], y: 0 });
}

// ——— The art gallery ———

const GH = 4.5;
const GALLERY_WALL: Look = { surface: 'plaster', color: '#f3f1ec', rough: .95 };
const PLINTH: Look = { color: '#f6f5f1', rough: .8 };

function gallery(b: VenueBuilder) {
  b.section('floor', 'static', () => {
    b.box([18.4, .05, 13.4], [0, -.025, .5], { surface: 'concrete', color: '#d9d6d0', rough: .4 }, { cast: false });
  });
  wallRun(b, 'wall-back', [18.4, GH, .2], [0, GH / 2, -6.1], GALLERY_WALL, () => {
    // The show's title, the large painting, the doorway to the next room.
    b.panel(3.4, .5, [-5.4, 3, -5.99], wallText('FORM / SPACE'));
    painting(b, -5.4, 1.8, -5.97, 0, 1.6, 1.1, 11);
    painting(b, 0, 2.1, -5.97, 0, 3.2, 2.1, 12);
    b.box([2, 3, .22], [5.8, 1.5, -6.1], { color: '#e8e4dc', emissive: '#fdfaf3', glow: .5 }, { cast: false });
    b.box([2.2, .12, .24], [5.8, 3.06, -6.1], GALLERY_WALL);
  });
  for (const s of [-1, 1]) wallRun(b, s < 0 ? 'wall-west' : 'wall-east', [.2, GH, 13.4], [s * 9.1, GH / 2, .5], GALLERY_WALL, () => {
    const spots = s < 0 ? [[-3.2, 1.3, 1, 13], [.4, 1.5, 1.9, 14], [3.8, 1.1, 1.4, 15]] : [[-3.2, 1.6, 1.2, 16], [.6, 1, 1.3, 17]];
    for (const [z, w, h, seed] of spots) painting(b, s * 8.97, 1.75, z, -s * Math.PI / 2, w, h, seed);
  });
  b.section('ceiling', 'ceiling', () => {
    air(b.box([18.4, .2, 13.4], [0, GH + .1, .5], { surface: 'plaster', color: '#f7f6f2', rough: .9 }, { cast: false }));
    air(b.box([12, .04, 1.4], [0, GH - .02, .5], { color: '#f6f8f6', emissive: '#f4f6f2', glow: .9 }, { cast: false }));
    // Track lights aimed at the walls.
    for (const [x0, x1, z] of [[-8, 8, -4.6], [-8, 8, 5.4]] as const) air(b.box([x1 - x0, .04, .06], [(x0 + x1) / 2, GH - .05, z], BLACK, { cast: false }));
    for (const x of [-8.2, 8.2]) air(b.box([.06, .04, 10], [x * .92, GH - .05, .4], BLACK, { cast: false }));
    for (let x = -6; x <= 6; x += 2) for (const z of [-4.6, 5.4]) air(b.cylinder(.06, .08, .22, [x, GH - .2, z], BLACK, { rx: z < 0 ? -.6 : .6, seg: 10, cast: false }));
    for (let z = -3; z <= 4; z += 2.4) for (const x of [-7.54, 7.54]) air(b.cylinder(.06, .08, .22, [x, GH - .2, z], BLACK, { rz: x < 0 ? .6 : -.6, seg: 10, cast: false }));
  });
  b.section('exhibits', 'static', () => {
    // Plinths with bronze spheres, a tall bronze form, a ring on a low plinth.
    for (const x of [-3.5, 3.5]) { b.box([1.2, 1, 1.2], [x, .5, -2.5], PLINTH);b.sphere(.42, [x, 1.42, -2.5], { color: '#8a6a48', rough: .3, metal: .7 }, { seg: 32 });b.solid(x, -2.5, 1.2, 1.2, 1.85, { id: 'plinth' }); }
    b.box([.8, .4, .8], [-6.4, .2, 2.6], PLINTH);
    b.lathe([[0, 0], [.32, 0], [.22, .6], [.38, 1.2], [.16, 1.8], [.26, 2.2], [0, 2.3]], [-6.4, .4, 2.6], { color: '#8a6a48', rough: .3, metal: .7 }, 28);
    b.solid(-6.4, 2.6, .8, .8, 2.7, { id: 'sculpture' });
    b.box([1.4, .3, 1.4], [6.2, .15, 2.2], PLINTH);
    const ring = new THREE.TorusGeometry(.7, .14, 16, 48);ring.translate(6.2, 1.15, 2.2);b.mesh(ring, { color: '#2b2b2b', rough: .4, metal: .3 });
    b.solid(6.2, 2.2, 1.4, 1.4, 2, { id: 'sculpture' });
    // The bench facing the large painting.
    b.box([2.6, .12, .55], [0, .44, -3.4], { surface: 'leather', color: '#3a2f28', rough: .55 }, { round: .04 });
    for (const dx of [-1.15, 1.15]) b.box([.08, .38, .5], [dx, .19, -3.4], CHROME_DARK);
    for (const dx of [-.75, 0, .75]) b.seat(dx, .5, -3.4, Math.PI);
    b.solid(0, -3.4, 2.6, .55, .5, { id: 'bench' });
    // The reception desk by the east wall, a plant beside it.
    b.box([.8, 1.05, 2.6], [7.6, .53, 4.8], PLINTH);b.box([.9, .04, 2.7], [7.6, 1.07, 4.8], { surface: 'oak', color: '#d2b993' });
    b.box([.03, .25, .4], [7.75, 1.22, 4.4], { color: '#14191e', emissive: '#3c86a8', glow: .3 });b.box([.25, .02, .32], [7.5, 1.1, 5.4], { color: '#f2ede2' });
    b.solid(7.6, 4.8, .8, 2.6, 1.1, { id: 'desk' });
    plant(b, 8.2, 6.6, 1.9, PLINTH);
  });
  b.regions.push(
    { id: 'gallery-floor', kind: 'court', bounds: [-3, -1, 3, 4], y: 0 },
    { id: 'gallery-walk', kind: 'walkway', bounds: [-8, 5.2, 6.5, 6.2], y: 0 },
  );
}
/** Dark lettering straight on a wall. */
function wallText(text: string) {
  if (typeof document === 'undefined') return new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 });
  const c = document.createElement('canvas');c.width = 512;c.height = 76;const g = c.getContext('2d')!;
  g.fillStyle = '#2b2b2b';g.font = '300 50px system-ui, sans-serif';g.textAlign = 'center';g.textBaseline = 'middle';g.fillText(text.split('').join(String.fromCharCode(8202)), 256, 40);
  const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;t.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
}
const CHROME_DARK: Look = { color: '#6d7175', rough: .3, metal: .8 };

// ——— The photo loft ———

const LH2 = 5.2;
const LOFT_BRICK: Look = { surface: 'brick', color: '#c9c2bc', rough: .95 };
const LOFT_PAPER: Look = { color: '#b9a78c', rough: 1, side: 'double' };
const SUN: Look = { color: '#ffd9a8', emissive: '#ffc98a', glow: 1.1 };

function loft(b: VenueBuilder) {
  b.section('floor', 'static', () => {
    b.box([16.4, .05, 13.4], [0, -.025, .5], { surface: 'concrete', color: '#bdb8b0', rough: .5 }, { cast: false });
  });
  wallRun(b, 'wall-back', [16.4, LH2, .3], [0, LH2 / 2, -6.15], LOFT_BRICK, () => {
    // The paper backdrop on wall brackets, swept onto the floor.
    b.box([6, 3.3, .02], [0, 2.15, -5.98], LOFT_PAPER, { cast: false });
    const sweep = new THREE.CylinderGeometry(.5, .5, 6, 10, 1, true, Math.PI, Math.PI / 2);sweep.rotateZ(Math.PI / 2);sweep.translate(0, .5, -5.47);
    b.mesh(sweep, LOFT_PAPER, { cast: false });
    b.box([6, .006, 1], [0, .003, -4.97], LOFT_PAPER, { cast: false });
    b.cylinder(.11, .11, 6.3, [0, 3.9, -5.85], LOFT_PAPER, { rz: Math.PI / 2, seg: 14 });
    for (const x of [-3.2, 3.2]) b.box([.06, .3, .4], [x, 3.9, -5.95], IRON);
    // A ladder leaning on the brick.
    b.at(6.4, 0, -5.6, 0, () => { for (const dx of [-.22, .22]) b.box([.05, 3.2, .05], [dx, 1.55, .25], OAK, { rx: -.16 }); for (let k = 0; k < 9; k++) b.box([.44, .03, .03], [0, .3 + k * .33, .3 - k * .053], OAK); });
  });
  wallRun(b, 'wall-west', [.3, .7, 13.4], [-8.15, .35, .5], LOFT_BRICK, () => {
    // Tall steel windows onto the low sun, brick piers between them.
    b.box([.3, 1.1, 13.4], [-8.15, LH2 - .55, .5], LOFT_BRICK);
    for (const z of [-5.6, -1.2, 3.2, 6.8]) b.box([.3, 3.4, 1.2], [-8.15, 2.4, z], LOFT_BRICK);
    for (const [z0, z1] of [[-5, -1.8], [-.6, 2.6]] as const) {
      const w = z1 - z0, cz = (z0 + z1) / 2;
      b.box([.04, 3.4, w], [-8.12, 2.4, cz], GLASS, { cast: false });
      for (let k = 0; k <= 4; k++) b.box([.07, 3.4, .05], [-8.06, 2.4, z0 + k * w / 4], IRON);
      for (const y of [.72, 1.85, 2.98, 4.08]) b.box([.07, .05, w], [-8.06, y, cz], IRON);
    }
    b.box([.3, 3.4, 2.4], [-8.15, 2.4, 5], LOFT_BRICK);
    // The evening sky and the sun low over the roofs.
    b.box([.05, 12, 30], [-14, 4, 0], { color: '#f3c99a', emissive: '#f0b98a', glow: .85 }, { cast: false });
    b.sphere(1.4, [-13.8, 2.6, -2.4], SUN, { seg: 20, cast: false });
    for (const [z, h] of [[-9, 1.6], [-5, 2.4], [-1, 1.2], [3, 2], [7, 1.5]] as const) b.box([.3, h, 3.6], [-13, h / 2 - .2, z], { color: '#6b5a52', rough: 1 }, { cast: false });
  });
  wallRun(b, 'wall-east', [.3, LH2, 13.4], [8.15, LH2 / 2, .5], LOFT_BRICK, () => {
    // The make-up table and its bulb mirror.
    b.box([.5, .05, 1.8], [7.7, .78, 2.6], OAK);for (const dz of [-.85, .85]) b.box([.45, .76, .05], [7.7, .38, 2.6 + dz], OAK);
    b.box([.04, 1.08, 1.48], [7.99, 1.45, 2.6], OAK);
    for (const [z, h, c] of [[2.05, .14, '#e9e2d3'], [2.15, .1, '#2f3a4a'], [3.1, .16, '#b98f6a']] as const) b.cylinder(.035, .035, h, [7.75, .8 + h / 2, z], { color: c, rough: .3 }, { seg: 10 });
    b.cylinder(.05, .045, .12, [7.75, .86, 3.25], BLACK, { seg: 12 });for (const dz of [-.02, .02]) b.cylinder(.008, .008, .2, [7.75, .98, 3.25 + dz], OAK, { seg: 6 });b.box([.02, 1, 1.4], [7.96, 1.45, 2.6], { color: '#dfe6ea', emissive: '#c9d3da', glow: .25, rough: .08, metal: .2 });
    for (let k = 0; k < 5; k++) { b.sphere(.045, [7.94, 1.95, 2.02 + k * .29], SUN, { seg: 8, cast: false });for (const y of [1.1, 1.52]) if (k === 0 || k === 4) b.sphere(.045, [7.94, y, 2.02 + k * .29], SUN, { seg: 8, cast: false }); }
    b.cylinder(.2, .2, .04, [6.55, .5, 2.6], { color: '#2b2e33', rough: .5 }, { seg: 16 });b.cylinder(.03, .03, .5, [6.55, .25, 2.6], IRON, { seg: 8 });b.seat(6.55, .52, 2.6, Math.PI / 2);
    b.solid(7.7, 2.6, .5, 1.8, .8, { id: 'make-up' });b.solid(6.55, 2.6, .4, .4, .52, { id: 'stool' });
  });
  b.section('ceiling', 'ceiling', () => {
    air(b.box([16.4, .2, 13.4], [0, LH2 + .1, .5], { surface: 'oak', color: '#8e7358', rough: .8 }, { cast: false }));
    for (const z of [-4, 0, 4]) { air(b.box([16.4, .4, .14], [0, LH2 - .2, z], IRON, { cast: false }));air(b.box([16.4, .03, .3], [0, LH2 - .4, z], IRON, { cast: false })); }
    air(b.cylinder(.35, .35, 16, [0, LH2 - .75, 2], { surface: 'brushed', color: '#9aa0a4', rough: .4, metal: .7 }, { rz: Math.PI / 2, seg: 18, cast: false }));
    for (const [x, z] of [[-5.5, -2], [-5.5, 2], [5, 5.6]] as const) { air(b.box([.01, 1.6, .01], [x, LH2 - .8, z], BLACK, { cast: false }));air(b.sphere(.07, [x, LH2 - 1.65, z], SUN, { seg: 10, cast: false })); }
  });
  b.section('studio', 'static', () => {
    // Two softboxes on stands lighting the backdrop.
    for (const x of [-3.5, 3.5]) stand(b, x, -.5, 2.4, () => {
      b.box([1, 1, .4], [0, 0, -.1], { color: '#3a3c40', rough: .8 });b.box([.94, .94, .02], [0, 0, .11], { color: '#fbf8f2', emissive: '#fff6e6', glow: 1.1 }, { cast: false });
    });
    // The lounge under the windows.
    rug(b, -5.6, 1.2, 3, 4, 'carpet-sand');
    sofa(b, -7.1, 1.2, Math.PI / 2, { seats: 3, color: '#6b4a36', surface: 'leather', legs: IRON });
    coffeeTable(b, -5.6, 1.2, Math.PI / 2, 1.3, .7, OAK);
    plant(b, -7.2, -4.6, 2.2);plant(b, 7.3, 6.3, 1.6);
    // The tethering desk with a laptop, a clothes rack.
    b.box([1.6, .05, .7], [5.2, .9, -3.6], OAK);for (const dx of [-.75, .75]) for (const dz of [-.3, .3]) b.box([.04, .9, .04], [5.2 + dx, .45, -3.6 + dz], IRON);
    b.box([.36, .02, .25], [5.1, .935, -3.55], { color: '#c4c8ca', metal: .7, rough: .3 });b.box([.36, .24, .02], [5.1, 1.06, -3.68], { color: '#c4c8ca', metal: .7, rough: .3 }, { rx: -.25 });
    b.box([.33, .21, .005], [5.1, 1.06, -3.665], { color: '#20262c', emissive: '#7aa0b8', glow: .4 }, { rx: -.25, cast: false });
    b.solid(5.2, -3.6, 1.6, .7, 1, { id: 'desk' });
    b.cylinder(.02, .02, 1.9, [5.4, 1.65, -1.2], IRON, { rz: Math.PI / 2, seg: 8 });for (const dx of [-.95, .95]) { b.cylinder(.02, .02, 1.6, [5.4 + dx, .8, -1.2], IRON, { seg: 8 });b.box([.04, .03, .5], [5.4 + dx, .03, -1.2], IRON); }
    for (const [dx, c, h] of [[-.7, LINEN, 1], [-.35, '#2f3a4a', 1.1], [0, '#b98f6a', .9], [.35, '#2f3a4a', 1.05], [.7, LINEN, .95]] as const) b.box([.09, h, .48], [5.4 + dx, 1.6 - h / 2, -1.2], { surface: 'linen', color: c, rough: 1 }, { round: .03 });
    b.solid(5.4, -1.2, 2, .5, 1.7, { id: 'rack' });
  });
  b.regions.push(
    { id: 'loft-floor', kind: 'court', bounds: [-3, -3.5, 3, 3.5], y: 0 },
    { id: 'loft-walk', kind: 'walkway', bounds: [-4, 4.4, 6, 5.4], y: 0 },
  );
}
