/**
 * Makeup painted into the skin overlay: lipstick, eyeshadow (deepest along the lash line, like a soft liner) and
 * blush on the cheekbones, each with soft edges. `amount` (0..1) is how much: a natural touch up to full evening
 * makeup. Shades suit the skin: rose and peach on lighter skin, berry, bronze and warm plum on deeper skin.
 * Positions are on the unmorphed base body (decimetres), from its eye and lip joints, so the paint follows every face.
 */
import { REGION, type Body } from '../garments/body';
import { smoothstep, type Vec3 } from '../math';
import type { Layer, Paint } from './overlay';

type RGB = readonly [number, number, number];
const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)) as unknown as RGB;

/** Lipstick colours: 'auto' suits the skin; the others are each a little deeper on deeper skin. */
export const LIPSTICKS = ['auto', 'red', 'nude', 'pink', 'coral', 'berry', 'plum'] as const;
export type Lipstick = (typeof LIPSTICKS)[number];
export const LIPSTICK_LABELS: Record<Lipstick, string> = { auto: 'To suit the skin', red: 'Classic red', nude: 'Nude', pink: 'Pink', coral: 'Coral', berry: 'Berry', plum: 'Plum' };
const LIP_COLOURS: Record<Exclude<Lipstick, 'auto'>, [RGB, RGB]> = {
  red: [[186, 28, 40], [150, 20, 32]], nude: [[196, 132, 118], [128, 74, 60]], pink: [[214, 92, 132], [176, 60, 100]],
  coral: [[232, 100, 84], [196, 76, 58]], berry: [[138, 34, 70], [104, 24, 52]], plum: [[110, 40, 72], [76, 28, 48]],
};

/** Eye makeup: soft shadow, smoky (darker, wider, smudged under the eye too) or winged (a bold liner flicked out). */
export const EYE_MAKEUP = ['soft', 'smoky', 'winged'] as const;
export type EyeMakeup = (typeof EYE_MAKEUP)[number];
export const EYE_MAKEUP_LABELS: Record<EyeMakeup, string> = { soft: 'Soft', smoky: 'Smoky', winged: 'Winged liner' };

/** Shades for a skin from light (0) to deep (1), with the lipstick chosen. */
export function makeupShades(depth: number, lipstick: Lipstick = 'auto') {
  return {
    lips: lipstick === 'auto' ? mix([176, 62, 82], [112, 36, 44], depth) : mix(LIP_COLOURS[lipstick][0], LIP_COLOURS[lipstick][1], depth),
    shadow: mix([128, 92, 82], [86, 54, 44], depth),
    liner: mix([46, 32, 30], [22, 14, 12], depth),
    blush: mix([226, 128, 118], [156, 74, 60], depth),
  };
}

/** The makeup layer for an amount (0 = none) and skin depth. */
export function makeupLayer(base: Body, amount: number, depth: number, lipstick: Lipstick = 'auto', eyes: EyeMakeup = 'soft'): Layer | undefined {
  if (amount <= 0.01) return undefined;
  // Strength rises quickly at first, so a little makeup already shows; deeper skin takes more of the blush to show.
  const s = makeupShades(depth, lipstick), a = Math.min(1, Math.sqrt(amount)), blush = 0.38 + 0.2 * depth;
  // Landmarks on the base face (decimetres): the eyes, the line between the lips and the mouth's corners.
  const eye = base.joint('eye.L____head'), lidTop = base.joint('orbicularis03.L____tail')[1];
  const ex = Math.abs(eye[0]), ey = eye[1];
  const mouthY = 6.642, corner = 0.212;
  const lens = (x: number, h: number, pow: number) => h * Math.max(0, 1 - (x / corner) ** 2) ** pow;
  const over = (dst: Paint, rgb: RGB, alpha: number): Paint => {
    if (alpha <= 0.002) return dst;
    if (!dst) return [rgb[0], rgb[1], rgb[2], alpha];
    const out = alpha + dst[3] * (1 - alpha);
    return [0, 1, 2].map((i) => (rgb[i] * alpha + dst[i] * dst[3] * (1 - alpha)) / out).concat(out) as unknown as Paint;
  };
  return {
    key: `makeup:${a.toFixed(2)}:${depth.toFixed(2)}:${lipstick}:${eyes}`,
    bounds: [-0.75, 6.4, 1.1, 0.75, 7.6, 99],
    regions: [REGION.head],
    paint(p: Vec3): Paint {
      const x = Math.abs(p[0]), y = p[1];
      let out: Paint = null;
      // Blush: a soft oval high on each cheek, swept up towards the ear.
      const bx = (x - 0.43) / 0.21, by = (y - 6.95 - (x - 0.43) * 0.3) / 0.13;
      out = over(out, s.blush, (1 - smoothstep(0, 1.1, Math.hypot(bx, by))) * blush * a);
      // Eyeshadow on the upper lid, darkest at the lashes and fading up to the brow bone.
      const smoky = eyes === 'smoky', winged = eyes === 'winged', reach = smoky ? 0.23 : 0.2, dx = (x - ex) / reach;
      if (Math.abs(dx) < 1 && y > ey - 0.01 && p[2] > 1.2) {
        const top = lidTop + (smoky ? 0.13 : 0.1) * (1 - dx * dx) + 0.02, lid = ey + 0.035 * (1 - dx * dx);
        if (y < top) {
          const up = (y - lid) / (top - lid), sides = 1 - smoothstep(0.75, 1, Math.abs(dx));
          out = over(out, smoky ? mix(s.shadow, s.liner, 0.55) : s.shadow, (1 - smoothstep(smoky ? 0.3 : 0.15, 1, up)) * sides * (smoky ? 0.92 : 0.72) * a);
          out = over(out, s.liner, (1 - smoothstep(0, winged || smoky ? 0.32 : 0.22, Math.abs(up - 0.02))) * sides * (winged || smoky ? 0.95 : 0.7) * a);
        }
      }
      // Smoky: the shadow smudged along the lower lash line too.
      if (smoky && Math.abs(dx) < 0.95 && p[2] > 1.2) {
        const low = ey - 0.035 * (1 - dx * dx) - 0.012, d = y - low;
        if (d > -0.05 && d < 0.02) out = over(out, mix(s.shadow, s.liner, 0.6), (1 - smoothstep(0, 0.045, Math.abs(d + 0.008))) * (1 - smoothstep(0.6, 0.95, Math.abs(dx))) * 0.7 * a);
      }
      // Winged liner: from the outer corner of the lash line, a tapering flick out and up towards the brow's tail.
      if (winged && p[2] > 1.15) {
        const t = (x - (ex + reach * 0.78)) / 0.13;
        if (t > -0.15 && t < 1) {
          const lineY = ey + 0.012 + 0.07 * Math.max(0, t), half = 0.016 * (1 - Math.max(0, t)) + 0.003;
          out = over(out, s.liner, (1 - smoothstep(half * 0.6, half, Math.abs(y - lineY))) * 0.95 * a);
        }
      }
      // Lipstick: the upper and lower lips, edges soft, front-facing skin only (not inside the mouth).
      if (x < corner && p[2] > 1.38) {
        const dy = y - mouthY, edge = dy >= 0 ? lens(x, 0.072, 0.55) * (1 - 0.18 * Math.exp(-((x / 0.04) ** 2))) : lens(x, 0.118, 0.62);
        const inside = 1 - smoothstep(-0.008, 0.008, Math.abs(dy) - edge);
        out = over(out, s.lips, inside * (0.4 + 0.5 * a));
      }
      return out;
    },
  };
}
