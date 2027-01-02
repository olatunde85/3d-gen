/**
 * Content packs' garments as outfits: the catalog entry buildHuman dresses a character from, with the garment's mesh
 * and textures handed to the asset library as if they were its own files. The registry lists each loaded pack's
 * garments here; this module stays apart from it, so building a character never loads the animation lists.
 */
import type { AssetLibrary, AssetMaterial, CatalogItem } from '../assets';
import { setPackPieces } from '../garments/sewn';
import { wearSeparates } from '../garments/sets';
import type { HumanParams } from '../params';
import { fromBase64, readGarmentMesh, type GarmentSlot, type PackGarment } from './format';

export interface LoadedGarment { id: string; garment: PackGarment; pack: { id: string; name: string; serial: number } }
const byPack = new Map<string, LoadedGarment[]>();

/** Lists a pack's garments (none: the pack was removed). Called by the registry. */
export function setPackGarments(pack: string, garments: LoadedGarment[]) {
  if (garments.length) byPack.set(pack, garments);
  else byPack.delete(pack);
  // Tops, bottoms, outer layers and dresses are worn as sewn pieces are.
  setPackPieces(packGarments().flatMap((g) => (isPiece(g.garment.slot) ? [{ id: g.id, slot: g.garment.slot }] : [])));
}
const isPiece = (slot?: GarmentSlot): slot is 'top' | 'bottom' | 'outer' | 'dress' => slot === 'top' || slot === 'bottom' || slot === 'outer' || slot === 'dress';
/** The garments of every loaded pack, in the order the packs were added. */
export const packGarments = (): LoadedGarment[] => [...byPack.values()].flat();
/** The end of a wristwear ID worn on the right wrist ("ara-jewellery/cuff~right"): pack wristwear is made for the left. */
export const RIGHT_WRIST = '~right';
/** A loaded pack's garment by its full ID ("street/tee"; a piece worn on the right wrist by its own). */
export const packGarment = (id: string): LoadedGarment | undefined => {
  const base = id.endsWith(RIGHT_WRIST) ? id.slice(0, -RIGHT_WRIST.length) : id;
  return byPack.get(base.split('/')[0])?.find((g) => g.id === base);
};

const imageType = (b64: string) => (b64.startsWith('iVBOR') ? 'png' : 'jpg');

/** The outfit entry for a loaded garment, its files made known to `lib`. */
function entry(lib: AssetLibrary, g: LoadedGarment): CatalogItem {
  const stem = `pack_${g.pack.serial}_${g.id.replace('/', '_')}`, file = `packs/${stem}.pack`;
  lib.provideProxy(file, () => readGarmentMesh(g.garment.mesh, g.garment.name));
  const diffuse = `${stem}.${imageType(g.garment.texture)}`;
  if (!lib.hasTexture(diffuse)) lib.registerTexture(diffuse, fromBase64(g.garment.texture));
  const material: AssetMaterial = { name: g.id, color: '#ffffff', roughness: g.garment.roughness ?? 0.9, metalness: g.garment.metalness ?? 0, alpha: g.garment.clear ? 'blend' : 'opaque', ...(g.garment.clear ? { keepDepth: true } : {}), doubleSided: true, diffuse };
  if (g.garment.normal) {
    material.normal = `${stem}_normal.${imageType(g.garment.normal)}`;
    if (!lib.hasTexture(material.normal)) lib.registerTexture(material.normal, fromBase64(g.garment.normal));
  }
  const slot = g.garment.slot;
  return { id: g.id, name: g.garment.name, tags: [...(g.garment.tags ?? [])], file, material, ...(isPiece(slot) ? { slot } : {}), ...(g.garment.skirt ? { skirt: true } : {}) };
}

/**
 * The catalog entry for a pack garment's ID ("street/tee"), or undefined when no loaded pack has it (or, given
 * `slot`, when it is worn elsewhere).
 */
export function packOutfit(lib: AssetLibrary, id: string, slot?: GarmentSlot): CatalogItem | undefined {
  const g = packGarment(id);
  return g && (!slot || packSlot(id) === slot) ? entry(lib, g) : undefined;
}

/** Where a loaded pack garment is worn (outfit when its pack doesn't say), or undefined when no loaded pack has it. */
export const packSlot = (id: string): GarmentSlot | undefined => { const g = packGarment(id); return g && (g.garment.slot ?? 'outfit'); };
/** Whether a pack garment is a bag carried in the hand. */
export const packHandBag = (id: string): boolean => packSlot(id) === 'bag' && packGarment(id)!.garment.hold !== 'body';

/** Every loaded pack's garments, with where each is worn and the pack each comes from. */
export function packOutfits(): { id: string; name: string; tags: string[]; slot: GarmentSlot; skirt?: boolean; pack: { id: string; name: string } }[] {
  return packGarments().map((g) => ({ id: g.id, name: g.garment.name, tags: [...(g.garment.tags ?? [])], slot: g.garment.slot ?? 'outfit', ...(g.garment.skirt ? { skirt: true } : {}), pack: { id: g.pack.id, name: g.pack.name } }));
}

/**
 * The params that put a loaded pack garment on a character: an outfit replaces its clothes; a top, bottom, outer layer
 * or dress is worn with its other pieces, a full outfit coming off for them (see wearSeparates);
 * shoes and a hat take their place; glasses, a belt, a tie, a pocket square, a bag or a necklace join its accessories, replacing one of the same slot.
 */
export function wearPackGarment(p: HumanParams, id: string): Partial<HumanParams> {
  const slot = packSlot(id);
  if (!slot) return {};
  if (slot === 'outfit') return { outfit: id };
  if (slot === 'feet') return { shoes: id };
  if (slot === 'hat') return { hat: id };
  if (slot === 'glasses' || slot === 'belt' || slot === 'neck' || slot === 'pocket' || slot === 'bag' || slot === 'wrist' || slot === 'ears' || slot === 'necklace') return { accessories: [...p.accessories.filter((a) => packSlot(a) !== slot), id] };
  return wearSeparates(p, slot === 'outer' ? { jacket: id } : slot === 'bottom' ? { bottom: id } : { top: id });
}
