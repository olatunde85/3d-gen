/**
 * Where a prop can stand in a scene: clear of the cast, the scene's other props and the set's furniture. Studio puts
 * a new prop at the first clear spot; Ara Educate offers the clear spots by name.
 */
import { SCENE_PROP_RADIUS, type SceneProp, type ScenePropKind } from './scene-props';
import { sceneMap } from './spatial-maps';
import type { SetId } from './catalog';

interface Scene { template: SetId; props?: readonly SceneProp[]; actors: readonly { x: number; z: number }[] }

/** The named spots, back corners first (a tree belongs by a wall). Back is the far wall, away from the camera. */
export const PROP_SPOTS = [
  ['back-right', 'Back right corner', 0.75, -0.8], ['back-left', 'Back left corner', -0.75, -0.8],
  ['right', 'Right side', 0.85, -0.3], ['left', 'Left side', -0.85, -0.3],
  ['back-right-inner', 'Back, right of centre', 0.5, -0.9], ['back-left-inner', 'Back, left of centre', -0.5, -0.9],
] as const;
export interface NamedSpot { id: string; label: string; x: number; z: number }

function clearance(scene: Scene, kind: ScenePropKind, ignore?: string) {
  const map = sceneMap({ template: scene.template, props: scene.props?.filter((p) => p.id !== ignore) }), r = SCENE_PROP_RADIUS[kind];
  const [bx0, bz0, bx1, bz1] = map.bounds;
  const clear = (x: number, z: number) =>
    x - r > bx0 + 0.2 && x + r < bx1 - 0.2 && z - r > bz0 + 0.2 && z + r < bz1 - 0.2 &&
    scene.actors.every((a) => Math.hypot(a.x - x, a.z - z) > r + 0.9) &&
    map.obstacles.every((o) => o.bottom > 1.8 || x + r < o.bounds[0] || x - r > o.bounds[2] || z + r < o.bounds[1] || z - r > o.bounds[3]);
  const w = Math.min(6, (bx1 - bx0) / 2 - r - 0.4), d = Math.min(5, (bz1 - bz0) / 2 - r - 0.4);
  return { clear, cx: (bx0 + bx1) / 2, cz: (bz0 + bz1) / 2, w, d };
}
const round = (x: number, z: number) => ({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 });

/**
 * The named spots where the prop would stand clear (another prop's own spot counts as taken): the scene's own spots
 * first (a lesson's beside the board), then the set's. Where the scene lists several places for one spot, the first
 * clear one is used.
 */
export function propSpots(scene: Scene, kind: ScenePropKind, ignore?: string, own: readonly NamedSpot[] = []): NamedSpot[] {
  const { clear, cx, cz, w, d } = clearance(scene, kind, ignore);
  return [...own.map((s) => ({ ...s, ...round(s.x, s.z) })), ...PROP_SPOTS.map(([id, label, fx, fz]) => ({ id, label, ...round(cx + w * fx, cz + d * fz) }))].filter((s, i, all) => clear(s.x, s.z) && !all.slice(0, i).some((t) => t.id === s.id && clear(t.x, t.z)));
}

/** A clear spot for a new prop: a named spot, else anywhere on a grid, nearest the middle first. */
export function freeSpot(scene: Scene, kind: ScenePropKind): { x: number; z: number } {
  const named = propSpots(scene, kind)[0];
  if (named) return { x: named.x, z: named.z };
  const { clear, cx, cz } = clearance(scene, kind);
  for (let ring = 1; ring <= 12; ring++) for (let i = -ring; i <= ring; i++) for (const [dx, dz] of [[i, -ring], [i, ring], [-ring, i], [ring, i]]) if (clear(cx + dx * 0.5, cz + dz * 0.5)) return round(cx + dx * 0.5, cz + dz * 0.5);
  return { x: 2, z: -2 };
}
