/** Build imported heads through Ara's regular rig, recipe and export paths. Run with npm run test:heads. */
import assert from 'node:assert/strict';
import { strFromU8, unzipSync } from 'fflate';
import { decodeCharacter, encodeCharacter } from '../src/app/share';
import { buildHuman } from '../src/core/human';
import { DEFAULT_PARAMS, sanitizeParams, type HumanParams } from '../src/core/params';
import { setHeadShape } from '../src/core/packs/heads';
import { MAX_HEAD_SHAPES, registerPack, syncPacks, unregisterPack, type HeadVariant, type Pack } from '../src/core/packs';
import { DEFAULT_EXPORT, exportCharacter, planExport, runExport } from '../src/export';
import { nodeLibrary } from './node-assets';

const lib = await nodeLibrary();
const variant: HeadVariant = {
  unlit: true, skinColor: '#fac9aa',
  shapes: [{ id: 'width', name: 'Width', min: -1, max: 1, default: 0.25, deltas: [[0, -0.1, 0, 0]] }],
  parts: [{ name: 'Mask', color: '#f55222',
    positions: [-0.3, -0.7, 0.2, 0.3, -0.7, 0.2, 0, 0, 0, 0, -0.6, -0.35],
    indices: [0, 1, 2, 0, 2, 3, 1, 3, 2, 0, 3, 1], morphs: { jawOpen: [0, 0, -0.05, 0] } }],
};
const pack: Pack = { kind: 'ara-pack', version: 1, id: 'faces', name: 'Faces', license: 'MIT',
  heads: [{ id: 'mask', name: 'Mask', variants: { female: variant } }] };
const params: HumanParams = { ...DEFAULT_PARAMS, animations: false, gender: 0, headStyle: 'faces/mask' };
const roundTrip = (p: HumanParams) => decodeCharacter(encodeCharacter(p), p.detail)!;
assert.equal(roundTrip(params).headStyle, 'faces/mask');
assert.equal(sanitizeParams({ headStyle: '../x' }).headStyle, undefined);

// A variant switch must leave room for a new control even if the previous variant filled the recipe.
const oldValues = Object.fromEntries(Array.from({ length: MAX_HEAD_SHAPES }, (_, i) => ['old_' + i, 0.5]));
assert.deepEqual(roundTrip({ ...params, headShapes: { constructor: 0, ...oldValues } }).headShapes, oldValues,
  'reserved shape names in a link must not displace a valid adjustment');
const updated = setHeadShape(variant.shapes!, oldValues, 'width', -0.25);
assert.equal(Object.keys(updated).length, MAX_HEAD_SHAPES);
assert.equal(roundTrip({ ...params, headShapes: updated }).headShapes?.width, -0.25);
assert.equal(Object.keys(oldValues).length, MAX_HEAD_SHAPES);
const loaded = registerPack(pack);
const wide = roundTrip({ ...params, headShapes: { width: 1 } });
assert.deepEqual(wide.headShapes, { width: 1 });
assert.equal(sanitizeParams({ headShapes: { width: 1 } }).headShapes, undefined);
assert.equal(sanitizeParams({ ...params, headShapes: { width: NaN } }).headShapes, undefined);
const human = await buildHuman(lib, { ...params, headStyle: undefined, gender: 1 });
const unsupported = await buildHuman(lib, { ...params, gender: 1 });
assert.deepEqual(unsupported.mesh.positions, human.mesh.positions);
assert.deepEqual(unsupported.mesh.materials, human.mesh.materials);
assert.equal(unsupported.headSource, undefined);

for (const [detail, rig] of [['low', 'game_lite'], ['medium', 'game'], ['high', 'full']] as const) {
  const ch = await buildHuman(lib, { ...params, detail, rig, faceShapes: true });
  const m = ch.mesh, group = m.groups.find((g) => m.materials[g.material].name === 'Head · Mask')!;
  assert.equal(group.indices.length, 12);
  const skin = m.materials.find((a) => a.name === 'Skin')!;
  assert.equal(skin.color, variant.skinColor);
  assert.ok(!skin.unlit && !skin.map);
  const neck = m.groups.find((g) => m.materials[g.material].name === 'Neck')!;
  assert.ok(neck.indices.length > 0 && m.materials[neck.material].unlit);
  assert.equal(m.materials[neck.material].map, 'packs/neck-shade.png');
  assert.equal(ch.headSource?.license, 'MIT');
  assert.ok(!m.materials.some((a) => ['Eyes', 'Hair', 'Eyelashes', 'Teeth'].includes(a.name)));
  assert.ok(m.positions.every(Number.isFinite) && m.normals.every(Number.isFinite) && m.uvs.every(Number.isFinite));
  for (const v of group.indices) {
    assert.equal(m.weights![v * 4], 1);
    assert.match(ch.rig!.bones[m.joints![v * 4]].name, /^head$/i);
  }
  assert.ok(m.morphs!.deltas[m.morphs!.names.indexOf('jawOpen')].some((x) => x < 0));
  if (detail === 'medium') {
    const vertex = group.indices[0];
    const built = await buildHuman(lib, { ...wide, detail, rig });
    const beyond = await buildHuman(lib, { ...wide, detail, rig, headShapes: { width: 99 } });
    assert.ok(built.mesh.positions[3 * vertex] < m.positions[3 * vertex]);
    assert.deepEqual(beyond.mesh.positions, built.mesh.positions, 'clamping is shared with the slider');
    assert.deepEqual(built.mesh.morphs!.names, m.morphs!.names);
    const { data } = await exportCharacter(lib, ch, 'glb');
    const length = new DataView(data.buffer, data.byteOffset).getUint32(12, true);
    const doc = JSON.parse(new TextDecoder().decode(data.subarray(20, 20 + length)));
    assert.ok(doc.extensionsUsed.includes('KHR_materials_unlit'));
    assert.ok(doc.materials.find((a: { name: string }) => a.name === 'Head · Mask').extensions.KHR_materials_unlit);
    const material = (name: string) => doc.materials.find((a: { name: string }) => a.name === name);
    assert.ok(!material('Skin').extensions?.KHR_materials_unlit);
    assert.ok(material('Neck').extensions.KHR_materials_unlit);
    // Each export credits the head alongside the source of the selected motion.
    for (const clip of ['walk', 'walk_relaxed']) {
      const plan = planExport(ch, { ...DEFAULT_EXPORT, format: 'glb', packaging: 'separate', clips: [clip] });
      const zip = unzipSync((await runExport(lib, ch, plan)).data, { filter: (f) => f.name.endsWith('/LICENSE.txt') });
      const [licence] = Object.values(zip);
      assert.ok(licence, 'missing LICENSE.txt');
      const text = strFromU8(licence);
      assert.match(text, /Head from Faces\. Licence: MIT/);
      assert.equal(text.includes('100STYLE'), clip === 'walk_relaxed', clip);
      assert.equal(text.includes('CMU Graphics Lab'), clip === 'walk', clip);
    }
  }
  console.log('OK', detail, rig, 'head binding, facial morphs and finite geometry');
}

// Choices inside a style: a hair cut is its own part bound to the head, a face style moves the face, and a link keeps both.
{
  const atlas = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';
  const uvs = [0, 0, 1, 0, 0.5, 1, 0.5, 0.5];
  const painted = { ...variant, texture: atlas, parts: variant.parts.map((p) => ({ ...p, uvs })),
    areas: { hair: { color: '#ffffff', regions: [[0, 0, 1, 1]] } }, defaults: { hair: 'cap' } };
  const cap = { name: 'Cap', color: '#222222', positions: [-0.3, 0, 0.1, 0.3, 0, 0.1, 0, 0.1, -0.3], indices: [0, 1, 2], uvs: [0, 0, 1, 0, 0, 1] };
  registerPack({ ...pack, id: 'styled', name: 'Styled', heads: [{ id: 'mask', name: 'Mask', variants: { female: painted },
    hair: [{ id: 'cap', name: 'Cap', parts: [cap] }, { id: 'tall', name: 'Tall', parts: [{ ...cap, positions: cap.positions.map((x, i) => (i % 3 === 1 ? x + 0.2 : x)) }] }],
    faces: [{ id: 'plain', name: 'Plain', variants: { female: {} } }, { id: 'long', name: 'Long', variants: { female: { moves: [[0, 0, -0.1, 0]], morphs: [{ jawOpen: [1, 0, -0.05, 0] }] } } }] }] });
  const styled: HumanParams = { ...params, headStyle: 'styled/mask', headHair: 'tall', headFace: 'long', headColors: { hair: '#aa3300' } };
  assert.deepEqual(roundTrip(styled), { ...styled }, 'a link keeps the cut, the face style and the colours');
  assert.deepEqual(roundTrip({ ...styled, headStyle: 'faces/mask' }).headHair, 'tall', 'choices of a style the pack lacks are kept for when it loads');
  const ch = await buildHuman(lib, { ...styled, faceShapes: true }), m = ch.mesh;
  const group = (name: string) => m.groups.find((g) => m.materials[g.material].name === 'Head · ' + name)?.indices;
  const hair = group('Cap')!, face = group('Mask')!;
  assert.equal(hair.length, 3);
  for (const v of hair) assert.match(ch.rig!.bones[m.joints![v * 4]].name, /^head$/i, 'the cut follows the head');
  const plain = await buildHuman(lib, { ...styled, faceShapes: true, headHair: undefined, headFace: undefined, headColors: undefined });
  const pm = plain.mesh, plainHair = pm.groups.find((g) => pm.materials[g.material].name === 'Head · Cap')!.indices;
  assert.ok(m.positions[3 * hair[0] + 1] > pm.positions[3 * plainHair[0] + 1], 'the chosen cut replaces the default');
  const mouth = face[0], plainFace = pm.groups.find((g) => pm.materials[g.material].name === 'Head · Mask')!.indices;
  assert.ok(m.positions[3 * mouth + 1] < pm.positions[3 * plainFace[0] + 1], 'the face style moves the face');
  const jaw = (mesh: typeof m) => mesh.morphs!.deltas[mesh.morphs!.names.indexOf('jawOpen')];
  assert.ok(!jaw(m).every((x, i) => x === jaw(pm)[i]), 'the face style adds to the facial targets');
  assert.match(m.materials[m.groups.find((g) => g.indices === face)!.material].map!, /_hairaa3300\.png$/, 'the colour repaints the texture');
  console.log('OK hair cuts, face styles and colours build and survive a link');
  unregisterPack('styled');
}

unregisterPack('faces');
assert.equal((await buildHuman(lib, params)).headSource, undefined);
syncPacks([{ text: loaded.text }]);
const still = await buildHuman(lib, { ...params, faceShapes: false, rig: 'none' });
assert.ok(still.headSource && !still.mesh.morphs && !still.rig);
syncPacks([]);
console.log('OK human fallback, recipe, GLB, static build and worker sync');
