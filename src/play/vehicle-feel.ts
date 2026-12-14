/**
 * Body motion and lamps for a driven vehicle: the body leans out of corners, dips under braking and squats under
 * power, the brake lamps light as it slows, the indicators flash through a turn, the reversing lamps light when it
 * backs up and the hazards flash once it is wrecked. Small angles about the vehicle's own origin, applied to the vehicle
 * and its occupants alike so seats and hands stay in contact.
 */
import type {Object3D} from 'three';
import type {Vehicle} from '../core/props/vehicle';
import {blinkOn,levelGroundParts} from '../core/props/vehicle-lights';
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export class VehicleFeel {
 private speed=0;private yaw=0;private ready=false;private roll=0;private pitch=0;private brake=0;
 /** Headlight level, 0..1, set from the time of day. */
 headlights=0;
 /** Leans into corners like a two-wheeler. */
 constructor(readonly lean=false,readonly boat=false){}
 private wave=0;private clock=0;private signal=0;private signalHold=0;
 update(vehicle:Vehicle,state:{speed:number;yaw:number;steer?:number;health?:number},dt:number,bodies:readonly Object3D[],extraPitch=0){
  const step=Math.min(.1,Math.max(1e-3,dt));
  if(!this.ready){this.speed=state.speed;this.yaw=state.yaw;this.ready=true;}
  const accel=(state.speed-this.speed)/step,yawRate=wrap(state.yaw-this.yaw)/step;this.speed=state.speed;this.yaw=state.yaw;
  const k=1-Math.exp(-step*7),clamp=(v:number,m:number)=>Math.max(-m,Math.min(m,v));
  // A car's body leans out of a corner; a two-wheeler and its rider lean into it, as far as the turn needs.
  const lean=this.boat?clamp(-yawRate*Math.abs(state.speed)*.008,.14):this.lean?clamp(-Math.atan(yawRate*Math.abs(state.speed)/9.8),.6):clamp(yawRate*Math.abs(state.speed)*.0042,.065);
  this.roll+=(lean-this.roll)*(this.lean?1-Math.exp(-step*5):k);
  // A boat's bow rises as it gets on the plane and it rocks gently on the water.
  this.wave+=step;const bow=this.boat?-.075*Math.min(1,Math.abs(state.speed)/12)+.012*Math.sin(this.wave*1.7):0;
  this.pitch+=(clamp(-accel*.0045,.045)+bow-this.pitch)*k;if(this.boat)this.roll+=.008*Math.sin(this.wave*1.3)*k;
  this.brake+=((accel<-4&&Math.abs(state.speed)>1?1:0)-this.brake)*(1-Math.exp(-step*14));
  for(const body of bodies){body.rotation.order='YXZ';body.rotation.x=this.pitch+extraPitch;body.rotation.z=this.roll;}
  levelGroundParts(vehicle.group);
  // Indicators follow the steering through a turn (negative steer turns left) and stay on a moment after it.
  this.clock+=step;const steer=state.steer??0;
  if(Math.abs(steer)>.22&&state.speed>.4){this.signal=steer<0?1:-1;this.signalHold=.6;}else if((this.signalHold-=step)<=0)this.signal=0;
  const wrecked=state.health!==undefined&&state.health<=0,on=blinkOn(this.clock);
  vehicle.setLights(this.brake,this.headlights,{left:on&&(wrecked||this.signal>0),right:on&&(wrecked||this.signal<0),reverse:!wrecked&&state.speed<-.3});
 }
 reset(){this.ready=false;this.roll=this.pitch=this.brake=0;this.signal=this.signalHold=0;}
}
/** Headlights by time of day. */
export const headlightLevel=(time?:string)=>time==='night'?1:time==='dusk'?.7:time==='dawn'?.5:0;
