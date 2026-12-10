/** City street races: courses on the measured traffic loops, rivals that finish without stalling, prizes by place. */
import assert from 'node:assert/strict';
import {EscapeGame} from '../src/play/runtime';
import {defaultMission,missionObstacles} from '../src/play/mission';
import {defaultCity} from '../src/play/city';
import {defaultCarFit,type CarFit} from '../src/play/driving';
import {planCityRaces,gridRivals,raceStep,startRun,RACE_CHECKPOINT} from '../src/play/city-races';
import {blocked,distance} from '../src/play/world';

const fit:CarFit=defaultCarFit(),idle={x:0,z:0,sprint:false,interact:false};
for(const size of ['district','vast']as const){
 const g=new EscapeGame({...defaultMission(),location:'urban-block',story:'getaway',extraction:'pickup'},undefined,undefined,100,undefined,undefined,true,{...defaultCity(),size});
 const solids=missionObstacles(g.world,1),races=planCityRaces(g.world.bounds.maxX,g.world.bounds.maxZ,solids);
 assert.ok(races.length>=2,`${size} offers races`);assert.equal(new Set(races.map(r=>r.course!.length.toFixed(0))).size,races.length,'each race has its own course');for(const r of races){const corners=r.course!.limit.filter((l,i)=>l<11&&r.course!.limit[(i+1)%r.course!.limit.length]>=11).length;assert.ok(corners<=4,`${r.name} has four corners, not a turn every block (${corners})`);assert.ok(r.course!.length*r.laps/r.checkpoints.length>=55,`${r.name} checkpoints are well spaced (${r.checkpoints.length})`);}
 for(const race of races){
  assert.ok(race.checkpoints.every(p=>!blocked(p,1.6,solids)),`${race.name} checkpoints are on open road`);
  assert.ok(distance(race.checkpoints.at(-1)!,race.start)<.01,`${race.name} finishes at its start line`);
  // The rival alone laps the course without stalling, at a racing pace.
  const loop=race.course!,run=startRun(race,gridRivals(race,loop,[fit]));let stuck=0;
  for(let i=0;i<60*400&&run.rivals.some(r=>r.finished===undefined);i++){raceStep(run,loop,1/60,undefined,solids,g.world.bounds,[]);run.away=0;if(run.countdown===0&&run.rivals.some(r=>r.finished===undefined&&Math.abs(r.car.speed)<.5))stuck+=1/60;else stuck=0;assert.ok(stuck<3,`${size} ${race.name}: a rival stalled at ${run.elapsed.toFixed(1)}s`);}
  assert.ok(run.rivals.every(r=>r.finished!==undefined),`${size} ${race.name}: the rival finishes`);
  const pace=loop.length*race.laps/run.rivals[0].finished!;assert.ok(pace>9&&pace<40,`${size} ${race.name}: rival pace ${pace.toFixed(1)} m/s is race-like`);
  console.log(`OK ${size} ${race.name}: ${race.laps} × ${loop.length.toFixed(0)} m, rival home in ${run.rivals.map(r=>r.finished!.toFixed(1)).join(' / ')}s`);
 }
 // The player: a stopped car at the start line starts the race, rivals hold for the countdown, checkpoints count, and the prize matches the place.
 g.configureCar(fit);g.configureTraffic([]);g.configureRivals([fit]);g.start();g.protection=9999;
 const race=g.cityRaces[0];Object.assign(g.car!,race.start,{phase:'driving',speed:0});g.player.x=race.start.x;g.player.z=race.start.z;
 assert.equal(g.cityRaceReady?.id,race.id,'a stopped car at the start line is offered the race');g.update(1/60,{...idle,interact:true,brake:true});assert.ok(g.raceRun,'the race starts');
 const grid=g.raceRun!.rivals.map(r=>({x:r.car.x,z:r.car.z}));for(let i=0;i<60;i++)g.update(1/60,{...idle,brake:true});const held=g.raceRun!.rivals.every((r,k)=>distance(r.car,grid[k])<.01);assert.ok(held,'rivals hold for the countdown');for(let i=0;i<150;i++)g.update(1/60,{...idle,brake:true});
 const run=g.raceRun!;for(const [k,p]of race.checkpoints.entries()){if(!g.raceRun)break;Object.assign(g.car!,p,{speed:0});g.update(1/60,idle);if(k<race.checkpoints.length-1)assert.equal(run.index,k+1,'each checkpoint counts');}
 assert.ok(!g.raceRun&&g.raceResult,'crossing the last checkpoint finishes the race');assert.equal(g.raceResult!.place,1,'beating the rival home is first place');assert.equal(g.cash,race.prizes[0],'first place pays the top prize');assert.ok(g.raceBests[race.id]>0,'a best time is kept');
 assert.equal(g.cityRaces.filter(r=>!r.boat).length,races.length,'every street race is offered');Object.assign(g.car!,race.start,{speed:0});assert.equal(g.cityRaceReady?.id,race.id,'the race can be run again');
 console.log(`OK ${size}: start, countdown, checkpoints, prize $${g.cash} and rerun`);
}
console.log('City race contracts passed.');
void RACE_CHECKPOINT;
