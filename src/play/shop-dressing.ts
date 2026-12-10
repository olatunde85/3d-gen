/**
 * The insides of the city's two shops: the gun pawn's counter, glass case and gun wall, and the repair bay's bench,
 * tool board and tyres. Each shop compacts into a few merged meshes, and the guns on display are the actual Ara
 * weapon props, merged per material, so a whole shop costs a handful of draw calls.
 */
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {MeshAssembler} from '../core/mesh';
import {buildWeapon,type WeaponId} from '../core/props/weapons';
import {SetBuilder} from '../studio/sets/builder';
import {CITY_SHOPS,POLICE_STATION} from './city';
import {HOSPITAL} from './paramedic';
import {waterMaterial} from './water';
import {KITCHEN} from './food-delivery';

/** Where the shopkeepers stand, facing their door. */
export const SHOPKEEPER_SPOTS={gun:{x:27.5,z:32,yaw:-Math.PI/2},repair:{x:-28.3,z:28.3,yaw:Math.PI*.62}} as const;

function weaponGeometry(id:WeaponId){
 const assembler=new MeshAssembler();for(const part of buildWeapon(id))assembler.add(part.mesh,part.material);
 const data=assembler.build();
 return data.groups.map(group=>{const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(data.positions,3));geometry.setAttribute('normal',new T.BufferAttribute(data.normals,3));geometry.setIndex(new T.BufferAttribute(group.indices,1));return {geometry:geometry.toNonIndexed(),material:data.materials[group.material]};});
}

/** Guns placed by matrix, merged into one mesh per material. */
function display(items:readonly {id:WeaponId;matrix:T.Matrix4}[]){
 const group=new T.Group(),buckets=new Map<string,{geometries:T.BufferGeometry[];color:string;roughness:number;metalness:number}>(),cache=new Map<WeaponId,ReturnType<typeof weaponGeometry>>();
 for(const item of items){let parts=cache.get(item.id);if(!parts){parts=weaponGeometry(item.id);cache.set(item.id,parts);}
  for(const part of parts){const key=`${part.material.color}|${part.material.roughness}|${part.material.metalness}`;let bucket=buckets.get(key);if(!bucket){bucket={geometries:[],color:part.material.color,roughness:part.material.roughness,metalness:part.material.metalness};buckets.set(key,bucket);}bucket.geometries.push(part.geometry.clone().applyMatrix4(item.matrix));}}
 for(const bucket of buckets.values()){const geometry=mergeGeometries(bucket.geometries);bucket.geometries.forEach(g=>g.dispose());if(!geometry)continue;group.add(new T.Mesh(geometry,new T.MeshStandardMaterial({color:bucket.color,roughness:bucket.roughness,metalness:bucket.metalness})));}
 for(const parts of cache.values())parts.forEach(p=>p.geometry.dispose());
 return group;
}
const place=(id:WeaponId,x:number,y:number,z:number,rotation:T.Euler,scale=1)=>({id,matrix:new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(rotation),new T.Vector3(scale,scale,scale))});

/** The gun pawn: a counter across the room with pistols laid out on it, rifles and pistols racked on the back wall. */
export function gunShopDressing(){
 const side=Math.sign(CITY_SHOPS.gun.front),b=new SetBuilder(),back=side*29.4,counter=side*26.2;
 b.box([.72,.92,5],[counter,.46,32],'#4a3a2e',.7);b.box([.78,.05,5.06],[counter,.945,32],'#2f2925',.5);
 b.box([.04,1.9,8],[back-side*.02,1.75,32],'#6b5848',.8);
 for(const y of [1.25,1.75,2.25])b.box([.16,.04,7.6],[back-side*.1,y-.12,32],'#3a3d40',.5,.4);
 b.box([.5,1.9,.9],[side*28.9,.95,36.4],'#3c4247',.5,.5);b.box([.06,.1,.5],[side*28.62,1.2,36.4],'#9aa1a4',.4,.6);
 b.box([.4,.04,.3],[counter,.99,29.9],'#2b2d30',.4,.3);
 b.label('PAWN · BUY · SELL',[back-side*.05,2.95,32],3.2,'#f4e3c3','#3a2b22').rotation.y=side<0?Math.PI/2:-Math.PI/2;
 b.compact();
 const face=side<0?Math.PI/2:-Math.PI/2,items:{id:WeaponId;matrix:T.Matrix4}[]=[];
 for(const [i,y]of [1.75,2.25].entries())for(const z of [29.6,31.2,32.8,34.4])items.push(place('rifle',back-side*.16,y,z+(i?.3:0),new T.Euler(0,face+Math.PI/2,0)));
 for(const z of [29.2,30.1,31,33,33.9,34.8])items.push(place('pistol',back-side*.12,1.33,z,new T.Euler(0,face+Math.PI/2,0)));
 for(const z of [30.4,31.3,32.2,33.1])items.push(place('pistol',counter,1.0,z,new T.Euler(0,0,Math.PI/2)));
 for(const z of [33.9])items.push(place('knife',counter,.99,z,new T.Euler(0,0,Math.PI/2)));
 const group=new T.Group();group.add(b.group,display(items));return group;
}

/** The repair bay: a painted bay outline, a workbench and tool board at the back, tyre stacks by the door. */
export function repairShopDressing(){
 const side=Math.sign(CITY_SHOPS.repair.front),b=new SetBuilder(),back=side*29.4;
 for(const [w,d,x,z]of [[.12,5.4,side*21.4,32],[.12,5.4,side*27.6,32],[6.2,.12,side*24.5,29.3],[6.2,.12,side*24.5,34.7]] as const)b.box([w,.012,d],[x,.008,z],'#e1b54a',.6);
 b.box([1,.9,2.6],[side*28.85,.45,35.6],'#5e4a39',.75);b.box([1.06,.06,2.66],[side*28.85,.93,35.6],'#7a6a58',.6);
 b.box([.04,1.3,3],[back-side*.02,1.85,35.4],'#7d7466',.85);
 for(const [y,z,w,h]of [[1.55,34.3,.05,.5],[1.6,34.8,.05,.35],[1.55,35.4,.05,.45],[2.1,35.9,.05,.3],[2.15,36.4,.05,.4],[2.05,34.5,.05,.25]] as const)b.box([w,h,.06],[back-side*.05,y,z],'#3d4144',.4,.6);
 b.box([.45,.32,.35],[side*28.7,1.12,35.1],'#b23a2f',.5,.2);b.box([.3,.14,.5],[side*28.8,1.03,36.2],'#2f3438',.5,.5);
 for(const [x,z,n]of [[side*21.6,27.7,4],[side*22.5,27.7,3]] as const)for(let i=0;i<n;i++){b.cylinder(.34,.2,[x,.11+i*.235,z],'#202224');b.cylinder(.2,.205,[x,.11+i*.235,z],'#55595c');}
 b.box([.55,1.5,.55],[side*28.9,.75,27.6],'#c4462f',.5,.3);
 b.label('SERVICE BAY',[back-side*.05,2.95,32],2.6,'#fff1dc','#3b2a22').rotation.y=side<0?Math.PI/2:-Math.PI/2;
 b.compact();return b.group;
}

/** The hospital's front on the avenue: a sign, red crosses, a canopy over the entrance and the marked ambulance bay. */
export function hospitalDressing(block:{x:number;z:number;w:number;d:number;h:number}){
 const b=new SetBuilder(),face=block.x+block.w/2,z=block.z;
 const sign=b.label('ARA GENERAL HOSPITAL',[face+.06,block.h-1.4,z],9,'#ffffff','#b71c25');sign.rotation.y=Math.PI/2;
 for(const dz of [-9,9]){b.box([.08,2.4,.7],[face+.05,block.h-1.6,z+dz],'#c8202a',.4);b.box([.08,.7,2.4],[face+.05,block.h-1.6,z+dz],'#c8202a',.4);}
 b.box([3.2,.18,7],[face+1.6,3.3,z],'#d9dde0',.5);for(const dz of [-3.3,3.3])b.box([.16,3.3,.16],[face+3.05,1.65,z+dz],'#9aa3a8',.4,.4);
 b.box([.1,2.6,3],[face+.05,1.3,z],'#6f8f9c',.2,.3);
 const bay=HOSPITAL.bay;
 for(const [w,d,dx,dz]of [[3.4,.14,0,-3.3],[3.4,.14,0,3.3],[.14,6.6,-1.7,0],[.14,6.6,1.7,0]] as const)b.box([w,.012,d],[bay.x+dx,.009,bay.z+dz],'#f2f2ee',.6);
 b.box([.6,.012,2.2],[bay.x,.01,bay.z],'#c8202a',.6);b.box([2.2,.012,.6],[bay.x,.01,bay.z],'#c8202a',.6);
 b.compact();return b.group;
}

/** The police station's front on its car park: a lit sign, a blue band, glass doors under a canopy, and marked bays. */
export function policeStationDressing(block:{x:number;z:number;w:number;d:number;h:number}){
 const b=new SetBuilder(),face=block.x+block.w/2,z=block.z;
 const sign=b.label('POLICE',[face+.07,block.h-1.5,z],7,'#ffffff','#1d3f73');sign.rotation.y=Math.PI/2;
 for(const y of [3.05,block.h-.55])b.box([.06,.32,block.d],[face+.04,y,z],'#1d3f73',.4);
 b.box([3,.16,6.4],[face+1.5,3.2,z],'#d6dbe0',.5);for(const dz of [-3,3])b.box([.14,3.2,.14],[face+2.85,1.6,z+dz],'#8d98a2',.4,.4);
 b.box([.1,2.6,3.2],[face+.05,1.3,z],'#5b7a96',.2,.3);
 // A blue lamp by the door, and the car park's bays.
 b.box([.35,.35,.35],[face+.25,2.9,z+2.1],'#3b7bd9',.3);
 for(const bay of POLICE_STATION.bays){for(const dx of [-1.6,1.6])b.box([.12,.012,5.4],[bay.x+dx,.009,bay.z],'#f2f2ee',.6);}
 b.compact();return b.group;
}

/** Ara Kitchen's front on the avenue: a sign, a striped awning, a counter window and the marked bike bay. */
export function kitchenDressing(block:{x:number;z:number;w:number;d:number;h:number}){
 const b=new SetBuilder(),face=block.x-block.w/2,z=block.z;
 const sign=b.label('ARA KITCHEN · DELIVERY',[face-.06,block.h-.9,z],7,'#fff4e0','#7a3b1d');sign.rotation.y=-Math.PI/2;
 for(let i=0;i<8;i++)b.box([1.6,.08,.9],[face-.8,3.2,z-3.15+i*.9],i%2?'#f2efe6':'#c4452d',.6);
 b.box([.08,1.2,3.2],[face-.05,1.6,z],'#3a4c55',.2,.3);b.box([.6,.9,3.4],[face-.3,.45,z],'#6b4a33',.7);
 for(const dz of [-5,5])b.box([.08,2.5,1.4],[face-.05,1.25,z+dz],'#4d5b61',.4,.3);
 const bay=KITCHEN.bay;for(const [w,d,dx,dz]of [[1.8,.12,0,-1.6],[1.8,.12,0,1.6],[.12,3.2,-.9,0],[.12,3.2,.9,0]] as const)b.box([w,.012,d],[bay.x+dx,.009,bay.z+dz],'#ffb347',.6);
 b.compact();return b.group;
}

/** The basin: one water surface over the block, and a paved quay edge with mooring bollards. */
export function waterfront(block:{x:number;z:number;w:number;d:number}){
 const group=new T.Group(),minZ=block.z-block.d/2;
 const water=new T.Mesh(new T.PlaneGeometry(block.w,block.d,Math.ceil(block.w/2),Math.ceil(block.d/2)).rotateX(-Math.PI/2),waterMaterial(minZ));water.position.set(block.x,.05,block.z);group.add(water);
 const b=new SetBuilder();b.box([block.w,.12,1.6],[block.x,.06,minZ-.8],'#9a978e',.85);
 for(let x=block.x-block.w/2+6;x<block.x+block.w/2-3;x+=12){b.cylinder(.16,.5,[x,.37,minZ-.35],'#2f3336');}
 
 b.compact();group.add(b.group);return group;
}
