/**
 * The city park: a public park on a bright day, built in code for Studio's `urban-park` set.
 *
 * Plan (metres, Studio's frame; the ground is at y 0, the city is to the north, -Z):
 * - The fountain plaza at the centre (0, 0), a ring of paving 9 m across with four benches facing the fountain.
 * - The main path runs north–south through it along x 0 (4 m wide), between flower beds north of the plaza.
 * - The promenade runs east–west along z 20 (6 m wide), with benches and lamps either side and an ice-cream cart.
 * - West: the bandstand at (-18, -4) and picnic tables on the lawn at z 8. East: the playground at (17, -5).
 * - Big trees across the lawns; a railing round the park; the city's towers beyond the trees.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { bench, fountain, hedge, lampPost, tree, IRON } from './furniture';

const GRASS: Look = { surface: 'grass', color: '#7aa25a', rough: 1 };
const PATH: Look = { surface: 'gravel', color: '#d6ccb6', rough: 1 };
const PAVING: Look = { surface: 'paving', color: '#d9d2c3', rough: .85 };
const SOIL: Look = { color: '#5a4434', rough: 1 };
const TIMBER: Look = { surface: 'deck', color: '#a8865e', rough: .8 };
const WHITE: Look = { color: '#f3f0e8', rough: .5 };
const GREEN_PAINT: Look = { color: '#3e6b55', rough: .45, metal: .3 };
const RUBBER: Look = { color: '#c2654a', rough: 1 };

export function buildPark(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('urban-park');
  ground(b);
  plaza(b);
  promenade(b);
  flowerBeds(b);
  bandstand(b, -18, -4);
  playground(b, 17, -5);
  picnic(b);
  trees(b);
  railing(b);
  city(b);
  b.regions.push(
    { id: 'promenade', kind: 'walkway', bounds: [-90, 17, 90, 23], y: 0 },
    { id: 'main-path', kind: 'walkway', bounds: [-2, -60, 2, 90], y: 0 },
    { id: 'fountain-plaza', kind: 'court', bounds: [-9, -9, 9, 9], y: 0 },
  );
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.performanceBounds = { minX: -180, maxX: 180, minZ: -180, maxZ: 180 };
  g.userData.waterAreas = b.water.map((w) => ({ ...w }));
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

function ground(b: VenueBuilder) {
  b.box([1200, .04, 1200], [0, -.06, 0], GRASS, { cast: false });
  b.box([4, .03, 150], [0, -.02, 15], PATH, { cast: false });
  b.box([180, .03, 6], [0, -.015, 20], PATH, { cast: false });
  // Stone kerbs along the promenade.
  for (const z of [16.95, 23.05]) b.box([180, .06, .12], [0, 0, z], { color: '#bfb8a8', rough: .8 }, { cast: false });
}

/** The fountain in its ring of paving, four benches facing it and lamps round the edge. */
function plaza(b: VenueBuilder) {
  b.section('plaza', 'static', () => {
    const ring = new THREE.CircleGeometry(9, 64);ring.rotateX(-Math.PI / 2);ring.translate(0, .005, 0);b.mesh(ring, PAVING, { cast: false });
    const edge = new THREE.RingGeometry(8.95, 9.2, 64);edge.rotateX(-Math.PI / 2);edge.translate(0, .01, 0);b.mesh(edge, { color: '#bfb8a8', rough: .8 }, { cast: false });
    fountain(b, 0, 0, 3);
    for (const a of [45, 135, 225, 315]) {
      const r = a * Math.PI / 180, x = Math.sin(r) * 6.8, z = Math.cos(r) * 6.8;
      bench(b, x, z, Math.atan2(-x, -z));
    }
    for (const a of [20, 160, 200, 340]) { const r = a * Math.PI / 180;lampPost(b, Math.sin(r) * 9.6, Math.cos(r) * 9.6, 3.8); }
  });
}

/** The promenade: benches and lamps along both sides, an ice-cream cart under a parasol, bins. */
function promenade(b: VenueBuilder) {
  b.section('promenade', 'static', () => {
    for (const x of [-31, -19, -7, 7, 19, 31]) bench(b, x, 16.4, 0);
    for (const x of [-25, -13, 13, 25]) bench(b, x, 23.6, Math.PI);
    for (const x of [-37, -25, -13, 13, 25, 37]) lampPost(b, x, 16.3, 3.8);
    for (const x of [-31, -19, -7, 7, 19, 31]) lampPost(b, x, 23.7, 3.8);
    for (const x of [-10, 10]) { b.cylinder(.22, .2, .8, [x, .4, 16.3], GREEN_PAINT, { seg: 14 });b.cylinder(.24, .24, .04, [x, .82, 16.3], IRON, { seg: 14 });b.solid(x, 16.3, .45, .45, .85, { id: 'bin' }); }
    // The ice-cream cart: a white box on wheels under a striped parasol.
    const x = 6, z = 13.6;
    b.box([1.6, .9, .8], [x, .65, z], WHITE, { round: .04 });b.box([1.64, .06, .84], [x, 1.12, z], { color: '#e9a3b4', rough: .5 });
    for (const dx of [-.55, .55]) b.cylinder(.22, .22, .06, [x + dx, .22, z + .42], { color: '#2a2c2e', rough: .8 }, { rx: Math.PI / 2, seg: 16 });
    for (let i = 0; i < 4; i++) b.cylinder(.1, .1, .02, [x - .45 + i * .3, 1.16, z], [{ color: '#f6e3b4' }, { color: '#e9a3b4' }, { color: '#7a4b34' }, { color: '#b9e0c8' }][i], { seg: 12, cast: false });
    b.cylinder(.025, .025, 2.4, [x, 1.2, z - .35], IRON, { seg: 8 });
    const canopy = new THREE.ConeGeometry(1.3, .45, 12, 1, true);canopy.translate(x, 2.55, z - .35);b.mesh(canopy, { color: '#f3e6d6', rough: .9, side: 'double', surface: 'linen' });
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2;b.box([.02, .45, 1.34], [x + Math.cos(a) * .55, 2.5, z - .35 + Math.sin(a) * .55], { color: '#e58f8a', rough: .9 }, { ry: -a, cast: false }); }
    b.solid(x, z, 1.7, .9, 1.2, { id: 'ice-cream-cart' });
  });
}

/** Flower beds either side of the main path north of the plaza, edged with low hedges. */
function flowerBeds(b: VenueBuilder) {
  b.section('flower-beds', 'static', () => {
    const colours = ['#e2574c', '#f2c14e', '#f4f1ea', '#b86bc4', '#f08a5d'];
    for (const side of [-1, 1]) for (const z0 of [-12, -24, -36]) {
      const x = side * 4.2, z = z0 - 4.5;
      b.box([3, .25, 9], [x, .12, z], SOIL, { cast: false });
      hedge(b, x + side * 1.65, z, .4, 9, .55);
      for (let i = 0; i < 60; i++) {
        const fx = x - 1.3 + ((i * 37) % 26) / 10, fz = z - 4.2 + ((i * 53) % 84) / 10;
        b.sphere(.09 + (i % 3) * .02, [fx, .32 + (i % 4) * .03, fz], { color: colours[(i + Math.abs(z0)) % colours.length], rough: .8 }, { seg: 6, cast: false });
      }
      b.solid(x, z, 3, 9, .35, { id: 'flower-bed' });
    }
  });
}

/** An octagonal bandstand: a raised timber floor, slim iron columns and a green roof. */
function bandstand(b: VenueBuilder, x: number, z: number) {
  b.section('bandstand', 'static', () => {
    const r = 3.6, h = .7;
    b.cylinder(r, r + .1, h, [x, h / 2, z], { surface: 'ashlar', color: '#e6dfcf', rough: .8 }, { seg: 8 });
    b.cylinder(r - .05, r - .05, .04, [x, h + .02, z], TIMBER, { seg: 8 });
    for (let i = 0; i < 8; i++) {
      const a = (i + .5) / 8 * Math.PI * 2, px = x + Math.cos(a) * (r - .25), pz = z + Math.sin(a) * (r - .25);
      b.cylinder(.06, .07, 2.8, [px, h + 1.4, pz], WHITE, { seg: 10 });
      // A low railing between the columns, open on the side facing the plaza.
      if (i !== 0) { const a2 = (i + 1.5) / 8 * Math.PI * 2, qx = x + Math.cos(a2) * (r - .25), qz = z + Math.sin(a2) * (r - .25), len = Math.hypot(qx - px, qz - pz);
        b.box([len, .05, .05], [(px + qx) / 2, h + .85, (pz + qz) / 2], WHITE, { ry: -Math.atan2(qz - pz, qx - px), cast: false }); }
    }
    const roof = new THREE.ConeGeometry(r + .5, 1.6, 8);roof.rotateY(Math.PI / 8);roof.translate(x, h + 3.6, z);b.mesh(roof, GREEN_PAINT);
    b.cylinder(r + .5, r + .5, .18, [x, h + 2.8, z], WHITE, { seg: 8, open: true });
    b.lathe([[0, 0], [.08, 0], [.05, .3], [.1, .4], [0, .55]], [x, h + 4.4, z], { color: '#b8924f', rough: .3, metal: .9 }, 10);
    // Steps on the plaza side (east).
    for (let i = 0; i < 3; i++) b.box([.4, h - i * .23, 2], [x + r + .1 + i * .4, (h - i * .23) / 2, z], { surface: 'ashlar', color: '#e6dfcf', rough: .8 });
    b.solid(x, z, r * 2, r * 2, h, { id: 'bandstand', kind: 'wall' });
  });
}

/** The playground: a soft red surface, swings, a slide, a climbing dome and a see-saw inside a low fence. */
function playground(b: VenueBuilder, x: number, z: number) {
  b.section('playground', 'static', () => {
    b.box([11, .04, 9], [x, .02, z], RUBBER, { cast: false });
    // The fence, open towards the plaza.
    for (const [w, d, fx, fz] of [[11, .05, x, z - 4.5], [11, .05, x, z + 4.5], [.05, 9, x + 5.5, z]] as const) {
      b.box([w, .05, d], [fx, .85, fz], GREEN_PAINT, { cast: false });
      const n = Math.round(Math.max(w, d) / .25);for (let i = 0; i <= n; i++) b.box([.03, .85, .03], [w > d ? fx - w / 2 + i * w / n : fx, .43, w > d ? fz : fz - d / 2 + i * d / n], GREEN_PAINT, { cast: false });
    }
    // Swings: an A-frame with two seats on chains.
    const sx = x + 2.5, sz = z - 2.2;
    for (const dx of [-1.6, 1.6]) for (const dz of [-.6, .6]) b.box([.07, 2.5, .07], [sx + dx, 1.2, sz + dz * .8], GREEN_PAINT, { rx: dz > 0 ? -.25 : .25 });
    b.cylinder(.05, .05, 3.4, [sx, 2.35, sz], GREEN_PAINT, { rz: Math.PI / 2, seg: 8 });
    for (const dx of [-.7, .7]) { for (const cz of [-.2, .2]) b.cylinder(.008, .008, 1.85, [sx + dx, 1.42, sz + cz], IRON, { seg: 4, cast: false });b.box([.5, .04, .45], [sx + dx, .5, sz], { color: '#2a2c2e', rough: .8 }); }
    b.solid(sx, sz, 3.6, 1.4, 2.4, { id: 'swings' });
    // The slide: a ladder up to a deck and a yellow chute.
    const lx = x - 2.6, lz = z - 1.5;
    b.box([1, .08, 1], [lx, 1.5, lz], TIMBER);for (const dx of [-.45, .45]) for (const dz of [-.45, .45]) b.box([.08, 1.9, .08], [lx + dx, .95, lz + dz], GREEN_PAINT);
    for (let i = 0; i < 5; i++) b.box([.6, .05, .05], [lx, .3 + i * .28, lz - .55], GREEN_PAINT);
    b.box([.7, .06, 2.6], [lx, .82, lz + 1.5], { color: '#f2c14e', rough: .4 }, { rx: .55 });
    for (const dx of [-.35, .35]) b.box([.06, .22, 2.6], [lx + dx, .92, lz + 1.5], { color: '#f2c14e', rough: .4 }, { rx: .55 });
    b.solid(lx, lz + .8, 1.1, 3.2, 1.9, { id: 'slide' });
    // The climbing dome and a see-saw.
    const BLUE: Look = { color: '#3d8bd0', rough: .5 }, dx = x - 1.5, dz = z + 2.3;
    for (let i = 0; i < 5; i++) { const arc = new THREE.TorusGeometry(1.3, .03, 6, 24, Math.PI);arc.rotateY(i / 5 * Math.PI);arc.translate(dx, 0, dz);b.mesh(arc, BLUE); }
    for (const [y, r] of [[0, 1.3], [.65, 1.13]] as const) { const ring = new THREE.TorusGeometry(r, .03, 6, 32);ring.rotateX(Math.PI / 2);ring.translate(dx, y + .02, dz);b.mesh(ring, BLUE); }
    b.solid(x - 1.5, z + 2.3, 2.6, 2.6, 1.3, { id: 'climbing-dome' });
    b.box([.25, .4, .25], [x + 2.5, .2, z + 2.3], GREEN_PAINT);b.box([3, .06, .3], [x + 2.5, .48, z + 2.3], { color: '#e2574c', rough: .5 }, { rz: .15 });
    for (const dx of [-1.3, 1.3]) b.box([.05, .25, .3], [x + 2.5 + dx, .48 - dx * .15 + .12, z + 2.3], IRON, { rz: .15 });
    b.solid(x + 2.5, z + 2.3, 3, .4, .7, { id: 'see-saw' });
  });
}

/** Picnic tables on the west lawn, a bench either side of each. */
function picnic(b: VenueBuilder) {
  b.section('picnic', 'static', () => {
    for (const [x, z, yaw] of [[-12, 9, .2], [-20, 7, -.3]] as const) {
      b.at(x, 0, z, yaw, () => {
        b.box([1.9, .06, .8], [0, .75, 0], TIMBER);
        for (const s of [-1, 1]) { b.box([1.9, .05, .28], [0, .45, s * .62], TIMBER);for (const dx of [-.75, .75]) { b.box([.08, .8, .08], [dx, .38, s * .2], TIMBER, { rx: s * .55 });b.seat(dx * .5, .47, s * .62, s < 0 ? 0 : Math.PI); } }
        b.box([.5, .01, .35], [-.3, .785, 0], { color: '#e9e3d4', rough: .9 }, { cast: false });b.cylinder(.15, .13, .12, [.45, .84, 0], { color: '#9b6b3e', rough: .9 }, { seg: 14, cast: false });
        b.solid(0, 0, 1.9, 1.6, .8, { id: 'picnic-table' });
      });
    }
    // A blanket on the grass.
    b.box([2, .012, 1.6], [-15, .01, 13], { color: '#c9473a', rough: .95 }, { ry: .4, cast: false });
    for (let i = 0; i < 5; i++) b.box([2, .013, .06], [-15 + Math.sin(.4) * 0, .012, 13 - .65 + i * .32], { color: '#f3f0e8', rough: .95 }, { ry: .4, cast: false });
  });
}

/** Big trees across the lawns, away from the paths, the plaza and the play areas. */
function trees(b: VenueBuilder) {
  b.section('trees', 'static', () => {
    const spots: [number, number][] = [[-11, -16], [-26, -14], [-30, 4], [-9, 30], [-24, 30], [-40, 12], [10, -18], [27, -16], [30, 6], [12, 30], [26, 32], [42, 12], [-46, -10], [46, -8], [-14, 46], [16, 48], [-50, 34], [52, 30], [-36, -30], [36, -30], [-20, -40], [20, -42], [-60, 0], [60, 2]];
    spots.forEach(([x, z], i) => tree(b, x, z, 9 + (i % 4) * 1.4, i));
  });
}

/** A low iron railing round the park, with gates where the paths leave it. */
function railing(b: VenueBuilder) {
  b.section('railing', 'static', () => {
    const R = 70;
    // Each side in two runs, leaving a gate where a path crosses it: the main path north and south, the promenade east and west.
    const runs: [number, number, number, boolean][] = [];
    for (const z of [-R, R]) runs.push([-R, -3, z, true], [3, R, z, true]);
    for (const x of [-R, R]) runs.push([-R, 16, x, false], [24, R, x, false]);
    for (const [a, c, at, alongX] of runs) {
      const l = c - a, m = (a + c) / 2, pos = (u: number, y: number) => alongX ? [u, y, at] : [at, y, u];
      for (const y of [.2, 1.1]) b.box(alongX ? [l, .05, .05] : [.05, .05, l], pos(m, y), IRON, { cast: false });
      const n = Math.round(l / .5);for (let i = 0; i <= n; i++) b.box([.025, 1.1, .025], pos(a + i * l / n, .6), IRON, { cast: false });
      b.solid(alongX ? m : at, alongX ? at : m, alongX ? l : .1, alongX ? .1 : l, 1.15, { id: 'railing' });
    }
  });
}

/** The city beyond the trees to the north and sides: towers with glazed fronts. */
function city(b: VenueBuilder) {
  b.section('city', 'static', () => {
    const towers: [number, number, number, number, number][] = [];
    for (let i = 0; i < 14; i++) towers.push([-130 + i * 20, -110 - (i % 3) * 18, 14 + (i % 4) * 4, 30 + ((i * 37) % 5) * 14, i]);
    for (let i = 0; i < 6; i++) { towers.push([-120 - (i % 2) * 20, -60 + i * 30, 16, 24 + (i % 3) * 12, i + 20]);towers.push([120 + (i % 2) * 20, -50 + i * 30, 16, 26 + (i % 3) * 10, i + 30]); }
    const shades = ['#c9c4b8', '#b8bec4', '#d6cdbd', '#a9b3ba'];
    for (const [x, z, w, h, i] of towers) {
      b.box([w, h, w], [x, h / 2, z], { surface: 'concrete', color: shades[i % 4], rough: .8 }, { cast: false });
      // Bands of windows on the faces towards the park.
      for (let y = 4; y < h - 2; y += 3.4) b.box([w + .05, 1.6, w + .05], [x, y, z], { color: '#7f97a6', rough: .2, metal: .4 }, { cast: false, receive: false });
    }
  });
}
