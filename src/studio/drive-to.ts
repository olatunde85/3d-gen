/**
 * "Drive to…": the driver of a land vehicle drives from where the vehicle is to a spot in the set, along the roads where
 * the set has them, round anything in the way, and stops there (see drive-planner.ts and drive-route.ts).
 */
import {clipById} from '../core/anim/clips';
import {ridingClip} from '../core/props/vehicle-actions';
import {VEHICLE_FOR_CLIP} from '../core/props/vehicles';
import {studioTravel,STAGE_LIMIT} from './motion';
import {type ActorTrack,type Beat,type StudioProject} from './project';
import {along,routeLength,type Point} from './route-planner';
import {planDrive} from './drive-planner';
import {driveSeconds,isRoadDrive,turningRadius} from './drive-route';
import {sceneMap,VEHICLE_ENVELOPES} from './spatial-maps';
import {VehicleStage,type VehicleBody} from './vehicle-stage';

const MAX_ACTION=12,MAX_POINTS=200;
const startOf=(track:ActorTrack,index:number)=>track.beats.slice(0,index).reduce((s,b)=>s+b.duration,0);
const turn=(x:number,z:number,yaw:number)=>{const a=yaw*Math.PI/180;return{x:x*Math.cos(a)+z*Math.sin(a),z:-x*Math.sin(a)+z*Math.cos(a)};};

/** The driving action a "Drive to…" after this action uses: the vehicle's own, when its driver is at the wheel. */
export function driveAfter(beat:Beat):string|undefined{
 if((beat.vehicleSeat??'operator')!=='operator'||clipById.get(beat.clip)?.vehicleTransition?.direction==='alight')return undefined;
 const ride=ridingClip(beat.clip);return isRoadDrive(ride)?ride:undefined;
}
const moving=(b:Beat|undefined,ride:string)=>!!b&&b.move&&b.clip===ride;

export interface DriveResult {ok:boolean;message:string;index?:number}
/**
 * Adds driving after action `after` from where the vehicle is then to `target`. With `replace`, the route action at
 * `after + 1` (and the rest of the same drive) is planned again. The driver's earlier actions stay where they were.
 */
export function driveTo(project:StudioProject,actorId:string,after:number,target:Point,bodies:ReadonlyMap<string,VehicleBody>=new Map(),replace=false):DriveResult{
 const track=project.actors.find(a=>a.id===actorId);if(!track)return{ok:false,message:'Choose a character first.'};
 const previous=track.beats[after],ride=previous&&driveAfter(previous);
 if(!ride)return{ok:false,message:'Drive to a spot works from the driver’s seat of a car, bike or other land vehicle.'};
 // Replacing: the whole drive this route belongs to goes, so it is planned again as one.
 let removed=0;if(replace)while(track.beats[after+1+removed]?.clip===ride&&track.beats[after+1+removed].path)removed++;
 const next=track.beats[after+1+removed],time=startOf(track,after)+previous.duration-1e-4;
 const stage=new VehicleStage(project,time,bodies),here=stage.actor(track),vehicle=here.vehicle;
 if(!vehicle)return{ok:false,message:'The vehicle isn’t in the scene at that moment.'};
 const model=VEHICLE_FOR_CLIP[ride],body=bodies.get(track.id),scale=body?.scale??1,box=VEHICLE_ENVELOPES[model]?.bounds??[-1,-2,1,2];
 // Plan for the middle of the vehicle, then turn it into the driver's route.
 const middle={x:(box[0]+box[2])/2*scale,z:(box[1]+box[3])/2*scale},width=(box[2]-box[0])*scale,c=turn(middle.x,middle.z,vehicle.yaw);
 const centre={x:vehicle.x+c.x,z:vehicle.z+c.z},seat=turn(here.x-centre.x,here.z-centre.z,-vehicle.yaw);
 const plan=planDrive(sceneMap(project),{...centre,yaw:vehicle.yaw},target,{clearance:width/2+.05,radius:turningRadius(ride)*Math.max(1,scale)});
 if(!plan)return{ok:false,message:'There’s no way through to that spot for the vehicle. Try somewhere more open.'};
 if(plan.length<.5)return{ok:false,message:'The vehicle is already there.'};
 // The driver's route: each point of the vehicle's, less where the driver sits, turned with the vehicle along the way.
 const driver:Point[]=plan.points.map((p,i)=>{const h=along(plan.points,routeLength(plan.points.slice(0,i+1))).heading,d=turn(seat.x,seat.z,h);return{x:p.x+d.x,z:p.z+d.z};});
 driver[0]={x:here.x,z:here.z};
 // Its pace: the drive it follows on from, or the vehicle's usual speed.
 const before=moving(previous,ride)?previous:undefined,v=studioTravel(ride,before?.travelSpeed)!,speed=before?.path?routeLength([{x:0,z:0},...before.path.map(([x,z])=>({x,z}))])/before.duration:Math.abs(v[2])||5;
 const fromRest=!before,toRest=!moving(replace?next:track.beats[after+1],ride);
 const relative=(p:Point):[number,number]=>[Math.round((p.x-here.x)*1000)/1000,Math.round((p.z-here.z)*1000)/1000];
 const whole=driver.slice(1).map(relative),seconds=driveSeconds(whole,speed,fromRest,toRest);
 // Long drives become several actions of at most 12 seconds each, split along the route at equal stretches of time.
 const parts=Math.max(1,Math.ceil(seconds/MAX_ACTION),Math.ceil(driver.length/MAX_POINTS)),length=routeLength(driver),cut:number[]=[];
 for(let n=1;n<parts;n++){let lo=0,hi=length;for(let k=0;k<30;k++){const m=(lo+hi)/2,t=driveSeconds(clipRoute(driver,0,m).slice(1).map(relative),speed,fromRest,false);if(t<seconds*n/parts)lo=m;else hi=m;}cut.push(lo);}
 const ends=[0,...cut,length],added:Beat[]=[],id=(n:number)=>`${previous.id}-drive-${Date.now().toString(36)}-${n}`;
 for(let n=0;n<parts;n++){
  const piece=clipRoute(driver,ends[n],ends[n+1]),origin=piece[0],path=piece.slice(1).map(p=>[Math.round((p.x-origin.x)*1000)/1000,Math.round((p.z-origin.z)*1000)/1000]as [number,number]);
  const t=driveSeconds(path,speed,fromRest&&n===0,toRest&&n===parts-1);
  added.push({id:id(n),clip:ride,duration:Math.min(MAX_ACTION,Math.max(.5,Math.round(t*100)/100)),move:true,exact:true,path,
   ...(previous.vehicleId?{vehicleId:previous.vehicleId}:{}),...(previous.showVehicle!==undefined?{showVehicle:previous.showVehicle}:{})});
 }
 track.beats.splice(after+1,removed,...added);
 // Adding travel moves the middle of the driver's route, and so its placement: keep the earlier actions in place.
 const now=new VehicleStage(project,time,bodies).actor(track);track.x+=here.x-now.x;track.z+=here.z-now.z;
 track.x=Math.round(track.x*1000)/1000;track.z=Math.round(track.z*1000)/1000;
 if(Math.abs(track.x)>STAGE_LIMIT||Math.abs(track.z)>STAGE_LIMIT)return{ok:false,message:'That drive takes the character too far from the middle of the set.'};
 return{ok:true,message:`Drives there${plan.moved?', stopping at the nearest place the vehicle fits':''}.`,index:after+added.length};
}

/** The stretch of a route from `a` to `b` metres along it, with its end points. */
function clipRoute(points:readonly Point[],a:number,b:number):Point[]{
 const out:Point[]=[];let walked=0;
 const at=(i:number,d:number)=>{const p=points[i-1],q=points[i],l=Math.hypot(q.x-p.x,q.z-p.z)||1,t=Math.max(0,Math.min(1,(d-walked)/l));return{x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t};};
 for(let i=1;i<points.length;i++){
  const p=points[i-1],q=points[i],l=Math.hypot(q.x-p.x,q.z-p.z);
  if(walked+l>=a&&!out.length)out.push(at(i,a));
  if(walked+l>a&&walked+l<b)out.push(q);
  if(walked+l>=b){out.push(at(i,b));break;}
  walked+=l;
 }
 if(out.length<2)out.push(points[points.length-1]);
 return out;
}
