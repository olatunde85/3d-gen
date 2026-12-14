/** Walking routes: the planner goes round furniture, route actions follow it, and earlier actions stay put. */
import assert from 'node:assert/strict';
import {beat,durationOf,newProject,parseProject,timelineAt,type StudioProject} from '../src/studio/project';
import {parseStudioInput} from '../src/studio/assist';
import {planRoute,straightClear} from '../src/studio/route-planner';
import {locationMap} from '../src/studio/spatial-maps';
import {VehicleStage} from '../src/studio/vehicle-stage';
import {walkTo,routeLines} from '../src/studio/walk-to';
import type {LocationMap} from '../src/studio/spatial-types';
import {unblockCast} from '../src/studio/unblock';
import {stagingReport} from '../src/studio/spatial-report';

const room=locationMap('living-room');
const blocks=(o:{bottom:number;top:number})=>o.bottom<1.6&&o.top>.13;
/** The nearest any blocking furniture comes to a point. */
const gap=(map:LocationMap,x:number,z:number)=>Math.min(...map.obstacles.filter(blocks).map(o=>Math.hypot(Math.max(o.bounds[0]-x,0,x-o.bounds[2]),Math.max(o.bounds[1]-z,0,z-o.bounds[3]))));
const where=(p:StudioProject,t:number)=>new VehicleStage(p,t,new Map()).actor(p.actors[0]);
const table=room.obstacles.find(o=>blocks(o)&&o.top<.6&&o.bounds[0]<0&&o.bounds[2]>1)!;
assert.ok(table,'the living room has its coffee table');

// The planner: across the coffee table means round it.
const tz=(table.bounds[1]+table.bounds[3])/2,from={x:table.bounds[0]-.8,z:tz},to={x:table.bounds[2]+.8,z:tz};
assert.equal(straightClear(room,from,to),false);
const plan=planRoute(room,from,to)!;
assert.ok(plan&&!plan.moved);
assert.ok(plan.length>Math.hypot(to.x-from.x,to.z-from.z)+.2,'the route bends round the table');
for(let i=1;i<plan.points.length;i++)for(let k=0;k<=10;k++){const a=plan.points[i-1],b=plan.points[i],x=a.x+(b.x-a.x)*k/10,z=a.z+(b.z-a.z)*k/10;assert.ok(gap(room,x,z)>.2,`route clear at ${x.toFixed(2)},${z.toFixed(2)}`);}
// A goal inside furniture: the nearest place to stand, or exactly there when asked (walking up to a chair).
const inside={x:(table.bounds[0]+table.bounds[2])/2,z:tz};
assert.equal(planRoute(room,from,inside)!.moved,true);
assert.deepEqual(planRoute(room,from,inside,{exactGoal:true})!.points.at(-1),{x:Math.round(inside.x*1000)/1000,z:Math.round(inside.z*1000)/1000});
// An open floor: straight.
assert.equal(planRoute(locationMap('cyclorama'),{x:-1,z:0},{x:1,z:0})!.points.length,2);

// Walk to: a walk after the selected action, round the table, with the earlier actions where they were.
const p=newProject('living-room');p.actors[0]={...p.actors[0],x:from.x,z:from.z,yaw:0,beats:[beat('idle',1)]};
const before=where(p,.5);
const done=walkTo(p,p.actors[0].id,0,to);
assert.ok(done.ok,done.message);assert.equal(done.index,1);
const walk=p.actors[0].beats[1];assert.equal(walk.clip,'walk');assert.ok(walk.path&&walk.exact&&walk.move);
const after=where(p,.5);assert.ok(Math.hypot(after.x-before.x,after.z-before.z)<1e-6,'earlier actions stay put');
const end=where(p,durationOf(p));assert.ok(Math.hypot(end.x-to.x,end.z-to.z)<.05,`ends at the spot (${end.x.toFixed(2)},${end.z.toFixed(2)})`);
for(let t=0;t<=durationOf(p);t+=.05){const q=where(p,t);assert.ok(gap(room,q.x,q.z)>.2,`clear at ${t.toFixed(2)}s`);}
// The facing follows the route: it turns during the walk.
const turns=new Set<number>();for(let t=1;t<1+walk.duration;t+=.1)turns.add(Math.round(timelineAt(p,t,p.actors[0]).turn/5));
assert.ok(turns.size>3,'the walk turns as it goes');
// It survives a save and a load, and draws.
assert.deepEqual(parseProject(JSON.stringify(p)).actors[0].beats[1].path,walk.path);
assert.equal(routeLines(p,p.actors[0].id,1).length,1);

// A seated character stands up first and steps out in front of the seat.
const seat=room.seats[0],s=newProject('living-room');s.actors[0]={...s.actors[0],x:seat.x,z:seat.z,yaw:seat.yaw,beats:[beat('sit_idle',2)]};
const up=walkTo(s,s.actors[0].id,0,{x:seat.x+2.5,z:seat.z+3});
assert.ok(up.ok,up.message);assert.deepEqual(s.actors[0].beats.map(b=>b.clip),['sit_idle','stand_up','walk']);
const first=s.actors[0].beats[2].path![0],a=seat.yaw*Math.PI/180;
assert.ok(first[0]*Math.sin(a)+first[1]*Math.cos(a)>.2,'the first step goes out in front of the seat');

// Film files: "to" goes round furniture and ends exactly at the point.
const film=structuredClone(newProject('living-room')) as unknown as Record<string,unknown>&{actors:Record<string,unknown>[]};
const actor=film.actors[0];delete actor.x;delete actor.z;delete actor.yaw;actor.start=from;actor.beats=[{clip:'walk',to},{clip:'idle',duration:1,move:false}];
const parsed=parseStudioInput(JSON.stringify(film));
assert.ok(parsed.actors[0].beats[0].path,'a "to" across the table becomes a route');
const last=where(parsed,durationOf(parsed));assert.ok(Math.hypot(last.x-to.x,last.z-to.z)<.02);
const open=structuredClone(film);open.actors[0].beats=[{clip:'walk',to:{x:from.x,z:from.z+1.5}},{clip:'idle',duration:1,move:false}];
assert.equal(parseStudioInput(JSON.stringify(open)).actors[0].beats[0].path,undefined,'a clear "to" stays a straight walk');
assert.throws(()=>parseProject(JSON.stringify({...p,actors:[{...p.actors[0],beats:[{...beat('wave',2),path:[[1,1]]}]}]})),/on foot/);

// An assistant's film that puts characters in a banister and on a staircase: each moves the shortest way out.
const hall=newProject('mansion'),mansion=locationMap('mansion');
const flight=mansion.obstacles.find(o=>o.bottom===0&&o.top>1&&o.top<1.6&&o.bounds[0]>-13&&o.bounds[2]<-11&&o.bounds[1]<-23&&o.bounds[3]>-21)!;
assert.ok(flight,'the mansion map has the grand stair\'s first flight');
const piano=mansion.obstacles.find(o=>o.bounds[0]<-13.3&&o.bounds[2]>-13.3&&o.bounds[1]<-18.6&&o.bounds[3]>-18.6&&o.top<1.2);
assert.ok(piano,'the mansion map has the piano');
assert.ok(!mansion.obstacles.some(o=>o.bottom<1.6&&o.top>.13&&(o.bounds[2]-o.bounds[0])*(o.bounds[3]-o.bounds[1])>60),'no room-sized blocks at body height');
hall.actors=[{...hall.actors[0],id:'stairs',x:(flight.bounds[0]+flight.bounds[2])/2,z:(flight.bounds[1]+flight.bounds[3])/2,yaw:90,beats:[beat('idle',3)]},{...hall.actors[0],id:'free',x:-10,z:-19,yaw:0,beats:[beat('idle',3)]}];
const moved=unblockCast(hall);
assert.deepEqual(moved.map(m=>m.id),['stairs']);
const out=hall.actors[0];assert.ok(gap(mansion,out.x,out.z)>.2,'moved off the stairs');
assert.deepEqual([hall.actors[1].x,hall.actors[1].z],[-10,-19],'a character standing clear stays put');
// Film files: a driver's "to" drives there along the bank's roads; a run with "to" after getting out starts at the door.
const bank=structuredClone(newProject('bank')) as unknown as Record<string,unknown>&{actors:Record<string,unknown>[]};
const driver=bank.actors[0];delete driver.x;delete driver.z;driver.yaw=90;driver.start={x:-12,z:14.5};
driver.beats=[{clip:'board_suv',duration:2.5,move:false},{clip:'drive_suv',to:{x:0,z:-20},move:true},{clip:'alight_suv',duration:2.5,move:false},{clip:'run',to:{x:6,z:-26},move:true,expression:'happy'},{clip:'idle',duration:1,move:false}];
const drove=parseStudioInput(JSON.stringify(bank)),track=drove.actors[0];
const drives=track.beats.filter(b=>b.clip==='drive_suv');
assert.ok(drives.length>=1&&drives.every(b=>b.path&&b.exact&&b.move&&b.duration<=12),'the drive becomes route actions');
const stage=(t:number)=>new VehicleStage(drove,t,new Map()),startAt=(i:number)=>track.beats.slice(0,i).reduce((sum,b)=>sum+b.duration,0);
const alight=track.beats.findIndex(b=>b.clip==='alight_suv'),parked=stage(startAt(alight)).actor(track).vehicle!;
assert.ok(Math.hypot(parked.x,parked.z+20)<1.5,`the SUV stops at the spot (${parked.x.toFixed(2)},${parked.z.toFixed(2)})`);
const run=track.beats[alight+1];assert.equal(run.clip,'run');assert.equal(run.expression,'happy');
const finish=stage(durationOf(drove)).actor(track);assert.ok(Math.hypot(finish.x-6,finish.z+26)<.05,`the run ends at its point (${finish.x.toFixed(2)},${finish.z.toFixed(2)})`);
// The parked SUV keeps its pose while the character runs off another way.
const later=[...stage(durationOf(drove)).vehicles.values()][0];assert.ok(Math.abs(later.yaw-parked.yaw)<.5&&Math.hypot(later.x-parked.x,later.z-parked.z)<1e-3,'the parked SUV stays put');
// The whole body stays clear, through the 2.9 m gate on the service lane included.
assert.deepEqual(stagingReport(drove).issues.filter(i=>i.entity.startsWith('vehicle')).map(i=>i.message),[]);
// Boarding still begins at the start point.
const board=new VehicleStage(drove,0,new Map()).actor(track);assert.ok(board.vehicle,'boards at the start');
// Out of the car, a walk away, back to it and off again: the car waits where it was left, facing the same way.
const errand=structuredClone(bank);errand.shots=[1,2,3,4].map(n=>({id:`s${n}`,duration:12,shot:'wide',target:'all'}));
errand.actors[0].beats=[{clip:'board_suv',duration:2.5,move:false},{clip:'drive_suv',to:{x:15,z:16},move:true},{clip:'alight_suv',duration:2.5,move:false},
 {clip:'walk',to:{x:12,z:22},move:true},{clip:'walk',to:{x:13,z:19},move:true},{clip:'board_suv',duration:2.5,move:false},{clip:'drive_suv',to:{x:0,z:-20},move:true},{clip:'idle',duration:1,move:false}];
const trip=parseStudioInput(JSON.stringify(errand)),walker=trip.actors[0],ends=(i:number)=>new VehicleStage(trip,walker.beats.slice(0,i+1).reduce((t,b)=>t+b.duration,0)-1e-4,new Map()).actor(walker);
const gotOut=walker.beats.findIndex(b=>b.clip==='alight_suv'),back=walker.beats.findIndex((b,i)=>i>gotOut&&b.clip==='board_suv');
const left=ends(gotOut).vehicle!,again=ends(back).vehicle!;
assert.ok(Math.hypot(left.x-again.x,left.z-again.z)<1e-3&&Math.abs(left.yaw-again.yaw)<.1,'the SUV waits where it was left, facing the same way');
const away=ends(gotOut+1);assert.ok(Math.hypot(away.x-12,away.z-22)<.05,`the walk away ends at its point (${away.x.toFixed(2)},${away.z.toFixed(2)})`);
const home=ends(walker.beats.length-1);assert.ok(Math.hypot(home.vehicle?.x??home.x,(home.vehicle?.z??home.z)+20)<1.5,'and drives off to the next spot');
assert.throws(()=>parseStudioInput(JSON.stringify({...bank,actors:[{...driver,beats:[{clip:'board_suv',duration:2.5,move:false},{clip:'idle',to:{x:0,z:0},move:false}]}]})),/on-foot clip that travels/);
assert.throws(()=>parseStudioInput(JSON.stringify({...bank,actors:[{...driver,beats:[{clip:'board_boat',duration:2.5,move:false},{clip:'drive_boat',to:{x:0,z:0},move:true}]}]})),/land vehicle/);
console.log('Routes check passed.');
