/**
 * Drawing Ara Heights (see penthouse.ts): the lobby front and sign, the garage's roll-up door, and the roof's deck,
 * glass railings, lift cab, glass suite with its furniture, raised pool and loungers. The lift doors and the garage
 * door move; everything else is one static set.
 */
import * as T from 'three';
import {SetBuilder} from '../studio/sets/builder';
import type {EscapeGame} from './runtime';
import {ROOF,TOWER,GARAGE,SUITE,POOL,LOUNGERS,LOUNGER_TOP,LOUNGER_HEADREST,PENTHOUSE_SPOTS,LIFT_SECONDS} from './penthouse';

const glass=(opacity:number,color='#bfe0ea')=>new T.MeshStandardMaterial({color,roughness:.08,metalness:.1,transparent:true,opacity,depthWrite:false});

/** The static set, and the suite's roof on its own so it can fade when it hides the player. */
export function penthouseDressing(){
 const b=new SetBuilder(),group=new T.Group(),R=ROOF,lobby=PENTHOUSE_SPOTS.lobbyDoor;
 const mesh=(geometry:T.BufferGeometry,material:T.Material,pos:[number,number,number],parent:T.Object3D=group)=>{const m=new T.Mesh(geometry,material);m.position.set(...pos);parent.add(m);return m;};
 // Street: a canopy and sign over the lobby, a light strip, and the garage's sign and floor.
 b.box([2.2,.14,4.4],[TOWER.x0-1.1,3.3,lobby.z],'#1d2326',.5,.4);for(const k of [-1,1])b.box([.12,3.3,.12],[TOWER.x0-2.1,1.65,lobby.z+k*2.05],'#9aa3a8',.3,.6);
 const sign=b.label('ARA HEIGHTS',[TOWER.x0-.25,4.4,lobby.z],5,'#f4efe3','#1d2326');sign.rotation.y=-Math.PI/2;
 b.box([.08,2.7,2.6],[TOWER.x0-.02,1.35,lobby.z],'#2a3034',.4,.5);
 const gs=b.label('GARAGE',[GARAGE.x0-.18,3.25,GARAGE.door],2.2,'#f4efe3','#2a3034');gs.rotation.y=-Math.PI/2;
 b.box([GARAGE.x1-GARAGE.x0-.3,.02,GARAGE.z1-GARAGE.z0-.3],[(GARAGE.x0+GARAGE.x1)/2,.012,(GARAGE.z0+GARAGE.z1)/2],'#2b2f33',.9);
 // Roof: a timber deck, the suite's stone floor, railings' top bar, the lift cab, furniture, pool coping, loungers, planters.
 const tx=(TOWER.x0+TOWER.x1)/2,tz=(TOWER.z0+TOWER.z1)/2,tw=TOWER.x1-TOWER.x0,td=TOWER.z1-TOWER.z0;
 b.box([tw-.3,.04,td-.3],[tx,R+.02,tz],'#9c7a58',.85);b.box([SUITE.x1-SUITE.x0,.05,SUITE.z1-SUITE.z0],[(SUITE.x0+SUITE.x1)/2,R+.035,(SUITE.z0+SUITE.z1)/2],'#d8d3c8',.6);
 for(const [x,z,w,d] of [[tx,TOWER.z0+.15,tw,.08],[tx,TOWER.z1-.15,tw,.08],[TOWER.x0+.15,tz,.08,td],[TOWER.x1-.15,tz,.08,td]] as const)b.box([w,.06,d],[x,R+1.3,z],'#c9ced1',.3,.8);
 const cab=PENTHOUSE_SPOTS.cab;b.box([2,2.8,2.6],[cab.x-.2,R+1.4,cab.z],'#2f3438',.4,.5);b.box([2.2,.15,2.8],[cab.x-.2,R+2.88,cab.z],'#1d2326',.4,.5);
 const up=b.label('LIFT',[cab.x+.82,R+2.55,cab.z],1.1,'#f4efe3','#1d2326');up.rotation.y=Math.PI/2;
 b.box([3.4,.45,1],[41.6,R+.25,-104.4],'#d9d2c4',.8);b.box([3.4,.5,.25],[41.6,R+.7,-104.8],'#cfc6b6',.8);for(const k of [-1,1])b.box([.25,.6,1],[41.6+k*1.6,R+.5,-104.4],'#cfc6b6',.8);
 b.box([2.4,.4,3],[48.4,R+.2,-102.6],'#e9e4dc',.8);b.box([2.4,.25,2.2],[48.4,R+.5,-102.9],'#f6f3ee',.9);b.box([2.4,.9,.15],[48.4,R+.65,-104.1],'#4a3b2c',.7);
 b.box([1.4,.06,.8],[42.2,R+.42,-101.6],'#4a3b2c',.5);for(const [dx,dz] of [[-.6,-.3],[.6,-.3],[-.6,.3],[.6,.3]] as const)b.box([.06,.4,.06],[42.2+dx,R+.2,-101.6+dz],'#2b2b30');
 b.box([4,.02,2.6],[42,R+.065,-101.8],'#6d4a5a',.95);
 const P=POOL,px=(P.x0+P.x1)/2,pz=(P.z0+P.z1)/2,pw=P.x1-P.x0,pd=P.z1-P.z0;
 for(const [x,z,w,d] of [[px,P.z0+.15,pw,.3],[px,P.z1-.15,pw,.3],[P.x0+.15,pz,.3,pd],[P.x1-.15,pz,.3,pd]] as const)b.box([w,1,d],[x,R+.5,z],'#f0ece4',.6);
 b.box([pw-.6,.06,pd-.6],[px,R+.03,pz],'#7fc4dc',.4);
 for(const l of LOUNGERS){b.box([.8,.12,2.3],[l.x,R+.32,l.z],'#ece6da',.8);b.box([.62,.05,.36],[l.x,R+LOUNGER_TOP+.025,l.z+LOUNGER_HEADREST],'#f7f3ec',.9);for(const k of [-1,1])b.box([.7,.3,.08],[l.x,R+.15,l.z+k*.95],'#8a8f93',.3,.7);}
 b.cylinder(.04,2.4,[34.4,R+1.2,-85.5],'#d9d9d9');b.cylinder(1.5,.12,[34.4,R+2.4,-85.5],'#e9e2d0',.3);
 for(const [x,z] of [[51,-96.6],[51,-79.4],[34,-79.4]] as const){b.box([.9,.8,.9],[x,R+.4,z],'#6f655a',.8);b.cylinder(.08,1.2,[x,R+1.4,z],'#5b4636');}
 b.compact();group.add(b.group);
 // Crowns on the planters' trees, and glass: railings, the suite's walls.
 const leaves=new T.MeshStandardMaterial({color:'#5f8350',roughness:.85,flatShading:true});for(const [x,z] of [[51,-96.6],[51,-79.4],[34,-79.4]] as const)mesh(new T.IcosahedronGeometry(.7,1),leaves,[x,R+2.3,z]);
 const rail=glass(.28);for(const [x,z,w,d] of [[tx,TOWER.z0+.15,tw,.04],[tx,TOWER.z1-.15,tw,.04],[TOWER.x0+.15,tz,.04,td],[TOWER.x1-.15,tz,.04,td]] as const)mesh(new T.BoxGeometry(w,1.25,d),rail,[x,R+.65,z]);
 const pane=glass(.22),S=SUITE,sx=(S.x0+S.x1)/2,sz=(S.z0+S.z1)/2;
 for(const [x,z,w,d] of [[sx,S.z0,S.x1-S.x0,.06],[S.x0,sz,.06,S.z1-S.z0],[S.x1,sz,.06,S.z1-S.z0],[(S.x0+S.gap[0])/2,S.z1,S.gap[0]-S.x0,.06],[(S.gap[1]+S.x1)/2,S.z1,S.x1-S.gap[1],.06]] as const)mesh(new T.BoxGeometry(w,3,d),pane,[x,R+1.5,z]);
 // The pool's water, a little below the coping's top.
 const water=mesh(new T.BoxGeometry(pw-.6,.04,pd-.6),new T.MeshStandardMaterial({color:'#3aa6d0',roughness:.15,metalness:.1,transparent:true,opacity:.82,emissive:'#0d3a52',emissiveIntensity:.4}),[px,R+.9,pz]);water.name='penthouse-water';
 for(const m of group.children)if(m instanceof T.Mesh&&m.material!==leaves){m.castShadow=false;}
 // The suite's roof fades with the city's other roofs when it stands between the camera and the player.
 const roof=new SetBuilder();roof.box([S.x1-S.x0+.4,.2,S.z1-S.z0+.4],[sx,R+3.1,sz],'#e8e4dc',.7);roof.compact();
 roof.group.userData.fade=1;roof.group.userData.bounds={x:sx,z:sz,r:Math.hypot(S.x1-S.x0,S.z1-S.z0)/2};
 return {group,roof:roof.group};
}

/** The moving parts: two-leaf lift doors in the lobby and on the roof, and the garage's roll-up door. */
export class PenthouseView {
 readonly group=new T.Group();private lobby:T.Mesh[];private cab:T.Mesh[];private garage:T.Mesh;private open={lobby:0,cab:0,garage:0};
 constructor(scene:T.Scene){
  const metal=new T.MeshStandardMaterial({color:'#b9c0c4',roughness:.25,metalness:.85}),slats=new T.MeshStandardMaterial({color:'#8b949a',roughness:.5,metalness:.5});
  const leaf=(x:number,y:number,z:number)=>{const m=new T.Mesh(new T.BoxGeometry(.06,2.4,.62),metal);m.position.set(x,y,z);this.group.add(m);return m;};
  const L=PENTHOUSE_SPOTS.lobbyDoor,C=PENTHOUSE_SPOTS.cab;
  this.lobby=[leaf(L.x-.07,1.2,L.z-.31),leaf(L.x-.07,1.2,L.z+.31)];this.cab=[leaf(C.x+.84,ROOF+1.2,C.z-.31),leaf(C.x+.84,ROOF+1.2,C.z+.31)];
  this.garage=new T.Mesh(new T.BoxGeometry(.08,2.9,GARAGE.doorWidth),slats);this.garage.position.set(GARAGE.x0-.02,1.45,GARAGE.door);this.group.add(this.garage);
  this.group.visible=false;scene.add(this.group);
 }
 update(game:EscapeGame,dt:number){
  const on=!!game.landmarks.penthouse&&game.hub;this.group.visible=on;if(!on)return;
  const p=game.player,lift=game.penthouseLift,riding=!!lift&&lift.time>.35&&lift.time<LIFT_SECONDS-.45,S=PENTHOUSE_SPOTS;
  const ease=(key:'lobby'|'cab'|'garage',goal:number,rate:number)=>{this.open[key]+=(goal-this.open[key])*Math.min(1,dt*rate);return this.open[key];};
  const lobby=ease('lobby',!riding&&p.y<1&&Math.hypot(p.x-S.up.x,p.z-S.up.z)<3?1:0,6),cab=ease('cab',!riding&&p.y>ROOF-1&&Math.hypot(p.x-S.down.x,p.z-S.down.z)<3?1:0,6);
  this.lobby[0].position.z=S.lobbyDoor.z-.31-lobby*.6;this.lobby[1].position.z=S.lobbyDoor.z+.31+lobby*.6;this.cab[0].position.z=S.cab.z-.31-cab*.6;this.cab[1].position.z=S.cab.z+.31+cab*.6;
  // The garage opens for a car coming up to it (or one inside), and for the player on foot at its door.
  const door={x:GARAGE.x0,z:GARAGE.door},car=game.car,carNear=!!car&&car.phase!=='parked'&&Math.hypot(car.x-door.x,car.z-door.z)<11,inside=game.hubFleet.some(s=>s.car.phase!=='parked'&&s.car.x>GARAGE.x0-1&&s.car.x<GARAGE.x1&&s.car.z>GARAGE.z0&&s.car.z<GARAGE.z1),walk=p.y<1&&Math.hypot(p.x-door.x,p.z-door.z)<3.5;
  const g=ease('garage',carNear||inside||walk?1:0,3);this.garage.position.y=1.45+g*2.6;this.garage.scale.y=1-g*.85;
 }
 dispose(){this.group.removeFromParent();}
}
