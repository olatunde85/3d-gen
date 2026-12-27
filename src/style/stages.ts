/**
 * Where Ara Style shows the character: the sunlit studio wall, the white studio, no set at all (transparent, for
 * pictures to lay over others), or one of Studio's sets (the runway show, the white cyclorama, the photo loft, the
 * gallery, the portrait studio). A set's code loads the first time it is picked.
 */
import type { Viewer } from '../app/viewer';

export interface Stage { id: string; name: string }

export const STAGES: Stage[] = [
  { id: 'wall', name: 'Sunlit wall' },
  { id: 'white', name: 'White studio' },
  { id: 'clear', name: 'Transparent' },
  { id: 'runway', name: 'Runway' },
  { id: 'cyclorama', name: 'Cyclorama' },
  { id: 'photo-loft', name: 'Photo loft' },
  { id: 'art-gallery', name: 'Gallery' },
  { id: 'portrait', name: 'Portrait studio' },
];

const built = new Map<string, Promise<Parameters<Viewer['setStage']>[0]>>();

/** Shows the character on a stage (the set is built once and kept). */
export async function showStage(viewer: Viewer, id: string): Promise<void> {
  if (id === 'wall' || id === 'white' || id === 'clear') return viewer.setStage(id);
  let set = built.get(id);
  if (!set) {
    set = import('../studio/sets/venues').then(({ createVenueSet }) => {
      const s = createVenueSet(id as Parameters<typeof createVenueSet>[0], {});
      if (!s) throw new Error(`No set called ${id}`);
      return s;
    });
    built.set(id, set);
  }
  viewer.setStage(await set);
}
