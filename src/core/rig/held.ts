/**
 * Hands that hold something long and rigid as part of the model (a sword, a staff, a rifle), as Ara's rigger skins it
 * and as models from other tools often have it: surface that moves with the hand alone, reaching well past the
 * fingertips. Ara relaxes the arms before an animation plays (rig/arm-hang) and turns the hands with them; a blade
 * held at an angle would swing up, so such a hand keeps the angle it was modelled at to the forearm instead.
 * Measured from the skinned body in Ara's space (metres, Y up).
 */
import type { RigBone } from './rig';

export function heldItemsFor(bones: readonly RigBone[], positions: ArrayLike<number>, joints: ArrayLike<number>, weights: ArrayLike<number>): ('Left' | 'Right')[] {
  let top = 0;
  for (const b of bones) top = Math.max(top, b.head[1], b.tail[1]);
  // A hand is about a ninth of a person's height long: what lies past twice that is no hand.
  const reach = 0.2 * top, out: ('Left' | 'Right')[] = [];
  for (const side of ['Left', 'Right'] as const) {
    const h = bones.findIndex((b) => b.name === `${side}Hand`);
    if (h < 0) continue;
    const W = bones[h].head;
    let far = 0;
    for (let v = 0; v < positions.length / 3; v++) {
      let on = 0;
      for (let k = 0; k < 4; k++) if (joints[v * 4 + k] === h) on += weights[v * 4 + k];
      if (on > 0.99 && Math.hypot(positions[v * 3] - W[0], positions[v * 3 + 1] - W[1], positions[v * 3 + 2] - W[2]) > reach) far++;
    }
    if (far >= 12) out.push(side);
  }
  return out;
}
