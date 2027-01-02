/**
 * Head styles by pack, kept separate from the registry like garments so a lookup doesn't load the animation lists.
 */
import { HEAD_AREAS, HEAD_COLOR, MAX_HEAD_SHAPES, type HeadAreaId, type HeadChoice, type HeadHair, type HeadPart, type HeadShape, type HeadVariant, type PackHead } from './format';

type Body = keyof PackHead['variants'];
export interface LoadedHead {
  /** Full item ID, e.g. "portrait/classic". */
  id: string;
  name: string;
  bodies: readonly Body[];
  head: PackHead;
  pack: { id: string; name: string; serial: number; author?: string; license?: string };
}

const byPack = new Map<string, readonly LoadedHead[]>();

/** Returns the previous styles so the registry can restore them if registration fails. */
export function setPackHeads(pack: string, heads: readonly LoadedHead[]) {
  const previous = byPack.get(pack);
  if (heads.length) byPack.set(pack, heads);
  else byPack.delete(pack);
  return previous ?? [];
}

export const packHeads = (): LoadedHead[] => [...byPack.values()].flat();

/** An absent style or unsupported body leaves the character's human head in place. */
export function packHead(id: string | undefined, body: Body): LoadedHead | undefined {
  if (!id) return undefined;
  return byPack.get(id.split('/')[0])?.find((h) => h.id === id && h.bodies.includes(body));
}

/** Recipes can outlive a pack version or switch bodies. Interpret each value against the active variant. */
export function headShapeValue(shape: HeadShape, values?: Record<string, number>): number {
  const value = values?.[shape.id];
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(shape.min, Math.min(shape.max, value)) : shape.default;
}

/** The two variants or a replacement pack may have different controls. Retain the other settings
 * while they fit in the recipe, then discard inactive ones first. */
export function setHeadShape(shapes: readonly HeadShape[], values: Record<string, number> | undefined, id: string, value: number) {
  const next = { ...values, [id]: value };
  const keys = Object.keys(next);
  let excess = keys.length - MAX_HEAD_SHAPES;
  if (excess > 0) {
    const active = new Set(shapes.map((s) => s.id));
    for (const key of keys) {
      if (active.has(key)) continue;
      delete next[key];
      if (!--excess) break;
    }
  }
  return next;
}

type Choice = HeadChoice<unknown> | HeadHair;
/** The cuts or faces a body has (a style's shared cut parts suit every body of the style). */
export const headChoicesFor = <C extends Choice>(list: readonly C[] | undefined, body: Body): C[] => (list ?? []).filter((c) => c.variants?.[body] || 'parts' in c);

/** A saved choice can outlive a pack version or switch bodies: an unknown ID gets the body's default, then its first. */
export function headChoice<C extends Choice>(list: readonly C[] | undefined, body: Body, id: string | undefined, fallback: string | undefined) {
  const offered = headChoicesFor(list, body);
  return offered.find((c) => c.id === id) ?? offered.find((c) => c.id === fallback) ?? offered[0];
}

/** A cut's parts for a body: its own, else the shared ones. */
export const hairParts = (hair: HeadHair | undefined, body: Body): HeadPart[] => hair?.variants?.[body]?.parts ?? hair?.parts ?? [];

/** The character's choices within a style. */
export interface HeadPicks {
  headHair?: string;
  headFace?: string;
  headColors?: Partial<Record<HeadAreaId, string>>;
}

/** What a body of this style is drawn with: its cut, its face and the colours of the areas it paints. */
export function headDesign(style: LoadedHead, body: Body, picks: HeadPicks) {
  const variant: HeadVariant = style.head.variants[body]!;
  const hair = headChoice(style.head.hair, body, picks.headHair, variant.defaults?.hair);
  const face = headChoice(style.head.faces, body, picks.headFace, variant.defaults?.face);
  const colors: Partial<Record<HeadAreaId, string>> = {};
  for (const area of HEAD_AREAS) {
    const chosen = picks.headColors?.[area], own = variant.areas?.[area]?.color;
    if (own && chosen && HEAD_COLOR.test(chosen) && chosen.toLowerCase() !== own.toLowerCase()) colors[area] = chosen.toLowerCase();
  }
  return { variant, hair, face, colors, skinColor: colors.skin ?? variant.skinColor };
}
