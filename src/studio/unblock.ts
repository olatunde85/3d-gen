/** Characters a film places inside furniture, banisters or walls are moved the shortest way out. */
import {clipById} from '../core/anim/clips';
import {stagePropFor} from '../core/anim/stage';
import {VEHICLE_FOR_CLIP} from '../core/props/vehicles';
import {trackDuration,timelineAt,type ActorTrack,type StudioProject} from './project';
import {isSeated} from './seating';
import {sceneMap} from './spatial-maps';
import type {LocationMap,SpatialObstacle} from './spatial-types';
import {VehicleStage,type VehicleBody} from './vehicle-stage';
import {STAGE_LIMIT} from './motion';

/** How far a body keeps from furniture (metres): about half a person's width. */
const BODY=.22,STEP=.05,FURTHEST=2.5;
interface Sample {x:number;z:number;y:number;standing:boolean}

/** Where the character is on foot through its performance; seated, riding, climbing and off-stage moments don't count. */
function samples(project:StudioProject,track:ActorTrack,bodies:ReadonlyMap<string,VehicleBody>):Sample[]{
 const out:Sample[]=[],end=trackDuration(track);
 for(let t=0;t<=end+1e-6;t+=.1){
  const at0=timelineAt(project,Math.min(t,end),track),b=track.beats[at0.index];
  // The last steps up to a chair and the first away from it are in the chair's space.
  const before=track.beats[at0.index-1],after=track.beats[at0.index+1];
  if(b.move&&(after&&isSeated(after.clip)&&at0.local>b.duration-1||before&&isSeated(before.clip)&&at0.local<1))continue;
  if(b.hidden||isSeated(b.clip)||VEHICLE_FOR_CLIP[b.clip]||clipById.get(b.clip)?.vehicleTransition)continue;
  const at=new VehicleStage(project,Math.min(t,end),bodies).actor(track);
  out.push({x:at.x,z:at.z,y:at.y,standing:!b.move});
 }
 return out;
}
/** Furniture a body standing at height y bumps into. */
const blocks=(o:SpatialObstacle,y:number)=>o.bottom<y+1.6&&o.top>y+.13;
function clear(map:LocationMap,near:SpatialObstacle[],s:Sample,dx:number,dz:number){
 const x=s.x+dx,z=s.z+dz,land=map.land.bounds;
 if(x<land[0]+BODY||x>land[2]-BODY||z<land[1]+BODY||z>land[3]-BODY)return false;
 if(map.water.some(w=>x>w[0]-BODY&&x<w[2]+BODY&&z>w[1]-BODY&&z<w[3]+BODY))return false;
 return !near.some(o=>blocks(o,s.y)&&x>o.bounds[0]-BODY&&x<o.bounds[2]+BODY&&z>o.bounds[1]-BODY&&z<o.bounds[3]+BODY);
}

export interface Unblocked {name:string;id:string;distance:number}
/**
 * Moves each character whose performance puts it inside the set's furniture, banisters or walls by the shortest
 * distance that clears it: every moment on foot if it can, otherwise every moment standing still. Characters who
 * ride, climb a ladder or take cover are left where the film puts them. Returns who moved.
 */
export function unblockCast(project:StudioProject,bodies:ReadonlyMap<string,VehicleBody>=new Map(),map:LocationMap=sceneMap(project)):Unblocked[]{
 const moved:Unblocked[]=[];
 project.actors.forEach((track,i)=>{
  if(track.beats.some(b=>stagePropFor(b.clip)))return;
  const all=samples(project,track,bodies);if(!all.length)return;
  const box=[Math.min(...all.map(s=>s.x))-FURTHEST-1,Math.min(...all.map(s=>s.z))-FURTHEST-1,Math.max(...all.map(s=>s.x))+FURTHEST+1,Math.max(...all.map(s=>s.z))+FURTHEST+1];
  const near=map.obstacles.filter(o=>o.bounds[2]>box[0]&&o.bounds[0]<box[2]&&o.bounds[3]>box[1]&&o.bounds[1]<box[3]);
  const standing=all.filter(s=>s.standing);
  if(standing.every(s=>clear(map,near,s,0,0))&&all.every(s=>clear(map,near,s,0,0)))return;
  // The nearest shift, ring by ring, that clears everything; failing that, every spot it stands still.
  const shift=(set:Sample[])=>{
   if(!set.length)return undefined;
   for(let r=1;r*STEP<=FURTHEST;r++){let best:[number,number]|undefined,bestD=Infinity;
    for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++){if(Math.max(Math.abs(j),Math.abs(k))!==r)continue;const dx=j*STEP,dz=k*STEP,d=Math.hypot(dx,dz);
     if(d<bestD&&set.every(s=>clear(map,near,s,dx,dz))){best=[dx,dz];bestD=d;}}
    if(best)return best;}
   return undefined;
  };
  const full=shift(all);if(!full&&standing.every(s=>clear(map,near,s,0,0)))return;
  const found=full??shift(standing);if(!found)return;
  const x=Math.round((track.x+found[0])*1000)/1000,z=Math.round((track.z+found[1])*1000)/1000;
  if(Math.abs(x)>STAGE_LIMIT||Math.abs(z)>STAGE_LIMIT)return;
  track.x=x;track.z=z;
  moved.push({id:track.id,name:`Character ${i+1}`,distance:Math.hypot(...found)});
 });
 return moved;
}
