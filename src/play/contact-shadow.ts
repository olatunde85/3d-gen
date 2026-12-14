/**
 * A soft, dark footprint under a car: the ambient occlusion where body and tyres meet the road, which the sun's shadow
 * alone does not give. One texture, material and plane are shared by every car; each car scales its own copy.
 */
import * as T from 'three';

let shared:{geometry:T.PlaneGeometry;material:T.MeshBasicMaterial}|undefined;
function parts(){
 if(shared)return shared;
 // A rounded rectangle that fades out towards its edges, darkest under the middle of the car.
 const W=64,H=128,data=new Uint8Array(W*H*4);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const x=Math.abs((i+.5)/W-.5)*2,y=Math.abs((j+.5)/H-.5)*2,r=.35,qx=Math.max(0,x-(1-r)),qy=Math.max(0,y-(1-r*.5)),edge=Math.hypot(qx/r,qy/(r*.5));
  const inside=Math.max(x,y)<1?1-Math.min(1,edge):0,falloff=Math.pow(inside,1.6)*(.75+.25*(1-y*y));
  data.set([0,0,0,Math.round(255*Math.min(1,falloff))],(j*W+i)*4);
 }
 const map=new T.DataTexture(data,W,H);map.needsUpdate=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearFilter;
 const material=new T.MeshBasicMaterial({name:'Contact shadow',map,color:'#000000',transparent:true,opacity:.62,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 shared={geometry:new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),material};return shared;
}
/** A footprint shadow for a car whose body spans `box` (its own frame, metres), to add to the car's group. */
export function contactShadow(box:{minX:number;maxX:number;minZ:number;maxZ:number}){
 const {geometry,material}=parts(),mesh=new T.Mesh(geometry,material);
 mesh.name='Contact_shadow';mesh.renderOrder=-1;mesh.raycast=()=>{};
 // Stays flat on the road while the body leans (see levelGroundParts).
 mesh.userData.level=true;
 mesh.scale.set((box.maxX-box.minX)*.9,1,(box.maxZ-box.minZ)*1.02);mesh.position.set((box.minX+box.maxX)/2,.012,(box.minZ+box.maxZ)/2);
 return mesh;
}
