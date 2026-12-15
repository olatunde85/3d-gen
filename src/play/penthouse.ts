/**
 * The penthouse: Ara Heights, an eight-storey tower on the avenue north of the start (District and Vast sizes). An
 * elevator in its lobby rides to the roof, where a glass suite, a pool and sun loungers wait behind glass railings;
 * a garage at its foot, with a roll-up door that opens as a car comes near, keeps a sports car. Swimming and lying on
 * a lounger restore health. This module lays the tower out and runs the lift and the relaxing; penthouse-view.ts
 * draws it.
 */
import type {Block,Point} from './world';

export const PENTHOUSE_PLOT='city-block-e0-n1';
/** The roof's height: eight storeys. */
export const ROOF=25.6;
export const TOWER={x0:33,x1:52,z0:-106,z1:-78,color:'#5b6f7a'} as const;
export const GARAGE={x0:24.6,x1:32.6,z0:-88,z1:-80,door:-84,doorWidth:4.2,height:3.6,color:'#3c4349',bay:{x:28.9,z:-84,yaw:-Math.PI/2}} as const;
export const SUITE={x0:38,x1:51.4,z0:-105.4,z1:-98,gap:[43,47.5]} as const;
export const POOL={x0:41,x1:50.5,z0:-94.5,z1:-81.5} as const;
export const LOUNGERS=[{x:35.6,z:-87.5},{x:35.6,z:-83.5}] as const;
/** A lounger's cushion top above the roof and its headrest's place along it (toward -z of its middle). Lying, a
 * character's head is LOUNGE_HEAD of their height ahead of where they stand. */
export const LOUNGER_TOP=.38,LOUNGER_HEADREST=-.9,LOUNGE_HEAD=.63;
/** Where the player stands to use each part, and where the lift leaves them. */
export const PENTHOUSE_SPOTS={
 up:{x:31.9,z:-98},down:{x:36.9,z:-98},swim:{x:40.1,z:-88},lounge:{x:36.9,z:-85.5},
 lobbyDoor:{x:33,z:-98},cab:{x:34.7,z:-98},
} as const;
export type PenthouseSpot='up'|'down'|'swim'|'lounge';
export const LIFT_SECONDS=2.4,SWIM_LAP=(POOL.x1-POOL.x0-2.2)/1.1;

export function penthouseBlocks():Block[]{
 const blocks:Block[]=[],T=TOWER,G=GARAGE;
 const add=(id:string,x:number,z:number,w:number,d:number,h:number,color:string,baseY=0,kind:Block['kind']='wall')=>blocks.push({id,x,z,w,d,h,baseY,kind,color});
 // The tower itself is drawn with the city's other buildings, windows and all; its top is the roof floor.
 add(`${PENTHOUSE_PLOT}-0`,(T.x0+T.x1)/2,(T.z0+T.z1)/2,T.x1-T.x0,T.z1-T.z0,ROOF,T.color,0,'building');
 // The garage against the tower's west face, its door on the avenue.
 const gz=(G.z0+G.z1)/2,a=G.door-G.doorWidth/2,b=G.door+G.doorWidth/2;
 add('penthouse-garage-north',(G.x0+G.x1)/2,G.z0,G.x1-G.x0,.3,G.height,G.color);add('penthouse-garage-south',(G.x0+G.x1)/2,G.z1,G.x1-G.x0,.3,G.height,G.color);
 add('penthouse-garage-front-north',G.x0,(G.z0+a)/2,.3,a-G.z0,G.height,G.color);add('penthouse-garage-front-south',G.x0,(b+G.z1)/2,.3,G.z1-b,G.height,G.color);
 add('penthouse-garage-lintel',G.x0,G.door,.3,G.doorWidth,G.height,G.color,2.9);add('penthouse-garage-roof',(G.x0+G.x1)/2,gz,G.x1-G.x0+.3,G.z1-G.z0+.3,G.height+.25,G.color,G.height);
 // On the roof: glass railings round the edge, the lift's cab, the suite's glass walls and roof, the pool's coping, loungers.
 const R=ROOF,rail=1.3,inset=.15;
 add('penthouse-rail-north',(T.x0+T.x1)/2,T.z0+inset,T.x1-T.x0,.12,R+rail,'#9fc4d4',R);add('penthouse-rail-south',(T.x0+T.x1)/2,T.z1-inset,T.x1-T.x0,.12,R+rail,'#9fc4d4',R);
 add('penthouse-rail-west',T.x0+inset,(T.z0+T.z1)/2,.12,T.z1-T.z0,R+rail,'#9fc4d4',R);add('penthouse-rail-east',T.x1-inset,(T.z0+T.z1)/2,.12,T.z1-T.z0,R+rail,'#9fc4d4',R);
 const c=PENTHOUSE_SPOTS.cab;add('penthouse-lift-cab',c.x-.2,c.z,2,2.6,R+2.8,'#2f3438',R);
 const S=SUITE,sx=(S.x0+S.x1)/2,sz=(S.z0+S.z1)/2,h=R+3;
 add('penthouse-suite-south',sx,S.z0,S.x1-S.x0,.12,h,'#bfe0ea',R);add('penthouse-suite-west',S.x0,sz,.12,S.z1-S.z0,h,'#bfe0ea',R);add('penthouse-suite-east',S.x1,sz,.12,S.z1-S.z0,h,'#bfe0ea',R);
 add('penthouse-suite-front-west',(S.x0+S.gap[0])/2,S.z1,S.gap[0]-S.x0,.12,h,'#bfe0ea',R);add('penthouse-suite-front-east',(S.gap[1]+S.x1)/2,S.z1,S.x1-S.gap[1],.12,h,'#bfe0ea',R);
 add('penthouse-suite-roof',sx,sz,S.x1-S.x0+.4,S.z1-S.z0+.4,R+3.2,'#e8e4dc',R+3);
 add('penthouse-suite-sofa',41.6,-104.4,3.4,1,R+.8,'#d9d2c4',R);add('penthouse-suite-bed',48.4,-102.6,2.4,3,R+.6,'#f1ede6',R);add('penthouse-suite-table',42.2,-101.6,1.4,.8,R+.45,'#4a3b2c',R);
 const P=POOL;add('penthouse-pool',(P.x0+P.x1)/2,(P.z0+P.z1)/2,P.x1-P.x0,P.z1-P.z0,R+1,'#2c86b8',R);
 for(const [i,l] of LOUNGERS.entries())add(`penthouse-lounger-${i}`,l.x,l.z,.8,2.3,R+.42,'#ece6da',R);
 for(const [i,[x,z]] of [[51,-96.6],[51,-79.4],[34,-79.4]].entries())add(`penthouse-planter-${i}`,x,z,.9,.9,R+.8,'#6f655a',R);
 return blocks;
}
export const isPenthouseDrawn=(id:string)=>id.startsWith('penthouse-')&&!id.startsWith('penthouse-garage-');
/** The penthouse part the player stands at, on foot: the lobby lift on the street, or the cab, pool or lounger on the roof. */
export function penthouseSpotAt(p:Point&{y:number}):PenthouseSpot|undefined{
 const onRoof=p.y>ROOF-.5,near=(s:Point)=>Math.hypot(p.x-s.x,p.z-s.z)<1.3,S=PENTHOUSE_SPOTS;
 if(!onRoof)return p.y<.3&&near(S.up)?'up':undefined;
 return near(S.down)?'down':near(S.swim)?'swim':near(S.lounge)?'lounge':undefined;
}
