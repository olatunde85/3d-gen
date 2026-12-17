/**
 * Builds a character and exports it as GLB bytes: the work the library's worker does. It shares the generator and
 * exporter with the builder and the CLI, so a character made here matches an export from either.
 */
import { unzipSync } from 'fflate';
import { AssetLibrary } from '../../../../src/core/assets';
import { buildHuman } from '../../../../src/core/human';
import { neededTargets } from '../../../../src/core/morph';
import { DEFAULT_PARAMS, PRESETS, randomParams, type HumanParams } from '../../../../src/core/params';
import { decodeCharacter } from '../../../../src/app/share';
import { BUILT_IN_CLIPS, CLIPS } from '../../../../src/core/anim/clips';
import { loadPack, registerPack, type LoadedPack } from '../../../../src/core/packs';
import { characterExample, parseCharacterInput } from '../../../../src/app/character-assist';
import { exportClipName, planExport, runExport, stemOf, type ExportSettings } from '../../../../src/export';
import type { BakedClip } from '../../../../src/core/anim/evaluate';
import { vehicleStyleForChoice } from '../../../../src/core/props/vehicles';
import { applyColors, colorsOf, type CharacterColors } from './colors';
import { carryForClipList, carryNeeded } from '../../../../src/core/props/clip-carry';
import type { ImportedCharacter } from '../../../../src/three/characters/model';
import { equipCharacter } from '../../../../src/core/props/equip';
import type { Character } from '../../../../src/core/human';

/**
 * What to build: a preset name, a share link from the Ara builder, { random: seed }, an "ara-character" object, or
 * character settings (as in a params.json).
 */
export type CharacterInput = string | { random: number; name?: string } | ModelInput | Record<string, unknown>;
/**
 * A rigged character model from another tool (GLB, glTF, VRM or FBX), read: its bytes and name, the files beside it
 * (its textures, by lower-case name) and, for a model read from an address, that address (other files it names are
 * read from beside it).
 */
export interface ModelInput { model: { fileName: string; bytes: Uint8Array; files?: [string, Uint8Array][]; base?: string }; name?: string; /** Largest texture size kept, in pixels across (1024 below high detail, as for Ara's characters). */ textureSize?: number }
/** A model from another tool, converted into an Ara character (see characterFromFile), with its textures. */
export interface ConvertedModel { converted: ImportedCharacter }
const isConverted = (input: CharacterInput | ConvertedModel): input is ConvertedModel => typeof input === 'object' && 'converted' in input && !!input.converted;

export interface GenerateOptions {
  /** Clip IDs, groups (such as "locomotion") or pack IDs, "all" (the default: Ara's clips and the packs') or "none". */
  animations?: string[] | 'all' | 'none';
  /**
   * Content packs whose animations the character can use: the addresses of .ara-pack.json files (relative ones are
   * read against the page), or packs already read (JSON text or objects). Their clips are named "<pack>/<clip>".
   */
  packs?: (string | Record<string, unknown>)[];
  detail?: 'low' | 'medium' | 'high';
  rootMotion?: boolean;
  weapon?: HumanParams['weapon'];
  carry?: HumanParams['carry'];
  vehicle?: HumanParams['vehicle'];
  /** New colours for the outfit, top, jacket, bottom, shoes, carried item or vehicle. */
  colors?: CharacterColors;
}

export interface GeneratedFile { name: string; data: Uint8Array }
export interface Generated {
  /** The character's GLB, then any prop GLBs (a vehicle, or a separate weapon). */
  files: GeneratedFile[];
  params: HumanParams;
  /** The colour of each part that can be recoloured. */
  colors: CharacterColors;
  /** Standing height in metres. */
  height: number;
  /** What happened to a model from another tool on the way in (scaled, turned, textures not found). */
  notes: string[];
  /** Clip ID -> the animation's name inside the GLB. */
  clipNames: Record<string, string>;
  /**
   * The facial animation of each clip that moves the face (a wince, gritted teeth), by clip ID: frame times and, per
   * face shape, the amount added to the expression at each frame. The GLB's own face tracks hold the same movement
   * on top of the character's built expression and blinks.
   */
  faces: Record<string, { times: number[]; shapes: Record<string, number[]> }>;
}

/**
 * Downloads one data file. A dropped connection, a stalled server or a busy one (5xx, 429) is tried again up to four
 * times, waiting 0.5, 1, 2 and 4 seconds, so a CDN hiccup slows a character down instead of breaking it.
 */
async function download(url: string): Promise<Uint8Array> {
  for (let attempt = 0; ; attempt++) {
    let status = 0;
    // A server that hasn't started answering in 20 seconds is given up on and asked again.
    const stalled = new AbortController(), timer = setTimeout(() => stalled.abort(), 20000);
    try {
      const response = await fetch(url, { signal: stalled.signal });
      clearTimeout(timer);
      status = response.status;
      if (response.ok) return new Uint8Array(await response.arrayBuffer());
    } catch { status = 0; /* No response, or the download broke off: try again. */ } finally { clearTimeout(timer); }
    const again = attempt < 4 && (status === 0 || status === 429 || status >= 500);
    if (!again) throw Error(status ? `Could not load the character data (${status}) from ${url}` : `Could not reach the character data at ${url}. Check the internet connection.`);
    await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
  }
}

const libraries = new Map<string, Promise<AssetLibrary>>();
/** The character data at `assetsUrl`, loaded once and shared by every character built from it. */
export function libraryAt(assetsUrl: string) {
  const base = assetsUrl.endsWith('/') ? assetsUrl : `${assetsUrl}/`;
  let lib = libraries.get(base);
  if (!lib) {
    lib = new AssetLibrary({ read: (path) => download(base + path) }).initWeb();
    lib.catch(() => libraries.delete(base));libraries.set(base, lib);
  }
  return lib;
}

/**
 * The clip IDs for an animations choice: Ara's own clips and those of `packs` (the packs this character uses; others
 * loaded earlier don't count). A pack's ID picks all of its clips.
 */
export function clipIds(choice: GenerateOptions['animations'], packs: readonly string[] = []) {
  const offered = [...BUILT_IN_CLIPS, ...CLIPS.filter((c) => c.pack && packs.includes(c.pack.id))];
  if (!choice || choice === 'all') return offered.map((c) => c.id);
  if (choice === 'none') return [];
  const ids = new Set<string>();
  for (const item of choice) {
    const clip = offered.find((c) => c.id === item), key = item.toLowerCase(), group = offered.filter((c) => c.category.toLowerCase() === key || c.pack?.id === key);
    if (clip) ids.add(clip.id);
    else if (group.length) for (const c of group) ids.add(c.id);
    else if (/\//.test(item) && !packs.includes(item.split('/')[0])) throw Error(`"${item}" comes from the ${item.split('/')[0]} pack: add the pack to the packs option.`);
    else throw Error(`Unknown animation "${item}". Use clip IDs or categories from ANIMATIONS, or a pack's clip IDs.`);
  }
  return [...ids];
}

/**
 * Loads the packs a character asks for (each once per worker or process) and returns their IDs. A newer version of a
 * pack loaded earlier takes its place.
 */
export async function usePacks(packs: GenerateOptions['packs'] = []): Promise<string[]> {
  const loaded = await Promise.all(packs.map((p): Promise<LoadedPack> | LoadedPack =>
    typeof p === 'string' && !p.trimStart().startsWith('{') ? loadPack(p, { replace: true }) : registerPack(typeof p === 'string' ? p : JSON.stringify(p), { replace: true })));
  return loaded.map((p) => p.pack.id);
}

/**
 * The character settings for an input: a preset name, a share link from the builder, { random: seed }, an
 * "ara-character" object or character settings. Used by the library and the ara3d MCP server.
 */
export function characterParams(lib: AssetLibrary, input: CharacterInput): HumanParams {
  let params: HumanParams;
  const share = typeof input === 'string' ? /[#&?]c=([A-Za-z0-9_-]+)/.exec(input) : null;
  if (share) {
    // A link from the builder's Share button: the character as designed there.
    const shared = decodeCharacter(share[1], DEFAULT_PARAMS.detail);
    if (!shared) throw Error('That share link could not be read. Copy it again from the Ara builder (Share, then Copy link).');
    params = shared;
  } else if (typeof input === 'string') {
    if (!PRESETS[input]) throw Error(`Unknown preset "${input}". See PRESET_NAMES, or pass a share link from the Ara builder.`);
    params = { ...DEFAULT_PARAMS, ...structuredClone(PRESETS[input]), name: input };
  } else if ('random' in input) {
    // The same seed always gives the same character, as with ara3d export --random.
    const seed = Number(input.random);
    if (!Number.isInteger(seed) || seed < 0 || seed > 1e9) throw Error('random takes a whole number from 0 to 1,000,000,000.');
    params = { ...randomParams(seed, lib.catalog), name: typeof input.name === 'string' ? input.name : `random_${seed}` };
  } else {
    // The same checks as the builder's LLM Assist and the CLI: unknown fields and out-of-range values are errors.
    const raw = 'kind' in input || 'preset' in input ? { kind: characterExample().kind, version: 1, ...input } : input;
    params = parseCharacterInput(JSON.stringify(raw), lib.catalog);
  }
  return params;
}

/**
 * The carried prop that clips asked for by name need, unless a carried item was chosen: the phone for texting and
 * phone calls, otherwise the lifts' gym weight (Gym weights (all) when they lift different ones).
 */
export function carryForClips(clips: readonly string[], carry?: string): HumanParams['carry'] | undefined {
  if (carry) return undefined;
  // The phone first (calls and texting are the commonest), then any other item the clips need.
  if (clips.some((id) => carryNeeded(id) === 'phone')) return 'phone';
  const { carry: needed, clash } = carryForClipList(clips);
  return needed ?? (clash ? carryNeeded(clips.find((id) => carryNeeded(id))!) : undefined);
}

/**
 * A model from another tool (converted) as an Ara character with the chosen props: its textures join the character
 * data, so the exporter finds them.
 */
export function modelCharacter(lib: AssetLibrary, imported: ImportedCharacter, options: GenerateOptions, carry?: HumanParams['carry']): Character {
  if (options.colors) throw Error('colors recolour the clothes of Ara characters; a model from another tool keeps its own look.');
  for (const [name, bytes] of imported.textures) if (!lib.hasTexture(name)) lib.registerTexture(name, bytes);
  const character = equipCharacter(imported.character, { weapon: options.weapon ?? 'none', carry: carry ?? 'none', vehicle: options.vehicle ?? 'none' }, lib);
  character.params = { ...character.params, ...(options.detail ? { detail: options.detail } : {}), animations: options.animations !== 'none' };
  return character;
}

/** Builds a character, or puts props on a converted model from another tool, and exports it. */
export async function generate(lib: AssetLibrary, input: CharacterInput | ConvertedModel, options: GenerateOptions = {}, onProgress?: (label: string, fraction: number) => void): Promise<Generated> {
  const clips = clipIds(options.animations, await usePacks(options.packs));
  const needed = Array.isArray(options.animations) ? carryForClips(clips, options.carry) : undefined;
  const character = isConverted(input) ? modelCharacter(lib, input.converted, options, options.carry ?? needed) : await buildFrom(lib, characterParams(lib, input), options, needed, onProgress);
  return exportCharacter(lib, character, clips, options, isConverted(input) ? input.converted.report.notes : [], onProgress);
}

/** An Ara character from its settings and the options. */
async function buildFrom(lib: AssetLibrary, params: HumanParams, options: GenerateOptions, needed: HumanParams['carry'] | undefined, onProgress?: (label: string, fraction: number) => void): Promise<Character> {
  params = {
    ...params,
    ...(options.detail ? { detail: options.detail } : {}),
    ...(options.weapon ? { weapon: options.weapon } : {}),
    ...(options.carry ? { carry: options.carry } : needed ? { carry: needed } : {}),
    // A newly chosen vehicle gets its own factory paint, as in the builder.
    ...(options.vehicle ? { vehicle: options.vehicle, vehicleStyle: vehicleStyleForChoice(options.vehicle, params.vehicleStyle) } : {}),
    ...(options.animations === 'none' ? { animations: false } : {}),
  };
  if (options.colors) params = applyColors(params, options.colors);
  onProgress?.('Building the character', 0);
  // Only the body shapes this character uses are downloaded.
  await lib.loadTargets(neededTargets(lib, params));
  return buildHuman(lib, params);
}

/** A character as GLB files, with its clips' names and facial movement. */
async function exportCharacter(lib: AssetLibrary, character: Character, clips: string[], options: GenerateOptions, notes: string[], onProgress?: (label: string, fraction: number) => void): Promise<Generated> {
  const params = character.params;
  const settings: ExportSettings = {
    mode: !character.rig ? 'static' : params.animations && clips.length ? 'animated' : 'rigged',
    format: 'glb', clips, packaging: 'embedded', clipMesh: false, rootMotion: !!options.rootMotion, loopSuffix: false, weaponFile: 'held', stageProps: false,
  };
  // Low and medium detail use textures up to 1024 pixels across, which look the same at web sizes; high keeps the full ones.
  const faces: Generated['faces'] = {};
  const onBaked = (id: string, { times, frames }: BakedClip) => {
    const names = [...new Set(frames.flatMap((f) => Object.keys(f.face ?? {})))];
    const shapes = Object.fromEntries(names.map((n) => [n, frames.map((f) => Math.round((f.face?.[n] ?? 0) * 1000) / 1000)]).filter(([, v]) => (v as number[]).some(Boolean)));
    if (Object.keys(shapes).length) faces[id] = { times, shapes };
  };
  const file = await runExport(lib, character, planExport(character, settings), { onProgress: (label, fraction = 0) => onProgress?.(label, fraction), smallTextures: params.detail !== 'high', onBaked });
  // A character with props comes back as a zip: the character's GLB plus props/*.glb. The character comes first.
  const own = `${stemOf(params.name)}.glb`;
  const files: GeneratedFile[] = file.name.endsWith('.zip')
    ? Object.entries(unzipSync(file.data)).filter(([path]) => path.endsWith('.glb'))
      .map(([path, data]) => ({ name: path.split('/').pop()!, data, main: !path.includes('/props/') && path.endsWith(`/${own}`) }))
      .sort((a, b) => Number(b.main) - Number(a.main)).map(({ name, data }) => ({ name, data }))
    : [{ name: file.name, data: file.data }];
  return { files, params, colors: character.imported ? {} : colorsOf(params), height: character.height, notes, clipNames: Object.fromEntries(clips.map((id) => [id, exportClipName(id, settings)])), faces };
}
