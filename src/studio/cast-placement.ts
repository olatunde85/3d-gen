/**
 * When a scene changes set, characters keep their places only where the new set allows them: a character on foot
 * standing inside furniture or a wall, in water or off the set moves to the nearest open floor, preferring the set's
 * acting areas. Seated characters are left to the seating (they snap to the nearest free seat); riders and drivers
 * are left where they are.
 */
import { clipById } from '../core/anim/clips';
import { VEHICLE_FOR_CLIP } from '../core/props/vehicles';
import { isSeated } from './seating';
import { footprint, spatialConflict } from './spatial-geometry';
import { sceneMap } from './spatial-maps';
import type { ActorTrack, StudioProject } from './project';
import type { LocationMap, Rect } from './spatial-types';

const BODY: Rect = [-.3, -.3, .3, .3], CLEARANCE = .1, APART = 1, STEP = .5;

/** True when the track is on foot for the whole scene: no seat, no vehicle. */
const onFoot = (track: ActorTrack) => track.beats.every(b => !isSeated(b.clip) && !VEHICLE_FOR_CLIP[b.clip] && !clipById.get(b.clip)?.vehicleTransition);

/** True when a standing body fits at (x, z) on the set's floor. */
export function standingRoom(map: LocationMap, x: number, z: number) {
  return !spatialConflict(map, footprint({ x, y: 0, z, yaw: 0 }, BODY, CLEARANCE), 'pedestrian', 0, 1.9);
}

/** Points in the set's acting areas (its starts, courts, walkways and stages), nearest to (x, z) first. */
function preferred(map: LocationMap, x: number, z: number) {
  const points: { x: number; z: number; y: number }[] = map.starts.filter(s => s.mode === 'pedestrian').map(s => ({ x: s.pose.x, z: s.pose.z, y: 0 }));
  for (const r of map.regions) {
    if (r.kind !== 'court' && r.kind !== 'walkway' && r.kind !== 'stage') continue;
    const [x0, z0, x1, z1] = r.bounds, sx = Math.max(STEP, (x1 - x0) / 40), sz = Math.max(STEP, (z1 - z0) / 40);
    for (let px = x0 + sx / 2; px < x1; px += sx) for (let pz = z0 + sz / 2; pz < z1; pz += sz) points.push({ x: px, z: pz, y: r.y });
  }
  return points.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
}

/** The nearest open spot to (x, z), searched in widening rings inside the set's bounds. */
function nearby(map: LocationMap, x: number, z: number, ok: (x: number, z: number) => boolean) {
  const [bx0, bz0, bx1, bz1] = map.bounds, cx = Math.min(Math.max(x, bx0 + .5), bx1 - .5), cz = Math.min(Math.max(z, bz0 + .5), bz1 - .5);
  if (ok(cx, cz)) return { x: cx, z: cz, y: 0 };
  for (let r = STEP; r <= 30; r += STEP) {
    const n = Math.max(8, Math.round(2 * Math.PI * r / STEP));
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, px = cx + Math.sin(a) * r, pz = cz + Math.cos(a) * r;if (ok(px, pz)) return { x: px, z: pz, y: 0 }; }
  }
}

const round = (n: number) => Math.round(n * 1000) / 1000;

/** Moves characters on foot out of places the project's set doesn't allow. Returns the ids of those it moved. */
export function settleCast(project: StudioProject) {
  let map: LocationMap;
  try { map = sceneMap(project); } catch { return []; }
  const taken: { x: number; z: number }[] = [], waiting: ActorTrack[] = [], moved: string[] = [];
  const apart = (x: number, z: number) => taken.every(p => Math.hypot(p.x - x, p.z - z) >= APART);
  for (const track of project.actors) {
    if (!onFoot(track)) { taken.push({ x: track.x, z: track.z });continue; }
    if (!standingRoom(map, track.x, track.z) || !apart(track.x, track.z)) { waiting.push(track);continue; }
    // A character raised in the last set (on a stage or deck) comes down to the floor unless this set is raised there too.
    if (track.y && !map.regions.some(r => Math.abs(r.y - track.y!) < .05 && track.x >= r.bounds[0] && track.x <= r.bounds[2] && track.z >= r.bounds[1] && track.z <= r.bounds[3])) { track.y = 0;moved.push(track.id); }
    taken.push({ x: track.x, z: track.z });
  }
  const ok = (x: number, z: number) => apart(x, z) && standingRoom(map, x, z);
  for (const track of waiting) {
    const spot = preferred(map, track.x, track.z).find(p => ok(p.x, p.z)) ?? nearby(map, track.x, track.z, ok);
    if (!spot) continue;
    track.x = round(spot.x);track.z = round(spot.z);track.y = spot.y;
    taken.push(spot);moved.push(track.id);
  }
  return moved;
}
