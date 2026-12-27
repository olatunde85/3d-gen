/**
 * Characters from other tools: a rigged humanoid model (GLB/glTF or FBX, loaded with three.js) turned into an Ara
 * Character, its mesh, skeleton and face shapes in Ara's own form. Its matched bones take Ara's (Mixamo's) names and
 * Ara's bone frames, so every Ara animation and content pack plays on it, and the viewer, Studio and the GLB and FBX
 * exporters use it like a character built by Ara.
 *
 * The model is turned upright and facing +Z, measured in metres, stood on the floor and centred over its hips. Bones
 * Ara doesn't animate (hair, tails, accessories) are kept and follow their parents.
 */
import { ARM_HANG, armHangFor } from '../../core/rig/arm-hang';
import { heldItemsFor } from '../../core/rig/held';
import { BufferAttribute, DoubleSide, Matrix3, Vector3, type BufferGeometry, type Material as ThreeMaterial, type Mesh, type Object3D, type SkinnedMesh, type Texture } from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Vec3 } from '../../core/math';
import type { Character } from '../../core/human';
import type { Material, MeshData, MeshGroup } from '../../core/mesh';
import { DEFAULT_PARAMS, type HumanParams } from '../../core/params';
import { placeBones, type Rig } from '../../core/rig/rig';
import { boneMapFor, plainJointName } from '../anim/take-three';
import { qfromTo, qmul, qrot, type Q } from '../../core/anim/quat';
import { FACE_SHAPE_NAMES } from '../../core/face';

/** Bones of Ara's game rig that a model's bones can take the names of (Mixamo's names), beyond the animated ones. */
const RIG_NAMES = new Set([
  'Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'HeadTop_End', 'Jaw',
  ...['Left', 'Right'].flatMap((s) => [
    'Eye', 'Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase', 'Toe_End',
    ...['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].flatMap((f) => [1, 2, 3, 4].map((k) => `Hand${f}${k}`)),
  ].map((n) => s + n)),
]);
/** Joints Ara adds or uses for props; a model bone with one of these names is renamed so it can't be mistaken. */
const RESERVED = /^(WeaponR|Parcel|Broom|BagL|Phone|Camera|Dumbbell[LR]|Kettlebell|Barbell)$/;
/** Character Creator (CC4) and VRM face shapes for Ara's, first set found wins; a set's shapes are added together. */
const FACE_ALIASES: Record<string, string[][]> = {
  eyeBlinkLeft: [['Eye_Blink_L'], ['vrm_blink_l'], ['vrm_blinkleft'], ['vrm_blink']], eyeBlinkRight: [['Eye_Blink_R'], ['vrm_blink_r'], ['vrm_blinkright'], ['vrm_blink']], eyeWideLeft: [['Eye_Wide_L']], eyeWideRight: [['Eye_Wide_R']],
  eyeSquintLeft: [['Eye_Squint_L']], eyeSquintRight: [['Eye_Squint_R']], browDownLeft: [['Brow_Drop_L']], browDownRight: [['Brow_Drop_R']],
  browInnerUp: [['Brow_Raise_Inner_L', 'Brow_Raise_Inner_R']], browOuterUpLeft: [['Brow_Raise_Outer_L']], browOuterUpRight: [['Brow_Raise_Outer_R']],
  jawOpen: [['Jaw_Open'], ['vrm_a'], ['vrm_aa']], mouthSmile: [['Mouth_Smile_L', 'Mouth_Smile_R'], ['vrm_joy'], ['vrm_happy']], mouthFrown: [['Mouth_Frown_L', 'Mouth_Frown_R'], ['vrm_sorrow'], ['vrm_sad']],
  mouthPucker: [['Mouth_Pucker_Up_L', 'Mouth_Pucker_Up_R', 'Mouth_Pucker_Down_L', 'Mouth_Pucker_Down_R'], ['Mouth_Pucker']],
  mouthPress: [['Mouth_Press_L', 'Mouth_Press_R']], mouthStretch: [['Mouth_Stretch_L', 'Mouth_Stretch_R']],
  noseSneerLeft: [['Nose_Sneer_L']], noseSneerRight: [['Nose_Sneer_R']], mouthUpperUp: [['Mouth_Up_Upper_L', 'Mouth_Up_Upper_R']],
  viseme_PP: [['V_Explosive']], viseme_FF: [['V_Dental_Lip']], viseme_TH: [['V_Tongue_Out']], viseme_DD: [['V_Tongue_up']], viseme_kk: [['V_Tongue_Raise']],
  viseme_CH: [['V_Affricate'], ['vrm_i'], ['vrm_ih']], viseme_SS: [['V_Tight'], ['vrm_i'], ['vrm_ih']], viseme_nn: [['V_Tongue_up'], ['vrm_e'], ['vrm_ee']], viseme_RR: [['V_Tight_O'], ['vrm_o'], ['vrm_oh']],
  viseme_aa: [['V_Open'], ['vrm_a'], ['vrm_aa']], viseme_E: [['V_Wide'], ['vrm_e'], ['vrm_ee']], viseme_I: [['V_Wide'], ['vrm_i'], ['vrm_ih']], viseme_O: [['V_Tight_O'], ['vrm_o'], ['vrm_oh']], viseme_U: [['V_Tight_O'], ['vrm_u'], ['vrm_ou']],

};

/** Largest model file the converter takes, in bytes (the command line's limit; the website sets its own, lower one). */
export const MAX_MODEL_SIZE = 200e6;

export interface ModelOptions {
  /** The character's name (file names on export). */
  name: string;
  /**
   * Turns a texture into PNG or JPEG bytes (browsers draw it to a canvas); without it, textures are left out. `exact`:
   * a texture whose every value matters (a normal map, or colours with see-through parts), best kept lossless.
   */
  encodeTexture?: (texture: Texture, exact: boolean) => Promise<EncodedTexture | undefined>;
  /** Prefix for the texture names this character registers (unique per character). */
  textureKey: string;
  /** Joint name -> Ara bone name, for skeletons Ara doesn't recognise. */
  bones?: Record<string, string>;
  /** The file's format: glTF puts texture coordinates' origin at the top left, FBX (and Ara) at the bottom left. */
  format: 'gltf' | 'fbx';
  /** Reports each stage, for a loading message. */
  progress?: (label: string) => void;
  /** Colour tints by lower-case material name (Unity's .mat files beside the model), sRGB 0..1. */
  tints?: ReadonlyMap<string, [number, number, number]>;
}

/**
 * The colour tints of Unity material files (text .mat, as asset packages ship them), by material name: Unity keeps a
 * model's material colours there, not in its FBX (grey hair textures made dark by the material, for one).
 */
export function unityTints(files: ReadonlyMap<string, Uint8Array>): Map<string, { color: [number, number, number]; file: string }> {
  const out = new Map<string, { color: [number, number, number]; file: string }>();
  for (const [name, bytes] of files) {
    if (!name.endsWith('.mat')) continue;
    const text = new TextDecoder().decode(bytes.subarray(0, 200_000));
    const own = /m_Name:\s*(.+)/.exec(text)?.[1].trim(), c = /- _Color:\s*\{r:\s*([-\d.e]+),\s*g:\s*([-\d.e]+),\s*b:\s*([-\d.e]+)/.exec(text);
    if (own && c) out.set(own.toLowerCase(), { color: [Number(c[1]), Number(c[2]), Number(c[3])].map((v) => Math.max(0, Math.min(1, v))) as [number, number, number], file: name });
  }
  return out;
}

/** A texture's file, and how see-through it is: not at all, with hard edges (cut-outs), or with soft edges. */
export interface EncodedTexture { bytes: Uint8Array; type: 'png' | 'jpg'; alpha?: 'none' | 'cutout' | 'soft' }

export interface ImportedCharacter {
  character: Character;
  /** Textures to register with the asset library under these names, before the character is shown or exported. */
  textures: [string, Uint8Array][];
  /** What was found: bones, the ones Ara animates, face shapes and anything left out. */
  report: { bones: number; animated: number; faceShapes: string[]; restPose: 'A' | 'T'; height: number; notes: string[]; /** Files beside the model it used (its textures). */ files?: string[] };
}

const v3 = (v: Vector3): Vec3 => [v.x, v.y, v.z];
const isSkinned = (o: Object3D): o is SkinnedMesh => (o as SkinnedMesh).isSkinnedMesh === true;
const isMesh = (o: Object3D): o is Mesh => (o as Mesh).isMesh === true;

/** The rotation that stands a body up (+Y) with its left side towards +X, so it faces +Z (as Ara's characters do). */
function uprightRotation(up: Vec3, left: Vec3): Q {
  const axis = [0, 1, 2].reduce((a, d) => (Math.abs(up[d]) > Math.abs(up[a]) ? d : a), 0), vertical: Vec3 = [0, 0, 0];
  vertical[axis] = Math.sign(up[axis]) || 1;
  const stand = qfromTo(vertical, [0, 1, 0]), side = qrot(stand, left), h = Math.hypot(side[0], side[2]) || 1;
  return qmul(qfromTo([side[0] / h, 0, side[2] / h], [1, 0, 0]), stand);
}

/** A three.js colour as Ara's sRGB hex. */
const hex = (c?: { getHexString(): string }) => `#${c?.getHexString() ?? 'cccccc'}`;

/**
 * Turns a loaded model into an Ara character. Throws, saying what to do, for a model without a skeleton or one whose
 * skeleton can't drive a whole body.
 */
export async function characterFromModel(root: Object3D, options: ModelOptions): Promise<ImportedCharacter> {
  root.updateMatrixWorld(true);
  options.progress?.('Matching the skeleton');
  const notes: string[] = [];
  const skinned: SkinnedMesh[] = [], rigid: Mesh[] = [];
  root.traverse((o) => { if (!o.visible) return;if (isSkinned(o)) skinned.push(o);else if (isMesh(o)) rigid.push(o); });
  if (!skinned.length) throw Error('This model has no skeleton, so it can\'t be animated. Rig it first with Ara\'s Rig your character (ara3dgen.com/tools/rig-a-character/) or Mixamo\'s free auto-rigger, then open it again.');

  // Every bone of every skin, once: meshes can carry their own copies of the skeleton, merged by name. The model is
  // read as three.js shows it, in the pose it was saved in (its rest pose).
  const bones: Object3D[] = [], byBoneName = new Map<string, Object3D>(), same = new Map<Object3D, Object3D>();
  for (const mesh of skinned) for (const bone of mesh.skeleton.bones) {
    if (same.has(bone)) continue;
    const first = byBoneName.get(bone.name);
    if (first) { same.set(bone, first);continue; }
    byBoneName.set(bone.name, bone);same.set(bone, bone);bones.push(bone);
  }
  // The hierarchy goes by name: a bone's parent is the nearest bone above it with another name (copies of the
  // skeleton can be nested inside each other, Head under Head, as some FBX exports have), as its one shared copy.
  const parentOf = (b: Object3D) => { let p = b.parent;while (p && (!same.has(p) || p.name === b.name)) p = p.parent;return p ? same.get(p) : undefined; };
  const map = boneMapFor(bones.map((b) => b.name), options.bones, (name) => { const b = byBoneName.get(name);const p = b && parentOf(b);return p?.name; },
    (name) => { const b = byBoneName.get(name);return b && v3(new Vector3().setFromMatrixPosition(b.matrixWorld)); });
  const aranames = new Map<Object3D, string>(), used = new Set<string>();
  for (const b of bones) {
    const mapped = map[b.name] ?? (RIG_NAMES.has(plainJointName(b.name)) ? plainJointName(b.name) : undefined);
    if (mapped && !used.has(mapped)) { aranames.set(b, mapped);used.add(mapped); }
  }
  for (const b of bones) {
    if (aranames.has(b)) continue;
    let name = plainJointName(b.name) || 'Bone';
    if (RIG_NAMES.has(name) || RESERVED.test(name)) name = `${name}_model`;
    for (let n = 2; used.has(name); n++) name = `${plainJointName(b.name)}_${n}`;
    aranames.set(b, name);used.add(name);
  }

  // Stand it up, facing +Z, in metres, feet on the floor and centred over the hips.
  const at = (o: Object3D) => v3(new Vector3().setFromMatrixPosition(o.matrixWorld));
  const byName = (g: string) => bones.find((b) => aranames.get(b) === g)!;
  const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const turn = uprightRotation(sub(at(byName('Head')), at(byName('Hips'))), sub(at(byName('LeftUpLeg')), at(byName('RightUpLeg'))));
  const place = (p: Vec3) => qrot(turn, p);

  // The mesh: skinned meshes with their weights, and meshes fixed to a bone (glasses, hats) weighted to it.
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], joints: number[] = [], weights: number[] = [];
  const groups = new Map<number, number[]>(), materials: Material[] = [], textures: [string, Uint8Array][] = [];
  const morphs = new Map<string, Map<number, Vec3>>();
  const materialIndex = new Map<ThreeMaterial, number>(), textureNames = new Map<Texture, string>();
  let missingTextures = 0;
  const boneIndex = new Map<Object3D, number>(); // filled once the bones are ordered (below)
  // A body bone outside its limb's chain (a foot held by an IK control) hangs from the bone it belongs to, so it moves
  // with the leg; the animation puts it where the foot goes.
  const BELONGS: Record<string, string> = { Foot: 'Leg', Leg: 'UpLeg', Hand: 'ForeArm', ForeArm: 'Arm' };
  const hangFrom = (b: Object3D) => {
    const name = aranames.get(b)!, part = /^(Left|Right)(Foot|Leg|Hand|ForeArm)$/.exec(name);
    const own = parentOf(b), want = part && byName(part[1] + BELONGS[part[2]]);
    if (want && want !== b) { let p = own;while (p && p !== want) p = parentOf(p);if (!p) return want; }
    return own;
  };
  const ordered: Object3D[] = [];
  const visit = (b: Object3D) => { ordered.push(b);for (const c of bones.filter((x) => hangFrom(x) === b)) visit(c); };
  for (const b of bones.filter((x) => !hangFrom(x))) visit(b);
  ordered.forEach((b, i) => boneIndex.set(b, i));

  const textureAlpha = new Map<string, EncodedTexture['alpha']>();
  async function textureName(texture: Texture | null | undefined, exact: boolean): Promise<string | undefined> {
    if (!texture || !options.encodeTexture) return undefined;
    if (textureNames.has(texture)) return textureNames.get(texture);
    const encoded = await options.encodeTexture(texture, exact).catch(() => undefined);
    if (!encoded) { missingTextures++;return undefined; }
    const name = `${options.textureKey}-${textureNames.size}.${encoded.type}`;
    textureNames.set(texture, name);textures.push([name, encoded.bytes]);textureAlpha.set(name, encoded.alpha);
    return name;
  }
  /** A material's index, or -1 for one that can never be seen (fully see-through without a texture, such as the
   * empty occlusion layers some tools put over the eyes): its surfaces are left out. */
  async function materialOf(m: ThreeMaterial): Promise<number> {
    if (materialIndex.has(m)) return materialIndex.get(m)!;
    const see = m as ThreeMaterial & { map?: Texture | null; alphaMap?: Texture | null };
    if (!m.visible || (!see.map && !see.alphaMap && (m.opacity <= 0.001 || (m.alphaTest > 0 && m.opacity < m.alphaTest)) && (m.transparent || m.alphaTest > 0))) { materialIndex.set(m, -1);return -1; }
    const s = m as ThreeMaterial & { color?: { getHexString(): string }; map?: Texture | null; normalMap?: Texture | null; roughness?: number; metalness?: number; shininess?: number; emissive?: { getHexString(): string; r: number; g: number; b: number }; alphaTest: number };
    const roughness = s.roughness ?? (s.shininess !== undefined ? Math.max(0.2, Math.min(1, 1 - Math.sqrt(s.shininess / 100))) : 0.8);
    const grey = (c?: { r: number; g: number; b: number }) => !!c && Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) < 0.02;
    const glow = s as { emissiveMap?: Texture | null };
    const material: Material = {
      name: (m.name || `Material ${materials.length + 1}`).slice(0, 60), color: s.map ? '#ffffff' : hex(s.color), roughness, metalness: s.metalness ?? 0,
      alpha: m.transparent ? 'blend' : s.alphaTest > 0 ? 'mask' : 'opaque', doubleSided: m.side === DoubleSide,
      // A flat glow over a textured surface is an exporter's leftover (it washes the texture out); a glow with its own
      // texture, or on an untextured surface, is meant.
      ...(s.emissive && s.emissive.r + s.emissive.g + s.emissive.b > 0.02 && (!s.map || glow.emissiveMap) ? { emissive: hex(s.emissive) } : {}),
      // GLTFLoader decodes KHR_materials_unlit as a basic material.
      ...('isMeshBasicMaterial' in m && m.isMeshBasicMaterial ? { unlit: true } : {}),
      ...(m.transparent && m.opacity < 1 ? { opacity: m.opacity } : {}),
    };
    // A texture keeps a colour tint, as three.js shows it; a light grey one is a default left over (FBX's 0.8 grey),
    // a dark one is meant (dark hair over a pale strand texture). A Unity material file's colour, given beside the
    // model, is the one the model was made with.
    const tone = s.color as unknown as { r: number; g: number; b: number } | undefined;
    if (s.map && s.color && s.color.getHexString() !== 'ffffff' && !(grey(tone) && Math.min(tone!.r, tone!.g, tone!.b) > 0.1)) material.color = hex(s.color);
    const tint = options.tints?.get(m.name.toLowerCase());
    if (tint) material.color = `#${tint.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;
    const map = await textureName(s.map, material.alpha !== 'opaque'), normal = await textureName(s.normalMap, true);
    if (map) material.map = map;
    // glTF's metal and roughness texture (both in one: roughness in G, metal in B), kept, as the metal setting only
    // scales it: without it a model made mostly of cloth with metal parts would be metal all over.
    const mr = s as { roughnessMap?: Texture | null; metalnessMap?: Texture | null };
    if (mr.roughnessMap && mr.roughnessMap === mr.metalnessMap) { const rough = await textureName(mr.roughnessMap, true);if (rough) material.roughnessMap = rough; }
    // An opaque material whose texture has see-through parts (eyelashes, brows, hair cards): cut out, or blended where its edges are soft.
    const seeThrough = map && textureAlpha.get(map);
    if (material.alpha === 'opaque' && seeThrough === 'cutout') material.alpha = 'mask';
    if (material.alpha === 'opaque' && seeThrough === 'soft') material.alpha = 'blend';
    if (normal) material.normalMap = normal;
    materials.push(material);materialIndex.set(m, materials.length - 1);
    return materials.length - 1;
  }

  async function addMesh(mesh: Mesh, skin?: SkinnedMesh) {
    const g = mesh.geometry as BufferGeometry, pos = g.getAttribute('position'), nor = g.getAttribute('normal'), uv = g.getAttribute('uv');
    if (!pos) return;
    const base = positions.length / 3, world = mesh.matrixWorld, normalM = new Matrix3().getNormalMatrix(world);
    const holder = skin ? undefined : (() => { let p: Object3D | null = mesh.parent;while (p && !same.has(p)) p = p.parent;return p && same.get(p); })();
    const p = new Vector3(), n = new Vector3(), q = new Vector3();
    /** Where a point of the mesh (in its own space) shows in the world: skinned by its bones as displayed. */
    const shown = (i: number, local: Vector3) => (skin ? skin.applyBoneTransform(i, local) : local).applyMatrix4(world);
    // Only the vertices its visible triangles use: meshes often share one vertex list, each using a part of it (a
    // GLB's primitives), and some files carry vertices nothing uses.
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const index = g.getIndex(), count = index ? index.count : pos.count;
    const ranges = g.groups.length ? g.groups : [{ start: 0, count, materialIndex: 0 }];
    const kept = new Int32Array(pos.count).fill(-1), order: number[] = [], triangles: [number, number[]][] = [];
    for (const r of ranges) {
      const mi = await materialOf(mats[r.materialIndex ?? 0] ?? mats[0]);
      if (mi < 0) continue;
      const list: number[] = [];
      for (let k = r.start; k < Math.min(count, r.start + r.count); k++) {
        const v = index ? index.getX(k) : k;
        if (kept[v] < 0) { kept[v] = order.length;order.push(v); }
        list.push(base + kept[v]);
      }
      triangles.push([mi, list]);
    }
    const si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
    for (const i of order) {
      shown(i, p.fromBufferAttribute(pos, i));
      positions.push(...place(v3(p)));
      if (nor && skin) { shown(i, q.fromBufferAttribute(pos, i).addScaledVector(n.fromBufferAttribute(nor, i), 0.01));normals.push(...qrot(turn, v3(q.sub(p).normalize()))); }
      else if (nor) { n.fromBufferAttribute(nor, i).applyMatrix3(normalM).normalize();normals.push(...qrot(turn, v3(n))); } else normals.push(0, 1, 0);
      if (uv) uvs.push(uv.getX(i), options.format === 'gltf' ? 1 - uv.getY(i) : uv.getY(i));else uvs.push(0, 0);
      if (skin) {
        let total = 0;
        const js: number[] = [], ws: number[] = [];
        for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), b = skin.skeleton.bones[si.getComponent(i, k)], own = b && same.get(b);js.push(own ? boneIndex.get(own) ?? 0 : 0);ws.push(own ? w : 0);total += own ? w : 0; }
        joints.push(...js);weights.push(...ws.map((w) => (total > 0 ? w / total : 0)));
        if (total <= 0) { joints.splice(-4, 4, boneIndex.get(byName('Hips'))!, 0, 0, 0);weights.splice(-4, 4, 1, 0, 0, 0); }
      } else {
        joints.push(boneIndex.get(holder ?? byName('Hips'))!, 0, 0, 0);weights.push(1, 0, 0, 0);
      }
    }
    // Face shapes (morph targets), turned and scaled like the mesh. Shapes stored as positions become offsets.
    const dict = mesh.morphTargetDictionary, targets = g.morphAttributes.position;
    if (dict && targets) {
      const rest = new Vector3(), moved = new Vector3();
      for (const [name, t] of Object.entries(dict)) {
        const attr = targets[t] as BufferAttribute;
        const out = morphs.get(name) ?? new Map<number, Vec3>();
        for (let i = 0; i < attr.count; i++) {
          if (kept[i] < 0) continue;
          const d = new Vector3().fromBufferAttribute(attr, i);
          if (!g.morphTargetsRelative) d.sub(new Vector3().fromBufferAttribute(pos, i));
          if (d.lengthSq() < 1e-14) continue;
          // The offset as shown: the shape's point and the rest point, both skinned and placed.
          shown(i, rest.fromBufferAttribute(pos, i));shown(i, moved.fromBufferAttribute(pos, i).add(d));
          out.set(base + kept[i], qrot(turn, v3(moved.sub(rest))));
        }
        morphs.set(name, out);
      }
    }
    // Triangles, by material.
    for (const [mi, list] of triangles) { const all = groups.get(mi) ?? [];for (const v of list) all.push(v);groups.set(mi, all); }
  }
  // Meshes without shared vertices (FBX gives every triangle corner its own): corners alike in every way (place,
  // normal, texture position, weights, face shapes) become one vertex again, keeping seams.
  for (const m of [...skinned, ...rigid]) if (!m.geometry.index) m.geometry = mergeVertices(m.geometry);
  let done = 0;
  for (const m of skinned) { options.progress?.(`Preparing the mesh and textures (${++done} of ${skinned.length})`);await addMesh(m, m); }
  for (const m of rigid) { let p: Object3D | null = m.parent;while (p && !same.has(p)) p = p.parent;if (p) await addMesh(m);else notes.push(`${m.name || 'A mesh'} isn't attached to the skeleton, so it was left out.`); }

  // Ground and centre: the lowest vertex on the floor, the hips over the origin.
  let low = Infinity;
  for (let i = 1; i < positions.length; i += 3) low = Math.min(low, positions[i]);
  const hips = place(at(byName('Hips'))), shift: Vec3 = [-hips[0], -low, -hips[2]];
  for (let i = 0; i < positions.length; i += 3) for (let d = 0; d < 3; d++) positions[i + d] += shift[d];
  let top = 0;
  for (let i = 1; i < positions.length; i += 3) top = Math.max(top, positions[i]);
  // Metres: tools write centimetres or other units.
  // A human-like figure 0.3 to 3 m tall keeps its height; outside that it is in other units, or made at another
  // scale, and is brought to 1.8 m.
  let scale = top > 20 ? 0.01 : 1;
  if (top * scale < 0.3 || top * scale > 3) { notes.push(`It was ${(top * scale).toFixed(1)} m tall in its file, so it was scaled to 1.8 m.`);scale = 1.8 / top; }
  if (scale !== 1) for (let i = 0; i < positions.length; i++) positions[i] *= scale;
  // Facing: feet point forward from the ankles. Feet pointing back mean the rig names its sides from the viewer's
  // point of view (some hand-made rigs do): the model is turned round and its left and right swapped. The toes tell
  // best where the rig has them: a long dress or a train behind can be skinned to the feet, not to the toes.
  const boneOf = (name: string) => { const b = bones.find((x) => aranames.get(x) === name);return b && boneIndex.get(b); };
  const lean = (part: 'Foot' | 'ToeBase') => {
    let ahead = 0, counted = 0;
    for (const side of ['Left', 'Right']) {
      const k = boneOf(`${side}${part}`), ankle = boneOf(`${side}Foot`);
      if (k === undefined || ankle === undefined) continue;
      const z = (place(at(ordered[ankle]))[2] + shift[2]) * scale;
      for (let v = 0; v < weights.length / 4; v++) {
        if (positions[v * 3 + 1] > 0.15) continue;
        for (let i = 0; i < 4; i++) if (joints[v * 4 + i] === k && weights[v * 4 + i] > 0.5) { ahead += positions[v * 3 + 2] - z;counted++; }
      }
    }
    return counted > 20 ? ahead / counted : undefined;
  };
  const flip = (lean('ToeBase') ?? lean('Foot') ?? 0) < -0.005;
  if (flip) {
    for (const list of [positions, normals]) for (let i = 0; i < list.length; i += 3) { list[i] = -list[i];list[i + 2] = -list[i + 2]; }
    for (const d of morphs.values()) for (const [i, v] of d) d.set(i, [-v[0], v[1], -v[2]]);
    for (const [b, name] of aranames) aranames.set(b, name.replace(/^(Left|Right)/, (s) => (s === 'Left' ? 'Right' : 'Left')));
    notes.push('Its feet pointed backwards, so it was turned to face forward.');
  }
  const placed = (o: Object3D): Vec3 => { const q = place(at(o)), p: Vec3 = [(q[0] + shift[0]) * scale, (q[1] + shift[1]) * scale, (q[2] + shift[2]) * scale];return flip ? [-p[0], p[1], -p[2]] : p; };

  // The rig: Ara's bone frames (Y along the bone), from the joints' bind positions.
  const defs = ordered.map((b) => ({ name: aranames.get(b)!, parent: hangFrom(b) ? aranames.get(hangFrom(b)!)! : null, head: aranames.get(b)!, mh: [] as string[] }));
  const heads = new Map(ordered.map((b) => [aranames.get(b)!, placed(b)]));
  const rigBones = placeBones(defs, (name) => heads.get(name)!);
  const arm = (side: string) => { const a = heads.get(`${side}Arm`), f = heads.get(`${side}ForeArm`);return a && f ? Math.abs(Math.atan2(f[1] - a[1], Math.hypot(f[0] - a[0], f[2] - a[2]))) * 180 / Math.PI : 45; };
  const restPose: 'A' | 'T' = (arm('Left') + arm('Right')) / 2 < 25 ? 'T' : 'A';
  // A broad body hangs its arms further out in animations, so its hands clear its hips.
  const hang = armHangFor(rigBones, positions, joints, weights);
  const held = heldItemsFor(rigBones, positions, joints, weights);
  const rig: Rig = { type: 'game', restPose, bones: rigBones, ...(hang > ARM_HANG ? { armHang: hang } : {}), ...(held.length ? { heldItems: held } : {}) };
  if (held.length) notes.push(`Its ${held.length === 2 ? 'hands hold' : `${held[0].toLowerCase()} hand holds`} something long, which keeps its angle to the forearm in animations.`);
  if (hang > ARM_HANG) notes.push(`Its body is broad for its arms, so they hang ${hang}° out in animations (Ara’s own hang ${ARM_HANG}°) and its hands clear its hips.`);

  // Face shapes Ara uses: by their own (ARKit) name, a left and right pair added together (mouthSmileLeft + Right),
  // or Character Creator's names (Eye_Blink_L, Mouth_Smile_L + _R, its V_ visemes).
  const vertexCount = positions.length / 3, faceNames: string[] = [], deltas: Float32Array[] = [];
  const lookup = new Map([...morphs.keys()].map((k) => [k.replace(/^.*[.:]/, '').toLowerCase(), k]));
  const found = (names: readonly string[]) => { const got = names.map((n) => lookup.get(n.toLowerCase()));return got.every((g) => g) ? got as string[] : undefined; };
  for (const name of FACE_SHAPE_NAMES) {
    const use = found([name]) ?? found([`${name}Left`, `${name}Right`]) ?? found([`${name}_L`, `${name}_R`]) ?? (FACE_ALIASES[name] ?? []).map(found).find((g) => g);
    if (!use?.length) continue;
    const delta = new Float32Array(vertexCount * 3);
    for (const s of use) for (const [i, d] of morphs.get(s)!) for (let k = 0; k < 3; k++) delta[i * 3 + k] += d[k] * scale;
    faceNames.push(name);deltas.push(delta);
  }

  const meshGroups: MeshGroup[] = [...groups].map(([material, list]) => {
    const indices = Uint32Array.from(list);
    return { material, indices, polySizes: new Uint8Array(indices.length / 3).fill(3), polyIndices: indices } as MeshGroup;
  });
  const mesh: MeshData = {
    positions: Float32Array.from(positions), normals: Float32Array.from(normals), uvs: Float32Array.from(uvs), groups: meshGroups, materials,
    joints: Uint16Array.from(joints), weights: Float32Array.from(weights),
    ...(faceNames.length ? { morphs: { names: faceNames, deltas, defaults: faceNames.map(() => 0) } } : {}),
  };
  const height = top * scale;
  const params: HumanParams = { ...DEFAULT_PARAMS, name: options.name.slice(0, 60) || 'Imported character', rig: 'game', restPose, faceShapes: faceNames.length > 0, speechShapes: faceNames.some((n) => n.startsWith('viseme_')), faceBones: false, weapon: 'none', carry: 'none', vehicle: 'none', animations: true };
  const animated = rigBones.filter((b) => RIG_NAMES.has(b.name)).length;
  if (!faceNames.length) notes.push('No face shapes were found, so the face stays still (no expressions, blinking or lip-sync).');
  if (missingTextures && options.encodeTexture) notes.push(`${missingTextures} of its textures weren't found: the file names images kept beside it. Open it together with its texture files, or its whole folder (drop the folder on the view), so they show.`);
  return {
    character: { params, mesh, rig, height, ...(faceNames.length ? { face: { names: faceNames, defaults: faceNames.map(() => 0) } } : {}) },
    textures,
    report: { bones: rigBones.length, animated, faceShapes: faceNames, restPose, height, notes },
  };
}

/**
 * Reads a model file (GLB, glTF, VRM or FBX) and turns it into an Ara character, `id` naming it among imported
 * characters (its textures are registered under that ID).
 */
export async function characterFromFile(bytes: Uint8Array, fileName: string, options: Omit<ModelOptions, 'format' | 'textureKey' | 'name'> & { id: string; name?: string; /** Files kept beside it, by name (its textures). */ files?: ReadonlyMap<string, Uint8Array>; /** Its address: textures it names that aren't in `files` are read from beside it. */ base?: string; /** Changes the model as read before it becomes a character (the command line rigs one without a skeleton). */ prepare?: (root: Object3D) => Promise<Object3D> }): Promise<ImportedCharacter> {
  const ext = /\.([a-z0-9]+)$/i.exec(fileName)?.[1].toLowerCase();
  if (ext !== 'glb' && ext !== 'gltf' && ext !== 'vrm' && ext !== 'fbx') throw Error(`${fileName}: open a GLB, glTF, VRM or FBX character.`);
  if (bytes.length > MAX_MODEL_SIZE) throw Error(`${fileName} is larger than ${MAX_MODEL_SIZE / 1e6} MB.`);
  const { readAnimationFile } = await import('../packs/build');
  options.progress?.('Reading the file');
  const used = new Set<string>(), file = await readAnimationFile(bytes, fileName, { files: options.files, used, ...(options.base ? { base: options.base } : {}) });
  if ('bvh' in file) throw Error(`${fileName}: open a GLB, glTF, VRM or FBX character.`);
  const name = options.name ?? fileName.replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const unity = options.files ? unityTints(options.files) : undefined;
  const tints = unity?.size ? new Map([...unity].map(([k, v]) => [k, v.color])) : undefined;
  const root = options.prepare ? await options.prepare(file.root) : file.root;
  const result = await characterFromModel(root, { ...options, name, format: ext === 'fbx' ? 'fbx' : 'gltf', textureKey: `imported-${options.id}`, ...(tints ? { tints } : {}) });
  // The Unity material files it used are kept with it, like its textures.
  for (const m of result.character.mesh.materials) { const t = unity?.get(m.name.toLowerCase());if (t) used.add(t.file); }
  result.character.imported = options.id;
  if (used.size) result.report.files = [...used];
  return result;
}
