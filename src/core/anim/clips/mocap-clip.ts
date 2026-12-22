/**
 * Recorded (motion-capture) clips whose frames may arrive after the clip itself: each take's length and travel
 * (mocap-info.ts) are known at once, its frames once provideMocap() has them. See mocap-store.ts for when they load.
 */
import { clipFromMocap, type MocapData } from '../mocap';
import { MOCAP_INFO } from './mocap-info';
import type { Clip, ClipCategory } from './types';

let data: Record<string, MocapData> | undefined;

/** Hands over the motion-capture frames. */
export function provideMocap(frames: Record<string, MocapData>) { data = frames; }
/** Whether the frames are here, so every clip plays as recorded. */
export const mocapLoaded = () => data !== undefined;

/** A recorded clip: its length and travel at once, its motion from the frames (decoded when it first plays). */
export function recordedClip(take: string, meta: { id: string; name: string; category: ClipCategory }): Clip {
  const info = MOCAP_INFO[take];
  if (!info) throw new Error(`No motion-capture take "${take}"`);
  let clip: Clip | undefined;
  return {
    ...meta, duration: info.duration, loop: info.loop, travel: info.travel,
    // Before the frames arrive (only on a page that deferred them): the rest pose.
    sample: (t) => (clip ??= data && clipFromMocap(data[take], meta))?.sample(t) ?? { bones: {}, root: {} },
  };
}
