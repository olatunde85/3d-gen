/**
 * Shaved-scalp copies of skin textures. MakeHuman's skins have short hair or stubble painted over the scalp (black and
 * dense on the African ones), which shows through a shaved head or a fade. For each skin whose scalp is darker than its
 * neck, this
 * writes `<name>_bare.jpg`: the same texture with the painted hair replaced by skin, continued in from the skin around
 * it (its colour pulled in from the hairline, the neck and the ears) with the forehead's fine grain over it. The copy is
 * named in the skin's material (`bare`); short cuts and the skin cut use it.
 */
import { join } from 'node:path';
import sharp from 'sharp';
import type { CatalogItem } from '../src/core/assets';

/** The base mesh: positions (decimetres), body quads (vertex and UV indices), UVs. */
export interface BaseMesh {
  positions: ArrayLike<number>;
  faces: { v: number[]; t: number[] }[];
  uvs: ArrayLike<number>;
}

/**
 * The lowest edge any of the skins paints hair to, by angle round the head (0 = the front, π = the back): the forehead,
 * the sideburn in front of the ear (down to the jaw on the men's), over the ear and behind it down to the nape.
 */
const LINE_T = [0, 0.6, 0.8, 0.9, 0.98, 1.05, 1.15, 1.25, 1.5, 1.6, 1.68, 1.85, 2.0, 2.3, 2.6, Math.PI];
const LINE_Y = [7.92, 7.84, 7.74, 7.68, 7.35, 6.98, 6.98, 7.15, 7.15, 6.95, 6.82, 6.72, 6.68, 6.62, 6.58, 6.58];
const lineAt = (t: number) => {
  let i = 1;
  while (i < LINE_T.length - 1 && LINE_T[i] < t) i++;
  const k = Math.max(0, Math.min(1, (t - LINE_T[i - 1]) / (LINE_T[i] - LINE_T[i - 1])));
  return LINE_Y[i - 1] + (LINE_Y[i] - LINE_Y[i - 1]) * k;
};
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** The heights the skin colour is worked out over (decimetres): the neck to the crown. */
const G_Y0 = 6.0, G_Y1 = 8.8;

/** Where each texel of the head lies: its angle round the head and its height (NaN off the head), and whether it is the ear. */
function headMap(base: BaseMesh, n: number) {
  const th = new Float32Array(n * n).fill(NaN), hy = new Float32Array(n * n).fill(NaN), ear = new Uint8Array(n * n);
  const P = base.positions, UV = base.uvs;
  for (const f of base.faces) {
    if (Math.max(...f.v.map((v) => P[v * 3 + 1])) < 6.0) continue;
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) {
      const tx = [a, b, c].map((k) => UV[f.t[k] * 2] * n - 0.5), ty = [a, b, c].map((k) => (1 - UV[f.t[k] * 2 + 1]) * n - 0.5);
      const area = (tx[1] - tx[0]) * (ty[2] - ty[0]) - (tx[2] - tx[0]) * (ty[1] - ty[0]);
      if (Math.abs(area) < 1e-9) continue;
      const vs = [a, b, c].map((k) => f.v[k] * 3);
      for (let y = Math.max(0, Math.floor(Math.min(...ty))); y <= Math.min(n - 1, Math.ceil(Math.max(...ty))); y++)
        for (let x = Math.max(0, Math.floor(Math.min(...tx))); x <= Math.min(n - 1, Math.ceil(Math.max(...tx))); x++) {
          const w1 = ((x - tx[0]) * (ty[2] - ty[0]) - (tx[2] - tx[0]) * (y - ty[0])) / area;
          const w2 = ((tx[1] - tx[0]) * (y - ty[0]) - (x - tx[0]) * (ty[1] - ty[0])) / area, w0 = 1 - w1 - w2;
          if (w0 < -0.02 || w1 < -0.02 || w2 < -0.02) continue;
          const p = [0, 1, 2].map((d) => P[vs[0] + d] * w0 + P[vs[1] + d] * w1 + P[vs[2] + d] * w2);
          const i = y * n + x, ax = Math.abs(p[0]);
          th[i] = Math.atan2(ax, p[2] - 0.45);
          hy[i] = p[1];
          ear[i] = ax > 0.745 && p[1] > 6.78 && p[1] < 7.45 && p[2] > 0.15 && p[2] < 0.72 ? 1 : 0;
        }
    }
  }
  return { th, hy, ear };
}

/** Blur one channel (three box passes of radius r, close to a Gaussian). */
function blur(src: Float32Array, n: number, r: number): Float32Array {
  let a = src;
  const d = 2 * r + 1;
  for (let pass = 0; pass < 3; pass++) {
    const tmp = new Float32Array(a.length), out = new Float32Array(a.length);
    for (let y = 0; y < n; y++) {
      const row = y * n;
      let acc = 0;
      for (let x = -r; x <= r; x++) acc += a[row + Math.min(n - 1, Math.max(0, x))];
      for (let x = 0; x < n; x++) { tmp[row + x] = acc / d; acc += a[row + Math.min(n - 1, x + r + 1)] - a[row + Math.max(0, x - r)]; }
    }
    for (let x = 0; x < n; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += tmp[Math.min(n - 1, Math.max(0, y)) * n + x];
      for (let y = 0; y < n; y++) { out[y * n + x] = acc / d; acc += tmp[Math.min(n - 1, y + r + 1) * n + x] - tmp[Math.max(0, y - r) * n + x]; }
    }
    a = out;
  }
  return a;
}

/** Fill the unknown texels (weight 0) of a channel from the known ones around them, smoothly (push-pull). */
function pushPull(c: Float32Array, w: Float32Array, n: number): Float32Array {
  if (n <= 4) {
    let s = 0, t = 0;
    for (let i = 0; i < c.length; i++) { s += c[i] * w[i]; t += w[i]; }
    const avg = t > 0 ? s / t : 0;
    return c.map((v, i) => v * w[i] + avg * (1 - w[i]));
  }
  const h = n >> 1, cc = new Float32Array(h * h), ww = new Float32Array(h * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < h; x++) {
      let s = 0, t = 0;
      for (const [dy, dx] of [[0, 0], [0, 1], [1, 0], [1, 1]]) { const i = (2 * y + dy) * n + 2 * x + dx; s += c[i] * w[i]; t += w[i]; }
      cc[y * h + x] = t > 0 ? s / t : 0;
      ww[y * h + x] = Math.min(1, t);
    }
  const coarse = pushPull(cc, ww, h), up = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) up[y * n + x] = coarse[Math.min(h - 1, y >> 1) * h + Math.min(h - 1, x >> 1)];
  const sm = blur(up, n, 1);
  return c.map((v, i) => v * w[i] + sm[i] * (1 - w[i]));
}

/** The shaved copy of one skin texture, or null when its scalp has no hair painted on. */
async function bareCopy(src: string, base: BaseMesh, dest: string): Promise<boolean> {
  const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = info.width;
  if (info.height !== n) return false;
  const { th, hy, ear } = headMap(base, n);
  const N = n * n, ch = [0, 1, 2].map((k) => { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = data[i * 3 + k]; return a; });
  const lum = new Float32Array(N);
  for (let i = 0; i < N; i++) lum[i] = 0.3 * ch[0][i] + 0.59 * ch[1][i] + 0.11 * ch[2][i];
  // The skin's brightness on the neck below the hair, and the scalp's over the crown.
  const median = (pick: (i: number) => boolean) => { const v: number[] = []; for (let i = 0; i < N; i++) if (pick(i)) v.push(lum[i]); v.sort((a, b) => a - b); return v.length ? v[v.length >> 1] : NaN; };
  const neck = median((i) => hy[i] > 6.4 && hy[i] < 6.55 && th[i] > 1.8), crown = median((i) => hy[i] > 8.0 && th[i] > 0.8);
  if (!(crown < neck * 0.9)) return false;
  // The hair: dark texels from a little below the lowest painted edge, and everything well above it (grey hair is as
  // light as skin); never the front of the ear.
  const soft = blur(lum, n, 1), mask = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    if (Number.isNaN(hy[i]) || ear[i]) continue;
    const line = lineAt(th[i]);
    const dark = hy[i] > line - 0.14 ? clamp01((neck * 0.92 - soft[i]) / (neck * 0.35)) : 0;
    mask[i] = Math.max(dark, clamp01((hy[i] - (line + 0.08)) / 0.08));
  }
  // Grown a little and softened, so the hair's fuzzy edge goes too and the new skin blends in.
  const soften = (m: Float32Array) => {
    const grown = new Float32Array(N);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        let v = 0;
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
          const yy = y + dy, xx = x + dx;
          if (yy >= 0 && yy < n && xx >= 0 && xx < n) v = Math.max(v, m[yy * n + xx]);
        }
        grown[y * n + x] = v;
      }
    return blur(grown, n, 4).map((v) => clamp01(v * 1.2));
  };
  // The skin's colour continued in from the skin around the hair (not the ear's, which is redder). It is worked out on
  // the head itself, by angle and height with both sides together, so the two halves of the head (apart in the
  // texture) meet without a seam at the back.
  const G = 128, gx = (t: number) => (t / Math.PI) * (G - 1), gy = (y: number) => ((y - G_Y0) / (G_Y1 - G_Y0)) * (G - 1);
  const skinGrid = (alpha: Float32Array) => {
    const sum = [0, 1, 2].map(() => new Float32Array(G * G)), cnt = new Float32Array(G * G);
    for (let i = 0; i < N; i++) {
      if (Number.isNaN(hy[i]) || ear[i] || alpha[i] >= 0.05 || hy[i] < G_Y0 || hy[i] > G_Y1) continue;
      const j = Math.round(gy(hy[i])) * G + Math.round(gx(th[i]));
      for (let k = 0; k < 3; k++) sum[k][j] += ch[k][i];
      cnt[j]++;
    }
    return sum.map((sk) => blur(pushPull(sk.map((v, j) => (cnt[j] ? v / cnt[j] : 0)), cnt.map((c) => (c ? 1 : 0)), G), G, 2));
  };
  const sample = (grid: Float32Array[], i: number, k: number) => {
    const fx = gx(th[i]), fy = Math.max(0, Math.min(G - 1, gy(hy[i]))), x0 = Math.min(G - 2, Math.floor(fx)), y0 = Math.min(G - 2, Math.floor(fy)), u = fx - x0, v = fy - y0, g = grid[k];
    return (g[y0 * G + x0] * (1 - u) + g[y0 * G + x0 + 1] * u) * (1 - v) + (g[(y0 + 1) * G + x0] * (1 - u) + g[(y0 + 1) * G + x0 + 1] * u) * v;
  };
  // Then, against the skin around it rather than the neck, the hair's faint edge (lighter than the neck on a darker
  // forehead or temple) is found too.
  const first = skinGrid(soften(mask)), warmth = blur(ch[0].map((v, i) => v - ch[2][i]), n, 1);
  for (let i = 0; i < N; i++) {
    if (Number.isNaN(hy[i]) || ear[i] || hy[i] < lineAt(th[i]) - 0.14) continue;
    // Hair is darker than the skin and greyer (less red over blue).
    const r = sample(first, i, 0), b = sample(first, i, 2), ref = 0.3 * r + 0.59 * sample(first, i, 1) + 0.11 * b;
    const warm = r - b, own = warmth[i];
    mask[i] = Math.max(mask[i], clamp01((ref - soft[i]) / (ref * 0.22)), warm > 4 ? clamp01((warm - own) / (warm * 0.45)) : 0);
  }
  const alpha = soften(mask), grid = skinGrid(alpha);
  const fill = [0, 1, 2].map(() => new Float32Array(N));
  for (let i = 0; i < N; i++) if (alpha[i] > 0 && !Number.isNaN(hy[i])) for (let k = 0; k < 3; k++) fill[k][i] = sample(grid, i, k);
  // The texture's padding round the head (off the mesh, there for mipmaps) takes the colour beside it.
  const have = new Uint8Array(N);
  for (let i = 0; i < N; i++) have[i] = alpha[i] > 0 && !Number.isNaN(hy[i]) ? 1 : 0;
  for (let pass = 0; pass < 24; pass++) {
    const add: number[] = [];
    for (let y = 1; y < n - 1; y++)
      for (let x = 1; x < n - 1; x++) {
        const i = y * n + x;
        if (have[i] || !(alpha[i] > 0)) continue;
        let c = 0;
        const acc = [0, 0, 0];
        for (const j of [i - 1, i + 1, i - n, i + n]) if (have[j]) { c++; for (let k = 0; k < 3; k++) acc[k] += fill[k][j]; }
        if (c) { add.push(i); for (let k = 0; k < 3; k++) fill[k][i] = acc[k] / c; }
      }
    if (!add.length) break;
    for (const i of add) have[i] = 1;
  }
  // Padding cut off from the head keeps its own colour.
  for (let i = 0; i < N; i++) if (!have[i]) alpha[i] = 0;
  // Its fine grain (pores, not the forehead's lines): the forehead's finest detail, in blocks taken from shuffled
  // places so no pattern repeats.
  const fy: number[] = [], fx: number[] = [];
  for (let i = 0; i < N; i++) if (th[i] < 0.5 && hy[i] > 7.45 && hy[i] < 7.7) { fy.push(Math.floor(i / n)); fx.push(i % n); }
  const pct = (v: number[], p: number) => v.sort((a, b) => a - b)[Math.floor((v.length - 1) * p)];
  const y0 = pct(fy, 0.2), y1 = pct(fy, 0.8), x0 = pct(fx, 0.2), x1 = pct(fx, 0.8);
  const B = Math.max(4, Math.min(24, y1 - y0, x1 - x0)), spanY = Math.max(1, y1 - y0 - B), spanX = Math.max(1, x1 - x0 - B);
  const hash = (a: number, b: number) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
  const out = Buffer.alloc(N * 3);
  for (let k = 0; k < 3; k++) {
    const low = blur(ch[k], n, 2);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const i = y * n + x, a = alpha[i];
        if (!(a > 0)) { out[i * 3 + k] = data[i * 3 + k]; continue; }
        const r = hash(Math.floor(x / B), Math.floor(y / B)), j = (y0 + (r % spanY) + (y % B)) * n + x0 + ((r >>> 12) % spanX) + (x % B);
        const g = fy.length ? ch[k][j] - low[j] : 0;
        out[i * 3 + k] = Math.round(Math.max(0, Math.min(255, ch[k][i] * (1 - a) + (fill[k][i] + g) * a)));
      }
  }
  await sharp(out, { raw: { width: n, height: n, channels: 3 } }).jpeg({ quality: 87, mozjpeg: true }).toFile(dest);
  return true;
}

/** Write the shaved copies for the skins that need one and name them in their materials. */
export async function addBareScalps(out: string, skins: CatalogItem[], base: BaseMesh): Promise<void> {
  for (const s of skins) {
    const m = s.material;
    if (!m?.diffuse) continue;
    const file = m.diffuse.replace(/\.[a-z]+$/i, '_bare.jpg');
    if (await bareCopy(join(out, 'textures', m.diffuse), base, join(out, 'textures', file))) m.bare = file;
  }
}
