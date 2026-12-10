/**
 * Street races around the free-roam city. Each race runs laps of one of the district's traffic loops, so the course
 * is the real asphalt the traffic already drives, checked against the solid city. Rivals follow the same lane with the
 * ordinary vehicle motor (no path search), slowing for corners, so a race costs about as much as two traffic cars.
 * Prize money goes by finishing place; a race can be run again for a better time.
 */
import {driveStep,topSpeed,type CarFit,type CarPose,type CarState,type DriveVehicle,type DrivingSettings} from './driving';
import {sample,type TrafficLoop} from './traffic';
import {distance,type Point,type Rect} from './world';

export interface CityRace {id:string;name:string;loop:number;laps:number;prizes:readonly [number,number,number];start:CarPose;startS:number;checkpoints:Point[]}
export interface RaceRival {car:CarState;settings:DrivingSettings;s:number;skill:number;finished?:number}
export interface RaceRun {race:CityRace;countdown:number;elapsed:number;index:number;rivals:RaceRival[];away:number}
export interface RaceResult {race:CityRace;place:number;time:number;prize:number;best:boolean}
/** The rivals' cars, in grid order. */
export const RIVAL_CARS:readonly {model:DriveVehicle;color:string;skill:number}[]=[{model:'sports_car',color:'#a83d38',skill:2.3},{model:'muscle',color:'#2f5d8a',skill:2.15}];
export const RACE_CHECKPOINT=7;
export const RACE_SPACING=32;const SPACING=RACE_SPACING,COUNTDOWN=3;
const SPECS=[{id:'block-sprint',name:'Block Sprint',laps:2,prizes:[300,120,40]},{id:'avenue-circuit',name:'Avenue Circuit',laps:3,prizes:[500,200,70]},{id:'district-loop',name:'District Loop',laps:2,prizes:[800,320,110]}] as const;
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));

/** Up to three races, each on its own loop near the middle of the district: a short sprint, a longer circuit and the widest loop. */
export function planCityRaces(loops:readonly TrafficLoop[]):CityRace[]{
 if(!loops.length)return [];
 // The three loops nearest the middle of the district, shortest course first.
 const chosen=loops.slice(0,3).map((_,i)=>i).sort((a,b)=>loops[a].length-loops[b].length);
 return chosen.map((index,k)=>{
  const loop=loops[index],spec=SPECS[k];
  // Start in the middle of the longest straight: the point furthest from every corner.
  let startS=0,far=-1;for(let i=0;i<loop.points.length;i+=2){const p=loop.points[i],gap=Math.min(...loop.crossings.map(c=>distance(p,c)));if(gap>far){far=gap;startS=loop.at[i];}}
  const total=loop.length*spec.laps,checkpoints:Point[]=[];for(let s=SPACING;s<total-SPACING/2;s+=SPACING){const p=sample(loop,startS+s);checkpoints.push({x:p.x,z:p.z});}
  const start=sample(loop,startS);checkpoints.push({x:start.x,z:start.z});
  return {id:spec.id,name:spec.name,loop:index,laps:spec.laps,prizes:spec.prizes,start:{x:start.x,z:start.z,yaw:start.yaw},startS,checkpoints};
 });
}

/** Rivals line up ahead of the player, staggered across both lanes of the street, so the player starts from the back of the grid and can see the field. */
export function gridRivals(race:CityRace,loop:TrafficLoop,fits:readonly CarFit[]):RaceRival[]{
 return fits.map((fit,i)=>{const look=RIVAL_CARS[i%RIVAL_CARS.length],s=race.startS+7+i*7,p=sample(loop,s),across=i%2?0:4.4;
  return {car:{x:p.x+Math.cos(p.yaw)*across,z:p.z-Math.sin(p.yaw)*across,yaw:p.yaw,speed:0,steer:0,distance:0,phase:'driving',time:0,blocked:0,fit},settings:{model:look.model,color:look.color,pace:'fast'},s,skill:look.skill};});
}

/** One rival's step: steer at a point ahead on the lane, at a pace the coming corner allows. */
export function rivalStep(r:RaceRival,loop:TrafficLoop,dt:number,rects:readonly Rect[],bounds:Rect,people:readonly(Point&{radius:number})[]){
 let best=r.s,gap=Infinity;for(let k=0;k<=24;k++){const q=sample(loop,r.s+k*.5),d=Math.hypot(q.x-r.car.x,q.z-r.car.z);if(d<gap){gap=d;best=r.s+k*.5;}}r.s=best;
 const v=Math.abs(r.car.speed),aim=sample(loop,r.s+5+v*.4),top=topSpeed(r.settings);
 let corner=Infinity;for(const ahead of [8,16,26,38])corner=Math.min(corner,sample(loop,r.s+ahead+v*.6).limit);
 const want=Math.min(top*.97,corner*r.skill),error=wrap(Math.atan2(aim.x-r.car.x,aim.z-r.car.z)-r.car.yaw);
 driveStep(r.car,dt,want/top,Math.max(-1,Math.min(1,-error*2.6)),v>want+3,r.settings,rects,bounds,people);
}

export const startRun=(race:CityRace,rivals:RaceRival[]):RaceRun=>({race,countdown:COUNTDOWN,elapsed:0,index:0,rivals,away:0});

/** How far each racer has come, for the finishing order: the player by checkpoints, rivals by distance along the lane. */
export function raceStep(run:RaceRun,loop:TrafficLoop,dt:number,player:CarPose|undefined,rects:readonly Rect[],bounds:Rect,people:readonly(Point&{radius:number})[],best?:number):RaceResult|'abandoned'|undefined{
 if(run.countdown>0){run.countdown=Math.max(0,run.countdown-dt);return;}
 run.elapsed+=dt;const total=loop.length*run.race.laps;
 for(const r of run.rivals){if(r.finished!==undefined){r.car.speed=Math.max(0,r.car.speed-dt*8);continue;}rivalStep(r,loop,dt,rects,bounds,people);if(r.s-run.race.startS>=total)r.finished=run.elapsed;}
 if(!player){run.away+=dt;return run.away>4?'abandoned':undefined;}
 const target=run.race.checkpoints[run.index];
 if(distance(player,target)<=RACE_CHECKPOINT){run.index++;run.away=0;if(run.index===run.race.checkpoints.length){const place=1+run.rivals.filter(r=>r.finished!==undefined).length,prize=run.race.prizes[place-1]??0;return {race:run.race,place,time:run.elapsed,prize,best:best===undefined||run.elapsed<best};}}
 // Wandering far off the course, or still out there long after every rival is home, ends the race.
 run.away=distance(player,target)>90?run.away+dt:0;
 const lastHome=Math.max(...run.rivals.map(r=>r.finished??Infinity));
 return run.away>8||run.elapsed>lastHome+45?'abandoned':undefined;
}
