/**
 * Ara Style: try complete looks on a muse (or the character from the builder), change any piece or how it is worn, and see it
 * live on a studio set. The same services as the builder (asset library, build worker, viewer, store, undo), with a
 * character of its own.
 */
import { AssetLibrary, fetchSource } from '../core/assets';
import { Engine } from '../app/engine';
import { Viewer } from '../app/viewer';
import { Store } from '../app/ui/store';
import { generation } from '../app/ui/generation';
import { history } from '../app/ui/history';
import { $ } from '../app/ui/dom';
import { encodeCharacter } from '../app/share';
import { loadWardrobe } from './looks';
import { lookbook } from './lookbook';
import { openPicture } from './picture';
import { openRunway } from './runway';
import { loadPack, packGarmentsWorn } from '../core/packs';
import { count, startUsage } from '../core/usage';

startUsage('style');

const assetsUrl = new URL(`${import.meta.env.BASE_URL}assets/`, location.href).href;
const lib = await new AssetLibrary(fetchSource(assetsUrl)).initCatalog();
const engine = new Engine(lib, assetsUrl);
const viewer = new Viewer($<HTMLCanvasElement>('#viewport'), (f) => lib.textureUrl(f), { alpha: true });
viewer.straightOn = true;
viewer.limitOrbit(0.6);
// Its own character, so trying muses and looks here leaves the builder's alone.
const store = new Store('ara.style.human');
// Trying look after look, the stage keeps only the textures of the outfits shown lately.
store.on('character', () => viewer.dropTextures(24));
const base = { lib, cat: lib.catalog, viewer, engine, store };
const gen = generation(base);
const wardrobe = await loadWardrobe(assetsUrl, lib.catalog);
// Ara's belts, bags, hats and jewellery come as packs beside the wardrobe (about 30 MB). They load once the first look is shown, so
// they don't hold it up: the rows list them as they arrive, and a character already wearing one is built again with it.
// Where they aren't served, the rows have only the built-in pieces.
const loadAccessories = () => Promise.all(['ara-belts', 'ara-bags', 'ara-hats', 'ara-hats-colours', 'ara-jewellery', 'ara-ties', 'ara-bowties', 'ara-pocket-squares', 'ara-necklaces', 'ara-glasses'].map((n) => loadPack(`${assetsUrl}style/${n}.ara-pack.json`, { replace: true }).catch(() => undefined)))
  .then(() => { if (packGarmentsWorn(store.params).length) gen.regenerate(); });
let accessoriesDone = () => {};
const accessoriesLoaded = new Promise<void>((done) => { accessoriesDone = done; });
lookbook({ ...base, whenIdle: gen.whenIdle, playClip: () => {} }, wardrobe, history(store), accessoriesLoaded);
openPicture({ lib, engine, whenIdle: gen.whenIdle });
openRunway({ lib, engine, whenIdle: gen.whenIdle });
store.emit('sync');
gen.regenerate();
void gen.whenIdle().then(loadAccessories).finally(accessoriesDone);

$('#to-studio').addEventListener('click', async () => {
  count('style.to-studio');
  await gen.whenIdle();
  const url = new URL(`${import.meta.env.BASE_URL}studio/`, location.href);
  url.hash = new URLSearchParams({ c: encodeCharacter(store.params), detail: store.params.detail }).toString();
  location.assign(url.href);
});
