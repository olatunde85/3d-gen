/**
 * Ara Play's mission locations as Studio sets: the same layout (Play's balanced mission) and the same art
 * (locations.ts), with the main gate standing open and the land running on past the walls. At the military base an
 * access road runs south from the compound for vehicles, aircraft and long tracking shots.
 */
import type * as THREE from 'three';
import { createMission, defaultMission } from '../play/mission';
import type { LocationId } from '../play/locations';
import { dressLocation, type Theme } from './locations';
import type { VenueBuilder, Look } from './kit';
import { IRON } from './architecture';

/** Studio set id → the Play location it shows. */
export const LOCATION_SETS = {
  'military-base': 'military-base',
  'desert-outpost': 'desert-compound',
  'freight-depot': 'depot',
  'market-street': 'market-street',
  'city-block': 'urban-block',
} as const satisfies Record<string, LocationId>;
export type LocationSetId = keyof typeof LOCATION_SETS;
export const isLocationSet = (id: string): id is LocationSetId => id in LOCATION_SETS;

const ASPHALT: Look = { surface: 'asphalt', color: '#55585a', rough: .92 };
const LINE: Look = { color: '#ece7d6', rough: .7 };

export function buildLocationSet(id: LocationSetId, options: { compact?: boolean } = {}): { group: THREE.Group; bounds: { minX: number; maxX: number; minZ: number; maxZ: number } } {
  const mission = createMission({ ...defaultMission(), location: LOCATION_SETS[id] });
  // The military base's front wall has the main gateway where the access road comes in.
  const world = id === 'military-base' ? { ...mission, blocks: mission.blocks.flatMap(blk => blk.id === 'south' ? gateway(blk) : [blk]) } : mission;
  const dressed = dressLocation(world, (b, t) => {
    b.section('studio-land', 'static', () => land(b, t));
    b.section('open-gate', 'static', () => openGate(b, world.gate, world.gateWidth));
    if (id === 'military-base') { b.section('access-road', 'static', () => accessRoad(b, world.bounds.maxZ));b.section('checkpoint', 'static', () => checkpoint(b, world.bounds.maxZ)); }
  }, options.compact !== false);
  if (!dressed) throw Error(`No art for ${id}.`);
  dressed.group.name = id;
  return { group: dressed.group, bounds: world.bounds };
}

type Block = (typeof import('../play/world'))['BLOCKS'][number];
const ROAD_HALF = 4.5;
/** The front wall in two pieces either side of the road. */
function gateway(blk: Block): Block[] {
  const x0 = blk.x - blk.w / 2, x1 = blk.x + blk.w / 2, gap = ROAD_HALF + .3;
  return [{ ...blk, id: 'south-west', x: (x0 - gap) / 2, w: -gap - x0 }, { ...blk, id: 'south-east', x: (gap + x1) / 2, w: x1 - gap }];
}
/** The way in: gate posts, a raised barrier arm and a guard hut beside the road. */
function checkpoint(b: VenueBuilder, z: number) {
  const post: Look = { color: '#8c8f84', rough: .8 };
  for (const s of [-1, 1]) { b.box([.7, 3, .7], [s * (ROAD_HALF + .6), 1.5, z], post);b.box([.9, .2, .9], [s * (ROAD_HALF + .6), 3.1, z], { color: '#6f7268', rough: .8 }); }
  // The barrier, lifted.
  b.box([.3, 1.1, .3], [ROAD_HALF - .2, .55, z + 1.2], { color: '#2b2d2e', metal: .4, rough: .5 });
  for (let i = 0; i < 8; i++) b.box([.12, .7, .12], [ROAD_HALF - .2, 1.4 + i * .7, z + 1.2], i % 2 ? { color: '#c94f3b', rough: .5 } : { color: '#efece2', rough: .5 }, { cast: false });
  // The guard hut, its window to the road.
  const hx = ROAD_HALF + 3.2, hz = z + 3;
  b.box([2.6, 2.6, 2.4], [hx, 1.3, hz], { color: '#a7ad97', rough: .85 });b.box([3, .18, 2.8], [hx, 2.7, hz], { color: '#5d6655', rough: .8 });
  b.box([.04, 1, 1.6], [hx - 1.32, 1.6, hz], { color: '#3c4a50', rough: .1, metal: .2, opacity: .7 }, { cast: false });
  b.box([.9, 2, .04], [hx, 1, hz + 1.22], { color: '#4e5a44', rough: .7 });
  for (const s of [-1, 1]) b.box([.5, .01, 3], [s * (ROAD_HALF - .3), .016, z + 2], { color: '#e4c04a', rough: .7 }, { cast: false });
}

/** Ground out to the edge of Studio's outdoor stage, under the location's own 220 m apron. */
function land(b: VenueBuilder, t: Theme) {
  b.box([900, .04, 900], [0, -.09, 0], t.ground, { cast: false });
}

/** The partition's sliding gate, run back beside the opening so the way through is clear. */
function openGate(b: VenueBuilder, gate: { x: number; z: number }, width: number) {
  const x0 = gate.x + width / 2 + .1, z = gate.z + .32;
  for (const x of [gate.x - width / 2 - .12, gate.x + width / 2 + .12]) b.box([.22, 2.5, .22], [x, 1.25, gate.z], IRON);
  b.box([width, .08, .08], [x0 + width / 2, 2.2, z], IRON);b.box([width, .08, .08], [x0 + width / 2, .18, z], IRON);
  for (let x = x0 + .07; x < x0 + width; x += .14) b.box([.04, 2.02, .04], [x, 1.19, z], IRON, { cast: false });
  b.box([width + .4, .05, .12], [x0 + width / 2, .025, z], { color: '#2b2d2e', metal: .5, rough: .5 }, { cast: false });
}

/** A straight two-lane road from the south wall out across the plain: for tanks, convoys and jets taking off. */
function accessRoad(b: VenueBuilder, from: number) {
  const len = 420, cz = from + .4 + len / 2;
  b.box([9, .03, len], [0, -.005, cz], ASPHALT, { cast: false });
  for (const s of [-1, 1]) b.box([.15, .01, len], [s * 4.1, .014, cz], LINE, { cast: false });
  for (let z = from + 4; z < from + len; z += 8) b.box([.16, .01, 3.4], [0, .014, z], LINE, { cast: false });
  for (let z = from + 12; z < from + len; z += 30) for (const s of [-1, 1]) { b.box([.12, 1.1, .12], [s * 5.6, .55, z], { color: '#d8d4c6', rough: .6 });b.box([.14, .2, .02], [s * 5.6, 1, z + .07], { color: '#c94f3b', rough: .5 }); }
}
