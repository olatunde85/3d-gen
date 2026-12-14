import assert from 'node:assert/strict';
import {EscapeGame} from '../src/play/runtime';
import {defaultMission,missionObstacles} from '../src/play/mission';
import {defaultCity} from '../src/play/city';
import {defaultCarFit} from '../src/play/driving';
import {runStart,RUN_PRIZE} from '../src/play/park-run';
import {blocked,route} from '../src/play/world';

const game=new EscapeGame({...defaultMission(),location:'urban-block',story:'getaway',extraction:'pickup'},undefined,undefined,100,undefined,undefined,true,{...defaultCity(),size:'vast'});
game.configureCar(defaultCarFit());game.start();game.protection=Infinity;game.enemies.forEach(e=>e.combat.health=0);
const parks=(game.world.greens??[]).filter(g=>g.kind==='park'),solids=missionObstacles(game.world,1),idle={x:0,z:0,sprint:false,interact:false};
assert.ok(parks.length>0,'the vast district has parks');
for(const park of parks){
 const start=runStart(park);assert.ok(!blocked(start,game.player.radius,solids),`${park.id}: the start mark is on open ground`);
 Object.assign(game.player,start,{y:0,grounded:true});game.update(1/60,idle);
 assert.equal(game.parkRunReady,park,`${park.id}: standing on the mark offers the run`);assert.equal(game.interactLabel,'Start park run');
 game.update(1/60,{...idle,interact:true});const run=game.parkRun!;assert.ok(run,`${park.id}: E starts the run`);
 const first=run.points[0],facing=Math.atan2(first.x-game.player.x,first.z-game.player.z);assert.ok(Math.abs(Math.atan2(Math.sin(game.player.yaw-facing),Math.cos(game.player.yaw-facing)))<.05,`${park.id}: the runner turns to the first ring`);
 let from=start;for(const p of run.points){assert.ok(!blocked(p,game.player.radius,solids),`${park.id}: checkpoint on open ground`);assert.ok(route(from,p,solids,game.player.radius,game.world.bounds).length,`${park.id}: a checkpoint can be reached on foot`);from=p;}
 const before=game.cash;for(const p of run.points){Object.assign(game.player,p);game.update(1/60,idle);}
 assert.equal(game.parkRun,undefined,`${park.id}: the last checkpoint ends the run`);assert.ok(game.cash-before>=RUN_PRIZE,`${park.id}: the run pays`);assert.ok(game.runBests[park.id]!==undefined,'a best time is kept');
 Object.assign(game.player,start);game.update(1/60,idle);game.update(1/60,{...idle,interact:true});
 const limit=game.parkRun!.limit;for(let i=0;i<60*(limit+1)&&game.parkRun;i++)game.update(1/60,idle);assert.equal(game.parkRun,undefined,`${park.id}: running out of time ends the run`);
}
console.log(`OK ${parks.length} park runs: open start marks and checkpoints, the runner facing the first, reachable on foot, paid on finish, ended when too slow`);
