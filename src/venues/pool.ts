/**
 * The pool sets, built in code for Studio's `resort-pool` and `infinity-pool`. They share the pool itself (tiled
 * shell, coping, steps, ladder, water) and the poolside furniture; each has its own setting.
 *
 * Plan (metres, Studio's frame; +Z is towards the camera's usual side, the pool lies to -Z):
 * - Resort pool (clear day): the pool x -8…8, z -13…-4.5 in a stone deck, loungers and parasols along its south
 *   side, cabanas on the west, the pool bar on the east, a hot tub, palms; the hotel's wing beyond the pool.
 *   The open deck x -4…4, z -3.6…1.8 is kept clear for the cast; a walk runs east–west at z 2…3.6.
 * - Infinity pool (golden hour): a villa terrace high over the sea. The pool x -7…7, z -14…-6 spills over its
 *   far edge towards the horizon; loungers on a timber deck to the east, an outdoor lounge with a fire bowl to the
 *   west, a dining table under a pergola, the villa's glass front behind (z 10). The open terrace x -6…6,
 *   z -3…8 is kept clear for the cast; a walk runs east–west at z -4.6…-3.2.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { lounger, outdoorTable, palm, parasol, plant, sofa, IRON } from './furniture';

type PoolId = 'resort-pool' | 'infinity-pool';

const STONE: Look = { surface: 'travertine', color: '#f3eee6', rough: .8 };
const STONE_WARM: Look = { surface: 'concrete', color: '#dccdb5', rough: .8 };
const COPING: Look = { surface: 'concrete', color: '#f1ebdf', rough: .6 };
const TILE: Look = { surface: 'pool-tile', color: '#9fd3da', rough: .3 };
const TILE_DEEP: Look = { surface: 'pool-floor', color: '#6fb6c4', rough: .3 };
const DECK: Look = { surface: 'deck', color: '#a8825c', rough: .8 };
const LAWN: Look = { surface: 'grass', color: '#7c9c58', rough: 1 };
const WHITE: Look = { color: '#f3f0e8', rough: .6 };
const RENDER: Look = { surface: 'plaster', color: '#ebdfca', rough: .9 };
const GLASS: Look = { color: '#cfe0e3', rough: .05, metal: .2, opacity: .2, clear: true };
const CHROME: Look = { color: '#d9dde0', rough: .2, metal: .9 };
const LINEN = '#f4efe4';
const GLOW: Look = { color: '#ffe2b0', emissive: '#ffcf86', glow: 2 };

export function buildPool(id: PoolId, opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder(id);
  if (id === 'resort-pool') resort(b);else infinity(b);
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.performanceBounds = { minX: -180, maxX: 180, minZ: -180, maxZ: 180 };
  g.userData.waterAreas = b.water.map((w) => ({ ...w }));
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  if (id === 'infinity-pool') { sun(g);g.userData.viewDistance = [160, 950]; }
  return b;
}

/**
 * A pool sunk in the deck: a tiled shell, a coping round the top, steps at one end and a ladder at the other.
 * `open` leaves one side's coping off for an infinity edge (the -Z side).
 */
function pool(b: VenueBuilder, x0: number, z0: number, x1: number, z1: number, opts: { depth?: number; open?: boolean; water: string }) {
  const d = opts.depth ?? 1.4, w = x1 - x0, l = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  b.section('pool', 'static', () => {
    b.box([w, .04, l], [cx, -d, cz], TILE_DEEP, { cast: false });
    for (const [px, pz, sw, sl] of [[x0, cz, .04, l], [x1, cz, .04, l], [cx, z1, w, .04]] as const) b.box([sw, d, sl], [px, -d / 2, pz], TILE, { cast: false });
    const top = opts.open ? -.13 : 0;b.box([w, d + top, .04], [cx, (top - d) / 2, z0], TILE, { cast: false });
    // A band of darker tiles just under the waterline, lane marks on the floor.
    for (const [px, pz, sw, sl] of [[x0 + .01, cz, .02, l], [x1 - .01, cz, .02, l], [cx, z1 - .01, w, .02]] as const) b.box([sw, .16, sl], [px, -.18, pz], { color: '#2f6f86', rough: .3 }, { cast: false });
    if (!opts.open) b.box([w, .16, .02], [cx, -.18, z0 + .01], { color: '#2f6f86', rough: .3 }, { cast: false });
    for (const t of [-.25, .25]) b.box([.22, .01, l - 2], [cx + t * w, -d + .03, cz], { color: '#3b7f96', rough: .3 }, { cast: false });
    // Coping stones round the edge.
    const c = .45;
    b.box([w + 2 * c, .06, c], [cx, .03, z1 + c / 2], COPING, { cast: false });
    for (const px of [x0 - c / 2, x1 + c / 2]) b.box([c, .06, l + (opts.open ? c : 2 * c)], [px, .03, cz + (opts.open ? c / 2 : 0)], COPING, { cast: false });
    if (!opts.open) b.box([w + 2 * c, .06, c], [cx, .03, z0 - c / 2], COPING, { cast: false });
    // Steps down at the east end of the near side, a ladder at the west.
    for (let i = 0; i < 4; i++) b.box([2.4, .3, .4], [x1 - 1.4, -.15 - i * .3, z1 - .2 - i * .4], COPING, { cast: false });
    b.at(x0 + 1.2, 0, z1, 0, () => {
      for (const sx of [-.25, .25]) {
        const pts = [new THREE.Vector3(sx, -1, -.12), new THREE.Vector3(sx, .1, -.12), new THREE.Vector3(sx, .8, -.05), new THREE.Vector3(sx, .9, .2), new THREE.Vector3(sx, .05, .3)];
        b.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, .022, 8), CHROME, { cast: false });
      }
      for (let i = 0; i < 3; i++) b.box([.5, .03, .08], [0, -.25 - i * .3, -.12], CHROME, { cast: false });
    });
    b.box([w, .02, l], [cx, -.12, cz], { surface: 'water', color: opts.water, rough: .02, metal: .1, opacity: .7, clear: true, normal: .5, env: 1.8 }, { cast: false, receive: false });
  });
  b.water.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
}

/** A rolled towel. */
function towel(b: VenueBuilder, x: number, y: number, z: number, color: string) {
  b.cylinder(.09, .09, .4, [x, y + .09, z], { surface: 'linen', color, rough: 1 }, { rz: Math.PI / 2, seg: 10, cast: false });
}

/** A bar stool: a round seat on a slim stem; the seat faces yaw. */
function stool(b: VenueBuilder, x: number, z: number, yaw: number) {
  b.cylinder(.2, .2, .06, [x, .76, z], { surface: 'deck', color: '#b08f68', rough: .6 }, { seg: 18 });
  b.cylinder(.03, .03, .74, [x, .38, z], CHROME, { seg: 8 });b.cylinder(.2, .22, .03, [x, .015, z], CHROME, { seg: 18 });
  b.cylinder(.16, .16, .02, [x, .3, z], CHROME, { seg: 18, open: true });
  b.seat(x, .79, z, yaw);b.solid(x, z, .45, .45, .8, { id: 'stool' });
}

/** The resort: the pool in a stone deck, loungers, cabanas, the pool bar, a hot tub, palms, the hotel wing. */
function resort(b: VenueBuilder) {
  // Lawn all round the deck (the deck itself is stone, cut away where the pool and hot tub are sunk).
  for (const [x0, z0, x1, z1] of [[-450, -450, 450, -17], [-450, 6, 450, 450], [-450, -17, -22, 6], [22, -17, 450, 6]] as const)
    b.box([x1 - x0, .06, z1 - z0], [(x0 + x1) / 2, -.03, (z0 + z1) / 2], LAWN, { cast: false });
  // The stone deck round the pool (left open where the pool and hot tub are sunk), and a path south to the gardens.
  for (const [x0, z0, x1, z1] of [[-22, -17, 22, -13.45], [-22, -4.05, 22, 6], [-22, -13.45, -8.45, -4.05], [8.45, -13.45, 9.6, -4.05], [13.4, -13.45, 22, -4.05], [9.6, -13.45, 13.4, -10], [9.6, -6, 13.4, -4.05]] as const)
    b.box([x1 - x0, .04, z1 - z0], [(x0 + x1) / 2, -.005, (z0 + z1) / 2], STONE, { cast: false });
  b.box([3, .03, 60], [0, -.01, 36], STONE_WARM, { cast: false });
  pool(b, -8, -13, 8, -4.5, { water: '#3fb2c4' });
  // The hot tub, round, set in the deck to the east.
  b.section('hot-tub', 'static', () => {
    const x = 11.5, z = -8, r = 1.6;
    const ring = new THREE.RingGeometry(r, r + .4, 40);ring.rotateX(-Math.PI / 2);ring.translate(x, .035, z);b.mesh(ring, COPING, { cast: false });
    const plate = new THREE.RingGeometry(r + .39, 2.8, 40);plate.rotateX(-Math.PI / 2);plate.translate(x, .016, z);b.mesh(plate, STONE, { cast: false });
    b.cylinder(r, r, .9, [x, -.45, z], TILE, { seg: 40, open: true, cast: false });b.cylinder(r, r, .02, [x, -.9, z], TILE_DEEP, { seg: 40, cast: false });
    b.cylinder(r, r, .02, [x, -.1, z], { surface: 'water', color: '#6cc6cf', rough: .02, opacity: .72, clear: true, normal: .8, env: 1.8 }, { seg: 40, cast: false });
    b.water.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r });
  });
  b.section('loungers', 'static', () => {
    // A row on the south side, facing the water, the open deck in the middle left clear.
    for (const s of [-1, 1]) {
      for (const x of [5, 6.1, 7.6, 8.7]) lounger(b, s * x, -1.8, Math.PI, LINEN);
      for (const x of [5.55, 8.15]) parasol(b, s * x, -.35, '#f1ece1', 1.25);
      // Folded towels on a side table between each pair.
      b.box([.4, .4, .4], [s * 4.25, .2, -2.3], DECK);towel(b, s * 4.25, .4, -2.3, '#7fb2c0');
      b.solid(s * 4.25, -2.3, .45, .45, .45, { id: 'side-table' });
    }
  });
  b.section('cabanas', 'static', () => {
    for (const z of [-11, -6.2]) b.at(-15.5, 0, z, Math.PI / 2, () => {
      b.box([3.6, .03, 3.2], [0, .015, 0], DECK);
      for (const sx of [-1.7, 1.7]) for (const sz of [-1.5, 1.5]) b.box([.12, 2.7, .12], [sx, 1.35, sz], WHITE);
      b.box([3.8, .14, 3.4], [0, 2.75, 0], WHITE);b.box([3.9, .04, 3.5], [0, 2.85, 0], { surface: 'linen', color: '#e9e2d3', rough: .95 });
      // Curtains tied back at the front corners, drawn at the back.
      for (const sx of [-1.55, 1.55]) b.box([.4, 2.5, .08], [sx, 1.4, 1.42], { surface: 'linen', color: LINEN, rough: .95 }, { cast: false });
      b.box([3.3, 2.5, .04], [0, 1.4, -1.48], { surface: 'linen', color: LINEN, rough: .95 }, { cast: false });
      sofa(b, 0, -.6, 0, { seats: 3, color: '#e6ded0' });
      b.box([.9, .38, .5], [0, .19, .65], DECK);
      b.solid(0, -1.48, 3.6, .2, 2.7, { id: 'cabana-back', kind: 'wall' });
      for (const sx of [-1.7, 1.7]) b.solid(sx, 0, .2, 3.2, 2.7, { id: 'cabana-post', kind: 'wall' });
    });
  });
  b.section('pool-bar', 'static', () => {
    const x = 17.4, z = -8.6;
    b.at(x, 0, z, -Math.PI / 2, () => {
      // The counter faces west over the deck, under a timber pergola with a slatted roof.
      b.box([5.6, 1.05, .7], [0, .52, .4], { surface: 'deck', color: '#9a7752', rough: .7 });b.box([5.8, .06, .9], [0, 1.08, .45], { surface: 'marble', color: '#efeae0', rough: .2 });
      b.box([5.6, .9, .5], [0, .45, -1.4], DECK);for (let i = 0; i < 3; i++) for (let k = 0; k < 9; k++) b.cylinder(.04, .04, .28, [-2.2 + k * .55, 1.2 + i * .4, -1.45], { color: ['#c5d9c9', '#e6c89a', '#b9cfe0'][(i + k) % 3], rough: .2, opacity: .85, clear: true }, { seg: 8, cast: false });
      for (let i = 0; i < 3; i++) b.box([5.6, .04, .4], [0, 1.08 + i * .4, -1.45], DECK, { cast: false });
      for (const sx of [-2.9, 2.9]) for (const sz of [-1.8, 1.4]) b.box([.16, 3, .16], [sx, 1.5, sz], DECK);
      for (let i = 0; i < 12; i++) b.box([.08, .1, 3.6], [-2.75 + i * .5, 3.05, -.2], DECK);
      for (const sz of [-1.8, 1.4]) b.box([6, .14, .14], [0, 2.95, sz], DECK);
      for (let i = 0; i < 4; i++) stool(b, -1.8 + i * 1.2, 1.25, Math.PI);
      for (const sx of [-1.5, 0, 1.5]) b.sphere(.13, [sx, 2.6, -.2], GLOW, { seg: 10, cast: false });
      b.solid(0, .4, 5.6, .7, 1.1, { id: 'bar-counter' });b.solid(0, -1.4, 5.6, .5, 2.4, { id: 'bar-back' });
    });
  });
  b.section('towels', 'static', () => {
    b.at(-11.5, 0, 1.2, Math.PI / 2, () => {
      b.box([1.6, 1.3, .5], [0, .65, 0], WHITE);
      for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) towel(b, -.55 + k * .37, .28 + i * .38, .05, i % 2 ? '#7fb2c0' : '#f4efe4');
      b.solid(0, 0, 1.6, .5, 1.3, { id: 'towel-stand' });
    });
  });
  b.section('planting', 'static', () => {
    for (const [x, z, h] of [[-10.6, -15, 7], [10.6, -15, 6.4], [-10.6, -2.4, 6], [14.6, -2.4, 6.6], [-20, -15, 7.4], [20, -15, 6.8], [-20, 4.5, 6.2], [20, 4.5, 7], [-25, -6, 7.6], [25, -10, 7.2]] as const) {
      palm(b, x, z, h);b.cylinder(.7, .6, .45, [x, .22, z], STONE_WARM, { seg: 20 });
    }
    for (const [x, z] of [[-6, 5.2], [6, 5.2], [-13, 5], [13, 5]] as const) plant(b, x, z, 1.2, { color: '#d8ccb6', rough: .6 });
    // Hedges along the garden side of the deck.
    for (const s of [-1, 1]) b.box([17, .9, .8], [s * 12.5, .45, 6.6], { surface: 'hedge', color: '#5d7f45', rough: 1 }, { round: .2 });
    for (const s of [-1, 1]) b.solid(s * 12.5, 6.6, 17, .8, .9, { id: 'hedge' });
  });
  hotel(b);
  b.regions.push(
    { id: 'pool-deck', kind: 'court', bounds: [-4, -3.6, 4, 1.8], y: 0 },
    { id: 'deck-walk', kind: 'walkway', bounds: [-30, 2, 30, 3.6], y: 0 },
    { id: 'garden-path', kind: 'walkway', bounds: [-1.5, 6, 1.5, 66], y: 0 },
  );
}

/** The hotel wing beyond the pool: three floors of rooms with balconies, a glazed ground floor and an awning. */
function hotel(b: VenueBuilder) {
  b.section('hotel', 'static', () => {
    const z = -19, w = 46, h = 11;
    b.box([w, h, 6], [0, h / 2, z - 3], RENDER);b.box([w + .6, .4, 6.6], [0, h + .2, z - 3], WHITE);
    // Ground floor: glass doors between columns, an awning over the restaurant end.
    for (let x = -21; x <= 21; x += 3.5) b.box([.4, 3.4, .4], [x, 1.7, z + .2], WHITE);
    for (let x = -19.25; x <= 19.25; x += 3.5) b.box([3, 2.9, .06], [x, 1.45, z + .05], GLASS, { cast: false });
    b.box([14, .12, 2.4], [-14, 3.2, z + 1.2], { surface: 'linen', color: '#e9e2d3', rough: .9 }, { rx: -.12 });
    // Floors above: balconies with glass fronts, sliding doors behind.
    for (let f = 0; f < 2; f++) for (let x = -19.25; x <= 19.25; x += 3.5) {
      const y = 4 + f * 3.4;
      b.box([3.1, .14, 1.2], [x, y, z + .6], WHITE);b.box([3, .9, .04], [x, y + .52, z + 1.18], GLASS, { cast: false });
      b.box([2.2, 2.4, .05], [x, y + 1.25, z + .03], { color: '#56707a', rough: .1, metal: .3 }, { cast: false });
    }
    b.solid(0, z - 3, w, 6, h, { id: 'hotel', kind: 'wall' });
  });
}

/** The villa terrace high above the sea: the infinity pool, deck loungers, an outdoor lounge, a pergola, the villa. */
function infinity(b: VenueBuilder) {
  const edge = -15.4;
  // The terrace: limestone from the cliff edge back past the villa; timber deck east of the pool.
  for (const [x0, z0, x1, z1] of [[-60, edge, -7.45, 44.6], [7.45, edge, 60, 44.6], [-7.45, -5.55, 7.45, 44.6]] as const)
    b.box([x1 - x0, .06, z1 - z0], [(x0 + x1) / 2, -.03, (z0 + z1) / 2], { ...STONE_WARM, surface: 'travertine' }, { cast: false });
  b.box([5.6, .05, 10], [10.8, .005, -9.4], DECK, { cast: false });
  pool(b, -7, -14, 7, -6, { open: true, water: '#4aa8b8' });
  // The infinity edge: the water spills over a lip into a catch trough below; nothing stands beyond.
  b.section('infinity-edge', 'static', () => {
    b.box([14.9, .5, .5], [0, -.45, -14.3], { surface: 'concrete', color: '#c9bba5', rough: .7 }, { cast: false });
    b.box([14.9, .02, .5], [0, -.2, -14.3], { surface: 'water', color: '#4aa8b8', rough: .02, opacity: .7, clear: true, normal: .5 }, { cast: false, receive: false });
    // An unseen barrier at the lip: no one walks off the edge.
    const guard = b.box([14.9, 1.1, .1], [0, .45, -14.6], { color: '#000000', opacity: 0, clear: true }, { cast: false, receive: false });guard.material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });guard.userData.keep = true;
  });
  // The cliff and the sea far below, out to the horizon; islands to the west.
  b.section('sea', 'static', () => {
    b.box([400, 37, 2], [0, -21.5, edge - 1.1], { color: '#9a8a74', rough: 1, flat: true }, { cast: false });
    for (let i = 0; i < 26; i++) b.sphere(3 + (i % 4) * 1.6, [-60 + i * 4.8, -38 + (i % 3) * 3, edge - 7 - (i % 2) * 3], { color: i % 2 ? '#8c7c67' : '#a08f78', rough: 1, flat: true }, { scale: [1.6, 1, 1.2], seg: 7, cast: false });
    b.box([2000, .02, 2000], [0, -40, edge - 1000], { surface: 'water', color: '#5b8fa4', rough: .05, metal: .1, opacity: .95, normal: .6, env: 1.6 }, { cast: false, receive: false });
    for (const [x, z, r] of [[-180, -520, 40], [-90, -620, 26], [140, -700, 34]] as const) b.sphere(r, [x, -40, z], { color: '#6a7a72', rough: 1 }, { scale: [2.4, .55, 1.4], seg: 16, cast: false });
  });
  // Glass balustrade along the cliff edge either side of the pool.
  b.section('balustrade', 'static', () => {
    for (const s of [-1, 1]) {
      b.box([53, 1.05, .03], [s * 33.9, .55, edge], GLASS, { cast: false });b.box([53, .05, .07], [s * 33.9, 1.1, edge], CHROME, { cast: false });
      b.solid(s * 33.9, edge, 53, .2, 1.1, { id: 'balustrade', kind: 'wall' });
    }
    for (let x = -60; x <= 60; x += 2) if (Math.abs(x) > 7.5) b.box([.05, 1.05, .05], [x, .55, edge], CHROME, { cast: false });
  });
  b.section('deck-loungers', 'static', () => {
    for (const x of [9.1, 10.8, 12.5]) lounger(b, x, -9.2, Math.PI, '#efe8da');
    parasol(b, 10.8, -12.4, '#ece4d4', 1.6);
    b.box([.4, .4, .4], [11.95, .2, -6.9], DECK);b.box([.4, .4, .4], [9.65, .2, -6.9], DECK);
    for (const x of [9.65, 11.95]) b.solid(x, -6.9, .45, .45, .45, { id: 'side-table' });
  });
  b.section('lounge', 'static', () => {
    // An outdoor lounge facing the sea round a fire bowl.
    sofa(b, -10.6, -8, Math.PI, { seats: 3, color: '#e7dfd0', legs: IRON });
    sofa(b, -13.4, -10.4, Math.PI / 2, { seats: 2, color: '#e7dfd0', legs: IRON });
    const x = -10.6, z = -10.6;
    b.lathe([[0, 0], [.5, .02], [.62, .28], [.64, .4], [.56, .4], [.48, .3], [0, .3]], [x, 0, z], { surface: 'concrete', color: '#8b8378', rough: .8 }, 28);
    for (let i = 0; i < 5; i++) { const c = new THREE.ConeGeometry(.12 - i * .012, .35 - i * .03, 6);c.translate(x + Math.cos(i * 1.3) * .2, .48, z + Math.sin(i * 1.3) * .2);b.mesh(c, { color: '#ffa040', emissive: '#ff7a1a', glow: 1.1 }, { cast: false }); }
    b.solid(x, z, 1.3, 1.3, .45, { id: 'fire-bowl' });
    b.box([3.4, .015, 2.6], [-11.4, .01, -9.5], { surface: 'carpet-sand', color: '#d6c9b2', rough: 1 }, { cast: false });
  });
  b.section('pergola', 'static', () => {
    const x = 10.5, z = 3.6;
    for (const sx of [-2.6, 2.6]) for (const sz of [-2, 2]) { b.box([.18, 2.8, .18], [x + sx, 1.4, z + sz], { surface: 'deck', color: '#8a6a4a' });b.solid(x + sx, z + sz, .25, .25, 2.8, { id: 'pergola-post', kind: 'wall' }); }
    for (const sz of [-2, 2]) b.box([5.6, .18, .14], [x, 2.85, z + sz], { surface: 'deck', color: '#8a6a4a' });
    for (let i = 0; i < 11; i++) b.box([.08, .14, 4.4], [x - 2.5 + i * .5, 2.98, z], { surface: 'deck', color: '#8a6a4a' });
    // Climbing vines along the beams, a lantern string.
    for (let i = 0; i < 26; i++) b.sphere(.18 + (i % 3) * .05, [x - 2.7 + (i % 13) * .45, 3.05, z + (i < 13 ? -2 : 2)], { surface: 'leaves', color: '#5d7f45', rough: 1 }, { seg: 6, cast: false });
    for (let i = 0; i < 8; i++) b.sphere(.06, [x - 2.1 + i * .6, 2.6, z], GLOW, { seg: 6, cast: false });
    outdoorTable(b, x - 1.1, z, 4);outdoorTable(b, x + 1.3, z, 4);
  });
  b.section('planters', 'static', () => {
    for (const [x, z] of [[-14, -13], [14, -13], [-14, 7], [14, 7.6], [-6.5, 8.4], [6.5, 8.4]] as const) {
      b.box([1.4, .7, 1.4], [x, .35, z], { surface: 'concrete', color: '#cfc2ab', rough: .8 }, { round: .04 });
      if (Math.abs(x) > 10) palm(b, x, z, 6.4);else plant(b, x, z, 1.6, { color: '#cfc2ab', rough: .8 }, .7);
      b.solid(x, z, 1.4, 1.4, .7, { id: 'planter' });
    }
    // Lanterns along the terrace.
    for (const x of [-9, -4.5, 4.5]) { b.box([.3, .5, .3], [x, .25, 7.8], { color: '#3a3836', rough: .6 });b.box([.2, .3, .2], [x, .32, 7.8], GLOW, { cast: false });b.solid(x, 7.8, .35, .35, .55, { id: 'lantern' }); }
  });
  villa(b);
  // Hillside gardens beyond the terrace on both sides.
  b.section('hillside', 'static', () => {
    for (const s of [-1, 1]) {
      b.box([120, .05, 200], [s * 120, -.03, 80], LAWN, { cast: false });
      for (let i = 0; i < 10; i++) palm(b, s * (24 + (i % 5) * 7), -10 + Math.floor(i / 5) * 14 + (i % 2) * 3, 6 + (i % 3));
    }
  });
  b.regions.push(
    { id: 'terrace', kind: 'court', bounds: [-6, -3, 6, 8], y: 0 },
    { id: 'pool-walk', kind: 'walkway', bounds: [-30, -4.6, 30, -3.2], y: 0 },
  );
}

/** The villa's glass front behind the terrace: sliding doors under a deep roof with a timber soffit. */
function villa(b: VenueBuilder) {
  b.section('villa', 'wall', () => {
    const z = 10.4, w = 26;
    b.box([w, 3.6, 4.4], [0, 1.8, z + 6.2], RENDER);for (const s of [-1, 1]) b.box([.3, 3.6, 4], [s * (w / 2 - .15), 1.8, z + 2], RENDER);
    b.box([w + 2, .35, 10.5], [0, 3.75, z + 3.2], WHITE);b.box([w + 2, .04, 2.6], [0, 3.56, z - .7], { surface: 'deck', color: '#9b7a58', rough: .7 }, { cast: false });
    for (let x = -11.5; x <= 11.5; x += 2.875) b.box([.12, 3.3, .12], [x, 1.65, z], { color: '#3a3836', rough: .5, metal: .4 });
    for (let x = -10.06; x <= 10.06; x += 2.875) b.box([2.7, 3.2, .04], [x, 1.6, z + .02], GLASS, { cast: false });
    // Warm light inside, a glimpse of a sofa and a lamp.
    b.box([w - 1, 3.2, .05], [0, 1.6, z + 3.5], { color: '#e9d8bd', emissive: '#f0c88a', glow: .35 }, { cast: false });
    sofa(b, -4, z + 2.2, 0, { seats: 3, color: '#cbbfa9' });
    b.cylinder(.22, .3, .4, [4, 1.5, z + 2.6], { color: '#f4e6c8', emissive: '#ffd590', glow: 1.2 }, { seg: 14, cast: false });b.cylinder(.02, .02, 1.3, [4, .65, z + 2.6], IRON, { seg: 6 });
    b.solid(0, z + 4, w, 8, 3.6, { id: 'villa', kind: 'wall' });
  });
}

/** The low sun over the sea. */
function sun(group: THREE.Group) {
  const disc = new THREE.Mesh(new THREE.SphereGeometry(18, 24, 12), new THREE.MeshBasicMaterial({ color: '#ffd9a0', fog: false }));
  disc.position.set(-70, 8, -520);disc.name = 'sun';group.add(disc);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(36, 24, 12), new THREE.MeshBasicMaterial({ color: '#ffc890', transparent: true, opacity: .25, fog: false, depthWrite: false }));
  halo.position.copy(disc.position);group.add(halo);
}
