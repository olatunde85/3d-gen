/**
 * Seated poses for pictures, held as a model holds them on a chair or a sofa, with a breath: sitting up straight, legs crossed, leaning in
 * with the elbows on the knees, the knees together and the legs to one side, and sitting back at ease. The feet stay
 * on the floor (the seat raises or lowers the whole pose to its height; see studio/seating.ts).
 */
import type { Ch, Clip, HandTarget } from './types';
import { fingers, side, v } from './helpers';

const TAU = Math.PI * 2;
const LOOP = 6;

/** The chest's breath and the head's slow glance, shared by every seated pose. */
function breathe(out: Record<string, Ch>, a: number, lean: number, turn = 0) {
  const breath = Math.sin(a * 2);
  out.Spine = [lean + 0.6 * breath, turn * 0.3, 0];
  out.Spine1 = [lean * 0.35 + 0.3 * breath, turn * 0.3, 0];
  out.Spine2 = [0.6 * breath, turn * 0.2, 0];
  out.Neck = [-lean * 0.4, turn * 0.1, 0];
  out.Head = [2 - lean * 0.3 + 0.8 * Math.sin(a * 2 + 1), 1.5 * Math.sin(a), 0];
}

/** A hand lying on the body (a thigh, a knee, the other hand), in hips space so it stays put as the chest breathes. */
const rest = (pos: [number, number, number], s: 1 | -1, dir: [number, number, number] = v(0, -0.15, 1)): HandTarget =>
  ({ space: 'hips', touch: true, pos, pole: v(s, -0.6, -0.4), dir, palm: v(0, -1, 0) });

const still = { Left: 1, Right: 1 };

/** Sitting up straight, the knees a hand apart over the feet, the hands resting on the thighs. */
export const sitUpright: Clip = {
  id: 'sit_upright', name: 'Sit upright', category: 'Sitting & lying', duration: LOOP, loop: true,
  sample: (t) => {
    const a = (t / LOOP) * TAU, out: Record<string, Ch> = {};
    breathe(out, a, 1);
    side(out, 'UpLeg', [88, 0, 3], [88, 0, 3]);
    side(out, 'Leg', [-86, 0, 0], [-86, 0, 0]);
    side(out, 'Foot', [0, 0, 0], [0, 0, 0]);
    fingers(out, 12);
    return { bones: out, root: { ground: true }, plant: still, ik: { Left: rest(v(0.1, 0.12, 0.25), 1), Right: rest(v(-0.1, 0.12, 0.25), -1) } };
  },
};

/** The right leg crossed over the left at the knee, the right foot pointed; the hands one over the other on the top knee. */
export const sitLegsCrossed: Clip = {
  id: 'sit_legs_crossed', name: 'Sit, legs crossed', category: 'Sitting & lying', duration: LOOP, loop: true,
  sample: (t) => {
    const a = (t / LOOP) * TAU, out: Record<string, Ch> = {};
    breathe(out, a, 3);
    side(out, 'UpLeg', [84, 0, 2], [104, 6, -17]);
    side(out, 'Leg', [-84, 0, 0], [-78, 0, 0]);
    side(out, 'Foot', [2, 0, 0], [-22, 0, 0]);
    fingers(out, 10);
    return { bones: out, root: { ground: true }, plant: still, ik: { Left: rest(v(-0.05, 0.17, 0.36), 1, v(-0.5, -0.2, 0.85)), Right: rest(v(-0.09, 0.19, 0.40), -1, v(-0.2, -0.2, 1)) } };
  },
};

/** Leaning in: the elbows on the knees, the knees apart, the hands loosely together between them. */
export const sitLeanIn: Clip = {
  id: 'sit_lean_in', name: 'Sit, leaning in', category: 'Sitting & lying', duration: LOOP, loop: true,
  sample: (t) => {
    const a = (t / LOOP) * TAU, out: Record<string, Ch> = {};
    breathe(out, a, 30);
    out.Neck = [-14, 0, 0]; out.Head = [-6 + 0.8 * Math.sin(a * 2 + 1), 1.5 * Math.sin(a), 0];
    side(out, 'UpLeg', [80, 0, 11], [80, 0, 11]);
    side(out, 'Leg', [-92, 0, 0], [-92, 0, 0]);
    side(out, 'Foot', [4, 0, 0], [4, 0, 0]);
    fingers(out, 22);
    const hand = (s: 1 | -1): HandTarget => ({ space: 'hips', pos: v(0.03 * s, 0.13, 0.43), pole: v(s, -1, 0), dir: v(-0.6 * s, -0.4, 0.7), palm: v(-s, 0, 0) });
    return { bones: out, root: { ground: true }, plant: still, ik: { Left: hand(1), Right: hand(-1) } };
  },
};

/** The knees together and both legs angled to the model's left, the feet side by side; the hands together in the lap. */
export const sitLegsAside: Clip = {
  id: 'sit_legs_aside', name: 'Sit, legs to one side', category: 'Sitting & lying', duration: LOOP, loop: true,
  sample: (t) => {
    const a = (t / LOOP) * TAU, out: Record<string, Ch> = {};
    breathe(out, a, 2, -6);
    side(out, 'UpLeg', [80, 0, 18], [80, 0, -24]);
    side(out, 'Leg', [-96, 0, 0], [-94, 0, 0]);
    side(out, 'Foot', [-14, 0, 0], [-16, 0, 0]);
    fingers(out, 10);
    return { bones: out, root: { ground: true }, plant: still, ik: { Left: rest(v(0.02, 0.14, 0.26), 1, v(-0.6, -0.1, 0.8)), Right: rest(v(0.0, 0.16, 0.27), -1, v(0.6, -0.1, 0.8)) } };
  },
};

/** Sitting back at ease: a little reclined, the feet forward with the ankles together, the hands on the thighs. */
export const sitAtEase: Clip = {
  id: 'sit_at_ease', name: 'Sit back at ease', category: 'Sitting & lying', duration: LOOP, loop: true,
  sample: (t) => {
    const a = (t / LOOP) * TAU, out: Record<string, Ch> = {};
    breathe(out, a, -7);
    out.Hips = [-6, 0, 0];
    side(out, 'UpLeg', [80, 0, 6], [80, 0, 6]);
    side(out, 'Leg', [-58, 0, 0], [-58, 0, 0]);
    side(out, 'Foot', [-10, 0, 0], [-10, 0, 0]);
    fingers(out, 12);
    return { bones: out, root: { ground: true }, plant: still, ik: { Left: rest(v(0.1, 0.13, 0.3), 1), Right: rest(v(-0.1, 0.13, 0.3), -1) } };
  },
};

export const SITTING: Clip[] = [sitUpright, sitLegsCrossed, sitLeanIn, sitLegsAside, sitAtEase];
