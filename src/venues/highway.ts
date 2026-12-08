/**
 * The highway: a divided motorway through open country at the edge of a city, built in code for Studio's `highway`.
 *
 * Plan (metres, Studio's frame; the road runs along Z for 600 m):
 * - The main carriageway, x -7.5…7.5: three lanes (lines at x ±2, edges at ±7), the main through-lane at x 0. Its hard
 *   shoulder runs x 7.5…9, with the guardrail at x 9.
 * - The median, x -12.5…-7.5: a concrete barrier at x -10 between grass verges, lighting columns along it.
 * - The opposite carriageway, x -27.5…-12.5 (lines at x -18, -22), its shoulder out to the guardrail at x -29.
 * - The overpass at z -55: a concrete deck on piers (one in the median), clear of both carriageways, its approach
 *   embankments running out east and west. Sign gantries span the road at z -28 and z 70.
 * - East: a timber noise wall, the town's roofs behind it. West: fields, hedges, a farm, wind turbines on the hills.
 *   North, along the road: the city's towers.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { tree, car } from './furniture';

const LEN = 600;
const ASPHALT: Look = { surface: 'asphalt', color: '#6a6e70', rough: .92 };
const SHOULDER: Look = { surface: 'asphalt', color: '#7a7d7c', rough: .95 };
const LINE: Look = { color: '#eeede4', rough: .7 };
const CONCRETE: Look = { surface: 'concrete', color: '#c7c4bb', rough: .9 };
const CONCRETE_DARK: Look = { surface: 'concrete', color: '#a9a69e', rough: .9 };
const GRASS: Look = { surface: 'grass', color: '#8fa26a', rough: 1 };
const VERGE: Look = { surface: 'grass', color: '#9bab72', rough: 1 };
const GALV: Look = { surface: 'brushed', color: '#a7aeb1', rough: .45, metal: .75 };
const STEEL_DARK: Look = { surface: 'brushed', color: '#4f565a', rough: .45, metal: .8 };
const TIMBER: Look = { surface: 'deck', color: '#8f8270', rough: .9 };
const SIGN_GREEN = '#2f6a4f', SIGN_BLUE = '#2f557e';

export function buildHighway(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('highway');
  ground(b);
  for (const x of [0, -20]) carriageway(b, x);
  median(b);
  guardrails(b);
  overpass(b);
  gantries(b);
  lighting(b);
  roadside(b);
  noiseWall(b);
  country(b);
  skyline(b);
  b.regions.push(
    { id: 'carriageway-0', kind: 'road', bounds: [-7.5, -LEN / 2, 7.5, LEN / 2], y: 0 },
    { id: 'carriageway--20', kind: 'road', bounds: [-27.5, -LEN / 2, -12.5, LEN / 2], y: 0 },
  );
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.performanceBounds = { minX: -180, maxX: 180, minZ: -180, maxZ: 180 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

function ground(b: VenueBuilder) {
  // Mown verges either side of the road, the fields beyond.
  b.box([1200, .04, 1200], [0, -.06, 0], GRASS, { cast: false });
  b.box([12, .03, LEN], [15, -.03, 0], VERGE, { cast: false });b.box([12, .03, LEN], [-35, -.03, 0], VERGE, { cast: false });
}

/** A carriageway centred on x: asphalt, edge lines, dashed lane lines, a hard shoulder and its rumble strip. */
function carriageway(b: VenueBuilder, cx: number) {
  b.section(`carriageway-${cx}`, 'static', () => {
    b.box([15, .04, LEN], [cx, -.02, 0], ASPHALT, { cast: false });
    // The shoulders: wider on the outside (the hard shoulder), narrow by the median.
    const out = cx === 0 ? 1 : -1;
    b.box([1.6, .04, LEN], [cx + out * 8.3, -.019, 0], SHOULDER, { cast: false });
    b.box([.3, .04, LEN], [cx - out * 7.65, -.019, 0], SHOULDER, { cast: false });
    for (const dx of [-7, 7]) b.box([.18, .006, LEN], [cx + dx, .003, 0], LINE, { cast: false });
    for (let z = -LEN / 2 + 3; z < LEN / 2; z += 12) for (const dx of [-2, 2]) b.box([.14, .006, 5], [cx + dx, .003, z], LINE, { cast: false });
    // The rumble strip along the hard-shoulder line.
    for (let z = -LEN / 2 + .5; z < LEN / 2; z += 1.2) b.box([.22, .012, .3], [cx + out * 7.25, .006, z], { color: '#d9d8cf', rough: .8 }, { cast: false });
    // Road studs between the lanes, and arrows before the gantry.
    for (let z = -LEN / 2 + 6; z < LEN / 2; z += 18) for (const dx of [-2, 2]) b.box([.1, .02, .14], [cx + dx, .01, z - 3.5], { color: '#f0e2b0', emissive: '#f0d890', glow: .3 }, { cast: false });
    for (const lane of [-4.5, 0, 4.5]) arrow(b, cx + lane, cx === 0 ? 30 : -110, cx === 0 ? 1 : -1);
  });
}
function arrow(b: VenueBuilder, x: number, z: number, dir: number) {
  b.box([.2, .006, 4], [x, .004, z], LINE, { cast: false });
  const g = new THREE.ConeGeometry(.6, 1.6, 3);g.rotateX(Math.PI / 2 * dir);g.scale(1, .01, 1);g.translate(x, .004, z + dir * 2.6);b.mesh(g, LINE, { cast: false });
}

/** The concrete step barrier down the middle, between grass verges and kerbs. */
function median(b: VenueBuilder) {
  b.section('median', 'static', () => {
    b.box([4.4, .05, LEN], [-10, -.01, 0], VERGE, { cast: false });
    for (const x of [-12.3, -7.7]) b.box([.25, .12, LEN], [x, .06, 0], CONCRETE, { cast: false });
    // The barrier's profile: a wide foot, a sloped face, a narrow top.
    const shape = new THREE.Shape([new THREE.Vector2(-.33, 0), new THREE.Vector2(.33, 0), new THREE.Vector2(.25, .08), new THREE.Vector2(.1, .33), new THREE.Vector2(.1, .9), new THREE.Vector2(-.1, .9), new THREE.Vector2(-.1, .33), new THREE.Vector2(-.25, .08)]);
    for (const [z0, z1] of [[-LEN / 2, -60], [-50, LEN / 2]]) {
      const g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false });g.translate(-10, 0, z0);b.mesh(g, CONCRETE);
      b.solid(-10, (z0 + z1) / 2, .66, z1 - z0, .9, { id: 'median-barrier', kind: 'wall' });
      for (let z = z0 + 4; z < z1; z += 4) b.box([.67, .01, .02], [-10, .45, z], CONCRETE_DARK, { cast: false, rx: 0 });
    }
  });
}

/** Steel guardrails on posts behind each outer shoulder. */
function guardrails(b: VenueBuilder) {
  b.section('guardrails', 'static', () => {
    for (const x of [9, -29]) {
      const s = x > 0 ? -1 : 1;
      b.box([.06, .32, LEN - 20], [x + s * .12, .6, 0], GALV);b.box([.04, .08, LEN - 20], [x + s * .14, .6, 0], { color: '#c3c9cc', rough: .35, metal: .8 }, { cast: false });
      for (let z = -LEN / 2 + 10; z <= LEN / 2 - 10; z += 4) b.box([.12, .75, .12], [x, .37, z], STEEL_DARK);
      b.solid(x, 0, .3, LEN - 20, .8, { id: 'guardrail', kind: 'wall' });
      // White marker posts on the verge, a reflector on each.
      for (let z = -LEN / 2 + 25; z < LEN / 2; z += 50) { b.box([.12, 1.1, .12], [x - s * .9, .55, z], { color: '#f1efe6', rough: .6 });b.box([.06, .15, .13], [x - s * .9, .9, z], { color: '#e0822f', emissive: '#e07020', glow: .4 }, { cast: false }); }
    }
  });
}

/** The overpass: a concrete deck on piers clear of both carriageways, with parapets, lights and approach embankments. */
function overpass(b: VenueBuilder) {
  b.section('overpass', 'static', () => {
    const z = -55, top = 6.4, deck = .9, w = 11, x0 = -50, x1 = 30;
    // The deck and its edge beams, the parapets with railings on top.
    b.box([x1 - x0, deck, w], [(x0 + x1) / 2, top - deck / 2, z], CONCRETE);
    for (const s of [-1, 1]) {
      b.box([x1 - x0, 1.2, .3], [(x0 + x1) / 2, top - .3, z + s * (w / 2 - .15)], CONCRETE_DARK);
      b.box([x1 - x0, .9, .25], [(x0 + x1) / 2, top + .45, z + s * (w / 2 - .12)], CONCRETE);
      b.box([x1 - x0, .06, .06], [(x0 + x1) / 2, top + 1.3, z + s * (w / 2 - .12)], GALV);
      for (let x = x0 + 1; x < x1; x += 2) b.box([.05, .4, .05], [x, top + 1.1, z + s * (w / 2 - .12)], GALV, { cast: false });
    }
    // Girders under the deck.
    for (let dz = -4; dz <= 4; dz += 2) b.box([x1 - x0, .8, .5], [(x0 + x1) / 2, top - deck - .4, z + dz], CONCRETE_DARK);
    // Piers: one each side beyond the guardrails and one in the median, each on a crosshead.
    for (const x of [-34, -10, 14]) {
      for (const dz of [-3, 3]) b.cylinder(.55, .6, top - deck - .8, [x, (top - deck - .8) / 2, z + dz], CONCRETE, { seg: 20 });
      b.box([1.6, .9, 9.6], [x, top - deck - 1.25, z], CONCRETE);
      b.solid(x, z, 1.4, 7.4, top - deck - .8, { id: 'pier', kind: 'wall' });
    }
    // The bridge road: asphalt, lines and lamp columns.
    b.box([x1 - x0, .04, w - 1.2], [(x0 + x1) / 2, top + .02, z], ASPHALT, { cast: false });
    for (let x = x0 + 2; x < x1; x += 6) b.box([3, .006, .14], [x, top + .045, z], LINE, { cast: false });
    for (const x of [-38, -10, 18]) { b.box([.14, 6, .14], [x, top + 3, z + 4.9], GALV);b.box([1.6, .1, .3], [x, top + 6, z + 4.1], GALV);b.box([.6, .1, .3], [x, top + 5.95, z + 3.4], { color: '#fff4dc', emissive: '#ffe2a8', glow: .8 }, { cast: false }); }
    // Traffic stopped on the bridge road, out of the motorway's way.
    b.at(0, top + .04, 0, 0, () => { car(b, -22, z - 2, Math.PI / 2, '#8a1f24', 'saloon');car(b, -15.5, z - 2, Math.PI / 2, '#d9d6cf', 'suv');car(b, 6, z + 2, -Math.PI / 2, '#2f4f6a', 'van'); });
    // Abutments and the approach embankments sloping down to the fields.
    for (const [x, dir] of [[x1, 1], [x0, -1]] as const) {
      b.box([2, top, w + 1], [x + dir * 1, top / 2, z], CONCRETE_DARK);
      const len = 70, g = new THREE.BoxGeometry(len, top, w + 6);g.translate(dir * len / 2, -top / 2, 0);
      const pos = g.attributes.position;for (let i = 0; i < pos.count; i++) { const px = pos.getX(i);if (pos.getY(i) > -top / 2) pos.setY(i, top * Math.max(0, 1 - Math.abs(px) / len));else pos.setY(i, -.05); }
      g.computeVertexNormals();g.translate(x + dir * 2, 0, z);b.mesh(g, { surface: 'grass', color: '#8d9f67', rough: 1 });
      b.box([len, .05, w - 1.2], [x + dir * (2 + len / 2), top / 2 + .02, z], ASPHALT, { cast: false, rz: -dir * Math.atan(top / len) });
    }
  });
}

/** Overhead gantries with direction signs: lit, on lattice legs outside the guardrails. */
function gantries(b: VenueBuilder) {
  b.section('gantries', 'static', () => {
    // Each gantry faces the traffic coming towards it: at z -28 the far carriageway's (heading -z), at z 70 the main one's.
    for (const [z, facing, signs] of [
      [-28, 1, [[-24, ['CITY CENTRE', '↑'], SIGN_GREEN], [-16.6, ['RING ROAD', 'EXIT 14  ↗'], SIGN_BLUE]]],
      [70, -1, [[-3.4, ['AIRPORT', '↑'], SIGN_GREEN], [4, ['HARBOUR', 'EXIT 13  ↗'], SIGN_BLUE]]],
    ] as const) {
      const y = 7, xa = -31, xb = 11;
      for (const x of [xa, xb]) {
        for (const dz of [-.5, .5]) b.box([.16, y, .16], [x, y / 2, z + dz], GALV);
        for (let h = .8; h < y; h += 1.2) b.box([.06, .06, 1], [x, h, z], GALV, { cast: false });
        b.box([1.6, .4, 2], [x, .2, z], CONCRETE);b.solid(x, z, 1.6, 2, y, { id: 'gantry-leg', kind: 'wall' });
      }
      for (const dy of [-.5, .5]) b.box([xb - xa, .16, .16], [(xa + xb) / 2, y + dy, z], GALV);
      for (let x = xa + 1; x < xb; x += 1.4) b.box([.05, 1, .05], [x, y, z], GALV, { cast: false });
      b.box([xb - xa, .6, .05], [(xa + xb) / 2, y + .9, z - facing * .2], STEEL_DARK);
      for (const [x, text, color] of signs) {
        const w = 5.6;b.box([w + .2, 3, .1], [x, y - .2, z + facing * .25], STEEL_DARK);
        b.panel(w, 2.8, [x, y - .2, z + facing * .31], roadSign(text, color), facing > 0 ? 0 : Math.PI);
        for (const dx of [-2, 2]) b.box([.4, .08, .5], [x + dx, y + 1.1, z + facing * .5], { color: '#e9ecea', emissive: '#f6f2e0', glow: .4 }, { cast: false });
      }
    }
  });
}

/** Double-armed lighting columns along the median, and single ones on the bridge approaches. */
function lighting(b: VenueBuilder) {
  b.section('lighting', 'static', () => {
    for (let z = -LEN / 2 + 20; z < LEN / 2; z += 40) {
      if (Math.abs(z + 55) < 10) continue;
      b.cylinder(.1, .15, 11, [-10, 5.5, z], GALV, { seg: 10 });b.box([.6, .5, .6], [-10, .25, z], CONCRETE);
      for (const s of [-1, 1]) {
        const g = new THREE.CylinderGeometry(.05, .06, 3.2, 8);g.rotateZ(s * Math.PI / 2.4);g.translate(-10 + s * 1.5, 11.2, z);b.mesh(g, GALV);
        b.box([.9, .14, .35], [-10 + s * 3.1, 11.6, z], { color: '#c9ced0', rough: .4, metal: .5 });
        b.box([.7, .02, .25], [-10 + s * 3.1, 11.52, z], { color: '#fff6dd', emissive: '#ffe8b0', glow: .9 }, { cast: false });
      }
    }
  });
}

/** Emergency phones behind the guardrail, distance markers, a lay-by sign and a broken-down van on the far shoulder. */
function roadside(b: VenueBuilder) {
  b.section('roadside', 'static', () => {
    for (const [x, s] of [[9.9, 1], [-29.9, -1]] as const) for (let z = -250; z <= 250; z += 100) {
      b.box([.4, 1.3, .3], [x, .65, z], { color: '#e0822f', rough: .5 });b.box([.3, .3, .02], [x - s * .21, 1, z], { color: '#2b2d2e', rough: .5 }, { cast: false, ry: Math.PI / 2 });
      b.box([.5, .1, .4], [x, 1.35, z], { color: '#c46a20', rough: .5 });
    }
    for (let z = -260; z <= 260; z += 100) { b.box([.05, 1.2, .05], [10.6, .6, z + 30], GALV);b.box([.5, .32, .03], [10.6, 1.25, z + 30.03], { color: SIGN_BLUE, rough: .5 }); }
    // A broken-down van on the far hard shoulder with its hazard triangle behind it.
    const vz = 120, vx = -28.2;
    b.box([2, 1.9, 5.4], [vx, 1.25, vz], { color: '#eeede6', rough: .3, metal: .2 }, { round: .1 });
    b.box([1.9, .8, 1.3], [vx, .9, vz - 3.2], { color: '#eeede6', rough: .3, metal: .2 }, { round: .1 });
    b.box([1.8, .6, .05], [vx, 1.6, vz - 2.62], { color: '#1d262c', rough: .05, metal: .3 }, { rx: -.35 });
    for (const dz of [-3, 1.8]) for (const s of [-1, 1]) b.cylinder(.36, .36, .25, [vx + s * .9, .36, vz + dz], { color: '#151617', rough: .85 }, { rz: Math.PI / 2, seg: 16 });
    for (const s of [-1, 1]) b.box([.3, .12, .04], [vx + s * .7, .95, vz + 2.72], { color: '#e8a030', emissive: '#ff9a20', glow: 1.2 }, { cast: false });
    b.solid(vx, vz - .6, 2, 6.8, 2.2, { id: 'van', kind: 'crate' });
    const tri = new THREE.ConeGeometry(.4, .7, 3);tri.translate(vx, .35, vz + 30);b.mesh(tri, { color: '#d9442f', rough: .5 });
  });
}

/** A timber noise wall east of the road from the overpass southwards, the town's roofs behind it. */
function noiseWall(b: VenueBuilder) {
  b.section('noise-wall', 'static', () => {
    const x = 16, z0 = -40, z1 = 240, h = 3.6;
    b.box([.25, h, z1 - z0], [x, h / 2, (z0 + z1) / 2], TIMBER);
    for (let z = z0; z <= z1; z += 4) b.box([.22, h + .2, .22], [x - .2, (h + .2) / 2, z], STEEL_DARK);
    for (let y = .6; y < h; y += .6) b.box([.04, .05, z1 - z0], [x - .14, y, (z0 + z1) / 2], { color: '#76695a', rough: .9 }, { cast: false });
    b.box([.5, .4, z1 - z0], [x, .2, (z0 + z1) / 2], CONCRETE);
    b.solid(x, (z0 + z1) / 2, .5, z1 - z0, h, { id: 'noise-wall', kind: 'wall' });
    // The town behind it: rows of houses with pitched roofs.
    for (let i = 0; i < 26; i++) {
      const hx = 28 + (i % 3) * 16 + (i % 2) * 4, hz = -30 + Math.floor(i / 3) * 30 + (i % 2) * 8, w = 9, d = 8, hh = 5 + (i % 3) * 1.5;
      b.box([w, hh, d], [hx, hh / 2, hz], { surface: i % 2 ? 'brick' : 'stucco', color: ['#b47a5e', '#e9e3d6', '#c9b48a', '#a9b8bd'][i % 4], rough: .85 }, { cast: false });
      const r = new THREE.ConeGeometry(w * .72, 2.6, 4);r.rotateY(Math.PI / 4);r.scale(1, 1, d / w);r.translate(hx, hh + 1.3, hz);b.mesh(r, { surface: 'roof', color: i % 3 ? '#7c5a4a' : '#5f6a70', rough: .8 }, { cast: false });
    }
  });
}

/** Fields, hedgerows, a farm and wind turbines on the hills to the west; trees along both sides. */
function country(b: VenueBuilder) {
  b.section('country', 'static', () => {
    for (let i = 0; i < 8; i++) b.box([60, .02, 3], [-90 - (i % 2) * 70, -.02, -260 + i * 70], { surface: 'grass', color: i % 2 ? '#a7a56a' : '#7f9a5a', rough: 1 }, { cast: false });
    for (let i = 0; i < 6; i++) b.box([1.6, 1.6, 120], [-70 - i * 40, .8, -60 + (i % 2) * 120], { surface: 'hedge', color: '#5f7d4a', rough: 1 }, { cast: false });
    for (let z = -280; z <= 280; z += 32) {
      if (Math.abs(z + 55) < 30) continue;
      tree(b, -44 - (Math.abs(z) % 3) * 3, z + 6, 7 + (Math.abs(z) % 4), Math.abs(z) % 5);
      if (z < -40 || z > 240) tree(b, 24 + (Math.abs(z) % 2) * 4, z, 6.5 + (Math.abs(z) % 3), Math.abs(z) % 4 + 1);
    }
    // A farmhouse and barn among the fields.
    b.box([12, 6, 8], [-110, 3, 40], { surface: 'stucco', color: '#ece6d8', rough: .85 }, { cast: false });
    const r = new THREE.ConeGeometry(9, 3, 4);r.rotateY(Math.PI / 4);r.scale(1, 1, 8 / 12);r.translate(-110, 7.5, 40);b.mesh(r, { surface: 'roof', color: '#8a4f3a', rough: .8 }, { cast: false });
    b.box([16, 7, 10], [-130, 3.5, 20], { surface: 'deck', color: '#8a3f32', rough: .9 }, { cast: false });
    const r2 = new THREE.ConeGeometry(12, 3.5, 4);r2.rotateY(Math.PI / 4);r2.scale(1, 1, 10 / 16);r2.translate(-130, 8.75, 20);b.mesh(r2, { surface: 'roof', color: '#5f6a70', rough: .8 }, { cast: false });
    // Hills, with wind turbines turning on their ridge.
    for (let i = 0; i < 6; i++) { const g = new THREE.SphereGeometry(80 + (i % 3) * 30, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);g.scale(1.4, .16, 1);g.translate(-380 - (i % 2) * 60, -3, -300 + i * 120);b.mesh(g, { color: ['#7f9466', '#8a9b6e', '#728a5f'][i % 3], rough: 1 }, { cast: false }); }
    for (let i = 0; i < 5; i++) {
      const x = -330 - (i % 2) * 30, z = -200 + i * 70, y = 8, h = 60;
      b.cylinder(1, 1.8, h, [x, y + h / 2, z], { color: '#f1f1ec', rough: .5 }, { seg: 14, cast: false });
      b.box([2.4, 2.4, 5], [x, y + h + 1, z], { color: '#f1f1ec', rough: .5 }, { cast: false });
      for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3 + i;const g = new THREE.BoxGeometry(1.4, 26, .4);g.translate(0, 13, 0);g.rotateX(0);g.applyMatrix4(new THREE.Matrix4().makeRotationZ(a));g.translate(x, y + h + 1, z + 2.7);b.mesh(g, { color: '#f4f4f0', rough: .45 }, { cast: false }); }
    }
  });
}

/** The city's towers far up the road to the north. */
function skyline(b: VenueBuilder) {
  b.section('skyline', 'static', () => {
    for (let i = 0; i < 22; i++) {
      const x = -160 + i * 15 + (i % 3) * 4, z = -380 - (i % 4) * 25, h = 30 + ((i * 37) % 9) * 9, w = 12 + (i % 3) * 5;
      b.box([w, h, w], [x, h / 2, z], { color: ['#a9b3b8', '#c7c0b2', '#8e9ca6', '#b8b4aa'][i % 4], rough: .7 }, { cast: false });
      for (let y = 4; y < h - 2; y += 4) b.box([w + .06, 1.6, w + .06], [x, y, z], { color: '#5d6d78', rough: .2, metal: .4 }, { cast: false });
    }
  });
}

/** A motorway sign: a destination over its road or exit, white on the sign's colour inside a white border. */
function roadSign(lines: readonly string[], ground: string) {
  if (typeof document === 'undefined') return new THREE.MeshBasicMaterial({ color: ground });
  const c = document.createElement('canvas');c.width = 512;c.height = 256;const g = c.getContext('2d')!;
  g.fillStyle = ground;g.fillRect(0, 0, 512, 256);g.strokeStyle = '#f4f4ee';g.lineWidth = 8;g.strokeRect(12, 12, 488, 232);
  g.fillStyle = '#f4f4ee';g.textAlign = 'center';g.textBaseline = 'middle';
  lines.forEach((text, i) => { g.font = `${i ? 600 : 700} ${i ? 50 : 62}px system-ui, sans-serif`;g.fillText(text, 256, 88 + i * 84, 460); });
  const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;t.anisotropy = 4;return new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
}
