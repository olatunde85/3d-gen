/** Check the shipped Lantern example, every hair cut and face style on both bodies, with npx tsx scripts/lantern-check.ts. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildHuman } from '../src/core/human';
import { MAX_HEAD_TRIANGLES, registerPack } from '../src/core/packs';
import { decodePNG } from '../src/core/packs/head-paint';
import { headChoicesFor, packHead } from '../src/core/packs/heads';
import { DEFAULT_PARAMS, sanitizeParams, type HumanParams } from '../src/core/params';
import { nodeLibrary } from './node-assets';

const file = new URL('../examples/head-packs/lantern.ara-pack.json', import.meta.url);
const loaded = registerPack(await readFile(file, 'utf8'));
const headStyle = 'lantern/dawn';
assert.deepEqual(loaded.heads, [headStyle]);
assert.equal(loaded.pack.license, 'MIT');
assert.equal(loaded.pack.author, 'nglmercer');
const lib = await nodeLibrary();

const HAIR = { bob: 'Layered bob', windswept: 'Windswept', crop: 'Short crop' };
const FACES = { classic: 'Classic', soft: 'Soft' };
const BODIES = [
  { body: 'female', gender: 0, face: 7948, jewellery: 752, hair: { bob: 9504, windswept: 10730, crop: 9936 }, defaults: ['windswept', 'soft'] },
  { body: 'male', gender: 1, face: 9288, jewellery: 264, hair: { bob: 9504, windswept: 10096, crop: 9936 }, defaults: ['crop', 'classic'] },
] as const;
const style = packHead(headStyle, 'female')!.head;
assert.deepEqual(style.hair?.map((h) => [h.id, h.name]), Object.entries(HAIR));
assert.deepEqual(style.faces?.map((f) => [f.id, f.name]), Object.entries(FACES));

type Mesh = Awaited<ReturnType<typeof buildHuman>>['mesh'];
const group = (mesh: Mesh, name: string) => mesh.groups.find((g) => mesh.materials[g.material].name === 'Head · ' + name)!.indices;
const moves = (indices: ArrayLike<number>, a: Float32Array, b?: Float32Array) => Array.prototype.some.call(indices, (v: number) => {
  for (let i = 3 * v; i < 3 * v + 3; i++) if (a[i] !== (b?.[i] ?? 0)) return true;
  return false;
});
const same = (a: Float32Array, b: Float32Array) => a.length === b.length && a.every((x, i) => x === b[i]);
const regionSum = (img: ReturnType<typeof decodePNG>, box: number[]) => {
  let sum = 0;
  for (let y = Math.round(box[1] * img.height); y < Math.round(box[3] * img.height); y++)
    for (let x = Math.round(box[0] * img.width); x < Math.round(box[2] * img.width); x++) for (let k = 0; k < 3; k++) sum += img.rgba[(y * img.width + x) * 4 + k];
  return sum;
};

for (const { body, gender, face: faceCount, jewellery, hair: hairCounts, defaults } of BODIES) {
  const variant = style.variants[body]!;
  assert.deepEqual(headChoicesFor(style.hair, body).map((h) => h.id), Object.keys(HAIR), body);
  assert.deepEqual(headChoicesFor(style.faces, body).map((f) => f.id), Object.keys(FACES), body);
  assert.deepEqual([variant.defaults?.hair, variant.defaults?.face], defaults);
  assert.deepEqual(Object.keys(variant.areas ?? {}), ['hair', 'skin', 'brows', 'eyes']);
  const base: HumanParams = { ...DEFAULT_PARAMS, gender, headStyle, animations: false, faceShapes: true, speechShapes: true };
  const build = async (p: Partial<HumanParams>) => (await buildHuman(lib, { ...base, ...p })).mesh;

  // A character without choices wears the body's default cut and face, and unknown ids fall back to them.
  const plain = await build({});
  const chosen = await build({ headHair: defaults[0], headFace: defaults[1] });
  const unknown = await build({ headHair: 'mohawk', headFace: 'stern' });
  assert.ok(same(plain.positions, chosen.positions) && same(plain.positions, unknown.positions), body + ' defaults');
  const skin = plain.materials.find((m) => m.name === 'Skin')!, neck = plain.materials.find((m) => m.name === 'Neck')!;
  assert.equal(skin.color, variant.skinColor);
  assert.ok(!skin.unlit && neck.unlit && neck.color === skin.color);

  const faces: Record<string, Float32Array> = {};
  for (const [faceId, faceName] of Object.entries(FACES)) {
    for (const [hairId, hairName] of Object.entries(HAIR)) {
      const mesh = await build({ headHair: hairId, headFace: faceId });
      const face = group(mesh, 'Face'), rings = group(mesh, 'Jewellery'), hair = group(mesh, 'Hair');
      const total = (face.length + rings.length + hair.length) / 3;
      assert.deepEqual([face.length / 3, rings.length / 3, hair.length / 3], [faceCount, jewellery, hairCounts[hairId as keyof typeof hairCounts]], `${body} ${hairId} ${faceId}`);
      assert.ok(total <= MAX_HEAD_TRIANGLES, `${body} ${hairId} ${faceId} ${total}`);
      // Every cut wears the same face: its vertices sit where the face style puts them whatever the cut.
      const at = Float32Array.from(Array.from(face, (v) => [0, 1, 2].map((k) => mesh.positions[3 * v + k])).flat());
      if (faces[faceId]) assert.ok(same(faces[faceId], at), `${body} ${hairId} ${faceId} face`);
      faces[faceId] = at;
      console.log(`OK Dawn ${body} ${hairName} + ${faceName}: ${total} triangles (face ${faceCount}, jewellery ${jewellery}, hair ${hair.length / 3})`);
    }

    // Each face style has the pack's sliders and its expression and speech targets.
    const mesh = await build({ headFace: faceId }), face = group(mesh, 'Face');
    const shapes = variant.shapes ?? [];
    assert.equal(shapes.length, 10);
    for (const shape of shapes) {
      assert.deepEqual([shape.min, shape.default, shape.max], [-1, 0, 1]);
      const changed = await build({ headFace: faceId, headShapes: { [shape.id]: 1 } });
      assert.ok(moves(face, changed.positions, mesh.positions), `${body} ${faceId} ${shape.id}`);
    }
    const targets = Object.keys(variant.parts.find((p) => p.name === 'Face')?.morphs ?? {});
    assert.equal(targets.length, 34);
    const { names, deltas } = mesh.morphs!;
    for (const name of targets) assert.ok(moves(face, deltas[names.indexOf(name)]), `${body} ${faceId} ${name}`);
    console.log(`OK Dawn ${body} ${faceName}: 10 sliders, 34 facial targets`);
  }
  assert.ok(!same(faces.classic, faces.soft), body + ' the face styles differ');
  const soft = (await build({ headFace: 'soft' })).morphs!, classic = (await build({ headFace: 'classic' })).morphs!;
  assert.ok(soft.names.some((n, i) => !same(soft.deltas[i], classic.deltas[classic.names.indexOf(n)])), body + ' the face styles move differently');

  // Colours repaint only their own area of the texture, and the skin colour reaches the body.
  const texture = async (mesh: Mesh) => {
    const map = mesh.materials.find((m) => m.name === 'Head · Face')!.map!;
    return { map, image: decodePNG(await lib.texture(map)) };
  };
  const painted = await texture(plain);
  const areas = variant.areas!, boxes = { hair: areas.hair!.regions![0], skin: areas.skin!.regions![0], eyes: areas.eyes!.ovals![0], brows: areas.brows!.regions![0] };
  for (const [area, color] of [['hair', '#e6c27a'], ['skin', '#8d5a3b'], ['eyes', '#3a6fd8']] as const) {
    const mesh = await build({ headColors: { [area]: color } });
    const tinted = await texture(mesh);
    assert.ok(tinted.map.endsWith(`_${area}${color.slice(1)}.png`), tinted.map);
    for (const [other, box] of Object.entries(boxes)) {
      const changed = regionSum(tinted.image, box) !== regionSum(painted.image, box);
      // The brows follow the hair.
      assert.equal(changed, other === area || (other === 'brows' && area === 'hair'), `${body} ${area} colour changes ${other}`);
    }
    assert.equal(mesh.materials.find((m) => m.name === 'Skin')!.color, area === 'skin' ? color : variant.skinColor, `${body} ${area} skin colour`);
  }
  // The painted colour is no choice at all: the texture stays the pack's own.
  const own = await texture(await build({ headColors: { hair: areas.hair!.color } }));
  assert.equal(own.map, painted.map);
  console.log(`OK Dawn ${body} colours: hair (and the brows with it), skin and eyes each repaint their own area`);

  // A saved character keeps its choices through a save and reopen.
  const saved = sanitizeParams({ ...base, headHair: 'bob', headFace: 'soft', headColors: { hair: '#E6C27A', eyes: 'blue' } });
  assert.deepEqual([saved.headHair, saved.headFace, saved.headColors], ['bob', 'soft', { hair: '#e6c27a' }]);
  assert.deepEqual(sanitizeParams(JSON.parse(JSON.stringify(saved))), saved);
}
