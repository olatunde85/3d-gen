/** Portable settings and deterministic geometry for the district between chapters. */
import type {MissionWorld} from './mission';
import type {Block} from './world';

import {HOSPITAL,HOSPITAL_COLOR} from './paramedic';
import {KITCHEN,KITCHEN_COLOR} from './food-delivery';
import {TAXI_RANK} from './taxi';
import {depotBlocks,taxiDepot} from './taxi-depot';
import {VICE_PLOT,CASINO,CLUB,viceBlocks} from './vice';
import {PENTHOUSE_PLOT,PENTHOUSE_SPOTS,GARAGE,penthouseBlocks} from './penthouse';
import type {CarPose} from './driving';
import type {Point} from './world';
export interface CitySettings {/** Off: each chapter leads straight to the next, without the city between. */freeRoam:boolean;size:'local'|'district'|'vast';pedestrians:0|2|4|8;traffic:0|4|8|12;movingTraffic:0|4|8|12;police:boolean;repairShop:boolean;gunShop:boolean;/** Marked street races around the district's roads, paid by finishing place. */races:boolean;/** A hospital with an ambulance for timed paramedic shifts. */paramedic:boolean;/** A restaurant with a delivery bike for timed food delivery rounds. */foodDelivery:boolean;/** A casino (dice, prize wheel) and a club with dancers, in District and Vast sizes. Off unless a game turns it on. */vice:boolean;/** A penthouse tower with a lift, a rooftop pool and a garage, in District and Vast sizes. */penthouse:boolean;pedestrianFights:boolean;pedestrianHostility:'peaceful'|'retaliate'|'mixed'|'hostile';weaponSwitch:boolean;radio:boolean;radioCountry:string}
export const defaultCity=():CitySettings=>({freeRoam:true,size:'vast',pedestrians:2,traffic:8,movingTraffic:8,police:true,repairShop:true,gunShop:true,races:true,paramedic:true,foodDelivery:true,vice:false,penthouse:true,pedestrianFights:false,pedestrianHostility:'retaliate',weaponSwitch:true,radio:false,radioCountry:'NG'});
export const cityExtent=(settings:CitySettings)=>({local:60,district:150,vast:300}[settings.size]);
/** The waterfront basin across the south end of a vast district: open water for boats, solid to people and cars. */
export const cityWater=(settings:CitySettings)=>settings.size==='vast'?{minX:-cityExtent(settings)/2,maxX:cityExtent(settings)/2,minZ:cityExtent(settings)-64,maxZ:cityExtent(settings)}:undefined;
/**
 * The police station: a plot west of the avenue, south of the start. The station building takes the back of the plot;
 * its front is a car park with two patrol cars, which a player can steal (at a price in heat). Busted players are
 * released from its door.
 */
export const POLICE_STATION={plot:'city-block-w1-s1',x:-99,z:91,w:20,d:32,door:{x:-87.4,z:91,yaw:Math.PI/2},bays:[{x:-80,z:82,yaw:0},{x:-80,z:100,yaw:0},{x:-80,z:91,yaw:0}],sign:{x:-88.9,z:91}} as const;
export interface CityStation {plot:string;x:number;z:number;w:number;d:number;door:CarPose;bays:CarPose[];sign:Point}
/**
 * Where the hospital, the police station and the taxi rank stand. In the bigger districts they sit out in the city, so
 * each is a trip of its own and the centre is not crowded; the small district keeps them near the start. The small
 * district has no plot for a police station: its police cars park by the street and an arrest ends at the start.
 */
export function cityLandmarks(settings:CitySettings){
 const ring=settings.size==='vast'?2:settings.size==='district'?1:0,dz=-52*ring,tz=ring?136:0;
 const hospital={x:HOSPITAL.x,z:HOSPITAL.z+dz,blockId:`city-block-w0-n${ring}`,bay:{...HOSPITAL.bay,z:HOSPITAL.bay.z+dz},bays:HOSPITAL.bays.map(b=>({...b,z:b.z+dz}))};
 const shift=(dx:number,plot:string):CityStation=>({plot,x:POLICE_STATION.x+dx,z:POLICE_STATION.z,w:POLICE_STATION.w,d:POLICE_STATION.d,door:{...POLICE_STATION.door,x:POLICE_STATION.door.x+dx},bays:POLICE_STATION.bays.map(b=>({...b,x:b.x+dx})),sign:{...POLICE_STATION.sign,x:POLICE_STATION.sign.x+dx}});
 const police=!settings.police?undefined:settings.size==='vast'?shift(0,POLICE_STATION.plot):settings.size==='district'?shift(58.5,'city-block-w0-s1'):undefined;
 const depot=taxiDepot(settings.size),taxi=depot?{bay:depot.bays[0],bays:depot.bays,depot}:{bay:{...TAXI_RANK.bay,z:TAXI_RANK.bay.z+tz},bays:TAXI_RANK.bays.map(b=>({...b,z:b.z+tz})),depot:undefined};
 const vice=settings.vice&&settings.size!=='local'?{plot:VICE_PLOT,casino:{x:CASINO.x0,z:CASINO.door},club:{x:CLUB.x0,z:CLUB.door}}:undefined;
 const penthouse=settings.penthouse&&settings.size!=='local'?{plot:PENTHOUSE_PLOT,lobby:{x:PENTHOUSE_SPOTS.up.x,z:PENTHOUSE_SPOTS.up.z},garage:{x:GARAGE.x0,z:GARAGE.door}}:undefined;
 return {hospital,police,taxi,vice,penthouse};
}
export type CityLandmarks=ReturnType<typeof cityLandmarks>;
export const CITY_SHOPS={repair:{x:-23,z:32,front:-19.8,side:-1},gun:{x:23,z:32,front:19.8,side:1}} as const;
export const cityPedestrianPosition=(index:number,time:number,extent=300,count=2)=>{const rows=Math.ceil(count/2),base=Math.min(42,extent*.35),stride=Math.min(57,(extent-base-12)/Math.max(1,rows-1)),sway=Math.min(7,stride*.2);return {x:index%2?18:-18,z:(index%2?-1:1)*(base+Math.floor(index/2)*stride)+Math.sin(time*.22+index*2.1)*sway,yaw:Math.cos(time*.22+index*2.1)>0?0:Math.PI};};
/** Every city district setting a game file may hold. */
export const CITY_KEYS=['freeRoam','size','pedestrians','traffic','movingTraffic','police','repairShop','gunShop','races','paramedic','foodDelivery','vice','penthouse','pedestrianFights','pedestrianHostility','weaponSwitch','radio','radioCountry'] as const satisfies readonly (keyof CitySettings)[];
export function parseCity(raw:unknown):CitySettings {
 if(raw===undefined)return defaultCity();if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Use valid city district settings.');
 const p=raw as Record<string,unknown>;if(Object.keys(p).some(key=>!(CITY_KEYS as readonly string[]).includes(key)))throw Error('Unsupported city district setting.');
 const result={...defaultCity(),...p};if(!['local','district','vast'].includes(String(result.size)))throw Error('City size must be Local, District or Vast.');
 // The densest settings are retired for performance; older setups that chose them get the next level down.
 if(Number(result.pedestrians)===8)result.pedestrians=4;if(Number(result.traffic)===12)result.traffic=8;if(Number(result.movingTraffic)===12)result.movingTraffic=8;
 if(![0,2,4].includes(Number(result.pedestrians)))throw Error('City pedestrians must be Off, Few or Normal.');
 if(![0,4,8].includes(Number(result.traffic)))throw Error('City parked vehicles must be Off, Few or Normal.');
 if(![0,4,8].includes(Number(result.movingTraffic)))throw Error('City moving traffic must be Off, Light or Normal.');
 if(!['peaceful','retaliate','mixed','hostile'].includes(String(result.pedestrianHostility)))throw Error('Pedestrian hostility must be Peaceful, Retaliate, Mixed or Hostile.');
 for(const key of ['freeRoam','police','repairShop','gunShop','races','paramedic','foodDelivery','vice','penthouse','pedestrianFights','weaponSwitch','radio'] as const)if(typeof result[key]!=='boolean')throw Error(`City ${key} must be on or off.`);
 if(typeof result.radioCountry!=='string'||!/^[A-Z]{2}$/.test(result.radioCountry))throw Error('Radio country must be a two-letter country code.');return result as CitySettings;
}
const PALETTE=['#8a959a','#a6aca9','#78878c','#9e988f','#6a7a7f','#b09a85','#8d7f71','#a9a291','#71817a','#c0b5a2','#7f8794','#9b8a7c'];
const STREET=8,ALLEY=3,FLOOR=3.2;
/** A deterministic 0..1 per plot and salt, so the city is the same on every load. */
/** A plot's buildable rectangle (positive quadrant): pavement from each street, the central avenues kept wide. */
const plotRect=(ix:number,iz:number,extent:number)=>{const cx=39+ix*52,cz=39+iz*52;return [ix===0?24:cx-26+STREET,Math.min(cx+26-STREET,extent/2-2),iz===0?24:cz-26+STREET,Math.min(cz+26-STREET,extent-2)];};
const hash=(...n:number[])=>{const x=Math.sin(n.reduce((a,v,i)=>a+v*[12.9898,78.233,37.719,4.581,91.17][i%5],0))*43758.5453;return x-Math.floor(x);};
/** An open plot in the city: a park or a plaza. Its trees, benches and fountain are solid; the ground is drawn only. */
/** Street food at a plaza cart: price and the health it gives back. */
export const SNACK_PRICE=10,SNACK_HEALTH=35;
export interface CityGreen {id:string;kind:'park'|'plaza';x:number;z:number;w:number;d:number}
/**
 * Every fifth plot is left open: a park (lawn, crossing paths, trees, benches) or a plaza (paving, a fountain, trees in
 * planters, benches round the fountain, a street-food cart). Its solid parts are ordinary blocks with ids under park- and plaza-.
 */
function openPlot(id:string,sx:number,sz:number,ix:number,iz:number,extent:number):{green:CityGreen;blocks:Block[]}{
 const [a,b,c,d]=plotRect(ix,iz,extent),x=sx*(a+b)/2,z=sz*(c+d)/2,w=b-a,dd=d-c,kind=hash(ix,iz,sx,sz,40)<.55?'park':'plaza',blocks:Block[]=[];
 const solid=(part:string,bx:number,bz:number,bw:number,bd:number,h:number)=>blocks.push({id:`${kind}-${part}-${id}-${blocks.length}`,x:bx,z:bz,w:bw,d:bd,h,kind:'wall',color:'#6b5b47'});
 const bench=(bx:number,bz:number,alongX:boolean)=>solid('bench',bx,bz,alongX?1.8:.6,alongX?.6:1.8,.5);
 if(kind==='park'){
  // Trees on a loose grid, clear of the two paths that cross the middle.
  for(let gx=a+4;gx<=b-4;gx+=7.5)for(let gz=c+4;gz<=d-4;gz+=7.5){const tx=gx+(hash(gx,gz,sx,sz,41)-.5)*2.4,tz=gz+(hash(gx,gz,sx,sz,42)-.5)*2.4;
   if(Math.abs(tx-(a+b)/2)<3.2||Math.abs(tz-(c+d)/2)<3.2)continue;solid('tree',sx*tx,sz*tz,.5,.5,3);}
  for(const k of [-1,1]){bench(x+k*6.5,z+2.6,true);bench(x+2.6,z+k*6.5,false);}
 }else{
  solid('fountain',x,z,6.4,6.4,.8);
  for(const [kx,kz] of [[-1,-1],[1,-1],[-1,1],[1,1]])solid('planter',x+kx*(w/2-4),z+kz*(dd/2-4),2.2,2.2,.55);
  for(const k of [-1,1]){bench(x+k*6.2,z,false);bench(x,z+k*6.2,true);}
  // A street-food cart off the fountain's south-east corner, its vendor behind it, customers served from the west.
  solid('cart',x+9.5,z-9.5,1.1,2.2,1);solid('vendor',x+10.55,z-9.5,.6,.6,1.8);
 }
 return {green:{id:`${kind}-${id}`,kind,x,z,w,d:dd},blocks};
}
/**
 * One city plot, filled out to the pavement with two to four buildings and narrow alleys between them, so streets are
 * lined rather than open paving. Taller towards the middle of the district, lower out at the edges and the harbour.
 * The two plots that hold the auto repair and pawn shop keep their shop corner clear.
 */
function plotBuildings(id:string,sx:number,sz:number,ix:number,iz:number,extent:number,shop:boolean):Block[]{
 let [x0,x1,z0,z1]=plotRect(ix,iz,extent);
 const parts:[number,number,number,number][]=[];
 if(shop){x0=32;parts.push([x0,x1,z0,(z0+z1)/2-ALLEY/2],[x0,x1,(z0+z1)/2+ALLEY/2,z1],[20,30,41,z1]);}
 else{const w=x1-x0,d=z1-z0,mx=x0+w*(.42+hash(ix,iz,sx,sz,1)*.16),mz=z0+d*(.42+hash(ix,iz,sx,sz,2)*.16),kind=Math.floor(hash(ix,iz,sx,sz,3)*4);
  if(w<28||kind===1)parts.push([x0,x1,z0,mz-ALLEY/2],[x0,x1,mz+ALLEY/2,z1]);
  else if(kind===2)parts.push([x0,mx-ALLEY/2,z0,z1],[mx+ALLEY/2,x1,z0,z1]);
  else if(kind===3)parts.push([x0,x1,z0,mz-ALLEY/2],[x0,mx-ALLEY/2,mz+ALLEY/2,z1],[mx+ALLEY/2,x1,mz+ALLEY/2,z1]);
  else parts.push([x0,mx-ALLEY/2,z0,mz-ALLEY/2],[mx+ALLEY/2,x1,z0,mz-ALLEY/2],[x0,mx-ALLEY/2,mz+ALLEY/2,z1],[mx+ALLEY/2,x1,mz+ALLEY/2,z1]);}
 const centre=Math.max(0,1-Math.hypot(39+ix*52,(39+iz*52)*.55)/170);
 return parts.map(([a,b,c,d],k)=>{const floors=shop?2:Math.max(2,Math.min(9,2+Math.round(centre*5+hash(ix,iz,sx,sz,10+k)*2.6)));
  return {id:`${id}-${k}`,x:sx*(a+b)/2,z:sz*(c+d)/2,w:b-a,d:d-c,h:floors*FLOOR+.4,kind:'building' as const,color:PALETTE[Math.floor(hash(ix,iz,sx,sz,20+k)*PALETTE.length)]};});
}
export function extendCity(world:MissionWorld,settings:CitySettings){
 const extent=cityExtent(settings),blocks:Block[]=[],greens:CityGreen[]=[],marks=cityLandmarks(settings);
 for(const sx of [-1,1])for(const sz of [-1,1])for(let ix=0;39+ix*52<extent/2-18;ix++)for(let iz=0;39+iz*52<extent-18;iz++){
  const x=sx*(39+ix*52),z=sz*(39+iz*52),id=`city-block-${sx<0?'w':'e'}${ix}-${sz<0?'n':'s'}${iz}`;
  if((ix+iz)%5===4){const water=cityWater(settings);if(water&&sz>0&&plotRect(ix,iz,extent)[3]>water.minZ-6)continue;const open=openPlot(id,sx,sz,ix,iz,extent);greens.push(open.green);blocks.push(...open.blocks);continue;}
  const hospital=settings.paramedic&&id===marks.hospital.blockId,kitchen=settings.foodDelivery&&id===KITCHEN.blockId;
  if(hospital||kitchen){blocks.push({id,x,z,w:hospital?24:24+(ix+iz)%3*2,d:26+(ix*2+iz)%3*2,h:hospital?11:5,kind:'building',color:hospital?HOSPITAL_COLOR:KITCHEN_COLOR});continue;}
  const shop=sz===1&&ix===0&&iz===0&&(sx<0?settings.repairShop:settings.gunShop);
  if(id===marks.vice?.plot){blocks.push(...viceBlocks());continue;}
  if(id===marks.taxi.depot?.plot){blocks.push(...depotBlocks(marks.taxi.depot));continue;}
  if(id===marks.penthouse?.plot){blocks.push(...penthouseBlocks());continue;}
  if(settings.police&&id===marks.police?.plot){const st=marks.police;blocks.push({id:`${id}-0`,x:st.x,z:st.z,w:st.w,d:st.d,h:9.9,kind:'building',color:'#4d6a86'});continue;}
  blocks.push(...plotBuildings(id,sx,sz,ix,iz,extent,shop));
 }
 for(const [id,enabled,side] of [['repair',settings.repairShop,-1],['gun',settings.gunShop,1]] as const){if(!enabled)continue;const x=side*24.7,z=32,color=id==='repair'?'#7d6658':'#556d70';
  for(const [part,bx,bz,w,d,h,baseY] of [
   ['back',side*29.6,z,.35,10.4,3.2,0],['north',x,26.8,10,.35,3.2,0],['south',x,37.2,10,.35,3.2,0],
   ['front-north',side*19.8,28.4,.35,3.2,3.2,0],['front-south',side*19.8,35.6,.35,3.2,3.2,0],
   ['lintel',side*19.8,z,.35,3.2,3.2,2.45],['roof',x,z,10,10.4,3.4,3.2],
   // The counter and the workbench, and the shopkeeper's spot, so nobody walks or drives through them.
   ...(id==='gun'?[['counter',side*26.2,z,.72,5,.95,0],['keeper',side*27.5,z,.6,.6,1.8,0]]:[['bench',side*28.85,35.6,1,2.6,.95,0],['keeper',side*28.3,28.3,.6,.6,1.8,0]]) as [string,number,number,number,number,number,number][],
  ] as const)blocks.push({id:`shop-${id}-${part}`,x:bx,z:bz,w,d,h,baseY,kind:'wall',color});
 }
 // A vast district ends at the waterfront: the blocks by the water give way to a quay and open water.
 const water=cityWater(settings);if(water){for(let i=blocks.length-1;i>=0;i--)if(blocks[i].id.startsWith('city-block-')&&blocks[i].z+blocks[i].d/2>water.minZ-6)blocks.splice(i,1);blocks.push({id:'city-water',x:(water.minX+water.maxX)/2,z:(water.minZ+water.maxZ)/2,w:water.maxX-water.minX,d:water.maxZ-water.minZ,h:2.4,kind:'water',color:'#2f6f86'});}
 world.blocks=world.blocks.filter(block=>!['west','east','north','south'].includes(block.id)).concat(blocks);
 world.bounds={minX:-extent/2,maxX:extent/2,minZ:-extent,maxZ:extent};world.greens=greens;
 world.exit={x:0,z:-extent+14};world.id+=`-city-${settings.size}-${settings.pedestrians}-${settings.traffic}-${settings.movingTraffic}-${settings.police}`;
}
