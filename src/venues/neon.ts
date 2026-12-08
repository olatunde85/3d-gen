/**
 * The night district, built in code for Studio's `neon-street` and `alley` (the neon alley): wet asphalt, shopfronts
 * glowing under neon signs, lit windows above, coloured light pooling on the ground.
 *
 * Plan (metres, Studio's frame):
 * - Neon street: the road x -5.5…5.5 runs along Z (z -80…80), pavements x ±5.5…±11 level with it, shopfronts on
 *   both sides at x ±11. A crossing at z 10 with traffic lights, a bus shelter at (8.6, -18), a food cart with stools
 *   at (-8.4, -30), vending machines, lamp posts, lantern strings across the street. Vehicles drive along x ±2.6.
 * - Neon alley: a back lane x -3…3 along Z (z -30…30) between the district's rear walls: service doors under
 *   coloured lamps, pipework, air-conditioning units, steam, the backs of neon signs, lanterns overhead, a hatch bar
 *   with stools at (2.3, 6). The street glows at the south end (z 34); a wall with a staff door closes the north end.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { lampPost } from './furniture';

type NeonId = 'neon-street' | 'alley';

const WET: Look = { surface: 'asphalt', color: '#33383e', rough: .28, metal: .35, env: 2.2 };
const PAVE: Look = { surface: 'paving', color: '#5b5f66', rough: .4, metal: .2, env: 1.8 };
const KERB: Look = { surface: 'concrete', color: '#7b7f84', rough: .6 };
const IRON: Look = { color: '#1f2226', rough: .5, metal: .6 };
const STEEL: Look = { surface: 'brushed', color: '#7d858a', rough: .45, metal: .7 };
const DARK_GLASS: Look = { color: '#1d262e', rough: .1, metal: .4, env: 1.6 };
const WALLS: Look[] = [
  { surface: 'concrete', color: '#4c525a', rough: .85 }, { surface: 'tile-white', color: '#6a6f78', rough: .5 },
  { surface: 'brick', color: '#5e4a44', rough: .9 }, { surface: 'stucco', color: '#5a5660', rough: .9 },
];
const NEON = ['#ff5fb4', '#4fd8ff', '#b98bff', '#ffb347', '#6dffb0', '#ff7a7a'];
const WARM_ROOM = ['#ffd9a8', '#ffe8c4', '#c9e6ff', '#ffc9e0'];

export function buildNeon(id: NeonId, opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder(id);
  if (id === 'neon-street') street(b);else alley(b);
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.performanceBounds = { minX: -180, maxX: 180, minZ: -180, maxZ: 180 };
  g.userData.waterAreas = [];
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  if (id === 'alley') g.userData.roomBounds = { minX: -3, maxX: 3, minZ: -30, maxZ: 31 };
  return b;
}

/** Glowing letters on a dark board, as neon tubes look at night. */
export function neonSign(text: string, color: string, vertical = false) {
  if (typeof document === 'undefined') return new THREE.MeshBasicMaterial({ color });
  const c = document.createElement('canvas');c.width = vertical ? 96 : 512;c.height = vertical ? 512 : 96;const g = c.getContext('2d')!;
  g.fillStyle = '#0d0f14';g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = color;g.lineWidth = 5;g.shadowColor = color;g.shadowBlur = 14;g.strokeRect(8, 8, c.width - 16, c.height - 16);
  g.fillStyle = '#fff6fb';g.textAlign = 'center';g.textBaseline = 'middle';
  if (vertical) {
    const letters = [...text];const step = Math.min(70, 470 / letters.length);g.font = `800 ${Math.floor(step * .85)}px system-ui, sans-serif`;
    letters.forEach((ch, i) => { g.shadowBlur = 18;g.fillText(ch, 48, 256 - (letters.length - 1) * step / 2 + i * step); });
  } else {
    g.font = '800 54px system-ui, sans-serif';const w = g.measureText(text).width;if (w > 460) g.font = `800 ${Math.floor(54 * 460 / w)}px system-ui, sans-serif`;
    g.shadowBlur = 18;g.fillText(text, 256, 50);
  }
  const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;t.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
}

/** A coloured light the scene picks up: neon spill on the wet ground and the cast. */
function spill(b: VenueBuilder, color: string, pos: number[], intensity = 14, distance = 16) {
  const l = new THREE.PointLight(color, intensity, distance, 2);l.position.set(pos[0], pos[1], pos[2]);b.group.add(l);
}
const glow = (color: string, glow = 2): Look => ({ color, emissive: color, glow });
/** Overhead strings, cables and steam: the location map treats them like a ceiling, never a barrier. */
const air = (m: THREE.Mesh) => { m.userData.ceiling = true;return m; };

/**
 * One building's face along Z at x = face, its body behind: upper windows (some lit), a cornice, and for a
 * shopfront a glowing window, a door, a fascia sign with neon trim and a blade sign. `out` is the direction the face looks.
 */
function building(b: VenueBuilder, face: number, cz: number, w: number, h: number, i: number, shop?: { name: string; color: string; blade?: string }, shutter = true) {
  const out = face < 0 ? 1 : -1, depth = 10, x = face - out * depth / 2, yaw = out > 0 ? Math.PI / 2 : -Math.PI / 2;
  {
    // A shop's ground floor is set back under the floor above, so its window shows a lit room.
    const r = shop ? 1.3 : 0;
    if (r) {
      b.box([depth, h - 4, w], [x, 4 + (h - 4) / 2, cz], WALLS[i % WALLS.length]);b.box([depth - r, 4, w], [face - out * (r + (depth - r) / 2), 2, cz], WALLS[i % WALLS.length]);
      for (const dz of [-w / 2 + .1, w / 2 - .1]) b.box([r, 4, .2], [face - out * r / 2, 2, cz + dz], WALLS[i % WALLS.length]);
      b.box([r, .02, w - .2], [face - out * r / 2, .011, cz], { surface: 'parquet', color: '#6a5444', rough: .6 }, { cast: false });
      b.box([r, .04, w - .2], [face - out * r / 2, 3.98, cz], { color: '#2a2622', emissive: WARM_ROOM[i % 4], glow: .25 }, { cast: false });
    } else b.box([depth, h, w], [x, h / 2, cz], WALLS[i % WALLS.length]);b.box([depth + .3, .35, w + .2], [x + out * .15, h + .17, cz], { surface: 'concrete', color: '#3d4148', rough: .8 });
    b.solid(x, cz, depth, w, h, { id: 'building', kind: 'building' });
    for (let y = 5.6; y < h - 1.2; y += 3) for (let k = -w / 2 + 1.3; k < w / 2 - .8; k += 2.1) {
      const lit = (i * 5 + Math.round(y) * 3 + Math.round(k * 2)) % 5, look: Look = lit < 2 ? { color: '#2a2622', emissive: WARM_ROOM[(i + lit + Math.round(y)) % 4], glow: .55 } : DARK_GLASS;
      b.box([.05, 1.7, 1.3], [face + out * .02, y, cz + k], look, { cast: false });b.box([.12, .08, 1.45], [face + out * .05, y - .9, cz + k], KERB, { cast: false });
    }
    // Air-conditioning units on some of the upper floors.
    for (let y = 6.8; y < h - 2; y += 6) b.box([.5, .55, .8], [face + out * .28, y, cz - w / 2 + 1.6 + (i % 3)], { color: '#7f8589', rough: .5, metal: .3 });
    if (!shop) { if (shutter) b.box([.06, 3.2, w - 1.2], [face + out * .03, 1.7, cz], { surface: 'brushed', color: '#4b5156', rough: .5, metal: .6 }, { cast: false });return; }
    // The shop: a glowing window and a glass door, the fascia above with its sign and neon trim.
    b.box([.05, 3.9, w - .4], [face - out * 1.28, 1.95, cz], { color: '#2a2622', emissive: WARM_ROOM[i % 4], glow: .4 }, { cast: false });
    b.box([.05, 2.6, w - 2.4], [face + out * .03, 1.6, cz - .6], { color: '#9fb4c0', rough: .05, opacity: .18, clear: true }, { cast: false });
    // Inside the window: shelves or counters in silhouette, a few hanging lights.
    for (let k = -w / 2 + 2; k < w / 2 - 2.4; k += 1.6) b.box([.4, .9 + (k * 7 % 3) * .3, 1.1], [face - out * .9, .45 + (k * 7 % 3) * .15, cz - .6 + k], { color: '#1c1a1e', rough: .8 }, { cast: false });
    for (let k = -w / 2 + 2.2; k < w / 2 - 2.4; k += 2.2) b.sphere(.12, [face - out * .6, 3.2, cz - .6 + k], glow('#ffe2b0', 1.6), { seg: 8, cast: false });
    for (let k = -w / 2 + 1.2; k <= w / 2 - 1.8; k += (w - 3) / 3) b.box([.08, 2.7, .07], [face + out * .06, 1.6, cz - .6 + k], IRON, { cast: false });
    b.box([.05, 2.4, 1.2], [face + out * .03, 1.2, cz + w / 2 - 1.1], { color: '#3a4046', emissive: WARM_ROOM[(i + 1) % 4], glow: .4 }, { cast: false });
    b.box([.4, .7, w - .4], [face + out * .2, 3.35, cz], { color: '#16181d', rough: .5 });
    b.panel(Math.min(w - 1.2, 5.6), .62, [face + out * .41, 3.35, cz], neonSign(shop.name, shop.color), yaw);
    for (const dy of [-.37, .37]) b.box([.04, .04, w - .4], [face + out * .42, 3.35 + dy, cz], glow(shop.color, 2.2), { cast: false });
    // A blade sign standing out from the wall, lettered top to bottom, readable from both ways along the street.
    if (shop.blade) {
      const bx = face + out * 1.05, bz = cz + w / 2 - .5, hh = 3.4;
      b.box([1.3, .08, .08], [face + out * .6, 7.6, bz], IRON);b.box([1.3, .08, .08], [face + out * .6, 4.6, bz], IRON);
      b.box([.9, hh, .14], [bx, 6.1, bz], { color: '#101216', rough: .5 });
      for (const s of [-1, 1]) b.panel(.8, hh - .2, [bx, 6.1, bz + s * .075], neonSign(shop.blade, NEON[(i + 2) % NEON.length], true), s < 0 ? Math.PI : 0);
    }
  }
}

/** The street at night. */
function street(b: VenueBuilder) {
  const L = 160;
  b.section('ground', 'static', () => {
    b.box([11, .04, L], [0, -.02, 0], WET, { cast: false });
    for (const s of [-1, 1]) { b.box([5.5, .04, L], [s * 8.25, -.015, 0], PAVE, { cast: false });b.box([.25, .025, L], [s * 5.6, .004, 0], KERB, { cast: false }); }
    for (let z = -78; z < 78; z += 8) if (Math.abs(z - 10) > 3) b.box([.14, .01, 4], [0, .006, z], { color: '#d8cfa8', rough: .6 }, { cast: false });
    for (let k = 0; k < 8; k++) b.box([10, .01, .45], [0, .006, 8.2 + k * .52], { color: '#e8e6de', rough: .6 }, { cast: false });
    for (const s of [-1, 1]) b.box([.14, .01, L], [s * 4.9, .006, 0], { color: '#e8e6de', rough: .6 }, { cast: false });
    // Puddles that mirror the signs.
    for (const [x, z, w, d] of [[-2.2, -4, 2.6, 1.6], [2.8, 3, 1.8, 1.1], [-7.4, -12, 1.6, 1], [1.2, -16, 3, 1.4], [8.2, 6, 1.4, .9], [-3.4, 18, 2, 1.2]] as const)
      b.box([w, .004, d], [x, .012, z], { color: '#0f1418', rough: .02, metal: .6, env: 2.6, opacity: .85 }, { cast: false, receive: false });
    b.box([700, .04, 700], [0, -.06, 0], { surface: 'asphalt', color: '#2c3034', rough: .9 }, { cast: false });
  });
  const shops: [string, string, string?][] = [
    ['NOODLE BAR', '#ffb347', 'NOODLES'], ['ARCADE', '#b98bff', 'PLAY'], ['HOTEL LUNA', '#4fd8ff', 'HOTEL'], ['PHARMACY +', '#6dffb0'], ['KARAOKE', '#ff5fb4', 'SING'],
    ['RECORDS', '#ffb347'], ['LAUNDRY 24H', '#4fd8ff'], ['CINEMA', '#ff7a7a', 'FILMS'], ['BAR NOVA', '#b98bff', 'BAR'], ['BOOKS', '#6dffb0'], ['DUMPLINGS', '#ff5fb4', 'OPEN'], ['MARKET', '#ffb347'],
  ];
  let n = 0;
  // Each side's buildings form one section: a side is cut away only when it stands between the camera and the cast.
  for (const s of [-1, 1]) b.section(s < 0 ? 'buildings-west' : 'buildings-east', 'wall', () => {
    let z = -L / 2, i = s > 0 ? 1 : 0;
    while (z < L / 2) {
      const w = 9 + (i * 7 % 3) * 2, h = 11 + (i * 5 % 5) * 3, cz = z + w / 2, near = Math.abs(cz) < 50;
      building(b, s * 11, cz, w, h, i, near && i % 4 !== 3 ? (() => { const [name, color, blade] = shops[n++ % shops.length];return { name, color, blade }; })() : undefined);
      z += w;i++;
    }
  });
  furniture(b);
  // Lantern strings across the street, cables, and the towers far down the avenue.
  b.section('overhead', 'static', () => {
    for (const [z, color] of [[-26, '#ff5fb4'], [-6, '#ffb347'], [22, '#4fd8ff']] as const) {
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-11, 7.2, z), new THREE.Vector3(0, 6, z), new THREE.Vector3(11, 7.2, z));
      air(b.mesh(new THREE.TubeGeometry(curve, 16, .015, 4), IRON, { cast: false }));
      for (let k = 1; k < 14; k++) { const p = curve.getPoint(k / 14);air(b.sphere(.16, [p.x, p.y - .22, p.z], glow(k % 2 ? color : '#ffe2b0', 1.8), { seg: 8, scale: [1, 1.3, 1], cast: false })); }
    }
    for (const z of [-46, 40]) { const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-11, 9, z), new THREE.Vector3(0, 7.8, z + 1), new THREE.Vector3(11, 9.2, z + 2));air(b.mesh(new THREE.TubeGeometry(c, 12, .012, 4), IRON, { cast: false })); }
  });
  b.section('skyline', 'static', () => {
    for (let i = 0; i < 16; i++) {
      const x = -90 + i * 12, h = 30 + ((i * 7) % 5) * 12, z = -120 - (i % 3) * 14;
      b.box([10, h, 10], [x, h / 2, z], { color: '#1e232b', rough: .8 }, { cast: false });
      for (let y = 4; y < h - 2; y += 3.2) if ((i + Math.round(y)) % 3) b.box([8, .5, .05], [x, y, z + 5.03], { color: '#1e232b', emissive: (i + Math.round(y)) % 4 ? '#ffd9a8' : '#a8d8ff', glow: .35 }, { cast: false });
    }
    // A big screen on the tower that closes the avenue.
    b.box([30, 60, 12], [0, 30, -100], { color: '#22262e', rough: .8 }, { cast: false });
    for (const zz of [-93.95, 93.95]) for (let y = 30; y < 58; y += 3.2) b.box([26, .5, .05], [0, y, zz], { color: '#1e232b', emissive: '#ffd9a8', glow: .3 }, { cast: false });
    b.box([16, 9, .1], [0, 22, -93.9], { color: '#2a1440', emissive: '#7a4fff', glow: 1.1 }, { cast: false });
    b.box([16, 9, .1], [0, 22, 93.9], { color: '#2a1440', emissive: '#ff5fb4', glow: .9 }, { cast: false });
    b.box([30, 60, 12], [0, 30, 100], { color: '#22262e', rough: .8 }, { cast: false });
  });
  for (const [c, x, y, z] of [['#ff5fb4', -7.5, 4, -6], ['#4fd8ff', 7.5, 4, 4], ['#b98bff', -7.5, 4, 16], ['#ffb347', 7.5, 4, -20]] as const) spill(b, c, [x, y, z]);
  b.regions.push(
    { id: 'avenue-west', kind: 'road', bounds: [-4.9, -76, -.3, 76], y: 0 },
    { id: 'avenue-east', kind: 'road', bounds: [.3, -76, 4.9, 76], y: 0 },
    { id: 'pavement-west', kind: 'walkway', bounds: [-10.4, -76, -6.2, 76], y: 0 },
    { id: 'pavement-east', kind: 'walkway', bounds: [6.2, -76, 10.4, 76], y: 0 },
  );
}

/** Street furniture: lamps, the crossing's lights, a bus shelter, vending machines, a food cart, scooters, bins. */
function furniture(b: VenueBuilder) {
  b.section('street-furniture', 'static', () => {
    for (const s of [-1, 1]) for (let z = -64; z <= 64; z += 16) lampPost(b, s * 6.1, z + (s > 0 ? 8 : 0), 4.4);
    // Traffic lights at the crossing.
    for (const [x, z, yaw] of [[-6, 7.6, 0], [6, 12.8, Math.PI]] as const) {
      b.cylinder(.07, .07, 3.4, [x, 1.7, z], IRON, { seg: 10 });b.box([.36, 1, .3], [x, 3, z], IRON);
      for (const [dy, c] of [[.3, '#3a1414'], [0, '#3a3014'], [-.3, '#4dff9a']] as const) b.sphere(.1, [x, 3 + dy, z + (yaw ? -.16 : .16)], c === '#4dff9a' ? glow(c, 2.4) : { color: c, rough: .4 }, { seg: 8, cast: false });
      b.solid(x, z, .3, .3, 3.4, { id: 'traffic-light', kind: 'wall' });
    }
    // The bus shelter, a glowing advert panel at its end, a bench inside.
    b.at(8.6, 0, -18, -Math.PI / 2, () => {
      b.box([4.2, .08, 1.6], [0, 2.6, -.2], STEEL);b.box([4.2, 2.4, .03], [0, 1.3, -.95], { color: '#9fb4c0', rough: .05, opacity: .25, clear: true }, { cast: false });
      for (const sx of [-2.05, 2.05]) b.box([.07, 2.6, .07], [sx, 1.3, -.92], STEEL);
      b.box([.08, 2, 1.3], [2.05, 1.2, -.3], { color: '#1a2230', emissive: '#4fd8ff', glow: .9 }, { cast: false });
      b.box([2.8, .06, .4], [-.3, .46, -.7], { surface: 'deck', color: '#6b5a4a' });for (const sx of [-1.4, -.4, .6]) b.seat(sx, .49, -.62, 0);
      b.solid(0, -.6, 4.2, 1, 2.6, { id: 'bus-shelter', kind: 'wall' });
    });
    // Vending machines against a shop wall.
    for (const [z, c] of [[-9.5, '#4fd8ff'], [-8.4, '#ff5fb4']] as const) {
      b.box([.8, 1.85, 1], [-10.5, .93, z], { color: '#e9ecef', rough: .4 }, { round: .03 });b.box([.03, 1.2, .8], [-10.09, 1.15, z], { color: '#20262c', emissive: c, glow: .8 }, { cast: false });
      b.solid(-10.5, z, .8, 1, 1.85, { id: 'vending' });
    }
    // A food cart with an awning and three stools on its street side.
    b.at(-8.4, 0, -30, 0, () => {
      b.box([1, 1, 2.4], [0, .55, 0], { color: '#d8d2c4', rough: .5 }, { round: .04 });b.box([1.2, .05, 2.6], [0, 1.07, 0], STEEL);
      for (const sz of [-1.1, 1.1]) b.box([.05, 1.3, .05], [-.45, 1.75, sz], STEEL);
      b.box([1.6, .06, 2.8], [.2, 2.42, 0], glow('#ffb347', .5), { rz: -.15 });b.panel(2.2, .38, [.95, 2.15, 0], neonSign('HOT SKEWERS', '#ffb347'), Math.PI / 2);
      for (const dz of [-.8, 0, .8]) { b.cylinder(.18, .18, .05, [1.05, .66, dz], { color: '#2c3036', rough: .5 }, { seg: 14 });b.cylinder(.03, .03, .64, [1.05, .32, dz], IRON, { seg: 6 });b.seat(1.05, .69, dz, -Math.PI / 2);b.solid(1.05, dz, .4, .4, .7, { id: 'stool' }); }
      for (const dz of [-.6, .6]) b.sphere(.12, [.1, 1.2, dz], glow('#ffcf86', 1), { seg: 8, cast: false });
      b.solid(0, 0, 1.2, 2.6, 1.1, { id: 'food-cart' });
    });
    // Scooters parked along the kerb, bins, a hydrant.
    for (const [x, z] of [[-6.4, 20], [-6.4, 21.1], [6.4, -4], [6.4, -2.9]] as const) {
      b.box([.3, .5, 1.3], [x, .55, z], { color: ['#e9e4d8', '#4a6a8a', '#2b2d30', '#8aa0a8'][Math.abs(Math.round(z)) % 4], rough: .4, metal: .3 }, { round: .1 });
      for (const dz of [-.55, .55]) b.cylinder(.22, .22, .1, [x, .22, z + dz], IRON, { rz: Math.PI / 2, seg: 14 });
      b.box([.5, .05, .05], [x, 1.05, z + .55], IRON);b.solid(x, z, .4, 1.6, 1.1, { id: 'scooter' });
    }
    for (const [x, z] of [[-6.3, -14], [6.3, 26], [-6.3, 34]] as const) { b.cylinder(.25, .22, .9, [x, .45, z], { color: '#3c4a44', rough: .6 }, { seg: 12 });b.solid(x, z, .5, .5, .9, { id: 'bin' }); }
  });
}

/** The neon alley: the district's back lane. */
function alley(b: VenueBuilder) {
  const HALF = 3, L = 60;
  b.section('ground', 'static', () => {
    b.box([HALF * 2, .04, L + 8], [0, -.02, 0], WET, { cast: false });
    b.box([.3, .012, L], [0, .004, 0], { surface: 'concrete', color: '#2b2f33', rough: .6 }, { cast: false });
    for (let z = -26; z < 30; z += 7) b.box([.4, .014, .55], [0, .008, z], IRON, { cast: false });
    for (const [x, z, w, d] of [[-.9, -2, 1.6, 1.1], [1, 9, 1.4, .9], [-.4, 18, 2, 1.3], [.7, -14, 1.2, .8]] as const)
      b.box([w, .004, d], [x, .012, z], { color: '#0f1418', rough: .02, metal: .6, env: 2.6, opacity: .85 }, { cast: false, receive: false });
    b.box([400, .04, 400], [0, -.06, 0], { surface: 'asphalt', color: '#2c3034', rough: .9 }, { cast: false });
  });
  // The rear walls: plain backs with lit windows (no shopfronts), one run per side.
  for (const s of [-1, 1]) b.section(s < 0 ? 'walls-west' : 'walls-east', 'wall', () => {
    let z = -L / 2, i = s > 0 ? 1 : 0;
    while (z < L / 2 - .5) { const w = Math.min(8 + (i * 7 % 3) * 2, L / 2 - z);building(b, s * HALF, z + w / 2, w, 10 + (i * 5 % 4) * 3, i + 3, undefined, false);z += w;i++; }
  });
  b.section('back-doors', 'static', () => {
    for (const [side, z, lamp, label] of [[-1, -20, '#ff5fb4', 'KITCHEN'], [1, -10, '#4fd8ff', 'DELIVERIES'], [-1, 2, '#ffb347', ''], [1, 18, '#b98bff', 'STAGE DOOR'], [-1, 22, '#6dffb0', '']] as const) {
      const face = side * HALF, out = -side, yaw = out > 0 ? Math.PI / 2 : -Math.PI / 2;
      b.box([.08, 2.2, 1.05], [face + out * .05, 1.1, z], { color: ['#3f5a5e', '#4a4f52', '#57505e'][Math.abs(z) % 3], rough: .5, metal: .3 });
      b.box([.1, 2.35, .1], [face + out * .06, 1.17, z - .58], IRON);b.box([.1, 2.35, .1], [face + out * .06, 1.17, z + .58], IRON);b.box([.1, .1, 1.25], [face + out * .06, 2.32, z], IRON);
      b.box([.45, .14, 1.4], [face + out * .25, .07, z], { surface: 'concrete', color: '#5c6064', rough: .9 });
      b.box([.25, .18, .3], [face + out * .15, 2.7, z], IRON);b.box([.2, .06, .22], [face + out * .2, 2.6, z], glow(lamp, 2.4), { cast: false });
      if (label) b.panel(1, .24, [face + out * .07, 1.8, z], neonSign(label, lamp), yaw);
    }
  });
  b.section('pipework', 'static', () => {
    for (const s of [-1, 1]) {
      const face = s * HALF, out = -s;
      for (const [y, r, c] of [[4.4, .09, '#5a5f63'], [4.75, .06, '#7a5a3a'], [2.9, .05, '#5a5f63']] as const) b.cylinder(r, r, L, [face + out * (.15 + r), y, 0], { color: c, rough: .5, metal: .5 }, { rx: Math.PI / 2, seg: 10 });
      for (let z = -26; z < 28; z += 9) b.cylinder(.07, .07, 4.4, [face + out * .2, 2.2, z + s * 2], { color: '#5a5f63', rough: .5, metal: .5 }, { seg: 8 });
      for (const [z, y] of [[-16, 3.4], [-4, 3.6], [8, 3.3], [26, 3.5]] as const) {
        b.box([.6, .7, .9], [face + out * .35, y + (s > 0 ? .2 : 0), z + s * 3], { color: '#7f8589', rough: .5, metal: .3 });b.cylinder(.27, .27, .02, [face + out * .66, y + (s > 0 ? .2 : 0), z + s * 3], IRON, { seg: 16, rz: Math.PI / 2 });
      }
    }
    // Steam from a vent in the ground and an extractor at the kitchen door.
    for (const [x, z] of [[.9, -6], [-2.3, -19.4]] as const) {
      b.box([.6, .02, .6], [x, .01, z], IRON, { cast: false });
      for (let k = 0; k < 4; k++) air(b.sphere(.35 + k * .18, [x + k * .08, .5 + k * .6, z - k * .05], { color: '#dfe6ee', opacity: .09 - k * .015, rough: 1 }, { seg: 8, cast: false }));
    }
  });
  b.section('neon-backs', 'static', () => {
    // Neon shapes hung over the lane on brackets: an arrow to the bar, a moon, a ring.
    for (const [side, z, y, c] of [[1, 2, 3.6, '#ff5fb4'], [-1, -8, 4.2, '#4fd8ff'], [-1, 12, 3.9, '#b98bff'], [1, -22, 4.1, '#6dffb0']] as const) {
      const face = side * HALF, out = -side;
      b.box([1.2, .06, .06], [face + out * .6, y + .5, z], IRON);
      const ring = new THREE.TorusGeometry(.42, .035, 6, 32);ring.rotateY(Math.PI / 2);ring.translate(face + out * 1, y, z);b.mesh(ring, glow(c, 2.6), { cast: false });
      b.box([.04, .5, .04], [face + out * 1, y - .05, z], glow(c, 2.6), { cast: false });
    }
    spill(b, '#ff5fb4', [1.6, 3.2, 2], 10, 12);spill(b, '#4fd8ff', [-1.6, 3.4, -8], 10, 12);spill(b, '#b98bff', [-1.4, 3.2, 14], 9, 12);spill(b, '#ffb347', [1.5, 2.6, 6.2], 8, 9);
  });
  // The hatch bar: a lit counter in the east wall, three stools on the lane side.
  b.section('hatch-bar', 'static', () => {
    const face = HALF, z = 6.2;
    b.box([.04, 1.4, 2.8], [face - .03, 1.75, z], { color: '#2a2622', emissive: '#ffcf86', glow: .45 }, { cast: false });for (const dz of [-1.45, 1.45]) b.box([.3, 1.5, .1], [face - .15, 1.75, z + dz], { color: '#2b2d30' });
    for (let k = 0; k < 12; k++) b.cylinder(.035, .035, .26, [face - .12, 1.95 + (k % 2) * .4, z - 1.1 + Math.floor(k / 2) * .44], { color: ['#5f8a6a', '#a8743e', '#d9d2b8'][k % 3], rough: .2, opacity: .85, clear: true }, { seg: 8, cast: false });
    for (const y of [1.82, 2.22]) b.box([.16, .03, 2.8], [face - .1, y, z], { surface: 'deck', color: '#5a4430' }, { cast: false });
    b.box([.5, .06, 3], [face - .25, 1.08, z], { surface: 'deck', color: '#7a5a3e', rough: .5 });b.box([.12, 1.05, 3], [face - .06, .53, z], { color: '#2b2d30', rough: .6 });
    b.box([.6, .1, 3.4], [face - .3, 2.55, z], { color: '#1a1c20', rough: .5 });b.panel(2.6, .5, [face - .62, 2.75, z], neonSign('LATE BAR', '#ffb347'), -Math.PI / 2);
    for (let k = 0; k < 4; k++) b.sphere(.09, [face - .45, 2.38, z - 1.2 + k * .8], glow('#ffcf86', 1.4), { seg: 8, cast: false });
    for (const dz of [-.9, 0, .9]) {
      b.cylinder(.17, .17, .05, [face - .95, .72, z + dz], { color: '#3a3f46', rough: .5 }, { seg: 14 });b.cylinder(.03, .03, .7, [face - .95, .36, z + dz], STEEL, { seg: 6 });b.cylinder(.16, .18, .03, [face - .95, .015, z + dz], STEEL, { seg: 14 });
      b.seat(face - .95, .75, z + dz, Math.PI / 2);b.solid(face - .95, z + dz, .4, .4, .75, { id: 'stool' });
    }
    b.solid(face - .25, z, .5, 3, 1.1, { id: 'bar-counter' });
  });
  b.section('clutter', 'static', () => {
    for (const [side, z, c] of [[-1, -12, '#2f4f4a'], [1, 24, '#3a4250']] as const) {
      const x = side * (HALF - .85);b.box([1.4, 1.2, 2], [x, .72, z], { color: c, rough: .55, metal: .3 }, { round: .04 });b.box([1.45, .06, 2.05], [x, 1.36, z], { color: '#1f2226', rough: .6 });
      b.solid(x, z, 1.4, 2, 1.4, { id: 'dumpster', kind: 'crate' });
    }
    for (const [side, z] of [[1, -2.6], [1, -3.3], [-1, 9.6], [-1, 15]] as const) {
      const x = side * (HALF - .4);b.box([.56, 1, .66], [x, .5, z], { color: ['#3d6b4f', '#2b2d30', '#4a6a8a'][Math.abs(Math.round(z)) % 3], rough: .6 }, { round: .03 });b.solid(x, z, .6, .7, 1.05, { id: 'bin' });
    }
    for (let i = 0; i < 4; i++) b.box([.5, .36, .42], [-HALF + .4, .18 + (i % 2) * .37, -24 + Math.floor(i / 2) * .5], { color: ['#3d6b8a', '#6b6f78'][i % 2], rough: .7 });
    b.solid(-HALF + .4, -23.75, .55, 1, .75, { id: 'crates' });
    // Lantern strings zig-zagging overhead.
    for (const [z0, z1, c] of [[-24, -10, '#ffb347'], [-10, 4, '#ff5fb4'], [4, 18, '#ffb347'], [18, 30, '#4fd8ff']] as const) {
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-HALF, 5.4, z0), new THREE.Vector3(0, 4.6, (z0 + z1) / 2), new THREE.Vector3(HALF, 5.4, z1));
      air(b.mesh(new THREE.TubeGeometry(curve, 16, .012, 4), IRON, { cast: false }));
      for (let k = 1; k < 9; k++) { const p = curve.getPoint(k / 9);air(b.sphere(.13, [p.x, p.y - .18, p.z], glow(k % 2 ? c : '#ffe2b0', 1.8), { seg: 8, scale: [1, 1.3, 1], cast: false })); }
    }
  });
  // The ends: the neon street glowing beyond the south end, a wall with a staff door to the north.
  b.section('ends', 'static', () => {
    const zs = L / 2 + 4;
    b.box([40, .04, 8], [0, -.02, zs], WET, { cast: false });
    b.box([40, 12, 1], [0, 6, zs + 4.5], { color: '#22262e', rough: .8 });
    for (const [x, name, c] of [[-6, 'NOODLE BAR', '#ffb347'], [0, 'KARAOKE', '#ff5fb4'], [6, 'ARCADE', '#b98bff']] as const) {
      b.box([5, 2.6, .05], [x, 1.6, zs + 3.97], { color: '#2a2622', emissive: '#ffd9a8', glow: .7 }, { cast: false });
      b.panel(4.4, .6, [x, 3.4, zs + 3.95], neonSign(name, c), Math.PI);
    }
    spill(b, '#ff9ad0', [0, 3, zs + 1], 12, 14);
    const zn = -L / 2;
    b.box([HALF * 2 + 2, 10, .5], [0, 5, zn - .25], { surface: 'brick', color: '#4e403c', rough: .9 });
    b.box([1.1, 2.2, .06], [.8, 1.1, zn + .03], { color: '#3a3f46', rough: .5, metal: .3 });
    b.box([.3, .2, .3], [.8, 2.6, zn + .15], IRON);b.box([.22, .06, .22], [.8, 2.5, zn + .2], glow('#6dffb0', 2.4), { cast: false });
    b.panel(1.4, .3, [.8, 2.95, zn + .03], neonSign('STAFF ONLY', '#6dffb0'));
    b.solid(0, zn - .25, HALF * 2 + 2, .5, 10, { id: 'end-wall', kind: 'wall' });
  });
  b.regions.push({ id: 'lane', kind: 'walkway', bounds: [-1.6, -28, 1.6, 28], y: 0 });
}
