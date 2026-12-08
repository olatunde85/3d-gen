/**
 * The outdoor basketball court in a city park, built in code for Studio's `sports-court`, on a clear day.
 *
 * Plan (metres, Studio's frame; +Z is towards the camera's usual side):
 * - The park path x -2…2 runs along Z past the court; benches face the court from its west side.
 * - The court x 3.5…18.5, z -14…14 (a full court: hoops at both ends, z ±12.8), on a painted apron, inside a
 *   chain-link fence (x 2.4…19.6, z -16.5…16.5) with a gate from the path at z -1.6…1.6.
 * - Team benches inside the fence along the east side; low bleachers outside it; floodlights at the corners.
 * - A painted mural wall behind the north end; trees round the park; city blocks beyond.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { bench, lampPost, tree } from './furniture';

const CX = 11, HW = 7.5, HL = 14;
const LAWN: Look = { surface: 'grass', color: '#7a9c56', rough: 1 };
const PATH: Look = { surface: 'concrete', color: '#c9c4b8', rough: .85 };
const APRON: Look = { surface: 'concrete', color: '#4f7a68', rough: .7 };
const COURT: Look = { surface: 'concrete', color: '#3f6f8f', rough: .6 };
const KEY: Look = { surface: 'concrete', color: '#b5713e', rough: .6 };
const LINE: Look = { color: '#f4f2ea', rough: .6 };
const STEEL: Look = { color: '#5d666b', rough: .45, metal: .6 };
const FENCE: Look = { color: '#6f787c', rough: .6, metal: .5, opacity: .16, side: 'double' };
const ORANGE: Look = { color: '#d9732f', rough: .4, metal: .3 };
const ALUMINIUM: Look = { surface: 'brushed', color: '#b8bec2', rough: .4, metal: .7 };

export function buildCourt(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('sports-court');
  ground(b);court(b);hoops(b);fence(b);seating(b);lights(b);park(b);
  b.regions.push(
    { id: 'basketball-court', kind: 'court', bounds: [CX - HW, -HL, CX + HW, HL], y: 0 },
    { id: 'park-path', kind: 'walkway', bounds: [-2, -60, 2, 60], y: 0 },
  );
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.performanceBounds = { minX: -180, maxX: 180, minZ: -180, maxZ: 180 };
  g.userData.courtBounds = { minX: CX - HW, maxX: CX + HW, minZ: -HL, maxZ: HL };
  g.userData.waterAreas = [];
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

function ground(b: VenueBuilder) {
  b.section('ground', 'static', () => {
    for (const [x0, z0, x1, z1] of [[-400, -400, 400, -17], [-400, 17, 400, 400], [-400, -17, -2, 17], [20, -17, 400, 17]] as const)
      b.box([x1 - x0, .06, z1 - z0], [(x0 + x1) / 2, -.03, (z0 + z1) / 2], LAWN, { cast: false });
    for (const [z0, z1] of [[-400, -17], [17, 400]] as const) b.box([4, .02, z1 - z0], [0, .002, (z0 + z1) / 2], PATH, { cast: false });
    b.box([4, .02, 34], [0, .002, 0], PATH, { cast: false });
    // The apron round the court, inside the fence, and a paved gap from the path to the gate.
    b.box([18, .03, 34], [CX, -.005, 0], APRON, { cast: false });
  });
}

/** The court's surface and its lines: boundary, halfway line, centre circle, keys, free-throw circles, three-point arcs. */
function court(b: VenueBuilder) {
  b.section('court', 'static', () => {
    b.box([HW * 2, .012, HL * 2], [CX, .012, 0], COURT, { cast: false });
    const y = .02, w = .05;
    const line = (x0: number, z0: number, x1: number, z1: number) => b.box([Math.max(w, Math.abs(x1 - x0)), .004, Math.max(w, Math.abs(z1 - z0))], [(x0 + x1) / 2, y, (z0 + z1) / 2], LINE, { cast: false });
    const arc = (cx: number, cz: number, r: number, a0: number, a1: number) => { const g = new THREE.RingGeometry(r - w / 2, r + w / 2, 48, 1, a0, a1 - a0);g.rotateX(-Math.PI / 2);g.translate(cx, y, cz);b.mesh(g, LINE, { cast: false }); };
    line(CX - HW, -HL, CX + HW, -HL);line(CX - HW, HL, CX + HW, HL);line(CX - HW, -HL, CX - HW, HL);line(CX + HW, -HL, CX + HW, HL);line(CX - HW, 0, CX + HW, 0);
    arc(CX, 0, 1.8, 0, Math.PI * 2);
    for (const s of [-1, 1]) {
      const base = s * HL, ft = base - s * 5.8, hoopZ = base - s * 1.575;
      // The key, painted, and its free-throw circle.
      b.box([4.9, .006, 5.8], [CX, .016, base - s * 2.9], KEY, { cast: false });
      line(CX - 2.45, base, CX - 2.45, ft);line(CX + 2.45, base, CX + 2.45, ft);line(CX - 2.45, ft, CX + 2.45, ft);
      // RingGeometry angles run from +X towards -Z once laid flat; the half towards the halfway line.
      arc(CX, ft, 1.8, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI : Math.PI * 2);
      // Three-point line: straight runs from the baseline, then the arc round the hoop.
      const r = 6.75, edge = HW - .9, dz = Math.sqrt(r * r - edge * edge), a = Math.asin(dz / r);
      for (const sx of [-1, 1]) line(CX + sx * edge, base, CX + sx * edge, hoopZ - s * dz);
      if (s > 0) arc(CX, hoopZ, r, a, Math.PI - a);else arc(CX, hoopZ, r, Math.PI + a, Math.PI * 2 - a);
    }
  });
}

/** A hoop at each end: a padded pole behind the baseline, an arm, the backboard, the rim and its net. */
function hoops(b: VenueBuilder) {
  b.section('hoops', 'static', () => {
    for (const s of [-1, 1]) {
      const base = s * HL, pole = base + s * 1, board = base - s * 1.2, rim = base - s * 1.575;
      b.box([.22, 3.5, .22], [CX, 1.75, pole], STEEL);b.box([.36, 1.8, .36], [CX, .9, pole], { color: '#2f4b6a', rough: .8 }, { round: .05 });
      b.box([.14, .14, Math.abs(pole - board)], [CX, 3.35, (pole + board) / 2], STEEL);
      b.box([1.8, 1.05, .05], [CX, 3.4, board], { color: '#e6ecee', rough: .2, opacity: .7, clear: true }, { cast: false });
      for (const [w, h, dy] of [[1.8, .05, .5], [1.8, .05, -.5]] as const) b.box([w, h, .07], [CX, 3.4 + dy, board], LINE);
      for (const dx of [-.88, .88]) b.box([.05, 1.05, .07], [CX + dx, 3.4, board], LINE);
      for (const dx of [-.29, .29]) b.box([.05, .45, .06], [CX + dx, 3.25, board - s * .01], LINE, { cast: false });b.box([.63, .05, .06], [CX, 3.45, board - s * .01], LINE, { cast: false });
      const ring = new THREE.TorusGeometry(.23, .012, 6, 28);ring.rotateX(Math.PI / 2);ring.translate(CX, 3.05, rim);b.mesh(ring, ORANGE);
      b.box([.08, .03, .16], [CX, 3.05, board - s * .1], ORANGE);
      b.cylinder(.23, .15, .42, [CX, 2.83, rim], { color: '#f4f2ea', rough: 1, opacity: .45, side: 'double' }, { open: true, seg: 14, cast: false });
      b.solid(CX, pole, .5, .5, 3.5, { id: 'hoop-pole', kind: 'wall' });
    }
    // A ball resting by the free-throw line, and a rack of them by the team bench.
    b.sphere(.12, [CX + 1.2, .12, 7.6], ORANGE, { seg: 14 });
    b.box([.5, .05, 1.2], [CX + 8.2, .6, -2], STEEL);for (let k = 0; k < 4; k++) b.sphere(.12, [CX + 8.2, .78, -2.45 + k * .3], ORANGE, { seg: 12 });
    for (const dz of [-2.5, -1.5]) b.box([.04, .6, .04], [CX + 8.2, .3, dz], STEEL);b.solid(CX + 8.2, -2, .5, 1.2, .9, { id: 'ball-rack' });
  });
}

/** The chain-link fence: posts, rails and mesh, four sides in their own sections; the gate from the path is open. */
function fence(b: VenueBuilder) {
  const x0 = 2.4, x1 = 19.6, z0 = -16.5, z1 = 16.5, h = 3.6;
  const run = (name: string, a: [number, number], c: [number, number], gap?: [number, number]) => b.section(name, 'wall', () => {
    const along = a[0] === c[0] ? 'z' : 'x', fixed = along === 'z' ? a[0] : a[1], from = along === 'z' ? a[1] : a[0], to = along === 'z' ? c[1] : c[0];
    const spans: [number, number][] = gap ? [[from, gap[0]], [gap[1], to]] : [[from, to]];
    for (const [p, q] of spans) {
      const mid = (p + q) / 2, len = q - p, at = (v: number, y: number): number[] => along === 'z' ? [fixed, y, v] : [v, y, fixed];
      b.box(along === 'z' ? [.02, h - .1, len] : [len, h - .1, .02], at(mid, h / 2), FENCE, { cast: false });
      for (const y of [.08, h]) b.box(along === 'z' ? [.05, .05, len] : [len, .05, .05], at(mid, y), STEEL);
      for (let v = p; v <= q + .01; v += Math.min(3, len / Math.max(1, Math.round(len / 3)))) b.box([.07, h, .07], at(v, h / 2), STEEL);
      const [sx, sz] = along === 'z' ? [fixed, mid] : [mid, fixed];b.solid(sx, sz, along === 'z' ? .2 : len, along === 'z' ? len : .2, h, { id: 'fence', kind: 'wall' });
    }
  });
  run('fence-west', [x0, z0], [x0, z1], [-1.6, 1.6]);run('fence-east', [x1, z0], [x1, z1]);
  run('fence-north', [x0, z0], [x1, z0]);run('fence-south', [x0, z1], [x1, z1]);
  b.box([.4, .02, 3.2], [2.2, .004, 0], PATH, { cast: false });
}

/** Team benches inside the fence, bleachers outside it, park benches along the path. */
function seating(b: VenueBuilder) {
  b.section('benches', 'static', () => {
    for (const z of [-5, 5]) bench(b, CX + 8.3, z, -Math.PI / 2);
    for (const z of [-9, 9]) bench(b, -3.2, z, Math.PI / 2);
    b.at(23.4, 0, 0, -Math.PI / 2, () => {
      for (let t = 0; t < 3; t++) {
        b.box([12, .06, .5], [0, .45 + t * .42, -t * .7], ALUMINIUM);b.box([12, .4 + t * .42, .04], [0, (.4 + t * .42) / 2, -t * .7 + .23], { ...ALUMINIUM, color: '#8d959a' }, { cast: false });
        for (let x = -5.25; x <= 5.25; x += 1.5) b.seat(x, .48 + t * .42, -t * .7 + .02, 0);
      }
      for (const x of [-6, 0, 6]) for (let t = 0; t < 3; t++) b.box([.06, .45 + t * .42, .06], [x, (.45 + t * .42) / 2, -t * .7], STEEL);
      b.box([12, 1, .05], [0, 1.6, -1.65], STEEL, { cast: false });
      b.solid(0, -.7, 12, 2, 1.4, { id: 'bleachers' });
    });
  });
}

function lights(b: VenueBuilder) {
  b.section('floodlights', 'static', () => {
    for (const [x, z] of [[1.4, -17.4], [20.6, -17.4], [1.4, 17.4], [20.6, 17.4]] as const) {
      b.cylinder(.1, .14, 8, [x, 4, z], STEEL, { seg: 10 });b.box([1.4, .5, .25], [x + (x < CX ? .5 : -.5), 8, z + (z < 0 ? .4 : -.4)], STEEL);
      b.box([1.2, .36, .04], [x + (x < CX ? .5 : -.5), 7.95, z + (z < 0 ? .54 : -.54)], { color: '#f6f2e6', emissive: '#fff6e0', glow: .4 }, { cast: false });
      b.solid(x, z, .35, .35, 8, { id: 'floodlight', kind: 'wall' });
    }
    for (const z of [-30, 30]) lampPost(b, -2.6, z, 4);
  });
}

/** The park round the court: trees, a drinking fountain, bins, a bike rack, the mural wall, city blocks beyond. */
function park(b: VenueBuilder) {
  b.section('park', 'static', () => {
    for (const [x, z, h, seed] of [[-6.5, -14, 6, 1], [-7.5, -3, 6.6, 2], [-6.8, 7, 5.8, 3], [-7.8, 18, 6.4, 4], [-13, -22, 7, 5], [-14, 10, 6.8, 6], [26, -20, 6.4, 7], [27, 12, 7, 8], [8, 24, 6, 9], [18, 26, 6.6, 10], [-18, 30, 7, 11], [32, -2, 6.2, 12]] as const) tree(b, x, z, h, seed);
    b.cylinder(.22, .26, .9, [-2.6, .45, -4], STEEL, { seg: 12 });b.cylinder(.24, .24, .06, [-2.6, .92, -4], ALUMINIUM, { seg: 12 });b.solid(-2.6, -4, .5, .5, .95, { id: 'fountain' });
    for (const z of [-12, 13]) { b.cylinder(.25, .22, .9, [-2.6, .45, z], { color: '#3c5a48', rough: .6 }, { seg: 12 });b.solid(-2.6, z, .5, .5, .9, { id: 'bin' }); }
    for (let i = 0; i < 5; i++) b.box([.05, .7, .6], [-2.9 - i * .55, .35, 3.6], STEEL);b.solid(-4, 3.6, 2.6, .7, .8, { id: 'bike-rack' });
  });
  // The mural wall behind the north end of the court: bold shapes in a few colours.
  b.section('mural', 'wall', () => {
    const z = -19.5;
    b.box([18, 3.4, .4], [CX, 1.7, z], { surface: 'concrete', color: '#d9d4c8', rough: .9 });
    const cols = ['#e2a33b', '#3f8fb0', '#5aa06a', '#8f6fb8', '#e6ddcc'];
    for (let i = 0; i < 9; i++) {
      const x = CX - 7.5 + i * 1.9, r = .6 + (i * 7 % 4) * .2;
      b.cylinder(r, r, .02, [x, 1.4 + (i % 3) * .5, z + .21], { color: cols[i % cols.length], rough: .8 }, { rx: Math.PI / 2, seg: 24, cast: false });
      b.box([1.6, .35, .02], [x + .4, .6 + (i % 2) * 1.9, z + .22], { color: cols[(i + 2) % cols.length], rough: .8 }, { rz: (i % 3 - 1) * .3, cast: false });
    }
    b.solid(CX, z, 18, .4, 3.4, { id: 'mural-wall', kind: 'wall' });
  });
  b.section('city', 'static', () => {
    for (let i = 0; i < 14; i++) {
      const x = -80 + i * 13, h = 16 + ((i * 7) % 5) * 7;
      b.box([11, h, 11], [x, h / 2, -70 - (i % 3) * 8], [{ surface: 'concrete', color: '#c9c4ba', rough: .8 }, { surface: 'brick', color: '#a8745c', rough: .9 }, { color: '#93a6b0', rough: .2, metal: .4 }][i % 3] as Look, { cast: false });
    }
  });
}
