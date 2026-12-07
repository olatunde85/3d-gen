/**
 * Surfaces for the venue sets (the mansion and the bank), painted in code when a set is built: marble, wood, stone,
 * grass, tiles, fabric and the rest. Each is a colour map and, where the surface has relief, a normal map made from
 * its height, both seamless so they repeat across a floor or a wall. Nothing is downloaded.
 *
 * Painting needs a canvas: where there's none (Node, measuring a set's floor plan), surfaces come without maps.
 */
import * as THREE from 'three';

export const SURFACES = [
  'marble', 'marble-grey', 'marble-black', 'marble-check', 'travertine', 'oak', 'walnut', 'parquet', 'paving', 'cobble',
  'grass', 'plaster', 'stucco', 'pool-tile', 'pool-floor', 'ashlar', 'carpet-red', 'carpet-blue', 'carpet-sand', 'asphalt',
  'gravel', 'roof', 'leaves', 'hedge', 'concrete', 'brushed', 'water', 'linen', 'velvet', 'leather', 'tile-white', 'deck',
  'books', 'brick',
] as const;
export type Surface = typeof SURFACES[number];

/** How many metres one repeat of each surface covers. */
export const TILE: Record<Surface, number> = {
  marble: 1.6, 'marble-grey': 1.6, 'marble-black': 1.6, 'marble-check': 1.8, travertine: 2, oak: 2.4, walnut: 2.4, parquet: 1.2,
  paving: 2.4, cobble: 1.5, grass: 3, plaster: 2.5, stucco: 2.5, 'pool-tile': .8, 'pool-floor': 1.2, ashlar: 3.6,
  'carpet-red': 2, 'carpet-blue': 2, 'carpet-sand': 2, asphalt: 4, gravel: 1.5, roof: 2, leaves: 1.2, hedge: 1.4, concrete: 3,
  brushed: 1, water: 3, linen: .8, velvet: .8, leather: .7, 'tile-white': .9, deck: 2.4, books: 1, brick: 1.6,
};

/** A small seeded random source: the same set is painted the same way every time. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0;let t = a;t = Math.imul(t ^ (t >>> 15), t | 1);t ^= t + Math.imul(t ^ (t >>> 7), t | 61);return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Tileable value noise on an n×n lattice, sampled at (x, y) in 0..1. */
function lattice(n: number, rand: () => number) {
  const v = new Float32Array(n * n).map(() => rand());
  const s = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => {
    const fx = (((x % 1) + 1) % 1) * n, fy = (((y % 1) + 1) % 1) * n, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = s(fx - x0), ty = s(fy - y0);
    const at = (i: number, j: number) => v[((j % n) * n) + (i % n)];
    const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  };
}
/** Fractal noise, seamless over 0..1. */
function fbm(rand: () => number, base = 4, octaves = 5) {
  const layers = Array.from({ length: octaves }, (_, i) => lattice(base << i, rand));
  return (x: number, y: number) => { let sum = 0, amp = .5, norm = 0;for (const l of layers) { sum += l(x, y) * amp;norm += amp;amp *= .5; }return sum / norm; };
}

const hex = (c: string) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));

interface Painted { color: Float32Array; height: Float32Array }
/** Paints one surface: an RGB colour (0..255) and a height (0..1) for every pixel of an n×n tile. */
function paint(kind: Surface, n: number): Painted {
  const color = new Float32Array(n * n * 3), height = new Float32Array(n * n).fill(.5);
  const rand = seeded(kind.split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7));
  const set = (i: number, rgb: number[], h = .5) => { color[i * 3] = rgb[0];color[i * 3 + 1] = rgb[1];color[i * 3 + 2] = rgb[2];height[i] = h; };
  const each = (fn: (u: number, v: number, i: number) => void) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) fn(x / n, y / n, y * n + x); };
  const marble = (base: string, vein: string, warm: string, veinStrength: number, scale = 1) => {
    const warp = fbm(rand, 3, 5), detail = fbm(rand, 8, 4), cloud = fbm(rand, 2, 4);
    const b = hex(base), v = hex(vein), w = hex(warm);
    each((u, t, i) => {
      // Veins: thin bright or dark lines where a warped sine crosses zero.
      const q = warp(u, t) * 6 * scale, line = Math.abs(Math.sin((u * 2 + t * 1.3) * Math.PI * 2 + q * 2.4));
      const fine = Math.abs(Math.sin((u * 5 - t * 3) * Math.PI * 2 + detail(u, t) * 9));
      const veins = Math.pow(1 - line, 18) * veinStrength + Math.pow(1 - fine, 40) * veinStrength * .45;
      let c = mix(b, w, cloud(u, t) * .55);c = mix(c, v, clamp(veins));
      set(i, c.map((x) => x * (.96 + detail(u, t) * .08)), .5);
    });
  };
  switch (kind) {
    case 'marble': marble('#ecebe6', '#8d8a86', '#f4efe6', .9);break;
    case 'marble-grey': marble('#b9b8b4', '#5f5e5c', '#cfcbc4', .8);break;
    case 'marble-black': marble('#1d1d1f', '#c9c4ba', '#2a2826', .85, 1.2);break;
    case 'marble-check': {
      // Black and white marble squares, eight to a repeat, with fine grout lines.
      const warp = fbm(rand, 3, 5), cloud = fbm(rand, 2, 4), w = hex('#ebe9e3'), k = hex('#232325'), vw = hex('#9b968f'), vk = hex('#bdb7ad');
      each((u, t, i) => {
        const cx = Math.floor(u * 4), cy = Math.floor(t * 4), dark = (cx + cy) % 2 === 1, gx = (u * 4) % 1, gy = (t * 4) % 1;
        const grout = Math.min(gx, 1 - gx, gy, 1 - gy) < .008;
        const q = warp(u, t) * 6, vein = Math.pow(1 - Math.abs(Math.sin((u + t * 1.7) * Math.PI * 6 + q * 2.4)), 22);
        let c = dark ? mix(k, hex('#34322f'), cloud(u, t)) : mix(w, hex('#f6f2ea'), cloud(u, t));c = mix(c, dark ? vk : vw, vein * .8);
        set(i, grout ? [120, 116, 110] : c, grout ? .2 : .55);
      });
      break;
    }
    case 'travertine': {
      const band = fbm(rand, 3, 5), pit = fbm(rand, 16, 3), b = hex('#d8ccb6'), d = hex('#bfae92');
      each((u, t, i) => {
        // Stone slabs 2 across, with horizontal banding and small pits.
        const gx = (u * 2) % 1, gy = (t * 3) % 1, joint = Math.min(gx, 1 - gx) < .006 || Math.min(gy, 1 - gy) < .009;
        const banding = Math.sin((t * 18 + band(u, t) * 3) * Math.PI) * .5 + .5, pits = pit(u, t) > .74;
        const c = mix(b, d, banding * .45 + (pits ? .35 : 0));set(i, joint ? [150, 140, 122] : c, joint ? .2 : pits ? .35 : .55);
      });
      break;
    }
    case 'oak': case 'walnut': case 'deck': {
      // Long boards with grain, joints at staggered ends.
      const grain = fbm(rand, 4, 5), b = hex(kind === 'oak' ? '#b88c5e' : kind === 'walnut' ? '#6a4a33' : '#9b7a58'), d = hex(kind === 'oak' ? '#8e6640' : kind === 'walnut' ? '#4a3222' : '#6f5338');
      const boards = kind === 'deck' ? 8 : 10, offsets = Array.from({ length: boards }, () => rand()), tints = Array.from({ length: boards }, () => .85 + rand() * .3);
      each((u, t, i) => {
        const row = Math.floor(t * boards), along = (u + offsets[row]) % 1, gy = (t * boards) % 1;
        const gap = Math.min(gy, 1 - gy) < (kind === 'deck' ? .06 : .02) || Math.min(along, 1 - along) < .003;
        const g = grain(along * .25 + row * .13, gy * .3) , rings = Math.sin((g * 30 + gy * 2) * Math.PI) * .5 + .5;
        const c = mix(b, d, rings * .55).map((x) => x * tints[row]);set(i, gap ? c.map((x) => x * .45) : c, gap ? .15 : .5 + rings * .05);
      });
      break;
    }
    case 'parquet': {
      // Herringbone: blocks of 4 slats, alternating direction.
      const grain = fbm(rand, 8, 4), b = hex('#a77a4e'), d = hex('#7a5433');
      each((u, t, i) => {
        const x = u * 8, y = t * 8, cell = (Math.floor(x) + Math.floor(y)) % 2, a = cell ? x : y, s = (cell ? y : x) % 1;
        const slat = Math.floor((cell ? y : x) * 4) % 4, edge = Math.min(s * 4 % 1, 1 - (s * 4 % 1)) < .05 || Math.min(a % 1, 1 - a % 1) < .02;
        const g = grain(u + slat * .1, t), tone = .85 + ((slat * 37 + Math.floor(x) * 11 + Math.floor(y) * 7) % 10) / 33;
        const c = mix(b, d, Math.sin((g * 18 + a * 3) * Math.PI) * .25 + .3).map((v) => v * tone);set(i, edge ? c.map((v) => v * .55) : c, edge ? .3 : .5);
      });
      break;
    }
    case 'paving': case 'ashlar': case 'brick': case 'cobble': {
      // Stone blocks in running bond; each block its own tone, with chipped edges and mortar.
      const rows = kind === 'paving' ? 4 : kind === 'ashlar' ? 6 : kind === 'brick' ? 12 : 8, cols = kind === 'paving' ? 3 : kind === 'ashlar' ? 3 : kind === 'brick' ? 6 : 6;
      const n1 = fbm(rand, 8, 5), n2 = fbm(rand, 32, 3), tones = Array.from({ length: rows * cols * 2 }, () => rand());
      const b = hex(kind === 'paving' ? '#cbbfa8' : kind === 'ashlar' ? '#d9cfbd' : kind === 'brick' ? '#9a5a43' : '#8f8a82'), d = hex(kind === 'paving' ? '#a99b82' : kind === 'ashlar' ? '#bcae95' : kind === 'brick' ? '#6e3b2c' : '#6b665f');
      const mortar = kind === 'brick' ? [196, 186, 170] : kind === 'cobble' ? [80, 76, 70] : [168, 158, 140];
      each((u, t, i) => {
        const r = Math.floor(t * rows), shift = r % 2 ? .5 / cols : 0, cu = (u + shift) % 1, c = Math.floor(cu * cols), gx = (cu * cols) % 1, gy = (t * rows) % 1;
        const rough = n2(u, t) * .06, edge = Math.min(gx * cols / rows * (kind === 'brick' ? 2 : 1), (1 - gx) * cols / rows * (kind === 'brick' ? 2 : 1), gy, 1 - gy);
        const joint = edge < (kind === 'cobble' ? .12 : .035) + rough;
        const tone = tones[(r * cols + c) % tones.length], col = mix(b, d, tone * .6 + n1(u, t) * .4).map((v) => v * (.94 + n2(u, t) * .12));
        const bevel = kind === 'cobble' ? Math.sqrt(clamp(edge * 4)) : clamp(edge * 12);
        set(i, joint ? mortar.map((v) => v * (.9 + n2(u, t) * .2)) : col, joint ? .1 : .35 + bevel * .3 + n2(u, t) * .1);
      });
      break;
    }
    case 'grass': {
      const n1 = fbm(rand, 4, 5), n2 = fbm(rand, 64, 2), b = hex('#5f8a3e'), d = hex('#3f6a2c'), y = hex('#8aa556');
      each((u, t, i) => { const blades = n2(u, t), patch = n1(u, t);set(i, mix(mix(d, b, blades), y, clamp((patch - .55) * 2.2)).map((v) => v * (.85 + blades * .3)), blades); });
      break;
    }
    case 'leaves': case 'hedge': {
      const n1 = fbm(rand, 16, 4), n2 = fbm(rand, 4, 4), b = hex(kind === 'hedge' ? '#3d6b33' : '#4f7f3a'), d = hex('#24411f'), l = hex('#7ea35a');
      each((u, t, i) => { const leaf = n1(u, t), shade = n2(u, t);set(i, mix(mix(d, b, leaf), l, clamp((leaf - .62) * 3)).map((v) => v * (.8 + shade * .4)), leaf); });
      break;
    }
    case 'plaster': case 'stucco': case 'concrete': {
      const n1 = fbm(rand, 6, 5), n2 = fbm(rand, 48, 2), b = hex(kind === 'plaster' ? '#f2efe8' : kind === 'stucco' ? '#efe6d6' : '#a8a7a2');
      each((u, t, i) => { const v = n1(u, t) * .5 + n2(u, t) * .5;set(i, b.map((x) => x * (.94 + v * .1 - (kind === 'concrete' ? n2(u, t) * .06 : 0))), v * (kind === 'stucco' ? 1 : .4)); });
      break;
    }
    case 'pool-tile': case 'tile-white': {
      // Small square mosaic tiles, each a little different, with grout.
      const k = kind === 'pool-tile' ? 10 : 6, tones = Array.from({ length: k * k }, () => rand()), b = hex(kind === 'pool-tile' ? '#3aa7c2' : '#f2f1ec'), d = hex(kind === 'pool-tile' ? '#1f7d9e' : '#dcdad3');
      each((u, t, i) => { const gx = (u * k) % 1, gy = (t * k) % 1, grout = Math.min(gx, 1 - gx, gy, 1 - gy) < .06, tone = tones[Math.floor(t * k) * k + Math.floor(u * k)];
        set(i, grout ? (kind === 'pool-tile' ? [200, 228, 232] : [190, 188, 182]) : mix(b, d, tone * .7), grout ? .2 : .55); });
      break;
    }
    case 'pool-floor': {
      const n1 = fbm(rand, 4, 4), b = hex('#6cc7d8'), d = hex('#3d9fbe');
      each((u, t, i) => { const gx = (u * 4) % 1, gy = (t * 4) % 1, grout = Math.min(gx, 1 - gx, gy, 1 - gy) < .02;set(i, grout ? [170, 220, 228] : mix(b, d, n1(u, t)), grout ? .3 : .5); });
      break;
    }
    case 'carpet-red': case 'carpet-blue': case 'carpet-sand': {
      // A woven rug: a border, a field and a central medallion, with pile noise.
      const pile = fbm(rand, 64, 2), field = hex(kind === 'carpet-red' ? '#7d2a2c' : kind === 'carpet-blue' ? '#25385a' : '#c8b796'), border = hex(kind === 'carpet-red' ? '#c9a46a' : kind === 'carpet-blue' ? '#b8995e' : '#6d5a44'), motif = hex(kind === 'carpet-red' ? '#2c3a5a' : kind === 'carpet-blue' ? '#7b2f2f' : '#8e7558');
      each((u, t, i) => {
        const edge = Math.min(u, 1 - u, t, 1 - t), cx = u - .5, cy = t - .5, r = Math.hypot(cx * 1.3, cy);
        let c = field;
        if (edge < .08) c = border;else if (edge < .1) c = motif;else if (edge < .12) c = border;
        else if (r < .2 && (Math.cos(Math.atan2(cy, cx) * 8) * .04 + .16 > r)) c = border;else if (r < .26 && r > .23) c = motif;
        else if ((Math.sin(u * 60) * Math.sin(t * 60)) > .85) c = mix(field, motif, .5);
        set(i, c.map((x) => x * (.88 + pile(u, t) * .24)), pile(u, t));
      });
      break;
    }
    case 'asphalt': case 'gravel': case 'roof': {
      const n1 = fbm(rand, 64, 3), n2 = fbm(rand, 4, 4), b = hex(kind === 'asphalt' ? '#4b4e50' : kind === 'gravel' ? '#a39d90' : '#6e6a64');
      each((u, t, i) => { const g = n1(u, t), speck = rand() > .985;set(i, speck ? [190, 186, 176] : b.map((x) => x * (.8 + g * .35 + n2(u, t) * .1)), g); });
      break;
    }
    case 'brushed': {
      const n1 = fbm(rand, 128, 2), streaks = lattice(256, rand);
      each((u, t, i) => { const s = streaks(u * .02, t) * .5 + n1(u * .1, t) * .5;set(i, [200 + s * 30, 200 + s * 30, 204 + s * 30], s); });
      break;
    }
    case 'water': {
      // Ripples for the water's normal map; the colour comes from the material.
      const n1 = fbm(rand, 6, 5), n2 = fbm(rand, 16, 3);
      each((u, t, i) => set(i, [255, 255, 255], n1(u, t) * .7 + n2(u, t) * .3));
      break;
    }
    case 'linen': case 'velvet': case 'leather': {
      const n1 = fbm(rand, 128, 2), n2 = fbm(rand, 8, 3);
      each((u, t, i) => { const w = kind === 'linen' ? (Math.sin(u * n * 1.6) * Math.sin(t * n * 1.6)) * .5 + .5 : n1(u, t);
        const v = kind === 'leather' ? n1(u, t) * .6 + n2(u, t) * .4 : w * .5 + n2(u, t) * .5;set(i, [255, 255, 255].map((x) => x * (.86 + v * .14)), v); });
      break;
    }
    case 'books': {
      // Shelf rows of book spines (colour comes from the map, used as-is).
      const spines = ['#7b2d26', '#2c4a6b', '#3d5a3a', '#a8874e', '#5c2f4a', '#d9d0bd', '#28282a', '#8a4b2a', '#4e6e83', '#b5a37c'].map(hex);
      const rows = 4, widths: number[][] = [];
      for (let r = 0; r < rows; r++) { const w: number[] = [];let x = 0;while (x < 1) { const s = .015 + rand() * .025;w.push(s);x += s; }widths.push(w); }
      const pick = widths.map((w) => w.map(() => ({ c: spines[Math.floor(rand() * spines.length)], h: .7 + rand() * .28 })));
      each((u, t, i) => {
        const r = Math.floor(t * rows), local = (t * rows) % 1, w = widths[r];let x = 0, k = 0;while (k < w.length - 1 && x + w[k] < u) { x += w[k];k++; }
        const book = pick[r][k], top = 1 - book.h, inBook = local > top && local < .97, edge = (u - x) / w[k];
        const band = Math.abs(local - (top + book.h * .25)) < .02 || Math.abs(local - (top + book.h * .8)) < .015;
        set(i, inBook ? (band ? [200, 170, 90] : book.c.map((v) => v * (.8 + Math.sin(edge * Math.PI) * .3))) : [40, 30, 24], inBook ? .6 : .1);
      });
      break;
    }
  }
  return { color, height };
}

/** Painted surfaces stay cached for the page; disposing them frees only their GPU copies. */
const cache = new Map<Surface, { map?: THREE.Texture; normal?: THREE.Texture }>();
const canPaint = () => typeof document !== 'undefined' && typeof document.createElement === 'function';
/** Relief strength of each surface's normal map (0 means none). */
const RELIEF: Partial<Record<Surface, number>> = {
  paving: 3, ashlar: 2.5, cobble: 4, brick: 3, travertine: 1.2, 'marble-check': 1, oak: 1.2, walnut: 1.2, deck: 2, parquet: 1.2, grass: 1.5,
  leaves: 3, hedge: 3, stucco: 1.5, 'pool-tile': 1.5, 'tile-white': 1.5, 'pool-floor': .8, 'carpet-red': 1, 'carpet-blue': 1, 'carpet-sand': 1,
  asphalt: 1, gravel: 2.5, roof: 1.5, water: 2.2, linen: .8, velvet: .6, leather: 1, concrete: .6, plaster: .3, books: 2,
};
/** The colour and normal maps of a surface, painted once per page. */
export function surfaceMaps(kind: Surface): { map?: THREE.Texture; normal?: THREE.Texture } {
  const known = cache.get(kind);if (known) return known;
  if (!canPaint()) { const none = {};cache.set(kind, none);return none; }
  const n = kind === 'grass' || kind === 'books' ? 512 : kind === 'water' ? 256 : 512, { color, height } = paint(kind, n);
  const canvas = (fill: (data: Uint8ClampedArray) => void) => {
    const c = document.createElement('canvas');c.width = c.height = n;const ctx = c.getContext('2d')!;const image = ctx.createImageData(n, n);fill(image.data);ctx.putImageData(image, 0, 0);return c;
  };
  const colour = kind === 'water' ? undefined : canvas((d) => { for (let i = 0; i < n * n; i++) { d[i * 4] = color[i * 3];d[i * 4 + 1] = color[i * 3 + 1];d[i * 4 + 2] = color[i * 3 + 2];d[i * 4 + 3] = 255; } });
  const strength = RELIEF[kind] ?? 0;
  const relief = strength ? canvas((d) => {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const h = (i: number, j: number) => height[((j + n) % n) * n + ((i + n) % n)];
      const dx = (h(x + 1, y) - h(x - 1, y)) * strength, dy = (h(x, y + 1) - h(x, y - 1)) * strength, len = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
      d[i] = (-dx / len * .5 + .5) * 255;d[i + 1] = (dy / len * .5 + .5) * 255;d[i + 2] = (1 / len * .5 + .5) * 255;d[i + 3] = 255;
    }
  }) : undefined;
  const texture = (c: HTMLCanvasElement, srgb: boolean) => { const t = new THREE.CanvasTexture(c);t.wrapS = t.wrapT = THREE.RepeatWrapping;t.anisotropy = 8;if (srgb) t.colorSpace = THREE.SRGBColorSpace;return t; };
  const maps = { ...(colour ? { map: texture(colour, true) } : {}), ...(relief ? { normal: texture(relief, false) } : {}) };
  cache.set(kind, maps);return maps;
}
