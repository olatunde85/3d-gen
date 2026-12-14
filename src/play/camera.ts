import * as T from 'three';
import type {MotorBody} from './motor';
import type {Block} from './world';
import {defaultCamera,type CameraSettings,type CameraView} from './presentation';
export const CAMERA_TILT={min:0,max:80*Math.PI/180}as const;
/** What the game tells the camera each frame beyond the body: aiming, and the solid blocks it must not pass through. */
export interface CameraContext {aiming?:boolean;blocks?:readonly Block[]}
const FOV=48,AIM_FOV=43,wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/**
 * Follows the movement body only: actor facing, recoil and reactions never reframe it. On foot the third-person views
 * sit close behind the shoulder, swing gently behind a running character once the player stops turning the camera,
 * look a little ahead of the run, come in over the shoulder while aiming and pull in rather than pass through walls.
 */
/** A chase camera looks down on the road from about 14 degrees, so the car and the street ahead both stay in view. */
const DRIVE_TILT=14*Math.PI/180;
export class PlayCamera {
 private perspective=new T.PerspectiveCamera(FOV,1,.1,180);
 private orthographic=new T.OrthographicCamera(-5,5,5,-5,.1,180);
 private settings=defaultCamera();private current:CameraView='orbit';
 private center=new T.Vector3();private saved=new Map<CameraView,{azimuth:number;zoom:number;elevation:number}>();
 private pitch=14*Math.PI/180;private vehicleBlend=0;private orbitHold=0;
 private aimBlend=0;private sprintBlend=0;private arm=Infinity;private last?:{x:number;z:number};private pace={x:0,z:0};private ahead=new T.Vector3();
 private yawAngle=0;private placed=false;zoom=10.5;
 /** Setting the angle directly (a script placing the camera) holds it there until the player next turns the camera. */
 get azimuth(){return this.yawAngle;}set azimuth(value:number){this.yawAngle=value;this.placed=true;}
 get elevation(){return this.pitch;}
 get view(){return this.current;}
 get camera(){return this.current==='overhead'||this.current==='isometric'?this.orthographic:this.perspective;}
 configure(settings:CameraSettings,body:MotorBody){this.placed=false;this.vehicleBlend=0;this.orbitHold=0;this.settings=structuredClone(settings);this.saved.clear();this.current=settings.default;this.yawAngle=this.initialAngle(this.current,body);this.pitch=this.initialElevation(this.current);this.zoom=9;this.reset(body);}
 private initialAngle(view:CameraView,body:MotorBody){return view==='isometric'?Math.PI/4:view==='overhead'?0:wrap(body.yaw+Math.PI);}
 private initialElevation(view:CameraView){return view==='overhead'?Math.PI/2:view==='isometric'?Math.atan(1/Math.sqrt(2)):14*Math.PI/180;}
 setView(view:CameraView,body:MotorBody):boolean {
  if(!this.settings.allowed.includes(view)||view===this.current)return false;
  this.saved.set(this.current,{azimuth:this.yawAngle,zoom:this.zoom,elevation:this.pitch});this.current=view;
  const prior=this.saved.get(view);this.yawAngle=prior?.azimuth??this.initialAngle(view,body);this.pitch=prior?.elevation??this.initialElevation(view);this.zoom=prior?.zoom??10.5;this.reset(body);return true;
 }
 cycle(body:MotorBody,direction=1){const index=this.settings.allowed.indexOf(this.current);return this.setView(this.settings.allowed[(index+(direction<0?this.settings.allowed.length-1:1))%this.settings.allowed.length],body);}
 rotate(horizontal:number,vertical=0){
  if(!this.settings.rotate)return;this.orbitHold=2.5;this.placed=false;
  if(Number.isFinite(horizontal))this.yawAngle+=horizontal;
  if((this.current==='orbit'||this.current==='close')&&Number.isFinite(vertical))this.pitch=Math.max(CAMERA_TILT.min,Math.min(CAMERA_TILT.max,this.pitch+vertical));
 }
 /** Swing in behind a character turning to `yaw` (a run's first goal), in the views that follow from behind. */
 lookAlong(yaw:number){if(this.behind){this.yawAngle=wrap(yaw+Math.PI);this.orbitHold=0;}}
 dolly(delta:number){if(this.settings.zoom&&Number.isFinite(delta))this.zoom=Math.max(6,Math.min(15,this.zoom+delta));}
 private get behind(){return this.current==='orbit'||this.current==='close';}
 /** The point followed: shoulder height in the third-person views (lower while crouched), the hips from above. */
 private follow(body:MotorBody){
  const height=body.height*(1-.33*(body.crouch??0)),onFoot=height*.76,y=this.behind?onFoot+(.9-onFoot)*this.vehicleBlend:.9;
  return new T.Vector3(body.x,body.y+y,body.z);
 }
 reset(body:MotorBody){this.center.copy(this.follow(body));this.last=undefined;this.pace={x:0,z:0};this.ahead.set(0,0,0);this.arm=Infinity;this.aimBlend=0;this.sprintBlend=0;}
 update(body:MotorBody,dt:number,aspect:number,height:number,vehicle?:{yaw:number;speed:number},context:CameraContext={}){
  const step=Math.max(0,dt),ease=(rate:number)=>1-Math.exp(-step*rate);
  this.orbitHold=Math.max(0,this.orbitHold-step);this.vehicleBlend+=((vehicle?1:0)-this.vehicleBlend)*ease(4);if(Math.abs(this.vehicleBlend-(vehicle?1:0))<1e-3)this.vehicleBlend=vehicle?1:0;
  // Ground speed from the body's own movement (facing alone never moves the camera).
  if(this.last&&step>0){const vx=(body.x-this.last.x)/step,vz=(body.z-this.last.z)/step,k=ease(6);this.pace.x+=(vx-this.pace.x)*k;this.pace.z+=(vz-this.pace.z)*k;}
  this.last={x:body.x,z:body.z};const speed=Math.hypot(this.pace.x,this.pace.z);
  const aiming=!!context.aiming&&!vehicle&&this.behind;this.aimBlend+=((aiming?1:0)-this.aimBlend)*ease(aiming?9:5);
  this.sprintBlend+=((!vehicle&&speed>3.2?1:0)-this.sprintBlend)*ease(2.5);
  // Settle exactly once close, so a still character has a perfectly still camera.
  if(Math.abs(this.aimBlend-Math.round(this.aimBlend))<1e-3)this.aimBlend=Math.round(this.aimBlend);if(Math.abs(this.sprintBlend-Math.round(this.sprintBlend))<1e-3)this.sprintBlend=Math.round(this.sprintBlend);if(speed<.02){this.pace={x:0,z:0};}
  if(this.behind&&this.orbitHold===0){
   if(vehicle&&Math.abs(vehicle.speed)>.5)this.yawAngle+=wrap(vehicle.yaw+Math.PI-this.yawAngle)*ease(2.5);
   else if(!vehicle&&!aiming&&!this.placed&&speed>1){
    // Swing gently in behind a run, never round to face a character running at the camera.
    const off=wrap(Math.atan2(this.pace.x,this.pace.z)+Math.PI-this.yawAngle);
    if(Math.abs(off)<2.3)this.yawAngle+=off*ease(1.1*Math.min(1,speed/4.5));
   }
  }
  // Follow closely across the ground and softly up and down, so jumps and steps don't bounce the view.
  const goal=this.follow(body),flat=ease(this.behind?10:7);this.center.x+=(goal.x-this.center.x)*flat;this.center.z+=(goal.z-this.center.z)*flat;this.center.y+=(goal.y-this.center.y)*ease(this.behind?5:7);if(this.center.distanceTo(goal)<1e-4)this.center.copy(goal);
  const lead=this.behind&&!vehicle?Math.min(1,speed/4.5)*(1-this.aimBlend):0,want=vehicle&&this.behind?new T.Vector3(Math.sin(vehicle.yaw),0,Math.cos(vehicle.yaw)).multiplyScalar(Math.sign(vehicle.speed)*Math.min(5,Math.abs(vehicle.speed)*.18)):new T.Vector3(this.pace.x,0,this.pace.z).multiplyScalar(speed>.3?lead*.9/Math.max(speed,1e-6):0);this.ahead.lerp(want,ease(3));if(this.ahead.distanceTo(want)<1e-3)this.ahead.copy(want);
  const wide=aspect<.8?.9:aspect>1.8&&height<430?.65:1,d=this.zoom*wide,s=Math.sin(this.yawAngle),c=Math.cos(this.yawAngle),camera=this.camera;
  this.perspective.fov=FOV+(AIM_FOV-FOV)*this.aimBlend+5*this.sprintBlend*(1-this.aimBlend)+Math.min(8,Math.abs(vehicle?.speed??0)*.22)*this.vehicleBlend;this.perspective.aspect=aspect;this.perspective.updateProjectionMatrix();
  const half=d*(this.current==='overhead'?.9:.625);Object.assign(this.orthographic,{left:-half*aspect,right:half*aspect,top:half,bottom:-half});this.orthographic.updateProjectionMatrix();
  camera.up.set(0,1,0);
  if(this.current==='overhead'){
   camera.position.copy(this.center).add(new T.Vector3(0,d*1.65,0));camera.up.set(-s,0,-c);camera.lookAt(this.center);
  }else if(this.current==='isometric'){
   camera.position.copy(this.center).add(new T.Vector3(s*d,d/Math.sqrt(2),c*d));camera.lookAt(this.center);
  }else{
   // Over the right shoulder: closer and further across while aiming; a car keeps the wider chase distance.
   const close=this.current==='close',foot=Math.max(close?3.2:4,d*(close?.4:.58))*(1-this.aimBlend*(close?.15:.3)),radius=foot+(d*1.25-foot)*this.vehicleBlend;
   const shoulder=((close?.55:.3)+(.7-(close?.55:.3))*this.aimBlend)*wide*(aspect<.8?.5:1)*(1-this.vehicleBlend);
   const target=this.center.clone().add(this.ahead).add(new T.Vector3(c*shoulder,0,-s*shoulder)),tilt=this.pitch+(Math.min(.5,Math.max(DRIVE_TILT,this.pitch))-this.pitch)*this.vehicleBlend,horizontal=Math.cos(tilt),offset=new T.Vector3(s*horizontal,Math.sin(tilt),c*horizontal);
   const reach=this.clearance(target,offset,radius,context.blocks);this.arm=Math.min(reach,this.arm===Infinity?reach:this.arm+(reach-this.arm)*ease(reach<this.arm?25:2.5));if(Math.abs(reach-this.arm)<1e-3)this.arm=reach;
   camera.position.copy(target).addScaledVector(offset,Math.min(radius,this.arm));camera.lookAt(target);
  }
  camera.updateMatrixWorld();return camera;
 }
 /** How far the camera can sit from the target along `direction` before a solid block is in the way. */
 private clearance(target:T.Vector3,direction:T.Vector3,radius:number,blocks?:readonly Block[]){
  if(!blocks?.length)return radius;let near=radius;
  for(const b of blocks){
   const pad=.3,minX=b.x-b.w/2-pad,maxX=b.x+b.w/2+pad,minZ=b.z-b.d/2-pad,maxZ=b.z+b.d/2+pad,minY=(b.baseY??0)-pad,maxY=(b.baseY??0)+b.h+pad;
   if(b.h<1||b.kind==='water'||target.x>minX&&target.x<maxX&&target.z>minZ&&target.z<maxZ&&target.y>minY&&target.y<maxY)continue;
   let enter=0,exit=near,hit=true;
   for(const [o,v,lo,hi]of [[target.x,direction.x,minX,maxX],[target.y,direction.y,minY,maxY],[target.z,direction.z,minZ,maxZ]]as const){
    if(Math.abs(v)<1e-9){if(o<lo||o>hi){hit=false;break;}continue;}
    let a=(lo-o)/v,b2=(hi-o)/v;if(a>b2)[a,b2]=[b2,a];enter=Math.max(enter,a);exit=Math.min(exit,b2);if(enter>exit){hit=false;break;}
   }
   if(hit&&enter<near)near=enter;
  }
  return near<radius?Math.max(.9,near-.15):radius;
 }
}
