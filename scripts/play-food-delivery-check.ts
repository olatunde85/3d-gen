/** Food delivery rounds: the kitchen and its bike bay, reachable doors, collecting, delivering with a tip, a late order. */
import assert from 'node:assert/strict';
import {EscapeGame} from '../src/play/runtime';
import {defaultMission,missionObstacles} from '../src/play/mission';
import {defaultCity} from '../src/play/city';
import {defaultCarFit} from '../src/play/driving';
import {KITCHEN,KITCHEN_COLOR,takeOrder,SHIFT_ORDERS} from '../src/play/food-delivery';
import {blocked,distance} from '../src/play/world';

const fit=defaultCarFit(),idle={x:0,z:0,sprint:false,interact:false};
const city=(foodDelivery:boolean)=>new EscapeGame({...defaultMission(),location:'urban-block',story:'getaway',extraction:'pickup'},undefined,undefined,100,undefined,undefined,true,{...defaultCity(),foodDelivery});
assert.ok(!city(false).world.blocks.some(b=>b.color===KITCHEN_COLOR),'no kitchen with delivery off');
const g=city(true);assert.equal(g.world.blocks.find(b=>b.id===KITCHEN.blockId)!.color,KITCHEN_COLOR,'the kitchen takes its block');
g.configureCar(fit);g.configureHubFleet([{model:'motorcycle',color:'#e77838',livery:'delivery',fit},{model:'suv',color:'#f3f3ef',livery:'ambulance',fit}]);g.configureTraffic([]);g.start();g.protection=9999;
const bike=g.hubFleet.find(slot=>slot.livery==='delivery')!;assert.ok(KITCHEN.bays.some(b=>distance(b,bike.car)<.01),'the delivery bike waits at the kitchen');
const solids=missionObstacles(g.world,1);
for(let seed=1;seed<=60;seed++){const o=takeOrder(g.trafficPaths,seed%SHIFT_ORDERS,seed);assert.ok(!blocked(o.to,.8,solids),`door ${seed} is on open ground`);const d=distance(o.to,KITCHEN.bay);assert.ok(d>35&&d<205,`door ${seed} is a ride away (${d.toFixed(0)} m)`);assert.ok(o.limit>=18&&o.limit<100,`order ${seed} time ${o.limit}s`);}
Object.assign(g.car!,KITCHEN.bay,{phase:'driving',speed:0});assert.ok(!g.deliveryReady,'only the delivery bike starts a round');
Object.assign(g.vehicleSettings,{model:'motorcycle',livery:'delivery'});assert.ok(g.deliveryReady,'the bike at the kitchen starts a round');
const press=()=>{g.update(1/60,{...idle,interact:true,brake:true});g.update(1/60,{...idle,brake:true});};
press();assert.equal(g.jobOffer,'delivery','the first E asks first');press();assert.ok(g.round?.order.collected,'the first order starts in the box');
const first=g.round!.order,before=g.cash;Object.assign(g.car!,first.to,{speed:0});for(let i=0;i<90&&g.round?.delivered===0;i++)g.update(1/60,{...idle,brake:true});
assert.equal(g.round!.delivered,1,'stopping at the door delivers');assert.ok(g.cash-before>60,'a delivery pays a fee and a tip');
const next=g.round!.order;assert.ok(!next.collected,'the next order waits at the kitchen');Object.assign(g.car!,KITCHEN.bay,{speed:0});for(let i=0;i<90&&!next.collected;i++)g.update(1/60,{...idle,brake:true});assert.ok(next.collected,'the kitchen hands over the next order');
next.elapsed=next.limit+.1;g.update(1/60,{...idle,brake:true});assert.ok(!g.round,'a late order ends the round');
// Quitting from the pause card ends a round and keeps what it paid.
{press();press();assert.ok(g.round);const cash=g.cash;assert.equal(g.job,'delivery');assert.equal(g.quitJob(),true);assert.ok(!g.round&&!g.job,'quit ends the round');assert.equal(g.cash,cash,'quitting keeps the pay');assert.match(g.events.at(-1)!.text,/^Round ended/);}
Object.assign(g.vehicleSettings,{model:'suv',livery:'ambulance'});assert.ok(!g.deliveryReady,'the ambulance is not a delivery bike');
console.log(`OK kitchen, bike bay, 60 reachable doors, collect, $${g.cash-before} delivery and a late order`);
console.log('Food delivery contracts passed.');
