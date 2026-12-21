/**
 * The rigger against Ara's own rigs: Ara characters (dressed in different ways, a child, a bag, a hat, a dress) are
 * built, stripped to their bare meshes, rigged as a model from another tool would be (marks guessed, nothing moved by
 * hand), read back as imported characters and compared with Ara's skeleton and skinning: the marks, the joints, and
 * every vertex in hard poses. Also how far the skeleton moves when a mark is moved a little.
 *   npm run test:rigger
 */
import assert from 'node:assert/strict';
import { BufferAttribute, BufferGeometry, Box3, Group, Mesh, MeshStandardMaterial, Quaternion, Vector3, Matrix4 } from 'three';
import { Animator, type Frame } from '../src/core/anim/evaluate';
import { clipById } from '../src/core/anim/clips';
import { buildHuman, type Character } from '../src/core/human';
import { DEFAULT_PARAMS, PRESETS, sanitizeParams, type HumanParams } from '../src/core/params';
import { quatOf } from '../src/core/rig/rig';
import { placeSkeleton, restPoseOf, type Marks, type Template } from '../src/core/rigger/fit';
import { findChin } from '../src/core/rigger/landmarks';
import { characterFromModel } from '../src/three/characters/model';
import { guessMarks, MARK_KEYS, plainMeshes, pointsOf, rigModel, standUp, templateOf, templateParams } from '../src/three/rigger/model';
import { nodeLibrary } from './node-assets';

let passed = 0;
const started = performance.now();
async function check(name: string, fn: () => void | Promise<void>) { await fn();passed++;console.log(`  ok  ${name}`); }

const lib = await nodeLibrary();
const bodies = new Map<string, Promise<Template>>();
const bodiesFor = (pose: 'A' | 'T') => Promise.all([1, 0].map((g) => {
  const key = `${pose}${g}`;
  if (!bodies.has(key)) bodies.set(key, buildHuman(lib, templateParams(pose, g)).then(templateOf));
  return bodies.get(key)!;
}));

/** Ara's characters to rig, each with how close the rig must come: joints, and the vertices in the poses (95th percentile), in cm. */
const CASES: { name: string; params: Partial<HumanParams> & { preset?: string }; pose?: 'A' | 'T'; joints: number; poses: number; skip?: string[] }[] = [
  { name: 'fighter, short hair', params: { preset: 'The MMA Fighter', hair: 'short02', facialHair: 'none' }, joints: 8, poses: 14 },
  { name: 'woman, shirt and jeans', params: { preset: 'Athletic woman', gender: 0, seed: 622, hair: 'long01', outfit: 'none', top: 'camp_shirt', bottom: 'baggy_jeans', shoes: 'sneakers' }, joints: 6, poses: 10 },
  { name: 'oversized tee', params: { preset: 'Athletic woman', gender: 0, seed: 4211, hair: 'toigo_inverted_bob_with_bangs', outfit: 'none', top: 'oversized_tee', bottom: 'baggy_jeans', shoes: 'sneakers' }, joints: 7, poses: 14 },
  // Arms out to the sides, as many models from other tools stand.
  { name: 'fighter in a T-pose', params: { preset: 'The MMA Fighter', hair: 'short02', facialHair: 'none' }, pose: 'T', joints: 7, poses: 9 },
  { name: 'chef (tall hat)', params: { preset: 'The Chef' }, joints: 8, poses: 12 },
  { name: 'executive (handbag)', params: { preset: 'The Female Executive' }, joints: 7, poses: 12 },
  // Ara turns its own children further in the roundhouse kick than a rigged model of the same size.
  { name: 'schoolboy (child, school bag)', params: { preset: 'The Schoolboy' }, joints: 11, poses: 22, skip: ['kick_roundhouse'] },
];
const POSES: [string, number][] = [['walk', 0.3], ['punch_combo', 0.6], ['kick_roundhouse', 0.5], ['squat', 0.6], ['cheer', 0.5], ['swim_freestyle', 0.4]];
/** Bones a body's skeleton moves (a carried bag rides its own bone in Ara). */
const BODY = /^(Hips|Spine\d?|Neck|Head|(Left|Right)(Shoulder|Arm|ForeArm|Hand.*|UpLeg|Leg|Foot|ToeBase))$/;
const KEY_JOINTS = ['Hips', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];

const paramsOf = (p: Partial<HumanParams> & { preset?: string }, restPose: 'A' | 'T' = 'A'): HumanParams => {
  const { preset, ...own } = p;
  return sanitizeParams({ ...DEFAULT_PARAMS, ...(preset ? structuredClone(PRESETS[preset]) : {}), ...own, rig: 'game', restPose, faceShapes: false });
};
/** The character's bare mesh as a model: one mesh per material, no skeleton. */
function bare(ch: Character): Group {
  const root = new Group(), geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(Float32Array.from(ch.mesh.positions), 3));
  for (const g of ch.mesh.groups) { const gg = geo.clone();gg.setIndex(new BufferAttribute(g.indices, 1));root.add(new Mesh(gg, new MeshStandardMaterial())); }
  return root;
}
/** A character's vertices in a frame (linear blend skinning, as three.js draws it). */
function posed(ch: Character, frame: Frame): { at: Float32Array } {
  const B = ch.rig!.bones, bind = B.map((b) => new Quaternion(...quatOf(b.rot))), wq: Quaternion[] = [], wp: Vector3[] = [];
  B.forEach((b, i) => {
    const q = new Quaternion(...frame.rot[i]);
    if (b.parent < 0) { wq[i] = q;wp[i] = new Vector3(...(frame.rootPos.get(i) ?? b.head)); return; }
    const local = new Vector3(...b.head).sub(new Vector3(...B[b.parent].head)).applyQuaternion(bind[b.parent].clone().invert());
    wq[i] = wq[b.parent].clone().multiply(q);wp[i] = local.applyQuaternion(wq[b.parent]).add(wp[b.parent]);
  });
  const one = new Vector3(1, 1, 1), skin = B.map((b, i) => new Matrix4().compose(wp[i], wq[i], one).multiply(new Matrix4().compose(new Vector3(...b.head), bind[i], one).invert()));
  const P = ch.mesh.positions, J = ch.mesh.joints!, W = ch.mesh.weights!, at = new Float32Array(P.length), v = new Vector3(), acc = new Vector3(), t = new Vector3();
  for (let i = 0; i < P.length / 3; i++) {
    v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);acc.set(0, 0, 0);
    for (let k = 0; k < 4; k++) if (W[i * 4 + k]) acc.addScaledVector(t.copy(v).applyMatrix4(skin[J[i * 4 + k]]), W[i * 4 + k]);
    at.set([acc.x, acc.y, acc.z], i * 3);
  }
  return { at };
}
/** For each vertex of `a`, the nearest of `b`. */
function nearest(a: Float32Array, b: Float32Array): Uint32Array {
  const cell = 0.01, key = (x: number, y: number, z: number) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`, grid = new Map<string, number[]>();
  for (let i = 0; i < b.length / 3; i++) { const k = key(b[i * 3], b[i * 3 + 1], b[i * 3 + 2]);(grid.get(k) ?? grid.set(k, []).get(k)!).push(i); }
  const out = new Uint32Array(a.length / 3);
  for (let i = 0; i < out.length; i++) {
    const x = a[i * 3], y = a[i * 3 + 1], z = a[i * 3 + 2];
    let best = 0, bd = Infinity;
    for (let r = 0; r < 4 && bd === Infinity; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
      for (const j of grid.get(key(x + dx * cell, y + dy * cell, z + dz * cell)) ?? []) { const d = (b[j * 3] - x) ** 2 + (b[j * 3 + 1] - y) ** 2 + (b[j * 3 + 2] - z) ** 2;if (d < bd) { bd = d;best = j; } }
    }
    out[i] = best;
  }
  return out;
}
const percentile = (xs: number[], p: number) => { const s = [...xs].sort((a, b) => a - b);return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const cm = (m: number) => (m * 100).toFixed(1);
const named = (ch: Character) => new Map(ch.rig!.bones.map((b) => [b.name.replace(/^mixamorig:?/, ''), b.head]));

for (const c of CASES) {
  await check(`${c.name}: rigged close to Ara's own rig`, async () => {
    const truth = await buildHuman(lib, paramsOf(c.params, c.pose));
    const done = await rigModel(bare(truth), { bodies: bodiesFor, name: 'model' });
    assert.deepEqual(done.held, [], 'holds nothing');
    const rigged = (await characterFromModel(done.root, { name: 'model', textureKey: 'model', format: 'gltf' })).character;
    // Both in Ara's space (the rigger and the importer each stand the model on the floor and centre it).
    const tb = new Box3().setFromArray(truth.mesh.positions), rb = new Box3().setFromArray(rigged.mesh.positions), sb = new Box3().setFromObject(done.root);
    const back = (p: number[], from: Box3) => [p[0] - from.min.x + tb.min.x, p[1] - from.min.y + tb.min.y, p[2] - from.min.z + tb.min.z];
    const tj = named(truth), rj = new Map([...named(rigged)].map(([n, p]) => [n, back(p, rb)]));
    const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    // Marks: the chin where it is seen, the groin at the body's crotch (where Ara's bodies have it under the hip joints).
    let H = 0;
    for (let i = 1; i < truth.mesh.positions.length; i += 3) H = Math.max(H, truth.mesh.positions[i]);
    const m = done.marks as unknown as Record<string, number[]>, at = (k: string) => back(m[k], sb);
    const chin = findChin(truth.mesh.positions, H) ?? tj.get('Head')![1] / 1.049, groin = (tj.get('LeftUpLeg')![1] + tj.get('RightUpLeg')![1]) / 2 / 1.136;
    const marks: Record<string, number> = { chin: Math.abs(at('chin')[1] - chin), groin: Math.abs(at('groin')[1] - groin) };
    for (const [k, j] of [['leftElbow', 'LeftForeArm'], ['rightElbow', 'RightForeArm'], ['leftWrist', 'LeftHand'], ['rightWrist', 'RightHand'], ['leftKnee', 'LeftLeg'], ['rightKnee', 'RightLeg']]) marks[k] = dist(at(k), tj.get(j)!);
    const worstMark = Object.entries(marks).reduce((a, b) => (b[1] > a[1] ? b : a));
    const worstJoint = KEY_JOINTS.map((j) => [j, dist(tj.get(j)!, rj.get(j)!)] as const).reduce((a, b) => (b[1] > a[1] ? b : a));
    // Poses: the same frame on both, vertex by vertex, lined up by their average offset (where root motion or a planted
    // foot puts each is another matter); arms hang alike in both.
    rigged.rig!.armHang = truth.rig!.armHang;
    const map = nearest(Float32Array.from(rigged.mesh.positions, (_, i) => back([rigged.mesh.positions[i - (i % 3)], rigged.mesh.positions[i - (i % 3) + 1], rigged.mesh.positions[i - (i % 3) + 2]], rb)[i % 3]), truth.mesh.positions);
    const body = (() => { const J = truth.mesh.joints!, W = truth.mesh.weights!, out = new Uint8Array(truth.mesh.positions.length / 3);for (let i = 0; i < out.length; i++) { let b = 0;for (let q = 1; q < 4; q++) if (W[i * 4 + q] > W[i * 4 + b]) b = q;out[i] = BODY.test(truth.rig!.bones[J[i * 4 + b]].name) ? 1 : 0; }return out; })();
    const ta = new Animator(truth.rig!), ra = new Animator(rigged.rig!);
    let worstPose: [string, number] = ['', 0];
    for (const [id, frac] of POSES) {
      if (c.skip?.includes(id)) continue;
      const clip = clipById.get(id)!, tf = ta.bake(clip, 10).frames, rf = ra.bake(clip, 10).frames, f = Math.round(frac * (tf.length - 1));
      const tp = posed(truth, tf[f]), rp = posed(rigged, rf[f]), pairs: [number[], number][] = [], off = [0, 0, 0];
      for (let i = 0; i < rp.at.length / 3; i++) {
        const j = map[i];
        if (!body[j]) continue;
        const q = back([rp.at[i * 3], rp.at[i * 3 + 1], rp.at[i * 3 + 2]], rb);
        pairs.push([q, j]);for (let d = 0; d < 3; d++) off[d] += q[d] - tp.at[j * 3 + d];
      }
      for (let d = 0; d < 3; d++) off[d] /= pairs.length;
      const ds = pairs.map(([q, j]) => Math.hypot(q[0] - off[0] - tp.at[j * 3], q[1] - off[1] - tp.at[j * 3 + 1], q[2] - off[2] - tp.at[j * 3 + 2]));
      const p95 = percentile(ds, 0.95);
      if (p95 > worstPose[1]) worstPose = [id, p95];
    }
    console.log(`      marks within ${cm(worstMark[1])} cm (${worstMark[0]}), joints ${cm(worstJoint[1])} cm (${worstJoint[0]}), poses ${cm(worstPose[1])} cm (${worstPose[0]})`);
    assert.ok(worstJoint[1] * 100 <= c.joints, `${worstJoint[0]} is ${cm(worstJoint[1])} cm from Ara's (at most ${c.joints})`);
    assert.ok(worstPose[1] * 100 <= c.poses, `in ${worstPose[0]}, 5% of the vertices are over ${cm(worstPose[1])} cm from Ara's (at most ${c.poses})`);
  });
}

await check('a dress to the floor (its train behind) keeps the model facing forward', async () => {
  const truth = await buildHuman(lib, paramsOf({ preset: 'The Bride' }));
  const done = await rigModel(bare(truth), { bodies: bodiesFor, name: 'model' });
  const rigged = (await characterFromModel(done.root, { name: 'model', textureKey: 'model', format: 'gltf' })).character, j = named(rigged);
  assert.ok(j.get('LeftHand')![0] > 0.15 && j.get('RightHand')![0] < -0.15, 'left hand on the left');
  let back = 0, front = 0;
  for (let i = 2; i < rigged.mesh.positions.length; i += 3) { back = Math.min(back, rigged.mesh.positions[i]);front = Math.max(front, rigged.mesh.positions[i]); }
  assert.ok(-back > front, 'the train is behind');
});

// A rifle's stock rests along the forearm, and some of it may follow the forearm.
for (const [weapon, most] of [['sword', 0.99], ['rifle', 0.95]] as const) {
  await check(`a ${weapon} in the hand moves with the hand as one`, async () => {
    const truth = await buildHuman(lib, paramsOf({ ...CASES[0].params, weapon }));
    const parts = truth.weapon!.parts.length, done = await rigModel(bare(truth), { bodies: bodiesFor, name: 'model' });
    assert.deepEqual(done.held, ['Right']);
    // The weapon's surfaces are the last meshes (Ara builds it last), each holding every vertex: those it draws.
    const meshes: Mesh[] = [];
    done.root.traverse((o) => { if ((o as Mesh).isMesh) meshes.push(o as Mesh); });
    const bones = (meshes[0] as unknown as { skeleton: { bones: { name: string }[] } }).skeleton.bones.map((b) => b.name);
    let on = 0, all = 0;
    for (const mesh of meshes.slice(-parts)) {
      const index = mesh.geometry.index!, J = mesh.geometry.getAttribute('skinIndex'), W = mesh.geometry.getAttribute('skinWeight');
      for (const v of new Set(index.array)) for (let k = 0; k < 4; k++) { const w = W.getComponent(v, k);all += w;if (bones[J.getComponent(v, k)] === 'RightHand') on += w; }
    }
    console.log(`      ${(100 * on / all).toFixed(1)}% of the ${weapon} on the right hand`);
    assert.ok(on / all > most, `only ${(100 * on / all).toFixed(1)}% of the ${weapon} follows the hand`);
  });
}

await check('moving a mark 2 cm moves no joint more than 6 cm', async () => {
  const truth = await buildHuman(lib, paramsOf(CASES[0].params));
  const { meshes } = plainMeshes(bare(truth)), pivot = new Group(), holder = new Group();
  for (const mesh of meshes) holder.add(mesh);
  pivot.add(holder);
  const H = standUp(pivot, meshes), p = pointsOf(meshes), f = 1.75 / H, base = guessMarks(p, H);
  const scaled = Float32Array.from(p, (x) => x * f), templates = await bodiesFor(restPoseOf(base));
  const at = (marks: Marks, t: Template) => placeSkeleton(scaled, Object.fromEntries(MARK_KEYS.map((k) => [k, marks[k].map((x) => x * f)])) as unknown as Marks, t);
  let worst = 0, what = '';
  for (const t of templates) {
    const was = at(base, t);
    for (const k of MARK_KEYS) for (const d of [[0.02, 0, 0], [-0.02, 0, 0], [0, 0.02, 0], [0, -0.02, 0]]) {
      const moved = { ...base, [k]: base[k].map((x, i) => x + d[i] / f) } as Marks, now = at(moved, t);
      for (const j of KEY_JOINTS) { const a = was.get(j)!, b = now.get(j)!, m = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / f;if (m > worst) { worst = m;what = `${k} → ${j}`; } }
    }
  }
  console.log(`      worst ${cm(worst)} cm (${what})`);
  assert.ok(worst < 0.06, `${what} moved ${cm(worst)} cm`);
});

console.log(`Rigger checks passed (${passed}) in ${((performance.now() - started) / 1000).toFixed(0)} s.`);
