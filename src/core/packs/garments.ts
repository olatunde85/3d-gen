/**
 * Content packs' garments as outfits: the catalog entry buildHuman dresses a character from, with the garment's mesh
 * and textures handed to the asset library as if they were its own files. The registry lists each loaded pack's
 * garments here; this module stays apart from it, so building a character never loads the animation lists.
 */
import type { AssetLibrary, AssetMaterial, CatalogItem } from '../assets';
import { fromBase64, readGarmentMesh, type PackGarment } from './format';

export interface LoadedGarment { id: string; garment: PackGarment; pack: { id: string; name: string; serial: number } }
const byPack = new Map<string, LoadedGarment[]>();

/** Lists a pack's garments (none: the pack was removed). Called by the registry. */
export function setPackGarments(pack: string, garments: LoadedGarment[]) {
  if (garments.length) byPack.set(pack, garments);
  else byPack.delete(pack);
}
/** The garments of every loaded pack, in the order the packs were added. */
export const packGarments = (): LoadedGarment[] => [...byPack.values()].flat();
/** A loaded pack's garment by its full ID ("street/tee"). */
export const packGarment = (id: string): LoadedGarment | undefined => byPack.get(id.split('/')[0])?.find((g) => g.id === id);

const imageType = (b64: string) => (b64.startsWith('iVBOR') ? 'png' : 'jpg');

/** The outfit entry for a loaded garment, its files made known to `lib`. */
function entry(lib: AssetLibrary, g: LoadedGarment): CatalogItem {
  const stem = `pack_${g.pack.serial}_${g.id.replace('/', '_')}`, file = `packs/${stem}.pack`;
  lib.provideProxy(file, () => readGarmentMesh(g.garment.mesh, g.garment.name));
  const diffuse = `${stem}.${imageType(g.garment.texture)}`;
  if (!lib.hasTexture(diffuse)) lib.registerTexture(diffuse, fromBase64(g.garment.texture));
  const material: AssetMaterial = { name: g.id, color: '#ffffff', roughness: 0.9, metalness: 0, alpha: 'opaque', doubleSided: true, diffuse };
  if (g.garment.normal) {
    material.normal = `${stem}_normal.${imageType(g.garment.normal)}`;
    if (!lib.hasTexture(material.normal)) lib.registerTexture(material.normal, fromBase64(g.garment.normal));
  }
  return { id: g.id, name: g.garment.name, tags: [...(g.garment.tags ?? [])], file, material };
}

/** The outfit with a pack garment's ID ("street/tee"), or undefined when no loaded pack has it. */
export function packOutfit(lib: AssetLibrary, id: string): CatalogItem | undefined {
  const g = packGarment(id);
  return g && entry(lib, g);
}

/** Every loaded pack's garments, as outfits, with the pack each comes from. */
export function packOutfits(): { id: string; name: string; tags: string[]; pack: { id: string; name: string } }[] {
  return packGarments().map((g) => ({ id: g.id, name: g.garment.name, tags: [...(g.garment.tags ?? [])], pack: { id: g.pack.id, name: g.pack.name } }));
}
