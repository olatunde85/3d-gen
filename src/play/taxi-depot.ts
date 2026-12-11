/**
 * Ara Cabs, the taxi depot (District and Vast sizes). A plot on the west side of the avenue holds the office at the
 * back and an open yard in front, where the cabs wait nose-out toward the avenue: get into one to start a shift. The
 * office sells the business; once it is the player's, their own fares pay more and the depot takes money while they
 * play, collected at the office.
 */
import type {Block} from './world';
import type {CarPose} from './driving';

export const DEPOT_PRICE=12000,DEPOT_RATE=.5,DEPOT_CAP=1500,OWNER_BONUS=.25;
export const DEPOT_COLOR='#2e3236',DEPOT_FRONT=-24,DEPOT_BACK=-56,DEPOT_YARD=-44;
export interface TaxiDepot {plot:string;z:number;office:{x:number;z:number};bays:CarPose[]}

/** The depot for a city size: beside the old rank in Vast, near the start in District; none in Local. */
export function taxiDepot(size:'local'|'district'|'vast'):TaxiDepot|undefined{
 if(size==='local')return undefined;
 const plot=size==='vast'?'city-block-w0-s1':'city-block-w0-n0',z=size==='vast'?91:-39;
 return {plot,z,office:{x:DEPOT_YARD+1.3,z},bays:[-10.5,-3.5,3.5,10.5].map(v=>({x:-35,z:z+v,yaw:Math.PI/2}))};
}

/** The depot whose yard is centred on `z` (the vast or the district one). */
export const taxiDepotAt=(z:number)=>taxiDepot(z>0?'vast':'district')!;

/** The office building (drawn with the city's buildings, windows and all) and the yard's low side walls. */
export function depotBlocks(d:TaxiDepot):Block[]{
 const yardW=DEPOT_FRONT-DEPOT_YARD,mid=(DEPOT_FRONT+DEPOT_YARD)/2;
 return [
  {id:`${d.plot}-0`,x:(DEPOT_BACK+DEPOT_YARD)/2,z:d.z,w:DEPOT_YARD-DEPOT_BACK,d:34,h:7,kind:'building',color:DEPOT_COLOR},
  {id:'taxi-depot-wall-north',x:mid,z:d.z-16.8,w:yardW,d:.3,h:1.1,kind:'wall',color:'#c9c2b4'},
  {id:'taxi-depot-wall-south',x:mid,z:d.z+16.8,w:yardW,d:.3,h:1.1,kind:'wall',color:'#c9c2b4'},
 ];
}

/** What the office offers: the sale, or the takings waiting there. */
export const depotOffer=(owned:boolean,till:number)=>owned?{kind:'collect' as const,amount:Math.floor(till)}:{kind:'buy' as const,amount:DEPOT_PRICE};
/** A fare's pay with the owner's cut on top. */
export const ownerPay=(pay:number,owned:boolean)=>owned?Math.round(pay*(1+OWNER_BONUS)):pay;
