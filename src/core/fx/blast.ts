/** A grenade burst: flash, smoke clouds, sparks and a ground ring, drawn from its age alone, so Play and Studio show the same blast and a replayed or scrubbed moment looks the same. */
import * as T from 'three';
/** The warm light a burst throws on its surroundings `age` seconds after it goes off (0 once it has died away), as a share of its peak. */
export const blastGlow=(age:number)=>age<0||age>=.6?0:(1-age/.6)**2;
/** How long a burst lasts, in seconds. */
export const BLAST_LENGTH=1.4;
/** The soft round puff every burst's flash and smoke is drawn with (share one between bursts). */
export function blastTexture(){const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const c=canvas.getContext('2d')!,g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(.4,'rgba(255,255,255,.5)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,64,64);return new T.CanvasTexture(canvas);}
export class Burst{
 readonly group=new T.Group();
 private flash:T.Sprite;private smoke:T.SpriteMaterial;private clouds:T.Sprite[];private sparks:T.Points;private ring:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>;
 constructor(texture:T.Texture){
  this.flash=new T.Sprite(new T.SpriteMaterial({map:texture,color:'#ffe3a5',depthWrite:false,toneMapped:false,blending:T.AdditiveBlending}));this.smoke=new T.SpriteMaterial({map:texture,color:'#8f877b',depthWrite:false,opacity:.5});this.clouds=Array.from({length:7},()=>new T.Sprite(this.smoke));
  this.sparks=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(36),3)),new T.PointsMaterial({color:'#ffd28c',size:.07,transparent:true,depthWrite:false,toneMapped:false}));this.ring=new T.Mesh(new T.RingGeometry(.94,1,40).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#d8c3a2',transparent:true,opacity:.4,depthWrite:false,side:T.DoubleSide}));
  this.sparks.frustumCulled=false;this.group.add(this.flash,...this.clouds,this.sparks,this.ring);this.group.visible=false;
 }
 /** Draws the burst `age` seconds after it went off (hidden before and once it is over); `seed` turns its clouds and sparks. */
 show(age:number,seed=0){
  this.group.visible=age>=0&&age<BLAST_LENGTH;if(!this.group.visible)return;
  this.flash.visible=age<.3;const flash=.4+Math.sqrt(age)*7;this.flash.scale.setScalar(flash);this.flash.position.y=flash*.32;this.flash.material.opacity=Math.max(0,1-age/.3);
  this.smoke.opacity=Math.min(1,age/.15)*Math.max(0,1-age/BLAST_LENGTH)*.75;
  this.clouds.forEach((cloud,j)=>{const angle=j*2.4+seed,spread=.2+age*.7;cloud.position.set(Math.cos(angle)*spread,.25+age*(.7+j*.09),Math.sin(angle)*spread);cloud.scale.setScalar(.6+age*(1.2+j*.1));});
  this.sparks.visible=age<.65;(this.sparks.material as T.PointsMaterial).opacity=Math.max(0,1-age/.65);
  for(let j=0;j<12;j++){const angle=j*2.4+seed,speed=2+j%4;this.sparks.geometry.attributes.position.setXYZ(j,Math.cos(angle)*speed*age,Math.max(.03,.12+(1+j%3)*age-4.9*age*age),Math.sin(angle)*speed*age);}this.sparks.geometry.attributes.position.needsUpdate=true;
  this.ring.visible=age<.5;this.ring.scale.setScalar(.2+age*9);this.ring.position.y=.005;this.ring.material.opacity=Math.max(0,1-age/.5)*.35;
 }
 /** Frees its GPU resources (not the shared texture). */
 dispose(){this.flash.material.dispose();this.smoke.dispose();this.sparks.geometry.dispose();(this.sparks.material as T.Material).dispose();this.ring.geometry.dispose();this.ring.material.dispose();this.group.removeFromParent();}
}
