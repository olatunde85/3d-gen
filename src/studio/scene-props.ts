/**
 * Props a scene places in its set (a film's or a lesson's `props`): each a kind, where it stands (x, z in metres, as
 * characters are placed) and the way it's turned (yaw, degrees). They're part of the set for the whole scene, in the
 * preview, stills and the exported film.
 */
import * as THREE from 'three';
import { christmasTree, disposeChristmasTree } from '../three/props/christmas-tree';

export const SCENE_PROP_KINDS = ['christmas-tree'] as const;
export type ScenePropKind = typeof SCENE_PROP_KINDS[number];
export const SCENE_PROP_LABELS: Record<ScenePropKind, string> = { 'christmas-tree': 'Christmas tree' };
/** How far each kind reaches from where it stands (metres), for keeping characters clear of it. */
export const SCENE_PROP_RADIUS: Record<ScenePropKind, number> = { 'christmas-tree': 0.62 };
export const MAX_SCENE_PROPS = 8;

export interface SceneProp { id: string; kind: ScenePropKind; x: number; z: number; yaw: number }

/** Checks a scene's `props` (left out, or a list of up to MAX_SCENE_PROPS). */
export function parseSceneProps(raw: unknown, stageLimit: number): SceneProp[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw Error('props is a list of { id, kind, x, z, yaw }.');
  if (raw.length > MAX_SCENE_PROPS) throw Error(`Use up to ${MAX_SCENE_PROPS} props in a scene.`);
  const ids = new Set<string>();
  return raw.map((v, i) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw Error(`Prop ${i + 1} is { id, kind, x, z, yaw }.`);
    const p = v as Record<string, unknown>;
    for (const k of Object.keys(p)) if (!['id', 'kind', 'x', 'z', 'yaw'].includes(k)) throw Error(`Prop ${i + 1}: unsupported field ${k}.`);
    const id = p.id ?? `prop-${i + 1}`;
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,50}$/.test(id) || ids.has(id)) throw Error(`Prop ${i + 1}: give each prop its own id (letters, numbers, _ and -).`);
    ids.add(id);
    if (typeof p.kind !== 'string' || !(SCENE_PROP_KINDS as readonly string[]).includes(p.kind)) throw Error(`Prop ${i + 1}: kind is one of ${SCENE_PROP_KINDS.join(', ')}.`);
    const coord = (c: unknown, name: string) => { if (typeof c !== 'number' || !Number.isFinite(c) || Math.abs(c) > stageLimit) throw Error(`Prop ${i + 1}: ${name} is a number of metres from -${stageLimit} to ${stageLimit}.`);return c; };
    const yaw = p.yaw ?? 0;
    if (typeof yaw !== 'number' || !Number.isFinite(yaw)) throw Error(`Prop ${i + 1}: yaw is a number of degrees.`);
    return { id, kind: p.kind as ScenePropKind, x: coord(p.x, 'x'), z: coord(p.z, 'z'), yaw: ((((yaw + 180) % 360) + 360) % 360) - 180 };
  });
}

/** A fresh id for a prop added to a scene. */
export const scenePropId = (props: readonly SceneProp[] = []) => { let n = props.length + 1;while (props.some((p) => p.id === `prop-${n}`)) n++;return `prop-${n}`; };

/** Builds a prop's model, standing on the floor at the origin, facing +Z. */
function buildProp(kind: ScenePropKind, night: boolean, seed: number): THREE.Group {
  switch (kind) {
    case 'christmas-tree': return christmasTree({ night, seed });
  }
}

const seedOf = (id: string) => { let h = 2166136261;for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);return (h >>> 0) % 100000; };

/** The scene's props in the 3D scene: built when added (or when the set's mood changes), moved in place, removed when gone. */
export class ScenePropsView {
  private models = new Map<string, { group: THREE.Group; built: string }>();
  constructor(private readonly parent: THREE.Object3D) {}
  update(props: readonly SceneProp[] | undefined, night: boolean) {
    const list = props ?? [];
    for (const [id, entry] of this.models) if (!list.some((p) => p.id === id)) { this.remove(entry.group);this.models.delete(id); }
    for (const p of list) {
      const built = `${p.kind}|${night}`;
      let entry = this.models.get(p.id);
      if (entry?.built !== built) {
        if (entry) this.remove(entry.group);
        entry = { group: buildProp(p.kind, night, seedOf(p.id)), built };
        entry.group.name = `prop:${p.id}`;
        this.models.set(p.id, entry);this.parent.add(entry.group);
      }
      entry.group.position.set(p.x, 0, p.z);entry.group.rotation.y = THREE.MathUtils.degToRad(p.yaw);
    }
  }
  private remove(group: THREE.Group) { group.removeFromParent();disposeChristmasTree(group); }
  dispose() { for (const { group } of this.models.values()) this.remove(group);this.models.clear(); }
}
