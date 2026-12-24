import type { MocapOptions } from '../src/core/anim/mocap';

/**
 * Which CMU takes become which clips, and how they're cut. Takes are CMU trial ids
 * (subject_trial); see vendor/mocap/cmu/index.txt for descriptions.
 */
export interface MocapTake {
  /** Clip id: replaces the keyframed clip with that id, or adds a clip (see clips/index.ts). */
  id: string;
  take: string;
  loop: boolean;
  /** How the take is cut and adjusted (seconds: start / end, for loops the range after start to search for the cycle's end; see MocapOptions). */
  cut: Omit<MocapOptions, 'id' | 'name' | 'category' | 'loop' | 'take'>;
  hands?: 'fist';
  /** Pin the lowest foot to the floor every frame (feet planted throughout, like sitting). */
  ground?: boolean;
  /** Mirror left to right (e.g. a strafe left from a recorded strafe right). */
  mirror?: boolean;
}

export const MOCAP_TAKES: MocapTake[] = [
  { id: 'walk', take: '07_01', loop: true, cut: { start: 1.0, loopSearch: [0.9, 1.4] } },
  // Model walk (catwalk): the Walk with the legs closed, so the feet land on one line (the swinging
  // leg passes round the standing one).
  { id: 'model_walk', take: '07_01', loop: true, cut: { start: 1.0, loopSearch: [0.9, 1.4], legSpread: -2, swing: 14 } },
  { id: 'walk_slouch', take: '02_01', loop: true, cut: { start: 0.3, loopSearch: [0.8, 1.3] } },
  { id: 'run', take: '09_01', loop: true, cut: { start: 0.2, loopSearch: [0.5, 0.8] } },
  // CMU has sidesteps to the right only; the left one is the mirror image.
  { id: 'strafe_right', take: '41_02', loop: true, cut: { start: 4.0, loopSearch: [0.7, 1.4] } },
  { id: 'strafe_left', take: '41_02', loop: true, cut: { start: 4.0, loopSearch: [0.7, 1.4] }, mirror: true },
  { id: 'jump', take: '02_04', loop: false, cut: { start: 0.1, end: 2.9, neutral:[2.6,3.4] } },
  // A bigger, theatrical laugh that leans back and doubles over.
  { id: 'laugh_hard', take: '79_70', loop: true, cut: { start: 0.4, loopSearch: [3.0, 5.6] } },
  { id: 'cry', take: '79_72', loop: true, cut: { start: 2.0, loopSearch: [2.5, 4.0], neutral: [0, 0.5] } },
  // Sitting on a chair: two cuts of one take, sharing a reference while seated so they chain, with
  // the standing start as the origin (Stand up is Sit down in reverse, so it ends back there).
  { id: 'sit_down', take: '113_15', loop: false, cut: { start: 0.9, end: 2.9, ref: 3.5, origin: 0.9, neutral: [6.0, 6.6] }, ground: true },
  { id: 'sit_idle', take: '113_15', loop: true, cut: { start: 2.9, loopSearch: [1.0, 1.7], ref: 3.5, origin: 0.9, neutral: [6.0, 6.6] }, ground: true },
  { id: 'punch_low', take: '02_05', loop: false, cut: { start: 12.55, end: 14.6, neutral:[14.1,14.6] }, hands: 'fist' },
  // Recorded turn-in-place, including foot plants and weight transfer. Mirroring keeps the same
  // performance for right turns. Smaller turns adapt the quarter-turn heading, not the foot gait.
  ...([45,90]as const).flatMap(angle=>[false,true].map((mirror):MocapTake=>({id:`turn_${mirror?'right':'left'}_${angle}`,take:'69_17',loop:false,mirror,cut:{start:.6,end:2.5,ref:.6,origin:.6,neutral:[.3,.7],turn:mirror?-angle:angle}}))),
  {id:'turn_360',take:'69_17',loop:false,cut:{start:.6,end:7.8,ref:.6,origin:.6,neutral:[.3,.7],turn:360}},
  // The half turn: the take's first two quarter turns, one after the other.
  ...[false,true].map((mirror):MocapTake=>({id:`turn_${mirror?'right':'left'}_180`,take:'69_17',loop:false,mirror,cut:{start:.6,end:4.2,ref:.6,origin:.6,neutral:[.3,.7],turn:mirror?-180:180}})),
  // Styled walks, each a whole number of strides from the straight stretch of the take.
  { id: 'walk_proud', take: '105_11', loop: true, cut: { start: 3.008, loopSearch: [1.4, 1.55] } },
  { id: 'walk_cool', take: '105_23', loop: true, cut: { start: 4.65, loopSearch: [1.3, 1.45] } },
  { id: 'walk_hip_sway', take: '105_30', loop: true, cut: { start: 6.858, loopSearch: [1.9, 2.05] } },
  { id: 'walk_sultry', take: '137_38', loop: true, cut: { start: 3.067, loopSearch: [1.62, 1.78] } },
  { id: 'walk_strut', take: '142_18', loop: true, cut: { start: 2.2, loopSearch: [1.74, 1.9] } },
];

/** Where setup-assets downloads each take: cgspeed's BVH conversion, mirrored on GitHub (zip per take). */
export const MOCAP_SOURCE = 'https://raw.githubusercontent.com/Shriinivas/cmubvh/main';
export const MOCAP_FILES: Record<string, string> = {
  '02_01': 'Sequence-001-009/02/Data/02_01.zip',
  '07_01': 'Sequence-001-009/07/Data/07_01.zip',
  '02_04': 'Sequence-001-009/02/Data/02_04.zip',
  '02_05': 'Sequence-001-009/02/Data/02_05.zip',
  '09_01': 'Sequence-001-009/09/Data/09_01.zip',
  '41_02': 'Sequence-040-045/41/Data/41_02.zip',
  '79_72': 'Sequence-076-080/79/Data/79_72.zip',
  '79_70': 'Sequence-076-080/79/Data/79_70.zip',
  '113_15': 'Sequence-113-128/113/Data/113_15.zip',
  '69_17':'Sequence-060-075/69/Data/69_17.zip',
  '105_11': 'Sequence-102-111/105/Data/105_11.zip',
  '105_23': 'Sequence-102-111/105/Data/105_23.zip',
  '105_30': 'Sequence-102-111/105/Data/105_30.zip',
  '137_38': 'Sequence-136-140/137/Data/137_38.zip',
  '142_18': 'Sequence-141-144/142/Data/142_18.zip',
};
