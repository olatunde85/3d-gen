/**
 * Content packs: files that add to what Ara offers without changing Ara itself. A pack is data only (no code), so
 * any pack is safe to open; its contents are checked here before Ara uses them.
 *
 *   { "kind": "ara-pack", "version": 1, "id": "salsa", "name": "Salsa", "author": "…", "license": "CC-BY-4.0",
 *     "animations": [{ "id": "basic", "name": "Salsa basic", "category": "Emotes", "motion": { …MocapData… } }],
 *     "garments": [{ "id": "tee", "name": "Tee", "tags": ["Male", "Female"], "slot": "top", "mesh": "…", "texture": "…" }] }
 *
 * Everything a pack adds is named "<pack>/<item>" (salsa/basic), so packs never clash with Ara's own items or with
 * each other, and films and games that use them can say which packs they need.
 */
import type { ClipCategory } from '../anim/clips/types';
import type { ProxyMeta } from '../assets';
import { FACE_SHAPE_NAMES } from '../face';
import { decodePack, type Pack as AssetPack } from '../pack';
import { MOCAP_BONES, REQUIRED_MOCAP_BONES } from '../anim/mocap-bones';
import type { MocapData } from '../anim/mocap';

export const PACK_KIND = 'ara-pack';
export const PACK_VERSION = 1;
/** The file name ending packs use. */
export const PACK_EXTENSION = '.ara-pack.json';
/** Largest pack file, in characters. */
export const MAX_PACK_SIZE = 32_000_000;
export const MAX_PACK_ANIMATIONS = 400;
/** Longest animation, in seconds. */
export const MAX_ANIMATION_SECONDS = 120;
export const MAX_PACK_GARMENTS = 40;
export const MAX_PACK_HEADS = 8;
/** Per body variant, including hair and accessories. */
export const MAX_HEAD_PARTS = 16;
export const MAX_HEAD_SHAPES = 32;
export const MAX_HEAD_TRIANGLES = 20_000;
export const MAX_HEAD_TEXTURE_SIDE = 2048;
/** Hair cuts, and face styles, a head style may offer. */
export const MAX_HEAD_CHOICES = 8;
export const HEAD_BODIES = ['female', 'male'] as const;
/** The painted areas of a head the user can recolour: its hair, its skin and the iris of its eyes. */
export const HEAD_AREAS = ['hair', 'skin', 'eyes'] as const;
export type HeadAreaId = (typeof HEAD_AREAS)[number];
/** Painted areas a head may mark: those the user recolours, and its brows, which follow the hair colour a shade darker. */
export const HEAD_PAINT_AREAS = [...HEAD_AREAS, 'brows'] as const;
export type HeadPaintAreaId = (typeof HEAD_PAINT_AREAS)[number];
/** Rectangles or ovals per area. */
export const MAX_HEAD_REGIONS = 16;
export const HEAD_COLOR = /^#[a-fA-F0-9]{6}$/;
/** Largest garment mesh and texture, in bytes. */
export const MAX_GARMENT_BYTES = 12_000_000;
/** Most points in a garment. */
export const MAX_GARMENT_POINTS = 120_000;
/** Points in Ara's base mesh, which garments are fitted to. */
export const BASE_POINTS = 19158;
/** Tags a garment can have: who it's cut for, and the kinds of outfit it is listed with. */
export const GARMENT_TAGS = ['Male', 'Female', 'Casual', 'Elegant', 'Sport', 'Work', 'Uniform', 'Historical', 'Dress', 'Swimwear', 'Sleepwear'] as const;
/**
 * Where a garment is worn. `outfit` (the default) dresses the whole character; `top`, `bottom`, `outer` (over the top
 * and bottom) and `dress` (in place of both) are worn as Ara's sewn pieces are, with any other top or bottom; `feet`
 * is a pair of shoes. The rest are accessories, rigid on the body: `hat` (on the head; hair under it is trimmed),
 * `glasses` (at the eyes), `bag` (held in the left hand, or worn on the body), `belt` (round the waist, over the
 * bottom's waistband), `neck` (a tie, made over a buttoned shirt's collar and worn with a sewn top, moving with it),
 * `pocket` (a pocket square, made in a tailored jacket's chest pocket and worn with the jacket, moving with it),
 * `wrist` (a watch or bracelet on the left wrist), `ears` (earrings, both ears in one piece) and `necklace` (a chain,
 * a pendant or a collar round the neck, on the skin or over a top).
 */
export const GARMENT_SLOTS = ['outfit', 'top', 'bottom', 'outer', 'dress', 'feet', 'hat', 'glasses', 'bag', 'belt', 'neck', 'pocket', 'wrist', 'ears', 'necklace'] as const;
export type GarmentSlot = (typeof GARMENT_SLOTS)[number];
/** How high a pack shoe's heel can be (metres): from a low block to a tall stiletto. */
export const HEEL_RANGE = [0.01, 0.15] as const;
/** How rough a garment's surface can be: 0.05 (glossy patent) to 1 (dull felt). */
export const ROUGHNESS_RANGE = [0.05, 1] as const;
/** How far a garment's reflections take its own colour: 0 (cloth) to 1 (metal). */
export const METALNESS_RANGE = [0, 1] as const;
/** How a bag is carried: in the left hand (made on its own, its handle at the origin) or worn on the body as made. */
export const BAG_HOLDS = ['hand', 'body'] as const;
/** A pack's ID: 2 to 40 lower-case letters, digits and hyphens, starting with a letter or digit. */
export const PACK_ID = /^[a-z0-9][a-z0-9-]{1,39}$/;
/** An item's ID inside its pack: 1 to 48 lower-case letters, digits and underscores. */
export const ITEM_ID = /^[a-z0-9][a-z0-9_]{0,47}$/;
/** A full item ID: "<pack>/<item>". */
export const PACK_ITEM_ID = /^([a-z0-9][a-z0-9-]{1,39})\/([a-z0-9][a-z0-9_]{0,47})$/;

/**
 * The groups a pack's animations can join. The others (aerial, climbing, swimming, vehicles, shooter) start
 * behaviour that only Ara's own clips are made for, such as props, water and seats.
 */
export const PACK_CATEGORIES = ['Idle & stance', 'Locomotion', 'Turns', 'Actions', 'Emotes', 'Reactions', 'Sitting & lying', 'Interaction', 'Everyday', 'Combat', 'Sports', 'Fitness'] as const satisfies readonly ClipCategory[];

export interface PackAnimation {
  /** ID inside the pack (the full ID is "<pack>/<id>"). */
  id: string;
  name: string;
  category: (typeof PACK_CATEGORIES)[number];
  /** The motion, retargeted and compressed (as `ara3d pack` writes it). */
  motion: MocapData;
}

export interface PackGarment {
  /** ID inside the pack (the full ID, the outfit's, is "<pack>/<id>"). */
  id: string;
  name: string;
  tags?: (typeof GARMENT_TAGS)[number][];
  /** Where it is worn (default `outfit`). */
  slot?: GarmentSlot;
  /** A bottom that is a skirt: it hangs free of the shoes and, past the knees, moves as one round both legs. */
  skirt?: boolean;
  /** A bag's carry (default `hand`). */
  hold?: (typeof BAG_HOLDS)[number];
  /**
   * Shoes with a heel: how high the underside of the heel stands above the toes' (metres, HEEL_RANGE). The wearer's
   * feet are arched to stand on it, and the shoe is made on a body whose feet are (`ara3d pack body --heel`).
   */
  heel?: number;
  /** How rough its surface is, ROUGHNESS_RANGE (default 0.9, matte cloth): silk about 0.7, polished leather lower. */
  roughness?: number;
  /** How far its reflections take its own colour, METALNESS_RANGE (default 0): silk about 0.6, so its sheen is its colour, not grey. */
  metalness?: number;
  /**
   * Glasses whose lenses let light through: the texture is a PNG with an alpha channel, the frame's pixels solid and
   * each lens as clear as its alpha. The glasses are drawn see-through, and the frame still hides what is behind it.
   */
  clear?: boolean;
  /**
   * The garment fitted to Ara's base mesh (as `ara3d pack build` writes it): an Ara proxy, base64. A bag carried in
   * the hand isn't fitted: its proxy holds the bag as made (`rest`, metres, its handle at the origin).
   */
  mesh: string;
  /** Its colour texture: JPEG or PNG, base64. */
  texture: string;
  /** Its normal map (folds and weave): JPEG or PNG, base64. */
  normal?: string;
}

/** A triangle mesh in normalized head coordinates. UVs sample the variant's shared atlas. */
export interface HeadPart {
  name: string;
  color: string;
  positions: number[];
  indices: number[];
  uvs?: number[];
  /** Ara facial morphs as flat [vertex, dx, dy, dz, ...] lists. */
  morphs?: Record<string, number[]>;
}

/** A user adjustment on a body variant, separate from animated expressions. */
export interface HeadShape {
  id: string;
  name: string;
  min: number;
  max: number;
  default: number;
  /** One sparse [vertex, dx, dy, dz, ...] list per part, empty for unaffected parts. */
  deltas: number[][];
}

/** Part of the painted texture that takes a colour the user picks. It is painted in `color`: other colours in it keep
 * their lightness and tint relative to that colour, so shading, highlights and small accents stay. */
export interface HeadArea {
  color: string;
  /** Rectangles [left, top, right, bottom] as fractions of the texture's width and height from its top-left corner. */
  regions?: number[][];
  /** Ovals filling such rectangles. */
  ovals?: number[][];
}

export interface HeadVariant {
  /** The face, and anything worn with every hair cut. */
  parts: HeadPart[];
  texture?: string;
  unlit?: boolean;
  skinColor?: string;
  shapes?: HeadShape[];
  /** Areas of the texture that take the character's hair colour, skin tone and eye colour; the brows follow the hair. */
  areas?: Partial<Record<HeadPaintAreaId, HeadArea>>;
  /** The hair cut and face style this body starts with (the first it has when left out). */
  defaults?: { hair?: string; face?: string };
}

/** One body's hair cut: parts added to the variant's own, sharing its texture. */
export interface HeadHairVariant {
  parts: HeadPart[];
}

/** One body's face style, as moves from the variant's parts, so its shape sliders and expression targets still apply. */
export interface HeadFaceVariant {
  /** One sparse [vertex, dx, dy, dz, ...] list per variant part, empty for unmoved parts. Left out: the variant as made. */
  moves?: number[][];
  /** Per variant part, how this face changes expression targets: sparse offsets added to that part's own. */
  morphs?: Record<string, number[]>[];
}

/** A choice within a head style, for each body it suits. */
export interface HeadChoice<V> {
  id: string;
  name: string;
  variants: Partial<Record<(typeof HEAD_BODIES)[number], V>>;
}

/** A hair cut. Head coordinates follow each body's skull, so one set of `parts` can fit every body the head has;
 * a body's own variant takes its place. */
export interface HeadHair extends Omit<HeadChoice<HeadHairVariant>, 'variants'> {
  parts?: HeadPart[];
  variants?: HeadChoice<HeadHairVariant>['variants'];
}

export interface PackHead {
  id: string;
  name: string;
  variants: Partial<Record<(typeof HEAD_BODIES)[number], HeadVariant>>;
  /** Hair cuts: each adds its own parts to the face. */
  hair?: HeadHair[];
  /** Face styles: each moves the face's points. */
  faces?: HeadChoice<HeadFaceVariant>[];
}

export interface Pack {
  kind: typeof PACK_KIND;
  version: typeof PACK_VERSION;
  id: string;
  name: string;
  author?: string;
  /** An SPDX licence ID or a short licence name, such as CC-BY-4.0. */
  license?: string;
  /** A web page about the pack. */
  homepage?: string;
  description?: string;
  animations?: PackAnimation[];
  garments?: PackGarment[];
  heads?: PackHead[];
}

/** The pack garments a character wears (its outfit, pieces, shoes, hat and accessories that name one). */
export function packGarmentsWorn(p: { outfit: string; top: string; jacket: string; bottom: string; shoes: string; hat: string; accessories: readonly string[] }): string[] {
  return [p.outfit, p.top, p.jacket, p.bottom, p.shoes, p.hat, ...p.accessories].filter((id) => PACK_ITEM_ID.test(id));
}

/** Pack items needed to rebuild a character in another worker or scene. */
export function packCharacterItems(p: Parameters<typeof packGarmentsWorn>[0] & { headStyle?: string }): string[] {
  const items = packGarmentsWorn(p);
  if (p.headStyle && PACK_ITEM_ID.test(p.headStyle)) items.push(p.headStyle);
  return items;
}

/** The pack and item of a full item ID ("salsa/basic"), or undefined for Ara's own items. */
export function splitItemId(id: string): { pack: string; item: string } | undefined {
  const m = PACK_ITEM_ID.exec(id);
  return m ? { pack: m[1], item: m[2] } : undefined;
}

/** A web address a pack can be loaded from: https, or http on this computer while developing. */
export function packUrl(value: string, base?: string): string {
  let url: URL;
  try { url = new URL(value.trim(), base); } catch { throw Error(`"${value}" isn't a web address.`); }
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) throw Error('Pack addresses start with https://.');
  return url.href;
}

class PackError extends Error {}
const fail = (message: string): never => { throw new PackError(message); };
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown, name: string, max: number, required = false): string | undefined => {
  if (v === undefined && !required) return undefined;
  if (typeof v !== 'string' || !v.trim() || v.length > max) fail(`${name} must be text of 1 to ${max} characters.`);
  return (v as string).trim();
};
const finite = (v: unknown, name: string, min = -Infinity, max = Infinity): number => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) fail(`${name} must be a number${Number.isFinite(min) ? ` from ${min} to ${max}` : ''}.`);
  return v as number;
};
const numbers = (v: unknown, length: number, name: string, limit = 10): number[] => {
  if (!Array.isArray(v) || v.length !== length) fail(`${name} must be a list of ${length} numbers.`);
  return (v as unknown[]).map((x) => finite(x, name, -limit, limit));
};
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;
/** Bytes a base64 string decodes to, after checking it is base64. */
function base64Bytes(v: unknown, name: string): number {
  if (typeof v !== 'string' || v.length % 4 || !BASE64.test(v)) fail(`${name} must be base64 data.`);
  const s = v as string;
  return (s.length / 4) * 3 - (s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0);
}
const ALLOWED_BONES = new Set(MOCAP_BONES);

/** Checks one animation's motion data, returning a clean copy (unknown fields dropped). */
function parseMotion(v: unknown, where: string): MocapData {
  if (!isRecord(v)) return fail(`${where}: motion is missing.`);
  const duration = finite(v.duration, `${where}: motion duration`, 1 / 120, MAX_ANIMATION_SECONDS);
  if (typeof v.loop !== 'boolean') fail(`${where}: motion loop must be true or false.`);
  const frames = finite(v.frames, `${where}: motion frames`, 2, Math.ceil(MAX_ANIMATION_SECONDS * 60) + 1);
  if (!Number.isInteger(frames)) fail(`${where}: motion frames must be a whole number.`);
  if (!Array.isArray(v.bones) || !v.bones.length) fail(`${where}: motion bones must list the bones it moves.`);
  const bones = v.bones as unknown[];
  for (const b of bones) if (typeof b !== 'string' || !ALLOWED_BONES.has(b)) fail(`${where}: "${String(b)}" isn't a bone Ara animates. Use Ara's (Mixamo's) bone names: ${MOCAP_BONES.join(', ')}.`);
  if (new Set(bones).size !== bones.length) fail(`${where}: motion bones lists a bone twice.`);
  const missing = REQUIRED_MOCAP_BONES.filter((b) => !bones.includes(b));
  if (missing.length) fail(`${where}: the motion doesn't move ${missing.join(', ')}.`);
  if (base64Bytes(v.rot, `${where}: motion rot`) !== frames * bones.length * 8) fail(`${where}: motion rot holds the wrong amount of data for ${frames} frames of ${bones.length} bones.`);
  if (base64Bytes(v.hips, `${where}: motion hips`) !== frames * 6) fail(`${where}: motion hips holds the wrong amount of data for ${frames} frames.`);
  const table = (raw: unknown, size: 3 | 4, name: string) => {
    if (!isRecord(raw)) return fail(`${where}: motion ${name} is missing.`);
    const out: Record<string, number[]> = {};
    for (const [bone, value] of Object.entries(raw)) {
      if (!ALLOWED_BONES.has(bone)) fail(`${where}: motion ${name} names "${bone}", which isn't a bone Ara animates.`);
      out[bone] = numbers(value, size, `${where}: motion ${name}.${bone}`, 1.0001);
    }
    return out;
  };
  const motion: MocapData = {
    duration, loop: v.loop as boolean, frames, bones: bones as string[], rot: v.rot as string, hips: v.hips as string,
    dir: table(v.dir, 3, 'dir') as MocapData['dir'], bias: table(v.bias, 4, 'bias') as MocapData['bias'],
  };
  if (v.travel !== undefined) motion.travel = numbers(v.travel, 3, `${where}: motion travel`, 20) as MocapData['travel'];
  if (v.hands !== undefined) { if (v.hands !== 'fist') fail(`${where}: motion hands is "fist" or left out.`);motion.hands = 'fist'; }
  if (v.ground !== undefined) { if (typeof v.ground !== 'boolean') fail(`${where}: motion ground must be true or false.`);if (v.ground) motion.ground = true; }
  if (v.anchor !== undefined) {
    const a = v.anchor;
    if (!isRecord(a)) return fail(`${where}: motion anchor must be an object.`);
    motion.anchor = { rot: numbers(a.rot, bones.length * 4, `${where}: motion anchor rot`, 1.0001), hips: numbers(a.hips, 3, `${where}: motion anchor hips`) as [number, number, number], key: text(a.key, `${where}: motion anchor key`, 80, true)! };
  }
  return motion;
}

/** Bytes of base64 text. */
export function fromBase64(s: string): Uint8Array {
  const bin = atob(s), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
/** Base64 text of bytes. */
export function toBase64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Checks an image: base64 JPEG or PNG, not too large. */
function imageText(v: unknown, name: string): string {
  if (base64Bytes(v, name) > MAX_GARMENT_BYTES) fail(`${name} is larger than ${MAX_GARMENT_BYTES / 1e6} MB.`);
  const head = fromBase64((v as string).slice(0, 12));
  const jpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff, png = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  if (!jpeg && !png) fail(`${name} must be a JPEG or PNG image.`);
  return v as string;
}

/** A garment mesh, read and checked: every point follows a base-mesh triangle and every face uses its own points. */
export function readGarmentMesh(mesh: string, where = 'The garment'): AssetPack<ProxyMeta> {
  let px: AssetPack<ProxyMeta>;
  try { px = decodePack<ProxyMeta>(fromBase64(mesh)); } catch { return fail(`${where}: mesh isn't an Ara garment mesh. Build the pack with ara3d pack build.`); }
  const a = px.arrays as Record<string, ArrayLike<number> | undefined>, m = px.meta;
  const n = m?.vertexCount;
  if (!Number.isInteger(n) || n < 3 || n > MAX_GARMENT_POINTS) fail(`${where}: a garment has 3 to ${MAX_GARMENT_POINTS} points.`);
  const held = m.kind === 'carry';
  const kinds: [string, ArrayLike<number> | undefined, number][] = held ? [['rest', a.rest, n * 3]] : [['refs', a.refs, n * 3], ['weights', a.weights, n * 3], ['offsets', a.offsets, n * 3]];
  for (const [k, arr, len] of kinds) if (!arr || arr.length !== len) fail(`${where}: mesh ${k} doesn't match its ${n} points.`);
  for (let i = 0; i < n * 3; i++) {
    if (held) { if (!Number.isFinite(a.rest![i]) || Math.abs(a.rest![i]) > 1) fail(`${where}: a bag's points must lie within a metre of its handle.`); continue; }
    if (a.refs![i] >= BASE_POINTS) fail(`${where}: mesh follows a point Ara's body doesn't have.`);
    if (!Number.isFinite(a.weights![i]) || Math.abs(a.weights![i]) > 2) fail(`${where}: mesh weights must be numbers near 0 to 1.`);
    if (!Number.isFinite(a.offsets![i]) || Math.abs(a.offsets![i]) > 10) fail(`${where}: mesh points must lie within a metre of the body.`);
  }
  const sizes = a.faceSizes, verts = a.faceVerts, fuv = a.faceUVs, uvs = a.uvs;
  if (!sizes?.length || !verts || !fuv || !uvs) fail(`${where}: mesh has no faces.`);
  let corners = 0;
  for (let f = 0; f < sizes!.length; f++) { if (sizes![f] < 3 || sizes![f] > 4) fail(`${where}: mesh faces have 3 or 4 points.`);corners += sizes![f]; }
  if (verts!.length !== corners || fuv!.length !== corners) fail(`${where}: mesh faces don't match their corners.`);
  for (let i = 0; i < corners; i++) if (verts![i] >= n || fuv![i] * 2 >= uvs!.length) fail(`${where}: a mesh face uses a point it doesn't have.`);
  for (let i = 0; i < uvs!.length; i++) if (!Number.isFinite(uvs![i])) fail(`${where}: mesh uvs must be numbers.`);
  for (const v of Array.from(a.deleteVerts ?? [])) if (v >= BASE_POINTS) fail(`${where}: mesh hides a point Ara's body doesn't have.`);
  if (held) return px;
  // A cloth garment may carry its points as sewn (decimetres, on the body it was made on), which its fit is measured from.
  if (a.rest !== undefined) {
    if (a.rest.length !== n * 3) fail(`${where}: mesh rest doesn't match its ${n} points.`);
    for (let i = 0; i < n * 3; i++) if (!Number.isFinite(a.rest[i]) || Math.abs(a.rest[i]) > 30) fail(`${where}: mesh rest points must lie on a body.`);
  }
  if (!Array.isArray(m.scale) || m.scale.length !== 3) fail(`${where}: mesh has no scale references.`);
  for (const r of m.scale) if (r !== null && (!Array.isArray(r) || r.length !== 3 || r[0] >= BASE_POINTS || r[1] >= BASE_POINTS || !(r[2] > 0))) fail(`${where}: mesh scale references are wrong.`);
  const u = (m as { uniform?: unknown }).uniform;
  if (u !== undefined && (!Array.isArray(u) || u.length !== 3 || !(u[0] < BASE_POINTS) || !(u[1] < BASE_POINTS) || !(u[2] > 0))) fail(`${where}: mesh uniform scale reference is wrong.`);
  return px;
}
function garmentMeshText(v: unknown, where: string): string {
  if (base64Bytes(v, `${where} mesh`) > MAX_GARMENT_BYTES) fail(`${where}: mesh is larger than ${MAX_GARMENT_BYTES / 1e6} MB.`);
  readGarmentMesh(v as string, where);
  return v as string;
}

function headColor(v: unknown, where: string): string {
  if (typeof v !== 'string' || !HEAD_COLOR.test(v)) return fail(`${where} must be a colour like #ffa873.`);
  return v;
}

/** Limit both the encoded file and the decoded surface before a renderer sees the atlas. */
function headTexture(v: unknown, where: string): string {
  const png = imageText(v, where);
  const bytes = fromBase64(png);
  if (bytes.length < 58 || ![137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82].every((b, i) => b === bytes[i])) {
    return fail(`${where} must be a PNG with an IHDR header.`);
  }
  const view = new DataView(bytes.buffer), width = view.getUint32(16), height = view.getUint32(20);
  if (!width || !height || Math.max(width, height) > MAX_HEAD_TEXTURE_SIDE) fail(`${where} must be 1 to ${MAX_HEAD_TEXTURE_SIDE} pixels on each side.`);
  // Walk the chunk boundaries without inflating the image. The renderer decodes the pixels.
  let data = false;
  for (let at = 33; at + 12 <= bytes.length;) {
    const size = view.getUint32(at), type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    at += size + 12;
    if (type === 'IDAT' && size) data = true;
    if (type === 'IEND' && !size && data && at === bytes.length) return png;
    if (type === 'IEND' || type === 'IHDR') break;
  }
  return fail(`${where} needs complete PNG image data.`);
}

function headIndex(v: unknown, count: number, where: string): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v >= count) return fail(`${where} needs a vertex index from 0 to ${count - 1}.`);
  return v;
}

function headDeltas(v: unknown, count: number, where: string): number[] {
  if (!Array.isArray(v) || v.length % 4 || v.length > count * 4) return fail(`${where} must list [vertex, dx, dy, dz] groups, at most one per vertex.`);
  const seen = new Set<number>(), out: number[] = [];
  for (let i = 0; i < v.length; i += 4) {
    const index = headIndex(v[i], count, where);
    if (seen.has(index)) fail(`${where} moves vertex ${index} twice.`);
    seen.add(index);
    out.push(index);
    for (let j = 1; j < 4; j++) out.push(finite(v[i + j], where, -4, 4));
  }
  return out;
}

function headShapes(v: unknown, parts: HeadPart[], where: string): HeadShape[] {
  if (!Array.isArray(v) || v.length > MAX_HEAD_SHAPES) return fail(`${where} shapes must be a list of up to ${MAX_HEAD_SHAPES} controls.`);
  const seen = new Set<string>();
  return Array.from(v, (shape: unknown, i) => {
    const at = `${where} shape ${i + 1}`;
    if (!isRecord(shape)) return fail(`${at} must be an object.`);
    const id = text(shape.id, `${at} id`, 48, true)!;
    if (!ITEM_ID.test(id) || id === 'constructor') fail(`${at} has an invalid id "${id}".`);
    if (seen.has(id)) fail(`${where} has two shapes with the id "${id}".`);
    seen.add(id);
    const min = finite(shape.min, `${at} min`, -4, 4), max = finite(shape.max, `${at} max`, -4, 4);
    if (min >= max) fail(`${at} min must be less than max.`);
    const value = finite(shape.default, `${at} default`, min, max);
    if (!Array.isArray(shape.deltas) || shape.deltas.length !== parts.length) return fail(`${at} needs one delta list for each of the ${parts.length} parts.`);
    const deltas = Array.from(shape.deltas, (list, j) => headDeltas(list, parts[j].positions.length / 3, `${at} part ${j + 1}`));
    if (!deltas.some((list) => list.some((d, k) => k % 4 !== 0 && d !== 0))) fail(`${at} must move at least one vertex.`);
    return { id, name: text(shape.name, `${at} name`, 60, true)!, min, max, default: value, deltas };
  });
}

function parseHeadPart(p: unknown, at: string, texture: boolean): HeadPart {
  if (!isRecord(p) || !Array.isArray(p.positions) || p.positions.length < 9 || p.positions.length % 3) return fail(`${at} needs at least three XYZ positions.`);
  if (!Array.isArray(p.indices) || !p.indices.length || p.indices.length % 3) return fail(`${at} needs triangle indices in groups of three.`);
  const n = p.positions.length / 3;
  const part: HeadPart = {
    name: text(p.name, `${at} name`, 60, true)!, color: headColor(p.color, `${at} color`),
    positions: Array.from(p.positions, (x) => finite(x, `${at} positions`, -4, 4)),
    indices: Array.from(p.indices, (i) => headIndex(i, n, at)),
  };
  if (p.uvs !== undefined) {
    if (!texture || !Array.isArray(p.uvs) || p.uvs.length !== n * 2) return fail(`${at} needs a texture and one UV pair per vertex.`);
    part.uvs = Array.from(p.uvs, (x) => finite(x, `${at} uvs`, 0, 1));
  }
  if (p.morphs !== undefined) part.morphs = headMorphs(p.morphs, n, at);
  return part;
}

function headMorphs(v: unknown, count: number, at: string): Record<string, number[]> {
  if (!isRecord(v)) return fail(`${at} morphs must be an object.`);
  const morphs: Record<string, number[]> = {};
  for (const [key, deltas] of Object.entries(v)) {
    if (!FACE_SHAPE_NAMES.includes(key)) fail(`${at} has an unknown facial morph "${key}".`);
    morphs[key] = headDeltas(deltas, count, `${at} ${key}`);
  }
  return morphs;
}

/** Parts a body draws at once: its face and one hair cut share the triangle, vertex and part limits. */
function headParts(parts: unknown, where: string, texture: boolean, base?: HeadPart[]): HeadPart[] {
  if (!Array.isArray(parts) || !parts.length || parts.length + (base?.length ?? 0) > MAX_HEAD_PARTS) {
    return fail(base ? `${where} needs 1 to ${MAX_HEAD_PARTS - base.length} parts, as the face has ${base.length}.` : `${where} needs 1 to ${MAX_HEAD_PARTS} parts.`);
  }
  const count = (list: HeadPart[]) => list.reduce(([v, t], p) => [v + p.positions.length / 3, t + p.indices.length / 3], [0, 0]);
  let [vertices, triangles] = count(base ?? []);
  const out: HeadPart[] = [];
  for (const p of parts) {
    const part = parseHeadPart(p, `${where} part ${out.length + 1}`, texture);
    vertices += part.positions.length / 3;
    triangles += part.indices.length / 3;
    if (triangles > MAX_HEAD_TRIANGLES || vertices > MAX_HEAD_TRIANGLES * 3) {
      fail(base ? `${where} and the face have more than ${MAX_HEAD_TRIANGLES} triangles or ${MAX_HEAD_TRIANGLES * 3} vertices together: the face and each hair cut share that budget.`
        : `${where} exceeds ${MAX_HEAD_TRIANGLES} triangles or ${MAX_HEAD_TRIANGLES * 3} vertices across its parts.`);
    }
    out.push(part);
  }
  return out;
}

function headAreas(v: unknown, where: string, texture?: string): HeadVariant['areas'] {
  if (!isRecord(v)) return fail(`${where} areas must be an object.`);
  if (!texture) return fail(`${where} areas need a texture.`);
  // Recolouring reads the pixels, so keep to the plain PNGs every decoder writes.
  const header = fromBase64(texture.slice(0, 44));
  if (header[24] !== 8 || (header[25] !== 2 && header[25] !== 6) || header[28] !== 0) fail(`${where} areas need an 8-bit RGB or RGBA texture without interlacing.`);
  const areas: NonNullable<HeadVariant['areas']> = {};
  for (const [key, area] of Object.entries(v)) {
    const at = `${where} area "${key}"`;
    if (!(HEAD_PAINT_AREAS as readonly string[]).includes(key)) fail(`${where} has an unknown area "${key}": use ${HEAD_PAINT_AREAS.join(', ')}.`);
    if (!isRecord(area)) return fail(`${at} must be an object.`);
    const out: HeadArea = { color: headColor(area.color, `${at} color`) };
    let count = 0;
    for (const kind of ['regions', 'ovals'] as const) {
      if (area[kind] === undefined) continue;
      const list = area[kind];
      if (!Array.isArray(list) || !list.length) return fail(`${at} ${kind} must be a list of [left, top, right, bottom] rectangles.`);
      out[kind] = list.map((r) => {
        const [l, t, right, b] = numbers(r, 4, `${at} ${kind}`, 1);
        if (l < 0 || t < 0 || right > 1 || b > 1 || l >= right || t >= b) fail(`${at} ${kind} need 0 ≤ left < right ≤ 1 and 0 ≤ top < bottom ≤ 1.`);
        return [l, t, right, b];
      });
      count += list.length;
    }
    if (!count || count > MAX_HEAD_REGIONS) fail(`${at} needs 1 to ${MAX_HEAD_REGIONS} regions or ovals.`);
    areas[key as HeadPaintAreaId] = out;
  }
  return areas;
}

function parseHeadVariant(v: unknown, where: string): HeadVariant {
  if (!isRecord(v)) return fail(`${where} needs 1 to ${MAX_HEAD_PARTS} parts.`);
  const variant: HeadVariant = { parts: [] };
  if (v.texture !== undefined) variant.texture = headTexture(v.texture, `${where} texture`);
  if (v.skinColor !== undefined) variant.skinColor = headColor(v.skinColor, `${where} skinColor`);
  if (v.unlit !== undefined) {
    if (typeof v.unlit !== 'boolean') return fail(`${where} unlit must be true or false.`);
    variant.unlit = v.unlit;
  }
  variant.parts = headParts(v.parts, where, !!variant.texture);
  if (v.shapes !== undefined) variant.shapes = headShapes(v.shapes, variant.parts, where);
  if (v.areas !== undefined) variant.areas = headAreas(v.areas, where, variant.texture);
  return variant;
}

/** Sparse lists, one per face part. */
function perPart<T>(v: unknown, parts: HeadPart[], at: string, read: (item: unknown, part: HeadPart, where: string) => T): T[] {
  if (!Array.isArray(v) || v.length !== parts.length) return fail(`${at} needs one entry for each of the ${parts.length} face parts.`);
  return Array.from(v, (item, j) => read(item, parts[j], `${at} part ${j + 1}`));
}

function headChoices<V>(v: unknown, where: string, kind: string, variants: PackHead['variants'], read: (variant: unknown, base: HeadVariant, at: string) => V): HeadChoice<V>[] {
  if (!Array.isArray(v) || !v.length || v.length > MAX_HEAD_CHOICES) return fail(`${where} ${kind} must be a list of 1 to ${MAX_HEAD_CHOICES} choices.`);
  const seen = new Set<string>();
  return Array.from(v, (choice: unknown, i) => {
    const at = `${where} ${kind} ${i + 1}`;
    if (!isRecord(choice) || !isRecord(choice.variants) || !Object.keys(choice.variants).length) return fail(`${at} needs a female or male variant.`);
    const id = text(choice.id, `${at} id`, 48, true)!;
    if (!ITEM_ID.test(id)) fail(`${at}: the id "${id}" must be lower-case letters, digits and underscores.`);
    if (seen.has(id)) fail(`${where} has two ${kind} choices with the id "${id}".`);
    seen.add(id);
    const out: HeadChoice<V> = { id, name: text(choice.name, `${at} name`, 60, true)!, variants: {} };
    for (const [body, variant] of Object.entries(choice.variants)) {
      if (body !== 'female' && body !== 'male') return fail(`${at} (${id}): unknown body "${body}".`);
      const base = variants[body];
      if (!base) return fail(`${at} (${id}) has a ${body} variant, but the head has none.`);
      out.variants[body] = read(variant, base, `${at} (${id}) ${body}`);
    }
    return out;
  });
}

/** Hair cuts: shared parts, and each body's own, each checked with that body's face. */
function headHairs(v: unknown, where: string, variants: PackHead['variants']): HeadHair[] {
  if (!Array.isArray(v) || !v.length || v.length > MAX_HEAD_CHOICES) return fail(`${where} hair must be a list of 1 to ${MAX_HEAD_CHOICES} choices.`);
  const seen = new Set<string>();
  return Array.from(v, (choice: unknown, i) => {
    const at = `${where} hair ${i + 1}`;
    if (!isRecord(choice) || (choice.parts === undefined && choice.variants === undefined)) return fail(`${at} needs parts or a female or male variant.`);
    const id = text(choice.id, `${at} id`, 48, true)!;
    if (!ITEM_ID.test(id)) fail(`${at}: the id "${id}" must be lower-case letters, digits and underscores.`);
    if (seen.has(id)) fail(`${where} has two hair choices with the id "${id}".`);
    seen.add(id);
    const out: HeadHair = { id, name: text(choice.name, `${at} name`, 60, true)! };
    const own = choice.variants === undefined ? {} : choice.variants;
    if (!isRecord(own) || (choice.variants !== undefined && !Object.keys(own).length)) return fail(`${at} (${id}) variants needs a female or male variant.`);
    for (const body of Object.keys(own)) {
      if (body !== 'female' && body !== 'male') return fail(`${at} (${id}): unknown body "${body}".`);
      if (!variants[body]) return fail(`${at} (${id}) has a ${body} variant, but the head has none.`);
    }
    if (choice.parts !== undefined) {
      const bodies = HEAD_BODIES.filter((b) => variants[b] && !own[b]);
      if (!bodies.length) return fail(`${at} (${id}) parts fit no body: each body has its own variant.`);
      for (const body of bodies) out.parts = headParts(choice.parts, `${at} (${id}) on the ${body} body`, !!variants[body]!.texture, variants[body]!.parts);
    }
    if (choice.variants !== undefined) {
      out.variants = {};
      for (const [body, variant] of Object.entries(own)) {
        const base = variants[body as keyof PackHead['variants']]!, w = `${at} (${id}) ${body}`;
        if (!isRecord(variant)) return fail(`${w} needs 1 to ${MAX_HEAD_PARTS - base.parts.length} parts.`);
        out.variants[body as keyof PackHead['variants']] = { parts: headParts(variant.parts, w, !!base.texture, base.parts) };
      }
    }
    return out;
  });
}

function parseHead(v: unknown, where: string): PackHead {
  if (!isRecord(v) || !isRecord(v.variants) || !Object.keys(v.variants).length) return fail(`${where} needs a female or male variant.`);
  const id = text(v.id, `${where} id`, 48, true)!;
  if (!ITEM_ID.test(id)) fail(`${where}: the id "${id}" must be lower-case letters, digits and underscores.`);
  const variants: PackHead['variants'] = {};
  for (const [body, variant] of Object.entries(v.variants)) {
    if (body !== 'female' && body !== 'male') return fail(`${where} (${id}): unknown body "${body}".`);
    variants[body] = parseHeadVariant(variant, `${where} (${id}) ${body}`);
  }
  const head: PackHead = { id, name: text(v.name, `${where} name`, 60, true)!, variants };
  if (v.hair !== undefined) head.hair = headHairs(v.hair, `${where} (${id})`, variants);
  if (v.faces !== undefined) {
    head.faces = headChoices(v.faces, `${where} (${id})`, 'face', variants, (f, base, at) => {
      if (!isRecord(f)) return fail(`${at} must be an object.`);
      const out: HeadFaceVariant = {};
      if (f.moves !== undefined) out.moves = perPart(f.moves, base.parts, `${at} moves`, (list, part, w) => headDeltas(list, part.positions.length / 3, w));
      if (f.morphs !== undefined) out.morphs = perPart(f.morphs, base.parts, `${at} morphs`, (m, part, w) => headMorphs(m, part.positions.length / 3, w));
      return out;
    });
  }
  // Each body starts with a choice it has.
  for (const [body, variant] of Object.entries(v.variants)) {
    const at = `${where} (${id}) ${body}`, raw = isRecord(variant) ? variant.defaults : undefined;
    if (raw === undefined) continue;
    if (!isRecord(raw)) return fail(`${at} defaults must be an object.`);
    const defaults: NonNullable<HeadVariant['defaults']> = {};
    for (const [key, list] of [['hair', head.hair], ['face', head.faces]] as const) {
      if (raw[key] === undefined) continue;
      if (!list?.some((c) => c.id === raw[key] && (c.variants?.[body as keyof PackHead['variants']] || 'parts' in c))) fail(`${at} defaults ${key} must name one of this body's ${key === 'hair' ? 'hair cuts' : 'face styles'}.`);
      defaults[key] = raw[key] as string;
    }
    for (const key of Object.keys(raw)) if (key !== 'hair' && key !== 'face') fail(`${at} defaults has an unknown field "${key}".`);
    variants[body as keyof PackHead['variants']]!.defaults = defaults;
  }
  return head;
}

/** Checks a pack file and returns the pack, or throws an error that says what to fix. */
export function parsePack(source: string | unknown): Pack {
  try {
    if (typeof source === 'string' && source.length > MAX_PACK_SIZE) fail(`The pack is larger than ${MAX_PACK_SIZE / 1e6} MB.`);
    let raw: unknown = source;
    if (typeof source === 'string') { try { raw = JSON.parse(source); } catch { fail('This isn\'t a pack: the file isn\'t JSON.'); } }
    if (!isRecord(raw) || raw.kind !== PACK_KIND) return fail('This isn\'t an Ara pack (its "kind" must be "ara-pack").');
    if (raw.version !== PACK_VERSION) fail(`This pack is version ${String(raw.version)}; this version of Ara reads version ${PACK_VERSION}. Update Ara, or rebuild the pack.`);
    const id = text(raw.id, 'The pack id', 40, true)!;
    if (!PACK_ID.test(id)) fail(`The pack id "${id}" must be 2 to 40 lower-case letters, digits and hyphens.`);
    const pack: Pack = { kind: PACK_KIND, version: PACK_VERSION, id, name: text(raw.name, 'The pack name', 60, true)! };
    for (const [key, max] of [['author', 100], ['license', 60], ['description', 500]] as const) { const v = text(raw[key], `The pack ${key}`, max);if (v) pack[key] = v; }
    const homepage = text(raw.homepage, 'The pack homepage', 500);
    if (homepage) { if (!/^https?:\/\//.test(homepage)) fail('The pack homepage must be a web address (https://…).');pack.homepage = homepage; }
    if (raw.animations !== undefined) {
      if (!Array.isArray(raw.animations) || raw.animations.length > MAX_PACK_ANIMATIONS) fail(`animations must be a list of up to ${MAX_PACK_ANIMATIONS}.`);
      const seen = new Set<string>();
      pack.animations = (raw.animations as unknown[]).map((a, i) => {
        const where = `Animation ${i + 1}`;
        if (!isRecord(a)) return fail(`${where} must be an object.`);
        const aid = text(a.id, `${where} id`, 48, true)!;
        if (!ITEM_ID.test(aid)) fail(`${where}: the id "${aid}" must be lower-case letters, digits and underscores.`);
        if (seen.has(aid)) fail(`Two animations have the id "${aid}".`);
        seen.add(aid);
        if (!(PACK_CATEGORIES as readonly unknown[]).includes(a.category)) fail(`${where} (${aid}): category must be one of ${PACK_CATEGORIES.join(', ')}.`);
        return { id: aid, name: text(a.name, `${where} name`, 60, true)!, category: a.category as PackAnimation['category'], motion: parseMotion(a.motion, `${where} (${aid})`) };
      });
    }
    if (raw.garments !== undefined) {
      if (!Array.isArray(raw.garments) || raw.garments.length > MAX_PACK_GARMENTS) fail(`garments must be a list of up to ${MAX_PACK_GARMENTS}.`);
      const seen = new Set<string>();
      pack.garments = (raw.garments as unknown[]).map((g, i) => {
        const where = `Garment ${i + 1}`;
        if (!isRecord(g)) return fail(`${where} must be an object.`);
        const gid = text(g.id, `${where} id`, 48, true)!;
        if (!ITEM_ID.test(gid)) fail(`${where}: the id "${gid}" must be lower-case letters, digits and underscores.`);
        if (seen.has(gid)) fail(`Two garments have the id "${gid}".`);
        seen.add(gid);
        const at = `${where} (${gid})`;
        const out: PackGarment = { id: gid, name: text(g.name, `${at} name`, 60, true)!, mesh: '', texture: '' };
        if (g.tags !== undefined) {
          if (!Array.isArray(g.tags) || g.tags.some((t) => !(GARMENT_TAGS as readonly unknown[]).includes(t))) fail(`${at}: tags must be a list of ${GARMENT_TAGS.join(', ')}.`);
          out.tags = [...new Set(g.tags as NonNullable<PackGarment["tags"]>)];
        }
        if (g.slot !== undefined) {
          if (!(GARMENT_SLOTS as readonly unknown[]).includes(g.slot)) fail(`${at}: slot must be one of ${GARMENT_SLOTS.join(', ')}.`);
          if (g.slot !== 'outfit') out.slot = g.slot as GarmentSlot;
        }
        if (g.skirt !== undefined) {
          if (g.skirt !== true && g.skirt !== false) fail(`${at}: skirt must be true or false.`);
          if (g.skirt && out.slot !== 'bottom') fail(`${at}: only a bottom can be a skirt.`);
          if (g.skirt) out.skirt = true;
        }
        if (g.heel !== undefined) {
          if (typeof g.heel !== 'number' || !(g.heel >= HEEL_RANGE[0] && g.heel <= HEEL_RANGE[1])) fail(`${at}: heel is a height in metres, ${HEEL_RANGE[0]} to ${HEEL_RANGE[1]}.`);
          if (out.slot !== 'feet') fail(`${at}: only shoes have a heel.`);
          out.heel = g.heel as number;
        }
        if (g.roughness !== undefined) {
          if (typeof g.roughness !== 'number' || !(g.roughness >= ROUGHNESS_RANGE[0] && g.roughness <= ROUGHNESS_RANGE[1])) fail(`${at}: roughness is ${ROUGHNESS_RANGE[0]} to ${ROUGHNESS_RANGE[1]}.`);
          out.roughness = g.roughness as number;
        }
        if (g.metalness !== undefined) {
          if (typeof g.metalness !== 'number' || !(g.metalness >= METALNESS_RANGE[0] && g.metalness <= METALNESS_RANGE[1])) fail(`${at}: metalness is ${METALNESS_RANGE[0]} to ${METALNESS_RANGE[1]}.`);
          out.metalness = g.metalness as number;
        }
        if (g.hold !== undefined) {
          if (!(BAG_HOLDS as readonly unknown[]).includes(g.hold)) fail(`${at}: hold must be one of ${BAG_HOLDS.join(', ')}.`);
          if (out.slot !== 'bag') fail(`${at}: only a bag has a hold.`);
          if (g.hold !== 'hand') out.hold = g.hold as PackGarment['hold'];
        }
        out.mesh = garmentMeshText(g.mesh, at);
        if ((readGarmentMesh(out.mesh, at).meta.kind === 'carry') !== (out.slot === 'bag' && out.hold !== 'body')) fail(`${at}: ${out.slot === 'bag' && out.hold !== 'body' ? 'a bag carried in the hand is made on its own' : 'only a bag carried in the hand is made on its own'}. Build the pack again with ara3d pack build.`);
        out.texture = imageText(g.texture, `${at} texture`);
        if (g.clear !== undefined) {
          if (g.clear !== true && g.clear !== false) fail(`${at}: clear must be true or false.`);
          if (g.clear && out.slot !== 'glasses') fail(`${at}: only glasses can be clear.`);
          const header = fromBase64(out.texture.slice(0, 44));
          if (g.clear && !(header[0] === 0x89 && header[1] === 0x50 && (header[25] === 6 || header[25] === 4))) fail(`${at}: clear glasses need a PNG texture with an alpha channel.`);
          if (g.clear) out.clear = true;
        }
        if (g.normal !== undefined) out.normal = imageText(g.normal, `${at} normal`);
        return out;
      });
    }
    if (raw.heads !== undefined) {
      if (!Array.isArray(raw.heads) || !raw.heads.length || raw.heads.length > MAX_PACK_HEADS) return fail(`heads must be a list of 1 to ${MAX_PACK_HEADS} styles.`);
      const seen = new Set([...(pack.animations ?? []), ...(pack.garments ?? [])].map((item) => item.id));
      pack.heads = Array.from(raw.heads, (v, i) => {
        const head = parseHead(v, `Head ${i + 1}`);
        if (seen.has(head.id)) fail(`The head id "${head.id}" is already in use in this pack.`);
        seen.add(head.id);
        return head;
      });
    }
    if (!pack.animations?.length && !pack.garments?.length && !pack.heads?.length) fail('The pack has nothing in it: add animations, garments or heads.');
    const both = pack.garments?.find((g) => pack.animations?.some((a) => a.id === g.id));
    if (both) fail(`An animation and a garment both have the id "${both.id}": give one of them another.`);
    return pack;
  } catch (error) {
    if (error instanceof PackError) throw Error(error.message);
    throw error;
  }
}
