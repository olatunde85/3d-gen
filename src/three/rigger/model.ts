/**
 * Rigging a model with Ara's skeleton, in three.js terms, for the Rig your character page and the command line alike:
 * its meshes as one plain body (a rigged one's skeleton left out), stood up facing forward, Ara's guess at the eight
 * marks, and the model skinned to Ara's bones at the joints the rigger (core/rigger) places.
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Character } from '../../core/human';
import type { Vec3 } from '../../core/math';
import { DEFAULT_PARAMS, type HumanParams } from '../../core/params';
import { fitRig, restPoseOf, type Fitted, type Marks, type Template } from '../../core/rigger/fit';
import { facesBack, findChin, lowestBetweenLegs, middleAt, PROPORTIONS } from '../../core/rigger/landmarks';

export const MARK_KEYS = ['chin', 'groin', 'leftElbow', 'rightElbow', 'leftWrist', 'rightWrist', 'leftKnee', 'rightKnee'] as const;
export type MarkKey = typeof MARK_KEYS[number];

/**
 * The model's visible meshes as plain meshes, each with its place baked in (so they can be moved together). A rigged
 * model's meshes are taken as its skeleton shows them, without the skeleton; `skinned` says it had one. Triangles that
 * each have their own corners (FBX files often) are joined, a third the size.
 */
export function plainMeshes(root: THREE.Object3D): { meshes: THREE.Mesh[]; skinned: boolean } {
  root.updateMatrixWorld(true);
  const found: THREE.Mesh[] = [];
  let skinned = false;
  root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned = true;if ((o as THREE.Mesh).isMesh && o.visible) found.push(o as THREE.Mesh); });
  const meshes = found.map((m) => {
    let geo = m.geometry.clone();
    const pos = geo.getAttribute('position'), v = new THREE.Vector3();
    geo.morphAttributes = {};
    const sk = m as THREE.SkinnedMesh;
    if (sk.isSkinnedMesh && m.geometry.getAttribute('skinIndex')) {
      // Each vertex by the blend of its bones' moves since binding (bones work in the space the mesh was bound in,
      // the world, so the mesh's own place is in the blend); normals likewise.
      const nrm = geo.getAttribute('normal'), si = m.geometry.getAttribute('skinIndex'), sw = m.geometry.getAttribute('skinWeight');
      const moves = sk.skeleton.bones.map((bone, j) => new THREE.Matrix4().multiplyMatrices(bone.matrixWorld, sk.skeleton.boneInverses[j]));
      const blend = new THREE.Matrix4(), part = new THREE.Matrix4(), turn = new THREE.Matrix3();
      for (let i = 0; i < pos.count; i++) {
        blend.makeScale(0, 0, 0).elements[15] = 0;
        for (let c = 0; c < 4; c++) {
          const w = sw.getComponent(i, c);
          if (!w) continue;
          part.copy(moves[si.getComponent(i, c)]).multiply(sk.bindMatrix);
          for (let e = 0; e < 16; e++) blend.elements[e] += part.elements[e] * w;
        }
        v.fromBufferAttribute(pos, i).applyMatrix4(blend);pos.setXYZ(i, v.x, v.y, v.z);
        if (nrm) { v.fromBufferAttribute(nrm, i).applyMatrix3(turn.getNormalMatrix(blend)).normalize();nrm.setXYZ(i, v.x, v.y, v.z); }
      }
    } else geo.applyMatrix4(m.matrixWorld);
    geo.deleteAttribute('skinIndex');geo.deleteAttribute('skinWeight');
    if (!geo.index) geo = mergeVertices(geo, 1e-6);
    geo.boundingBox = null;geo.boundingSphere = null;
    const plain = new THREE.Mesh(geo, m.material);
    plain.name = m.name;
    return plain;
  });
  return { meshes, skinned };
}

/** The meshes' vertices where they stand (their world places), as one list. */
export function pointsOf(meshes: readonly THREE.Mesh[]): Float32Array {
  let n = 0;
  for (const m of meshes) n += m.geometry.getAttribute('position').count;
  const out = new Float32Array(n * 3), v = new THREE.Vector3();
  let k = 0;
  for (const mesh of meshes) {
    const pos = mesh.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);out[k++] = v.x;out[k++] = v.y;out[k++] = v.z; }
  }
  return out;
}

/** Puts what `pivot` holds on the floor, in the middle, keeping its turn; returns its height. */
export function centre(pivot: THREE.Object3D): number {
  pivot.position.set(0, 0, 0);pivot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(pivot), c = box.getCenter(new THREE.Vector3()), H = box.max.y - box.min.y;
  // Side to side by the head (the top of the model), not the box: a bag or a prop held out to one side widens it.
  let lo = Infinity, hi = -Infinity;
  const v = new THREE.Vector3();
  pivot.traverse((o) => {
    const pos = (o as THREE.Mesh).isMesh ? (o as THREE.Mesh).geometry.getAttribute('position') : undefined;
    if (pos) for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);if (v.y > box.max.y - H * 0.08) { lo = Math.min(lo, v.x);hi = Math.max(hi, v.x); } }
  });
  pivot.position.set(lo <= hi ? -(lo + hi) / 2 : -c.x, -box.min.y, -c.z);pivot.updateMatrixWorld(true);
  return H;
}

/**
 * Stands what `pivot` holds up if it is plainly lying down (made with Z up; only plainly, as a T-pose can be wider
 * than it is tall), turns it to face +Z by its feet where they can be seen (toes forward), and centres it.
 * Returns its height.
 */
export function standUp(pivot: THREE.Object3D, meshes: readonly THREE.Mesh[]): number {
  pivot.rotation.set(0, 0, 0);pivot.position.set(0, 0, 0);pivot.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(pivot).getSize(new THREE.Vector3());
  if (size.z > size.y * 1.5 && size.z > size.x * 0.6) pivot.rotation.x = -Math.PI / 2;
  else if (size.x > size.y * 1.8) pivot.rotation.z = Math.PI / 2;
  let H = centre(pivot);
  // Its feet point forward; where they can't be told apart (a dress or a robe to the floor), it is left facing as its
  // file has it.
  if (facesBack(pointsOf(meshes), H)) { pivot.rotation.y += Math.PI;H = centre(pivot); }
  return H;
}

/**
 * Ara's guess at the eight marks on a model standing on the floor, centred, facing +Z (its left towards +X), `H`
 * tall: from its shape, in the same space as `p`. The chin is found from the face's profile; the rest sit where Ara's
 * bodies have them against the chin's height (hair and hats make the top of the head a poor guide, and loose
 * clothing hides the crotch).
 */
export function guessMarks(p: Float32Array, H: number): Marks {
  const n = p.length / 3, k = PROPORTIONS;
  const inside = (x: number, y: number): Vec3 => middleAt(p, x, y, H * 0.012);
  const band = (y: number, keep: (x: number) => boolean) => { const xs: number[] = [];for (let i = 0; i < n; i++) if (Math.abs(p[i * 3 + 1] - y) < H * 0.012 && keep(p[i * 3])) xs.push(p[i * 3]);return xs; };
  const mean = (xs: number[], fallback: number) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : fallback);
  const c = findChin(p, H) ?? H * 0.85, ky = c * k.knee;
  const marks = {
    // (Never below the lowest point between the legs: a body's crotch is at or above its clothes'.)
    chin: inside(0, c), groin: inside(0, Math.max(c * k.crotch, lowestBetweenLegs(p, H) ?? 0)),
    leftKnee: inside(mean(band(ky, (x) => x > 0), c * 0.07), ky), rightKnee: inside(mean(band(ky, (x) => x < 0), -c * 0.07), ky),
  } as Record<MarkKey, Vec3>;
  // Arms: measured along the arm from where Ara's bodies have the shoulder (arm lengths keep closely to the chin's
  // height), so a bag or a phone in the hand doesn't pull the wrist away. The elbow is the middle of the arm an upper
  // arm's length from the shoulder; the wrist, the middle of the arm a whole arm's length away, found by closing in
  // on the arm from straight on past the elbow (the forearm bends a little, and a dress or a sleeve beside the hand
  // is left out).
  const V3 = (v: Vec3) => new THREE.Vector3(...v);
  /** The middle of the points `d` (within a band) from `from` that `keep` accepts. */
  const shell = (from: THREE.Vector3, d: number, keep: (v: THREE.Vector3) => boolean): THREE.Vector3 | undefined => {
    const sum = new THREE.Vector3(), v = new THREE.Vector3();
    let m = 0;
    for (let i = 0; i < n; i++) { v.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);if (Math.abs(v.distanceTo(from) - d) < c * 0.012 && keep(v)) { sum.add(v);m++; } }
    return m ? sum.divideScalar(m) : undefined;
  };
  /** The middle of the arm where it crosses x, near height y: halfway between its top and bottom, front and back. */
  const across = (x: number, y: number): THREE.Vector3 | undefined => {
    let y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < n; i++) if (Math.abs(p[i * 3] - x) < c * 0.01 && Math.abs(p[i * 3 + 1] - y) < c * 0.08) { y0 = Math.min(y0, p[i * 3 + 1]);y1 = Math.max(y1, p[i * 3 + 1]);z0 = Math.min(z0, p[i * 3 + 2]);z1 = Math.max(z1, p[i * 3 + 2]); }
    return y0 <= y1 ? new THREE.Vector3(x, (y0 + y1) / 2, (z0 + z1) / 2) : undefined;
  };
  for (const [s, side] of [['left', 1], ['right', -1]] as const) {
    const shoulder = V3(inside(side * c * k.shoulderOut, c * k.shoulder));
    // Arms held straight out (a T-pose): the wrist is a hand's length in from the fingertips, the elbow about halfway
    // from the shoulder.
    let reach: THREE.Vector3 | undefined;
    for (let i = 0; i < n; i++) if (Math.abs(p[i * 3 + 1] - shoulder.y) < c * 0.12 && side * p[i * 3] > side * (reach?.x ?? 0)) reach = new THREE.Vector3(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    if (reach && side * reach.x > c * 0.42) {
      const w = across(reach.x - side * c * k.hand, reach.y), e = w && across(shoulder.x + (w.x - shoulder.x) * 0.51, (shoulder.y + w.y) / 2);
      if (w && e) { marks[`${s}Wrist`] = w.toArray() as Vec3;marks[`${s}Elbow`] = e.toArray() as Vec3;continue; }
    }
    const out = (v: THREE.Vector3) => side * v.x > side * shoulder.x + c * 0.02 && v.y < shoulder.y + c * 0.1;
    let elbow = shell(shoulder, c * k.upperArm, out), wrist: THREE.Vector3 | undefined;
    if (elbow) {
      wrist = shoulder.clone().addScaledVector(elbow.clone().sub(shoulder).normalize(), c * k.arm);
      for (let it = 0; it < 4 && wrist; it++) { const at: THREE.Vector3 = wrist, r = c * (it < 2 ? 0.08 : 0.05);wrist = shell(shoulder, c * k.arm, (v) => v.distanceTo(at) < r) ?? (it ? at : undefined); }
      wrist ??= shell(shoulder, c * k.arm, out);
    }
    if (!elbow || !wrist) {
      // Nothing where an arm should be (a cartoon's short arms): the hand reaches furthest out, the wrist is a hand's
      // length back towards the shoulder, the elbow halfway.
      let tip: THREE.Vector3 | undefined;
      for (let i = 0; i < n; i++) { const x = p[i * 3] * side, y = p[i * 3 + 1];if (y > c * 0.4 && y < c && x > c * 0.14 && (!tip || x > tip.x * side)) tip = new THREE.Vector3(p[i * 3], y, p[i * 3 + 2]); }
      const end = tip ?? new THREE.Vector3(side * c * 0.23, c * 0.6, 0), dir = end.clone().sub(shoulder).normalize();
      wrist = end.clone().addScaledVector(dir, -c * k.hand);elbow = shoulder.clone().lerp(wrist, 0.5);
      wrist = V3(inside(wrist.x, wrist.y));elbow = V3(inside(elbow.x, elbow.y));
    }
    marks[`${s}Wrist`] = wrist.toArray() as Vec3;
    marks[`${s}Elbow`] = elbow.toArray() as Vec3;
  }
  return marks as unknown as Marks;
}

/** The character Ara builds as a rigging template: a bare man's (gender 1) or woman's (0) body in a rest pose. */
export const templateParams = (restPose: 'A' | 'T', gender: number): HumanParams => ({
  ...DEFAULT_PARAMS, gender, outfit: 'none', top: 'none', bottom: 'none', shoes: 'none', hair: 'none', eyebrows: 'none', eyelashes: 'none', facialHair: 'none' as HumanParams['facialHair'],
  accessories: [], weapon: 'none', carry: 'none', vehicle: 'none', restPose, detail: 'medium', faceShapes: false, faceBones: false, rig: 'game',
});
export function templateOf(ch: Character): Template {
  const tris: number[] = [];
  for (const g of ch.mesh.groups) for (const i of g.indices) tris.push(i);
  return { positions: ch.mesh.positions, triangles: Uint32Array.from(tris), joints: ch.mesh.joints!, weights: ch.mesh.weights!, rig: ch.rig! };
}

/** A material as glTF has it (metal and roughness): FBX and OBJ files bring Phong and Lambert ones. `userData.side`
 *  keeps a side the page changed for marking. */
export function standardMaterial(mat: THREE.Material): THREE.Material {
  const side = (mat.userData.side as THREE.Side | undefined) ?? mat.side;
  if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial || (mat as THREE.MeshBasicMaterial).isMeshBasicMaterial) return Object.assign(mat.clone(), { side });
  const m = mat as THREE.MeshPhongMaterial;
  return new THREE.MeshStandardMaterial({
    name: m.name, color: m.color, map: m.map, normalMap: m.normalMap, emissive: (m.emissive ?? new THREE.Color(0)).clone().multiplyScalar(m.emissiveIntensity ?? 1), emissiveMap: m.emissiveMap, alphaMap: m.alphaMap, aoMap: m.aoMap,
    roughness: 0.8, metalness: 0, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, side, vertexColors: m.vertexColors,
  });
}

/**
 * The meshes (where they stand, `H` tall) skinned to Ara's skeleton placed by these marks (in the same space): a new
 * group of skinned meshes in the model's own size. `bodies` gives Ara's template bodies for a rest pose.
 */
export async function rigMeshes(meshes: readonly THREE.Mesh[], marks: Marks, H: number, bodies: (restPose: 'A' | 'T') => Promise<Template[]>, name: string): Promise<{ root: THREE.Group; fit: Fitted }> {
  // The rigger works at a person's size.
  const f = 1.75 / H;
  const m = Object.fromEntries(MARK_KEYS.map((k) => [k, marks[k].map((x) => x * f)])) as unknown as Marks;
  const pose = restPoseOf(m), templates = await bodies(pose);
  const counts: number[] = [], tris: number[] = [], firstTri: number[] = [];
  let offset = 0;
  for (const mesh of meshes) {
    const count = mesh.geometry.getAttribute('position').count, index = mesh.geometry.index;
    firstTri.push(tris.length / 3);
    if (index) for (let i = 0; i < index.count; i++) tris.push(index.getX(i) + offset);
    else for (let i = 0; i < count; i++) tris.push(i + offset);
    counts.push(count);offset += count;
  }
  const fit = fitRig(pointsOf(meshes).map((x) => x * f), Uint32Array.from(tris), m, { A: templates, T: templates });
  const root = new THREE.Group();
  root.name = name;
  const bones = fit.bones.map((b) => Object.assign(new THREE.Bone(), { name: b.name }));
  fit.bones.forEach((b, i) => {
    const p = b.parent >= 0 ? fit.bones[b.parent].head : [0, 0, 0];
    bones[i].position.set((b.head[0] - p[0]) / f, (b.head[1] - p[1]) / f, (b.head[2] - p[2]) / f);
    (b.parent >= 0 ? bones[b.parent] : root).add(bones[i]);
  });
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  let start = 0;
  meshes.forEach((mesh, i) => {
    const geo = mesh.geometry.clone();
    geo.morphAttributes = {};
    geo.applyMatrix4(mesh.matrixWorld);
    const n = counts[i];
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(fit.joints.slice(start * 4, (start + n) * 4), 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(fit.weights.slice(start * 4, (start + n) * 4), 4));
    start += n;
    // Faces joining something held to the body (see fitRig) are left out.
    const from = firstTri[i], to = from + (geo.index ? geo.index.count : n) / 3, cut = new Set([...fit.cut].filter((f) => f >= from && f < to).map((f) => f - from));
    if (cut.size) {
      const old = geo.index ? Array.from(geo.index.array) : Array.from({ length: n }, (_, v) => v), kept: number[] = [];
      for (let f = 0; f < old.length / 3; f++) if (!cut.has(f)) kept.push(old[f * 3], old[f * 3 + 1], old[f * 3 + 2]);
      geo.setIndex(kept);
      // Groups (one per material) index the old list: count again what each keeps.
      if (geo.groups.length) {
        let at = 0;
        geo.groups = geo.groups.map((g) => { let c = 0;for (let f = g.start / 3; f < Math.min(g.start + g.count, old.length) / 3; f++) if (!cut.has(f)) c += 3;const out = { ...g, start: at, count: c };at += c;return out; });
      }
    }
    const mats = [mesh.material].flat().map(standardMaterial);
    const skinned = new THREE.SkinnedMesh(geo, Array.isArray(mesh.material) ? mats : mats[0]);
    skinned.name = mesh.name || `mesh${i}`;
    root.add(skinned);
    skinned.bind(skeleton);
  });
  return { root, fit };
}

/**
 * A model rigged in one go, as the command line does it: stood up, its marks given or guessed, skinned. Marks are in
 * the stood-up space (Y up, on the floor, centred, facing +Z, the model's own units).
 */
export async function rigModel(root: THREE.Object3D, options: { again?: boolean; marks?: Marks; bodies: (restPose: 'A' | 'T') => Promise<Template[]>; name: string }): Promise<{ root: THREE.Group; marks: Marks; restPose: 'A' | 'T'; height: number; held: ('Left' | 'Right')[] }> {
  const { meshes, skinned } = plainMeshes(root);
  if (skinned && !options.again) throw Error('It is rigged already. Rig it again (--rig again) to give it Ara\'s skeleton instead.');
  if (!meshes.length) throw Error('There is no mesh in this file.');
  const pivot = new THREE.Group(), holder = new THREE.Group();
  for (const m of meshes) holder.add(m);
  pivot.add(holder);
  const H = standUp(pivot, meshes), marks = options.marks ?? guessMarks(pointsOf(meshes), H);
  const { root: rigged, fit } = await rigMeshes(meshes, marks, H, options.bodies, options.name);
  return { root: rigged, marks, restPose: fit.restPose, height: H, held: fit.held };
}
