import { REGION } from './garments/body';

/**
 * A leg's radii (metres) along its bones: at the hip, a third and two thirds of the way down the thigh, the knee,
 * a third and two thirds of the way down the shin, and the ankle.
 */
export type LegRadii = number[];

/**
 * The legs' radii round their bones, for keeping a skirt off them as they move (see three/skirt-legs.ts), at the points
 * of LegRadii: each the distance from the bone that 95% of the skin there lies within (85% at the top of the thigh,
 * where the seat lies beside it), so the cones between them take in the knee's front and the calf. `coords` are the
 * body's points (decimetres), `regions` their body regions and `joint` a joint's position by name.
 */
export function legRadii(coords: Float32Array, regions: Uint8Array, joint: (name: string) => number[]): { L: LegRadii; R: LegRadii } {
  const one = (side: 'L' | 'R'): LegRadii => {
    const hip = joint(`upperleg01.${side}____head`), knee = joint(`lowerleg01.${side}____head`), ankle = joint(`foot.${side}____head`);
    const bins: number[][] = Array.from({ length: 7 }, () => []);
    // Distance from a segment and how far along it a point lies.
    const along = (p: number[], a: number[], b: number[]) => {
      const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
      const t = (ab[0] * ap[0] + ab[1] * ap[1] + ab[2] * ap[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1);
      return { t, d: Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t) };
    };
    const sign = side === 'L' ? 1 : -1;
    for (let v = 0; v < regions.length; v++) {
      const r = regions[v];
      if ((r !== REGION.upperleg && r !== REGION.lowerleg) || Math.sign(coords[v * 3]) !== sign) continue;
      const p = [coords[v * 3], coords[v * 3 + 1], coords[v * 3 + 2]];
      const th = along(p, hip, knee), sh = along(p, knee, ankle);
      if (r === REGION.upperleg) {
        if (th.t > 0.15 && th.t < 0.35) bins[0].push(th.d);
        for (const k of [1, 2]) if (Math.abs(th.t - k / 3) < 1 / 6) bins[k].push(th.d);
        if (th.t > 0.85 && th.t < 1) bins[3].push(th.d);
      } else {
        if (sh.t > 0 && sh.t < 0.15) bins[3].push(sh.d);
        for (const k of [1, 2]) if (Math.abs(sh.t - k / 3) < 1 / 6) bins[3 + k].push(sh.d);
        if (sh.t > 0.8 && sh.t < 0.95) bins[6].push(sh.d);
      }
    }
    return bins.map((l, k) => (l.length ? l.sort((a, b) => a - b)[Math.floor(l.length * (k ? 0.95 : 0.85))] * 0.1 : 0));
  };
  return { L: one('L'), R: one('R') };
}
