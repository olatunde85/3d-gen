/**
 * Garment meshes for packs: an OBJ or glTF/GLB file of a garment worn by one of Ara's bodies (as `ara3d pack body`
 * writes it), read into the faces, points and UVs that fitGarment takes. Runs in Node and browsers.
 */
import type { GarmentMesh } from '../../core/packs/fit-garment';

export const GARMENT_FILE_TYPES = ['obj', 'glb', 'gltf'] as const;
const ext = (name: string) => /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase() ?? '';

/** An OBJ file's faces (triangles and quads; larger polygons are split into triangles), points and UVs. */
export function readObj(text: string, name = 'The OBJ file'): GarmentMesh {
  const P: number[] = [], T: number[] = [], sizes: number[] = [], verts: number[] = [], uvs: number[] = [];
  let missingUv = false;
  for (const line of text.split('\n')) {
    const p = line.trim().split(/\s+/);
    if (p[0] === 'v') P.push(+p[1], +p[2], +p[3]);
    else if (p[0] === 'vt') T.push(+p[1], +p[2]);
    else if (p[0] === 'f') {
      const corners = p.slice(1).map((c) => {
        const [v, t] = c.split('/').map((x) => (x ? Number(x) : NaN));
        const vi = v < 0 ? P.length / 3 + v : v - 1, ti = t < 0 ? T.length / 2 + t : t - 1;
        if (!Number.isInteger(vi) || vi < 0 || vi >= P.length / 3) throw Error(`${name}: a face uses a point the file doesn't have.`);
        if (!Number.isInteger(ti) || ti < 0 || ti >= T.length / 2) missingUv = true;
        return [vi, ti] as const;
      });
      if (corners.length < 3) continue;
      const add = (cs: (readonly [number, number])[]) => { sizes.push(cs.length); for (const [v, t] of cs) { verts.push(v); uvs.push(t); } };
      if (corners.length <= 4) add(corners);
      else for (let k = 1; k + 1 < corners.length; k++) add([corners[0], corners[k], corners[k + 1]]);
    }
  }
  if (!sizes.length) throw Error(`${name} has no faces.`);
  if (missingUv) throw Error(`${name} has faces without UVs: unwrap the garment (give it texture coordinates) and export it again.`);
  for (const x of P) if (!Number.isFinite(x)) throw Error(`${name} has a point that isn't a number.`);
  return { positions: Float32Array.from(P), faceSizes: Uint8Array.from(sizes), faceVerts: Uint32Array.from(verts), uvs: Float32Array.from(T), faceUVs: Uint32Array.from(uvs) };
}

/** A glTF or GLB file's meshes, merged in their places in the scene. */
async function readGltf(bytes: Uint8Array, name: string): Promise<GarmentMesh> {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const { Vector3 } = await import('three');
  const data = ext(name) === 'gltf' ? new TextDecoder().decode(bytes) : bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  let scene;
  try { scene = (await new GLTFLoader().parseAsync(data, '')).scene; } catch (error) { throw Error(`${name} couldn't be read as glTF: ${(error as Error).message}`); }
  scene.updateMatrixWorld(true);
  // glTF's UVs start at the image's top left, Ara's (as OBJ's) at its bottom left.
  const P: number[] = [], T: number[] = [], verts: number[] = [];
  const v = new Vector3();
  scene.traverse((o) => {
    const mesh = o as import('three').Mesh;
    if (!mesh.isMesh) return;
    const g = mesh.geometry, pos = g.attributes.position, uv = g.attributes.uv;
    if (!uv) throw Error(`${name}: the mesh "${mesh.name || 'unnamed'}" has no UVs. Unwrap the garment and export it again.`);
    const base = P.length / 3;
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld); P.push(v.x, v.y, v.z); T.push(uv.getX(i), 1 - uv.getY(i)); }
    const idx = g.index;
    for (let i = 0; i < (idx ? idx.count : pos.count); i++) verts.push(base + (idx ? idx.getX(i) : i));
  });
  if (!verts.length) throw Error(`${name} has no meshes.`);
  // glTF points carry their own UVs, so seams are separate points: weld them, keeping the UVs per corner.
  const key = new Map<string, number>(), weld: number[] = [], WP: number[] = [];
  for (let i = 0; i < P.length / 3; i++) {
    const k = `${Math.round(P[i * 3] * 1e5)},${Math.round(P[i * 3 + 1] * 1e5)},${Math.round(P[i * 3 + 2] * 1e5)}`;
    let w = key.get(k);
    if (w === undefined) { w = WP.length / 3;key.set(k, w);WP.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); }
    weld.push(w);
  }
  return {
    positions: Float32Array.from(WP), faceSizes: new Uint8Array(verts.length / 3).fill(3),
    faceVerts: Uint32Array.from(verts, (i) => weld[i]), uvs: Float32Array.from(T), faceUVs: Uint32Array.from(verts),
  };
}

/** Reads a garment file: OBJ, glTF or GLB, in metres. */
export async function readGarmentFile(bytes: Uint8Array, name: string): Promise<GarmentMesh> {
  const type = ext(name);
  if (type === 'obj') return readObj(new TextDecoder().decode(bytes), name);
  if (type === 'glb' || type === 'gltf') return readGltf(bytes, name);
  throw Error(`${name}: a garment is an OBJ, glTF or GLB file.`);
}
