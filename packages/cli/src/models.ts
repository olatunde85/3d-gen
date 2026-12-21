/**
 * Rigged models from other tools on the command line and in the MCP server: read from disk with the files beside them
 * (their textures), and turned into Ara characters.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import type { AssetLibrary } from '../../../src/core/assets';
import { characterFromFile, type ImportedCharacter } from '../../../src/three/characters/model';
import { buildHuman } from '../../../src/core/human';
import type { Marks, Template } from '../../../src/core/rigger/fit';
import { MARK_KEYS, rigModel, templateOf, templateParams } from '../../../src/three/rigger/model';
import type { Object3D } from 'three';
import { isModelFile } from '../../../src/three/packs/build';
import { nodeLoaders, textureBytes } from './pack';

/**
 * Image and data files near a model that it may name: in its folder, the folders inside it, and the folders beside
 * it (Unity packages keep _FBX/ beside Texture/). By lower-case name, the nearest first; at most 400 MB read.
 */
export function filesNear(model: string): Map<string, Uint8Array> {
  const out = new Map<string, Uint8Array>(), here = dirname(resolve(model)), up = dirname(here);
  let total = 0;
  const take = (dir: string, deeper: boolean) => {
    let names: string[];
    try { names = readdirSync(dir); } catch { return; }
    for (const name of names) {
      const path = join(dir, name);
      let stat;
      try { stat = statSync(path); } catch { continue; }
      if (stat.isDirectory()) { if (deeper && !name.startsWith('.')) take(path, false);continue; }
      const key = name.toLowerCase();
      if (!isModelFile(name) || out.has(key) || stat.size > 64e6 || total + stat.size > 400e6) continue;
      out.set(key, new Uint8Array(readFileSync(path)));total += stat.size;
    }
  };
  take(here, true);
  if (up !== here) take(up, true);
  return out;
}

/** Rigging a model as it's read: one without a skeleton is given Ara's; with `again`, a rigged one's is replaced. Its
 *  marks are guessed unless given. */
export interface RigRequest { again?: boolean; marks?: Marks }

/** The marks file `ara3d rig` writes beside its output, and `--marks` reads back: the eight points, where the model
 *  stands as Ara stands it (Y up, on the floor, centred, facing +Z, its left towards +X), in its own units. */
export const marksFile = (marks: Marks, restPose: 'A' | 'T') => [
  '{', '  "ara-marks": 1,', `  "restPose": "${restPose}",`,
  '  "note": "Points for ara3d rig --marks: the model as Ara stands it (Y up, feet on the floor, centred, facing +Z, its left towards +X), in its own units. The chin is the bottom of the chin, the groin where the legs meet (on the body, under loose clothes), the rest the middle of each joint. Move any that are off and run again.",',
  MARK_KEYS.map((k) => `  "${k}": [${marks[k].map((x) => Math.round(x * 1e4) / 1e4).join(', ')}]`).join(',\n'), '}', '',
].join('\n');
/** Marks as a marks file (or an assistant) gives them: the eight points, each [x, y, z]. */
export function readMarks(value: unknown): Marks {
  const data = (value ?? {}) as Record<string, unknown>;
  for (const k of MARK_KEYS) if (!Array.isArray(data[k]) || (data[k] as unknown[]).length !== 3 || !(data[k] as unknown[]).every((x) => typeof x === 'number' && Number.isFinite(x))) throw Error(`give ${k} as [x, y, z].`);
  return Object.fromEntries(MARK_KEYS.map((k) => [k, data[k]])) as unknown as Marks;
}

/** Ara's bare bodies for rigging, built once each. */
const bodies = new Map<string, Promise<Template>>();
const bodiesFor = (lib: AssetLibrary) => async (restPose: 'A' | 'T') => Promise.all([1, 0].map((gender) => {
  const key = `${restPose}${gender}`;
  if (!bodies.has(key)) bodies.set(key, buildHuman(lib, templateParams(restPose, gender)).then(templateOf));
  return bodies.get(key)!;
}));

let count = 0;
/**
 * A model file as an Ara character, with what was found beside it in one line: its textures are registered with the
 * character data, so the exporters find them. With `rig`, a model without a skeleton is rigged as it's read, and the
 * marks used come back.
 */
export async function readModel(lib: AssetLibrary, file: string, rig?: RigRequest): Promise<{ imported: ImportedCharacter; found: string; rigged?: { marks: Marks; restPose: 'A' | 'T' }; keptRig?: boolean }> {
  nodeLoaders();
  let rigged: { marks: Marks; restPose: 'A' | 'T' } | undefined, keptRig = false;
  const prepare = rig && (async (root: Object3D) => {
    let skinned = false;
    root.traverse((o) => { if ((o as { isSkinnedMesh?: boolean }).isSkinnedMesh) skinned = true; });
    if (skinned && !rig.again) { keptRig = true;return root; }
    const done = await rigModel(root, { again: rig.again, marks: rig.marks, bodies: bodiesFor(lib), name: basename(file).replace(/\.[^.]+$/, '') });
    rigged = { marks: done.marks, restPose: done.restPose };
    return done.root;
  });
  const imported = await characterFromFile(new Uint8Array(readFileSync(file)), basename(file), { id: `model${++count}`, encodeTexture: textureBytes, files: filesNear(file), ...(prepare ? { prepare } : {}) });
  for (const [name, bytes] of imported.textures) lib.registerTexture(name, bytes);
  const used = imported.report.files ?? [], mats = used.filter((f) => f.endsWith('.mat')).length, images = used.length - mats, plural = (k: number, one: string) => `${k} ${one}${k === 1 ? '' : 's'}`;
  return { imported, ...(rigged ? { rigged } : {}), ...(keptRig ? { keptRig } : {}), found: used.length ? `${[images && plural(images, 'texture'), mats && plural(mats, 'Unity material colour')].filter(Boolean).join(' and ')} found beside it` : '' };
}
