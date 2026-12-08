/**
 * Shops built in code for Studio: the `boutique`.
 *
 * Plan (metres, Studio's frame; the floor is at y 0; the +Z side is open to the camera):
 * - The fashion boutique on a bright day, inside walls x -6…6, z -5.5…5.5, 3.4 m high. The back wall (z -5.5) carries
 *   the shop's name over arched niches of folded clothes and bags, with a dress form either side of a round display
 *   table at (0, -3.4); clothes rails at (-3.6, -2.6), (-3.6, -.4) and (3.4, .6); a shop window onto the street on the west wall with a velvet
 *   ottoman before it; two curtained fitting rooms and a full-length mirror on the east wall; the counter with a till
 *   at (4.4, 2.2) facing -X; globe pendants overhead. The open floor x -2.5…2.5, z -1…4 is kept clear.
 * Walls and ceilings are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { BRASS, GLASS } from './architecture';
import { plant, vase } from './furniture';
import { sign } from './harbour';

const BOUNDS = { minX: -5.7, maxX: 5.7, minZ: -5.2, maxZ: 5.5 };

export function buildShop(id: 'boutique', opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder(id);
  boutique(b);
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = BOUNDS;
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

const air = (m: THREE.Mesh) => { m.userData.ceiling = true;return m; };
function wallRun(b: VenueBuilder, name: string, size: number[], pos: number[], look: Look, run?: () => void) {
  b.section(name, 'wall', () => { b.box(size, pos, look);b.solid(pos[0], pos[2], size[0], size[2], size[1], { id: 'wall', kind: 'wall' });run?.(); });
}

const WALL: Look = { surface: 'plaster', color: '#f1ede6', rough: .9 };
const OAK: Look = { surface: 'oak', color: '#e6e3dc', rough: .45 };
const WHITE: Look = { color: '#f4f2ee', rough: .4 };
const CLOTHES = ['#e9e2d3', '#2f3a4a', '#b98f6a', '#8c9a8f', '#d8cfc2', '#4a4f57', '#c9b8a6'];
const cloth = (c: string): Look => ({ surface: 'linen', color: c, rough: 1 });

/** A rail of hanging clothes along X, centred at (x, z). */
function rail(b: VenueBuilder, x: number, z: number, w: number, seed: number) {
  b.cylinder(.018, .018, w, [x, 1.62, z], BRASS, { rz: Math.PI / 2, seg: 8 });
  for (const dx of [-w / 2, w / 2]) { b.cylinder(.018, .018, 1.62, [x + dx, .81, z], BRASS, { seg: 8 });b.box([.04, .03, .5], [x + dx, .015, z], BRASS); }
  const n = Math.floor((w - .3) / .2);
  for (let i = 0; i < n; i++) {
    const h = .8 + ((i * 7 + seed) % 5) * .1, c = CLOTHES[(i * 3 + seed) % CLOTHES.length];
    const gx = x - w / 2 + .25 + i * (w - .5) / (n - 1);
    b.box([.07, h, .46], [gx, 1.5 - h / 2, z], cloth(c), { round: .03 });
    b.box([.05, .12, .4], [gx, 1.5, z], cloth(c), { round: .03 });
    b.box([.015, .015, .42], [gx, 1.56, z], { color: '#b08d4c', rough: .4 });
    b.box([.012, .06, .012], [gx, 1.59, z], BRASS);
  }
  b.solid(x, z, w, .5, 1.7, { id: 'rail' });
}

/** A dress form on a brass stand, wearing a dress. */
function dressForm(b: VenueBuilder, x: number, z: number, color: string) {
  b.cylinder(.2, .22, .03, [x, .015, z], BRASS, { seg: 20 });b.cylinder(.015, .015, .9, [x, .45, z], BRASS, { seg: 8 });
  b.lathe([[0, 0], [.38, 0], [.26, .45], [.15, .62], [.17, .82], [.13, .9], [.05, .95], [0, .95]], [x, .6, z], cloth(color), 24);
  b.cylinder(.03, .03, .08, [x, 1.59, z], BRASS, { seg: 8 });
  b.solid(x, z, .7, .7, 1.6, { id: 'dress-form' });
}

function boutique(b: VenueBuilder) {
  const H = 3.4;
  b.section('floor', 'static', () => {
    b.box([12.4, .05, 11.4], [0, -.025, 0], { surface: 'travertine', color: '#dcdcda', rough: .35 }, { cast: false });
    b.cylinder(1.8, 1.8, .01, [0, .006, -3.4], { surface: 'linen', color: '#d9d2c6', rough: 1 }, { seg: 40, cast: false });
  });
  wallRun(b, 'wall-back', [12.4, H, .2], [0, H / 2, -5.6], WALL, () => {
    b.panel(3.2, .5, [0, 2.95, -5.48], sign('ATELIER NOVA', '#3a3d42'));
    // Arched niches with shelves of folded clothes and bags.
    for (const cx of [-3.6, 3.6]) {
      const niche: Look = { color: '#d6cbbb', rough: .8 };
      b.box([1.8, 2.2, .04], [cx, 1.3, -5.48], niche);
      b.cylinder(.9, .9, .04, [cx, 2.4, -5.48], niche, { rx: Math.PI / 2, seg: 32 });
      b.box([.06, 2.2, .3], [cx - .93, 1.3, -5.35], WHITE);b.box([.06, 2.2, .3], [cx + .93, 1.3, -5.35], WHITE);
      for (const y of [.6, 1.2, 1.8]) {
        b.box([1.6, .03, .4], [cx, y, -5.3], OAK);
        for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) b.box([.36, .07, .3], [cx - .5 + k * .5, y + .05 + j * .075, -5.3], cloth(CLOTHES[(k + j * 2 + Math.round(y * 5)) % CLOTHES.length]), { round: .02 });
      }
    }
    // The round display table with folded tops, bags and a vase.
    b.cylinder(.75, .75, .05, [0, .78, -3.4], OAK, { seg: 40 });b.cylinder(.22, .3, .76, [0, .38, -3.4], WHITE, { seg: 24 });
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .4;b.box([.32, .06, .26], [Math.cos(a) * .45, .835, -3.4 + Math.sin(a) * .45], cloth(CLOTHES[k + 1]), { round: .02, ry: a }); }
    vase(b, 0, .805, -3.4, '#d9d4c8', .3);
    b.solid(0, -3.4, 1.5, 1.5, .85, { id: 'display' });
    dressForm(b, -1.6, -4.6, '#2f3a4a');dressForm(b, 1.6, -4.6, '#c9b8a6');
    // Bags on white plinths.
    for (const [x, h, c] of [[-5.1, .9, '#6b4a36'], [5.1, .7, '#d0b07a']] as const) {
      b.box([.5, h, .5], [x, h / 2, -4.7], WHITE);b.box([.32, .24, .14], [x, h + .12, -4.7], { surface: 'leather', color: c, rough: .5 }, { round: .03 });
      b.cylinder(.08, .08, .01, [x, h + .26, -4.7], BRASS, { rx: Math.PI / 2, seg: 12, open: true });
      b.solid(x, -4.7, .5, .5, h, { id: 'plinth' });
    }
  });
  wallRun(b, 'wall-west', [.2, .5, 11.4], [-6.1, .25, 0], WALL, () => {
    // The shop window onto the street.
    b.box([.2, .6, 11.4], [-6.1, H - .3, 0], WALL);
    for (const z of [-4.6, 4.6]) b.box([.2, H - 1.1, 2.2], [-6.1, .5 + (H - 1.1) / 2, z], WALL);
    b.box([.04, H - 1.1, 7], [-6.1, .5 + (H - 1.1) / 2, 0], { ...GLASS, opacity: .08 }, { cast: false });
    for (const z of [-3.5, -1.17, 1.17, 3.5]) b.box([.08, H - 1.1, .06], [-6.04, .5 + (H - 1.1) / 2, z], { color: '#2a2c2f', rough: .4, metal: .6 });
    // The street outside: the pavement and the buildings opposite.
    b.box([16, .05, 40], [-14.2, -.1, 0], { surface: 'paving', color: '#d6d3cc' }, { cast: false });
    b.box([.05, 14, 40], [-22, 7, 0], { color: '#d8cdbd', rough: .9 }, { cast: false });
    for (let k = 0; k < 7; k++) for (const y of [1.6, 4.6, 7.6]) b.box([.06, 1.8, 1.4], [-21.96, y, -15 + k * 5], { color: y < 2 ? '#3d4a52' : '#6d7d88', rough: .2, metal: .2 }, { cast: false });
    b.box([.05, 30, 80], [-30, 12, 0], { color: '#cfe0ea', emissive: '#d8e9f2', glow: .8 }, { cast: false });
    // The ottoman by the window.
    b.cylinder(.45, .45, .42, [-4.6, .21, 1.4], { surface: 'velvet', color: '#8c9a8f', rough: .85 }, { seg: 28 });
    b.seat(-4.6, .44, 1.4, Math.PI / 2);b.solid(-4.6, 1.4, .9, .9, .45, { id: 'ottoman' });
    plant(b, -5.3, -2.6, 1.7);
  });
  wallRun(b, 'wall-east', [.2, H, 11.4], [6.1, H / 2, 0], WALL, () => {
    // Two fitting rooms behind linen curtains on brass rods.
    for (const z of [-3.4, -1.6]) {
      b.box([1.3, 2.4, .05], [5.35, 1.2, z - .85], WHITE);
      b.cylinder(.015, .015, 1.7, [4.72, 2.35, z], BRASS, { rx: Math.PI / 2, seg: 8 });
      for (let k = 0; k < 5; k++) b.box([.06, 2.25, .34], [4.72 + (k % 2) * .05, 1.2, z - .7 + k * .35], cloth('#d8cfc2'), { round: .02 });
    }
    b.box([1.3, 2.4, .05], [5.35, 1.2, -.75], WHITE);
    b.solid(5.35, -2.5, 1.3, 3.5, 2.4, { id: 'fitting-rooms', kind: 'wall' });
    // The full-length mirror.
    b.box([.05, 2, .85], [5.98, 1.1, .8], BRASS);b.box([.01, 1.9, .75], [5.95, 1.1, .8], { color: '#eef2f2', emissive: '#c9d3d6', glow: .3, rough: .05, metal: .6, env: 1.5 });
    // The counter with the till, tissue paper and a shopping bag.
    b.box([.7, 1, 2], [4.4, .5, 2.2], OAK, { round: .01 });b.box([.76, .04, 2.06], [4.4, 1.02, 2.2], { surface: 'marble', rough: .2 });
    b.solid(4.4, 2.2, .7, 2, 1.05, { id: 'counter' });
    b.box([.3, .2, .25], [4.45, 1.14, 2.6], { color: '#2a2c2f', rough: .4 }, { rx: -.2 });
    b.box([.34, .42, .14], [4.4, 1.25, 1.6], { color: '#e9e2d3', rough: .8 });
    b.cylinder(.05, .05, .2, [4.4, 1.56, 1.6], { color: '#2a2c2f' }, { rz: Math.PI / 2, seg: 8, open: true });
    plant(b, 5.4, 4.6, 1.5);
  });
  b.section('ceiling', 'ceiling', () => {
    air(b.box([12.4, .2, 11.4], [0, H + .1, 0], { surface: 'plaster', color: '#f6f2ea', rough: .9 }, { cast: false }));
    for (const [x, z] of [[-3.6, -2.6], [0, -3.4], [3.6, -2.6], [0, .6]] as const) {
      air(b.box([.01, .9, .01], [x, H - .45, z], BRASS, { cast: false }));
      air(b.sphere(.2, [x, H - 1.1, z], { color: '#fbf6ec', emissive: '#ffeac8', glow: 1.1 }, { seg: 18, cast: false }));
    }
  });
  b.section('rails', 'static', () => {
    rail(b, -3.6, -2.6, 2.2, 1);rail(b, 3.4, .6, 1.6, 4);
    rail(b, -3.6, -.4, 2.2, 3);
  });
  b.regions.push({ id: 'shop-floor', kind: 'court', bounds: [-2.5, -1, 2.5, 4], y: 0 });
}
