/**
 * Sewn garments worn as separate pieces: catalog outfits marked with a slot, each fitted and worn on its own, so any
 * sewn top goes with any bottom, sewn or not. The asset library lists them here when it reads the catalog, so dressing
 * a character needs no access to the catalog.
 *
 * A piece's catalog entry (vendor/sewn/pieces.json in preview) carries, besides an outfit's fields:
 * - `slot`: 'top' and 'bottom' are worn through the `top` and `bottom` params; 'outer' (a hoodie, an open shirt over a
 *   tank) through `jacket`, over the top and the bottom; 'dress' through `top`, in place of both the top and the bottom.
 * - `skirt` (optional, a bottom): true for a skirt, worn as a dress's skirt is: it hangs free of the shoes, and past the
 *   knees moves as one round both legs (see the `skirt` array below).
 * - `states` (optional): variants of the piece by wear state, as `{ "open": "<pieceId>", "long": "<pieceId>" }`. With
 *   the state on (`garmentStyles[<id>].wear`), the variant is worn instead: its own catalog entry in the same slot,
 *   its own sim. A variant may declare states of its own (the open shirt's rolled-sleeve version), so states combine.
 *
 * A piece's pack may carry, besides a proxy's arrays:
 * - `skirt` (Uint8Array, one value per vertex): how much of each point hangs as a skirt, from 0 (cloth on the body: a
 *   bodice, a waistband) to 255 (a skirt's free cloth), values between feathering the join. A skirt past the knees
 *   moves as a blend of the pelvis and both legs (see outfitSkirtMix) rather than splitting with them; the array says
 *   where that blend applies. Without it, all the cloth below the hips that spans the gap between the legs counts.
 * - `rest` (Float32Array, three values per vertex, in the offsets' units): the piece as sewn, on the body it was sewn
 *   and measured on. A fitted piece's points follow the body as their neighbours do, measured from this shape; without
 *   it, from the piece fitted to the base mesh, which brings the base mesh's own small shapes (a crotch, the bust's
 *   points) onto the cloth.
 */
export type SewnSlot = 'top' | 'bottom' | 'outer' | 'dress';

/**
 * How a piece can be worn: `tucked` (a top inside the bottom) and `halfTucked` (only the wearer's left front tail inside
 * it), one or the other, are done by the fitting; the others pick a variant. A polo made with its top button undone
 * has a `buttoned` version, one made buttoned up an `unbuttoned` one.
 */
export const WEAR_STATES = ['tucked', 'halfTucked', 'open', 'long', 'rolled', 'cuffed', 'buttoned', 'unbuttoned'] as const;
export type WearState = (typeof WEAR_STATES)[number];
export type SewnStates = Partial<Record<WearState, string>>;
/** What each wear state is called in the apps. */
export const WEAR_LABELS: Record<WearState, string> = { tucked: 'Tucked in', halfTucked: 'Half tucked', open: 'Open', long: 'Longer sleeves', rolled: 'Rolled sleeves', cuffed: 'Cuffed', buttoned: 'Buttoned up', unbuttoned: 'Unbuttoned' };
/** Wear states of which a piece is worn in one at most. */
export const WEAR_EXCLUSIVE: readonly (readonly WearState[])[] = [['tucked', 'halfTucked'], ['buttoned', 'unbuttoned']];
/** The states of `wear`, in the order of WEAR_STATES, without any another state before it rules out (tucked over half tucked). */
export const wearStates = (wear: readonly string[]): WearState[] => {
  const on = WEAR_STATES.filter((w) => wear.includes(w));
  return on.filter((w) => !WEAR_EXCLUSIVE.some((g) => g.includes(w) && on.some((x) => g.includes(x) && WEAR_STATES.indexOf(x) < WEAR_STATES.indexOf(w))));
};

const SLOTS: readonly string[] = ['top', 'bottom', 'outer', 'dress'];
const pieces = new Map<string, { slot: SewnSlot; states?: SewnStates }>();

/** Lists the catalog's sewn pieces (outfits with a slot). */
export function setSewnPieces(outfits: readonly { id: string; slot?: SewnSlot; states?: SewnStates }[]) {
  pieces.clear();
  for (const o of outfits) if (o.slot && SLOTS.includes(o.slot)) pieces.set(o.id, { slot: o.slot, states: o.states });
}

/** Lists the loaded content packs' tops, bottoms, outer layers and dresses (called as packs are added and removed). */
export function setPackPieces(list: readonly { id: string; slot: SewnSlot }[]) {
  packPieces.clear();
  for (const o of list) packPieces.set(o.id, { slot: o.slot });
}
const packPieces = new Map<string, { slot: SewnSlot }>();
const piece = (id: string) => pieces.get(id) ?? packPieces.get(id);

/** The slot a sewn piece (or a pack's) fills, or undefined for anything else (a full outfit, a generated garment, 'none'). */
export const sewnSlot = (id: string): SewnSlot | undefined => piece(id)?.slot;

/**
 * The piece worn for `id` with the given states on: for each state in the order of WEAR_STATES, a variant the piece
 * (or the variant reached so far) has for it is worn instead. A variant not in the catalog, or in a slot other than
 * `slot` (where the piece is worn: its own slot unless given), is passed over.
 */
export function sewnVariant(id: string, wear: readonly string[] = [], slot = sewnSlot(id)): string {
  let at = id;
  for (const s of WEAR_STATES) {
    const next = wear.includes(s) ? pieces.get(at)?.states?.[s] : undefined;
    if (next && sewnSlot(next) === slot) at = next;
  }
  return at;
}

/**
 * The wear states a piece can be worn in, in the order of WEAR_STATES: `tucked` and `halfTucked` for a top; the others where the piece,
 * or a variant it leads to, has a variant for them.
 */
export function sewnStates(id: string): WearState[] {
  const has = new Set<WearState>(sewnSlot(id) === 'top' ? ['tucked', 'halfTucked'] : []), seen = new Set<string>();
  const walk = (at: string) => {
    if (seen.has(at)) return;
    seen.add(at);
    for (const [k, v] of Object.entries(pieces.get(at)?.states ?? {}) as [WearState, string][]) if (v && sewnSlot(v) === sewnSlot(id)) { has.add(k); walk(v); }
  };
  walk(id);
  return WEAR_STATES.filter((w) => has.has(w));
}
