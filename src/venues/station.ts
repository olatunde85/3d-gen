/**
 * The railway station, built in code for Studio's `train-platform`: a long platform under a steel and glass canopy,
 * two tracks sunk below it, a regional train waiting at the far platform, the ticket hall behind and the city beyond.
 *
 * Plan (metres, Studio's frame; +Z is the ticket hall and the street, the tracks lie to -Z):
 * - Platform 1, level with the ground (y 0), x -45…45, z -4…9; its edge at z -4, the yellow line at z -3.45 (an unseen
 *   barrier stops anyone walking off). The track bed is 1.1 m down: track 1 at z -6.2, track 2 at z -11.2.
 * - Platform 2 across the tracks, z -18.6…-13.6, with a shelter; the train stands at track 2, x -31…31.
 * - The canopy over platform 1 (z -3…8, 4.4 m up) on columns along z 3.4; the clock and the departure boards hang
 *   under it. Benches face the tracks along z 1.4; the open platform x -5…5, z -3…3 is kept clear for the cast.
 * - The ticket hall z 9…17 (doors at x 0), the forecourt z 17…23, the street (vehicles) z 23…31.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { bench, lampPost, plant, IRON } from './furniture';
import { sign } from './harbour';

const PAVING: Look = { surface: 'paving', color: '#c9c6bd', rough: .85 };
const CONCRETE: Look = { surface: 'concrete', color: '#b7b3aa', rough: .85 };
const EDGE: Look = { surface: 'concrete', color: '#e6e2d8', rough: .7 };
const YELLOW: Look = { color: '#e3c14a', rough: .7 };
const BALLAST: Look = { surface: 'gravel', color: '#8d877d', rough: 1 };
const SLEEPER: Look = { surface: 'concrete', color: '#9a958c', rough: .9 };
const RAIL: Look = { color: '#8f8f8d', rough: .35, metal: .8 };
const STEEL: Look = { color: '#3f4a52', rough: .45, metal: .6 };
const STEEL_LIGHT: Look = { color: '#d4d7d6', rough: .4, metal: .5 };
const BRICK: Look = { surface: 'brick', color: '#b07c62', rough: .9 };
const GLASS: Look = { color: '#b9ccd2', rough: .05, metal: .2, opacity: .25, clear: true };
const ROOF_GLASS: Look = { color: '#d6e4e8', rough: .1, metal: .1, opacity: .35, clear: true, side: 'double' };
const ASPHALT: Look = { surface: 'asphalt', color: '#5d6163', rough: .9 };
const LAWN: Look = { surface: 'grass', color: '#7d9a5a', rough: 1 };
const GLOW: Look = { color: '#fff3dc', emissive: '#ffe6b8', glow: 1.5 };
const TRAIN_WHITE: Look = { color: '#eef0ee', rough: .35, metal: .2 };
const TRAIN_TEAL: Look = { color: '#1f6f78', rough: .4, metal: .2 };
const TRAIN_GREY: Look = { color: '#4d5458', rough: .5, metal: .3 };
const TRAIN_GLASS: Look = { color: '#3d5662', rough: .05, metal: .4, opacity: .85, clear: true };

const BED = -1.1, TRACKS = [-6.2, -11.2];

export function buildStation(opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder('train-platform');
  ground(b);tracks(b);platform(b);canopy(b);farPlatform(b);train(b, TRACKS[1], -31, 3);hall(b);street(b);city(b);
  b.regions.push(
    { id: 'platform', kind: 'court', bounds: [-5, -3, 5, 3], y: 0 },
    { id: 'platform-walk', kind: 'walkway', bounds: [-42, -1.6, 42, 0], y: 0 },
    { id: 'forecourt-walk', kind: 'walkway', bounds: [-40, 18, 40, 20.5], y: 0 },
    { id: 'station-street', kind: 'road', bounds: [-44, 24, 44, 30], y: 0 },
  );
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.performanceBounds = { minX: -180, maxX: 180, minZ: -180, maxZ: 180 };
  g.userData.waterAreas = [];
  // Maps cover platform 1, the forecourt and the street; the tracks and platform 2 are scenery.
  g.userData.roomBounds = { minX: -44.5, maxX: 44.5, minZ: -3.95, maxZ: 31 };
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

/** Ground beyond the station: grass verges, the cutting's walls down to the track bed. */
function ground(b: VenueBuilder) {
  b.section('ground', 'static', () => {
    for (const [x0, z0, x1, z1] of [[-400, -400, 400, -40], [-400, -40, -60, 9], [60, -40, 400, 9]] as const)
      b.box([x1 - x0, .06, z1 - z0], [(x0 + x1) / 2, -.03, (z0 + z1) / 2], LAWN, { cast: false });
    // Beyond platform 2, a strip of grass up to the boundary fence.
    b.box([120, .06, 21.4], [0, -.03, -29.3], LAWN, { cast: false });
    for (let x = -59; x <= 59; x += 2.5) b.box([.06, 1.8, .06], [x, .9, -22], STEEL);
    b.box([118, 1.7, .02], [0, .9, -22], { color: '#56626a', rough: .6, opacity: .35, side: 'double' }, { cast: false });
    b.solid(0, -22, 118, .2, 1.8, { id: 'fence', kind: 'wall' });
  });
}

/** The track bed: ballast, sleepers, rails, and the overhead wire masts between the tracks. */
function tracks(b: VenueBuilder) {
  b.section('tracks', 'static', () => {
    const z0 = -13.6, z1 = -4, len = 130;
    b.box([len, .1, z1 - z0], [0, BED - .05, (z0 + z1) / 2], BALLAST, { cast: false });
    // The platform walls down to the bed on both sides.
    b.box([len, -BED, .3], [0, BED / 2, z1 - .15], CONCRETE, { cast: false });b.box([len, -BED, .3], [0, BED / 2, z0 + .15], CONCRETE, { cast: false });
    for (const tz of TRACKS) {
      b.box([len, .16, 2.8], [0, BED + .05, tz], { ...BALLAST, color: '#7d776e' }, { cast: false });
      for (let x = -len / 2 + .3; x < len / 2; x += .65) b.box([.24, .14, 2.5], [x, BED + .17, tz], SLEEPER, { cast: false });
      for (const s of [-1, 1]) { b.box([len, .15, .07], [0, BED + .31, tz + s * .72], RAIL, { cast: false });b.box([len, .02, .14], [0, BED + .245, tz + s * .72], RAIL, { cast: false }); }
    }
    // Masts and the contact wires above each track.
    for (let x = -60; x <= 60; x += 20) {
      b.box([.22, 7.2, .22], [x, BED + 3.6, -8.7], STEEL);b.box([.12, .12, 7.2], [x, BED + 6.6, -8.7], STEEL);
      for (const tz of TRACKS) b.box([.05, .5, .05], [x, BED + 6.3, tz], STEEL);
    }
    for (const tz of TRACKS) b.box([len, .025, .025], [0, BED + 6.05, tz], { color: '#2b2f31', rough: .5, metal: .6 }, { cast: false });
    // A signal at the east end of platform 1.
    b.box([.14, 3.2, .14], [44, BED + 1.6, -4.6], STEEL);b.box([.4, .9, .25], [44, BED + 3.4, -4.6], { color: '#22272a', rough: .4 });
    b.sphere(.09, [44, BED + 3.62, -4.46], { color: '#7cf0a0', emissive: '#40e080', glow: 2 }, { seg: 8, cast: false });
  });
}

/** Platform 1: paving, the white edge stones, the yellow line and tactile strip, benches, bins, lamps. */
function platform(b: VenueBuilder) {
  b.section('platform', 'static', () => {
    b.box([90, .05, 13], [0, -.025, 2.5], PAVING, { cast: false });
    b.box([90, .06, .5], [0, .0, -3.75], EDGE, { cast: false });
    b.box([90, .012, .1], [0, .032, -3.45], YELLOW, { cast: false });b.box([90, .01, .55], [0, .028, -3.05], { surface: 'concrete', color: '#d9c98e', rough: .9 }, { cast: false });
    // An unseen barrier at the edge: no one walks off the platform.
    const guard = b.box([90, 1.1, .1], [0, .45, -4.05], { color: '#000000', opacity: 0, clear: true }, { cast: false, receive: false });
    guard.material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });guard.userData.keep = true;
    for (const x of [-30, -22, -14, -7.5, 7.5, 14, 22, 30]) bench(b, x, 1.4, Math.PI);
    for (const x of [-18, 18]) { b.cylinder(.22, .22, .9, [x, .45, 2.4], STEEL, { seg: 14 });b.cylinder(.24, .24, .06, [x, .92, 2.4], STEEL_LIGHT, { seg: 14 });b.solid(x, 2.4, .5, .5, .95, { id: 'bin' }); }
    // Platform number signs on posts at both ends.
    for (const x of [-38, 38]) {
      b.box([.1, 2.6, .1], [x, 1.3, 1], STEEL);b.panel(1.6, .5, [x, 2.4, 1.06], sign('PLATFORM 1', '#1f4f5a'));b.panel(1.6, .5, [x, 2.4, .94], sign('PLATFORM 1', '#1f4f5a'), Math.PI);
      b.solid(x, 1, .2, .2, 2.6, { id: 'sign-post', kind: 'wall' });
    }
    // Ticket machines and a coffee kiosk against the hall wall.
    for (const x of [-10.5, -9.4]) { b.box([.8, 1.8, .6], [x, .9, 8.4], STEEL_LIGHT, { round: .05 });b.box([.5, .4, .02], [x, 1.35, 8.09], { color: '#2b5b70', emissive: '#3c86a8', glow: .6 }, { cast: false });b.solid(x, 8.4, .8, .6, 1.8, { id: 'ticket-machine' }); }
    b.at(11, 0, 7.6, 0, () => {
      b.box([3.2, 1.05, 1], [0, .52, 0], { surface: 'oak', color: '#8a6648', rough: .6 });b.box([3.3, .05, 1.1], [0, 1.07, 0], STEEL_LIGHT);
      b.box([3.4, .15, 1.6], [0, 2.7, .2], TRAIN_TEAL);b.panel(2.4, .32, [0, 2.7, 1.01], sign('COFFEE · TEA', '#1f6f78'));
      for (const sx of [-1.6, 1.6]) b.box([.08, 1.6, .08], [sx, 1.85, .9], STEEL);
      b.solid(0, 0, 3.2, 1, 1.1, { id: 'kiosk' });
    });
    for (const x of [-26, 26]) plant(b, x, 7.9, 1.4, { color: '#6b6f70', rough: .6 });
  });
}

/** The canopy: columns along the platform, steel ribs, a glass roof, hanging lights, the clock and departure boards. */
function canopy(b: VenueBuilder) {
  b.section('canopy-columns', 'static', () => {
    for (let x = -36; x <= 36; x += 8) { b.cylinder(.13, .15, 4.4, [x, 2.2, 3.4], STEEL, { seg: 12 });b.solid(x, 3.4, .35, .35, 4.4, { id: 'column', kind: 'wall' }); }
  });
  b.section('canopy', 'ceiling', () => {
    for (let x = -36; x <= 36; x += 8) {
      b.box([.16, .3, 11.4], [x, 4.42, 2.5], STEEL);
    }
    for (const z of [-3, 2.5, 8]) b.box([74, .18, .14], [0, 4.5, z], STEEL);
    b.box([74, .03, 11.2], [0, 4.62, 2.5], ROOF_GLASS, { cast: false });
    b.box([74.4, .35, .1], [0, 4.45, -3.15], STEEL_LIGHT);
    // Long lights under the ribs.
    for (let x = -32; x <= 32; x += 8) { b.box([.1, .1, 9], [x, 4.27, 2.5], STEEL);b.box([.08, .03, 8.6], [x, 4.21, 2.5], GLOW, { cast: false });for (const z of [-1.4, 6.4]) b.box([.03, .3, .03], [x, 4.45, z], STEEL); }
  });
  b.section('boards', 'static', () => {
    // The clock, two-faced, hung from the canopy.
    const cx = 4, cz = -.6;
    b.box([.04, .9, .04], [cx, 3.95, cz], STEEL);
    b.cylinder(.42, .42, .16, [cx, 3.2, cz], STEEL, { rx: Math.PI / 2, seg: 32 });
    for (const s of [-1, 1]) {
      b.cylinder(.37, .37, .01, [cx, 3.2, cz + s * .085], { color: '#f6f3ea', rough: .5 }, { rx: Math.PI / 2, seg: 32, cast: false });
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2;b.box([.025, .07, .01], [cx + Math.sin(a) * .31, 3.2 + Math.cos(a) * .31, cz + s * .093], IRON, { rz: -a, cast: false }); }
      b.box([.02, .22, .01], [cx + .07, 3.2 + .07, cz + s * .1], IRON, { rz: -.8, cast: false });b.box([.015, .3, .01], [cx - .05, 3.2 + .13, cz + s * .1], IRON, { rz: .4, cast: false });
    }
    // Departure boards facing both ways.
    const bx = -4;
    for (const dx of [-.6, .6]) b.box([.04, .8, .04], [bx + dx, 3.95, cz], STEEL);
    b.box([2.4, .7, .14], [bx, 3.2, cz], { color: '#1b2126', rough: .4 });
    for (const s of [-1, 1]) {
      b.panel(2.2, .26, [bx, 3.36, cz + s * .075], sign('10:42  NORTHGATE', '#1b2126'), s < 0 ? Math.PI : 0);
      b.panel(2.2, .22, [bx, 3.06, cz + s * .075], sign('11:05  ALDER VALE', '#1b2126'), s < 0 ? Math.PI : 0);
    }
  });
}

/** Platform 2 across the tracks: paving, an edge, a glass shelter with a bench. */
function farPlatform(b: VenueBuilder) {
  b.section('far-platform', 'static', () => {
    b.box([90, .05, 5], [0, -.025, -16.1], PAVING, { cast: false });b.box([90, .06, .5], [0, 0, -13.85], EDGE, { cast: false });
    b.box([90, .012, .1], [0, .032, -14.15], YELLOW, { cast: false });
    for (const x of [-20, 20]) {
      b.box([6, .1, 2.2], [x, 2.6, -17], STEEL);b.box([6, 2.5, .03], [x, 1.25, -18], GLASS, { cast: false });
      for (const sx of [-2.95, 2.95]) { b.box([.08, 2.6, .08], [x + sx, 1.3, -17.95], STEEL);b.box([.03, 2.5, 2], [x + sx, 1.25, -17], GLASS, { cast: false }); }
      b.box([4, .06, .45], [x, .45, -17.5], { surface: 'oak', color: '#9a7a58' });b.solid(x, -17, 6, 2.2, 2.6, { id: 'shelter', kind: 'wall' });
    }
    for (const x of [-34, -6, 6, 34]) lampPost(b, x, -17.2, 4);
  });
}

/** A regional train of `cars` carriages standing at the platform on track z, from x0 east. */
function train(b: VenueBuilder, z: number, x0: number, cars: number) {
  b.section('train', 'static', () => {
    const L = 20.4, gap = .4, h = 3.5, w = 2.9, floor = BED + 1.05;
    for (let c = 0; c < cars; c++) {
      const cx = x0 + L / 2 + c * (L + gap), first = c === 0, last = c === cars - 1;
      b.box([L - (first || last ? 1.4 : 0), h - .4, w], [cx + (first ? .7 : last ? -.7 : 0), floor + .2 + (h - .4) / 2, z], TRAIN_WHITE, { round: .2 });
      b.box([L, .45, w - .2], [cx, floor - .05, z], TRAIN_GREY);
      // Bogies on the rails.
      for (const dx of [-L / 2 + 2.6, L / 2 - 2.6]) {
        b.box([2.6, .55, 2.3], [cx + dx, BED + .65, z], { color: '#2d3133', rough: .6, metal: .4 });
        for (const ex of [-.8, .8]) for (const s of [-1, 1]) b.cylinder(.42, .42, .1, [cx + dx + ex, BED + .7, z + s * .72], { color: '#3a3d3f', metal: .6, rough: .4 }, { rx: Math.PI / 2, seg: 16 });
      }
      // A teal band under the windows, the window strip, the doors on both sides.
      for (const s of [-1, 1]) {
        b.box([L - 1.6, .32, .02], [cx, floor + 1.15, z + s * (w / 2 + .005)], TRAIN_TEAL, { cast: false });
        b.box([L - 2.4, .95, .02], [cx, floor + 1.95, z + s * (w / 2 + .01)], TRAIN_GLASS, { cast: false });
        for (const dx of [-L / 2 + 3.4, L / 2 - 3.4]) {
          b.box([1.4, 2.1, .03], [cx + dx, floor + 1.25, z + s * (w / 2 + .015)], { color: '#d8dbd8', rough: .35, metal: .2 }, { cast: false });
          b.box([.6, 1.1, .035], [cx + dx - .34, floor + 1.7, z + s * (w / 2 + .02)], TRAIN_GLASS, { cast: false });b.box([.6, 1.1, .035], [cx + dx + .34, floor + 1.7, z + s * (w / 2 + .02)], TRAIN_GLASS, { cast: false });
          b.box([.03, 2.1, .04], [cx + dx, floor + 1.25, z + s * (w / 2 + .025)], TRAIN_GREY, { cast: false });
        }
      }
      // Cab ends: a sloped nose with a wide windscreen, lamps.
      if (first || last) {
        const s = first ? -1 : 1, nx = cx + s * (L / 2 - .7);
        b.box([1.4, h - 1.6, w - .1], [nx, floor + .2 + (h - 1.6) / 2, z], TRAIN_WHITE, { round: .25 });
        b.box([1.1, 1, w - .3], [nx + s * -.1, floor + 2.3, z], TRAIN_GLASS, { rz: s * .45, cast: false });
        b.box([.06, .45, w - .2], [nx + s * .7, floor + .9, z], TRAIN_TEAL, { cast: false });
        for (const dz of [-.95, .95]) b.box([.04, .14, .34], [nx + s * .72, floor + .55, z + dz], GLOW, { cast: false });
      }
      b.box([L - 2, .25, w - .6], [cx, floor + h + .05, z], STEEL_LIGHT);
    }
    // The pantograph on the first car, reaching the wire.
    const px = x0 + 5;
    b.box([.12, 1.6, .06], [px, BED + 5.6, z], STEEL, { rz: .5 });b.box([.12, 1.4, .06], [px + .6, BED + 5.6, z], STEEL, { rz: -.5 });b.box([.1, .06, 1.6], [px + .3, BED + 6.08, z], STEEL);
  });
}

/** The ticket hall behind the platform: brick, tall arched windows, glass doors at the middle, a name board. */
function hall(b: VenueBuilder) {
  b.section('hall', 'wall', () => {
    const z0 = 9, z1 = 17, w = 48;
    b.box([w, 7, z1 - z0], [0, 3.5, (z0 + z1) / 2], BRICK);
    b.box([w + .6, .5, z1 - z0 + .6], [0, 7.2, (z0 + z1) / 2], { surface: 'concrete', color: '#e2ddd2', rough: .7 });
    b.box([w * .9, 2.6, z1 - z0 - 2], [0, 8.6, (z0 + z1) / 2], { surface: 'roof', color: '#566068', rough: .8 });
    for (const s of [-1, 1]) for (const side of [z0, z1]) for (let i = 1; i <= 4; i++) {
      const x = s * (3.8 + i * 4.6), zz = side + (side === z0 ? -.02 : .02);
      b.box([2.2, 3.6, .04], [x, 3.2, zz], GLASS, { cast: false });b.box([2.5, .2, .08], [x, 5.1, zz], { surface: 'concrete', color: '#e2ddd2' });
    }
    for (const side of [z0, z1]) {
      const zz = side + (side === z0 ? -.03 : .03);
      b.box([5, 3.4, .05], [0, 1.7, zz], { ...GLASS, color: '#a4bcc4' }, { cast: false });
      for (const dx of [-2.5, -1.25, 0, 1.25, 2.5]) b.box([.08, 3.4, .08], [dx, 1.7, zz], STEEL);
      b.box([5.4, .3, .1], [0, 3.5, zz], STEEL);
      b.panel(7, .9, [0, 5.6, zz + (side === z0 ? -.03 : .03)], sign('ALDER CROSS', '#1f4f5a'), side === z0 ? Math.PI : 0);
    }
    // The hall's clock over the street door.
    b.cylinder(.6, .6, .1, [0, 6.6, z1 + .08], { color: '#f6f3ea', rough: .5 }, { rx: Math.PI / 2, seg: 32 });
    b.solid(0, (z0 + z1) / 2, w, z1 - z0, 7, { id: 'ticket-hall', kind: 'wall' });
  });
  b.section('forecourt', 'static', () => {
    b.box([90, .05, 6], [0, -.025, 20], PAVING, { cast: false });
    for (const s of [-1, 1]) b.box([21, .05, 8], [s * 34.5, -.025, 13], PAVING, { cast: false });
    for (const x of [-16, -8, 8, 16]) lampPost(b, x, 22.4, 4.2);
    for (const x of [-30, 30]) { for (let i = 0; i < 5; i++) b.box([.05, .7, .6], [x - 1.2 + i * .6, .35, 21.6], STEEL);b.solid(x, 21.6, 3, .7, .8, { id: 'bike-rack' }); }
  });
}

/** The street in front of the hall: asphalt, kerbs, a crossing, lane markings. */
function street(b: VenueBuilder) {
  b.section('street', 'static', () => {
    b.box([200, .04, 8], [0, -.04, 27], ASPHALT, { cast: false });
    b.box([200, .12, .2], [0, .04, 23.1], EDGE, { cast: false });b.box([200, .12, .2], [0, .04, 30.9], EDGE, { cast: false });
    for (let x = -96; x <= 96; x += 6) b.box([3, .012, .12], [x, -.015, 27], { color: '#e9e4d0', rough: .8 }, { cast: false });
    for (let i = 0; i < 7; i++) b.box([.5, .012, 7], [-3 + i * 1, -.012, 27], { color: '#ece8dc', rough: .8 }, { cast: false });
    b.box([200, .05, 6], [0, -.025, 34], PAVING, { cast: false });
  });
}

/** The city beyond the tracks and the street: blocks of offices and flats. */
function city(b: VenueBuilder) {
  b.section('city', 'static', () => {
    const looks: Look[] = [{ surface: 'concrete', color: '#c9c4ba', rough: .8 }, { surface: 'plaster', color: '#d9cdb8', rough: .9 }, { color: '#8fa3ae', rough: .2, metal: .4 }, BRICK];
    for (let i = 0; i < 18; i++) {
      const x = -110 + i * 13, h = 14 + ((i * 7) % 5) * 7, z = -48 - (i % 3) * 8;
      b.box([10, h, 10], [x, h / 2, z], looks[i % looks.length], { cast: false });
      b.box([10.2, .4, 10.2], [x, h + .2, z], { color: '#b8b3a8', rough: .8 }, { cast: false });
    }
    for (let i = 0; i < 14; i++) {
      const x = -100 + i * 15, h = 12 + ((i * 5) % 4) * 6;
      b.box([12, h, 10], [x, h / 2, 44], looks[(i + 1) % looks.length], { cast: false });
    }
  });
}
