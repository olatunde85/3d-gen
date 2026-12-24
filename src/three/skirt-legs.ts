import * as THREE from 'three';
import type { Character } from '../core/human';
import { boneFor } from '../core/rig/poses';

/** Cloth comes no closer to a leg's bone than its radius and this (metres), where it hung clear of it at rest. */
const MARGIN = 0.012;
/** The push eases in over this distance inside that line (metres), so the cloth bends round the leg smoothly. */
const SOFT = 0.006;
/** Points per row of the data texture. */
const ROW = 1024;
/**
 * Sewn cloth's drape (see SkirtLegs): of the legs' opposite swing in a stride, the share the cloth keeps (the rest it
 * takes from both legs alike), coming in as the thighs' pitches part by APART_FROM to APART_TO (radians).
 */
const APART_KEEP = 0.6, APART_FROM = 0.15, APART_TO = 0.6;
/** Of a calf kicked back's turn at the knee, the share sewn cloth keeps (the rest it takes from the thigh). */
const KICK_KEEP = 0.3;

/** The legs of a character that wears cloth hanging free of them (see MeshData.hang). */
interface LegFrame {
  /** Skeleton indices of the thigh and shin bones: left thigh, left shin, right thigh, right shin. */
  bones: number[];
  /** Hip, knee and ankle at rest (the mesh's space, metres), left then right. */
  joints: number[][];
  /** The legs' radii along the bones (see legRadii), left then right. */
  radius: number[];
  /** The cloth drapes as a sewn piece does (Character.drape). */
  drape: boolean;
}

function legFrame(ch: Character): LegFrame | undefined {
  const rig = ch.rig;
  if (!rig || ch.legs?.L.length !== 7 || ch.legs.R.length !== 7) return undefined;
  const at = (name: string) => rig.bones.findIndex((b) => b.name === boneFor(rig.type, name));
  const bones: number[] = [], joints: number[][] = [];
  for (const side of ['Left', 'Right']) {
    const up = at(`${side}UpLeg`), leg = at(`${side}Leg`), foot = at(`${side}Foot`);
    if (up < 0 || leg < 0 || foot < 0) return undefined;
    bones.push(up, leg);
    joints.push([...rig.bones[up].head], [...rig.bones[leg].head], [...rig.bones[foot].head]);
  }
  return { bones, joints, radius: [...ch.legs.L, ...ch.legs.R], drape: !!ch.drape };
}

/**
 * Keeps a character's hanging cloth (skirts, dresses: MeshData.hang) off its legs as they move, in the skinning
 * shader of the materials that draw it.
 *
 * Each thigh and shin is a tapered capsule round its bone. A point of the cloth keeps to its own side of the leg (the
 * direction it lay in from the bone at rest, turned with the bone): where the leg comes closer than its radius and a
 * margin (or than the point lay at rest, if that was closer), the point is pushed out along that direction, easing in
 * smoothly, so a knee stepping forward carries the cloth in front of it rather than coming through. The capsules push
 * in turn (each thigh, then its shin, from where the one before left the point), so a seated leg's thigh lifts the
 * cloth over it and its calf still keeps it behind. As a knee bends, its push reaches further up over the end of the
 * thigh, where the bent knee's skin stands out (behind it when sitting, in front of it as a running leg kicks back).
 * At rest nothing moves.
 *
 * The cloth's normals follow its moved surface: skinned as the points are, a skirt shared between the hips and the
 * legs would keep facing as it did at rest where it is drawn out over a stepping leg, and catch the light as a pale
 * sheen. Each point's normal is turned as a face beside it turns, that face's other corners skinned and pushed in the
 * shader too (their rest points and skin read from a small data texture).
 *
 * A sewn piece's cloth also drapes with the pose. In a stride, the hem hangs from the hips rather than going each way
 * with its own leg: of the legs' opposite swing it keeps APART_KEEP, the rest taken from both legs alike, so the legs'
 * shared moves (sitting, crouching) carry it as before and the legs themselves push it where they reach it. A calf
 * kicked back (the knee bent well, the shin pointing back) turns the cloth only by KICK_KEEP of its turn at the knee,
 * and its push doesn't wrap it round the calf: cloth whose own side the kick turned up lets go of it the further below
 * the shin it hangs, so the calf comes through and the cloth below it hangs. The drape moves all of the piece below the
 * hips (its edges that keep their own skin too, see buildHuman), so it never tears from them.
 */
export class SkirtLegs {
  private constructor(private legs: LegFrame, private data: THREE.DataTexture, private near: Float32Array, private materials: number[]) {}

  /** For a rigged character wearing hanging cloth, or undefined. */
  static for(ch: Character): SkirtLegs | undefined {
    const m = ch.mesh, hang = m.hang, legs = legFrame(ch);
    if (!hang || !legs || !m.joints || !m.weights) return undefined;
    const n = hang.length;
    // A face beside each hanging point (the largest), and every point those faces use, numbered for the texture.
    const best = new Float32Array(n), near = new Float32Array(n * 2).fill(-1), slot = new Int32Array(n).fill(-1);
    const P = m.positions;
    const area = (a: number, b: number, c: number) => {
      const u = [P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]];
      const v = [P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2]];
      return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
    };
    const materials = new Set<number>();
    for (const g of m.groups) {
      const I = g.indices;
      for (let t = 0; t < I.length; t += 3) {
        const c = [I[t], I[t + 1], I[t + 2]];
        if (!c.some((v) => hang[v] > 0)) continue;
        materials.add(g.material);
        const a = area(c[0], c[1], c[2]);
        for (let k = 0; k < 3; k++) {
          const v = c[k];
          if (hang[v] <= 0 || a <= best[v]) continue;
          best[v] = a;
          near[v * 2] = c[(k + 1) % 3];
          near[v * 2 + 1] = c[(k + 2) % 3];
        }
      }
    }
    let count = 0;
    for (let v = 0; v < n; v++) if (hang[v] > 0) for (const u of [v, near[v * 2], near[v * 2 + 1]]) if (u >= 0 && slot[u] < 0) slot[u] = count++;
    // Three texels a point: its rest point and hang, its joints, its weights.
    const rows = Math.max(1, Math.ceil(count / ROW)), tex = new Float32Array(ROW * 3 * rows * 4);
    for (let v = 0; v < n; v++) {
      const s = slot[v];
      if (s < 0) continue;
      const o = ((s % ROW) * 3 + Math.floor(s / ROW) * ROW * 3) * 4;
      tex.set([P[v * 3], P[v * 3 + 1], P[v * 3 + 2], hang[v]], o);
      for (let k = 0; k < 4; k++) { tex[o + 4 + k] = m.joints[v * 4 + k]; tex[o + 8 + k] = m.weights[v * 4 + k]; }
    }
    for (let i = 0; i < near.length; i++) if (near[i] >= 0) near[i] = slot[near[i]];
    const data = new THREE.DataTexture(tex, ROW * 3, rows, THREE.RGBAFormat, THREE.FloatType);
    data.needsUpdate = true;
    return new SkirtLegs(legs, data, near, [...materials]);
  }

  /** Sets up a character's geometry and materials (indexed as the mesh's) to keep its hanging cloth off the legs. */
  dress(geometry: THREE.BufferGeometry, hang: Float32Array, materials: THREE.Material[]) {
    geometry.setAttribute('hang', new THREE.BufferAttribute(hang, 1));
    geometry.setAttribute('hangNear', new THREE.BufferAttribute(this.near, 2));
    for (const i of this.materials) if (materials[i]) this.shade(materials[i]);
  }

  /**
   * Casts the mesh's hanging cloth's shadow as it is drawn, off the legs. three.js draws a mesh's shadow with one depth
   * material for all its parts (or its own copies for alpha-tested parts, such as hair); the cloth's parts take a
   * depth material that pushes them as `shade` does, and the rest keep three's own: the mesh's custom depth material is
   * the cloth's for the part about to be drawn, which follows the one just drawn.
   */
  shadows(mesh: THREE.Mesh) {
    const depth = new THREE.MeshDepthMaterial(), distance = new THREE.MeshDistanceMaterial(), mine = new Set(this.materials);
    this.shade(depth, true);
    this.shade(distance, true);
    this.shadowMaterials = [depth, distance];
    const materials = () => (Array.isArray(mesh.material) ? mesh.material : [mesh.material]);
    const groups = mesh.geometry.groups;
    /** The next group drawn after `from` (the first, from -1), as three.js goes through them. */
    const after = (from: number) => {
      const ms = materials();
      for (let k = 1; k <= groups.length; k++) { const g = (from + k + groups.length) % groups.length; if (ms[groups[g].materialIndex ?? 0]?.visible) return g; }
      return -1;
    };
    let next = after(-1);
    const cloth = () => next >= 0 && mine.has(groups[next].materialIndex ?? 0);
    Object.defineProperty(mesh, 'customDepthMaterial', { configurable: true, get: () => (cloth() ? depth : undefined), set: () => {} });
    Object.defineProperty(mesh, 'customDistanceMaterial', { configurable: true, get: () => (cloth() ? distance : undefined), set: () => {} });
    mesh.onAfterShadow = (_r, _o, _c, _s, _g, _d, group) => { next = after(group ? groups.indexOf(group as unknown as (typeof groups)[number]) : -1); };
  }

  private shadowMaterials: THREE.Material[] = [];

  /**
   * Where the shader draws a point of the mesh (in its own space, as THREE.SkinnedMesh.getVertexPosition gives it): the
   * point skinned on the CPU and pushed off the legs as the shader pushes it, so checks for skin coming through the
   * cloth (and anything else that reads posed points) see the cloth where it is drawn. The push here mirrors `offLegs`
   * in the shader below; the two are kept in step.
   */
  getVertexPosition(mesh: THREE.SkinnedMesh, index: number, target: THREE.Vector3): THREE.Vector3 {
    mesh.getVertexPosition(index, target);
    const hang = mesh.geometry.getAttribute('hang')?.getX(index) ?? 0;
    if (hang <= 0.001) return target;
    const rest = new THREE.Vector3().fromBufferAttribute(mesh.geometry.getAttribute('position') as THREE.BufferAttribute, index);
    const st = this.drapeState(mesh);
    if (this.legs.drape) target.copy(this.drapePoint(mesh, index, rest, st));
    return target.add(this.offLegs(mesh, rest, target.clone(), st).multiplyScalar(hang));
  }

  /** The legs' bone matrices (as THREE.Skeleton.boneMatrices holds them): left thigh, left shin, right thigh, right shin. */
  private legMatrices(mesh: THREE.SkinnedMesh): THREE.Matrix4[] {
    return this.legs.bones.map((b) => new THREE.Matrix4().fromArray(mesh.skeleton.boneMatrices!, b * 16));
  }

  /** The shader's `drapeState`: how far the legs part in a stride, and how far each calf is kicked back (0 to 1). */
  private drapeState(mesh: THREE.SkinnedMesh): [number, number, number] {
    if (!this.legs.drape) return [0, 0, 0];
    const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const G = this.legMatrices(mesh), J = this.legs.joints.map((j) => new THREE.Vector3(...j));
    const dir = (k: number) => {
      const ja = k + Math.floor(k / 2), M = new THREE.Matrix4().copy(mesh.bindMatrixInverse).multiply(G[k]).multiply(mesh.bindMatrix);
      return J[ja + 1].clone().sub(J[ja]).applyMatrix3(new THREE.Matrix3().setFromMatrix4(M)).normalize();
    };
    const d = [0, 1, 2, 3].map(dir), pitch = (v: THREE.Vector3) => Math.atan2(v.z, -v.y);
    const kick = (side: number) => smooth(0.3, 0.7, 1 - d[side * 2].dot(d[side * 2 + 1])) * smooth(0.3, 0.7, -d[side * 2 + 1].z);
    return [smooth(APART_FROM, APART_TO, Math.abs(pitch(d[0]) - pitch(d[2]))), kick(0), kick(1)];
  }

  /** The shader's `drapePoint`: point `index` (at `rest`) skinned with the legs' bones draped. */
  private drapePoint(mesh: THREE.SkinnedMesh, index: number, rest: THREE.Vector3, st: [number, number, number]): THREE.Vector3 {
    const G = this.legMatrices(mesh), bones = this.legs.bones, g = mesh.geometry;
    const kicked = (k: number) => {
      if (k % 2 === 0) return G[k].clone();
      const w = st[1 + Math.floor(k / 2)] * (1 - KICK_KEEP), m = G[k].clone().multiplyScalar(1 - w);
      return addMatrix(m, G[k - 1].clone().multiplyScalar(w));
    };
    const a = 1 - st[0] * (1 - APART_KEEP), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
    const s = rest.clone().applyMatrix4(mesh.bindMatrix), out = new THREE.Vector3(), q = new THREE.Vector3();
    for (let c = 0; c < 4; c++) {
      const w = sw.getComponent(index, c);
      if (!w) continue;
      const j = si.getComponent(index, c), k = bones.indexOf(j);
      const M = k < 0 ? new THREE.Matrix4().fromArray(mesh.skeleton.boneMatrices!, j * 16)
        : addMatrix(kicked(k).multiplyScalar((1 + a) / 2), kicked((k + 2) % 4).multiplyScalar((1 - a) / 2));
      out.addScaledVector(q.copy(s).applyMatrix4(M), w);
    }
    return out.applyMatrix4(mesh.bindMatrixInverse);
  }

  /** How far a point of hanging cloth (at rest, and as skinned) is pushed off the legs: the shader's `offLegs`. */
  private offLegs(mesh: THREE.SkinnedMesh, rest: THREE.Vector3, posed: THREE.Vector3, st: [number, number, number]): THREE.Vector3 {
    const legs = this.legs, start = posed.clone(), sk = mesh.skeleton;
    const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const boneSpace = (bone: number) => new THREE.Matrix4().copy(mesh.bindMatrixInverse).multiply(new THREE.Matrix4().fromArray(sk.boneMatrices!, bone * 16)).multiply(mesh.bindMatrix);
    const joint = (j: number) => new THREE.Vector3(...legs.joints[j]);
    for (let k = 0; k < 4; k++) {
      const ja = k + Math.floor(k / 2), side = Math.floor(k / 2);
      const A0 = joint(ja), ab0 = joint(ja + 1).sub(A0);
      const t0 = rest.clone().sub(A0).dot(ab0) / ab0.lengthSq();
      let span = smooth(-0.3, 0, t0) * (1 - smooth(1, 1.3, t0));
      const off0 = rest.clone().sub(A0.clone().addScaledVector(ab0, Math.min(1, Math.max(0, t0)))), d0 = off0.length();
      if (t0 <= (k % 2 === 1 ? -0.5 : -0.3) || t0 >= 1.3 || d0 < 1e-4) continue;
      const M = boneSpace(legs.bones[k]), M3 = new THREE.Matrix3().setFromMatrix4(M);
      const A = A0.clone().applyMatrix4(M), ab = ab0.clone().applyMatrix3(M3), n = off0.clone().applyMatrix3(M3).normalize();
      if (k % 2 === 1 && t0 < 0) {
        const thigh = A0.clone().sub(joint(ja - 1)).applyMatrix3(new THREE.Matrix3().setFromMatrix4(boneSpace(legs.bones[k - 1])));
        span = Math.max(span, smooth(0.05, 0.6, 1 - ab.clone().normalize().dot(thigh.normalize())) * smooth(-0.5, -0.15, t0));
      }
      if (span <= 0) continue;
      const t = Math.min(1, Math.max(0, posed.clone().sub(A).dot(ab) / ab.lengthSq())), along = t * 3;
      const r0 = side * 7 + (k % 2) * 3 + Math.min(Math.floor(along), 2), f = along - Math.floor(Math.min(along, 2));
      const R = Math.min(legs.radius[r0] + (legs.radius[r0 + 1] - legs.radius[r0]) * f + MARGIN, d0);
      if (R <= 0) continue;
      const far = -posed.clone().sub(A.clone().addScaledVector(ab, t)).dot(n), kick = k % 2 === 1 ? st[1 + side] : 0;
      const ease = (x: number) => (x >= SOFT ? x - SOFT / 2 : x > 0 ? (x * x) / (2 * SOFT) : 0);
      const lets = kick * smooth(0, 0.6, n.y) * smooth(0, 3 * R, far);
      posed.addScaledVector(n, span * ease(R + far) * (1 - lets));
    }
    return posed.sub(start);
  }

  dispose() {
    this.data.dispose();
    this.shadowMaterials.forEach((m) => m.dispose());
  }

  /** Pushes the cloth off the legs in a material's skinning; `depth`: a shadow's depth material (points only). */
  private shade(material: THREE.Material, depth = false) {
    const legs = this.legs, data = this.data;
    const before = material.onBeforeCompile.bind(material), key = material.customProgramCacheKey.bind(material);
    const f = (x: number) => x.toFixed(5);
    const vec = (p: number[]) => `vec3(${p.map(f).join(', ')})`;
    material.onBeforeCompile = (shader, renderer) => {
      before(shader, renderer);
      shader.uniforms.hangData = { value: data };
      shader.vertexShader = shader.vertexShader
        .replace('#include <skinning_pars_vertex>', `#include <skinning_pars_vertex>
#ifdef USE_SKINNING
attribute float hang;
attribute vec2 hangNear;
uniform highp sampler2D hangData;
const vec3 legJoint[6] = vec3[6](${legs.joints.map(vec).join(', ')});
const float legRadius[14] = float[14](${legs.radius.map(f).join(', ')});
const float legBone[4] = float[4](${legs.bones.map((b) => b.toFixed(1)).join(', ')});
// How far a point of hanging cloth (at rest, and as skinned) is pushed off the legs (SkirtLegs.offLegs on the CPU).
vec3 offLegs(vec3 rest, vec3 posed, vec3 st) {
  vec3 start = posed;
  for (int k = 0; k < 4; k++) {
    int ja = k + k / 2, side = k / 2;
    vec3 A0 = legJoint[ja], ab0 = legJoint[ja + 1] - A0;
    float t0 = dot(rest - A0, ab0) / dot(ab0, ab0);
    float span = smoothstep(-0.3, 0.0, t0) * (1.0 - smoothstep(1.0, 1.3, t0));
    vec3 off0 = rest - (A0 + ab0 * clamp(t0, 0.0, 1.0));
    float d0 = length(off0);
    if (t0 <= (k % 2 == 1 ? -0.5 : -0.3) || t0 >= 1.3 || d0 < 1e-4) continue;
    mat4 M = bindMatrixInverse * getBoneMatrix(legBone[k]) * bindMatrix;
    vec3 A = (M * vec4(A0, 1.0)).xyz, ab = mat3(M) * ab0;
    vec3 n = normalize(mat3(M) * off0);
    // Above a bent knee, the knee keeps the cloth over the end of the thigh off it too.
    if (k % 2 == 1 && t0 < 0.0) {
      vec3 thigh = mat3(bindMatrixInverse * getBoneMatrix(legBone[k - 1]) * bindMatrix) * (A0 - legJoint[ja - 1]);
      span = max(span, smoothstep(0.05, 0.6, 1.0 - dot(normalize(ab), normalize(thigh))) * smoothstep(-0.5, -0.15, t0));
    }
    if (span <= 0.0) continue;
    float t = clamp(dot(posed - A, ab) / dot(ab, ab), 0.0, 1.0);
    float along = t * 3.0;
    int r0 = side * 7 + (k % 2) * 3 + min(int(along), 2);
    float R = min(mix(legRadius[r0], legRadius[r0 + 1], along - floor(min(along, 2.0))) + ${f(MARGIN)}, d0);
    if (R <= 0.0) continue;
    float far = -dot(posed - (A + ab * t), n), kick = k == 1 ? st.y : k == 3 ? st.z : 0.0;
    // Under a calf kicked back, cloth its push would lift over the shin (its side turned up) lets go the further below
    // the shin it hangs, so the calf comes through it instead of carrying it up.
    float lets = kick * smoothstep(0.0, 0.6, n.y) * smoothstep(0.0, 3.0 * R, far), x = R + far;
    posed += n * span * (x >= ${f(SOFT)} ? x - ${f(SOFT / 2)} : x > 0.0 ? x * x / ${f(2 * SOFT)} : 0.0) * (1.0 - lets);
  }
  return posed - start;
}
// A point skinned as the skinning chunk does it.
vec3 skinPoint(vec3 p, vec4 joints, vec4 weights) {
  vec4 s = bindMatrix * vec4(p, 1.0);
  vec4 o = getBoneMatrix(joints.x) * s * weights.x + getBoneMatrix(joints.y) * s * weights.y
    + getBoneMatrix(joints.z) * s * weights.z + getBoneMatrix(joints.w) * s * weights.w;
  return (bindMatrixInverse * o).xyz;
}
// The drape (SkirtLegs): how far the legs part in a stride (x), how far each calf is kicked back (y left, z right).
vec3 legDir(int k) {
  int ja = k + k / 2;
  return normalize(mat3(bindMatrixInverse * getBoneMatrix(legBone[k]) * bindMatrix) * (legJoint[ja + 1] - legJoint[ja]));
}
vec3 drapeState() {
${legs.drape ? `  vec3 tl = legDir(0), sl = legDir(1), tr = legDir(2), sr = legDir(3);
  float apart = smoothstep(${f(APART_FROM)}, ${f(APART_TO)}, abs(atan(tl.z, -tl.y) - atan(tr.z, -tr.y)));
  float kl = smoothstep(0.3, 0.7, 1.0 - dot(tl, sl)) * smoothstep(0.3, 0.7, -sl.z);
  float kr = smoothstep(0.3, 0.7, 1.0 - dot(tr, sr)) * smoothstep(0.3, 0.7, -sr.z);
  return vec3(apart, kl, kr);` : '  return vec3(0.0);'}
}
// A leg's bone matrix, a kicked calf's turned back towards its thigh's.
mat4 kickedBone(int k, vec3 st) {
  mat4 m = getBoneMatrix(legBone[k]);
  if (k % 2 == 0) return m;
  float w = (k == 1 ? st.y : st.z) * ${f(1 - KICK_KEEP)};
  return m * (1.0 - w) + getBoneMatrix(legBone[k - 1]) * w;
}
// A point skinned with the legs' bones draped: each leg's shares the other's as the legs part.
vec3 drapePoint(vec3 p, vec4 joints, vec4 weights, vec3 st) {
${legs.drape ? `  vec4 s = bindMatrix * vec4(p, 1.0), o = vec4(0.0);
  float a = 1.0 - st.x * ${f(1 - APART_KEEP)};
  for (int c = 0; c < 4; c++) {
    float j = joints[c], w = weights[c];
    if (w <= 0.0) continue;
    mat4 M = getBoneMatrix(j);
    for (int k = 0; k < 4; k++) if (abs(j - legBone[k]) < 0.5) M = kickedBone(k, st) * ((1.0 + a) * 0.5) + kickedBone((k + 2) % 4, st) * ((1.0 - a) * 0.5);
    o += M * s * w;
  }
  return (bindMatrixInverse * o).xyz;` : '  return skinPoint(p, joints, weights);'}
}
// A hanging point skinned with the drape and pushed off the legs by its hang.
vec3 hangSkin(vec3 p, vec4 joints, vec4 weights, float h, vec3 st) {
  vec3 q = drapePoint(p, joints, weights, st);
  return q + offLegs(p, q, st) * h;
}
// A point of the data texture, skinned, draped and pushed off the legs; its rest point in \`rest\`.
vec3 hangPoint(float slot, vec3 st, out vec3 rest) {
  int i = int(slot), x = (i % ${ROW}) * 3, y = i / ${ROW};
  vec4 a = texelFetch(hangData, ivec2(x, y), 0);
  rest = a.xyz;
  return hangSkin(a.xyz, texelFetch(hangData, ivec2(x + 1, y), 0), texelFetch(hangData, ivec2(x + 2, y), 0), a.w, st);
}
#endif`)
        .replace('#include <skinnormal_vertex>', depth ? '#include <skinnormal_vertex>' : `#include <skinnormal_vertex>
#ifdef USE_SKINNING
  vec3 legOffset = vec3(0.0);
  if (hang > 0.001) {
    vec3 st = drapeState(), here = hangSkin(position, skinIndex, skinWeight, hang, st);
    legOffset = here - skinPoint(position, skinIndex, skinWeight);
    if (hangNear.x >= 0.0) {
      vec3 ra, rb;
      vec3 pa = hangPoint(hangNear.x, st, ra), pb = hangPoint(hangNear.y, st, rb);
      vec3 f0 = cross(ra - position, rb - position), f1 = cross(pa - here, pb - here);
      if (dot(f0, f0) > 1e-14 && dot(f1, f1) > 1e-14) {
        // The rest normal, turned as the face turned.
        vec3 u = normalize(f0), v = normalize(f1), axis = cross(u, v);
        float c = dot(u, v);
        if (c > -0.95) objectNormal = normal * c + cross(axis, normal) + axis * (dot(axis, normal) / (1.0 + c));
      }
    }
  }
#endif`)
        .replace('#include <skinning_vertex>', depth ? `#include <skinning_vertex>
#ifdef USE_SKINNING
  if (hang > 0.001) transformed += hangSkin(position, skinIndex, skinWeight, hang, drapeState()) - skinPoint(position, skinIndex, skinWeight);
#endif` : `#include <skinning_vertex>
#ifdef USE_SKINNING
  transformed += legOffset;
#endif`);
    };
    material.customProgramCacheKey = () => `${key()}|legs${legs.drape ? '+drape' : ''}:${legs.bones.join(',')}:${legs.joints.flat().map(f).join(',')}:${legs.radius.map(f).join(',')}`;
  }
}

/** The sum of two matrices, into the first. */
function addMatrix(a: THREE.Matrix4, b: THREE.Matrix4): THREE.Matrix4 {
  for (let i = 0; i < 16; i++) a.elements[i] += b.elements[i];
  return a;
}
