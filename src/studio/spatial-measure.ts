/**
 * A set's staging map, measured from its geometry: Studio's own sets by build-studio-maps (before material batching),
 * imported sets when their file is imported.
 */
import * as T from 'three';
import type {StudioSet} from './sets';
import {isOutdoorScene,type SetId} from './catalog';
import type {LocationMap,Rect,SpatialObstacle,SpatialRegion} from './spatial-types';
const round=(n:number)=>Math.round(n*1000)/1000;
const rect=(b:{minX:number;minZ:number;maxX:number;maxZ:number}):Rect=>[b.minX,b.minZ,b.maxX,b.maxZ];
const area=(r:Rect)=>(r[2]-r[0])*(r[3]-r[1]);
const overlaps=(a:Rect,b:Rect,gap=.025)=>a[0]<=b[2]+gap&&a[2]>=b[0]-gap&&a[1]<=b[3]+gap&&a[3]>=b[1]-gap;
/**
 * The separate pieces of a mesh, each one's world box. Sets batch every piece of a material into one mesh, so a mesh's
 * own box can cover a whole house; its pieces (each step, banister, wall) are connected triangles.
 */
function pieces(m:T.Mesh):T.Box3[]{
 const pos=m.geometry.getAttribute('position'),index=m.geometry.index,ids=new Int32Array(pos.count),keys=new Map<string,number>();
 // Vertices at the same place are one, whatever their normals or UVs.
 for(let i=0;i<pos.count;i++){const k=`${Math.round(pos.getX(i)*500)},${Math.round(pos.getY(i)*500)},${Math.round(pos.getZ(i)*500)}`;let v=keys.get(k);if(v===undefined){v=keys.size;keys.set(k,v);}ids[i]=v;}
 const parent=new Int32Array(keys.size).map((_,i)=>i),find=(a:number):number=>{while(parent[a]!==a){parent[a]=parent[parent[a]];a=parent[a];}return a;};
 const count=index?index.count:pos.count,at=(i:number)=>ids[index?index.getX(i):i];
 for(let t=0;t+2<count;t+=3){const a=find(at(t)),b=find(at(t+1)),c=find(at(t+2));parent[b]=a;parent[find(c)]=a;}
 const boxes=new Map<number,T.Box3>(),v=new T.Vector3(),world=(i:number)=>v.fromBufferAttribute(pos,index?index.getX(i):i).applyMatrix4(m.matrixWorld);
 for(let i=0;i<pos.count;i++){const r=find(ids[i]);let box=boxes.get(r);if(!box){box=new T.Box3();boxes.set(r,box);}box.expandByPoint(v.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld));}
 // A big piece built of square-on walls and floors is a building's shell: its box would fill the rooms, so its upright
 // faces count on their own (walls), and its level ones not at all (floors and ceilings are walked on or overhead).
 // Anything else big (ground, hills, foliage) keeps its box.
 const big=new Set([...boxes].filter(([,b])=>(b.max.x-b.min.x)*(b.max.z-b.min.z)>4).map(([r])=>r)),faces=new Map<number,T.Box3[]>(),square=new Map<number,number>(),total=new Map<number,number>();
 const tri=new T.Triangle(),normal=new T.Vector3();
 if(big.size)for(let t=0;t+2<count;t+=3){const r=find(at(t));if(!big.has(r))continue;
  tri.set(world(t).clone(),world(t+1).clone(),world(t+2).clone());const a=tri.getArea();tri.getNormal(normal);
  const n=Math.max(Math.abs(normal.x),Math.abs(normal.y),Math.abs(normal.z));total.set(r,(total.get(r)??0)+a);if(n>.98)square.set(r,(square.get(r)??0)+a);
  if(Math.abs(normal.y)<.3){const list=faces.get(r)??[];list.push(new T.Box3().setFromPoints([tri.a,tri.b,tri.c]));faces.set(r,list);}}
 const shell=(r:number)=>(square.get(r)??0)>=.9*(total.get(r)??1);
 return [...[...boxes].filter(([r])=>!big.has(r)||!shell(r)).map(([,b])=>b),...[...big].filter(shell).flatMap(r=>faces.get(r)??[])];
}
export function measureLocation(id:SetId,set:StudioSet):LocationMap {
 const data=set.group.userData,bounds:Rect=data.roomBounds?rect(data.roomBounds):isOutdoorScene(id)?[-180,-180,180,180]:[-6,-5.5,6,5.5];
 const water:Rect[]=(data.waterAreas??[]).map(rect),obstacles:SpatialObstacle[]=[];
 set.group.updateMatrixWorld(true);
 set.group.traverse(o=>{
  const m=o as T.Mesh;if(!m.isMesh)return;
  if(m.userData.ceiling)return;
  m.geometry.computeBoundingBox();const whole=m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld);
  // A big batched mesh is measured piece by piece.
  for(const b of (whole.max.x-whole.min.x)*(whole.max.z-whole.min.z)>4&&!(m as T.InstancedMesh).isInstancedMesh?pieces(m):[whole])add(b);
 });
 function add(b:T.Box3){
  // Flush floor paint, water, road markings and overhead decor are surfaces, not barriers.
  // A ceiling covers the whole room overhead: nothing walks into it.
  if(b.max.y<=.12||b.min.y>=40||b.max.x<bounds[0]||b.min.x>bounds[2]||b.max.z<bounds[1]||b.min.z>bounds[3])return;
  const footprint:Rect=[b.min.x,b.min.z,b.max.x,b.max.z].map(round)as Rect;
  // A floor, rug or plinth a little above the ground is walked on, not into.
  if(b.max.y<=.3&&b.max.y-b.min.y<=.25&&area(footprint)>1.5)return;
  // Give rendered planes their physical barrier semantics even when the camera sees a cutaway.
  if(footprint[2]-footprint[0]<.02){footprint[0]-=.01;footprint[2]+=.01;}if(footprint[3]-footprint[1]<.02){footprint[1]-=.01;footprint[3]+=.01;}
  obstacles.push({bounds:footprint,bottom:round(Math.max(0,b.min.y)),top:round(b.max.y)});
 }
 // Conservative unions reduce hundreds of furniture pieces into compact solid footprints.
 // Merge only similar vertical bands, keeping an overpass distinct from the road underneath, and never overhead with
 // body height: merging lowers a box's bottom, and a chain of them would bring a canopy down to the floor.
 const merged:SpatialObstacle[]=[];
 // Each box keeps the bottom it started from, so a chain of merges can't creep downwards.
 const anchor=new Map<SpatialObstacle,number>();
 for(const item of obstacles){let a=item,base=item.bottom;for(let i=0;i<merged.length;){const b=merged[i],other=anchor.get(b)!;const union:Rect=[Math.min(a.bounds[0],b.bounds[0]),Math.min(a.bounds[1],b.bounds[1]),Math.max(a.bounds[2],b.bounds[2]),Math.max(a.bounds[3],b.bounds[3])];if(Math.abs(base-other)<.6&&Math.abs(a.bottom-b.bottom)<.6&&(a.bottom<2)===(b.bottom<2)&&overlaps(a.bounds,b.bounds)&&area(union)<=(area(a.bounds)+area(b.bounds))*1.15){
   a={bounds:union,bottom:Math.min(a.bottom,b.bottom),top:Math.max(a.top,b.top)};base=Math.max(base,other);merged.splice(i,1);i=0;
  }else i++;}merged.push(a);anchor.set(a,base);}
 merged.sort((a,b)=>a.bounds[0]-b.bounds[0]||a.bounds[1]-b.bounds[1]||a.bottom-b.bottom);
 return {id,bounds,land:{bounds,exceptWater:true},water,regions:(data.spatialRegions??[])as SpatialRegion[],obstacles:merged,
  seats:set.seats.map(s=>({x:round(s.x),y:round(s.y),z:round(s.z),yaw:round(s.yaw*180/Math.PI)})),routes:[],starts:[],boarding:[],notes:[
   'Water rectangles are exact rendered surface extents. Land is the bounds minus water, with dock overlays restoring land.',
   'Obstacle rectangles are conservative world-axis-aligned geometry envelopes. A cutaway wall still blocks a route; overhead obstacles have bottom/top heights.',
   'The map covers static set geometry only. It is not a physics, pathfinding, terrain-height or actor-collision simulation.'
  ]};
}
