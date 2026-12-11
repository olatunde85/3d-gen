import assert from 'node:assert/strict';
import {EscapeGame} from '../src/play/runtime';
import {defaultMission,missionObstacles} from '../src/play/mission';
import {defaultCity,parseCity} from '../src/play/city';
import {defaultCarFit} from '../src/play/driving';
import {GARAGE,LIFT_SECONDS,PENTHOUSE_SPOTS,ROOF} from '../src/play/penthouse';
import {blocked,route} from '../src/play/world';

assert.equal(defaultCity().penthouse,true,'the penthouse stands unless a game turns it off');
assert.equal(parseCity({size:'vast'}).penthouse,true);assert.equal(parseCity({penthouse:false}).penthouse,false);assert.throws(()=>parseCity({penthouse:'yes'}));
const hub=(size:'local'|'district'|'vast',penthouse:boolean)=>{const g=new EscapeGame({...defaultMission(),location:'urban-block',story:'getaway',extraction:'pickup'},undefined,undefined,100,undefined,undefined,true,{...defaultCity(),size,penthouse});g.configureCar(defaultCarFit());g.configureHubFleet([{model:'sports_car',color:'#15171c',livery:'garage',fit:{...defaultCarFit(),model:'sports_car'}}]);g.start();g.protection=Infinity;g.enemies.forEach(e=>e.combat.health=0);return g;};
const idle={x:0,z:0,sprint:false,interact:false},press={...idle,interact:true};
const run=(g:EscapeGame,seconds:number)=>{for(let i=0;i<seconds*60;i++)g.update(1/60,idle);};
const tap=(g:EscapeGame)=>{g.update(1/60,press);g.update(1/60,idle);};
for(const [size,on] of [['vast',false],['local',true]] as const){const g=hub(size,on);assert.ok(!g.landmarks.penthouse&&!g.world.blocks.some(b=>b.id.startsWith('penthouse-')),`${size}${on?'':' off'}: no penthouse`);assert.ok(!g.hubFleet.some(s=>s.livery==='garage'),`${size}${on?'':' off'}: no garage car`);}
for(const size of ['district','vast'] as const){
 const g=hub(size,true),solids=missionObstacles(g.world,1),r=g.player.radius,S=PENTHOUSE_SPOTS;
 assert.ok(g.landmarks.penthouse&&g.world.blocks.some(b=>b.id==='penthouse-pool'),`${size}: the tower, pool and garage stand`);
 assert.ok(!blocked(S.up,r,solids)&&route(g.world.start,S.up,solids,r,g.world.bounds).length,`${size}: the lift lobby can be walked to`);
 const car=g.hubFleet.find(s=>s.livery==='garage')?.car;assert.ok(car,`${size}: a car waits in the garage`);
 assert.ok(car.x>GARAGE.x0&&car.x<GARAGE.x1&&car.z>GARAGE.z0&&car.z<GARAGE.z1,`${size}: inside the garage`);
 assert.ok(g.places.some(p=>p.name==='Ara Heights'),`${size}: taxi fares and deliveries can go there`);
 // Police heat keeps the lift shut.
 Object.assign(g.player,S.up,{y:0,grounded:true});g.hubHeat=2;g.update(1/60,idle);assert.equal(g.penthouseSpot,'up');tap(g);assert.ok(!g.penthouseLift,`${size}: no lift with the police on you`);
 g.hubHeat=0;tap(g);assert.ok(g.penthouseLift,`${size}: the lift starts`);run(g,LIFT_SECONDS+.2);
 assert.ok(!g.penthouseLift&&Math.abs(g.player.y-ROOF)<.05&&Math.hypot(g.player.x-S.down.x,g.player.z-S.down.z)<.6,`${size}: the lift reaches the roof (${g.player.x.toFixed(1)},${g.player.y.toFixed(1)},${g.player.z.toFixed(1)})`);
 run(g,.5);assert.ok(Math.abs(g.player.y-ROOF)<.05,`${size}: standing on the roof`);
 // Both relax spots are reachable on the roof and restore health.
 for(const kind of ['swim','lounge'] as const){
  Object.assign(g.player,S[kind],{y:ROOF,grounded:true,vy:0});g.playerCombat.health=30;g.update(1/60,idle);assert.equal(g.penthouseSpot,kind,`${size}: at the ${kind} spot`);
  tap(g);assert.equal(g.relax?.kind,kind);run(g,4);assert.ok(g.playerCombat.health>60,`${size}: ${kind} restores health (${g.playerCombat.health})`);
  if(kind==='lounge')tap(g);else run(g,40);assert.ok(!g.relax,`${size}: ${kind} ends`);
  run(g,.5);assert.ok(Math.abs(g.player.y-ROOF)<.05,`${size}: back on the deck after ${kind}`);
 }
 Object.assign(g.player,S.down,{y:ROOF,grounded:true});g.update(1/60,idle);tap(g);run(g,LIFT_SECONDS+.2);
 assert.ok(g.player.y<.05&&Math.hypot(g.player.x-S.up.x,g.player.z-S.up.z)<.6,`${size}: the lift brings the player back down`);
}
console.log('OK penthouse: District and Vast, lift up and down (not with police heat), pool and lounger restore health, a car in the garage');
