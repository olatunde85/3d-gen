/**
 * The football stadium, built in code for Studio's `football-stadium`, on a clear match day.
 *
 * Plan (metres, Studio's frame; the pitch is centred at the origin, its length along Z):
 * - The pitch x -34…34, z -52.5…52.5 with full markings; goals with nets at z ±52.5; corner flags.
 * - A run-off of green all round. Advertising boards along the east touchline (x 37) and behind both goals
 *   (z ±57); on the west side the two dugouts (x -38, z ±9) either side of the players' tunnel (z -2.5…2.5).
 * - Four two-tier stands of seats under cantilever roofs: west and east (fronts at x ±41), north and south (fronts at
 *   z ±61). Floodlight masts in the corners, a scoreboard over the north stand, the city beyond.
 * The pitch and the touchline in front of the dugouts are open for the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { sign } from './harbour';

const GRASS: Look = { surface: 'grass', color: '#a2ab92', rough: 1 };
const GRASS_DARK: Look = { surface: 'grass', color: '#929c83', rough: 1 };
const LINE: Look = { color: '#f2f2ea', rough: .7 };
const CONCRETE: Look = { surface: 'concrete', color: '#b9b8b2', rough: .85 };
const FASCIA: Look = { color: '#e9ebec', rough: .45, metal: .2 };
const STEEL: Look = { color: '#d8dcdf', rough: .35, metal: .7 };
const DARK: Look = { color: '#22272c', rough: .6 };
const SEAT_A: Look = { color: '#2f5d7c', rough: .5 };
const SEAT_B: Look = { color: '#e9ebec', rough: .5 };
const NET: Look = { color: '#ffffff', rough: .8, opacity: .35, side: 'double' };
const GLASS: Look = { color: '#c8dbe2', rough: .05, opacity: .3, clear: true };
const LAMP: Look = { color: '#fbfaf4', emissive: '#f6f3e6', glow: 1.2 };

export function buildStadium(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('football-stadium');
  pitch(b);goals(b);touchline(b);
  b.section('stands', 'static', () => {
    stand(b, -41, 0, Math.PI / 2, 92, true);stand(b, 41, 0, -Math.PI / 2, 92);
    stand(b, 0, -61, 0, 70);stand(b, 0, 61, Math.PI, 70);
  });
  lights(b);surroundings(b);
  b.regions.push(
    { id: 'football-pitch', kind: 'court', bounds: [-34, -52.5, 34, 52.5], y: 0 },
    { id: 'touchline', kind: 'walkway', bounds: [-37.5, -16, -34, 16], y: 0 },
  );
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.viewDistance = [220, 900];
  g.userData.performanceBounds = { minX: -40, maxX: 40, minZ: -58, maxZ: 58 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

const flat = (geom: THREE.BufferGeometry, y: number) => { geom.rotateX(-Math.PI / 2);geom.translate(0, y, 0);return geom; };

function pitch(b: VenueBuilder) {
  b.section('pitch', 'static', () => {
    b.box([84, .05, 124], [0, -.025, 0], GRASS_DARK, { cast: false });
    // Mown stripes across the pitch.
    for (let i = 0; i < 14; i++) b.box([68, .01, 7.5], [0, .005, -48.75 + i * 7.5], i % 2 ? GRASS : GRASS_DARK, { cast: false });
    const y = .015, w = .12;
    const line = (sx: number, sz: number, x: number, z: number) => b.box([sx, .006, sz], [x, y, z], LINE, { cast: false });
    for (const x of [-34, 34]) line(w, 105, x, 0);
    for (const z of [-52.5, 0, 52.5]) line(68 + w, w, 0, z);
    b.mesh(flat(new THREE.RingGeometry(9.15 - w / 2, 9.15 + w / 2, 72), y), LINE);
    b.mesh(flat(new THREE.CircleGeometry(.15, 16), y), LINE);
    for (const s of [-1, 1]) {
      const end = s * 52.5;
      // The penalty area, the goal area, the spot and the arc.
      for (const [width, depth] of [[40.32, 16.5], [18.32, 5.5]]) {
        line(width, w, 0, end - s * depth);
        for (const x of [-width / 2, width / 2]) line(w, depth, x, end - s * depth / 2);
      }
      b.mesh(flat(new THREE.CircleGeometry(.12, 16), y).translate(0, 0, end - s * 11), LINE);
      // The arc lies outside the penalty area, 9.15 m from the spot (the area's edge is 5.5 m from it).
      const half = Math.acos(5.5 / 9.15), arc = new THREE.RingGeometry(9.15 - w / 2, 9.15 + w / 2, 40, 1, s * Math.PI / 2 - half, 2 * half);
      b.mesh(flat(arc, y).translate(0, 0, end - s * 11), LINE);
      // Corner arcs and flags.
      for (const x of [-34, 34]) {
        // A flat ring's angle a lies along (cos a, -sin a) in X and Z once laid down: aim the quarter into the pitch.
        const inward = Math.atan2(s, -Math.sign(x));
        b.mesh(flat(new THREE.RingGeometry(1 - w / 2, 1 + w / 2, 12, 1, inward - Math.PI / 4, Math.PI / 2), y).translate(x, 0, end), LINE);
        b.cylinder(.02, .02, 1.5, [x, .75, end], { color: '#f2f2ea' }, { seg: 6 });
        b.box([.01, .3, .4], [x, 1.35, end - s * .2], { color: '#e0b84a', rough: .8, side: 'double' });
      }
    }
  });
}

function goals(b: VenueBuilder) {
  b.section('goals', 'static', () => {
    for (const s of [-1, 1]) {
      const z = s * 52.5, back = z + s * 2;
      for (const x of [-3.66, 3.66]) { b.cylinder(.06, .06, 2.44, [x, 1.22, z], LINE, { seg: 12 });b.cylinder(.03, .03, 2.44, [x, 1.22, back], STEEL, { seg: 8 }); }
      b.cylinder(.06, .06, 7.44, [0, 2.44, z], LINE, { rz: Math.PI / 2, seg: 12 });
      b.cylinder(.03, .03, 7.32, [0, 2.44, back], STEEL, { rz: Math.PI / 2, seg: 8 });
      for (const x of [-3.66, 3.66]) b.box([.03, .03, 2], [x, 2.44, z + s], STEEL);
      // The net: back, roof and sides.
      b.box([7.32, 2.44, .01], [0, 1.22, back], NET, { cast: false });
      b.box([7.32, .01, 2], [0, 2.44, z + s], NET, { cast: false });
      for (const x of [-3.66, 3.66]) b.box([.01, 2.44, 2], [x, 1.22, z + s], NET, { cast: false });
      b.solid(0, z + s, 7.4, 2, 2.44, { id: 'goal' });
    }
  });
}

/** Boards around the pitch, the dugouts and the tunnel. */
function touchline(b: VenueBuilder) {
  const board = sign('ARA STUDIO  ·  MATCH DAY', '#1f3a52');
  b.section('boards', 'static', () => {
    const run = (x0: number, z0: number, x1: number, z1: number) => {
      // Each board faces the pitch.
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 8), yaw = x0 === x1 ? (x0 > 0 ? -Math.PI / 2 : Math.PI / 2) : (z0 > 0 ? Math.PI : 0);
      for (let i = 0; i < n; i++) {
        const t = (i + .5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
        b.at(x, 0, z, yaw, () => { b.box([len / n - .1, .9, .2], [0, .45, -.1], DARK);b.panel(len / n - .3, .7, [0, .5, .005], board); });
      }
      b.solid((x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) || .2, Math.abs(z1 - z0) || .2, .9, { id: 'board' });
    };
    run(37, 52, 37, -52);
    for (const z of [-57, 57]) run(-30, z, 30, z);
    run(-37, -52, -37, -16);run(-37, 16, -37, 52);
  });
  b.section('dugouts', 'static', () => {
    for (const z of [-9, 9]) {
      b.at(-38.4, 0, z, Math.PI / 2, () => {
        b.box([7, .2, 2.2], [0, .1, -.3], CONCRETE);
        b.box([7.2, .08, 2.6], [0, 2.3, -.2], { color: '#d8dcdf', rough: .3, metal: .5 });
        b.box([7.2, 2.2, .06], [0, 1.2, -1.45], { color: '#2b3a48', rough: .5 });
        for (const x of [-3.6, 3.6]) b.box([.06, 2.2, 2.4], [x, 1.2, -.25], GLASS, { cast: false });
        for (let i = 0; i < 7; i++) {
          const x = -3 + i;
          for (const [row, dz, y] of [[0, .15, .2], [1, -.75, .5]] as const) {
            b.box([.5, .1, .46], [x, y + .42, dz], SEAT_A, { round: .04 });b.box([.5, .5, .08], [x, y + .72, dz - .24], SEAT_A, { round: .04, rx: -.12 });
            b.box([.06, .37, .06], [x, y + .185, dz - .05], DARK);
            if (row === 0) b.seat(x, y + .48, dz + .05, 0);
          }
        }
        b.box([7, .3, .9], [0, .35, -.75], CONCRETE);
        b.solid(0, -.3, 7.2, 2.4, 2.3, { id: 'dugout', kind: 'wall' });
      });
    }
    // The players' tunnel under the west stand, with its retractable cover.
    b.box([1.2, 3.2, 6], [-39.6, 1.6, 0], FASCIA);
    b.box([.2, 2.8, 5], [-41.6, 1.4, 0], { color: '#101417', rough: .9 });
    b.cylinder(1.6, 1.6, 5, [-38.6, .2, 0], { color: '#dfe3e6', rough: .4, opacity: .85 }, { rx: Math.PI / 2, seg: 20, open: true, cast: false });
    b.panel(3, .45, [-40.05, 3.6, 0], sign('PLAYERS', '#1f3a52'), Math.PI / 2);
  });
}

/** A two-tier stand under a cantilever roof; local +Z faces the pitch, its front edge at the origin. */
function stand(b: VenueBuilder, x: number, z: number, yaw: number, L: number, tunnel = false) {
  b.at(x, 0, z, yaw, () => {
    const blocks = Math.round(L / 9), aisle = 1.2, bw = (L - (blocks + 1) * aisle) / blocks;
    const tier = (rows: number, y0: number, z0: number, rise: number, accent: (r: number, k: number) => boolean) => {
      for (let r = 0; r < rows; r++) {
        const top = y0 + r * rise, zc = z0 - r * .8;
        b.box([L, top, .8], [0, top / 2, zc], CONCRETE, { cast: false });
        for (let k = 0; k < blocks; k++) {
          const bx = -L / 2 + aisle + bw / 2 + k * (bw + aisle), look = accent(r, k) ? SEAT_B : SEAT_A;
          b.box([bw, .07, .4], [bx, top + .42, zc + .12], look, { cast: false });
          b.box([bw, .36, .06], [bx, top + .62, zc - .14], look, { cast: false });
        }
      }
      return { top: y0 + (rows - 1) * rise, back: z0 - (rows - 1) * .8 - .4 };
    };
    b.box([L, 1.2, .3], [0, .6, -.15], FASCIA);
    const lower = tier(14, 1.4, -.75, .42, (r, k) => r >= 4 && r <= 9 && (k === 2 || k === blocks - 3));
    // The concourse fascia and its ribbon of light, then the upper tier.
    const y1 = lower.top + 3.2, z1 = lower.back - 1.2;
    b.box([L, 1.1, .4], [0, y1 - .3, lower.back + .2], FASCIA);
    b.box([L, .35, .02], [0, y1 - .3, lower.back + .41], { color: '#2b6c8f', emissive: '#3f8fb8', glow: .7 }, { cast: false });
    const upper = tier(16, y1, z1, .56, (r, k) => (r + k) % 7 === 0);
    // The back wall, the roof and its trusses, a strip of lights under the roof's front edge.
    const roofY = upper.top + 6, roofFront = -1.5, roofBack = upper.back - 1.5, depth = roofFront - roofBack;
    b.box([L + 2, roofY, .5], [0, roofY / 2, roofBack], CONCRETE);
    b.box([L + 4, .4, depth + 2], [0, roofY, (roofFront + roofBack) / 2], { color: '#eef0f1', rough: .4, metal: .3 }, { rx: -.04 });
    b.box([L + 4, .8, .3], [0, roofY + .1, roofFront - .4], FASCIA);
    b.box([L, .12, .3], [0, roofY - .5, roofFront - .2], LAMP, { cast: false });
    for (let k = 0; k <= Math.round(L / 15); k++) {
      const tx = -L / 2 + k * L / Math.round(L / 15);
      b.box([.3, .5, depth + 1.5], [tx, roofY + .7, (roofFront + roofBack) / 2], STEEL, { rx: -.04 });
    }
    for (const sx of [-1, 1]) b.box([.5, roofY, -roofBack + .5], [sx * (L / 2 + .25), roofY / 2, roofBack / 2], CONCRETE);
    // The outside: glazed concourses between vertical fins.
    for (const y of [4.2, y1 + 1.5]) b.box([L, 2.2, .1], [0, y, roofBack - .3], { color: '#9fb8c4', rough: .1, metal: .3, env: 1.2 });
    for (let k = 0; k <= Math.round(L / 3); k++) b.box([.35, roofY, .7], [-L / 2 + k * L / Math.round(L / 3), roofY / 2, roofBack - .55], FASCIA);
    if (tunnel) b.box([6, 3, .1], [0, 1.5, .01], { color: '#101417' }, { cast: false });
    b.solid(0, roofBack / 2, L + 1, -roofBack, roofY, { id: 'stand', kind: 'wall' });
  });
}

function lights(b: VenueBuilder) {
  b.section('floodlights', 'static', () => {
    for (const x of [-46, 46]) for (const z of [-66, 66]) {
      b.cylinder(.5, .9, 44, [x, 22, z], STEEL, { seg: 12 });
      b.at(x, 44, z, Math.atan2(-x, -z), () => {
        b.box([7, 4.2, .5], [0, 0, 0], { color: '#3c4650', rough: .5, metal: .4 }, { rx: .35 });
        for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) b.box([1.3, 1, .1], [-2.6 + i * 1.75, -1.2 + j * 1.25, .3 - j * .45], LAMP, { rx: .35, cast: false });
      });
      b.solid(x, z, 1.8, 1.8, 44, { id: 'mast', kind: 'wall' });
    }
    // The scoreboard over the north stand.
    b.box([20, 7, 1], [0, 30, -88], DARK);
    b.panel(19, 6.2, [0, 30, -87.45], sign('ARA  0 : 0  VISITORS', '#14202b'), 0);
  });
}

function surroundings(b: VenueBuilder) {
  b.section('city', 'static', () => {
    b.box([600, .05, 600], [0, -.08, 0], { surface: 'concrete', color: '#a9a8a2', rough: .9 }, { cast: false });
    const bodies = ['#a3aab0', '#b7b2a8', '#8e99a3', '#c2c0b8'];
    let i = 0;
    for (const [cx, cz, r] of [[0, -170, 60], [0, 170, 60], [-150, 0, 60], [150, 0, 60], [-130, -140, 40], [130, -140, 40], [-130, 140, 40], [130, 140, 40]] as const) {
      for (let k = 0; k < 4; k++) {
        const a = k * 1.7 + i, x = cx + Math.cos(a) * r * .6, z = cz + Math.sin(a) * r * .6, h = 24 + ((i * 7 + k * 13) % 5) * 12;
        b.box([22, h, 22], [x, h / 2, z], { color: bodies[(i + k) % 4], rough: .6 }, { cast: false });
      }
      i++;
    }
  });
}
