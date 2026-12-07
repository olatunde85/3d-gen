/** Small portable contracts, generated from real set geometry rather than guessed coordinates. */
import data from './location-maps.generated.json';
import {type SetId} from './catalog';
import type {LocationMap,VehicleEnvelope} from './spatial-types';
import {BOAT_EDGE_TOLERANCE} from './spatial-geometry';
import {SCENE_PROP_RADIUS,type SceneProp} from './scene-props';
/** Every set's staging map: Studio's own (generated), then imported sets' (measured on import, see replaceImportedMaps). */
export const LOCATION_MAPS=[...data.locations] as unknown as LocationMap[];
const BUILT_IN_MAPS=LOCATION_MAPS.length;
/** Staging maps of sets imported from set files, replacing any earlier ones. */
export function replaceImportedMaps(maps:readonly LocationMap[]){LOCATION_MAPS.length=BUILT_IN_MAPS;LOCATION_MAPS.push(...maps);}
export const VEHICLE_ENVELOPES=data.vehicleEnvelopes as unknown as Record<string,VehicleEnvelope>;
/** A set's staging map. A set a film uses that isn't in this browser has an empty room, like a plain stage's. */
export const locationMap=(id:SetId):LocationMap=>LOCATION_MAPS.find(m=>m.id===id)??{id,bounds:[-6,-5.5,6,5.5],land:{bounds:[-6,-5.5,6,5.5],exceptWater:true},water:[],regions:[],obstacles:[],seats:[],routes:[],starts:[],boarding:[],notes:['This set is not in this browser: its map is a plain empty room.']};
/** A scene's staging map: its set's, with the props the scene stands in it as obstacles. */
export function sceneMap(scene:{template:SetId;props?:readonly SceneProp[]}):LocationMap{
  const map=locationMap(scene.template);
  if(!scene.props?.length)return map;
  return {...map,obstacles:[...map.obstacles,...scene.props.map(p=>{const r=SCENE_PROP_RADIUS[p.kind];return {bounds:[p.x-r,p.z-r,p.x+r,p.z+r] as [number,number,number,number],bottom:0,top:2.1};})]};
}
const validation={boatEdgeTolerance:BOAT_EDGE_TOLERANCE,referenceRoutes:'Verified with zero edge tolerance and the stated clearance.'};
export function locationMapFile(id:SetId){return {kind:'ara-studio-location-map',version:1,coordinates:data.coordinates,validation,vehicleEnvelopes:VEHICLE_ENVELOPES,location:locationMap(id)};}
export const allLocationMapsFile=()=>({...data,validation});
/** All locations are enumerated; the selected location gets its full obstacle/route contract. */
export function locationMapIndex(){return LOCATION_MAPS.map(m=>({id:m.id,bounds:m.bounds,water:m.water,regions:m.regions.filter(r=>!r.id.startsWith('pavement-')||m.regions.length<8),seats:m.seats.map(s=>[s.x,s.y,s.z,s.yaw]),routes:m.routes.map(r=>r.id),boarding:m.boarding.map(a=>a.id)}));}
