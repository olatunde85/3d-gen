/**
 * The living room: a family living room on a bright day, built in code for Studio's `living-room` set.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, inside walls x -6.5…6.5, z -5.2…5.2, 2.8 m to the ceiling):
 * - Back (z -5.2): the sofa against the wall facing the room (seats face +Z), a painting and two wall lights above
 *   it, a bookcase to the west, a sideboard with a lamp to the east.
 * - The seating group on a rug around the coffee table at (0.6, -2.9): a two-seat sofa at x -1.9 facing east and an
 *   armchair at x 3.1 facing west.
 * - East (x 6.5): the TV on a low media unit, the door to the hall at z 3.2.
 * - West (x -6.5): two tall windows onto the garden with curtains; a reading chair, side table and floor lamp in
 *   the corner by the front.
 * - The open floor from the rug to the front (z -1.4…4.5) is clear for walking.
 * - Outside the windows: the lawn, a hedge, a fence and trees in daylight.
 * Walls and the ceiling are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { GLASS } from './architecture';
import { armchair, bookshelf, coffeeTable, floorLamp, painting, plant, rug, sconce, sofa, tableLamp, vase } from './furniture';

const ROOM = { minX: -6.5, maxX: 6.5, minZ: -5.2, maxZ: 5.2 }, H = 2.8;

const FLOOR: Look = { surface: 'oak', color: '#d9c4a4', rough: .5 };
const WALL: Look = { surface: 'plaster', color: '#ece6da', rough: .9 };
const ACCENT: Look = { surface: 'plaster', color: '#a9b8ad', rough: .9 };
const TRIM: Look = { color: '#f6f3ec', rough: .6 };
const WALNUT: Look = { surface: 'walnut', rough: .4 };
const LINEN = '#cfc6b6', SAGE = '#8fa294', OAT = '#d8c9ae';
const CURTAIN: Look = { surface: 'linen', color: '#e7ddcb', rough: .95, side: 'double' };
const SCREEN: Look = { color: '#111316', rough: .15, metal: .2, env: 1 };
const GRASS: Look = { surface: 'grass', color: '#6f9a56', rough: 1 };
const DAY: Look = { color: '#eef4f6', emissive: '#e9f1f5', glow: .55 };

export function buildLivingRoom(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('living-room');
  floor(b);
  walls(b);
  ceiling(b);
  backWall(b);
  seating(b);
  east(b);
  west(b);
  front(b);
  outside(b);
  b.regions.push({ id: 'living-floor', kind: 'court', bounds: [-1.6, -1.4, 4.6, 4.4], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: ROOM.minX + .3, maxX: ROOM.maxX - .3, minZ: ROOM.minZ + .3, maxZ: ROOM.maxZ - .3 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

function floor(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM;
  b.box([maxX - minX, .1, maxZ - minZ], [0, -.05, 0], FLOOR, { cast: false });
}

/** Skirting along a wall run. */
function skirting(b: VenueBuilder, len: number, x: number, z: number, alongX: boolean) {
  b.box(alongX ? [len, .1, .02] : [.02, .1, len], [x, .05, z], TRIM, { cast: false });
}

function walls(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = ROOM, w = maxX - minX, d = maxZ - minZ;
  b.section('wall-back', 'wall', () => {
    b.box([w + .4, H, .2], [0, H / 2, minZ - .1], WALL);
    // The painted panel behind the sofa.
    b.box([4.2, H - .02, .01], [.6, H / 2, minZ + .005], ACCENT, { cast: false });
    skirting(b, w, 0, minZ + .01, true);
    b.solid(0, minZ - .1, w + .4, .2, H, { id: 'wall', kind: 'wall' });
  });
  // West: two tall windows onto the garden.
  b.section('wall-west', 'wall', () => {
    const x = minX - .1, wins = [-2.6, 1.2], ww = 2;
    b.box([.2, .5, d], [x, .25, 0], WALL);b.box([.2, H - 2.4, d], [x, 2.4 + (H - 2.4) / 2, 0], WALL);
    let z0 = minZ;
    for (const zc of wins) { b.box([.2, 1.9, zc - ww / 2 - z0], [x, 1.45, (z0 + zc - ww / 2) / 2], WALL);z0 = zc + ww / 2; }
    b.box([.2, 1.9, maxZ - z0], [x, 1.45, (z0 + maxZ) / 2], WALL);
    for (const zc of wins) {
      b.box([.02, 1.9, ww], [x, 1.45, zc], GLASS, { cast: false });
      b.box([.24, .05, ww + .1], [x + .02, .5, zc], TRIM);b.box([.12, .04, ww + .2], [x + .12, .52, zc], TRIM, { cast: false });
      for (const dz of [-ww / 2, 0, ww / 2]) b.box([.06, 1.9, .05], [x + .04, 1.45, zc + dz], TRIM);
      b.box([.06, .05, ww], [x + .04, 1.75, zc], TRIM, { cast: false });
    }
    skirting(b, d, minX + .01, 0, false);
    b.solid(x, 0, .2, d, H, { id: 'wall', kind: 'wall' });
  });
  // East: the TV wall and the door to the hall.
  b.section('wall-east', 'wall', () => {
    const x = maxX + .1, door = 3.2;
    b.box([.2, H, door - .5 - minZ], [x, H / 2, (minZ + door - .5) / 2], WALL);
    b.box([.2, H, maxZ - door - .5], [x, H / 2, (maxZ + door + .5) / 2], WALL);
    b.box([.2, H - 2.1, 1], [x, 2.1 + (H - 2.1) / 2, door], WALL);
    // The door, left ajar onto the hall's light.
    b.box([.04, 2.05, .9], [x - .3, 1.03, door - .42], { color: '#f2eee6', rough: .5 }, { ry: .9 });
    b.box([.02, 2.1, 1], [x + .9, 1.05, door], { color: '#f4efe4', emissive: '#efe6d4', glow: .35 }, { cast: false });
    for (const dz of [-.52, .52]) b.box([.08, 2.15, .06], [x - .1, 1.07, door + dz], TRIM);b.box([.08, .06, 1.1], [x - .1, 2.13, door], TRIM);
    skirting(b, door - .5 - minZ, maxX - .01, (minZ + door - .5) / 2, false);
    b.solid(x, (minZ + door - .5) / 2, .2, door - .5 - minZ, H, { id: 'wall', kind: 'wall' });
    b.solid(x, (maxZ + door + .5) / 2, .2, maxZ - door - .5, H, { id: 'wall', kind: 'wall' });
  });
  b.section('wall-front', 'wall', () => {
    const z = maxZ + .1;
    b.box([w + .4, H, .2], [0, H / 2, z], WALL);skirting(b, w, 0, maxZ - .01, true);
    b.solid(0, z, w + .4, .2, H, { id: 'wall', kind: 'wall' });
  });
}

function ceiling(b: VenueBuilder) {
  b.section('ceiling', 'ceiling', () => {
    const c = b.box([13.4, .12, 10.8], [0, H + .06, 0], { surface: 'plaster', color: '#f6f3ec', rough: .95 }, { cast: false });c.userData.ceiling = true;
    // A woven drum shade over the coffee table and two flush lights.
    const rod = b.cylinder(.006, .006, .3, [.6, H - .15, -2.9], { color: '#3a3530' }, { seg: 4, cast: false });rod.userData.ceiling = true;
    const shade = b.cylinder(.42, .42, .3, [.6, H - .45, -2.9], { surface: 'linen', color: '#e9dcc2', emissive: '#ffe6bd', glow: .45, rough: .95, side: 'double' }, { open: true, seg: 28, cast: false });shade.userData.ceiling = true;
    for (const [x, z] of [[-3.4, 1.6], [3.4, 1.6]] as const) { const l = b.cylinder(.16, .16, .03, [x, H - .015, z], { color: '#fbf7ee', emissive: '#fff2dc', glow: .6 }, { seg: 20, cast: false });l.userData.ceiling = true; }
  });
}

/** The back wall: the sofa, a painting and wall lights above it, the bookcase and the sideboard. */
function backWall(b: VenueBuilder) {
  b.section('back', 'static', () => {
    const z = ROOM.minZ;
    sofa(b, .6, z + .55, 0, { seats: 3, color: LINEN, legs: WALNUT });
    painting(b, .6, 1.75, z + .02, 0, 1.6, .9, 4);
    for (const x of [-1.2, 2.4]) sconce(b, x, 1.65, z + .01, 0);
    bookshelf(b, -4.4, z + .22, 0, 2.2, 2.4);
    // The sideboard with a lamp, a vase and a stack of books.
    b.box([1.8, .75, .45], [4.6, .42, z + .25], WALNUT, { round: .01 });
    for (const dx of [-.6, 0, .6]) b.box([.56, .6, .01], [4.6 + dx, .44, z + .48], { surface: 'walnut', color: '#8a6648', rough: .45 }, { cast: false });
    for (const dx of [-.8, .8]) b.box([.04, .05, .4], [4.6 + dx, .025, z + .25], { color: '#2b2723' });
    b.solid(4.6, z + .25, 1.8, .45, .8, { id: 'sideboard' });
    tableLamp(b, 5.15, .8, z + .25);vase(b, 4.2, .8, z + .25, '#6c8a8f', .36);
    b.box([.3, .06, .22], [3.9, .83, z + .28], { color: '#a4553f', rough: .8 });b.box([.28, .05, .2], [3.9, .885, z + .28], { color: '#e3d6bd', rough: .8 });
    plant(b, 2.9, z + .45, 1.3, { color: '#c9b9a0', rough: .6 });
  });
}

/** The seating group: the rug, the coffee table, a two-seat sofa and an armchair facing each other across it. */
function seating(b: VenueBuilder) {
  b.section('seating', 'static', () => {
    rug(b, .6, -3.1, 5.2, 3.2, 'carpet-sand');
    coffeeTable(b, .6, -2.9, 0, 1.4, .75, { surface: 'oak', color: '#cdb594', rough: .45 });
    sofa(b, -1.9, -2.9, Math.PI / 2, { seats: 2, color: SAGE, legs: WALNUT });
    armchair(b, 3.1, -2.9, -Math.PI / 2, { color: OAT, surface: 'linen' });
    // Cups on the coffee table.
    for (const [x, z] of [[.95, -2.75], [1.15, -3.05]] as const) { b.cylinder(.045, .04, .09, [x, .49, z], { color: '#f2eee6', rough: .35 }, { seg: 14, cast: false });b.cylinder(.04, .04, .005, [x, .53, z], { color: '#6b4a32', rough: .3 }, { seg: 14, cast: false }); }
    // A side table and lamp beside the armchair.
    b.cylinder(.24, .24, .03, [3.3, .55, -4.1], WALNUT, { seg: 20 });b.cylinder(.025, .025, .55, [3.3, .27, -4.1], WALNUT, { seg: 8 });b.cylinder(.18, .18, .02, [3.3, .01, -4.1], WALNUT, { seg: 16 });
    b.solid(3.3, -4.1, .5, .5, .6, { id: 'side-table' });
  });
}

/** East: the TV on its media unit, framed prints, a basket of throws by the door. */
function east(b: VenueBuilder) {
  b.section('east', 'static', () => {
    const x = ROOM.maxX, z = -2.9;
    b.box([.45, .5, 2.4], [x - .25, .27, z], WALNUT, { round: .01 });for (const dz of [-.8, 0, .8]) b.box([.01, .36, .74], [x - .475, .28, z + dz], { surface: 'walnut', color: '#8a6648', rough: .45 }, { cast: false });
    b.solid(x - .25, z, .45, 2.4, .55, { id: 'media-unit' });
    // The TV on the wall, a soundbar, a plant and a speaker.
    b.box([.05, .9, 1.6], [x - .04, 1.35, z], SCREEN);b.box([.01, .84, 1.54], [x - .07, 1.35, z], { color: '#1a2630', emissive: '#22323e', glow: .25, rough: .1 }, { cast: false });
    b.box([.1, .08, 1], [x - .3, .57, z], { color: '#26282b', rough: .6 });
    plant(b, x - .3, z - 1.55, .8, { color: '#e8e2d6', rough: .35 });
    b.box([.24, .7, .24], [x - .3, .35, z + 1.55], { color: '#2d2f33', rough: .6 });b.solid(x - .3, z + 1.55, .26, .26, .7, { id: 'speaker' });
    // Framed prints by the door.
    for (const [zz, y, seed] of [[.4, 1.7, 7], [1.6, 1.55, 11]] as const) painting(b, x - .02, y, zz, -Math.PI / 2, .55, .7, seed);
    // A basket of throws.
    b.cylinder(.26, .22, .42, [x - .4, .21, 4.6], { color: '#b89a6e', rough: .95 }, { seg: 18 });b.box([.4, .18, .3], [x - .4, .46, 4.6], { surface: 'linen', color: '#9fb2a5', rough: .95 }, { round: .06, cast: false });
    b.solid(x - .4, 4.6, .55, .55, .5, { id: 'basket' });
  });
}

/** West: curtains at the windows, the reading corner. */
function west(b: VenueBuilder) {
  b.section('west', 'static', () => {
    const x = ROOM.minX;
    for (const zc of [-2.6, 1.2]) {
      b.cylinder(.015, .015, 2.6, [x + .2, 2.55, zc], { color: '#3a3530', metal: .6, rough: .4 }, { rx: Math.PI / 2, seg: 6, cast: false });
      for (const s of [-1, 1]) {
        const g = new THREE.PlaneGeometry(.55, 2.35, 8, 1);const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 22) * .04);
        g.rotateY(Math.PI / 2);g.translate(x + .18, 1.33, zc + s * 1.18);g.computeVertexNormals();b.mesh(g, CURTAIN, { cast: false });
      }
    }
    // The reading corner by the front window.
    armchair(b, -5.4, 3.6, 2.4, { color: '#c7a98a', surface: 'velvet' });
    floorLamp(b, -5.9, 4.6);
    b.cylinder(.22, .22, .03, [-4.4, .5, 4.4], WALNUT, { seg: 20 });b.cylinder(.025, .025, .5, [-4.4, .25, 4.4], WALNUT, { seg: 8 });b.cylinder(.16, .16, .02, [-4.4, .01, 4.4], WALNUT, { seg: 16 });
    b.box([.22, .04, .16], [-4.4, .535, 4.4], { color: '#2d4a63', rough: .7 }, { ry: .4, cast: false });
    b.solid(-4.4, 4.4, .45, .45, .55, { id: 'side-table' });
    plant(b, -6, -4.6, 1.6, { color: '#c9b9a0', rough: .6 });
  });
}

/** Front: a console with photos and a mirror. */
function front(b: VenueBuilder) {
  b.section('front', 'static', () => {
    const z = ROOM.maxZ;
    b.box([1.6, .06, .35], [1.6, .82, z - .2], WALNUT);for (const dx of [-.72, .72]) b.box([.04, .8, .3], [1.6 + dx, .4, z - .2], WALNUT);
    b.solid(1.6, z - .2, 1.6, .35, .85, { id: 'console' });
    for (const [dx, h] of [[-.4, .22], [.1, .18], [.45, .26]] as const) { b.box([.16, h, .02], [1.6 + dx, .85 + h / 2, z - .25], { color: '#3a3530', rough: .4 }, { rx: -.12, cast: false });b.box([.12, h - .05, .005], [1.6 + dx, .85 + h / 2, z - .26], { color: '#d8cfc0', rough: .8 }, { rx: -.12, cast: false }); }
    const m = new THREE.CircleGeometry(.45, 32);m.rotateY(Math.PI);m.translate(1.6, 1.7, z - .03);b.mesh(m, { color: '#c9d3d6', rough: .02, metal: 1, env: 1.6 }, { cast: false });
    const ring = new THREE.TorusGeometry(.46, .025, 8, 40);ring.translate(1.6, 1.7, z - .03);b.mesh(ring, { color: '#b08d4c', rough: .3, metal: .8 }, { cast: false });
    plant(b, 5.8, z - .6, 1.4, { color: '#e8e2d6', rough: .35 });
  });
}

/** Outside the west windows: the lawn, a hedge, a fence and trees in daylight. */
function outside(b: VenueBuilder) {
  b.section('outside', 'static', () => {
    b.box([14, .04, 40], [-13.6, -.04, 0], GRASS, { cast: false });
    b.box([1.6, .04, 40], [-7.4, -.02, 0], { surface: 'paving', color: '#cfc6b4', rough: .8 }, { cast: false });
    for (let z = -18; z <= 18; z += 2) b.box([.08, 1.6, 1.9], [-17, .8, z], { surface: 'oak', color: '#a7896a', rough: .8 }, { cast: false });
    b.box([1, 1.1, 30], [-15.5, .55, 0], { surface: 'hedge', color: '#4d7a3e', rough: 1 }, { cast: false, round: .2 });
    for (const [x, z, r] of [[-12, -8, 2.2], [-14, 5, 2.6], [-11, 12, 1.8]] as const) { b.cylinder(.14, .2, 2.6, [x, 1.3, z], { color: '#5b4a3c', rough: .95 }, { seg: 10 });b.sphere(r, [x, 3.4 + r * .5, z], { surface: 'leaves', color: '#6c9254', rough: .95 }, { cast: false, scale: [1, .85, 1] }); }
    b.box([.02, 12, 60], [-19, 6, 0], DAY, { cast: false, receive: false });
  });
}
