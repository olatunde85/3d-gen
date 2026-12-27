import type { AssetLibrary } from '../assets';
import { ageToYears, type HumanParams } from '../params';
import { makeBody } from './body';
import { bootShafts, garmentById, sandals, type GarmentStyle, type GCtx, type GPart } from './catalog';
import type { FittedOutfit } from './kit';
import { layerUnderJacket } from './layering';
import { PATTERNS, type Pattern, type TexOut } from './textures';
import { flipFlops } from './beach';
import { setById, setStyles } from './sets';
import { bridgeCrotch, hasSkirt, outfitSkirtMix, skirtHang } from './gowns';
import { sewnSlot, sewnVariant, wearStates } from './sewn';

export { GARMENTS, garmentById } from './catalog';
export type { GarmentDef } from './kit';
export { PATTERNS } from './textures';
export { sewnSlot, sewnStates, sewnVariant, setSewnPieces, WEAR_EXCLUSIVE, WEAR_LABELS, WEAR_STATES, wearStates, type SewnSlot, type WearState } from './sewn';
export { archFeet } from './heels';
export { OUTFIT_SETS, PLAIN_BOTTOM, PLAIN_TOP, setById, setStyles, sharedPieces, wearSeparates, type OutfitSet } from './sets';

/** A sewn skirt's cloth bridged over the dips round the crotch (see bridgeCrotch); points in decimetres. */
export function skirtBridge(lib: AssetLibrary, coords: Float32Array, normals: Float32Array, P: Float32Array) {
  bridgeCrotch(makeBody(coords, normals, lib.base.arrays.regions as Uint8Array, lib.base.meta.joints), P);
}

/** How a ready-made outfit's skirt moves (see outfitSkirtMix), or undefined when it has none. */
export function outfitSkirt(lib: AssetLibrary, coords: Float32Array, normals: Float32Array, P: Float32Array, sewn?: { edges: number[] }): GPart['skinMix'] | undefined {
  return outfitSkirtMix(makeBody(coords, normals, lib.base.arrays.regions as Uint8Array, lib.base.meta.joints), P, sewn);
}

/**
 * How much each point of an outfit's skirt hangs free of the legs (see skirtHang), from its skirt mix if it has one,
 * or undefined for an outfit without a skirt (`skirt`: one known to be a skirt).
 */
export function outfitHang(lib: AssetLibrary, coords: Float32Array, normals: Float32Array, P: Float32Array, mix?: GPart['skinMix'], skirt = false): Float32Array | undefined {
  const b = makeBody(coords, normals, lib.base.arrays.regions as Uint8Array, lib.base.meta.joints);
  return mix || skirt || hasSkirt(b, P) ? skirtHang(b, P, mix) : undefined;
}

export interface Dressing {
  top?: string;
  jacket?: string;
  bottom?: string;
  /**
   * Sewn pieces (catalog outfits with a slot), by the piece worn (a variant for the wear states on): the top (or a
   * dress) and the bottom in place of generated ones, and an outer layer over them in the jacket's place.
   */
  sewnTop?: string;
  sewnBottom?: string;
  sewnOuter?: string;
  /** The sewn top is a dress: it stands for the bottom too. */
  dress?: boolean;
  /** The sewn top is tucked into the bottom. */
  tucked?: boolean;
  /** Only the sewn top's left front tail is tucked into the bottom (with `tucked`). */
  halfTucked?: boolean;
  underwear: boolean;
  accessories: string[];
  /** Built-in footwear, or a generated shoe's garment id (heels, sneakers, loafers). */
  footwear?: 'sandals' | 'boots' | 'flipflops' | string;
  styles: HumanParams['garmentStyles'];
}

/**
 * What the character actually wears. Topless and bottomless (no underwear)
 * are adult-only (18+): younger female characters always get a top, and every
 * under-18 character keeps underwear (briefs, except under a floor-length gown, which covers them).
 */
export function dressing(p: HumanParams): Dressing {
  // An outfit set dresses its own top and bottom, sharing the set's pattern and colours.
  const set = setById.get(p.outfit);
  const pieces = p.outfit === 'none' || !!set;
  const minor = ageToYears(p.age) < 18;
  const underwear = p.underwear || minor;
  const topId = set ? set.top : p.top, bottomId = set ? set.bottom : p.bottom;
  // A sewn dress is worn as the top and stands for the bottom as well.
  const dress = pieces && sewnSlot(topId) === 'dress';
  let top = pieces && topId !== 'none' && garmentById.has(topId) ? topId : undefined;
  let bottom = pieces && !dress && bottomId !== 'none' && garmentById.has(bottomId) ? bottomId : undefined;
  const jacketId = set ? (set.jacket ?? 'none') : p.jacket;
  // A fitted full outfit can still carry an outer jacket (the street racer's sportsuit), or a sewn outer layer.
  const jacket = garmentById.get(jacketId)?.slot === 'jacket' ? jacketId : undefined;
  const styles = set ? setStyles(set, p.garmentStyles) : p.garmentStyles;
  const wear = (id: string) => styles[id]?.wear ?? [];
  const sewnTop = pieces && (sewnSlot(topId) === 'top' || dress) ? sewnVariant(topId, wear(topId)) : undefined;
  const sewnBottom = pieces && !dress && sewnSlot(bottomId) === 'bottom' ? sewnVariant(bottomId, wear(bottomId)) : undefined;
  // A shirt (a top) worn as the outer layer is worn open: its open version, which is an outer piece.
  const asOuter = sewnSlot(jacketId) === 'top' ? sewnVariant(jacketId, [...wear(jacketId), 'open'], 'outer') : jacketId;
  const sewnOuter = sewnSlot(asOuter) === 'outer' ? (asOuter === jacketId ? sewnVariant(jacketId, wear(jacketId)) : asOuter) : undefined;
  if (pieces && !bottom && !sewnBottom && underwear && !(top && garmentById.get(top)?.fullLength)) bottom = 'briefs';
  if (pieces && !top && !sewnTop && p.gender < 0.5 && minor) top = 'tank_top';
  const tuckedAs = wearStates(wear(topId)).find((w) => w === 'tucked' || w === 'halfTucked');
  const tucked = !!sewnTop && !dress && !!tuckedAs && (!!sewnBottom || (!!bottom && bottom !== 'briefs'));
  return {
    top,
    jacket,
    bottom,
    sewnTop,
    sewnBottom,
    ...(sewnOuter ? { sewnOuter } : {}),
    ...(dress ? { dress } : {}),
    ...(tucked ? { tucked, ...(tuckedAs === 'halfTucked' ? { halfTucked: true } : {}) } : {}),
    underwear,
    accessories: [
      ...p.accessories.filter((a) => garmentById.get(a)?.slot === 'acc'),
      ...(garmentById.get(p.hat)?.slot === 'hat' ? [p.hat] : []),
      ...(garmentById.get(p.carry)?.slot === 'bag' ? [p.carry] : []),
    ],
    footwear: p.shoes === 'sandals' ? 'sandals' : p.shoes === 'combat_boots' ? 'boots' : p.shoes === 'flipflops' ? 'flipflops' : garmentById.get(p.shoes)?.slot === 'feet' ? p.shoes : undefined,
    styles,
  };
}

/** The MakeHuman outfits the dressed garments are cut from. */
export function outfitsUsed(d: Dressing): string[] {
  const ids = [d.top, d.jacket, d.bottom, ...d.accessories].map((id) => (id ? garmentById.get(id)?.fromOutfit : undefined));
  return [...new Set(ids.filter((x): x is string => !!x))];
}

function hashKey(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

export function styleOf(id: string, styles: HumanParams['garmentStyles']): GarmentStyle {
  const def = garmentById.get(id)!;
  const o = styles[id] ?? {};
  const pattern = (o.pattern && PATTERNS.includes(o.pattern as Pattern) ? o.pattern : def.patterns[0]) as Pattern;
  const number = def.number === undefined ? undefined : Number.isInteger(o.number) && o.number! >= 0 && o.number! <= 99 ? o.number : def.number;
  return { pattern, color: o.color ?? def.color, color2: o.color2 ?? def.color2, ...(number === undefined ? {} : { number }) };
}

/** Register a generated texture once (by key) and return its file names. */
export function genTexture(lib: AssetLibrary, key: string, make: () => TexOut): { map: string; normalMap?: string; alpha: boolean } {
  const id = `gen_${hashKey(key)}`;
  const color = `${id}.png`, normal = `${id}_n.png`;
  if (!lib.hasTexture(color)) {
    const t = make();
    lib.registerTexture(color, t.color);
    if (t.normal) lib.registerTexture(normal, t.normal);
    lib.registerTexture(`${id}.alpha`, new Uint8Array([t.alpha ? 1 : 0]));
  }
  const alpha = (lib.peekTexture(`${id}.alpha`)?.[0] ?? 0) === 1;
  return { map: color, normalMap: lib.hasTexture(normal) ? normal : undefined, alpha };
}

/**
 * `under`: a sewn top already fitted (points in decimetres), which the accessories lie on; `outer`: a sewn outer layer
 * over it, which they lie on as on a jacket.
 */
export function buildGarments(lib: AssetLibrary, coords: Float32Array, normals: Float32Array, faceVerts: Uint32Array, d: Dressing, outfits: Record<string, FittedOutfit> = {}, under?: Float32Array, outer?: Float32Array, underShoes?: Uint8Array, shoeGap?: Float32Array): GPart[] {
  if (!d.top && !d.jacket && !d.bottom && !d.accessories.length && !d.footwear) return [];
  const body = makeBody(coords, normals, lib.base.arrays.regions as Uint8Array, lib.base.meta.joints);
  const g: GCtx = {
    body,
    faceVerts,
    layered: { top: !!d.top || !!under, bottom: !!d.bottom && d.bottom !== 'briefs', topId: d.top, bottomId: d.bottom },
    underwear: d.underwear,
    texture: (key, make) => genTexture(lib, key, make),
    outfits,
    underShoes,
    shoeGap,
  };
  if (under) g.worn = Array.from({ length: under.length / 3 }, (_, i) => [under[i * 3], under[i * 3 + 1], under[i * 3 + 2]] as [number, number, number]);
  if (outer) g.jacket = Array.from({ length: outer.length / 3 }, (_, i) => [outer[i * 3], outer[i * 3 + 1], outer[i * 3 + 2]] as [number, number, number]);
  const parts: GPart[] = [];
  // Which parts are the top's and the jacket's.
  const tops = { top: new Set<GPart>(), jacket: new Set<GPart>() };
  const dress = (id: string | undefined) => {
    if (!id) return;
    const built = garmentById.get(id)!.build(g, styleOf(id, d.styles));
    parts.push(...built);
    if (id === d.bottom) built.forEach((p) => (p.bottom = true));
    if (id === d.top || id === d.jacket) built.forEach((p) => (p.top = true));
    if (id === d.top) g.topParts = built;
    if (id === d.jacket) g.jacketParts = built;
    if (id === d.top && d.jacket) built.forEach((p) => tops.top.add(p));
    if (id === d.jacket) built.forEach((p) => tops.jacket.add(p));
    // The bottom and top, and the jacket over them: what later layers rest on.
    if (id === d.bottom || id === d.top || id === d.jacket) {
      const pts: [number, number, number][] = [];
      for (const p of built) for (let i = 0; i < p.mesh.positions.length; i += 3) pts.push([p.mesh.positions[i], p.mesh.positions[i + 1], p.mesh.positions[i + 2]]);
      if (id === d.jacket) g.jacket = pts;
      else g.worn = [...(g.worn ?? []), ...pts];
    }
  };
  for (const id of [d.bottom, d.top, d.jacket, ...d.accessories]) dress(id);
  if (d.top && d.jacket && !garmentById.get(d.top)?.preserveUnderJacket && !garmentById.get(d.jacket)?.preserveUnderJacket)
    layerUnderJacket(body, parts, tops.top, tops.jacket);
  if (d.footwear === 'sandals') parts.push(...sandals(g));
  if (d.footwear === 'boots') parts.push(...bootShafts(g));
  if (d.footwear === 'flipflops') parts.push(...flipFlops(g));
  const shoe = d.footwear ? garmentById.get(d.footwear) : undefined;
  if (shoe?.slot === 'feet') parts.push(...shoe.build(g, styleOf(shoe.id, d.styles)));
  return parts;
}
