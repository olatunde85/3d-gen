/**
 * Shared garment toolkit: types, materials and the shape helpers (shells,
 * hull-lofted skirts, limb bands, beads) that every garment builds on.
 * Everything is in MakeHuman decimetres.
 */
import type { PolyMesh } from '../geometry';
import type { Vec3 } from '../math';
import type { Material } from '../mesh';
import { cm, REGION, type Body, type VInfo } from './body';
import { along, ellipsoid, frameOf, hullRing, loftRings, merge, orientOutward, solidBand, v3, type Plane } from './ring';
import { buildShell, UVs, type ShellSpec } from './shell';
import { makePattern, type Pattern, type TexOut } from './textures';

/**
 * 'jacket': worn over the top (the params' `jacket`). 'hat': picked in the Hat section (the params'
 * `hat`), and 'bag' in the Props section (the params' `carry`), both built like an accessory.
 */
export type Slot = 'top' | 'jacket' | 'bottom' | 'acc' | 'feet' | 'hat' | 'bag';

export interface GarmentStyle {
  pattern: Pattern;
  color: string;
  color2: string;
  /** A jersey's number (0-99), for garments that have one. */
  number?: number;
}

export interface GarmentDef {
  id: string;
  label: string;
  slot: Slot;
  /** Patterns offered in the UI (first = default). */
  patterns: Pattern[];
  /** What the two colours are called in the UI (default Colour / Accent). */
  colorLabels?: [string, string];
  /** A floor-length dress: it covers everything briefs would, so none are added under it. */
  fullLength?: boolean;
  /** Only worn as part of an outfit set (not listed with the separate pieces), e.g. a suit's shirt front. */
  setOnly?: boolean;
  /** On a top: keep it whole under a loose, open jacket. On a jacket (a sleeveless vest): keep any top whole under it. */
  preserveUnderJacket?: boolean;
  color: string;
  color2: string;
  /** A jersey's default number: the garment has a number (0-99) chosen in the UI. */
  number?: number;
  /**
   * A MakeHuman outfit whose fitted mesh the garment is cut from (`g.outfits[id]`), e.g. the shirt
   * of a casual suit.
   */
  fromOutfit?: string;
  /** Hides the skin it covers (opaque fitted garments). */
  build(g: GCtx, st: GarmentStyle): GPart[];
}

export interface GPart {
  mesh: PolyMesh;
  material: Material;
  /** A part of the bottom (trousers, shorts, a skirt and its trims): kept under a sewn top worn over it. */
  bottom?: boolean;
  /** A part of the top or of a jacket over it: set over a sewn bottom worn under it, and under a sewn outer layer. */
  top?: boolean;
  /** Body-face mask whose skin should be hidden under this part. */
  hides?: Uint8Array;
  /** Whether a point is inside this part (a closed shoe, up to its collar): close-fitting cloth there is tucked onto the skin. */
  encloses?: (p: Vec3) => boolean;
  /** Covers the crown: hair above its lowest point is trimmed. */
  headwear?: boolean;
  /** Covers all the hair (a head tie): the hairstyle is left out. */
  hidesHair?: boolean;
  /** Body faces this part sits over without hiding them (a cap over the scalp): no hair grows there. */
  over?: Uint8Array;
  /** Touches the ground (soles): used for grounding. */
  ground?: boolean;
  /**
   * A top's collar: never cut away under a jacket. It is laid over the jacket's collar, or with
   * `collarUnder` (a clerical band) tucked inside it.
   */
  collar?: boolean;
  collarUnder?: boolean;
  /** Fitted cloth that should be subdivided in HD. */
  smooth?: boolean;
  /**
   * Where to look up skin weights for each vertex (defaults to its position): loose cloth looks
   * nearer the hips or torso so it doesn't follow a single leg or arm.
   */
  skinAt?: Float32Array;
  /**
   * Skin as a mix (instead of `skinAt`): each entry's weights are looked up at its own positions
   * and mixed in by its per-vertex amount. Long cloth uses it to share smoothly between the hips
   * and both legs, which a single lookup can only do by jumping from one leg to the other.
   */
  skinMix?: { at: Float32Array; amount: Float32Array }[];
  /**
   * Part of a prop on its own joint (the camera): rigged characters get a root joint of this name at `pivot`, which
   * the animator keeps on the chest and clips can lift. Without `weight` the part moves rigidly with it; with it,
   * each vertex follows the joint by its weight and the body by the rest (a strap stretching from the neck).
   */
  prop?: { bone: 'Camera'; pivot: Vec3; weight?: Float32Array };
}

export interface FittedOutfit {
  mesh: PolyMesh;
  /** Base-mesh vertices the whole outfit hides (MakeHuman's delete list). */
  deleteVerts: Uint32Array;
  /** Per vertex: the nearest body vertex (under it). */
  ref: Uint32Array;
  /** The outfit's own normal map (folds, seams), on its UVs. */
  normalMap?: string;
}

export interface GCtx {
  body: Body;
  faceVerts: Uint32Array;
  /** Registers a generated texture, returns its file name. */
  texture(key: string, make: () => TexOut): { map: string; normalMap?: string; alpha: boolean };
  /** True when a top / bottom garment is worn (accessories sit a bit further out). */
  layered: { top: boolean; bottom: boolean; topId?: string; bottomId?: string };
  /** Briefs under wrappers / aprons / loincloths (always on for under-18 characters). */
  underwear: boolean;
  /** Vertices of the bottom and top already dressed, for things worn over them (necklaces lie on the top). */
  worn?: Vec3[];
  /** Top garment pieces already dressed, for accessories that follow its surface. */
  topParts?: GPart[];
  /** Jacket pieces already dressed, for accessories that follow the outermost surface. */
  jacketParts?: GPart[];
  /** MakeHuman outfits fitted to the body (and rigged), for garments cut from them. */
  outfits?: Record<string, FittedOutfit>;
  /** Vertices of the jacket over the top, for things worn over everything (a backpack). */
  jacket?: Vec3[];
  /** Body points the shoes hide (1 = hidden), for socks that stop where the shoe covers the foot. */
  underShoes?: Uint8Array;
  /** Per body vertex of the feet and lower legs: how far the nearest point of the shoes is (decimetres; none: no shoes). */
  shoeGap?: Float32Array;
}

// --- Helpers ---------------------------------------------------------------------

export const Y: Vec3 = [0, 1, 0];
export const Z: Vec3 = [0, 0, 1];
export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export function torsoY(b: Body, t: number) {
  return b.L.hipY + t * (b.L.neckY - b.L.hipY);
}

export function points(b: Body, test: (v: VInfo, i: number) => boolean): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 0; i < b.info.length; i++) if (b.regions[i] !== 255 && test(b.info[i], i)) out.push(b.p(i));
  return out;
}

export const isTrunk = (v: VInfo) => v.region === REGION.torso || v.region === REGION.hips;
/** Trunk plus the shoulder tops and lower neck, which the weight-based regions split oddly. */
export const isUpper = (v: VInfo) => isTrunk(v) || (v.region === REGION.neck && v.tt < 1.0) || (v.region === REGION.upperarm && v.t < 0.08 && v.tt > 0.78);
export const isLegs = (v: VInfo) => v.region === REGION.upperleg || v.region === REGION.lowerleg;

export function mat(name: string, tex: { map: string; normalMap?: string; alpha: boolean } | null, o: Partial<Material> = {}): Material {
  return {
    name, color: '#ffffff', roughness: 0.85, metalness: 0,
    map: tex?.map, normalMap: tex?.normalMap, alpha: tex?.alpha ? 'mask' : 'opaque', doubleSided: false, ...o,
  };
}

export function cloth(g: GCtx, name: string, st: GarmentStyle, o: Partial<Material> = {}) {
  const key = `${st.pattern}_${st.color}_${st.color2}`;
  const tex = g.texture(key, () => makePattern(st.pattern, st.color, st.color2));
  const rough = st.pattern === 'leather' ? 0.55 : st.pattern === 'techwear' ? 0.6 : 0.88;
  return mat(name, tex, { roughness: rough, ...o });
}

export const leatherStyle = (color = '#5a3a22'): GarmentStyle => ({ pattern: 'leather', color, color2: '#000000' });
export const GOLD: Partial<Material> = { color: '#d9a441', roughness: 0.32, metalness: 0.9 };
export const STEEL: Partial<Material> = { color: '#9aa1a8', roughness: 0.35, metalness: 0.85 };

export function shell(g: GCtx, spec: ShellSpec) {
  return buildShell(g.body, g.faceVerts, spec);
}

export function shellPart(g: GCtx, spec: ShellSpec, material: Material, hide = true): GPart[] {
  const r = shell(g, spec);
  if (!r) return [];
  return [{ mesh: r.mesh, material, hides: hide && material.alpha === 'opaque' ? r.covered : undefined, smooth: true }];
}

/** Horizontal plane at torso parameter t. */
export const hplane = (b: Body, y: number): Plane => ({ origin: [0, y, b.L.torsoZ], normal: Y });

/** Point on a ring at angle a (rings span -PI..PI with `samples` points). */
export function ringAt(ring: Vec3[], a: number): { p: Vec3; out: Vec3; tan: Vec3 } {
  const n = ring.length;
  const j = ((Math.round(((a + Math.PI) / (2 * Math.PI)) * n) % n) + n) % n;
  let c: Vec3 = [0, 0, 0];
  for (const p of ring) c = v3.add(c, v3.scale(p, 1 / n));
  const p = ring[j];
  const tan = v3.norm(v3.sub(ring[(j + 1) % n], ring[(j - 1 + n) % n]));
  const out = v3.norm(v3.sub(p, c));
  return { p, out, tan };
}

/**
 * Hull-lofted skirt (wrappers, tunic skirts, aprons) from yTop down to yBot.
 * Rings never get narrower going down, so the cloth hangs past the legs.
 */
export function skirt(
  b: Body, yTop: number, yBot: number, offset: number, flare: number, arc?: [number, number], samples = 40,
  uv: { uRepeats?: number; tileV?: number } = {},
): PolyMesh | null {
  const src = points(b, (v) => isTrunk(v) || isLegs(v));
  const k = Math.max(3, Math.ceil((yTop - yBot) / cm(3)));
  const rings: Vec3[][] = [];
  let centre: Vec3 | null = null;
  for (let i = 0; i <= k; i++) {
    const y = yTop + ((yBot - yTop) * i) / k;
    const r = hullRing(src, hplane(b, y), { slab: cm(2.5), samples, offset: offset + flare * (yTop - y), arc });
    if (!r) return null;
    if (!centre) {
      centre = [0, 0, 0];
      const full = hullRing(src, hplane(b, y), { slab: cm(2.5), samples: 16, offset: 0 })!;
      for (const p of full) centre = v3.add(centre, v3.scale(p, 1 / full.length));
    }
    if (rings.length) {
      const prev = rings[rings.length - 1];
      for (let j = 0; j < r.length; j++) {
        const d: Vec3 = [r[j][0] - centre[0], 0, r[j][2] - centre[2]];
        const pd: Vec3 = [prev[j][0] - centre[0], 0, prev[j][2] - centre[2]];
        const rl = v3.len(d), pl = v3.len(pd);
        if (rl < pl) r[j] = [centre[0] + (d[0] / (rl || 1)) * pl, r[j][1], centre[2] + (d[2] / (rl || 1)) * pl];
      }
    }
    rings.push(r);
  }
  return orientOutward(
    loftRings(rings, { closedAround: !arc, tileU: 0.3, tileV: uv.tileV ?? 0.3, uRepeats: uv.uRepeats }),
    [0, (yTop + yBot) / 2, b.L.torsoZ],
  );
}

/** Solid band around a limb at parameter t. */
export function limbBand(b: Body, region: number, side: number, t: number, width: number, thick: number, offset: number, tileU = 0.1): PolyMesh | null {
  const [a, c] = b.axis(region, side);
  const origin = v3.lerp(a, c, t);
  const pts = b.verts(region, side).map((v) => b.p(v));
  return solidBand(pts, { origin, normal: v3.sub(c, a) }, width, thick, offset, { samples: 20, tileU, slab: cm(1.5) });
}

/** Limb ring (for placing beads / fringe) at parameter t. */
export function limbRing(b: Body, region: number, side: number, t: number, offset: number, samples = 24) {
  const [a, c] = b.axis(region, side);
  const pts = b.verts(region, side).map((v) => b.p(v));
  return { ring: hullRing(pts, { origin: v3.lerp(a, c, t), normal: v3.sub(c, a) }, { slab: cm(1.2), samples, offset }), dir: v3.norm(v3.sub(c, a)) };
}

/** Diagonal strap plane from a shoulder (side s) to the opposite hip. */
export function strapPlane(b: Body, s: number, shoulderBias = 0.55): Plane {
  const neck = b.joint('neck01____head');
  const sh = b.joint(`upperarm01${s > 0 ? '.L' : '.R'}____head`);
  const top = v3.add(v3.lerp(neck, sh, shoulderBias), [0, cm(4), 0]);
  const hip: Vec3 = [-s * Math.abs(sh[0]) * 0.9, torsoY(b, 0.15), b.L.torsoZ];
  const mid = v3.lerp(top, hip, 0.5);
  return { origin: mid, normal: v3.norm(v3.cross(v3.sub(top, hip), Z)) };
}

export const strapPoints = (b: Body, s: number) =>
  points(b, (v) => isTrunk(v) || (v.region === REGION.upperarm && v.side === s && v.t < 0.3));

/** Beads (or shells) along a polyline, coloured from a palette texture. */
export function beads(ring: Vec3[], closed: boolean, spacing: number, r: Vec3, colors: number, centre: Vec3): PolyMesh | null {
  const parts: PolyMesh[] = [];
  for (const { p, tangent, i } of along(ring, spacing, closed)) {
    const out = v3.norm(v3.sub(p, centre));
    const f = frameOf(p, out, tangent);
    const cell = (i % colors) + 0.5;
    parts.push(ellipsoid({ o: f.o, x: f.y, y: f.x, z: f.z }, r, [cell / colors, 0.5], 6, 4));
  }
  return merge(parts);
}

/** Briefs under wrappers, skirts and aprons (always on for under-18 characters). */
export function briefsUnder(g: GCtx): GPart[] {
  if (!g.underwear) return [];
  return shellPart(g, {
    covers: (v) => (isTrunk(v) && v.t < 0.12) || (v.region === REGION.upperleg && v.t < 0.1),
    offset: cm(0.3), tile: 0.2,
  }, cloth(g, 'Briefs', { pattern: 'solid', color: '#4a3424', color2: '#000000' }));
}

/**
 * A flat sole under one foot (side s): the footprint outline pushed out by `margin`, with its top
 * `rise` above the bottom of the foot (a midsole wrapping up the sides) and `thick` deep.
 */
export function footSole(b: Body, s: number, thick: number, margin: number, rise = cm(0.1)): PolyMesh | null {
  const foot = b.verts(REGION.foot, s).map((v) => b.p(v));
  if (!foot.length) return null;
  let minY = Infinity;
  for (const p of foot) minY = Math.min(minY, p[1]);
  const ring = hullRing(foot, { origin: [0, minY, 0], normal: Y }, { slab: cm(40), samples: 48, offset: margin });
  if (!ring) return null;
  const top = ring.map((p) => [p[0], minY + rise, p[2]] as Vec3);
  const bot = ring.map((p) => [p[0], minY + rise - thick, p[2]] as Vec3);
  const side = loftRings([top, bot], { closedAround: true, tileU: 0.1 });
  const n = ring.length;
  const cap = (pts: Vec3[], flip: boolean): PolyMesh => ({
    positions: Float32Array.from(pts.flat()),
    faceSizes: Uint8Array.from([n]),
    faceVerts: Uint32Array.from(flip ? [...Array(n).keys()].reverse() : [...Array(n).keys()]),
    faceUVs: Uint32Array.from([...Array(n).keys()]),
    uvs: Float32Array.from(pts.flatMap((p) => [p[0] * 0.5, p[2] * 0.5])),
  });
  const centre: Vec3 = [ring.reduce((a, p) => a + p[0], 0) / n, minY + rise - thick / 2, ring.reduce((a, p) => a + p[2], 0) / n];
  return orientOutward(merge([side, cap(top, false), cap(bot, true)])!, centre);
}

/**
 * Re-map a garment's UVs as a cylinder round a vertical axis at (cx, cz): u by angle, v by height,
 * tiling every `tile` metres. Body-region UVs meet at seams between regions (torso to upper arm,
 * hips to thigh) that show on fabrics with large features; one cylinder has a single seam, at the back.
 */
export function cylinderUVs(m: PolyMesh, cx: number, cz: number, tile: number, circ = 0.95): PolyMesh {
  const reps = Math.max(1, Math.round(circ / tile));
  const P = m.positions;
  const uvs = new UVs();
  const fu = new Uint32Array(m.faceVerts.length);
  for (let f = 0, c = 0; f < m.faceSizes.length; c += m.faceSizes[f++]) {
    const k = m.faceSizes[f];
    const corner: [number, number][] = [];
    for (let i = 0; i < k; i++) {
      const v = m.faceVerts[c + i];
      corner.push([((Math.atan2(P[v * 3] - cx, P[v * 3 + 2] - cz) / (2 * Math.PI) + 0.5) % 1) * reps, (P[v * 3 + 1] * 0.1) / tile]);
    }
    // Faces across the back seam: keep their u on one side.
    const us = corner.map((x) => x[0]);
    if (Math.max(...us) - Math.min(...us) > reps / 2) for (const x of corner) if (x[0] < reps / 2) x[0] += reps;
    for (let i = 0; i < k; i++) fu[c + i] = uvs.add(corner[i][0], corner[i][1]);
  }
  return { ...m, faceUVs: fu, uvs: Float32Array.from(uvs.data) };
}

/**
 * An offset for cloth worn over other clothes (a vest over a shirt): at each body point, far enough out along the
 * skin's normal to clear whatever is already worn there, plus `gap`; never less than `min`. Cloth on the arms is left
 * out unless `keep` takes it (a coat keeps the top's shoulders).
 */
export function overWorn(g: GCtx, min: number, gap: number, keep: (q: Vec3) => boolean = () => false): (v: VInfo, p: Vec3) => number {
  const b = g.body, cell = cm(3);
  const at = (x: number, y: number, z: number) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  // Cloth on the arms (sleeves) is left out: where an arm hangs close to the torso, a sleeve would otherwise read as a
  // thick layer at the side and push the cloth out into a point.
  const bodyGrid = new Map<string, number[]>();
  for (let v = 0; v < b.regions.length; v++) { const q = b.p(v), k = at(q[0], q[1], q[2]); (bodyGrid.get(k) ?? bodyGrid.set(k, []).get(k)!).push(v); }
  const arm = (q: Vec3) => {
    let best = -1, bestD = Infinity;
    const cx = Math.floor(q[0] / cell), cy = Math.floor(q[1] / cell), cz = Math.floor(q[2] / cell);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++)
      for (const v of bodyGrid.get(`${cx + dx},${cy + dy},${cz + dz}`) ?? []) {
        const r = b.p(v), d = (r[0] - q[0]) ** 2 + (r[1] - q[1]) ** 2 + (r[2] - q[2]) ** 2;
        if (d < bestD) { bestD = d; best = v; }
      }
    const region = best < 0 ? -1 : b.regions[best];
    return region === REGION.upperarm || region === REGION.lowerarm || region === REGION.hand;
  };
  const worn = [...(g.worn ?? []), ...(g.jacket ?? [])].filter(q => keep(q) || !arm(q));
  const grid = new Map<string, Vec3[]>();
  for (const q of worn) { const k = at(q[0], q[1], q[2]); (grid.get(k) ?? grid.set(k, []).get(k)!).push(q); }
  const index = new Map<string, number>();
  for (let v = 0; v < b.regions.length; v++) { const q = b.p(v); index.set(`${q[0]},${q[1]},${q[2]}`, v); }
  return (_v, p) => {
    const v = index.get(`${p[0]},${p[1]},${p[2]}`);
    if (v === undefined || !worn.length) return min;
    const n: Vec3 = [b.normals[v * 3], b.normals[v * 3 + 1], b.normals[v * 3 + 2]];
    const hits: number[] = [];
    // Look along the normal up to 12 cm out for worn points within 3.5 cm of that line.
    for (let t = 0; t <= cm(12); t += cell) {
      const c: Vec3 = [p[0] + n[0] * t, p[1] + n[1] * t, p[2] + n[2] * t];
      const cx = Math.floor(c[0] / cell), cy = Math.floor(c[1] / cell), cz = Math.floor(c[2] / cell);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++)
        for (const q of grid.get(`${cx + dx},${cy + dy},${cz + dz}`) ?? []) {
          const d: Vec3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], along = d[0] * n[0] + d[1] * n[1] + d[2] * n[2];
          if (along <= 0) continue;
          const side = Math.hypot(d[0] - n[0] * along, d[1] - n[1] * along, d[2] - n[2] * along);
          if (side < cm(3.5)) hits.push(along);
        }
    }
    // Only the layers stacked against the body count: walking out, a gap of more than 1.2 cm ends the stack, so cloth
    // further out (a sleeve beside the armpit) doesn't push this one into a point.
    hits.sort((a, c) => a - c);
    let out = 0;
    for (const h of hits) { if (h - out > cm(1.2) + (out === 0 ? cm(1.5) : 0)) break; out = h; }
    return Math.max(min, out + gap);
  };
}
