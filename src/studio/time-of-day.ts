/**
 * A scene's time of day: day, dusk or night, on any of Studio's own sets. Each set is built at its own time (its
 * catalogue mood: a sunset set's is dusk), and a scene without a `time` shows it so. Another time relights the set: the
 * sky and fog take the shared daylight colours (see core/daylight.ts), the sun becomes the cast's key light at Studio's
 * strengths, and at night the lamp posts nearest the cast cast warm pools while the set's own glowing windows, signs
 * and lamp heads stand out of the dark. Indoors at night the room's lights stay on and the windows go dark. An imported
 * set keeps the light it was baked with.
 */
import * as THREE from 'three';
import { DAYLIGHT, DAY_TIMES, LAMP, type DayTime } from '../core/daylight';
import { isImportedSet, isOutdoorScene, sceneById, type SetId } from './catalog';

export { DAY_TIMES, type DayTime };
export const isDayTime = (v: unknown): v is DayTime => (DAY_TIMES as readonly unknown[]).includes(v);
/** The time a set is built at. */
export const naturalTime = (id: SetId): DayTime => { const mood = sceneById.get(id)?.mood;return mood === 'night' ? 'night' : mood === 'sunset' ? 'dusk' : 'day'; };
/** The time a scene shows. */
export const sceneTime = (p: { template: SetId; time?: DayTime }): DayTime => p.time ?? naturalTime(p.template);
/** Whether a scene shows its set at another time than the set's own (an imported set never is). */
export const relit = (p: { template: SetId; time?: DayTime }) => !isImportedSet(p.template) && sceneTime(p) !== naturalTime(p.template);

/** Studio's light at a time: the cast's key (the sun or the moon, or a room's lights indoors), its rim, the sky's fill. */
export interface StudioLight { sky: string; key: string; keyIntensity: number; keyHeight: number; rim: string; rimIntensity: number; fill: string; ground: string; fillIntensity: number; env: number; exposure: number; lamps: boolean }
export function studioLight(time: DayTime, outdoor: boolean): StudioLight {
  const d = DAYLIGHT[time];
  if (time === 'day') return { sky: d.sky, key: d.sun, keyIntensity: 3, keyHeight: 6, rim: '#dce6ff', rimIntensity: 1.8, fill: d.hemi, ground: '#6d675f', fillIntensity: 1.2, env: .5, exposure: 1.05, lamps: false };
  if (time === 'dusk') return { sky: d.sky, key: d.sun, keyIntensity: outdoor ? 2.5 : 2.2, keyHeight: 2.6, rim: '#b8b4cc', rimIntensity: 1.3, fill: d.hemi, ground: '#5a4c44', fillIntensity: .6, env: .3, exposure: 1.02, lamps: false };
  // Outdoors the moon is the key and the lamps light the cast; indoors the room's lights do.
  return outdoor ? { sky: d.sky, key: d.sun, keyIntensity: .55, keyHeight: 8, rim: d.hemi, rimIntensity: .8, fill: d.hemi, ground: '#15171c', fillIntensity: .3, env: .08, exposure: 1.05, lamps: true }
    : { sky: d.sky, key: '#ffe2bd', keyIntensity: 2, keyHeight: 6, rim: '#9db7d4', rimIntensity: .9, fill: '#d6c2a8', ground: '#3a342e', fillIntensity: .55, env: .2, exposure: 1, lamps: false };
}
/** A lamp in a film: Play's colour, brighter, falling off faster, so each lights a pool the cast can stand in. */
export const STUDIO_LAMP = { ...LAMP, intensity: LAMP.intensity * 1.8, distance: LAMP.distance * .85, decay: 2 };
/** How brightly what glows on a set (lamp heads, lit windows, signs) glows at another time than its own: much more at night, less by day. */
export const glowAt = (time: DayTime, own: DayTime) => time === 'night' ? 2 : time === 'day' ? .35 : own === 'night' ? .7 : 1;
export const lightFor = (p: { template: SetId; time?: DayTime }) => studioLight(sceneTime(p), isOutdoorScene(p.template));
/** Sets how brightly what glows on a set glows, k times its own (a material shared with another set keeps its own as well). */
export function glowSet(group: THREE.Object3D, k: number) {
  group.traverse((o) => { const m = (o as THREE.Mesh).material;for (const mat of Array.isArray(m) ? m : m ? [m] : []) { const e = mat as THREE.MeshStandardMaterial;if (!e.emissive || e.emissive.getHex() === 0 || e.userData.lit) continue;e.userData.glow ??= e.emissiveIntensity;e.emissiveIntensity = e.userData.glow * k; } });
}
/**
 * A room's view through its windows (its `outside` section: a garden or a street, and a lit sky panel behind it) at
 * another time: the sky panel takes the time's sky; at night the view goes, and the windows show the dark sky.
 */
export function windowView(group: THREE.Object3D, time: DayTime) {
  for (const outside of group.children.filter((c) => c.name === 'outside')) {
    outside.visible = time !== 'night';
    outside.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;if (m?.emissive && m.emissive.getHex() !== 0) m.emissive.set(DAYLIGHT[time].sky); });
  }
}
/** Lights the windows a set marks as lit after dark (see the venues' `lit` look) when it is shown at night, and puts them out otherwise. */
export function litWindows(group: THREE.Object3D, night: boolean) {
  group.traverse((o) => { const m = (o as THREE.Mesh).material;for (const mat of Array.isArray(m) ? m : m ? [m] : []) { const e = mat as THREE.MeshStandardMaterial;if (e.userData?.lit) e.emissiveIntensity = night ? LIT_WINDOW : 0; } });
}
/** How brightly a lit window glows at night. */
const LIT_WINDOW = .38;
