/** Portable settings and deterministic geometry for the district between chapters. */
import type {MissionWorld} from './mission';
import type {Block} from './world';

import {HOSPITAL,HOSPITAL_COLOR} from './paramedic';
import {KITCHEN,KITCHEN_COLOR} from './food-delivery';
export interface CitySettings {/** Off: each chapter leads straight to the next, without the city between. */freeRoam:boolean;size:'local'|'district'|'vast';pedestrians:0|2|4|8;traffic:0|4|8|12;movingTraffic:0|4|8|12;police:boolean;repairShop:boolean;gunShop:boolean;/** Marked street races around the district's roads, paid by finishing place. */races:boolean;/** A hospital with an ambulance for timed paramedic shifts. */paramedic:boolean;/** A restaurant with a delivery bike for timed food delivery rounds. */foodDelivery:boolean;pedestrianFights:boolean;pedestrianHostility:'peaceful'|'retaliate'|'mixed'|'hostile';weaponSwitch:boolean;radio:boolean;radioCountry:string}
export const defaultCity=():CitySettings=>({freeRoam:true,size:'vast',pedestrians:2,traffic:8,movingTraffic:8,police:true,repairShop:true,gunShop:true,races:true,paramedic:true,foodDelivery:true,pedestrianFights:false,pedestrianHostility:'retaliate',weaponSwitch:true,radio:false,radioCountry:'NG'});
export const cityExtent=(settings:CitySettings)=>({local:60,district:150,vast:300}[settings.size]);
/** The waterfront basin across the south end of a vast district: open water for boats, solid to people and cars. */
export const cityWater=(settings:CitySettings)=>settings.size==='vast'?{minX:-cityExtent(settings)/2,maxX:cityExtent(settings)/2,minZ:cityExtent(settings)-64,maxZ:cityExtent(settings)}:undefined;
export const CITY_SHOPS={repair:{x:-23,z:32,front:-19.8,side:-1},gun:{x:23,z:32,front:19.8,side:1}} as const;
export const cityPedestrianPosition=(index:number,time:number,extent=300,count=2)=>{const rows=Math.ceil(count/2),base=Math.min(42,extent*.35),stride=Math.min(57,(extent-base-12)/Math.max(1,rows-1)),sway=Math.min(7,stride*.2);return {x:index%2?18:-18,z:(index%2?-1:1)*(base+Math.floor(index/2)*stride)+Math.sin(time*.22+index*2.1)*sway,yaw:Math.cos(time*.22+index*2.1)>0?0:Math.PI};};
export function parseCity(raw:unknown):CitySettings {
 if(raw===undefined)return defaultCity();if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Use valid city district settings.');
 const p=raw as Record<string,unknown>;if(Object.keys(p).some(key=>!['freeRoam','size','pedestrians','traffic','movingTraffic','police','repairShop','gunShop','races','paramedic','foodDelivery','pedestrianFights','pedestrianHostility','weaponSwitch','radio','radioCountry'].includes(key)))throw Error('Unsupported city district setting.');
 const result={...defaultCity(),...p};if(!['local','district','vast'].includes(String(result.size)))throw Error('City size must be Local, District or Vast.');
 // The densest settings are retired for performance; older setups that chose them get the next level down.
 if(Number(result.pedestrians)===8)result.pedestrians=4;if(Number(result.traffic)===12)result.traffic=8;if(Number(result.movingTraffic)===12)result.movingTraffic=8;
 if(![0,2,4].includes(Number(result.pedestrians)))throw Error('City pedestrians must be Off, Few or Normal.');
 if(![0,4,8].includes(Number(result.traffic)))throw Error('City parked vehicles must be Off, Few or Normal.');
 if(![0,4,8].includes(Number(result.movingTraffic)))throw Error('City moving traffic must be Off, Light or Normal.');
 if(!['peaceful','retaliate','mixed','hostile'].includes(String(result.pedestrianHostility)))throw Error('Pedestrian hostility must be Peaceful, Retaliate, Mixed or Hostile.');
 for(const key of ['freeRoam','police','repairShop','gunShop','races','paramedic','foodDelivery','pedestrianFights','weaponSwitch','radio'] as const)if(typeof result[key]!=='boolean')throw Error(`City ${key} must be on or off.`);
 if(typeof result.radioCountry!=='string'||!/^[A-Z]{2}$/.test(result.radioCountry))throw Error('Radio country must be a two-letter country code.');return result as CitySettings;
}
export function extendCity(world:MissionWorld,settings:CitySettings){
 const extent=cityExtent(settings),palette=['#879399','#a3aaa8','#77868b','#9c9790','#67777c'],blocks:Block[]=[];
 for(const sx of [-1,1])for(const sz of [-1,1])for(let ix=0;39+ix*52<extent/2-18;ix++)for(let iz=0;39+iz*52<extent-18;iz++){
  const x=sx*(39+ix*52),z=sz*(39+iz*52);if((ix+iz)%5===4||sz===1&&ix===0&&iz===0&&(sx<0?settings.repairShop:settings.gunShop))continue;
  const id=`city-block-${sx<0?'w':'e'}${ix}-${sz<0?'n':'s'}${iz}`,hospital=settings.paramedic&&id===HOSPITAL.blockId,kitchen=settings.foodDelivery&&id===KITCHEN.blockId;
  blocks.push({id,x,z,w:24+(ix+iz)%3*2,d:26+(ix*2+iz)%3*2,h:hospital?11:kitchen?5:5+(ix*3+iz*5)%5*2,kind:'building',color:hospital?HOSPITAL_COLOR:kitchen?KITCHEN_COLOR:palette[(ix+iz*2+(sx<0?1:0))%palette.length]});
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
 world.bounds={minX:-extent/2,maxX:extent/2,minZ:-extent,maxZ:extent};
 world.exit={x:0,z:-extent+14};world.id+=`-city-${settings.size}-${settings.pedestrians}-${settings.traffic}-${settings.movingTraffic}-${settings.police}`;
}
