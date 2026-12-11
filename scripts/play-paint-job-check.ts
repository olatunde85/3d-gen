import assert from 'node:assert/strict';
import {EscapeGame} from '../src/play/runtime';
import {defaultMission} from '../src/play/mission';
import {defaultCity} from '../src/play/city';
import {defaultCarFit,defaultDriving} from '../src/play/driving';
import {PAINT_COLORS} from '../src/play/paint-job';

const hub=(livery?:'taxi')=>{const g=new EscapeGame({...defaultMission(),location:'urban-block',story:'getaway',extraction:'pickup'},undefined,undefined,100,undefined,{...defaultDriving(),color:PAINT_COLORS[0],...(livery?{livery}:{})},true,{...defaultCity(),size:'vast'});g.configureCar(defaultCarFit());g.start();g.protection=Infinity;return g;};
const atShop=(g:EscapeGame)=>{Object.assign(g.car!,{x:g.repairShop.x,z:g.repairShop.z,speed:0,phase:'driving',health:40});};
const g=hub();atShop(g);
assert.ok(!g.paintJobReady,'no respray without the police after you');assert.match(g.prompt,/Repair vehicle/);
g.hubHeat=2;assert.ok(g.paintJobReady,'wanted, at the auto repair: a respray is on offer');assert.match(g.prompt,/Paint job/);
const color=g.paintJob();
assert.ok(color&&color!==PAINT_COLORS[0],'a new colour');assert.equal(g.vehicleSettings.color,color);
assert.equal(g.hubHeat,0,'the police lose the car');assert.equal(g.arrest,0);assert.equal(g.car!.health,100,'and it is repaired');
assert.ok(!g.paintJobReady,'once clean, no second respray is needed');
const cab=hub('taxi');atShop(cab);cab.hubHeat=2;assert.ok(!cab.paintJobReady,'a service livery is not resprayed');assert.match(cab.prompt,/can't be resprayed/);
console.log('OK paint job: only when wanted at the auto repair, new colour, full repair, heat cleared, not for service vehicles');
