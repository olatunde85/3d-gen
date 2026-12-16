/**
 * Recolour textures for outfits, from each outfit as it actually looks (its texture with its material colour applied):
 *  - `<name>_dye.<ext>`: a light, neutral grey that keeps the weave, folds and print as shading. A chosen outfit
 *    colour multiplies it, so any outfit can take any colour, a black gown included.
 *  - `<name>_solid.<ext>`: the same with the print flattened away, for a plain fabric; with no colour chosen it takes
 *    the outfit's own average colour (`material.average`).
 * Both are named in the outfit's material (`dye`, `solid`). Hairstyles get a dye copy too (addHairDyes).
 */
import { join } from 'node:path';
import sharp from 'sharp';
import type { CatalogItem } from '../src/core/assets';

/**
 * The copies' average brightness, and how much of the original's contrast each keeps: the dye copy most of it for a
 * light or printed fabric, little for a dark one, whose faint print (a black gown's tone-on-tone stripes) would
 * otherwise stand out once lifted to a colour; the solid copy only a trace of the weave.
 */
const MEAN = 0.84, dyeContrast = (mean: number, min: number) => Math.max(min, Math.min(0.7, mean * 1.4)), SOLID_CONTRAST = 0.06;

const hex = (rgb: number[]) => '#' + rgb.map((c) => Math.round(Math.max(0, Math.min(255, c))).toString(16).padStart(2, '0')).join('');

/**
 * Hair that is mostly very dark with a few bright strands (its typical pixel under two-thirds of its average: an afro,
 * tight braids) would keep broad near-black patches, and any blotches baked into its texture, in a copy made against one
 * average; they show once the hair is dyed light. Such hair is measured against the brightness around each pixel
 * instead (a few percent of the texture across), which evens out the patches and keeps the strands.
 */
const EVEN_BELOW = 0.65, EVEN_RADIUS = 1 / 128;

/** A blur of `values` weighted by `weight` (three box passes, close to a Gaussian): each pixel's surrounding average. */
function surrounding(values: Float32Array, weight: Uint8Array, w: number, h: number, r: number): Float32Array {
  const box = (src: Float32Array) => {
    const tmp = new Float32Array(src.length), out = new Float32Array(src.length), d = 2 * r + 1;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let acc = 0;
      for (let x = -r; x <= r; x++) acc += src[row + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) { tmp[row + x] = acc / d; acc += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)]; }
    }
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) { out[y * w + x] = acc / d; acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; }
    }
    return out;
  };
  let sum: Float32Array = values.map((v, i) => v * weight[i]), wt: Float32Array = Float32Array.from(weight);
  for (let pass = 0; pass < 3; pass++) { sum = box(sum); wt = box(wt); }
  return sum.map((v, i) => (wt[i] > 0.02 ? v / wt[i] : 0));
}

/** Write both copies of one texture (the solid one only if named); returns the average colour. */
async function recolour(source: string, dyeFile: string, solidFile: string | undefined, png: boolean, color: string, hair = false): Promise<string> {
  const tint = [16, 8, 0].map((s) => ((parseInt(color.slice(1), 16) >> s) & 255) / 255);
  const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height, lum = new Float32Array(n), cloth = new Uint8Array(n);
  // The flat fill outside an outfit's UV islands (usually grey) is left out of the averages: the commonest exact
  // colour, when it covers a large share of the texture. Hair has none (transparency marks what isn't hair), and
  // its commonest colour is often the hair itself (a braid's flat base colour).
  const counts = new Map<number, number>();
  for (let i = 0; i < n; i++) { const key = (data[i * 4] << 16) | (data[i * 4 + 1] << 8) | data[i * 4 + 2];counts.set(key, (counts.get(key) ?? 0) + 1); }
  const [fill, fillCount] = [...counts].reduce((a, b) => (b[1] > a[1] ? b : a));
  const near = (i: number) => !hair && fillCount > n * 0.1 && [16, 8, 0].every((s, c) => Math.abs(data[i * 4 + c] - ((fill >> s) & 255)) <= 6);
  let sum = 0, count = 0;
  const avg = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const rgb = [0, 1, 2].map((c) => (data[i * 4 + c] / 255) * tint[c]);
    lum[i] = Math.max(0.01, 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]);
    if (data[i * 4 + 3] > 8 && !near(i)) { cloth[i] = 1;sum += lum[i];count++;for (let c = 0; c < 3; c++) avg[c] += rgb[c] ** 2.2; }
  }
  const mean = sum / Math.max(1, count);
  // What each pixel is measured against: the average, or for mostly dark hair the brightness around it.
  let ref: (i: number) => number = () => mean;
  if (hair) {
    const seen = lum.filter((_, i) => cloth[i]).sort();
    if (seen[Math.floor(seen.length / 2)] < EVEN_BELOW * mean) {
      const local = surrounding(lum, cloth, info.width, info.height, Math.max(2, Math.round(info.width * EVEN_RADIUS)));
      ref = (i) => (cloth[i] && local[i] > 0 ? Math.max(0.01, local[i]) : mean);
    }
  }
  // The copies are smaller than the original (at most 1024 pixels across; a solid copy, nearly flat, 512): most of an
  // outfit's detail is in its shape and normal map, and the data stays small.
  const write = async (k: number, file: string, size: number) => {
    const out = Buffer.from(data);
    for (let i = 0; i < n; i++) out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = Math.round(255 * Math.min(1, MEAN * (lum[i] / ref(i)) ** k));
    const image = sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).resize(size, size, { fit: 'inside', withoutEnlargement: true });
    // Grey JPEG, or a 256-colour palette PNG with alpha like the originals.
    await (png ? image.png({ compressionLevel: 9, palette: true, quality: 100, colours: 256, effort: 10, dither: 1 }) : image.removeAlpha().toColourspace('b-w').jpeg({ quality: 88, mozjpeg: true })).toFile(file);
  };
  await write(dyeContrast(mean, hair ? 0.5 : 0.12), dyeFile, 1024);
  if (solidFile) await write(SOLID_CONTRAST, solidFile, 512);
  // The average colour in linear light, back to sRGB, divided by the solid copy's brightness so the two multiply back to it.
  return hex(avg.map((a) => (255 * (a / Math.max(1, count)) ** (1 / 2.2)) / MEAN));
}

/** Write the recolour textures for every outfit with a texture and name them in the outfit's material. */
export async function addOutfitDyes(out: string, outfits: CatalogItem[]): Promise<void> {
  for (const item of outfits) {
    const m = item.material;
    if (!m?.diffuse) continue;
    const dye = m.diffuse.replace(/(\.[a-z]+)$/i, '_dye$1'), solid = m.diffuse.replace(/(\.[a-z]+)$/i, '_solid$1');
    m.average = await recolour(join(out, 'textures', m.diffuse), join(out, 'textures', dye), join(out, 'textures', solid), /\.png$/i.test(dye), m.color);
    m.dye = dye;
    m.solid = solid;
  }
}

/**
 * Hair dye: a grey copy of each hairstyle's texture that a chosen hair colour multiplies, so dark hair can be dyed
 * blonde. Hair keeps more of its strand contrast than fabric, even when dark, and mostly dark hair is evened out
 * (EVEN_BELOW). Named in the material as `dye`.
 */
export async function addHairDyes(out: string, hair: CatalogItem[]): Promise<void> {
  for (const item of hair) {
    const m = item.material;
    if (!m?.diffuse) continue;
    const dye = m.diffuse.replace(/(\.[a-z]+)$/i, '_dye$1');
    await recolour(join(out, 'textures', m.diffuse), join(out, 'textures', dye), undefined, /\.png$/i.test(dye), m.color, true);
    m.dye = dye;
  }
}
