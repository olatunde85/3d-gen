/**
 * Two public interiors on a bright day, built in code for Studio's `airport-lounge` and `hotel-lobby`.
 *
 * Plan (metres, Studio's frame; the floor is at y 0):
 * - Airport lounge, inside walls x -14…14, z -8…8, 5 m high: a glass wall along z -8 onto the apron, an airliner at
 *   the gate beyond it and the runway further out; rows of gate seats on both sides facing the glass; the gate desk
 *   by the jet-bridge door (x 11.5); the departure board and a coffee bar on the back wall (z 8); charging pillars
 *   and plants. The open floor x -4…4, z -3…4 is kept clear for the cast; people walk along z 4.4…5.2.
 * - Hotel lobby, inside walls x -12…12, z -9…9, 6 m high: marble floor, the reception desk across the back
 *   (z -7.2) under a lit name wall, a lounge on a rug to the west, lifts and a luggage trolley to the east, a round
 *   table with flowers under the chandelier at (0, -3.6), columns, the glazed entrance at z 9.
 *   The open floor x -3…3, z -1.5…6 is kept clear for the cast.
 * Walls and ceilings are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { GLASS } from './architecture';
import { armchair, BRASS, chandelier, coffeeTable, painting, plant, rug, sconce, sofa, vase, CHROME } from './furniture';
import { sign } from './harbour';

type LoungeId = 'airport-lounge' | 'hotel-lobby';

export function buildLounge(id: LoungeId, opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder(id);
  const room = id === 'airport-lounge' ? airport(b) : lobby(b);
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: room.minX + .3, maxX: room.maxX - .3, minZ: room.minZ + .3, maxZ: room.maxZ - .3 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

/** A plain wall run in its own cutaway section. */
function wallRun(b: VenueBuilder, name: string, size: number[], pos: number[], look: Look, run?: () => void) {
  b.section(name, 'wall', () => { b.box(size, pos, look);b.solid(pos[0], pos[2], size[0], size[2], size[1], { id: 'wall', kind: 'wall' });run?.(); });
}
function ceilingSlab(b: VenueBuilder, w: number, d: number, y: number, look: Look, run?: () => void) {
  b.section('ceiling', 'ceiling', () => {
    const c = b.box([w, .2, d], [0, y + .1, 0], look, { cast: false });c.userData.ceiling = true;
    if (run) { const before = b.group.children.length;void before;run(); }
  });
}
const air = (m: THREE.Mesh) => { m.userData.ceiling = true;return m; };

// ——— Airport lounge ———

const A = { minX: -14, maxX: 14, minZ: -8, maxZ: 8 }, AH = 5;
const CARPET: Look = { surface: 'linen', color: '#56677a', rough: 1 };
const TERRAZZO: Look = { surface: 'marble-grey', color: '#d6d8d6', rough: .3 };
const PANEL: Look = { surface: 'plaster', color: '#eef0ee', rough: .8 };
const SEAT: Look = { color: '#2f4a5c', rough: .6 };
const ALU: Look = { surface: 'brushed', color: '#b9bfc3', rough: .35, metal: .8 };
const APRON: Look = { surface: 'concrete', color: '#b4b4ad', rough: .9 };

function airport(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = A, w = maxX - minX, d = maxZ - minZ;
  b.section('floor', 'static', () => {
    b.box([w, .1, d], [0, -.05, 0], TERRAZZO, { cast: false });
    for (const s of [-1, 1]) b.box([8.4, .012, 5], [s * 8.6, .006, -3.6], CARPET, { cast: false });
  });
  // The glass wall onto the apron: tall mullions, a transom, the jet-bridge door at x 11.5.
  b.section('glass-wall', 'wall', () => {
    const z = minZ;
    b.box([w, 4.6, .04], [0, 2.35, z], { ...GLASS, opacity: .08 }, { cast: false });
    for (let x = minX; x <= maxX + .01; x += 2) b.box([.08, AH, .16], [x, AH / 2, z], ALU);
    for (const y of [.05, 3.6, AH - .05]) b.box([w, .1, .16], [0, y, z], ALU);
    b.box([2, 2.4, .06], [11.5, 1.2, z + .02], { color: '#5d6a72', rough: .4, metal: .5 });b.panel(1.6, .3, [11.5, 2.7, z + .06], sign('GATE 12', '#1f4f6a'));
    b.solid(0, z, w, .2, AH, { id: 'glass', kind: 'wall' });
  });
  wallRun(b, 'wall-back', [w + .4, AH, .2], [0, AH / 2, maxZ + .1], PANEL, () => {
    // The departure board and the coffee bar's back.
    b.box([7.2, 2.6, .12], [-4, 3, maxZ - .06], { color: '#14191e', rough: .4 });
    const rows = ['DEPARTURES', '10:40  NORTHGATE     12  BOARDING', '11:05  ALDER VALE    14  ON TIME', '11:30  PORT SELWYN   09  ON TIME', '12:15  KELLAN BAY    12  DELAYED'];
    rows.forEach((t, i) => b.panel(6.8, .4, [-4, 4 - i * .48, maxZ - .13], sign(t, i ? '#14191e' : '#1f4f6a'), Math.PI));
  });
  for (const s of [-1, 1]) wallRun(b, s < 0 ? 'wall-west' : 'wall-east', [.2, AH, d], [s * (maxX + .1), AH / 2, 0], PANEL);
  ceilingSlab(b, w + .4, d + .4, AH, { surface: 'plaster', color: '#f4f5f3', rough: .9 }, () => {
    for (let z = -6; z <= 6; z += 3) air(b.box([w - 2, .05, .25], [0, AH - .03, z], { color: '#f6f8fa', emissive: '#eef4ff', glow: .9 }, { cast: false }));
  });
  b.section('seating', 'static', () => {
    // Rows of linked seats on beams: the front rows face the glass, the rows behind face the room.
    for (const s of [-1, 1]) for (const [z, yaw] of [[-4.6, Math.PI], [-3.4, 0], [-1, Math.PI]] as const) {
      const x0 = s * 5, n = 8, pitch = .64;
      b.box([n * pitch, .06, .08], [x0 + s * n * pitch / 2, .3, z], ALU);
      for (const lx of [x0 + s * .3, x0 + s * (n * pitch - .3)]) b.box([.06, .3, .5], [lx, .15, z], ALU);
      for (let i = 0; i < n; i++) {
        const x = x0 + s * (i + .5) * pitch, f = yaw === 0 ? 1 : -1;
        b.box([.54, .08, .48], [x, .44, z + f * .02], SEAT, { round: .03 });b.box([.54, .5, .07], [x, .72, z - f * .24], SEAT, { round: .03, rx: f * -.12 });
        if (i % 2 === 0) b.box([.05, .2, .4], [x - s * pitch / 2, .58, z], ALU);
        b.seat(x, .48, z + f * .05, yaw);
      }
      b.solid(x0 + s * n * pitch / 2, z, n * pitch, .6, .9, { id: 'gate-seats' });
    }
    // A traveller's case and a backpack by the seats.
    b.box([.4, .6, .25], [6.2, .3, -2.6], { color: '#3c5a78', rough: .4 }, { round: .04 });b.box([.36, .45, .2], [-7.3, .23, -2.5], { color: '#6b7a4a', rough: .8 }, { round: .06 });
  });
  b.section('gate-desk', 'static', () => {
    b.at(10.8, 0, -6, 0, () => {
      b.box([2.6, 1.05, .7], [0, .53, 0], { surface: 'oak', color: '#b08d64', rough: .5 });b.box([2.7, .05, .8], [0, 1.08, 0], { color: '#f2f2ee', rough: .3 });
      b.box([.5, .32, .03], [-.6, 1.28, -.1], { color: '#14191e', emissive: '#3c86a8', glow: .4 });b.box([.5, .32, .03], [.6, 1.28, -.1], { color: '#14191e', emissive: '#3c86a8', glow: .4 });
      b.solid(0, 0, 2.6, .7, 1.1, { id: 'gate-desk' });
    });
    b.box([.08, 2.6, .08], [12.6, 1.3, -6.2], ALU);b.box([1.8, .5, .08], [12.6, 2.7, -6.2], { color: '#1f4f6a' });b.panel(1.6, .4, [12.6, 2.7, -6.15], sign('GATE 12  ·  NORTHGATE', '#1f4f6a'));
    b.solid(12.6, -6.2, .2, .2, 2.6, { id: 'gate-sign', kind: 'wall' });
  });
  b.section('coffee-bar', 'static', () => {
    b.at(8.5, 0, 6.6, 0, () => {
      b.box([4.2, 1.05, .7], [0, .53, 0], { surface: 'walnut', rough: .4 });b.box([4.3, .05, .85], [0, 1.08, -.05], { surface: 'marble', rough: .2 });
      b.box([1, .5, .5], [-1.3, 1.35, .1], { surface: 'brushed', color: '#c4c8ca', rough: .35, metal: .7 });b.box([.8, .12, .3], [-1.3, 1.2, -.12], { color: '#2a2e31', rough: .5 });for (const dx of [-1.55, -1.05]) b.cylinder(.025, .025, .1, [dx, 1.22, -.2], CHROME, { seg: 8 });
      for (const [dx, dz] of [[.2, -.2], [.35, -.15], [.9, -.25]] as const) b.cylinder(.045, .04, .1, [dx, 1.16, dz], { color: '#f4f1ea', rough: .4 }, { seg: 12, cast: false });b.panel(2.4, .4, [0, 2.6, 1.28], sign('COFFEE', '#6b4a32'), Math.PI);
      for (const dx of [-1.4, -.4, .6, 1.6]) {
        b.cylinder(.19, .19, .05, [dx, .76, -.75], { color: '#2f4a5c', rough: .5 }, { seg: 14 });b.cylinder(.03, .03, .74, [dx, .38, -.75], CHROME, { seg: 6 });
        b.seat(dx, .79, -.75, 0);b.solid(dx, -.75, .4, .4, .8, { id: 'stool' });
      }
      b.solid(0, 0, 4.2, .7, 1.1, { id: 'coffee-bar' });
    });
  });
  b.section('extras', 'static', () => {
    for (const x of [-12.6, -2.2, 2.2]) { b.box([.4, 1.1, .4], [x, .55, 6.9], ALU);b.box([.3, .2, .02], [x, .9, 6.69], { color: '#14191e', emissive: '#6dffb0', glow: .4 });b.solid(x, 6.9, .4, .4, 1.1, { id: 'charging' }); }
    for (const [x, z] of [[-13, -6.8], [-13, 3], [4.2, 7.1], [13, 3]] as const) plant(b, x, z, 1.8, { color: '#e6e8e4', rough: .4 });
  });
  // Outside: the apron, the airliner at the gate, the jet bridge, the runway and the hills beyond.
  b.section('apron', 'static', () => {
    b.box([700, .06, 700], [0, -.6, -350 + minZ], APRON, { cast: false });
    b.box([700, .04, 30], [0, -.57, -150], { surface: 'asphalt', color: '#55595b', rough: .9 }, { cast: false });
    for (let x = -300; x < 300; x += 30) b.box([14, .02, .6], [x, -.54, -150], { color: '#f2f2ee' }, { cast: false });
    for (let x = -60; x < 60; x += 12) b.box([6, .02, .25], [x, -.55, -38], { color: '#e3c14a' }, { cast: false });
    airliner(b, 4, -32);
    // The jet bridge from the gate door to the aircraft.
    b.box([3, 3, 22], [11.5, 2.2, minZ - 11], { color: '#c9ccc9', rough: .6, metal: .3 });b.box([.4, 2.6, .4], [11.5, .7, minZ - 16], ALU);
    for (let i = 0; i < 6; i++) b.box([30 + i * 4, 6 + (i % 3) * 3, 20], [-150 + i * 60, 2, -420], { color: '#8ea08a', rough: 1 }, { cast: false });
  });
  b.regions.push(
    { id: 'gate-floor', kind: 'court', bounds: [-4, -3, 4, 4], y: 0 },
    { id: 'concourse', kind: 'walkway', bounds: [-13, 4.4, 13, 5.2], y: 0 },
  );
  return A;
}

/** A passenger jet parked nose-in, in an original white and teal livery. */
function airliner(b: VenueBuilder, x: number, z: number) {
  const white: Look = { color: '#f2f3f1', rough: .35, metal: .2 }, teal: Look = { color: '#1f6f78', rough: .4, metal: .2 }, grey: Look = { color: '#9aa1a5', rough: .4, metal: .5 };
  b.at(x, 0, z, Math.PI / 2, () => {
    const y = 3.3;
    b.cylinder(2, 2, 34, [0, y, 0], white, { rx: Math.PI / 2, seg: 24 });
    b.sphere(2, [0, y, 17], white, { scale: [1, 1, 1.6], seg: 20 });b.sphere(2, [0, y + .3, -17], white, { scale: [1, .8, 2.4], seg: 20 });
    b.box([.05, .5, 30], [2.01, y + .1, 0], teal, { cast: false });b.box([.05, .5, 30], [-2.01, y + .1, 0], teal, { cast: false });
    for (let k = 0; k < 24; k++) for (const s of [-1, 1]) b.box([.03, .25, .2], [s * 1.98, y + .6, -13 + k * 1.1], { color: '#2c3a40', rough: .1 }, { cast: false });
    b.box([.05, .35, .9], [1.7, y + 1, 18.2], { color: '#2c3a40', rough: .1 }, { ry: .5, cast: false });b.box([.05, .35, .9], [-1.7, y + 1, 18.2], { color: '#2c3a40', rough: .1 }, { ry: -.5, cast: false });
    for (const s of [-1, 1]) {
      const wing = new THREE.BufferGeometry();wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 3, s * 17, 0, -5, s * 17, 0, -7.5, 0, 0, 3, s * 17, 0, -7.5, 0, 0, -4], 3));wing.computeVertexNormals();wing.translate(0, y - 1, 0);
      b.mesh(wing, { ...white, side: 'double' });
      b.cylinder(.9, .8, 3.6, [s * 6, y - 2, 1.5], grey, { rx: Math.PI / 2, seg: 16 });
      const tail = new THREE.BufferGeometry();tail.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -15, s * 6, 0, -20, s * 6, 0, -21.5, 0, 0, -15, s * 6, 0, -21.5, 0, 0, -19], 3));tail.computeVertexNormals();tail.translate(0, y + .6, 0);
      b.mesh(tail, { ...white, side: 'double' });
    }
    const fin = new THREE.BufferGeometry();fin.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -14, 0, 7, -20, 0, 7, -22, 0, 0, -14, 0, 7, -22, 0, 0, -20], 3));fin.computeVertexNormals();fin.translate(0, y + 1.6, 0);
    b.mesh(fin, { ...teal, side: 'double' });
    for (const [gx, gz] of [[0, 13], [-2.5, -1], [2.5, -1]] as const) { b.box([.2, 2.2, .2], [gx, 1.1 - .6, gz], grey);b.cylinder(.5, .5, .4, [gx, -.1, gz], { color: '#222', rough: .8 }, { rz: Math.PI / 2, seg: 14 }); }
  });
}

// ——— Hotel lobby ———

const L = { minX: -12, maxX: 12, minZ: -9, maxZ: 9 }, LH = 6;
const MARBLE: Look = { surface: 'marble', color: '#efebe3', rough: .15 };
const MARBLE_DARK: Look = { surface: 'marble-black', rough: .2 };
const WALL: Look = { surface: 'plaster', color: '#e8dfd0', rough: .85 };
const WOOD: Look = { surface: 'walnut', rough: .4 };

function lobby(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = L, w = maxX - minX, d = maxZ - minZ;
  b.section('floor', 'static', () => {
    b.box([w, .1, d], [0, -.05, 0], MARBLE, { cast: false });
    // A dark marble border and a compass inlay under the chandelier.
    for (const [x, z, sw, sd] of [[0, minZ + 1.2, w - 2, .3], [0, maxZ - 1.2, w - 2, .3], [minX + 1.2, 0, .3, d - 2], [maxX - 1.2, 0, .3, d - 2]] as const) b.box([sw, .006, sd], [x, .003, z], MARBLE_DARK, { cast: false });
    const ring = new THREE.RingGeometry(1.8, 2.1, 48);ring.rotateX(-Math.PI / 2);ring.translate(0, .004, -3.6);b.mesh(ring, MARBLE_DARK, { cast: false });
    rug(b, -7.2, 1.5, 5.4, 4.6, 'carpet-sand');
  });
  wallRun(b, 'wall-back', [w + .4, LH, .2], [0, LH / 2, minZ - .1], WALL, () => {
    // The lit name wall behind reception, fluted wood panels either side.
    b.box([7, 2.6, .08], [0, 3.1, minZ + .04], { surface: 'marble', color: '#d9cbb0', emissive: '#f2dfb8', glow: .25 });
    b.panel(5, .7, [0, 3.2, minZ + .1], sign('HOTEL AURELIA', '#8a6a3e'));
    for (const s of [-1, 1]) for (let k = 0; k < 14; k++) b.box([.12, LH - .6, .1], [s * (4.2 + k * .25), (LH - .6) / 2, minZ + .05], WOOD, { cast: false });
  });
  wallRun(b, 'wall-west', [.2, LH, d], [minX - .1, LH / 2, 0], WALL, () => {
    painting(b, minX + .02, 2.8, 1.5, Math.PI / 2, 2.6, 1.6, 41);
    for (const z of [-2.2, 5.2]) sconce(b, minX + .02, 2.6, z, Math.PI / 2);
  });
  wallRun(b, 'wall-east', [.2, LH, d], [maxX + .1, LH / 2, 0], WALL, () => {
    // Two lifts with brass doors and floor indicators.
    for (const z of [-3, 1]) {
      b.box([.06, 2.6, 1.6], [maxX - .03, 1.3, z], BRASS);b.box([.07, 2.6, .02], [maxX - .04, 1.3, z], { color: '#7a6232', metal: .8, rough: .3 });
      b.box([.08, 2.8, .14], [maxX - .04, 1.4, z - .87], MARBLE_DARK);b.box([.08, 2.8, .14], [maxX - .04, 1.4, z + .87], MARBLE_DARK);b.box([.08, .14, 1.88], [maxX - .04, 2.85, z], MARBLE_DARK);
      b.box([.03, .14, .5], [maxX - .06, 3.1, z], { color: '#14191e', emissive: '#ffb347', glow: .6 });
    }
  });
  wallRun(b, 'wall-front', [w + .4, LH, .2], [0, LH / 2, maxZ + .1], WALL, () => {
    // The glazed entrance: tall windows and the revolving door in the middle.
    for (const x of [-7, -3.5, 3.5, 7]) b.box([2.6, 4.4, .04], [x, 2.4, maxZ - .02], GLASS, { cast: false });
    b.cylinder(1.3, 1.3, 2.6, [0, 1.3, maxZ - .3], { ...GLASS, side: 'double' }, { open: true, seg: 24, cast: false });b.cylinder(1.35, 1.35, .2, [0, 2.7, maxZ - .3], BRASS, { seg: 24 });
    for (let k = 0; k < 4; k++) b.box([1.24, 2.5, .03], [0, 1.3, maxZ - .3], GLASS, { ry: k * Math.PI / 4, cast: false });
  });
  ceilingSlab(b, w + .4, d + .4, LH, { surface: 'plaster', color: '#f6f2ea', rough: .9 }, () => {
    // A coffered ceiling: deep beams in a grid.
    for (let x = -8; x <= 8; x += 4) air(b.box([.3, .4, d], [x, LH - .2, 0], { surface: 'plaster', color: '#efe8da' }, { cast: false }));
    for (let z = -6; z <= 6; z += 4) air(b.box([w, .4, .3], [0, LH - .2, z], { surface: 'plaster', color: '#efe8da' }, { cast: false }));
  });
  b.section('chandeliers', 'static', () => {
    chandelier(b, 0, LH, -3.6, 1.6);chandelier(b, -7.2, LH, 1.5, 1.1);chandelier(b, 7, LH, 4, 1.1);
    b.group.children[b.group.children.length - 1].traverse((o) => { if ((o as THREE.Mesh).isMesh) o.userData.ceiling = true; });
  });
  b.section('columns', 'static', () => {
    for (const [x, z] of [[-4.6, -5], [4.6, -5], [-4.6, 6.4], [4.6, 6.4]] as const) {
      b.cylinder(.4, .4, LH, [x, LH / 2, z], { surface: 'marble', color: '#f1ece2', rough: .2 }, { seg: 24 });
      b.box([1, .3, 1], [x, .15, z], MARBLE_DARK);b.box([1, .3, 1], [x, LH - .15, z], { surface: 'plaster', color: '#efe8da' });
      b.solid(x, z, .9, .9, LH, { id: 'column', kind: 'wall' });
    }
  });
  b.section('reception', 'static', () => {
    b.at(0, 0, -7.2, 0, () => {
      b.box([6.4, 1.1, .8], [0, .55, 0], WOOD);b.box([6.6, .06, 1], [0, 1.13, .05], { surface: 'marble', color: '#efebe3', rough: .15 });
      b.box([6.4, .08, .02], [0, .9, .41], BRASS, { cast: false });
      for (const x of [-1.8, 0, 1.8]) { b.box([.46, .3, .03], [x, 1.3, -.2], { color: '#14191e', emissive: '#3c86a8', glow: .3 });b.box([.12, .02, .12], [x + .5, 1.17, .2], BRASS); }
      b.cylinder(.06, .06, .02, [2.6, 1.17, .3], BRASS, { seg: 12 });b.sphere(.05, [2.6, 1.2, .3], BRASS, { seg: 10 });
      vase(b, -2.7, 1.16, .1, '#2f5560', .4);for (let k = 0; k < 6; k++) b.sphere(.08, [-2.7 + Math.cos(k) * .12, 1.66 + (k % 2) * .08, .1 + Math.sin(k) * .12], { color: k % 2 ? '#f2e6c8' : '#c97a8c', rough: .8 }, { seg: 6, cast: false });
      b.solid(0, 0, 6.4, .8, 1.15, { id: 'reception' });
    });
  });
  b.section('lounge', 'static', () => {
    sofa(b, -7.2, -.3, 0, { seats: 3, color: '#2b3a4c', surface: 'velvet' });
    sofa(b, -7.2, 3.4, Math.PI, { seats: 3, color: '#2b3a4c', surface: 'velvet' });
    armchair(b, -10.2, 1.5, Math.PI / 2, { color: '#b49b78' });armchair(b, -4.2, 1.5, -Math.PI / 2, { color: '#b49b78' });
    coffeeTable(b, -7.2, 1.5, 0, 1.6, .9);
    for (const [x, z] of [[-11.2, -7.8], [11.2, -7.8], [-11.2, 8], [11.2, 8]] as const) plant(b, x, z, 2.2, { color: '#2a2a2a', rough: .3 });
  });
  b.section('centre-table', 'static', () => {
    b.cylinder(1.1, 1.1, .06, [0, .78, -3.6], { surface: 'marble', color: '#efebe3', rough: .15 }, { seg: 40 });b.cylinder(.3, .5, .76, [0, .38, -3.6], WOOD, { seg: 24 });
    vase(b, 0, .81, -3.6, '#e8e2d6', .6);
    for (let k = 0; k < 18; k++) { const a = k * 2.4, r = .18 + (k % 3) * .1;b.sphere(.1, [Math.cos(a) * r, 1.45 + (k % 4) * .1, -3.6 + Math.sin(a) * r], { color: ['#f2e6c8', '#d98ca0', '#f6f2ea', '#b7c9a0'][k % 4], rough: .8 }, { seg: 6, cast: false }); }
    b.solid(0, -3.6, 2.2, 2.2, .8, { id: 'centre-table' });
    // The luggage trolley by the lifts.
    b.at(9.6, 0, 5.4, .3, () => {
      b.box([1.1, .05, .6], [0, .25, 0], { color: '#3c2a22', rough: .7 });
      for (const sx of [-.5, .5]) b.cylinder(.025, .025, 1.8, [sx, 1.15, 0], BRASS, { seg: 8 });
      const arch = new THREE.TorusGeometry(.5, .025, 6, 24, Math.PI);arch.translate(0, 2.05, 0);b.mesh(arch, BRASS);
      for (const [dx, h, c] of [[-.25, .7, '#5f4a3a'], [.25, .55, '#2f4a5c']] as const) b.box([.45, h, .3], [dx, .28 + h / 2, 0], { color: c, rough: .5 }, { round: .03 });
      for (const sx of [-.45, .45]) for (const sz of [-.25, .25]) b.cylinder(.06, .06, .04, [sx, .06, sz], { color: '#222' }, { rz: Math.PI / 2, seg: 10 });
      b.solid(0, 0, 1.1, .6, 2, { id: 'trolley' });
    });
  });
  b.regions.push(
    { id: 'lobby-floor', kind: 'court', bounds: [-3, -1.5, 3, 6], y: 0 },
    { id: 'lobby-walk', kind: 'walkway', bounds: [-11, 7, 11, 8.2], y: 0 },
  );
  return L;
}
