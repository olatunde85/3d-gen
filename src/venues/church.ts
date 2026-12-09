/**
 * The church, built in code for Studio's `church`, on a bright day.
 *
 * Plan (metres, Studio's frame; the floor is at y 0; the +Z side, the west door's end, is open to the camera):
 * - The nave x -4.4…4.4 between arcades of stone columns (x ±4.4, z -4, 0, 4) under a timber barrel vault; side aisles
 *   out to the walls at x ±7 with tall stained-glass windows. The back wall (z -9) carries a rose window.
 * - The chancel z -9…-5.6, two steps up, behind an altar rail with a gap in the middle: the altar at (0, -7.6) with a
 *   cloth, candles and flowers, a carved reredos and a cross behind it; the lectern at (-2.6, -5) and the pulpit at
 *   (3, -4.9) before the rail; the organ in the east aisle.
 * - Pews either side of the central aisle (x -1.4…1.4), facing the altar, from z -3.4 to 5.6; a font and a rack of
 *   candles in the west aisle; lanterns hanging over the aisle.
 * Walls and ceilings are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { BRASS } from './architecture';
import { plant, vase } from './furniture';

const H = 7, VAULT = 4.4;
const STONE: Look = { surface: 'ashlar', color: '#e4dfd4', rough: .85 };
const PLASTER: Look = { surface: 'plaster', color: '#ece5d8', rough: .9 };
const COLUMN: Look = { color: '#d6cdbd', rough: .75 };
const FLOOR: Look = { surface: 'travertine', color: '#cfc8bb', rough: .6 };
const OAK: Look = { surface: 'oak', color: '#a89a8a', rough: .5 };
const DARK_OAK: Look = { surface: 'walnut', rough: .45 };
const LINEN: Look = { surface: 'linen', color: '#f4f0e6', rough: 1 };
const RUNNER: Look = { surface: 'linen', color: '#4f5f6e', rough: 1 };
const FLAME: Look = { color: '#fff0c8', emissive: '#ffd98a', glow: 1.6 };

export function buildChurch(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('church');
  church(b);
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: -6.8, maxX: 6.8, minZ: -8.8, maxZ: 8.5 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

const air = (m: THREE.Mesh) => { m.userData.ceiling = true;return m; };
function wallRun(b: VenueBuilder, name: string, size: number[], pos: number[], look: Look, run?: () => void) {
  b.section(name, 'wall', () => { b.box(size, pos, look);b.solid(pos[0], pos[2], size[0], size[2], size[1], { id: 'wall', kind: 'wall' });run?.(); });
}

/** Stained glass painted in code: leaded panes of muted jewel colours (round for a rose window), lit from outside. */
function glass(seed: number, round = false) {
  if (typeof document === 'undefined') return new THREE.MeshBasicMaterial({ color: '#9fb4c8' });
  const w = round ? 256 : 128, h = round ? 256 : 320, c = document.createElement('canvas');c.width = w;c.height = h;
  const g = c.getContext('2d')!, colours = ['#3d5f8f', '#c99a3e', '#5f8a6a', '#a8667a', '#e8dcb8', '#6b5a92', '#4f8ea0'];
  let r = seed * 9301 + 49297;const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  if (!round) { g.fillStyle = '#1d1f22';g.fillRect(0, 0, w, h); }
  if (round) {
    g.beginPath();g.arc(w / 2, h / 2, 127, 0, Math.PI * 2);g.fillStyle = '#1d1f22';g.fill();
    const cx = w / 2, cy = h / 2;
    for (let ring = 0; ring < 4; ring++) {
      const n = 8 + ring * 4, r0 = 18 + ring * 27, r1 = r0 + 25;
      for (let k = 0; k < n; k++) {
        const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2;
        g.beginPath();g.arc(cx, cy, r1, a0, a1);g.arc(cx, cy, r0, a1, a0, true);g.closePath();
        g.fillStyle = colours[(k + ring * 2) % colours.length];g.fill();g.strokeStyle = '#1d1f22';g.lineWidth = 3;g.stroke();
      }
    }
    g.beginPath();g.arc(cx, cy, 16, 0, Math.PI * 2);g.fillStyle = '#e8dcb8';g.fill();
  } else {
    const cell = 21;
    for (let y = 0; y < h; y += cell) for (let x = 0; x < w; x += cell) {
      g.fillStyle = colours[Math.floor(rand() * colours.length)];g.fillRect(x + 2, y + 2, cell - 3, cell - 3);
    }
    // A figure-like panel in the middle: a pale oval on a blue ground.
    g.fillStyle = '#3d5f8f';g.fillRect(24, 110, 80, 120);g.fillStyle = '#e8dcb8';g.beginPath();g.ellipse(64, 170, 22, 46, 0, 0, Math.PI * 2);g.fill();
    g.strokeStyle = '#1d1f22';g.lineWidth = 4;g.strokeRect(24, 110, 80, 120);
  }
  const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: '#d8d8d8', transparent: round, alphaTest: round ? .5 : 0 });
}

/** A tall lancet window in a side wall at x (facing into the room from that side). */
function lancet(b: VenueBuilder, x: number, z: number, seed: number) {
  const yaw = x > 0 ? -Math.PI / 2 : Math.PI / 2, inset = x > 0 ? -.17 : .17;
  b.at(x + inset, 0, z, yaw, () => {
    b.panel(1.2, 3, [0, 3.2, 0], glass(seed));
    b.box([1.44, .12, .14], [0, 1.64, .02], STONE);
    for (const sx of [-.66, .66]) b.box([.12, 3.1, .14], [sx, 3.2, .02], STONE);
    // The pointed head.
    for (const s of [-1, 1]) b.box([.12, .95, .14], [s * .3, 5.05, .02], STONE, { rz: s * .62 });
    b.panel(.9, .5, [0, 4.9, 0], glass(seed + 7));
  });
}

function pew(b: VenueBuilder, x0: number, x1: number, z: number, people: number[]) {
  const w = x1 - x0, cx = (x0 + x1) / 2;
  b.box([w, .06, .42], [cx, .45, z], DARK_OAK);
  // The back faces +Z (the sitters face the altar); the book ledge and kneeler serve the row behind and this one.
  b.box([w, .5, .05], [cx, .78, z + .23], DARK_OAK, { rx: .1 });
  b.box([w, .05, .12], [cx, .88, z + .3], DARK_OAK);
  for (const x of [x0, x1]) b.box([.07, .95, .6], [x, .475, z + .05], DARK_OAK, { round: .02 });
  b.box([w - .1, .1, .16], [cx, .12, z - .5], { surface: 'velvet', color: '#5a6570', rough: .9 });
  for (const x of people) b.seat(x, .5, z - .03, Math.PI);
  b.solid(cx, z + .05, w, .7, .95, { id: 'pew' });
}

function church(b: VenueBuilder) {
  b.section('floor', 'static', () => {
    b.box([14.4, .05, 18], [0, -.025, -.2], FLOOR, { cast: false });
    b.box([2.6, .008, 13.4], [0, .004, 1.6], RUNNER, { cast: false });
    // The chancel: two steps up to the altar.
    b.box([8.8, .15, 3.6], [0, .075, -7.4], STONE);b.box([8.8, .15, 3], [0, .225, -7.7], STONE);
    b.box([8.8, .01, 2.6], [0, .305, -7.8], { surface: 'carpet-sand', rough: .95 }, { cast: false });
  });
  wallRun(b, 'wall-back', [14.4, H + 3, .3], [0, (H + 3) / 2, -9.15], STONE, () => {
    // The reredos, the cross and the rose window.
    b.box([4.6, 2.6, .2], [0, 1.6, -8.9], DARK_OAK);
    for (let k = 0; k < 5; k++) b.box([.7, 1.8, .04], [-1.8 + k * .9, 1.7, -8.78], { surface: 'walnut', rough: .3 });
    b.box([4.8, .2, .3], [0, 2.95, -8.88], { ...BRASS, rough: .4 });
    b.box([.14, 1.4, .08], [0, 3.9, -8.94], BRASS);b.box([.8, .14, .08], [0, 4.2, -8.94], BRASS);
    b.cylinder(1.75, 1.75, .25, [0, 6.6, -8.98], STONE, { rx: Math.PI / 2, seg: 40 });
    b.panel(3.1, 3.1, [0, 6.6, -8.83], glass(3, true));
  });
  // The west front: the double door at the end of the aisle, a lancet window either side.
  b.section('wall-front', 'wall', () => {
    const z = 8.95, top = H + 3;
    for (const s of [-1, 1]) b.box([5.9, top, .3], [s * 4.35, top / 2, z], STONE);
    b.box([2.8, top - 3.9, .3], [0, 3.9 + (top - 3.9) / 2, z], STONE);
    for (const s of [-1, 1]) b.box([1.18, 3.5, .08], [s * .6, 1.75, z - .06], DARK_OAK);
    for (const s of [-1, 1]) b.box([.16, 3.9, .4], [s * 1.38, 1.95, z - .02], COLUMN);
    b.box([3.1, .3, .4], [0, 3.95, z - .02], COLUMN);
    for (const s of [-1, 1]) b.cylinder(.05, .05, .5, [s * .2, 1.2, z - .14], BRASS, { seg: 10 });
    for (const [k, x] of [-5.4, 5.4].entries()) {
      b.panel(1.2, 3, [x, 3.2, z - .17], glass(20 + k), Math.PI);
      b.box([1.44, .12, .14], [x, 1.64, z - .19], STONE);
      for (const sx of [-.66, .66]) b.box([.12, 3.1, .14], [x + sx, 3.2, z - .19], STONE);
    }
    b.solid(0, z, 14.4, .3, top, { id: 'wall', kind: 'wall' });
  });
  for (const side of [-1, 1]) {
    wallRun(b, side < 0 ? 'wall-west' : 'wall-east', [.3, 5.6, 18], [side * 7.15, 2.8, -.2], STONE, () => {
      for (const [k, z] of [-6.6, -2, 2, 6].entries()) lancet(b, side * 7.15, z, k + (side > 0 ? 10 : 0));
    });
  }
  b.section('arcade', 'static', () => {
    for (const side of [-1, 1]) {
      const x = side * 4.4;
      for (const z of [-8, -4, 0, 4, 8]) {
        b.cylinder(.32, .36, 4, [x, 2, z], COLUMN, { seg: 20 });
        b.box([.86, .25, .86], [x, 4.1, z], COLUMN);b.box([.86, .3, .86], [x, .15, z], COLUMN);
        b.solid(x, z, .8, .8, 4.3, { id: 'column', kind: 'wall' });
      }
      // The wall over the arcade: arches spring from the columns, small clerestory windows above them.
      const wall = new THREE.Shape();wall.moveTo(-9, 4.2);
      for (const z of [-6, -2, 2, 6]) { wall.lineTo(z - 1.65, 4.2);wall.absellipse(z, 4.2, 1.65, 1.9, Math.PI, 0, true); }
      wall.lineTo(9, 4.2);wall.lineTo(9, H + .3);wall.lineTo(-9, H + .3);wall.closePath();
      const geom = new THREE.ExtrudeGeometry(wall, { depth: .4, bevelEnabled: false });geom.rotateY(Math.PI / 2);geom.translate(x - .2, 0, 0);
      b.mesh(geom, PLASTER);
      for (const z of [-6, -2, 2, 6]) b.panel(.7, .8, [x - side * .21, 6.75, z], glass(z * 3 + side * 5 + 40), side > 0 ? -Math.PI / 2 : Math.PI / 2);
    }
  });
  b.section('ceiling', 'ceiling', () => {
    // The nave's timber vault with ribs, the aisles' flat ceilings.
    const vault = new THREE.CylinderGeometry(VAULT, VAULT, 18, 32, 1, true, Math.PI / 2, Math.PI);vault.rotateX(Math.PI / 2);vault.scale(1, .5, 1);vault.translate(0, H + .3, -.2);
    air(b.mesh(vault, { ...OAK, side: 'double' }, { cast: false }));
    for (let z = -8.5; z <= 8.2; z += 1.7) {
      const rib = new THREE.TorusGeometry(VAULT - .05, .09, 6, 24, Math.PI);rib.scale(1, .5, 1);rib.translate(0, H + .3, z);
      air(b.mesh(rib, DARK_OAK, { cast: false }));
    }
    for (const side of [-1, 1]) air(b.box([2.8, .2, 18], [side * 5.8, 5.7, -.2], { ...PLASTER, color: '#e2dbcd' }, { cast: false }));
    // Lanterns over the aisle.
    for (const z of [-1.5, 2.5, 6]) {
      air(b.box([.015, 1.8, .015], [0, H - .6, z], { color: '#2a2622' }, { cast: false }));
      air(b.cylinder(.22, .26, .5, [0, H - 1.75, z], { ...BRASS, opacity: .9 }, { seg: 8, cast: false }));
      air(b.cylinder(.16, .16, .34, [0, H - 1.75, z], { color: '#fff3dc', emissive: '#ffdca0', glow: 1.3 }, { seg: 8, cast: false }));
    }
  });
  b.section('chancel', 'static', () => {
    // The altar rail with its gap at the centre.
    for (const s of [-1, 1]) {
      b.box([3.4, .07, .14], [s * 2.6, .95, -5.65], DARK_OAK);
      for (let k = 0; k < 13; k++) b.cylinder(.025, .025, .8, [s * (1 + k * .27), .55, -5.65], BRASS, { seg: 6 });
      b.box([3.4, .12, .4], [s * 2.6, .08, -5.45], { surface: 'velvet', color: '#5a6570', rough: .9 });
      b.solid(s * 2.6, -5.65, 3.4, .3, 1, { id: 'rail' });
    }
    // The altar: cloth, candles, flowers.
    b.box([2.4, .95, .9], [0, .78, -7.6], STONE);
    b.box([2.5, .02, 1], [0, 1.26, -7.6], LINEN);b.box([2.5, .5, .01], [0, 1.02, -7.1], LINEN);b.box([.4, .55, .012], [0, 1, -7.09], { color: '#c9a45c', rough: .5 });
    for (const x of [-.9, .9]) { b.lathe([[0, 0], [.08, 0], [.03, .05], [.025, .32], [.05, .34], [0, .34]], [x, 1.27, -7.75], BRASS, 12);b.cylinder(.025, .025, .28, [x, 1.75, -7.75], { color: '#f7f1e3' }, { seg: 8 });b.sphere(.025, [x, 1.92, -7.75], FLAME, { seg: 6, cast: false }); }
    b.box([.4, .06, .3], [.3, 1.3, -7.5], { color: '#3b4b5a', rough: .6 });
    vase(b, -1.6, .3, -7.9, '#e8e3d6', .5);vase(b, 1.6, .3, -7.9, '#e8e3d6', .5);
    b.solid(0, -7.6, 2.4, .9, 1.3, { id: 'altar' });
    // Chairs either side of the altar.
    for (const s of [-1, 1]) b.at(s * 3.2, .3, -7.8, 0, () => {
      b.box([.55, .07, .5], [0, .45, 0], DARK_OAK);b.box([.55, .9, .07], [0, .92, -.23], DARK_OAK);
      for (const dx of [-.24, .24]) for (const dz of [-.21, .21]) b.box([.05, .45, .05], [dx, .22, dz], DARK_OAK);
    });
    // The lectern and the pulpit.
    b.cylinder(.05, .05, 1.1, [-2.6, .55, -5], BRASS, { seg: 10 });b.cylinder(.25, .3, .05, [-2.6, .025, -5], BRASS, { seg: 16 });
    b.box([.6, .04, .45], [-2.6, 1.15, -5], BRASS, { rx: .35 });b.box([.5, .03, .36], [-2.6, 1.18, -4.98], LINEN, { rx: .35 });
    b.solid(-2.6, -5, .6, .5, 1.2, { id: 'lectern' });
    b.cylinder(.75, .75, 1.3, [3, 1.15, -4.9], DARK_OAK, { seg: 8 });b.cylinder(.8, .8, .08, [3, 1.82, -4.9], DARK_OAK, { seg: 8 });
    b.cylinder(.25, .5, .5, [3, .25, -4.9], STONE, { seg: 8 });b.box([.6, .9, .9], [3.95, .45, -5.5], DARK_OAK);
    b.solid(3, -4.9, 1.6, 1.6, 1.9, { id: 'pulpit' });
  });
  b.section('pews', 'static', () => {
    for (let k = 0; k < 9; k++) {
      const z = -3.4 + k * 1.1;
      pew(b, -4, -1.45, z, k % 3 === 0 ? [-3.3, -2.1] : []);
      pew(b, 1.45, 4, z, k % 3 === 0 ? [2.1, 3.3] : []);
    }
  });
  b.section('aisles', 'static', () => {
    // The organ in the east aisle.
    b.box([2.2, 2.4, 1.2], [5.7, 1.2, -7.2], DARK_OAK);b.box([1.6, .06, .4], [5.7, 1.05, -6.45], { color: '#f2ede2' });
    for (let k = 0; k < 11; k++) { const h = 1.6 + Math.sin(k / 10 * Math.PI) * 1.4;b.cylinder(.07, .07, h, [4.8 + k * .18, 2.4 + h / 2, -7.6], { color: '#c9cdd0', rough: .3, metal: .8 }, { seg: 10 }); }
    b.solid(5.7, -7.2, 2.2, 1.4, 4.6, { id: 'organ', kind: 'wall' });
    // The font and the rack of candles in the west aisle.
    b.lathe([[0, 0], [.4, 0], [.4, .12], [.18, .2], [.16, .7], [.45, .8], [.5, 1], [0, 1]], [-5.6, 0, 6.4], STONE, 16);
    b.cylinder(.42, .42, .02, [-5.6, .97, 6.4], { color: '#9fb8c4', rough: .05, opacity: .8 }, { seg: 16, cast: false });
    b.solid(-5.6, 6.4, 1, 1, 1, { id: 'font' });
    b.box([1.6, .06, .5], [-6.4, .9, 1], { color: '#2a2622', metal: .4, rough: .5 });
    for (const dx of [-.7, .7]) b.box([.04, .9, .04], [-6.4, .45, 1 + dx * .3], { color: '#2a2622', metal: .4 });
    for (let k = 0; k < 12; k++) { const x = -6.6 + (k % 2) * .25, z = .4 + Math.floor(k / 2) * .22;b.cylinder(.03, .03, .08, [x, .97, z], { color: '#f7f1e3' }, { seg: 6 });if (k % 3) b.sphere(.016, [x, 1.03, z], FLAME, { seg: 5, cast: false }); }
    b.solid(-6.4, 1, .5, 1.6, 1, { id: 'candles' });
    // The hymn board on a column.
    b.box([.5, .8, .05], [-4.05, 2.3, -4], DARK_OAK);for (let k = 0; k < 3; k++) b.box([.36, .13, .01], [-4.02, 2.5 - k * .2, -4], { color: '#f2ede2' });
    plant(b, -6.3, -8.2, 1.6);plant(b, 6.3, 7.8, 1.6);
  });
  b.regions.push(
    { id: 'church-aisle', kind: 'walkway', bounds: [-1.3, -5.2, 1.3, 8], y: 0 },
    { id: 'church-crossing', kind: 'court', bounds: [-3.8, -5.2, 3.8, -4.2], y: 0 },
  );
}
