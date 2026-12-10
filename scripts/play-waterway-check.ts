/** The vast district's waterway: the basin, a moored speedboat, driving on the water only, stepping off at the quay. */
import assert from 'node:assert/strict';
import {EscapeGame} from '../src/play/runtime';
import {defaultMission} from '../src/play/mission';
import {defaultCity,cityWater} from '../src/play/city';
import {defaultCarFit,driverStand} from '../src/play/driving';

const idle={x:0,z:0,sprint:false,interact:false};
const city=(size:'local'|'vast')=>new EscapeGame({...defaultMission(),location:'urban-block',story:'getaway',extraction:'pickup'},undefined,undefined,100,undefined,undefined,true,{...defaultCity(),size});
assert.equal(cityWater({...defaultCity(),size:'local'}),undefined,'only the vast district has a waterway');
const g=city('vast'),water=cityWater(g.city)!,fit={...defaultCarFit(),model:'motorboat' as const},car=defaultCarFit();
assert.ok(g.world.blocks.some(b=>b.kind==='water'),'the basin is part of the district');
assert.ok(!g.world.blocks.some(b=>b.id.startsWith('city-block-')&&b.z+b.d/2>water.minZ),'no city block stands in the water');
g.configureCar(car);g.configureHubFleet([{model:'sports_car',color:'#a83d38',fit:car},{model:'motorboat',color:'#ece9e0',fit}]);g.configureTraffic([]);g.start();g.protection=9999;
const boat=g.hubFleet.find(slot=>slot.model==='motorboat')!;assert.ok(boat,'a speedboat is moored');
assert.ok(boat.car.z>water.minZ&&driverStand(boat.car).z<water.minZ,'the boat floats and its helm is boarded from the quay');
// Board from the quay.
Object.assign(g.player,driverStand(boat.car));g.update(1/60,{...idle,interact:true});
for(let i=0;i<200&&g.car?.phase!=='driving';i++)g.update(1/60,idle);
assert.equal(g.vehicleSettings.model,'motorboat','the player takes the boat');assert.equal(g.car!.phase,'driving','and sits at the helm');
// Full throttle out and around: the boat stays on the water.
let top=0;for(let i=0;i<60*8;i++){g.update(1/60,{...idle,throttle:1,steer:i>150&&g.car!.z<water.minZ+30?.5:0});top=Math.max(top,Math.abs(g.car!.speed));assert.ok(g.car!.z>water.minZ-.01,'the boat never climbs the quay');}assert.ok(g.car!.z>water.minZ+20,`the boat heads out across the basin (z ${g.car!.z.toFixed(0)})`);assert.ok(top>12,`the boat gets going (${top.toFixed(1)} m/s)`);
// Out on the water there is no stepping off.
for(let i=0;i<60*6;i++)g.update(1/60,{...idle,brake:true});assert.ok(Math.abs(g.car!.speed)<.2,'the boat comes to rest');
assert.ok(!g.canInteract,'no stepping off in open water');
// Back at the quay the helm steps off onto it.
Object.assign(g.car!,{x:boat.car.x+30,z:boat.car.z,yaw:Math.PI/2,speed:0});assert.ok(g.canInteract,'stepping off at the quay');
g.update(1/60,{...idle,interact:true});for(let i=0;i<200&&(g.car!.phase as string)!=='parked';i++)g.update(1/60,idle);
assert.equal(g.car!.phase,'parked','the boat is tied up');assert.ok(g.player.z<water.minZ,'the player stands on the quay');
// The Harbour Dash: a buoy course on the water, for boats only, against one rival boat.
const dash=g.cityRaces.find(r=>r.boat)!;assert.ok(dash,'the waterway has a boat race');assert.ok(dash.course!.points.every(p=>p.z>water.minZ+8&&p.z<water.maxZ-8),'the buoys sit well out on the water');
g.configureRivals([car],fit);Object.assign(g.car!,{phase:'driving',...dash.start,speed:0});g.player.x=g.car!.x;g.player.z=g.car!.z;
assert.equal(g.cityRaceReady,dash,'the boat at the start line can race');
Object.assign(g.vehicleSettings,{model:'sports_car'});assert.notEqual(g.cityRaceReady,dash,'a car cannot start the boat race');Object.assign(g.vehicleSettings,{model:'motorboat'});
const cash=g.cash;g.update(1/60,{...idle,interact:true});assert.equal(g.raceRun?.race,dash,'the race starts');Object.assign(g.car!,{x:0,z:(water.minZ+water.maxZ)/2});
let t=0;for(;t<240*60&&g.raceRun!.rivals[0].finished===undefined;t++){g.update(1/60,{...idle,brake:true});}
const rivalTime=g.raceRun!.rivals[0].finished!;assert.ok(rivalTime!==undefined,'the rival boat finishes all its laps');const pace=dash.course!.length*dash.laps/(rivalTime-0);assert.ok(pace>12,`the rival keeps a racing pace (${pace.toFixed(1)} m/s)`);
for(const p of dash.checkpoints){Object.assign(g.car!,p);g.update(1/60,{...idle,brake:true});}
assert.equal(g.raceRun,undefined,'the race is over');assert.equal(g.raceResult?.place,2,'beaten by the rival');assert.equal(g.cash-cash,dash.prizes[1],'second place pays');
// Cars cannot drive into the basin.
const street=city('vast');street.configureCar(car);street.configureHubFleet([]);street.configureTraffic([]);street.start();street.protection=9999;
Object.assign(street.car!,{x:0,z:water.minZ-8,yaw:0,phase:'driving',speed:0});Object.assign(street.player,street.car!);
for(let i=0;i<60*4;i++)street.update(1/60,{...idle,throttle:1});assert.ok(street.car!.z+street.car!.fit.box.maxZ<water.minZ+.05,'a car stops at the quay edge');
console.log(`OK basin, moored speedboat, ${top.toFixed(1)} m/s on the water, quay-only stepping off, cars kept out`);
console.log(`OK Harbour Dash: ${dash.laps} laps of ${dash.course!.length.toFixed(0)} m, rival home in ${rivalTime.toFixed(1)} s, $${dash.prizes[1]} for second`);
console.log('Waterway contracts passed.');
