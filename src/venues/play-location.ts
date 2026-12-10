/**
 * The venues (the mansion, the bank, the harbour) as Ara Play mission locations: their solids become the location's blocks (with the perimeter and the
 * mission gate's partition that every location has), and their mission points come from each venue.
 */
import type { Block, Point, Rect } from '../play/world';
import { buildMansion, MANSION_BOUNDS, MANSION_PLAY } from './mansion';
import { buildBank, BANK_BOUNDS, BANK_PLAY } from './bank';
import { buildHarbour, HARBOUR_BOUNDS, HARBOUR_PLAY } from './harbour';
import type { VenueBuilder, VenueSolid } from './kit';

export const VENUE_LOCATIONS = ['mansion', 'bank', 'harbour'] as const;
export type VenueLocationId = typeof VENUE_LOCATIONS[number];
export const isVenueLocation = (id: string): id is VenueLocationId => (VENUE_LOCATIONS as readonly string[]).includes(id);

interface VenuePlay { gate: Point; starts: Point[]; keys: Point[]; exits: Point[]; patrol: Point[]; guards: Point[]; enemySpawns: Point[]; captives: Point[]; supplyRows: number[]; supplyLanes: number[]; helipad?: Point & { yaw: number } }
const VENUES: Record<VenueLocationId, { bounds: Rect; play: VenuePlay; build: (o: { compact?: boolean; play?: boolean; measure?: boolean }) => VenueBuilder; wall: string }> = {
  mansion: { bounds: MANSION_BOUNDS, play: MANSION_PLAY, build: buildMansion, wall: '#e4d9c5' },
  bank: { bounds: BANK_BOUNDS, play: BANK_PLAY, build: buildBank, wall: '#d8d2c6' },
  harbour: { bounds: HARBOUR_BOUNDS, play: HARBOUR_PLAY, build: buildHarbour, wall: '#cfc8ba' },
};
const COLOURS: Record<VenueSolid['kind'], string> = { wall: '#d9cfbd', building: '#cbbfa8', crate: '#a99a85', container: '#3d4a55' };

/** Every venue solid is a block named `<venue>-…`; Play draws the venue's own art for those (see scene.ts). */
export const isVenueBlock = (location: string, id: string) => id.startsWith(location + '-');

const cache = new Map<VenueLocationId, Block[]>();
/** The venue's blocks: perimeter walls, the gate partition and the venue's solids inside its bounds. */
export function venueBlocks(id: VenueLocationId): Block[] {
  let blocks = cache.get(id);
  if (!blocks) {
    const v = VENUES[id], { minX, maxX, minZ, maxZ } = v.bounds, gate = v.play.gate, half = 1.45;
    const solids = v.build({ compact: false, play: true, measure: true }).solids.filter((s) => s.x > minX && s.x < maxX && s.z > minZ && s.z < maxZ);
    blocks = [
      { id: 'west', x: minX, z: (minZ + maxZ) / 2, w: .4, d: maxZ - minZ, h: 2.7, kind: 'wall', color: v.wall },
      { id: 'east', x: maxX, z: (minZ + maxZ) / 2, w: .4, d: maxZ - minZ, h: 2.7, kind: 'wall', color: v.wall },
      { id: 'north', x: (minX + maxX) / 2, z: minZ, w: maxX - minX, d: .4, h: 2.7, kind: 'wall', color: v.wall },
      { id: 'south', x: (minX + maxX) / 2, z: maxZ, w: maxX - minX, d: .4, h: 2.5, kind: 'wall', color: v.wall },
      { id: 'partition-west', x: (minX + gate.x - half) / 2, z: gate.z, w: gate.x - half - minX, d: .4, h: 2.3, kind: 'wall', color: v.wall },
      { id: 'partition-east', x: (maxX + gate.x + half) / 2, z: gate.z, w: maxX - gate.x - half, d: .4, h: 2.3, kind: 'wall', color: v.wall },
      ...solids.map((s): Block => ({ id: s.id, x: s.x, z: s.z, w: s.w, d: s.d, h: s.h, ...(s.baseY ? { baseY: s.baseY } : {}), kind: s.kind, color: COLOURS[s.kind] })),
    ];
    cache.set(id, blocks);
  }
  return blocks.map((b) => ({ ...b }));
}
export function venueLocation(id: VenueLocationId) {
  const v = VENUES[id], p = v.play, copy = (list: Point[]) => list.map((q) => ({ ...q }));
  return { bounds: { ...v.bounds }, gate: { ...p.gate }, blocks: venueBlocks(id), doors: [] as { x: number; z: number; width: number }[], starts: copy(p.starts), keys: copy(p.keys), exits: copy(p.exits), patrol: copy(p.patrol), guards: copy(p.guards), enemySpawns: copy(p.enemySpawns), captives: copy(p.captives), supplyRows: [...p.supplyRows], supplyLanes: [...p.supplyLanes], ...(p.helipad ? { helipad: { ...p.helipad } } : {}) };
}
/** The venue's art for Play (with the land beyond its walls). */
export const venueArt = (id: VenueLocationId) => VENUES[id].build({ compact: true });
