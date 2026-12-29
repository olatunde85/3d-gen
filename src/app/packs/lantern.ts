import lanternUrl from '../../../examples/head-packs/lantern.ara-pack.json?url';
import { loadedPack, loadPack } from '../../core/packs';
import { restorePacks } from './store';

/** Fetch the example only on demand, using the same validation and storage as other packs. */
export async function loadLantern(): Promise<string> {
  await restorePacks();
  // Don't replace a user's own pack if it happens to be called "lantern".
  const conflict = 'You already have a pack named Lantern.';
  if (loadedPack('lantern')) throw Error(conflict);
  try {
    const pack = await loadPack(lanternUrl);
    if (pack.heads.includes('lantern/dawn')) return 'lantern/dawn';
  } catch {
    // A different pack may also have been imported during the download.
    if (loadedPack('lantern')) throw Error(conflict);
  }
  throw Error('Could not load the example head style. Please try again.');
}
