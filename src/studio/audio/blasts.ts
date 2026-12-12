/** Each thrown grenade in the film's mix: the clink as it lands, then the blast where it comes to rest (recorded library sounds, at the same moments in every playback and export). */
import { filmBlasts, GRENADE_LANDING } from '../blasts';
import type { StudioProject } from '../project';
import { effectBuffer } from './effects';
/** The blast sits under speech without burying it; the landing is a small sound near the thrower. */
const BLAST_VOLUME=.75,LANDING_VOLUME=.45,CLINK=.14;
export async function addBlasts(ctx:BaseAudioContext,project:StudioProject,destination:AudioNode,signal?:AbortSignal){
  const blasts=filmBlasts(project);if(!blasts.length)return;const [blast,landing]=await Promise.all([effectBuffer(ctx,'grenade-blast',signal),effectBuffer(ctx,'grenade-landing',signal)]);
  const play=(buffer:AudioBuffer,at:number,volume:number)=>{const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffer;gain.gain.value=volume;source.connect(gain).connect(destination);source.start(Math.max(0,at),Math.max(0,-at));};
  for(const {start,time}of blasts){play(landing,start+GRENADE_LANDING-CLINK,LANDING_VOLUME);play(blast,time,BLAST_VOLUME);}
}
