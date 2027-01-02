/**
 * Content packs: the pack format's checks, converting animation files (FBX and GLB written by Ara's own exporter,
 * so the result can be compared with the clip that made them; turned and helper-boned versions as other tools write
 * them; CMU BVH), loading packs into Ara's lists, and films, exports and the library using their animations; garments
 * fitted to Ara's bodies, packed, loaded and worn.
 *   npm run test:packs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AnimationClip, Object3D, Texture, TextureLoader, type KeyframeTrack } from 'three';
import { BUILT_IN_CLIPS, CLIPS, addClips, clipById, onClipsChange, removeClips } from '../src/core/anim/clips';
import { animationGroup } from '../src/core/anim/groups';
import { Animator } from '../src/core/anim/evaluate';
import { bvhTake, CMU_MAP, groundLine, parseBvh, stillFingers, uprightTake, type Take } from '../src/core/anim/mocap';
import { qaxis, qmul, qconj, qrot } from '../src/core/anim/quat';
import { boneMapFor, jointNames, takeFromClip } from '../src/three/anim/take-three';
import { buildHuman } from '../src/core/human';
import { DEFAULT_PARAMS, PRESETS, type HumanParams } from '../src/core/params';
import { animationNames, buildPack, cleanName, guessCategory, guessSlot, idFrom, parsePackSource, importAnimations, packAnimation, readAnimationFile, restLead, type AnimationFile } from '../src/three/packs/build';
import { packCharacterItems, parsePack, PACK_CATEGORIES, MAX_HEAD_TRIANGLES, type Pack } from '../src/core/packs/format';
import { ensurePacks, loadedPacks, missingPackMessage, onPacksChange, packRefsFor, readPackRefs, registerPack, syncPacks, unregisterPack } from '../src/core/packs';
import { DEFAULT_EXPORT, exportClipName, planExport, runExport } from '../src/export';
import { filmJson, parseFilm } from '../src/studio/film';
import { presetCode } from '../src/studio/project';
import { clipIds } from '../packages/cli/src/library/generate';
import { nodeLibrary } from './node-assets';
import { AssetLibrary } from '../src/core/assets';
import { neededTargets } from '../src/core/morph';
import { deflateSync } from 'node:zlib';
import { fitGarment, heldGarment, referenceBodyObj } from '../src/core/packs/fit-garment';
import { REGION } from '../src/core/garments/body';
import { PLAIN_BOTTOM, PLAIN_BOTTOM_STYLE, PLAIN_TOP, wearSeparates } from '../src/core/garments/sets';
import { WEAR_STATES } from '../src/core/garments/sewn';
import { packOutfits, packSlot, wearPackGarment } from '../src/core/packs/garments';
import { packHead, packHeads } from '../src/core/packs/heads';
import { readGarmentFile, readObj } from '../src/three/packs/garment-file';
import { decodePack, encodePack } from '../src/core/pack';
import { fromBase64, GARMENT_SLOTS, toBase64 } from '../src/core/packs/format';
import { applyTargets, targetWeights } from '../src/core/morph';
import { encodeCharacter } from '../src/app/share';

// three.js's loaders can't decode images in Node; only motion is read.
(globalThis as { self?: unknown }).self ??= globalThis;
TextureLoader.prototype.load = function (_url: string, onLoad?: (t: Texture) => void) { const t = new Texture();onLoad?.(t);return t; } as TextureLoader['load'];

let passed = 0;
const started = performance.now();
async function check(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed++;
  console.log(`  ok  ${name}`);
}
const throws = (fn: () => unknown, pattern: RegExp, what: string) => assert.throws(fn, (e: Error) => pattern.test(e.message) || assert.fail(`${what}: "${e.message}" doesn't match ${pattern}`));

const lib = await nodeLibrary();
const params: HumanParams = { ...DEFAULT_PARAMS, ...PRESETS['The Adventurer'], name: 'Pack check', detail: 'low' };
const ch = await buildHuman(lib, params);
const animator = new Animator(ch.rig!, ch.face);

/** Ara's own export of some clips, read back as an animation file. */
async function exported(format: 'glb' | 'fbx', clips: string[]): Promise<{ bytes: Uint8Array; file: AnimationFile }> {
  const settings = { ...DEFAULT_EXPORT, mode: 'animated' as const, format, packaging: 'embedded' as const, clips, vehicleFile: false, stageProps: false };
  const out = await runExport(lib, ch, planExport(ch, settings));
  return { bytes: out.data, file: await readAnimationFile(out.data, `test.${format}`) };
}
/** The furthest a hand, ankle, toe tip or the head is from where `want` puts it, in metres, over the clip. */
function endError(want: string, got: { sample: (t: number) => unknown; duration: number } & Parameters<Animator['frame']>[0]) {
  const a = clipById.get(want)!, names = ch.rig!.bones.map((b) => b.name);
  let worst = 0;
  for (let i = 0; i <= 8; i++) {
    const t = (a.duration * i) / 8, A = animator.positions(animator.frame(a, t)), B = animator.positions(animator.frame(got, t));
    A.forEach((p, k) => { if (/^(Left|Right)(Hand|Foot|Toe_End)$|^Head$/.test(names[k])) worst = Math.max(worst, Math.hypot(p[0] - B[k][0], p[1] - B[k][1], p[2] - B[k][2])); });
  }
  return worst;
}
const packOf = (animations: Pack['animations'], id = 'test-pack'): Pack => ({ kind: 'ara-pack', version: 1, id, name: 'Test pack', animations });

console.log('Pack format');
const glb = await exported('glb', ['wave', 'walk', 'sit_idle']);
const wave = packAnimation(glb.file, 'test.glb', { file: 'test.glb', clip: 'Wave', id: 'wave', name: 'Wave', category: 'Emotes' });
const good = packOf([wave]);
await check('a pack written by the builder passes its own checks', () => { assert.equal(parsePack(JSON.stringify(good)).animations![0].id, 'wave'); });
await check('malformed packs are refused with a message that says what to fix', () => {
  const bad = (change: (p: Record<string, any>) => void) => { const p = structuredClone(good) as Record<string, any>;change(p);return JSON.stringify(p); };
  throws(() => parsePack('not json'), /isn't JSON/, 'not JSON');
  throws(() => parsePack(bad((p) => { p.kind = 'ara-studio'; })), /isn't an Ara pack/, 'kind');
  throws(() => parsePack(bad((p) => { p.version = 2; })), /version 2/, 'version');
  throws(() => parsePack(bad((p) => { p.id = 'Bad ID'; })), /lower-case/, 'pack id');
  throws(() => parsePack(bad((p) => { p.animations = []; })), /nothing in it/, 'empty');
  throws(() => parsePack(bad((p) => { p.animations.push(p.animations[0]); })), /Two animations/, 'duplicate');
  throws(() => parsePack(bad((p) => { p.animations[0].category = 'Vehicles'; })), /category must be one of/, 'behaviour category');
  throws(() => parsePack(bad((p) => { p.animations[0].motion.bones[0] = 'Tail'; })), /isn't a bone Ara animates/, 'unknown bone');
  throws(() => parsePack(bad((p) => { p.animations[0].motion.rot = p.animations[0].motion.rot.slice(8); })), /wrong amount of data/, 'short data');
  throws(() => parsePack(bad((p) => { p.animations[0].motion.rot = '!!!!' + p.animations[0].motion.rot.slice(4); })), /base64/, 'not base64');
  throws(() => parsePack(bad((p) => { p.animations[0].motion.bones = p.animations[0].motion.bones.filter((b: string) => b !== 'LeftFoot'); })), /doesn't move LeftFoot/, 'missing bone');
  throws(() => parsePack(bad((p) => { p.animations[0].motion.duration = Infinity; })), /duration/, 'non-finite');
  throws(() => parsePack(bad((p) => { p.homepage = 'javascript:alert(1)'; })), /web address/, 'homepage');
});
await check('pack categories exist among Ara\'s', () => { for (const c of PACK_CATEGORIES) assert.ok(BUILT_IN_CLIPS.some((x) => x.category === c), c); });

console.log('Converting animations');
await check('Ara\'s own wave comes back through GLB within 1.5 cm', async () => {
  registerPack(JSON.stringify(good));
  const err = endError('wave', clipById.get('test-pack/wave')!);
  unregisterPack('test-pack');
  assert.ok(err < 0.015, `${(err * 100).toFixed(1)} cm`);
});
const fbx = await exported('fbx', ['wave', 'walk']);
await check('the same through FBX (Mixamo\'s format)', async () => {
  registerPack(JSON.stringify(packOf([packAnimation(fbx.file, 'test.fbx', { file: 'test.fbx', clip: 'Wave', id: 'wave', name: 'Wave', category: 'Emotes' })])));
  const err = endError('wave', clipById.get('test-pack/wave')!);
  unregisterPack('test-pack');
  assert.ok(err < 0.015, `${(err * 100).toFixed(1)} cm`);
});
// The exported walk plays in place, so its hips sway a little differently from Ara's travelling walk: 2.5 cm.
await check('feet keep their pose: Ara\'s walk comes back through FBX with toes within 2.5 cm', async () => {
  registerPack(JSON.stringify(packOf([packAnimation(fbx.file, 'test.fbx', { file: 'test.fbx', clip: 'Walk', id: 'walk', name: 'Walk', category: 'Locomotion' })])));
  const err = endError('walk', clipById.get('test-pack/walk')!);
  unregisterPack('test-pack');
  assert.ok(err < 0.025, `${(err * 100).toFixed(1)} cm`);
});
await check('a skeleton named another way (Character Creator, with toes) converts the same, keeping only the bones animations drive', async () => {
  const file = await readAnimationFile(glb.bytes, 'cc.glb') as Extract<AnimationFile, { root: unknown }>;
  const cc: Record<string, string> = { Hips: 'CC_Base_Hip', Spine: 'CC_Base_Waist', Spine1: 'CC_Base_Spine01', Spine2: 'CC_Base_Spine02', Neck: 'CC_Base_NeckTwist01', Head: 'CC_Base_Head' };
  for (const s of ['Left', 'Right']) for (const [ara, own] of [['Shoulder', 'Clavicle'], ['Arm', 'Upperarm'], ['ForeArm', 'Forearm'], ['Hand', 'Hand'], ['UpLeg', 'Thigh'], ['Leg', 'Calf'], ['Foot', 'Foot'], ['ToeBase', 'ToeBase']]) cc[s + ara] = `CC_Base_${s[0]}_${own}`;
  file.root.traverse((o) => { if (cc[o.name]) o.name = cc[o.name]; });
  for (const clip of file.clips) for (const t of clip.tracks) { const [bone, prop] = t.name.split('.');if (cc[bone]) t.name = `${cc[bone]}.${prop}`; }
  const walk = packAnimation(file, 'cc.glb', { file: 'cc.glb', clip: 'Walk', id: 'walk', name: 'Walk', category: 'Locomotion' });
  assert.ok(!walk.motion.bones.some((b) => /Toe/.test(b)), 'no toes in the motion');
  registerPack(JSON.stringify(packOf([walk])));
  const err = endError('walk', clipById.get('test-pack/walk')!);
  unregisterPack('test-pack');
  assert.ok(err < 0.025, `${(err * 100).toFixed(1)} cm`);
});
await check('a skeleton facing the other way, lying along Z (as some tools export) converts the same', async () => {
  const turned = await readAnimationFile(glb.bytes, 'turned.glb') as Extract<AnimationFile, { root: unknown }>;
  const wrapper = new Object3D();
  wrapper.quaternion.set(...qmul(qaxis([0, 1, 0], 180), qaxis([1, 0, 0], -90)));
  for (const c of [...turned.root.children]) wrapper.add(c);
  turned.root.add(wrapper);
  const again = packAnimation(turned, 'turned.glb', { file: 'turned.glb', clip: 'Wave', id: 'wave', name: 'Wave', category: 'Emotes' });
  registerPack(JSON.stringify(packOf([again])));
  const err = endError('wave', clipById.get('test-pack/wave')!);
  unregisterPack('test-pack');
  assert.ok(err < 0.015, `${(err * 100).toFixed(1)} cm`);
});
await check('fingers: tips without end bones (as many FBX files have) stay in line; fingers left at rest get a relaxed hand', async () => {
  const file = await readAnimationFile(glb.bytes, 'tips.glb') as Extract<AnimationFile, { root: unknown }>;
  const opts = { file: 'tips.glb', clip: 'Walk', id: 'walk', category: 'Locomotion' as const };
  const whole = packAnimation(file, 'tips.glb', opts);
  file.root.traverse((o) => { if (/Hand(Thumb|Index|Middle|Ring|Pinky)3$/.test(o.name)) o.clear(); });
  const tipless = packAnimation(file, 'tips.glb', opts);
  registerPack(JSON.stringify(packOf([whole])));
  const A = clipById.get('test-pack/walk')!;
  registerPack(JSON.stringify(packOf([tipless], 'test-pack-2')));
  const B = clipById.get('test-pack-2/walk')!;
  const names = ch.rig!.bones.map((b) => b.name);
  let worst = 0;
  for (const t of [0.2, 0.6]) {
    const a = animator.frame(A, t).rot, b = animator.frame(B, t).rot;
    names.forEach((n, k) => { if (/Hand(Thumb|Index|Middle|Ring|Pinky)3$/.test(n)) worst = Math.max(worst, 2 * Math.acos(Math.min(1, Math.abs(a[k][0] * b[k][0] + a[k][1] * b[k][1] + a[k][2] * b[k][2] + a[k][3] * b[k][3]))) * 180 / Math.PI); });
  }
  unregisterPack('test-pack');unregisterPack('test-pack-2');
  assert.ok(worst < 25, `fingertips turn ${worst.toFixed(1)} degrees without end bones`);
  // Rest-relative rotations: a finger turning with its hand is at rest; one curled is held in a pose of its own.
  const I: [number, number, number, number] = [0, 0, 0, 1], curled = qaxis([1, 0, 0], 40);
  const bones: [string, number][] = [['LeftHand', 0], ['LeftHandIndex1', 1], ['RightHand', 2], ['RightHandIndex1', 3]];
  const poses = [{ world: [qaxis([0, 1, 0], 30), qaxis([0, 1, 0], 30), I, curled] }];
  assert.deepEqual([...stillFingers(bones, poses)], ['LeftHandIndex1']);
});
await check('helper joints that repeat a bone\'s name (FBX) are folded into the bone', async () => {
  const file = await readAnimationFile(glb.bytes, 'helpers.glb') as Extract<AnimationFile, { root: unknown }>;
  const map = boneMapFor(jointNames(file.root)), hips = Object.keys(map).find((k) => map[k] === 'Hips')!;
  const plain = takeFromClip(file.root, file.clips[0], hips, 30).joints.length;
  file.root.traverse((o) => { if (map[o.name] && o.children.length) { const helper = new Object3D();helper.name = o.name;o.add(helper); } });
  assert.equal(takeFromClip(file.root, file.clips[0], hips, 30).joints.length, plain);
});
await check('loops: motion meant to repeat loops when it ends where it starts; one-off moves don\'t; pack.json can say', () => {
  const opts = (clip: string, category: 'Locomotion' | 'Emotes') => ({ file: 'test.glb', clip, category });
  assert.equal(packAnimation(glb.file, 'test.glb', opts('Walk', 'Locomotion')).motion.loop, true, 'a walk');
  assert.equal(packAnimation(glb.file, 'test.glb', opts('Walk', 'Emotes')).motion.loop, false, 'the same motion named as a one-off move');
  assert.equal(packAnimation(glb.file, 'test.glb', { ...opts('Wave', 'Emotes'), loop: true }).motion.loop, true, 'pack.json decides');
});
await check('the converter keeps motion, travel and fingers in proportion', () => {
  const walk = packAnimation(glb.file, 'test.glb', { file: 'test.glb', clip: 'Walk', id: 'walk', category: 'Locomotion' }).motion;
  assert.ok(walk.bones.includes('LeftHandIndex1') || !ch.rig!.bones.some((b) => b.name === 'LeftHandIndex1'), 'fingers kept');
  assert.ok(walk.frames >= 24, 'frames');
});
const bvhPath = join(import.meta.dirname, '../vendor/mocap/cmu/01_01.bvh');
await check('CMU recordings keep their skeleton family and need no turning (the built-in clips stay as they are)', () => {
  let text: string;
  try { text = readFileSync(bvhPath, 'utf8'); } catch { console.log('      (vendor/mocap not downloaded: run npm run setup-assets to include this check)');return; }
  const bvh = parseBvh(text), map = boneMapFor(bvh.joints.map((j) => j.name)), take = bvhTake(bvh);
  assert.equal(map.LowerBack, CMU_MAP.LowerBack);
  assert.equal(uprightTake(take, map), take);
  const turned: Take = { ...take, joints: take.joints.map((j) => ({ ...j, offset: qrot(qaxis([0, 1, 0], 180), j.offset), ...(j.tip ? { tip: qrot(qaxis([0, 1, 0], 180), j.tip) } : {}) })), poses: take.poses.map((P) => ({ world: P.world.map((q) => qmul(qmul(qaxis([0, 1, 0], 180), q), qconj(qaxis([0, 1, 0], 180)))), hips: qrot(qaxis([0, 1, 0], 180), P.hips) })) };
  const back = uprightTake(turned, map);
  for (const [k, j] of back.joints.entries()) for (let d = 0; d < 3; d++) assert.ok(Math.abs(j.offset[d] - take.joints[k].offset[d]) < 1e-6, 'turned back');
});
await check('a recording\'s calibration frame is left out, and smooth motion keeps its start', () => {
  let text: string;
  try { text = readFileSync(bvhPath, 'utf8'); } catch { console.log('      (vendor/mocap not downloaded: run npm run setup-assets to include this check)');return; }
  const take = bvhTake(parseBvh(text));
  assert.equal(restLead(take), 1, 'CMU opens on one calibration frame');
  assert.equal(restLead({ ...take, poses: take.poses.slice(1) }), 0, 'the motion itself');
});
await check('a floor that drifts is found and taken out; a jump\'s flight and a toe that dips through it are not the floor', () => {
  // A walk on a floor rising 3 units over 300 frames, with a jump at frames 100-130 and a dip at frame 200.
  const low = Array.from({ length: 300 }, (_, f) => f * 0.01 + (f % 30 < 15 ? 0 : 1) + (f >= 100 && f < 130 ? 8 : 0) - (f === 200 ? 2 : 0));
  const line = groundLine(low, 0, 299, 30, 2)!;
  assert.ok(Math.abs(line.slope - 0.01) < 0.002, `slope ${line.slope}`);
  assert.ok(Math.abs(line.at) < 0.3, `ground ${line.at}`);
  assert.equal(groundLine(low.slice(0, 40), 0, 39, 30, 2), undefined, 'too short to tell');
});
await check('a skeleton built lying down whose motion stands up (some BVH exporters) plays upright, facing +Z', () => {
  let text: string;
  try { text = readFileSync(bvhPath, 'utf8'); } catch { console.log('      (vendor/mocap not downloaded: run npm run setup-assets to include this check)');return; }
  const bvh = parseBvh(text), map = boneMapFor(bvh.joints.map((j) => j.name)), take = bvhTake(bvh);
  // The same recording with its skeleton laid along +Z: the motion's rotations stand it back up, as such files do.
  const lay = qaxis([1, 0, 0], 90), unlay = qconj(lay);
  const lying: Take = { ...take, joints: take.joints.map((j) => ({ ...j, offset: qrot(lay, j.offset), ...(j.tip ? { tip: qrot(lay, j.tip) } : {}) })), poses: take.poses.map((P) => ({ world: P.world.map((q) => qmul(q, unlay)), hips: P.hips })) };
  const fixed = uprightTake(lying, map), k = (g: string) => fixed.joints.findIndex((j) => map[j.name] === g);
  const posed = (t: Take, f: number) => { const p: number[][] = [];t.joints.forEach((j, i) => { p[i] = j.parent < 0 ? t.poses[f].hips : qrot(t.poses[f].world[j.parent], j.offset).map((x, d) => x + p[j.parent][d]); });return p; };
  const unit = (v: number[]) => v.map((x) => x / Math.hypot(...v));
  for (const f of [0, Math.floor(fixed.poses.length / 2)]) {
    const p = posed(fixed, f), up = unit(p[k('Head')].map((x, d) => x - p[k('Hips')][d]));
    assert.ok(up[1] > 0.9, `frame ${f}: standing (up ${up.map((x) => x.toFixed(2))})`);
    // Only turned about the vertical: the hips keep their height.
    assert.ok(Math.abs(p[k('Hips')][1] - posed(take, f)[k('Hips')][1]) < 1e-3, `frame ${f}: hips height kept`);
  }
  const first = posed(fixed, 0), left = unit(first[k('LeftUpLeg')].map((x, d) => x - first[k('RightUpLeg')][d]));
  assert.ok(left[0] > 0.9, `facing +Z as it starts (left ${left.map((x) => x.toFixed(2))})`);
  // Its rest pose is turned upright too.
  const rest: number[][] = [];fixed.joints.forEach((j, i) => { rest[i] = j.parent < 0 ? [0, 0, 0] : j.offset.map((x, d) => x + rest[j.parent][d]); });
  assert.ok(unit(rest[k('Head')].map((x, d) => x - rest[k('Hips')][d]))[1] > 0.9, 'rest pose upright');
});
await check('buildPack converts a whole pack.json', async () => {
  const files: Record<string, Uint8Array> = { 'moves.glb': glb.bytes, 'moves.fbx': fbx.bytes };
  const pack = await buildPack({ id: 'moves', name: 'Moves', license: 'CC0-1.0', animations: [{ file: 'moves.glb', clip: 'Walk', category: 'Locomotion' }, { file: 'moves.fbx', clip: 'Wave', id: 'hello', name: 'Hello', category: 'Emotes' }] }, async (f) => files[f]);
  assert.deepEqual(pack.animations!.map((a) => a.id), ['moves', 'hello']);
  assert.equal(pack.license, 'CC0-1.0');
});

console.log('One-step import');
await check('names are cleaned and groups guessed from file names', () => {
  assert.equal(cleanName('goalkeeper body block (2).fbx'), 'Goalkeeper body block 2');
  assert.equal(cleanName('dir/jog_strafe_left.FBX'), 'Jog strafe left');
  assert.equal(cleanName('SoccerGamePack'), 'Soccer game pack');
  assert.equal(cleanName('mixamo.com'), 'Animation');
  const groups: [string, string][] = [['Goalkeeper body block', 'Sports'], ['Kick soccerball', 'Sports'], ['Jog backward diagonal', 'Locomotion'], ['Hip Hop Dancing', 'Emotes'],
    ['Punching bag', 'Combat'], ['Sitting idle', 'Sitting & lying'], ['Standing idle', 'Idle & stance'], ['Push ups', 'Fitness'], ['Falling back death', 'Reactions'], ['Picking up', 'Interaction'], ['Backflip', 'Actions']];
  for (const [name, want] of groups) assert.equal(guessCategory(name), want, name);
  assert.equal(idFrom('Jog forward', ['jog_forward'], 'item'), 'jog_forward_2');
  assert.equal(idFrom('Soccer game pack', [], 'pack'), 'soccer-game-pack');
});
await check('a still pose (as Mixamo\'s poses download) becomes a stance that holds and loops; a frame in the rest pose (a T-pose) is left out', () => {
  const file = glb.file as Extract<AnimationFile, { root: unknown }>, wave = file.clips.find((c) => /wave/i.test(c.name))!;
  // One frame, keyed twice: the wave's first pose, or each bone as the skeleton rests.
  const still = (value: (t: KeyframeTrack) => number[]) => new AnimationClip('mixamo.com', 1 / 30, wave.tracks.map((t) => { const v = value(t);return new (t.constructor as new (n: string, times: number[], values: number[]) => KeyframeTrack)(t.name, [0, 1 / 30], [...v, ...v]); }));
  const posed = { root: file.root, clips: [still((t) => Array.from(t.values.slice(0, t.getValueSize())))] };
  const rest = { root: file.root, clips: [still((t) => { const [node, prop] = t.name.split('.');return ['position', 'quaternion', 'scale'].includes(prop) ? (file.root.getObjectByName(node) as unknown as Record<string, { toArray(): number[] }>)[prop].toArray() : Array.from(t.values.slice(0, t.getValueSize())); })] };
  assert.deepEqual(animationNames(posed, 'pose.fbx'), ['mixamo.com']);
  assert.deepEqual(animationNames(rest, 'character.fbx'), [], 'a T-pose frame is not a pose');
  const anim = packAnimation(posed, 'Standing pose.fbx', { file: 'Standing pose.fbx', clip: 'mixamo.com', id: 'standing_pose', name: 'Standing pose', category: 'Idle & stance' });
  assert.equal(anim.motion.loop, true);
  assert.ok(Math.abs(anim.motion.duration - 2) < 0.05, `held for ${anim.motion.duration} s`);
});
await check('files become a pack with nothing to fill in: copies and non-animations are skipped, loops only for motion that repeats', async () => {
  const { pack, added, skipped } = await importAnimations([
    { name: 'moves/jog forward.glb', bytes: glb.bytes }, { name: 'moves/jog forward (2).glb', bytes: glb.bytes }, { name: 'moves/readme.txt', bytes: new Uint8Array([104, 105]) },
    { name: 'moves/goalkeeper wave.fbx', bytes: fbx.bytes },
  ], { name: 'My moves' });
  assert.equal(pack.id, 'my-moves');
  assert.deepEqual(skipped.map((s) => s.file), ['moves/readme.txt', 'jog forward (2).glb']);
  // Files in name order: the FBX holds Wave and Walk, the GLB Wave, Walk and Sit idle (chair); repeated names are numbered.
  assert.deepEqual(added.map((a) => [a.name, a.category]), [['Wave', 'Emotes'], ['Walk', 'Locomotion'], ['Wave 2', 'Emotes'], ['Walk 2', 'Locomotion'], ['Sit idle (chair)', 'Sitting & lying']]);
  assert.equal(added.find((a) => a.name === 'Walk')!.motion.loop, true, 'a walk that ends where it starts loops');
  const more = await importAnimations([{ name: 'kick.fbx', bytes: fbx.bytes }], { into: pack });
  assert.equal(more.pack.animations!.length, 7, 'importing into a pack adds to it');
  assert.ok(new Set(more.pack.animations!.map((a) => a.id)).size === 7, 'IDs stay unique');
});
await check('FBX files with a footer of another length still read', async () => {
  const padded = new Uint8Array(fbx.bytes.length + 40);
  padded.set(fbx.bytes);
  padded.fill(7, fbx.bytes.length);
  const file = await readAnimationFile(padded, 'padded.fbx');
  assert.ok('clips' in file && file.clips.length >= 2);
});

console.log('Loading packs');
const atlas = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';
const headPart = {
  name: 'Face', color: '#facc88', positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], indices: [0, 1, 2],
  uvs: [0, 0, 1, 0, 0, 1], morphs: { jawOpen: [0, 0, -0.1, 0] },
};
const variant = { parts: [headPart], texture: atlas, unlit: true, skinColor: '#fedcba' };
const head = { id: 'classic', name: 'Classic', variants: { female: variant } };
const headPack: Pack = { ...good, animations: undefined, heads: [head] };
const mixed = { ...good, heads: [head] };
await check('head-only packs validate each body, shared texture, mesh and facial offsets', () => {
  const both = { ...head, variants: { female: variant, male: { parts: [{ ...headPart, uvs: undefined }] } } };
  assert.deepEqual(parsePack(JSON.stringify({ ...headPack, heads: [both] })).heads, JSON.parse(JSON.stringify([both])));
  const bad = (fields: object) => parsePack({ ...headPack, heads: [{ ...head, variants: { female: { ...variant, ...fields } } }] });
  const badPart = (fields: object) => bad({ parts: [{ ...headPart, ...fields }] });
  throws(() => parsePack({ ...headPack, heads: [{ ...head, variants: {} }] }), /female or male/, 'no variants');
  throws(() => parsePack({ ...headPack, heads: [head, head] }), /already in use/, 'duplicate style');
  throws(() => parsePack({ ...good, heads: [{ ...head, id: 'wave' }] }), /already in use/, 'clip id');
  throws(() => bad({ parts: Array(17).fill(headPart) }), /16 parts/, 'part limit');
  throws(() => bad({ parts: [headPart, { ...headPart, indices: Array(MAX_HEAD_TRIANGLES).fill([0, 1, 2]).flat() }] }), /triangles/, 'total budget');
  throws(() => badPart({ positions: [...headPart.positions.slice(0, -1), Infinity] }), /positions/, 'non-finite position');
  throws(() => badPart({ indices: [0, 1, 3] }), /vertex index/, 'index past end');
  throws(() => badPart({ indices: [0, 1, 1.5] }), /vertex index/, 'fractional index');
  throws(() => badPart({ uvs: [0, 0] }), /UV pair/, 'missing UVs');
  throws(() => badPart({ morphs: { unknown: [] } }), /unknown facial morph/, 'unknown morph');
  throws(() => badPart({ morphs: { jawOpen: [0, 0, 0, 0, 0, 0, 1, 0] } }), /twice/, 'repeated vertex');
  const huge = fromBase64(atlas);
  new DataView(huge.buffer).setUint32(16, 8192);
  throws(() => bad({ texture: toBase64(huge) }), /pixels/, 'oversized atlas');
});
await check('head controls have bounded ranges and sparse offsets for each part', () => {
  const shape = { id: 'chin', name: 'Chin width', min: -1, max: 1, default: 0, deltas: [[2, 0.1, 0, 0], []] };
  const parse = (...shapes: unknown[]) => parsePack({ ...headPack, heads: [{
    ...head, variants: { female: { ...variant, parts: [headPart, headPart], shapes }, male: variant },
  }] }).heads![0].variants;
  assert.deepEqual(parse(shape).female?.shapes, [shape]);
  assert.equal(parse(shape).male?.shapes, undefined);
  throws(() => parse(shape, shape), /two shapes/, 'duplicate id');
  throws(() => parse({ ...shape, id: 'constructor' }), /invalid id/, 'reserved key');
  throws(() => parse({ ...shape, min: 1 }), /less than max/, 'empty range');
  throws(() => parse({ ...shape, default: 2 }), /default/, 'outside the range');
  throws(() => parse({ ...shape, deltas: [[]] }), /one delta list/, 'missing part');
  throws(() => parse({ ...shape, deltas: [[], []] }), /move at least/, 'unused control');
  throws(() => parse({ ...shape, deltas: [[], [3, 0, 0.1, 0]] }), /vertex index/, 'bad point');
  throws(() => parse({ ...shape, deltas: [[0, NaN, 0, 0], []] }), /must be a number/, 'non-finite offset');
});
await check('head choices: hair cuts share the face budget, face styles follow its parts, areas and defaults are checked', () => {
  const cut = { ...headPart, name: 'Hair', morphs: undefined };
  const male = { ...variant, skinColor: '#c08060' };
  const area = { color: '#804020', regions: [[0.5, 0, 1, 0.5]], ovals: [[0, 0, 0.25, 0.25]] };
  const full = {
    ...head, variants: { female: { ...variant, areas: { hair: area, brows: { color: '#402010', regions: [[0, 0.5, 0.5, 0.6]] } }, defaults: { hair: 'bob', face: 'soft' } }, male },
    hair: [{ id: 'bob', name: 'Bob', parts: [cut] }, { id: 'crop', name: 'Crop', parts: [cut], variants: { male: { parts: [cut, cut] } } }],
    faces: [{ id: 'soft', name: 'Soft', variants: { female: { moves: [[1, 0, 0.01, 0]], morphs: [{ jawOpen: [2, 0, -0.05, 0] }] }, male: {} } }],
  };
  const parse = (fields: object) => parsePack({ ...headPack, heads: [{ ...full, ...fields }] }).heads![0];
  assert.deepEqual(parse({}), JSON.parse(JSON.stringify(full)), 'a head with choices reads back as written');
  const withFemale = (fields: object) => parse({ variants: { female: { ...variant, ...fields }, male } });
  // Each cut is checked with the face of every body it fits: here the face plus the cut passes the limit.
  const big = { ...cut, positions: Array(3 * 3).fill(0), indices: Array(MAX_HEAD_TRIANGLES).fill([0, 1, 2]).flat() };
  assert.ok(parsePack({ ...headPack, heads: [{ ...head, variants: { female: { ...variant, parts: [big] } } }] }), 'the face alone may use the whole budget');
  throws(() => parse({ hair: [{ id: 'bob', name: 'Bob', parts: [big] }] }), /and the face have more than 20000 triangles.*share that budget/, 'face + cut budget');
  throws(() => parse({ hair: [{ id: 'bob', name: 'Bob', parts: [cut], variants: { male: { parts: [big] } } }] }), /bob\) male and the face have more than/, 'a body’s own cut');
  throws(() => parse({ hair: [{ id: 'bob', name: 'Bob', parts: Array(16).fill(cut) }] }), /1 to 15 parts, as the face has 1/, 'part limit with the face');
  throws(() => parse({ hair: [{ id: 'bob', name: 'Bob' }] }), /needs parts or a female or male variant/, 'empty cut');
  throws(() => parse({ hair: [{ id: 'bob', name: 'Bob', parts: [cut] }, { id: 'bob', name: 'Bob 2', parts: [cut] }] }), /two hair choices/, 'duplicate cut');
  throws(() => parse({ hair: Array.from({ length: 9 }, (_, i) => ({ id: `c${i}`, name: 'Cut', parts: [cut] })) }), /1 to 8 choices/, 'choice limit');
  throws(() => parse({ hair: [{ id: 'bob', name: 'Bob', parts: [cut], variants: { female: { parts: [cut] }, male: { parts: [cut] } } }] }), /parts fit no body/, 'shared parts nobody wears');
  throws(() => parse({ variants: { female: full.variants.female }, faces: undefined, hair: [{ id: 'bob', name: 'Bob', variants: { male: { parts: [cut] } } }] }), /male variant, but the head has none/, 'cut for a missing body');
  // Face styles move the face's own parts and add to its facial offsets.
  throws(() => parse({ faces: [{ id: 'soft', name: 'Soft', variants: { female: { moves: [] } } }] }), /one entry for each of the 1 face parts/, 'moves per part');
  throws(() => parse({ faces: [{ id: 'soft', name: 'Soft', variants: { female: { moves: [[3, 0, 0, 0]] } } }] }), /vertex index/, 'move past the part');
  throws(() => parse({ faces: [{ id: 'soft', name: 'Soft', variants: { female: { morphs: [{ grin: [] }] } } }] }), /unknown facial morph/, 'unknown target');
  throws(() => parse({ faces: [{ id: 'Soft', name: 'Soft', variants: { female: {} } }] }), /lower-case/, 'face id');
  // Areas name the painted parts of the texture the user can recolour.
  throws(() => withFemale({ areas: { hat: area } }), /unknown area "hat"/, 'unknown area');
  throws(() => withFemale({ areas: { hair: { ...area, regions: [[0.5, 0, 0.4, 1]] } } }), /left < right/, 'empty rectangle');
  throws(() => withFemale({ areas: { hair: { color: '#804020' } } }), /1 to 16 regions/, 'area without regions');
  throws(() => withFemale({ areas: { hair: { ...area, regions: Array(17).fill([0, 0, 1, 1]), ovals: undefined } } }), /1 to 16 regions/, 'region limit');
  throws(() => withFemale({ texture: undefined, parts: [{ ...headPart, uvs: undefined }], areas: { hair: area } }), /areas need a texture/, 'areas without a texture');
  const grey = fromBase64(atlas);
  grey[25] = 0;
  throws(() => withFemale({ texture: toBase64(grey), areas: { hair: area } }), /8-bit RGB or RGBA/, 'grey texture');
  // Defaults name a choice the body has.
  throws(() => withFemale({ defaults: { hair: 'mohawk' } }), /defaults hair must name one of this body's hair cuts/, 'unknown default cut');
  throws(() => withFemale({ defaults: { face: 'stern' } }), /face styles/, 'unknown default face');
  throws(() => withFemale({ defaults: { hat: 'bob' } }), /unknown field "hat"/, 'unknown default');
  throws(() => parse({ faces: [{ id: 'soft', name: 'Soft', variants: { male: {} } }] }), /defaults face must name/, 'default face the body lacks');
});
await check('head styles are optional, scoped to a pack and specific to a body', () => {
  assert.deepEqual(packHeads(), []);
  registerPack(good);
  assert.deepEqual(packHeads(), [], 'animation packs add no heads');
  const first = registerPack(headPack, { replace: true });
  const second = registerPack({ ...headPack, id: 'other-pack', heads: [{ ...head, variants: { male: variant } }] });
  assert.deepEqual(first.heads, ['test-pack/classic']);
  assert.deepEqual(packHead('test-pack/classic', 'female')?.head, head);
  assert.equal(missingPackMessage('test-pack/classic'), undefined);
  assert.deepEqual(packRefsFor(packCharacterItems({ ...DEFAULT_PARAMS, headStyle: 'test-pack/classic' })), [{ id: 'test-pack', name: 'Test pack' }]);
  assert.equal(packHead(undefined, 'female'), undefined);
  assert.equal(packHead('test-pack/classic', 'female')?.pack.serial, first.serial);
  assert.equal(packHead('other-pack/classic', 'male')?.pack.serial, second.serial);
  assert.equal(packHead('test-pack/classic', 'male'), undefined);
  assert.equal(packHead('test-pack/missing', 'female'), undefined);
  unregisterPack('other-pack');
  assert.deepEqual(packHeads().map((h) => h.id), ['test-pack/classic']);
  unregisterPack('test-pack');
  assert.deepEqual(packHeads(), []);
});
await check('head styles survive reloading the same pack or a failed replacement', () => {
  const first = registerPack(mixed);
  const clash = { ...wave, id: 'taken' };
  addClips([{ ...clipById.get('test-pack/wave')!, id: 'test-pack/taken' }]);
  const seen: number[] = [];
  const observe = () => seen.push(packHeads().length);
  const stopPacks = onPacksChange(observe), stopClips = onClipsChange(observe);
  registerPack(mixed);
  assert.equal(packHead('test-pack/classic', 'female')?.pack.serial, first.serial);
  throws(() => registerPack(packOf([clash]), { replace: true }), /already an animation/, 'clip conflict');
  assert.equal(packHead('test-pack/classic', 'female')?.pack.serial, first.serial);
  registerPack({ ...good, name: 'Newer' }, { replace: true });
  stopPacks();stopClips();
  assert.deepEqual(seen, [0, 0], 'clip and pack listeners see the new pack without stale styles');
  removeClips(['test-pack/taken']);
  unregisterPack('test-pack');
});
await check('clashing names are told apart: a pack named like an Ara group, an animation named like another', () => {
  const sports = registerPack(JSON.stringify({ ...good, id: 'sports-pack', name: 'Sports' }));
  assert.equal(sports.label, 'Sports (import)');
  assert.equal(clipById.get('sports-pack/wave')!.name, 'Wave (Sports (import))');
  assert.equal(animationGroup(clipById.get('sports-pack/wave')!), 'Sports (import)');
  unregisterPack('sports-pack');
});
await check('a pack\'s animations join Ara\'s lists, grouped under the pack, and leave with it', () => {
  let changes = 0;
  const stop = onClipsChange(() => changes++);
  const before = CLIPS.length;
  registerPack(JSON.stringify(good), { url: 'https://example.com/test-pack.ara-pack.json' });
  assert.equal(CLIPS.length, before + 1);
  assert.equal(animationGroup(clipById.get('test-pack/wave')!), 'Test pack');
  assert.equal(registerPack(JSON.stringify(good)).pack.id, 'test-pack', 'the same pack again changes nothing');
  throws(() => registerPack(JSON.stringify({ ...good, name: 'Other' })), /Another pack called "test-pack"/, 'same id, other pack');
  assert.equal(registerPack(JSON.stringify({ ...good, name: 'Newer' }), { replace: true }).pack.name, 'Newer', 'a newer version can replace it');
  assert.equal(CLIPS.length, before + 1);
  unregisterPack('test-pack');
  assert.equal(CLIPS.length, before);
  assert.equal(clipById.has('test-pack/wave'), false);
  assert.equal(changes, 3, 'added, replaced in one step, removed');
  stop();
});
await check('workers follow their page\'s packs, new versions included', () => {
  syncPacks([{ text: JSON.stringify(mixed) }]);
  assert.ok(clipById.has('test-pack/wave'));
  assert.ok(packHead('test-pack/classic', 'female'));
  const renamed = JSON.stringify({ ...good, name: 'Renamed' });
  syncPacks([{ text: renamed }]);
  assert.equal(loadedPacks()[0].pack.name, 'Renamed');
  assert.deepEqual(packHeads(), []);
  syncPacks([]);
  assert.equal(loadedPacks().length, 0);
});
await check('pack lists in films are checked', async () => {
  assert.deepEqual(readPackRefs([{ id: 'salsa', url: 'https://x.test/s.json' }]), [{ id: 'salsa', url: 'https://x.test/s.json' }]);
  throws(() => readPackRefs([{ id: 'Bad' }]), /needs an id/, 'bad id');
  throws(() => readPackRefs('salsa'), /list/, 'not a list');
  await assert.rejects(ensurePacks([{ id: 'salsa', name: 'Salsa' }]), /needs the Salsa pack/);
  await assert.rejects(ensurePacks([{ id: 'salsa', url: 'file:///etc/passwd' }]), /https/);
});

console.log('Films, exports and the library');
const url = 'https://example.com/test-pack.ara-pack.json';
registerPack(JSON.stringify(good), { url });
await check('films use pack animations and say where the pack is', () => {
  const film = { kind: 'ara-studio', version: 2, title: 'Packs', template: 'portrait', camera: 'locked', aspect: 'landscape', caption: false, view: { azimuth: 0, elevation: 0, zoom: 1 },
    actors: [{ id: 'a', character: presetCode('The Adventurer'), detail: 'medium', x: 0, y: 0, z: 0, yaw: 0, beats: [{ clip: 'test-pack/wave', duration: 2, move: false }, { clip: 'idle', duration: 1, move: false }] }],
    shots: [{ duration: 3, shot: 'wide', target: 'all' }] };
  const saved = filmJson(parseFilm(JSON.stringify(film)));
  assert.deepEqual(saved.packs, [{ id: 'test-pack', name: 'Test pack', url }]);
  const plain = filmJson(parseFilm(JSON.stringify({ ...film, actors: [{ ...film.actors[0], beats: [{ clip: 'idle', duration: 3, move: false }] }] })));
  assert.equal('packs' in plain, false, 'films with only Ara\'s clips stay as they were');
  unregisterPack('test-pack');
  throws(() => parseFilm(JSON.stringify(film)), /test-pack pack, which isn't loaded/, 'missing pack');
  registerPack(JSON.stringify(good), { url });
});
await check('exports include pack animations, with names that never clash', async () => {
  const settings = { ...DEFAULT_EXPORT, mode: 'animated' as const, format: 'glb' as const, packaging: 'embedded' as const, clips: ['wave', 'test-pack/wave'], vehicleFile: false, stageProps: false };
  assert.equal(exportClipName('test-pack/wave', settings), 'Wave (Test pack)');
  const out = await runExport(lib, ch, planExport(ch, settings)), json = JSON.parse(new TextDecoder().decode(out.data.subarray(20, 20 + new DataView(out.data.buffer, out.data.byteOffset).getUint32(12, true))));
  assert.deepEqual(json.animations.map((a: { name: string }) => a.name), ['Wave', 'Wave (Test pack)']);
});
await check('the library offers only the packs a character asks for', () => {
  assert.equal(clipIds('all').length, BUILT_IN_CLIPS.length);
  assert.equal(clipIds('all', ['test-pack']).length, BUILT_IN_CLIPS.length + 1);
  assert.deepEqual(clipIds(['test-pack'], ['test-pack']), ['test-pack/wave']);
  throws(() => clipIds(['test-pack/wave']), /add the pack to the packs option/, 'pack not asked for');
});
await check('a missing pack item is named in messages', () => {
  assert.match(missingPackMessage('test-pack/nope')!, /has no "nope"/);
  assert.match(missingPackMessage('other/x')!, /other pack, which isn't loaded/);
  assert.equal(missingPackMessage('idle'), undefined);
  assert.deepEqual(packRefsFor(['idle', 'test-pack/wave', 'other/x']), [{ id: 'other' }, { id: 'test-pack', name: 'Test pack', url }]);
});
unregisterPack('test-pack');

console.log('Garments');
// A vest: the reference body's middle, 1 cm out from the skin, as a garment maker would export it (metres, feet at 0).
const bodyObj = referenceBodyObj(lib), body = readObj(bodyObj, 'body');
/** The reference body's (or `on`'s) skin between two heights and within `half` of the middle, `off` metres out from it. */
const shellObj = (lo: number, hi: number, half: number, off: number, on = body) => {
  const P = on.positions, N = new Float32Array(P.length), keep: number[][] = [];
  for (let f = 0, c = 0; f < on.faceSizes.length; c += on.faceSizes[f], f++) {
    const v = [...on.faceVerts.subarray(c, c + on.faceSizes[f])], a = v[0] * 3, b = v[1] * 3, d = v[2] * 3;
    const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], w = [P[d] - P[a], P[d + 1] - P[a + 1], P[d + 2] - P[a + 2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (const k of v) for (let q = 0; q < 3; q++) N[k * 3 + q] += n[q];
    if (v.every((k) => P[k * 3 + 1] > lo && P[k * 3 + 1] < hi && Math.abs(P[k * 3]) < half)) keep.push(v);
  }
  const used = new Map<number, number>(), lines: string[] = [];
  for (const f of keep) for (const k of f) if (!used.has(k)) {
    used.set(k, used.size + 1);
    const l = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1;
    lines.push(`v ${[0, 1, 2].map((q) => P[k * 3 + q] + (N[k * 3 + q] / l) * off).join(' ')}`);
  }
  for (const k of used.keys()) lines.push(`vt ${(P[k * 3] + 0.2) * 2} ${P[k * 3 + 1] - 1}`);
  for (const f of keep) lines.push(`f ${f.map((k) => `${used.get(k)}/${used.get(k)}`).join(' ')}`);
  return lines.join('\n');
};
const vestObj = shellObj(1.0, 1.3, 0.17, 0.01);
const PNG = fromBase64(atlas);
const files: Record<string, Uint8Array> = { 'vest.obj': new TextEncoder().encode(vestObj), 'vest.png': PNG };
const read = async (f: string) => files[f] ?? assert.fail(`no ${f}`);
const garmentPack = await buildPack({ id: 'test-garments', name: 'Test garments', garments: [{ file: 'vest.obj', texture: 'vest.png', name: 'Vest', tags: ['Male', 'Casual'] }] }, read, undefined, lib);
await check('the reference body is in metres with its feet on the floor', () => {
  let lo = Infinity, hi = -Infinity;
  for (let i = 1; i < body.positions.length; i += 3) { lo = Math.min(lo, body.positions[i]);hi = Math.max(hi, body.positions[i]); }
  assert.ok(Math.abs(lo) < 1e-4, `feet at ${lo}`);
  assert.ok(hi > 1.6 && hi < 2, `height ${hi}`);
});
await check('a fitted garment sits exactly where it was made on the reference body, and hides the skin it covers', () => {
  const fitted = fitGarment(lib, readObj(vestObj, 'vest'));
  const sliders = new Map(lib.catalog.sliders.flatMap((g) => g.sliders.map((x) => [x.id, x] as const)));
  const V = applyTargets(lib, targetWeights({ ...DEFAULT_PARAMS, gender: 1 }, sliders));
  let floor = Infinity;
  for (const v of lib.base.arrays.faceVerts as Uint32Array) floor = Math.min(floor, V[v * 3 + 1]);
  const { refs, weights, offsets } = fitted.arrays as { refs: Uint32Array; weights: Float32Array; offsets: Float32Array }, made = readObj(vestObj).positions;
  let worst = 0;
  for (let i = 0; i < fitted.meta.vertexCount; i++) for (let d = 0; d < 3; d++) {
    const at = weights[i * 3] * V[refs[i * 3] * 3 + d] + weights[i * 3 + 1] * V[refs[i * 3 + 1] * 3 + d] + weights[i * 3 + 2] * V[refs[i * 3 + 2] * 3 + d] + offsets[i * 3 + d];
    worst = Math.max(worst, Math.abs(at - (made[i * 3 + d] * 10 + (d === 1 ? floor : 0))));
  }
  assert.ok(worst < 1e-4, `${worst} dm off`);
  assert.ok(fitted.hidden > 100, `hides ${fitted.hidden}`);
  assert.ok(fitted.reach < 3, `reaches ${fitted.reach} cm`);
});
await check('skin under roomy cloth hides too, as at the armpit under a loose sleeve', () => {
  const loose = fitGarment(lib, readObj(shellObj(1.0, 1.3, 0.17, 0.07), 'loose'));
  assert.ok(loose.hidden > 100, `hides ${loose.hidden}`);
});
await check('skin round the base of the neck stays unless the cloth touches it, as under a collar standing off', () => {
  const sliders = new Map(lib.catalog.sliders.flatMap((g) => g.sliders.map((x) => [x.id, x] as const)));
  const V = applyTargets(lib, targetWeights({ ...DEFAULT_PARAMS, gender: 1 }, sliders)), regions = lib.base.arrays.regions as Uint8Array;
  let neckBase = Infinity;
  for (const v of lib.base.arrays.faceVerts as Uint32Array) if (regions[v] === REGION.neck) neckBase = Math.min(neckBase, V[v * 3 + 1]);
  const high = (f: ReturnType<typeof fitGarment>) => Array.from(f.arrays.deleteVerts as Uint32Array).filter((v) => V[v * 3 + 1] > neckBase - 0.5).length;
  const standing = fitGarment(lib, readObj(shellObj(1.38, 1.6, 0.17, 0.03), 'collar')), snug = fitGarment(lib, readObj(shellObj(1.38, 1.6, 0.17, 0.005), 'collar'));
  assert.equal(high(standing), 0, 'skin hidden under a collar 3 cm off the neck');
  assert.ok(high(snug) > 20, `a snug collar hides ${high(snug)} points round the neck`);
});
await check('garments are built into packs, read back and listed as outfits', () => {
  const back = parsePack(JSON.stringify(garmentPack));
  assert.equal(back.garments!.length, 1);
  assert.equal(back.animations, undefined);
  assert.equal(decodePack<{ vertexCount: number }>(fromBase64(back.garments![0].mesh)).meta.vertexCount, readObj(vestObj).positions.length / 3);
  registerPack(JSON.stringify(garmentPack), { url: 'https://example.com/test-garments.ara-pack.json' });
  assert.deepEqual(packOutfits().map((o) => [o.id, o.name, o.pack.id]), [['test-garments/vest', 'Vest', 'test-garments']]);
  assert.equal(missingPackMessage('test-garments/vest'), undefined);
  assert.deepEqual(packHeads(), [], 'garment packs add no heads');
});
await check('characters wear pack garments, on any body', async () => {
  for (const preset of ['The Adventurer', 'The Female Executive']) {
    const worn = await buildHuman(lib, { ...DEFAULT_PARAMS, ...PRESETS[preset], outfit: 'test-garments/vest', detail: 'low' });
    const outfit = worn.mesh.materials.find((m) => m.name === 'Outfit');
    assert.ok(outfit, `${preset} has an outfit`);
    assert.match(JSON.stringify(outfit), /pack_\d+_test-garments_vest\.png/);
  }
});
await check('films record the pack an outfit comes from', () => {
  const film = { kind: 'ara-studio', version: 2, title: 'Vest', template: 'portrait', camera: 'locked', aspect: 'landscape', caption: false, view: { azimuth: 0, elevation: 0, zoom: 1 },
    actors: [{ id: 'a', character: encodeCharacter({ ...DEFAULT_PARAMS, ...PRESETS['The Adventurer'], outfit: 'test-garments/vest' }), detail: 'medium', x: 0, y: 0, z: 0, yaw: 0, beats: [{ clip: 'idle', duration: 3, move: false }] }],
    shots: [{ duration: 3, shot: 'wide', target: 'all' }] };
  assert.deepEqual(filmJson(parseFilm(JSON.stringify(film))).packs, [{ id: 'test-garments', name: 'Test garments', url: 'https://example.com/test-garments.ara-pack.json' }]);
  unregisterPack('test-garments');
  assert.deepEqual(packOutfits(), []);
  throws(() => parseFilm(JSON.stringify(film)), /outfit of character 1: .*test-garments pack, which isn't loaded/, 'missing outfit pack');
});
await check('GLB garments read as their OBJ does, UVs the same way up', async () => {
  // The vest as a GLB: one point per corner, as glTF stores them, UVs from the image's top left.
  const obj = readObj(vestObj), pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let f = 0, c = 0; f < obj.faceSizes.length; c += obj.faceSizes[f], f++) {
    const base = pos.length / 3;
    for (let k = 0; k < obj.faceSizes[f]; k++) { const v = obj.faceVerts[c + k], t = obj.faceUVs[c + k];pos.push(...obj.positions.subarray(v * 3, v * 3 + 3));uv.push(obj.uvs[t * 2], 1 - obj.uvs[t * 2 + 1]); }
    for (let k = 1; k + 1 < obj.faceSizes[f]; k++) idx.push(base, base + k, base + k + 1);
  }
  const P = new Float32Array(pos), U = new Float32Array(uv), I = new Uint32Array(idx), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  P.forEach((x, i) => { lo[i % 3] = Math.min(lo[i % 3], x);hi[i % 3] = Math.max(hi[i % 3], x); });
  const bin = new Uint8Array(P.byteLength + U.byteLength + I.byteLength);
  bin.set(new Uint8Array(P.buffer), 0);bin.set(new Uint8Array(U.buffer), P.byteLength);bin.set(new Uint8Array(I.buffer), P.byteLength + U.byteLength);
  const json = new TextEncoder().encode(JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1 }, indices: 2 }] }],
    buffers: [{ byteLength: bin.length }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: P.byteLength }, { buffer: 0, byteOffset: P.byteLength, byteLength: U.byteLength }, { buffer: 0, byteOffset: P.byteLength + U.byteLength, byteLength: I.byteLength }],
    accessors: [{ bufferView: 0, componentType: 5126, count: P.length / 3, type: 'VEC3', min: lo, max: hi }, { bufferView: 1, componentType: 5126, count: U.length / 2, type: 'VEC2' }, { bufferView: 2, componentType: 5125, count: I.length, type: 'SCALAR' }] }));
  const jl = Math.ceil(json.length / 4) * 4, glb = new Uint8Array(12 + 8 + jl + 8 + bin.length), dv = new DataView(glb.buffer);
  dv.setUint32(0, 0x46546c67, true);dv.setUint32(4, 2, true);dv.setUint32(8, glb.length, true);
  dv.setUint32(12, jl, true);dv.setUint32(16, 0x4e4f534a, true);glb.fill(0x20, 20, 20 + jl);glb.set(json, 20);
  dv.setUint32(20 + jl, bin.length, true);dv.setUint32(24 + jl, 0x004e4942, true);glb.set(bin, 28 + jl);
  const g = await readGarmentFile(glb, 'vest.glb');
  assert.equal(g.positions.length, obj.positions.length, 'seams welded back');
  for (let f = 0, c = 0, t = 0; f < obj.faceSizes.length; c += obj.faceSizes[f], t += obj.faceSizes[f] - 2, f++)
    for (let k = 0; k < 3; k++) for (let d = 0; d < 2; d++) assert.ok(Math.abs(obj.uvs[obj.faceUVs[c + k] * 2 + d] - g.uvs[g.faceUVs[t * 3 + k] * 2 + d]) < 1e-6, 'uv');
});
await check('broken garments are refused with a reason', async () => {
  const g = garmentPack.garments![0];
  throws(() => parsePack(JSON.stringify({ ...garmentPack, garments: [{ ...g, texture: btoa('not an image') }] })), /JPEG or PNG/, 'bad texture');
  throws(() => parsePack(JSON.stringify({ ...garmentPack, garments: [{ ...g, mesh: btoa('nonsense') }] })), /mesh/, 'bad mesh');
  throws(() => parsePack(JSON.stringify({ ...garmentPack, garments: [g, g] })), /Two garments/, 'same id twice');
  throws(() => parsePack(JSON.stringify({ ...good, garments: [{ ...g, id: good.animations![0].id }] })), /both have the id/, 'animation and garment ids clash');
  // A garment may carry its points as made (its rest), which must match its points and lie on a body.
  const px = decodePack(fromBase64(g.mesh)), n = (px.meta as { vertexCount: number }).vertexCount;
  const withRest = (rest: Float32Array) => ({ ...garmentPack, garments: [{ ...g, mesh: toBase64(encodePack(px.meta, { ...px.arrays, rest })) }] });
  parsePack(JSON.stringify(withRest(new Float32Array(n * 3).fill(1))));
  throws(() => parsePack(JSON.stringify(withRest(new Float32Array(n * 3 - 3)))), /rest doesn't match/, 'short rest');
  throws(() => parsePack(JSON.stringify(withRest(new Float32Array(n * 3).fill(99)))), /rest points must lie on a body/, 'rest far off');
  throws(() => readObj('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3', 'flat.obj'), /UV/, 'no UVs');
  await assert.rejects(buildPack({ id: 'x-garments', name: 'X', garments: [{ file: 'vest.obj', texture: 'vest.png' }] }, read), /character data/);
});

console.log('Garments by slot');
/** A box (metres): centre, half sizes, as OBJ with UVs. */
const boxObj = (c: number[], h: number[]) => {
  const lines: string[] = [];
  for (let k = 0; k < 8; k++) lines.push(`v ${[0, 1, 2].map((d) => c[d] + ((k >> d) & 1 ? h[d] : -h[d])).join(' ')}`);
  lines.push('vt 0 0', 'vt 1 0', 'vt 1 1', 'vt 0 1');
  for (const f of [[1, 3, 7, 5], [0, 4, 6, 2], [2, 6, 7, 3], [0, 1, 5, 4], [4, 5, 7, 6], [0, 2, 3, 1]]) lines.push(`f ${f.map((v, i) => `${v + 1}/${i + 1}`).join(' ')}`);
  return lines.join('\n');
};
// The reference body's size: its crown, its hips' width and depth (the hands hang beside them), the front of its face at the eyes.
let crown = -Infinity;
for (let i = 1; i < body.positions.length; i += 3) crown = Math.max(crown, body.positions[i]);
const hips = { x: 0, z0: Infinity, z1: -Infinity }, eyeY = crown - 0.115;
let faceZ = -Infinity;
for (let i = 0; i < body.positions.length; i += 3) {
  const [x, y, z] = [body.positions[i], body.positions[i + 1], body.positions[i + 2]];
  if (y > 0.88 && y < 1.0 && Math.abs(x) < 0.2) { hips.x = Math.max(hips.x, Math.abs(x)); hips.z0 = Math.min(hips.z0, z); hips.z1 = Math.max(hips.z1, z); }
  if (Math.abs(y - eyeY) < 0.02 && Math.abs(x) < 0.05) faceZ = Math.max(faceZ, z);
}
/** A midi skirt: an open tube round both legs from the hips to below the knees, flaring a little. */
const skirtObj = (() => {
  const rings = 14, around = 48, top = 0.98, hem = 0.38, zc = (hips.z0 + hips.z1) / 2, lines: string[] = [];
  for (let r = 0; r <= rings; r++) for (let a = 0; a < around; a++) {
    const t = a / around * Math.PI * 2, y = top + (hem - top) * r / rings, flare = 1.06 + 0.12 * r / rings;
    lines.push(`v ${Math.sin(t) * hips.x * flare} ${y} ${zc + Math.cos(t) * (hips.z1 - hips.z0) / 2 * flare}`);
    lines.push(`vt ${a / around} ${r / rings}`);
  }
  for (let r = 0; r < rings; r++) for (let a = 0; a < around; a++) {
    const q = [r * around + a, r * around + (a + 1) % around, (r + 1) * around + (a + 1) % around, (r + 1) * around + a].map((v) => v + 1);
    lines.push(`f ${q.map((v) => `${v}/${v}`).join(' ')}`);
  }
  return lines.join('\n');
})();
/** A pair of rounded shoes: a smooth egg round each foot, a little longer and wider than it, as a shoe is made (not
 * following the toes). */
const eggShoesObj = eggShoes(0);
// The same over a thick sole: the egg's bottom flat 3 cm up, under it a block of eight corners down to the floor.
const soleShoesObj = eggShoes(0.03);
// And one with a mouth: the top of its middle sunk to the floor, a closed lip all round with nothing over the instep,
// as a slip-on's rolled collar.
const mouthShoesObj = eggShoes(0, true);
// And a sandal: a 3 cm sole under the foot and one strap of the egg across the instep, the toes open.
const sandalsObj = eggShoes(0, false, 0.03);
function eggFrame(s: number) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < body.positions.length; i += 3) if (body.positions[i] * s > 0.03 && body.positions[i + 1] < 0.07) for (let d = 0; d < 3; d++) { lo[d] = Math.min(lo[d], body.positions[i + d]); hi[d] = Math.max(hi[d], body.positions[i + d]); }
  return { c: [0, 1, 2].map((d) => (lo[d] + hi[d]) / 2), r: [0, 1, 2].map((d) => (hi[d] - lo[d]) / 2 + 0.012) };
}
function eggShoes(sole: number, mouth = false, under = 0) {
  const lines: string[] = [], rings = 16, around = 24;
  let n = 0;
  for (const s of [1, -1]) {
    const { c, r } = eggFrame(s);
    for (let i = 0; i <= rings; i++) for (let j = 0; j < around; j++) {
      const t = (i / rings) * Math.PI, a = (j / around) * 2 * Math.PI;
      const sunk = mouth && i >= 6 && i <= 10 && j >= 3 && j <= 9;
      lines.push(`v ${c[0] + r[0] * Math.sin(t) * Math.cos(a)} ${sunk ? 0.005 : Math.max(sole, c[1] + r[1] * Math.sin(t) * Math.sin(a))} ${c[2] - r[2] * Math.cos(t)}`, `vt ${j / around} ${i / rings}`);
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < around; j++) {
      if (under && !(i >= 7 && i <= 8 && j >= 1 && j <= 10)) continue;
      const q = [i * around + j, i * around + ((j + 1) % around), (i + 1) * around + ((j + 1) % around), (i + 1) * around + j].map((v) => v + n + 1);
      lines.push(`f ${(s > 0 ? q : q.reverse()).map((v) => `${v}/${v}`).join(' ')}`);
    }
    n += (rings + 1) * around;
    if (sole > 0 || under > 0) {
      for (const y of under ? [-under, 0] : [0, sole + 0.005]) for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) lines.push(`v ${c[0] + dx * r[0]} ${y} ${c[2] + dz * r[2]}`, `vt 0 0`);
      const b = n + 1, box = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
      for (const f of box) { const q = f.map((v) => v + b); lines.push(`f ${(s > 0 ? q : q.reverse()).map((v) => `${v}/${v}`).join(' ')}`); }
      n += 8;
    }
  }
  return lines.join('\n');
}
const slotFiles: Record<string, string> = {
  'tee.obj': shellObj(1.0, 1.45, 0.17, 0.01), 'hoodie.obj': shellObj(0.95, 1.45, 0.2, 0.035), 'trousers.obj': shellObj(0.12, 1.02, 0.3, 0.012),
  'skirt.obj': skirtObj, 'gown.obj': shellObj(0.5, 1.45, 0.3, 0.015), 'shoes.obj': shellObj(-0.01, 0.1, 0.5, 0.008), 'hat.obj': shellObj(crown - 0.09, crown + 0.1, 0.2, 0.012),
  'glasses.obj': boxObj([0, eyeY, faceZ + 0.015], [0.07, 0.02, 0.004]), 'belt.obj': shellObj(0.93, 0.99, 0.3, 0.02), 'egg_shoes.obj': eggShoesObj, 'sole_shoes.obj': soleShoesObj, 'mouth_shoes.obj': mouthShoesObj, 'sandals.obj': sandalsObj,
  'tote.obj': boxObj([0, -0.2, 0], [0.04, 0.15, 0.12]), 'backpack.obj': boxObj([0, 1.25, hips.z0 - 0.08], [0.14, 0.18, 0.05]),
};
for (const [f, text] of Object.entries(slotFiles)) { files[f] = new TextEncoder().encode(text); files[f.replace('.obj', '.png')] = PNG; }
const slotSource = { id: 'test-slots', name: 'Test slots', garments: [
  { file: 'tee.obj', texture: 'tee.png', slot: 'top' }, { file: 'hoodie.obj', texture: 'hoodie.png', slot: 'outer' }, { file: 'trousers.obj', texture: 'trousers.png', slot: 'bottom', legs: true },
  { file: 'skirt.obj', texture: 'skirt.png', slot: 'bottom', skirt: true }, { file: 'gown.obj', texture: 'gown.png', slot: 'dress' }, { file: 'shoes.obj', texture: 'shoes.png', slot: 'feet' },
  { file: 'hat.obj', texture: 'hat.png', slot: 'hat' }, { file: 'glasses.obj', texture: 'glasses.png', slot: 'glasses' }, { file: 'belt.obj', texture: 'belt.png', slot: 'belt' },
  { file: 'tote.obj', texture: 'tote.png', slot: 'bag' }, { file: 'backpack.obj', texture: 'backpack.png', slot: 'bag', hold: 'body' },
] } as Parameters<typeof buildPack>[0];
const slotPack = await buildPack(slotSource, read, undefined, lib);
registerPack(JSON.stringify(slotPack), { url: 'https://example.com/test-slots.ara-pack.json' });
/** A deep pack standing off the back, each face divided 6 by 6 (its own grid of points). */
const packObj = (() => {
  const c = [0, 1.2, hips.z0 - 0.17], h = [0.15, 0.2, 0.08], lines: string[] = ['vt 0 0'], n = 6;
  let at = 0;
  for (let ax = 0; ax < 3; ax++) for (const sgn of [-1, 1]) {
    const [u, w] = [(ax + 1) % 3, (ax + 2) % 3];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const p = [0, 0, 0];
      p[ax] = c[ax] + sgn * h[ax]; p[u] = c[u] + h[u] * (2 * i / n - 1); p[w] = c[w] + h[w] * (2 * j / n - 1);
      lines.push(`v ${p.join(' ')}`);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const q = [i * (n + 1) + j, (i + 1) * (n + 1) + j, (i + 1) * (n + 1) + j + 1, i * (n + 1) + j + 1].map((v) => v + at + 1);
      lines.push(`f ${(sgn > 0 ? q : q.reverse()).map((v) => `${v}/1`).join(' ')}`);
    }
    at += (n + 1) * (n + 1);
  }
  return lines.join('\n');
})();
files['pack.obj'] = new TextEncoder().encode(packObj); files['pack.png'] = PNG;
const bagPack = await buildPack({ id: 'test-bag', name: 'Test bag', garments: [{ file: 'pack.obj', texture: 'pack.png', slot: 'bag', hold: 'body' }] } as Parameters<typeof buildPack>[0], read, undefined, lib);
registerPack(JSON.stringify(bagPack), { url: 'https://example.com/test-bag.ara-pack.json' });
/** Glasses as a flat plate across the eyes and the nose, divided 24 by 6 (its own grid of points). */
const plateObj = (() => {
  const lines: string[] = ['vt 0 0'], nx = 24, ny = 6;
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) lines.push(`v ${-0.065 + 0.13 * i / nx} ${eyeY - 0.02 + 0.04 * j / ny} ${faceZ + 0.012}`);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) lines.push(`f ${[i * (ny + 1) + j, (i + 1) * (ny + 1) + j, (i + 1) * (ny + 1) + j + 1, i * (ny + 1) + j + 1].map((v) => `${v + 1}/1`).join(' ')}`);
  return lines.join('\n');
})();
files['plate.obj'] = new TextEncoder().encode(plateObj); files['plate.png'] = PNG;
const platePack = await buildPack({ id: 'test-glasses', name: 'Test glasses', garments: [{ file: 'plate.obj', texture: 'plate.png', slot: 'glasses' }] } as Parameters<typeof buildPack>[0], read, undefined, lib);
registerPack(JSON.stringify(platePack), { url: 'https://example.com/test-glasses.ara-pack.json' });
const eggPack = await buildPack({ id: 'test-eggs', name: 'Test shoes', garments: [{ file: 'egg_shoes.obj', texture: 'egg_shoes.png', slot: 'feet' }, { file: 'sole_shoes.obj', texture: 'sole_shoes.png', slot: 'feet' }, { file: 'mouth_shoes.obj', texture: 'mouth_shoes.png', slot: 'feet' }, { file: 'sandals.obj', texture: 'sandals.png', slot: 'feet' }] } as Parameters<typeof buildPack>[0], read, undefined, lib);
registerPack(JSON.stringify(eggPack), { url: 'https://example.com/test-eggs.ara-pack.json' });
const adventurer: HumanParams = { ...DEFAULT_PARAMS, ...PRESETS['The Adventurer'], detail: 'low' };
/** A built character's parts by material name: the bones (by name) its points follow, weight summed over them. */
const partBones = (ch: Awaited<ReturnType<typeof buildHuman>>, name: string) => {
  const m = ch.mesh, at = m.materials.findIndex((x) => x.name === name), bones = new Map<string, number>(), points = new Set<number>();
  for (const g of m.groups) if (g.material === at) for (const v of g.indices) points.add(v);
  for (const v of points) for (let k = 0; k < 4; k++) if (m.weights![v * 4 + k] > 0) { const b = ch.rig!.bones[m.joints![v * 4 + k]].name; bones.set(b, (bones.get(b) ?? 0) + m.weights![v * 4 + k]); }
  return { points, bones, share: (re: RegExp) => [...bones].filter(([b]) => re.test(b)).reduce((s, [, w]) => s + w, 0) / Math.max(1e-9, [...bones.values()].reduce((s, w) => s + w, 0)) };
};
await check('pack garments keep their slot through the pack file, and are listed with it', () => {
  const back = parsePack(JSON.stringify(slotPack));
  assert.deepEqual(back.garments!.map((g) => [g.id, g.slot, g.skirt, g.hold]), [['tee', 'top', undefined, undefined], ['hoodie', 'outer', undefined, undefined], ['trousers', 'bottom', undefined, undefined],
    ['skirt', 'bottom', true, undefined], ['gown', 'dress', undefined, undefined], ['shoes', 'feet', undefined, undefined], ['hat', 'hat', undefined, undefined], ['glasses', 'glasses', undefined, undefined],
    ['belt', 'belt', undefined, undefined], ['tote', 'bag', undefined, undefined], ['backpack', 'bag', undefined, 'body']]);
  assert.deepEqual(packOutfits().filter((o) => o.pack.id === 'test-slots').map((o) => o.slot), ['top', 'outer', 'bottom', 'bottom', 'dress', 'feet', 'hat', 'glasses', 'belt', 'bag', 'bag']);
  assert.equal(decodePack<{ kind: string }>(fromBase64(back.garments!.find((g) => g.id === 'tote')!.mesh)).meta.kind, 'carry', 'a hand bag is kept as made');
  const g = back.garments![0];
  throws(() => parsePack(JSON.stringify({ ...slotPack, garments: [{ ...g, slot: 'scarf' }] })), /slot must be one of/, 'unknown slot');
  throws(() => parsePack(JSON.stringify({ ...slotPack, garments: [{ ...g, skirt: true }] })), /only a bottom can be a skirt/, 'skirt on a top');
  throws(() => parsePack(JSON.stringify({ ...slotPack, garments: [{ ...g, hold: 'body' }] })), /only a bag has a hold/, 'hold on a top');
  throws(() => parsePack(JSON.stringify({ ...slotPack, garments: [{ ...g, slot: 'bag' }] })), /a bag carried in the hand is made on its own/, 'fitted mesh for a hand bag');
});
/** How far the heels of a mesh's feet stand above their toes: the lowest point at the back of each foot less the lowest at the front. */
const heelRise = (P: ArrayLike<number>, points: Iterable<number>) => {
  const feet = [1, -1].map(() => ({ zb: Infinity, zf: -Infinity, back: Infinity, front: Infinity })), at: number[] = [];
  for (const v of points) if (P[v * 3 + 1] < 0.2 && Math.abs(P[v * 3]) > 0.03) { const f = feet[P[v * 3] > 0 ? 0 : 1]; f.zb = Math.min(f.zb, P[v * 3 + 2]); f.zf = Math.max(f.zf, P[v * 3 + 2]); at.push(v); }
  for (const v of at) {
    const f = feet[P[v * 3] > 0 ? 0 : 1], z = P[v * 3 + 2], y = P[v * 3 + 1];
    if (z < f.zb + 0.04) f.back = Math.min(f.back, y);
    if (z > f.zf - 0.08) f.front = Math.min(f.front, y);
  }
  return feet.map((f) => f.back - f.front);
};
await check('a pack shoe with a heel stands the wearer on it: the feet arch, the toes on the floor', async () => {
  const heeled = readObj(referenceBodyObj(lib, 'male', 0.06), 'heeled body'), all = [...Array(heeled.positions.length / 3).keys()];
  for (const rise of heelRise(heeled.positions, all)) assert.ok(Math.abs(rise - 0.06) < 0.01, `the heeled reference body's heels ${rise.toFixed(3)} m above its toes`);
  for (const rise of heelRise(body.positions, all)) assert.ok(rise < 0.03, `the flat reference body's heels ${rise.toFixed(3)} m up`);
  // Toe caps for a heel (made on the heeled body, covering only the toes and the ball of the foot), so the heel shows.
  const shoeFiles: Record<string, Uint8Array> = { 'caps.obj': new TextEncoder().encode(shellObj(-0.01, 0.03, 0.5, 0.008, heeled)), 'caps.png': PNG };
  const pack = await buildPack({ id: 'test-heels', name: 'Test heels', garments: [{ file: 'caps.obj', texture: 'caps.png', slot: 'feet', heel: 0.06 }] }, async (f) => shoeFiles[f], undefined, lib);
  registerPack(JSON.stringify(pack), { url: 'https://example.com/test-heels.ara-pack.json' });
  assert.equal(parsePack(JSON.stringify(pack)).garments![0].heel, 0.06, 'the heel kept through the pack file');
  // Standing on the heel: the bare heels (behind the ankles) about its height above the floor, the toes (10 cm and more
  // in front of the ankles) down on it, and the toe caps, the lowest point, on it.
  const ch = await buildHuman(lib, { ...adventurer, shoes: 'test-heels/caps' }), P = ch.mesh.positions;
  const ankle = ['Left', 'Right'].map((s) => ch.rig!.bones.find((x) => x.name === `${s}Foot`)!.head), heel = [Infinity, Infinity], toes = [Infinity, Infinity];
  for (const v of partBones(ch, 'Skin').points) {
    const k = P[v * 3] > 0 ? 0 : 1, y = P[v * 3 + 1], dz = P[v * 3 + 2] - ankle[k][2];
    if (Math.abs(P[v * 3] - ankle[k][0]) > 0.06) continue;
    if (dz < 0) heel[k] = Math.min(heel[k], y);
    if (dz > 0.1) toes[k] = Math.min(toes[k], y);
  }
  let lo = Infinity;
  for (let i = 1; i < P.length; i += 3) lo = Math.min(lo, P[i]);
  assert.ok(partBones(ch, 'Shoes').points.size > 0, 'wears the heeled shoes');
  for (let k = 0; k < 2; k++) {
    assert.ok(heel[k] > 0.05 && heel[k] < 0.085, `the bare heel ${heel[k].toFixed(3)} m above the floor`);
    assert.ok(toes[k] < 0.02, `the toes ${toes[k].toFixed(3)} m above the floor`);
  }
  assert.ok(Math.abs(lo) < 0.002, `the lowest point ${lo.toFixed(4)} m: on the floor`);
  const g = pack.garments![0];
  throws(() => parsePack(JSON.stringify({ ...pack, garments: [{ ...g, heel: 0.5 }] })), /heel is a height in metres/, 'heel too high');
  throws(() => parsePack(JSON.stringify({ ...pack, garments: [{ ...g, slot: 'hat' }] })), /only shoes have a heel/, 'heel on a hat');
  throws(() => parsePackSource({ id: 'xx', name: 'X', garments: [{ file: 'tee.obj', texture: 'tee.png', slot: 'top', heel: 0.05 }] }), /"heel" is a height in metres/, 'heel on a top');
  unregisterPack('test-heels');
});
await check('pack.json slots are checked, and pack new guesses them from file names', async () => {
  throws(() => parsePackSource({ id: 'xx', name: 'X', garments: [{ file: 'tee.obj', texture: 'tee.png', slot: 'top', skirt: true }] }), /"skirt" is true for a garment with "slot": "bottom"/, 'skirt on a top');
  throws(() => parsePackSource({ id: 'xx', name: 'X', garments: [{ file: 'tee.obj', texture: 'tee.png', slot: 'hat', hold: 'hand' }] }), /"hold"/, 'hold on a hat');
  throws(() => parsePackSource({ id: 'xx', name: 'X', garments: [{ file: 'tee.obj', texture: 'tee.png', slot: 'scarf' }] }), /"slot" is one of/, 'unknown slot');
  assert.throws(() => heldGarment(readObj(boxObj([0, 1, 0], [0.1, 0.1, 0.1]))), /handle at the origin/);
  assert.deepEqual(['Denim jeans', 'Pleated skirt', 'Linen shirt', 'Rain jacket', 'Silk gown', 'Running shoes', 'Wool beanie', 'Sunglasses', 'Leather belt', 'Tote bag', 'Hiking backpack', 'Space suit'].map((n) => guessSlot(n)),
    [{ slot: 'bottom', legs: true }, { slot: 'bottom', skirt: true }, { slot: 'top' }, { slot: 'outer' }, { slot: 'dress' }, { slot: 'feet' }, { slot: 'hat' }, { slot: 'glasses' }, { slot: 'belt' }, { slot: 'bag' }, { slot: 'bag', hold: 'body' }, { slot: 'outfit' }]);
});
await check('a pack top, bottom and outer layer are worn as separate pieces', async () => {
  const ch = await buildHuman(lib, { ...adventurer, outfit: 'none', top: 'test-slots/tee', bottom: 'test-slots/trousers', jacket: 'test-slots/hoodie' });
  const names = ch.mesh.materials.map((m) => m.name);
  for (const n of ['Top', 'Bottom', 'Outer']) assert.ok(names.includes(n), `wears a ${n}: ${names.join(', ')}`);
  assert.ok(ch.mesh.materials.find((m) => m.name === 'Outer')!.inside! < 1, 'its inside drawn in shade');
  // Under the hoodie the tee is cut away where it is covered.
  const alone = await buildHuman(lib, { ...adventurer, outfit: 'none', top: 'test-slots/tee', bottom: 'test-slots/trousers' });
  assert.ok(partBones(ch, 'Top').points.size < partBones(alone, 'Top').points.size, 'the tee under the hoodie is hidden');
  const dress = await buildHuman(lib, { ...adventurer, outfit: 'none', top: 'test-slots/gown', bottom: 'test-slots/trousers' });
  assert.ok(dress.mesh.materials.some((m) => m.name === 'Dress') && !dress.mesh.materials.some((m) => m.name === 'Bottom'), 'a dress stands for the bottom');
});
await check('a pack skirt moves as one round both legs, and hangs free of the shoes', async () => {
  const ch = await buildHuman(lib, { ...adventurer, outfit: 'none', top: 'test-slots/tee', bottom: 'test-slots/skirt' });
  const m = ch.mesh, at = m.materials.findIndex((x) => x.name === 'Bottom');
  assert.ok(at >= 0, 'wears the skirt');
  // Points of the skirt in front of the gap between the knees follow both thighs (or the hips), not one.
  let both = 0, one = 0;
  const pts = new Set<number>();
  for (const g of m.groups) if (g.material === at) for (const v of g.indices) pts.add(v);
  for (const v of pts) {
    const [x, y, z] = [m.positions[v * 3], m.positions[v * 3 + 1], m.positions[v * 3 + 2]];
    if (Math.abs(x) > 0.02 || y > 0.6 || y < 0.42 || z < 0) continue;
    let l = 0, r = 0;
    for (let k = 0; k < 4; k++) { const b = ch.rig!.bones[m.joints![v * 4 + k]].name, w = m.weights![v * 4 + k]; if (/^Left(UpLeg|Leg)$/.test(b)) l += w; if (/^Right(UpLeg|Leg)$/.test(b)) r += w; }
    if (Math.min(l, r) > 0.15 * Math.max(l, r, 1e-6) || l + r < 0.3) both++; else one++;
  }
  assert.ok(both > 0 && one === 0, `between the knees: ${both} shared, ${one} on one leg`);
  // Free of the shoes: no skirt point is drawn down to them.
  let lowest = Infinity;
  for (const v of pts) lowest = Math.min(lowest, m.positions[v * 3 + 1]);
  assert.ok(lowest > 0.3, `the hem hangs at ${lowest.toFixed(2)} m`);
  const trousers = await buildHuman(lib, { ...adventurer, outfit: 'none', top: 'test-slots/tee', bottom: 'test-slots/trousers' });
  assert.ok(partBones(trousers, 'Bottom').share(/^Left(UpLeg|Leg)$/) > 0.15, 'trousers follow each leg');
});
await check('pack shoes, a hat and glasses are worn, the hat and glasses rigid on the head', async () => {
  const ch = await buildHuman(lib, { ...adventurer, shoes: 'test-slots/shoes', hat: 'test-slots/hat', accessories: ['test-slots/glasses'] });
  const names = ch.mesh.materials.map((m) => m.name);
  for (const n of ['Shoes', 'Hat', 'Glasses']) assert.ok(names.includes(n), `wears ${n}: ${names.join(', ')}`);
  for (const n of ['Hat', 'Glasses']) assert.ok(partBones(ch, n).share(/^Head$/) > 0.95, `${n} follows the head: ${[...partBones(ch, n).bones.keys()].join(', ')}`);
  assert.ok(partBones(ch, 'Shoes').share(/Foot|Toe/) > 0.6, 'the shoes follow the feet');
  const bare = await buildHuman(lib, { ...adventurer, shoes: 'none', hat: 'none' });
  const top = (c: typeof ch, part: string) => { let hi = -Infinity; for (const v of partBones(c, part).points) hi = Math.max(hi, c.mesh.positions[v * 3 + 1]); return hi; };
  // Hair is tucked inside a hat rather than cut at its brim, so it still shows below the brim.
  if (bare.mesh.materials.some((m) => m.name === 'Hair')) assert.ok(top(ch, 'Hair') < top(ch, 'Hat'), `the hair stays inside the hat: hair to ${top(ch, 'Hair').toFixed(3)} m, hat to ${top(ch, 'Hat').toFixed(3)} m`);
});
// The data as the web loads it: body shapes arrive as a character asks for them, so a woman's build has none of the
// male body's shapes the glasses were made on until the glasses ask for them.
const webLib = await new AssetLibrary({ read: async (f) => new Uint8Array(readFileSync(join(import.meta.dirname, '../public/assets', f))) }).initWeb();
await check('pack glasses keep their shape on a face unlike the one they were made on', async () => {
  // A flat front stays flat: moved, turned and stretched as one, not bent over the nose and the eyes under it.
  for (const [params, from] of [[{ ...DEFAULT_PARAMS, gender: 0, weight: 0, detail: 'low' as const }, lib], [{ ...DEFAULT_PARAMS, gender: 1, weight: 1, muscle: 1, detail: 'low' as const }, lib],
    ...(webLib.targetFiles ? [[{ ...DEFAULT_PARAMS, gender: 0, weight: 0.3, detail: 'low' as const }, webLib]] as const : [])] as const) {
    if (from === webLib) await webLib.loadTargets(neededTargets(webLib, params as HumanParams));
    const ch = await buildHuman(from, { ...params, accessories: ['test-glasses/plate'] });
    const P = ch.mesh.positions, pts = [...partBones(ch, 'Glasses').points].map((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]);
    assert.ok(pts.length >= 25 * 7, `the plate keeps its points (${pts.length})`);
    const c = [0, 1, 2].map((d) => pts.reduce((a, q) => a + q[d] / pts.length, 0));
    // its plane through the middle: the normal is the direction along which its points spread least
    const C = [0, 1, 2].map((a) => [0, 1, 2].map((b) => pts.reduce((s2, q) => s2 + (q[a] - c[a]) * (q[b] - c[b]), 0)));
    let n = [0, 0, 1];
    const inv = (() => { const [[a, b, cc], [d, e, f], [g, h, k]] = C, det = a * (e * k - f * h) - b * (d * k - f * g) + cc * (d * h - e * g); return [[e * k - f * h, cc * h - b * k, b * f - cc * e], [f * g - d * k, a * k - cc * g, cc * d - a * f], [d * h - e * g, b * g - a * h, a * e - b * d]].map((r) => r.map((x) => x / det)); })();
    for (let it = 0; it < 50; it++) { const m = inv.map((r) => r[0] * n[0] + r[1] * n[1] + r[2] * n[2]), l = Math.hypot(...m); n = m.map((x) => x / l); }
    const off = Math.max(...pts.map((q) => Math.abs((q[0] - c[0]) * n[0] + (q[1] - c[1]) * n[1] + (q[2] - c[2]) * n[2])));
    assert.ok(off < 0.0005, `the plate's points stand up to ${(off * 1000).toFixed(2)} mm off its plane`);
  }
});
await check('clear glasses are drawn see-through, the frame still hiding what is behind it', async () => {
  // a 2 x 1 PNG with an alpha channel: a solid frame pixel and a lens pixel that lets most light through
  const chunk = (t: string, d: Uint8Array) => { const b = new Uint8Array(12 + d.length), v = new DataView(b.buffer); v.setUint32(0, d.length); b.set(new TextEncoder().encode(t), 4); b.set(d, 8);
    let c = ~0; for (const x of b.subarray(4, 8 + d.length)) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } v.setUint32(8 + d.length, ~c >>> 0); return b; };
  const ihdr = new Uint8Array(13); new DataView(ihdr.buffer).setUint32(0, 2); new DataView(ihdr.buffer).setUint32(4, 1); ihdr.set([8, 6, 0, 0, 0], 8);
  const rgba = [...chunk('IHDR', ihdr), ...chunk('IDAT', deflateSync(Uint8Array.from([0, 20, 20, 20, 255, 230, 235, 240, 40]))), ...chunk('IEND', new Uint8Array(0))];
  files['plate_rgba.png'] = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...rgba]);
  // the same without the alpha channel
  ihdr[9] = 2;
  const rgb = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...chunk('IHDR', ihdr), ...chunk('IDAT', deflateSync(Uint8Array.from([0, 20, 20, 20, 230, 235, 240]))), ...chunk('IEND', new Uint8Array(0))]);
  const clearPack = await buildPack({ id: 'test-clear', name: 'Test clear glasses', garments: [{ file: 'plate.obj', texture: 'plate_rgba.png', slot: 'glasses', clear: true }] } as Parameters<typeof buildPack>[0], read, undefined, lib);
  const back = parsePack(JSON.stringify(clearPack)), g = back.garments![0];
  assert.equal(g.clear, true, 'clear is kept in the pack file');
  registerPack(JSON.stringify(clearPack), { url: 'https://example.com/test-clear.ara-pack.json' });
  const ch = await buildHuman(lib, { ...adventurer, accessories: ['test-clear/plate'] });
  const mat = ch.mesh.materials.find((m) => m.name === 'Glasses');
  assert.ok(mat && mat.alpha === 'blend' && mat.keepDepth, `the glasses are see-through and keep their depth: ${JSON.stringify(mat && { alpha: mat.alpha, keepDepth: mat.keepDepth })}`);
  const plain = (await buildHuman(lib, { ...adventurer, accessories: ['test-glasses/plate'] })).mesh.materials.find((m) => m.name === 'Glasses');
  assert.ok(plain && plain.alpha === 'opaque' && !plain.keepDepth, 'glasses without clear stay solid');
  unregisterPack('test-clear');
  throws(() => parsePack(JSON.stringify({ ...clearPack, garments: [{ ...g, slot: 'hat' }] })), /only glasses can be clear/, 'a clear hat');
  throws(() => parsePack(JSON.stringify({ ...clearPack, garments: [{ ...g, texture: toBase64(rgb) }] })), /PNG texture with an alpha channel/, 'clear without alpha');
  await assert.rejects(buildPack({ id: 'x-clear', name: 'X', garments: [{ file: 'plate.obj', texture: 'plate_rgba.png', slot: 'hat', clear: true }] } as Parameters<typeof buildPack>[0], read, undefined, lib), /"clear" is true for a garment with "slot": "glasses"|only glasses can be clear/);
});
await check('pack shoes keep their shape on a foot of another size, and hold the whole foot', async () => {
  type Built = Awaited<ReturnType<typeof buildHuman>>;
  // The left shoe's points, in order, and its box.
  const shoe = (c: Built) => {
    const P = c.mesh.positions, pts = [...partBones(c, 'Shoes').points].filter((v) => P[v * 3] > 0).sort((a, b) => a - b);
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const v of pts) for (let d = 0; d < 3; d++) { lo[d] = Math.min(lo[d], P[v * 3 + d]); hi[d] = Math.max(hi[d], P[v * 3 + d]); }
    return { at: pts.map((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]), lo, hi };
  };
  // How far a shoe is from the other stretched evenly to fit it (the best affine map): how much it crumpled.
  const crumple = (from: number[][], to: number[][]) => {
    const M = Array.from({ length: 4 }, () => new Array(4).fill(0)), R = Array.from({ length: 4 }, () => [0, 0, 0]);
    from.forEach((p, i) => { const h = [...p, 1]; for (let r = 0; r < 4; r++) { for (let c = 0; c < 4; c++) M[r][c] += h[r] * h[c]; for (let d = 0; d < 3; d++) R[r][d] += h[r] * to[i][d]; } });
    for (let c = 0; c < 4; c++) for (let r = c + 1; r < 4; r++) { const f = M[r][c] / M[c][c]; for (let k = 0; k < 4; k++) M[r][k] -= f * M[c][k]; for (let d = 0; d < 3; d++) R[r][d] -= f * R[c][d]; }
    const A = Array.from({ length: 4 }, () => [0, 0, 0]);
    for (let r = 3; r >= 0; r--) for (let d = 0; d < 3; d++) { let v = R[r][d]; for (let k = r + 1; k < 4; k++) v -= M[r][k] * A[k][d]; A[r][d] = v / M[r][r]; }
    let worst = 0;
    from.forEach((p, i) => { const h = [...p, 1], q = [0, 1, 2].map((d) => h.reduce((s, x, k) => s + x * A[k][d], 0)); worst = Math.max(worst, Math.hypot(...q.map((x, d) => x - to[i][d]))); });
    return worst;
  };
  // How far the left shoe reaches past the bare foot's heel and toes: the skin within its outline, below its top.
  const room = (s: ReturnType<typeof shoe>, bare: Built) => {
    const P = bare.mesh.positions;
    let z0 = Infinity, z1 = -Infinity;
    for (const v of partBones(bare, 'Skin').points) {
      const [x, y, z] = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
      if (x > s.lo[0] && x < s.hi[0] && y < s.hi[1] - 0.03 && z > s.lo[2] - 0.05 && z < s.hi[2] + 0.05) { z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    }
    return { heel: z0 - s.lo[2], toes: s.hi[2] - z1 };
  };
  const wear = (gender: number, shoes: string) => buildHuman(lib, { ...adventurer, gender, shoes });
  const [m, w] = [shoe(await wear(1, 'test-eggs/egg_shoes')), shoe(await wear(0, 'test-eggs/egg_shoes'))];
  const off = crumple(m.at, w.at);
  assert.ok(off < 0.003, `the woman's shoe is the man's stretched to her foot, to ${(off * 1000).toFixed(1)} mm`);
  for (const [who, s, g] of [['man', m, 1], ['woman', w, 0]] as const) {
    const r = room(s, await wear(g, 'none'));
    assert.ok(r.heel > 0.004 && r.toes > 0.004, `the ${who}'s shoe reaches past the heel and toes: ${(r.heel * 100).toFixed(1)} cm behind, ${(r.toes * 100).toFixed(1)} cm in front`);
  }
  // Low down, height by height, the woman's heel (rounder and fuller near the ground than the man's the shoe was made
  // on) stays inside the shoe's back.
  const bare = await wear(0, 'none'), B = bare.mesh.positions;
  const heelSkin = [...partBones(bare, 'Skin').points].filter((v) => B[v * 3] > w.lo[0] && B[v * 3] < w.hi[0] && B[v * 3 + 2] < w.lo[2] + 0.06 && B[v * 3 + 1] < w.lo[1] + 0.08);
  const floorY = Math.min(...heelSkin.map((v) => B[v * 3 + 1]));
  for (let h = 0.005; h <= 0.03; h += 0.005) {
    const band = (y: number) => Math.abs(y - (floorY + h)) < 0.003;
    const skinZ = Math.min(...heelSkin.filter((v) => band(B[v * 3 + 1])).map((v) => B[v * 3 + 2]));
    const shoeZ = Math.min(...w.at.filter((p) => band(p[1])).map((p) => p[2]));
    assert.ok(shoeZ < skinZ, `${(h * 100).toFixed(1)} cm up, the woman's heel is inside the shoe's back: ${((skinZ - shoeZ) * 1000).toFixed(1)} mm`);
  }
});
await check('pack shoes hide the sole of the foot inside a thick sole', () => {
  const hidden = new Set(decodePack<unknown>(fromBase64(parsePack(JSON.stringify(eggPack)).garments!.find((g) => g.id === 'sole_shoes')!.mesh)).arrays.deleteVerts as Uint32Array);
  // The reference body's points are the base mesh's in the order its faces first use them.
  const faces = lib.base.arrays.faceVerts as Uint32Array, base: number[] = [], seen = new Set<number>();
  for (const v of faces) if (!seen.has(v)) { seen.add(v); base.push(v); }
  const P = body.positions, sole: number[] = [];
  for (let v = 0; v < P.length / 3; v++) if (Math.abs(P[v * 3]) > 0.03 && P[v * 3 + 1] < 0.01) sole.push(base[v]);
  const shown = sole.filter((v) => !hidden.has(v)).length;
  assert.ok(sole.length > 50 && shown <= sole.length * 0.05, `${shown} of the foot's ${sole.length} points within a centimetre of the floor show`);
});
await check('pack shoes leave the foot seen down an open mouth, and hide it under the closed front', () => {
  const hidden = new Set(decodePack<unknown>(fromBase64(parsePack(JSON.stringify(eggPack)).garments!.find((g) => g.id === 'mouth_shoes')!.mesh)).arrays.deleteVerts as Uint32Array);
  const faces = lib.base.arrays.faceVerts as Uint32Array, base: number[] = [], seen = new Set<number>();
  for (const v of faces) if (!seen.has(v)) { seen.add(v); base.push(v); }
  const P = body.positions, under: number[] = [], toes: number[] = [];
  for (let v = 0; v < P.length / 3; v++) {
    const s = P[v * 3] > 0 ? 1 : -1;
    if (Math.abs(P[v * 3]) < 0.03 || P[v * 3 + 1] > 0.07) continue;
    const { c, r } = eggFrame(s), x = (P[v * 3] - c[0]) / r[0], z = (P[v * 3 + 2] - c[2]) / r[2];
    // under the mouth, out to a centimetre or so from its lip (it falls from z ±0.56 of the egg to the floor at ±0.38)
    if (Math.abs(z) < 0.45 && Math.abs(x) < 0.6 && P[v * 3 + 1] > c[1]) under.push(base[v]);
    if (z > 0.75 && P[v * 3 + 1] > 0.01) toes.push(base[v]);
  }
  const closed = new Set(decodePack<unknown>(fromBase64(parsePack(JSON.stringify(eggPack)).garments!.find((g) => g.id === 'egg_shoes')!.mesh)).arrays.deleteVerts as Uint32Array);
  const shown = under.filter((v) => !hidden.has(v)).length, toesShown = toes.filter((v) => !hidden.has(v)).length;
  assert.ok(under.length > 5 && shown >= under.length * 0.8, `${shown} of the ${under.length} points of the instep under the mouth show`);
  assert.ok(toes.length > 20 && toesShown <= toes.filter((v) => !closed.has(v)).length, `and the toes under the closed front hide as in the shoe without a mouth: ${toesShown} of ${toes.length} show`);
});
await check('pack sandals leave the open toes and the foot round the strap', () => {
  const hidden = new Set(decodePack<unknown>(fromBase64(parsePack(JSON.stringify(eggPack)).garments!.find((g) => g.id === 'sandals')!.mesh)).arrays.deleteVerts as Uint32Array);
  const faces = lib.base.arrays.faceVerts as Uint32Array, base: number[] = [], seen = new Set<number>();
  for (const v of faces) if (!seen.has(v)) { seen.add(v); base.push(v); }
  const P = body.positions, toes: number[] = [];
  for (let v = 0; v < P.length / 3; v++) {
    const s = P[v * 3] > 0 ? 1 : -1;
    if (Math.abs(P[v * 3]) < 0.03 || P[v * 3 + 1] > 0.07 || P[v * 3 + 1] < 0.005) continue;
    const { c, r } = eggFrame(s);
    if ((P[v * 3 + 2] - c[2]) / r[2] > 0.7) toes.push(base[v]);
  }
  const shown = toes.filter((v) => !hidden.has(v)).length;
  assert.ok(toes.length > 20 && shown >= toes.length * 0.95, `${shown} of the ${toes.length} points of the open toes show`);
});
await check('a pack belt goes round the bottom, and bags are held or worn', async () => {
  const ch = await buildHuman(lib, { ...adventurer, outfit: 'none', top: 'test-slots/tee', bottom: 'test-slots/trousers', accessories: ['test-slots/belt', 'test-slots/backpack'], carry: 'none' });
  assert.ok(partBones(ch, 'Belt').share(/Hips|UpLeg|Spine$/) > 0.5, `the belt follows the bottom: ${[...partBones(ch, 'Belt').bones.keys()].join(', ')}`);
  // It sits in the waistband, wherever the belt was made: its top edge just under the bottom's, angle by angle.
  const P = ch.mesh.positions, belt = [...partBones(ch, 'Belt').points], waist = [...partBones(ch, 'Bottom').points];
  const c = belt.reduce((a, v) => [a[0] + P[v * 3] / belt.length, a[1] + P[v * 3 + 2] / belt.length], [0, 0]);
  const bin = (v: number) => (Math.round((Math.atan2(P[v * 3] - c[0], P[v * 3 + 2] - c[1]) / (2 * Math.PI)) * 8) + 8) % 8;
  const tops = (pts: number[]) => { const t = new Array(8).fill(-Infinity); for (const v of pts) t[bin(v)] = Math.max(t[bin(v)], P[v * 3 + 1]); return t; };
  const [bt, wt] = [tops(belt), tops(waist)];
  for (let a = 0; a < 8; a++) if (bt[a] > -Infinity) assert.ok(bt[a] < wt[a] + 0.002 && bt[a] > wt[a] - 0.015, `at ${a * 45}°: the belt's top ${bt[a].toFixed(3)} m, the waistband's ${wt[a].toFixed(3)} m`);
  assert.ok(partBones(ch, 'Bag').share(/Spine|Neck|Shoulder/) > 0.8, `the backpack follows the trunk: ${JSON.stringify([...partBones(ch, 'Bag').bones])}`);
  // A worn bag keeps its shape on a body unlike the one it was made on: a deep pack standing off the back, its faces
  // finely divided, has its points as far apart as made, all scaled alike, rather than bent with the back under it.
  const slim = await buildHuman(lib, { ...DEFAULT_PARAMS, gender: 0, weight: 1, muscle: 0, detail: 'low', outfit: 'none', top: 'test-slots/tee', accessories: ['test-bag/pack'], carry: 'none' });
  const Q = slim.mesh.positions, worn = [...partBones(slim, 'Bag').points].map((v) => [Q[v * 3], Q[v * 3 + 1], Q[v * 3 + 2]]);
  const madeAt = readObj(packObj, 'pack').positions, made = Array.from({ length: madeAt.length / 3 }, (_, i) => [madeAt[i * 3], madeAt[i * 3 + 1], madeAt[i * 3 + 2]]);
  assert.equal(worn.length, made.length, 'the bag keeps its points');
  const gaps = (pts: number[][]) => pts.flatMap((p, i) => pts.slice(i + 1).map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]))).sort((x, y) => x - y);
  const [g0, g1] = [gaps(made), gaps(worn)], k = g1[g1.length - 1] / g0[g0.length - 1];
  const worst = g0.reduce((w, g, i) => Math.max(w, Math.abs(g1[i] - g * k)), 0);
  assert.ok(worst < 0.004, `points of the worn bag are up to ${(worst * 100).toFixed(1)} cm off their places as made (scaled ${k.toFixed(3)})`);
  const held = await buildHuman(lib, { ...adventurer, accessories: ['test-slots/tote'], carry: 'none' });
  assert.deepEqual(held.rig!.holds, ['Left'], 'the left hand closes round the handle');
  assert.ok(partBones(held, 'Bag').bones.has('BagL'), 'the tote rides on the left hand');
  const both = await buildHuman(lib, { ...adventurer, accessories: ['test-slots/tote'], carry: 'briefcase' });
  assert.equal(both.mesh.materials.filter((m) => m.name === 'Bag').length, 1, 'the chosen tote takes the hand from the briefcase');
  assert.deepEqual(both.mesh.materials.map((m) => m.name), held.mesh.materials.map((m) => m.name), 'and the briefcase is put away');
});
await check('a plain strap, with points only along its edges, is laid round the bottom too', async () => {
  const { intoWaistband } = await import('../src/core/sewn-fit');
  // A bottom: a round waist of radius 1.5 dm up to 10.5 dm. A strap made inside it (1.2 dm), with no point across its middle.
  const ring = (r: number, ys: number[], n = 48) => Float32Array.from(ys.flatMap((y) => Array.from({ length: n }, (_, i) => [r * Math.sin((2 * Math.PI * i) / n), y, r * Math.cos((2 * Math.PI * i) / n)]).flat()));
  const bottom = ring(1.5, Array.from({ length: 31 }, (_, i) => 9 + i * 0.05)), strap = ring(1.2, [9.8, 10.15]);
  intoWaistband(strap, bottom);
  for (let i = 0; i < strap.length; i += 3) {
    const r = Math.hypot(strap[i], strap[i + 2]);
    assert.ok(Math.abs(r - 1.53) < 0.02, `the strap lies just outside the waist, at ${r.toFixed(3)} dm`);
  }
});
await check('pack garments go on in place of what is worn in their slot', () => {
  const set: HumanParams = { ...DEFAULT_PARAMS, ...PRESETS['The Female Executive'] };
  assert.deepEqual(wearPackGarment(adventurer, 'test-slots/shoes'), { shoes: 'test-slots/shoes' });
  assert.deepEqual(wearPackGarment({ ...adventurer, accessories: ['test-slots/glasses', 'watch_gold'] }, 'test-slots/glasses'), { accessories: ['watch_gold', 'test-slots/glasses'] });
  assert.equal(wearPackGarment(set, 'test-slots/skirt').bottom, 'test-slots/skirt');
  assert.equal(wearPackGarment(set, 'test-slots/skirt').outfit, 'none');
  // A ready-made outfit comes off for a separate piece; a plain tee or trousers take the other half, none under a dress.
  const suit: HumanParams = { ...DEFAULT_PARAMS, ...PRESETS['Businesswoman'] };
  const plainBottom = { bottom: PLAIN_BOTTOM, garmentStyles: { ...suit.garmentStyles, [PLAIN_BOTTOM]: PLAIN_BOTTOM_STYLE } };
  assert.deepEqual(wearPackGarment(suit, 'test-slots/tee'), { outfit: 'none', top: 'test-slots/tee', ...plainBottom }, 'plain charcoal trousers');
  assert.equal(wearPackGarment({ ...suit, garmentStyles: { [PLAIN_BOTTOM]: { color: '#ffffff' } } }, 'test-slots/tee').garmentStyles, undefined, 'the trousers keep a style of their own');
  assert.deepEqual(wearPackGarment(suit, 'test-slots/skirt'), { outfit: 'none', top: PLAIN_TOP, bottom: 'test-slots/skirt' });
  assert.deepEqual(wearPackGarment(suit, 'test-slots/gown'), { outfit: 'none', top: 'test-slots/gown' });
  assert.deepEqual(wearPackGarment({ ...suit, bottom: 'baggy_jeans' }, 'test-slots/tee'), { outfit: 'none', top: 'test-slots/tee' }, 'a bottom chosen before is kept');
  assert.deepEqual(wearSeparates(suit, { top: 'none' }), { outfit: 'none', top: 'none', ...plainBottom }, 'shirtless stays shirtless');
  assert.equal(wearSeparates({ ...suit, outfit: 'set_cocktail_dress' }, { top: 'test-slots/tee' }).bottom, PLAIN_BOTTOM, 'a dress set gives way to trousers under a top');
  assert.equal(packSlot('test-slots/nope'), undefined);
  unregisterPack('test-slots');
  assert.equal(packSlot('test-slots/tee'), undefined);
});

await check('the docs list every garment slot', () => {
  const doc = (f: string) => readFileSync(join(import.meta.dirname, '../docs', f), 'utf8');
  const packs = doc('packs.md'), cli = doc('cli.md');
  for (const slot of GARMENT_SLOTS) if (slot !== 'outfit') assert.ok(packs.includes(`| \`${slot}\` |`), `docs/packs.md: no row for the ${slot} slot`);
  const listed = (text: string) => GARMENT_SLOTS.every((s) => text.includes(s));
  assert.ok(listed(cli.split('\n').find((l) => l.includes('ara3d pack check')) ?? ''), 'docs/cli.md: pack check lists every slot');
  assert.ok(listed(packs.split('\n').find((l) => l.startsWith('| `slot` |')) ?? ''), 'docs/packs.md: the slot field lists every slot');
  assert.ok(cli.includes('| `--wear <pack/garment>` |'), 'docs/cli.md: --wear');
  // --wear takes every wear state, in the docs and the CLI's own help.
  const help = readFileSync(join(import.meta.dirname, '../packages/cli/src/cli.ts'), 'utf8'), wearLine = cli.split('\n').find((l) => l.startsWith('| `--wear')) ?? '';
  for (const w of WEAR_STATES) assert.ok(wearLine.includes(`\`${w}\``) && help.includes(w), `--wear: ${w} not listed in docs/cli.md and the help`);
});

console.log(`Pack checks passed: ${passed} in ${((performance.now() - started) / 1000).toFixed(1)} s`);
