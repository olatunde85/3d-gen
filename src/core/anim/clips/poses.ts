/**
 * Poses for a lookbook: stances held as a model holds them, with a little life (a breath, a slow shift of weight
 * and the face's own blinks and glances). The feet stay planted where the pose sets them.
 */
import type { Ch, Clip, HandTarget, Sample } from './types';
import { fingers, side, v } from './helpers';

const TAU = Math.PI * 2;
/** Every pose loops over this many seconds: two breaths and one slow sway. */
const LOOP = 6;

/**
 * Weight on the left leg, the right knee soft: the pelvis over the standing foot, its left side up and the right
 * down, the shoulders tilted against it; the free foot a little forward and turned out. `w` scales the shift
 * (1 a model's stance, more for a deeper one), `sway` adds a slow breath of weight.
 */
function stance(out: Record<string, Ch>, a: number, w = 1) {
  const breath = Math.sin(a * 2), sway = Math.sin(a);
  const tilt = (9 + 0.8 * sway) * w;
  out.Hips = [0, -5 * w, tilt];
  out.Spine = [0.8 + 0.6 * breath, 3 * w, -0.7 * tilt];
  out.Spine1 = [0.4, 2 * w, -0.5 * tilt];
  out.Spine2 = [0.7 * breath, 1 * w, -0.2 * tilt];
  out.Neck = [-1, -2 * w, 0.2 * tilt];
  out.Head = [2 + 0.8 * Math.sin(a * 2 + 1), -3 * w + 1.5 * sway, 2 * w];
  // The thighs turn back against the pelvis's tilt; then the standing leg comes in under the body and the free leg
  // stands a little wider.
  side(out, 'UpLeg', [0, 2 * w, -tilt - 3 - 5 * w], [16 * w, 14 * w, tilt - 3 + 1 * w]);
  side(out, 'Leg', [-2, 0, 0], [-30 * w, 0, 0]);
  // The standing foot flat on the floor and the free foot's toes on it too, whatever the knee's bend.
  side(out, 'Foot', [-2, 0, 0], [9 - 4 * w, 0, 0]);
  return { breath, sway, root: { x: (0.07 + 0.005 * sway) * w, ground: true } as Sample['root'] };
}

/** Arms hanging easy at the sides, the elbows a little bent; the left, over the raised hip, hangs closer in. */
function relaxedArm(out: Record<string, Ch>, s: 'Left' | 'Right', a: number) {
  const b = Math.sin(a * 2 + (s === 'Left' ? 0 : 0.4));
  const arm: Ch = [3 + b, 0, (s === 'Left' ? 2 : 4) + 0.5 * b], fore: Ch = [14 + b, 0, 0];
  if (s === 'Left') { out.LeftArm = arm; out.LeftForeArm = fore; } else { out.RightArm = [arm[0], -arm[1], -arm[2]]; out.RightForeArm = fore; }
}

const planted = { Left: 1, Right: 1 };

/** Contrapposto: the classic stance, weight on one leg, the other knee soft, the hips and shoulders tilted. */
export const poseContrapposto: Clip = {
  id: 'pose_contrapposto', name: 'Contrapposto', category: 'Poses', duration: LOOP, loop: true,
  sample: (t) => {
    const a = (t / LOOP) * TAU, out: Record<string, Ch> = {}, s = stance(out, a, 1.35);
    relaxedArm(out, 'Left', a); relaxedArm(out, 'Right', a);
    fingers(out, 14);
    return { bones: out, root: s.root, plant: planted };
  },
};

/**
 * Hand on the hip: the left hand on the side of the waist above the hip bone, the fingers forward and down and the
 * thumb behind, the elbow out to the side and a little back; the weight on that leg so the hip meets the hand.
 */
export const poseHandOnHip: Clip = {
  id: 'pose_hand_on_hip', name: 'Hand on hip', category: 'Poses', duration: LOOP, loop: true,
  sample: (t) => {
    const a = (t / LOOP) * TAU, out: Record<string, Ch> = {}, s = stance(out, a);
    relaxedArm(out, 'Right', a);
    fingers(out, 14);
    // The fingers lie nearly flat along the hip: curled, they would close into it.
    for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) for (const k of [1, 2, 3]) out[`LeftHand${f}${k}`] = [k === 1 ? 4 : 3, 0, 0];
    // The thumb spread back and away from the waist, along the side of it.
    out.LeftHandThumb1 = [-25, 0, -40]; out.LeftHandThumb2 = [-10, 0, 0];
    // On the pelvis (hips space), so the hand stays on the hip as it tilts and sways under the chest.
    const hip: HandTarget = { space: 'hips', pos: v(0.2, 0.15, -0.04), pole: v(1, 0.1, -0.5), dir: v(-0.05, -0.28, 0.96), palm: v(-1, 0, 0.05) };
    return { bones: out, root: s.root, plant: planted, thumbs: { Left: 0 }, ik: { Left: hip } };
  },
};

/** Hands in the front pockets, the elbows out and easy. */
export const posePockets: Clip = {
  id: 'pose_pockets', name: 'Hands in pockets', category: 'Poses', duration: LOOP, loop: true,
  sample: (t) => {
    const a = (t / LOOP) * TAU, out: Record<string, Ch> = {}, s = stance(out, a, 0.6);
    fingers(out, 20);
    // The wrists at the front of the thighs and the hands down into the pockets; the elbows out and a little forward,
    // so the forearms come round the hips outside the clothes (hips space).
    const pocket = (sd: 1 | -1): HandTarget => ({ space: 'hips', pos: v(sd * 0.12, -0.055, 0.13), pole: v(sd, -0.2, 0.1), dir: v(-sd * 0.15, -0.9, -0.35), palm: v(-sd * 0.4, -0.2, -0.9) });
    return { bones: out, root: s.root, plant: planted, thumbs: { Left: 0, Right: 0 }, ik: { Left: pocket(1), Right: pocket(-1) } };
  },
};

/** Arms loosely crossed under the chest, each hand resting on the other upper arm, the weight easy on one leg. */
export const poseArmsCrossed: Clip = {
  id: 'pose_arms_crossed', name: 'Arms crossed', category: 'Poses', duration: LOOP, loop: true,
  sample: (t) => {
    const a = (t / LOOP) * TAU, out: Record<string, Ch> = {}, s = stance(out, a, 0.6);
    fingers(out, 20);
    return { bones: out, root: s.root, plant: planted, thumbs: { Left: 0.3, Right: 0.3 },
      ik: {
        Left: { pos: v(-0.15, -0.25 + 0.004 * s.breath, 0.28), pole: v(1, -1, 0.5), dir: v(-0.66, 0, -0.75), palm: v(0.75, 0, -0.66) },
        Right: { pos: v(0.14, -0.33 + 0.004 * s.breath, 0.21), pole: v(-1, -1, 0.5), dir: v(0.66, 0, -0.75), palm: v(-0.75, 0, -0.66) },
      } };
  },
};

/**
 * A look over the shoulder: the body turned three-quarters away (to its left), the head and shoulders turning back
 * over the right shoulder to the front.
 */
export const poseOverShoulder: Clip = {
  id: 'pose_over_shoulder', name: 'Look over the shoulder', category: 'Poses', duration: LOOP, loop: true,
  sample: (t) => {
    const a = (t / LOOP) * TAU, out: Record<string, Ch> = {}, s = stance(out, a, 0.7);
    relaxedArm(out, 'Left', a); relaxedArm(out, 'Right', a);
    out.Spine = [out.Spine[0], -14, out.Spine[2]];
    out.Spine1 = [out.Spine1[0], -16, out.Spine1[2]];
    out.Spine2 = [out.Spine2[0], -14, out.Spine2[2]];
    out.Neck = [5, -34, 0];
    out.Head = [18, -40 + 1.5 * s.sway, -4];
    fingers(out, 14);
    return { bones: out, root: { ...s.root, yaw: 130 }, plant: planted, gaze: [-8, -2] };
  },
};

export const POSES: Clip[] = [poseContrapposto, poseHandOnHip, posePockets, poseArmsCrossed, poseOverShoulder];
