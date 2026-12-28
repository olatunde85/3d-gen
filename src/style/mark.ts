/**
 * The Ara mark on a top: the A with its blue dot, embroidered or printed on the chest. Ara Style can show a top without
 * it. The mark is found in the piece's own picture (its texture) by the dot, whose blue no cloth is dyed, checked
 * against the A under it, and painted out with the cloth beside it: the colour picture, its grey copy for dyeing and
 * its relief (normal map) all take the same patch, so the weave and folds carry on where the mark was.
 *
 * The mark is drawn from one picture (`ara_logo.png` in the garment lab): in a square S across, the dot is 0.2 S wide
 * with its centre at (0.498, 0.147) S, and the A takes x 0.10–0.82 S, y 0.27–0.96 S. Marks are upright in the texture.
 */
import type { AssetLibrary } from '../core/assets';
import type { HumanParams } from '../core/params';

/** A mark's box in the texture and where the cloth that covers it is taken from, as shares of the texture's size. */
export interface MarkBox { x: number; y: number; w: number; h: number; dx: number; dy: number }

const SIDE = 1024;
const found = new Map<string, Promise<MarkBox[]>>();
const images = new Map<string, Promise<HTMLImageElement>>();

function image(url: string): Promise<HTMLImageElement> {
  let p = images.get(url);
  if (!p) {
    p = new Promise((res, rej) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = rej; im.src = url; });
    images.set(url, p);
    // Kept only while it is being worked on.
    p.finally(() => setTimeout(() => images.delete(url), 4000)).catch(() => {});
  }
  return p;
}

/** The marks in a piece's colour picture (none found: an empty list). */
export function findMarks(url: string): Promise<MarkBox[]> {
  let p = found.get(url);
  if (!p) { p = image(url).then(scan).catch(() => []); found.set(url, p); }
  return p;
}

const lum = (d: Uint8ClampedArray, i: number) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

function scan(im: HTMLImageElement): MarkBox[] {
  const c = document.createElement('canvas');
  c.width = c.height = SIDE;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(im, 0, 0, SIDE, SIDE);
  const d = g.getImageData(0, 0, SIDE, SIDE).data;
  // The dot's blue: bright, and far bluer than it is red or green.
  const blue = new Uint8Array(SIDE * SIDE);
  for (let p = 0, i = 0; p < blue.length; p++, i += 4) blue[p] = d[i + 2] >= 150 && d[i + 2] - d[i] >= 90 && d[i + 2] - d[i + 1] >= 45 && d[i] <= 120 ? 1 : 0;
  const boxes: MarkBox[] = [];
  const stack: number[] = [];
  for (let start = 0; start < blue.length; start++) {
    if (blue[start] !== 1) continue;
    // One patch of blue at a time (flood fill).
    let n = 0, x0 = SIDE, y0 = SIDE, x1 = 0, y1 = 0;
    blue[start] = 2; stack.push(start);
    while (stack.length) {
      const q = stack.pop()!, x = q % SIDE, y = (q / SIDE) | 0;
      n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const r of [x > 0 ? q - 1 : -1, x < SIDE - 1 ? q + 1 : -1, y > 0 ? q - SIDE : -1, y < SIDE - 1 ? q + SIDE : -1]) if (r >= 0 && blue[r] === 1) { blue[r] = 2; stack.push(r); }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, dot = Math.max(bw, bh) + 1;
    // A dot is round and solid (it fills about three quarters of its box); a stripe's broken end or a printed line is not.
    const fill = n / (bw * bh);
    if (n < 12 || dot > 80 || bw / bh > 2 || bh / bw > 2 || fill < 0.6 || fill > 0.95) continue;
    const S = dot / 0.2, cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2, left = cx - 0.498 * S, top = cy - 0.147 * S;
    const box = { x: left, y: top - 0.05 * S, w: 0.92 * S, h: 1.12 * S };
    if (box.x < 0 || box.y < 0 || box.x + box.w > SIDE || box.y + box.h > SIDE) continue;
    // The dot is the only blue in the mark's square: on blue cloth, the cloth showing between a print's letters is
    // blue too, and is not a dot.
    let around = 0, seen = 0;
    for (let y = Math.max(0, Math.round(box.y)); y < box.y + box.h; y++) for (let x = Math.max(0, Math.round(box.x)); x < box.x + box.w; x++) {
      if (x >= x0 - 1 && x <= x1 + 1 && y >= y0 - 1 && y <= y1 + 1) continue;
      seen++;
      if (blue[y * SIDE + x]) around++;
    }
    if (!seen || around / seen > 0.03) continue;
    // The cloth round it, and the A: a good share of the A's square stands out from that cloth.
    const ring = stats(d, box.x - 0.15 * S, box.y - 0.1 * S, box.w + 0.3 * S, box.h + 0.2 * S, box);
    let off = 0, all = 0;
    for (let y = Math.round(top + 0.3 * S); y < top + 0.95 * S; y++) for (let x = Math.round(left + 0.15 * S); x < left + 0.8 * S; x++) {
      all++;
      if (Math.abs(lum(d, (y * SIDE + x) * 4) - ring.mean) > 45) off++;
    }
    if (!all || off / all < 0.12) continue;
    // The cloth that covers it: from below, above or beside, whichever is most like the cloth round it.
    let best: [number, number] = [0, 1.15], score = Infinity;
    for (const [ox, oy] of [[0, 1.15], [0, -1.15], [1.15, 0], [-1.15, 0], [0, 2.3], [1.15, 1.15], [-1.15, 1.15]] as const) {
      const sx = box.x + ox * box.w, sy = box.y + oy * box.h;
      if (sx < 0 || sy < 0 || sx + box.w > SIDE || sy + box.h > SIDE) continue;
      const s = stats(d, sx, sy, box.w, box.h);
      const k = Math.abs(s.mean - ring.mean) + 2 * Math.abs(s.spread - ring.spread) + (s.blue ? 1000 : 0) + (ring.mean > 20 ? 400 * s.black : 0);
      if (k < score) { score = k; best = [ox, oy]; }
    }
    boxes.push({ x: box.x / SIDE, y: box.y / SIDE, w: box.w / SIDE, h: box.h / SIDE, dx: (best[0] * box.w) / SIDE, dy: (best[1] * box.h) / SIDE });
  }
  return boxes;

  /** Brightness (mean and spread) of a box, without `skip`; how much of it is the texture's black ground; whether any of it is the mark's blue. */
  function stats(dd: Uint8ClampedArray, bx: number, by: number, bw: number, bh: number, skip?: { x: number; y: number; w: number; h: number }) {
    let n = 0, sum = 0, sq = 0, black = 0, anyBlue = false;
    for (let y = Math.max(0, Math.round(by)); y < Math.min(SIDE, by + bh); y++) for (let x = Math.max(0, Math.round(bx)); x < Math.min(SIDE, bx + bw); x++) {
      if (skip && x >= skip.x && x < skip.x + skip.w && y >= skip.y && y < skip.y + skip.h) continue;
      const i = (y * SIDE + x) * 4, l = lum(dd, i);
      n++; sum += l; sq += l * l;
      if (dd[i] < 8 && dd[i + 1] < 8 && dd[i + 2] < 8) black++;
      if (blue[y * SIDE + x]) anyBlue = true;
    }
    const mean = n ? sum / n : 0;
    return { mean, spread: n ? Math.sqrt(Math.max(0, sq / n - mean * mean)) : 0, black: n ? black / n : 1, blue: anyBlue };
  }
}

/** The picture at `url` with these marks painted out, each with the cloth at its offset, feathered at the edges. */
export async function withoutMarks(url: string, marks: MarkBox[]): Promise<HTMLCanvasElement> {
  const im = await image(url), W = im.naturalWidth, H = im.naturalHeight;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.drawImage(im, 0, 0);
  for (const m of marks) {
    const w = Math.ceil(m.w * W), h = Math.ceil(m.h * H), f = Math.max(2, Math.round(0.1 * Math.min(w, h)));
    const patch = document.createElement('canvas');
    patch.width = w + 2 * f; patch.height = h + 2 * f;
    const pg = patch.getContext('2d')!;
    pg.drawImage(im, (m.x + m.dx) * W - f, (m.y + m.dy) * H - f, patch.width, patch.height, 0, 0, patch.width, patch.height);
    // Soft edges, so the patch melts into the cloth round it.
    pg.globalCompositeOperation = 'destination-in';
    pg.filter = `blur(${f / 2}px)`;
    pg.fillRect(f, f, w, h);
    g.drawImage(patch, m.x * W - f, m.y * H - f);
  }
  return c;
}

/**
 * Texture addresses for a saved look's model with the marks painted out of its top and layer (every version of them by
 * wear state), for a look saved with its chest mark off: the Runway and Picture mode build their models with these.
 */
export async function unmarkedTextures(lib: AssetLibrary, params: HumanParams): Promise<(file: string) => string> {
  const outfits = lib.catalog.outfits, ids = new Set<string>();
  const add = (id: string) => {
    if (!id || id === 'none' || ids.has(id)) return;
    ids.add(id);
    for (const v of Object.values(outfits.find((o) => o.id === id)?.states ?? {})) if (v) add(v);
  };
  add(params.top); add(params.jacket);
  const made = new Map<string, string>();
  for (const id of ids) {
    const o = outfits.find((x) => x.id === id), m = o?.material;
    if (!o || !m?.diffuse || !(o.slot === 'top' || o.slot === 'outer' || o.slot === 'dress')) continue;
    const marks = await findMarks(lib.textureUrl(m.diffuse));
    if (!marks.length) continue;
    for (const f of [m.diffuse, m.dye, m.normal, m.solid]) {
      if (!f || made.has(f)) continue;
      const canvas = await withoutMarks(lib.textureUrl(f), marks);
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
      if (blob) made.set(f, URL.createObjectURL(blob));
    }
  }
  return (file) => made.get(file) ?? lib.textureUrl(file);
}
