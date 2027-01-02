/** Attach a data-only head in the same model space as the morphed body, before posing and export. */
import type { AssetLibrary } from '../assets';
import { compact, type PolyMesh } from '../geometry';
import { smoothstep, type Vec3 } from '../math';
import { encodePNG } from '../garments/textures';
import type { Material } from '../mesh';
import { fromBase64, type HeadPart, type HeadVariant } from './format';
import { recolourHead } from './head-paint';
import { hairParts, headDesign, headShapeValue, type HeadPicks, type LoadedHead } from './heads';

type Joint = (key: string) => Vec3;
type Part = [PolyMesh, Material];

// These sit on the human face and skull. Keep the selections in the recipe for switching back.
export const humanHeadwear = new Set([
  'sunglasses', 'sunglasses_sleek', 'aviators', 'earpiece', 'headphones', 'clown_face', 'face_mask', 'gele', 'beret',
  'feather_headband', 'bead_headband', 'fila_cap', 'helmet', 'open_face_helmet', 'visor', 'goggles', 'cowboy_hat',
]);

/** Extend the actual open neckline into the skull. Its rim is oblique and changes with build and detail. */
function extendNeck(m: PolyMesh, joint: Joint, bone: number, taper: boolean): PolyMesh {
  const anchor = joint('head____head'),
    base = joint('neck01____head'),
    n = m.positions.length / 3;
  const cut = base[1] + 0.1 * (anchor[1] - base[1]);
  const floor = base[1] - 0.35 * (anchor[1] - base[1]);
  const boundary = new Map<number, [number, number]>();
  for (let f = 0, offset = 0; f < m.faceSizes.length; offset += m.faceSizes[f++]) {
    const count = m.faceSizes[f];
    for (let j = 0; j < count; j++) {
      const a = m.faceVerts[offset + j],
        b = m.faceVerts[offset + ((j + 1) % count)];
      if (m.positions[a * 3 + 1] <= floor || m.positions[b * 3 + 1] <= floor) continue;
      const edge = Math.min(a, b) * n + Math.max(a, b);
      if (!boundary.delete(edge)) boundary.set(edge, [a, b]);
    }
  }
  // On some builds the front of the ring dips below the neck joint. Trace from
  // an upper edge back to another upper edge, leaving lower clothing cuts alone.
  const starts = new Set<number>();
  const lower = new Map<number, number>();
  for (const [id, [a, b]] of boundary) {
    if (m.positions[a * 3 + 1] > cut && m.positions[b * 3 + 1] > cut) starts.add(a);
    else {
      boundary.delete(id);
      lower.set(a, b);
    }
  }
  const rim = [...boundary.values()];
  for (const [, end] of boundary.values()) {
    if (starts.has(end)) continue;
    const path: [number, number][] = [];
    let v = end;
    while (lower.has(v) && !starts.has(v)) {
      const next = lower.get(v)!;
      lower.delete(v);
      path.push([v, next]);
      v = next;
    }
    if (starts.has(v)) rim.push(...path);
  }
  const positions = [...m.positions],
    sizes = [...m.faceSizes],
    indices = [...m.faceVerts], uv = [...m.faceUVs];
  if (taper) for (let i = 0; i < positions.length; i += 3) {
    const t = smoothstep(base[1] - 0.24, cut + 0.18, positions[i + 1]);
    positions[i] += (anchor[0] - positions[i]) * 0.14 * t;
  }
  const end = new Map<number, number>();
  const extend = (a: number) => {
    if (!end.has(a)) {
      end.set(a, positions.length / 3);
      positions.push(
        positions[a * 3] * 0.81,
        anchor[1] + 0.08 * (anchor[1] - base[1]),
        0.74 * m.positions[a * 3 + 2] + 0.26 * anchor[2]
      );
    }
    return end.get(a)!;
  };
  // Continue the existing skin UV at each side of a seam.
  const rimUV = new Map<number, number>();
  for (let c = 0; c < m.faceVerts.length; c++) rimUV.set(m.faceVerts[c], m.faceUVs[c]);
  for (const [a, b] of rim) {
    sizes.push(4);
    indices.push(b, a, extend(a), extend(b));
    uv.push(rimUV.get(b)!, rimUV.get(a)!, rimUV.get(a)!, rimUV.get(b)!);
  }
  let skin;
  if (m.skin && bone >= 0) {
    const j = new Uint16Array(4 * (n + end.size)),
      w = new Float32Array(j.length);
    j.set(m.skin.j);
    w.set(m.skin.w);
    for (const v of end.values()) {
      j[4 * v] = bone;
      w[4 * v] = 1;
    }
    skin = { j, w };
  }
  return {
    ...m,
    positions: Float32Array.from(positions),
    faceSizes: Uint8Array.from(sizes),
    faceVerts: Uint32Array.from(indices),
    faceUVs: Uint32Array.from(uv),
    skin,
  };
}

/** Keep the ordinary skin and its UVs unless the style supplies a matching skin colour (its own, or the one chosen for it).
 * A small ramp adds contact shade under the jaw even when scene lighting is disabled. */
export function fitNeck(lib: AssetLibrary, body: PolyMesh, variant: HeadVariant, joint: Joint, bone: number, skin: Material, skinColor = variant.skinColor): Part[] {
  const mesh = extendNeck(body, joint, bone, !!variant.unlit);
  if (!skinColor) return [[mesh, skin]];
  const material: Material = {
    name: 'Skin', color: skinColor, roughness: 1, metalness: 0, alpha: 'opaque', doubleSided: false,
  };
  const split = body.faceSizes.length;
  if (!variant.unlit || mesh.faceSizes.length === split) return [[mesh, material]];

  // The extension appends quads. Share the tapered rim positions but keep the body's UVs and weights.
  const torso = { ...body, positions: mesh.positions.subarray(0, body.positions.length) };
  const band = compact(mesh, (face) => face >= split);
  const ramp = 'packs/neck-shade.png';
  if (!lib.hasTexture(ramp)) {
    const rgba = Uint8Array.from({ length: 64 * 4 }, (_, i) => 255 - Math.round([34, 73, 82, 0][i % 4] * Math.floor(i / 4) / 63));
    lib.registerTexture(ramp, encodePNG(64, 1, rgba, false));
  }
  const anchor = joint('head____head'), jaw = joint('jaw____tail');
  const size = joint('head____tail')[1] - jaw[1];
  band.uvs = new Float32Array(band.positions.length / 3 * 2);
  band.faceUVs = band.faceVerts;
  for (let i = 0, j = 0; i < band.positions.length; i += 3, j += 2) {
    const y = band.positions[i + 1] - jaw[1] - 0.45 * Math.abs(band.positions[i] - anchor[0]);
    band.uvs[j] = (0.5 + 63 * smoothstep(-0.23 * size, 0, y)) / 64;
    band.uvs[j + 1] = 0.5;
  }
  return [[torso, material], [band, { ...material, name: 'Neck', unlit: true, map: ramp }]];
}

function applyOffsets(dest: Float32Array, changes: number[], scale: number) {
  for (let i = 0; i < changes.length; i += 4)
    for (let k = 0; k < 3; k++) dest[changes[i] * 3 + k] += changes[i + k + 1] * scale;
}

export function fitHead(lib: AssetLibrary, style: LoadedHead, body: 'male' | 'female', joint: Joint, bone: number,
  names: string[], weights: number[], animate: boolean, values?: Record<string, number>, picks: HeadPicks = {}) {
  const { variant, hair, face, colors } = headDesign(style, body, picks);
  const anchor = joint('head____head'), top = joint('head____tail');
  const origin = [anchor[0], top[1], anchor[2]], unit = top[1] - joint('jaw____tail')[1];
  const painted = `packs/head_${style.pack.serial}_${style.id.replace('/', '_')}_${body}`;
  const tint = Object.entries(colors).map(([area, color]) => `_${area}${color.slice(1)}`).join('');
  const atlas = `${painted}${tint}.png`;
  if (variant.texture && !lib.hasTexture(atlas)) {
    const png = fromBase64(variant.texture);
    lib.registerTexture(atlas, tint ? recolourHead(png, variant.areas ?? {}, colors) : png);
  }
  const moves = face?.variants[body]?.moves, faceMorphs = face?.variants[body]?.morphs;
  let crown = top[1];
  // The face takes the face style's moves and the shape sliders; a hair cut's parts are drawn as made.
  const build = (part: HeadPart, index?: number): Part => {
    const positions = Float32Array.from(part.positions, (v, i) => origin[i % 3] + unit * v);
    if (index !== undefined) {
      if (moves) applyOffsets(positions, moves[index], unit);
      for (const shape of variant.shapes ?? []) {
        const value = headShapeValue(shape, values);
        if (value) applyOffsets(positions, shape.deltas[index], value * unit);
      }
    }
    const count = positions.length / 3;
    for (let i = 1; i < positions.length; i += 3) crown = Math.max(crown, positions[i]);
    const skin = bone < 0 ? undefined : { j: new Uint16Array(4 * count), w: new Float32Array(4 * count) };
    if (skin) for (let i = 0; i < count; i++) { skin.j[i * 4] = bone;skin.w[i * 4] = 1; }
    // A face style's changes to the expression targets add to the part's own.
    const targets = [part.morphs, index === undefined ? undefined : faceMorphs?.[index]].filter((t) => t !== undefined);
    const morphs = animate && targets.length ? names.map(() => new Float32Array(positions.length)) : undefined;
    for (const [name, changes] of targets.flatMap((t) => Object.entries(t))) {
      const s = names.indexOf(name);
      if (s < 0 || (!animate && !weights[s])) continue;
      const dest = morphs ? morphs[s] : positions, scale = unit * (animate ? 1 : weights[s]);
      applyOffsets(dest, changes, scale);
    }
    const faceVerts = Uint32Array.from(part.indices);
    const mesh: PolyMesh = {
      positions, skin, morphs, faceVerts, faceUVs: faceVerts,
      faceSizes: new Uint8Array(faceVerts.length / 3).fill(3),
      uvs: part.uvs ? Float32Array.from(part.uvs) : new Float32Array(2 * count),
    };
    return [mesh, {
      name: `Head · ${part.name}`, color: part.color, map: part.uvs && variant.texture ? atlas : undefined,
      roughness: 1, metalness: 0, alpha: 'opaque', doubleSided: true, unlit: variant.unlit,
    }];
  };
  const parts = [...variant.parts.map((part, index) => build(part, index)), ...hairParts(hair, body).map((part) => build(part))];
  return { parts, crown };
}
