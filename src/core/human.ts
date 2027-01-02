/**
 * Builds a complete character: morphed body + fitted proxies (eyes, brows,
 * lashes, hair, clothes, shoes, hat) + skeleton, as one multi-material mesh.
 */
import type { AssetLibrary, AssetMaterial, CatalogItem, ProxyMeta, Slider } from './assets';
import { blendInfluences, compact, subdivide, vertexNormals, type PolyMesh } from './geometry';
import { headDesign, packHead } from './packs/heads';
import { fitNeck, fitHead, humanHeadwear } from './packs/fit-head';
import { packGarment, packHandBag, packOutfit, packSlot, RIGHT_WRIST } from './packs/garments';
import { browSlitFaces, greyBrows } from './looks/brows';
import { archFeet, buildGarments, dressing, outfitHang, outfitSkirt, outfitsUsed, sewnSlot, skirtBridge } from './garments';
import { legRadii, type LegRadii } from './legs';
import { REGION } from './garments/body';
import type { Vec3 } from './math';
import { applyTPose, baseSkin, placeBones, skeletonDefs, skinFromRefs, skinPart, VertexGrid, type Rig } from './rig/rig';
import { socketBone, type HandJoints } from './rig/socket';
import type { WeaponId, WeaponPart } from './props/weapons';
import { qrot, type Q } from './anim/quat';
import type { Skin } from './geometry';
import { MeshAssembler, pickGroups, type Material, type MeshData } from './mesh';
import { applyTargets, neededTargets, targetWeights } from './morph';
import { pieces as meshPieces, referenceBody } from './packs/fit-garment';
import type { Pack } from './pack';
import { ageToYears, DEFAULT_PARAMS, type HumanParams } from './params';
import { buildLooks, showsScalp } from './looks';
import { skinRoughness } from './skin-rough';
import { calibrateBlinks, EXPRESSION_WEIGHTS, faceDeltas, faceShapeDelta, faceShapeNames, sealLips, weightsArray } from './face';
import { followLayer, hideUnder, intoWaistband, openEdgePoints, outerCover, overInner, tuckInto, type BodyFrame } from './sewn-fit';

export interface Character {
  params: HumanParams;
  mesh: MeshData;
  /** Skeleton + bind pose (absent when rigging is off). */
  rig?: Rig;
  /** Held weapon: its parts in the weapon frame and the weapon -> WeaponR socket rotation. */
  weapon?: { id: WeaponId; rot: Q; parts: WeaponPart[] };
  /** The source of a resolved external head, retained for licence notices after the pack is removed. */
  headSource?: { name: string; author?: string; license?: string };
  /** Standing height in metres (body, without hair/hat, or including the packed head). */
  height: number;
  /** Facial blend shapes in the mesh (names and the expression's resting weights), if exported. */
  face?: { names: string[]; defaults: number[] };
  /** A character imported from a model file (see three/characters/model.ts), not built from params: its ID. */
  imported?: string;
  /** The legs' radii (see legRadii), when it wears cloth that hangs free of them (see MeshData.hang). */
  legs?: { L: LegRadii; R: LegRadii };
  /** The hanging cloth is a sewn piece's, which drapes as the legs move (see three/skirt-legs.ts). */
  drape?: boolean;
}

/** MakeHuman units are decimetres. */
const DM = 0.1;
/** A sewn piece's cloth below the hips is pushed fully off the legs from this far (metres) below the hip joints. */
const SEWN_PUSH_IN = 0.08;
const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

const sliderCache = new WeakMap<AssetLibrary, Map<string, Slider>>();
/** Lips sealed so far: how far the upper lip came down, by face shape and teeth (see sealLips). */
const sealCache = new Map<string, number>();
/** Shoes fitted to a body (see buildHuman), by body shape and shoes. */
const shoeCache = new Map<string, { shoeFit?: PolyMesh; shoeGap?: Float32Array; underShoes?: Uint8Array; deepInShoes?: Uint8Array }>();
/** Fingerprint of a morphed body's points. */
function shapeKey(c: Float32Array): string {
  const u = new Uint32Array(c.buffer, c.byteOffset, c.length);
  let h = 2166136261;
  for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619);
  return (h >>> 0).toString(36) + c.length;
}
function slidersOf(lib: AssetLibrary) {
  let m = sliderCache.get(lib);
  if (!m) sliderCache.set(lib, (m = new Map(lib.catalog.sliders.flatMap((g) => g.sliders.map((s) => [s.id, s] as const)))));
  return m;
}

/** Pick the skin texture closest to the character's ethnicity, sex and age. */
export function autoSkin(p: HumanParams, skins: CatalogItem[]): CatalogItem {
  const race = p.african >= p.asian && p.african >= p.caucasian ? 'african' : p.asian >= p.caucasian ? 'asian' : 'caucasian';
  const sex = p.gender >= 0.5 ? 'male' : 'female';
  const y = ageToYears(p.age);
  const ages = ['young', 'middleage', 'old'];
  const age = y < 38 ? 0 : y < 60 ? 1 : 2;
  let best = skins[0], bestScore = -Infinity;
  for (const s of skins) {
    const m = /^(young|middleage|old)_(african|asian|caucasian)_(male|female)(\d*)$/.exec(s.id);
    if (!m) continue;
    const score = (m[2] === race ? 8 : 0) + (m[3] === sex ? 4 : 0) - Math.abs(ages.indexOf(m[1]) - age) - (m[4] ? 0.1 : 0);
    if (score > bestScore) [best, bestScore] = [s, score];
  }
  return best;
}

function fit(proxy: Pack<ProxyMeta>, coords: Float32Array): Float32Array {
  const { refs, weights, offsets } = proxy.arrays as { refs: Uint32Array; weights: Float32Array; offsets: Float32Array };
  const u = proxy.meta.uniform;
  const sc = u ? Array(3).fill(Math.hypot(coords[u[0] * 3] - coords[u[1] * 3], coords[u[0] * 3 + 1] - coords[u[1] * 3 + 1], coords[u[0] * 3 + 2] - coords[u[1] * 3 + 2]) / u[2])
    : proxy.meta.scale.map((s, axis) => s ? Math.abs(coords[s[0] * 3 + axis] - coords[s[1] * 3 + axis]) / s[2] : 1);
  const n = proxy.meta.vertexCount;
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = refs[i * 3] * 3, b = refs[i * 3 + 1] * 3, c = refs[i * 3 + 2] * 3;
    const wa = weights[i * 3], wb = weights[i * 3 + 1], wc = weights[i * 3 + 2];
    for (let d = 0; d < 3; d++)
      out[i * 3 + d] = wa * coords[a + d] + wb * coords[b + d] + wc * coords[c + d] + offsets[i * 3 + d] * sc[d];
  }
  return out;
}

/** Blend-shape offsets for a fitted proxy (eyebrows and eyelashes follow the face), or undefined if untouched. */
function proxyMorphs(proxy: Pack<ProxyMeta>, coords: Float32Array, base: Float32Array, deltas?: Float32Array[]): Float32Array[] | undefined {
  if (!deltas) return undefined;
  const refs = proxy.arrays.refs as Uint32Array;
  let any = false;
  const out = deltas.map((d) => {
    let touched = false;
    for (let i = 0; i < refs.length && !touched; i++) touched = d[refs[i] * 3] !== 0 || d[refs[i] * 3 + 1] !== 0 || d[refs[i] * 3 + 2] !== 0;
    if (!touched) return new Float32Array(base.length);
    any = true;
    const moved = Float32Array.from(coords);
    for (let i = 0; i < moved.length; i++) moved[i] += d[i];
    const f = fit(proxy, moved);
    for (let i = 0; i < f.length; i++) f[i] -= base[i];
    return f;
  });
  return any ? out : undefined;
}

/**
 * The low-detail body without the skin its clothes cover, as the full body drops it: a face of the simpler body goes
 * when its corners sit mostly on covered skin, so the skin can't poke through when the character moves.
 */
function lowBody(mesh: PolyMesh, proxy: Pack<ProxyMeta>, baseFaces: Uint32Array, hidden: (f: number) => boolean): PolyMesh {
  const { refs, weights } = proxy.arrays as { refs: Uint32Array; weights: Float32Array };
  // Skin next to clothing counts as covered too: the simpler body's large faces cut across hollows (an underarm with
  // the arm raised) and would show at the clothing's edge.
  const nf = baseFaces.length / 4, count = baseFaces.reduce((m, v) => Math.max(m, v), 0) + 1;
  const touched = new Uint8Array(count), shows = new Uint8Array(count);
  for (let f = 0; f < nf; f++) if (hidden(f)) for (let k = 0; k < 4; k++) touched[baseFaces[f * 4 + k]] = 1;
  for (let f = 0; f < nf; f++) {
    const corners = baseFaces.subarray(f * 4, f * 4 + 4);
    if (!hidden(f) && !corners.some((v) => touched[v])) for (const v of corners) shows[v] = 1;
  }
  const n = proxy.meta.vertexCount, visible = new Uint8Array(n);
  // A vertex of the simpler body shows when most of its weight sits on skin that shows.
  for (let i = 0; i < n; i++) {
    let share = 0;
    for (let k = 0; k < 3; k++) if (shows[refs[i * 3 + k]]) share += weights[i * 3 + k];
    if (share >= 0.5) visible[i] = 1;
  }
  return compact(mesh, (_f, corners) => corners.some((v) => visible[v]));
}

/**
 * Hair under a hat. Hair within 12 cm above the brim stays (trimming whole cards that start on the crown left
 * long hair as a cut ledge with a gap above it). The hat's edge is followed round the head (a beanie sits lower at
 * the back than over the brow): above the edge in its direction the hair's points are drawn inside the hat (no
 * further from the head's middle, in each direction, than the hat less 6 mm, and within 6 cm of the edge no further
 * out than the crown's foot less 6 mm, so a brim doesn't leave them standing outside the crown), where the hat hides
 * them; below it they are drawn in round the hat's middle to its band just above the edge there (less 4 mm, opening
 * out 4 mm for each cm down), wholly at the edge and less and less down to 15 cm below, so the hair falls from under
 * the hat. A wide brim draws nothing in.
 */
/**
 * Long hair over sewn cloth (a jacket, a top): hair hanging behind the shoulders and back can sit at the cloth's depth
 * and cut through it in jagged patches. Each hair point is measured off the skin (along the normal of the body point
 * nearest it) against the outermost cloth over that body point; one inside it, or within `gap` of it, is set `gap`
 * outside. The push is spread along the hair's own faces, so the strands rise smoothly from the neck instead of
 * stepping out where the cloth starts.
 */
function hairOverCloth(m: PolyMesh, cloth: Float32Array[], coords: Float32Array, normals: Float32Array, fv: Uint32Array, grid: VertexGrid, gap: number) {
  const nb = coords.length / 3, depth = new Float32Array(nb).fill(-Infinity);
  const off = (P: Float32Array, i: number, v: number) => {
    let d = 0;
    for (let k = 0; k < 3; k++) d += (P[i * 3 + k] - coords[v * 3 + k]) * normals[v * 3 + k];
    return d;
  };
  for (const P of cloth) for (let i = 0; i < P.length / 3; i++) {
    const v = grid.closest(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])?.v;
    if (v !== undefined) depth[v] = Math.max(depth[v], off(P, i, v));
  }
  // over a body face, the cloth's depth is that of its most covered corner (the cloth's points are sparser than the skin's)
  const was = Float32Array.from(depth);
  for (let f = 0; f < fv.length / 4; f++) {
    const c = fv.subarray(f * 4, f * 4 + 4), most = Math.max(was[c[0]], was[c[1]], was[c[2]], was[c[3]]);
    for (const v of c) depth[v] = Math.max(depth[v], most);
  }
  const P = m.positions, n = P.length / 3, need = new Float32Array(n), dir = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    const v = grid.closest(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])?.v;
    if (v === undefined || !Number.isFinite(depth[v])) continue;
    dir[i] = v; need[i] = Math.max(0, depth[v] + gap - off(P, i, v));
  }
  // spread along the hair: each pass a point takes at least the mean of its face neighbours' push
  const nbr: number[][] = Array.from({ length: n }, () => []);
  let at = 0;
  for (let f = 0; f < m.faceSizes.length; f++) {
    const k = m.faceSizes[f];
    for (let j = 0; j < k; j++) { const a = m.faceVerts[at + j], b = m.faceVerts[at + (j + 1) % k]; nbr[a].push(b); nbr[b].push(a); }
    at += k;
  }
  let push = Float32Array.from(need);
  for (let pass = 0; pass < 12; pass++) {
    const next = Float32Array.from(push);
    for (let i = 0; i < n; i++) {
      if (!nbr[i].length) continue;
      let s = 0;
      for (const j of nbr[i]) s += push[j];
      next[i] = Math.max(need[i], (push[i] + s / nbr[i].length) / 2);
    }
    push = next;
  }
  for (let i = 0; i < n; i++) {
    if (push[i] <= 0) continue;
    const v = dir[i] >= 0 ? dir[i] : grid.closest(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])?.v;
    if (v === undefined) continue;
    for (let k = 0; k < 3; k++) P[i * 3 + k] += push[i] * normals[v * 3 + k];
  }
}

function tuckUnder(m: PolyMesh, covers: PolyMesh[], brim: number, hat?: PolyMesh): PolyMesh {
  const A = 48, band = new Float32Array(A), edge = new Float32Array(A).fill(Infinity), FADE = 0.15 / DM, AZ = 32, EL = 16, shell = new Float32Array(AZ * EL), hit = new Uint8Array(AZ * EL);
  let cx = 0, cz = 0, n = 0;
  for (const c of covers) for (let i = 0; i < c.positions.length; i += 3) { cx += c.positions[i]; cz += c.positions[i + 2]; n++; }
  if (!n) return m;
  cx /= n; cz /= n;
  const cy = brim + 0.05 / DM;
  const bin = (dx: number, dz: number) => ((Math.atan2(dz, dx) / (2 * Math.PI)) * A + A) % A;
  const cell = (dx: number, dy: number, dz: number) => {
    const az = Math.floor(((Math.atan2(dz, dx) / (2 * Math.PI)) * AZ + AZ) % AZ) % AZ;
    const el = Math.min(EL - 1, Math.max(0, Math.floor(((Math.atan2(dy, Math.hypot(dx, dz)) / Math.PI) + 0.5) * EL)));
    return el * AZ + az;
  };
  for (const c of covers) for (let i = 0; i < c.positions.length; i += 3) {
    const dx = c.positions[i] - cx, dy = c.positions[i + 1] - cy, dz = c.positions[i + 2] - cz;
    const k = cell(dx, dy, dz);
    shell[k] = Math.max(shell[k], Math.hypot(dx, dy, dz)); hit[k] = 1;
    const b = Math.floor(bin(dx, dz)) % A;
    edge[b] = Math.min(edge[b], c.positions[i + 1]);
  }
  if (!edge.some((y) => y < Infinity)) return m;
  for (let pass = 0; pass < A && edge.some((y) => y === Infinity); pass++) {
    const was = edge.slice();
    for (let k = 0; k < A; k++) if (was[k] === Infinity) edge[k] = Math.min(was[(k + A - 1) % A], was[(k + 1) % A]);
  }
  // The edge's height between bins, and the band just above it.
  const edgeAt = (ex: number, ez: number) => {
    const f = bin(ex, ez), k0 = Math.floor(f) % A, w = f - Math.floor(f);
    return edge[k0] * (1 - w) + edge[(k0 + 1) % A] * w;
  };
  for (const c of covers) for (let i = 0; i < c.positions.length; i += 3) {
    const dx = c.positions[i] - cx, dz = c.positions[i + 2] - cz, b = Math.floor(bin(dx, dz)) % A;
    if (c.positions[i + 1] <= edge[b] + 0.03 / DM) band[b] = Math.max(band[b], Math.hypot(dx, dz));
  }
  if (!band.some((r) => r > 0)) return m;
  // Bins the hat's points missed take their neighbours' radius.
  for (let pass = 0; pass < A && band.some((r) => r === 0); pass++) {
    const was = band.slice();
    for (let k = 0; k < A; k++) if (!was[k]) band[k] = Math.max(was[(k + A - 1) % A], was[(k + 1) % A]);
  }
  for (let pass = 0; pass < AZ && shell.some((r) => r === 0); pass++) {
    const was = shell.slice();
    for (let k = 0; k < shell.length; k++) if (!was[k]) {
      const az = k % AZ, el = (k - az) / AZ;
      shell[k] = Math.max(was[el * AZ + (az + 1) % AZ], was[el * AZ + (az + AZ - 1) % AZ], el > 0 ? was[k - AZ] : 0, el < EL - 1 ? was[k + AZ] : 0);
    }
  }
  // Each cell's reach is the least of it and its neighbours': within a cell the hat's surface dips below its farthest
  // point, and hair drawn only that far in would show through.
  const reach = shell.map((r, k) => {
    const az = k % AZ, el = (k - az) / AZ;
    return Math.min(r, shell[el * AZ + (az + 1) % AZ], shell[el * AZ + (az + AZ - 1) % AZ], el > 0 ? shell[k - AZ] : r, el < EL - 1 ? shell[k + AZ] : r);
  });
  // Low on the hat a sphere cell takes in the brim, which reaches far past the crown, so hair there could stand
  // outside the crown above the brim. In each direction and 1 cm slice up to 6 cm above the edge, the hat's nearest
  // point to its middle (the crown's foot, not the brim) bounds the hair too. The hat's faces are sampled every 5 mm
  // or so, so a hat made of few large faces fills the slices it passes through as a fine one does.
  const SL = 6, SH = 0.01 / DM, foot = new Float32Array(SL * A).fill(Infinity);
  const mark = (x: number, y: number, z: number) => {
    const dx = x - cx, dz = z - cz, b = Math.floor(bin(dx, dz)) % A, s = Math.floor((y - edge[b]) / SH);
    if (s >= 0 && s < SL) foot[s * A + b] = Math.min(foot[s * A + b], Math.hypot(dx, dz));
  };
  if (hat) {
    const H = hat.positions, at = (v: number, k: number) => H[v * 3 + k];
    for (let f = 0, o = 0; f < hat.faceSizes.length; o += hat.faceSizes[f++]) for (let j = 1; j + 1 < hat.faceSizes[f]; j++) {
      const a = hat.faceVerts[o], b = hat.faceVerts[o + j], c = hat.faceVerts[o + j + 1];
      const len = (p: number, q: number) => Math.hypot(at(p, 0) - at(q, 0), at(p, 1) - at(q, 1), at(p, 2) - at(q, 2));
      const n = Math.min(40, Math.max(1, Math.ceil(Math.max(len(a, b), len(b, c), len(c, a)) / (0.005 / DM))));
      for (let u = 0; u <= n; u++) for (let w = 0; u + w <= n; w++) {
        const ka = (n - u - w) / n, kb = u / n, kc = w / n;
        mark(ka * at(a, 0) + kb * at(b, 0) + kc * at(c, 0), ka * at(a, 1) + kb * at(b, 1) + kc * at(c, 1), ka * at(a, 2) + kb * at(b, 2) + kc * at(c, 2));
      }
    }
  }
  // A cell neither the hat nor any cell beside it reaches is an opening in it (a cap's strap at the back): the hair
  // there shows through it as it is. So is a slice of the hat's foot empty in its direction and both beside it (the
  // finer cells find the opening over a strap that the sphere's cells, with the opening's edges in them, miss).
  const open = (k: number) => {
    const az = k % AZ, el = (k - az) / AZ;
    return !hit[k] && !hit[el * AZ + (az + 1) % AZ] && !hit[el * AZ + (az + AZ - 1) % AZ] && !(el > 0 && hit[k - AZ]) && !(el < EL - 1 && hit[k + AZ]);
  };
  const slice = (x: number, y: number, z: number) => {
    const b = Math.floor(bin(x - cx, z - cz)) % A, s = Math.floor((y - edge[b]) / SH);
    return s >= 0 && s < SL ? s * A + b : -1;
  };
  const gap = (q: number) => {
    const b = q % A, s = q - b;
    return !!hat && foot[q] === Infinity && foot[s + (b + 1) % A] === Infinity && foot[s + (b + A - 1) % A] === Infinity;
  };
  const P = Float32Array.from(m.positions);
  for (let i = 0; i < P.length; i += 3) {
    const dx = P[i] - cx, dz = P[i + 2] - cz, ey = edgeAt(dx, dz);
    if (P[i + 1] >= ey) {
      const dy = P[i + 1] - cy, d = Math.hypot(dx, dy, dz), k = cell(dx, dy, dz), allow = reach[k] - 0.006 / DM, q0 = slice(P[i], P[i + 1], P[i + 2]);
      if (open(k) || (q0 >= 0 && gap(q0))) continue;
      if (d > allow && d > 1e-6) { const s = Math.max(0, allow) / d; P[i] = cx + dx * s; P[i + 1] = cy + dy * s; P[i + 2] = cz + dz * s; }
      const q = slice(P[i], P[i + 1], P[i + 2]), hx = P[i] - cx, hz = P[i + 2] - cz, r = Math.hypot(hx, hz);
      if (q >= 0 && foot[q] < Infinity && r > foot[q] - 0.006 / DM && r > 1e-6) {
        const s = Math.max(0, foot[q] - 0.006 / DM) / r;
        P[i] = cx + hx * s; P[i + 2] = cz + hz * s;
      }
      // Still outside the brim's band (a shell cell low on the side): drawn in to it as below.
    }
    const below = edgeAt(P[i] - cx, P[i + 2] - cz) - P[i + 1];
    let t = 1 - below / FADE;
    if (t <= 0) continue;
    t = Math.min(1, t); t = t * t * (3 - 2 * t);
    const ex = P[i] - cx, ez = P[i + 2] - cz, r = Math.hypot(ex, ez);
    const f = bin(ex, ez), k0 = Math.floor(f) % A, w = f - Math.floor(f);
    // the allowance opens out below the edge (the hair falls from under it in a slight flare), so where the head
    // widens under a close hat (the cheekbones, above the ears) the hair isn't drawn into it
    const allow = band[k0] * (1 - w) + band[(k0 + 1) % A] * w - 0.004 / DM + 0.4 * Math.max(0, below);
    if (r <= allow || r < 1e-6) continue;
    const s = 1 - t * (1 - allow / r);
    P[i] = cx + ex * s; P[i + 2] = cz + ez * s;
  }
  return { ...m, positions: P };
}

/** Reference bodies pieces were made on (packs/fit-garment.ts), by library and body. */
const refBodies = new WeakMap<AssetLibrary, Map<string, Float32Array>>();
const refBody = (lib: AssetLibrary, body: 'male' | 'female', heel?: number) => {
  const key = `${body}:${heel ?? 0}`, cache = refBodies.get(lib) ?? refBodies.set(lib, new Map()).get(lib)!;
  let ref = cache.get(key);
  if (!ref) { ref = referenceBody(lib, body, heel).V; cache.set(key, ref); }
  return ref;
};

/**
 * A piece that keeps its shape (ProxyMeta.whole, glasses): fitted point by point, it would follow the face under each
 * point and buckle where that face differs from the one it was made on (round the eyes and the nose). Instead the
 * piece as made is moved, turned and stretched as one, by the affine map nearest (least squares) to its points' own
 * moves: straight stays straight and flat stays flat, and it still sits as far forward and reaches as far back as
 * the head asks. It has no face shapes of its own.
 */
function asOne(m: PolyMesh, proxy: Pack<ProxyMeta>, lib: AssetLibrary): PolyMesh {
  const w = proxy.meta.whole;
  if (!w) return m;
  // (the body it was made on needs that body's shapes loaded: without them, it is fitted point by point)
  let ref: Float32Array;
  try { ref = refBody(lib, w.body); } catch { return m; }
  const R = fit(proxy, ref), D = m.positions, n = R.length / 3;
  const rc = [0, 0, 0], dc = [0, 0, 0];
  for (let i = 0; i < n; i++) for (let d = 0; d < 3; d++) { rc[d] += R[i * 3 + d] / n; dc[d] += D[i * 3 + d] / n; }
  // A = (Σ d rᵀ)(Σ r rᵀ)⁻¹, about the centres
  const RR = [0, 0, 0, 0, 0, 0, 0, 0, 0], DR = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    const r = [R[i * 3] - rc[0], R[i * 3 + 1] - rc[1], R[i * 3 + 2] - rc[2]], q = [D[i * 3] - dc[0], D[i * 3 + 1] - dc[1], D[i * 3 + 2] - dc[2]];
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { RR[a * 3 + b] += r[a] * r[b]; DR[a * 3 + b] += q[a] * r[b]; }
  }
  const [a, b, c, d, e, f, g, h, k] = RR, det = a * (e * k - f * h) - b * (d * k - f * g) + c * (d * h - e * g);
  if (Math.abs(det) < 1e-12) return m;
  const inv = [e * k - f * h, c * h - b * k, b * f - c * e, f * g - d * k, a * k - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d].map((x) => x / det);
  const A = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let l = 0; l < 3; l++) A[i * 3 + j] += DR[i * 3 + l] * inv[l * 3 + j];
  const P = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = [R[i * 3] - rc[0], R[i * 3 + 1] - rc[1], R[i * 3 + 2] - rc[2]];
    for (let j = 0; j < 3; j++) P[i * 3 + j] = dc[j] + A[j * 3] * r[0] + A[j * 3 + 1] * r[1] + A[j * 3 + 2] * r[2];
  }
  return { ...m, positions: P, morphs: undefined };
}
/**
 * A boot's shaft follows the shin above its line and the foot below it (ProxyMeta.shaft). On a body unlike the one it
 * was made on the two move apart there, which leaves a step with torn faces across the line; across a band 3 cm each
 * way of it, the move from that body is evened out over the mesh, so the shaft passes from the foot's fit to the shin's
 * smoothly.
 */
function blendShaft(m: PolyMesh, proxy: Pack<ProxyMeta>, lib: AssetLibrary): void {
  const sh = proxy.meta.shaft;
  if (!sh) return;
  const at = fit(proxy, refBody(lib, sh.body, sh.heel)), n = at.length / 3;
  let floor = Infinity;
  for (let i = 0; i < n; i++) floor = Math.min(floor, at[i * 3 + 1]);
  const line = floor + sh.line, free = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (Math.abs(at[i * 3 + 1] - line) < 0.3) free[i] = 1;
  const nb: number[][] = Array.from({ length: n }, () => []);
  for (let f = 0, o = 0; f < m.faceSizes.length; o += m.faceSizes[f++])
    for (let k = 0; k < m.faceSizes[f]; k++) {
      const a = m.faceVerts[o + k], b = m.faceVerts[o + ((k + 1) % m.faceSizes[f])];
      if (a !== b && free[a] | free[b]) { nb[a].push(b); nb[b].push(a); }
    }
  const ids = [...free.keys()].filter((i) => free[i] && nb[i].length);
  const P = m.positions, d = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) d[i] = P[i] - at[i];
  for (let it = 0; it < 400; it++)
    for (const i of ids) {
      let x = 0, y = 0, z = 0;
      for (const j of nb[i]) { x += d[j * 3]; y += d[j * 3 + 1]; z += d[j * 3 + 2]; }
      const c = nb[i].length;
      d[i * 3] = x / c; d[i * 3 + 1] = y / c; d[i * 3 + 2] = z / c;
    }
  for (const i of ids) for (let k = 0; k < 3; k++) P[i * 3 + k] = at[i * 3 + k] + d[i * 3 + k];
}

/**
 * A boot's shaft (a shoe reaching 14 cm up the leg) follows the shin above 8.5 cm and the foot below it
 * (packs/fit-garment.ts). Its skin passes from the foot's to the shin's from 6 to 11 cm up, so it bends with the ankle
 * smoothly, without a step at that line.
 */
function bendShaft(m: PolyMesh, bskin: Skin, coords: Float32Array, regions: Uint8Array): void {
  const P = m.positions, n = P.length / 3;
  let floor = Infinity, top = -Infinity;
  for (let i = 0; i < n; i++) { floor = Math.min(floor, P[i * 3 + 1]); top = Math.max(top, P[i * 3 + 1]); }
  if (top <= floor + 1.4 || !m.skin) return;
  const shin = new VertexGrid(coords, (v) => regions[v] === REGION.lowerleg), foot = new VertexGrid(coords, (v) => regions[v] === REGION.foot);
  const { j: J, w: W } = m.skin, acc = new Map<number, number>();
  const add = (v: number | undefined, k: number) => { if (v !== undefined && k > 0) for (let q = 0; q < 4; q++) if (bskin.w[v * 4 + q]) acc.set(bskin.j[v * 4 + q], (acc.get(bskin.j[v * 4 + q]) ?? 0) + bskin.w[v * 4 + q] * k); };
  for (let i = 0; i < n; i++) {
    const y = P[i * 3 + 1] - floor;
    if (y < 0.6 || y > 1.1) continue;
    const t = (y - 0.6) / 0.5, k = t * t * (3 - 2 * t), p: [number, number, number] = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
    acc.clear();
    add(foot.nearest(p, 1)[0]?.v, 1 - k);
    add(shin.nearest(p, 1)[0]?.v, k);
    if (acc.size) blendInfluences(acc, J, W, i * 4);
  }
}

/** The share of a piece's points (decimetres; every fourth tried) with cloth within 2 cm. */
function coverShare(P: Float32Array, cloth: Float32Array[]): number {
  const n = P.length / 3, R = 0.2;
  if (!n) return 0;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i] - R); hi[i % 3] = Math.max(hi[i % 3], P[i] + R); }
  const near: number[] = [];
  for (const C of cloth) for (let i = 0; i < C.length; i += 3)
    if (C[i] >= lo[0] && C[i] <= hi[0] && C[i + 1] >= lo[1] && C[i + 1] <= hi[1] && C[i + 2] >= lo[2] && C[i + 2] <= hi[2]) near.push(C[i], C[i + 1], C[i + 2]);
  if (!near.length) return 0;
  let covered = 0, tried = 0;
  for (let i = 0; i < n; i += 4, tried++) {
    for (let j = 0; j < near.length; j += 3) {
      const dx = near[j] - P[i * 3], dy = near[j + 1] - P[i * 3 + 1], dz = near[j + 2] - P[i * 3 + 2];
      if (dx * dx + dy * dy + dz * dz < R * R) { covered++; break; }
    }
  }
  return tried ? covered / tried : 0;
}

/** A mesh mirrored left to right across the body's middle (x = 0), its faces turned so they still face out. */
function mirrorX(m: PolyMesh): PolyMesh {
  const positions = Float32Array.from(m.positions);
  for (let i = 0; i < positions.length; i += 3) positions[i] = -positions[i];
  const faceVerts = new Uint32Array(m.faceVerts.length), faceUVs = new Uint32Array(m.faceUVs.length);
  for (let f = 0, o = 0; f < m.faceSizes.length; o += m.faceSizes[f++])
    for (let k = 0, n = m.faceSizes[f]; k < n; k++) { faceVerts[o + k] = m.faceVerts[o + n - 1 - k]; faceUVs[o + k] = m.faceUVs[o + n - 1 - k]; }
  return { ...m, positions, faceVerts, faceUVs, skin: undefined, morphs: undefined };
}

function proxyMesh(proxy: Pack<ProxyMeta>, coords: Float32Array, skin?: Skin, deltas?: Float32Array[]): PolyMesh {
  const a = proxy.arrays as Record<string, Uint8Array & Uint32Array & Float32Array>;
  const positions = fit(proxy, coords);
  return {
    positions, faceSizes: a.faceSizes, faceVerts: a.faceVerts, faceUVs: a.faceUVs, uvs: a.uvs,
    skin: skin && skinFromRefs(a.refs, a.weights, skin),
    morphs: proxyMorphs(proxy, coords, positions, deltas),
  };
}

/**
 * Teeth and tongue: the upper teeth are fixed to the skull, while the lower teeth and the tongue
 * ride on the jaw. Their only face shape is `jawOpen`, a rotation about the jaw hinge matching
 * how far the chin swings (fitting them to the face shapes would also stretch them, moving the
 * upper teeth). Skinned to Head / Jaw so they also follow an animated jaw bone.
 */
function mouthPart(
  proxy: Pack<ProxyMeta>, coords: Float32Array, kind: 'teeth' | 'tongue',
  jaw: { pivot: Vec3; chin: Vec3; chinDeltas: Vec3[] } | undefined,
  bones?: { head: number; jaw: number },
): PolyMesh {
  const a = proxy.arrays as { faceSizes: Uint8Array; faceVerts: Uint32Array; faceUVs: Uint32Array; uvs: Float32Array };
  let positions = fit(proxy, coords), faceVerts = a.faceVerts;
  let n = positions.length / 3;
  // Which vertices belong to the lower jaw.
  let lower = new Uint8Array(n);
  if (kind === 'tongue') lower.fill(1);
  else {
    // Separate pieces (each tooth, the gums); teeth split at the biggest height gap between them.
    const par = Int32Array.from({ length: n }, (_, i) => i);
    const find = (x: number): number => (par[x] === x ? x : (par[x] = find(par[x])));
    for (let f = 0, c = 0; f < a.faceSizes.length; c += a.faceSizes[f], f++)
      for (let k = 1; k < a.faceSizes[f]; k++) par[find(a.faceVerts[c + k])] = find(a.faceVerts[c]);
    const comps = new Map<number, number[]>();
    for (let i = 0; i < n; i++) (comps.get(find(i)) ?? comps.set(find(i), []).get(find(i))!).push(i);
    const big = Math.max(...[...comps.values()].map((v) => v.length));
    const cy = (vs: number[]) => vs.reduce((s, v) => s + positions[v * 3 + 1], 0) / vs.length;
    const teeth = [...comps.values()].filter((v) => v.length < big).map(cy).sort((x, y) => x - y);
    let split = cy([...Array(n).keys()]), gap = -1;
    for (let i = 1; i < teeth.length; i++) if (teeth[i] - teeth[i - 1] > gap) [gap, split] = [teeth[i] - teeth[i - 1], (teeth[i] + teeth[i - 1]) / 2];
    for (const vs of comps.values()) {
      if (vs.length < big) {
        const below = cy(vs) < split;
        for (const v of vs) lower[v] = below ? 1 : 0;
      } else for (const v of vs) lower[v] = positions[v * 3 + 1] < split ? 1 : 0; // gums, vertex by vertex
    }
    // The gums are one piece over both jaws. A face across the split would stretch into a red wall at the corners of
    // an open mouth, so each face goes wholly to one jaw (by its middle), and vertices both jaws use are doubled.
    const side: number[] = [];
    for (let f = 0, c = 0; f < a.faceSizes.length; c += a.faceSizes[f], f++) {
      let y = 0;
      for (let k = 0; k < a.faceSizes[f]; k++) y += positions[a.faceVerts[c + k] * 3 + 1];
      const vs = Array.from({ length: a.faceSizes[f] }, (_, k) => a.faceVerts[c + k]);
      side.push(vs.every((v) => lower[v] === lower[vs[0]]) ? lower[vs[0]] : y / a.faceSizes[f] < split ? 1 : 0);
    }
    const copy = new Map<number, number>(), extra: number[] = [], extraLower: number[] = [];
    faceVerts = Uint32Array.from(a.faceVerts);
    for (let f = 0, c = 0; f < a.faceSizes.length; c += a.faceSizes[f], f++)
      for (let k = 0; k < a.faceSizes[f]; k++) {
        const v = a.faceVerts[c + k];
        if (lower[v] === side[f]) continue;
        let d = copy.get(v);
        if (d === undefined) {
          d = n + extra.length / 3;copy.set(v, d);
          extra.push(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]);extraLower.push(side[f]);
        }
        faceVerts[c + k] = d;
      }
    if (extra.length) {
      positions = Float32Array.from([...positions, ...extra]);
      lower = Uint8Array.from([...lower, ...extraLower]);
      n = positions.length / 3;
    }
  }
  let morphs: Float32Array[] | undefined;
  if (jaw?.chinDeltas.length) {
    morphs = jaw.chinDeltas.map((chinDelta) => {
      const d = new Float32Array(n * 3);
      // Each shape's jaw rotation: about the lateral (X) axis through the hinge, moving the chin by
      // the shape's chin offset (lip-only shapes barely move it, so the teeth stay put).
      const r0 = [jaw.chin[1] - jaw.pivot[1], jaw.chin[2] - jaw.pivot[2]];
      const r1 = [r0[0] + chinDelta[1], r0[1] + chinDelta[2]];
      const ang = Math.atan2(r0[0] * r1[1] - r0[1] * r1[0], r0[0] * r1[0] + r0[1] * r1[1]);
      if (Math.abs(ang) < 0.005) return d; // under 0.3 degrees
      const cs = Math.cos(ang), sn = Math.sin(ang);
      for (let v = 0; v < n; v++) {
        if (!lower[v]) continue;
        const y = positions[v * 3 + 1] - jaw.pivot[1], z = positions[v * 3 + 2] - jaw.pivot[2];
        d[v * 3 + 1] = y * cs - z * sn - y;
        d[v * 3 + 2] = y * sn + z * cs - z;
      }
      return d;
    });
  }
  let skin: Skin | undefined;
  if (bones) {
    const j = new Uint16Array(n * 4), w = new Float32Array(n * 4);
    for (let v = 0; v < n; v++) {
      j[v * 4] = lower[v] ? bones.jaw : bones.head;
      w[v * 4] = 1;
    }
    skin = { j, w };
  }
  return { positions, faceSizes: a.faceSizes, faceVerts, faceUVs: a.faceUVs, uvs: a.uvs, skin, morphs };
}

/**
 * The faces inside the mouth, past the lips: the middle of the mouth's patch in MakeHuman's skin texture layout (an
 * oval centred at u 0.84, v 0.075). Found by texture position, so it works on every body mesh that shares the layout.
 */
function mouthInside(m: PolyMesh): boolean[] {
  const out: boolean[] = [];
  for (let f = 0, c = 0; f < m.faceSizes.length; c += m.faceSizes[f++]) {
    let u = 0, v = 0;
    for (let k = 0; k < m.faceSizes[f]; k++) { const t = m.faceUVs[c + k];u += m.uvs[t * 2];v += m.uvs[t * 2 + 1]; }
    u /= m.faceSizes[f];v /= m.faceSizes[f];
    out.push(Math.hypot((u - 0.84) / 0.086, (v - 0.075) / 0.067) < 0.72);
  }
  return out;
}

/** How dark the inside of sewn cloth is drawn (see Material.inside). */
const INSIDE_SHADE = 0.5;

function toMaterial(m: AssetMaterial, overrides: Partial<Material> = {}): Material {
  return {
    name: m.name, color: m.color, roughness: m.roughness, metalness: m.metalness,
    map: m.diffuse, normalMap: m.normal, alpha: m.alpha, doubleSided: m.doubleSided, ...(m.keepDepth ? { keepDepth: true } : {}), ...overrides,
  };
}

/** Multiply two sRGB hex colours. */
function tint(a: string, b: string): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round((((pa >> s) & 255) * ((pb >> s) & 255)) / 255);
  return '#' + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0');
}

export interface BuildOptions {
  /** Called as the build moves through its stages (for progress UI). */
  onStage?: (stage: string) => void;
}

export async function buildHuman(lib: AssetLibrary, p: HumanParams, opts: BuildOptions = {}): Promise<Character> {
  const stage = opts.onStage ?? (() => {});
  const cat = lib.catalog;
  const bodyType = p.gender >= 0.5 ? 'male' : 'female';
  const style = packHead(p.headStyle, bodyType), variant = style?.head.variants[bodyType];
  // The style's skin tone: the one chosen for it, else its own.
  const headSkin = style && headDesign(style, bodyType, p).skinColor;
  const find = (items: CatalogItem[], id: string) => (id === 'none' ? undefined : items.find((i) => i.id === id));
  // An outfit ID with a slash names a content pack's garment ("street/tee").
  const outfit = find(cat.outfits, p.outfit) ?? (p.outfit.includes('/') ? packOutfit(lib, p.outfit, 'outfit') : undefined);
  // Pack shoes, hats and sewn pieces stand where Ara's own would.
  const packed = (id: string, slot: Parameters<typeof packOutfit>[2]) => (id.includes('/') ? packOutfit(lib, id, slot) : undefined);
  const hat = style ? undefined : find(cat.hats, p.hat) ?? packed(p.hat, 'hat');
  const hair = style ? undefined : find(cat.hair, p.hair);
  const brows = style ? undefined : find(cat.eyebrows, p.eyebrows);
  const lashes = style ? undefined : find(cat.eyelashes, p.eyelashes);
  // Dark and black-brown are built with the assets; older asset builds fall back to brown.
  const eyeMat = find(cat.eyes, p.eyes) ?? (/^(dark|black)brown$/.test(p.eyes) ? find(cat.eyes, 'brown') : undefined) ?? cat.eyes[0];
  const skin = p.skin === 'auto' ? autoSkin(p, cat.skins) : find(cat.skins, p.skin) ?? autoSkin(p, cat.skins);
  const low = p.detail === 'low';
  const bodyLod = low ? cat.bodies.find((b) => b.id === (p.gender >= 0.5 ? 'male1591' : 'female1605')) : undefined;
  // Procedural footwear: combat boots reuse the boots asset plus generated shafts; cowboy boots use
  // their procedural upper together with the same source boot sole/foot base.
  const shoesItem = p.shoes === 'combat_boots' ? find(cat.shoes, 'shoes03') : find(cat.shoes, p.shoes) ?? packed(p.shoes, 'feet');
  const pieces = dressing(style ? { ...p, hat: 'none', accessories: p.accessories.filter((id) => !humanHeadwear.has(id)) } : p);

  stage('Loading assets');
  const load = (item?: CatalogItem) => (item?.file ? lib.proxy(item.file) : Promise.resolve(undefined));
  const teethItem = style ? undefined : find(cat.teeth ?? [], p.teeth ?? 'teeth_base');
  const tongueItem = p.tongue !== false && teethItem ? cat.tongue : undefined;
  // Sewn pieces worn as a separate top (or a dress), bottom and outer layer (each a catalog outfit with a slot).
  const piece = (id?: string) => (id ? find(cat.outfits, id) ?? packed(id, sewnSlot(id)) : undefined);
  const sewnBottomItem = piece(pieces.sewnBottom), sewnTopItem = piece(pieces.sewnTop), sewnOuterItem = piece(pieces.sewnOuter);
  const [pOutfit, pShoes, pHat, pHair, pBrows, pLashes, pEyes, pBody, pTeeth, pTongue, pSewnBottom, pSewnTop, pSewnOuter] = await Promise.all([
    load(outfit), load(shoesItem), load(hat), load(hair), load(brows), load(lashes),
    style ? undefined : lib.proxy(low ? cat.eyeMesh.replace('high-poly', 'low-poly') : cat.eyeMesh), load(bodyLod), load(teethItem), load(tongueItem),
    load(sewnBottomItem), load(sewnTopItem), load(sewnOuterItem),
  ]);
  // What is worn as fitted cloth, inner first: a full outfit, or a sewn bottom with a sewn top (or a dress) over it,
  // and a sewn outer layer over all of them.
  const worn: { px: Pack<ProxyMeta>; item: CatalogItem; slot?: 'top' | 'bottom' | 'outer' | 'dress' }[] = [];
  if (pOutfit && outfit) worn.push({ px: pOutfit, item: outfit });
  if (pSewnBottom && sewnBottomItem) worn.push({ px: pSewnBottom, item: sewnBottomItem, slot: 'bottom' });
  if (pSewnTop && sewnTopItem) worn.push({ px: pSewnTop, item: sewnTopItem, slot: pieces.dress ? 'dress' : 'top' });
  if (pSewnOuter && sewnOuterItem) worn.push({ px: pSewnOuter, item: sewnOuterItem, slot: 'outer' });

  stage('Shaping body');
  const coords = applyTargets(lib, targetWeights(p, slidersOf(lib)));
  if (pTeeth) {
    // Lips that rest slightly apart are closed, so a neutral face doesn't show the teeth.
    const ta = pTeeth.arrays as { faceSizes: Uint8Array; faceVerts: Uint32Array };
    const tris: number[] = [];
    for (let f = 0, c = 0; f < ta.faceSizes.length; c += ta.faceSizes[f], f++)
      for (let k = 1; k < ta.faceSizes[f] - 1; k++) tris.push(ta.faceVerts[c], ta.faceVerts[c + k], ta.faceVerts[c + k + 1]);
    // The amount depends only on the face and the teeth: a change of clothes reuses it (the search is costly).
    const sealKey = `${shapeKey(coords)}|${teethItem?.file}`;
    const known = sealCache.get(sealKey);
    if (known === undefined) {
      sealCache.set(sealKey, sealLips(coords, () => faceShapeDelta(lib, p, 'mouthUpperUp'), (c) => fit(pTeeth, c), Uint32Array.from(tris), lib.base.arrays.faceVerts as Uint32Array));
      if (sealCache.size > 64) sealCache.delete(sealCache.keys().next().value!);
    } else if (known) {
      const up = faceShapeDelta(lib, p, 'mouthUpperUp');
      for (let i = 0; i < coords.length; i++) coords[i] -= up[i] * known;
    }
  }
  // Facial blend shapes (base-mesh offsets). Without them, the expression is baked into the face.
  const shapeNames = faceShapeNames(p.speechShapes !== false);
  const exprWeights = weightsArray(EXPRESSION_WEIGHTS[p.expression] ?? {}, shapeNames);
  let faceD: Float32Array[] | undefined = !style && (p.faceShapes || exprWeights.some((w) => w)) ? faceDeltas(lib, p, shapeNames) : undefined;
  if (faceD && pEyes) {
    const ea = pEyes.arrays as Record<string, Uint8Array & Uint32Array>;
    calibrateBlinks(faceD, coords, lib.base.arrays.faceVerts as Uint32Array, { positions: fit(pEyes, coords), faceSizes: ea.faceSizes, faceVerts: ea.faceVerts });
  }
  if (faceD && !p.faceShapes) {
    faceD.forEach((d, s) => {
      if (exprWeights[s]) for (let i = 0; i < coords.length; i++) coords[i] += d[i] * exprWeights[s];
    });
    faceD = undefined;
  }
  // High heels arch the feet in the mesh itself, so the skeleton and every clip keep the pose; shoes with a heel (a
  // pack's, or a catalog shoe's) arch them to stand on its height.
  const shoeHeel = packGarment(p.shoes)?.garment.heel ?? shoesItem?.heel;
  if (p.shoes === 'heels' || shoeHeel) archFeet(coords, lib.base.arrays.regions as Uint8Array, lib.base.meta.joints, shoeHeel);
  const fv = lib.base.arrays.faceVerts as Uint32Array;
  // Rigging: target skeleton and per-base-vertex weights; every part derives its weights from these.
  const rigged = p.rig !== 'none';
  const defs = rigged ? skeletonDefs(lib, { type: p.rig, face: p.faceBones }) : [];
  const bskin = rigged ? baseSkin(lib, defs) : undefined;
  const regions = lib.base.arrays.regions as Uint8Array;
  let grid: VertexGrid | undefined;
  const skinOf = (m: PolyMesh, k = 6): PolyMesh => {
    if (!bskin || m.skin) return m;
    grid ??= new VertexGrid(coords, (v) => regions[v] !== 255);
    return { ...m, skin: skinPart(m, bskin, grid, k) };
  };
  const fullBody: PolyMesh = {
    skin: bskin,
    morphs: faceD,
    positions: coords,
    faceSizes: new Uint8Array(fv.length / 4).fill(4),
    faceVerts: fv,
    faceUVs: lib.base.arrays.faceUVs as Uint32Array,
    uvs: lib.base.arrays.uvs as Float32Array,
  };

  // --- Procedural garments ---
  stage('Fitting clothes');
  const bodyNormals = vertexNormals(fullBody);
  // Garments cut from a MakeHuman outfit (a shirt from a suit): the outfit fitted and rigged.
  const fitted: Parameters<typeof buildGarments>[5] = {};
  for (const id of outfitsUsed(pieces)) {
    const item = find(cat.outfits, id);
    if (!item?.file) continue;
    const px = await lib.proxy(item.file);
    const mesh = proxyMesh(px, coords, bskin, faceD);
    // The body vertex under each outfit vertex (outfits are fitted to MakeHuman's helper mesh,
    // not the skin).
    const skinGrid = new VertexGrid(coords, (v) => regions[v] !== 255);
    const P = mesh.positions;
    const ref = Uint32Array.from({ length: P.length / 3 }, (_, i) => skinGrid.nearest([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], 1)[0]?.v ?? 0);
    fitted[id] = { mesh, ref, deleteVerts: px.arrays.deleteVerts as Uint32Array, normalMap: item.material?.normal };
  }
  // A sewn top and outer layer, fitted before the generated pieces: necklaces and other accessories lie on them.
  const sewnFit = (px?: Pack<ProxyMeta>) => {
    if (!px) return undefined;
    const m = proxyMesh(px, coords, bskin, faceD);
    if (px.meta.sewn) smoothFit(m, sewnRest(px, lib));
    return m;
  };
  const sewnTopMesh = sewnFit(pSewnTop), sewnOuterMesh = sewnFit(pSewnOuter);
  // The skin the shoes hide: socks leave it out too, so they never show through a shoe's low sides.
  // How close the shoes come to the feet and lower legs: socks lie closer there, so a boot's shaft or a collar fitted
  // near the leg stays over them.
  // The shoes fitted, and the skin they hide: the same for a body of the same shape in the same shoes, so a change of
  // anything else (a necklace, a top) reuses them (they take a good part of a build).
  const shoeKey = `${shapeKey(coords)}|${shoesItem?.file ?? p.shoes}|${p.rig}|${p.faceBones}|${faceD ? JSON.stringify([p.faceShapes, p.speechShapes, p.expression]) : ''}`;
  const fitShoes = async () => {
    const shoeFit = pShoes && shoesItem ? proxyMesh(pShoes, coords, bskin, faceD) : undefined;
    if (shoeFit && pShoes?.meta.shaft) {
      // the body the boot was made on, measured with its own body shapes (on the web they load as needed)
      await lib.loadTargets(neededTargets(lib, { ...DEFAULT_PARAMS, gender: pShoes.meta.shaft.body === 'female' ? 0 : 1 }));
      blendShaft(shoeFit, pShoes, lib);
    }
    if (shoeFit) {
      // Round the shin, from 5 cm up (in full from 7 cm), a shoe keeps 4 mm off the skin (a boot's shaft, a high collar):
      // fitted to another body's leg it could lie on this one's (a fuller Achilles), and the leg or a sock would come
      // through it.
      const P = shoeFit.positions, R = lib.base.arrays.regions as Uint8Array;
      const legs = new VertexGrid(coords, (v) => R[v] === REGION.lowerleg || R[v] === REGION.foot), fade = new Float32Array(P.length / 3);
      let floor = Infinity;
      for (let i = 1; i < P.length; i += 3) floor = Math.min(floor, P[i]);
      // The push is shared by the shoe's points within 1.5 cm of each other (the most any of them needs, then evened out
      // over the mesh), so its layers over a spot (its outside, its lining, a tongue and its laces) move together.
      const m = P.length / 3, at = new Int32Array(m).fill(-1), need = new Float32Array(m);
      for (let i = 0; i < m; i++) {
        if (P[i * 3 + 1] < floor + 0.5) continue;
        const v = legs.nearest([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], 1)[0]?.v;
        if (v === undefined) continue;
        at[i] = v;
        const t = Math.min(1, (P[i * 3 + 1] - floor - 0.5) / 0.2);
        fade[i] = t * t * (3 - 2 * t);
        if (R[v] !== REGION.lowerleg) continue;
        const off = (P[i * 3] - coords[v * 3]) * bodyNormals[v * 3] + (P[i * 3 + 1] - coords[v * 3 + 1]) * bodyNormals[v * 3 + 1] + (P[i * 3 + 2] - coords[v * 3 + 2]) * bodyNormals[v * 3 + 2];
        need[i] = Math.max(0, 0.04 - off);
      }
      if (need.some((x) => x > 0)) {
        const C = 0.15, cells = new Map<number, number>(), key = (x: number, y: number, z: number) => ((x + 256) * 512 + (y + 256)) * 512 + (z + 256);
        const cellOf = (i: number) => [Math.floor(P[i * 3] / C), Math.floor(P[i * 3 + 1] / C), Math.floor(P[i * 3 + 2] / C)];
        for (let i = 0; i < m; i++) if (need[i] > 0) { const [x, y, z] = cellOf(i), k = key(x, y, z); cells.set(k, Math.max(cells.get(k) ?? 0, need[i])); }
        const shared = new Float32Array(m);
        for (let i = 0; i < m; i++) {
          if (at[i] < 0) continue;
          const [x, y, z] = cellOf(i);
          let top = 0;
          for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) top = Math.max(top, cells.get(key(x + a, y + b, z + c)) ?? 0);
          shared[i] = top;
        }
        const nb: number[][] = Array.from({ length: m }, () => []);
        for (let f = 0, o = 0; f < shoeFit.faceSizes.length; o += shoeFit.faceSizes[f++])
          for (let k = 0; k < shoeFit.faceSizes[f]; k++) { const p = shoeFit.faceVerts[o + k], q = shoeFit.faceVerts[o + ((k + 1) % shoeFit.faceSizes[f])]; if (p !== q) { nb[p].push(q); nb[q].push(p); } }
        for (let round = 0; round < 6; round++) {
          const next = Float32Array.from(shared);
          for (let i = 0; i < m; i++) if (at[i] >= 0 && nb[i].length) { let t = shared[i]; for (const j of nb[i]) t += shared[j]; next[i] = Math.max(need[i], t / (nb[i].length + 1)); }
          shared.set(next);
        }
        const push = new Float32Array(m * 3);
        for (let i = 0; i < m; i++) {
          const v = at[i];
          if (v >= 0 && shared[i] > 0) for (let k = 0; k < 3; k++) push[i * 3 + k] = bodyNormals[v * 3 + k] * shared[i] * fade[i];
        }
        // A boot's shaft takes the push evened out over about a centimetre: each point's own leg normal turns fast over
        // the ankle's front and its tendon, and pushed apart along them the leather would crumple there.
        if (pShoes?.meta.shaft) for (let round = 0; round < 40; round++) {
          const next = Float32Array.from(push);
          for (let i = 0; i < m; i++) if (at[i] >= 0 && nb[i].length) for (let k = 0; k < 3; k++) {
            let t = push[i * 3 + k]; for (const j of nb[i]) t += push[j * 3 + k]; next[i * 3 + k] = t / (nb[i].length + 1);
          }
          push.set(next);
        }
        for (let i = 0; i < P.length; i++) P[i] += push[i];
      }
    }
    if (shoeFit && shoeHeel) {
      // Over the foot, a heeled shoe (made snug, on feet arched to stand on it) keeps 1.2 mm off the skin where this foot is fuller than the one it was made on (a wider
      // forefoot, a higher instep): a snug shoe's sides would have the skin through them below the edge. Each spot of skin
      // at or through the shoe asks for room, and the shoe widens evenly along the foot by it (6 mm at most), so it stays
      // smooth and its layers move as one; under the foot nothing moves, so the insole stays.
      const P = shoeFit.positions, R = lib.base.arrays.regions as Uint8Array, N = bodyNormals;
      const GAP = 0.012, feet = new VertexGrid(coords, (v) => R[v] === REGION.foot, 0.1);
      // the feet's box, 1 cm out: a boot's shaft is far from them, and a nearest search from there would sweep the leg
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (let v = 0; v < R.length; v++) if (R[v] === REGION.foot) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], coords[v * 3 + c] - 0.1); hi[c] = Math.max(hi[c], coords[v * 3 + c] + 0.1); }
      const nearFeet = (i: number) => P[i * 3] >= lo[0] && P[i * 3] <= hi[0] && P[i * 3 + 1] >= lo[1] && P[i * 3 + 1] <= hi[1] && P[i * 3 + 2] >= lo[2] && P[i * 3 + 2] <= hi[2];
      const gather = () => {
        const sg = new VertexGrid(P, () => true, 0.1), src: number[] = [];
        for (let v = 0; v < R.length; v++) {
          if (R[v] !== REGION.foot || N[v * 3 + 1] < -0.3) continue;
          const hit = sg.nearest([coords[v * 3], coords[v * 3 + 1], coords[v * 3 + 2]], 1)[0];
          if (!hit || hit.d > 0.1) continue;
          // the shoe nearest the skin, straight off it (out, or in where the skin has come through): not the insole
          // beside the toes or a sole below
          const i = hit.v, d = [P[i * 3] - coords[v * 3], P[i * 3 + 1] - coords[v * 3 + 1], P[i * 3 + 2] - coords[v * 3 + 2]];
          const along = d[0] * N[v * 3] + d[1] * N[v * 3 + 1] + d[2] * N[v * 3 + 2];
          const side = Math.hypot(d[0] - along * N[v * 3], d[1] - along * N[v * 3 + 1], d[2] - along * N[v * 3 + 2]);
          if (side < Math.max(0.02, 0.5 * Math.abs(along)) && along < GAP) src.push(v, GAP - along);
        }
        // and from the shoe: a point of it at the skin or under it (its edge on an instep fuller than the one it was made on)
        for (let i = 0; i < P.length / 3; i += 2) {
          if (!nearFeet(i)) continue;
          const hit = feet.nearest([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], 1)[0];
          if (!hit || hit.d > 0.1 || N[hit.v * 3 + 1] < -0.3) continue;
          const v = hit.v, d = [P[i * 3] - coords[v * 3], P[i * 3 + 1] - coords[v * 3 + 1], P[i * 3 + 2] - coords[v * 3 + 2]];
          const along = d[0] * N[v * 3] + d[1] * N[v * 3 + 1] + d[2] * N[v * 3 + 2];
          const side = Math.hypot(d[0] - along * N[v * 3], d[1] - along * N[v * 3 + 1], d[2] - along * N[v * 3 + 2]);
          if (side < Math.max(0.06, 0.5 * Math.abs(along)) && along < GAP && along > -0.06) src.push(v, GAP - along);
        }
        return src;
      };
      let src = gather();
      if (src.length) {
        // Per foot, along its length in 1 cm steps: the most room any skin there needs (spread over 3 cm, fading past the
        // toes and heel), and the shoe at that step widens from the foot's centre by it, as a last a size fuller would.
        // Its lower side and sole stay.
        const STEP = 0.1, steps = 48;
        for (const sx of [-1, 1]) {
          const fv: number[] = [];
          for (let v = 0; v < R.length; v++) if (R[v] === REGION.foot && Math.sign(coords[v * 3]) === sx) fv.push(v);
          if (fv.length < 10) continue;
          let mx = 0, mz = 0, cxx = 0, cxz = 0, czz = 0;
          for (const v of fv) { mx += coords[v * 3]; mz += coords[v * 3 + 2]; }
          mx /= fv.length; mz /= fv.length;
          for (const v of fv) { const x = coords[v * 3] - mx, z = coords[v * 3 + 2] - mz; cxx += x * x; cxz += x * z; czz += z * z; }
          const ang = 0.5 * Math.atan2(2 * cxz, cxx - czz), ax = [Math.cos(ang), Math.sin(ang)];
          if (ax[1] < 0) { ax[0] = -ax[0]; ax[1] = -ax[1]; }
          const st = (x: number, z: number) => ((x - mx) * ax[0] + (z - mz) * ax[1]) / STEP + steps / 2;
          const cen = new Float64Array(steps * 3), cnt = new Float64Array(steps), need = new Float64Array(steps);
          for (const v of fv) {
            const k = Math.round(st(coords[v * 3], coords[v * 3 + 2]));
            if (k < 0 || k >= steps) continue;
            cen[k * 3] += coords[v * 3]; cen[k * 3 + 1] += coords[v * 3 + 1]; cen[k * 3 + 2] += coords[v * 3 + 2]; cnt[k]++;
          }
          let k0 = steps, k1 = -1;
          for (let k = 0; k < steps; k++) if (cnt[k]) { for (let c = 0; c < 3; c++) cen[k * 3 + c] /= cnt[k]; k0 = Math.min(k0, k); k1 = Math.max(k1, k); }
          for (let k = 0; k < steps; k++) if (!cnt[k]) { const e = k < k0 ? k0 : k1; for (let c = 0; c < 3; c++) cen[k * 3 + c] = cen[e * 3 + c]; }
          for (let j = 0; j < src.length; j += 2) {
            const v = src[j]; if (Math.sign(coords[v * 3]) !== sx) continue;
            const k = Math.round(st(coords[v * 3], coords[v * 3 + 2]));
            if (k >= 0 && k < steps) need[k] = Math.max(need[k], src[j + 1]);
          }
          const spread = new Float64Array(steps), cs = new Float64Array(steps * 3);
          for (let k = 0; k < steps; k++) {
            let m = 0, w = 0; const c3 = [0, 0, 0];
            for (let d = -3; d <= 3; d++) {
              const q = Math.min(steps - 1, Math.max(0, k + d)), f = 1 - Math.abs(d) / 4;
              m = Math.max(m, need[q] * f); w += f; for (let c = 0; c < 3; c++) c3[c] += cen[q * 3 + c] * f;
            }
            spread[k] = Math.min(0.06, m); for (let c = 0; c < 3; c++) cs[k * 3 + c] = c3[c] / w;
          }
          for (let i = 0; i < P.length / 3; i++) {
            if (Math.sign(P[i * 3]) !== sx) continue;
            const t = st(P[i * 3], P[i * 3 + 2]);
            const past = t < k0 ? k0 - t : t > k1 ? t - k1 : 0, fade = Math.max(0, 1 - past / 2);
            if (!fade) continue;
            const k = Math.min(steps - 2, Math.max(0, Math.floor(t))), u = Math.min(1, Math.max(0, t - k));
            const amt = (spread[k] * (1 - u) + spread[k + 1] * u) * fade;
            if (!amt) continue;
            const r = [0, 1, 2].map((c) => P[i * 3 + c] - (cs[k * 3 + c] * (1 - u) + cs[(k + 1) * 3 + c] * u));
            const along = r[0] * ax[0] + r[2] * ax[1];
            r[0] -= along * ax[0]; r[2] -= along * ax[1];
            const l = Math.hypot(r[0], r[1], r[2]); if (l < 1e-6) continue;
            const dy = r[1] / l, w = Math.min(1, Math.max(0, (dy + 0.6) / 0.4));
            if (!w) continue;
            for (let c = 0; c < 3; c++) P[i * 3 + c] += (r[c] / l) * amt * w;
          }
        }
      }
      // What room is still short after that (an instep rising steeply at the opening, where widening moves the shoe
      // along the skin more than off it): a soft bump 7 cm across, along the skin's normals.
      src = gather();
      if (src.length) {
        const RR = 0.7, C = RR, cells = new Map<number, number[]>(), key = (x: number, y: number, z: number) => ((x + 256) * 512 + (y + 256)) * 512 + (z + 256);
        for (let j = 0; j < src.length; j += 2) {
          const v = src[j], k = key(Math.floor(coords[v * 3] / C), Math.floor(coords[v * 3 + 1] / C), Math.floor(coords[v * 3 + 2] / C));
          const l = cells.get(k); if (l) l.push(j); else cells.set(k, [j]);
        }
        for (let i = 0; i < P.length / 3; i++) {
          const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], cx = Math.floor(x / C), cy = Math.floor(y / C), cz = Math.floor(z / C);
          let s4 = 0, dx = 0, dy = 0, dz = 0;
          for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const j of cells.get(key(cx + a, cy + b, cz + c)) ?? []) {
            const v = src[j], d2 = ((coords[v * 3] - x) ** 2 + (coords[v * 3 + 1] - y) ** 2 + (coords[v * 3 + 2] - z) ** 2) / (RR * RR);
            if (d2 >= 1) continue;
            const w = (1 - d2) ** 2 * src[j + 1];
            s4 += w ** 4; dx += w * N[v * 3]; dy += w * N[v * 3 + 1]; dz += w * N[v * 3 + 2];
          }
          if (!s4) continue;
          const amt = Math.min(0.06, s4 ** 0.25), l = Math.hypot(dx, dy, dz) || 1;
          P[i * 3] += (dx / l) * amt; P[i * 3 + 1] += (dy / l) * amt; P[i * 3 + 2] += (dz / l) * amt;
        }
      }
    }
    if (shoeFit && bskin) bendShaft(shoeFit, bskin, coords, lib.base.arrays.regions as Uint8Array);
    let shoeGap: Float32Array | undefined;
    if (shoeFit) {
      const sg = new VertexGrid(shoeFit.positions, () => true, 0.2), R = lib.base.arrays.regions as Uint8Array;
      shoeGap = new Float32Array(lib.base.meta.vertexCount).fill(Infinity);
      for (let v = 0; v < shoeGap.length; v++)
        if (R[v] === REGION.foot || R[v] === REGION.lowerleg) shoeGap[v] = sg.nearest([coords[v * 3], coords[v * 3 + 1], coords[v * 3 + 2]], 1)[0]?.d ?? Infinity;
    }
    // The skin the shoes hide. A closed shoe (one hiding most of the foot) also hides the foot's skin deep inside it, on
    // this body: a heel rounder than the one the shoe was made on would come through its heel cup.
    let underShoes: Uint8Array | undefined, deepInShoes: Uint8Array | undefined;
    if (pShoes) {
      underShoes = new Uint8Array(lib.base.meta.vertexCount);
      for (const v of pShoes.arrays.deleteVerts as Uint32Array) underShoes[v] = 1;
      const R = lib.base.arrays.regions as Uint8Array;
      let foot = 0, hid = 0;
      for (let v = 0; v < underShoes.length; v++) if (R[v] === REGION.foot) { foot++; hid += underShoes[v]; }
      const C = 0.1, top = new Map<number, number>(), cell = (x: number, z: number) => (Math.floor(x / C) + 512) * 1024 + Math.floor(z / C) + 512;
      if (shoeFit) {
        const S = shoeFit.positions;
        for (let i = 0; i < S.length; i += 3) { const k = cell(S[i], S[i + 2]); top.set(k, Math.max(top.get(k) ?? -Infinity, S[i + 1])); }
        // skin the shoe beside or over it reaches 2 cm above: deep in the shoe, out of sight through its opening
        deepInShoes = new Uint8Array(underShoes.length);
        for (let v = 0; v < underShoes.length; v++) {
          if (R[v] !== REGION.foot && R[v] !== REGION.lowerleg) continue;
          const x = coords[v * 3], y = coords[v * 3 + 1], z = coords[v * 3 + 2];
          let high = -Infinity;
          for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) high = Math.max(high, top.get(cell(x + a * C, z + b * C)) ?? -Infinity);
          if (high > y + 0.2) deepInShoes[v] = 1;
        }
      }
      if (shoeFit && deepInShoes && foot && hid / foot > 0.8) {
        const S = shoeFit.positions;
        const near = new VertexGrid(S, () => true, 0.1), N = bodyNormals;
        // the shoe within 4 mm of the skin, or 1 cm in from it (the skin has come through the shoe there)
        const touches = (v: number) => {
          for (let t = 0; t <= 0.1; t += 0.025) if (near.closest(coords[v * 3] - N[v * 3] * t, coords[v * 3 + 1] - N[v * 3 + 1] * t, coords[v * 3 + 2] - N[v * 3 + 2] * t, 0.04)) return true;
          return false;
        };
        // Deep in the shoe, skin at the shoe or through it is hidden. Skin clear of the shoe stays: in a loafer's throat or
        // a moccasin's wide opening it is in sight.
        const at: number[] = [];
        for (let v = 0; v < underShoes.length; v++) if (R[v] === REGION.foot && !underShoes[v] && deepInShoes[v] && touches(v)) at.push(v);
        for (const v of at) underShoes[v] = 1;
      }
    }
    return { shoeFit, shoeGap, underShoes, deepInShoes };
  };
  const shoesKnown = shoeCache.get(shoeKey) ?? (await fitShoes());
  shoeCache.set(shoeKey, shoesKnown);
  if (shoeCache.size > 8) shoeCache.delete(shoeCache.keys().next().value!);
  // (copies: later steps move points, or mark skin, in place)
  const shoeFit = shoesKnown.shoeFit && { ...shoesKnown.shoeFit, positions: shoesKnown.shoeFit.positions.slice(), morphs: shoesKnown.shoeFit.morphs?.map((d) => d.slice()) };
  const shoeGap = shoesKnown.shoeGap?.slice(), underShoes = shoesKnown.underShoes?.slice(), deepInShoes = shoesKnown.deepInShoes?.slice();
  const gparts = buildGarments(lib, coords, bodyNormals, fv, pieces, fitted, sewnTopMesh?.positions, sewnOuterMesh?.positions, underShoes, shoeGap);

  // --- Body (hide skin that clothes cover, to avoid poke-through) ---
  // Asset proxies hide any face touching one of their deleted vertices (MakeHuman behaviour); an outfit's deleted
  // vertices only count where all their neighbours are deleted too, since outfits often delete a ring beyond their
  // edge (a neckline, a hem), which would leave a hole in the skin there. Fitted garments hide faces they fully cover.
  const assetDel = new Uint8Array(lib.base.meta.vertexCount);
  if (style) for (let v = 0; v < regions.length; v++) if (regions[v] === REGION.head) assetDel[v] = 1;
  // Under an outer layer, the skin the tops under it hide is kept apart: where the outer hides those tops (a collar
  // inside a hood), it shows again.
  const outerOn = worn.some((w) => w.slot === 'outer'), topDel = new Uint8Array(outerOn ? assetDel.length : 0);
  if (pHat) for (const v of pHat.arrays.deleteVerts as Uint32Array) assetDel[v] = 1;
  for (const { px, slot } of worn) {
    const del = new Uint8Array(assetDel.length), edge = new Uint8Array(assetDel.length), into = outerOn && (slot === 'top' || slot === 'dress') ? topDel : assetDel;
    for (const v of px.arrays.deleteVerts as Uint32Array) del[v] = 1;
    for (let f = 0; f < fv.length / 4; f++) {
      const c = [fv[f * 4], fv[f * 4 + 1], fv[f * 4 + 2], fv[f * 4 + 3]];
      if (c.some((v) => !del[v])) for (const v of c) edge[v] = 1;
    }
    for (let v = 0; v < del.length; v++) if (del[v] && !edge[v]) into[v] = 1;
  }
  const coveredFaces = new Uint8Array(fv.length / 4), topFaces = new Uint8Array(outerOn ? coveredFaces.length : 0);
  for (const g of gparts) if (g.hides) { const into = outerOn && g.top ? topFaces : coveredFaces; for (let f = 0; f < coveredFaces.length; f++) into[f] |= g.hides[f]; }
  const byTop = (f: number, shown?: Uint8Array) => outerOn && (topFaces[f] | topDel[fv[f * 4]] | topDel[fv[f * 4 + 1]] | topDel[fv[f * 4 + 2]] | topDel[fv[f * 4 + 3]]) !== 0
    && !(shown && (shown[fv[f * 4]] | shown[fv[f * 4 + 1]] | shown[fv[f * 4 + 2]] | shown[fv[f * 4 + 3]]));
  // The skin under the shoes: a face with an edge under them (two corners), or one corner where its other corners lie
  // deep inside it facing its side or back (a rounder heel than the shoe's would come through). The skin's faces are large next to a
  // low shoe's collar, and one corner under it would hide skin above the collar, a notch in sight.
  // deep in the shoe and facing its side or back, not up through its opening
  const deepAt = (v: number) => !!deepInShoes?.[v] && bodyNormals[v * 3 + 1] < 0.5;
  const byShoes = (f: number) => {
    if (!underShoes) return false;
    let n = 0, at = true;
    for (let k = 0; k < 4; k++) { const v = fv[f * 4 + k]; n += underShoes[v]; if (!underShoes[v] && !deepAt(v)) at = false; }
    return n >= 2 || (n === 1 && at);
  };
  const hiddenFace = (f: number, shown?: Uint8Array) => (coveredFaces[f] | assetDel[fv[f * 4]] | assetDel[fv[f * 4 + 1]] | assetDel[fv[f * 4 + 2]] | assetDel[fv[f * 4 + 3]]) !== 0 || byShoes(f) || byTop(f, shown);
  /** The body without the skin clothes hide (`shown`: base vertices whose skin shows again under an outer layer). */
  const bodyMesh = (shown?: Uint8Array): PolyMesh => pBody
    ? lowBody(proxyMesh(pBody, coords, bskin, faceD), pBody, fv, (f) => hiddenFace(f, shown))
    : compact(fullBody, (f) => !hiddenFace(f, shown));
  let body = bodyMesh();
  const hd = p.detail === 'high';
  if (hd) body = subdivide(body);

  // --- Tattoos, procedural hair, beards, earrings ---
  const hiddenFaces = new Uint8Array(coveredFaces.length);
  for (let f = 0; f < hiddenFaces.length; f++) hiddenFaces[f] = hiddenFace(f) ? 1 : 0;
  const neckIdx = lib.base.meta.joints['neck01____head'];
  const neckY = neckIdx.reduce((s, v) => s + coords[v * 3 + 1], 0) / neckIdx.length;
  // A head tie covers the hair, procedural styles included.
  const looksP = gparts.some((g) => g.hidesHair) ? { ...p, hair: 'none' } : p;
  const hats = gparts.filter((g) => g.over);
  let underHat: Uint8Array | undefined;
  if (hats.length) {
    underHat = new Uint8Array(hiddenFaces.length);
    for (const g of hats) for (let f = 0; f < underHat.length; f++) underHat[f] |= g.over![f];
  }
  const looks = style ? { hair: [], beard: [], jewelry: [], overlay: undefined }
    : await buildLooks(lib, { p: looksP, coords, normals: bodyNormals, fullBody, hidden: hiddenFaces, underHat, neckY, low, onStage: stage });
  // Hair and earrings follow the skull only; beards also the jaw and neck.
  const skinTo = (m: PolyMesh, mask: (v: number) => boolean): PolyMesh =>
    bskin ? { ...m, skin: skinPart(m, bskin, new VertexGrid(coords, mask), 4) } : m;
  // Rigid on the body: every point moves as the middle of the part's points does.
  const rigidOn = (m: PolyMesh, mask: (v: number) => boolean): PolyMesh => {
    const P = m.positions, n = P.length / 3, c = new Float32Array(3);
    if (!bskin || !n) return m;
    for (let i = 0; i < n; i++) for (let d = 0; d < 3; d++) c[d] += P[i * 3 + d] / n;
    const one = skinTo({ positions: c, faceSizes: new Uint8Array(0), faceVerts: new Uint32Array(0), faceUVs: new Uint32Array(0), uvs: new Float32Array(0) }, mask).skin!;
    const j = new Uint16Array(n * 4), w = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { j.set(one.j.subarray(0, 4), i * 4); w.set(one.w.subarray(0, 4), i * 4); }
    return { ...m, skin: { j, w } };
  };
  const skull = (v: number) => regions[v] === 0 && coords[v * 3 + 1] > neckY + 1.0;
  const face = (v: number) => regions[v] === 0 || regions[v] === 1;

  const parts: [PolyMesh, Material][] = [];
  // MakeHuman gives some skins a 50% grey diffuse colour (young African, old male), meant for its
  // own lit-sphere shader; as a multiplier it darkens the painted texture to about a fifth, so
  // the texture is used as painted.
  const skinBase = skin.material!.color.toLowerCase() === '#808080' ? '#ffffff' : skin.material!.color;
  // The skin cut and the short cuts show the scalp's own skin: the texture without the short hair painted on it.
  const skinMat = showsScalp(p.hair) && skin.material!.bare ? { ...skin.material!, diffuse: skin.material!.bare } : skin.material!;
  /** A joint of the body (decimetres). */
  const bodyJoint = (name: string): Vec3 => {
    const idx = lib.base.meta.joints[name];
    const s: Vec3 = [0, 0, 0];
    for (const v of idx) for (let k = 0; k < 3; k++) s[k] += coords[v * 3 + k] / idx.length;
    return s;
  };
  const headBone = defs.findIndex((d) => d.name === 'Head' || d.name === 'head');
  const skinMaterial: Material = { ...toMaterial(skinMat), name: 'Skin', color: tint(skinBase, p.skinTint), roughness: 0.66, roughnessMap: headSkin ? undefined : skinRoughness(lib) };
  // Inside the mouth: the texture paints it an even red, lit like the face, which shows as red walls in the corners
  // of an open mouth. Real mouths are in shadow past the lips, so the inner part of that patch gets a darker copy of
  // the skin material; its outer ring (the inside of the lips) stays as painted.
  const skinParts = (m: PolyMesh): [PolyMesh, Material][] => {
    if (variant) return fitNeck(lib, m, variant, bodyJoint, headBone, skinMaterial, headSkin);
    const deep = mouthInside(m);
    return deep.some(Boolean)
      ? [[compact(m, (f) => !deep[f]), skinMaterial], [compact(m, (f) => deep[f]), { ...skinMaterial, name: 'Mouth', color: tint(skinMaterial.color, '#5c4646'), roughness: 0.5 }]]
      : [[m, skinMaterial]];
  };
  const bodyAt = parts.length;
  const initialSkin = skinParts(body);
  parts.push(...initialSkin);
  if (looks.overlay) parts.push([hd ? subdivide(looks.overlay[0]) : looks.overlay[0], looks.overlay[1]]);
  // Eyes: the textures' sclera is near pure white; real sclera is off-white and in the lids' shade,
  // so the eye is toned down (the iris stays readable) and a little less glossy.
  if (pEyes) {
    // The eye mesh has a cornea layer, mapped to a fully transparent disc in the texture's corner:
    // it is left out (as a tinted transparent layer it dims the whole eye), and the eyeball itself
    // is glossy for the wet look.
    const eyes = proxyMesh(pEyes, coords, bskin, faceD);
    const start: number[] = [];
    for (let f = 0, c = 0; f < eyes.faceSizes.length; c += eyes.faceSizes[f++]) start.push(c);
    const isCornea = (f: number) => {
      for (let k = 0; k < eyes.faceSizes[f]; k++) {
        const t = eyes.faceUVs[start[f] + k];
        if (eyes.uvs[t * 2] < 0.8 || eyes.uvs[t * 2 + 1] > 0.2) return false;
      }
      return true;
    };
    parts.push([compact(eyes, (f) => !isCornea(f)), { ...toMaterial(eyeMat.material!), name: 'Eyes', alpha: 'opaque', color: '#ffffff', roughness: 0.12 }]);
  }
  // Brows and lashes are blended (soft hair edges) rather than cut out at 50% alpha (hard, jagged).
  // Shaved brows: slits cut through them, or none at all (their stubble is painted on the skin).
  if (pBrows && brows && p.browShave !== 'shaved' && !greyBrows(p)) { const m = proxyMesh(pBrows, coords, bskin, faceD), keep = browSlitFaces(m, p.browShave ?? 'none');parts.push([p.browShave === 'slit' || p.browShave === 'double-slit' ? compact(m, keep) : m, { ...toMaterial(brows.material!), name: 'Eyebrows', alpha: 'blend', opacity: 0.9 }]); }
  if (pLashes && lashes) parts.push([proxyMesh(pLashes, coords, bskin, faceD), { ...toMaterial(lashes.material!), name: 'Eyelashes', alpha: 'blend' }]);
  const packedHead = style && fitHead(lib, style, bodyType, bodyJoint, headBone, shapeNames, exprWeights, p.faceShapes, p.headShapes, p);
  if (packedHead) parts.push(...packedHead.parts);
  // Mouth interior: hidden behind the lips until the mouth opens.
  let jawInfo: { pivot: Vec3; chin: Vec3; chinDeltas: Vec3[] } | undefined;
  if (faceD) {
    const chinIdx = lib.base.meta.joints['jaw____tail'];
    const chinDeltas = faceD.map((d) => {
      const cd: Vec3 = [0, 0, 0];
      for (const v of chinIdx) for (let k = 0; k < 3; k++) cd[k] += d[v * 3 + k] / chinIdx.length;
      return cd;
    });
    jawInfo = { pivot: bodyJoint('jaw____head'), chin: bodyJoint('jaw____tail'), chinDeltas };
  }
  const jawBone = defs.findIndex((d) => d.name === 'Jaw' || d.name === 'jaw');
  const mouthBones = rigged && headBone >= 0 ? { head: headBone, jaw: jawBone >= 0 ? jawBone : headBone } : undefined;
  if (pTeeth && teethItem)
    parts.push([mouthPart(pTeeth, coords, 'teeth', jawInfo, mouthBones), { ...toMaterial(teethItem.material!), name: 'Teeth', color: '#f4efe6', roughness: 0.3, alpha: 'opaque' }]);
  if (pTongue && tongueItem)
    parts.push([mouthPart(pTongue, coords, 'tongue', jawInfo, mouthBones), { ...toMaterial(tongueItem.material!), name: 'Tongue', roughness: 0.4, alpha: 'opaque' }]);
  const groundParts: PolyMesh[] = [];
  let shoeMesh: PolyMesh | undefined;
  if (shoeFit && shoesItem) {
    const m = shoeFit;
    shoeMesh = m;
    parts.push([hd ? subdivide(m) : m, { ...toMaterial(shoesItem.material!), name: 'Shoes' }]);
    groundParts.push(m);
  }
  /** Skin mixed from several lookups (see GPart.skinMix); `own` stands in for the lookup at the part's own points. */
  const mixedSkin = (m: PolyMesh, mix: NonNullable<(typeof gparts)[number]['skinMix']>, own?: Skin): PolyMesh => {
    if (!bskin) return m;
    const skins = mix.map((e) => own && e.at === m.positions ? own : skinOf({ ...m, skin: undefined, ref: undefined, positions: e.at }, 8).skin!);
    const n = m.positions.length / 3, j = new Uint16Array(n * 4), w = new Float32Array(n * 4), acc = new Map<number, number>();
    for (let i = 0; i < n; i++) {
      acc.clear();
      skins.forEach((sk, e) => {
        const f = mix[e].amount[i];
        if (f > 0) for (let q = 0; q < 4; q++) if (sk.w[i * 4 + q]) acc.set(sk.j[i * 4 + q], (acc.get(sk.j[i * 4 + q]) ?? 0) + sk.w[i * 4 + q] * f);
      });
      blendInfluences(acc, j, w, i * 4);
    }
    return { ...m, skin: { j, w } };
  };
  /** A generated part with its skin, as it is added to the character below. */
  const gpartMesh = (g: (typeof gparts)[number]): PolyMesh =>
    g.skinMix ? { ...mixedSkin(g.mesh, g.skinMix), ...(g.skinMix[0].at === g.mesh.positions ? { hang: Float32Array.from(g.skinMix[0].amount, (a) => 1 - a) } : {}) }
      : g.skinAt ? { ...skinOf({ ...g.mesh, positions: g.skinAt }, 8), positions: g.mesh.positions } : skinOf(g.mesh, g.smooth ? 4 : 8);
  // The body as sewn layers measure it (made when first needed).
  let frameMade: BodyFrame | undefined;
  const frame = () => (frameMade ??= { coords, normals: bodyNormals, regions, grid: new VertexGrid(coords, (v) => regions[v] !== 255) });
  const outfitMeshes: PolyMesh[] = [];
  let under: Float32Array | undefined;  // a sewn bottom's points (decimetres), once dressed
  let underMesh: PolyMesh | undefined;  // and the bottom itself, skinned
  let bottomAt = -1;  // its entry in `parts`
  let bottomLoops: Uint8Array | undefined;  // and its belt loops
  let dressMesh: PolyMesh | undefined;  // a dress, skinned (a belt over it goes round its waist)
  let dressAt = -1;  // its entry in `parts`
  let topAt = -1, topWorn: PolyMesh | undefined;  // a sewn top as worn (after any tuck) and its entry in `parts`
  let topMesh: PolyMesh | undefined, topPx: Pack<ProxyMeta> | undefined;  // a sewn top, skinned (a tie goes under its collar)
  // Cloth dressed so far (points in decimetres), which an outer layer goes over; and which of `parts` are tops.
  const dressed: Float32Array[] = [], dressedParts: number[] = [];
  let cover: { outer: PolyMesh; at: ReturnType<typeof outerCover> & { cuffsShow?: boolean }; shown?: PolyMesh; rest?: Float32Array; turned?: Uint8Array; pocket?: number[][]; buttons?: number[][] } | undefined;
  let drape = false;
  for (const { px: pOutfit, item: outfit, slot } of worn) {
    const pre = slot === 'top' || slot === 'dress' ? sewnTopMesh : slot === 'outer' ? sewnOuterMesh : undefined;
    let m = pre ?? proxyMesh(pOutfit, coords, bskin, faceD);
    if (pOutfit.meta.sewn && !pre) smoothFit(m, sewnRest(pOutfit, lib));
    // Cloth fitted closer to the skin than a few millimetres (the piece's liftClear where it has one; or inside it, over a
    // full bust or broad shoulders) lets the skin show through, worse as the body moves: it is lifted off the skin's surface.
    const P = m.positions, grid = new VertexGrid(coords, (v) => regions[v] !== 255), clear = (pOutfit.meta.sewn ? pOutfit.meta.liftClear : undefined) ?? 0.06;
    const near = new Int32Array(P.length / 3).fill(-1);
    const short = new Float32Array(P.length / 3);
    for (let i = 0; i < P.length; i += 3) {
      const v = grid.nearest([P[i], P[i + 1], P[i + 2]], 1)[0]?.v;
      if (v === undefined) continue;
      near[i / 3] = v;
      let d = 0;
      for (let k = 0; k < 3; k++) d += (P[i + k] - coords[v * 3 + k]) * bodyNormals[v * 3 + k];
      short[i / 3] = Math.max(0, clear - d);
    }
    // Close-fitting underwear (its hug, decimetres): drawn in to that far off this body's skin, so it fits every body as
    // it fits the one it was sewn on.
    if (pOutfit.meta.sewn && pOutfit.meta.hug) hugSkin(P, near, coords, bodyNormals, m, pOutfit.meta.hug, short, clear);
    liftLayers(P, short, near, bodyNormals, m, pOutfit.meta.sewn ? pOutfit.meta.liftSmooth ?? 0 : 0);
    // A sewn skirt hangs over the dips round the crotch rather than sinking into them.
    if (pOutfit.meta.sewn && slot !== 'top' && !pOutfit.meta.legs && (outfit.skirt || pOutfit.arrays.skirt)) skirtBridge(lib, coords, bodyNormals, P);
    // A top worn over a separate bottom: where it overlaps the bottom (its hem over the waist), it is set outside it,
    // the hem moving out as one ring. Tucked in, it goes inside the bottom instead; half tucked, it is set outside
    // first, and its left front tail then goes inside.
    if (slot === 'top' && under && (!pieces.tucked || pieces.halfTucked)) overBottom(P, under);
    const tuckIn = slot === 'top' && pieces.tucked ? (underMesh ?? concatMesh(gparts.filter((g) => g.bottom).map((g) => g.mesh))) : undefined;
    const tuck = tuckIn ? tuckInto(P, near, tuckIn.positions, frame(), !!pieces.halfTucked, tuckIn, m) : undefined;
    // An outer layer: outside everything worn under it.
    if (slot === 'outer') overInner(P, near, [...dressed, ...gparts.filter((g) => g.top || g.bottom).map((g) => g.mesh.positions)], frame());
    // A generated bottom under a sewn top or dress (shorts, their drawstring; briefs): where the top covers it, it is
    // kept 3 mm inside the top's cloth.
    if ((slot === 'top' || slot === 'dress') && !tuck && gparts.some((g) => g.bottom)) {
      const inner = new Float32Array(coords.length / 3).fill(Infinity);
      for (let i = 0; i < near.length; i++) {
        const v = near[i];
        if (v < 0) continue;
        let d = 0;
        for (let k = 0; k < 3; k++) d += (P[i * 3 + k] - coords[v * 3 + k]) * bodyNormals[v * 3 + k];
        inner[v] = Math.min(inner[v], d);
      }
      const was = Float32Array.from(inner);
      for (let f = 0; f < fv.length / 4; f++) {
        const c = fv.subarray(f * 4, f * 4 + 4), least = Math.min(was[c[0]], was[c[1]], was[c[2]], was[c[3]]);
        for (const v of c) inner[v] = Math.min(inner[v], least);
      }
      for (const g of gparts) {
        if (!g.bottom) continue;
        const Q = g.mesh.positions;
        for (let i = 0; i < Q.length; i += 3) {
          const v = grid.nearest([Q[i], Q[i + 1], Q[i + 2]], 1)[0]?.v;
          if (v === undefined || !Number.isFinite(inner[v])) continue;
          let d = 0;
          for (let k = 0; k < 3; k++) d += (Q[i + k] - coords[v * 3 + k]) * bodyNormals[v * 3 + k];
          const to = Math.max(0.01, inner[v] - 0.03);
          if (d > to) for (let k = 0; k < 3; k++) Q[i + k] -= (d - to) * bodyNormals[v * 3 + k];
        }
      }
    }
    // Close-fitting cloth in a closed shoe (leggings round the ankle) is tucked in: lifted clear of the skin, it is often
    // wider than the shoe's heel and shows through it. Looser cloth (trousers over the shoe) stays where it is, and a
    // sewn hem is left to the passes below: drawn to the skin over the instep, its front would hang onto the laces.
    const shoes = pOutfit.meta.sewn ? [] : gparts.filter((g) => g.encloses);
    for (let i = 0; shoes.length && i < near.length; i++) {
      const v = near[i];
      if (v < 0) continue;
      let off = 0;
      for (let k = 0; k < 3; k++) off += (P[i * 3 + k] - coords[v * 3 + k]) * bodyNormals[v * 3 + k];
      if (off > 0.12) continue;
      const [x, y, z] = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
      // Inside the shoe: under the skin, which the shoe hides. Just above its collar: close to the skin, so the cloth
      // running down into the shoe doesn't show between the collar and the heel.
      const to = shoes.some((g) => g.encloses!([x, y, z])) ? -0.08 : shoes.some((g) => g.encloses!([x, y - 0.1, z])) ? 0.035 : off;
      if (to < off) for (let k = 0; k < 3; k++) P[i * 3 + k] = coords[v * 3 + k] + to * bodyNormals[v * 3 + k];
    }
    // Looser cloth over a shoe (a trouser hem): where the shoe's upper reaches past it, it is laid over the upper. A dress
    // an outer layer or a skirt hangs free of the shoes.
    const free = slot === 'dress' || slot === 'outer' || (slot === 'bottom' && (!!outfit.skirt || !!pOutfit.arrays.skirt));
    const footwear = slot === 'top' || free ? [] : [...(shoeMesh ? [shoeMesh] : []), ...gparts.filter((g) => g.encloses || g.ground || /shoe|sneaker|boot/i.test(g.material.name)).map((g) => g.mesh)];
    if (footwear.length && pOutfit.meta.sewn) rideShoes(P, footwear);
    if (footwear.length) overShoes(P, footwear, !!pOutfit.meta.sewn);
    if (m.skin) m = { ...m, skin: smoothSkin(m, m.skin, pOutfit.meta.sewn ? 6 : 3) };
    if (pOutfit.meta.sewn && m.skin) m = { ...m, skin: layerSkin(m, m.skin) };
    if (shoeMesh?.skin && m.skin && !free) followShoes(m, shoeMesh);
    // A dress or gown: its skirt shared between the pelvis and both thighs, so it doesn't split as the legs part.
    const skirt = m.skin && slot !== 'top' && !pOutfit.meta.legs && outfitSkirt(lib, coords, bodyNormals, m.positions, pOutfit.meta.sewn ? { edges: openEdgePoints(m) } : undefined);
    const skirtArray = pOutfit.arrays.skirt as Uint8Array | undefined, mix = skirt ? skirtWhere(skirt, skirtArray) : undefined;
    if (mix) m = mixedSkin(m, mix, m.skin);
    // Its skirt is kept off the legs as they move (a short one keeps its own skin, and is kept off them too).
    const hang = m.skin && slot !== 'top' && !pOutfit.meta.legs ? outfitHang(lib, coords, bodyNormals, m.positions, mix, !!skirtArray || (slot === 'bottom' && !!outfit.skirt)) : undefined;
    if (hang) {
      if (skirtArray && !mix && skirtArray.length === hang.length) hang.forEach((x, i) => (hang[i] = x * (skirtArray[i] / 255)));
      if (pOutfit.meta.sewn) {
        // A sewn piece drapes with the pose (three/skirt-legs.ts) all the way round below the hips, its edges that keep
        // their own skin too (a slit's), so the drape doesn't tear it from them. The legs push all of it off them as they
        // move, coming in over a few centimetres below the hip joints: where it keeps some of its own skin (a narrow
        // skirt held to the leg in front of it, a slit's edges) a thigh stepping forward would otherwise come through it
        // by the share it keeps. The push only acts where a leg reaches the cloth, so at rest nothing moves.
        const hipY = bodyJoint('upperleg01.L____head')[1];
        for (let i = 0; i < hang.length; i++) {
          const y = m.positions[i * 3 + 1];
          if (y < hipY) hang[i] = Math.max(hang[i], 0.002, smooth((hipY - y) / SEWN_PUSH_IN));
        }
        drape = true;
      }
      m = { ...m, hang };
    }
    // (a tie follows the top's points as fitted, before any are cut away)
    if (slot === 'top' && pOutfit.meta.sewn) { topMesh = m; topPx = pOutfit; }
    if (tuck) {
      // Tucked in: round the waistband it moves with the bottom, and what lies well inside it is cut away, so nothing
      // comes through as the hips move.
      const inner = underMesh ?? concatMesh(gparts.filter((g) => g.bottom).map(gpartMesh));
      if (m.skin && inner?.skin) m = { ...m, skin: followLayer(m, m.skin, { positions: inner.positions, skin: inner.skin }, 0.3, tuck.pull) };
      m = compact(m, (_f, c) => !c.every((v) => tuck.depth[v] > 0.25));
    }
    const mat = toMaterial(outfit.material!);
    if (slot === 'bottom') {
      under = Float32Array.from(m.positions);
      underMesh = m;
      // A generated top over a sewn bottom is set outside it as a sewn top is (its parts as one, so they keep together).
      const tops = gparts.filter((g) => g.top);
      if (tops.length) {
        const all = concat(tops.map((g) => g.mesh.positions));
        overBottom(all, under);
        let at = 0;
        for (const g of tops) { g.mesh.positions.set(all.subarray(at, at + g.mesh.positions.length)); at += g.mesh.positions.length; }
      }
    }
    // An outer layer cut through (an open crochet, its material a mask) hides nothing under it: it shows in the holes.
    if (slot === 'outer' && outfit.material?.alpha !== 'mask') cover = { outer: m, at: { ...outerCover(m, frame(), pOutfit.arrays.turned as Uint8Array | undefined), cuffsShow: !!outfit.cuffsShow }, ...(pOutfit.meta.sewn ? { rest: sewnRest(pOutfit, lib), turned: pOutfit.arrays.turned as Uint8Array | undefined, pocket: (pOutfit.meta as { pocket?: number[][] }).pocket, buttons: (pOutfit.meta as { buttons?: number[][] }).buttons } : {}) };
    else dressed.push(m.positions);
    const outfitMesh = hd ? subdivide(m) : m;
    outfitMeshes.push(outfitMesh);
    if (slot === 'outer' && cover?.outer === m) cover.shown = outfitMesh;
    // A chosen colour dyes the outfit's grey copy (keeping its folds and weave); white keeps the outfit as made. Solid
    // flattens the print: the chosen colour, or the outfit's own average colour.
    const am = outfit.material!, chosen = p.outfitTint.toLowerCase() !== '#ffffff';
    const look = p.outfitPattern === 'solid' && am.solid ? { map: am.solid, color: chosen ? p.outfitTint : am.average ?? '#d6d6d6' }
      : chosen && am.dye ? { map: am.dye, color: p.outfitTint } : { color: tint(mat.color, p.outfitTint) };
    // Separate pieces are worn as made, named for their slot.
    if (slot !== 'outer' && slot !== 'bottom') dressedParts.push(parts.length);
    // Sewn cloth's inside (seen through a hem, a cuff or a hood) is in its own shade.
    const inside = pOutfit.meta.sewn && mat.doubleSided ? { inside: outfit.material?.inside ?? INSIDE_SHADE } : {};
    // A sewn piece in a chosen colour (garmentStyles[<id>].color): its grey copy dyed, as an outfit's is.
    const pieceId = slot === 'bottom' ? p.bottom : slot === 'outer' ? p.jacket : slot ? p.top : undefined;
    const dyeTo = pieceId && pOutfit.meta.sewn ? pieces.styles[pieceId]?.color : undefined;
    const dyed = dyeTo && am.dye && am.dye !== am.diffuse ? { map: am.dye, color: dyeTo } : {};
    if (slot === 'bottom') { bottomAt = parts.length; bottomLoops = pOutfit.arrays.loops as Uint8Array | undefined; }
    if (slot === 'dress') { dressMesh = m; dressAt = parts.length; }
    if (slot === 'top' && pOutfit.meta.sewn) { topWorn = m; topAt = parts.length; }
    parts.push([outfitMesh, slot ? { ...mat, name: SLOT_NAMES[slot], ...inside, ...dyed } : { ...mat, name: 'Outfit', ...look, ...inside }]);
  }
  // Under an outer layer: the top it covers is hidden, and what is left (round its open edges) moves with it. A bottom
  // is left whole: it shows in an open front, and round the hips the outer hangs clear of it.
  const shown = cover ? new Uint8Array(coords.length / 3) : undefined;
  const underOuter = (m: PolyMesh, collar = false): PolyMesh => {
    if (!cover) return m;
    const kept = hideUnder(m, cover.at, frame(), shown, collar);
    return kept.skin && cover.outer.skin ? { ...kept, skin: followLayer(kept, kept.skin, { positions: cover.outer.positions, skin: cover.outer.skin }) } : kept;
  };
  if (cover) for (const k of dressedParts) {
    const at = outfitMeshes.indexOf(parts[k][0]);
    parts[k] = [underOuter(parts[k][0]), parts[k][1]];
    if (at >= 0) outfitMeshes[at] = parts[k][0];
  }
  // Parts of a prop on its own joint (the camera): their skin is rebound to that joint once the rig is built.
  const propParts: { index: number; prop: NonNullable<(typeof gparts)[number]['prop']> }[] = [];
  for (const g of gparts) {
    if (g.prop) propParts.push({ index: parts.length, prop: g.prop });
    const m = cover && g.top ? underOuter(gpartMesh(g), !!g.collar) : gpartMesh(g);
    parts.push([hd && g.smooth ? subdivide(m) : m, g.material]);
    if (g.ground) groundParts.push(g.mesh);
  }
  // Skin the tops under an outer layer hid, where the outer hides those tops in turn, shows again.
  if (shown?.some(Boolean)) {
    body = bodyMesh(shown);
    if (hd) body = subdivide(body);
    const again = skinParts(body);
    if (again.length === initialSkin.length) again.forEach((e, k) => (parts[bodyAt + k] = e));
  }
  // A pack's glasses, earrings, wristwear, belt, tie, pocket square, bag worn on the body (one carried in the hand is held once the
  // rig is built) or necklace.
  let trunkSkin: Float32Array | undefined;
  for (const id of p.accessories) {
    const slot = id.includes('/') ? packSlot(id) : undefined;
    if (style && (slot === 'glasses' || slot === 'ears')) continue;
    if (slot !== 'glasses' && slot !== 'ears' && slot !== 'wrist' && slot !== 'belt' && slot !== 'neck' && slot !== 'pocket' && slot !== 'bag' && slot !== 'necklace') continue;
    // A tie is made over a buttoned shirt's collar, its knot under the points: without a sewn top there is none to tie.
    if (slot === 'neck' && (!topMesh || !topPx)) continue;
    // A pocket square is made in a jacket's chest pocket: without a jacket on there is none to wear it in.
    if (slot === 'pocket' && !cover) continue;
    const item = packOutfit(lib, id, slot);
    const px = item?.file ? await lib.proxy(item.file) : undefined;
    if (!item || !px || px.meta.kind === 'carry') continue;
    let m = proxyMesh(px, coords, bskin, faceD);
    if (slot === 'glasses') {
      // the body the glasses were made on, with its own body shapes (on the web they load as needed): without them
      // they would be fitted point by point and buckle round the eyes and the nose
      if (px.meta.whole) await lib.loadTargets(neededTargets(lib, { ...DEFAULT_PARAMS, gender: px.meta.whole.body === 'female' ? 0 : 1 }));
      m = asOne(m, px, lib);
    }
    if (slot === 'glasses' || slot === 'ears') m = rigidOn(m, skull);
    // A watch or bracelet is made on the left wrist and moves with the forearm there as one piece; worn on the right
    // ("…~right") it is the left one mirrored across the body.
    else if (slot === 'wrist') {
      const right = id.endsWith(RIGHT_WRIST);
      if (right) m = mirrorX(m);
      // Under a long sleeve it doesn't show: most of it has the sleeve's cloth within 2 cm (a sleeve ending above it,
      // pushed up or short, leaves it on). Partly under a cuff, it slides down the wrist towards the hand, as a bangle
      // drops below a cuff, up to 2 cm until clear of the cloth; further than that it is under the sleeve.
      const sleeves = [...dressed, ...(cover ? [cover.outer.positions] : []), ...gparts.filter((g) => g.top).map((g) => g.mesh.positions)];
      let share = coverShare(m.positions, sleeves);
      if (share > 0.5) continue;
      if (share > 0.04) {
        const side = (v: number) => (right ? coords[v * 3] < 0 : coords[v * 3] > 0);
        const mid = (r: number) => { const c = [0, 0, 0]; let k = 0; for (let v = 0; v < regions.length; v++) if (regions[v] === r && side(v)) { c[0] += coords[v * 3]; c[1] += coords[v * 3 + 1]; c[2] += coords[v * 3 + 2]; k++; } return k ? c.map((x) => x / k) : undefined; };
        const arm = mid(REGION.lowerarm), hand = mid(REGION.hand);
        let clear: Float32Array | undefined;
        if (arm && hand) {
          const d = hand.map((x, k) => x - arm[k]), l = Math.hypot(d[0], d[1], d[2]) || 1;
          for (let s = 0.05; s <= 0.2 + 1e-9 && !clear; s += 0.05) {
            const Q = Float32Array.from(m.positions, (x, i) => x + (d[i % 3] / l) * s);
            if ((share = coverShare(Q, sleeves)) <= 0.04) clear = Q;
          }
        }
        if (!clear) continue;
        m = { ...m, positions: clear };
      }
      m = rigidOn(m, (v) => regions[v] === REGION.lowerarm && (right ? coords[v * 3] < 0 : coords[v * 3] > 0));
    }
    else if (slot === 'neck' && topMesh && topPx) {
      // It is laid on the shirt as worn: the knot under the collar's points where they lie over it, the rest over the
      // shirt's front; then it moves with the shirt.
      onShirt(m, topMesh);
      // (a jacket marking its buttons: the tie ends 2 cm above the last, where the front may open as the body moves)
      // (between its first and its last, the front lies closed over the tie)
      const btn = cover?.buttons?.map((uv) => uvSpot(cover.outer, uv)).filter((e) => e !== undefined).map((e) => e.v.reduce((y, v, k) => y + cover!.outer.positions[v * 3 + 1] * e.w[k], 0));
      const lastBtn = btn?.length ? Math.min(...btn) : undefined, firstBtn = btn?.length ? Math.max(...btn) : undefined;
      const under = cover ? underJacket(m, cover.shown ?? cover.outer, lastBtn === undefined || firstBtn === undefined ? undefined : [firstBtn, lastBtn + 0.2]) : undefined;
      if (m.skin && topMesh.skin) m = { ...m, skin: followLayer(m, m.skin, { positions: topMesh.positions, skin: topMesh.skin }) };
      // A bow tie (under 10 cm tall) moves as one piece, as the shirt at its knot does: each point moving as the cloth
      // nearest it, its wings over the collar's points and over the band would part as the body moves
      if (m.skin) {
        const P = m.positions, n = P.length / 3;
        let y0 = Infinity, y1 = -Infinity, cx = 0, cy = 0, cz = 0;
        for (let i = 0; i < n; i++) { y0 = Math.min(y0, P[i * 3 + 1]); y1 = Math.max(y1, P[i * 3 + 1]); cx += P[i * 3] / n; cy += P[i * 3 + 1] / n; cz += P[i * 3 + 2] / n; }
        if (y1 - y0 < 1) {
          let k = 0, best = Infinity;
          for (let i = 0; i < n; i++) { const d = Math.hypot(P[i * 3] - cx, P[i * 3 + 1] - cy, P[i * 3 + 2] - cz); if (d < best) { best = d; k = i; } }
          const j = Uint16Array.from(m.skin.j), w = Float32Array.from(m.skin.w);
          for (let i = 0; i < n; i++) for (let q = 0; q < 4; q++) { j[i * 4 + q] = j[k * 4 + q]; w[i * 4 + q] = w[k * 4 + q]; }
          m = { ...m, skin: { j, w } };
        }
      }
      // where the jacket's front lies over it, down by the buttons (within 5 cm of the last), it moves as the jacket
      // does (as the shirt, the pose would bring it through the front's edge below them); higher up, by the V, it
      // stays with the shirt it lies on
      if (under && m.skin && cover?.outer.skin) {
        const sj = followLayer(m, m.skin, { positions: cover.outer.positions, skin: cover.outer.skin }), j = Uint16Array.from(m.skin.j), w = Float32Array.from(m.skin.w);
        const low = lastBtn === undefined ? Infinity : lastBtn + 0.5, P = m.positions;
        for (let i = 0; i < under.length; i++) if (under[i] && P[i * 3 + 1] < low) for (let q = 0; q < 4; q++) { j[i * 4 + q] = sj.j[i * 4 + q]; w[i * 4 + q] = sj.w[i * 4 + q]; }
        m = { ...m, skin: { j, w } };
      }
      m = underOuter(m);
    }
    else if (slot === 'necklace') {
      // It rests on the skin as made. Over a top or a dress it lies on the cloth, moved out over it as an outer layer is
      // over what it is worn on: each of its small pieces (a link, a bead, a stone, the pendant) as one, by the move
      // of its middle, so it keeps its shape, and then moving as the cloth under it does; round the neck it lies over
      // the neckband, and under a collar (a shirt's, standing off the skin) on the skin. Under a shirt worn with a tie (buttoned to the collar) all of it the shirt covers is hidden. An
      // outer layer closed over its front (a sweater) it lies on too; under one open there (a jacket) it is hidden
      // where the outer covers it.
      const P = m.positions, n = P.length / 3, grid = frame().grid, near = new Int32Array(n);
      for (let i = 0; i < n; i++) near[i] = grid.nearest([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], 1)[0]?.v ?? -1;
      const cloth = [...dressed, ...gparts.filter((g) => g.top).map((g) => g.mesh.positions)];
      const piece = meshPieces(n, m.faceSizes, m.faceVerts);
      // A large piece (a collar, 6 cm across or more), fitted point by point, would buckle where the skin under it moves
      // unevenly from the body it was made on to this one: each of its points moves as the piece's points within 2.5 cm
      // of it do on average; so, over cloth, do its moves out over the cloth, and round a neckband standing up the neck
      // it sits as a rigid ring does (see ringOut).
      const span = new Map<number, number[]>();
      for (let i = 0; i < n; i++) {
        const b = span.get(piece[i]) ?? span.set(piece[i], [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]).get(piece[i])!;
        for (let d = 0; d < 3; d++) { b[d] = Math.min(b[d], P[i * 3 + d]); b[d + 3] = Math.max(b[d + 3], P[i * 3 + d]); }
      }
      const large = new Set([...span].filter(([, b]) => Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) >= 0.6).map(([k]) => k));
      const wide = [...Array(n).keys()].filter((i) => large.has(piece[i]));
      const rest = px.arrays.rest as Float32Array | undefined;
      if (wide.length && rest?.length === P.length) evenMove(rest, P, wide, piece, 0.25);
      // Each small piece is kept at least a millimetre off the skin, moved out whole: fitted from the body it was made on,
      // a fine chain's links can dip into a fuller chest.
      {
        const { coords: C, normals: N } = frame(), low = new Map<number, number[]>();
        for (let i = 0; i < n; i++) {
          const v = near[i];
          if (v < 0 || large.has(piece[i])) continue;
          const off = (P[i * 3] - C[v * 3]) * N[v * 3] + (P[i * 3 + 1] - C[v * 3 + 1]) * N[v * 3 + 1] + (P[i * 3 + 2] - C[v * 3 + 2]) * N[v * 3 + 2];
          const b = low.get(piece[i]) ?? low.set(piece[i], [Infinity, 0, 0, 0]).get(piece[i])!;
          b[0] = Math.min(b[0], off); b[1] += N[v * 3]; b[2] += N[v * 3 + 1]; b[3] += N[v * 3 + 2];
        }
        for (let i = 0; i < n; i++) {
          const b = low.get(piece[i]);
          if (!b || b[0] >= 0.01) continue;
          const l = Math.hypot(b[1], b[2], b[3]) || 1, d = 0.01 - b[0];
          for (let k = 0; k < 3; k++) P[i * 3 + k] += (b[k + 1] / l) * d;
        }
      }
      // A chain is heavy: lying on a top's neckband it holds the band to the neck (so it keeps close round the neck rather
      // than riding out on a band standing loose off it). A collar or a turtleneck, standing further off, is left as it is.
      // Over the cloth, worked out at one point in each 3 mm cell of the necklace and moved with it by the points in that
      // cell (its pieces move as one after, by their points' mean move: a fine chain's thousands of points all measured
      // against the cloth, and spread among each other, take most of a build).
      const cells = new Map<number, number>(), rep = new Int32Array(n), keyOf = (i: number) => ((Math.floor(P[i * 3] / 0.03) + 2048) * 4096 + Math.floor(P[i * 3 + 1] / 0.03) + 2048) * 4096 + Math.floor(P[i * 3 + 2] / 0.03) + 2048;
      for (let i = 0; i < n; i++) { const k = keyOf(i); if (!cells.has(k)) cells.set(k, i); rep[i] = cells.get(k)!; }
      const reps = [...new Set(rep)], slot = new Map(reps.map((r, e) => [r, e]));
      const over3 = (Q: Float32Array, inner: Float32Array[]) => {
        const S = new Float32Array(reps.length * 3), nearS = new Int32Array(reps.length);
        reps.forEach((r, e) => { S.set(Q.subarray(r * 3, r * 3 + 3), e * 3); nearS[e] = near[r]; });
        const S0 = Float32Array.from(S);
        overInner(S, nearS, inner, frame(), 0.02);
        for (let i = 0; i < n; i++) { const e = slot.get(rep[i])!; for (let d = 0; d < 3; d++) Q[i * 3 + d] += S[e * 3 + d] - S0[e * 3 + d]; }
      };
      const trial = Float32Array.from(P);
      if (cloth.length) over3(trial, cloth);
      const pressed = !wide.length && !cover && !!topWorn && topAt >= 0 && !collarOver(P, trial, piece, cloth).up && pressUnder(topWorn.positions, P, frame());
      if (pressed && hd) {
        const at = outfitMeshes.indexOf(parts[topAt][0]);
        parts[topAt] = [subdivide(topWorn!), parts[topAt][1]];
        if (at >= 0) outfitMeshes[at] = parts[topAt][0];
      }
      const made = Float32Array.from(P);
      // (over the cloth as the trial was, unless the band under it has been pressed since)
      if (cloth.length) { if (pressed) over3(P, cloth); else P.set(trial); }
      // (closed over its front: the outer covers the front 8 cm below the necklace's lowest point)
      let onOuter = false;
      if (cover) {
        let low = 0;
        for (let i = 1; i < n; i++) if (P[i * 3 + 1] < P[low * 3 + 1]) low = i;
        const at = [0, 1, 2].flatMap((k) => [P[low * 3] + (k === 1 ? 0.01 : 0), P[low * 3 + 1] - 0.8 + (k === 2 ? 0.01 : 0), P[low * 3 + 2]]);
        const probe: PolyMesh = { positions: Float32Array.from(at), faceSizes: Uint8Array.of(3), faceVerts: Uint32Array.of(0, 1, 2), faceUVs: Uint32Array.of(0, 0, 0), uvs: new Float32Array(2) };
        onOuter = !hideUnder(probe, cover.at, frame()).faceSizes.length;
        if (onOuter) { P.set(made); over3(P, [...cloth, cover.outer.positions]); }
      }
      if (wide.length && cloth.length) { evenMove(made, P, wide, piece, 0.25); ringOut(Float32Array.from(P), P, wide, onOuter ? [...cloth, cover!.outer.positions] : cloth); }
      const tied = !!topMesh && p.accessories.some((a) => packSlot(a) === 'neck');
      // each piece's box, its points' mean move and its middle
      const of = new Map<number, number[]>();
      for (let i = 0; i < n; i++) {
        const b = of.get(piece[i]) ?? of.set(piece[i], [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity, 0, 0, 0, 0, 0, 0, 0]).get(piece[i])!;
        for (let d = 0; d < 3; d++) { b[d] = Math.min(b[d], made[i * 3 + d]); b[d + 3] = Math.max(b[d + 3], made[i * 3 + d]); b[d + 6] += P[i * 3 + d] - made[i * 3 + d]; b[d + 9] += made[i * 3 + d]; }
        b[12]++;
      }
      const hidden = new Uint8Array(n), over = new Float32Array(n);
      let top = -Infinity;
      for (let i = 0; i < n; i++) top = Math.max(top, made[i * 3 + 1]);
      // Cloth standing more than 1.5 cm off the skin round the neck, within 5 cm below the necklace's top, is a collar
      // (a shirt's, folded over): a piece there stays on the skin under it, so the necklace keeps close round the neck
      // rather than riding out round the collar; lower down, on the chest, it lies on the cloth. Each piece goes as most
      // of the pieces within 2.5 cm of it do, so the necklace passes under a collar's edge once, not in and out of it.
      const { raw, up: collarUp } = collarOver(made, P, piece, cloth);
      // (how far under the collar each piece is: 1 where the pieces round it within 7 cm are mostly under it, easing to 0
      // where few are, so the chain comes out from under the collar's edge over a few links, not in a step)
      const beneath = new Map<number, number>();
      if (collarUp) for (const [k, [x, y, z]] of raw) {
        let yes = 0, all = 0;
        for (const [, [x2, y2, z2, r]] of raw) if (Math.hypot(x2 - x, y2 - y, z2 - z) < 0.7) { all++; if (r) yes++; }
        const t = Math.min(1, Math.max(0, (yes / all - 0.2) / 0.6));
        if (t > 0) beneath.set(k, t * t * (3 - 2 * t));
      }
      // (a piece 1.5 cm across or more, a pendant, moves as its point that moved furthest: lying across a shirt's
      // edge, where its two fronts meet, moved by the mean it would sink into the cloth on one side)
      const most = new Map<number, number[]>();
      for (let i = 0; i < n; i++) {
        const d = [P[i * 3] - made[i * 3], P[i * 3 + 1] - made[i * 3 + 1], P[i * 3 + 2] - made[i * 3 + 2]], q = most.get(piece[i]);
        if (!q || Math.hypot(...d) > Math.hypot(...q)) most.set(piece[i], d);
      }
      for (const [k, b] of of) {
        const big = Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) >= 0.15;
        const mv = big ? most.get(k)! : [b[6] / b[12], b[7] / b[12], b[8] / b[12]], out = Math.hypot(...mv);
        if (large.has(k)) {
          // (one long piece, a rope, under a collar: each of its points as the pieces' rule above, by the points of it
          // within 7 cm that moved out more than 1.5 cm near its top)
          const ids = [...Array(n).keys()].filter((i) => piece[i] === k), mvd = (i: number) => Math.hypot(P[i * 3] - made[i * 3], P[i * 3 + 1] - made[i * 3 + 1], P[i * 3 + 2] - made[i * 3 + 2]);
          const r = collarUp ? ids.filter((_, e) => e % 5 === 0).map((i) => [made[i * 3], made[i * 3 + 1], made[i * 3 + 2], mvd(i) > 0.15 && made[i * 3 + 1] > top - 0.5 ? 1 : 0]) : [];
          for (const i of ids) {
            let w = 0;
            if (r.length) {
              let yes = 0, all = 0;
              for (const [x, y, z, u] of r) if (Math.hypot(x - made[i * 3], y - made[i * 3 + 1], z - made[i * 3 + 2]) < 0.7) { all++; yes += u; }
              const t = all ? Math.min(1, Math.max(0, (yes / all - 0.2) / 0.6)) : 0; w = t * t * (3 - 2 * t);
            }
            for (let d = 0; d < 3; d++) P[i * 3 + d] = made[i * 3 + d] + (P[i * 3 + d] - made[i * 3 + d]) * (1 - w);
            if (mvd(i) > 0.005) over[i] = 1;
          }
          continue;
        }
        const under = tied && out > 0.005, keep = 1 - (under ? 0 : beneath.get(k) ?? 0);
        for (let i = 0; i < n; i++) if (piece[i] === k) {
          if (under) hidden[i] = 1;
          else { for (let d = 0; d < 3; d++) P[i * 3 + d] = made[i * 3 + d] + mv[d] * keep; if (out * keep > 0.005) over[i] = 1; }
        }
      }
      const layer = onOuter ? cover!.outer : topMesh;
      if (m.skin && layer?.skin && over.some(Boolean)) m = { ...m, skin: followLayer(m, m.skin, { positions: layer.positions, skin: layer.skin }, 0.3, over, 6) };
      // Each piece moves as one: a small piece as its point nearest its middle does; a large one (a collar) by the
      // influences of its lower half (its front, on the chest) all together, the four strongest of them: skin taken point
      // by point would bend it in lumps where the shoulders move under it, and the neck's would tip it off the chest as
      // the head moves.
      if (m.skin) {
        const j = Uint16Array.from(m.skin.j), w = Float32Array.from(m.skin.w), mid = new Map<number, [number, number]>();
        const sum = new Map<number, Map<number, number>>();
        for (let i = 0; i < n; i++) {
          const b = of.get(piece[i])!;
          if (Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) >= 0.6) {
            const s = sum.get(piece[i]) ?? sum.set(piece[i], new Map()).get(piece[i])!;
            if (made[i * 3 + 1] < (b[1] + b[4]) / 2) for (let e = 0; e < 4; e++) if (w[i * 4 + e]) s.set(j[i * 4 + e], (s.get(j[i * 4 + e]) ?? 0) + w[i * 4 + e]);
            continue;
          }
          const d = Math.hypot(made[i * 3] - b[9] / b[12], made[i * 3 + 1] - b[10] / b[12], made[i * 3 + 2] - b[11] / b[12]), q = mid.get(piece[i]);
          if (!q || d < q[1]) mid.set(piece[i], [i, d]);
        }
        const whole = new Map([...sum].map(([k, s]) => {
          const top = [...s].sort((a, b) => b[1] - a[1]).slice(0, 4), t = top.reduce((a, x) => a + x[1], 0);
          return [k, top.map(([jj, x]) => [jj, x / t] as const)] as const;
        }));
        // (and each small piece's influences mixed with those of the pieces within 2 cm of it, the nearer the more, so
        // links side by side that took theirs from different bones, the shoulder's and the chest's, don't part as the
        // arms move)
        const own = new Map([...mid].map(([k, [v]]) => [k, [...Array(4).keys()].map((e) => [j[v * 4 + e], w[v * 4 + e]] as const)] as const));
        const at = new Map([...mid].map(([k, [v]]) => [k, [made[v * 3], made[v * 3 + 1], made[v * 3 + 2]]] as const));
        const mixed = new Map<number, (readonly [number, number])[]>();
        for (const [k, [x, y, z]] of at) {
          const acc = new Map<number, number>();
          for (const [k2, [x2, y2, z2]] of at) {
            const d = Math.hypot(x2 - x, y2 - y, z2 - z);
            if (d >= 0.2) continue;
            for (const [jj, ww] of own.get(k2)!) if (ww) acc.set(jj, (acc.get(jj) ?? 0) + ww * (1 - d / 0.2));
          }
          const top = [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4), t = top.reduce((a, x) => a + x[1], 0);
          mixed.set(k, top.map(([jj, x]) => [jj, x / t] as const));
        }
        for (let i = 0; i < n; i++) {
          const q = mixed.get(piece[i]) ?? whole.get(piece[i]);
          if (q) for (let e = 0; e < 4; e++) { j[i * 4 + e] = q[e]?.[0] ?? 0; w[i * 4 + e] = q[e]?.[1] ?? 0; }
        }
        m = { ...m, skin: { j, w } };
      }
      if (hidden.some(Boolean)) m = compact(m, (_, c) => !c.some((v) => hidden[v]));
      if (!onOuter) m = underOuter(m);
    }
    else if (slot === 'pocket' && cover) {
      // It lies on the jacket's front where it was made, its foot in the welt, and moves with the jacket; a jacket
      // whose front isn't there (open, or another cut) has no pocket for it.
      // It keeps its shape, as made (a stiff fold: fitted point by point, the points of its edge would step up and
      // down), moved as the jacket's cloth at each end of its pocket moved from the body it was made on to this one,
      // so it stretches along the pocket as the pocket does; or, on an outer layer not sewn, as its own points fitted
      // to this body move on average.
      const rest = sewnRest(px, lib), Q = m.positions, n = Q.length / 3;
      let welt: Parameters<typeof weltSkin>[1] | undefined;
      // A jacket that marks its pocket (its opening's two ends, on its texture) has the square's foot set along the
      // opening: at points across it, the foot as made is moved onto the opening's edge where the jacket's cloth is
      // now (the edge runs straight on the texture from end to end), and the square between them moves as they do.
      const uvA = cover.pocket?.[0], uvB = cover.pocket?.[1];
      const ends = uvA && uvB ? [uvSpot(cover.outer, uvA), uvSpot(cover.outer, uvB)] : undefined;
      if (rest.length === Q.length && uvA && uvB && ends?.[0] && ends[1]) {
        let x0 = Infinity, x1 = -Infinity;
        for (let i = 0; i < n; i++) { x0 = Math.min(x0, rest[i * 3]); x1 = Math.max(x1, rest[i * 3]); }
        // (the square lies on the wearer's left: across it from x0, nearer the middle of the body, to x1)
        const along = (i: number) => (rest[i * 3] - x0) / (x1 - x0 || 1);
        // the foot as made round a point across it: the lowest of its points within 1/16 of its width
        const foot = (t: number) => {
          const at = [...Array(n).keys()].filter((i) => Math.abs(along(i) - t) < 1 / 16);
          const y0 = Math.min(...at.map((i) => rest[i * 3 + 1]));
          const low = at.filter((i) => rest[i * 3 + 1] < y0 + 0.01);
          return [0, 1, 2].map((a) => low.reduce((s_, i) => s_ + rest[i * 3 + a], 0) / low.length);
        };
        // (on the jacket as it is drawn, made finer: its surface, and the texture on it, shift a little)
        const J = cover.shown ?? cover.outer, O = J.positions, spot = (e: { v: number[]; w: number[] }) => [0, 1, 2].map((a) => e.v.reduce((s_, v, j) => s_ + O[v * 3 + a] * e.w[j], 0));
        // the foot's ends (its last 5% each side) are the opening's ends
        const tA = 0.025, tB = 0.975, K = 8, D: number[][] = [];
        for (let k = 0; k <= K; k++) {
          const t = k / K, f = (t - tA) / (tB - tA), e = uvSpot(J, [uvA[0] + (uvB[0] - uvA[0]) * f, uvA[1] + (uvB[1] - uvA[1]) * f]);
          if (!e) { D.length = 0; break; }
          const F = foot(Math.min(1 - 1 / 32, Math.max(1 / 32, t))), P = spot(e);
          D.push(P.map((x, a) => x - F[a]));
        }
        if (D.length) {
          // the moves at the points across, as a smooth curve (a parabola through them, least squares): the cloth along
          // the opening has small waves of its own, which would bend the square's straight top
          for (let a = 0; a < 3; a++) {
            const S = [0, 0, 0, 0, 0], T = [0, 0, 0];
            for (let k = 0; k <= K; k++) { const t = k / K; for (let e = 0; e < 5; e++) S[e] += t ** e; for (let e = 0; e < 3; e++) T[e] += D[k][a] * t ** e; }
            const M3 = [[S[0], S[1], S[2]], [S[1], S[2], S[3]], [S[2], S[3], S[4]]], det = (m: number[][]) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
            const d0 = det(M3);
            if (Math.abs(d0) < 1e-12) continue;
            const c = [0, 1, 2].map((j) => det(M3.map((row, r) => row.map((x, q) => (q === j ? T[r] : x)))) / d0);
            for (let k = 0; k <= K; k++) { const t = k / K; D[k][a] = c[0] + c[1] * t + c[2] * t * t; }
          }
          const d = (t: number, a: number) => { const u = Math.min(K, Math.max(0, t * K)), k = Math.min(K - 1, Math.floor(u)); return D[k][a] + (D[k + 1][a] - D[k][a]) * (u - k); };
          m = { ...m, positions: Float32Array.from(rest, (x, i) => x + d(along((i - (i % 3)) / 3), i % 3)) };
          // and it moves as the cloth at the opening's ends does (each end's skin, blended across it): skinned as the
          // cloth nearest each of its points, the pose would lift it off the welt
          if (cover.outer.skin) welt = { skin: cover.outer.skin, a: ends[0], b: ends[1], along };
        }
      }
      else if (rest.length === Q.length) {
        const own = [0, 0, 0], O = cover.outer.positions, R = cover.rest;
        let x0 = Infinity, x1 = -Infinity;
        for (let i = 0; i < Q.length; i++) own[i % 3] += (Q[i] - rest[i]) / n;
        for (let i = 0; i < n; i++) { x0 = Math.min(x0, rest[i * 3]); x1 = Math.max(x1, rest[i * 3]); }
        // the jacket's move round a point of the square as made: its front's cloth within 1.5 cm, on average (not its
        // turned-back lapel or collar, which lie over it and move on their own)
        const T = cover.turned, moved = (c: number[]): number[] | undefined => {
          if (!R || R.length !== O.length) return undefined;
          const d = [0, 0, 0];
          let k = 0;
          for (let v = 0; v < R.length / 3; v++)
            if (!(T && T.length === R.length / 3 && T[v]) && Math.hypot(R[v * 3] - c[0], R[v * 3 + 1] - c[1], R[v * 3 + 2] - c[2]) < 0.15) { for (let a = 0; a < 3; a++) d[a] += O[v * 3 + a] - R[v * 3 + a]; k++; }
          return k ? d.map((x) => x / k) : undefined;
        };
        const end = (lo: boolean) => {
          const c = [0, 0, 0];
          let k = 0;
          for (let i = 0; i < n; i++) if (lo ? rest[i * 3] < x0 + (x1 - x0) * 0.05 : rest[i * 3] > x1 - (x1 - x0) * 0.05) { for (let a = 0; a < 3; a++) c[a] += rest[i * 3 + a]; k++; }
          return c.map((x) => x / (k || 1));
        };
        const dA = moved(end(true)) ?? own, dB = moved(end(false)) ?? own;
        m = { ...m, positions: Float32Array.from(rest, (x, i) => { const t = (rest[i - (i % 3)] - x0) / (x1 - x0 || 1), a = i % 3; return x + dA[a] + (dB[a] - dA[a]) * t; }) };
      }
      // (over the jacket as it is drawn: made finer, its surface moves a little)
      if (!inPocket(m, cover.shown ?? cover.outer)) continue;
      if (welt) m = { ...m, skin: weltSkin(m.positions.length / 3, welt) };
      else if (m.skin && cover.outer.skin) m = { ...m, skin: oneSkin(followLayer(m, m.skin, { positions: cover.outer.positions, skin: cover.outer.skin })) };
    }
    else {
      // A belt goes round the bottom's waistband and moves with it; a bag worn on the body goes over everything and
      // moves with the trunk.
      const P = m.positions, near = new Int32Array(P.length / 3), grid = frame().grid;
      const skinOff = (i: number) => grid.nearest([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], 1)[0]?.d ?? 0;
      const bag = slot === 'bag' ? { ...bagPieces(m, skinOff), rest: sewnRest(px, lib) } : undefined;
      // Its straps are pulled taut, so a strap crosses a hollow (between the breasts) instead of dipping into it; the
      // skin and clothes then lift it.
      if (bag && bag.rest.length === P.length) {
        const N = frame().normals;
        tautStraps(P, bag.rest, bag.at, bag.piece, (i) => { const v = grid.nearest([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], 1)[0]?.v ?? 0; return [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]]; });
      }
      const firstStiff = bag && keepShape(m, bag.rest, bag.at, skinOff);
      for (let i = 0; i < near.length; i++) near[i] = grid.nearest([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], 1)[0]?.v ?? -1;
      const cloth = [...dressed, ...gparts.filter((g) => g.top || g.bottom).map((g) => g.mesh.positions), ...(slot === 'bag' && cover ? [cover.outer.positions] : [])];
      // A bag's straps lie on the trunk's skin too, where nothing covers it.
      if (slot === 'bag') cloth.push(trunkSkin ??= Float32Array.from([...Array(coords.length / 3).keys()].filter((v) => TRUNK.includes(regions[v])).flatMap((v) => [coords[v * 3], coords[v * 3 + 1], coords[v * 3 + 2]])));
      // A belt over a dress goes round the dress at the natural waist, where a dress is belted, not low on the hips in
      // the waistband of whatever is worn under it.
      const onDress = slot === 'belt' && dressMesh;
      const bottom = onDress ? undefined : underMesh ?? gparts.filter((g) => g.bottom).map(gpartMesh)[0];
      if (onDress && dressMesh) {
        toWaist(P, coords, regions);
        // The belt draws the dress in to it: the cloth round it (and fading out above and below) no further out than
        // the belt's inside, never in onto the skin.
        if (cinch(dressMesh.positions, P, coords, regions) && hd && dressAt >= 0) {
          const at = outfitMeshes.indexOf(parts[dressAt][0]);
          parts[dressAt] = [subdivide(dressMesh), parts[dressAt][1]];
          if (at >= 0) outfitMeshes[at] = parts[dressAt][0];
        }
      }
      // A belt over a bottom sits in its waistband, under a top worn out over it; otherwise it goes over the cloth.
      if (slot === 'belt' && bottom) {
        // Its loops moved out over the belt: a smoothed copy of the bottom, made before, is made again from them.
        if (intoWaistband(P, bottom.positions, cloth.filter((c) => c !== bottom.positions && c !== under), bottom === underMesh ? bottomLoops : undefined) && hd && bottom === underMesh && bottomAt >= 0) {
          const at = outfitMeshes.indexOf(parts[bottomAt][0]);
          parts[bottomAt] = [subdivide(bottom), parts[bottomAt][1]];
          if (at >= 0) outfitMeshes[at] = parts[bottomAt][0];
        }
      }
      // A bag's straps go over loose cloth too, standing well off the body, each across its width as one.
      else if (cloth.length) {
        if (onDress) for (let i = 0; i < near.length; i++) near[i] = grid.nearest([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], 1)[0]?.v ?? -1;
        overInner(P, near, cloth, frame(), 0.06, ...(slot === 'bag' ? [1.5, 1.5, 0.45] : onDress ? [0.6] : []));
      }
      // Over the clothes each point moved out on its own; the bag's own pieces then move out as one again (its straps
      // stay over the clothes).
      const stiff = bag && cloth.length ? keepShape(m, bag.rest, bag.at, skinOff, false) : firstStiff;
      if (slot === 'belt' && m.skin && bottom?.skin) m = { ...m, skin: followLayer(m, m.skin, { positions: bottom.positions, skin: bottom.skin }) };
      else if (onDress && m.skin && dressMesh?.skin) m = { ...m, skin: followLayer(m, m.skin, { positions: dressMesh.positions, skin: dressMesh.skin }) };
      else if (slot === 'bag') {
        // The bag moves with the trunk as one; its straps bend with the body under them, easing into the bag's move
        // where they join it.
        const own = m.skin, held = rigidOn(m, (v) => regions[v] === REGION.torso);
        m = own && stiff && held.skin ? { ...m, skin: followLayer(m, own, { positions: m.positions, skin: held.skin }, 0.3, stiff) } : held;
        // Straps over clothes move with the clothes under them, as a belt does with its bottom, so a loose shirt
        // doesn't swing out over them.
        const worn = outfitMeshes.filter((o) => o.skin);
        if (stiff && m.skin && worn.length) {
          const Q = concat(worn.map((o) => o.positions)), j = new Uint16Array(Q.length / 3 * 4), w = new Float32Array(Q.length / 3 * 4);
          let at = 0;
          for (const o of worn) { j.set(o.skin!.j, at * 4); w.set(o.skin!.w, at * 4); at += o.positions.length / 3; }
          m = { ...m, skin: followLayer(m, m.skin, { positions: Q, skin: { j, w } }, 0.4, stiff.map((x) => 1 - x)) };
        }
      }
      if (slot === 'belt') m = underOuter(m);
    }
    // (a tie, a pocket square or a necklace is made fine enough as it is)
    parts.push([hd && slot !== 'neck' && slot !== 'pocket' && slot !== 'necklace' ? subdivide(m) : m, { ...toMaterial(item.material!), name: slot === 'glasses' ? 'Glasses' : slot === 'ears' ? 'Earrings' : slot === 'wrist' ? 'Wristwear' : slot === 'belt' ? 'Belt' : slot === 'neck' ? 'Tie' : slot === 'pocket' ? 'Pocket square' : slot === 'necklace' ? 'Necklace' : 'Bag' }]);
  }
  let hatMesh = pHat ? proxyMesh(pHat, coords, bskin, faceD) : undefined;
  // A pack's hat is rigid on the head.
  if (hatMesh && hat?.file?.startsWith('packs/')) hatMesh = rigidOn(hatMesh, skull);
  // Lowest point of anything covering the crown: hair above it is trimmed.
  let brim = Infinity;
  const covers = [hatMesh, ...gparts.filter((g) => g.headwear).map((g) => g.mesh)].filter((m): m is PolyMesh => !!m);
  for (const m of covers) for (let i = 1; i < m.positions.length; i += 3) brim = Math.min(brim, m.positions[i]);
  if (pHair && hair && !gparts.some((g) => g.hidesHair)) {
    const mat = toMaterial(hair.material!);
    let m = proxyMesh(pHair, coords, bskin, faceD);
    if (brim < Infinity) {
      const P = m.positions;
      m = tuckUnder(compact(m, (_, c) => c.some((v) => P[v * 3 + 1] < brim + 0.12 / DM)), covers, brim, hatMesh);
    }
    // Long hair lies over a sewn jacket or top rather than through it.
    const cloth = [sewnOuterMesh, sewnTopMesh].filter((c): c is PolyMesh => !!c).map((c) => c.positions);
    if (cloth.length) hairOverCloth(m, cloth, coords, bodyNormals, fv, new VertexGrid(coords, (v) => regions[v] !== 255), 0.006 / DM);
    // A chosen colour dyes the hair's grey copy (keeping its strands); white keeps the hair as made.
    const dyed = hair.material?.dye && p.hairTint.toLowerCase() !== '#ffffff';
    parts.push([m, { ...mat, name: 'Hair', ...(dyed ? { map: hair.material!.dye, color: p.hairTint } : { color: tint(mat.color, p.hairTint) }), doubleSided: true }]);
  }
  for (const [hm, mat] of looks.hair) {
    let m = hm;
    if (brim < Infinity) {
      const P = m.positions;
      m = tuckUnder(compact(m, (_, c) => c.some((v) => P[v * 3 + 1] < brim + 0.12 / DM)), covers, brim, hatMesh);
    }
    if (m.faceSizes.length) parts.push([skinTo(m, skull), mat]);
  }
  for (const [m, mat] of looks.beard) parts.push([skinTo(m, face), mat]);
  for (const [m, mat] of looks.jewelry) parts.push([skinTo(m, face), mat]);
  if (hatMesh && hat) parts.push([hatMesh, { ...toMaterial(hat.material!), name: 'Hat' }]);

  // --- To metres, feet on the ground ---
  let minY = Infinity, maxBodyY = -Infinity;
  for (const m of [body, ...groundParts]) for (let i = 1; i < m.positions.length; i += 3) minY = Math.min(minY, m.positions[i]);
  for (let i = 1; i < body.positions.length; i += 3) maxBodyY = Math.max(maxBodyY, body.positions[i]);
  if (packedHead) maxBodyY = Math.max(maxBodyY, packedHead.crown);
  // A floor-length outfit (a gown's train, a robe's hem) that reaches below the feet lies on the floor instead.
  for (const outfitMesh of outfitMeshes) for (let i = 1; i < outfitMesh.positions.length; i += 3) outfitMesh.positions[i] = Math.max(outfitMesh.positions[i], minY + 0.002);
  const xf = (src: Float32Array) => {
    const out = new Float32Array(src.length);
    for (let i = 0; i < src.length; i += 3) {
      out[i] = src[i] * DM;
      out[i + 1] = (src[i + 1] - minY) * DM;
      out[i + 2] = src[i + 2] * DM;
    }
    return out;
  };
  // Parts that track a base-mesh vertex (beards, procedural hair, garments) inherit its face offsets.
  const withMorphs = (m: PolyMesh): Float32Array[] | undefined => {
    if (m.morphs || !faceD || !m.ref) return m.morphs;
    const ref = m.ref;
    return faceD.map((d) => {
      const out = new Float32Array(ref.length * 3);
      for (let i = 0; i < ref.length; i++) {
        if (ref[i] >= 0) out.set(d.subarray(ref[i] * 3, ref[i] * 3 + 3), i * 3);
        else if (m.between && m.between[i * 3] >= 0) {
          const a = m.between[i * 3], b = m.between[i * 3 + 1], t = m.between[i * 3 + 2];
          for (let k = 0; k < 3; k++) out[i * 3 + k] = d[a * 3 + k] + (d[b * 3 + k] - d[a * 3 + k]) * t;
        }
      }
      return out;
    });
  };
  const out = parts.map(([m, mat]): [PolyMesh, Material] => [{ ...m, positions: xf(m.positions), morphs: withMorphs(m)?.map((d) => d.map((x) => x * DM)) }, mat]);

  // --- Rig: bones placed on the morphed joints; optional T-pose re-posing ---
  let rig: Rig | undefined;
  let weapon: Character['weapon'];
  if (rigged) {
    stage('Rigging');
    const joint = (name: string): Vec3 => {
      const idx = lib.base.meta.joints[name];
      const s: Vec3 = [0, 0, 0];
      for (const v of idx) for (let d = 0; d < 3; d++) s[d] += coords[v * 3 + d];
      return [(s[0] / idx.length) * DM, (s[1] / idx.length - minY) * DM, (s[2] / idx.length) * DM];
    };
    let bones = placeBones(defs, joint);
    const handIdx = bones.findIndex((b) => b.name === (p.rig === 'full' ? 'wrist.R' : 'RightHand'));
    let hand: HandJoints = {
      wrist: joint('wrist.R____head'), index: joint('finger2-1.R____head'), middle: joint('finger3-1.R____head'),
      pinky: joint('finger5-1.R____head'), thumbTip: joint('finger1-3.R____tail'),
    };
    if (p.restPose === 'T') {
      const posed = applyTPose(bones, out.map(([m]) => m));
      bones = posed.bones;
      hand = Object.fromEntries(Object.entries(hand).map(([k, v]) => [k, posed.move(handIdx, v)])) as unknown as HandJoints;
    }
    const sizeK = ((maxBodyY - minY) * DM) / 1.8;
    bones.push(socketBone(hand, handIdx, sizeK));
    // A prop on its own joint (the camera): a root joint at its pivot. Its parts follow it rigidly; a part with
    // weights (the strap) shares each vertex between it and the body.
    if (propParts.length) {
      const pv = propParts[0].prop.pivot, head: Vec3 = [pv[0] * DM, (pv[1] - minY) * DM, pv[2] * DM], index = bones.length;
      bones.push({ name: propParts[0].prop.bone, parent: -1, head, tail: [head[0], head[1] + 0.1 * sizeK, head[2]], rot: [1, 0, 0, 0, 1, 0, 0, 0, 1] });
      for (const { index: at, prop } of propParts) {
        const m = out[at][0], n = m.positions.length / 3, j = new Uint16Array(n * 4), w = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) {
          const k = prop.weight ? Math.min(1, Math.max(0, prop.weight[i])) : 1;
          const acc = new Map<number, number>();
          if (k < 1 && m.skin) for (let q = 0; q < 4; q++) if (m.skin.w[i * 4 + q]) acc.set(m.skin.j[i * 4 + q], (acc.get(m.skin.j[i * 4 + q]) ?? 0) + m.skin.w[i * 4 + q] * (1 - k));
          if (k > 0) acc.set(index, k);
          blendInfluences(acc, j, w, i * 4);
        }
        out[at] = [{ ...m, skin: { j, w } }, out[at][1]];
      }
    }
    rig = { type: p.rig, restPose: p.restPose, bones };
    // Carried items and the held weapon (see props/equip). Its code (with the animations a weapon is fitted to) loads
    // only for characters that carry something.
    if ((p.weapon && p.weapon !== 'none') || (p.carry && p.carry !== 'none') || p.accessories.some((a) => a.includes('/') && packHandBag(a))) {
      const { attachProps } = await import('./props/equip');
      const props = attachProps(rig, p, lib, out, sizeK);
      out.push(...props.parts);
      weapon = props.weapon;
    }
  }

  if(rig)rig.weapon=p.weapon;
  stage('Assembling mesh');
  const faceInfo = faceD || (packedHead && p.faceShapes) ? { names: shapeNames, defaults: exprWeights } : undefined;
  const asm = new MeshAssembler(faceInfo);
  for (const [m, mat] of out) asm.add(m, mat);
  const mesh = asm.build();
  const legs = rig && mesh.hang ? legRadii(coords, regions, bodyJoint) : undefined;
  return { params: p, mesh, rig, weapon, ...(style ? { headSource: style.pack } : {}), height: (maxBodyY - minY) * DM, face: faceInfo, ...(legs ? { legs, ...(drape ? { drape } : {}) } : {}) };
}

/** Material names of sewn pieces, by slot. */
const SLOT_NAMES = { top: 'Top', bottom: 'Bottom', outer: 'Outer', dress: 'Dress' } as const;

/** Points of several meshes (decimetres) end to end. */
function concat(list: Float32Array[]): Float32Array {
  const out = new Float32Array(list.reduce((n, a) => n + a.length, 0));
  let at = 0;
  for (const a of list) { out.set(a, at); at += a.length; }
  return out;
}

/** Skinned meshes as one, for looking up the skin near a point (faces left out), or undefined for none. */
function concatMesh(list: PolyMesh[]): PolyMesh | undefined {
  if (!list.length || list.some((m) => !m.skin)) return undefined;
  const none = new Uint8Array(0), idx = new Uint32Array(0);
  return {
    positions: concat(list.map((m) => m.positions)), faceSizes: none, faceVerts: idx, faceUVs: idx, uvs: new Float32Array(0),
    skin: { j: Uint16Array.from(list.flatMap((m) => [...m.skin!.j])), w: concat(list.map((m) => m.skin!.w)) },
  };
}

/**
 * A skirt mix (see outfitSkirtMix) limited to the points a sewn piece marks as skirt (its `skirt` array, 0 to 255 per
 * point): the rest keeps its own skin.
 */
function skirtWhere(mix: NonNullable<ReturnType<typeof outfitSkirt>>, skirt?: Uint8Array): NonNullable<ReturnType<typeof outfitSkirt>> {
  if (!skirt || skirt.length !== mix[0].amount.length) return mix;
  return mix.map((e, k) => ({ at: e.at, amount: e.amount.map((a, i) => (k ? a * (skirt[i] / 255) : 1 - (1 - a) * (skirt[i] / 255))) }));
}

/** Texture files referenced by a mesh. */
/**
 * One foot's shoes as points over their faces, a few millimetres apart (their vertices alone leave gaps on a plain
 * shaft), with their height range and the centre of the collar (the top 3 cm), round which the upper is measured.
 */
function shoeSamples(shoes: PolyMesh[], side: number) {
  const pts: Vec3[] = [];
  for (const m of shoes) {
    const X = m.positions, at = (v: number): Vec3 => [X[v * 3], X[v * 3 + 1], X[v * 3 + 2]];
    for (let f = 0, c = 0; f < m.faceSizes.length; c += m.faceSizes[f], f++) {
      const a = at(m.faceVerts[c]);
      if (Math.sign(a[0]) !== side) continue;
      for (let k = 1; k < m.faceSizes[f] - 1; k++) {
        const b = at(m.faceVerts[c + k]), d = at(m.faceVerts[c + k + 1]);
        const n = Math.min(12, Math.ceil(Math.max(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2])) / 0.05));
        for (let i = 0; i <= n; i++) for (let j = 0; i + j <= n; j++) {
          const u = i / Math.max(1, n), w = j / Math.max(1, n);
          pts.push([a[0] + (b[0] - a[0]) * u + (d[0] - a[0]) * w, a[1] + (b[1] - a[1]) * u + (d[1] - a[1]) * w, a[2] + (b[2] - a[2]) * u + (d[2] - a[2]) * w]);
        }
      }
    }
  }
  if (pts.length < 8) return undefined;
  let lo = Infinity, hi = -Infinity;
  for (const q of pts) { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); }
  let cx = 0, cz = 0, n = 0;
  for (const q of pts) if (q[1] > hi - 0.3) { cx += q[0]; cz += q[2]; n++; }
  return { pts, lo, hi, cx: cx / n, cz: cz / n };
}

/**
 * A sewn trouser hem rides up onto a shoe that would otherwise flare it out (laces, a raised tongue), as jeans sit on
 * a sneaker: higher at the front than the back. In each direction round the leg the hem rises to the lowest height
 * above which the upper stays within 1.5 cm of the leg's tube; elsewhere it drapes over the shoe's collar as before.
 * The lift fades out up the leg over at least 12 cm, so the hem's lip and facing rise together. A shoe that reaches
 * far above the hem all round (a boot) is left to the push over it.
 */
function rideShoes(P: Float32Array, shoes: PolyMesh[]) {
  const A = 36, H = 0.1, allow = 0.15, most = 0.35;
  for (const side of [-1, 1]) {
    const s = shoeSamples(shoes, side);
    if (!s) continue;
    const { pts, lo, hi, cx, cz } = s;
    const bin = (x: number, z: number) => ((Math.round((Math.atan2(z - cz, x - cx) / (2 * Math.PI)) * A) % A) + A) % A;
    // The hem's bottom by direction.
    const yb = new Float32Array(A).fill(Infinity);
    for (let i = 0; i < P.length; i += 3) {
      if (Math.sign(P[i]) !== side || P[i + 1] > hi + 1.5) continue;
      const r = Math.hypot(P[i] - cx, P[i + 2] - cz);
      if (r > 2 || r < 1e-6) continue;
      const b = bin(P[i], P[i + 2]);
      yb[b] = Math.min(yb[b], P[i + 1]);
    }
    if (!yb.every(Number.isFinite)) continue;
    // The leg's tube: its median radius 2 to 10 cm above the hem, by direction, smoothed round the leg.
    const rr: number[][] = Array.from({ length: A }, () => []);
    for (let i = 0; i < P.length; i += 3) {
      if (Math.sign(P[i]) !== side) continue;
      const b = bin(P[i], P[i + 2]), r = Math.hypot(P[i] - cx, P[i + 2] - cz), h = P[i + 1] - yb[b];
      if (r < 2 && h > 0.2 && h < 1) rr[b].push(r);
    }
    const med = rr.map((l) => (l.length ? l.sort((a, b) => a - b)[l.length >> 1] : NaN));
    if (med.some(Number.isNaN)) continue;
    const tube = med.map((_, b) => { let t = 0; for (let d = -2; d <= 2; d++) t += med[(b + d + A) % A]; return t / 5; });
    // The upper's radius by height and direction.
    const rows = Math.ceil((hi - lo) / H) + 1, R = new Float32Array(rows * A);
    for (const q of pts) {
      const k = Math.floor((q[1] - lo) / H) * A + bin(q[0], q[2]);
      R[k] = Math.max(R[k], Math.hypot(q[0] - cx, q[2] - cz));
    }
    const want = new Float32Array(A);
    for (let b = 0; b < A; b++) {
      let need = -Infinity;
      for (let row = Math.max(0, Math.floor((yb[b] - lo) / H)); row < rows; row++) {
        let m = 0;
        for (let d = -1; d <= 1; d++) m = Math.max(m, R[row * A + ((b + d + A) % A)]);
        if (m > tube[b] + allow) need = lo + (row + 1) * H;
      }
      want[b] = Math.max(0, need - yb[b]);
    }
    if ([...want].sort((a, b) => a - b)[A >> 1] > most) continue;
    const ring = new Float32Array(A), lift = new Float32Array(A);
    for (let b = 0; b < A; b++) {
      let m = 0;
      for (let d = -1; d <= 1; d++) m = Math.max(m, Math.min(most, want[(b + d + A) % A]));
      ring[b] = m;
    }
    for (let b = 0; b < A; b++) {
      let t = 0, w = 0;
      for (let d = -3; d <= 3; d++) { const k = Math.exp(-(d * d) / 4.5); t += k * ring[(b + d + A) % A]; w += k; }
      lift[b] = t / w;
    }
    if (!lift.some((l) => l > 0.005)) continue;
    for (let i = 0; i < P.length; i += 3) {
      if (Math.sign(P[i]) !== side) continue;
      const r = Math.hypot(P[i] - cx, P[i + 2] - cz);
      if (r > 2 || r < 1e-6) continue;
      const fa = ((Math.atan2(P[i + 2] - cz, P[i] - cx) / (2 * Math.PI)) * A + A) % A;
      const b0 = Math.floor(fa) % A, b1 = (b0 + 1) % A, ta = fa - Math.floor(fa);
      const l = lift[b0] * (1 - ta) + lift[b1] * ta, y0 = yb[b0] * (1 - ta) + yb[b1] * ta, F = Math.max(1.2, 3 * l);
      const t = (P[i + 1] - y0) / F;
      if (l > 0 && t < 1) P[i + 1] += l * (1 - Math.max(0, t));
    }
  }
}

/**
 * Pushes cloth points (decimetres) that fall inside the shoes out over them. Each foot's upper is read as a radius
 * round its collar's centre, by height and direction; cloth within it moves out to it, 8 mm clear (the shoe follows the
 * foot and the hem the shin, so the gap closes as the ankle bends). Only small moves are made: cloth far inside a shoe
 * (leggings tucked in) is left to the tuck rule.
 */
function overShoes(P: Float32Array, shoes: PolyMesh[], sewn = false) {
  const A = 36, H = 0.1, gap = 0.08, most = sewn ? 0.15 : 0.4, ease = sewn ? 16 : 6;
  for (const side of [-1, 1]) {
    const s = shoeSamples(shoes, side);
    if (!s) continue;
    const { pts, lo, hi, cx, cz } = s;
    const rows = Math.ceil((hi - lo) / H) + 1, R = new Float32Array(rows * A);
    const bin = (x: number, z: number) => ((Math.round((Math.atan2(z - cz, x - cx) / (2 * Math.PI)) * A) % A) + A) % A;
    for (const q of pts) {
      const k = Math.floor((q[1] - lo) / H) * A + bin(q[0], q[2]);
      R[k] = Math.max(R[k], Math.hypot(q[0] - cx, q[2] - cz));
    }
    // How far the cloth must move out, as a table by height and direction round the leg. The table is smoothed so a
    // hem moves as one ring: its lip and facing move together, the edge below a push goes at least as far, and the
    // leg above eases back in over a few centimetres.
    const top = rows + ease, D = new Float32Array(top * A);
    // A sewn hem is measured by its outside: the facing behind it moves with it, so only the outside need clear the
    // shoe. Other cloth is measured point by point.
    const O = new Float32Array(rows * A);
    if (sewn) for (let i = 0; i < P.length; i += 3) {
      if (Math.sign(P[i]) !== side || P[i + 1] < lo || P[i + 1] > hi) continue;
      const r = Math.hypot(P[i] - cx, P[i + 2] - cz);
      if (r > 2) continue;
      const k = Math.floor((P[i + 1] - lo) / H) * A + bin(P[i], P[i + 2]);
      O[k] = Math.max(O[k], r);
    }
    for (let i = 0; i < P.length; i += 3) {
      const [x, y, z] = [P[i], P[i + 1], P[i + 2]];
      if (Math.sign(x) !== side || y < lo || y > hi) continue;
      const r = Math.hypot(x - cx, z - cz);
      if (r > 2 || r < 1e-6) continue;
      const row = Math.floor((y - lo) / H), b = bin(x, z);
      let need = 0;
      for (let d = -1; d <= 1; d++) need = Math.max(need, R[row * A + ((b + d + A) % A)]);
      const push = need + gap - (sewn ? O[row * A + b] : r);
      if (push > 0 && push <= most) D[row * A + b] = Math.max(D[row * A + b], push);
    }
    const ring = new Float32Array(A);
    for (let row = 0; row < top; row++) {
      for (let b = 0; b < A; b++) {
        let m = 0;
        for (let d = -2; d <= 2; d++) m = Math.max(m, D[row * A + ((b + d + A) % A)]);
        ring[b] = m;
      }
      for (let b = 0; b < A; b++) {
        let s = 0, w = 0;
        for (let d = -3; d <= 3; d++) { const k = Math.exp(-(d * d) / 4.5); s += k * ring[(b + d + A) % A]; w += k; }
        D[row * A + b] = s / w;
      }
    }
    if (sewn) {
      // A sewn trouser leg widens evenly over the shoe from well up the shin, as a straight leg falls, not in a bell.
      const step = new Float32Array(A);
      for (let b = 0; b < A; b++) { let m = 0; for (let row = 0; row < top; row++) m = Math.max(m, D[row * A + b]); step[b] = m / ease; }
      for (let row = 1; row < top; row++) for (let b = 0; b < A; b++) D[row * A + b] = Math.max(D[row * A + b], D[(row - 1) * A + b] - step[b]);
    } else for (let row = 1; row < top; row++) for (let b = 0; b < A; b++) D[row * A + b] = Math.max(D[row * A + b], D[(row - 1) * A + b] * 0.72);
    for (let row = top - 2; row >= 0; row--) for (let b = 0; b < A; b++) D[row * A + b] = Math.max(D[row * A + b], D[(row + 1) * A + b]);
    for (let i = 0; i < P.length; i += 3) {
      if (Math.sign(P[i]) !== side || P[i + 1] < lo) continue;
      const fy = (P[i + 1] - lo) / H - 0.5;
      if (fy >= top - 1) continue;
      const r = Math.hypot(P[i] - cx, P[i + 2] - cz);
      if (r > 2 || r < 1e-6) continue;
      const fa = ((Math.atan2(P[i + 2] - cz, P[i] - cx) / (2 * Math.PI)) * A + A) % A;
      const r0 = Math.max(0, Math.floor(fy)), ty = Math.min(1, Math.max(0, fy - r0)), b0 = Math.floor(fa) % A, b1 = (b0 + 1) % A, ta = fa - Math.floor(fa);
      const at = (row: number, b: number) => D[Math.min(top - 1, row) * A + b];
      const d = (at(r0, b0) * (1 - ta) + at(r0, b1) * ta) * (1 - ty) + (at(r0 + 1, b0) * (1 - ta) + at(r0 + 1, b1) * ta) * ty;
      if (d <= 0) continue;
      P[i] = cx + ((P[i] - cx) * (r + d)) / r;
      P[i + 2] = cz + ((P[i + 2] - cz) * (r + d)) / r;
    }
  }
}

/**
 * Sets a top (points in decimetres) outside the bottom worn under it (`B`). Both are read as radii round the bottom's
 * centre, by height and direction; where the top is not 6 mm outside the bottom's outermost cloth, it moves out. The
 * table is smoothed so a hem moves as one ring, its facing with it: the cloth below a push goes at least as far, and
 * the top eases back in over 6 cm above the bottom's waist.
 */
function overBottom(P: Float32Array, B: Float32Array) {
  const A = 48, H = 0.1, gap = 0.06, most = 0.4, ease = 6;
  let lo = Infinity, hi = -Infinity;
  for (let i = 1; i < P.length; i += 3) lo = Math.min(lo, P[i]);
  for (let i = 1; i < B.length; i += 3) if (B[i] >= lo) hi = Math.max(hi, B[i]);
  if (!(hi > lo)) return;
  const rows = Math.ceil((hi - lo) / H) + 1, top = rows + ease;
  // The bottom's centre in each row; rows above it use its waist's.
  const cx = new Float64Array(top), cz = new Float64Array(top), n = new Float64Array(top);
  for (let i = 0; i < B.length; i += 3) {
    if (B[i + 1] < lo || B[i + 1] > hi) continue;
    const row = Math.floor((B[i + 1] - lo) / H);
    cx[row] += B[i]; cz[row] += B[i + 2]; n[row]++;
  }
  // A row the bottom doesn't go all the way round (a waistband higher at the back than the front, the gap between the
  // legs) has its centre off to one side: it takes the centre of the nearest row that does, above the legs.
  for (let row = 0; row < top; row++) if (n[row]) { cx[row] /= n[row]; cz[row] /= n[row]; }
  const round = new Uint8Array(top);
  {
    const seen = new Uint8Array(top * A);
    for (let i = 0; i < B.length; i += 3) {
      if (B[i + 1] < lo || B[i + 1] > hi) continue;
      const row = Math.floor((B[i + 1] - lo) / H);
      seen[row * A + ((((Math.round((Math.atan2(B[i + 2] - cz[row], B[i] - cx[row]) / (2 * Math.PI)) * A)) % A) + A) % A)] = 1;
    }
    for (let row = 0; row < top; row++) { let c = 0; for (let b = 0; b < A; b++) c += seen[row * A + b]; round[row] = c >= A * 0.75 ? 1 : 0; }
    if (!round.some((c) => c)) for (let row = 0; row < top; row++) round[row] = n[row] ? 1 : 0;
  }
  let last = -1;
  for (let row = 0; row < top; row++) {
    if (n[row] && round[row]) last = row;
    else if (last >= 0) { cx[row] = cx[last]; cz[row] = cz[last]; }
  }
  const first = round.findIndex((c) => c > 0);
  if (first < 0) return;
  for (let row = 0; row < first; row++) { cx[row] = cx[first]; cz[row] = cz[first]; }
  const rowOf = (y: number) => Math.min(top - 1, Math.max(0, Math.floor((y - lo) / H)));
  const bin = (x: number, z: number, row: number) => ((Math.round((Math.atan2(z - cz[row], x - cx[row]) / (2 * Math.PI)) * A) % A) + A) % A;
  const R = new Float32Array(rows * A), O = new Float32Array(rows * A);
  // Each bottom point counts in the rows next to its own as well: the bottom's points are further apart than a row.
  for (let i = 0; i < B.length; i += 3) {
    if (B[i + 1] < lo || B[i + 1] > hi) continue;
    const own = rowOf(B[i + 1]);
    for (let row = Math.max(0, own - 1); row <= Math.min(rows - 1, own + 1); row++) {
      const k = row * A + bin(B[i], B[i + 2], row);
      R[k] = Math.max(R[k], Math.hypot(B[i] - cx[row], B[i + 2] - cz[row]));
    }
  }
  // The row's widest bottom: top points well outside it are the sleeves, not the body of the top.
  const wide = new Float32Array(rows);
  for (let row = 0; row < rows; row++) for (let b = 0; b < A; b++) wide[row] = Math.max(wide[row], R[row * A + b]);
  const inBody = (x: number, y: number, z: number) => {
    const row = rowOf(y);
    return row < rows && wide[row] > 0 && Math.hypot(x - cx[row], z - cz[row]) < wide[row] + 0.5;
  };
  // The top's outermost cloth, its points counted in the rows next to theirs too (as the bottom's).
  for (let i = 0; i < P.length; i += 3) {
    if (P[i + 1] > hi || !inBody(P[i], P[i + 1], P[i + 2])) continue;
    const own = rowOf(P[i + 1]);
    for (let row = Math.max(0, own - 1); row <= Math.min(rows - 1, own + 1); row++) {
      const k = row * A + bin(P[i], P[i + 2], row);
      O[k] = Math.max(O[k], Math.hypot(P[i] - cx[row], P[i + 2] - cz[row]));
    }
  }
  const D = new Float32Array(top * A);
  for (let row = 0; row < rows; row++) for (let b = 0; b < A; b++) {
    const k = row * A + b;
    if (!O[k]) continue;
    let need = 0;
    for (let d = -1; d <= 1; d++) need = Math.max(need, R[row * A + ((b + d + A) % A)]);
    const push = need + gap - O[k];
    if (push > 0) D[k] = Math.min(most, push);
  }
  const ring = new Float32Array(A);
  for (let row = 0; row < rows; row++) {
    for (let b = 0; b < A; b++) {
      let m = 0;
      for (let d = -2; d <= 2; d++) m = Math.max(m, D[row * A + ((b + d + A) % A)]);
      ring[b] = m;
    }
    for (let b = 0; b < A; b++) {
      let s = 0, w = 0;
      for (let d = -3; d <= 3; d++) { const k = Math.exp(-(d * d) / 4.5); s += k * ring[(b + d + A) % A]; w += k; }
      D[row * A + b] = s / w;
    }
  }
  // Rows the top has no points in (a coarse top's faces span several) carry the push from below, up to the bottom's top.
  for (let row = 1; row < rows; row++) for (let b = 0; b < A; b++) if (!O[row * A + b]) D[row * A + b] = Math.max(D[row * A + b], D[(row - 1) * A + b]);
  // Down to the hem: at least as far as above. Up past the waist: easing back in.
  for (let row = top - 2; row >= 0; row--) for (let b = 0; b < A; b++) D[row * A + b] = Math.max(D[row * A + b], D[(row + 1) * A + b]);
  const step = new Float32Array(A);
  for (let b = 0; b < A; b++) step[b] = D[(rows - 1) * A + b] / ease;
  for (let row = rows; row < top; row++) for (let b = 0; b < A; b++) D[row * A + b] = Math.max(0, D[(row - 1) * A + b] - step[b]);
  for (let i = 0; i < P.length; i += 3) {
    const fy = (P[i + 1] - lo) / H - 0.5;
    if (fy >= top - 1) continue;
    const r0 = Math.max(0, Math.floor(fy)), ty = Math.min(1, Math.max(0, fy - r0)), row = rowOf(P[i + 1]);
    const r = Math.hypot(P[i] - cx[row], P[i + 2] - cz[row]);
    if (r < 1e-6 || !inBody(P[i], Math.min(P[i + 1], hi), P[i + 2])) continue;
    const fa = ((Math.atan2(P[i + 2] - cz[row], P[i] - cx[row]) / (2 * Math.PI)) * A + A) % A;
    const b0 = Math.floor(fa) % A, b1 = (b0 + 1) % A, ta = fa - Math.floor(fa);
    const at = (rr: number, b: number) => D[Math.min(top - 1, rr) * A + b];
    const d = (at(r0, b0) * (1 - ta) + at(r0, b1) * ta) * (1 - ty) + (at(r0 + 1, b0) * (1 - ta) + at(r0 + 1, b1) * ta) * ty;
    if (d <= 0) continue;
    P[i] = cx[row] + ((P[i] - cx[row]) * (r + d)) / r;
    P[i + 2] = cz[row] + ((P[i + 2] - cz[row]) * (r + d)) / r;
  }
}

/**
 * Each point's neighbours along the mesh's edges, as flat lists: point i's are nb[deg[i]] up to nb[deg[i + 1]]. An edge
 * shared by two faces counts twice on both sides, which keeps an average over them even.
 */
function neighbours(m: PolyMesh): { deg: Uint32Array; nb: Uint32Array } {
  const n = m.positions.length / 3, deg = new Uint32Array(n + 1);
  const edge = (f: (a: number, b: number) => void) => {
    for (let fi = 0, c = 0; fi < m.faceSizes.length; c += m.faceSizes[fi], fi++)
      for (let k = 0; k < m.faceSizes[fi]; k++) f(m.faceVerts[c + k], m.faceVerts[c + ((k + 1) % m.faceSizes[fi])]);
  };
  edge((a, b) => { deg[a + 1]++; deg[b + 1]++; });
  for (let i = 0; i < n; i++) deg[i + 1] += deg[i];
  const nb = new Uint32Array(deg[n]), fill = deg.slice(0, n);
  edge((a, b) => { nb[fill[a]++] = b; nb[fill[b]++] = a; });
  return { deg, nb };
}

/**
 * A bag worn on the body: which of its points are on its pieces standing off the body (the bag itself, a pocket, a grab
 * handle; most of their points over `far`, decimetres, from the skin), not on pieces lying on it (straps).
 */
function bagPieces(m: PolyMesh, off: (i: number) => number, far = 0.3): { at: Uint8Array; piece: Int32Array } {
  const n = m.positions.length / 3, par = Int32Array.from({ length: n }, (_, i) => i), out = new Uint8Array(n);
  const find = (x: number): number => (par[x] === x ? x : (par[x] = find(par[x])));
  for (let f = 0, c = 0; f < m.faceSizes.length; c += m.faceSizes[f], f++)
    for (let k = 1; k < m.faceSizes[f]; k++) par[find(m.faceVerts[c + k])] = find(m.faceVerts[c]);
  const parts = new Map<number, number[]>();
  for (let i = 0; i < n; i++) (parts.get(find(i)) ?? parts.set(find(i), []).get(find(i))!).push(i);
  for (const vs of parts.values()) {
    const d = vs.map(off).sort((a, b) => a - b);
    if (d[d.length >> 1] > far) for (const v of vs) out[v] = 1;
  }
  return { at: out, piece: Int32Array.from({ length: n }, (_, i) => find(i)) };
}

const TRUNK: readonly number[] = [REGION.neck, REGION.torso, REGION.hips];

/** A belt (points B) drawing cloth (points Q, decimetres) in to it: round the belt's band each cloth point lies no
 * further out from the trunk's middle than the belt's inside in its direction (less a little for the cloth), never
 * nearer the trunk than its own outline plus a little, fading out over 2 cm above and below the band. Returns whether
 * any point moved. */
function cinch(Q: Float32Array, B: Float32Array, coords: Float32Array, regions: Uint8Array) {
  const N = 48, n = B.length / 3;
  let y0 = Infinity, y1 = -Infinity, cx = 0, cz = 0;
  for (let i = 0; i < n; i++) { y0 = Math.min(y0, B[i * 3 + 1]); y1 = Math.max(y1, B[i * 3 + 1]); cx += B[i * 3] / n; cz += B[i * 3 + 2] / n; }
  const bin = (x: number, z: number) => Math.floor((((Math.atan2(x - cx, z - cz) / (2 * Math.PI)) % 1) + 1) % 1 * N) % N;
  const inner = new Float32Array(N).fill(Infinity), body = new Float32Array(N);
  for (let i = 0; i < n; i++) { const k = bin(B[i * 3], B[i * 3 + 2]); inner[k] = Math.min(inner[k], Math.hypot(B[i * 3] - cx, B[i * 3 + 2] - cz)); }
  for (let v = 0; v < regions.length; v++) {
    if ((regions[v] !== REGION.torso && regions[v] !== REGION.hips) || coords[v * 3 + 1] < y0 - 0.2 || coords[v * 3 + 1] > y1 + 0.2) continue;
    const k = bin(coords[v * 3], coords[v * 3 + 2]); body[k] = Math.max(body[k], Math.hypot(coords[v * 3] - cx, coords[v * 3 + 2] - cz));
  }
  for (let k = 0; k < N; k++) if (inner[k] === Infinity) inner[k] = Math.min(inner[(k + N - 1) % N], inner[(k + 1) % N]);
  const fade = 0.2, sm = (t: number) => t * t * (3 - 2 * t);
  let moved = false;
  for (let i = 0; i < Q.length / 3; i++) {
    const y = Q[i * 3 + 1], t = y < y0 ? 1 - (y0 - y) / fade : y > y1 ? 1 - (y - y1) / fade : 1;
    if (t <= 0) continue;
    const dx = Q[i * 3] - cx, dz = Q[i * 3 + 2] - cz, r = Math.hypot(dx, dz), k = bin(Q[i * 3], Q[i * 3 + 2]);
    if (inner[k] === Infinity || !r) continue;
    const want = Math.max(inner[k] - 0.02, body[k] + 0.03);
    if (r <= want) continue;
    const nr = r - (r - want) * sm(t);
    Q[i * 3] = cx + (dx * nr) / r; Q[i * 3 + 2] = cz + (dz * nr) / r; moved = true;
  }
  return moved;
}

/** Moves a belt (points P, decimetres) up or down to the body's natural waist: the narrowest height of the trunk
 * between the hips and the ribs. Each point keeps its distance out from the trunk, round the trunk's own outline at
 * either height (in 48 directions round its middle). */
function toWaist(P: Float32Array, coords: Float32Array, regions: Uint8Array) {
  const trunk: number[] = [];
  for (let v = 0; v < regions.length; v++) if (regions[v] === REGION.torso || regions[v] === REGION.hips) trunk.push(v);
  const N = 48, slab = 0.12;
  const ring = (y: number) => {
    let cx = 0, cz = 0, n = 0;
    for (const v of trunk) if (Math.abs(coords[v * 3 + 1] - y) < slab) { cx += coords[v * 3]; cz += coords[v * 3 + 2]; n++; }
    if (!n) return undefined;
    cx /= n; cz /= n;
    const r = new Float32Array(N);
    for (const v of trunk) {
      if (Math.abs(coords[v * 3 + 1] - y) >= slab) continue;
      const dx = coords[v * 3] - cx, dz = coords[v * 3 + 2] - cz, k = Math.floor((((Math.atan2(dx, dz) / (2 * Math.PI)) % 1) + 1) % 1 * N) % N;
      r[k] = Math.max(r[k], Math.hypot(dx, dz));
    }
    // Gaps (between the legs low on the hips) filled from either side, however wide.
    for (let pass = 0; pass < N && r.some((x) => !x); pass++) for (let k = 0; k < N; k++) if (!r[k]) r[k] = Math.max(r[(k + N - 1) % N], r[(k + 1) % N]);
    let girth = 0;
    for (let k = 0; k < N; k++) girth += r[k];
    return { cx, cz, r, girth };
  };
  let lo = Infinity, hi = -Infinity, yb = 0;
  for (const v of trunk) { const y = coords[v * 3 + 1]; if (regions[v] === REGION.hips) lo = Math.min(lo, y); if (regions[v] === REGION.torso) hi = Math.max(hi, y); }
  const n = P.length / 3;
  for (let i = 0; i < n; i++) yb += P[i * 3 + 1] / n;
  // The narrowest ring from a fifth to half the way from the bottom of the hips to the top of the torso.
  let yw = yb, best = Infinity;
  for (let t = 0.2; t <= 0.5; t += 0.01) {
    const y = lo + t * (hi - lo), r = ring(y);
    if (r && r.girth < best) { best = r.girth; yw = y; }
  }
  const a = ring(yb), b = ring(yw);
  if (!a || !b || Math.abs(yw - yb) < 0.05) return;
  const at = (r: Float32Array, th: number) => { const f = ((((th / (2 * Math.PI)) % 1) + 1) % 1) * N, k = Math.floor(f) % N, u = f - Math.floor(f); return r[k] * (1 - u) + r[(k + 1) % N] * u; };
  for (let i = 0; i < n; i++) {
    const dx = P[i * 3] - a.cx, dz = P[i * 3 + 2] - a.cz, th = Math.atan2(dx, dz), d = Math.hypot(dx, dz);
    const rr = Math.max(0, d - at(a.r, th) + at(b.r, th));
    P[i * 3] = b.cx + Math.sin(th) * rr; P[i * 3 + 2] = b.cz + Math.cos(th) * rr; P[i * 3 + 1] += yw - yb;
  }
}

/**
 * A worn bag's straps (points not on `bag`) pulled taut: over `rounds`, each point moves towards where the average move
 * of its strap's points within `r` (decimetres) of it as made would take it, but never in towards the body (`normalAt`
 * a point: the outward normal of the skin under it). A strap so lifts out of a hollow onto the chord across it, and its
 * sideways wanders straighten, while it still rests on what stands out under it.
 */
function tautStraps(P: Float32Array, rest: Float32Array, bag: Uint8Array, piece: Int32Array, normalAt: (i: number) => number[], r = 2.5, rounds = 10) {
  const n = P.length / 3, byPiece = new Map<number, number[]>();
  for (let i = 0; i < n; i++) if (!bag[i]) (byPiece.get(piece[i]) ?? byPiece.set(piece[i], []).get(piece[i])!).push(i);
  for (const vs of byPiece.values()) {
    // Each point's neighbours along its strap as made, with their weights.
    const nb = vs.map((i) => {
      const js: number[] = [], ws: number[] = [];
      for (const j of vs) {
        const d = Math.hypot(rest[j * 3] - rest[i * 3], rest[j * 3 + 1] - rest[i * 3 + 1], rest[j * 3 + 2] - rest[i * 3 + 2]);
        if (d < r) { js.push(j); ws.push((1 - d / r) ** 2); }
      }
      return { js, ws, sum: ws.reduce((a, b) => a + b, 0) };
    });
    for (let round = 0; round < rounds; round++) {
      const next = new Float32Array(vs.length * 3);
      vs.forEach((i, a) => {
        const { js, ws, sum } = nb[a], step = [0, 0, 0];
        for (let t = 0; t < js.length; t++) for (let k = 0; k < 3; k++) step[k] += (P[js[t] * 3 + k] - rest[js[t] * 3 + k]) * ws[t] / sum;
        for (let k = 0; k < 3; k++) step[k] += rest[i * 3 + k] - P[i * 3 + k];
        const N = normalAt(i), inward = step[0] * N[0] + step[1] * N[1] + step[2] * N[2];
        for (let k = 0; k < 3; k++) next[a * 3 + k] = P[i * 3 + k] + step[k] - Math.min(0, inward) * N[k];
      });
      vs.forEach((i, a) => { for (let k = 0; k < 3; k++) P[i * 3 + k] = next[a * 3 + k]; });
    }
  }
}

/**
 * The turn (a 3x3 matrix, rows) best carrying points `vs` of `a` (about `ca`) onto the same points of `b` (about `cb`),
 * by Horn's quaternion method, limited to `most` radians.
 */
function bestTurn(vs: number[], a: Float32Array, ca: number[], b: Float32Array, cb: number[], most: number): number[] {
  const S = new Array(9).fill(0);
  for (const v of vs) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) S[i * 3 + j] += (a[v * 3 + i] - ca[i]) * (b[v * 3 + j] - cb[j]);
  const [xx, xy, xz, yx, yy, yz, zx, zy, zz] = S;
  const N = [
    [xx + yy + zz, yz - zy, zx - xz, xy - yx],
    [yz - zy, xx - yy - zz, xy + yx, zx + xz],
    [zx - xz, xy + yx, -xx + yy - zz, yz + zy],
    [xy - yx, zx + xz, yz + zy, -xx - yy + zz],
  ];
  // The largest eigenvector by power iteration, shifted so every eigenvalue is positive.
  const shift = Math.hypot(...N.flat());
  let q = [1, 0, 0, 0];
  for (let it = 0; it < 60; it++) {
    const r = N.map((row, i) => row.reduce((t, x, j) => t + x * q[j], 0) + shift * q[i]);
    const l = Math.hypot(...r);
    if (!l) break;
    q = r.map((x) => x / l);
  }
  if (q[0] < 0) q = q.map((x) => -x);
  const half = Math.acos(Math.min(1, q[0]));
  if (half * 2 > most) {
    const k = Math.sin(most / 2) / (Math.sin(half) || 1);
    q = [Math.cos(most / 2), q[1] * k, q[2] * k, q[3] * k];
  }
  const [w, x, y, z] = q;
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y),
    2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
    2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y),
  ];
}

/**
 * A bag worn on the body keeps its shape: its pieces standing off the body (`bag`, from bagPieces) move as one, to
 * where the fit to this body takes their points nearest the body, turned and scaled as those turn and spread, instead of bending
 * with the body under them. Its straps follow the body point by point, except where they join the bag: within `join`
 * (decimetres) of it as made they move with it, easing into following the body over the next `ease` (unless `straps`
 * is false: then only the bag moves). Returns how far
 * each point moves with the bag (1 on it, easing to 0 along a strap).
 */
function keepShape(m: PolyMesh, rest: Float32Array, bag: Uint8Array, off: (i: number) => number, straps = true, join = 0.3, ease = 1.5, turn = 0.6): Float32Array | undefined {
  const P = m.positions, n = P.length / 3;
  if (rest.length !== P.length) return;
  const fixed: number[] = [], loose: number[] = [];
  for (let i = 0; i < n; i++) (bag[i] ? fixed : loose).push(i);
  if (!fixed.length) return;
  // The bag's points nearest the body (the quarter of them closest to the skin) place and size it: their fit follows
  // the body closely, while points far off it drift.
  const offs = new Map(fixed.map((v) => [v, off(v)]));
  const lim = [...offs.values()].sort((a, b) => a - b)[Math.max(0, (fixed.length >> 2) - 1)];
  const near = fixed.filter((v) => offs.get(v)! <= lim), c0 = [0, 0, 0], c1 = [0, 0, 0];
  for (const v of near) for (let k = 0; k < 3; k++) { c0[k] += rest[v * 3 + k] / near.length; c1[k] += P[v * 3 + k] / near.length; }
  let s0 = 0, s1 = 0;
  for (const v of near) for (let k = 0; k < 3; k++) { s0 += (rest[v * 3 + k] - c0[k]) ** 2; s1 += (P[v * 3 + k] - c1[k]) ** 2; }
  const s = Math.min(1.15, Math.max(0.8, s0 > 0 ? Math.sqrt(s1 / s0) : 1));
  // It turns as those points turn (as far as `turn`, radians), so it lies on the body under it as it did as made.
  const R = bestTurn(near, rest, c0, P, c1, turn);
  const to = (v: number, k: number) => {
    const a = rest[v * 3] - c0[0], b = rest[v * 3 + 1] - c0[1], c = rest[v * 3 + 2] - c0[2];
    return c1[k] + (R[k * 3] * a + R[k * 3 + 1] * b + R[k * 3 + 2] * c) * s;
  };
  const stiff = new Float32Array(n);
  for (const v of fixed) { stiff[v] = 1; for (let k = 0; k < 3; k++) P[v * 3 + k] = to(v, k); }
  for (const i of loose) {
    let best = Infinity;
    for (const v of fixed) best = Math.min(best, Math.hypot(rest[v * 3] - rest[i * 3], rest[v * 3 + 1] - rest[i * 3 + 1], rest[v * 3 + 2] - rest[i * 3 + 2]));
    const w = Math.min(1, Math.max(0, 1 - (best - join) / ease)), e = w * w * (3 - 2 * w);
    stiff[i] = e;
    if (straps && e > 0) for (let k = 0; k < 3; k++) P[i * 3 + k] += (to(i, k) - P[i * 3 + k]) * e;
  }
  return stiff;
}

/**
 * A sewn garment's points at rest, which smoothFit measures its fit on this body from: the garment as sewn (its `rest`
 * array, measured on the body it was sewn on), or else as fitted to the base mesh.
 */
/**
 * Lays a tie (points in decimetres, the character facing +z) on the shirt it is worn with. Straight back through each
 * point: where the shirt has one layer it lies 1.2 mm over it; in the knot (its top 5.5 cm), where a collar point lies
 * over the cloth under it, it is pressed flat onto that cloth, and beside the point's edge it rises from there 1.2 mm a
 * millimetre, so the points seem to rest on the knot as on a real one, with room between to move as the neck turns.
 */
/**
 * Where a mesh lies along z over points in x and y (decimetres): for points inside the bounds of `around` (with 1 cm
 * to spare), the z of every triangle of the mesh over them, front first. Its triangles are kept by 1 cm cells.
 */
function zHits(mesh: PolyMesh, around: Float32Array): (x: number, y: number) => number[] {
  const S = mesh.positions, C = 0.1;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < around.length; i += 3) { x0 = Math.min(x0, around[i]); x1 = Math.max(x1, around[i]); y0 = Math.min(y0, around[i + 1]); y1 = Math.max(y1, around[i + 1]); }
  const cells = new Map<number, number[]>(), key = (cx: number, cy: number) => cx * 4096 + cy;
  const tris: number[] = [];
  for (let f = 0, c = 0; f < mesh.faceSizes.length; c += mesh.faceSizes[f], f++)
    for (let k = 1; k + 1 < mesh.faceSizes[f]; k++) {
      const t = [mesh.faceVerts[c], mesh.faceVerts[c + k], mesh.faceVerts[c + k + 1]];
      let ax = Infinity, bx = -Infinity, ay = Infinity, by = -Infinity;
      for (const v of t) { ax = Math.min(ax, S[v * 3]); bx = Math.max(bx, S[v * 3]); ay = Math.min(ay, S[v * 3 + 1]); by = Math.max(by, S[v * 3 + 1]); }
      if (bx < x0 - C || ax > x1 + C || by < y0 - C || ay > y1 + C) continue;
      const at = tris.length / 3;
      tris.push(...t);
      for (let cx = Math.floor(ax / C); cx <= Math.floor(bx / C); cx++)
        for (let cy = Math.floor(ay / C); cy <= Math.floor(by / C); cy++) {
          const l = cells.get(key(cx + 2048, cy)); if (l) l.push(at); else cells.set(key(cx + 2048, cy), [at]);
        }
    }
  return (x, y) => {
    const hits: number[] = [];
    for (const t of cells.get(key(Math.floor(x / C) + 2048, Math.floor(y / C))) ?? []) {
      const a = tris[t * 3] * 3, b = tris[t * 3 + 1] * 3, c = tris[t * 3 + 2] * 3;
      const d = (S[b + 1] - S[c + 1]) * (S[a] - S[c]) + (S[c] - S[b]) * (S[a + 1] - S[c + 1]);
      if (Math.abs(d) < 1e-12) continue;
      const u = ((S[b + 1] - S[c + 1]) * (x - S[c]) + (S[c] - S[b]) * (y - S[c + 1])) / d;
      const v = ((S[c + 1] - S[a + 1]) * (x - S[c]) + (S[a] - S[c]) * (y - S[c + 1])) / d;
      if (u < 0 || v < 0 || u + v > 1) continue;
      hits.push(u * S[a + 2] + v * S[b + 2] + (1 - u - v) * S[c + 2]);
    }
    return hits.sort((p, q) => q - p);
  };
}

/**
 * A tie under a jacket (as it is drawn, made finer): wherever the jacket's front lies over it (its cloth within 3 cm
 * of the tie, not the back behind the body), pressed back to 3 mm behind that cloth (a closed jacket holds it flat), so
 * its edges don't come through beside the lapels or below where they meet (and its tip kept under the front, see
 * shortUnder). The push fades out over the tie's next
 * three rings of points beyond the cloth's edge, so the tie bends in under the lapel's edge instead of stepping back.
 * Returns which of its points the jacket lies over, or that are pressed back more than half a millimetre beside it.
 */
function underJacket(tie: PolyMesh, jacket: PolyMesh, span?: [number, number]): Uint8Array {
  const P = tie.positions, n = P.length / 3, zs = zHits(jacket, P), BEHIND = 0.03, NEAR = 0.3;
  shortUnder(P, zs, NEAR, span);
  const dz = new Float32Array(n), under = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const z = zs(P[i * 3], P[i * 3 + 1]).find((h) => h > P[i * 3 + 2] - NEAR);
    if (z !== undefined) { under[i] = 1; dz[i] = Math.min(0, z - BEHIND - P[i * 3 + 2]); }
  }
  const nb: number[][] = Array.from({ length: n }, () => []);
  for (let f = 0, c = 0; f < tie.faceSizes.length; c += tie.faceSizes[f++])
    for (let k = 0; k < tie.faceSizes[f]; k++) { const a = tie.faceVerts[c + k], b = tie.faceVerts[c + (k + 1) % tie.faceSizes[f]]; nb[a].push(b); nb[b].push(a); }
  for (let r = 0; r < 3; r++) {
    const next = Float32Array.from(dz);
    for (let i = 0; i < n; i++) if (!under[i]) for (const j of nb[i]) next[i] = Math.min(next[i], dz[j] * 0.55);
    dz.set(next);
  }
  for (let i = 0; i < n; i++) { P[i * 3 + 2] += dz[i]; if (dz[i] < -0.005) under[i] = 1; }
  return under;
}

/**
 * A tie whose tip would show again below a closed jacket's front (where the front opens away under its last button):
 * the blade below a height the front covers, drawn up so the tip ends where the front still covers it. With `span`
 * (a jacket marking its buttons): from its first button to 2 cm over its last (the front opens below that, a little
 * more as the body moves). Otherwise found down the tie, in 2 mm steps, across its width (13 points, from 5 mm past
 * each edge): from 2 cm below where the jacket first lies over all of it to 1.5 cm above where it no longer does.
 */
function shortUnder(P: Float32Array, zs: (x: number, y: number) => number[], NEAR: number, span?: [number, number]) {
  const n = P.length / 3;
  let top = -Infinity, tip = Infinity;
  for (let i = 0; i < n; i++) { top = Math.max(top, P[i * 3 + 1]); tip = Math.min(tip, P[i * 3 + 1]); }
  let start: number, end: number;
  if (span) [start, end] = span;
  else {
    // the tie across its width at a height: its edges and its front-most point there (within 2 mm)
    const across = (y: number) => {
      let x0 = Infinity, x1 = -Infinity, z = -Infinity;
      for (let i = 0; i < n; i++) if (Math.abs(P[i * 3 + 1] - y) < 0.02) { x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]); z = Math.max(z, P[i * 3 + 2]); }
      return { x0, x1, z };
    };
    const over = (y: number) => {
      const { x0, x1, z } = across(y);
      if (z === -Infinity) return false;
      for (let k = 0; k <= 12; k++) if (!zs(x0 - 0.05 + (x1 - x0 + 0.1) * k / 12, y).some((h) => h > z - NEAR)) return false;
      return true;
    };
    let y = top, foot: number | undefined, open: number | undefined;
    for (; y > tip; y -= 0.02) if (over(y)) { foot = y; break; }
    if (foot === undefined) return;
    // (from 2 cm below it: right under the V's point the revers' meeting can leave the tie's edges a moment)
    for (y = foot - 0.2; y > tip; y -= 0.02) if (!over(y)) { open = y; break; }
    if (open === undefined) return;
    start = foot - 0.2; end = open + 0.15;
  }
  if (end <= tip || start - end < 0.2) return;
  const k = (start - end) / (start - tip);
  for (let i = 0; i < n; i++) if (P[i * 3 + 1] < start) P[i * 3 + 1] = start - (start - P[i * 3 + 1]) * k;
}

/**
 * The skin of a piece set on a jacket's pocket (a pocket square): the cloth's skin at the pocket's two ends (spots on
 * the jacket, as uvSpot finds them), blended from one to the other along the piece (`along`, 0 to 1 per point), over
 * the four joints that carry most of both.
 */
function weltSkin(n: number, e: { skin: Skin; a: { v: number[]; w: number[] }; b: { v: number[]; w: number[] }; along: (i: number) => number }): Skin {
  const at = (s_: { v: number[]; w: number[] }) => {
    const m_ = new Map<number, number>();
    s_.v.forEach((v, k) => { for (let q = 0; q < 4; q++) { const w = e.skin.w[v * 4 + q] * s_.w[k]; if (w > 0) m_.set(e.skin.j[v * 4 + q], (m_.get(e.skin.j[v * 4 + q]) ?? 0) + w); } });
    return m_;
  };
  const A = at(e.a), B = at(e.b), both = new Map<number, number>();
  for (const M of [A, B]) for (const [j, w] of M) both.set(j, (both.get(j) ?? 0) + w);
  const top = [...both].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([j]) => j);
  const j = new Uint16Array(n * 4), w = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const t = Math.min(1, Math.max(0, e.along(i))), ws = top.map((jt) => (A.get(jt) ?? 0) * (1 - t) + (B.get(jt) ?? 0) * t), sum = ws.reduce((x, y) => x + y, 0) || 1;
    top.forEach((jt, k) => { j[i * 4 + k] = jt; w[i * 4 + k] = ws[k] / sum; });
  }
  return { j, w };
}

/** Where on a mesh a point of its texture is: the corners of the triangle it lies in and its weights on them. */
function uvSpot(mesh: PolyMesh, uv: number[]): { v: number[]; w: number[] } | undefined {
  const { faceSizes, faceVerts, faceUVs, uvs } = mesh;
  for (let f = 0, c = 0; f < faceSizes.length; c += faceSizes[f++])
    for (let k = 1; k + 1 < faceSizes[f]; k++) {
      const C = [c, c + k, c + k + 1], U = C.map((x) => [uvs[faceUVs[x] * 2], uvs[faceUVs[x] * 2 + 1]]);
      const d = (U[1][0] - U[0][0]) * (U[2][1] - U[0][1]) - (U[2][0] - U[0][0]) * (U[1][1] - U[0][1]);
      if (Math.abs(d) < 1e-14) continue;
      const b1 = ((uv[0] - U[0][0]) * (U[2][1] - U[0][1]) - (U[2][0] - U[0][0]) * (uv[1] - U[0][1])) / d;
      const b2 = ((U[1][0] - U[0][0]) * (uv[1] - U[0][1]) - (uv[0] - U[0][0]) * (U[1][1] - U[0][1])) / d;
      if (b1 >= -1e-6 && b2 >= -1e-6 && b1 + b2 <= 1 + 1e-6) return { v: C.map((x) => faceVerts[x]), w: [1 - b1 - b2, b1, b2] };
    }
  return undefined;
}

/**
 * One skin for every point of a piece that moves as one (a pocket square's fold): the four joints that carry most of
 * it, their weights averaged over its points. Each point following the cloth nearest it, the pose would pull its
 * points apart.
 */
function oneSkin(skin: { j: Uint16Array; w: Float32Array }): { j: Uint16Array; w: Float32Array } {
  const sum = new Map<number, number>();
  for (let i = 0; i < skin.w.length; i++) if (skin.w[i] > 0) sum.set(skin.j[i], (sum.get(skin.j[i]) ?? 0) + skin.w[i]);
  const top = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4), total = top.reduce((t, [, w]) => t + w, 0) || 1;
  const j = new Uint16Array(skin.j.length), w = new Float32Array(skin.w.length);
  for (let i = 0; i < j.length; i += 4) top.forEach(([jt, wt], k) => { j[i + k] = jt; w[i + k] = wt / total; });
  return { j, w };
}

/**
 * A pocket square on a jacket's front: each point's height over the cloth is measured (the jacket's front, within
 * 1.5 cm of it), and the square moved along z, by 1 cm strips across its width, so that in each its foot goes 0.9 mm
 * into the cloth (coming out of the pocket's welt) and none of the rest is nearer the cloth than 0.4 mm, so the
 * cloth's own folds don't come through it. False when the jacket's front isn't under most of it.
 */
function inPocket(sq: PolyMesh, jacket: PolyMesh): boolean {
  const P = sq.positions, n = P.length / 3, zs = zHits(jacket, P), NEAR = 0.15, FOOT = -0.009, CLEAR = 0.004, STRIP = 0.1, ROW = 0.008;
  const over = new Float32Array(n).fill(NaN);
  let x0 = Infinity, x1 = -Infinity, miss = 0;
  for (let i = 0; i < n; i++) {
    const z = zs(P[i * 3], P[i * 3 + 1]).find((h) => Math.abs(h - P[i * 3 + 2]) < NEAR);
    if (z === undefined) { miss++; continue; }
    over[i] = P[i * 3 + 2] - z; x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]);
  }
  if (miss > n * 0.2) return false;
  const k = Math.max(1, Math.ceil((x1 - x0) / STRIP)), bin = (x: number) => Math.min(k, Math.max(0, Math.round(((x - x0) / (x1 - x0 || 1)) * k)));
  const foot = new Array<number>(k + 1).fill(Infinity), low = new Array<number>(k + 1).fill(Infinity), need = new Array<number>(k + 1).fill(-Infinity);
  for (let i = 0; i < n; i++) if (!Number.isNaN(over[i])) foot[bin(P[i * 3])] = Math.min(foot[bin(P[i * 3])], P[i * 3 + 1]);
  for (let i = 0; i < n; i++) {
    if (Number.isNaN(over[i])) continue;
    const b = bin(P[i * 3]);
    if (P[i * 3 + 1] < foot[b] + ROW) low[b] = Math.min(low[b], over[i]);
    else need[b] = Math.max(need[b], CLEAR - over[i]);
  }
  const shift = low.map((l, b) => Math.max(Number.isFinite(l) ? FOOT - l : 0, need[b]));
  for (let i = 0; i < n; i++) {
    const f = Math.min(k, Math.max(0, ((P[i * 3] - x0) / (x1 - x0 || 1)) * k)), a = Math.min(k - 1, Math.floor(f)), t = f - a;
    P[i * 3 + 2] += k ? shift[a] * (1 - t) + shift[Math.min(k, a + 1)] * t : shift[0];
  }
  return true;
}

function onShirt(tie: PolyMesh, shirt: PolyMesh) {
  const P = tie.positions, GAP = 0.012, CLEAR = 0.015, LAYER = 0.015, DEEP = 0.2, KNOT = 0.55, SKIN = 0.004;
  // which points are on the tie's front (facing out): there, kept SKIN (0.4 mm) in front of its back, wherever it is
  // pressed flat, so the two never show through each other
  const out = new Float32Array(P.length / 3);
  for (let f = 0, c = 0; f < tie.faceSizes.length; c += tie.faceSizes[f], f++) {
    const [a, b, d] = [tie.faceVerts[c], tie.faceVerts[c + 1], tie.faceVerts[c + 2]];
    const nz = (P[b * 3] - P[a * 3]) * (P[d * 3 + 1] - P[a * 3 + 1]) - (P[b * 3 + 1] - P[a * 3 + 1]) * (P[d * 3] - P[a * 3]);
    for (let k = 0; k < tie.faceSizes[f]; k++) out[tie.faceVerts[c + k]] += nz;
  }
  let y1 = -Infinity, y0 = Infinity;
  for (let i = 1; i < P.length; i += 3) { y1 = Math.max(y1, P[i]); y0 = Math.min(y0, P[i]); }
  const top = y1, zs = zHits(shirt, P);
  if (y1 - y0 < 1) {
    // A short piece (a bow tie, under 10 cm tall) lies over the collar, its points included: it moves out by a smooth
    // curve across it, far enough everywhere that all of it clears the shirt, so it keeps its shape. (Each 2 mm slice
    // across needs some move; the curve is the least that is at least each slice's need, falling away from it no
    // faster than 1 mm over 1 cm, squared: a stepped move would show as notches along its edges.)
    const B = 0.02, need = new Map<number, number>();
    for (let i = 0; i < P.length; i += 3) {
      const hits = zs(P[i], P[i + 1]);
      if (!hits.length) continue;
      const b = Math.round(P[i] / B);
      need.set(b, Math.max(need.get(b) ?? 0, hits[0] + GAP - P[i + 2]));
    }
    const K = 1, dz = (x: number) => { let m = 0; for (const [b, v] of need) m = Math.max(m, v - K * (x - b * B) ** 2); return m; };
    for (let i = 0; i < P.length; i += 3) P[i + 2] += dz(P[i]);
    return;
  }
  const n = P.length / 3, open = new Uint8Array(n), edge: number[] = [], base = new Float32Array(n).fill(-Infinity);
  const z0 = Float32Array.from({ length: n }, (_, v) => P[v * 3 + 2]), req = new Float32Array(n).fill(-Infinity);
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1];
    const hits = zs(x, y);
    if (!hits.length) continue;
    const front = hits[0], under = hits.find((z) => z < front - LAYER && z > front - DEEP);
    let z = P[i + 2];
    const lift = out[i / 3] > 0 ? SKIN : 0;
    if (under !== undefined && y > top - KNOT) { z = Math.min(under + GAP, front - CLEAR); edge.push(x, y, z); z += lift; }
    else { z = Math.max(z, front + GAP + lift); if (y > top - KNOT) { open[i / 3] = 1; base[i / 3] = front + GAP + lift; } else req[i / 3] = front + GAP + lift; }
    P[i + 2] = z;
  }
  // in the knot beside a collar point: rising from the cloth under the point, 1.2 mm a millimetre from its edge
  const key = (cx: number, cy: number) => cx * 4096 + cy;
  const SLOPE = 1.2, R = 0.06, near = new Map<number, number[]>(), ck = (x: number, y: number) => key(Math.floor(x / R) + 2048, Math.floor(y / R));
  for (let e = 0; e < edge.length; e += 3) { const k = ck(edge[e], edge[e + 1]); const l = near.get(k); if (l) l.push(e); else near.set(k, [e]); }
  for (let v = 0; v < n; v++) {
    if (!open[v]) continue;
    const x = P[v * 3], y = P[v * 3 + 1], cx = Math.floor(x / R) + 2048, cy = Math.floor(y / R);
    let cap = Infinity;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++)
      for (const e of near.get(key(cx + a, cy + b)) ?? []) cap = Math.min(cap, edge[e + 2] + SLOPE * Math.hypot(edge[e] - x, edge[e + 1] - y));
    if (cap < P[v * 3 + 2]) P[v * 3 + 2] = Math.max(cap + (out[v] > 0 ? SKIN : 0), base[v]);
  }
  // the blade is stiff silk: it bridges the shirt's small bumps (a fold, a button) instead of following each, so its
  // edges run smooth. How far each point was pushed out is averaged with its neighbours' on the same face of the tie,
  // never less than the push that keeps it over the shirt.
  const { deg, nb } = neighbours(tie);
  let dz = Float32Array.from({ length: n }, (_, v) => P[v * 3 + 2] - z0[v]);
  for (let r = 0; r < 16; r++) {
    const d2 = Float32Array.from(dz);
    for (let v = 0; v < n; v++) {
      if (req[v] === -Infinity) continue;
      let a = 0, k = 0;
      for (let e = deg[v]; e < deg[v + 1]; e++) { const w = nb[e]; if (req[w] !== -Infinity && (out[w] > 0) === (out[v] > 0)) { a += dz[w]; k++; } }
      if (k) d2[v] = Math.max(dz[v] * 0.5 + (a / k) * 0.5, req[v] - z0[v]);
    }
    dz = d2;
  }
  for (let v = 0; v < n; v++) if (req[v] !== -Infinity) P[v * 3 + 2] = z0[v] + dz[v];
}

/**
 * Points `ids` of a mesh at `to`, each moved from `from` as the points of its own piece within `r` (decimetres) of it
 * at `from` are on average.
 */
function evenMove(from: Float32Array, to: Float32Array, ids: number[], piece: Uint32Array, r: number): void {
  const cells = new Map<number, number[]>(), cell = (c: number) => Math.floor(c / r) + 2048, key = (a: number, b: number, c: number) => (a * 4096 + b) * 4096 + c;
  for (const i of ids) { const c = key(cell(from[i * 3]), cell(from[i * 3 + 1]), cell(from[i * 3 + 2])); (cells.get(c) ?? cells.set(c, []).get(c)!).push(i); }
  const mv = new Float32Array(ids.length * 3);
  ids.forEach((i, o) => {
    const cx = cell(from[i * 3]), cy = cell(from[i * 3 + 1]), cz = cell(from[i * 3 + 2]), sum = [0, 0, 0];
    let c = 0;
    for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) for (let f = -1; f <= 1; f++) for (const q of cells.get(key(cx + a, cy + e, cz + f)) ?? []) {
      if (piece[q] !== piece[i] || Math.hypot(from[q * 3] - from[i * 3], from[q * 3 + 1] - from[i * 3 + 1], from[q * 3 + 2] - from[i * 3 + 2]) > r) continue;
      for (let d = 0; d < 3; d++) sum[d] += to[q * 3 + d] - from[q * 3 + d];
      c++;
    }
    for (let d = 0; d < 3; d++) mv[o * 3 + d] = sum[d] / c;
  });
  ids.forEach((i, o) => { for (let d = 0; d < 3; d++) to[i * 3 + d] = from[i * 3 + d] + mv[o * 3 + d]; });
}

/**
 * A necklace's small pieces (`piece` of each of its points, as made `made` and moved out over the cloth `cloth` to
 * `moved`): each piece's middle, and whether the cloth under it stood it more than 1.5 cm off (within 5 cm of the
 * necklace's top); and whether the top has a collar there. A collar (a shirt's, a polo's, a camp collar rolled low)
 * stands the pieces round the neck that far off, most of them; a tee's or a sweater's neckband less (it lies closer);
 * a turtleneck as far, but its cloth goes on up the neck well above the necklace (more than 1.5 cm), and a necklace
 * lies over it. (Decimetres.)
 */
function collarOver(made: Float32Array, moved: Float32Array, piece: Uint32Array, cloth: Float32Array[]) {
  const of = new Map<number, number[]>();
  let top = -Infinity;
  for (let i = 0; i < piece.length; i++) {
    top = Math.max(top, made[i * 3 + 1]);
    const b = of.get(piece[i]) ?? of.set(piece[i], [0, 0, 0, 0, 0, 0, 0]).get(piece[i])!;
    for (let d = 0; d < 3; d++) { b[d] += made[i * 3 + d]; b[d + 3] += moved[i * 3 + d] - made[i * 3 + d]; }
    b[6]++;
  }
  const raw = new Map<number, [number, number, number, boolean]>(), out: number[] = [];
  for (const [k, b] of of) {
    const y = b[1] / b[6], d = Math.hypot(b[3], b[4], b[5]) / b[6];
    raw.set(k, [b[0] / b[6], y, b[2] / b[6], d > 0.15 && y > top - 0.5]);
    if (y > top - 0.5) out.push(d);
  }
  out.sort((x, y) => x - y);
  const near = new VertexGrid(made, () => true, 0.1);
  // (only cloth within 3 mm of the necklace's box can be within 3 mm of it)
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < made.length; i++) { lo[i % 3] = Math.min(lo[i % 3], made[i]); hi[i % 3] = Math.max(hi[i % 3], made[i]); }
  let high = -Infinity;
  for (const C of cloth) for (let i = 0; i < C.length / 3; i++) {
    const x = C[i * 3], y = C[i * 3 + 1], z = C[i * 3 + 2];
    if (y > high && x > lo[0] - 0.3 && x < hi[0] + 0.3 && y > lo[1] - 0.3 && y < hi[1] + 0.3 && z > lo[2] - 0.3 && z < hi[2] + 0.3 && near.closest(x, y, z, 0.3)) high = y;
  }
  return { raw, up: out.length > 0 && out[out.length >> 1] > 0.15 && high - top < 0.15 };
}

/**
 * A chain (points `N`) worn over a top (points `C`) presses the top's neckband to the neck: cloth round the neck (no
 * lower than 5 cm under the chain's top) within 1.5 cm of the chain, standing 3 mm to 1.5 cm off the skin, moves in
 * along the skin's normal to 3 mm off it, fading out over the next 1.5 cm. Cloth standing further off (a collar, a
 * turtleneck's fold) is left as it is. Returns whether any moved. (Decimetres.)
 */
function pressUnder(C: Float32Array, N: Float32Array, b: BodyFrame): boolean {
  const R = 0.3, keep = 0.03, most = 0.15, chain = new VertexGrid(N, () => true, 0.1), X = b.coords, Nb = b.normals;
  let top = -Infinity;
  for (let i = 1; i < N.length; i += 3) top = Math.max(top, N[i]);
  let moved = false;
  for (let i = 0; i < C.length / 3; i++) {
    const x = C[i * 3], y = C[i * 3 + 1], z = C[i * 3 + 2];
    if (y < top - 0.5) continue;
    const near = chain.closest(x, y, z, R);
    if (!near) continue;
    const v = b.grid.closest(x, y, z, 0.5)?.v;
    if (v === undefined) continue;
    const off = (x - X[v * 3]) * Nb[v * 3] + (y - X[v * 3 + 1]) * Nb[v * 3 + 1] + (z - X[v * 3 + 2]) * Nb[v * 3 + 2];
    if (off <= keep || off > most) continue;
    const to = off - (off - keep) * Math.min(1, 2 * (1 - near.d / R));
    for (let k = 0; k < 3; k++) C[i * 3 + k] += Nb[v * 3 + k] * (to - off);
    moved = true;
  }
  return moved;
}

/**
 * Points `ids` (a necklace's collar, at `from`) set at `to` round the cloth `inner` (points) worn under it: round the
 * collar's middle, each part of it moved straight out from there, level, until 3 mm outside the cloth at its height
 * (within 1.2 cm) that lies inside it or less than 1 cm out from it (not the shoulders it rests on), as far as the cloth
 * needs within 10 degrees of it, eased round the collar. So over a high neckline
 * or a turtleneck the collar sits round the neckband whole, not pressed into it.
 */
function ringOut(from: Float32Array, to: Float32Array, ids: number[], inner: Float32Array[]): void {
  let cx = 0, cz = 0, y0 = Infinity, y1 = -Infinity;
  for (const i of ids) { cx += from[i * 3] / ids.length; cz += from[i * 3 + 2] / ids.length; y0 = Math.min(y0, from[i * 3 + 1]); y1 = Math.max(y1, from[i * 3 + 1]); }
  const B = 72, bin = (x: number, z: number) => Math.floor((((Math.atan2(x - cx, z - cz) / (2 * Math.PI)) % 1) + 1) % 1 * B) % B;
  const cells: number[][] = Array.from({ length: B }, () => []);
  for (const Q of inner) for (let j = 0; j < Q.length; j += 3) {
    const y = Q[j + 1];
    if (y < y0 - 0.12 || y > y1 + 0.12) continue;
    const r = Math.hypot(Q[j] - cx, Q[j + 2] - cz);
    if (r < 3) cells[bin(Q[j], Q[j + 2])].push(y, r);
  }
  let need = new Float32Array(B);
  for (const i of ids) {
    const x = from[i * 3], y = from[i * 3 + 1], z = from[i * 3 + 2], r = Math.hypot(x - cx, z - cz), b = bin(x, z);
    for (let k = -2; k <= 2; k++) {
      const c = cells[(b + k + B) % B];
      for (let m = 0; m < c.length; m += 2) if (Math.abs(c[m] - y) < 0.12 && c[m + 1] < r + 0.1) need[b] = Math.max(need[b], c[m + 1] + 0.03 - r);
    }
  }
  for (let pass = 0; pass < 6; pass++) need = need.map((v, k) => Math.max(v, 0.5 * v + 0.25 * (need[(k + 1) % B] + need[(k + B - 1) % B])) * 0.5 + (0.5 * v + 0.25 * (need[(k + 1) % B] + need[(k + B - 1) % B])) * 0.5);
  for (const i of ids) {
    const x = from[i * 3], z = from[i * 3 + 2], r = Math.hypot(x - cx, z - cz) || 1;
    const t = (((Math.atan2(x - cx, z - cz) / (2 * Math.PI)) % 1) + 1) % 1 * B - 0.5, k = Math.floor(t), f = t - k, d = need[(k + B) % B] * (1 - f) + need[(k + 1 + B) % B] * f;
    to[i * 3] = x + ((x - cx) / r) * d; to[i * 3 + 1] = from[i * 3 + 1]; to[i * 3 + 2] = z + ((z - cz) / r) * d;
  }
}

function sewnRest(px: Pack<ProxyMeta>, lib: AssetLibrary): Float32Array {
  const rest = px.arrays.rest as Float32Array | undefined;
  return rest && rest.length === px.meta.vertexCount * 3 ? rest : fit(px, lib.base.arrays.positions as Float32Array);
}

/**
 * A sewn garment fitted to this body moves its points as their neighbours move: how far each point moved from its place
 * on the base body is averaged along the cloth a few times. Neighbours that follow different spots of the body (a side
 * seam's front and back over full hips) then stay together, while the garment's own folds, the same on every body,
 * stay as they are.
 */

function smoothFit(m: PolyMesh, rest: Float32Array, rounds = 8) {
  const P = m.positions, n = P.length / 3, { deg, nb } = neighbours(m);
  let D = new Float32Array(P.length);
  for (let i = 0; i < P.length; i++) D[i] = P[i] - rest[i];
  for (let r = 0; r < rounds; r++) {
    const D2 = new Float32Array(P.length);
    for (let i = 0; i < n; i++) {
      const k = deg[i + 1] - deg[i];
      for (let d = 0; d < 3; d++) {
        let a = 0;
        for (let e = deg[i]; e < deg[i + 1]; e++) a += D[nb[e] * 3 + d];
        D2[i * 3 + d] = k ? D[i * 3 + d] * 0.5 + (a / k) * 0.5 : D[i * 3 + d];
      }
    }
    D = D2;
  }
  for (let i = 0; i < P.length; i++) P[i] = rest[i] + D[i];
}

/**
 * An outfit's skin, each point's influences averaged with its neighbours' a few times. Points side by side that took
 * their influences from different limbs (where the legs meet, a hem's two layers, a collar's point beside the chest)
 * then move together instead of pulling the cloth between them into shards. Sewn garments, finer and in more layers,
 * take more rounds.
 */
function smoothSkin(m: PolyMesh, skin: Skin, rounds = 6): Skin {
  const n = m.positions.length / 3, { deg, nb } = neighbours(m);
  let j = skin.j, w = skin.w;
  const aj = new Int32Array(256), aw = new Float32Array(256);
  for (let r = 0; r < rounds; r++) {
    const j2 = new Uint16Array(n * 4), w2 = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      let cnt = 0;
      const d = deg[i + 1] - deg[i];
      for (let e = deg[i] - 1; e < deg[i + 1]; e++) {
        const v = e < deg[i] ? i : nb[e], f = e < deg[i] ? 1 : 1 / d;
        for (let q = 0; q < 4; q++) {
          const x = w[v * 4 + q] * f;
          if (!x) continue;
          const jt = j[v * 4 + q];
          let k = 0;
          while (k < cnt && aj[k] !== jt) k++;
          if (k === cnt) { if (cnt === 256) continue; aj[cnt] = jt; aw[cnt++] = 0; }
          aw[k] += x;
        }
      }
      // The four largest, normalised.
      let sum = 0;
      for (let q = 0; q < 4; q++) {
        let best = -1;
        for (let k = 0; k < cnt; k++) if (aw[k] > 1e-6 && (best < 0 || aw[k] > aw[best])) best = k;
        if (best < 0) break;
        j2[i * 4 + q] = aj[best]; w2[i * 4 + q] = aw[best]; sum += aw[best]; aw[best] = 0;
      }
      for (let q = 0; q < 4; q++) w2[i * 4 + q] /= sum || 1;
    }
    j = j2; w = w2;
  }
  return { j, w };
}

/**
 * A sewn outfit's skin shared between garments lying on each other (a tee's hem over the jeans' hips): each point's
 * influences are mixed with those of the other garments' points within 2.5 cm (decimetres), nearer ones counting more,
 * so the layers move together and the inner one can't pass through the outer. A garment is a piece of the mesh joined
 * by its faces; within one (the two legs of the jeans) nothing is mixed, so the legs part freely.
 */
function layerSkin(m: PolyMesh, skin: Skin, R = 0.25): Skin {
  const P = m.positions, n = P.length / 3, cells = new Map<number, number[]>();
  const part = Int32Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number => { while (part[x] !== x) x = part[x] = part[part[x]]; return x; };
  for (let f = 0, c = 0; f < m.faceSizes.length; c += m.faceSizes[f], f++)
    for (let k = 1; k < m.faceSizes[f]; k++) part[find(m.faceVerts[c + k])] = find(m.faceVerts[c]);
  for (let i = 0; i < n; i++) part[i] = find(i);
  const key = (x: number, y: number, z: number) => ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512);
  for (let i = 0; i < n; i++) {
    const k = key(Math.floor(P[i * 3] / R), Math.floor(P[i * 3 + 1] / R), Math.floor(P[i * 3 + 2] / R));
    let c = cells.get(k);
    if (!c) cells.set(k, (c = []));
    c.push(i);
  }
  const { j, w } = skin, j2 = new Uint16Array(n * 4), w2 = new Float32Array(n * 4);
  const aj = new Int32Array(256), aw = new Float32Array(256);
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    const cx = Math.floor(x / R), cy = Math.floor(y / R), cz = Math.floor(z / R);
    let cnt = 0;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      for (const v of cells.get(key(cx + dx, cy + dy, cz + dz)) ?? []) {
        if (v !== i && part[v] === part[i]) continue;
        const d = Math.hypot(P[v * 3] - x, P[v * 3 + 1] - y, P[v * 3 + 2] - z);
        if (d >= R) continue;
        const f = (1 - d / R) ** 2;
        for (let q = 0; q < 4; q++) {
          const a = w[v * 4 + q] * f;
          if (!a) continue;
          const jt = j[v * 4 + q];
          let k = 0;
          while (k < cnt && aj[k] !== jt) k++;
          if (k === cnt) { if (cnt === 256) continue; aj[cnt] = jt; aw[cnt++] = 0; }
          aw[k] += a;
        }
      }
    }
    let sum = 0;
    for (let q = 0; q < 4; q++) {
      let best = -1;
      for (let k = 0; k < cnt; k++) if (aw[k] > 1e-6 && (best < 0 || aw[k] > aw[best])) best = k;
      if (best < 0) break;
      j2[i * 4 + q] = aj[best]; w2[i * 4 + q] = aw[best]; sum += aw[best]; aw[best] = 0;
    }
    for (let q = 0; q < 4; q++) w2[i * 4 + q] /= sum || 1;
  }
  return { j: j2, w: w2 };
}

/**
 * Per point (decimetres), the largest of `val` among the points round it: in full within 6 mm, fading out by 15 mm. A
 * move worked out for one layer of cloth so carries the layers lying on it.
 */
function spreadMax(P: Float32Array, val: Float32Array, r0 = 0.06, R = 0.15): Float32Array {
  const n = val.length, cells = new Map<number, number[]>(), out = new Float32Array(n);
  const key = (x: number, y: number, z: number) => ((x + 1024) * 2048 + (y + 1024)) * 2048 + (z + 1024);
  for (let i = 0; i < n; i++) {
    if (val[i] <= 0) continue;
    const k = key(Math.floor(P[i * 3] / R), Math.floor(P[i * 3 + 1] / R), Math.floor(P[i * 3 + 2] / R));
    let c = cells.get(k);
    if (!c) cells.set(k, (c = []));
    c.push(i);
  }
  if (!cells.size) return out;
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    const cx = Math.floor(x / R), cy = Math.floor(y / R), cz = Math.floor(z / R);
    let best = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const list = cells.get(key(cx + a, cy + b, cz + c));
      if (!list) continue;
      for (const j of list) {
        if (val[j] <= best) continue;
        const dx = P[j * 3] - x, dy = P[j * 3 + 1] - y, dz = P[j * 3 + 2] - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const w = d <= r0 ? 1 : d >= R ? 0 : 1 - (d - r0) / (R - r0);
        best = Math.max(best, val[j] * w);
      }
    }
    out[i] = best;
  }
  return out;
}

/**
 * Draws close-fitting cloth in to `gap` (decimetres) off the skin: points within 2.5 cm of it (by their nearest skin
 * point, along its normal), fading out from 1.5 cm. The cloth within 6 mm of a point moves by the same amount, the
 * closest layer's (a band's facing, under its outside, stays under it), and the moves are averaged along the cloth so
 * it goes in as one sheet. `short` (the lift's, clearance less the offset) is brought up to date.
 */
function hugSkin(P: Float32Array, near: Int32Array, coords: Float32Array, normals: Float32Array, m: PolyMesh, gap: number, short: Float32Array, clear: number) {
  const n = near.length, reach = 0.25, fade = 0.1, off = new Float32Array(n).fill(Infinity);
  for (let i = 0; i < n; i++) {
    const v = near[i];
    if (v < 0) continue;
    let d = 0;
    for (let k = 0; k < 3; k++) d += (P[i * 3 + k] - coords[v * 3 + k]) * normals[v * 3 + k];
    off[i] = d;
  }
  // The least offset within 6 mm: the innermost layer there.
  const R = 0.06, cells = new Map<number, number[]>(), cellKey = (x: number, y: number, z: number) => ((x + 1024) * 2048 + (y + 1024)) * 2048 + (z + 1024);
  const key = (x: number, y: number, z: number) => cellKey(Math.floor(x / R), Math.floor(y / R), Math.floor(z / R));
  for (let i = 0; i < n; i++) if (Number.isFinite(off[i])) { const k = key(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); let c = cells.get(k); if (!c) cells.set(k, (c = [])); c.push(i); }
  const inner = Float32Array.from(off);
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(off[i])) continue;
    const cx = Math.floor(P[i * 3] / R), cy = Math.floor(P[i * 3 + 1] / R), cz = Math.floor(P[i * 3 + 2] / R);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      for (const j of cells.get(cellKey(cx + a, cy + b, cz + c)) ?? []) {
        if (off[j] >= inner[i]) continue;
        const dx = P[j * 3] - P[i * 3], dy = P[j * 3 + 1] - P[i * 3 + 1], dz = P[j * 3 + 2] - P[i * 3 + 2];
        if (dx * dx + dy * dy + dz * dz <= R * R) inner[i] = off[j];
      }
    }
  }
  let D = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = near[i], d = inner[i];
    if (v < 0 || !Number.isFinite(d) || d <= gap || d >= reach) continue;
    const w = Math.min(1, (reach - d) / fade), by = (gap - d) * w * w * (3 - 2 * w);
    for (let k = 0; k < 3; k++) D[i * 3 + k] = by * normals[v * 3 + k];
  }
  const { deg, nb } = neighbours(m);
  for (let r = 0; r < 8; r++) {
    const D2 = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const k = deg[i + 1] - deg[i];
      for (let d = 0; d < 3; d++) {
        let a = 0;
        for (let e = deg[i]; e < deg[i + 1]; e++) a += D[nb[e] * 3 + d];
        D2[i * 3 + d] = k ? D[i * 3 + d] * 0.5 + (a / k) * 0.5 : D[i * 3 + d];
      }
    }
    D = D2;
  }
  for (let i = 0; i < n; i++) {
    const v = near[i];
    if (v < 0) continue;
    let along = 0;
    for (let k = 0; k < 3; k++) { P[i * 3 + k] += D[i * 3 + k]; along += D[i * 3 + k] * normals[v * 3 + k]; }
    if (Number.isFinite(off[i])) short[i] = Math.max(0, clear - (off[i] + along));
  }
}

/**
 * Lifts cloth points that sit closer to the skin than the clearance (`short`, decimetres each) along the body normal,
 * and moves the cloth round them by the same amount (fully within 6 mm, fading out by 15 mm). Layers stay in order: a
 * turned hem's facing, which lies under the outside, never comes up through it. Given the piece's mesh and `rounds`,
 * the lifts are also averaged along its cloth.
 */
function liftLayers(P: Float32Array, short: Float32Array, near: Int32Array, normals: Float32Array, m?: PolyMesh, rounds = 0) {
  const push = spreadMax(P, short), n = push.length;
  let D = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = near[i];
    if (v < 0 || push[i] <= 0) continue;
    for (let k = 0; k < 3; k++) D[i * 3 + k] = push[i] * normals[v * 3 + k];
  }
  if (m && rounds) {
    // Each point's own lift goes along its nearest skin point's normal, and neighbours along the cloth take different
    // skin points: lifted a few millimetres, a band's top edge comes out a millimetre zigzag. The lifts are averaged
    // along the cloth (`rounds`, the piece's liftSmooth), so it moves off the skin as one sheet; no point ends lifted
    // less along its own normal than it asked (a tucked top laid under the band would come through it).
    const { deg, nb } = neighbours(m);
    for (let r = 0; r < rounds; r++) {
      const D2 = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const k = deg[i + 1] - deg[i];
        for (let d = 0; d < 3; d++) {
          let a = 0;
          for (let e = deg[i]; e < deg[i + 1]; e++) a += D[nb[e] * 3 + d];
          D2[i * 3 + d] = k ? D[i * 3 + d] * 0.5 + (a / k) * 0.5 : D[i * 3 + d];
        }
      }
      D = D2;
    }
    for (let i = 0; i < n; i++) {
      const v = near[i];
      if (v < 0 || push[i] <= 0) continue;
      let along = 0;
      for (let k = 0; k < 3; k++) along += D[i * 3 + k] * normals[v * 3 + k];
      const need = push[i] - along;
      if (need > 0) for (let k = 0; k < 3; k++) D[i * 3 + k] += need * normals[v * 3 + k];
    }
  }
  for (let i = 0; i < P.length; i++) P[i] += D[i];
}

/**
 * Cloth beside a shoe moves with it: its skin is mixed with the nearest shoe point's, fully up to the shoe's top and
 * fading out over 3 cm above it, so a bending ankle doesn't swing the shoe's collar through the hem.
 */
function followShoes(m: PolyMesh, shoe: PolyMesh) {
  const P = m.positions, S = shoe.positions, sk = m.skin!, ss = shoe.skin!, fade = 0.3;
  let top = -Infinity;
  for (let i = 1; i < S.length; i += 3) top = Math.max(top, S[i]);
  const acc = new Map<number, number>();
  let grid: VertexGrid | undefined;
  for (let i = 0; i < P.length / 3; i++) {
    const y = P[i * 3 + 1];
    if (y > top + fade) continue;
    grid ??= new VertexGrid(S, () => true);
    const near = grid.closest(P[i * 3], y, P[i * 3 + 2], 1);  // none more than 1 dm from the shoe
    if (!near) continue;
    const best = near.v;
    const f = Math.min(1, Math.max(0, (top + fade - y) / fade));
    acc.clear();
    for (let q = 0; q < 4; q++) {
      if (sk.w[i * 4 + q]) acc.set(sk.j[i * 4 + q], (acc.get(sk.j[i * 4 + q]) ?? 0) + sk.w[i * 4 + q] * (1 - f));
      if (ss.w[best * 4 + q]) acc.set(ss.j[best * 4 + q], (acc.get(ss.j[best * 4 + q]) ?? 0) + ss.w[best * 4 + q] * f);
    }
    blendInfluences(acc, sk.j, sk.w, i * 4);
  }
}

export function textureFiles(mesh: MeshData): string[] {
  return [...new Set(mesh.materials.flatMap((m) => [m.map, m.normalMap, m.roughnessMap].filter((x): x is string => !!x)))];
}

/** The character without its held weapon (the weapon parts are the last mesh groups). */
export function meshWithoutWeapon(ch: Character): MeshData {
  const n = ch.weapon?.parts.length ?? 0;
  return n ? pickGroups(ch.mesh, (g) => g < ch.mesh.groups.length - n) : ch.mesh;
}

/** The held weapon as a standalone prop in WeaponR socket space: attach it to that bone with zero offset. */
export function weaponPropMesh(ch: Character): MeshData | undefined {
  if (!ch.weapon) return undefined;
  const asm = new MeshAssembler();
  for (const wp of ch.weapon.parts) {
    const P = wp.mesh.positions, positions = new Float32Array(P.length);
    for (let i = 0; i < P.length; i += 3) positions.set(qrot(ch.weapon.rot, [P[i], P[i + 1], P[i + 2]]), i);
    asm.add({ ...wp.mesh, positions, skin: undefined }, wp.material);
  }
  return asm.build();
}
