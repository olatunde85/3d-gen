/** Check the shipped Lantern example with npx tsx scripts/lantern-check.ts. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildHuman } from '../src/core/human';
import { MAX_HEAD_TRIANGLES, registerPack } from '../src/core/packs';
import { packHead } from '../src/core/packs/heads';
import { DEFAULT_PARAMS } from '../src/core/params';
import { nodeLibrary } from './node-assets';

const file = new URL('../examples/head-packs/lantern.ara-pack.json', import.meta.url);
const loaded = registerPack(await readFile(file, 'utf8'));
const headStyle = 'lantern/dawn';
assert.deepEqual(loaded.heads, [headStyle]);
assert.equal(loaded.pack.license, 'MIT');
const lib = await nodeLibrary();

for (const [body, gender, faceCount, hairCount] of [['female', 0, 7948, 11482], ['male', 1, 9288, 10200]] as const) {
  const variant = packHead(headStyle, body)?.head.variants[body];
  assert.ok(variant, body);
  const params = { ...DEFAULT_PARAMS, gender, headStyle, animations: false, faceShapes: true, speechShapes: true };
  const { mesh } = await buildHuman(lib, params);
  const skin = mesh.materials.find((m) => m.name === 'Skin')!;
  const neck = mesh.materials.find((m) => m.name === 'Neck')!;
  assert.equal(skin.color, variant.skinColor);
  assert.ok(!skin.unlit && neck.unlit && neck.color === skin.color);
  const group = (name: string) => mesh.groups.find((g) => mesh.materials[g.material].name === 'Head · ' + name)!;
  const face = group('Face').indices, hair = group('Hair').indices;
  assert.equal(face.length / 3, faceCount);
  assert.equal(hair.length / 3, hairCount);
  assert.ok((face.length + hair.length) / 3 <= MAX_HEAD_TRIANGLES);

  const movesFace = (a: Float32Array, b?: Float32Array) => face.some((v) => {
    for (let i = 3 * v; i < 3 * v + 3; i++) if (a[i] !== (b?.[i] ?? 0)) return true;
    return false;
  });
  const shapes = variant.shapes ?? [];
  assert.equal(shapes.length, 10);
  for (const shape of shapes) {
    assert.deepEqual([shape.min, shape.default, shape.max], [-1, 0, 1]);
    const changed = await buildHuman(lib, { ...params, headShapes: { [shape.id]: 1 } });
    assert.ok(movesFace(changed.mesh.positions, mesh.positions), body + ' ' + shape.id);
  }

  const targets = Object.keys(variant.parts.find((p) => p.name === 'Face')?.morphs ?? {});
  assert.equal(targets.length, 34);
  const { names, deltas } = mesh.morphs!;
  for (const name of targets) {
    const delta = deltas[names.indexOf(name)];
    assert.ok(delta && movesFace(delta), body + ' ' + name);
  }
  console.log('OK Dawn', body, faceCount + hairCount, 'triangles, 10 sliders, 34 facial targets');
}
