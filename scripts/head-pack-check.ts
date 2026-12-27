/** Build imported heads through Ara's regular rig, recipe and export paths. Run with npm run test:heads. */
import assert from 'node:assert/strict';
import { strFromU8, unzipSync } from 'fflate';
import { decodeCharacter, encodeCharacter } from '../src/app/share';
import { buildHuman } from '../src/core/human';
import { DEFAULT_PARAMS, sanitizeParams, type HumanParams } from '../src/core/params';
import { registerPack, syncPacks, unregisterPack, type HeadVariant, type Pack } from '../src/core/packs';
import { DEFAULT_EXPORT, exportCharacter, planExport, runExport } from '../src/export';
import { nodeLibrary } from './node-assets';

const lib = await nodeLibrary();
const variant: HeadVariant = {
  unlit: true, skinColor: '#fac9aa',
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

const loaded = registerPack(pack);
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

unregisterPack('faces');
assert.equal((await buildHuman(lib, params)).headSource, undefined);
syncPacks([{ text: loaded.text }]);
const still = await buildHuman(lib, { ...params, faceShapes: false, rig: 'none' });
assert.ok(still.headSource && !still.mesh.morphs && !still.rig);
syncPacks([]);
console.log('OK human fallback, recipe, GLB, static build and worker sync');
