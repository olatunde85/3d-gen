/**
 * For builds that must carry the motion-capture frames in the script itself: workers (some start from a blob address,
 * which can't load a separate part) and the exported game's classic script (which can't wait at the top level). It
 * swaps clips/mocap-store.ts, which loads the frames as a separate part, for mocap-store-eager.ts.
 */
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const eager = resolve(import.meta.dirname, '../src/core/anim/clips/mocap-store-eager.ts');
export function eagerMocap(): Plugin {
  return {
    name: 'ara-eager-mocap',
    enforce: 'pre',
    resolveId: (source, importer) => (importer && /(?:^|\/)mocap-store(?:\.ts)?$/.test(source) ? eager : null),
  };
}
