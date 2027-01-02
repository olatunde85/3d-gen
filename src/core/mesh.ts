import type { PolyMesh } from './geometry';
import { vertexNormals } from './geometry';
import { hexToRgb, rgbToHex, srgbToLinear, type Vec3 } from './math';

export interface Material {
  name: string;
  /** Use the painted colour directly in viewers and glTF. */
  unlit?: boolean;
  /** sRGB hex colour; multiplies the texture when there is one. */
  color: string;
  roughness: number;
  metalness: number;
  /** Texture file names (see AssetLibrary.texture). */
  map?: string;
  normalMap?: string;
  /** glTF metallic-roughness texture (roughness in G, metal in B). Where it's used, it replaces `roughness`, which stays as the average for formats without it, and scales `metalness`. */
  roughnessMap?: string;
  alpha: 'opaque' | 'mask' | 'blend';
  /** A 'blend' material with solid parts (a frame round clear lenses): it still hides what is behind it. */
  keepDepth?: boolean;
  doubleSided: boolean;
  /** Double-sided cloth with an inside (sewn garments): back faces drawn at this share of their colour, as the
   * inside of the cloth lies in its own shade. */
  inside?: number;
  /** sRGB hex glow colour (neon, visors). */
  emissive?: string;
  /** 0..1, for alpha 'blend' materials without a texture. */
  opacity?: number;
}

export interface MeshGroup {
  material: number;
  /** Triangle list (for GLB / real-time rendering). */
  indices: Uint32Array;
  /** Original polygons (mostly quads) for FBX / OBJ: sizes + flattened vertex indices. */
  polySizes: Uint8Array;
  polyIndices: Uint32Array;
}

/**
 * Format-neutral mesh. Units are metres, +Y up, character faces +Z, feet on y = 0.
 * Vertices are split at UV seams, so every vertex has exactly one uv.
 */
export interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  groups: MeshGroup[];
  materials: Material[];
  /** Skinning (present when rigged): 4 bone indices + 4 weights per vertex. */
  joints?: Uint16Array;
  weights?: Float32Array;
  /** Facial blend shapes: names, per-vertex offsets (vertex count * 3 each) and resting weights. */
  morphs?: { names: string[]; deltas: Float32Array[]; defaults: number[] };
  /** Cloth hanging free of the legs (skirts, dresses), per vertex from 0 (on the body, or not a skirt) to 1: how much
   * it is kept off the legs as they move (see three/skirt-legs.ts). */
  hang?: Float32Array;
}

/** Morph offsets moved by more than this (metres) count as changed (for sparse exports): 0.05 mm,
 * far below anything visible, keeps the many barely-moved vertices out of the files. */
export const MORPH_EPSILON = 5e-5;

/** Positions with the morphs applied at the given weights (e.g. to bake an expression into an OBJ). */
export function morphedPositions(m: MeshData, weights?: number[]): Float32Array {
  const out = Float32Array.from(m.positions);
  if (!m.morphs) return out;
  const w = weights ?? m.morphs.defaults;
  m.morphs.deltas.forEach((d, s) => {
    if (!w[s]) return;
    for (let i = 0; i < out.length; i++) out[i] += d[i] * w[s];
  });
  return out;
}

export function triangleCount(m: MeshData): number {
  return m.groups.reduce((s, g) => s + g.indices.length / 3, 0);
}

/** Accumulates parts (each a PolyMesh + material) into one MeshData. */
export class MeshAssembler {
  private pos: number[] = [];
  private nrm: number[] = [];
  private uv: number[] = [];
  private jnt: number[] = [];
  private wgt: number[] = [];
  private hang: number[] = [];
  private hangs = false;
  private skinned = true;
  private groups: MeshGroup[] = [];
  /** Parts with blend-shape offsets: their offsets and, in output order, the source vertex of each output vertex from
   * `at` on. The rest (clothes, hair: most of the mesh) stay zero, so their offsets aren't written one by one. */
  private morphParts: { at: number; src: number[]; deltas: (Float32Array | undefined)[] }[] = [];
  readonly materials: Material[] = [];

  /** `morphs`: blend-shape names and resting weights; parts without offsets get zeros. */
  constructor(private morphs?: { names: string[]; defaults: number[] }) {}

  add(part: PolyMesh, material: Material): void {
    const N = vertexNormals(part);
    if (!part.skin) this.skinned = false;
    if (part.hang) this.hangs = true;
    const base = this.pos.length / 3;
    // (vertex, uv) -> output index: most vertices have one uv, kept in arrays; a vertex's other uvs (at seams) in a map
    const nV = part.positions.length / 3;
    const firstUV = new Int32Array(nV).fill(-1), firstOut = new Int32Array(nV);
    const key = new Map<number, number>();
    let made = 0;
    const src = this.morphs && part.morphs?.some(Boolean) ? [] as number[] : undefined;
    if (src) this.morphParts.push({ at: base, src, deltas: this.morphs!.names.map((_, s) => part.morphs?.[s]) });
    const nUV = part.uvs.length / 2;
    const polyIdx: number[] = [];
    const tris: number[] = [];
    for (let f = 0, c = 0; f < part.faceSizes.length; f++) {
      const n = part.faceSizes[f];
      const out: number[] = [];
      for (let k = 0; k < n; k++) {
        const v = part.faceVerts[c + k], t = part.faceUVs[c + k];
        let o: number | undefined;
        if (firstUV[v] === t) o = firstOut[v];
        else if (firstUV[v] >= 0) o = key.get(v * nUV + t);
        if (o === undefined) {
          o = base + made++;
          if (firstUV[v] < 0) { firstUV[v] = t; firstOut[v] = o; } else key.set(v * nUV + t, o);
          this.pos.push(part.positions[v * 3], part.positions[v * 3 + 1], part.positions[v * 3 + 2]);
          this.nrm.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]);
          this.uv.push(part.uvs[t * 2], part.uvs[t * 2 + 1]);
          this.hang.push(part.hang ? part.hang[v] : 0);
          if (src) src.push(v);
          if (part.skin) for (let k = 0; k < 4; k++) {
            this.jnt.push(part.skin.j[v * 4 + k]);
            this.wgt.push(part.skin.w[v * 4 + k]);
          }
        }
        out.push(o);
      }
      polyIdx.push(...out);
      for (let k = 1; k < n - 1; k++) tris.push(out[0], out[k], out[k + 1]);
      c += n;
    }
    this.materials.push(material);
    this.groups.push({
      material: this.materials.length - 1,
      indices: Uint32Array.from(tris),
      polySizes: Uint8Array.from(part.faceSizes),
      polyIndices: Uint32Array.from(polyIdx),
    });
  }

  private morphDeltas(): Float32Array[] {
    const n = this.pos.length;
    return this.morphs!.names.map((_, s) => {
      const out = new Float32Array(n);
      for (const { at, src, deltas } of this.morphParts) {
        const d = deltas[s];
        if (!d) continue;
        for (let i = 0; i < src.length; i++) {
          const o = (at + i) * 3, v = src[i] * 3;
          out[o] = d[v]; out[o + 1] = d[v + 1]; out[o + 2] = d[v + 2];
        }
      }
      return out;
    });
  }

  build(): MeshData {
    return {
      positions: Float32Array.from(this.pos),
      normals: Float32Array.from(this.nrm),
      uvs: Float32Array.from(this.uv),
      groups: this.groups,
      materials: this.materials,
      ...(this.skinned && this.jnt.length ? { joints: Uint16Array.from(this.jnt), weights: Float32Array.from(this.wgt) } : {}),
      ...(this.morphs ? { morphs: { names: this.morphs.names, defaults: this.morphs.defaults, deltas: this.morphDeltas() } } : {}),
      ...(this.hangs ? { hang: Float32Array.from(this.hang) } : {}),
    };
  }
}

/** A copy of `m` with only the groups `keep` accepts (vertices compacted, materials renumbered). */
export function pickGroups(m: MeshData, keep: (group: number) => boolean): MeshData {
  const remap = new Int32Array(m.positions.length / 3).fill(-1);
  const kept = m.groups.filter((_, i) => keep(i));
  let n = 0;
  for (const g of kept) for (const v of g.indices) if (remap[v] < 0) remap[v] = n++;
  for (const g of kept) for (const v of g.polyIndices) if (remap[v] < 0) remap[v] = n++;
  const take = <T extends Float32Array | Uint16Array>(src: T, k: number): T => {
    const out = new (src.constructor as new (n: number) => T)(n * k);
    for (let v = 0; v < remap.length; v++) if (remap[v] >= 0) for (let c = 0; c < k; c++) out[remap[v] * k + c] = src[v * k + c];
    return out;
  };
  return {
    positions: take(m.positions, 3),
    normals: take(m.normals, 3),
    uvs: take(m.uvs, 2),
    materials: kept.map((g) => m.materials[g.material]),
    groups: kept.map((g, i) => ({
      material: i,
      indices: g.indices.map((v) => remap[v]),
      polySizes: g.polySizes,
      polyIndices: g.polyIndices.map((v) => remap[v]),
    })),
    ...(m.joints && m.weights ? { joints: take(m.joints, 4), weights: take(m.weights, 4) } : {}),
    ...(m.morphs ? { morphs: { ...m.morphs, deltas: m.morphs.deltas.map((d) => take(d, 3)) } } : {}),
    ...(m.hang ? { hang: take(m.hang, 1) } : {}),
  };
}

/**
 * A copy of `m` for formats whose two-sided materials draw a back face as the front (glTF): each material with an
 * inside becomes one-sided, and its faces are added again facing in (their vertices copied, normals reversed) with a
 * one-sided copy of the material at its inside's share of the colour. Without such materials, `m` itself.
 */
export function withInsides(m: MeshData): MeshData {
  const inner = m.groups.filter((g) => m.materials[g.material].inside !== undefined && m.materials[g.material].doubleSided);
  if (!inner.length) return m;
  const n = m.positions.length / 3, copy = new Int32Array(n).fill(-1), from: number[] = [];
  for (const g of inner) for (const v of [...g.indices, ...g.polyIndices]) if (copy[v] < 0) { copy[v] = n + from.length; from.push(v); }
  const grow = <T extends Float32Array | Uint16Array>(src: T, k: number, sign = 1): T => {
    const out = new (src.constructor as new (n: number) => T)((n + from.length) * k);
    out.set(src);
    from.forEach((v, i) => { for (let c = 0; c < k; c++) out[(n + i) * k + c] = sign * src[v * k + c]; });
    return out;
  };
  // The colour that comes to `k` of it in linear light, as the apps darken the inside.
  const shade = (hex: string, k: number) => rgbToHex(hexToRgb(hex).map((c) => { const l = srgbToLinear(c) * k; return l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055; }) as Vec3);
  const materials = m.materials.map((x) => (x.inside !== undefined && x.doubleSided ? { ...x, doubleSided: false } : x));
  const groups = [...m.groups];
  for (const g of inner) {
    const mat = m.materials[g.material];
    materials.push({ ...mat, name: `${mat.name} inside`, doubleSided: false, color: shade(mat.color, mat.inside!) });
    const indices = new Uint32Array(g.indices.length), polyIndices = new Uint32Array(g.polyIndices.length);
    for (let i = 0; i < indices.length; i += 3) indices.set([copy[g.indices[i]], copy[g.indices[i + 2]], copy[g.indices[i + 1]]], i);
    for (let f = 0, c = 0; f < g.polySizes.length; c += g.polySizes[f], f++) for (let k = 0; k < g.polySizes[f]; k++) polyIndices[c + k] = copy[g.polyIndices[c + g.polySizes[f] - 1 - k]];
    groups.push({ material: materials.length - 1, indices, polySizes: g.polySizes, polyIndices });
  }
  return {
    ...m,
    positions: grow(m.positions, 3),
    normals: grow(m.normals, 3, -1),
    uvs: grow(m.uvs, 2),
    materials,
    groups,
    ...(m.joints && m.weights ? { joints: grow(m.joints, 4), weights: grow(m.weights, 4) } : {}),
    ...(m.morphs ? { morphs: { ...m.morphs, deltas: m.morphs.deltas.map((d) => grow(d, 3)) } } : {}),
    ...(m.hang ? { hang: grow(m.hang, 1) } : {}),
  };
}
