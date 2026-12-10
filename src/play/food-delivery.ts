/**
 * Food delivery shifts in the free-roam city. Ara Kitchen sits across the avenue from the hospital, with a delivery
 * motorbike (the motorcycle with its delivery box) at the kerb. Stopped there on the bike, the player starts a shift:
 * collect an order at the kitchen, ride it to a customer's door at the kerb somewhere in the district before it goes
 * cold, then come back for the next. Each order pays a fee and a tip for the time left; a late order ends the shift.
 */
import type {CarPose} from './driving';
import {kerbCall} from './paramedic';
import type {TrafficLoop} from './traffic';
import {distance,type Point} from './world';

/** The kitchen takes the block north-east of the middle, facing the hospital across the avenue. */
export const KITCHEN={blockId:'city-block-e0-n0',bay:{x:21.5,z:-39,yaw:Math.PI} as CarPose,bays:[{x:21.5,z:-39,yaw:Math.PI},{x:21.5,z:-44,yaw:Math.PI},{x:21.5,z:-34,yaw:Math.PI}] as CarPose[]} as const;
export const KITCHEN_COLOR='#d9a35b',SHIFT_ORDERS=6,HANDOFF_SECONDS=1,DOOR_REACH=4.5,COUNTER_REACH=6;
export interface Order {to:Point;yaw:number;limit:number;elapsed:number;collected:boolean;handoff:number}
export interface Round {delivered:number;earned:number;order:Order;away:number}
export type RoundEvent={kind:'collected'|'delivered'|'complete'|'late'|'abandoned';pay?:number};

export const orderPay=(order:Order)=>60+Math.max(0,Math.round(order.limit-order.elapsed))*3;
/** The next order: a door a ride away from the kitchen, timed for the trip there with a little in hand. */
export function takeOrder(loops:readonly TrafficLoop[],delivered:number,seed:number,places:readonly {at:Point;yaw:number}[]=[]):Order{
 const spot=kerbCall(loops,seed,KITCHEN.bay,40,200,places),trip=Math.abs(spot.p.x-KITCHEN.bay.x)+Math.abs(spot.p.z-KITCHEN.bay.z);
 return {to:spot.p,yaw:spot.yaw,limit:Math.round(trip/(10+delivered*.5)+28-delivered*2),elapsed:0,collected:false,handoff:0};
}
/** One step of a round. `bike` is the delivery bike while the player rides it. The clock starts at the counter. */
export function roundStep(round:Round,dt:number,bike:(Point&{speed:number})|undefined):RoundEvent|undefined{
 const order=round.order;
 if(!bike){round.away+=dt;if(round.away>20)return {kind:'abandoned'};}else round.away=0;
 if(order.collected){order.elapsed+=dt;if(order.elapsed>order.limit)return {kind:'late'};}
 if(!bike)return;
 const slow=Math.abs(bike.speed)<1.2,at=order.collected?order.to:KITCHEN.bay,reach=order.collected?DOOR_REACH:COUNTER_REACH;
 if(!slow||distance(bike,at)>=reach){order.handoff=0;return;}
 order.handoff+=dt;if(order.handoff<HANDOFF_SECONDS)return;order.handoff=0;
 if(!order.collected){order.collected=true;return {kind:'collected'};}
 const pay=orderPay(order);round.delivered++;round.earned+=pay;return {kind:round.delivered>=SHIFT_ORDERS?'complete':'delivered',pay};
}
