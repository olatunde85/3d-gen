/**
 * How far out from straight down a character's arms hang at rest in Ara's animations, so its hands clear its body.
 * Ara's own bodies hang them 10 degrees out; a broad or bulky body (a cartoon in a hoodie, armour, a big belly) needs
 * more, or its hands sink into its hips as it walks. Measured from the skinned body in Ara's space (metres, Y up,
 * the character's left towards +X, facing +Z).
 */
import type { RigBone } from './rig';

/** The angle Ara's bodies use. */
export const ARM_HANG = 10;
/** The most the arms are turned out; and the least worth changing (Ara's own characters, gowns aside, need under it). */
const MOST = 30, LEAST = 14;

export function armHangFor(bones: readonly RigBone[], positions: ArrayLike<number>, joints: ArrayLike<number>, weights: ArrayLike<number>): number {
  const index = new Map(bones.map((b, i) => [b.name, i]));
  const n = positions.length / 3;
  // Each vertex's strongest bone.
  const owner = new Int32Array(n).fill(-1);
  for (let v = 0; v < n; v++) {
    let best = 0;
    for (let k = 0; k < 4; k++) if (weights[v * 4 + k] > best) { best = weights[v * 4 + k];owner[v] = joints[v * 4 + k]; }
  }
  // The body the hands must clear is the trunk: the hips, spine and neck (a hoodie, armour, a belly). Skin on the arms
  // and shoulders moves with them (sleeves), and skirts and gowns are skinned to the legs, which hands pass in front of.
  const trunk = bones.map((b) => /^(Hips|Spine\d*|Neck)$/.test(b.name));
  let hang = ARM_HANG;
  for (const [side, s] of [['Left', 1], ['Right', -1]] as const) {
    const a = index.get(`${side}Arm`), f = index.get(`${side}ForeArm`), h = index.get(`${side}Hand`);
    if (a === undefined || f === undefined || h === undefined) continue;
    const S = bones[a].head, E = bones[f].head, W = bones[h].head;
    const upper = Math.hypot(E[0] - S[0], E[1] - S[1], E[2] - S[2]), fore = Math.hypot(W[0] - E[0], W[1] - E[1], W[2] - E[2]);
    if (!upper || !fore) continue;
    const reach = upper + fore * 1.35;
    // The forearm's thickness: the middle distance of its skin from its bone.
    const ds: number[] = [];
    for (let v = 0; v < n; v++) {
      if (owner[v] !== f) continue;
      const p = [positions[v * 3] - E[0], positions[v * 3 + 1] - E[1], positions[v * 3 + 2] - E[2]];
      const t = Math.max(0, Math.min(1, (p[0] * (W[0] - E[0]) + p[1] * (W[1] - E[1]) + p[2] * (W[2] - E[2])) / (fore * fore)));
      ds.push(Math.hypot(p[0] - t * (W[0] - E[0]), p[1] - t * (W[1] - E[1]), p[2] - t * (W[2] - E[2])));
    }
    ds.sort((x, y) => x - y);
    const r = ds.length ? ds[ds.length >> 1] : fore * 0.15;
    // The body's outline on this side: how far out it reaches in each 2 cm cell of height and depth.
    const cell = 0.02, lo = S[1] - reach - cell, rows = Math.ceil((reach + 2 * cell) / cell), cols = 40, z0 = S[2] - cols * cell / 2;
    const out = new Float32Array(rows * cols).fill(-Infinity);
    for (let v = 0; v < n; v++) {
      if (owner[v] < 0 || !trunk[owner[v]]) continue;
      const row = Math.floor((positions[v * 3 + 1] - lo) / cell), col = Math.floor((positions[v * 3 + 2] - z0) / cell);
      if (row < 0 || row >= rows || col < 0 || col >= cols) continue;
      const x = positions[v * 3] * s;
      if (x > out[row * cols + col]) out[row * cols + col] = x;
    }
    // The least angle at which the forearm and hand (where they meet the hips) stay half their thickness outside the
    // body. (Their surface may brush it: clothes give, and Ara's own characters' sleeves touch their sides.)
    const clear = (deg: number) => {
      const a = deg * Math.PI / 180, d = [s * Math.sin(a), -Math.cos(a), 0.04], len = Math.hypot(d[0], d[1], d[2]);
      for (let i = 0; i <= 10; i++) {
        const t = upper + (reach - upper) * i / 10, x = (S[0] + d[0] / len * t) * s, y = S[1] + d[1] / len * t, z = S[2] + d[2] / len * t;
        const row = Math.floor((y - lo) / cell), span = Math.ceil(r / cell);
        for (let c = Math.floor((z - z0) / cell) - span; c <= Math.floor((z - z0) / cell) + span; c++) {
          if (row < 0 || row >= rows || c < 0 || c >= cols) continue;
          if (out[row * cols + c] > x - r / 2) return false;
        }
      }
      return true;
    };
    let deg = ARM_HANG;
    while (deg < MOST && !clear(deg)) deg++;
    hang = Math.max(hang, deg);
  }
  return hang < LEAST ? ARM_HANG : hang;
}
