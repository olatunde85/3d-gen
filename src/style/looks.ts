/**
 * Ara Style's looks and wardrobe. A look names the pieces worn together (a top or a dress, an outer layer, a bottom,
 * shoes) and how they are worn; trying it on dresses the user's own character in them, keeping its body, face and
 * hair. The lineup pictures show each look on a model of its own (`model`, used only to render the picture).
 *
 * Both lists are data, read from the asset folder: `style/looks.json` and `style/wardrobe.json`, with a picture per
 * look (`style/<id>.jpg`) and per piece (`style/piece_<id>.jpg`). A look whose pieces aren't all in the catalog is
 * left out; with no lists at all the page shows the wardrobe from the catalog alone.
 */
import type { Catalog } from '../core/assets';
import type { HumanParams } from '../core/params';
import { sewnStates, type WearState } from '../core/garments';
import { packSlot } from '../core/packs/garments';

export type Wearer = 'women' | 'men' | 'all';

export interface Look {
  id: string;
  name: string;
  /** The collection or kind of look (Everyday, Streetwear, Relaxed tailoring). */
  kind: string;
  wearer: Exclude<Wearer, 'all'>;
  lede: string;
  /** A short styling note. */
  note?: string;
  /** A top or a dress. */
  top: string;
  jacket?: string;
  /** 'none' under a dress. */
  bottom: string;
  shoes: string;
  /** Socks worn with Ara's own shoes (none if absent), and their colour. */
  socks?: { id: string; color: string };
  /** Wear states by piece id. */
  wear?: Record<string, WearState[]>;
  /** Ara's belt, tie, pocket square, watch, bag, hat and necklace worn with it, by pack garment id ("ara-belts/black");
   * one not loaded is left off. The watch goes on the left wrist. */
  belt?: string;
  tie?: string;
  pocket?: string;
  wrist?: string;
  bag?: string;
  hat?: string;
  necklace?: string;
  /** The muse who wears it in the lineup picture, and who puts it on when the muse worn is dressed for the other wearer. */
  muse?: string;
}

/** What the wardrobe knows about a piece beyond its catalog entry: its family (pieces that differ only in colour). */
export interface PieceNote {
  family: string;
  name: string;
  colour: string;
  hex: string;
  wearer: Wearer;
  kind: 'Tops' | 'Layers' | 'Bottoms' | 'Dresses' | 'Underwear';
  /** How long its sleeves are cut (tops, layers and dresses with sleeves), for the cards' flats. */
  sleeve?: 'short' | 'long';
  /** The other half of a suit in the same cloth (a jacket's trousers, the trousers' jacket): another colour of one
   * puts the other on in that colour too, while the two are worn together. */
  pair?: string;
  /** The hat made to go with it (`pack/id`, a kit's bucket hat in its colour): another colour of the piece changes
   * that hat to the new colour's, while it is worn. */
  hat?: string;
}

export type Slot = 'top' | 'jacket' | 'bottom' | 'shoes';

export interface Piece {
  id: string;
  slot: Slot;
  /** The family's name, without the colour. */
  name: string;
  colour?: string;
  hex?: string;
  family: string;
  wearer: Wearer;
  dress: boolean;
  states: WearState[];
  /** It can be dyed any colour (a solid piece with a grey copy of its cloth). */
  dye: boolean;
  /** Underwear: worn in the underwear looks, and offered in Swap only in place of other underwear. */
  underwear: boolean;
  /** How long its sleeves are cut, where the wardrobe notes say. */
  sleeve?: 'short' | 'long';
  /** The other half of its suit, where the wardrobe notes say. */
  pair?: string;
  /** The hat that goes with it, where the wardrobe notes say. */
  hat?: string;
  picture?: string;
}

/** The colours a solid piece can be dyed, beside the colours it is made in. */
export const DYES: [string, string][] = [
  ['Black', '#1c1c1e'], ['Ivory', '#efeadf'], ['Stone', '#c6bca8'], ['Camel', '#a3845f'], ['Rust', '#a24b2a'], ['Burgundy', '#682231'],
  ['Rose', '#d49ea2'], ['Butter', '#e6d08a'], ['Olive', '#5d6240'], ['Forest', '#2e4a36'], ['Sky', '#9bb7d4'], ['Cobalt', '#33508c'], ['Navy', '#1f2942'], ['Charcoal', '#3a3a3e'],
];

/** A model to dress: a body, face and hair (no clothes), from `style/muses.json`, with a portrait `style/muse_<id>.jpg`. */
export interface Muse {
  id: string;
  name: string;
  /** A few words about them (build, hair). */
  about: string;
  params: Partial<HumanParams>;
  picture: string;
}

export interface Wardrobe {
  looks: Look[];
  muses: Muse[];
  pieces: Piece[];
  byId: Map<string, Piece>;
  lookPicture(id: string): string;
}

async function json<T>(url: string): Promise<T | undefined> {
  try {
    const r = await fetch(url, { cache: 'no-store' });
    return r.ok ? ((await r.json()) as T) : undefined;
  } catch {
    return undefined;
  }
}

/** Reads the looks and the wardrobe notes, and lists every piece the catalog has in a slot Ara Style shows. */
export async function loadWardrobe(assetsUrl: string, cat: Catalog): Promise<Wardrobe> {
  const [looks = [], notes = {}, muses = []] = await Promise.all([
    json<Look[]>(`${assetsUrl}style/looks.json`), json<Record<string, PieceNote>>(`${assetsUrl}style/wardrobe.json`), json<Omit<Muse, 'picture'>[]>(`${assetsUrl}style/muses.json`),
  ]);
  const noted = Object.keys(notes).length > 0;
  const variants = new Set(cat.outfits.flatMap((o) => Object.values(o.states ?? {})));
  const pieces: Piece[] = [];
  for (const o of cat.outfits) {
    if (!o.slot || variants.has(o.id)) continue;
    const n = notes[o.id];
    // With notes, only the pieces they describe (trial builds stay out of the lineup's wardrobe).
    if (noted && !n) continue;
    pieces.push({
      id: o.id, slot: o.slot === 'outer' ? 'jacket' : o.slot === 'dress' ? 'top' : o.slot, name: n?.name ?? o.name, colour: n?.colour, hex: n?.hex ?? o.material?.average,
      family: n?.family ?? o.id, wearer: n?.wearer ?? 'all', dress: o.slot === 'dress', states: n?.kind === 'Underwear' ? [] : sewnStates(o.id), dye: !!o.material?.dye && o.material.dye !== o.material.diffuse, underwear: n?.kind === 'Underwear', sleeve: n?.sleeve, pair: n?.pair, hat: n?.hat, picture: noted ? `${assetsUrl}style/piece_${o.id}.jpg` : undefined,
    });
  }
  // Only Ara's own shoes: the older catalog pairs stay out of Ara Style.
  for (const s of cat.shoes) {
    if (!s.id.startsWith('ara_')) continue;
    pieces.push({ id: s.id, slot: 'shoes', name: s.name, colour: undefined, hex: undefined, family: s.id, wearer: 'all', dress: false, states: [], dye: false, underwear: false, picture: thumbUrl(assetsUrl, s.thumb) });
  }
  const byId = new Map(pieces.map((p) => [p.id, p]));
  const has = (id: string | undefined) => !id || id === 'none' || byId.has(id);
  return {
    looks: looks.filter((l) => has(l.top) && has(l.jacket) && has(l.bottom) && has(l.shoes)),
    muses: muses.map((m) => ({ ...m, picture: `${assetsUrl}style/muse_${m.id}.jpg` })),
    pieces,
    byId,
    lookPicture: (id) => `${assetsUrl}style/${id}.jpg`,
  };
}

const thumbUrl = (assetsUrl: string, thumb?: string) => (thumb ? `${assetsUrl}${thumb}` : undefined);

/** The socks a look can wear. */
export const SOCK_IDS = ['ankle_socks', 'crew_socks'];

/** The families of tops worn buttoned at the collar, so a tie or bow tie can go under them. */
export const TIE_TOPS = new Set(['dress-shirt', 'tux-shirt', 'oxford-dress-shirt']);

/** The parameters that dress a character in a look (its pieces, how they are worn, its shoes, belt, tie, bag and necklace), nothing else. */
export function lookParams(p: HumanParams, look: Look): Partial<HumanParams> {
  const styles = { ...p.garmentStyles };
  for (const id of [look.top, look.jacket, look.bottom]) {
    if (!id || id === 'none') continue;
    // worn as made: a colour dyed on the piece before comes off
    const { color: _, ...rest } = styles[id] ?? {};
    styles[id] = { ...rest, wear: look.wear?.[id] ?? [] };
  }
  // A look is a whole outfit: its belt, tie, pocket square, bag and hat replace the ones worn, and a look without them
  // takes them off (a hat from the builder's own catalog stays); its watch replaces what is worn on the wrists, and its
  // necklace the one worn (a look without one leaves the necklace on, as it does earrings).
  const accessories = (p.accessories ?? []).filter((a) => !SOCK_IDS.includes(a) && !['belt', 'neck', 'pocket', 'bag'].includes(packSlot(a) ?? '') && !(look.wrist && packSlot(a) === 'wrist') && !(look.necklace && packSlot(a) === 'necklace'));
  for (const [id, slot] of [[look.belt, 'belt'], [look.tie, 'neck'], [look.pocket, 'pocket'], [look.wrist, 'wrist'], [look.bag, 'bag'], [look.necklace, 'necklace']] as const) if (id && packSlot(id) === slot) accessories.push(id);
  if (look.socks) { accessories.push(look.socks.id); styles[look.socks.id] = { pattern: 'rib', color: look.socks.color, color2: look.socks.color }; }
  const bag = !!look.bag && packSlot(look.bag) === 'bag';
  const hat = look.hat && packSlot(look.hat) === 'hat' ? look.hat : p.hat.includes('/') ? 'none' : p.hat;
  return { outfit: 'none', top: look.top, jacket: look.jacket ?? 'none', bottom: look.bottom, shoes: look.shoes, hat, accessories, garmentStyles: styles, ...(bag ? { carry: 'none' as const } : {}) };
}

/** What a character's clothes are: everything a muse keeps when another body is chosen. */
const CLOTHES = new Set<keyof HumanParams>(['outfit', 'top', 'jacket', 'bottom', 'shoes', 'hat', 'accessories', 'garmentStyles', 'outfitTint', 'outfitPattern', 'underwear',
  'weapon', 'carry', 'vehicle', 'vehicleStyle', 'detail', 'rig', 'faceBones', 'restPose', 'animations', 'faceShapes', 'speechShapes', 'name', 'seed', 'imported']);

/** The parameters that make a character `body` (a muse's or the builder's character) without changing its clothes. */
export function bodyParams(body: Partial<HumanParams>, defaults: HumanParams): Partial<HumanParams> {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(defaults) as (keyof HumanParams)[]) if (!CLOTHES.has(k)) out[k] = k in body ? body[k] : defaults[k];
  return out as Partial<HumanParams>;
}

/** Whether a character has this body (every body parameter given matches). */
export const hasBody = (p: HumanParams, body: Partial<HumanParams>) =>
  Object.entries(body).every(([k, v]) => !CLOTHES.has(k as keyof HumanParams) && JSON.stringify(p[k as keyof HumanParams]) === JSON.stringify(v));

/** Whether the character wears exactly the look's pieces (how they are worn aside). */
export const wearsLook = (p: HumanParams, look: Look) =>
  p.outfit === 'none' && p.top === look.top && p.jacket === (look.jacket ?? 'none') && p.bottom === look.bottom && p.shoes === look.shoes;
