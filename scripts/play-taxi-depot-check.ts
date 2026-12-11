import assert from 'node:assert/strict';
import {EscapeGame} from '../src/play/runtime';
import {defaultMission,missionObstacles} from '../src/play/mission';
import {defaultCity} from '../src/play/city';
import {defaultCarFit} from '../src/play/driving';
import {DEPOT_CAP,DEPOT_FRONT,DEPOT_PRICE,DEPOT_YARD,depotOffer,ownerPay} from '../src/play/taxi-depot';
import {blocked,route} from '../src/play/world';

const taxi=()=>({model:'saloon' as const,color:'#f2c230',livery:'taxi' as const,fit:{...defaultCarFit(),model:'saloon' as const}});
const hub=(size:'local'|'district'|'vast')=>{const g=new EscapeGame({...defaultMission(),location:'urban-block',story:'getaway',extraction:'pickup'},undefined,undefined,100,undefined,undefined,true,{...defaultCity(),size});g.configureCar(defaultCarFit());g.configureHubFleet(size==='local'?[taxi()]:[taxi(),taxi(),taxi(),taxi()]);g.start();g.protection=Infinity;g.enemies.forEach(e=>e.combat.health=0);return g;};
const idle={x:0,z:0,sprint:false,interact:false};
assert.ok(!hub('local').landmarks.taxi.depot,'the local district keeps the kerbside rank');
for(const size of ['district','vast'] as const){
 const g=hub(size),d=g.landmarks.taxi.depot!,solids=missionObstacles(g.world,1),r=g.player.radius;
 assert.ok(d&&g.world.blocks.some(b=>b.id===`${d.plot}-0`)&&g.world.blocks.some(b=>b.id==='taxi-depot-wall-north'),`${size}: the depot stands`);
 assert.ok(!g.world.blocks.some(b=>b.id.startsWith(`${d.plot}-`)&&b.id!==`${d.plot}-0`),`${size}: the plot's ordinary buildings give way`);
 const cabs=g.hubFleet.filter(s=>s.livery==='taxi');assert.equal(cabs.length,4,`${size}: four cabs wait`);
 for(const c of cabs)assert.ok(c.car.x>DEPOT_YARD&&c.car.x<DEPOT_FRONT&&Math.abs(c.car.z-d.z)<16,`${size}: cab in the yard (${c.car.x.toFixed(1)},${c.car.z.toFixed(1)})`);
 // Each cab can drive straight out onto the avenue: nothing solid between its nose and the yard's mouth.
 for(const c of cabs)for(let x=c.car.x+3;x<DEPOT_FRONT+3;x+=.5)assert.ok(!blocked({x,z:c.car.z},1.1,solids),`${size}: the way out of bay ${c.car.z.toFixed(1)} is clear at x ${x}`);
 assert.ok(!blocked(d.office,r,solids)&&route(g.world.start,d.office,solids,r,g.world.bounds).length,`${size}: the office door can be walked to`);
 Object.assign(g.player,d.office,{y:0,grounded:true});g.update(1/60,idle);assert.ok(g.depotOfficeNear&&g.canInteract,`${size}: E works at the office`);
 assert.deepEqual(g.depotOffer,{kind:'buy',amount:DEPOT_PRICE});assert.match(g.prompt,/buy the business/);
 g.taxiOwned=true;for(let i=0;i<60*60;i++)g.update(1/60,idle);assert.ok(Math.abs(g.depotTill-30)<.1,`${size}: about $30 a minute (${g.depotTill})`);assert.equal(g.depotOffer.kind,'collect');
}
assert.equal(depotOffer(true,DEPOT_CAP+.9).amount,DEPOT_CAP);assert.equal(ownerPay(100,true),125);assert.equal(ownerPay(100,false),100);
console.log('OK taxi depot: District and Vast, four cabs nose-out in the yard with a clear way out, office sells the business, takings accrue');
