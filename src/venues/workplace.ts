/**
 * Workplaces built in code for Studio: the executive `office`.
 *
 * Plan (metres, Studio's frame; the floor is at y 0, high above the street; the +Z side is open to the camera):
 * - The executive office, inside walls x -7…7, z -6…6, 3.4 m high. A glass wall along z -6 onto the city by day;
 *   the walnut desk at (-2.6, -3.6) faces the room with the executive chair behind it and two visitors' chairs in
 *   front; a sofa, armchairs and a low table to the east; walnut panelling with a painting and a credenza on the west
 *   wall; bookshelves and the door on the east wall; a rug, a floor lamp, plants, recessed lights.
 *   The open floor x -1…3.5, z -1.5…3.5 is kept clear for the cast; people walk along z 4…5.
 * Walls and ceilings are cut away when they stand between the camera and the cast.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { GLASS } from './architecture';
import { armchair, BRASS, bookshelf, chair, coffeeTable, desk, floorLamp, painting, plant, rug, sofa, vase } from './furniture';

type WorkplaceId = 'office';

export function buildWorkplace(id: WorkplaceId, opts: { compact?: boolean } = {}) {
  const b = new VenueBuilder(id);
  office(b);
  b.finish(opts.compact !== false);
  const g = b.group;
  g.userData.roomBounds = { minX: -6.7, maxX: 6.7, minZ: -5.7, maxZ: 6 };
  g.userData.viewDistance = [120, 900];
  g.userData.spatialRegions = b.regions.map((r) => ({ ...r }));
  return b;
}

const air = (m: THREE.Mesh) => { m.userData.ceiling = true;return m; };
function wallRun(b: VenueBuilder, name: string, size: number[], pos: number[], look: Look, run?: () => void) {
  b.section(name, 'wall', () => { b.box(size, pos, look);b.solid(pos[0], pos[2], size[0], size[2], size[1], { id: 'wall', kind: 'wall' });run?.(); });
}
const rand = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;return x - Math.floor(x); };

// ——— The executive office ———

const OH = 3.4;
const WALNUT: Look = { surface: 'walnut', rough: .45 };
const PAINT: Look = { surface: 'plaster', color: '#e4ded3', rough: .9 };
const FRAME: Look = { color: '#2a2c2f', rough: .4, metal: .6 };

function office(b: VenueBuilder) {
  b.section('floor', 'static', () => {
    b.box([14.4, .05, 12.4], [0, -.025, 0], { surface: 'linen', color: '#77726b', rough: 1 }, { cast: false });
  });
  // The glass wall onto the city: a low sill, mullions, a transom.
  wallRun(b, 'wall-back', [14.4, .3, .25], [0, .15, -6.1], FRAME, () => {
    b.box([14, OH - .3, .04], [0, .3 + (OH - .3) / 2, -6.06], GLASS, { cast: false });
    for (let x = -7; x <= 7; x += 1.75) b.box([.07, OH, .1], [x, OH / 2, -6.02], FRAME);
    b.box([14.4, .06, .1], [0, 2.6, -6.02], FRAME);
  });
  wallRun(b, 'wall-west', [.2, OH, 12.4], [-7.1, OH / 2, 0], PAINT, () => {
    // Walnut panelling, a painting, a credenza with books and a vase.
    for (let z = -5.4; z <= 5.4; z += .9) b.box([.04, 2.4, .86], [-6.98, 1.2, z], WALNUT);
    painting(b, -6.94, 1.75, .4, Math.PI / 2, 1.6, 1.1, 21);
    b.box([.5, .75, 2.4], [-6.7, .375, -3.6], WALNUT);b.box([.52, .03, 2.44], [-6.7, .765, -3.6], { surface: 'marble-black', rough: .25 });
    for (let i = 0; i < 4; i++) b.box([.22, .26 - i * .02, .04], [-6.7, .9 - i * .01, -4.4 + i * .05], { color: ['#2f4050', '#7a6a58', '#3f4a3c', '#c9bda5'][i], rough: .7 });
    vase(b, -6.7, .78, -2.8, '#c9bda5', .45);
    b.solid(-6.7, -3.6, .5, 2.4, .8, { id: 'credenza' });
  });
  wallRun(b, 'wall-east', [.2, OH, 12.4], [7.1, OH / 2, 0], PAINT, () => {
    // The door in a walnut frame.
    b.box([.06, 2.3, 1.05], [6.97, 1.15, 4], WALNUT);b.box([.08, .06, 1.2], [6.96, 2.33, 4], FRAME);
    b.cylinder(.02, .02, .14, [6.9, 1.05, 3.6], BRASS, { rz: Math.PI / 2, seg: 8 });
  });
  b.section('ceiling', 'ceiling', () => {
    air(b.box([14.4, .2, 12.4], [0, OH + .1, 0], { surface: 'plaster', color: '#f2f0ea', rough: .9 }, { cast: false }));
    for (const x of [-4.5, -1.5, 1.5, 4.5]) for (const z of [-3.5, 0, 3.5]) air(b.cylinder(.09, .09, .02, [x, OH - .01, z], { color: '#fffaf0', emissive: '#fff4e0', glow: 1 }, { seg: 14, cast: false }));
  });
  b.section('furniture', 'static', () => {
    // The desk faces the room; the executive sits behind it, visitors in front.
    rug(b, -2.6, -3, 4, 3, 'carpet-sand');
    desk(b, -2.6, -3.9, Math.PI, { w: 2.2, top: WALNUT, chairColor: '#3a2f28', screen: new THREE.MeshBasicMaterial({ color: '#4f7286' }) });
    for (const x of [-3.2, -2]) chair(b, x, -2.4, Math.PI, '#7a6a58');
    bookshelf(b, 6.78, -2.2, -Math.PI / 2, 3.2, 2.8);
    // The lounge: a sofa against the glass, armchairs, a low table.
    sofa(b, 3.4, -4.9, 0, { seats: 3, color: '#5c6b68', surface: 'linen' });
    armchair(b, 1.2, -3.2, Math.PI / 2, { color: '#8a7560', surface: 'leather' });armchair(b, 5.6, -3.2, -Math.PI / 2, { color: '#8a7560', surface: 'leather' });
    coffeeTable(b, 3.4, -3.3, 0, 1.4, .8);
    floorLamp(b, 5.9, -5.2);
    plant(b, -6.2, 5.3, 1.9);plant(b, 6.2, 5.3, 1.6);plant(b, 1.1, -5.5, 1.5);
  });
  city(b);
  b.regions.push(
    { id: 'office-floor', kind: 'court', bounds: [-1, -1.5, 3.5, 3.5], y: 0 },
    { id: 'office-walk', kind: 'walkway', bounds: [-6, 4, 6, 5], y: 0 },
  );
}

/** The city by day beyond the glass: the office is high up, towers rise round it and the streets lie far below. */
function city(b: VenueBuilder) {
  const street = -120;
  b.section('city', 'static', () => {
    b.box([1600, .1, 1000], [0, street, -500], { color: '#7d8084', rough: .95 }, { cast: false });
    b.box([1600, 400, .1], [0, street + 200, -560], { color: '#cfdbe4', emissive: '#cfdbe4', glow: .5 }, { cast: false });
    const bodies = ['#7f93a3', '#b4aea3', '#6f7f8c', '#a3a59f', '#8ea2b0'];
    let i = 0;
    for (let gx = -6; gx <= 6; gx++) for (let gz = 1; gz <= 7; gz++) {
      const x = gx * 52 + (rand(gx * 7 + gz) - .5) * 14, z = -40 - gz * 56 + (rand(gx + gz * 11) - .5) * 12;
      if (gz === 1 && Math.abs(x) < 30) continue;
      const k = rand(gx * 31 + gz * 7), h = (gz > 3 ? 90 : 50) + k * (gz > 3 ? 120 : 60), w = 18 + (i % 3) * 7, d = 18 + ((i + 1) % 3) * 7;
      b.box([w, h, d], [x, street + h / 2, z], { color: bodies[i % 5], rough: .5, metal: .2 }, { cast: false });
      for (let y = street + 4; y < street + h - 2; y += 3.6) b.box([w + .06, .5, d + .06], [x, y, z], { color: '#4a5560', rough: .25, metal: .4 }, { cast: false });
      i++;
    }
  });
}
