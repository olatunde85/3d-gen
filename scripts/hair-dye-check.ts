/**
 * Hair dye copies: made-up hair textures run through addHairDyes, checking that dyed hair stays even.
 *  - A braid whose commonest colour is its own flat base (not an empty background) must not turn near black.
 *  - Mostly dark hair (an afro: dark curls, a few bright strands, a darker blotch) must dye to a mid tone, the blotch
 *    included, not near black.
 *   npm run test:hair-dye
 */
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import type { CatalogItem } from '../src/core/assets';
import { addHairDyes } from './outfit-dye';

const SIZE = 1024;
const dir = mkdtempSync(join(tmpdir(), 'hair-dye-')), textures = join(dir, 'textures');
mkdirSync(textures);

/** Writes a hair texture from a function of (x, y) giving [r, g, b, a], and returns a catalog entry for it. */
async function hair(id: string, px: (x: number, y: number) => [number, number, number, number]): Promise<CatalogItem> {
  const data = Buffer.alloc(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) data.set(px(x, y), (y * SIZE + x) * 4);
  await sharp(data, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toFile(join(textures, `${id}.png`));
  return { id, material: { name: id, color: '#ffffff', diffuse: `${id}.png` } } as unknown as CatalogItem;
}

/** The dye copy's average grey (0..1) over a region, counting only visible pixels. */
async function grey(id: string, x0: number, y0: number, x1: number, y1: number): Promise<number> {
  const { data, info } = await sharp(join(textures, `${id}_dye.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const s = info.width / SIZE;
  let sum = 0, n = 0;
  for (let y = Math.round(y0 * s); y < Math.round(y1 * s); y++) for (let x = Math.round(x0 * s); x < Math.round(x1 * s); x++) {
    const i = (y * info.width + x) * 4;
    if (data[i + 3] > 128) { sum += data[i] / 255; n++; }
  }
  return sum / Math.max(1, n);
}

try {
  // A braid: the top 70% a flat, opaque base colour, with brighter strands every eighth row; the rest transparent.
  const braid = await hair('braid', (_x, y) => (y >= SIZE * 0.7 ? [0, 0, 0, 0] : y % 8 === 0 ? [96, 72, 56, 255] : [13, 11, 9, 255]));
  // An afro-like texture: dark curls with a few bright strands, and a darker blotch in the middle (about as wide,
  // for its texture, as the blotches in MakeHuman's afro).
  const afro = await hair('afro', (x, y) => {
    const blotch = Math.hypot(x - SIZE / 2, y - SIZE / 2) < SIZE / 48, strand = (x * 7 + y * 3) % 11 === 0;
    const base = strand ? 160 : blotch ? 3 : 9;
    return [base, Math.round(base * 0.6), Math.round(base * 0.5), 255];
  });
  await addHairDyes(dir, [braid, afro]);

  const base = await grey('braid', 0, 1, SIZE, 7);
  assert.ok(base > 0.42, `a braid's own base colour dyes near black (${base.toFixed(2)}): it was taken for an empty background`);

  const inside = await grey('afro', SIZE / 2 - 8, SIZE / 2 - 8, SIZE / 2 + 8, SIZE / 2 + 8), outside = await grey('afro', 32, 32, 160, 160);
  assert.ok(inside > 0.3 && outside > 0.3, `mostly dark hair dyes near black (${outside.toFixed(2)}; ${inside.toFixed(2)} in the blotch)`);

  console.log(`OK hair dye copies: a braid's base colour dyes evenly (${base.toFixed(2)}); mostly dark hair dyes to a mid tone (${outside.toFixed(2)}; ${inside.toFixed(2)} in a blotch)`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
