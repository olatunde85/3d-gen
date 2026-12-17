import {BODY_BASE,VEHICLE_BODIES,type VehicleBody} from '../three/props/vehicle-bodies';
/** Deterministic pickup dynamics and oriented collision, shared by preview and exports. */
import type {VehicleSurface} from './vehicle-surfaces';
import {blocked,clearPath,distance,type Point,type Rect} from './world';
/** The motorboat is the city waterway's: it is never a project's vehicle choice, so it stays out of DRIVE_VEHICLES. */
export type DriveBase='pickup'|'sports_car'|'suv'|'motorcycle'|'motorboat';
/** Drivable vehicles: the four fitted bases and the bodies that borrow their rider posture and boarding. */
export type DriveVehicle=DriveBase|VehicleBody;
export const DRIVE_VEHICLES:readonly DriveVehicle[]=['pickup','sports_car','suv','motorcycle',...VEHICLE_BODIES];
export const driveBase=(model:DriveVehicle='pickup'):DriveBase=>(BODY_BASE as Record<string,DriveBase>)[model]??model as DriveBase;
export const DRIVE_NAMES:Record<DriveVehicle,string>={pickup:'pickup',sports_car:'sports car',suv:'SUV',motorcycle:'motorcycle',danfo:'danfo',van:'van',bus:'bus',truck:'truck',keke:'keke',quad:'quad bike',scooter:'scooter',kart:'go-kart',saloon:'saloon',muscle:'muscle car',motorboat:'speedboat'};
export interface DrivingSettings {color:string;pace:'relaxed'|'standard'|'fast';model?:DriveVehicle;/** A city service vehicle's paint, such as the hospital's ambulance. Not part of project files. */livery?:CityLivery}
export type CityLivery='ambulance'|'delivery'|'police'|'taxi'|'garage';
export const defaultDriving=():DrivingSettings=>({color:'#294c60',pace:'standard'});
export function parseDriving(raw:unknown):DrivingSettings|undefined {
 if(raw===undefined)return undefined;if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Use valid pickup settings.');
 const p=raw as Record<string,unknown>;for(const k of Object.keys(p))if(!['color','pace','model'].includes(k))throw Error(`Unsupported vehicle setting: ${k}.`);
 const result={...defaultDriving(),...p};if(typeof result.color!=='string'||!/^#[a-f0-9]{6}$/i.test(result.color))throw Error('Choose a six-digit vehicle paint colour.');if(!['relaxed','standard','fast'].includes(result.pace as string))throw Error('Choose Relaxed, Standard or Fast driving pace.');if(result.model!==undefined&&!DRIVE_VEHICLES.includes(result.model as DriveVehicle))throw Error(`Choose a vehicle: ${DRIVE_VEHICLES.join(', ')}.`);if(result.model==='bus')throw Error('The bus is too long for mission routes; it appears in the city and in races.');return result as DrivingSettings;
}
export interface PassengerFit {seat:Point;stand:Point}
export interface CarFit {model?:DriveVehicle;surfaces?:VehicleSurface[];passenger?:PassengerFit;box:Rect;height:number;stand:Point;scale:number}
export const defaultCarFit=():CarFit=>({box:{minX:-1.75,maxX:.95,minZ:-2.8,maxZ:3.4},height:2.2,stand:{x:1.5,z:0},passenger:{seat:{x:-.72,z:0},stand:{x:-2.3,z:0}},scale:1});
export interface CarPose extends Point {yaw:number}
export interface CarState extends CarPose {speed:number;steer:number;distance:number;phase:'parked'|'boarding'|'driving'|'alighting';time:number;fit:CarFit;blocked:number;health?:number;damageCooldown?:number}
export const DRIVE={boarding:1.05,alighting:1.05,reverse:14,acceleration:14,braking:25,wheelbase:3.47}as const;
export const topSpeed=(settings:DrivingSettings)=>({relaxed:19,standard:27,fast:37}[settings.pace])*({pickup:1,sports_car:1.25,suv:.9,motorcycle:1.15,danfo:.85,van:.9,bus:.7,truck:.75,keke:.6,quad:.95,scooter:.8,kart:1,saloon:1.05,muscle:1.3,motorboat:.9}[settings.model??'pickup']);
/** The visible pickup zone and success test use the same body-sized radius. */
export const pickupExtractionRadius=(fit:CarFit)=>Math.max(4.2,(fit.box.maxZ-fit.box.minZ)/2+1.1,(fit.box.maxX-fit.box.minX)/2+1.1);
export const pickupAtExtraction=(car:CarState,exit:Point)=>Math.hypot(car.x-exit.x,car.z-exit.z)<=pickupExtractionRadius(car.fit)&&Math.abs(car.speed)<=2.5;
export function carPoint(car:CarPose,p:Point):Point {const c=Math.cos(car.yaw),s=Math.sin(car.yaw);return {x:car.x+c*p.x+s*p.z,z:car.z-s*p.x+c*p.z};}
export function driverStand(car:CarState){return {...carPoint(car,car.fit.stand),yaw:car.yaw};}
export function passengerStand(car:CarState){return {...carPoint(car,car.fit.passenger?.stand??{x:car.fit.box.minX-.6,z:0}),yaw:car.yaw};}
/**
 * A walk from `from` to the door point `to` that goes round the car rather than through it: straight when the line
 * clears the body, otherwise by the corners on the door's side (and across the nose or tail when starting on the far side).
 */
export function walkAround(car:CarPose,fit:CarFit,from:Point,to:Point,margin=.55):Point[]{
 const c=Math.cos(car.yaw),s=Math.sin(car.yaw),local=(p:Point)=>{const dx=p.x-car.x,dz=p.z-car.z;return {x:c*dx-s*dz,z:s*dx+c*dz};};
 const P=local(from),D=local(to),fb=fit.box,mid=(fb.minX+fb.maxX)/2,gap=D.x<mid?fb.minX-D.x:D.x-fb.maxX;margin=Math.max(.1,Math.min(margin,gap-.05));
 const b={minX:fb.minX-margin,maxX:fb.maxX+margin,minZ:fb.minZ-margin,maxZ:fb.maxZ+margin};
 // Whether a straight leg passes through the inside of the body.
 const crosses=(a:Point,e:Point)=>{let t0=0,t1=1;const d={x:e.x-a.x,z:e.z-a.z};for(const [p,q] of [[-d.x,a.x-b.minX],[d.x,b.maxX-a.x],[-d.z,a.z-b.minZ],[d.z,b.maxZ-a.z]]){if(Math.abs(p)<1e-9){if(q<0)return false;continue;}const r=q/p;if(p<0)t0=Math.max(t0,r);else t1=Math.min(t1,r);if(t0>t1)return false;}return t1-t0>1e-6;};
 if(!crosses(P,D))return [from,to];
 const side=D.x<mid?b.minX:b.maxX,far=side===b.minX?b.maxX:b.minX,end=Math.abs(P.z-b.maxZ)+Math.abs(D.z-b.maxZ)<=Math.abs(P.z-b.minZ)+Math.abs(D.z-b.minZ)?b.maxZ:b.minZ;
 const across=P.z>b.minZ&&P.z<b.maxZ&&(side===b.minX?P.x>b.maxX:P.x<b.minX);
 return [from,...(across?[{x:far,z:end}]:[]),{x:side,z:end},to].map((p,i,all)=>i===0||i===all.length-1?p:carPoint(car,p));
}
/** The point a fraction `k` of the way along a walk, and the heading of the leg it is on. */
export function alongWalk(path:readonly Point[],k:number):Point&{yaw:number}{
 const legs=path.slice(1).map((p,i)=>Math.hypot(p.x-path[i].x,p.z-path[i].z)),total=legs.reduce((a,b)=>a+b,0);let d=Math.max(0,Math.min(1,k))*total;
 for(let i=0;i<legs.length;i++){const a=path[i],e=path[i+1];if(d<=legs[i]||i===legs.length-1){const t=legs[i]?Math.min(1,d/legs[i]):1;return {x:a.x+(e.x-a.x)*t,z:a.z+(e.z-a.z)*t,yaw:Math.atan2(e.x-a.x,e.z-a.z)};}d-=legs[i];}
 return {...path[0],yaw:0};
}
export function passengerSeat(car:CarState){return carPoint(car,car.fit.passenger?.seat??{x:-.72*car.fit.scale,z:0});}
export function passengerEntryClear(car:CarState,radius:number,rects:readonly Rect[],people:readonly (Point&{radius:number})[]=[],bounds?:Rect){const p=passengerStand(car);return (!bounds||p.x>bounds.minX+radius&&p.x<bounds.maxX-radius&&p.z>bounds.minZ+radius&&p.z<bounds.maxZ-radius)&&!blocked(p,radius,rects)&&!carTouchesPerson(car,car.fit,{...p,radius})&&people.every(q=>Math.hypot(p.x-q.x,p.z-q.z)>radius+q.radius+.08);}
export function carCorners(car:CarPose,fit:CarFit){const b=fit.box;return [{x:b.minX,z:b.minZ},{x:b.maxX,z:b.minZ},{x:b.maxX,z:b.maxZ},{x:b.minX,z:b.maxZ}].map(p=>carPoint(car,p));}
export function carBounds(car:CarPose,fit:CarFit):Rect {const p=carCorners(car,fit);return {minX:Math.min(...p.map(p=>p.x)),maxX:Math.max(...p.map(p=>p.x)),minZ:Math.min(...p.map(p=>p.z)),maxZ:Math.max(...p.map(p=>p.z))};}
export function carObstacle(car:CarState):Rect{return {...carBounds(car,car.fit),obb:{x:car.x,z:car.z,yaw:car.yaw,box:car.fit.box}};}
export function carTouches(car:CarPose,fit:CarFit,rect:Rect){
 const points=carCorners(car,fit),corners=[{x:rect.minX,z:rect.minZ},{x:rect.maxX,z:rect.minZ},{x:rect.maxX,z:rect.maxZ},{x:rect.minX,z:rect.maxZ}],c=Math.cos(car.yaw),s=Math.sin(car.yaw);
 for(const axis of [{x:1,z:0},{x:0,z:1},{x:c,z:-s},{x:s,z:c}]){const a=points.map(p=>p.x*axis.x+p.z*axis.z),b=corners.map(p=>p.x*axis.x+p.z*axis.z);if(Math.max(...a)<=Math.min(...b)+1e-5||Math.max(...b)<=Math.min(...a)+1e-5)return false;}return true;
}
export function carLocal(car:CarPose,p:Point):Point {const c=Math.cos(car.yaw),s=Math.sin(car.yaw),dx=p.x-car.x,dz=p.z-car.z;return {x:c*dx-s*dz,z:s*dx+c*dz};}
export function carTouchesPerson(car:CarPose,fit:CarFit,p:Point&{radius:number}){
 return blocked(carLocal(car,p),p.radius,[fit.box]);
}
export function carClear(car:CarPose,fit:CarFit,rects:readonly Rect[],bounds:Rect,people:readonly (Point&{radius:number})[]=[]){
 return carCorners(car,fit).every(p=>p.x>bounds.minX+.2&&p.x<bounds.maxX-.2&&p.z>bounds.minZ+.2&&p.z<bounds.maxZ-.2)&&!rects.some(r=>carTouches(car,fit,r))&&!people.some(p=>carTouchesPerson(car,fit,p));
}
export function entryClear(car:CarState,radius:number,rects:readonly Rect[],people:readonly (Point&{radius:number})[]=[]){const p=driverStand(car);return !blocked(p,radius,rects)&&!carTouchesPerson(car,car.fit,{...p,radius})&&people.every(q=>Math.hypot(p.x-q.x,p.z-q.z)>radius+q.radius+.08);}
export function motorcycleEntry(car:CarState,from:Point,radius:number,rects:readonly Rect[],people:readonly (Point&{radius:number})[]=[],bounds?:Rect){
 const candidates=[driverStand(car),{...carPoint(car,{x:-car.fit.stand.x,z:car.fit.stand.z}),yaw:car.yaw}].sort((a,b)=>distance(from,a)-distance(from,b));
 return candidates.find(p=>distance(from,p)<2.7&&(!bounds||p.x>bounds.minX+radius&&p.x<bounds.maxX-radius&&p.z>bounds.minZ+radius&&p.z<bounds.maxZ-radius)&&!blocked(p,radius,rects)&&!carTouchesPerson(car,car.fit,{...p,radius})&&people.every(q=>distance(p,q)>radius+q.radius+.08)&&clearPath(from,p,rects,radius));
}
export function canReachDoor(from:Point,car:CarState,radius:number,rects:readonly Rect[],hull?:readonly Rect[]){const stand=driverStand(car);return Math.hypot(from.x-stand.x,from.z-stand.z)<1.6&&clearPath(from,stand,rects,radius)&&(hull?clearPath(from,stand,hull,radius):clearPath(carLocal(car,from),car.fit.stand,[car.fit.box],radius));}
/** Substeps bound both translation and corner sweep, preventing thin-wall tunnelling at speed. */
export function driveStep(car:CarState,dt:number,throttle:number,steer:number,brake:boolean,settings:DrivingSettings,rects:readonly Rect[],bounds:Rect,people:readonly (Point&{radius:number})[]=[]){
 car.blocked=Math.max(0,car.blocked-dt);car.damageCooldown=Math.max(0,(car.damageCooldown??0)-dt);if(car.health!==undefined&&car.health<=0){car.speed=0;return;}const t=Number.isFinite(throttle)?Math.max(-1,Math.min(1,throttle)):0,r=Number.isFinite(steer)?Math.max(-1,Math.min(1,steer)):0;
 // Weighty steering: the wheel turns in over a moment rather than at once. Above 12 m/s it turns in more gently, and
 // above 18 m/s lock and turn rate ease off, so fast cars carve steady arcs instead of snapping round. A two-wheeler
 // steers with its bars at walking pace but has to lean into a turn at speed, so its lock falls away sooner and the
 // turn builds as the lean comes in.
 // A boat answers its helm slowly and coasts when the throttle closes.
 const v=Math.abs(car.speed),twoWheel=car.fit.model==='motorcycle'||car.fit.model==='scooter',boat=car.fit.model==='motorboat';
 const lock=boat?.42:twoWheel?.5/(1+Math.max(0,v-4)/9):.46/(1+Math.max(0,v-18)/10),respond=boat?2.6:twoWheel?6.5-3.5*Math.min(1,Math.max(0,(v-4)/12)):6-2.5*Math.min(1,Math.max(0,(v-12)/15));
 car.steer+=(r*lock-car.steer)*(1-Math.exp(-dt*respond));
 const desired=brake?0:t>0?topSpeed(settings)*t:t<0?DRIVE.reverse*t:0,rate=brake||car.speed*desired<0?(boat?7:DRIVE.braking):t?(boat?9:DRIVE.acceleration):boat?1.2:2;
 car.speed+=Math.max(-rate*dt,Math.min(rate*dt,desired-car.speed));if(Math.abs(car.speed)<.01)car.speed=0;
 const yawRate=-car.speed/(DRIVE.wheelbase*car.fit.scale)*Math.tan(car.steer),yawCap=1.55-.45*Math.min(1,Math.max(0,(Math.abs(car.speed)-18)/9)),turn=Math.max(-yawCap,Math.min(yawCap,yawRate))*dt,travel=car.speed*dt,b=car.fit.box,radius=Math.hypot(Math.max(Math.abs(b.minX),Math.abs(b.maxX)),Math.max(Math.abs(b.minZ),Math.abs(b.maxZ))),steps=Math.max(1,Math.ceil((Math.abs(travel)+radius*Math.abs(turn))/.055));
 for(let i=0;i<steps;i++){const yaw=car.yaw+turn/steps;let p={x:car.x+Math.sin(yaw)*travel/steps,z:car.z+Math.cos(yaw)*travel/steps,yaw};
  // A boat's hull fends off a quay it scrapes: it eases a few centimetres clear instead of stopping dead.
  if(boat&&!carClear(p,car.fit,rects,bounds,people)){const off=[{x:0,z:.06},{x:0,z:-.06},{x:.06,z:0},{x:-.06,z:0}].map(o=>({...p,x:p.x+o.x,z:p.z+o.z})).find(q=>carClear(q,car.fit,rects,bounds,people));if(off){p=off;car.speed*=.985;}}
  if(!carClear(p,car.fit,rects,bounds,people)){if(car.health!==undefined&&Math.abs(car.speed)>2.5&&car.damageCooldown===0){car.health=Math.max(0,car.health-Math.min(12,Math.ceil(Math.abs(car.speed))));car.damageCooldown=.7;}car.speed=0;car.blocked=.55;break;}Object.assign(car,p);car.distance+=travel/steps;}
}
