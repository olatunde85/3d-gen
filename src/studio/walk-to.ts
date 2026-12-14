/** "Walk to…": a character walks from where it is to a spot on the floor, round the furniture on the way. */
import {clipById} from '../core/anim/clips';
import {studioTravel,STAGE_LIMIT} from './motion';
import {type ActorTrack,type Beat,type StudioProject} from './project';
import {planRoute,type Point} from './route-planner';
import {isSeated} from './seating';
import {sceneMap,VEHICLE_ENVELOPES} from './spatial-maps';
import type {Rect} from './spatial-types';
import {VehicleStage,type VehicleBody} from './vehicle-stage';
import {VEHICLE_FOR_CLIP} from '../core/props/vehicles';

const MAX_ACTION=12;
const startOf=(track:ActorTrack,index:number)=>track.beats.slice(0,index).reduce((s,b)=>s+b.duration,0);
/** Where the character stands (its feet) and faces at `time`, in the set. */
const standing=(project:StudioProject,track:ActorTrack,time:number,bodies:ReadonlyMap<string,VehicleBody>)=>new VehicleStage(project,time,bodies).actor(track);
/** The move a walk uses: the action it follows when that is already a walk, jog or run, otherwise a walk. */
function gait(beat:Beat){const clip=clipById.get(beat.clip);return clip?.travel&&!VEHICLE_FOR_CLIP[beat.clip]&&beat.move&&Math.abs(studioTravel(beat.clip)?.[2]??0)>.5?beat.clip:'walk';}

/** The set's map with the vehicles standing in it at `time` as obstacles, so a walk goes round a car (the one just left, say) rather than through it. */
function withVehicles(project:StudioProject,time:number,bodies:ReadonlyMap<string,VehicleBody>){
 const map=sceneMap(project),vehicles=[...new VehicleStage(project,time,bodies).vehicles.values()].filter(v=>v.visible&&v.y<.5&&VEHICLE_ENVELOPES[v.model]);
 return{...map,obstacles:[...map.obstacles,...vehicles.map(v=>{
  const e=VEHICLE_ENVELOPES[v.model],b=e.bounds.map(n=>n*v.scale),a=v.yaw*Math.PI/180;
  const corners=[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]].map(([x,z])=>({x:v.x+x*Math.cos(a)+z*Math.sin(a),z:v.z-x*Math.sin(a)+z*Math.cos(a)}));
  return{bounds:[Math.min(...corners.map(c=>c.x)),Math.min(...corners.map(c=>c.z)),Math.max(...corners.map(c=>c.x)),Math.max(...corners.map(c=>c.z))]as Rect,bottom:0,top:e.top*v.scale};})]};
}

export interface WalkResult {ok:boolean;message:string;index?:number}
/** A walk written with "to" in film JSON: its move (walk, jog, run…), ending exactly at the point, with the action's own settings. */
/** `from`: where the walk starts, when the film doesn't know yet (the walk before it was planned but the stretch isn't finished). */
export interface WalkTemplate {clip:string;exactGoal?:boolean;beat?:Beat;from?:Point}
/**
 * Adds a walk after action `after` from where the character is then to `target`, following a route round the set's
 * furniture. A seated character stands up first. The character's earlier actions stay where they were.
 */
export function walkTo(project:StudioProject,actorId:string,after:number,target:Point,bodies:ReadonlyMap<string,VehicleBody>=new Map(),replace=false,template?:WalkTemplate):WalkResult{
 const track=project.actors.find(a=>a.id===actorId);if(!track)return{ok:false,message:'Choose a character first.'};
 const previous=track.beats[after],seated=isSeated(previous.clip)&&previous.clip!=='stand_up';
 const added:Beat[]=[],id=(n:number)=>`${previous.id}-walk-${Date.now().toString(36)}-${n}`;
 if(seated){const up=clipById.get('stand_up');if(up)added.push({id:id(0),clip:'stand_up',duration:Math.round(up.duration*100)/100,move:false});}
 // Getting out of a vehicle ends at its door, which the next action starts from: plan from there (an idle stands in
 // for the walk while measuring it).
 const alighted=clipById.get(previous.clip)?.vehicleTransition?.direction==='alight',time=startOf(track,after)+previous.duration-(alighted?0:1e-4);
 const probe=alighted&&!replace;if(probe)track.beats.splice(after+1,0,{id:'probe',clip:'idle',duration:1,move:false});
 // What stays put: the last vehicle action before the walk, if there's one (a stretch on foot between getting out and
 // back in is drawn between the two doors, so the walk's own start moves with it), otherwise where the walk starts.
 let last=after;while(last>=0&&!VEHICLE_FOR_CLIP[track.beats[last].clip])last--;
 const here=standing(project,track,time,bodies),anchorTime=last>=0?startOf(track,last)+track.beats[last].duration-1e-4:time,anchor=standing(project,track,anchorTime,bodies);if(probe)track.beats.splice(after+1,1);
 const route=planRoute(withVehicles(project,time,bodies),template?.from??{x:here.x,z:here.z},target,{facing:here.yaw,exactGoal:template?.exactGoal});
 if(!route)return{ok:false,message:'There’s no way through to that spot. Try somewhere more open.'};
 if(route.length<.15)return{ok:false,message:'The character is already there.'};
 const clip=template?.clip??gait(previous),v=studioTravel(clip)!,speed=Math.hypot(v[0],v[2]);
 const {id:_i,clip:_c,duration:_d,move:_m,path:_p,exact:_e,face:_f,...own}=template?.beat??({} as Partial<Beat>);
 // Long routes become several actions of at most 12 seconds each, split along the route.
 const parts=Math.ceil(route.length/speed/MAX_ACTION),each=route.length/parts;
 let from=route.points[0],k=1,walked=0;
 for(let n=0;n<parts;n++){
  const end=(n+1)*each,points:[number,number][]=[];
  while(k<route.points.length){const a=route.points[k-1],b=route.points[k],l=Math.hypot(b.x-a.x,b.z-a.z);
   if(walked+l<=end+1e-6||n===parts-1){points.push([b.x-from.x,b.z-from.z]);walked+=l;k++;continue;}
   const t=(end-walked)/l,p={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};points.push([p.x-from.x,p.z-from.z]);route.points[k-1]=p;walked=end;break;}
  const tip=points[points.length-1];from={x:from.x+tip[0],z:from.z+tip[1]};
  added.push({...(n===0?own:{}),id:n===0&&template?.beat?.id?template.beat.id:id(n+1),clip,duration:Math.min(MAX_ACTION,Math.max(.1,Math.round(each/speed*100)/100)),move:true,exact:true,
   path:points.map(([x,z])=>[Math.round(x*1000)/1000,Math.round(z*1000)/1000])});
 }
 track.beats.splice(after+1,replace?1:0,...added);
 // Adding travel moves the middle of the character's route, and so its placement: keep the earlier actions in place.
 const now=standing(project,track,anchorTime,bodies);track.x+=anchor.x-now.x;track.z+=anchor.z-now.z;
 track.x=Math.round(track.x*1000)/1000;track.z=Math.round(track.z*1000)/1000;
 if(Math.abs(track.x)>STAGE_LIMIT||Math.abs(track.z)>STAGE_LIMIT)return{ok:false,message:'That walk takes the character too far from the middle of the set.'};
 const why=route.moved?' It stops beside the furniture, the nearest place to stand.':'';
 return{ok:true,message:`${seated?'Stands up and walks':'Walks'} there round anything in the way.${why}`,index:after+added.length};
}

/** The routes a character walks, in the set, for drawing on the floor: the selected action's stands out. */
export function routeLines(project:StudioProject,actorId:string,selected:number,bodies:ReadonlyMap<string,VehicleBody>=new Map()){
 const track=project.actors.find(a=>a.id===actorId);if(!track)return[];
 return track.beats.flatMap((b,i)=>{if(!b.path||!b.move)return[];const from=standing(project,track,startOf(track,i),bodies);
  return[{points:[{x:from.x,z:from.z},...b.path.map(([x,z])=>({x:from.x+x,z:from.z+z}))],y:from.y,selected:i===selected}];});
}
