/**
 * People in the city's parks and plazas: a few sit on the benches, one strolls the paths, others chat or take a call
 * by the fountain. Only the open plot nearest the player is peopled, and only within sight of it; a small pool of
 * actors (copies of the city's pedestrians) moves to the next park as the player does, so parks cost nothing from afar.
 */
import * as T from 'three';
import type {GameActor} from './actor';
import type {CityGreen} from './city';
import type {Block} from './world';
import type {EscapeGame} from './runtime';

const NEAR=75,POOL=5;
interface Role {x:number;z:number;yaw:number;clip?:string;stroll?:{cx:number;cz:number;r:number;phase:number}}

/** Where people go in one park or plaza: benches first, then a stroller (park) or a chatting pair (plaza). */
function roles(green:CityGreen,blocks:readonly Block[]):Role[]{
 const benches=blocks.filter(b=>b.id.startsWith(`${green.kind}-bench-`)&&Math.abs(b.x-green.x)<green.w/2&&Math.abs(b.z-green.z)<green.d/2);
 // A bench's back is on its +z side (or +x when it runs along z), so the sitter faces the other way.
 const seat=(b:Block,clip:string):Role=>{const alongX=b.w>b.d;return {x:b.x-(alongX?0:.5),z:b.z-(alongX?.5:0),yaw:alongX?Math.PI:-Math.PI/2,clip};};
 const list:Role[]=benches.slice(0,2).map(b=>seat(b,'sit_idle'));
 if(green.kind==='park'){list.push({x:green.x,z:green.z,yaw:0,stroll:{cx:green.x,cz:green.z-.6,r:green.w/2-3,phase:0}});list.push({x:green.x-2.4,z:green.z+9.5,yaw:-Math.PI/2,clip:'phone_call'});}
 else{list.push({x:green.x-1.3,z:green.z+5.2,yaw:Math.PI/2,clip:'talk_gestures'},{x:green.x+1.3,z:green.z+5.2,yaw:-Math.PI/2,clip:'talk'});
  // The street-food vendor stands behind the cart, facing the customers.
  const cart=blocks.find(b=>b.id.startsWith('plaza-cart-')&&Math.abs(b.x-green.x)<green.w/2&&Math.abs(b.z-green.z)<green.d/2);if(cart)list.push({x:cart.x+1.05,z:cart.z,yaw:-Math.PI/2});}
 return list.slice(0,POOL);
}

export class ParkLife {
 private actors:GameActor[]=[];private green?:CityGreen;private roles:Role[]=[];private source?:GameActor;
 constructor(private readonly scene:T.Scene){}
 update(game:EscapeGame,people:readonly GameActor[],dt:number){
  const greens=game.hub?game.world.greens??[]:[],me=game.player;
  let nearest:CityGreen|undefined,best=NEAR;for(const g of greens){const d=Math.max(0,Math.hypot(g.x-me.x,g.z-me.z)-Math.hypot(g.w,g.d)/2);if(d<best){best=d;nearest=g;}}
  if(!nearest||!people.length){this.hide();return;}
  if(this.source!==people[0])this.dispose();this.source=people[0];
  if(nearest!==this.green){this.green=nearest;this.roles=roles(nearest,game.world.blocks);}
  while(this.actors.length<this.roles.length){const i=this.actors.length,actor=people[(i+Math.floor(i/4))%people.length].clone();this.scene.add(actor.render.group);this.actors.push(actor);}
  this.roles.forEach((role,i)=>{const actor=this.actors[i];actor.render.group.visible=true;let {x,z,yaw}=role,speed=0;
   // The stroller walks the cross path end to end and back, easing round at each end.
   if(role.stroll){const s=role.stroll;s.phase+=dt*1.15/Math.max(1,s.r);x=s.cx+Math.sin(s.phase)*s.r;z=s.cz;yaw=Math.cos(s.phase)>0?Math.PI/2:-Math.PI/2;speed=Math.abs(Math.cos(s.phase))*1.15;}
   actor.idleClip=role.clip;
   actor.update({...me,x,z,y:0,vy:0,height:actor.render.height,animationScale:actor.render.scale,grounded:true,airTime:0,landing:0,yaw,speed,crouch:0},dt,game.time,undefined,false);});
  for(let i=this.roles.length;i<this.actors.length;i++)this.actors[i].render.group.visible=false;
 }
 private hide(){this.green=undefined;for(const actor of this.actors)actor.render.group.visible=false;}
 dispose(){for(const actor of this.actors){actor.render.group.removeFromParent();actor.dispose();}this.actors=[];this.green=undefined;}
}
