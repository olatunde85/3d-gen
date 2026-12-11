/**
 * Times of day as light, shared by Ara Play's levels and Ara Studio's sets: the sky (the background and fog colour), the
 * sky's soft fill (a hemisphere light), the reflections' strength, the sun (or the moon), and a street lamp's warm pool
 * at night. Play draws these as they are; Studio takes the colours and sets its own strengths for a film's cast.
 */
export const DAY_TIMES = ['day', 'dusk', 'night'] as const;
export type DayTime = typeof DAY_TIMES[number];
export interface Daylight { sky: string; hemi: string; hemiIntensity: number; env: number; sun: string; sunIntensity: number; sunHeight: number; fog: [number, number] }
export const DAYLIGHT: Record<DayTime, Daylight> = {
  day: { sky: '#b6c8d1', hemi: '#dcecff', hemiIntensity: 2, env: .5, sun: '#ffe2ad', sunIntensity: 3.1, sunHeight: 22, fog: [45, 120] },
  dusk: { sky: '#bd9380', hemi: '#f7d3bb', hemiIntensity: 1.2, env: .5, sun: '#ffb57b', sunIntensity: 2.1, sunHeight: 8, fog: [45, 120] },
  night: { sky: '#101a30', hemi: '#8094bd', hemiIntensity: .38, env: .13, sun: '#8ea9dc', sunIntensity: .4, sunHeight: 18, fog: [26, 85] },
};
/** The ground's colour under the sky's fill. */
export const GROUND = '#494e45';
/** A lamp's pool of light at night (a point light this high above the ground). */
export const LAMP = { color: '#ffdaa1', intensity: 38, distance: 12, decay: 1.5, height: 4 };
