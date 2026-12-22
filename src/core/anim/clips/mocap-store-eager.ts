/** mocap-store.ts with the frames part of the code itself, for the builds in scripts/eager-mocap.ts. */
import { MOCAP_DATA } from './mocap-data';
import { provideMocap } from './mocap-clip';

export { mocapLoaded, recordedClip } from './mocap-clip';

provideMocap(MOCAP_DATA);
export const loadMocap = (): Promise<void> => Promise.resolve();
