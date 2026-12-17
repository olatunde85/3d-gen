/**
 * A filmed vehicle's lamps and steering at one moment of the film, read from the film's own motion around that moment so
 * every frame shows the same however the film is played, scrubbed or exported. The front wheels steer as tightly as the
 * vehicle is turning. With someone at the wheel the headlamps shine
 * by the scene's time of day, the brake lamps light as it slows and while it stands, the indicators flash from a moment
 * before a turn until it straightens out, and the reversing lamps light while it backs up. A parked vehicle, or one
 * being boarded or left, has its lamps off.
 */
import {blinkOn} from '../three/props/vehicle-lights';
import type {StudioProject} from './project';
import {VehicleStage,type StagedVehicle,type VehicleBody} from './vehicle-stage';

export interface FilmDriving {headlights:number;brake:number;left:boolean;right:boolean;reverse:boolean;
 /** How sharply it turns: radians of heading per metre, positive turning left. */
 curvature:number}
const OFF:FilmDriving={headlights:0,brake:0,left:false,right:false,reverse:false,curvature:0};
/** Seconds either side of the moment for speed and braking, and the turn window: from just before to a moment ahead. */
const STEP=.3,TURN_FROM=-.3,TURN_TO=2,TURN=20;
const wrap=(deg:number)=>((deg%360)+540)%360-180;

/** Vehicle stages at nearby times, kept for the frames that follow (a frame's later samples are the next frames' earlier ones). */
class Stages {
 private project?:StudioProject;private stages=new Map<number,VehicleStage>();
 at(project:StudioProject,time:number,bodies:ReadonlyMap<string,VehicleBody>){
  if(project!==this.project){this.project=project;this.stages.clear();}
  const key=Math.round(time*1000)/1000;let stage=this.stages.get(key);
  if(!stage){stage=new VehicleStage(project,Math.max(0,key),bodies);this.stages.set(key,stage);if(this.stages.size>32)this.stages.delete(this.stages.keys().next().value!);}
  return stage;
 }
}

export class FilmDrivingReader {
 private stages=new Stages();
 /** `headlights` is the scene's level for its time of day (see headlightLevel). */
 read(project:StudioProject,time:number,bodies:ReadonlyMap<string,VehicleBody>,state:StagedVehicle,headlights:number):FilmDriving{
  if(!state.active||state.parked||state.clip.vehicleTransition)return OFF;
  const at=(t:number)=>this.stages.at(project,time+t,bodies).vehicles.get(state.id),before=at(-STEP),after=at(STEP);
  if(!before||!after)return {...OFF,headlights};
  // Steering: the turn between the moments either side, over the distance driven between them.
  const near=time>=STEP?before:state,moved=Math.hypot(after.x-near.x,after.z-near.z),curvature=moved>.05?wrap(after.yaw-near.yaw)*Math.PI/180/moved:0;
  // Speed along the vehicle's heading, so backing up reads as negative.
  const yaw=state.yaw*Math.PI/180,fx=Math.sin(yaw),fz=Math.cos(yaw),along=(a:StagedVehicle,b:StagedVehicle)=>((b.x-a.x)*fx+(b.z-a.z)*fz)/STEP;
  const v0=time>=STEP?along(before,state):along(state,after),v1=along(state,after),speed=(v0+v1)/2,accel=(v1-v0)/STEP;
  // A clip driven on the spot turns its wheels without moving the vehicle: that is cruising, not standing.
  const rolling=Math.abs(after.distance-state.distance)/STEP>.3&&after.active?.index===state.active.index;
  const standing=Math.abs(speed)<.2&&!rolling,brake=standing||accel<-2&&Math.max(Math.abs(v0),Math.abs(v1))>.5?1:0;
  // Positive yaw turns towards the vehicle's left (+x).
  const from=at(TURN_FROM),to=at(TURN_TO),turn=from&&to&&to.active?wrap(to.yaw-from.yaw):0,flash=Math.abs(turn)>TURN&&blinkOn(time);
  return {headlights,brake,left:flash&&turn>0,right:flash&&turn<0,reverse:speed<-.3,curvature:speed<0?-curvature:curvature};
 }
}
