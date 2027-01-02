/**
 * JSON schemas for packs (published at /schemas/pack.v1.json) and for the pack.json that `ara3d pack build` reads
 * (/schemas/pack-source.v1.json), so editors check them as they're written.
 */
import { MOCAP_BONES } from '../anim/mocap';
import { FACE_SHAPE_NAMES } from '../face';
import {
  BAG_HOLDS, GARMENT_SLOTS, HEEL_RANGE, ROUGHNESS_RANGE, METALNESS_RANGE, GARMENT_TAGS, ITEM_ID, MAX_ANIMATION_SECONDS, MAX_PACK_ANIMATIONS, MAX_PACK_GARMENTS,
  HEAD_COLOR, MAX_HEAD_PARTS, MAX_HEAD_SHAPES, MAX_HEAD_TRIANGLES, MAX_HEAD_TEXTURE_SIDE, MAX_PACK_HEADS, MAX_GARMENT_BYTES,
  PACK_CATEGORIES, PACK_ID, PACK_KIND, PACK_VERSION,
} from './format';

const details = {
  id: { type: 'string', pattern: PACK_ID.source, description: 'The pack\'s ID: its items are named "<id>/<item>".' },
  name: { type: 'string', minLength: 1, maxLength: 60 },
  author: { type: 'string', maxLength: 100 },
  license: { type: 'string', maxLength: 60, description: 'An SPDX licence ID (such as CC-BY-4.0) or a short licence name.' },
  homepage: { type: 'string', maxLength: 500, pattern: '^https?://' },
  description: { type: 'string', maxLength: 500 },
};
const category = { enum: [...PACK_CATEGORIES], description: 'The group the animation joins in Ara.' };
const tags = { type: 'array', items: { enum: [...GARMENT_TAGS] }, uniqueItems: true, description: 'Who wears it and for what, as Ara lists outfits.' };
const slot = { enum: [...GARMENT_SLOTS], description: 'Where it is worn (default outfit): outfit, top, bottom, outer (over the top and bottom), dress (in place of both), feet (shoes), hat, glasses, bag, belt, neck (a tie, worn under a sewn top\'s collar), pocket (a pocket square, in a tailored jacket\'s chest pocket), wrist, ears or necklace (a chain, a pendant or a collar round the neck).' };
const skirt = { type: 'boolean', description: 'A bottom that is a skirt: it hangs free of the shoes and, past the knees, moves as one round both legs.' };
const hold = { enum: [...BAG_HOLDS], description: 'A bag\'s carry: hand (default; held in the left hand, made on its own with its handle at the origin) or body (worn on the body as made).' };
const roughness = { type: 'number', minimum: ROUGHNESS_RANGE[0], maximum: ROUGHNESS_RANGE[1], description: 'How rough its surface is: 0.05 (glossy) to 1 (dull); 0.9 when left out.' };
const metalness = { type: 'number', minimum: METALNESS_RANGE[0], maximum: METALNESS_RANGE[1], description: 'How far its reflections take its own colour: 0 (cloth) to 1 (metal); 0 when left out. Silk is about 0.6.' };
const heel = { type: 'number', minimum: HEEL_RANGE[0], maximum: HEEL_RANGE[1], description: 'Shoes with a heel: how high the underside of the heel stands above the toes\' (metres). The wearer\'s feet are arched to stand on it; make the shoe on ara3d pack body --heel with the same height.' };
const clear = { type: 'boolean', description: 'Glasses whose lenses let light through: the texture is a PNG with an alpha channel, the frame solid and each lens as clear as its alpha.' };
const image = { type: 'string', contentEncoding: 'base64', description: 'A PNG or JPEG image, base64.' };

function headSchema() {
  const name = { type: 'string', minLength: 1, maxLength: 60 }, color = { type: 'string', pattern: HEAD_COLOR.source };
  const vertexLimit = 3 * MAX_HEAD_TRIANGLES;
  const deltas = {
    type: 'array', maxItems: vertexLimit * 4, items: { type: 'number', minimum: -4, maximum: vertexLimit - 1 },
    description: 'Sparse groups of four numbers [vertex, dx, dy, dz], once per moved vertex. Offsets range from −4 to 4.',
  };
  const sliderValue = { type: 'number', minimum: -4, maximum: 4 };
  const variant = {
    type: 'object', additionalProperties: false, required: ['parts'],
    description: `One model for this body, including hair. Up to ${MAX_HEAD_TRIANGLES} triangles in total.`,
    properties: {
      texture: { type: 'string', contentEncoding: 'base64', contentMediaType: 'image/png', maxLength: 4 * Math.ceil(MAX_GARMENT_BYTES / 3),
        description: `Shared PNG atlas up to ${MAX_HEAD_TEXTURE_SIDE} pixels on either side.` },
      unlit: { type: 'boolean' }, skinColor: color,
      shapes: { type: 'array', maxItems: MAX_HEAD_SHAPES, items: {
        type: 'object', additionalProperties: false, required: ['id', 'name', 'min', 'max', 'default', 'deltas'],
        properties: {
          id: { type: 'string', pattern: ITEM_ID.source, not: { const: 'constructor' } }, name,
          min: sliderValue, max: sliderValue, default: sliderValue,
          deltas: { type: 'array', minItems: 1, maxItems: MAX_HEAD_PARTS, items: deltas, description: 'One sparse list per part, empty for unaffected parts.' },
        } } },
      parts: { type: 'array', minItems: 1, maxItems: MAX_HEAD_PARTS, items: {
        type: 'object', additionalProperties: false, required: ['name', 'color', 'positions', 'indices'],
        properties: {
          name, color,
          positions: { type: 'array', minItems: 9, maxItems: 3 * vertexLimit, items: { type: 'number', minimum: -4, maximum: 4 }, description: 'XYZ per vertex.' },
          indices: { type: 'array', minItems: 3, maxItems: 3 * MAX_HEAD_TRIANGLES, items: { type: 'integer', minimum: 0, maximum: vertexLimit - 1 }, description: 'Vertex indices in triples.' },
          uvs: { type: 'array', minItems: 6, maxItems: 2 * vertexLimit, items: { type: 'number', minimum: 0, maximum: 1 }, description: 'One UV pair per vertex when sampling the texture.' },
          morphs: { type: 'object', propertyNames: { enum: [...FACE_SHAPE_NAMES] }, additionalProperties: deltas },
        } } },
    },
  };
  return { type: 'array', minItems: 1, maxItems: MAX_PACK_HEADS, items: {
    type: 'object', additionalProperties: false, required: ['id', 'name', 'variants'],
    properties: {
      id: { type: 'string', pattern: ITEM_ID.source }, name,
      variants: { type: 'object', minProperties: 1, additionalProperties: false, properties: { female: variant, male: variant } },
    } } };
}

export function packSchema() {
  const vec = (n: number) => ({ type: 'array', minItems: n, maxItems: n, items: { type: 'number' } });
  const bones = { type: 'object', propertyNames: { enum: [...MOCAP_BONES] } };
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'https://ara3dgen.com/schemas/pack.v1.json', title: 'Ara content pack, version 1',
    description: 'Written by ara3d pack build. Holds data only; every app checks it before use.',
    type: 'object', additionalProperties: false, required: ['kind', 'version', 'id', 'name'], anyOf: [{ required: ['animations'] }, { required: ['garments'] }, { required: ['heads'] }],
    properties: {
      $schema: { type: 'string' }, kind: { const: PACK_KIND }, version: { const: PACK_VERSION }, ...details,
      heads: headSchema(),
      garments: { type: 'array', minItems: 1, maxItems: MAX_PACK_GARMENTS, description: 'Garments (outfits, separate pieces, shoes and accessories), fitted to Ara\'s bodies by ara3d pack build.', items: {
        type: 'object', additionalProperties: false, required: ['id', 'name', 'mesh', 'texture'],
        properties: {
          id: { type: 'string', pattern: ITEM_ID.source }, name: { type: 'string', minLength: 1, maxLength: 60 }, tags, slot, skirt, hold, heel, roughness, metalness, clear,
          mesh: { type: 'string', contentEncoding: 'base64', description: 'The fitted garment: each point follows the body by three weights and an offset, as MakeHuman\'s clothes do (Ara\'s proxy format), base64.' },
          texture: image, normal: { ...image, description: 'Its normal map: a PNG or JPEG image, base64.' },
        } } },
      animations: { type: 'array', maxItems: MAX_PACK_ANIMATIONS, items: {
        type: 'object', additionalProperties: false, required: ['id', 'name', 'category', 'motion'],
        properties: {
          id: { type: 'string', pattern: ITEM_ID.source }, name: { type: 'string', minLength: 1, maxLength: 60 }, category,
          motion: { type: 'object', description: 'Retargeted motion: per frame, each bone\'s rotation (int16 quaternions) and the hips position, base64.',
            required: ['duration', 'loop', 'frames', 'bones', 'rot', 'hips', 'dir', 'bias'],
            properties: {
              duration: { type: 'number', exclusiveMinimum: 0, maximum: MAX_ANIMATION_SECONDS }, loop: { type: 'boolean' }, travel: vec(3),
              frames: { type: 'integer', minimum: 2 }, bones: { type: 'array', items: { enum: [...MOCAP_BONES] }, uniqueItems: true },
              rot: { type: 'string', contentEncoding: 'base64' }, hips: { type: 'string', contentEncoding: 'base64' },
              dir: { ...bones, additionalProperties: vec(3) }, bias: { ...bones, additionalProperties: vec(4) },
              hands: { const: 'fist' }, ground: { type: 'boolean' },
              anchor: { type: 'object', required: ['rot', 'hips', 'key'], properties: { rot: { type: 'array', items: { type: 'number' } }, hips: vec(3), key: { type: 'string' } } },
            } },
        } } },
    },
  };
}

export function packSourceSchema() {
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'https://ara3dgen.com/schemas/pack-source.v1.json', title: 'Ara pack source (pack.json)',
    description: 'The animation and garment files of a pack and how to use them. ara3d pack new writes one; ara3d pack build reads it.',
    type: 'object', additionalProperties: false, required: ['id', 'name'], anyOf: [{ required: ['animations'] }, { required: ['garments'] }],
    properties: {
      $schema: { type: 'string' }, ...details,
      garments: { type: 'array', minItems: 1, maxItems: MAX_PACK_GARMENTS, items: {
        type: 'object', additionalProperties: false, required: ['file', 'texture'],
        properties: {
          file: { type: 'string', pattern: '\\.(obj|glb|gltf)$', description: 'The garment, next to pack.json: OBJ, GLB or glTF with UVs, in metres, worn by the body ara3d pack body writes.' },
          texture: { type: 'string', pattern: '\\.(png|jpe?g)$', description: 'Its colour texture: PNG or JPEG.' },
          normal: { type: 'string', pattern: '\\.(png|jpe?g)$', description: 'Its normal map: PNG or JPEG.' },
          id: { type: 'string', pattern: ITEM_ID.source, description: 'Default: from the file name.' },
          name: { type: 'string', minLength: 1, maxLength: 60 }, tags,
          legs: { type: 'boolean', description: 'Trousers or shorts: two leg tubes, and a crotch that follows the groin.' },
          body: { enum: ['male', 'female'], description: 'The body it was made on (default male).' },
          slot, skirt, hold, heel, roughness, metalness, clear,
          rigid: { type: 'boolean', description: 'Wristwear that doesn\'t bend (a bangle, a cuff): it moves as one with the skin where it rests.' },
        } } },
      animations: { type: 'array', maxItems: MAX_PACK_ANIMATIONS, items: {
        type: 'object', additionalProperties: false, required: ['file'],
        properties: {
          file: { type: 'string', pattern: '\\.(fbx|glb|gltf|bvh)$', description: 'The file, next to pack.json: FBX (Mixamo and most tools), glTF/GLB or BVH.' },
          clip: { type: 'string', description: 'Which animation in the file, by name (default: the first).' },
          id: { type: 'string', pattern: ITEM_ID.source, description: 'Default: from the file name.' },
          name: { type: 'string', minLength: 1, maxLength: 60 }, category,
          loop: { type: 'boolean', description: 'Default: when its last pose matches its first.' },
          start: { type: 'number', minimum: 0, description: 'Seconds into the recording to start.' },
          end: { type: 'number', exclusiveMinimum: 0, description: 'Seconds into the recording to end.' },
          fps: { type: 'integer', minimum: 24, maximum: 60, description: 'Frames a second to keep (default: the file\'s own rate).' },
          hands: { const: 'fist', description: 'Closed fists when the recording has no fingers.' },
          ground: { type: 'boolean', description: 'Keep the lowest foot on the floor every frame (seated and lying clips).' },
          mirror: { type: 'boolean', description: 'BVH only: mirrored left to right.' },
          armSpread: { type: 'number', minimum: -20, maximum: 20, description: 'Degrees to turn the arms out from the body.' },
          legSpread: { type: 'number', minimum: -10, maximum: 15, description: 'Degrees to turn the legs out (default 0; 4 for CMU recordings).' },
          bones: { type: 'object', additionalProperties: { enum: [...MOCAP_BONES] }, description: 'Source joint name -> Ara (Mixamo) bone name, for skeletons Ara doesn\'t recognise.' },
        } } },
    },
  };
}
