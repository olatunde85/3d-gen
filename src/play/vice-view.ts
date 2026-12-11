/**
 * Drawing the vice district (see vice.ts). The fronts, signs, neon, floors and fittings are one static set in the
 * world; the prize wheel, the dice and the people are live. The people (the two dancers, and copies of one staff member)
 * exist only once the player first comes near, and are drawn only while the player is within sight of the plot.
 */
import * as T from 'three';
import {SetBuilder} from '../studio/sets/builder';
import type {GameActor} from './actor';
import type {EscapeGame} from './runtime';
import {CASINO,CLUB,DOOR,VICE_SPOTS,WHEEL} from './vice';

const NEAR=55,CENTRE={x:40,z:91};
const neon=(color:string)=>new T.MeshBasicMaterial({color});

/** The static set: fronts with signs and neon, carpet and dance floor, slot machine screens, bar shelves, stage lights. */
export function viceDressing(){
 const b=new SetBuilder(),group=new T.Group(),glow:T.Mesh[]=[];
 const strip=(size:[number,number,number],pos:[number,number,number],material:T.Material)=>{const m=new T.Mesh(new T.BoxGeometry(...size),material);m.position.set(...pos);glow.push(m);};
 const gold=neon('#ffcc55'),pink=neon('#ff4fb0'),violet=neon('#9b6bff'),screen=neon('#5fe3ff');
 for(const [room,label,fg,bg,tube] of [[CASINO,'ARA CASINO','#ffd772','#2a1218',gold],[CLUB,'VELVET CLUB','#ffd1ec','#24102c',pink]] as const){
  const face=room.x0-.2,cz=(room.z0+room.z1)/2,d=room.z1-room.z0;
  // A tall false front above the single-storey room carries the big sign, framed in neon.
  b.box([.3,3.8,d+.35],[room.x0,4.2+1.9,cz],room.color,.7);
  const sign=b.label(label,[face-.04,6.2,room.door],8,fg,bg);sign.rotation.y=-Math.PI/2;(sign.material as T.MeshStandardMaterial).emissiveIntensity=1;
  for(const y of [.25,4.12,7.95])strip([.06,.1,d],[face-.05,y,cz],tube);
  for(const k of [-1,1]){strip([.06,7.7,.1],[face-.05,4.1,cz+k*(d/2-.05)],tube);strip([.06,2.6,.08],[face-.05,1.3,room.door+k*1.6],tube);}
  // Marquee lights round the door.
  for(let i=0;i<9;i++){const t=i/8;strip([.08,.12,.12],[face-.07,3.05,room.door-1.9+t*3.8],tube);}
  for(let i=0;i<6;i++)for(const k of [-1,1])strip([.08,.12,.12],[face-.07,.4+i*.5,room.door+k*1.9],tube);
  // A canopy over the door, and the floor inside.
  b.box([1.6,.12,3.8],[room.x0-.8,2.75,room.door],'#18141c',.5,.3);
  b.box([room.x1-room.x0-.4,.02,d-.4],[(room.x0+room.x1)/2,.012,cz],room===CASINO?'#6b1d2a':'#1d1630',.9);
 }
 // Casino: slot machine screens facing the room, a wheel frame and a light over the dice table.
 for(let i=0;i<5;i++){strip([.62,.42,.04],[31+i*3.6,1.15,CASINO.z1-1.02],screen);b.box([.3,.08,.2],[31+i*3.6,.95,CASINO.z1-1.1],'#d1b04a',.4,.6);}
 const w=VICE_SPOTS.wheelCentre;b.cylinder(w.r+.18,.12,[w.x+.02,w.y,w.z],'#c9a24a').rotation.z=Math.PI/2;
 strip([1.8,.05,.9],[VICE_SPOTS.diceTable.x,3.9,VICE_SPOTS.diceTable.z],gold);
 b.box([2.4,.03,1.2],[VICE_SPOTS.diceTable.x,.915,VICE_SPOTS.diceTable.z],'#2c7a4e',.9);b.box([2,.03,1.2],[44,.865,77.6],'#2c7a4e',.9);
 // Club: stage edge lights, a back wall of light, bar shelves with bottles, stools.
 const st=VICE_SPOTS.stage;strip([.06,.06,st.d],[st.x-st.w/2-.03,st.h-.05,st.z],pink);b.box([.1,3.3,st.d],[CLUB.x1-.25,2.25,st.z],'#2c1638',.9);
 for(let i=0;i<9;i++)strip([.05,3.1,.07],[CLUB.x1-.32,2.25,st.z-st.d/2+.5+i*(st.d-1)/8],i%2?violet:pink);
 // Trim round the rooms at head height.
 for(const [room,tube] of [[CASINO,gold],[CLUB,violet]] as const)for(const z of [room.z0+.2,room.z1-.2])strip([room.x1-room.x0-.4,.06,.04],[(room.x0+room.x1)/2,2.9,z],tube);
 for(const y of [1.5,2.1]){b.box([6.4,.05,.28],[36,y,CLUB.z0+.35],'#3d2a22',.6);for(let i=0;i<9;i++)b.cylinder(.05,.28,[33.2+i*.7,y+.17,CLUB.z0+.35],['#2f7d4f','#8a3a2a','#c9a24a','#3b5f8f'][i%4]);}
 for(let i=0;i<4;i++)b.cylinder(.22,.75,[33.6+i*1.6,.375,96],'#2b2b30',.2);
 strip([6.6,.05,.05],[36,1.13,95.42],violet);
 b.compact();group.add(b.group);
 for(const m of glow){m.castShadow=false;m.receiveShadow=false;group.add(m);}
 return group;
}

function wheelTexture(){
 const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d')!,n=WHEEL.length,step=Math.PI*2/n;
 const colors:Record<number,string>={0:'#2b2f3a',2:'#2f8f5a',3:'#2f6fd0',5:'#d4a53a'};
 for(let i=0;i<n;i++){const a=-Math.PI/2+i*step-step/2;x.beginPath();x.moveTo(256,256);x.arc(256,256,250,a,a+step);x.closePath();x.fillStyle=i%2&&WHEEL[i]===0?'#3a2430':colors[WHEEL[i]];x.fill();x.strokeStyle='#e8d6a0';x.lineWidth=4;x.stroke();
  x.save();x.translate(256,256);x.rotate(a+step/2+Math.PI/2);x.fillStyle='#ffffff';x.font='bold 46px system-ui';x.textAlign='center';x.fillText(WHEEL[i]?`×${WHEEL[i]}`:'0',0,-180);x.restore();}
 x.beginPath();x.arc(256,256,40,0,Math.PI*2);x.fillStyle='#c9a24a';x.fill();
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
function dieFaces(){
 const pips:Record<number,[number,number][]>={1:[[.5,.5]],2:[[.27,.27],[.73,.73]],3:[[.25,.25],[.5,.5],[.75,.75]],4:[[.27,.27],[.73,.27],[.27,.73],[.73,.73]],5:[[.25,.25],[.75,.25],[.5,.5],[.25,.75],[.75,.75]],6:[[.28,.22],[.72,.22],[.28,.5],[.72,.5],[.28,.78],[.72,.78]]};
 // Box faces in order +x, -x, +y, -y, +z, -z.
 return [2,5,1,6,3,4].map(v=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d')!;x.fillStyle='#f4f1ea';x.fillRect(0,0,64,64);x.fillStyle=v===1?'#b3202a':'#1b1b1f';for(const [px,py] of pips[v]){x.beginPath();x.arc(px*64,py*64,6.5,0,Math.PI*2);x.fill();}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return new T.MeshStandardMaterial({map:t,roughness:.5});});
}
/** The die's rotation that puts a value on top (before its yaw). */
const UP:Record<number,[number,number]>={1:[0,0],6:[Math.PI,0],2:[0,Math.PI/2],5:[0,-Math.PI/2],3:[-Math.PI/2,0],4:[Math.PI/2,0]};

interface Person {actor:GameActor;x:number;z:number;y:number;yaw:number;clip?:string;dancer?:boolean}
export class ViceView {
 readonly group=new T.Group();private wheel:T.Mesh;private dice:T.Mesh[];private sources?:{dancers:GameActor[];staff:GameActor};private people:Person[]=[];
 private spin?:{from:number;to:number;time:number;done:()=>void};private roll?:{values:[number,number];time:number;done:()=>void;yaw:number[]};private cheer=0;private doors:{room:typeof CASINO|typeof CLUB;panels:T.Mesh[];open:number}[]=[];
 constructor(private readonly scene:T.Scene){
  const w=VICE_SPOTS.wheelCentre,holder=new T.Group();holder.position.set(w.x-.1,w.y,w.z);holder.rotation.y=-Math.PI/2;
  this.wheel=new T.Mesh(new T.CircleGeometry(w.r,48),new T.MeshStandardMaterial({map:wheelTexture(),roughness:.45,emissive:'#ffffff',emissiveIntensity:.15}));holder.add(this.wheel);
  const pointer=new T.Mesh(new T.ConeGeometry(.12,.3,3),new T.MeshStandardMaterial({color:'#e23b3b',roughness:.4}));pointer.rotation.z=Math.PI;pointer.position.set(0,w.r+.1,.06);holder.add(pointer);this.group.add(holder);
  const faces=dieFaces(),geometry=new T.BoxGeometry(.14,.14,.14);this.dice=[0,1].map(i=>{const m=new T.Mesh(geometry,faces);m.position.set(VICE_SPOTS.diceTable.x-.25+i*.5,1,VICE_SPOTS.diceTable.z);m.castShadow=true;this.group.add(m);return m;});
  this.setDie(0,5,.3);this.setDie(1,2,-.4);this.group.visible=false;scene.add(this.group);
  // Each doorway has two glass panels that slide apart into the walls as the player comes near, and close behind.
  const glass=new T.MeshStandardMaterial({color:'#2a2f3a',roughness:.1,metalness:.3,transparent:true,opacity:.55}),frame=new T.MeshStandardMaterial({color:'#c9a24a',roughness:.35,metalness:.6});
  for(const room of [CASINO,CLUB]){const panels=[-1,1].map(k=>{const m=new T.Mesh(new T.BoxGeometry(.05,2.56,DOOR/2),glass);const bar=new T.Mesh(new T.BoxGeometry(.07,.08,DOOR/2),frame);bar.position.y=-1.26;m.add(bar);const edge=new T.Mesh(new T.BoxGeometry(.07,2.56,.06),frame);edge.position.z=-k*DOOR/4;m.add(edge);m.position.set(room.x0,1.3,room.door+k*DOOR/4);this.group.add(m);return m;});this.doors.push({room,panels,open:0});}
 }
 get busy(){return !!this.spin||!!this.roll;}
 configure(sources?:{dancers:GameActor[];staff:GameActor}){if(sources?.dancers[0]===this.sources?.dancers[0]&&sources?.staff===this.sources?.staff)return;this.disposePeople();this.sources=sources;}
 private setDie(i:number,value:number,yaw:number){const [x,z]=UP[value];this.dice[i].rotation.set(x,yaw,z,'YXZ');}
 /** Two dice tumble over the felt and settle on the given values; `done` runs when they stop. */
 rollDice(values:[number,number],done:()=>void){this.roll={values,time:0,done,yaw:[Math.random()*6,Math.random()*6]};}
 /** The wheel spins three to four turns and stops with the given segment under the pointer. */
 spinWheel(segment:number,done:()=>void){const step=Math.PI*2/WHEEL.length,from=this.wheel.rotation.z%(Math.PI*2),turns=3+Math.floor(Math.random()*2);this.spin={from,to:Math.PI*2*(turns+1)+segment*step,time:0,done};}
 /** The dancers wave their thanks for a tip. */
 tip(){this.cheer=1.6;}
 update(game:EscapeGame,dt:number){
  const on=!!game.landmarks.vice&&game.hub,near=on&&Math.hypot(game.player.x-CENTRE.x,game.player.z-CENTRE.z)<NEAR;this.group.visible=near;
  if(this.spin){const s=this.spin;s.time+=dt;const k=Math.min(1,s.time/3.4),ease=1-Math.pow(1-k,3);this.wheel.rotation.z=s.from+(s.to-s.from)*ease;if(k>=1){this.spin=undefined;s.done();}}
  if(this.roll){const r=this.roll;r.time+=dt;const k=Math.min(1,r.time/1.3),t=VICE_SPOTS.diceTable;
   this.dice.forEach((d,i)=>{const bounce=Math.abs(Math.sin(k*Math.PI*3))*(1-k)*.45;d.position.set(t.x-.9+k*(.65+i*.5),.99+bounce,t.z+(i-.5)*.35*(1-k*.4));if(k<1)d.rotation.set(r.time*(9+i*3),r.time*(5-i*2),r.time*(7+i),'YXZ');else this.setDie(i,r.values[i],r.yaw[i]);});
   if(k>=1){this.roll=undefined;r.done();}}
  this.cheer=Math.max(0,this.cheer-dt);
  for(const d of this.doors){const near=Math.hypot(game.player.x-d.room.x0,game.player.z-d.room.door)<3.4;d.open+=((near?1:0)-d.open)*Math.min(1,dt*7);d.panels.forEach((m,i)=>{const k=i?1:-1;m.position.z=d.room.door+k*(DOOR/4+d.open*(DOOR/2-.12));});}
  if(!near||!this.sources){for(const p of this.people)p.actor.render.group.visible=false;return;}
  if(!this.people.length)this.makePeople();
  for(const p of this.people){p.actor.idleClip=p.dancer&&this.cheer>0?'wave':p.clip;p.actor.render.group.visible=true;
   p.actor.update({...game.player,x:p.x,z:p.z,y:p.y,vy:0,height:p.actor.render.height,animationScale:p.actor.render.scale,grounded:true,airTime:0,landing:0,yaw:p.yaw,speed:0,crouch:0},dt,game.time,undefined,false);}
 }
 private makePeople(){
  const s=VICE_SPOTS,src=this.sources!,add=(from:GameActor,spot:{x:number;z:number;yaw:number},clip?:string,y=0)=>{const dancer=y>0,actor=from.clone();this.scene.add(actor.render.group);this.people.push({actor,x:spot.x,z:spot.z,y,yaw:spot.yaw,clip,dancer});};
  add(src.staff,s.dealer,'talk_gestures');add(src.staff,s.attendant);add(src.staff,s.bartender);add(src.staff,s.bouncer);
  add(src.dancers[0],s.dancers[0],'dance_groove',s.stage.h);add(src.dancers[1],s.dancers[1],'dance_bounce',s.stage.h);
 }
 private disposePeople(){for(const p of this.people){p.actor.render.group.removeFromParent();p.actor.dispose();}this.people=[];}
 dispose(){this.disposePeople();this.group.removeFromParent();}
}
