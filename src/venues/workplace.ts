/**
 * Workplaces built in code for Studio: the executive `office`, the `open-office` and the `boardroom`.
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
 * Walls and ceilings are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { GLASS } from './architecture';
import { armchair, BRASS, bookshelf, chair, coffeeTable, desk, floorLamp, officeChair, painting, plant, rug, sofa, vase } from './furniture';
import { sign } from './harbour';

type WorkplaceId = 'office' | 'open-office' | 'boardroom';

const BOUNDS: Record<WorkplaceId, { minX: number; maxX: number; minZ: number; maxZ: number }> = {
  office: { minX: -6.7, maxX: 6.7, minZ: -5.7, maxZ: 6 }, 'open-office': { minX: -9.7, maxX: 9.7, minZ: -6.7, maxZ: 7 },
  boardroom: { minX: -6.7, maxX: 6.7, minZ: -5.7, maxZ: 6 },
};

export function buildWorkplace(id: WorkplaceId, opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder(id);
  ({ office, 'open-office': openOffice, boardroom })[id](b);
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
function city(b: VenueBuilder, night = false) {
  const street = -120;
  b.section('city', 'static', () => {
    b.box([1600, .1, 1000], [0, street, -500], { color: night ? '#1c1e22' : '#7d8084', rough: .95 }, { cast: false });
    if (!night) b.box([1600, 400, .1], [0, street + 200, -560], { color: '#cfdbe4', emissive: '#cfdbe4', glow: .5 }, { cast: false });
    const bodies = night ? ['#1f242c', '#262a31', '#1b1f26', '#2b2f36', '#222831'] : ['#7f93a3', '#b4aea3', '#6f7f8c', '#a3a59f', '#8ea2b0'];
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
