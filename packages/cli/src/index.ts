/**
 * ara3d for the browser: generate realistic, rigged and animated characters as three.js objects.
 *
 *   import { createCharacter } from 'ara3d';
 *   const hero = await createCharacter('The Soldier', { animations: ['walk', 'run', 'idle'] });
 *   scene.add(hero.scene);
 *   const mixer = new THREE.AnimationMixer(hero.scene);
 *   mixer.clipAction(hero.clip('walk')!).play();
 *
 * Characters are built in a background worker, so the page stays responsive, and exported with the same exporter as
 * the Ara builder and the ara3d CLI. The character data loads from a free CDN by default.
 */
import { BufferAttribute, BufferGeometry, LoopRepeat, NumberKeyframeTrack, type InterleavedBufferAttribute, type AnimationAction, type AnimationClip, type AnimationMixer, type Group, type Object3D, type Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import AraWorker from './library/worker?worker&inline';
import type { CharacterInput as WorkerInput, Generated, GenerateOptions, ModelInput } from './library/generate';
import type { ModelReply, ModelRequest } from './library/model-worker';
import type { ImportedCharacter } from '../../../src/three/characters/model';
import type { CharacterColors } from './library/colors';
import { parseSteps, type SequenceStep } from './library/sequence';
import { lipSync, locomotion, lookControls, type LipSync, type LipSyncSource, type Locomotion, type LocomotionOptions, type LookOptions } from './library/motion';
import type { WorkerReply, WorkerRequest } from './library/worker';
import { packUrl, parsePack } from '../../../src/core/packs/format';
import type { HumanParams } from '../../../src/core/params';
import DATA from './data-pin.json';
// Built from the generator's own lists at build time (see vite.lib.config.ts).
import CATALOG from 'virtual:ara-catalog';

export type { CharacterColors, GenerateOptions, SequenceStep, LipSync, LipSyncSource, Locomotion, LocomotionOptions, LookOptions };

/**
 * A rigged character model from another tool: GLB, glTF, VRM or FBX, such as a Mixamo, Ready Player Me or VRoid
 * character. It keeps its own look; Ara's animations, packs and props go on it.
 */
export interface CharacterModel {
  /** The model: its address (a relative one is read against the page), its bytes, or a File or Blob. */
  model: string | ArrayBuffer | Uint8Array | Blob;
  /** Its file name, which says what kind of file it is (hero.fbx): needed for bytes, and for a Blob that isn't a File. */
  fileName?: string;
  /**
   * Files it names (textures, a glTF's .bin), by name: addresses, bytes or Blobs; or Files, such as a folder from a
   * file picker. A model read from an address finds the files it names beside it without this.
   */
  files?: Record<string, string | ArrayBuffer | Uint8Array | Blob> | readonly File[];
  /** Its name, used for file names; the file's name by default. */
  name?: string;
}
/**
 * What to build: a preset name, a share link from the Ara builder, { random: seed }, an "ara-character" object,
 * character settings (as in a params.json), or a model from another tool ({ model }).
 */
export type CharacterInput = string | { random: number; name?: string } | CharacterModel | Record<string, unknown>;

/** Options for playSequence(). */
export interface SequenceOptions {
  /** Seconds each clip blends into the next (default 0.35). */
  fade?: number;
  /** Start again after the last clip (default true). Without it, the last clip keeps playing, or holds its last pose. */
  repeat?: boolean;
}
/** A sequence that is playing: stop() ends it, leaving the mixer to you. */
export interface Sequence { stop(): void }
export type CharacterParams = Partial<HumanParams>;

/** The character data this version uses, served by jsDelivr from the ara3d-data npm package. */
export const DEFAULT_ASSETS_URL = `https://cdn.jsdelivr.net/npm/ara3d-data@${DATA.version}/assets/`;

/** The preset character names. */
export const PRESET_NAMES: readonly string[] = CATALOG.presets;
/** Every animation clip: its ID, its name in exported files, its group, and whether it loops. */
export const ANIMATIONS: readonly { id: string; name: string; group: string; category: string; loop: boolean }[] = CATALOG.animations;
/** Props for the weapon, carry and vehicle options. */
export const PROPS: { weapons: readonly string[]; carried: readonly string[]; vehicles: readonly string[] } = CATALOG.props;
/** The clip that shows each vehicle in use, such as { motorcycle: 'ride_motorcycle' }. */
export const VEHICLE_CLIPS: Readonly<Record<string, string>> = CATALOG.rides;
/** Facial expressions for setExpression(). */
export const EXPRESSIONS: readonly string[] = Object.keys(CATALOG.expressions);
/** Mouth shapes for lip-sync (the Oculus viseme names that lip-sync tools use), for setMouth(). */
export const MOUTH_SHAPES: readonly string[] = CATALOG.faceShapes.filter((n) => n.startsWith('viseme_'));
/** Every face shape a character carries: ARKit-style names (eyeBlinkLeft, jawOpen, mouthSmile...) and the mouth shapes. */
export const FACE_SHAPES: readonly string[] = CATALOG.faceShapes;

export interface CharacterOptions extends GenerateOptions {
  /** Where the character data is served from; defaults to DEFAULT_ASSETS_URL. Copy node_modules/ara3d-data/assets to self-host. */
  assetsUrl?: string;
  /** Called while the character is built and exported, with a label and a fraction from 0 to 1. */
  onProgress?: (label: string, fraction: number) => void;
}

export interface AraCharacter {
  /** The character, ready to add to a scene. */
  scene: Group;
  /** The animation clips, for THREE.AnimationMixer. */
  animations: AnimationClip[];
  /** The clip for an Ara clip ID, such as "walk". */
  clip(id: string): AnimationClip | undefined;
  /** Props exported beside the character, such as a vehicle, each placed at the character's origin. */
  props: { name: string; scene: Group; animations: AnimationClip[] }[];
  /** The character's settings, after presets and options were applied: save them to rebuild it. */
  params: HumanParams;
  /** The colour of each part that can be recoloured with the colors option, such as { top: '#4a5a3a', shoes: '#141414' }. */
  colors: CharacterColors;
  /** Standing height in metres. */
  height: number;
  /** For a model from another tool, what happened on the way in: scaled, turned to face forward, textures not found. */
  notes: string[];
  /** The character as a GLB file, for downloading or uploading. */
  glb: Uint8Array;
  /** Changes the facial expression (see EXPRESSIONS), blended by `amount` from 0 to 1. */
  setExpression(name: string, amount?: number): void;
  /** Shows one mouth shape for lip-sync (see MOUTH_SHAPES), or none with null. */
  setMouth(shape: string | null, weight?: number): void;
  /** Sets face shapes directly by name (see FACE_SHAPES), such as { jawOpen: 0.4, mouthSmile: 1 }. */
  setFace(weights: Record<string, number>): void;
  /** Natural blinking, on by default; call update() every frame for it to run. */
  blinking: boolean;
  /**
   * Plays clips one after another on `mixer`, blending each into the next, such as "run 2s, vault_over, ledge_climb_up". A step
   * that loops (walk, idle) plays one cycle unless given a length; others (vault_over, jump) play once, or a number of times.
   * It moves on as you call mixer.update(), and takes over the mixer's other actions.
   */
  playSequence(mixer: AnimationMixer, steps: string | readonly SequenceStep[], options?: SequenceOptions): Sequence;
  /**
   * Blends idle, walk and run on `mixer` by speed. Set the returned `speed` (metres per second) from your own movement
   * every frame, and the steps keep pace with the ground. Load the clips first: animations: ['idle', 'walk', 'run'].
   */
  locomotion(mixer: AnimationMixer, options?: LocomotionOptions): Locomotion;
  /** Turns the head and neck towards a point or an object (followed as it moves), within natural limits; null looks ahead. */
  lookAt(target: Vector3 | Object3D | null, options?: LookOptions): void;
  /** Moves the mouth with the sound of an <audio> or <video> element, a MediaStream (a microphone) or a Web Audio node. */
  lipSync(source: LipSyncSource): LipSync;
  /** Runs blinking, looking and lip-sync. Call it every frame, after mixer.update(), with the seconds since the last frame. */
  update(delta: number): void;
  /** Frees the GPU memory held by the character and its props. */
  dispose(): void;
}

let worker: Worker | undefined, next = 1;
const pending = new Map<number, { resolve: (g: Generated) => void; reject: (e: Error) => void; progress?: CharacterOptions['onProgress'] }>();

function generator() {
  if (worker) return worker;
  worker = new AraWorker();
  worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
    const job = pending.get(data.id);
    if (!job) return;
    if (data.type === 'progress') { job.progress?.(data.label, data.fraction);return; }
    pending.delete(data.id);
    if (data.type === 'done') job.resolve(data.result);else job.reject(Error(data.message));
  };
  // A worker that can't start (for example, blocked by a strict Content-Security-Policy) fails every waiting call.
  worker.onerror = (event) => {
    const error = Error(`The ara3d worker failed${event.message ? `: ${event.message}` : ''}. If the page has a Content-Security-Policy, allow worker-src blob:.`);
    for (const job of pending.values()) job.reject(error);
    pending.clear();worker?.terminate();worker = undefined;
  };
  return worker;
}

/** A file's bytes, from its address (relative to the page), its bytes or a Blob. */
async function bytesOf(source: string | ArrayBuffer | Uint8Array | Blob, what: string): Promise<Uint8Array> {
  if (typeof source === 'string') {
    const url = new URL(source, globalThis.location?.href), response = await fetch(url).catch(() => undefined);
    if (!response?.ok) throw Error(`Couldn't load ${what} at ${url}${response ? ` (${response.status})` : ''}.`);
    return new Uint8Array(await response.arrayBuffer());
  }
  if (source instanceof Uint8Array) return source.slice();
  if (source instanceof ArrayBuffer) return new Uint8Array(source.slice(0));
  return new Uint8Array(await source.arrayBuffer());
}
const isCharacterModel = (input: CharacterInput): input is CharacterModel => typeof input === 'object' && input !== null && 'model' in input;
/** Reads a model and the files it names, here on the page, for the worker. */
async function readModel(input: CharacterModel): Promise<ModelInput> {
  const source = input.model, url = typeof source === 'string' ? new URL(source, globalThis.location?.href) : undefined;
  const fileName = input.fileName ?? (url ? decodeURIComponent(url.pathname.split('/').pop() ?? '') : (source as Partial<File>).name ?? '');
  if (!/\.(glb|gltf|vrm|fbx)$/i.test(fileName)) throw Error('Say what kind of model it is with fileName, such as "hero.fbx" (a GLB, glTF, VRM or FBX file).');
  const given: (readonly [string, string | ArrayBuffer | Uint8Array | Blob])[] = !input.files ? [] : Array.isArray(input.files) ? (input.files as readonly File[]).map((f) => [f.name, f] as const) : Object.entries(input.files);
  const files = await Promise.all(given.map(async ([name, data]) => [name.split(/[\\/]/).pop()!.toLowerCase(), await bytesOf(data, name)] as [string, Uint8Array]));
  return { model: { fileName, bytes: await bytesOf(source, fileName), ...(files.length ? { files } : {}), ...(url ? { base: url.href } : {}) }, ...(input.name ? { name: input.name } : {}) };
}

// Models from other tools are converted in a worker of their own (dist/model-worker.js), started the first time one is
// opened: the model readers are large, and most pages never need them.
let modelWorker: Worker | undefined, nextModel = 1;
const modelJobs = new Map<number, { resolve: (c: ImportedCharacter) => void; reject: (e: Error) => void; progress?: (label: string) => void }>();
function convert(input: ModelInput, progress?: (label: string) => void): Promise<ImportedCharacter> {
  if (!modelWorker) {
    const started = new Worker(new URL('./library/model-worker.ts', import.meta.url), { type: 'module' });
    started.onmessage = ({ data }: MessageEvent<ModelReply>) => {
      const job = modelJobs.get(data.id);
      if (!job) return;
      if (data.type === 'progress') { job.progress?.(data.label);return; }
      modelJobs.delete(data.id);
      if (data.type === 'done') job.resolve(data.result);else job.reject(Error(data.message));
    };
    started.onerror = (event) => {
      const error = Error(`ara3d's model worker (in ara3d's dist/assets folder, next to index.js) failed${event.message ? `: ${event.message}` : ' to start'}.`);
      for (const job of modelJobs.values()) job.reject(error);
      modelJobs.clear();started.terminate();modelWorker = undefined;
    };
    modelWorker = started;
  }
  return new Promise((resolve, reject) => {
    const id = nextModel++;
    modelJobs.set(id, { resolve, reject, progress });
    const request: ModelRequest = { id, input };
    modelWorker!.postMessage(request, [input.model.bytes.buffer as ArrayBuffer]);
  });
}

async function run(input: CharacterInput, options: CharacterOptions = {}): Promise<Generated> {
  // Browsers don't start workers on pages opened straight from disk.
  if (globalThis.location?.protocol === 'file:') throw Error('This page was opened as a file, and browsers block ara3d there. Open it from a web server instead, such as: npx serve');
  const ready: WorkerInput | { converted: ImportedCharacter } = isCharacterModel(input) ? { converted: await convert({ ...(await readModel(input)), textureSize: options.detail === 'high' ? 2048 : 1024 }, (label) => options.onProgress?.(label, 0)) } : input as WorkerInput;
  const { assetsUrl = DEFAULT_ASSETS_URL, onProgress, ...rest } = options;
  // Resolve relative URLs against the page, since the worker runs from a blob: address.
  const absolute = new URL(assetsUrl, globalThis.location?.href).href;
  if (rest.packs) rest.packs = rest.packs.map((p) => typeof p === 'string' && !p.trimStart().startsWith('{') ? new URL(p, globalThis.location?.href).href : p);
  return new Promise((resolve, reject) => {
    const id = next++;
    pending.set(id, { resolve, reject, progress: onProgress });
    const request: WorkerRequest = { id, assetsUrl: absolute, input: ready, options: rest };
    generator().postMessage(request);
  });
}

/** How much of the expression's jaw and lip shapes stay while a mouth shape shows fully. */
const MOUTH_SHARE: Record<string, number> = { jawOpen: 0, mouthStretch: 0, mouthPucker: 0, mouthPress: 0.3, mouthSmile: 0.6, mouthFrown: 0.6 };

type Morphable = { morphTargetDictionary?: Record<string, number>; morphTargetInfluences?: number[] };

/**
 * Face controls over the character's blend shapes. An expression sets the resting face; the playing clip's own face
 * movements (a wince, gritted teeth), blinking and mouth shapes play on top of it, so a smile keeps smiling while the
 * character blinks, talks and moves.
 *
 * The clips move the face through `root.araFace` (one value per face shape, written by the mixer, see clipFaces) rather
 * than the blend shapes themselves, so a clip never replaces the expression; each update() adds them together.
 */
/**
 * Gives each part of a character (skin, eyes, each garment, the beard) a geometry of its own vertices. The GLB shares
 * one vertex list and one set of face shapes between all its parts, and three.js packs a part's face shapes into a
 * texture over every vertex of its geometry: shared, that is one texture of the whole character per part, which ran
 * to gigabytes for a character with many parts. Parts the face shapes don't move (clothes, boots) keep none.
 */
function ownVertices(root: Object3D) {
  root.traverse((object) => {
    const mesh = object as unknown as Morphable & { isMesh?: boolean; geometry: BufferGeometry };
    const g = mesh.isMesh ? mesh.geometry : undefined;
    if (!g?.index) return;
    const index = g.index.array, n = g.attributes.position.count, at = new Int32Array(n).fill(-1), used: number[] = [];
    for (let i = 0; i < index.length; i++) if (at[index[i]] < 0) { at[index[i]] = used.length;used.push(index[i]); }
    if (used.length === n) return;
    const pick = (a: BufferAttribute | InterleavedBufferAttribute) => {
      const size = a.itemSize, src = a.array, out = new (src.constructor as new (n: number) => typeof src)(used.length * size);
      if (a instanceof BufferAttribute) for (let i = 0; i < used.length; i++) for (let k = 0; k < size; k++) out[i * size + k] = src[used[i] * size + k];
      else for (let i = 0; i < used.length; i++) for (let k = 0; k < size; k++) out[i * size + k] = a.getComponent(used[i], k);
      return new BufferAttribute(out, size, a.normalized);
    };
    const own = new BufferGeometry();
    own.name = g.name;
    for (const [name, a] of Object.entries(g.attributes)) own.setAttribute(name, pick(a));
    const ids = new (used.length < 65536 ? Uint16Array : Uint32Array)(index.length);
    for (let i = 0; i < index.length; i++) ids[i] = at[index[i]];
    own.setIndex(new BufferAttribute(ids, 1));
    const shapes = g.morphAttributes.position?.map(pick);
    if (shapes?.some((s) => s.array.some((x) => x !== 0))) { own.morphAttributes.position = shapes;own.morphTargetsRelative = g.morphTargetsRelative; }
    else { delete mesh.morphTargetDictionary;delete mesh.morphTargetInfluences; }
    own.computeBoundingBox();own.computeBoundingSphere();
    mesh.geometry = own;
  });
}

function faceControls(root: Group & { araFace?: number[] }, resting: string) {
  const meshes: Morphable[] = [];
  root.traverse((o) => { const m = o as Morphable;if (m.morphTargetDictionary && m.morphTargetInfluences) meshes.push(m); });
  root.araFace = FACE_SHAPES.map(() => 0);
  const base: Record<string, number> = {}, lids = new Set(['eyeBlinkLeft', 'eyeBlinkRight']);
  let mouth: string | null = null, mouthWeight = 0, closed = 0, next = 1 + Math.random() * 3, phase = -1;
  /** One shape's weight: expression (eased while a mouth shape shows) + the clip's movement + mouth shape, then a blink. */
  const weight = (name: string, i: number) => {
    const share = MOUTH_SHARE[name], expression = (base[name] ?? 0) * (share === undefined ? 1 : 1 - (1 - share) * mouthWeight);
    let w = Math.min(1, Math.max(0, name.startsWith('viseme_') ? (name === mouth ? mouthWeight : 0) : expression + (root.araFace![i] ?? 0)));
    if (closed) { if (lids.has(name)) w = Math.max(w, closed);else if (/^eye(Wide|Squint)/.test(name)) w *= 1 - closed; }
    return w;
  };
  const apply = () => {
    const weights = new Map(FACE_SHAPES.map((name, i) => [name, weight(name, i)]));
    for (const m of meshes) for (const [name, i] of Object.entries(m.morphTargetDictionary!)) { const w = weights.get(name);if (w !== undefined) m.morphTargetInfluences![i] = w; }
  };
  const controls = {
    setFace(weights: Record<string, number>) {
      for (const name of Object.keys(weights)) if (!FACE_SHAPES.includes(name)) throw Error(`Unknown face shape "${name}". See FACE_SHAPES.`);
      for (const [name, value] of Object.entries(weights)) {
        if (name.startsWith('viseme_')) { if (value) { mouth = name;mouthWeight = value; } else if (mouth === name) mouth = null; }
        else base[name] = value;
      }
      apply();
    },
    setExpression(name: string, amount = 1) {
      const weights = CATALOG.expressions[name];
      if (!weights) throw Error(`Unknown expression "${name}". Use one of: ${EXPRESSIONS.join(', ')}.`);
      // Expressions own every shape except the mouth shapes, which belong to lip-sync.
      for (const shape of FACE_SHAPES) if (!shape.startsWith('viseme_')) base[shape] = (weights[shape] ?? 0) * amount;
      apply();
    },
    setMouth(shape: string | null, weight = 1) {
      if (shape !== null && !MOUTH_SHAPES.includes(shape)) throw Error(`Unknown mouth shape "${shape}". Use one of: ${MOUTH_SHAPES.join(', ')}.`);
      // While a mouth shape shows, it moves the jaw, and smiles and frowns ease off (MOUTH_SHARE), so an open
      // expression and a mouth shape don't add up to an over-stretched mouth. null brings the expression back.
      mouth = shape;mouthWeight = shape === null ? 0 : weight;
      apply();
    },
    update(delta: number, blinking: boolean) {
      if (!meshes.length) return;
      // A blink every 2-6 seconds: the lids close in 0.07 s, stay shut for 0.04 s (so they close fully at any frame
      // rate) and open in 0.1 s. Turned off mid-blink, the eyes open straight away.
      closed = 0;
      if (!blinking) phase = -1;
      else if (phase < 0) { next -= delta;if (next <= 0) { phase = 0;next = 2 + Math.random() * 4; } }
      if (phase >= 0) {
        phase += delta;
        closed = phase < 0.07 ? phase / 0.07 : phase < 0.11 ? 1 : phase < 0.21 ? 1 - (phase - 0.11) / 0.1 : 0;
        if (phase >= 0.21) phase = -1;
      }
      apply();
    },
  };
  if (CATALOG.expressions[resting]) for (const [shape, value] of Object.entries(CATALOG.expressions[resting])) if (!shape.startsWith('viseme_')) base[shape] = value as number;
  return controls;
}

/**
 * Hands the clips' face movements to the face controls. The GLB's face tracks set every blend shape (the built
 * expression, the clip's movements and baked blinks), which would replace an expression set later, so they come off;
 * clips that move the face get tracks on root.araFace instead, holding just the movement.
 */
function clipFaces(clips: AnimationClip[], faces: Generated['faces'], clipNames: Record<string, string>) {
  const byName = new Map(clips.map((c) => [c.name, c]));
  for (const clip of clips) clip.tracks = clip.tracks.filter((t) => !t.name.endsWith('.morphTargetInfluences'));
  for (const [id, { times, shapes }] of Object.entries(faces)) {
    const clip = byName.get(clipNames[id] ?? id);
    if (!clip) continue;
    for (const [shape, values] of Object.entries(shapes)) {
      const i = FACE_SHAPES.indexOf(shape);
      if (i >= 0) clip.tracks.push(new NumberKeyframeTrack(`.araFace[${i}]`, times, values));
    }
  }
}

const LOOPS = new Map(CATALOG.animations.map((a) => [a.id, a.loop]));

function sequence(clipFor: (id: string) => AnimationClip | undefined, mixer: AnimationMixer, steps: string | readonly SequenceStep[], { fade = 0.35, repeat = true }: SequenceOptions = {}): Sequence {
  const plan = parseSteps(steps).map((step) => {
    const clip = clipFor(step.id);
    if (!clip) throw Error(`The animation "${step.id}" isn't loaded. Add it to the animations option (see ANIMATIONS for the IDs).`);
    const loops = LOOPS.get(step.id) ?? true;
    // A looping clip plays one cycle by default; a one-off move plays once, or as many times as asked.
    const length = step.seconds ?? clip.duration * (step.times ?? 1);
    return { action: mixer.clipAction(clip), loops, times: step.times ?? 1, length: Math.max(length, fade * 2) };
  });
  if (!plan.length) throw Error('Give playSequence() at least one animation, such as "walk, look_around".');
  const update = mixer.update;
  let index = -1, started = 0, done = false, stopped = false;
  const start = (i: number) => {
    const before: AnimationAction | undefined = plan[index]?.action, step = plan[i];
    index = i;started = mixer.time;
    step.action.reset();step.action.clampWhenFinished = true;
    step.action.setLoop(LoopRepeat, step.loops ? Infinity : step.times);
    step.action.play();
    if (before && before !== step.action) before.crossFadeTo(step.action, fade, false);
  };
  mixer.stopAllAction();start(0);
  // Each mixer.update() moves time on; when a step's time is nearly up, the next one starts blending in.
  mixer.update = (delta: number) => {
    update.call(mixer, delta);
    if (!stopped && !done && mixer.time - started >= plan[index].length - fade) {
      if (index + 1 < plan.length) start(index + 1);
      else if (repeat) start(0);
      else done = true;
    }
    return mixer;
  };
  return { stop() { stopped = true;mixer.update = update; } };
}

/** What a content pack holds, from readPack. */
export interface PackSummary {
  id: string; name: string; author?: string; license?: string; homepage?: string; description?: string;
  /** Its animations: pass the IDs (or the pack's ID for all of them) to the animations option, with the pack in packs. */
  animations: { id: string; name: string; category: string; duration: number; loop: boolean }[];
}

/** Reads and checks a content pack (an .ara-pack.json address, relative to the page, or the file's text). */
export async function readPack(source: string): Promise<PackSummary> {
  let text = source;
  if (!source.trimStart().startsWith('{')) {
    const url = packUrl(source, globalThis.location?.href), response = await fetch(url);
    if (!response.ok) throw Error(`Couldn't load the pack at ${url} (${response.status}).`);
    text = await response.text();
  }
  const pack = parsePack(text);
  return {
    id: pack.id, name: pack.name, ...(pack.author ? { author: pack.author } : {}), ...(pack.license ? { license: pack.license } : {}),
    ...(pack.homepage ? { homepage: pack.homepage } : {}), ...(pack.description ? { description: pack.description } : {}),
    animations: (pack.animations ?? []).map((a) => ({ id: `${pack.id}/${a.id}`, name: a.name, category: a.category, duration: a.motion.duration, loop: a.motion.loop })),
  };
}

/** Builds a character and returns its GLB file, without needing three.js. */
export async function createCharacterGLB(input: CharacterInput, options?: CharacterOptions): Promise<Uint8Array> {
  return (await run(input, options)).files[0].data;
}

/**
 * Builds a character as three.js objects. `input` is a preset name ("The Soldier"), an "ara-character" object
 * ({ preset, params }), character settings such as a params.json from an export, or a rigged model from another
 * tool ({ model: 'hero.glb' }), which keeps its own look and takes Ara's animations and props.
 */
export async function createCharacter(input: CharacterInput, options?: CharacterOptions): Promise<AraCharacter> {
  const generated = await run(input, options), loader = new GLTFLoader();
  const load = async (data: Uint8Array) => {
    const gltf = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer, '');
    ownVertices(gltf.scene);
    return { scene: gltf.scene, animations: gltf.animations };
  };
  const [main, ...rest] = generated.files, character = await load(main.data);
  const props = await Promise.all(rest.map(async (f) => ({ name: f.name.replace(/\.glb$/, ''), ...(await load(f.data)) })));
  clipFaces(character.animations, generated.faces, generated.clipNames);
  const byName = new Map(character.animations.map((a) => [a.name, a])), face = faceControls(character.scene, generated.params.expression);
  const look = lookControls(character.scene);
  let speech: ReturnType<typeof lipSync> | undefined;
  const hero: AraCharacter = {
    ...character, props, params: generated.params, colors: generated.colors, height: generated.height, notes: generated.notes, glb: main.data,
    clip: (id) => byName.get(generated.clipNames[id] ?? id),
    setExpression: face.setExpression, setMouth: face.setMouth, setFace: face.setFace,
    blinking: true,
    update(delta) { face.update(delta, hero.blinking);look.update(delta);speech?.update(delta); },
    playSequence: (mixer, steps, options) => sequence(hero.clip, mixer, steps, options),
    locomotion: (mixer, options) => locomotion(hero.clip, mixer, generated.height, options),
    lookAt: look.lookAt,
    lipSync(source) {
      speech?.stop();
      const next = lipSync(source, face.setMouth);speech = next;
      return { stop() { next.stop();if (speech === next) speech = undefined; } };
    },
    dispose() {
      for (const root of [character.scene, ...props.map((p) => p.scene)]) root.traverse((object) => {
        const mesh = object as { geometry?: { dispose(): void }; material?: unknown };
        mesh.geometry?.dispose();
        for (const material of [mesh.material].flat() as ({ dispose(): void; [key: string]: unknown } | undefined)[]) {
          if (!material) continue;
          for (const value of Object.values(material)) (value as { isTexture?: boolean; dispose?: () => void })?.isTexture && (value as { dispose(): void }).dispose();
          material.dispose();
        }
      });
    },
  };
  return hero;
}
