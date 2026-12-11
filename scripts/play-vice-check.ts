import assert from 'node:assert/strict';
import {EscapeGame} from '../src/play/runtime';
import {defaultMission,missionObstacles} from '../src/play/mission';
import {defaultCity,parseCity} from '../src/play/city';
import {defaultCarFit} from '../src/play/driving';
import {VICE_SPOTS,rollDice,spinWheel,WHEEL} from '../src/play/vice';
import {blocked,route} from '../src/play/world';

assert.equal(defaultCity().vice,false,'the vice district is off unless a game turns it on');
assert.equal(parseCity({size:'vast'}).vice,false,'older setups without the setting stay without it');
assert.equal(parseCity({vice:true}).vice,true);assert.throws(()=>parseCity({vice:'yes'}));
const hub=(size:'local'|'district'|'vast',vice:boolean)=>{const g=new EscapeGame({...defaultMission(),location:'urban-block',story:'getaway',extraction:'pickup'},undefined,undefined,100,undefined,undefined,true,{...defaultCity(),size,vice});g.configureCar(defaultCarFit());g.start();g.protection=Infinity;g.enemies.forEach(e=>e.combat.health=0);return g;};
assert.ok(!hub('vast',false).world.blocks.some(b=>b.id.startsWith('vice-')),'off: no casino or club');
assert.ok(!hub('local',true).world.blocks.some(b=>b.id.startsWith('vice-')),'the local district has no plot for them');
for(const size of ['district','vast'] as const){
 const g=hub(size,true),solids=missionObstacles(g.world,1),r=g.player.radius;
 assert.ok(g.world.blocks.some(b=>b.id==='vice-casino-roof')&&g.world.blocks.some(b=>b.id==='vice-club-roof'),`${size}: both buildings stand`);
 assert.ok(!g.world.blocks.some(b=>b.id.startsWith('city-block-e0-s1-')),`${size}: the plot's ordinary buildings give way`);
 for(const kind of ['dice','wheel','tip'] as const){const at=VICE_SPOTS[kind];assert.ok(!blocked(at,r,solids),`${size}: the ${kind} spot is open floor`);assert.ok(route(g.world.start,at,solids,r,g.world.bounds).length,`${size}: the ${kind} spot can be walked to from the start`);
  Object.assign(g.player,at,{y:0,grounded:true});g.update(1/60,{x:0,z:0,sprint:false,interact:false});assert.equal(g.viceSpot,kind);assert.ok(g.canInteract,`${size}: E works at the ${kind} spot`);}
 assert.ok(g.places.some(p=>p.name==='Ara Casino')&&g.places.some(p=>p.name==='Velvet Club'),`${size}: taxi fares and deliveries can go there`);
}
// The games are even over time: dice 7/11 ×3 and doubles ×2; the wheel's segments average one bet back.
let dice=0;for(let a=0;a<6;a++)for(let b=0;b<6;b++){const seq=[a/6+.01,b/6+.01];let i=0;dice+=rollDice(()=>seq[i++]).multiplier;}
assert.equal(dice/36,1,'dice return the bet on average');assert.equal(WHEEL.reduce((s:number,v)=>s+v,0)/WHEEL.length,1,'the wheel returns the bet on average');
for(let s=0;s<WHEEL.length;s++)assert.equal(spinWheel(()=>(s+.5)/WHEEL.length).segment,s);
console.log('OK vice district: off by default, District and Vast only, walkable casino and club with dice, wheel and stage spots, even games');
