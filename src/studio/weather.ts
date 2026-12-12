/**
 * A scene's weather on an outdoor set: clear, rain or fog. Rain falls round the camera on the film's clock, the ground
 * shines wet under it and the sky clouds over; fog closes the distance in. Indoor sets and imported sets (which keep
 * the weather they were made with) are always clear.
 */
import { isImportedSet, isOutdoorScene, type SetId } from './catalog';

export const WEATHERS = ['clear', 'rain', 'fog'] as const;
export type Weather = typeof WEATHERS[number];
export const isWeather = (v: unknown): v is Weather => (WEATHERS as readonly unknown[]).includes(v);
/** Whether a set can show weather. */
export const hasWeather = (id: SetId) => isOutdoorScene(id) && !isImportedSet(id);
/** The weather a scene shows. */
export const sceneWeather = (p: { template: SetId; weather?: Weather }): Weather => (hasWeather(p.template) && p.weather) || 'clear';

/** How weather changes the light: the sky and fog take a grey of the time's sky, the key dims, fog comes in. */
export function weatherLight(weather: Weather, night: boolean) {
  if (weather === 'rain') return { grey: night ? '#0d1119' : '#6f7984', mix: night ? .5 : .75, key: night ? .55 : .32, fog: [18, 95] as const, wet: night ? .55 : .35, exposure: night ? 1 : .78 };
  if (weather === 'fog') return { grey: night ? '#1a1e24' : '#b9bec4', mix: .75, key: .7, fog: [4, 42] as const, wet: 0, exposure: 1 };
  return undefined;
}
/** The ground the wet floor covers on a code-built set, round its centre. */
export const WET_AREA: [number, number, number, number] = [-40, -40, 40, 40];
