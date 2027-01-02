/**
 * Recolours the painted areas of a head style's texture (hair, skin, eyes) to the character's colours. Each pixel keeps
 * its lightness relative to the area's own colour, in Oklab, and its tint away from it, so shading, highlights and small
 * accents such as lips and eyeliner survive the change; neutral pixels (whites and greys) stay neutral. Shadows follow
 * the chosen colour the way paint does (see shade).
 */
import { unzlibSync } from 'fflate';
import { encodePNG } from '../garments/textures';
import type { HeadArea, HeadAreaId, HeadVariant } from './format';

/** An 8-bit RGB or RGBA PNG without interlacing (the texture check allows nothing else with areas), as RGBA. */
export function decodePNG(bytes: Uint8Array): { width: number; height: number; rgba: Uint8Array; alpha: boolean } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16), height = view.getUint32(20), type = bytes[25];
  if (bytes[24] !== 8 || (type !== 2 && type !== 6) || bytes[28] !== 0) throw Error('Only 8-bit RGB and RGBA PNGs can be recoloured.');
  const chunks: Uint8Array[] = [];
  for (let at = 8; at + 8 <= bytes.length;) {
    const size = view.getUint32(at), name = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    if (name === 'IDAT') chunks.push(bytes.subarray(at + 8, at + 8 + size));
    if (name === 'IEND') break;
    at += size + 12;
  }
  const packed = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  chunks.reduce((o, c) => (packed.set(c, o), o + c.length), 0);
  const raw = unzlibSync(packed), bpp = type === 6 ? 4 : 3, stride = width * bpp;
  const rgba = new Uint8Array(width * height * 4), line = new Uint8Array(stride), prev = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? line[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let p = row[i];
      if (filter === 1) p += a;
      else if (filter === 2) p += b;
      else if (filter === 3) p += (a + b) >> 1;
      else if (filter === 4) {
        const e = a + b - c, pa = Math.abs(e - a), pb = Math.abs(e - b), pc = Math.abs(e - c);
        p += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      line[i] = p;
    }
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      rgba[o] = line[x * bpp]; rgba[o + 1] = line[x * bpp + 1]; rgba[o + 2] = line[x * bpp + 2];
      rgba[o + 3] = bpp === 4 ? line[x * bpp + 3] : 255;
    }
    prev.set(line);
  }
  return { width, height, rgba, alpha: type === 6 };
}

const LINEAR = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const encode = (c: number) => Math.round(255 * Math.min(1, Math.max(0, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)));

function toLab(r: number, g: number, b: number): [number, number, number] {
  const lr = LINEAR[r], lg = LINEAR[g], lb = LINEAR[b];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function fromLab(L: number, a: number, b: number, out: Uint8Array, o: number) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  out[o] = encode(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
  out[o + 1] = encode(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
  out[o + 2] = encode(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
}
/** How much of a pixel's tint away from the area's colour it keeps on the new colour. */
const ACCENT = 0.6;
const hex = (c: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as [number, number, number];
const toHex = (L: number, a: number, b: number) => {
  const rgb = new Uint8Array(3);
  fromLab(L, a, b, rgb, 0);
  return '#' + Array.from(rgb, (v) => v.toString(16).padStart(2, '0')).join('');
};

const SHADOW_HUE = (55 / 180) * Math.PI, YELLOW = (90 / 180) * Math.PI, REACH = (45 / 180) * Math.PI;
/** A hair colour darker than the chosen one: it loses some chroma as it darkens, and yellows (blonde, honey, sand) turn
 * towards brown, as painted hair does, rather than the olive a darker yellow would give. */
function shade(a: number, b: number, L: number, Lt: number): [number, number] {
  if (L >= Lt) return [a, b];
  const d = 1 - L / Math.max(0.02, Lt), c = Math.hypot(a, b) * (1 - 0.35 * d);
  let h = Math.atan2(b, a);
  h += (SHADOW_HUE - h) * Math.min(1, 1.5 * d) * Math.max(0, 1 - Math.abs(h - YELLOW) / REACH);
  return [c * Math.cos(h), c * Math.sin(h)];
}

/** The brows' colour for a hair colour: the same hair, a shade darker, so light brows stay visible. */
export function browColor(hair: string): string {
  const [L, a, b] = toLab(...hex(hair)), Lb = Math.max(0.1, L * 0.7), [ab, bb] = shade(a * 0.9, b * 0.9, Lb, L);
  return toHex(Lb, ab, bb);
}

type Kind = 'hair' | 'skin' | 'eyes';
/** Moves every pixel of the area from its painted colour to `color`. Each pixel keeps its lightness relative to the
 * area's colour and part of its tint away from it; pixels that darken keep chroma in step with their lightness. */
function recolourArea(img: { width: number; height: number; rgba: Uint8Array }, area: HeadArea, color: string, kind: Kind) {
  const [Lr, ar, br] = toLab(...hex(area.color)), [Lt, at, bt] = toLab(...hex(color));
  const Cr = Math.hypot(ar, br), Ct = Math.hypot(at, bt);
  const dark = Lt / Math.max(0.02, Lr), light = (1 - Lt) / Math.max(0.02, 1 - Lr), tint = Math.max(0.03, Cr);
  const hair = kind === 'hair', skin = kind === 'skin';
  // On hair, a pixel's tint turns with the hue, so a painter's cool shadows on mauve hair become warm ones on blonde
  // instead of greening it, and it is as strong as the chosen colour is colourful: grey and black hair take no painted
  // hue. Towards grey the turned tint fades rather than turning part of the way to an unrelated hue. Irises and skin
  // keep their accents (a gold ring in a blue eye, rose on the lips) as painted.
  const turn = Math.atan2(bt, at) - Math.atan2(br, ar), hued = hair ? Math.min(1, Cr / 0.03, Ct / 0.03) : 0;
  const keep = ACCENT * (hair ? Math.min(1, Ct / Math.max(0.02, Cr)) : 1);
  const cos = (1 + (Math.cos(turn) - 1) * hued) * keep, sin = Math.sin(turn) * hued * keep;
  // Highlights on darker skin rise less far, and take the skin's own hue rather than staying white.
  const lift = skin && Lt < Lr ? 0.45 : 1;
  const { width, height, rgba } = img, done = new Uint8Array(width * height);
  const paint = (box: number[], oval: boolean) => {
    const x0 = Math.round(box[0] * width), y0 = Math.round(box[1] * height), x1 = Math.round(box[2] * width), y1 = Math.round(box[3] * height);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      if (oval && ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 > 1) continue;
      const k = y * width + x;
      if (done[k]) continue;
      done[k] = 1;
      const o = k * 4, [L, a, b] = toLab(rgba[o], rgba[o + 1], rgba[o + 2]);
      // Tinted pixels take the whole hue change; greys, whites and near-blacks only as much as they are tinted.
      const w = skin ? Math.max(0.6, Math.min(1, Math.hypot(a, b) / tint)) : Math.min(1, Math.hypot(a, b) / tint);
      const L2 = L <= Lr ? L * dark : Lt + (L - Lr) * light * lift, fade = L2 < L ? L2 / Math.max(0.02, L) : 1;
      const da = (a - ar * w) * fade, db = (b - br * w) * fade;
      let A = da * cos - db * sin + at * w, B = da * sin + db * cos + bt * w;
      if (hair) [A, B] = shade(A, B, L2, Lt);
      fromLab(L2, A, B, rgba, o);
    }
  };
  for (const r of area.regions ?? []) paint(r, false);
  for (const r of area.ovals ?? []) paint(r, true);
}

/** The texture with each area moved to its chosen colour, as a PNG. The brows follow the hair. */
export function recolourHead(png: Uint8Array, areas: NonNullable<HeadVariant['areas']>, colors: Partial<Record<HeadAreaId, string>>): Uint8Array {
  const img = decodePNG(png);
  for (const [id, color] of Object.entries(colors)) {
    const area = areas[id as HeadAreaId];
    if (area && color) recolourArea(img, area, color, id as Kind);
  }
  if (areas.brows && colors.hair) recolourArea(img, areas.brows, browColor(colors.hair), 'hair');
  return encodePNG(img.width, img.height, img.rgba, img.alpha, 3);
}
