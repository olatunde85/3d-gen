/**
 * When the motion-capture frames (mocap-data.ts, the largest part of the animation code) load: with this module, unless
 * a page asks for them later by setting `globalThis.__araDeferMocap` in a classic script ahead of its modules (a
 * module's own first import can run after chunks it shares). The character builder (app/index.html) does, because its
 * first character stands in the keyframed Idle; it calls loadMocap() once that character is on screen. (Workers,
 * the library files and exported games carry the frames in their own code instead: see scripts/eager-mocap.ts.)
 */
import { provideMocap } from './mocap-clip';

export { mocapLoaded, recordedClip } from './mocap-clip';

let loading: Promise<void> | undefined;
/** Loads the motion-capture frames (once). */
export function loadMocap(): Promise<void> {
  return (loading ??= import('./mocap-data').then((m) => provideMocap(m.MOCAP_DATA)));
}

if (!(globalThis as { __araDeferMocap?: boolean }).__araDeferMocap) await loadMocap();
