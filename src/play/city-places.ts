/**
 * Named places around the free-roam city, each with a kerb spot on the street beside it: the parks and plazas, the
 * hospital, the kitchen, the two shops, the police station and the harbour quay. Taxi fares run between them, and some
 * food orders and paramedic calls come from them, so the open plots are somewhere to go.
 */
import type {CitySettings} from './city';
import {CITY_SHOPS,cityLandmarks,cityWater} from './city';
import {KITCHEN} from './food-delivery';
import type {MissionWorld} from './mission';
import type {Point} from './world';

export interface CityPlace {name:string;at:Point;yaw:number}
const PARKS=['Ashgrove Park','Kingfisher Park','Willowmere Green','Hollybank Park'],PLAZAS=['Fountain Square','Lantern Plaza','Copperfield Square','Market Plaza','Clocktower Square','Bellway Plaza'];

export function cityPlaces(world:MissionWorld,city:CitySettings):CityPlace[]{
 const list:CityPlace[]=[],marks=cityLandmarks(city);let parks=0,plazas=0;
 // A park or plaza's spot is on the pavement of the street along its north or south edge, nearest the middle.
 for(const g of world.greens??[]){const side=g.z>0?-1:1,z=g.z+side*(g.d/2+2.5);list.push({name:g.kind==='park'?PARKS[parks++%PARKS.length]:PLAZAS[plazas++%PLAZAS.length],at:{x:g.x,z},yaw:side>0?0:Math.PI});}
 if(city.paramedic)list.push({name:'Ara General Hospital',at:{x:marks.hospital.bay.x+2,z:marks.hospital.bay.z+8},yaw:Math.PI});
 if(city.foodDelivery)list.push({name:'Ara Kitchen',at:{x:KITCHEN.bay.x-2,z:KITCHEN.bay.z+8},yaw:Math.PI});
 if(city.gunShop)list.push({name:'The pawn shop',at:{x:CITY_SHOPS.gun.front-3,z:CITY_SHOPS.gun.z+7},yaw:Math.PI});
 if(city.repairShop)list.push({name:'Auto repair',at:{x:CITY_SHOPS.repair.front+3,z:CITY_SHOPS.repair.z+7},yaw:Math.PI});
 if(marks.penthouse)list.push({name:'Ara Heights',at:{x:marks.penthouse.lobby.x-10,z:marks.penthouse.lobby.z},yaw:-Math.PI/2});
 if(marks.vice)list.push({name:'Ara Casino',at:{x:marks.vice.casino.x-5.5,z:marks.vice.casino.z},yaw:-Math.PI/2},{name:'Velvet Club',at:{x:marks.vice.club.x-5.5,z:marks.vice.club.z},yaw:-Math.PI/2});
 if(city.police&&marks.police)list.push({name:'Police station',at:{x:marks.police.door.x+16.9,z:marks.police.z},yaw:0});
 const water=cityWater(city);if(water)list.push({name:'Harbour quay',at:{x:24,z:water.minZ-6},yaw:Math.PI/2});
 return list;
}
