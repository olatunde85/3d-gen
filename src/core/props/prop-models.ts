/**
 * Prop files: props modelled outside Ara (in Blender, by script or by hand), one GLB each with its details in the
 * extras (`ara_prop`). A prop names the Ara vehicle it stands in for (its base), so it keeps that vehicle's riders,
 * animations and boarding, and it tags its parts: its seats, wheels, steering wheel and exhausts as nodes, its
 * lamps and paint as materials (`ara_role`). Apps load prop files (src/three/props/prop-loader.ts) and register them
 * here; a vehicle style that names a registered prop (VehicleStyle.model) is built from it. This file holds what the
 * rest of Ara needs to know about a prop, without its 3D model. No DOM.
 */
import { imageBytes, modelCost, readGlb, type ModelCost } from '../glb';

export const PROP_BASES = ['car', 'sports_car', 'suv', 'pickup'] as const;
export type PropBase = typeof PROP_BASES[number];
/** `<author>/<prop>`, in lower case. */
export const PROP_ID = /^[a-z0-9][a-z0-9-]{0,39}\/[a-z0-9][a-z0-9-]{0,59}$/;
/** The largest prop file Ara takes, and the most a prop may ask of the graphics card. */
export const MAX_PROP_FILE = 32 * 1024 * 1024;
export const PROP_LIMITS = { triangles: 150_000, meshes: 200, megapixels: 64 };

export interface PropManifest {
  kind: 'ara-prop'; version: 1;
  id: string; name: string; author: string; license: string; release: string;
  /** What it is (vehicles, for now) and the Ara vehicle it stands in for. */
  type: 'vehicle'; base: PropBase;
  /** A still of the prop: an index into the GLB's images. */
  preview?: number;
}

/** A point in a prop's own frame, in metres. */
export interface PropPoint { x: number; y: number; z: number }

/** What Ara knows about a loaded prop: its details, its cost, its seats and its paint. The 3D model rides along with it
 * (see PropModel in src/three/props/prop-loader.ts). */
export interface PropInfo {
  manifest: PropManifest; cost: ModelCost;
  /** The seated hips of the driver and passenger, in the model's frame. */
  seats: { driver: PropPoint; passenger?: PropPoint };
  /** The paint colour the prop is designed in, as #rrggbb (its material tagged paint), if it has one. */
  paint?: string;
}

export const fail = (why: string): never => { throw Error(`That prop file can't be used: ${why}.`); };
const text = (v: unknown, max: number) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;

function manifestOf(extras: Record<string, unknown> | undefined, images: number): PropManifest {
  const m = extras?.ara_prop as Partial<PropManifest> | undefined;
  if (!m || m.kind !== 'ara-prop') return fail('it has no prop details (is it a plain GLB?)');
  if (m.version !== 1) return fail('it was made for a newer Ara');
  if (typeof m.id !== 'string' || !PROP_ID.test(m.id)) return fail('its ID isn\'t author/prop in lower case');
  if (!text(m.name, 60) || !text(m.author, 60) || !text(m.license, 100)) return fail('it needs a name, an author and a licence');
  if (typeof m.release !== 'string' || !/^\d{1,4}(\.\d{1,4}){0,2}$/.test(m.release)) return fail('its release isn\'t a number such as 1.0');
  if (m.type !== 'vehicle' || !PROP_BASES.includes(m.base!)) return fail(`it isn't a vehicle standing in for one of Ara's cars (${PROP_BASES.join(', ')})`);
  if (m.preview !== undefined && !(Number.isInteger(m.preview) && m.preview >= 0 && m.preview < images)) return fail('its preview is missing');
  return m as PropManifest;
}

/** Reads a prop file's details, cost and preview, checking them, without building the model. */
export function readPropFile(bytes: ArrayBuffer): { manifest: PropManifest; cost: ModelCost; preview?: { bytes: Uint8Array<ArrayBuffer>; type: string } } {
  if (bytes.byteLength > MAX_PROP_FILE) fail(`it's over ${MAX_PROP_FILE / 1024 / 1024} MB`);
  const glb = readGlb(bytes);
  if (!glb) return fail('it isn\'t a GLB');
  const manifest = manifestOf(glb.json.extras, glb.json.images?.length ?? 0), cost = modelCost(glb);
  const say = { triangles: 'triangles', meshes: 'separate meshes', megapixels: 'megapixels of textures' } as const;
  const over = (['triangles', 'meshes', 'megapixels'] as const).filter((k) => cost[k] > PROP_LIMITS[k]);
  if (over.length) fail(`it's too heavy to play smoothly, with ${over.map((k) => `${cost[k].toLocaleString('en')} ${say[k]} (up to ${PROP_LIMITS[k].toLocaleString('en')})`).join(' and ')}`);
  const preview = manifest.preview === undefined ? undefined : imageBytes(glb, manifest.preview);
  return { manifest, cost, ...(preview ? { preview } : {}) };
}

// The props loaded in this page or process.
const models = new Map<string, PropInfo>(), listeners = new Set<() => void>();
export const propModel = (id: string | undefined) => (id ? models.get(id) : undefined);
export const propModels = () => [...models.values()];
/** Props standing in for this vehicle. */
export const propModelsFor = (base: string) => propModels().filter((m) => m.manifest.base === base);
export function registerPropModel(model: PropInfo) { models.set(model.manifest.id, model);for (const fn of listeners) fn(); }
export function unregisterPropModel(id: string) { if (models.delete(id)) for (const fn of listeners) fn(); }
/** Calls `fn` when props are added or removed; returns a function that stops. */
export function onPropModelsChange(fn: () => void) { listeners.add(fn);return () => listeners.delete(fn); }

/**
 * How high a rider sits in this prop compared with Ara's car of the same base: Ara's car riders sit with their
 * hips 0.563 rig heights (scale) above the floor before lift.
 */
export const SEATED_HIP = 0.563;
