/**
 * Paramedic shifts in the free-roam city. The hospital's ambulance waits in its bay; stopped there, the player starts
 * a shift. Each call places an injured person at the kerb of one of the district's roads, with a time limit from the
 * drive there and back. Stop beside them to load them, then bring them to the bay before time runs out. Every patient
 * pays more than the last; five make a full shift, and losing one ends it.
 */
import type {CarPose} from './driving';
import {sample,type TrafficLoop} from './traffic';
import {distance,type Point} from './world';

/** The hospital takes the city block north-west of the middle; its ambulance bay is on the avenue beside it. */
export const HOSPITAL={x:-39,z:-39,blockId:'city-block-w0-n0',bay:{x:-21.5,z:-39,yaw:Math.PI} as CarPose,bays:[{x:-21.5,z:-39,yaw:Math.PI},{x:-21.5,z:-44,yaw:Math.PI},{x:-21.5,z:-34,yaw:Math.PI}] as CarPose[]} as const;
/** The hospital block's wall colour, which also marks it as the hospital in a built world. */
export const HOSPITAL_COLOR='#e7e3da';
export const SHIFT_PATIENTS=5,LOAD_SECONDS=2.6,PATIENT_REACH=6,BAY_REACH=7;
export interface Patient {at:Point;yaw:number;limit:number;elapsed:number;picked:boolean;loading:number}
export interface Shift {served:number;earned:number;patient:Patient;away:number}
export type ShiftEvent={kind:'loaded'|'delivered'|'complete'|'lost'|'abandoned';pay?:number};

/** Pay for the next delivery: more for each patient already saved, plus whatever time is left. */
export const patientPay=(served:number,patient:Patient)=>150+served*50+Math.max(0,Math.round(patient.limit-patient.elapsed))*2;

/** A spot at the kerb beside one of the district's traffic lanes, a drive away from `from`, chosen by `seed`. */
export function kerbCall(loops:readonly TrafficLoop[],seed:number,from:Point,near=55,far=240,places:readonly {at:Point;yaw:number}[]=[]):{p:Point;yaw:number}{
 const rand=(n:number)=>{const x=Math.sin(seed*12.9898+n*78.233)*43758.5453;return x-Math.floor(x);};
 // Every other call or so comes from one of the city's named places (a park, a plaza, the quay) when one is in range.
 const named=places.filter(p=>{const d=distance(p.at,from);return d>near&&d<far;});if(named.length&&rand(99)<.5){const p=named[Math.floor(rand(98)*named.length)];return {p:p.at,yaw:p.yaw};}
 for(let k=0;k<24;k++){const loop=loops[Math.floor(rand(k)*loops.length)],q=sample(loop,rand(k+50)*loop.length),kerb={x:q.x-Math.cos(q.yaw)*3,z:q.z+Math.sin(q.yaw)*3},d=distance(kerb,from);if(d>near&&d<far)return {p:kerb,yaw:q.yaw};}
 const loop=loops[0],q=sample(loop,loop.length/2);return {p:{x:q.x-Math.cos(q.yaw)*3,z:q.z+Math.sin(q.yaw)*3},yaw:q.yaw};
}
/** A call somewhere on the district's roads: at the kerb beside a traffic lane, not too near the hospital, chosen by `seed`. */
export function callPatient(loops:readonly TrafficLoop[],served:number,seed:number,from:Point=HOSPITAL.bay,places:readonly {at:Point;yaw:number}[]=[]):Patient{
 const best=kerbCall(loops,seed,from,55,240,places);
 // Time for the drive out and back on the city grid, tighter as the shift goes on.
 const trip=(Math.abs(best.p.x-from.x)+Math.abs(best.p.z-from.z))*2,limit=Math.round(trip/(11+served)+22-served*2);
 return {at:best.p,yaw:best.yaw,limit,elapsed:0,picked:false,loading:0};
}

/** One step of a shift. `ambulance` is the ambulance while the player drives it. */
export function shiftStep(shift:Shift,dt:number,ambulance:(Point&{speed:number})|undefined,bay:Point=HOSPITAL.bay):ShiftEvent|undefined{
 const patient=shift.patient;
 if(!ambulance){shift.away+=dt;if(shift.away>20)return {kind:'abandoned'};}else shift.away=0;
 patient.elapsed+=dt;
 if(patient.elapsed>patient.limit)return {kind:'lost'};
 if(!ambulance)return;
 const slow=Math.abs(ambulance.speed)<1.5;
 if(!patient.picked){if(slow&&distance(ambulance,patient.at)<PATIENT_REACH){patient.loading+=dt;if(patient.loading>=LOAD_SECONDS){patient.picked=true;return {kind:'loaded'};}}else patient.loading=0;return;}
 if(slow&&distance(ambulance,bay)<BAY_REACH){const pay=patientPay(shift.served,patient);shift.served++;shift.earned+=pay;return {kind:shift.served>=SHIFT_PATIENTS?'complete':'delivered',pay};}
}
