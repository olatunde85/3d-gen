import {AERIAL} from './aerial';
/**
 * All animation clips, in the order the app and exporters list them.
 * Each set lives in its own module; add new sets as new files and list them here.
 */
import { type Clip } from './types';
import { crouch, idle } from './basic';
import { POSES } from './poses';
import { SITTING } from './sitting';
import { pace, recordedWalk, recordedRun, recordedStrafeLeft, recordedStrafeRight, walkBack } from './recorded';
import { fall, hit, jumpAir, jumpLand, jumpRunning, jumpStart, punch } from './actions';
import { cheer, laugh, talk, wave, SOCIAL_EMOTES } from './emotes';
import { PARTNER_CLIPS } from './partners';
import { PISTOL, RIFLE } from './shooter';
import { MELEE } from './melee';
import { COMBAT } from './combat';
import { GUNSHOT } from './gunshot';
import { RIFLE_COMBAT } from './cover';
import { VEHICLES, BOARDING, VEHICLE_TUMBLES, VEHICLE_CRASHES } from './vehicles';
import { DODGES } from './dodge';
import { SPORTS } from './sports';
import { FITNESS } from './fitness';
import { RUNNER_MOVES } from './runner';
import { SWIMMING } from './swimming';
import { EVERYDAY } from './everyday';
import { TEACHING } from './teaching';
import { CLIMBING } from './climbing';
import { INTERACTIONS } from './interaction';
import { REACTIONS } from './reactions';
import { withFaces } from './faces';
import { lieDown, sleep } from './lying';
import { recordedClip } from './mocap-store';
export * from './types';

/** Motion-captured clips (CMU, see clips/mocap-data.ts); the rest are keyframed. */
const mocap = (id: string, name: string, category: Clip['category']): Clip => recordedClip(id, { id, name, category });
/** A clip that starts from another clip's first pose and eases into its own over `over` seconds. */
const easeFrom = (c: Clip, from: Clip, over: number, ground=false): Clip => ({
  ...c,
  sample: (t) => {
    const s = c.sample(t), x = Math.min(1, t / over), w = 1 - x * x * (3 - 2 * x);
    return w > 0 ? { ...s, blend: { sample: from.sample(0), w, ground } } : s;
  },
});
/** A clip played backwards (Stand up is Sit down in reverse, so it ends where Sit down began). */
const reversed = (c: Clip, id: string, name: string): Clip => ({ ...c, id, name, sample: (t) => c.sample(c.duration - t) });
/** Preserve the impact itself, then recover to the exact same upright pose as the start. */
const recover = (c:Clip,over:number):Clip=>({...c,sample:t=>{
  const s=c.sample(t),x=Math.max(0,Math.min(1,(t-(c.duration-over))/over)),w=x*x*(3-2*x);
  return w?{...s,blend:{sample:idle.sample(0),w,ground:true}}:s;
}});
const capturedTurn=(id:string,name:string,angle:number)=>{
  const c=easeFrom(mocap(id,name,'Turns'),idle,.2,true);
  return pace({...c,sample:(t:number)=>{const s=c.sample(t),x=Math.max(0,Math.min(1,(t-c.duration+.25)/.25)),w=x*x*(3-2*x),rest=idle.sample(0);return w?{...s,blend:{sample:{...rest,root:{...rest.root,yaw:angle}},w,ground:true}}:s;}},.5);
};

// Sitting starts from Idle; Stand up (its reverse) therefore ends in Idle.
const SIT_DOWN = easeFrom(mocap('sit_down', 'Sit down (chair)', 'Sitting & lying'), idle, 0.7);

/** Every animation clip: the built-in ones, then those of any content packs loaded (see core/packs). */
export const CLIPS: Clip[] = withFaces(
  [
    idle,
    crouch,
    mocap('stand_easy', 'Stand at ease', 'Idle & stance'),
    mocap('stand_tall', 'Stand tall', 'Idle & stance'),
    ...POSES,
    mocap('pose_hands_on_hips', 'Hands on hips', 'Poses'),
    mocap('pose_arms_folded', 'Arms folded', 'Poses'),
    mocap('pose_hands_in_pockets', 'Hands in pockets', 'Poses'),
    recordedWalk,
    mocap('walk_slouch', 'Slouch walk', 'Locomotion'),
    mocap('model_walk', 'Model walk (catwalk)', 'Locomotion'),
    mocap('walk_proud', 'Proud walk', 'Locomotion'),
    mocap('walk_cool', 'Cool walk', 'Locomotion'),
    mocap('walk_hip_sway', 'Hip-sway walk', 'Locomotion'),
    mocap('walk_sultry', 'Sultry walk', 'Locomotion'),
    mocap('walk_strut', 'Strut', 'Locomotion'),
    mocap('walk_relaxed', 'Relaxed walk', 'Locomotion'),
    mocap('walk_brisk', 'Brisk walk', 'Locomotion'),
    mocap('walk_swagger', 'Swagger', 'Locomotion'),
    mocap('walk_cross_step', 'Cross-step walk', 'Locomotion'),
    mocap('walk_hip_wiggle', 'Hip-wiggle walk', 'Locomotion'),
    recordedRun,
    walkBack,
    recordedStrafeLeft,
    recordedStrafeRight,
    recover(easeFrom(mocap('jump', 'Jump', 'Actions'),idle,.2,true),.45),
    jumpStart,
    jumpAir,
    jumpLand,
    recover(jumpRunning,.24),
    fall,
    punch,
    // Played at double the captured speed.
    pace(recover(easeFrom(mocap('punch_low', 'Low punch', 'Combat'),idle,.25,true),.45),.5),
    hit,
    ...DODGES,
    ...RUNNER_MOVES,
    ...REACTIONS,
    ...INTERACTIONS,
    ...SWIMMING,
    ...CLIMBING,
    ...EVERYDAY,
    ...TEACHING,
    wave,
    cheer,
    laugh,
    mocap('laugh_hard', 'Laugh hard', 'Emotes'),
    talk,
    mocap('cry', 'Cry', 'Emotes'),
    ...SOCIAL_EMOTES,
    ...PARTNER_CLIPS,
    SIT_DOWN,
    mocap('sit_idle', 'Sit idle (chair)', 'Sitting & lying'),
    ...SITTING,
    reversed(SIT_DOWN, 'stand_up', 'Stand up (chair)'),
    lieDown,
    sleep,
    capturedTurn('turn_left_45', 'Turn left 45°', 45),
    capturedTurn('turn_left_90', 'Turn left 90°', 90),
    capturedTurn('turn_right_45', 'Turn right 45°', -45),
    capturedTurn('turn_right_90', 'Turn right 90°', -90),
    capturedTurn('turn_left_180', 'Turn left 180°', 180),
    capturedTurn('turn_right_180', 'Turn right 180°', -180),
    capturedTurn('turn_360', 'Full turn 360°', 360),
    mocap('spin_right', 'Spin right', 'Turns'),
    mocap('spin_left', 'Spin left', 'Turns'),
    ...PISTOL,
    ...COMBAT,
    ...GUNSHOT,
    ...MELEE,
    ...RIFLE,
    ...RIFLE_COMBAT,
    ...VEHICLES,
    ...BOARDING,
    ...VEHICLE_TUMBLES,
    ...VEHICLE_CRASHES,
    ...AERIAL,
    ...SPORTS,
    ...FITNESS,
  ],
);

/** The clips Ara ships with, in their listed order. */
export const BUILT_IN_CLIPS: readonly Clip[] = Object.freeze([...CLIPS]);
export const clipById = new Map(CLIPS.map((c) => [c.id, c]));

const listeners = new Set<() => void>();
/** Calls `fn` whenever clips are added or removed; returns a function that stops it. */
export function onClipsChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
/**
 * Swaps added clips in one step (content packs): removes `remove` (built-in clips stay), then adds `add` after the
 * built-in ones. Listeners hear once, so a clip replaced by a new version of itself is never missing in between.
 */
export function replaceClips(remove: Iterable<string>, add: readonly Clip[]) {
  const gone = new Set([...remove].filter((id) => clipById.get(id)?.pack));
  for (const c of add) if (clipById.has(c.id) && !gone.has(c.id)) throw Error(`There is already an animation with the ID "${c.id}".`);
  for (const id of gone) clipById.delete(id);
  for (let i = CLIPS.length - 1; i >= 0; i--) if (gone.has(CLIPS[i].id)) CLIPS.splice(i, 1);
  for (const c of add) { CLIPS.push(c);clipById.set(c.id, c); }
  if (gone.size || add.length) for (const fn of listeners) fn();
}
/** Adds clips after the built-in ones (content packs). IDs must be new. */
export const addClips = (clips: readonly Clip[]) => replaceClips([], clips);
/** Removes added clips; built-in clips stay. */
export const removeClips = (ids: Iterable<string>) => replaceClips(ids, []);
