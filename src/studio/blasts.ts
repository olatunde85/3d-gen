/** A grenade thrown with throw_grenade goes off where it comes to rest, as the throw ends (see actor.ts for where it lies). */
import { decodeCharacter } from '../app/share';
import { durationOf, type ActorTrack, type StudioProject } from './project';
import { hasAudio } from './audio/schema';
/**
 * The throw lets go at 0.82 s (a shorter action never throws); the grenade first touches the ground at 1.665 s (its arc
 * in evaluate.ts scales with the thrower, so every build lands within a few milliseconds of it), skids to rest and goes
 * off at 2.2 s.
 */
export const GRENADE_RELEASE=.82,GRENADE_LANDING=1.665,GRENADE_FUSE=2.2;
/** When each of the track's throws begins, for a character holding a grenade. */
export function grenadeThrows(track:ActorTrack,weapon=decodeCharacter(track.character,track.detail)?.weapon){
  const starts:number[]=[];if(weapon!=='grenade')return starts;let start=0;for(const beat of track.beats){if(beat.clip==='throw_grenade'&&beat.duration>=GRENADE_RELEASE)starts.push(start);start+=beat.duration;}return starts;
}
/** Every blast within the film: its time, and the actor and throw it comes from. */
export function filmBlasts(project:StudioProject){const end=durationOf(project);return project.actors.flatMap(track=>grenadeThrows(track).map(start=>({actor:track.id,start,time:start+GRENADE_FUSE}))).filter(b=>b.time<end).sort((a,b)=>a.time-b.time);}
/** Whether the film makes any sound: its audio, or a grenade going off (muting silences both). */
export const hasSound=(project:StudioProject)=>hasAudio(project.audio)||!!project.audio&&!project.audio.muted&&filmBlasts(project).length>0;
