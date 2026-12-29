import lanternUrl from '../../../examples/head-packs/lantern.ara-pack.json?url';
import { loadPack } from '../../core/packs';
import { restorePacks } from './store';

/** Fetch the example only on demand, using the same validation and storage as other packs. */
export async function loadLantern(): Promise<string> {
  await restorePacks();
  // Don't replace a user's own pack if it happens to be called "lantern".
  const pack = await loadPack(lanternUrl);
  if (!pack.heads.includes('lantern/dawn')) throw Error('The Lantern example is missing its Dawn head style.');
  return 'lantern/dawn';
}
