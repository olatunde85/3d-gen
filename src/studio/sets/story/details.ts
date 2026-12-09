/** Original, reusable set dressing. Shared low-poly shapes and bounded procedural maps. */
import * as THREE from 'three';
import {SetBuilder} from '../builder';
export const METAL='#6d7b80';
export function block(b:SetBuilder,size:number[],pos:number[],color:string,roughness=.8){return b.mesh(b.geometry('story-block',()=>new THREE.BoxGeometry()),b.material(color,roughness),pos,size);}
export function glow(b:SetBuilder,size:number[],pos:number[],color:string,intensity=1.4){const m=block(b,size,pos,color);m.material=b.material(color,.45,0,intensity);m.castShadow=false;return m;}
export function ring(b:SetBuilder,radius:number,tube:number,pos:number[],color:string){return b.mesh(b.geometry(`story-ring:${tube/radius}`,()=>new THREE.TorusGeometry(1,tube/radius,6,48)),b.material(color),pos,[radius,radius,radius]);}
export function practical(b:SetBuilder,color:string,pos:number[],intensity=8,distance=9){const light=new THREE.PointLight(color,intensity,distance,2);light.position.set(...pos as [number,number,number]);b.group.add(light);return light;}
