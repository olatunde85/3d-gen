/**
 * Outfit sets: a top and a bottom worn together (with suggested extras), listed with the full
 * outfits. The pieces either share the set's pattern and colours, or keep their own.
 */
import type { HumanParams } from '../params';
import type { GarmentDef } from './kit';
import type { CarryId } from '../props/carry';
import { sewnSlot } from './sewn';

/** Outfits that pair a top and a bottom (and suggested extras), listed with the full outfits. */
export interface OutfitSet {
  id: string;
  label: string;
  top: string;
  /** Worn over the top: a suit jacket. */
  jacket?: string;
  bottom: string;
  /** Added when the set is picked (can be removed afterwards). */
  accessories: string[];
  shoes?: string;
  /** Bag (see props/carry). */
  carry?: CarryId;
  hat?: string;
  /**
   * Patterns offered for the whole set (first = default) and default colours, shared by the top
   * and bottom, or by the jacket and bottom when there is a jacket (a suit; the shirt keeps its
   * own). Without them each piece keeps its own pattern and colours (e.g. a tee and jeans).
   */
  patterns?: GarmentDef['patterns'];
  color?: string;
  color2?: string;
}

type Styles = HumanParams['garmentStyles'];

/** The pieces of a set that share its pattern and colours: a suit's jacket and trousers, otherwise top and bottom. */
export const sharedPieces = (set: OutfitSet): string[] => [set.jacket ?? set.top, set.bottom].filter((id) => id !== 'none');

/**
 * The garment styles a set dresses with: a shared set applies its pattern and colours (and any
 * the user picked for the set) to its shared pieces, and a matching gele unless it has its own.
 */
export function setStyles(set: OutfitSet, styles: Styles): Styles {
  if (!set.patterns) return styles;
  const shared = { pattern: set.patterns[0], color: set.color, color2: set.color2, ...styles[set.id] };
  const out: Styles = { ...styles, ...Object.fromEntries(sharedPieces(set).map((id) => [id, shared])) };
  if (!out.gele) out.gele = { color: shared.color, color2: shared.color2 };
  return out;
}

export const OUTFIT_SETS: OutfitSet[] = [
  {
    id: 'set_suit_tie', label: 'Elegant suit & tie', top: 'suit_shirt_tie', jacket: 'suit_jacket', bottom: 'suit_trousers', accessories: [], shoes: 'oxfords',
    patterns: ['suiting', 'solid', 'linen'], color: '#2b2d33', color2: '#3d4048',
  },
  {
    id: 'set_clergy', label: 'Clerical shirt & overcoat', top: 'clerical_shirt', jacket: 'overcoat', bottom: 'suit_trousers', accessories: ['silver_cross', 'gloves'], shoes: 'oxfords',
    patterns: ['suiting', 'solid'], color: '#141416', color2: '#26262c',
  },
  {
    id: 'set_pantsuit', label: 'Pantsuit & silk blouse', top: 'silk_blouse', jacket: 'suit_jacket', bottom: 'suit_trousers', accessories: ['fine_pendant', 'watch_gold'], shoes: 'heels', carry: 'handbag',
    patterns: ['suiting', 'linen', 'solid'], color: '#c9b597', color2: '#b9a382',
  },
  {
    id: 'set_thobe', label: 'Thobe & keffiyeh', top: 'thobe', bottom: 'none', accessories: ['gold_necklace_long', 'watch_gold', 'gold_ring', 'sunglasses'], shoes: 'slides', hat: 'keffiyeh',
    patterns: ['linen', 'solid'], color: '#f4f2ec', color2: '#e3dfd4',
  },
  {
    id: 'set_ankara_gown', label: 'Ankara gown', top: 'ankara_gown', bottom: 'none', accessories: ['gold_necklace'], shoes: 'heels',
    patterns: ['ankara_floral', 'ankara_web', 'ankara', 'lace', 'solid'], color: '#4b2a9a', color2: '#e9e4f2',
  },
  {
    id: 'set_ankara_peplum', label: 'Ankara peplum & skirt', top: 'peplum_top', bottom: 'pencil_skirt_midi', accessories: ['gold_necklace'], shoes: 'heels',
    patterns: ['ankara_web', 'ankara_floral', 'ankara', 'lace', 'solid'], color: '#d2711c', color2: '#150c08',
  },
  {
    id: 'set_aso_ebi', label: 'Aso-ebi lace & gele', top: 'lace_top', bottom: 'pencil_skirt_maxi', accessories: ['gele', 'coral_beads'], shoes: 'heels',
    patterns: ['lace', 'damask', 'ankara', 'solid'], color: '#c98aa0', color2: '#e6b3c4',
  },
  {
    id: 'set_street_tee_jeans', label: 'Tee & baggy jeans', top: 'oversized_tee', bottom: 'baggy_jeans', accessories: ['cuban_chain'], shoes: 'sneakers', hat: 'baseball_cap',
  },
  {
    id: 'set_gold_bikini', label: 'Gold bikini', top: 'bikini_top', bottom: 'bikini_bottom', accessories: ['sunglasses'], shoes: 'flipflops',
    patterns: ['foil', 'solid', 'ankara', 'leopard'], color: '#c9963a', color2: '#fff1c4',
  },
  {
    id: 'set_prison_jumpsuit', label: 'Prison jumpsuit', top: 'prison_top', bottom: 'prison_trousers', accessories: [], shoes: 'sneakers', carry: 'backpack',
    patterns: ['workwear', 'solid'], color: '#e2621f', color2: '#4a3a2a',
  },
  {
    id: 'set_pastel_suit', label: 'Pastel suit & tropical shirt', top: 'camp_shirt', jacket: 'suit_jacket', bottom: 'suit_trousers', accessories: ['gold_chains', 'aviators', 'watch_gold'], shoes: 'loafers',
    patterns: ['linen', 'suiting', 'solid'], color: '#e9b7c0', color2: '#f3d6db',
  },
  {
    id: 'set_wedding_gown', label: 'Wedding gown & veil', top: 'wedding_gown', bottom: 'none', accessories: ['bridal_veil', 'pearl_necklace'], shoes: 'heels',
  },
  {
    id: 'set_santa', label: 'Father Christmas suit', top: 'santa_coat', bottom: 'santa_trousers', accessories: ['gloves'], shoes: 'tall_boots', hat: 'santa_hat',
    patterns: ['velvet', 'solid'], color: '#b3141c', color2: '#e0505a',
  },
  {
    id: 'set_cocktail_dress', label: 'Red cocktail dress (short)', top: 'cocktail_dress', bottom: 'none', accessories: [], shoes: 'heels',
  },
];
export const setById = new Map(OUTFIT_SETS.map((x) => [x.id, x]));

/** Tops worn alone in their set (a gown, a thobe), and sewn and pack dresses: they cover the legs too. */
const wholeTops = new Set(OUTFIT_SETS.filter((x) => x.bottom === 'none').map((x) => x.top));
const coversLegs = (top: string) => wholeTops.has(top) || sewnSlot(top) === 'dress';
/**
 * The plain pieces that take a full outfit's place where nothing else is chosen: a tee and straight trousers, the
 * trousers in plain charcoal unless they have a style already.
 */
export const PLAIN_TOP = 'oversized_tee', PLAIN_BOTTOM = 'suit_trousers';
export const PLAIN_BOTTOM_STYLE = { pattern: 'solid', color: '#33363c' };

/**
 * The params for wearing a top, jacket or bottom (Ara's own, sewn or a pack's): picked over a full outfit, it takes
 * the outfit off. An outfit set's pieces and colours carry over; a ready-made outfit leaves a plain tee and trousers
 * wherever nothing else is chosen or left from before (no trousers under a dress), so the character isn't left in
 * underwear. Choosing none for a piece keeps it off.
 */
export function wearSeparates(p: HumanParams, patch: Partial<Pick<HumanParams, 'top' | 'jacket' | 'bottom'>>): Partial<HumanParams> {
  if (p.outfit === 'none') return patch;
  const set = setById.get(p.outfit);
  const pieces = set ? { top: set.top, jacket: set.jacket ?? 'none', bottom: set.bottom, garmentStyles: setStyles(set, p.garmentStyles) } : {};
  const top = patch.top ?? pieces.top ?? p.top, bottom = patch.bottom ?? pieces.bottom ?? p.bottom;
  const plain = {
    ...(patch.top === undefined && top === 'none' ? { top: PLAIN_TOP } : {}),
    ...(patch.bottom === undefined && (bottom === 'none' || bottom === 'briefs') && !coversLegs(patch.top === undefined && top === 'none' ? PLAIN_TOP : top) ? { bottom: PLAIN_BOTTOM } : {}),
  };
  const styles = pieces.garmentStyles ?? p.garmentStyles;
  const dyed = plain.bottom && !styles[PLAIN_BOTTOM] ? { garmentStyles: { ...styles, [PLAIN_BOTTOM]: { ...PLAIN_BOTTOM_STYLE } } } : {};
  return { outfit: 'none', ...pieces, ...plain, ...dyed, ...patch };
}
