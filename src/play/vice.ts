/**
 * The vice district: with its city setting on, one plot across the avenue south of the start holds two walk-in
 * buildings, the Ara Casino and the Velvet Club. The casino has a dice table and a prize wheel; the club has a stage
 * with two dancers (in bikinis) and a bar. This module lays out their walls and fittings and plays the games;
 * vice-view.ts draws them.
 */
import type {Block,Point} from './world';

export const VICE_PLOT='city-block-e0-s1';
/** The rooms, inside the plot (x 24..57, z 73..109); both doors face the avenue on the west. */
export const CASINO={x0:27,x1:53,z0:75,z1:89,door:82,color:'#3a2430'} as const;
export const CLUB={x0:27,x1:53,z0:93,z1:107,door:100,color:'#2a2440'} as const;
const WALL=.35,HEIGHT=4.2;
export const DOOR=3;
/** Where the player stands to play or tip, and where the staff and dancers stand. */
export const VICE_SPOTS={
 dice:{x:38,z:79.7},wheel:{x:50.1,z:82},tip:{x:46.2,z:100},
 dealer:{x:38,z:76.5,yaw:0},attendant:{x:51.8,z:84.6,yaw:-Math.PI/2},bartender:{x:36,z:94,yaw:0},bouncer:{x:25.6,z:97.6,yaw:-Math.PI/2},
 dancers:[{x:50.4,z:98,yaw:-Math.PI/2},{x:50.4,z:102,yaw:-Math.PI/2}],
 wheelCentre:{x:52.8,y:2.3,z:82,r:1.3},diceTable:{x:38,z:78},stage:{x:50.25,z:100,w:5.5,d:8,h:.6},
} as const;
export const DICE_BET=20,WHEEL_BET=20,TIP=10;
export type ViceSpot='dice'|'wheel'|'tip';

/** The walls, roofs and solid fittings of both buildings. */
export function viceBlocks():Block[]{
 const blocks:Block[]=[];
 const add=(id:string,x:number,z:number,w:number,d:number,h:number,color:string,baseY=0)=>blocks.push({id:`vice-${id}`,x,z,w,d,h,baseY,kind:'wall',color});
 for(const [name,room] of [['casino',CASINO],['club',CLUB]] as const){
  const {x0,x1,z0,z1,door,color}=room,cx=(x0+x1)/2,cz=(z0+z1)/2,w=x1-x0,d=z1-z0;
  add(`${name}-back`,x1,cz,WALL,d,HEIGHT,color);add(`${name}-north`,cx,z0,w,WALL,HEIGHT,color);add(`${name}-south`,cx,z1,w,WALL,HEIGHT,color);
  const a=door-DOOR/2,b=door+DOOR/2;add(`${name}-front-north`,x0,(z0+a)/2,WALL,a-z0,HEIGHT,color);add(`${name}-front-south`,x0,(b+z1)/2,WALL,z1-b,HEIGHT,color);
  add(`${name}-lintel`,x0,door,WALL,DOOR,HEIGHT,color,2.6);add(`${name}-roof`,cx,cz,w+WALL,d+WALL,HEIGHT+.3,color,HEIGHT);
 }
 const s=VICE_SPOTS;
 add('casino-dice-table',s.diceTable.x,s.diceTable.z,2.6,1.4,.9,'#1f5a3a');
 for(let i=0;i<5;i++)add(`casino-slot-${i}`,31+i*3.6,CASINO.z1-.65,.9,.7,1.6,'#4a3b52');
 add('casino-card-table',44,77.6,2.2,1.4,.85,'#1f5a3a');
 add('club-stage',s.stage.x,s.stage.z,s.stage.w,s.stage.d,s.stage.h,'#1c1a24');
 add('club-bar',36,95,7,.8,1.1,'#3d2a22');
 for(const [x,z] of [[35,101.5],[40,104],[41,98.5]] as const)add('club-table',x,z,.9,.9,.75,'#2b2b30');
 return blocks;
}

/** Two dice: 7 or 11 pays three times the bet, doubles twice; anything else loses (an even game over time). */
export function rollDice(rand:()=>number){const a=1+Math.floor(rand()*6),b=1+Math.floor(rand()*6),total=a+b;return {dice:[a,b] as [number,number],multiplier:total===7||total===11?3:a===b?2:0};}
/** The prize wheel's twelve segments, clockwise from the top. */
export const WHEEL=[0,2,0,0,3,0,2,0,0,5,0,0] as const;
export function spinWheel(rand:()=>number){const segment=Math.floor(rand()*WHEEL.length);return {segment,multiplier:WHEEL[segment]};}
/** The game the player stands at, on foot, if any. */
export function viceSpotAt(p:Point):ViceSpot|undefined{for(const kind of ['dice','wheel','tip'] as const){const s=VICE_SPOTS[kind];if(Math.hypot(p.x-s.x,p.z-s.z)<1.3)return kind;}return undefined;}
