/**
 * Street races around the free-roam city. Each race runs laps of one of the district's traffic loops, so the course
 * is the real asphalt the traffic already drives, checked against the solid city. The rival follows the same lane with the
 * ordinary vehicle motor (no path search), slowing for corners, so a race costs about as much as one traffic car.
 * The winner takes the top prize and second place a smaller one; a race can be run again for a better time.
 */
import {driveStep,topSpeed,type CarFit,type CarPose,type CarState,type DriveVehicle,type DrivingSettings} from './driving';
import {sample,buildLoop,streetLines,type TrafficLoop} from './traffic';
import {blocked} from './world';
import {distance,type Point,type Rect} from './world';

/** A street race runs on traffic loop `loop`; a water race (boat) carries its own buoy course. */
export interface CityRace {id:string;name:string;loop:number;course?:TrafficLoop;boat?:boolean;laps:number;prizes:readonly [number,number];start:CarPose;startS:number;checkpoints:Point[]}
export interface RaceRival {car:CarState;settings:DrivingSettings;s:number;skill:number;finished?:number}
export interface RaceRun {race:CityRace;countdown:number;elapsed:number;index:number;rivals:RaceRival[];away:number}
export interface RaceResult {race:CityRace;place:number;time:number;prize:number;best:boolean}
/** The rival's car: one head-to-head opponent per race, in a blue no car in the city's own fleet wears, so it never matches the player's. */
export const RIVAL_CARS:readonly {model:DriveVehicle;color:string;skill:number}[]=[{model:'sports_car',color:'#2d6fc8',skill:2.25}];
/** The rival's paint for a race against a car in `player` colour: its own blue, or orange when the player's car is close to that blue. */
export function rivalColor(player:string|undefined,own=RIVAL_CARS[0].color){
 const rgb=(c:string)=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),near=(a:string,b:string)=>{if(!/^#[0-9a-f]{6}$/i.test(a)||!/^#[0-9a-f]{6}$/i.test(b))return false;const x=rgb(a),y=rgb(b);return Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2])<110;};
 return player&&near(player,own)?'#e2672b':own;
}
/** The rival on the water. */
export const RIVAL_BOAT={model:'motorboat' as const,color:'#2d6f9a',skill:1};
export const RACE_CHECKPOINT=7;
/** A gate counts within this distance of its centre, or once the car is past it heading on, so a wide line through a turn still scores. */
const GATE_REACH=11,GATE_PASS=18,CORNER_CLEAR=22;
export const RACE_SPACING=32;const COUNTDOWN=3;
const SPECS=[{id:'block-sprint',name:'Block Sprint',laps:2,prizes:[300,100]},{id:'avenue-circuit',name:'Avenue Circuit',laps:3,prizes:[500,150]},{id:'district-loop',name:'District Loop',laps:2,prizes:[800,250]}] as const;
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));

/**
 * Up to three races, each round a big rectangle of the district's streets: a few blocks on a side, so the course is long
 * straights and four corners rather than a turn at every block. Courses near the middle come first: a shorter sprint,
 * a medium circuit and the longest loop. Checkpoints sit about every 60 m.
 */
export function planCityRaces(halfWidth:number,halfDepth:number,solids:readonly Rect[]):CityRace[]{
 const {xs,zs}=streetLines(halfWidth,halfDepth),candidates:{course:TrafficLoop;centre:number}[]=[];
 for(let a=0;a<xs.length;a++)for(let b=a+1;b<xs.length;b++)for(let c=0;c<zs.length;c++)for(let d=c+1;d<zs.length;d++){
  const w=xs[b]-xs[a],h=zs[d]-zs[c];if(Math.min(w,h)<100||Math.max(w,h)>260)continue;
  const course=buildLoop(xs[a],xs[b],zs[c],zs[d]);if(course.points.every((p,i)=>i%3||!blocked(p,1.6,solids)))candidates.push({course,centre:Math.hypot((xs[a]+xs[b])/2,(zs[c]+zs[d])/2)});
 }
 const near=candidates.sort((a,b)=>a.centre-b.centre).slice(0,10).sort((a,b)=>a.course.length-b.course.length);
 const chosen=near.length<3?near:[near[0],near[Math.floor(near.length/2)],near[near.length-1]];
 return chosen.map(({course},k)=>{const spec=SPECS[k];
  let startS=0,far=-1;for(let i=0;i<course.points.length;i+=2){const p=course.points[i],gap=Math.min(...course.crossings.map(c=>distance(p,c)));if(gap>far){far=gap;startS=course.at[i];}}
  return {id:spec.id,name:spec.name,loop:-1,course,laps:spec.laps,prizes:spec.prizes,...gates(course,startS,spec.laps,60)};
 });
}
/** Start and checkpoints round a course, about `spacing` apart, the last back on the start line. */
function gates(course:TrafficLoop,startS:number,laps:number,spacing:number){
 const total=course.length*laps,n=Math.max(2,Math.round(course.length/spacing)),step=course.length/n,checkpoints:Point[]=[];
 // A gate never sits in a corner: one that would is moved on to the straight after it, where the camera already faces it.
 const clear=(s:number)=>{for(let k=0;k<step*.45;k+=2){const p=sample(course,s+k);if(course.crossings.every(c=>distance(p,c)>=CORNER_CLEAR))return p;}return sample(course,s);};
 for(let s=step;s<total-step/2;s+=step){const p=clear(startS+s);checkpoints.push({x:p.x,z:p.z});}
 const start=sample(course,startS);checkpoints.push({x:start.x,z:start.z});
 return {start:{x:start.x,z:start.z,yaw:start.yaw},startS,checkpoints};
}

/** The waterway's race: laps of a buoy oval in the basin, long straights joined by two wide turns, starting off the quay. */
export function planWaterRace(water:Rect):CityRace{
 const cz=(water.minZ+water.maxZ)/2,r=Math.min(17,(water.maxZ-water.minZ)/2-12),half=Math.min(70,(water.maxX-water.minX)/2-r-14),points:Point[]=[],limit:number[]=[];
 // Out along the quay side heading east, round the far turn, back along the open side, round the near turn.
 for(let x=-half;x<half;x+=1){points.push({x,z:cz-r});limit.push(40);}
 for(let a=0;a<Math.PI;a+=1/r){points.push({x:half+Math.sin(a)*r,z:cz-Math.cos(a)*r});limit.push(15);}
 for(let x=half;x>-half;x-=1){points.push({x,z:cz+r});limit.push(40);}
 for(let a=0;a<Math.PI;a+=1/r){points.push({x:-half-Math.sin(a)*r,z:cz+Math.cos(a)*r});limit.push(15);}
 const at=[0];for(let i=1;i<points.length;i++)at.push(at[i-1]+distance(points[i-1],points[i]));
 const course:TrafficLoop={points,at,length:at[at.length-1]+distance(points[points.length-1],points[0]),limit,crossings:[]},laps=3;
 // Four buoys a lap: the end of each straight and the far side of each turn.
 return {id:'harbour-dash',name:'Harbour Dash',loop:-1,course,boat:true,laps,prizes:[600,200],...gates(course,half*.6,laps,course.length/4)};
}

/** Rivals line up ahead of the player with a clear car length between, staggered across both lanes of the street, so the player starts from the back of the grid and can see the field. */
export function gridRivals(race:CityRace,loop:TrafficLoop,fits:readonly CarFit[]):RaceRival[]{
 return fits.map((fit,i)=>{const look=race.boat?RIVAL_BOAT:RIVAL_CARS[i%RIVAL_CARS.length],s=race.startS+12+i*8,p=sample(loop,s),across=i%2?0:4.4;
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
 const next=run.race.checkpoints[run.index+1]??run.race.checkpoints[0],dx=next.x-target.x,dz=next.z-target.z,past=((player.x-target.x)*dx+(player.z-target.z)*dz)/(Math.hypot(dx,dz)||1);
 if(distance(player,target)<=GATE_REACH||distance(player,target)<=GATE_PASS&&past>0){run.index++;run.away=0;if(run.index===run.race.checkpoints.length){const place=1+run.rivals.filter(r=>r.finished!==undefined).length,prize=run.race.prizes[place-1]??0;return {race:run.race,place,time:run.elapsed,prize,best:best===undefined||run.elapsed<best};}}
 // Wandering far off the course, or still out there long after every rival is home, ends the race.
 run.away=distance(player,target)>90?run.away+dt:0;
 const lastHome=Math.max(...run.rivals.map(r=>r.finished??Infinity));
 return run.away>8||run.elapsed>lastHome+45?'abandoned':undefined;
}
