/**
 * Workplaces built in code for Studio: the executive `office`, the `open-office`, the `boardroom`, the `newsroom`, the
 * `recording-studio` and the `coworking` lounge.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, high above the street; the +Z side is open to the camera):
 * - The executive office, inside walls x -7…7, z -6…6, 3.4 m high. A glass wall along z -6 onto the city by day;
 *   the walnut desk at (-2.6, -3.6) faces the room with the executive chair behind it and two visitors' chairs in
 *   front; a sofa, armchairs and a low table to the east; walnut panelling with a painting and a credenza on the west
 *   wall; bookshelves and the door on the east wall; a rug, a floor lamp, plants, recessed lights.
 *   The open floor x -1…3.5, z -1.5…3.5 is kept clear for the cast; people walk along z 4…5.
 * - The open-plan office, inside walls x -10…10, z -7…7, 3.4 m high, by day. A glass wall along z -7 onto the city;
 *   four pods of four desks (centred at x ±6, z -4 and z 1.5); a whiteboard wall and a breakout sofa to the west, a
 *   kitchen counter to the east, columns, ducts and linear lights overhead. The open floor x -3…3, z -2…4 is kept
 *   clear for the cast; people walk along z 4.6…5.6.
 * - The boardroom at night, inside walls x -7…7, z -6…6, 3.2 m high. A glass wall along z -6 onto the lit city; the
 *   long table at (0, -3) with chairs on both sides and at the ends; the presentation screen on the west wall, a
 *   credenza with water and glasses, walnut panelling, a linear pendant over the table. The open floor x -3…3,
 *   z -0.5…4 is kept clear for the cast; people walk along z 4…5.
 * - The newsroom at night, inside walls x -9…9, z -7…7, 4.8 m high: a video wall and the channel's name on the back
 *   wall (z -7); the anchor desk at (0, -4.2) with two chairs behind it; studio cameras at (±3.4, 0.6) turned to the
 *   desk; the weather screen on the west wall; the team's desks along the east wall; a lighting grid overhead.
 *   The open floor x -2.5…2.5, z -2.5…3.5 is kept clear for the cast; people walk along z 4.4…5.4.
 * - The recording studio at night: the control room, inside walls x -7…7, z -5…6, 3.4 m high, looks through a window
 *   (z -5) into the live room behind (drums, microphones, amplifiers). The mixing console at (0, -3.6) with the
 *   producer's chair, speakers on stands, a keyboard, a guitar, a gear rack, a sofa against the back (z 5);
 *   acoustic panels on the walls. The open floor x -2.5…2.5, z -1.5…3.5 is kept clear for the cast.
 * - The co-working lounge at sunset, inside walls x -9…9, z -7…7, 3.8 m high. A glass wall along z -7 onto the city
 *   in the evening sun; a long shared table with stools and laptops at (-4.6, -3.6) under pendant lamps; two hot
 *   desks to the east; a lounge with a sofa and armchairs on a rug at (-6, 3.4); a coffee counter and a phone booth on
 *   the east wall; bookshelves, hanging plants. The open floor x -2.5…2.5, z -1.5…4 is kept clear for the cast.
 * Walls and ceilings are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { GLASS } from './architecture';
import { armchair, BRASS, bookshelf, chair, coffeeTable, desk, floorLamp, officeChair, painting, plant, rug, sofa, vase } from './furniture';
import { sign } from './harbour';

type WorkplaceId = 'office' | 'open-office' | 'boardroom' | 'newsroom' | 'recording-studio' | 'coworking';

const BOUNDS: Record<WorkplaceId, { minX: number; maxX: number; minZ: number; maxZ: number }> = {
  office: { minX: -6.7, maxX: 6.7, minZ: -5.7, maxZ: 6 }, 'open-office': { minX: -9.7, maxX: 9.7, minZ: -6.7, maxZ: 7 },
  boardroom: { minX: -6.7, maxX: 6.7, minZ: -5.7, maxZ: 6 }, newsroom: { minX: -8.7, maxX: 8.7, minZ: -6.7, maxZ: 7 },
  'recording-studio': { minX: -6.7, maxX: 6.7, minZ: -4.7, maxZ: 6 }, coworking: { minX: -8.7, maxX: 8.7, minZ: -6.7, maxZ: 7 },
};

export function buildWorkplace(id: WorkplaceId, opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder(id);
  ({ office, 'open-office': openOffice, boardroom, newsroom, 'recording-studio': recording, coworking })[id](b);
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = BOUNDS[id];
  g.userData.viewDistance = [120, 900];
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

const air = (m: THREE.Mesh) => { m.userData.ceiling = true;return m; };
function wallRun(b: VenueBuilder, name: string, size: number[], pos: number[], look: Look, run?: () => void) {
  b.section(name, 'wall', () => { b.box(size, pos, look);b.solid(pos[0], pos[2], size[0], size[2], size[1], { id: 'wall', kind: 'wall' });run?.(); });
}
const rand = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;return x - Math.floor(x); };

// ——— The executive office ———

const OH = 3.4;
const WALNUT: Look = { surface: 'walnut', rough: .45 };
const PAINT: Look = { surface: 'plaster', color: '#e4ded3', rough: .9 };
const FRAME: Look = { color: '#2a2c2f', rough: .4, metal: .6 };

function office(b: VenueBuilder) {
  b.section('floor', 'static', () => {
    b.box([14.4, .05, 12.4], [0, -.025, 0], { surface: 'linen', color: '#77726b', rough: 1 }, { cast: false });
  });
  // The glass wall onto the city: a low sill, mullions, a transom.
  wallRun(b, 'wall-back', [14.4, .3, .25], [0, .15, -6.1], FRAME, () => {
    b.box([14, OH - .3, .04], [0, .3 + (OH - .3) / 2, -6.06], GLASS, { cast: false });
    for (let x = -7; x <= 7; x += 1.75) b.box([.07, OH, .1], [x, OH / 2, -6.02], FRAME);
    b.box([14.4, .06, .1], [0, 2.6, -6.02], FRAME);
  });
  wallRun(b, 'wall-west', [.2, OH, 12.4], [-7.1, OH / 2, 0], PAINT, () => {
    // Walnut panelling, a painting, a credenza with books and a vase.
    for (let z = -5.4; z <= 5.4; z += .9) b.box([.04, 2.4, .86], [-6.98, 1.2, z], WALNUT);
    painting(b, -6.94, 1.75, .4, Math.PI / 2, 1.6, 1.1, 21);
    b.box([.5, .75, 2.4], [-6.7, .375, -3.6], WALNUT);b.box([.52, .03, 2.44], [-6.7, .765, -3.6], { surface: 'marble-black', rough: .25 });
    for (let i = 0; i < 4; i++) b.box([.22, .26 - i * .02, .04], [-6.7, .9 - i * .01, -4.4 + i * .05], { color: ['#2f4050', '#7a6a58', '#3f4a3c', '#c9bda5'][i], rough: .7 });
    vase(b, -6.7, .78, -2.8, '#c9bda5', .45);
    b.solid(-6.7, -3.6, .5, 2.4, .8, { id: 'credenza' });
  });
  wallRun(b, 'wall-east', [.2, OH, 12.4], [7.1, OH / 2, 0], PAINT, () => {
    // The door in a walnut frame.
    b.box([.06, 2.3, 1.05], [6.97, 1.15, 4], WALNUT);b.box([.08, .06, 1.2], [6.96, 2.33, 4], FRAME);
    b.cylinder(.02, .02, .14, [6.9, 1.05, 3.6], BRASS, { rz: Math.PI / 2, seg: 8 });
  });
  b.section('ceiling', 'ceiling', () => {
    air(b.box([14.4, .2, 12.4], [0, OH + .1, 0], { surface: 'plaster', color: '#f2f0ea', rough: .9 }, { cast: false }));
    for (const x of [-4.5, -1.5, 1.5, 4.5]) for (const z of [-3.5, 0, 3.5]) air(b.cylinder(.09, .09, .02, [x, OH - .01, z], { color: '#fffaf0', emissive: '#fff4e0', glow: 1 }, { seg: 14, cast: false }));
  });
  b.section('furniture', 'static', () => {
    // The desk faces the room; the executive sits behind it, visitors in front.
    rug(b, -2.6, -3, 4, 3, 'carpet-sand');
    desk(b, -2.6, -3.9, Math.PI, { w: 2.2, top: WALNUT, chairColor: '#3a2f28', screen: new THREE.MeshBasicMaterial({ color: '#4f7286' }) });
    for (const x of [-3.2, -2]) chair(b, x, -2.4, Math.PI, '#7a6a58');
    bookshelf(b, 6.78, -2.2, -Math.PI / 2, 3.2, 2.8);
    // The lounge: a sofa against the glass, armchairs, a low table.
    sofa(b, 3.4, -4.9, 0, { seats: 3, color: '#5c6b68', surface: 'linen' });
    armchair(b, 1.2, -3.2, Math.PI / 2, { color: '#8a7560', surface: 'leather' });armchair(b, 5.6, -3.2, -Math.PI / 2, { color: '#8a7560', surface: 'leather' });
    coffeeTable(b, 3.4, -3.3, 0, 1.4, .8);
    floorLamp(b, 5.9, -5.2);
    plant(b, -6.2, 5.3, 1.9);plant(b, 6.2, 5.3, 1.6);plant(b, 1.1, -5.5, 1.5);
  });
  city(b);
  b.regions.push(
    { id: 'office-floor', kind: 'court', bounds: [-1, -1.5, 3.5, 3.5], y: 0 },
    { id: 'office-walk', kind: 'walkway', bounds: [-6, 4, 6, 5], y: 0 },
  );
}

/** The city by day beyond the glass: the office is high up, towers rise round it and the streets lie far below. */
export function city(b: VenueBuilder, night = false, sunset = false) {
  const street = -120;
  b.section('city', 'static', () => {
    b.box([1600, .1, 1000], [0, street, -500], { color: night ? '#1c1e22' : '#7d8084', rough: .95 }, { cast: false });
    if (!night) b.box([1600, 400, .1], [0, street + 200, -560], sunset ? { color: '#eeb07e', emissive: '#e9a272', glow: .85 } : { color: '#cfdbe4', emissive: '#cfdbe4', glow: .5 }, { cast: false });
    if (sunset) b.sphere(26, [-120, street + 150, -540], { color: '#ffd9a8', emissive: '#ffc98a', glow: 1.2 }, { seg: 20, cast: false });
    const bodies = night ? ['#1f242c', '#262a31', '#1b1f26', '#2b2f36', '#222831'] : sunset ? ['#8a7f86', '#a3928a', '#6f6a74', '#9a8a80', '#7d7680'] : ['#7f93a3', '#b4aea3', '#6f7f8c', '#a3a59f', '#8ea2b0'];
    let i = 0;
    for (let gx = -6; gx <= 6; gx++) for (let gz = 1; gz <= 7; gz++) {
      const x = gx * 52 + (rand(gx * 7 + gz) - .5) * 14, z = -40 - gz * 56 + (rand(gx + gz * 11) - .5) * 12;
      if (gz === 1 && Math.abs(x) < 30) continue;
      const k = rand(gx * 31 + gz * 7), h = (gz > 3 ? 90 : 50) + k * (gz > 3 ? 120 : 60), w = 18 + (i % 3) * 7, d = 18 + ((i + 1) % 3) * 7;
      b.box([w, h, d], [x, street + h / 2, z], { color: bodies[i % 5], rough: .5, metal: .2 }, { cast: false });
      for (let y = street + 4; y < street + h - 2; y += 3.6) {
        if (!night) { b.box([w + .06, .5, d + .06], [x, y, z], { color: '#4a5560', rough: .25, metal: .4 }, { cast: false });continue; }
        if (rand(i * 13 + y) < .4) continue;
        const warm = (i + Math.floor(y)) % 3 !== 0;
        b.box([w + .06, .8, d + .06], [x, y, z], { color: warm ? '#f2d6a0' : '#c8dcef', emissive: warm ? '#e8b870' : '#9cc0e8', glow: .55 }, { cast: false });
      }
      i++;
    }
  });
}

/** A glass wall along z, from x0 to x1: a low sill, mullions, a transom. */
function glassWall(b: VenueBuilder, z: number, x0: number, x1: number, h: number) {
  const w = x1 - x0, cx = (x0 + x1) / 2;
  wallRun(b, 'wall-back', [w + .4, .3, .25], [cx, .15, z - .1], FRAME, () => {
    b.box([w, h - .3, .04], [cx, .3 + (h - .3) / 2, z - .06], GLASS, { cast: false });
    for (let k = 0; k <= Math.round(w / 1.75); k++) b.box([.07, h, .1], [x0 + k * w / Math.round(w / 1.75), h / 2, z - .02], FRAME);
    b.box([w + .4, .06, .1], [cx, h - .8, z - .02], FRAME);
  });
}

// ——— The open-plan office ———

const MESH_CHAIRS = ['#2c2e33', '#3f4a52'];

function openOffice(b: VenueBuilder) {
  const H = 3.4;
  b.section('floor', 'static', () => {
    b.box([20.4, .05, 14.4], [0, -.025, 0], { surface: 'concrete', color: '#c9c6c0', rough: .45 }, { cast: false });
  });
  glassWall(b, -7, -10, 10, H);
  wallRun(b, 'wall-west', [.2, H, 14.4], [-10.1, H / 2, 0], PAINT, () => {
    // The whiteboard wall and the team's notes.
    b.box([.03, 1.3, 3.6], [-9.98, 1.55, -1.5], { color: '#f6f6f2', rough: .2 });b.box([.04, 1.36, 3.66], [-9.99, 1.55, -1.5], FRAME);
    b.panel(3.2, .4, [-9.96, 1.95, -1.5], sign('SPRINT 14  ·  LAUNCH  ·  REVIEW', '#3c6f8a'), Math.PI / 2);
    for (let k = 0; k < 9; k++) b.box([.01, .14, .14], [-9.96, 1.25 + (k % 3) * .2, -2.9 + Math.floor(k / 3) * .3 + (k % 2) * .08], { color: ['#f2d36b', '#9fd3b4', '#f2b5a0'][k % 3], rough: .9 }, { cast: false });
  });
  wallRun(b, 'wall-east', [.2, H, 14.4], [10.1, H / 2, 0], PAINT, () => {
    // The kitchen: a counter with a sink and a coffee machine, a fridge, open shelves.
    b.box([.65, .9, 4], [9.65, .45, 2.5], { color: '#f2f0ea', rough: .5 });b.box([.7, .04, 4.05], [9.64, .92, 2.5], { surface: 'marble-grey', rough: .25 });
    b.box([.4, .45, .4], [9.7, 1.17, 1.4], { color: '#2b2e33', rough: .4, metal: .4 });b.box([.4, .02, .5], [9.66, .945, 2.7], { color: '#aab0b4', metal: .8, rough: .3 });
    b.box([.7, 1.9, .8], [9.65, .95, 5.1], { surface: 'brushed', color: '#c4c8ca', rough: .35, metal: .6 });
    for (const y of [1.6, 2.1]) b.box([.3, .03, 1.6], [9.85, y, 3.2], OAKY);
    for (let k = 0; k < 6; k++) b.cylinder(.045, .04, .1, [9.85, 1.67 + (k % 2) * .5, 2.6 + (k >> 1) * .5], { color: '#f4f1ea', rough: .4 }, { seg: 10, cast: false });
    b.solid(9.65, 3.3, .7, 5.6, 1.9, { id: 'kitchen' });
  });
  b.section('ceiling', 'ceiling', () => {
    air(b.box([20.4, .2, 14.4], [0, H + .1, 0], { color: '#3a3d42', rough: .9 }, { cast: false }));
    air(b.cylinder(.3, .3, 20, [0, H - .45, -1], { surface: 'brushed', color: '#b4b8bb', rough: .4, metal: .6 }, { rz: Math.PI / 2, seg: 16, cast: false }));
    for (const x of [-6, 6]) for (const z of [-4, 1.5]) { air(b.box([2.6, .05, .12], [x, H - .7, z], { color: '#f6f8fa', emissive: '#eef4ff', glow: 1 }, { cast: false }));for (const dx of [-1.1, 1.1]) air(b.box([.01, .7, .01], [x + dx, H - .35, z], FRAME, { cast: false })); }
    for (const x of [-2, 2]) air(b.box([.12, .05, 8], [x, H - .03, 0], { color: '#f6f8fa', emissive: '#eef4ff', glow: .9 }, { cast: false }));
  });
  b.section('desks', 'static', () => {
    // Pods of four desks, two facing two across a low screen.
    const screens = [new THREE.MeshBasicMaterial({ color: '#4f7286' }), new THREE.MeshBasicMaterial({ color: '#5b6f5a' })];
    let k = 0;
    for (const x0 of [-6, 6]) for (const z0 of [-4, 1.5]) {
      for (const dx of [-.75, .75]) {
        desk(b, x0 + dx, z0 + .4, 0, { w: 1.4, top: DESK, screen: screens[k % 2], chairColor: MESH_CHAIRS[k % 2], papers: k % 3 === 0 });
        desk(b, x0 + dx, z0 - .4, Math.PI, { w: 1.4, top: DESK, screen: screens[(k + 1) % 2], chairColor: MESH_CHAIRS[(k + 1) % 2], papers: k % 3 === 1 });
        k++;
      }
      b.box([3, .4, .03], [x0, .98, z0], { color: '#7d8a86', rough: .9 });
    }
    // Columns, the breakout corner, plants.
    for (const x of [-2.6, 2.6]) { b.box([.5, H, .5], [x, H / 2, -6.4], { color: '#e8e6e0', rough: .8 });b.solid(x, -6.4, .5, .5, H, { id: 'column', kind: 'wall' }); }
    rug(b, -7.6, 5, 3.2, 2.4, 'carpet-sand');
    sofa(b, -8.9, 5, Math.PI / 2, { seats: 2, color: '#5c6b68', surface: 'linen' });armchair(b, -6.4, 5, -Math.PI / 2, { color: '#b49b78', surface: 'linen' });
    coffeeTable(b, -7.6, 5, Math.PI / 2, 1, .6);
    for (const [x, z, h] of [[-9.4, -6.4, 1.8], [9.4, -6.4, 1.6], [-1.6, -6.3, 1.4], [1.6, -6.3, 1.4], [6.6, 6.4, 1.7]] as const) plant(b, x, z, h);
  });
  city(b);
  b.regions.push(
    { id: 'office-floor', kind: 'court', bounds: [-3, -2, 3, 4], y: 0 },
    { id: 'office-walk', kind: 'walkway', bounds: [-5, 4.6, 8, 5.6], y: 0 },
  );
}
const DESK: Look = { color: '#e9e5dc', rough: .45 };
const OAKY: Look = { surface: 'oak', color: '#c9b392', rough: .55 };

// ——— The boardroom ———

function boardroom(b: VenueBuilder) {
  const H = 3.2;
  b.section('floor', 'static', () => {
    b.box([14.4, .05, 12.4], [0, -.025, 0], { surface: 'linen', color: '#4a4b4f', rough: 1 }, { cast: false });
  });
  glassWall(b, -6, -7, 7, H);
  wallRun(b, 'wall-west', [.2, H, 12.4], [-7.1, H / 2, 0], WALNUT, () => {
    // The presentation screen.
    b.box([.06, 1.5, 2.6], [-6.97, 1.65, -3], { color: '#121417', rough: .3 });
    b.panel(2.45, 1.35, [-6.93, 1.65, -3], slide(), Math.PI / 2);
  });
  wallRun(b, 'wall-east', [.2, H, 12.4], [7.1, H / 2, 0], WALNUT, () => {
    painting(b, 6.94, 1.7, -1.6, -Math.PI / 2, 1.5, 1, 31);
    b.box([.06, 2.3, 1.05], [6.97, 1.15, 3.8], { color: '#2a2420', rough: .5 });b.cylinder(.02, .02, .14, [6.9, 1.05, 3.4], BRASS, { rz: Math.PI / 2, seg: 8 });
    // The credenza with water and glasses.
    b.box([.5, .75, 2.2], [6.7, .375, -3.4], { color: '#1e1f22', rough: .4 });b.box([.52, .03, 2.24], [6.7, .765, -3.4], { surface: 'marble', rough: .2 });
    for (const z of [-4.1, -2.7]) b.cylinder(.06, .05, .26, [6.7, .91, z], { ...GLASS, opacity: .4 }, { seg: 14, cast: false });
    for (let k = 0; k < 6; k++) b.cylinder(.035, .03, .1, [6.6 + (k % 2) * .18, .83, -3.7 + (k >> 1) * .3], { ...GLASS, opacity: .4 }, { seg: 10, cast: false });
    b.solid(6.7, -3.4, .5, 2.2, .8, { id: 'credenza' });
  });
  b.section('ceiling', 'ceiling', () => {
    air(b.box([14.4, .2, 12.4], [0, H + .1, 0], { color: '#1e2024', rough: .9 }, { cast: false }));
    air(b.box([12, .03, .3], [0, H - .02, 4.6], { color: '#fff4e0', emissive: '#ffd9a8', glow: .7 }, { cast: false }));
    // A linear pendant over the table.
    air(b.box([4.6, .07, .22], [0, 2.3, -3], { color: '#1a1b1e', rough: .4, metal: .5 }, { cast: false }));air(b.box([4.5, .01, .16], [0, 2.26, -3], { color: '#fff4e0', emissive: '#ffe2b8', glow: 1.3 }, { cast: false }));
    for (const x of [-2, 2]) air(b.box([.01, H - 2.3, .01], [x, (H + 2.3) / 2, -3], FRAME, { cast: false }));
  });
  b.section('table', 'static', () => {
    b.box([5.4, .06, 1.4], [0, .74, -3], { surface: 'walnut', rough: .35 }, { round: .02 });
    for (const x of [-1.6, 1.6]) b.box([.5, .71, .7], [x, .355, -3], { color: '#1e1f22', rough: .4, metal: .3 });
    for (const x of [-2, -.7, .7, 2]) { b.box([.36, .01, .26], [x, .775, -3.45], { color: '#f2ede2' }, { cast: false });b.cylinder(.035, .03, .1, [x + .25, .82, -3.5], { ...GLASS, opacity: .4 }, { seg: 10, cast: false }); }
    for (const x of [-1.4, 1.4]) b.box([.36, .01, .26], [x, .775, -2.55], { color: '#f2ede2' }, { cast: false });
    b.solid(0, -3, 5.4, 1.4, .8, { id: 'table' });
    // Chairs: four along the glass, two on the near side, one at each end.
    for (const x of [-2, -.7, .7, 2]) officeChair(b, x, -4.05, 0, '#2a2b2f');
    for (const x of [-1.4, 1.4]) officeChair(b, x, -1.95, Math.PI, '#2a2b2f');
    officeChair(b, -3.15, -3, Math.PI / 2, '#2a2b2f');officeChair(b, 3.15, -3, -Math.PI / 2, '#2a2b2f');
    plant(b, -6.3, -5.4, 1.7);plant(b, 6.3, 5.3, 1.7);
  });
  city(b, true);
  b.regions.push(
    { id: 'boardroom-floor', kind: 'court', bounds: [-3, -.5, 3, 4], y: 0 },
    { id: 'boardroom-walk', kind: 'walkway', bounds: [-6, 4, 6, 5], y: 0 },
  );
}

/** The slide on the boardroom screen: a title and a rising chart. */
function slide() {
  if (typeof document === 'undefined') return new THREE.MeshBasicMaterial({ color: '#294f68' });
  const c = document.createElement('canvas');c.width = 512;c.height = 282;const g = c.getContext('2d')!;
  g.fillStyle = '#20384a';g.fillRect(0, 0, 512, 282);
  g.fillStyle = '#e6eef2';g.font = '600 34px system-ui, sans-serif';g.fillText('A NEW DIRECTION', 32, 60);
  g.fillStyle = '#9fb8c8';g.font = '400 18px system-ui, sans-serif';g.fillText('Plan for the year ahead', 32, 92);
  const bars = [.3, .42, .38, .55, .68, .8];
  bars.forEach((v, i) => { g.fillStyle = i === bars.length - 1 ? '#e8c46a' : '#5f8fb0';g.fillRect(40 + i * 72, 250 - v * 130, 46, v * 130); });
  const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;t.anisotropy = 4;return new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
}

// ——— The newsroom ———

const SCREEN_DARK: Look = { color: '#0d0f12', rough: .3 };

function newsroom(b: VenueBuilder) {
  const H = 4.8;
  b.section('floor', 'static', () => {
    b.box([18.4, .05, 14.4], [0, -.025, 0], { surface: 'concrete', color: '#34373d', rough: .35 }, { cast: false });
    b.box([18, .012, .06], [0, .006, -6.4], { color: '#9cc8ff', emissive: '#6fb0ff', glow: 1 }, { cast: false });
  });
  wallRun(b, 'wall-back', [18.4, H, .2], [0, H / 2, -7.1], { color: '#1c2129', rough: .6 }, () => {
    // The video wall: live feeds under the channel's name.
    const feeds = [['MARKETS  ▲ 2.4%', '#2d5f7f'], ['TONIGHT', '#3c4f6e'], ['WEATHER  ·  31°', '#2f6b55'], ['LIVE  ·  CITY HALL', '#5e5379'], ['SPORT  ·  2–1', '#7a6234'], ['TRAFFIC  ·  CLEAR', '#2d5f7f']] as const;
    feeds.forEach(([t, c], i) => {
      const x = -2.4 + (i % 3) * 2.4, y = 1.55 + Math.floor(i / 3) * 1.38;
      b.box([2.3, 1.32, .06], [x, y, -6.97], SCREEN_DARK);b.panel(2.2, 1.22, [x, y, -6.93], feed(t, c));
    });
    b.panel(4, .62, [0, 3.85, -6.95], sign('ARA NEWS', '#284c66'));
    for (const x of [-6.2, 6.2]) for (let k = 0; k < 4; k++) b.box([.06, 3.2, .04], [x + (k - 1.5) * .45, 1.9, -6.97], { color: '#9cc8ff', emissive: '#6fb0ff', glow: .6 }, { cast: false });
  });
  wallRun(b, 'wall-west', [.2, H, 14.4], [-9.1, H / 2, 0], { color: '#262b33', rough: .6 }, () => {
    b.box([.06, 1.6, 2.8], [-8.97, 1.6, -1.5], SCREEN_DARK);b.panel(2.7, 1.5, [-8.93, 1.6, -1.5], weatherMap(), Math.PI / 2);
  });
  wallRun(b, 'wall-east', [.2, H, 14.4], [9.1, H / 2, 0], { color: '#262b33', rough: .6 }, () => {
    b.panel(3, .45, [8.96, 2.7, -1.2], sign('NEWSDESK', '#3c4f6e'), -Math.PI / 2);
  });
  b.section('ceiling', 'ceiling', () => {
    air(b.box([18.4, .2, 14.4], [0, H + .1, 0], { color: '#15171b', rough: .9 }, { cast: false }));
    for (let x = -8; x <= 8; x += 2) air(b.box([.06, .06, 12], [x, H - .5, -.5], FRAME, { cast: false }));
    for (const z of [-5, -2, 1, 4]) air(b.box([16, .06, .06], [0, H - .5, z], FRAME, { cast: false }));
    for (const [x, z] of [[-2, -2], [0, -2], [2, -2], [-3, 1], [3, 1], [-1, 1], [1, 1]] as const) {
      air(b.cylinder(.14, .11, .35, [x, H - .78, z], { color: '#1a1b1e', rough: .5, metal: .4 }, { rx: -.5, seg: 12, cast: false }));
      air(b.cylinder(.11, .11, .02, [x, H - .93, z - .09], { color: '#fff6e6', emissive: '#fff2dc', glow: 1.3 }, { rx: -.5, seg: 12, cast: false }));
    }
  });
  b.section('studio', 'static', () => {
    // The anchor desk, lit along its front, two chairs behind it.
    b.box([3.8, .05, .9], [0, .76, -4.2], { color: '#f2f3f4', rough: .25 }, { round: .02 });
    b.box([3.6, .72, .7], [0, .37, -4.15], { color: '#2a3340', rough: .4, metal: .3 });
    b.box([3.6, .04, .02], [0, .5, -3.79], { color: '#9cc8ff', emissive: '#6fb0ff', glow: 1.2 }, { cast: false });
    b.panel(1.8, .26, [0, .32, -3.79], sign('ARA NEWS', '#2a3340'));
    for (const x of [-.8, .8]) { b.box([.36, .01, .26], [x, .79, -4.4], { color: '#f2ede2' }, { cast: false });officeChair(b, x, -4.95, 0, '#2a2b2f'); }
    b.solid(0, -4.2, 3.8, .9, .8, { id: 'anchor-desk' });
    // Studio cameras on pedestals, turned to the desk.
    for (const x of [-3.4, 3.4]) {
      const z = .6;
      b.cylinder(.45, .5, .12, [x, .06, z], { color: '#2b2e33', rough: .5 }, { seg: 18 });b.cylinder(.09, .09, 1.2, [x, .7, z], CHROME_STEEL, { seg: 12 });
      b.at(x, 1.42, z, Math.atan2(-x, -4.2 - z), () => {
        b.box([.34, .32, .55], [0, 0, 0], { color: '#24272c', rough: .5 });b.cylinder(.11, .12, .3, [0, 0, .42], { color: '#111', rough: .4 }, { rx: Math.PI / 2, seg: 14 });
        b.box([.4, .34, .05], [0, 0, .6], { color: '#0d0f12', rough: .2 });b.box([.36, .3, .01], [0, 0, .63], { color: '#20262c', emissive: '#7aa0b8', glow: .3 }, { cast: false });
        for (const s of [-1, 1]) b.box([.03, .03, .6], [s * .3, -.12, -.45], CHROME_STEEL);
      });
      b.solid(x, z, 1, 1, 1.7, { id: 'camera' });
    }
    // The team's desks along the east wall.
    const screens = [new THREE.MeshBasicMaterial({ color: '#3c6a86' }), new THREE.MeshBasicMaterial({ color: '#4a5d7a' })];
    for (const [z, k] of [[-4.2, 0], [-2.2, 1], [.6, 0], [2.6, 1]] as const) desk(b, 8.2, z, -Math.PI / 2, { w: 1.5, top: { color: '#d9dcde', rough: .4 }, screen: screens[k], chairColor: '#2a2b2f', papers: k === 0 });
  });
  b.regions.push(
    { id: 'newsroom-floor', kind: 'court', bounds: [-2.5, -2.5, 2.5, 3.5], y: 0 },
    { id: 'newsroom-walk', kind: 'walkway', bounds: [-7, 4.4, 7, 5.4], y: 0 },
  );
}
const CHROME_STEEL: Look = { color: '#b8bcc0', rough: .25, metal: .9 };

/** A live feed on the video wall: a coloured field and its caption. */
function feed(text: string, ground: string) {
  if (typeof document === 'undefined') return new THREE.MeshBasicMaterial({ color: ground });
  const c = document.createElement('canvas');c.width = 384;c.height = 216;const g = c.getContext('2d')!;
  const grad = g.createLinearGradient?.(0, 0, 384, 216);if (grad) { grad.addColorStop(0, ground);grad.addColorStop(1, '#10151c'); }g.fillStyle = grad ?? ground;g.fillRect(0, 0, 384, 216);
  g.fillStyle = 'rgba(255,255,255,.12)';for (let i = 0; i < 5; i++) g.fillRect(24 + i * 70, 70 + (i % 2) * 20, 50, 60 - (i % 3) * 12);
  g.fillStyle = '#0d1116';g.fillRect(0, 164, 384, 52);g.fillStyle = '#e6eef2';g.font = '600 24px system-ui, sans-serif';g.fillText(text, 16, 198);
  const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
}
/** The weather map: an original coastline, fronts and temperatures. */
function weatherMap() {
  if (typeof document === 'undefined') return new THREE.MeshBasicMaterial({ color: '#2f6b55' });
  const c = document.createElement('canvas');c.width = 480;c.height = 270;const g = c.getContext('2d')!;
  g.fillStyle = '#1f4a6b';g.fillRect(0, 0, 480, 270);
  g.fillStyle = '#5f8a5a';g.beginPath();g.moveTo(60, 270);g.bezierCurveTo(90, 160, 180, 120, 230, 60);g.bezierCurveTo(300, 20, 400, 60, 480, 30);g.lineTo(480, 270);g.closePath();g.fill();
  g.strokeStyle = '#e8c46a';g.lineWidth = 4;g.beginPath();g.moveTo(120, 40);g.bezierCurveTo(200, 120, 260, 140, 340, 250);g.stroke();
  g.fillStyle = '#f6f2e8';g.font = '700 30px system-ui, sans-serif';for (const [x, y, t] of [[300, 150, '31°'], [390, 110, '28°'], [200, 210, '33°']] as const) g.fillText(t, x, y);
  g.font = '600 22px system-ui, sans-serif';g.fillText('WEATHER', 20, 34);
  const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
}

// ——— The recording studio ———

const PANEL_A: Look = { surface: 'linen', color: '#4f4a47', rough: 1 };
const PANEL_B: Look = { surface: 'linen', color: '#6b5d52', rough: 1 };

function recording(b: VenueBuilder) {
  const H = 3.4, WZ = -5;
  b.section('floor', 'static', () => {
    b.box([14.4, .05, 11.4], [0, -.025, .5], { surface: 'oak', color: '#8f7a64', rough: .5 }, { cast: false });
    rug(b, 0, -2.6, 4.2, 3, 'carpet-sand');
  });
  // The window wall into the live room: panels below and above a wide double pane.
  wallRun(b, 'wall-back', [14.4, 1, .3], [0, .5, WZ - .15], { color: '#2b2826', rough: .8 }, () => {
    b.box([14.4, .9, .3], [0, H - .45, WZ - .15], { color: '#2b2826', rough: .8 });
    for (const x of [-5.6, 5.6]) b.box([3.2, H - 1.9, .3], [x, 1 + (H - 1.9) / 2, WZ - .15], { color: '#2b2826', rough: .8 });
    b.box([8, H - 1.9, .03], [0, 1 + (H - 1.9) / 2, WZ - .05], { ...GLASS, opacity: .07 }, { cast: false });
    for (const y of [1, H - .9]) b.box([8.1, .06, .34], [0, y, WZ - .15], FRAME);
    for (let k = -3; k <= 3; k++) if (k) b.box([.5, .8, .06], [k * 1.9, H - .45, WZ + .03], k % 2 ? PANEL_A : PANEL_B);
  });
  for (const s of [-1, 1]) wallRun(b, s < 0 ? 'wall-west' : 'wall-east', [.2, H, 11.4], [s * 7.1, H / 2, .5], { color: '#2b2826', rough: .8 }, () => {
    for (let z = -4; z <= 4.5; z += 1.3) b.box([.08, 1.8, 1.1], [s * 6.96, 1.7, z], Math.round(z * 10) % 2 ? PANEL_A : PANEL_B);
  });
  b.section('ceiling', 'ceiling', () => {
    air(b.box([14.4, .2, 11.4], [0, H + .1, .5], { color: '#1e1c1b', rough: .9 }, { cast: false }));
    for (const x of [-3, 0, 3]) for (const z of [-3, 1]) air(b.box([2.2, .1, 1.6], [x, H - .25, z], PANEL_A, { cast: false }));
    for (const [x, z] of [[-1.5, -1], [1.5, -1], [0, 3]] as const) air(b.cylinder(.08, .08, .02, [x, H - .01, z], { color: '#fff2dc', emissive: '#ffd9a8', glow: 1 }, { seg: 12, cast: false }));
    air(b.box([7.6, .02, .04], [0, H - .03, WZ + .4], { color: '#ffd9a8', emissive: '#ffb86e', glow: .9 }, { cast: false }));
  });
  b.section('control', 'static', () => {
    // The mixing console, sloped towards the producer, faders in rows.
    b.box([3.6, .78, .9], [0, .39, -3.65], { color: '#1e1f22', rough: .5 });
    b.box([3.4, .06, .9], [0, .82, -3.6], { color: '#2b2e33', rough: .4, metal: .3 }, { rx: -.18 });
    for (let i = 0; i < 24; i++) { const x = -1.55 + i * .135;b.box([.02, .015, .3], [x, .86, -3.42], { color: '#0c0d0e' }, { rx: -.18, cast: false });b.box([.05, .025, .03], [x, .88, -3.4 + ((i * 7) % 5) * .05], { color: '#d9dcde', rough: .3 }, { rx: -.18, cast: false });for (let r = 0; r < 4; r++) b.cylinder(.015, .015, .02, [x, .9 + r * .028, -3.72 - r * .06], { color: r === 0 ? '#e8c46a' : '#9aa0a4', rough: .4 }, { seg: 6, cast: false }); }
    b.solid(0, -3.65, 3.6, .9, .9, { id: 'console' });
    b.box([1.4, .8, .04], [0, 1.45, -4.05], { color: '#0d0f12', rough: .3 });b.panel(1.34, .74, [0, 1.45, -4.02], tracks());
    b.box([.05, .45, .05], [0, 1.05, -4.08], FRAME);
    // Speakers on stands either side of the console.
    for (const x of [-2.4, 2.4]) {
      b.cylinder(.03, .03, 1.1, [x, .55, -3.9], FRAME, { seg: 8 });b.box([.4, .03, .4], [x, .015, -3.9], FRAME);
      b.at(x, 1.35, -3.9, Math.atan2(-x, 1.3), () => { b.box([.32, .5, .3], [0, 0, 0], { color: '#1a1b1e', rough: .5 });b.cylinder(.11, .11, .02, [0, -.08, .155], { color: '#3a3c40', rough: .6 }, { rx: Math.PI / 2, seg: 16, cast: false });b.cylinder(.035, .035, .02, [0, .14, .155], { color: '#3a3c40' }, { rx: Math.PI / 2, seg: 10, cast: false }); });
      b.solid(x, -3.9, .4, .4, 1.6, { id: 'speaker' });
    }
    officeChair(b, 0, -2.7, Math.PI, '#2a2b2f');
    // The keyboard on its stand with a stool, the guitar, the gear rack.
    b.box([1.3, .1, .35], [-5.2, .85, -1.6], { color: '#1a1b1e', rough: .4 });b.box([1.2, .02, .14], [-5.2, .91, -1.52], { color: '#f2f0ea', rough: .3 });
    for (const dx of [-.5, .5]) b.box([.04, .8, .3], [-5.2 + dx, .4, -1.6], FRAME, { rz: dx > 0 ? .25 : -.25 });
    b.solid(-5.2, -1.6, 1.3, .4, .95, { id: 'keyboard' });
    b.cylinder(.18, .18, .05, [-5.2, .62, -.95], { color: '#2b2e33' }, { seg: 14 });b.cylinder(.025, .025, .6, [-5.2, .3, -.95], FRAME, { seg: 8 });b.seat(-5.2, .65, -.95, Math.PI);b.solid(-5.2, -.95, .4, .4, .65, { id: 'stool' });
    b.at(5.6, 0, -1.2, -.4, () => {
      b.lathe([[0, 0], [.18, 0], [.2, .1], [.12, .22], [.17, .36], [.12, .46], [0, .48]], [0, .2, 0], { color: '#a8794e', rough: .35 }, 20);
      b.box([.05, .55, .03], [0, .95, 0], { color: '#2a2420' });b.box([.07, .14, .03], [0, 1.28, 0], { color: '#2a2420' });
      b.box([.3, .02, .2], [0, .02, .05], FRAME);b.box([.03, .5, .03], [0, .25, -.1], FRAME, { rx: .2 });
    });
    b.solid(5.6, -1.2, .5, .4, 1.3, { id: 'guitar' });
    b.box([.6, 1.5, .6], [6.3, .75, -3.8], { color: '#1a1b1e', rough: .5 });for (let k = 0; k < 6; k++) b.box([.5, .16, .02], [6.3, .3 + k * .2, -3.49], { color: k % 2 ? '#2b2e33' : '#3a3c40', rough: .4, metal: .4 });
    for (let k = 0; k < 6; k++) b.sphere(.012, [6.1 + (k % 3) * .06, .3 + k * .2, -3.47], { color: '#9fd3b4', emissive: '#6fd39a', glow: 1 }, { seg: 6, cast: false });
    b.solid(6.3, -3.8, .6, .6, 1.5, { id: 'rack' });
    // The sofa against the back wall.
    sofa(b, 0, 5, Math.PI, { seats: 3, color: '#3f3a37', surface: 'leather', legs: FRAME });
    plant(b, -6.2, 5.2, 1.6);plant(b, 6.2, 5.2, 1.4);
  });
  // The live room beyond the glass.
  b.section('live-room', 'static', () => {
    b.box([14, .05, 6], [0, -.025, WZ - 3.3], { surface: 'oak', color: '#a08a70', rough: .5 }, { cast: false });
    b.box([14, H, .2], [0, H / 2, WZ - 6.3], { color: '#3a3532', rough: .8 });for (let x = -6; x <= 6; x += 1.2) b.box([1, 2, .1], [x, 1.6, WZ - 6.15], Math.round(x * 10) % 2 ? PANEL_A : PANEL_B);
    b.box([14, .2, 6.4], [0, H + .1, WZ - 3.3], { color: '#1e1c1b', rough: .9 }, { cast: false });
    for (const x of [-2, 2]) { const l = b.cylinder(.12, .12, .02, [x, H - .01, WZ - 3], { color: '#fff2dc', emissive: '#ffd9a8', glow: 1.2 }, { seg: 12, cast: false });l.userData.ceiling = true; }
    rug(b, 1.8, WZ - 3.6, 3, 2.6, 'carpet-sand');
    // The drum kit.
    const shell: Look = { color: '#2f3a4a', rough: .3, metal: .2 }, head: Look = { color: '#f0ede6', rough: .6 }, cymbal: Look = { color: '#c9a45c', rough: .25, metal: .9 };
    const dx = 1.8, dz = WZ - 3.8;
    b.cylinder(.28, .28, .4, [dx, .3, dz - .2], shell, { rx: Math.PI / 2, seg: 20 });b.cylinder(.27, .27, .01, [dx, .3, dz], head, { rx: Math.PI / 2, seg: 20, cast: false });
    b.cylinder(.18, .18, .15, [dx - .55, .62, dz + .1], shell, { seg: 18 });b.cylinder(.17, .17, .01, [dx - .55, .7, dz + .1], head, { seg: 18, cast: false });
    for (const ox of [-.18, .18]) { b.cylinder(.13, .13, .14, [dx + ox, .8, dz - .1], shell, { seg: 16 });b.cylinder(.12, .12, .01, [dx + ox, .875, dz - .1], head, { seg: 16, cast: false }); }
    b.cylinder(.2, .2, .3, [dx + .6, .45, dz + .1], shell, { seg: 18 });
    for (const [ox, oz, y, r] of [[-.75, -.1, 1.05, .2], [.7, -.35, 1.25, .25], [-.3, -.45, 1.3, .22]] as const) { b.cylinder(r, r * .9, .01, [dx + ox, y, dz + oz], cymbal, { seg: 20 });b.cylinder(.01, .01, y, [dx + ox, y / 2, dz + oz], FRAME, { seg: 6 }); }
    b.cylinder(.16, .16, .05, [dx, .5, dz + .75], { color: '#2b2e33' }, { seg: 14 });b.cylinder(.025, .025, .48, [dx, .24, dz + .75], FRAME, { seg: 8 });
    // Microphones, an amplifier, a vocal screen.
    for (const [x, z] of [[-1.6, WZ - 2.6], [-3.2, WZ - 4]] as const) { b.box([.3, .02, .3], [x, .01, z], FRAME);b.cylinder(.012, .012, 1.5, [x, .75, z], FRAME, { seg: 6 });b.cylinder(.03, .025, .18, [x, 1.55, z + .05], { color: '#8a8f94', metal: .8, rough: .3 }, { rx: .4, seg: 10 });b.cylinder(.09, .09, .01, [x, 1.56, z + .16], { color: '#111', opacity: .5 }, { rx: Math.PI / 2, seg: 14, cast: false }); }
    b.box([.8, .6, .4], [-4.6, .3, WZ - 5.5], { color: '#1a1b1e', rough: .6 });b.box([.7, .4, .01], [-4.6, .32, WZ - 5.29], { color: '#3a3532', rough: 1 });
    b.box([1.4, 1.6, .08], [-1.6, .8, WZ - 3.4], PANEL_A);
  });
  b.regions.push(
    { id: 'control-floor', kind: 'court', bounds: [-2.5, -1.5, 2.5, 3.5], y: 0 },
  );
}

/** The recording software on the console screen: coloured tracks of waveforms on a timeline. */
function tracks() {
  if (typeof document === 'undefined') return new THREE.MeshBasicMaterial({ color: '#14202a' });
  const c = document.createElement('canvas');c.width = 512;c.height = 282;const g = c.getContext('2d')!;
  g.fillStyle = '#15181c';g.fillRect(0, 0, 512, 282);g.fillStyle = '#22262c';g.fillRect(0, 0, 70, 282);
  const colours = ['#5f8fb0', '#8fb07a', '#e8c46a', '#b08fc0', '#6fb0a8', '#c0a080'];
  colours.forEach((col, i) => {
    const y = 14 + i * 44;g.fillStyle = '#2b3036';g.fillRect(4, y, 60, 36);
    for (let x = 80; x < 500; x += 3) { const a = Math.abs(Math.sin(x * .07 + i * 2) * Math.sin(x * .013 + i)) * 16 + 2;g.fillStyle = col;g.fillRect(x, y + 18 - a, 2, a * 2); }
  });
  g.fillStyle = '#f2f0ea';g.fillRect(300, 0, 2, 282);
  const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
}

// ——— The co-working lounge ———

function coworking(b: VenueBuilder) {
  const H = 3.8;
  b.section('floor', 'static', () => {
    b.box([18.4, .05, 14.4], [0, -.025, 0], { surface: 'oak', color: '#c4c2bc', rough: .55 }, { cast: false });
    rug(b, -6, 3.4, 4, 3, 'carpet-sand');
  });
  glassWall(b, -7, -9, 9, H);
  wallRun(b, 'wall-west', [.2, H, 14.4], [-9.1, H / 2, 0], { surface: 'brick', color: '#d8d0ca', rough: .95 }, () => {
    bookshelf(b, -8.78, -1.6, Math.PI / 2, 3.6, 2.6);
  });
  wallRun(b, 'wall-east', [.2, H, 14.4], [9.1, H / 2, 0], PAINT, () => {
    // The coffee counter.
    b.box([.65, .92, 3], [8.65, .46, -1.6], OAKY);b.box([.7, .04, 3.05], [8.64, .94, -1.6], { surface: 'marble', rough: .25 });
    b.box([.4, .45, .4], [8.7, 1.18, -2.5], { color: '#2b2e33', rough: .4, metal: .4 });
    for (let k = 0; k < 4; k++) b.cylinder(.045, .04, .1, [8.6, 1.01, -1.6 + k * .2], { color: '#f4f1ea', rough: .4 }, { seg: 10, cast: false });
    b.panel(1.8, .32, [8.98, 2.2, -1.6], sign('COFFEE  ·  TEA', '#6b4a32'), -Math.PI / 2);
    b.solid(8.65, -1.6, .7, 3, 1, { id: 'counter' });
    // The phone booth: a glazed box with a stool and a shelf.
    b.at(8, 0, 3.6, -Math.PI / 2, () => {
      b.box([1.2, .05, 1.1], [0, .025, 0], { color: '#3a3d42', rough: .6 });b.box([1.2, .1, 1.1], [0, 2.25, 0], { color: '#3a3d42', rough: .6 });
      for (const s2 of [-1, 1]) b.box([.05, 2.2, 1.1], [s2 * .6, 1.15, 0], { color: '#5c6b68', rough: .8 });
      b.box([1.2, 2.2, .05], [0, 1.15, -.55], { color: '#5c6b68', rough: .8 });
      b.box([1.1, 2.1, .03], [0, 1.12, .55], { ...GLASS, opacity: .15 }, { cast: false });b.box([.04, .3, .04], [.4, 1.1, .58], FRAME);
      b.box([.8, .03, .3], [0, 1.05, -.38], OAKY);b.cylinder(.15, .15, .04, [0, .6, -.05], { color: '#2b2e33' }, { seg: 14 });b.cylinder(.025, .025, .58, [0, .3, -.05], FRAME, { seg: 8 });
      b.sphere(.06, [0, 2.1, 0], { color: '#fff4e0', emissive: '#ffd9a8', glow: 1 }, { seg: 8, cast: false });
    });
    b.solid(8, 3.6, 1.1, 1.2, 2.3, { id: 'booth', kind: 'wall' });
  });
  b.section('ceiling', 'ceiling', () => {
    air(b.box([18.4, .2, 14.4], [0, H + .1, 0], { color: '#2f3134', rough: .9 }, { cast: false }));
    for (const x of [-6, -4.6, -3.2]) {
      air(b.box([.01, 1.4, .01], [x, H - .7, -3.6], FRAME, { cast: false }));
      air(b.lathe([[0, 0], [.22, 0], [.2, .04], [.07, .2], [0, .22]], [x, H - 1.62, -3.6], { color: '#2b2e33', rough: .5, metal: .4, side: 'double' }, 20, { cast: false }));
      air(b.sphere(.06, [x, H - 1.6, -3.6], { color: '#fff4e0', emissive: '#ffd9a8', glow: 1.4 }, { seg: 10, cast: false }));
    }
  });
  // Planters hung from the ceiling (overhead, so walkers pass under them).
  const hanging = b.section('hanging', 'static', () => {
    for (const x of [-7.5, -1.5, 1.5, 4.5]) { b.box([.01, 1.1, .01], [x, H - .55, 1.4], FRAME, { cast: false });plant(b, x, 1.4, .9, { color: '#e8e2d6', rough: .4 }, H - 1.55); }
  });
  hanging.traverse((o) => { o.userData.ceiling = true; });
  b.section('furniture', 'static', () => {
    // The shared table with stools and laptops.
    b.box([4.4, .06, 1.1], [-4.6, .98, -3.6], OAKY, { round: .01 });
    for (const dx of [-2, 2]) b.box([.06, .95, .9], [-4.6 + dx, .48, -3.6], FRAME);
    for (const x of [-6.1, -4.6, -3.1]) for (const s2 of [-1, 1]) {
      const z = -3.6 + s2 * .78;
      b.cylinder(.19, .19, .05, [x, .72, z], { color: '#2f4a5c', rough: .6 }, { seg: 14 });b.cylinder(.025, .025, .7, [x, .36, z], FRAME, { seg: 8 });b.cylinder(.2, .22, .02, [x, .01, z], FRAME, { seg: 14 });
      b.seat(x, .75, z, s2 > 0 ? Math.PI : 0);b.solid(x, z, .4, .4, .75, { id: 'stool' });
      if ((x + s2) % 2) { b.box([.34, .015, .24], [x, 1.02, -3.6 + s2 * .22], { color: '#c4c8ca', metal: .7, rough: .3 });b.box([.34, .22, .015], [x, 1.13, -3.6 + s2 * .1], { color: '#c4c8ca', metal: .7, rough: .3 }, { rx: s2 * .25 }); }
    }
    b.solid(-4.6, -3.6, 4.4, 1.1, 1, { id: 'table' });
    // Hot desks to the east.
    const screens = [new THREE.MeshBasicMaterial({ color: '#4f7286' }), new THREE.MeshBasicMaterial({ color: '#7a6a58' })];
    desk(b, 4.2, -4.6, 0, { w: 1.5, top: OAKY, screen: screens[0], chairColor: '#5c6b68' });desk(b, 6.2, -4.6, 0, { w: 1.5, top: OAKY, screen: screens[1], chairColor: '#8a7560', papers: false });
    // The lounge on the rug.
    sofa(b, -6, 4.8, Math.PI, { seats: 3, color: '#8c7a62', surface: 'linen' });
    armchair(b, -8, 3.2, Math.PI / 2, { color: '#5c6b68', surface: 'linen' });armchair(b, -4, 3.2, -Math.PI / 2, { color: '#5c6b68', surface: 'linen' });
    coffeeTable(b, -6, 3.3, 0, 1.3, .7, OAKY);
    for (const [x, z, h] of [[-8.4, -6.3, 2], [-1.4, -6.3, 1.5], [2.6, -6.3, 1.7], [8.4, -6.3, 1.8], [8.4, 6.2, 1.5]] as const) plant(b, x, z, h);
  });
  city(b, false, true);
  b.regions.push(
    { id: 'cowork-floor', kind: 'court', bounds: [-2.5, -1.5, 2.5, 4], y: 0 },
    { id: 'cowork-walk', kind: 'walkway', bounds: [-3, 5.4, 6.5, 6.4], y: 0 },
  );
}
