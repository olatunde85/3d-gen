/**
 * The classroom and the laboratory: a school classroom and a school science laboratory by day, built in code for
 * Studio's `classroom` and `laboratory` sets. (Lessons use their own layout of these rooms: see lesson-rooms.ts.)
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside walls x -6…6, z -5.5…5.5, 3.2 m to the ceiling; the
 * board is on the back wall, z -5.5; the camera's side is +Z):
 * - Classroom: the whiteboard in the middle of the back wall with the clock over it; desks in three rows of four,
 *   at x ±2.3, ±3.8 and z -1.9, 0, 1.9, each chair behind its desk facing the board; the teacher's desk front right
 *   at (3.6, -3.9) facing the class; windows down the left wall over a low cupboard; a pinboard, a bookshelf and
 *   coat hooks with bags on the right; the door at (4.5, 5.5).
 * - Laboratory: the fume cupboard in the middle of the back wall, the whiteboard left of it, the element chart
 *   right; two island benches at x ±3.3, z -2 with glassware, a microscope and a screen, two stools at each;
 *   the wall bench with the sinks under the windows on the left; glass-fronted cabinets and the eyewash station on
 *   the right; the door at (4.5, 5.5).
 * - The floor x -1.5…1.5 between the desks or benches is open from the board to the door.
 * Walls and the ceiling are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { bookshelf, plant } from './furniture';

export type SchoolRoomId = 'classroom' | 'laboratory';
const ROOM = { minX: -6, maxX: 6, minZ: -5.5, maxZ: 5.5 }, H = 3.2, DADO = 1;
const WINDOWS = [-2.6, .6, 3.6], WIN_W = 2.2, SILL = 1, HEAD = 2.6;

const PLASTER = (color: string): Look => ({ surface: 'plaster', color, rough: .9 });
const OAK: Look = { surface: 'oak', color: '#c8a77c', rough: .5 };
const FRAME: Look = { color: '#e9e8e2', rough: .5 };
const STEEL: Look = { surface: 'brushed', color: '#aeb4b7', rough: .35, metal: .8 };
const DARK: Look = { color: '#2a2d31', rough: .45 };
const PAPER: Look = { color: '#f4f1e8', rough: .9 };
const LIGHT: Look = { color: '#f5f6f2', emissive: '#f4f6f8', glow: .9 };
const GLASS: Look = { color: '#dfeef0', rough: .05, opacity: .3 };

export function buildSchoolRoom(id: SchoolRoomId, opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder(id), lab = id === 'laboratory';
  const floor: Look = lab ? { surface: 'tile-white', color: '#c9cfcd', rough: .45 } : { surface: 'oak', color: '#b8a58a', rough: .6 };
  b.box([ROOM.maxX - ROOM.minX, .1, ROOM.maxZ - ROOM.minZ], [0, -.05, 0], floor, { cast: false });
  walls(b, lab ? '#dfe7e5' : '#e6e0d2', lab ? '#5d8a8c' : '#6b7d93', () => (lab ? labBoard : classBoard)(b));
  ceiling(b);
  if (lab) laboratory(b);else classroom(b);
  b.regions.push({ id: 'front', kind: 'court', bounds: [-2.4, lab ? -4.5 : -5.3, 2.4, -3.6], y: 0 }, { id: 'aisle', kind: 'walkway', bounds: [-1.5, -3.6, 1.5, 5], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: ROOM.minX + .1, maxX: ROOM.maxX - .1, minZ: ROOM.minZ + .1, maxZ: ROOM.maxZ - .1 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

/** A board with writing on it: white or dark green, the lines in marker or chalk. */
function boardMaterial(lines: string[], dark = false) {
  const c = document.createElement('canvas');c.width = 1024;c.height = 512;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = dark ? '#2f4a3c' : '#f6f7f4';g.fillRect(0, 0, 1024, 512);
    g.fillStyle = dark ? '#eef0e6' : '#1f3f86';g.textBaseline = 'top';
    lines.forEach((line, i) => { g.font = `${i ? 400 : 700} ${i ? 46 : 60}px 'Comic Sans MS', 'Segoe Print', cursive`;g.fillText?.(line, 60, 50 + i * 92); });
  }
  const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;t.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: t, roughness: dark ? .9 : .25 });
}

/** A poster: a coloured ground with blocks standing in for a diagram and its labels. */
function poster(b: VenueBuilder, w: number, h: number, pos: number[], ground: string, yaw: number, seed: number) {
  b.at(pos[0], pos[1], pos[2], yaw, () => {
    b.box([w, h, .01], [0, 0, 0], { color: ground, rough: .8 }, { cast: false });
    b.box([w * .8, h * .1, .005], [0, h * .36, .008], { color: '#2a2d31', rough: .8 }, { cast: false });
    for (let i = 0; i < 4; i++) b.box([w * (.3 + ((seed + i) % 3) * .15), h * .06, .005], [-w * .1, h * (.15 - i * .13), .008], { color: '#f4f1e8', rough: .8 }, { cast: false });
    b.sphere(Math.min(w, h) * .14, [w * .25, -h * .2, .01], { color: ['#e0a63e', '#5a9bc7', '#7cb36b'][seed % 3], rough: .6 }, { scale: [1, 1, .15], seg: 14, cast: false });
  });
}

function walls(b: VenueBuilder, upper: string, lower: string, back: () => void) {
  const { minX, maxX, minZ, maxZ } = ROOM, w = maxX - minX + .4, d = maxZ - minZ;
  /** Painted wall: the lower colour to the rail and the rail through the wall's thickness, so they hide with it. */
  const paint = (len: number, at: (y: number) => number[], alongX: boolean, from = 0, to = H) => {
    const size = (h: number, t: number) => alongX ? [len, h, t] : [t, h, len];
    if (to > DADO) b.box(size(to - Math.max(from, DADO), .2), at((Math.max(from, DADO) + to) / 2), PLASTER(upper));
    if (from < DADO) b.box(size(Math.min(to, DADO) - from, .22), at((from + Math.min(to, DADO)) / 2), PLASTER(lower));
    if (from <= DADO && to >= DADO) b.box(size(.05, .24), at(DADO), OAK, { cast: false });
    if (from === 0) b.box(size(.1, .23), at(.05), { color: '#3d3a36', rough: .6 }, { cast: false });
  };
  b.section('wall-back', 'wall', () => {
    paint(w, (y) => [0, y, minZ - .1], true);
    back();
    b.solid(0, minZ - .1, w, .2, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-west', 'wall', () => {
    // Windows down the left wall: the wall in pieces round them, the daylight in them, the frames and blinds.
    const x = minX - .1, inner = minX;
    const cuts = [minZ, ...WINDOWS.flatMap((z) => [z - WIN_W / 2, z + WIN_W / 2]), maxZ];
    for (let i = 0; i < cuts.length; i += 2) paint(cuts[i + 1] - cuts[i], (y) => [x, y, (cuts[i] + cuts[i + 1]) / 2], false);
    for (const z of WINDOWS) {
      paint(WIN_W, (y) => [x, y, z], false, 0, SILL);paint(WIN_W, (y) => [x, y, z], false, HEAD, H);
      b.box([.04, HEAD - SILL, WIN_W], [x - .02, (SILL + HEAD) / 2, z], { color: '#e8f1f4', emissive: '#e2eef4', glow: .75 }, { cast: false });
      for (const dz of [-WIN_W / 2, 0, WIN_W / 2]) b.box([.12, HEAD - SILL, .06], [inner - .02, (SILL + HEAD) / 2, z + dz], FRAME, { cast: false });
      for (const y of [SILL, HEAD, (SILL + HEAD) / 2 + .3]) b.box([.12, .06, WIN_W], [inner - .02, y, z], FRAME, { cast: false });
      b.box([.18, .04, WIN_W + .1], [inner + .05, SILL - .02, z], FRAME, { cast: false });
      // The blind, half down.
      b.box([.03, .55, WIN_W - .1], [inner + .06, HEAD - .3, z], { surface: 'linen', color: '#e4dccb', rough: 1 }, { cast: false });
    }
    b.solid(x, 0, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-east', 'wall', () => {
    paint(d, (y) => [maxX + .1, y, 0], false);
    b.solid(maxX + .1, 0, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-front', 'wall', () => {
    const z = maxZ + .1, d0 = 4, d1 = 5, dh = 2.15;
    paint(d0 - (minX - .2), (y) => [(minX - .2 + d0) / 2, y, z], true);
    paint(maxX + .2 - d1, (y) => [(d1 + maxX + .2) / 2, y, z], true);
    paint(d1 - d0, (y) => [(d0 + d1) / 2, y, z], true, dh, H);
    b.box([.96, 2.12, .05], [4.5, 1.06, maxZ + .02], { surface: 'oak', color: '#a6875f', rough: .5 });
    b.box([.24, .5, .01], [4.65, 1.45, maxZ - .01], GLASS, { cast: false });
    b.box([.12, .03, .04], [4.15, 1.02, maxZ - .02], STEEL, { cast: false });
    for (const x of [d0 - .03, d1 + .03]) b.box([.06, dh + .06, .24], [x, dh / 2, z], FRAME);
    b.box([d1 - d0 + .12, .06, .24], [4.5, dh + .03, z], FRAME);
    b.solid((minX - .2 + d0) / 2, z, d0 - minX + .2, .2, H, { id: 'wall', kind: 'wall' });b.solid((d1 + maxX + .2) / 2, z, maxX + .2 - d1, .2, H, { id: 'wall', kind: 'wall' });
  });
}

function ceiling(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM;
  b.section('ceiling', 'ceiling', () => {
    const air = <T extends { userData: Record<string, unknown> }>(m: T) => { m.userData.ceiling = true;return m; };
    air(b.box([maxX - minX + .4, .1, maxZ - minZ + .4], [0, H + .05, 0], { color: '#f2f1ec', rough: .9 }, { cast: false }));
    for (const x of [-3, 0, 3]) for (const z of [-3.5, 0, 3.5]) air(b.box([1.2, .03, .6], [x, H - .015, z], LIGHT, { cast: false }));
  });
}

/** The whiteboard with its tray and pens, the clock over it. */
function whiteboard(b: VenueBuilder, x: number, w: number, lines: string[]) {
  const z = ROOM.minZ;
  b.box([w + .08, 1.28, .04], [x, 1.62, z + .02], { color: '#c9ccce', rough: .3, metal: .5 });
  b.panel(w, 1.2, [x, 1.62, z + .045], boardMaterial(lines));
  b.box([w * .9, .03, .08], [x, .97, z + .06], { color: '#c9ccce', rough: .3, metal: .5 }, { cast: false });
  for (const [dx, c] of [[-.3, '#1f3f86'], [-.2, '#2a2d31'], [-.1, '#3f7a4f']] as const) b.cylinder(.008, .008, .12, [x + dx, 1, z + .06], { color: c, rough: .5 }, { rz: Math.PI / 2, seg: 8, cast: false });
}

function clock(b: VenueBuilder, x: number, y: number, z: number) {
  b.cylinder(.2, .2, .04, [x, y, z + .02], FRAME, { rx: Math.PI / 2, seg: 28 });
  b.cylinder(.18, .18, .01, [x, y, z + .045], { color: '#fbfaf6', rough: .6 }, { rx: Math.PI / 2, seg: 28, cast: false });
  b.box([.012, .12, .005], [x, y + .05, z + .052], DARK, { cast: false });b.box([.09, .012, .005], [x + .04, y, z + .052], DARK, { cast: false });
}

/** The back wall's dressing in the classroom: the whiteboard, the clock and the pinboard. */
function classBoard(b: VenueBuilder) {
  whiteboard(b, 0, 3.6, ['Forces and motion', 'F = m × a', 'push · pull · gravity · friction', 'Homework: worksheet 3']);
  clock(b, 0, 2.75, ROOM.minZ);
  // The pinboard beside the board, notices pinned on it.
  b.box([1.4, 1, .03], [-3.6, 1.7, ROOM.minZ + .015], { color: '#b08a5a', rough: 1 });
  for (const [dx, dy, c] of [[-.4, .2, '#f4f1e8'], [.05, .25, '#f0d98a'], [.42, .15, '#bcd9e8'], [-.3, -.22, '#f4f1e8'], [.25, -.2, '#d8e6c4']] as const) b.box([.3, .36, .005], [-3.6 + dx, 1.7 + dy, ROOM.minZ + .034], { color: c, rough: .9 }, { cast: false, rz: dx * .1 });
}

function classroom(b: VenueBuilder) {
  b.section('desks', 'static', () => {
    for (const x of [-3.8, -2.3, 2.3, 3.8]) for (const z of [-1.9, 0, 1.9]) pupilDesk(b, x, z, (x * 7 + z * 3) | 0);
    teacherDesk(b, 3.6, -3.9);
  });
  b.section('room', 'static', () => {
    // A low cupboard under the windows, trays and a globe on it.
    b.box([.5, .8, 6.4], [ROOM.minX + .27, .4, .6], OAK);b.box([.54, .03, 6.44], [ROOM.minX + .29, .815, .6], { color: '#dcd6c8', rough: .5 });
    for (let i = 0; i < 6; i++) b.box([.36, .14, .02], [ROOM.minX + .53, .2 + (i % 3) * .22, -2 + Math.floor(i / 3) * 3.4], DARK, { cast: false });
    b.cylinder(.03, .07, .18, [ROOM.minX + .3, .92, 3.2], DARK, { seg: 12 });b.sphere(.16, [ROOM.minX + .3, 1.17, 3.2], { color: '#5d8fb7', rough: .5 }, { seg: 18 });
    b.solid(ROOM.minX + .27, .6, .5, 6.4, .85, { id: 'cupboard' });
    // The bookshelf, coat hooks with bags and posters on the right wall.
    bookshelf(b, ROOM.maxX - .22, -2.8, -Math.PI / 2, 2.2, 1.8);
    b.box([.04, .06, 2.4], [ROOM.maxX - .02, 1.65, 2.6], OAK, { cast: false });
    for (let i = 0; i < 5; i++) {
      const z = 1.6 + i * .5;
      b.box([.12, .03, .03], [ROOM.maxX - .07, 1.62, z], STEEL, { cast: false });
      if (i % 2 === 0) b.box([.16, .42, .3], [ROOM.maxX - .12, 1.3, z], { color: ['#3f5f7c', '#7a5a48', '#4f6f52'][i / 2], rough: .7 }, { round: .05 });
    }
    poster(b, .9, 1.2, [ROOM.maxX - .01, 1.9, -.4], '#e8dcc0', -Math.PI / 2, 1);poster(b, .9, 1.2, [ROOM.maxX - .01, 1.9, .7], '#cfe0e8', -Math.PI / 2, 2);
    plant(b, -5.3, -4.8, 1.4);
    b.box([.5, .55, .35], [5.4, .275, 4.9], { color: '#5d7a8c', rough: .5 }, { round: .03 });
  });
}

/** A pupil's desk facing the board, its chair behind, an exercise book and a pencil on it. */
function pupilDesk(b: VenueBuilder, x: number, z: number, seed: number) {
  b.box([.9, .04, .55], [x, .72, z], OAK, { round: .01 });
  for (const dx of [-.41, .41]) for (const dz of [-.23, .23]) b.box([.035, .7, .035], [x + dx, .35, z + dz], STEEL);
  b.box([.8, .02, .45], [x, .58, z - .02], STEEL, { cast: false });
  b.box([.28, .01, .2], [x - .12, .745, z + .05], { color: ['#4f7fae', '#d18f45', '#6aa067'][Math.abs(seed) % 3], rough: .8 }, { ry: .1 * ((seed % 3) - 1) });
  b.box([.012, .012, .16], [x + .15, .748, z + .06], { color: '#2b2d30', rough: .5 }, { ry: .4 });
  // The chair: a plastic shell on a steel frame, facing the board.
  const cz = z + .6;
  b.box([.42, .04, .4], [x, .44, cz], { color: '#3f6f8f', rough: .45 }, { round: .015 });
  b.box([.42, .36, .03], [x, .68, cz + .21], { color: '#3f6f8f', rough: .45 }, { round: .015, rx: .08 });
  for (const dx of [-.18, .18]) for (const dz of [-.17, .17]) b.box([.025, .43, .025], [x + dx, .215, cz + dz], STEEL);
  b.seat(x, .48, cz - .03, Math.PI);
  b.solid(x, z, .9, .55, .76, { id: 'desk' });b.solid(x, cz + .02, .42, .42, .9, { id: 'chair' });
}

/** The teacher's desk facing the class: drawers, a laptop, a pile of books, a mug; the chair behind it. */
function teacherDesk(b: VenueBuilder, x: number, z: number) {
  b.box([1.6, .05, .8], [x, .76, z], { surface: 'walnut', color: '#7a5f45', rough: .45 });
  b.box([.5, .72, .75], [x - .5, .36, z], { surface: 'walnut', color: '#7a5f45', rough: .45 });b.box([.04, .72, .75], [x + .76, .36, z], { surface: 'walnut', color: '#7a5f45', rough: .45 });
  b.box([1.5, .5, .03], [x, .5, z + .38], { surface: 'walnut', color: '#6e543d', rough: .45 }, { cast: false });
  b.box([.34, .02, .24], [x + .25, .795, z - .05], DARK);b.box([.34, .22, .015], [x + .25, .9, z - .18], DARK, { rx: .25 });
  for (let i = 0; i < 3; i++) b.box([.26, .04, .2], [x - .45, .805 + i * .045, z - .05], { color: ['#5b7f9e', '#c09a52', '#6f8e6a'][i], rough: .7 }, { ry: i * .08 });
  b.cylinder(.04, .04, .1, [x - .1, .835, z + .2], { color: '#e9e2d4', rough: .3 }, { seg: 12 });
  // The teacher's chair behind the desk, facing the class.
  const cz = z - .65;
  b.box([.5, .08, .48], [x, .49, cz], { surface: 'leather', color: '#2e3338', rough: .5 }, { round: .03 });
  b.box([.48, .6, .06], [x, .88, cz - .24], { surface: 'leather', color: '#2e3338', rough: .5 }, { round: .03, rx: -.1 });
  b.cylinder(.025, .025, .42, [x, .24, cz], STEEL, { seg: 8 });b.cylinder(.26, .26, .03, [x, .03, cz], STEEL, { seg: 16 });
  b.seat(x, .53, cz + .03, 0);
  b.solid(x, z, 1.6, .8, .8, { id: 'desk' });b.solid(x, cz, .5, .5, 1.2, { id: 'chair' });
}

/** The back wall's dressing in the laboratory: the whiteboard, the element chart and the clock. */
function labBoard(b: VenueBuilder) {
  whiteboard(b, -3.6, 2.2, ['Electrolysis', '2H₂O → 2H₂ + O₂', 'trial 3: pH 7.2']);
  // The element chart: rows of coloured tiles.
  b.box([1.9, 1.15, .01], [3.7, 1.75, ROOM.minZ + .006], PAPER, { cast: false });
  const cols = ['#e7b8a0', '#f2d58f', '#b8d8c0', '#a9c8e4', '#d6c2e6'];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 14; c++) {
    if (r < 2 && c > 1 && c < 12) continue;
    b.box([.11, .13, .004], [3.7 - .8 + c * .123, 2.15 - r * .16, ROOM.minZ + .013], { color: cols[(r + (c > 11 ? 2 : c < 2 ? 0 : 3)) % 5], rough: .8 }, { cast: false });
  }
  clock(b, -3.6, 2.75, ROOM.minZ);
}

function laboratory(b: VenueBuilder) {
  b.section('fume-cupboard', 'static', () => {
    const z = ROOM.minZ + .45;
    b.box([2.4, .9, .85], [0, .45, z], { color: '#d6dbda', rough: .5 });
    b.box([2.44, .04, .88], [0, .92, z], { color: '#3a4044', rough: .3 });
    for (const dx of [-1.18, 1.18]) b.box([.06, 1.6, .85], [dx, 1.74, z], { color: '#e8ebea', rough: .45 });
    b.box([2.4, .6, .85], [0, 2.84, z], { color: '#e8ebea', rough: .45 });
    b.box([2.3, .8, .02], [0, 1.95, z + .4], GLASS, { cast: false });b.box([2.3, .05, .04], [0, 1.55, z + .41], STEEL, { cast: false });
    b.box([2.3, 1.6, .02], [0, 1.74, ROOM.minZ + .06], { color: '#f1f3f2', rough: .4 }, { cast: false });
    for (const [dx, h, c] of [[-.6, .22, '#bfe0e6'], [-.2, .3, '#e6d9b8'], [.4, .16, '#c8e4c8']] as const) b.lathe([[0, 0], [.07, 0], [.07, h * .55], [.025, h * .8], [.025, h], [0, h]], [dx, .94, z - .05], { color: c, rough: .08, opacity: .6 }, 18, { cast: false });
    b.box([.5, .08, .1], [0, 2.5, z + .44], { color: '#2b3034', rough: .4 }, { cast: false });
    b.solid(0, z, 2.4, .85, 3.2, { id: 'fume-cupboard', kind: 'wall' });
  });
  b.section('benches', 'static', () => {
    for (const side of [-1, 1]) {
      const x = side * 3.3, z = -2;
      // The cupboards stand back under the worktop, leaving knee space on the stools' side.
      b.box([2.1, .86, .5], [x, .43, z - .22], { color: '#e3e6e4', rough: .5 });
      b.box([2.16, .05, 1.02], [x, .885, z], { color: '#2f3539', rough: .25 });
      for (const dx of [-.7, 0, .7]) b.box([.6, .7, .02], [x + dx, .45, z + .04], { color: '#cfd4d2', rough: .5 }, { cast: false });
      for (const dx of [-1.02, 1.02]) b.box([.06, .86, .95], [x + dx, .43, z], { color: '#e3e6e4', rough: .5 });
      // The services spine down the middle: the gas taps and a sink at one end.
      b.box([2, .2, .12], [x, 1.01, z - .3], { color: '#c4cac8', rough: .4 });
      for (const dx of [-.6, .2]) b.cylinder(.012, .012, .08, [x + dx, 1.13, z - .3], { color: '#d6b445', rough: .4, metal: .5 }, { seg: 8, cast: false });
      // Glassware, a microscope, a screen.
      for (let i = 0; i < 4; i++) {
        const gx = x - .7 + i * .25, h = .14 + (i % 2) * .08;
        b.lathe(i % 2 ? [[0, 0], [.05, 0], [.05, h], [0, h]] : [[0, 0], [.065, 0], [.06, h * .4], [.02, h * .85], [.02, h], [0, h]], [gx, .91, z + .05], { color: ['#cfe6ea', '#e8dfc4', '#d6ecd2', '#e6d4e8'][i], rough: .06, opacity: .55 }, 16, { cast: false });
      }
      b.box([.18, .02, .22], [x + .5, .92, z + .1], DARK);b.cylinder(.03, .03, .3, [x + .5, 1.08, z + .02], DARK, { seg: 10 });
      b.cylinder(.025, .02, .16, [x + .5, 1.2, z + .12], DARK, { rx: -.5, seg: 10 });b.box([.12, .06, .12], [x + .5, .98, z + .12], { color: '#e8e9e6', rough: .4 });
      b.box([.5, .32, .03], [x + side * -.75 + side * .1, 1.2, z - .15], DARK);b.box([.46, .28, .005], [x + side * -.65, 1.2, z - .133], { color: '#1a2a33', emissive: '#4f8d9b', glow: .45 }, { cast: false });
      b.solid(x, z, 2.1, .95, .9, { id: 'bench' });
      // Two stools at the front of the bench, facing it.
      for (const dx of [-.5, .5]) {
        const sx = x + dx, sz = -1.2;
        b.cylinder(.18, .18, .05, [sx, .68, sz], { color: '#3f4a50', rough: .5 }, { seg: 16 });
        b.cylinder(.02, .02, .65, [sx, .33, sz], STEEL, { seg: 8 });b.cylinder(.2, .2, .02, [sx, .01, sz], STEEL, { seg: 16, cast: false });
        b.cylinder(.16, .16, .015, [sx, .3, sz], STEEL, { seg: 16, open: true, cast: false });
        b.seat(sx, .71, sz, Math.PI);
        b.solid(sx, sz, .36, .36, .7, { id: 'stool' });
      }
    }
  });
  b.section('room', 'static', () => {
    // The wall bench under the windows: cupboards, a worktop, the sinks with their swan-neck taps.
    const x = ROOM.minX + .35;
    b.box([.65, .86, 9], [x, .43, .2], { color: '#e3e6e4', rough: .5 });b.box([.7, .05, 9.04], [x + .02, .885, .2], { color: '#2f3539', rough: .25 });
    for (let z = -4.1; z < 4.6; z += .6) b.box([.02, .7, .56], [x + .33, .45, z], { color: '#cfd4d2', rough: .5 }, { cast: false });
    for (const z of [-1, 2.2]) {
      b.box([.4, .02, .5], [x + .02, .912, z], { color: '#7d868a', rough: .3, metal: .4 }, { cast: false });
      b.cylinder(.015, .015, .35, [x - .17, 1.08, z], STEEL, { seg: 8 });b.cylinder(.012, .012, .2, [x - .08, 1.25, z], STEEL, { rz: Math.PI / 2, seg: 8, cast: false });
    }
    b.solid(x, .2, .65, 9, .9, { id: 'bench' });
    // Glass-fronted cabinets on the right wall, bottles on their shelves; the eyewash station.
    for (const z of [-3.4, -2.1]) {
      const cx = ROOM.maxX - .25;
      b.box([.45, 2.1, 1.2], [cx, 1.05, z], { color: '#e8ebea', rough: .45 });
      b.box([.02, 1.1, 1.1], [cx - .23, 1.45, z], GLASS, { cast: false });
      for (const y of [1.1, 1.5]) for (let i = 0; i < 5; i++) b.cylinder(.04, .04, .16 + (i % 2) * .05, [cx - .05, y + .09, z - .44 + i * .22], { color: ['#a96b3a', '#6f8f9e', '#e8e4d6'][i % 3], rough: .2 }, { seg: 10, cast: false });
      b.solid(cx, z, .45, 1.2, 2.1, { id: 'cabinet', kind: 'wall' });
    }
    b.box([.12, .4, .3], [ROOM.maxX - .06, 1.3, 0], { color: '#3f8f5a', rough: .5 }, { round: .02 });
    b.box([.02, .2, .3], [ROOM.maxX - .01, 1.75, 0], { color: '#3f8f5a', rough: .5 }, { cast: false });
    poster(b, .9, 1.2, [ROOM.maxX - .01, 1.9, 1.6], '#e2ecea', -Math.PI / 2, 4);
    plant(b, 5.3, 4.8, 1.3);
  });
}
