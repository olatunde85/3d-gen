/**
 * The elevator: a roomy passenger lift in an office tower, doors open onto its landing, built in code for Studio's
 * `elevator` set.
 *
 * Plan (metres, Studio's frame; the floor is at y 0; the car x -1.6…1.6, z -1.4…1.4, 2.6 m high; the landing outside
 * it z 1.4…5.4):
 * - The car: brushed steel walls with walnut panels, a mirror on the back wall over a handrail, handrails along the
 *   sides, a lit ceiling, a stone floor; the button panel by the door on the east side, the floor display over it.
 * - The front (z 1.4): the doors slid open (opening x -.75….75); the car is cut away when it stands between the
 *   camera and the cast.
 * - The landing: stone floor and pale walls, the call buttons and floor number beside the doors, a plant, a bench.
 * Walls are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { plant } from './furniture';
import { sign } from './harbour';

const CAR = { minX: -1.6, maxX: 1.6, minZ: -1.4, maxZ: 1.4 }, H = 2.6, LH = 3.2, OPEN = .75;

const STONE: Look = { surface: 'marble-grey', color: '#c8c6c0', rough: .25 };
const STEEL: Look = { surface: 'brushed', color: '#b9bec2', rough: .3, metal: .85 };
const DARK_STEEL: Look = { surface: 'brushed', color: '#6f767b', rough: .35, metal: .8 };
const WALNUT: Look = { surface: 'walnut', color: '#8a6a50', rough: .35 };
const MIRROR: Look = { color: '#aebbc2', rough: .06, metal: .55, env: 1.6 };
const LANDING: Look = { surface: 'plaster', color: '#e9e5dc', rough: .85 };
const DARK: Look = { color: '#1e2124', rough: .4 };

export function buildElevator(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('elevator');
  floor(b);
  car(b);
  doors(b);
  landing(b);
  b.regions.push({ id: 'elevator-car', kind: 'court', bounds: [-1.2, -1.0, 1.2, 1.2], y: 0 }, { id: 'landing', kind: 'walkway', bounds: [-.7, 1.4, .7, 5], y: 0 });
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: -3.4, maxX: 3.4, minZ: CAR.minZ + .05, maxZ: 5.3 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

function floor(b: VenueBuilder) {
  b.box([3.2, .1, 2.8], [0, -.05, 0], STONE, { cast: false });
  b.box([7, .1, 4], [0, -.05, 3.4], { surface: 'marble-grey', color: '#d8d5cd', rough: .3 }, { cast: false });
  // The sill between car and landing.
  b.box([1.6, .012, .12], [0, .006, CAR.maxZ], DARK_STEEL, { cast: false });
}

/** The car's walls: steel frames with walnut panels, the mirror and rails, the lit ceiling. */
function car(b: VenueBuilder) {
  const { minX, maxX, minZ, maxZ } = CAR, w = maxX - minX, d = maxZ - minZ;
  b.section('wall-back', 'wall', () => {
    const z = minZ - .05;
    b.box([w + .2, H, .1], [0, H / 2, z], STEEL);
    b.box([w - .5, 1.3, .02], [0, 1.6, minZ + .01], MIRROR, { cast: false });
    for (const y of [.94, 2.26]) b.box([w - .4, .05, .03], [0, y, minZ + .02], DARK_STEEL, { cast: false });
    b.box([w - .2, .4, .02], [0, .45, minZ + .01], WALNUT, { cast: false });
    rail(b, [minX + .2, .9, minZ + .07], [maxX - .2, .9, minZ + .07], true);
    b.solid(0, z, w + .2, .1, H, { id: 'wall', kind: 'wall' });
  });
  for (const side of [-1, 1]) b.section(side < 0 ? 'wall-west' : 'wall-east', 'wall', () => {
    const x = side * (maxX + .05), inner = side * maxX;
    b.box([.1, H, d + .1], [x, H / 2, 0], STEEL);
    for (const z of [-.7, .5]) b.box([.02, 1.7, z < 0 ? 1.1 : .9], [inner - side * .01, 1.25, z], WALNUT, { cast: false });
    b.box([.02, .06, d - .1], [inner - side * .015, .3, 0], DARK_STEEL, { cast: false });
    rail(b, [inner - side * .07, .9, minZ + .2], [inner - side * .07, .9, maxZ - .35], false);
    b.solid(x, 0, .1, d + .1, H, { id: 'wall', kind: 'wall' });
  });
  b.section('ceiling', 'ceiling', () => {
    const air = (m: THREE.Object3D) => { m.userData.ceiling = true;return m; };
    air(b.box([w + .2, .1, d + .1], [0, H + .05, 0], DARK_STEEL, { cast: false }));
    air(b.box([w - .4, .02, d - .4], [0, H - .01, 0], { color: '#f6f4ee', emissive: '#fff6e6', glow: .9 }, { cast: false }));
    for (let x = -1.2; x <= 1.21; x += .4) air(b.box([.02, .03, d - .4], [x, H - .03, 0], STEEL, { cast: false }));
    air(b.box([7, .1, 4], [0, LH + .05, 3.4], { color: '#f2f0ea', rough: .9 }, { cast: false }));
    for (const x of [-1.8, 1.8]) air(b.cylinder(.12, .12, .02, [x, LH - .01, 3.4], { color: '#fbf7ee', emissive: '#fff4de', glow: 1.2 }, { seg: 16, cast: false }));
  });
}

function rail(b: VenueBuilder, a: number[], c: number[], alongX: boolean) {
  const len = alongX ? c[0] - a[0] : c[2] - a[2], mid = [(a[0] + c[0]) / 2, a[1], (a[2] + c[2]) / 2];
  b.cylinder(.02, .02, len, mid, STEEL, { seg: 10, ...(alongX ? { rz: Math.PI / 2 } : { rx: Math.PI / 2 }) });
  for (const p of [a, c]) b.box(alongX ? [.03, .03, .08] : [.08, .03, .03], [p[0] + (alongX ? 0 : (a[0] > 0 ? .04 : -.04)), p[1], p[2] + (alongX ? -.04 : 0)], STEEL, { cast: false });
}

/** The front of the car: the door jambs, the doors slid open into them, the button panel and the display. */
function doors(b: VenueBuilder) {
  b.section('wall-front', 'wall', () => {
    const z = CAR.maxZ, jamb = (CAR.maxX - OPEN);
    for (const s of [-1, 1]) {
      b.box([jamb, H, .12], [s * (OPEN + jamb / 2), H / 2, z], STEEL);
      // The door leaves, open: stacked behind the jambs.
      b.box([.78, 2.2, .03], [s * (OPEN + .4), 1.1, z - .08], DARK_STEEL, { cast: false });
    }
    b.box([w(), H - 2.2, .12], [0, 2.2 + (H - 2.2) / 2, z], STEEL);
    // The button panel on the inside of the east jamb, the floor display over the doors.
    b.at(OPEN + .4, 0, z - .065, Math.PI, () => {
      b.box([.26, .9, .01], [0, 1.3, 0], DARK);
      for (let i = 0; i < 12; i++) b.cylinder(.025, .025, .012, [-.06 + (i % 2) * .12, 1.0 + Math.floor(i / 2) * .1, .008], i === 7 ? { color: '#f2d79a', emissive: '#f2c46a', glow: 1.4 } : STEEL, { rx: Math.PI / 2, seg: 14, cast: false });
      b.box([.18, .06, .006], [0, 1.68, .008], { color: '#0d1316', emissive: '#e8a64a', glow: .3 }, { cast: false });
    });
    b.panel(.5, .14, [0, 2.4, z - .065], sign('8  ▲', '#101417'), Math.PI);
    b.solid(-(OPEN + jamb / 2), z, jamb, .12, H, { id: 'jamb', kind: 'wall' });b.solid(OPEN + jamb / 2, z, jamb, .12, H, { id: 'jamb', kind: 'wall' });
  });
}
const w = () => CAR.maxX - CAR.minX;

/** The landing outside the doors: walls, the call buttons and floor number, a plant and a bench. */
function landing(b: VenueBuilder) {
  b.section('landing-back', 'wall', () => {
    const z = CAR.maxZ + .08;
    // The wall closes to a door opening the width of the car's doors, framed in steel.
    const o = OPEN + .1, side = 3.5 - o;
    for (const s of [-1, 1]) b.box([side, LH, .14], [s * (o + side / 2), LH / 2, z], LANDING);
    b.box([2 * o, LH - 2.3, .14], [0, 2.3 + (LH - 2.3) / 2, z], LANDING);
    for (const s of [-1, 1]) b.box([.1, 2.35, .05], [s * (o - .04), 2.35 / 2, z + .08], STEEL);
    b.box([2 * o, .1, .05], [0, 2.3, z + .08], STEEL);
    b.box([.12, .3, .02], [1.25, 1.15, z + .08], STEEL);for (const y of [1.08, 1.22]) b.cylinder(.025, .025, .012, [1.25, y, z + .095], y > 1.1 ? { color: '#f2d79a', emissive: '#f2c46a', glow: 1.2 } : STEEL, { rx: Math.PI / 2, seg: 14, cast: false });
    b.panel(.4, .4, [-1.6, 1.7, z + .075], sign('8', '#3a4248'));
    for (const s of [-1, 1]) b.solid(s * (o + side / 2), z, side, .14, LH, { id: 'wall', kind: 'wall' });
  });
  for (const side of [-1, 1]) b.section(side < 0 ? 'landing-west' : 'landing-east', 'wall', () => {
    const x = side * 3.5;
    b.box([.14, LH, 4], [x, LH / 2, 3.4], LANDING);b.box([.02, .1, 4], [x - side * .08, .05, 3.4], { color: '#7c7a74', rough: .5 }, { cast: false });
    b.solid(x, 3.4, .14, 4, LH, { id: 'wall', kind: 'wall' });
  });
  b.section('landing', 'static', () => {
    plant(b, -2.9, 2.2, 1.5, { color: '#2e3134', rough: .4 });
    b.box([1.4, .06, .45], [2.7, .45, 3.6], WALNUT, { ry: Math.PI / 2 });for (const z of [3.05, 4.15]) b.box([.4, .42, .06], [2.7, .21, z], DARK_STEEL);
    b.seat(2.75, .5, 3.3, -Math.PI / 2);b.seat(2.75, .5, 3.9, -Math.PI / 2);
    b.solid(2.7, 3.6, .45, 1.4, .5, { id: 'bench' });
  });
}
