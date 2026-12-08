/**
 * The lakeside sets, built in code for Studio's `campsite` and `mountain-lake`. Both share the lake, its shore and the
 * woods; each has its own camp or lookout.
 *
 * Plan (metres, Studio's frame; the lake is -Z beyond the shore, as Studio's swimmers, boats and maps expect):
 * - The lake: open water from the shore out 320 m, the far shore and its hills beyond. Boats run out from x ±14.
 * - The shore: a band of pebbles, a timber jetty, a boat; pines and broadleaf trees on both sides of the camp.
 * - A gravel road east–west at z 24 (vehicles), a footpath from it down to the camp, a path along the shore.
 * - Campsite (shore z -14, golden hour): a campfire with log seats and camp chairs, a dome tent and a canvas tent,
 *   a picnic table, lanterns and string lights, a canoe pulled up on the pebbles.
 * - Mountain lake (shore z -9, clear day): a lookout deck with benches facing the water, a lakeshore trail, picnic
 *   tables, a trail board and a cairn; snow-capped peaks across the lake.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { bench, car, tree } from './furniture';
import { sign } from './harbour';
import { fern, log, pine } from './forest';

type LakeId = 'campsite' | 'mountain-lake';

const MEADOW: Look = { surface: 'grass', color: '#6f8a4c', rough: 1 };
const PEBBLES: Look = { surface: 'gravel', color: '#a59c8b', rough: 1 };
const PEBBLES_WET: Look = { surface: 'gravel', color: '#7d766a', rough: .5 };
const EARTH: Look = { surface: 'gravel', color: '#9c8364', rough: 1 };
const GRAVEL: Look = { surface: 'gravel', color: '#b5aa96', rough: 1 };
const LAKEBED: Look = { color: '#2f4a4a', rough: 1 };
const TIMBER: Look = { surface: 'deck', color: '#8f7454', rough: .9 };
const TIMBER_LIGHT: Look = { surface: 'deck', color: '#b0916a', rough: .85 };
const ROCK: Look = { color: '#8b8a80', rough: 1, flat: true };
const ROCK_DARK: Look = { color: '#6f6e66', rough: 1, flat: true };
const IRON: Look = { color: '#2f3133', rough: .6, metal: .5 };
const GLOW: Look = { color: '#ffe2b0', emissive: '#ffcf86', glow: 2.2 };

const rand = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;return x - Math.floor(x); };

export function buildLake(id: LakeId, opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder(id);
  const camp = id === 'campsite', shore = camp ? -14 : -9;
  const planting: { x: number; z: number; radius: number }[] = [];
  ground(b, shore);
  lake(b, shore, camp);
  road(b, camp);
  woods(b, shore, planting, camp);
  if (camp) campsite(b, shore);else lookout(b, shore);
  const mountains = camp ? farHills(b, shore) : peaks(b, shore);
  b.water.push({ minX: -300, maxX: 300, minZ: shore - 320, maxZ: shore });
  b.regions.push(
    { id: 'lake-road', kind: 'road', bounds: [-170, 21.5, 170, 26.5], y: 0 },
    { id: 'camp-path', kind: 'walkway', bounds: [-1.2, shore + 4, 1.2, 21.5], y: 0 },
    camp ? { id: 'shore-path', kind: 'walkway', bounds: [-60, shore + 1.6, 60, shore + 3.4], y: 0 } : { id: 'lakeshore-trail', kind: 'walkway', bounds: [-170, shore + 6.1, 170, shore + 7.9], y: 0 },
  );
  b.finish(opts.compact !== false);
  const g = b.group;
  if (camp) sun(g);
  g.userData.performanceBounds = { minX: -180, maxX: 180, minZ: -180, maxZ: 180 };
  g.userData.waterAreas = b.water.map((w) => ({ ...w }));
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  g.userData.plantingSites = planting;
  if (mountains.length) g.userData.mountainBounds = mountains;
  // Haze starts further out than other outdoor sets, so the far shore and the peaks stay in view.
  g.userData.viewDistance = camp ? [160, 900] : [220, 1100];
  return b;
}

/** Meadow from the shore inland, the pebble beach, the far shore across the lake. */
function ground(b: VenueBuilder, shore: number) {
  b.box([900, .06, 460], [0, -.04, shore + 230], MEADOW, { cast: false });
  b.box([900, .03, 3.4], [0, -.01, shore + 1.7], PEBBLES, { cast: false });
  b.box([900, .02, 1.2], [0, -.035, shore + .2], PEBBLES_WET, { cast: false });
  // The far shore, beyond the open water.
  b.box([900, .06, 300], [0, -.04, shore - 320 - 150], MEADOW, { cast: false });
  // Pebbles and stones along the water's edge.
  for (let i = 0; i < 120; i++) {
    const x = -60 + rand(i) * 120, z = shore + .3 + rand(i + 7) * 3;
    if (Math.abs(x) < 1.6) continue;
    b.sphere(.05 + rand(i + 3) * .12, [x, .01, z], i % 3 ? ROCK : ROCK_DARK, { scale: [1.3, .5, 1], seg: 6, cast: false });
  }
}

/** The water: a calm surface over a dark bed, out to the far shore. */
function lake(b: VenueBuilder, shore: number, camp: boolean) {
  b.section('lake', 'static', () => {
    b.box([900, .02, 320], [0, -.6, shore - 160], LAKEBED, { cast: false });
    b.box([900, .02, 321], [0, -.06, shore - 160.5], { surface: 'water', color: camp ? '#86a1a0' : '#4f8f9c', rough: .04, metal: .1, opacity: .88, clear: true, normal: .3, env: 1.6 }, { cast: false, receive: false });
  });
}

/** The gravel road at z 24 and the path from it down to the shore. */
function road(b: VenueBuilder, camp: boolean) {
  b.section('road', 'static', () => {
    b.box([340, .03, 5], [0, -.015, 24], GRAVEL, { cast: false });
    for (const z of [21.3, 26.7]) b.box([340, .01, .5], [0, 0, z], { surface: 'grass', color: '#7c8f55', rough: 1 }, { cast: false });
    b.box([2.4, .03, 36], [0, -.012, 3.5], EARTH, { cast: false });
    // A sign at the turning: two posts and a board.
    for (const x of [2.3, 4.7]) b.box([.14, 2, .14], [x, 1, 19.6], TIMBER);
    b.box([2.8, .7, .08], [3.5, 1.65, 19.6], TIMBER);
    b.panel(2.6, .5, [3.5, 1.65, 19.65], sign(camp ? 'LAKESIDE CAMP' : 'LAKE TRAIL', '#4d5f44'), 0);
    b.solid(3.5, 19.6, 2.8, .3, 2, { id: 'sign' });
    // A car left in a bay off the road.
    b.box([6, .03, 4], [-12, -.01, 30], GRAVEL, { cast: false });
    car(b, -12, 30, Math.PI / 2, camp ? '#6d7f86' : '#8a7f6a', 'suv');
  });
}

/** Woods either side of the camp and behind it, clear of the paths, the road and the shore. */
function woods(b: VenueBuilder, shore: number, planting: { x: number; z: number; radius: number }[], camp: boolean) {
  b.section('woods', 'static', () => {
    let n = 0;
    const clear = (x: number, z: number) =>
      z < shore + 4 || Math.abs(z - 24) < 6 || (Math.abs(x) < 3.5 && z < 22) || (Math.abs(x) < 11 && z < 5) || Math.hypot(x + 12, z - 30) < 6 || Math.hypot(x - 3.5, z - 19.6) < 3 ||
      (!camp && (Math.hypot(x - 9, z - shore - 10) < 3.5 || Math.hypot(x - 13.5, z - shore - 13.2) < 3.5 || (x > -14 && x < 18 && z < shore + 20)));
    const place = (x: number, z: number, near: boolean) => {
      if (clear(x, z)) return;
      const k = n++, h = near ? 9 + rand(k) * 6 : 12 + rand(k) * 7, broad = near && rand(k + 3) < .35;
      if (broad) tree(b, x, z, h * .75, k);else pine(b, x, z, h, k);
      planting.push({ x, z, radius: broad ? h * .75 * .3 : h * .26 });
    };
    for (let gx = -60; gx <= 60; gx += 6) for (let gz = shore + 4; gz <= 70; gz += 6) place(gx + (rand(gx * 3 + gz) - .5) * 3.6, gz + (rand(gx + gz * 7) - .5) * 3.6, true);
    for (let gx = -170; gx <= 170; gx += 15) for (let gz = shore + 6; gz <= 170; gz += 15) {
      if (Math.abs(gx) <= 62 && gz <= 72) continue;
      place(gx + (rand(gx * 5 + gz) - .5) * 6, gz + (rand(gx + gz * 11) - .5) * 6, false);
    }
    // Ferns and low bushes at the edge of the woods.
    for (let i = 0; i < 70; i++) {
      const side = i % 2 ? 1 : -1, x = side * (14 + rand(i + 11) * 30), z = shore + 4 + rand(i + 21) * 40;
      if (clear(x, z)) continue;
      if (i % 3) fern(b, x, z, .5 + rand(i + 31) * .4, i);
      else { const r = .5 + rand(i + 41) * .5;b.sphere(r, [x, r * .45, z], { color: camp ? '#4a6a35' : '#3d6230', rough: 1 }, { scale: [1.3, .8, 1.1], seg: 9 }); }
    }
  });
}

/** A folding camp chair: a frame, a sagging canvas seat and back, arm rests; a seat facing yaw. */
function campChair(b: VenueBuilder, x: number, z: number, yaw: number, cloth: string) {
  b.at(x, 0, z, yaw, () => {
    for (const sx of [-.27, .27]) {
      b.box([.025, .5, .025], [sx, .25, .2], IRON, { rx: -.35 });b.box([.025, .5, .025], [sx, .25, -.2], IRON, { rx: .35 });
      b.box([.03, .03, .5], [sx, .62, 0], IRON);
    }
    b.box([.52, .05, .44], [0, .42, 0], { surface: 'linen', color: cloth, rough: .95 });
    b.box([.52, .5, .04], [0, .72, -.24], { surface: 'linen', color: cloth, rough: .95 }, { rx: -.18 });
    b.seat(0, .45, .02, 0);b.solid(0, 0, .6, .6, .9, { id: 'camp-chair' });
  });
}

/** A picnic table with a bench either side. */
function picnicTable(b: VenueBuilder, x: number, z: number, yaw: number) {
  b.at(x, 0, z, yaw, () => {
    for (let i = 0; i < 4; i++) b.box([1.9, .05, .2], [0, .75, -.31 + i * .207], TIMBER_LIGHT);
    for (const s of [-1, 1]) {
      b.box([1.9, .05, .28], [0, .45, s * .66], TIMBER_LIGHT);
      for (const dx of [-.75, .75]) b.box([.08, .82, .08], [dx, .38, s * .22], TIMBER, { rx: s * .55 });
      for (const dx of [-.42, .42]) b.seat(dx, .47, s * .66, s < 0 ? 0 : Math.PI);
    }
    b.solid(0, 0, 1.9, 1.7, .8, { id: 'picnic-table' });
  });
}

/** A rowing boat or canoe: a hull turned about its keel, a seat or two. */
function boat(b: VenueBuilder, x: number, y: number, z: number, yaw: number, len: number, hull: string, canoe: boolean) {
  b.at(x, y, z, yaw, () => {
    const w = canoe ? .42 : .7, g = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    g.scale(w, canoe ? .34 : .42, len / 2);g.translate(0, canoe ? .3 : .4, 0);b.mesh(g, { color: hull, rough: .6, side: 'double' });
    const rim = new THREE.TorusGeometry(1, .03, 6, 32);rim.rotateX(Math.PI / 2);rim.scale(w, 1, len / 2);rim.translate(0, canoe ? .3 : .4, 0);b.mesh(rim, TIMBER, { cast: false });
    for (const t of canoe ? [-.25, .25] : [-.35, .1]) b.box([w * 1.7, .04, .2], [0, canoe ? .22 : .3, t * len], TIMBER_LIGHT, { cast: false });
    if (!canoe) for (const s of [-1, 1]) b.box([.04, .04, 1.8], [s * .5, .42, .1], TIMBER, { ry: s * .25, cast: false });
    else b.box([.08, .03, 1.3], [.18, .32, .1], TIMBER_LIGHT, { ry: .1, cast: false });
  });
  b.solid(x, z, Math.abs(Math.sin(yaw)) * len + .8, Math.abs(Math.cos(yaw)) * len + .8, .6, { id: 'boat' });
}

/** A timber jetty from the shore out over the water, posts down into the lake. */
function jetty(b: VenueBuilder, x: number, shore: number, len: number, w: number) {
  b.section('jetty', 'static', () => {
    const z0 = shore + 1.2, z1 = shore - len, n = Math.round((z0 - z1) / .3);
    for (let i = 0; i < n; i++) b.box([w, .05, .26], [x, .005, z0 - .15 - i * .3], TIMBER_LIGHT, { cast: false });
    for (const sx of [-w / 2 + .08, w / 2 - .08]) b.box([.12, .12, z0 - z1], [x + sx, -.09, (z0 + z1) / 2], TIMBER, { cast: false });
    for (let z = z0 - .4; z > z1; z -= 2.4) for (const sx of [-w / 2, w / 2]) b.cylinder(.09, .09, .74, [x + sx, -.26, z], TIMBER, { seg: 8 });
    // Mooring posts at the end.
    for (const sx of [-w / 2, w / 2]) b.cylinder(.1, .1, .9, [x + sx, .2, z1 + .2], TIMBER, { seg: 8 });
  });
}

/** The camp at golden hour: campfire, seats, tents, a picnic table, lights, a canoe and the jetty. */
function campsite(b: VenueBuilder, shore: number) {
  const fx = 0, fz = -3;
  b.section('campfire', 'static', () => {
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2;b.sphere(.17, [fx + Math.cos(a) * .72, .06, fz + Math.sin(a) * .72], i % 2 ? ROCK : ROCK_DARK, { scale: [1.2, .7, 1], seg: 7 }); }
    b.cylinder(.62, .62, .02, [fx, .01, fz], { color: '#2e2925', rough: 1 }, { seg: 20, cast: false });
    for (let i = 0; i < 4; i++) log(b, .06, .8, fx, .1 + (i % 2) * .08, fz, i * Math.PI / 4);
    for (const [dx, dz, h, s] of [[0, 0, .7, .22], [.12, .08, .5, .15], [-.13, -.05, .45, .14], [.02, -.14, .4, .12]] as const) {
      const c = new THREE.ConeGeometry(s, h, 7);c.translate(fx + dx, .16 + h / 2, fz + dz);b.mesh(c, s > .2 ? { color: '#ff8a1e', emissive: '#ff6a00', glow: 1.1 } : { color: '#ffd060', emissive: '#ffb020', glow: 1.3 }, { cast: false });
    }
    b.solid(fx, fz, 1.7, 1.7, .4, { id: 'campfire' });
    // Two logs and two camp chairs round the fire, all facing it.
    for (const [a, kind] of [[Math.PI * .15, 'log'], [Math.PI * .85, 'log'], [Math.PI * 1.35, 'chair'], [Math.PI * 1.65, 'chair']] as const) {
      const r = kind === 'log' ? 2.4 : 2.2, x = fx + Math.cos(a) * r, z = fz + Math.sin(a) * r;
      if (kind === 'log') {
        log(b, .24, 1.9, x, .24, z, -a + Math.PI / 2);
        for (const t of [-.45, .45]) { const sx = x + Math.sin(a) * t, sz = z - Math.cos(a) * t;b.seat(sx, .48, sz, Math.atan2(fx - sx, fz - sz)); }
        b.solid(x, z, 1.4, 1.4, .48, { id: 'log-seat' });
      } else campChair(b, x, z, Math.atan2(fx - x, fz - z), a < Math.PI * 1.5 ? '#6f8a8c' : '#b9935f');
    }
    // Firewood stacked by the fire, a kettle on a stone.
    for (let i = 0; i < 9; i++) log(b, .07, .7, 3.6 + (i % 3) * .15, .07 + Math.floor(i / 3) * .13, -4.8 + (i % 3) * .14 - .14, Math.PI / 2);
    b.solid(3.75, -4.8, .9, .8, .4, { id: 'firewood' });
    b.cylinder(.11, .13, .16, [fx + 1.1, .2, fz + .3], IRON, { seg: 14 });
  });
  b.section('tents', 'static', () => {
    // A dome tent: a low dome, a fly over it, the door facing the fire.
    b.at(-7, 0, -1.6, 1.25, () => {
      const g = new THREE.SphereGeometry(1.4, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);g.scale(1.25, .8, 1);b.mesh(g, { surface: 'linen', color: '#7f9a7a', rough: .9 });
      for (const a of [Math.PI / 4, -Math.PI / 4]) { const p = new THREE.TorusGeometry(1.42, .025, 6, 24, Math.PI);p.scale(1.25, .8, 1);p.rotateY(a);b.mesh(p, { color: '#d9c9a5', rough: .7 }, { cast: false }); }
      const door = new THREE.CircleGeometry(.6, 16, 0, Math.PI);door.translate(0, 0, 1.39);b.mesh(door, { color: '#3d4a3c', rough: 1 }, { cast: false });
      b.solid(0, 0, 3.4, 2.7, 1.15, { id: 'dome-tent' });
    });
    // A canvas ridge tent on the east side, its front flaps tied back.
    b.at(7.2, 0, -.6, -Math.PI / 2 - .2, () => {
      const tri = new THREE.Shape([new THREE.Vector2(-1.3, 0), new THREE.Vector2(1.3, 0), new THREE.Vector2(0, 1.9)]);
      const g = new THREE.ExtrudeGeometry(tri, { depth: 3, bevelEnabled: false });g.translate(0, 0, -1.5);b.mesh(g, { surface: 'linen', color: '#d8c7a2', rough: .95 });
      const mouth = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-.7, 0), new THREE.Vector2(.7, 0), new THREE.Vector2(0, 1.45)]));mouth.translate(0, .01, 1.505);b.mesh(mouth, { color: '#4a4034', rough: 1 }, { cast: false });
      for (const s of [-1, 1]) b.box([.5, 1.5, .03], [s * .9, .74, 1.55], { surface: 'linen', color: '#cbb994', rough: .95 }, { ry: s * .5, cast: false });
      for (const z of [-1.55, 1.6]) b.cylinder(.03, .03, 2, [0, 1, z], TIMBER, { seg: 6 });
      for (const z of [-1.5, 1.5]) for (const s of [-1, 1]) b.box([.012, .012, 1.6], [s * 1.6, .55, z], { color: '#e9e0cc' }, { rz: s * .7, cast: false });
      b.solid(0, 0, 2.8, 3.2, 1.9, { id: 'ridge-tent' });
    });
  });
  b.section('camp', 'static', () => {
    picnicTable(b, 6.5, -7.4, .25);
    // A cool box and packs by the table.
    b.box([.6, .4, .4], [5, .2, -6], { color: '#8fb0b4', rough: .5 }, { round: .05 });b.box([.62, .06, .42], [5, .42, -6], { color: '#e9e5da', rough: .5 }, { round: .03 });
    b.box([.36, .55, .24], [-5.3, .28, 0], { color: '#6c7f63', rough: .9 }, { round: .08, ry: .4 });
    // Lanterns on posts, string lights between two poles over the fire.
    for (const [x, z] of [[-3.6, -6.2], [3.8, 1.6]] as const) {
      b.box([.1, 1.9, .1], [x, .95, z], TIMBER);b.box([.4, .05, .05], [x + .18, 1.85, z], TIMBER);
      b.box([.16, .22, .16], [x + .32, 1.62, z], GLOW, { cast: false });b.box([.2, .03, .2], [x + .32, 1.75, z], IRON, { cast: false });
      b.solid(x, z, .3, .3, 1.9, { id: 'lantern-post' });
    }
    const ends = [[-5.5, -7.5], [5.5, 1.8]] as const;
    for (const [x, z] of ends) { b.cylinder(.05, .06, 3.2, [x, 1.6, z], TIMBER, { seg: 8 });b.solid(x, z, .25, .25, 3.2, { id: 'light-pole' }); }
    for (let i = 1; i < 24; i++) {
      const t = i / 24, x = ends[0][0] + (ends[1][0] - ends[0][0]) * t, z = ends[0][1] + (ends[1][1] - ends[0][1]) * t, y = 3.1 - Math.sin(t * Math.PI) * .7;
      b.sphere(.05, [x, y, z], GLOW, { seg: 6, cast: false });
    }
    // A canoe pulled up on the pebbles, paddles across it.
    boat(b, 21, 0, shore + 1.6, 1.3, 4.6, '#c98f5e', true);
  });
  jetty(b, -9, shore, 11, 1.8);
  boat(b, -7.6, -.03, shore - 6.5, .05, 3.6, '#9fb5b2', false);
}

/** The lookout: a deck with benches facing the water, a lakeshore trail, picnic tables, a trail board, a cairn. */
function lookout(b: VenueBuilder, shore: number) {
  b.section('lookout', 'static', () => {
    const x0 = -7, x1 = -1, z0 = shore + .4, z1 = shore + 4.4, y = .03;
    b.box([x1 - x0, .08, z1 - z0], [(x0 + x1) / 2, y - .04, (z0 + z1) / 2], TIMBER_LIGHT, { cast: false });
        // Rails on the water side and the ends; steps up on the land side.
    b.box([x1 - x0, .08, .08], [(x0 + x1) / 2, 1.3, z0 + .05], TIMBER);b.box([x1 - x0, .05, .05], [(x0 + x1) / 2, .8, z0 + .05], TIMBER, { cast: false });
    for (let x = x0 + .05; x <= x1; x += 1) b.box([.08, 1, .08], [x, .8, z0 + .05], TIMBER);
    for (const x of [x0 + .05, x1 - .05]) { b.box([.08, .08, z1 - z0], [x, 1.3, (z0 + z1) / 2], TIMBER);for (const z of [z0 + 1.4, z0 + 2.8]) b.box([.08, 1, .08], [x, .8, z], TIMBER); }
    b.solid((x0 + x1) / 2, z0 + .05, x1 - x0, .2, 1.3, { id: 'deck-rail', kind: 'wall' });
    for (const x of [x0 + .05, x1 - .05]) b.solid(x, (z0 + z1) / 2, .2, z1 - z0, 1.3, { id: 'deck-rail', kind: 'wall' });
    // Two benches on the deck, facing the lake.
    for (const x of [-5.5, -2.5]) b.at(0, y, 0, 0, () => bench(b, x, z0 + 1.3, Math.PI));
    b.regions.push({ id: 'lookout-deck', kind: 'court', bounds: [x0 + .2, z0 + 1.6, x1 - .2, z1 - .2], y: 0 });
    // The lakeshore trail.
    b.box([340, .03, 1.8], [0, -.012, shore + 7], EARTH, { cast: false });
    // A trail board by the path.
    b.at(2.6, 0, shore + 5.4, -.3, () => {
      for (const sx of [-.6, .6]) b.box([.12, 1.7, .12], [sx, .85, 0], TIMBER);
      b.box([1.5, 1, .06], [0, 1.25, 0], TIMBER);b.box([1.6, .1, .5], [0, 1.82, 0], TIMBER);
      const face = new THREE.MeshStandardMaterial({ color: '#d9d0b6', roughness: .9 });b.panel(1.3, .8, [0, 1.25, .035], face, 0);
      b.box([.9, .38, .01], [-.1, 1.3, .04], { color: '#6f9aa3', rough: .9 }, { cast: false });b.box([.7, .05, .012], [.05, 1.02, .042], { color: '#7a6a4f' }, { cast: false });
      b.solid(0, 0, 1.6, .5, 1.9, { id: 'trail-board' });
    });
    picnicTable(b, 9, shore + 10, .2);picnicTable(b, 13.5, shore + 13.2, -.35);
    // A cairn of stacked stones on the shore.
    for (let i = 0; i < 6; i++) b.sphere(.34 - i * .045, [-11.5, .16 + i * .2, shore + 2.2], i % 2 ? ROCK : ROCK_DARK, { scale: [1.3, .6, 1.1], seg: 7 });
    b.solid(-11.5, shore + 2.2, .8, .8, 1.2, { id: 'cairn' });
    // Boulders along the shore, wildflowers in the meadow.
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1, x = side * (13 + rand(i + 61) * 40), z = shore + .5 + rand(i + 71) * 3;
      const r = .4 + rand(i + 81) * .7;b.sphere(r, [x, r * .3, z], i % 3 ? ROCK : ROCK_DARK, { scale: [1.4, .75, 1.1], seg: 8 });
      if (r > .8) b.solid(x, z, r * 2.6, r * 2.2, r * .9, { id: 'boulder' });
    }
    for (let i = 0; i < 160; i++) {
      const x = -30 + rand(i + 201) * 60, z = shore + 9 + rand(i + 211) * 10;
      if (Math.abs(x) < 2 || (x > 6 && x < 16)) continue;
      b.sphere(.05, [x, .06, z], { color: ['#f1e9c9', '#c9b4dc', '#f0d27a', '#e8b8c0'][i % 4], rough: .8 }, { seg: 5, cast: false });
    }
  });
  jetty(b, 6, shore, 10, 1.6);
  boat(b, 7.7, -.03, shore - 6.2, 0, 3.6, '#b9c7c2', false);
}

/** Snow-capped peaks across the lake, wooded foothills at their feet. */
function peaks(b: VenueBuilder, shore: number) {
  const bounds: { minX: number; maxX: number; minZ: number; maxZ: number }[] = [];
  b.section('mountains', 'static', () => {
    for (let i = 0; i < 7; i++) {
      const radius = 70 + (i % 3) * 22, height = 90 + ((i * 5) % 7) * 16, x = (i - 3) * 95, z = -480 - (i % 2) * 40;
      const g = new THREE.ConeGeometry(radius, height, 9);g.rotateY(i);g.translate(x, height / 2 - .5, z);b.mesh(g, { color: i % 2 ? '#7f8783' : '#8f948b', rough: 1, flat: true }, { cast: false });
      const capH = height * .3, cap = new THREE.ConeGeometry(radius * .3 * 1.02, capH, 9);cap.rotateY(i);cap.translate(x, height - capH / 2 - .4, z);b.mesh(cap, { color: '#f1f2ee', rough: .8, flat: true }, { cast: false });
      bounds.push({ minX: x - radius, maxX: x + radius, minZ: z - radius, maxZ: z + radius });
    }
    farWoods(b, shore);
  });
  return bounds;
}

/** Low wooded hills across the lake for the campsite: no peaks, just the far woods in the evening haze. */
function farHills(b: VenueBuilder, shore: number) {
  b.section('far-hills', 'static', () => {
    for (let i = 0; i < 8; i++) b.sphere(80 + (i % 3) * 25, [(i - 3.5) * 110, -20, -470 - (i % 2) * 30], { color: i % 2 ? '#56684c' : '#4b5e46', rough: 1 }, { scale: [1.4, .5, 1], seg: 14, cast: false });
    farWoods(b, shore);
  });
  return [];
}

/** A line of trees along the far shore. */
function farWoods(b: VenueBuilder, shore: number) {
  for (let i = 0; i < 70; i++) {
    const x = -300 + i * 8.6 + rand(i + 300) * 4, z = shore - 326 - rand(i + 310) * 14, h = 10 + rand(i + 320) * 8;
    const c = new THREE.ConeGeometry(h * .26, h * .8, 7);c.translate(x, h * .5, z);b.mesh(c, { color: i % 3 ? '#3c5a3a' : '#33503a', rough: 1 }, { cast: false });
  }
}

/** The low evening sun over the lake. */
function sun(group: THREE.Group) {
  const disc = new THREE.Mesh(new THREE.SphereGeometry(16, 24, 12), new THREE.MeshBasicMaterial({ color: '#ffd9a0', fog: false }));
  disc.position.set(80, 14, -460);disc.name = 'sun';group.add(disc);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(32, 24, 12), new THREE.MeshBasicMaterial({ color: '#ffc890', transparent: true, opacity: .25, fog: false, depthWrite: false }));
  halo.position.copy(disc.position);group.add(halo);
}
