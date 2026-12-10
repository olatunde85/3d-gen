/**
 * Taxi fares in the free-roam city. A yellow cab waits at the rank on the avenue; stopped there in it, the player
 * starts a shift. Each fare waits at the kerb by a named place (a park, a plaza, the hospital, the harbour…): pull up,
 * let them climb in, and drive them to another place before their patience runs out. The meter pays by the distance,
 * plus a tip for time to spare; a fare who waits too long gets out, which ends the shift.
 */
import type {CarPose} from './driving';
import type {CityPlace} from './city-places';
import {distance,type Point} from './world';

/** The rank on the avenue, north of the start, out of the way of the shops and the hospital's bay. */
export const TAXI_RANK={bay:{x:9,z:-24,yaw:Math.PI} as CarPose,bays:[{x:9,z:-24,yaw:Math.PI},{x:9,z:-38,yaw:Math.PI},{x:-9,z:-24,yaw:Math.PI}] as CarPose[]} as const;
export const SHIFT_FARES=5,BOARD_SECONDS=2,FARE_REACH=6;
export interface Fare {from:CityPlace;to:CityPlace;picked:boolean;boarding:number;arriving:number;limit:number;elapsed:number}
export interface TaxiShift {served:number;earned:number;fare:Fare;away:number}
export type TaxiEvent={kind:'boarded'|'paid'|'complete'|'walked'|'abandoned';pay?:number};

const trip=(a:Point,b:Point)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z);
/** The next fare: waiting somewhere a short drive from the cab, going somewhere a real drive away. */
export function nextFare(places:readonly CityPlace[],cab:Point,served:number,seed:number):Fare{
 const rand=(n:number)=>{const x=Math.sin(seed*12.9898+n*78.233)*43758.5453;return x-Math.floor(x);};
 const near=places.filter(p=>trip(p.at,cab)>25&&trip(p.at,cab)<190),from=(near.length?near:places)[Math.floor(rand(1)*(near.length||places.length))];
 const far=places.filter(p=>p!==from&&trip(p.at,from.at)>90),to=(far.length?far:places.filter(p=>p!==from))[Math.floor(rand(2)*(far.length||places.length-1))];
 return {from,to,picked:false,boarding:0,arriving:0,limit:Math.round(trip(cab,from.at)/9+trip(from.at,to.at)/(10+served*.4)+30-served*2),elapsed:0};
}
export const farePay=(fare:Fare)=>25+Math.round(trip(fare.from.at,fare.to.at)*.14)+Math.max(0,Math.round(fare.limit-fare.elapsed));

/** One step of a shift. `cab` is the taxi while the player drives it. */
export function taxiStep(shift:TaxiShift,dt:number,cab:(Point&{speed:number})|undefined):TaxiEvent|undefined{
 const fare=shift.fare;
 if(!cab){shift.away+=dt;if(shift.away>20)return {kind:'abandoned'};}else shift.away=0;
 fare.elapsed+=dt;if(fare.elapsed>fare.limit)return {kind:'walked'};
 if(!cab)return;
 const slow=Math.abs(cab.speed)<1.2;
 if(!fare.picked){if(slow&&distance(cab,fare.from.at)<FARE_REACH){fare.boarding+=dt;if(fare.boarding>=BOARD_SECONDS){fare.picked=true;return {kind:'boarded'};}}else fare.boarding=0;return;}
 if(!slow||distance(cab,fare.to.at)>=FARE_REACH){fare.arriving=0;return;}
 fare.arriving+=dt;if(fare.arriving<1)return;
 const pay=farePay(fare);shift.served++;shift.earned+=pay;return {kind:shift.served>=SHIFT_FARES?'complete':'paid',pay};
}
