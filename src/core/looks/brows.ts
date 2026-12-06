/**
 * Shaved eyebrows: one or two slits through the outer part of each brow, or the brows shaved off, leaving a faint
 * stubble shadow where they grew (painted into the skin overlay).
 */
import { REGION, type Body } from '../garments/body';
import type { PolyMesh } from '../geometry';
import { smoothstep, type Vec3 } from '../math';
import type { Layer, Paint } from './overlay';

export const BROW_SHAVES = ['none', 'slit', 'double-slit', 'shaved'] as const;
export type BrowShave = (typeof BROW_SHAVES)[number];
export const BROW_SHAVE_LABELS: Record<BrowShave, string> = { none: 'Not shaved', slit: 'One slit', 'double-slit': 'Two slits', shaved: 'Shaved off' };

/** Where the slits go along each brow, from its inner end (0, by the nose) to its tail (1). */
const SLITS: Record<'slit' | 'double-slit', [number, number][]> = { slit: [[0.62, 0.71]], 'double-slit': [[0.55, 0.615], [0.69, 0.755]] };

/** Which faces of the eyebrow mesh to keep: those outside the slits, judged along each brow separately. */
export function browSlitFaces(m: PolyMesh, shave: BrowShave): (f: number) => boolean {
  if (shave !== 'slit' && shave !== 'double-slit') return () => true;
  const n = m.faceSizes.length, cx = new Float32Array(n);
  for (let f = 0, c = 0; f < n; c += m.faceSizes[f++]) {
    let x = 0;for (let k = 0; k < m.faceSizes[f]; k++) x += m.positions[m.faceVerts[c + k] * 3];
    cx[f] = x / m.faceSizes[f];
  }
  // Each brow's extent across the face (by |x|), left and right apart.
  const span = [[Infinity, -Infinity], [Infinity, -Infinity]];
  for (const x of cx) { const s = span[x < 0 ? 1 : 0], a = Math.abs(x);s[0] = Math.min(s[0], a);s[1] = Math.max(s[1], a); }
  return (f) => {
    const s = span[cx[f] < 0 ? 1 : 0], t = (Math.abs(cx[f]) - s[0]) / (s[1] - s[0] || 1);
    return !SLITS[shave].some(([lo, hi]) => t > lo && t < hi);
  };
}

/** A faint stubble shadow where shaved-off brows grew. */
export function browStubbleLayer(base: Body, colour: string): Layer {
  const n = parseInt(colour.slice(1), 16), rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const eye = base.joint('eye.L____head'), lidTop = base.joint('orbicularis03.L____tail')[1];
  const ex = Math.abs(eye[0]);
  const speck = (p: Vec3) => { const v = Math.sin(p[0] * 913.1 + p[1] * 471.7 + p[2] * 289.3) * 43758.5;return v - Math.floor(v); };
  return {
    key: `brow-stubble:${colour}`,
    bounds: [-0.7, 7.3, 1.0, 0.7, 7.8, 99],
    regions: [REGION.head],
    paint(p: Vec3): Paint {
      const x = Math.abs(p[0]), t = (x - (ex - 0.2)) / 0.42;
      if (t < 0 || t > 1 || p[2] < 1.2) return null;
      // The brow's line: rising from the inner end to an arch two-thirds along, then down to the tail.
      const mid = lidTop + 0.005 + 0.04 * Math.sin(Math.min(1, t / 0.68) * Math.PI / 2) - (t > 0.68 ? 0.06 * (t - 0.68) / 0.32 : 0);
      const half = 0.03 * (1 - 0.5 * t), edge = 1 - smoothstep(half * 0.5, half, Math.abs(p[1] - mid));
      const a = edge * (1 - smoothstep(0.85, 1, t)) * (1 - smoothstep(0, 0.06, -t + 0.06)) * (0.08 + 0.14 * speck(p));
      return a > 0.01 ? [rgb[0], rgb[1], rgb[2], a] : null;
    },
  };
}

/**
 * Whether the brows grow as hair in the beard's colour: with a grey or white beard (light, with little colour), brows
 * go grey too, which the eyebrow pictures (dark hairs) can't show.
 */
export function greyBrows(p: { eyebrows: string; browShave?: string; beardColor?: string }): boolean {
  if (p.eyebrows === 'none' || p.browShave === 'shaved' || !p.beardColor) return false;
  const n = parseInt(p.beardColor.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return lum > 0.55 && Math.max(...c) - Math.min(...c) < 0.15;
}
