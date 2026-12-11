/**
 * The city's parks and plazas. Ground (lawn, paths, paving) and the small furniture merge into one set; every tree in
 * the district is one instanced trunk and one instanced crown, so the greenery costs a handful of draw calls in all.
 */
import * as T from 'three';
import {SetBuilder} from '../studio/sets/builder';
import type {CityGreen} from './city';
import type {Block} from './world';

export const isGreenBlock=(id:string)=>id.startsWith('park-')||id.startsWith('plaza-');

export function cityGreens(greens:readonly CityGreen[],blocks:readonly Block[]){
 const group=new T.Group(),b=new SetBuilder(),trees:{x:number;z:number;h:number;y:number}[]=[];
 for(const g of greens){
  if(g.kind==='park'){
   b.box([g.w,.05,g.d],[g.x,.025,g.z],'#5d8a4c',.95);
   b.box([g.w,.06,2.6],[g.x,.03,g.z],'#b8ad95',.9);b.box([2.6,.06,g.d],[g.x,.03,g.z],'#b8ad95',.9);
  }else b.box([g.w,.05,g.d],[g.x,.025,g.z],'#c6bdae',.9);
 }
 for(const block of blocks){
  if(!isGreenBlock(block.id))continue;
  const part=block.id.split('-')[1],seed=Math.abs(Math.sin(block.x*12.9898+block.z*78.233))%1;
  if(part==='tree')trees.push({x:block.x,z:block.z,h:4.6+seed*2.4,y:0});
  else if(part==='planter'){b.box([block.w,block.h,block.d],[block.x,block.h/2,block.z],'#8f8676',.85);b.box([block.w-.3,.06,block.d-.3],[block.x,block.h+.01,block.z],'#4a3b2c');trees.push({x:block.x,z:block.z,h:4.2+seed*1.6,y:block.h});}
  else if(part==='bench'){const along=block.w>block.d;b.box([block.w,.08,block.d*.75],[block.x,.45,block.z],'#7a5a3c',.8);b.box(along?[block.w,.45,.08]:[.08,.45,block.d],[block.x+(along?0:block.w*.35),.72,block.z+(along?block.d*.35:0)],'#7a5a3c',.8);
   for(const k of [-1,1])b.box(along?[.08,.42,block.d*.7]:[block.w*.7,.42,.08],[block.x+(along?k*block.w*.4:0),.21,block.z+(along?0:k*block.d*.4)],'#3d4245');}
  else if(part==='cart'){const x=block.x,z=block.z;b.box([block.w,.7,block.d],[x,.55,z],'#c8503a',.6);b.box([block.w+.12,.05,block.d+.12],[x,.93,z],'#e6dfd2',.5);for(const k of [-1,1])b.box([.08,.22,.08],[x,.11,z+k*.9],'#2f3336');
   b.cylinder(.035,2.1,[x+.3,1.05,z],'#d9d9d9');b.cylinder(1.35,.1,[x+.3,2.15,z],'#f2c230',.6);b.cylinder(.9,.12,[x+.3,2.2,z],'#ffffff',.6);
   b.label('STREET FOOD',[x-block.w/2-.02,.62,z],1.8,'#ffffff','#9b2f1f').rotation.y=-Math.PI/2;}
  else if(part==='fountain'){const r=block.w/2;b.cylinder(r,block.h,[block.x,block.h/2,block.z],'#a49c8e');b.cylinder(r-.35,.05,[block.x,block.h-.08,block.z],'#4f8fa8');b.cylinder(.35,1.9,[block.x,block.h+.95,block.z],'#a49c8e');b.cylinder(1.1,.25,[block.x,block.h+1.9,block.z],'#a49c8e',1.3);b.cylinder(.95,.05,[block.x,block.h+2.04,block.z],'#6aa7bf');}
 }
 b.compact();group.add(b.group);
 if(trees.length){
  const trunk=new T.InstancedMesh(new T.CylinderGeometry(.16,.24,1,6),new T.MeshStandardMaterial({color:'#6b5a45',roughness:.9}),trees.length);
  const crown=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({color:'#ffffff',roughness:.85,flatShading:true}),trees.length*2);
  const m=new T.Matrix4(),q=new T.Quaternion(),greens=['#4f7442','#5f8350','#6c8a4f','#56794a'].map(c=>new T.Color(c));
  trees.forEach((t,i)=>{trunk.setMatrixAt(i,m.compose(new T.Vector3(t.x,t.y+t.h*.3,t.z),new T.Quaternion(),new T.Vector3(1,t.h*.6,1)));
   for(let k=0;k<2;k++){const r=t.h*(k?.24:.32);crown.setMatrixAt(i*2+k,m.compose(new T.Vector3(t.x+(k?.5:-.2),t.y+t.h*(k?.86:.66),t.z+(k?-.3:.2)),q.setFromEuler(new T.Euler(0,i*1.7+k,0)),new T.Vector3(r,r*.9,r)));crown.setColorAt(i*2+k,greens[(i+k)%greens.length]);}});
  for(const mesh of [trunk,crown]){mesh.castShadow=true;mesh.receiveShadow=true;mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);}
 }
 return group;
}
