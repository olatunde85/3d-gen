/**
 * The open-air dining sets, built in code for Studio's `restaurant-terrace` and `rooftop-bar`.
 *
 * Plan (metres, Studio's frame; the view is to -Z, the building the cast came out of is behind, to +Z):
 * - Restaurant terrace (golden hour): a hillside restaurant's stone terrace x -11…11, z -9…7 above a valley of
 *   vineyards running down to the sea. A stone balustrade along the edge (z -9); tables laid in white along it and
 *   under a vine pergola; olive trees in big pots, lanterns and string lights; the waiters' station and the
 *   restaurant's front with its open doors at z 12. The aisle x -1.2…1.2 and the open floor x -3…3, z -3…3 stay clear.
 * - Rooftop bar (night): the roof of a city tower, a deck x -13…13, z -10…9 inside a glass balustrade, the city's
 *   lit towers all round. The bar along the north (z -7) with its glowing back bar and high stools; high tables;
 *   lounge sofas round a fire table to the west; daybeds to the east; planters, festoon lights and the lift
 *   lobby at z 9. The open floor x -3.5…3.5, z -3…5 stays clear.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { plant, sofa, IRON } from './furniture';

type TerraceId = 'restaurant-terrace' | 'rooftop-bar';

const rand = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;return x - Math.floor(x); };

const STONE: Look = { surface: 'paving', color: '#d9cbb3', rough: .85 };
const STONE_WALL: Look = { surface: 'ashlar', color: '#d2c3a8', rough: .9 };
const LINEN: Look = { surface: 'linen', color: '#f5f1e8', rough: .95 };
const TIMBER: Look = { surface: 'deck', color: '#8a6a4a', rough: .8 };
const DECK: Look = { surface: 'deck', color: '#7a5f46', rough: .75 };
const RENDER: Look = { surface: 'stucco', color: '#e9dcc4', rough: .9 };
const TERRACOTTA: Look = { color: '#b9805e', rough: .85 };
const GLASS: Look = { color: '#cfe0e3', rough: .05, metal: .2, opacity: .2, clear: true };
const CHROME: Look = { color: '#c9ced2', rough: .25, metal: .9 };
const LEAF: Look = { surface: 'leaves', color: '#6a8a4c', rough: .9 };
const OLIVE: Look = { surface: 'leaves', color: '#8a9a6c', rough: .9 };
const GLOW: Look = { color: '#fff1c8', emissive: '#ffd890', glow: 2 };
const CANDLE: Look = { color: '#fff4d8', emissive: '#ffc870', glow: 1.6 };

export function buildTerrace(id: TerraceId, opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder(id);
  if (id === 'restaurant-terrace') restaurant(b);else rooftopBar(b);
  b.finish(opts.compact !== false);
  const g = b.group;
  // Both floors end at a drop: the cast and the maps keep to them.
  const floor = id === 'restaurant-terrace' ? { minX: -29.7, maxX: 29.7, minZ: -8.9, maxZ: 11.9 } : { minX: -13.9, maxX: 13.9, minZ: -10.9, maxZ: 9.9 };
  g.userData.roomBounds = { ...floor };g.userData.performanceBounds = { ...floor };
  g.userData.waterAreas = b.water.map((w) => ({ ...w }));
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  g.userData.viewDistance = id === 'restaurant-terrace' ? [150, 950] : [220, 1100];
  if (id === 'restaurant-terrace') sun(g);
  return b;
}

/** A dining chair with a woven seat; the seat faces yaw. */
function bistroChair(b: VenueBuilder, x: number, z: number, yaw: number, frame: Look) {
  b.at(x, 0, z, yaw, () => {
    b.box([.44, .05, .42], [0, .46, 0], { surface: 'linen', color: '#c9a878', rough: .95 });
    for (const sx of [-.19, .19]) { b.box([.035, .9, .035], [sx, .45, -.19], frame);b.box([.035, .46, .035], [sx, .23, .18], frame); }
    for (let i = 0; i < 2; i++) b.box([.4, .05, .025], [0, .7 + i * .16, -.19], frame);
    b.seat(0, .49, .02, 0);
  });
}

/** A table laid for dinner: a white cloth, plates, glasses and a candle; chairs on the sides given. */
function dinnerTable(b: VenueBuilder, x: number, z: number, opts: { w: number; d: number; seats: [number, number, number][]; frame: Look; yaw?: number }) {
  b.at(x, 0, z, opts.yaw ?? 0, () => {
    const { w, d } = opts;
    b.box([w, .04, d], [0, .74, 0], TIMBER);b.box([w + .12, .01, d + .12], [0, .765, 0], LINEN, { cast: false });
    for (const s of [-1, 1]) b.box([w + .12, .28, .01], [0, .63, s * (d / 2 + .06)], LINEN, { cast: false });
    for (const s of [-1, 1]) b.box([.01, .28, d + .12], [s * (w / 2 + .06), .63, 0], LINEN, { cast: false });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box([.05, .72, .05], [sx * (w / 2 - .08), .36, sz * (d / 2 - .08)], TIMBER);
    for (const [cx, cz, yaw] of opts.seats) {
      bistroChair(b, cx, cz, yaw, opts.frame);
      const px = cx * .55, pz = cz * .55;
      b.cylinder(.13, .11, .015, [px, .78, pz], { color: '#fbfaf6', rough: .3 }, { seg: 20, cast: false });
      b.cylinder(.035, .03, .12, [px + .16, .84, pz - .06], { color: '#e4ecea', rough: .05, opacity: .5, clear: true }, { seg: 10, cast: false });
    }
    b.cylinder(.04, .045, .12, [0, .83, 0], { color: '#e8e4dc', rough: .1, opacity: .6, clear: true }, { seg: 10, cast: false });b.cylinder(.012, .012, .03, [0, .9, 0], CANDLE, { seg: 6, cast: false });
    b.solid(0, 0, w + .2, d + .2, .8, { id: 'table' });
  });
}

/** An olive tree in a big terracotta pot. */
function olive(b: VenueBuilder, x: number, z: number, seed: number) {
  b.lathe([[0, 0], [.42, 0], [.55, .2], [.6, .7], [.64, .74], [0, .74]], [x, 0, z], TERRACOTTA, 20);
  const pts = [new THREE.Vector3(x, .7, z), new THREE.Vector3(x + .15, 1.4, z + .05), new THREE.Vector3(x - .1, 2.1, z - .1), new THREE.Vector3(x + .05, 2.6, z)];
  b.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .09, 7), { color: '#6f6455', rough: 1 });
  for (let i = 0; i < 8; i++) { const a = i * 2.3 + seed;b.sphere(.42 + rand(seed + i) * .2, [x + Math.cos(a) * .55, 2.6 + (i % 3) * .25, z + Math.sin(a) * .55], OLIVE, { scale: [1.2, .7, 1.1], seg: 8 }); }
  b.solid(x, z, 1.3, 1.3, .75, { id: 'olive-pot' });
}

/** Festoon lights from (ax, az) to (bx, bz) at height h, sagging in the middle. */
function festoon(b: VenueBuilder, a: [number, number], c: [number, number], h: number, sag = .6, n = 20) {
  for (let i = 1; i < n; i++) { const t = i / n;b.sphere(.055, [a[0] + (c[0] - a[0]) * t, h - Math.sin(t * Math.PI) * sag, a[1] + (c[1] - a[1]) * t], GLOW, { seg: 6, cast: false }); }
}

// ——— Restaurant terrace ———

function restaurant(b: VenueBuilder) {
  const edge = -9;
  b.section('terrace', 'static', () => {
    b.box([60, .06, 40], [0, -.03, edge + 20], STONE, { cast: false });
    // The stone balustrade along the edge, a gap-free run with a broad coping to lean on.
    b.box([60, .9, .4], [0, .45, edge - .2], STONE_WALL);b.box([60, .08, .55], [0, .94, edge - .2], { surface: 'ashlar', color: '#e3d6bf', rough: .8 });
    b.solid(0, edge - .2, 60, .4, 1, { id: 'balustrade', kind: 'wall' });
    for (const s of [-1, 1]) { b.box([.4, .9, 16], [s * 30, .45, edge + 8], STONE_WALL);b.solid(s * 30, edge + 8, .4, 16, 1, { id: 'side-wall', kind: 'wall' }); }
    // Geraniums in boxes along the coping.
    for (let x = -24; x <= 24; x += 4) { if (Math.abs(x) < 2) continue;b.box([1.2, .22, .3], [x, 1.09, edge - .2], TERRACOTTA, { cast: false });for (let i = 0; i < 6; i++) b.sphere(.08, [x - .45 + i * .18, 1.25, edge - .2 + (i % 2 - .5) * .1], { color: i % 2 ? '#e8a6a0' : '#f1d6c8', rough: .8 }, { seg: 6, cast: false }); }
  });
  b.section('tables', 'static', () => {
    const frame: Look = { color: '#5a4b3c', rough: .6 };
    // Tables for two along the balustrade, four-seat tables behind, two long tables under the pergola.
    for (const x of [-9.2, -6.2, 6.2, 9.2]) dinnerTable(b, x, edge + 1.3, { w: .8, d: .8, frame, seats: [[-.62, 0, Math.PI / 2], [.62, 0, -Math.PI / 2]] });
    for (const x of [-7.6, 7.6]) dinnerTable(b, x, edge + 4.4, { w: 1.2, d: .9, frame, seats: [[-.35, -.72, 0], [.35, -.72, 0], [-.35, .72, Math.PI], [.35, .72, Math.PI]] });
    for (const s of [-1, 1]) dinnerTable(b, s * 7.4, 2.6, { w: 2.6, d: .95, frame, seats: [[-.85, -.75, 0], [0, -.75, 0], [.85, -.75, 0], [-.85, .75, Math.PI], [0, .75, Math.PI], [.85, .75, Math.PI]] });
  });
  b.section('pergola', 'static', () => {
    for (const s of [-1, 1]) {
      const cx = s * 7.4, cz = 2.6;
      for (const dx of [-2.4, 2.4]) for (const dz of [-2, 2]) { b.box([.18, 2.9, .18], [cx + dx, 1.45, cz + dz], TIMBER);b.solid(cx + dx, cz + dz, .25, .25, 2.9, { id: 'pergola-post', kind: 'wall' }); }
      for (const dz of [-2, 2]) b.box([5.2, .18, .14], [cx, 2.95, cz + dz], TIMBER);
      for (let i = 0; i < 10; i++) b.box([.08, .14, 4.4], [cx - 2.3 + i * .51, 3.08, cz], TIMBER);
      for (let i = 0; i < 46; i++) b.sphere(.2 + rand(i + s * 7) * .12, [cx - 2.6 + rand(i * 3 + s) * 5.2, 3.15 + rand(i + 9) * .15, cz - 2.1 + rand(i * 5 + s) * 4.2], LEAF, { seg: 6, cast: false });
      for (let i = 0; i < 9; i++) b.sphere(.07, [cx - 2.4 + rand(i + 40) * 4.8, 2.92, cz - 1.8 + rand(i + 50) * 3.6], { color: '#5d3b52', rough: .6 }, { seg: 6, cast: false });
      festoon(b, [cx - 2.4, cz], [cx + 2.4, cz], 2.85, .25, 10);
    }
  });
  b.section('planting', 'static', () => {
    for (const [x, z, k] of [[-11.6, edge + 1.4, 1], [11.6, edge + 1.6, 2], [-3.2, edge + 1, 3], [3.2, edge + 1, 4], [-12.4, 5.6, 5], [12.4, 5.6, 6]] as const) olive(b, x, z, k);
    // Lanterns on the balustrade and festoon lights across the open middle.
    for (const x of [-1.6, 1.6]) { b.box([.22, .32, .22], [x, 1.14, edge - .2], { color: '#3a3836', rough: .6 });b.box([.15, .22, .15], [x, 1.15, edge - .2], GLOW, { cast: false }); }
    for (const x of [-4.6, 4.6]) { b.cylinder(.05, .06, 3.6, [x, 1.8, edge + .3], IRON, { seg: 8 });b.solid(x, edge + .3, .2, .2, 3.6, { id: 'light-pole' }); }
    for (const x of [-4.6, 4.6]) { b.cylinder(.05, .06, 3.6, [x, 1.8, 6.4], IRON, { seg: 8 });b.solid(x, 6.4, .2, .2, 3.6, { id: 'light-pole' }); }
    festoon(b, [-4.6, edge + .3], [4.6, 6.4], 3.5, .8, 24);festoon(b, [4.6, edge + .3], [-4.6, 6.4], 3.5, .8, 24);
  });
  // The restaurant's front: rendered walls, open glazed doors with warm light inside, an awning, the waiters' station.
  b.section('restaurant', 'wall', () => {
    const z = 12;
    b.box([30, 4.6, .4], [0, 2.3, z + .2], RENDER);b.box([30, 4.6, 6], [0, 2.3, z + 6.4], RENDER);b.box([30.4, .3, 6.8], [0, 4.75, z + 3.2], { surface: 'roof', color: '#a5674a', rough: .9 });
    for (const x of [-6, -2, 2, 6]) {
      b.box([2.6, 2.6, .05], [x, 1.3, z - .01], { color: '#e9d8bd', emissive: '#f0c88a', glow: .45 }, { cast: false });
      for (const s of [-1, 1]) b.box([.06, 2.7, .08], [x + s * 1.3, 1.35, z - .03], { color: '#4d5c52', rough: .5 });b.box([2.7, .08, .08], [x, 2.68, z - .03], { color: '#4d5c52', rough: .5 });
    }
    b.box([10, .06, 1.6], [0, 3, z - .8], { surface: 'linen', color: '#d8cdb5', rough: .9 }, { rx: -.15 });
    b.solid(0, z + 3.2, 30, 6.8, 4.6, { id: 'restaurant', kind: 'wall' });
  });
  b.section('station', 'static', () => {
    b.at(-11.6, 0, 1.4, Math.PI / 2, () => {
      b.box([1.6, .95, .6], [0, .48, 0], TIMBER);b.box([1.7, .05, .7], [0, .97, 0], { surface: 'marble', color: '#ece6da', rough: .2 });
      for (let i = 0; i < 4; i++) b.cylinder(.04, .04, .3, [-.5 + i * .3, 1.15, -.1], { color: ['#4a2f3a', '#c9d8c9', '#4a2f3a', '#e6d7a4'][i], rough: .15 }, { seg: 8, cast: false });
      b.solid(0, 0, 1.7, .7, 1, { id: 'waiter-station' });
    });
  });
  valley(b, edge);
  b.regions.push(
    { id: 'terrace-floor', kind: 'court', bounds: [-3, -3, 3, 3], y: 0 },
    { id: 'terrace-aisle', kind: 'walkway', bounds: [-1.2, edge + .4, 1.2, 11.6], y: 0 },
    { id: 'terrace-walk', kind: 'walkway', bounds: [-28, -.6, 28, .6], y: 0 },
  );
}

/** The valley below the terrace: vineyard rows on the slopes, cypresses, a village, the sea and the evening sun. */
function valley(b: VenueBuilder, edge: number) {
  b.section('valley', 'static', () => {
    // The hillside drops away below the balustrade.
    b.box([400, 30, 3], [0, -15.2, edge - 1.9], { color: '#9b8b72', rough: 1, flat: true }, { cast: false });
    b.box([1400, .1, 900], [0, -30, edge - 450], { surface: 'grass', color: '#8a9460', rough: 1 }, { cast: false });
    // Vineyard rows down the slope.
    for (let r = 0; r < 28; r++) {
      const z = edge - 14 - r * 3.2, y = -30 + Math.max(0, 22 - r * .9);
      b.box([140, .9, .5], [-10 + (r % 2) * 4, y + .45, z], { color: r % 2 ? '#5d7440' : '#66804a', rough: 1 }, { cast: false });
    }
    // Cypresses and a farmhouse or two among the vines.
    for (let i = 0; i < 26; i++) {
      const x = -120 + rand(i) * 240, z = edge - 30 - rand(i + 9) * 160, h = 9 + rand(i + 4) * 6, y = -30 + Math.max(0, 22 - (edge - 14 - z) / 3.2 * .9);
      const c = new THREE.ConeGeometry(h * .13, h, 8);c.translate(x, y + h / 2, z);b.mesh(c, { color: '#3e5a38', rough: 1 }, { cast: false });
    }
    for (const [x, z] of [[-60, -110], [45, -140], [90, -200]] as const) { b.box([12, 6, 8], [x, -27, z], RENDER, { cast: false });b.box([13, .6, 9], [x, -23.7, z], { color: '#a5674a', rough: .9 }, { cast: false }); }
    b.box([3000, .02, 1400], [0, -29, edge - 1100], { surface: 'water', color: '#6a95a6', rough: .05, metal: .1, opacity: .95, normal: .5, env: 1.4 }, { cast: false, receive: false });
    for (const [x, z, r] of [[-260, -600, 60], [200, -520, 80]] as const) b.sphere(r, [x, -30, z], { color: '#6f7d66', rough: 1 }, { scale: [2.2, .5, 1.2], seg: 16, cast: false });
  });
}

/** The low evening sun over the sea. */
function sun(group: THREE.Group) {
  const disc = new THREE.Mesh(new THREE.SphereGeometry(18, 24, 12), new THREE.MeshBasicMaterial({ color: '#ffd9a0', fog: false }));
  disc.position.set(60, 18, -560);disc.name = 'sun';group.add(disc);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(36, 24, 12), new THREE.MeshBasicMaterial({ color: '#ffc890', transparent: true, opacity: .25, fog: false, depthWrite: false }));
  halo.position.copy(disc.position);group.add(halo);
}

// ——— Rooftop bar ———

const STREET = -70;

function rooftopBar(b: VenueBuilder) {
  b.section('deck', 'static', () => {
    b.box([28, .06, 21], [0, -.03, -.5], DECK, { cast: false });
    // Glass balustrade round the deck, open only at the lift lobby.
    for (const [a, c] of [[[-14, -11], [14, -11]], [[-14, -11], [-14, 10]], [[14, -11], [14, 10]], [[-14, 10], [-4.1, 10]], [[4.1, 10], [14, 10]]] as const) {
      const cx = (a[0] + c[0]) / 2, cz = (a[1] + c[1]) / 2, l = Math.hypot(c[0] - a[0], c[1] - a[1]), alongX = a[1] === c[1];
      b.box(alongX ? [l, 1.1, .03] : [.03, 1.1, l], [cx, .55, cz], GLASS, { cast: false });b.box(alongX ? [l, .05, .08] : [.08, .05, l], [cx, 1.12, cz], CHROME, { cast: false });
      b.solid(cx, cz, alongX ? l : .2, alongX ? .2 : l, 1.15, { id: 'balustrade', kind: 'wall' });
    }
    // The tower's edge below the deck.
    b.box([30, 2, 23], [0, -1.1, -.5], { surface: 'concrete', color: '#3d4247', rough: .8 }, { cast: false });
  });
  b.section('bar', 'static', () => {
    const z = -7.4;
    // The counter faces south over the deck; the back bar glows against the night.
    b.box([7, 1.05, .7], [0, .53, z + .5], { color: '#2b2d31', rough: .4, metal: .3 });b.box([7.2, .06, .9], [0, 1.08, z + .55], { surface: 'marble-black', rough: .15 });
    b.box([7, .04, .06], [0, .2, z + .88], { color: '#ffd8a0', emissive: '#ffbf70', glow: 1.6 }, { cast: false });
    for (let i = 0; i < 6; i++) barStool(b, -2.75 + i * 1.1, z + 1.35);
    // A canopy over the bar on slim posts, pendant lights under it.
    for (const sx of [-3.8, 3.8]) for (const dz of [-2.2, 1.6]) { b.box([.1, 3.1, .1], [sx, 1.55, z + dz], CHROME);b.solid(sx, z + dz, .2, .2, 3.1, { id: 'canopy-post', kind: 'wall' }); }
    b.box([8, .12, 4.2], [0, 3.15, z - .3], { color: '#2b2d31', rough: .5 });
    for (const x of [-2.4, -.8, .8, 2.4]) { b.cylinder(.005, .005, .6, [x, 2.8, z + .6], IRON, { seg: 4, cast: false });b.sphere(.12, [x, 2.45, z + .6], GLOW, { seg: 12, cast: false }); }
    b.solid(0, z + .5, 7.2, .9, 1.1, { id: 'bar-counter' });
  });
  // The back bar hides when a shot looks past it from the north.
  b.section('back-bar', 'wall', () => {
    const z = -7.4;
    b.box([7, 2.6, .45], [0, 1.3, z - 1.7], { color: '#24262a', rough: .5 });
    b.box([6.6, 2, .02], [0, 1.6, z - 1.46], { color: '#5a3a24', emissive: '#d08a4a', glow: .5 }, { cast: false });
    for (let i = 0; i < 3; i++) { b.box([6.6, .03, .3], [0, .95 + i * .55, z - 1.42], { color: '#c9ced2', rough: .1, metal: .8 }, { cast: false });for (let k = 0; k < 16; k++) b.cylinder(.035, .035, .26, [-3.1 + k * .41, 1.1 + i * .55, z - 1.4], { color: ['#c8e0d4', '#e8c890', '#9bb8d6', '#d8a8b8'][(i + k) % 4], rough: .1, opacity: .85, clear: true, emissive: ['#4a6a5a', '#7a5a2a', '#3a5a7a', '#6a3a4a'][(i + k) % 4], glow: .4 }, { seg: 8, cast: false }); }
    b.solid(0, z - 1.7, 7, .45, 2.6, { id: 'back-bar' });
  });
  b.section('lounge', 'static', () => {
    const fx = -9, fz = -1;
    // Low sofas round a fire table.
    sofa(b, fx, fz - 2, 0, { seats: 3, color: '#c9c1b2', legs: IRON });sofa(b, fx - 2.3, fz, Math.PI / 2, { seats: 2, color: '#c9c1b2', legs: IRON });sofa(b, fx, fz + 2, Math.PI, { seats: 3, color: '#c9c1b2', legs: IRON });
    b.box([1.8, .38, .9], [fx, .19, fz], { surface: 'concrete', color: '#5d5f62', rough: .8 });b.box([1.3, .02, .3], [fx, .39, fz], { color: '#2a2a2a' }, { cast: false });
    for (let i = 0; i < 7; i++) { const c = new THREE.ConeGeometry(.08, .25 + (i % 3) * .06, 6);c.translate(fx - .55 + i * .18, .52, fz);b.mesh(c, { color: '#ffa040', emissive: '#ff7a1a', glow: 1.3 }, { cast: false }); }
    b.solid(fx, fz, 1.8, .9, .4, { id: 'fire-table' });
    b.box([4.4, .015, 4.6], [fx - .4, .008, fz], { surface: 'carpet-sand', color: '#8c8478', rough: 1 }, { cast: false });
  });
  b.section('high-tables', 'static', () => {
    for (const [x, z] of [[5.2, -2.4], [8.4, -2.4], [5.2, 1.4], [8.4, 1.4]] as const) {
      b.cylinder(.4, .4, .04, [x, 1.05, z], { surface: 'marble', rough: .2 }, { seg: 24 });b.cylinder(.04, .04, 1.03, [x, .52, z], CHROME, { seg: 8 });b.cylinder(.25, .28, .03, [x, .015, z], CHROME, { seg: 20 });
      b.cylinder(.03, .035, .09, [x, 1.12, z], CANDLE, { seg: 8, cast: false });
      for (const a of [0, Math.PI]) barStool(b, x + Math.sin(a) * .72, z + Math.cos(a) * .72, a + Math.PI);
      b.solid(x, z, .85, .85, 1.1, { id: 'high-table' });
    }
  });
  b.section('daybeds', 'static', () => {
    for (const z of [5.2]) for (const x of [9.2, 11.6]) {
      b.at(x, 0, z, Math.PI, () => {
        b.box([1.9, .35, 1.9], [0, .18, 0], { color: '#3a3c40', rough: .6 });b.box([1.8, .14, 1.8], [0, .42, 0], { surface: 'linen', color: '#e3dbcc', rough: .95 }, { round: .05 });
        b.box([1.8, .4, .2], [0, .68, -.8], { surface: 'linen', color: '#e3dbcc', rough: .95 }, { round: .06, rx: -.15 });
        b.seat(-.45, .5, .1, 0);b.seat(.45, .5, .1, 0);b.solid(0, 0, 1.9, 1.9, .6, { id: 'daybed' });
      });
    }
  });
  b.section('planters', 'static', () => {
    for (const [x, z] of [[-13, 8.4], [13, 8.4], [-5, -10.2], [5, -10.2]] as const) {
      b.box([1.2, .7, 1.2], [x, .35, z], { color: '#3a3c40', rough: .6 });plant(b, x, z, 1.5, { color: '#3a3c40', rough: .6 }, .7);
      b.solid(x, z, 1.2, 1.2, .7, { id: 'planter' });
    }
    // Festoon lights from the canopy out to poles at the corners.
    const poles = [[-13.4, 9.4], [13.4, 9.4], [-13.4, -10.4], [13.4, -10.4]] as const;
    for (const [x, z] of poles) { b.cylinder(.05, .06, 3.8, [x, 1.9, z], IRON, { seg: 8 });b.solid(x, z, .2, .2, 3.8, { id: 'light-pole' }); }
    festoon(b, [-13.4, 9.4], [13.4, 9.4], 3.7, .9, 30);festoon(b, [-13.4, 9.4], [-3.8, -5.8], 3.7, .9, 18);festoon(b, [13.4, 9.4], [3.8, -5.8], 3.7, .9, 18);
    festoon(b, [-13.4, -10.4], [-3.8, -9], 3.7, .4, 10);festoon(b, [13.4, -10.4], [3.8, -9], 3.7, .4, 10);
  });
  // The lift lobby: a glass box on the south side with its doors onto the deck.
  b.section('lobby', 'wall', () => {
    const z = 10;
    b.box([8, 3.2, .05], [0, 1.6, z], GLASS, { cast: false });b.box([8.2, .2, 4.2], [0, 3.3, z + 2], { color: '#2b2d31', rough: .5 });
    b.box([8, 3.2, .2], [0, 1.6, z + 4], { color: '#2f3236', rough: .6 });for (const s of [-1, 1]) b.box([.2, 3.2, 4], [s * 4, 1.6, z + 2], { color: '#2f3236', rough: .6 });
    b.box([7.6, 3, .02], [0, 1.6, z + 3.88], { color: '#d8c8a8', emissive: '#e8c890', glow: .45 }, { cast: false });
    for (const x of [-1.2, 1.2]) b.box([1.1, 2.4, .05], [x, 1.2, z + 3.86], CHROME, { cast: false });
    b.solid(0, z + 2, 8.2, 4.2, 3.4, { id: 'lift-lobby', kind: 'wall' });
  });
  skyline(b);
  b.regions.push(
    { id: 'bar-floor', kind: 'court', bounds: [-3.5, -3, 3.5, 5], y: 0 },
    { id: 'deck-walk', kind: 'walkway', bounds: [-12, 6.6, 12, 8.4], y: 0 },
  );
}

/** A tall bar stool: a round padded seat on a chrome stem, a foot ring; the seat faces yaw. */
function barStool(b: VenueBuilder, x: number, z: number, yaw = Math.PI) {
  b.cylinder(.2, .2, .08, [x, .78, z], { surface: 'leather', color: '#5a4636', rough: .5 }, { seg: 18 });
  b.cylinder(.03, .03, .76, [x, .38, z], CHROME, { seg: 8 });b.cylinder(.22, .24, .03, [x, .015, z], CHROME, { seg: 18 });
  const ring = new THREE.TorusGeometry(.17, .012, 6, 20);ring.rotateX(Math.PI / 2);ring.translate(x, .3, z);b.mesh(ring, CHROME, { cast: false });
  b.seat(x, .82, z, yaw);b.solid(x, z, .45, .45, .84, { id: 'stool' });
}

/** The city at night all round the tower: lit windows, towers with red-free warm and cool lights, the streets below. */
function skyline(b: VenueBuilder) {
  b.section('city', 'static', () => {
    b.box([1400, .1, 1400], [0, STREET, 0], { surface: 'asphalt', color: '#2a2c30', rough: .95 }, { cast: false });
    for (const x of [-40, 70, -150, 170]) b.box([10, .12, 1400], [x, STREET + .05, 0], { color: '#3a3a36', emissive: '#d8b070', glow: .15 }, { cast: false });
    const bodies = ['#2a2e36', '#30343c', '#262a30', '#343840'];
    let i = 0;
    for (let gx = -7; gx <= 7; gx++) for (let gz = -7; gz <= 7; gz++) {
      const x = gx * 50 + ((gx * 7 + gz * 3) % 5) * 3, z = gz * 48 + ((gx * 3 + gz * 5) % 4) * 3;
      if (Math.abs(x) < 40 && Math.abs(z) < 40) continue;
      const k = rand(gx * 31 + gz * 7), far = Math.abs(x) > 180 || Math.abs(z) > 180;
      // Near the tower the city stays below the deck; further out the tallest towers rise above it.
      const h = far ? 40 + k * 90 : 35 + k * 32, w = 18 + (i % 3) * 6, d = 18 + ((i + 1) % 3) * 6;
      b.box([w, h, d], [x, STREET + h / 2, z], { color: bodies[i % 4], rough: .7 }, { cast: false });
      const warm = i % 3 !== 0, lit: Look = { color: warm ? '#f2d6a0' : '#c8dcef', emissive: warm ? '#e8b870' : '#9cc0e8', glow: .5 + (i % 4) * .15 };
      for (let y = STREET + 4; y < STREET + h - 2; y += 3.6) if (rand(i * 13 + y) > .35) b.box([w + .06, .9, d + .06], [x, y, z], lit, { cast: false });
      if (far && i % 4 === 0) b.sphere(.6, [x, STREET + h + .8, z], { color: '#fff', emissive: '#ffffff', glow: 2 }, { seg: 6, cast: false });
      i++;
    }
  });
}
