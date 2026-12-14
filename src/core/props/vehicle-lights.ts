/**
 * Light from a car's lamps: a soft glow facing out of each headlamp and tail lamp, and warm pools of light on the road
 * ahead at night. Built from the lamp positions a body records in `group.userData.lamps`, in the body's own frame.
 */
import * as T from 'three';

/** Lamp positions a body records while it is built (body frame, metres). */
export interface LampAnchors{head:[number,number,number][];tail:[number,number,number][]}

let glowTexture:T.DataTexture|undefined,poolTexture:T.DataTexture|undefined;
/** Filtered both ways, so the gradients stay smooth close up and far off. */
function smoothTexture(t:T.DataTexture){t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;}
/** A round soft spot: bright core falling smoothly to nothing. */
function glow(){
 if(glowTexture)return glowTexture;const n=64,data=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const r=Math.hypot((x+.5)/n*2-1,(y+.5)/n*2-1),a=Math.max(0,1-r)**2.2,i=(y*n+x)*4;data[i]=data[i+1]=data[i+2]=255;data[i+3]=Math.round(a*255);}
 glowTexture=smoothTexture(new T.DataTexture(data,n,n));return glowTexture;
}
/** A headlamp pool on the road: widest and brightest a few metres ahead, fading forward and to the sides. */
function pool(){
 if(poolTexture)return poolTexture;const w=64,h=128,data=new Uint8Array(w*h*4);
 // Rows run from the far end (top of the texture, which the laid-flat plane puts ahead of the car) to the car.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=1-(y+.5)/h,u=(x+.5)/w*2-1,spread=.25+.75*Math.min(1,v*1.6),side=Math.max(0,1-(Math.abs(u)/spread)**2);
  const along=Math.min(1,v*5)*Math.max(0,1-v)**1.3,i=(y*w+x)*4;data[i]=255;data[i+1]=236;data[i+2]=200;data[i+3]=Math.round(255*side*along);}
 poolTexture=smoothTexture(new T.DataTexture(data,w,h));return poolTexture;
}

/** Glow sprites and road pools for one car; `set` fades them with the lamps. */
export class LampGlow{
 readonly group=new T.Group();
 /** The road pool, kept level with the ground (userData.level) while the body leans and pitches. */
 readonly ground=new T.Group();
 private head:T.MeshBasicMaterial;private tail:T.MeshBasicMaterial;private road:T.MeshBasicMaterial;
 constructor(anchors:LampAnchors,scale=1){
  this.group.name='Lamp glow';
  // Each glow is a soft disc facing out of its lamp, so it shows from in front of (or behind) the car and fades away
  // side-on, as a lamp's glare does.
  const soft=(color:string)=>new T.MeshBasicMaterial({map:glow(),color,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending});
  this.head=soft('#fff1d6');this.tail=soft('#ff2a1e');
  for(const [list,mat,size,facing]of [[anchors.head,this.head,.55,0],[anchors.tail,this.tail,.4,Math.PI]]as const)for(const p of list){const disc=new T.Mesh(new T.PlaneGeometry(size*scale,size*scale),mat);disc.position.set(...p);disc.rotation.y=facing;disc.raycast=()=>{};this.group.add(disc);}
  // One pool ahead of the car, spanning both headlamps.
  this.road=new T.MeshBasicMaterial({map:pool(),transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  if(anchors.head.length){const front=Math.max(...anchors.head.map(p=>p[2])),cx=anchors.head.reduce((a,p)=>a+p[0],0)/anchors.head.length,len=11*scale;
   const plane=new T.Mesh(new T.PlaneGeometry(4.2*scale,len).rotateX(-Math.PI/2).translate(cx,.04*scale,front+len/2-.2*scale),this.road);plane.name='Headlamp pool';plane.raycast=()=>{};this.ground.add(plane);}
  this.ground.name='Headlamp pools';this.ground.userData.level=true;this.group.visible=this.ground.visible=false;
 }
 /** 0..1 headlamp level and 0..1 tail brightness (brake or night). */
 set(headlights:number,tail:number){
  this.head.opacity=.9*headlights;this.tail.opacity=Math.min(1,.75*tail);this.road.opacity=.55*headlights;
  this.group.visible=headlights>.01||tail>.01;this.ground.visible=headlights>.01;
 }
 dispose(){for(const g of [this.group,this.ground])g.traverse(o=>{const m=o as T.Mesh;if(m.isMesh)m.geometry.dispose();});this.ground.removeFromParent();this.head.dispose();this.tail.dispose();this.road.dispose();this.group.removeFromParent();}
}
/** Headlights by time of day. */
export const headlightLevel=(time?:string)=>time==='night'?1:time==='dusk'?.7:time==='dawn'?.5:0;
/** Indicator flashing: on for half of each 0.75 s cycle. */
export const blinkOn=(time:number)=>time%.75<.375;

const tilt=new T.Quaternion(),euler=new T.Euler();
/**
 * Keeps ground-hugging parts (shadows, headlamp pools; userData.level) flat on the road while `body` leans and pitches:
 * they take the inverse of the body's pitch and roll, about the body's origin on the ground.
 */
export function levelGroundParts(body:T.Object3D){
 euler.set(body.rotation.x,0,body.rotation.z,'YXZ');tilt.setFromEuler(euler).invert();
 for(const child of body.children){if(child.userData.level)child.quaternion.copy(tilt);for(const inner of child.children)if(inner.userData.level)inner.quaternion.copy(tilt);}
}
