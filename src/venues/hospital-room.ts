/**
 * The hospital room: a private ward room on a bright day, built in code for Studio's `hospital-room` set.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside walls x -4.5…4.5, z -4.5…4.5, 3 m to the ceiling):
 * - Back (z -4.5): the bed with its head to the headwall (gas outlets, lights, the nurse call), centred at (-1.2, -3.2);
 *   the patient monitor on its arm to the left, the bedside cabinet to the right, a television on an arm higher up.
 * - West (x -4.5): a wide window with blinds onto trees and the city; the visitor's recliner beneath it.
 * - Beside the bed: the IV stand, the over-bed table across its foot, two visitor chairs at (.4, -2.6) and (.4, -1.6) facing the bed;
 *   the privacy curtain on its ceiling track, drawn back.
 * - East (x 4.5): the door (z 2.6) with its vision panel, the hand basin with soap and gloves, a tall locker, the
 *   care-team board.
 * - The floor in front (x -.4…3.4, z -.6…3.6) is open for visitors and staff.
 * Walls and the ceiling are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { CHROME, GLASS } from './architecture';
import { armchair, chair, plant } from './furniture';
import { sign } from './harbour';

const ROOM = { minX: -4.5, maxX: 4.5, minZ: -4.5, maxZ: 4.5 }, H = 3;

const VINYL: Look = { color: '#d9dcd5', rough: .45 };
const WALL: Look = { surface: 'plaster', color: '#e7ece6', rough: .85 };
const SAGE: Look = { color: '#b9cbc2', rough: .6 };
const WHITE: Look = { color: '#f3f4f1', rough: .4 };
const PALE: Look = { color: '#dfe3e2', rough: .45 };
const STEEL: Look = { surface: 'brushed', color: '#c3c8cb', rough: .35, metal: .8 };
const DARK: Look = { color: '#2a2e31', rough: .45 };
const WOOD: Look = { surface: 'oak', color: '#c9a984', rough: .5 };
const BLANKET: Look = { surface: 'linen', color: '#9fbcc8', rough: .9 };
const SHEET: Look = { surface: 'linen', color: '#f6f5f0', rough: .9 };

export function buildHospitalRoom(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('hospital-room');
  floor(b);
  walls(b);
  ceiling(b);
  bedArea(b);
  visitors(b);
  eastSide(b);
  outside(b);
  b.regions.push({ id: 'ward-floor', kind: 'court', bounds: [-.4, -.6, 3.4, 3.6], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

function floor(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM;
  b.box([maxX - minX, .1, maxZ - minZ], [0, -.05, 0], VINYL, { cast: false });
  for (let z = minZ + 1.5; z < maxZ; z += 1.5) b.box([maxX - minX, .002, .01], [0, .001, z], { color: '#c9ccc5', rough: .5 }, { cast: false });
}

/** A run of wall with a coved skirting and a bumper rail at hand height. */
function trim(b: VenueBuilder, len: number, at: (y: number, inset: number) => number[], alongX: boolean) {
  const size = (h: number, d: number) => alongX ? [len, h, d] : [d, h, len];
  b.box(size(.12, .03), at(.06, .015), SAGE, { cast: false });
  b.box(size(.12, .05), at(.95, .025), WOOD, { round: .015 });
}

function walls(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM, w = maxX - minX, d = maxZ - minZ;
  b.section('wall-back', 'wall', () => {
    const z = minZ - .1;
    b.box([w + .4, H, .2], [0, H / 2, z], WALL);
    trim(b, w, (y, i) => [0, y, minZ + i], true);
    b.solid(0, z, w + .4, .2, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-west', 'wall', () => {
    const x = minX - .1, z0 = -3.4, z1 = 1.6, zc = (z0 + z1) / 2, len = z1 - z0;
    b.box([.2, H, z0 - minZ], [x, H / 2, (minZ + z0) / 2], WALL);b.box([.2, H, maxZ - z1], [x, H / 2, (z1 + maxZ) / 2], WALL);
    b.box([.2, .85, len], [x, .425, zc], WALL);b.box([.2, .45, len], [x, H - .225, zc], WALL);
    b.box([.02, H - 1.3, len], [x, .85 + (H - 1.3) / 2, zc], GLASS, { cast: false });
    // The frame, its mullions, a deep sill.
    for (const z of [z0, zc, z1]) b.box([.1, H - 1.3, .08], [x + .06, .85 + (H - 1.3) / 2, z], WHITE);
    for (const y of [.85, H - .45]) b.box([.1, .08, len], [x + .06, y, zc], WHITE);
    b.box([.3, .04, len + .1], [x + .14, .87, zc], WHITE);
    // Venetian blinds, half raised: slats in the top half, the bundle and its rail above.
    for (let y = H - .55; y > 1.75; y -= .06) b.box([.05, .008, len - .06], [x + .16, y, zc], { color: '#eef0ec', rough: .5 }, { cast: false, rz: .5 });
    b.box([.06, .1, len], [x + .16, H - .5, zc], WHITE, { cast: false });b.box([.07, .03, len - .06], [x + .16, 1.74, zc], WHITE, { cast: false });
    trim(b, z0 - minZ, (y, i) => [minX + i, y, (minZ + z0) / 2], false);trim(b, maxZ - z1, (y, i) => [minX + i, y, (z1 + maxZ) / 2], false);
    b.solid(x, 0, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-east', 'wall', () => {
    const x = maxX + .1, dz = 2.6, dw = 1.3;
    b.box([.2, H, dz - dw / 2 - minZ], [x, H / 2, (minZ + dz - dw / 2) / 2], WALL);b.box([.2, H, maxZ - dz - dw / 2], [x, H / 2, (dz + dw / 2 + maxZ) / 2], WALL);
    b.box([.2, H - 2.2, dw], [x, 2.2 + (H - 2.2) / 2, dz], WALL);
    // The wide door: pale wood, a narrow vision panel, a lever handle, a kick plate, in a white frame.
    b.box([.05, 2.15, dw - .1], [x - .1, 1.075, dz], { ...WOOD, color: '#d8c3a5' });
    b.box([.02, .7, .14], [x - .13, 1.5, dz + .32], GLASS, { cast: false });
    b.box([.04, .25, 1.1], [x - .13, .14, dz], STEEL, { cast: false });
    b.box([.08, .03, .16], [x - .16, 1.05, dz - .45], STEEL);
    for (const s of [-1, 1]) b.box([.12, 2.25, .06], [x - .1, 1.12, dz + s * dw / 2], WHITE);b.box([.12, .06, dw + .12], [x - .1, 2.22, dz], WHITE);
    b.panel(.7, .16, [x - .12, 2.45, dz], sign('ROOM 12', '#4f7d84'), -Math.PI / 2);
    trim(b, dz - dw / 2 - minZ, (y, i) => [maxX - i, y, (minZ + dz - dw / 2) / 2], false);
    // The care-team board and the clock.
    b.at(maxX - .02, 0, -.6, -Math.PI / 2, () => {
      b.box([1.3, .9, .02], [0, 1.65, 0], WHITE);b.box([1.36, .96, .015], [0, 1.65, -.005], STEEL, { cast: false });
      b.panel(1.1, .16, [0, 1.98, .012], sign('YOUR CARE TEAM TODAY', '#4f7d84'));
      for (let i = 0; i < 4; i++) b.box([.5 + (i % 2) * .3, .02, .004], [-.2 + (i % 2) * .1, 1.78 - i * .14, .012], { color: '#4a5a66', rough: .8 }, { cast: false });
      b.cylinder(.16, .16, .04, [0, 2.55, .02], WHITE, { rx: Math.PI / 2, seg: 24 });b.cylinder(.14, .14, .01, [0, 2.55, .045], { color: '#fbfbf8', rough: .6 }, { rx: Math.PI / 2, seg: 24, cast: false });
      b.box([.012, .1, .004], [0, 2.59, .05], DARK, { cast: false });b.box([.08, .012, .004], [.035, 2.55, .05], DARK, { cast: false });
    });
    b.solid(x, 0, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-front', 'wall', () => {
    const z = maxZ + .1;
    b.box([w + .4, H, .2], [0, H / 2, z], WALL);
    trim(b, w, (y, i) => [0, y, maxZ - i], true);
    b.solid(0, z, w + .4, .2, H, { id: 'wall', kind: 'wall' });
  });
}

/** A suspended ceiling of tiles with flush light panels; the curtain track around the bed. */
function ceiling(b: VenueBuilder) {
  b.section('ceiling', 'ceiling', () => {
    const air = (m: THREE.Object3D) => { m.userData.ceiling = true;return m; };
    air(b.box([9.2, .08, 9.2], [0, H + .04, 0], { color: '#f4f4f1', rough: .9 }, { cast: false }));
    for (let x = -4.2; x < 4.5; x += .6) air(b.box([.025, .02, 9], [x, H - .01, 0], { color: '#e6e8e4', rough: .6 }, { cast: false }));
    for (let z = -4.2; z < 4.5; z += .6) air(b.box([9, .02, .025], [0, H - .01, z], { color: '#e6e8e4', rough: .6 }, { cast: false }));
    for (const [x, z] of [[-1.2, -3], [-1.2, .6], [2.4, -2.4], [2.4, 1.8]] as const) air(b.box([1.18, .02, .58], [x, H - .015, z], { color: '#fbfaf5', emissive: '#fff8ea', glow: .9 }, { cast: false }));
    // The curtain track: round the bed's open side and foot.
    air(b.box([.04, .04, 3.2], [.35, H - .06, -2.9], STEEL, { cast: false }));air(b.box([3.6, .04, .04], [-1.45, H - .06, -1.3], STEEL, { cast: false }));
  });
}

/** The bed, the headwall and everything around the patient. */
function bedArea(b: VenueBuilder) {
  b.section('bed', 'static', () => {
    const x = -1.2, z = -3.2;
    // The headwall: a long panel with outlets, gas points, a reading light and the nurse call.
    b.box([3.4, .36, .08], [x, 1.45, ROOM.minZ + .04], PALE);
    for (let i = 0; i < 6; i++) b.box([.08, .1, .02], [x - 1.4 + i * .18, 1.45, ROOM.minZ + .09], WHITE, { cast: false });
    for (const [dx, c] of [[.6, '#3f8f5a'], [.78, '#f3f4f1'], [.96, '#2f5a8a']] as const) b.cylinder(.04, .04, .03, [x + dx, 1.45, ROOM.minZ + .09], { color: c, rough: .4 }, { rx: Math.PI / 2, seg: 14, cast: false });
    b.box([.9, .06, .1], [x, 1.7, ROOM.minZ + .06], { color: '#fbfaf5', emissive: '#fff4de', glow: .5 }, { cast: false });
    // The bed: a base on casters, the mattress with its head raised, a pillow, sheets and a blue blanket.
    b.box([1.0, .2, 2.1], [x, .42, z], DARK, { round: .03 });
    for (const sx of [-.42, .42]) for (const sz of [-.9, .9]) { b.box([.05, .26, .05], [x + sx, .2, z + sz], STEEL);b.cylinder(.06, .06, .05, [x + sx, .07, z + sz], DARK, { rz: Math.PI / 2, seg: 12 }); }
    b.box([.96, .16, 1.45], [x, .6, z + .32], SHEET, { round: .05 });
    b.box([.96, .16, .7], [x, .78, z - .66], SHEET, { round: .05, rx: .5 });
    b.box([.6, .14, .38], [x, .98, z - .76], { surface: 'linen', color: '#fbfbf8', rough: .9 }, { round: .06, rx: .5 });
    b.box([1.0, .06, 1.25], [x, .7, z + .42], BLANKET, { round: .025 });b.box([1.0, .07, .2], [x, .72, z - .17], SHEET, { round: .03 });
    b.box([1.04, .4, .08], [x, .72, z + 1.07], PALE, { round: .03 });b.box([.6, .04, .05], [x, .9, z + 1.1], { color: '#8aa9b8', rough: .4 }, { cast: false });
    b.box([1.04, .55, .08], [x, .82, z - 1.08], PALE, { round: .03 });
    // Half-length side rails at the head end.
    for (const s of [-1, 1]) { b.box([.04, .25, .9], [x + s * .52, .88, z - .5], PALE, { round: .02 });b.box([.02, .12, .4], [x + s * .545, .88, z - .45], { color: '#6f9ba4', rough: .4 }, { cast: false }); }
    b.box([.07, .14, .04], [x + .56, .7, z - .1], WHITE, { round: .015 });b.cylinder(.004, .004, .5, [x + .56, .9, z - .1], DARK, { seg: 4, cast: false });
    b.solid(x, z, 1.04, 2.2, .95, { id: 'bed' });
    // The patient monitor on its wall arm.
    b.box([.08, .08, .5], [x - 1.1, 1.95, ROOM.minZ + .25], STEEL);
    b.box([.5, .38, .08], [x - 1.1, 1.95, ROOM.minZ + .54], DARK, { round: .015, ry: .35 });
    b.panel(.44, .3, [x - 1.1 + Math.sin(.35) * .045, 1.95, ROOM.minZ + .54 + Math.cos(.35) * .045], monitorScreen(), .35);
    // The bedside cabinet with a water jug and cup, and a card.
    b.box([.5, .75, .45], [x + 1.05, .375, -4.1], WHITE, { round: .02 });b.box([.52, .03, .47], [x + 1.05, .765, -4.1], PALE);
    b.box([.4, .015, .02], [x + 1.05, .55, -3.87], STEEL, { cast: false });
    b.cylinder(.06, .07, .22, [x + 1.0, .89, -4.15], { color: '#e8f0f2', rough: .05, opacity: .5, clear: true }, { seg: 14, cast: false });
    b.cylinder(.035, .03, .09, [x + 1.16, .83, -4.02], WHITE, { seg: 12, cast: false });
    b.box([.1, .14, .01], [x + 1.2, .85, -4.2], { color: '#f2d6c4', rough: .8 }, { rx: -.15, cast: false });
    b.solid(x + 1.05, -4.1, .52, .47, .78, { id: 'cabinet' });
    plant(b, x + .92, -4.12, .32, { color: '#e8ece9', rough: .4 }, .78);
    // The IV stand beside the head of the bed.
    const ix = x - .85, iz = -2.9;
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5;b.box([.03, .02, .3], [ix + Math.sin(a) * .14, .07, iz + Math.cos(a) * .14], STEEL, { ry: a });b.sphere(.025, [ix + Math.sin(a) * .28, .03, iz + Math.cos(a) * .28], DARK, { seg: 6 }); }
    b.cylinder(.014, .014, 2, [ix, 1.06, iz], STEEL, { seg: 8 });b.box([.3, .015, .015], [ix, 2.02, iz], STEEL);
    b.box([.12, .18, .03], [ix - .12, 1.86, iz], { color: '#eef4f6', rough: .1, opacity: .6, clear: true }, { round: .02, cast: false });
    b.cylinder(.003, .003, .9, [ix - .12, 1.33, iz + .02], { color: '#e8eef0', rough: .2 }, { seg: 4, cast: false });
    b.solid(ix, iz, .4, .4, 2, { id: 'iv-stand' });
    // The television on its arm, high on the back wall to the right.
    b.box([.08, .08, .4], [1.9, 2.3, ROOM.minZ + .2], STEEL);b.box([.9, .52, .05], [1.9, 2.3, ROOM.minZ + .44], DARK, { round: .01 });
    b.box([.86, .48, .005], [1.9, 2.3, ROOM.minZ + .468], { color: '#1e2c36', rough: .15 }, { cast: false });
  });
}

function monitorScreen() {
  if (typeof document === 'undefined') return new THREE.MeshBasicMaterial({ color: '#0e1a1c' });
  const c = document.createElement('canvas');c.width = 256;c.height = 176;const g = c.getContext('2d')!;
  try {
    g.fillStyle = '#0b1416';g.fillRect(0, 0, 256, 176);
    const trace = (y: number, colour: string, beat: (u: number) => number) => {
      g.strokeStyle = colour;g.lineWidth = 2;g.beginPath();
      for (let x = 6; x < 176; x++) { const v = beat(x);if (x === 6) g.moveTo(x, y - v);else g.lineTo(x, y - v); }
      g.stroke();
    };
    trace(42, '#6fe39a', (x) => { const p = x % 44;return p === 20 ? 24 : p === 21 ? -12 : p === 19 ? -4 : p > 28 && p < 36 ? 4 : 0; });
    trace(96, '#ffd35a', (x) => Math.sin(x / 7) * 6);
    trace(146, '#6fd6ef', (x) => Math.max(0, Math.sin(x / 9)) * 10);
    g.font = '700 30px system-ui, sans-serif';g.fillStyle = '#6fe39a';g.fillText('72', 190, 54);
    g.font = '700 22px system-ui, sans-serif';g.fillStyle = '#ffd35a';g.fillText('98%', 190, 104);g.fillStyle = '#6fd6ef';g.fillText('16', 196, 154);
  } catch { /* Node's canvas stand-in: a dark screen */ }
  const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
}

/** The visitors' side: the recliner under the window, two chairs by the bed, the over-bed table, the drawn-back curtain. */
function visitors(b: VenueBuilder) {
  b.section('visitors', 'static', () => {
    armchair(b, -3.6, -.6, Math.PI * .75, { color: '#6f8f96', surface: 'leather' });
    chair(b, .4, -2.6, -Math.PI / 2, '#7f9ea4');chair(b, .4, -1.6, -Math.PI / 2, '#7f9ea4');
    // The over-bed table across the foot of the bed, its post and base on the visitors' side.
    const tx = -1.2, tz = -2.55, px = -.52;
    b.box([.85, .03, .42], [tx, .98, tz], WOOD, { round: .01 });b.box([.05, .93, .05], [px, .49, tz], STEEL);b.box([.32, .04, .04], [px - .14, .96, tz], STEEL, { cast: false });
    b.box([.12, .04, .6], [px, .05, tz], STEEL);for (const s of [-1, 1]) b.cylinder(.03, .03, .03, [px, .025, tz + s * .28], DARK, { rz: Math.PI / 2, seg: 10 });
    b.cylinder(.04, .035, .1, [tx - .25, 1.05, tz + .05], WHITE, { seg: 12, cast: false });b.box([.18, .012, .24], [tx + .1, 1.0, tz], { color: '#efe9dc', rough: .9 }, { cast: false, ry: .2 });
    b.solid(px, tz, .14, .6, .98, { id: 'table-post' });
    // The privacy curtain, drawn back against the wall in deep folds.
    for (let i = 0; i < 12; i++) b.box([.07, 2.2, .14], [.35 + (i % 2 ? .04 : -.04), H - .06 - 1.12, -4.3 + i * .1], { surface: 'linen', color: i % 2 ? '#9fbfc4' : '#b2cdd0', rough: .9 }, { cast: false });
    b.solid(.35, -3.75, .2, 1.2, 2.2, { id: 'curtain', kind: 'wall' });
  });
}

/** East: the hand basin with soap and gloves, a tall locker. */
function eastSide(b: VenueBuilder) {
  b.section('east', 'static', () => {
    const x = ROOM.maxX;
    b.at(x - .02, 0, -2.4, -Math.PI / 2, () => {
      b.box([.6, .18, .45], [0, .82, .22], WHITE, { round: .04 });b.box([.45, .06, .3], [0, .9, .24], { color: '#e6ebec', rough: .2 }, { cast: false });
      b.box([.04, .2, .04], [0, 1.0, .06], STEEL);b.box([.03, .03, .16], [0, 1.1, .12], STEEL);
      b.box([.55, .7, .02], [0, 1.55, .01], { color: '#cfdde2', rough: .05, metal: .9, env: 1.5 });
      b.box([.12, .22, .08], [.42, 1.15, .04], WHITE, { round: .02 });b.box([.25, .13, .1], [-.5, 1.3, .05], { color: '#7fb0d6', rough: .6 });
      b.box([.25, .13, .1], [-.5, 1.46, .05], { color: '#c7a6d8', rough: .6 });
      b.box([.3, .5, .28], [.65, .25, .14], { color: '#d7dde0', rough: .5 }, { round: .03 });
      b.solid(0, .22, .6, .45, 1, { id: 'basin' });
    });
    b.box([.6, 2.1, .6], [x - .32, 1.05, -4.1], WHITE, { round: .02 });b.box([.01, 1.9, .5], [x - .62, 1.05, -4.1], PALE, { cast: false });
    b.box([.02, .2, .03], [x - .63, 1.1, -3.9], CHROME, { cast: false });
    b.solid(x - .32, -4.1, .6, .6, 2.1, { id: 'locker', kind: 'wall' });
    plant(b, x - .4, 4.0, 1.1, { color: '#e8ece9', rough: .4 });
  });
}

/** Outside the window: lawns and trees, low buildings across the way. */
function outside(b: VenueBuilder) {
  b.section('outside', 'static', () => {
    b.box([40, .1, 40], [-25, -3.2, -1], { surface: 'grass', color: '#8fa56f', rough: 1 }, { cast: false });
    for (const [x, z, h] of [[-9, -6, 6], [-11, -1, 7], [-8.5, 3.5, 5.5], [-14, -9, 8]] as const) { b.cylinder(.2, .3, h * .5, [x, -3.2 + h * .25, z], { color: '#5c4a3a', rough: .9 });b.sphere(h * .38, [x, -3.2 + h * .62, z], { surface: 'leaves', color: '#6f8f4f', rough: 1 }, { cast: false }); }
    for (const [z, w, h] of [[-12, 10, 12], [0, 8, 16], [11, 12, 10]] as const) {
      const x = -24;
      b.box([8, h, w], [x, -3.2 + h / 2, z], { color: '#c9c3b6', rough: .8 }, { cast: false });
      for (let y = -1.5; y < h - 4; y += 2.2) for (let u = -w / 2 + 1; u < w / 2 - .5; u += 1.8) b.box([.02, 1.1, 1.1], [x + 4.01, y, z + u], { color: '#8aa2b2', rough: .1, metal: .3 }, { cast: false });
    }
  });
}
