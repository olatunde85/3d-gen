/**
 * The fine-dining room: an elegant restaurant in the evening, built in code for Studio's `fine-dining` set.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside walls x -7.5…7.5, z -6…6, 3.8 m to the ceiling):
 * - Back (z -6): the wine wall, a glass-fronted cellar of lit racks; the kitchen door and a service sideboard to the east.
 * - West (x -7.5): tall windows with drapes onto the city at night; a green velvet banquette beneath them with
 *   tables for two at z -3.6, -1.2, 1.2 (a chair across each).
 * - The floor: two round tables for four at (-2.6, -3) and (1.2, -3), two tables for two at (-3.3, .6) and (1.9, .6);
 *   the open floor in front (z 2…5) leads from the door to the tables.
 * - East (x 7.5): the double doors (z 4), the maître d's stand, a grand piano in the back corner, paintings.
 * - Overhead: a coffered ceiling, two crystal chandeliers, sconces on the walls and candles on every table.
 * Walls and the ceiling are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { BRASS, GLASS } from './architecture';
import { chair, chandelier, grandPiano, painting, plant, sconce } from './furniture';
import { sign } from './harbour';

const ROOM = { minX: -7.5, maxX: 7.5, minZ: -6, maxZ: 6 }, H = 3.8;

const PARQUET: Look = { surface: 'parquet', color: '#b89a7c', rough: .35 };
const WALNUT: Look = { surface: 'walnut', color: '#8a6a52', rough: .4 };
const PLASTER: Look = { surface: 'plaster', color: '#d8ccb8', rough: .85 };
const MOULD: Look = { color: '#e6dcc9', rough: .6 };
const LINEN: Look = { surface: 'linen', color: '#f4f1ea', rough: .8 };
const VELVET: Look = { surface: 'velvet', color: '#3d5a4c', rough: .85 };
const DRAPE: Look = { surface: 'velvet', color: '#6b5a48', rough: .9 };
const DARK: Look = { color: '#1d1b19', rough: .5 };
const PORCELAIN: Look = { color: '#f8f6f1', rough: .2 };
const CRYSTAL: Look = { color: '#e4eef0', rough: .04, opacity: .4, clear: true };
const CANDLE: Look = { color: '#fff2da', emissive: '#ffcf86', glow: 1.4 };
const CHAIR = '#b8a68a';

export function buildFineDining(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('fine-dining');
  floor(b);
  walls(b);
  ceiling(b);
  wineWall(b);
  banquette(b);
  tables(b);
  eastSide(b);
  outside(b);
  b.regions.push({ id: 'dining-floor', kind: 'court', bounds: [-4.6, 2, 5.6, 5.2], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

function floor(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM;
  b.box([maxX - minX, .1, maxZ - minZ], [0, -.05, 0], PARQUET, { cast: false });
  // A pale rug under the tables.
  b.box([8.6, .012, 7.4], [-.7, .006, -1.2], { surface: 'carpet-sand', color: '#d9ccb6', rough: .95 }, { cast: false });
}

/** Panelled walls: walnut wainscot to 1.1 m with a rail, warm plaster above with moulded panels and a cornice. */
function panelled(b: VenueBuilder, len: number, at: (u: number, y: number, inset: number) => number[], alongX: boolean, skip: (u: number) => boolean = () => false) {
  const size = (w: number, h: number, d: number) => alongX ? [w, h, d] : [d, h, w];
  b.box(size(len, 1.1, .06), at(0, .55, .03), WALNUT);
  b.box(size(len, .06, .1), at(0, 1.12, .05), WALNUT);
  b.box(size(len, .25, .12), at(0, H - .125, .06), MOULD);
  for (let u = -len / 2 + .9; u < len / 2 - .5; u += 1.8) {
    if (skip(u)) continue;
    for (const y of [1.45, H - .55]) b.box(size(1.2, .04, .03), at(u, y, .02), MOULD, { cast: false });
    for (const s of [-.6, .6]) b.box(size(.04, H - 2.0, .03), at(u + s, (1.45 + H - .55) / 2, .02), MOULD, { cast: false });
  }
}

function walls(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM, w = maxX - minX, d = maxZ - minZ;
  b.section('wall-back', 'wall', () => {
    const z = minZ - .1;
    b.box([w + .4, H, .2], [0, H / 2, z], PLASTER);
    panelled(b, w, (u, y, i) => [u, y, minZ + i], true, (u) => u > -5 && u < 2.6);
    for (const sx of [-6, 3]) sconce(b, sx, 2.2, minZ + .03, 0);
    b.solid(0, z, w + .4, .2, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-west', 'wall', () => {
    const x = minX - .1;
    // Four tall windows between plaster piers.
    for (const [z, len] of [[-5.25, 1.5], [-2.4, .9], [0, .9], [2.4, .9], [5.25, 1.5]] as const) b.box([.2, H, len], [x, H / 2, z], PLASTER);
    for (const [z0, z1] of [[-4.5, -2.85], [-1.95, -.45], [.45, 1.95], [2.85, 4.5]] as const) {
      const zc = (z0 + z1) / 2, len = z1 - z0;
      b.box([.2, .9, len], [x, .45, zc], PLASTER);b.box([.2, .4, len], [x, H - .2, zc], PLASTER);
      b.box([.02, H - 1.3, len], [x, .9 + (H - 1.3) / 2, zc], GLASS, { cast: false });
      for (const s of [-1, 1]) b.box([.12, H - 1.3, .06], [x + .02, .9 + (H - 1.3) / 2, zc + s * len / 2], WALNUT);
      b.box([.12, .06, len], [x + .02, 2.2, zc], WALNUT);b.box([.3, .06, len + .1], [x + .12, .92, zc], MOULD);
      // Drapes gathered either side.
      for (const s of [-1, 1]) b.box([.12, H - .5, .34], [x + .2, (H - .5) / 2 + .1, zc + s * (len / 2 + .05)], DRAPE, { round: .05 });
    }
    b.box([.14, .1, d], [x + .22, H - .35, 0], BRASS);
    b.box([.06, 1.1, d], [x + .13, .55, 0], WALNUT);
    b.solid(x, 0, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-east', 'wall', () => {
    const x = maxX + .1;
    b.box([.2, H, 8.8], [x, H / 2, minZ + 4.4], PLASTER);b.box([.2, H, 1.2], [x, H / 2, maxZ - .6], PLASTER);b.box([.2, H - 2.6, 2], [x, 2.6 + (H - 2.6) / 2, 3.8], PLASTER);
    panelled(b, 8.8, (u, y, i) => [maxX - i, y, minZ + 4.4 + u], false);
    painting(b, maxX - .04, 2.2, -.4, -Math.PI / 2, 1.6, 1.1, 41);painting(b, maxX - .04, 2.2, -5, -Math.PI / 2, .9, 1.1, 43);
    for (const sz of [-3.8, .9]) sconce(b, maxX - .03, 2.2, sz, -Math.PI / 2);
    // The double doors: panelled walnut with brass pulls, in a moulded frame.
    for (const s of [-1, 1]) {
      b.box([.06, 2.5, .94], [x - .1, 1.25, 3.8 + s * .48], WALNUT);
      b.box([.03, .9, .6], [x - .14, 1.75, 3.8 + s * .48], { ...WALNUT, rough: .3 }, { cast: false });b.box([.03, .7, .6], [x - .14, .65, 3.8 + s * .48], { ...WALNUT, rough: .3 }, { cast: false });
      b.box([.05, .5, .03], [x - .17, 1.2, 3.8 + s * .1], BRASS);
      b.box([.16, 2.7, .1], [x - .12, 1.35, 3.8 + s * 1.05], MOULD);
    }
    b.box([.16, .14, 2.2], [x - .12, 2.68, 3.8], MOULD);
    b.solid(x, minZ + 4.4, .2, 8.8, H, { id: 'wall', kind: 'wall' });b.solid(x, maxZ - .6, .2, 1.2, H, { id: 'wall', kind: 'wall' });b.solid(x, 3.8, .2, 2, H, { id: 'door', kind: 'wall' });
  });
  b.section('wall-front', 'wall', () => {
    const z = maxZ + .1;
    b.box([w + .4, H, .2], [0, H / 2, z], PLASTER);
    panelled(b, w, (u, y, i) => [u, y, maxZ - i], true);
    painting(b, -1.2, 2.25, maxZ - .04, Math.PI, 1.8, 1.1, 47);
    for (const sx of [-4, 2]) sconce(b, sx, 2.2, maxZ - .03, Math.PI);
    b.solid(0, z, w + .4, .2, H, { id: 'wall', kind: 'wall' });
  });
}

/** A coffered plaster ceiling with two chandeliers and a cornice. */
function ceiling(b: VenueBuilder) {
  b.section('ceiling', 'ceiling', () => {
    const air = (m: THREE.Object3D) => { m.userData.ceiling = true;return m; };
    air(b.box([15.2, .12, 12.2], [0, H + .06, 0], { surface: 'plaster', color: '#efe7d8', rough: .9 }, { cast: false }));
    for (let x = -7.5 + 2.5; x < 7.4; x += 2.5) air(b.box([.22, .2, 12], [x, H - .1, 0], MOULD, { cast: false }));
    for (let z = -6 + 2.4; z < 5.9; z += 2.4) air(b.box([15, .2, .22], [0, H - .1, z], MOULD, { cast: false }));
  });
  b.section('chandeliers', 'static', () => {
    chandelier(b, -2.6, H, -3, .85);chandelier(b, 1.2, H, -3, .85);
    b.group.children[b.group.children.length - 1].traverse((o) => { if ((o as THREE.Mesh).isMesh) o.userData.ceiling = true; });
  });
}

/** The wine wall: a dark-framed, glass-fronted cellar with lit racks of bottles, the sommelier's ladder. */
function wineWall(b: VenueBuilder) {
  b.section('wine-wall', 'static', () => {
    const z = ROOM.minZ, x0 = -5, x1 = 2.6, top = 3.2;
    const bays = 4, bw = (x1 - x0) / bays;
    // The cabinet: a back, a top, a plinth and end frames; the racks sit inside behind glass.
    b.box([x1 - x0 + .2, top + .2, .04], [(x0 + x1) / 2, (top + .2) / 2, z + .02], DARK);
    b.box([x1 - x0 + .2, .25, .55], [(x0 + x1) / 2, top + .075, z + .27], DARK);b.box([x1 - x0 + .2, .15, .55], [(x0 + x1) / 2, .075, z + .27], DARK);
    for (const ex of [x0 - .05, x1 + .05]) b.box([.1, top + .2, .55], [ex, (top + .2) / 2, z + .27], DARK);
    b.box([x1 - x0, top - .2, .02], [(x0 + x1) / 2, top / 2 + .05, z + .05], { color: '#f3dcb4', emissive: '#e8c48a', glow: .45 }, { cast: false });
    const bottleEnd = new THREE.CylinderGeometry(.038, .038, .3, 8);bottleEnd.rotateX(Math.PI / 2);
    const glassColours = ['#2e3b2a', '#3a2a24', '#28332e', '#4a3a26'];
    const ends: THREE.BufferGeometry[][] = glassColours.map(() => []);
    for (let k = 0; k < bays; k++) {
      const cx = x0 + bw * (k + .5);
      for (let r = 0; r < 12; r++) {
        const y = .35 + r * .235;
        b.box([bw - .12, .02, .36], [cx, y - .06, z + .22], WALNUT, { cast: false });
        for (let i = 0; i < 9; i++) {
          const px = cx - bw / 2 + .16 + i * (bw - .32) / 8;
          const g = bottleEnd.clone();g.translate(px, y + .02, z + .24);ends[(k * 7 + r * 3 + i * 5) % glassColours.length].push(g);
        }
      }
      if (k > 0) b.box([.06, top - .2, .46], [x0 + bw * k, top / 2 + .05, z + .25], DARK);
    }
    ends.forEach((list, i) => { if (list.length) { const merged = mergeAll(list);b.mesh(merged, { color: glassColours[i], rough: .15, metal: .2, clear: true }, { cast: false }); } });
    // The glass doors in brass frames.
    b.box([x1 - x0, top - .2, .02], [(x0 + x1) / 2, top / 2 + .05, z + .5], { ...GLASS, opacity: .18 }, { cast: false });
    for (let k = 0; k <= bays; k++) b.box([.04, top - .2, .04], [x0 + bw * k, top / 2 + .05, z + .52], BRASS, { cast: false });
    b.box([x1 - x0 + .2, .05, .05], [(x0 + x1) / 2, top - .05, z + .52], BRASS, { cast: false });
    b.box([x1 - x0 + .2, .05, .05], [(x0 + x1) / 2, .15, z + .52], BRASS, { cast: false });
    b.solid((x0 + x1) / 2, z + .27, x1 - x0 + .2, .56, top + .2, { id: 'wine-wall', kind: 'wall' });
    // The kitchen door and the service sideboard.
    b.box([1.1, 2.3, .06], [4.1, 1.15, z + .03], WALNUT);b.cylinder(.16, .16, .07, [4.1, 1.6, z + .04], { color: '#f4ead2', emissive: '#fff0d0', glow: .5 }, { rx: Math.PI / 2, seg: 18 });
    b.box([1.3, 2.45, .1], [4.1, 1.22, z + .02], MOULD);
    b.box([1.8, .9, .5], [6.2, .45, z + .25], WALNUT);b.box([1.9, .04, .56], [6.2, .92, z + .27], { surface: 'marble', rough: .15 });
    for (let i = 0; i < 4; i++) b.cylinder(.13, .12, .015, [5.6 + i * .06, .95 + i * .017, z + .25], PORCELAIN, { seg: 20 });
    for (let i = 0; i < 5; i++) glassStem(b, 6.4 + i * .14, .94, z + .2);
    b.solid(6.2, z + .25, 1.9, .56, .95, { id: 'sideboard' });
    b.panel(1.4, .28, [4.1, 2.75, z + .02], sign('KITCHEN', '#3b2f26'));
  });
}

function mergeAll(list: THREE.BufferGeometry[]) {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  let off = 0;
  for (const g of list) {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), ix = g.getIndex();
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i));nor.push(n.getX(i), n.getY(i), n.getZ(i)); }
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + off);
    off += p.count;
  }
  const out = new THREE.BufferGeometry();out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));out.setIndex(idx);
  return out;
}

function glassStem(b: VenueBuilder, x: number, y: number, z: number) {
  b.lathe([[0, 0], [.035, 0], [.006, .01], [.005, .09], [.03, .1], [.038, .17], [.0, .17]], [x, y, z], CRYSTAL, 10, { cast: false });
}

/** A place setting at (x, z); yaw points from the table centre toward the diner. */
function setting(b: VenueBuilder, x: number, y: number, z: number, yaw: number) {
  b.at(x, y, z, yaw, () => {
    b.cylinder(.14, .13, .015, [0, .008, 0], PORCELAIN, { seg: 24, cast: false });
    b.cylinder(.09, .08, .012, [0, .022, 0], PORCELAIN, { seg: 20, cast: false });
    b.box([.12, .02, .05], [0, .04, 0], LINEN, { cast: false, ry: .3 });
    for (const s of [-1, 1]) b.box([.016, .006, .2], [s * .2, .004, 0], { color: '#d8d6d0', rough: .15, metal: 1 }, { cast: false });
  });
  // The wine glass sits to the diner's right, toward the table centre.
  const r = .2, a = yaw;
  glassStem(b, x - Math.cos(a) * r - Math.sin(a) * .12, y, z + Math.sin(a) * r - Math.cos(a) * .12);
}

/** A table clothed to the floor with candles and a low arrangement; chairs at the given angles (0 = the chair on +Z). */
function roundTable(b: VenueBuilder, x: number, z: number, r: number, angles: number[]) {
  b.cylinder(r, r + .04, .74, [x, .37, z], LINEN, { seg: 32 });
  b.cylinder(r + .02, r + .02, .03, [x, .755, z], LINEN, { seg: 32 });
  b.solid(x, z, r * 2 + .1, r * 2 + .1, .78, { id: 'table' });
  for (const a of angles) {
    const cx = x + Math.sin(a) * (r + .45), cz = z + Math.cos(a) * (r + .45);
    chair(b, cx, cz, a + Math.PI, CHAIR);
    setting(b, x + Math.sin(a) * (r - .2), .77, z + Math.cos(a) * (r - .2), a);
  }
  b.cylinder(.06, .07, .02, [x, .78, z], BRASS, { seg: 12, cast: false });b.cylinder(.03, .03, .09, [x, .835, z], CANDLE, { seg: 10, cast: false });
  b.sphere(.06, [x, .89, z], { color: '#fff7e6', emissive: '#ffd28a', glow: .6, opacity: .35, clear: true }, { seg: 8, cast: false });
  for (let i = 0; i < 5; i++) b.sphere(.035, [x + Math.cos(i * 1.26) * .12, .8, z + Math.sin(i * 1.26) * .12], { color: ['#efe6d6', '#d9b6a8', '#f2ecdf', '#c8a99c', '#e8dcc6'][i], rough: .6 }, { seg: 8, cast: false });
}

/** The banquette along the west windows: a long green velvet bench with tables for two, a chair across each. */
function banquette(b: VenueBuilder) {
  b.section('banquette', 'static', () => {
    const x = ROOM.minX + .35, z0 = -4.6, z1 = 4.4, len = z1 - z0, zc = (z0 + z1) / 2;
    b.box([.6, .42, len], [x, .21, zc], WALNUT);
    b.box([.6, .12, len], [x + .02, .48, zc], VELVET, { round: .04 });
    for (let z = z0 + .3; z < z1; z += .6) b.box([.16, .62, .56], [x - .22, .88, z], VELVET, { round: .06, rz: -.12 });
    b.box([.2, .06, len], [x - .3, 1.22, zc], WALNUT);
    b.solid(x, zc, .62, len, 1.2, { id: 'banquette' });
    for (const z of [-3.6, -1.2, 1.2, 3.6]) {
      const tx = x + .95;
      b.box([.7, .74, .7], [tx, .37, z], LINEN);b.box([.74, .03, .74], [tx, .755, z], LINEN);
      b.solid(tx, z, .74, .74, .78, { id: 'table' });
      b.seat(x + .05, .54, z, Math.PI / 2);
      setting(b, tx - .18, .77, z, -Math.PI / 2);setting(b, tx + .18, .77, z, Math.PI / 2);
      chair(b, tx + .75, z, -Math.PI / 2, CHAIR);
      b.cylinder(.03, .03, .09, [tx, .815, z], CANDLE, { seg: 10, cast: false });b.cylinder(.05, .05, .02, [tx, .77, z], BRASS, { seg: 10, cast: false });
    }
  });
}

function tables(b: VenueBuilder) {
  b.section('tables', 'static', () => {
    const four = [Math.PI / 4, 3 * Math.PI / 4, 5 * Math.PI / 4, 7 * Math.PI / 4];
    roundTable(b, -2.6, -3, .62, four);roundTable(b, 1.2, -3, .62, four);
    roundTable(b, -3.3, .6, .45, [Math.PI / 2, -Math.PI / 2]);roundTable(b, 1.9, .6, .45, [Math.PI / 2, -Math.PI / 2]);
  });
}

/** East: the maître d's stand by the doors, the grand piano in the back corner, paintings, a tall arrangement. */
function eastSide(b: VenueBuilder) {
  b.section('east', 'static', () => {
    grandPiano(b, 5.2, -2.6, Math.PI / 2);
    // The maître d's stand with its lamp and the reservations book.
    b.at(5.9, 0, 2.2, -Math.PI / 2, () => {
      b.box([.7, 1.1, .45], [0, .55, 0], WALNUT);b.box([.78, .04, .55], [0, 1.12, -.03], WALNUT, { rx: .25 });
      b.box([.36, .02, .26], [-.08, 1.16, -.02], { color: '#efe6d2', rough: .8 }, { cast: false, rx: .25 });
      b.cylinder(.015, .015, .3, [.24, 1.28, .05], BRASS, { seg: 6, cast: false });b.cylinder(.07, .05, .06, [.24, 1.44, 0], { color: '#3d5a4c', emissive: '#ffe2b0', glow: .2 }, { seg: 12, cast: false });
      b.solid(0, 0, .78, .55, 1.15, { id: 'stand' });
    });
    plant(b, 6.9, 5.4, 1.7, { color: '#2a2724', rough: .4 });plant(b, -6.8, 5.4, 1.5, { color: '#2a2724', rough: .4 });
    // A tall arrangement on a plinth between the tables.
    b.box([.5, 1, .5], [-.7, .5, -4.9], { surface: 'marble', rough: .15 });b.solid(-.7, -4.9, .5, .5, 1, { id: 'plinth' });
    b.lathe([[0, 0], [.12, 0], [.16, .2], [.1, .4], [.12, .45], [0, .45]], [-.7, 1, -4.9], { color: '#e8e2d6', rough: .3 }, 16);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, h = 1.5 + (i % 3) * .14;b.cylinder(.008, .008, h - 1.4, [-.7 + Math.cos(a) * .05, 1.4 + (h - 1.4) / 2, -4.9 + Math.sin(a) * .05], { color: '#4f6b44', rough: .8 }, { seg: 4, cast: false });b.sphere(.08, [-.7 + Math.cos(a) * .22, h, -4.9 + Math.sin(a) * .22], { color: ['#f1ebe0', '#e3c9bd', '#f6f1e6'][i % 3], rough: .7 }, { seg: 8, cast: false }); }
  });
}

/** Outside the west windows: the city at night, lit windows in dark towers. */
function outside(b: VenueBuilder) {
  b.section('outside', 'static', () => {
    for (const [z, w, h, d] of [[-14, 8, 22, 8], [-4, 6, 30, 6], [5, 9, 18, 8], [15, 7, 26, 7]] as const) {
      const x = -22 - d / 2;
      b.box([d, h, w], [x, h / 2 - 6, z], { color: '#20242c', rough: .9 }, { cast: false });
      for (let fy = -3; fy < h - 7; fy += 1.1) for (let fz = -w / 2 + .6; fz < w / 2 - .3; fz += .9) {
        const on = ((fy * 7 + fz * 13 + z) | 0) % 3 === 0;
        if (on) b.box([.02, .55, .5], [x + d / 2 + .01, fy, z + fz], { color: '#b89566', emissive: '#e0b070', glow: .45 }, { cast: false });
      }
    }
    b.box([30, .1, 40], [-24, -6, 0], { color: '#15181d', rough: 1 }, { cast: false });
  });
}
