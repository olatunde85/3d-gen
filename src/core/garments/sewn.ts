/**
 * Sewn garments worn as separate pieces: catalog outfits marked as a top or a bottom (a polo, chinos), each fitted
 * and worn on its own, so any sewn top goes with any bottom, sewn or not. The asset library lists them here when it
 * reads the catalog, so dressing a character needs no access to the catalog.
 */
export type SewnSlot = 'top' | 'bottom';

const slots = new Map<string, SewnSlot>();

/** Lists the catalog's sewn pieces (outfits with a slot). */
export function setSewnPieces(outfits: readonly { id: string; slot?: SewnSlot }[]) {
  slots.clear();
  for (const o of outfits) if (o.slot === 'top' || o.slot === 'bottom') slots.set(o.id, o.slot);
}

/** The slot a sewn piece fills, or undefined for anything else (a full outfit, a generated garment, 'none'). */
export const sewnSlot = (id: string): SewnSlot | undefined => slots.get(id);
