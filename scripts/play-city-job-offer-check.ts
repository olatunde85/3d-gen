/** City jobs ask before starting: Not now lets the player get out of a taxi, ambulance or delivery bike, and a job under way can be quit. */
import assert from 'node:assert/strict';
import {EscapeGame,type Input} from '../src/play/runtime';
import {defaultMission} from '../src/play/mission';
import {defaultCity} from '../src/play/city';
import {defaultCarFit} from '../src/play/driving';

const fit=defaultCarFit(),idle:Input={x:0,z:0,sprint:false,interact:false};
const g=new EscapeGame({...defaultMission(),location:'urban-block',story:'getaway',extraction:'pickup'},undefined,undefined,100,undefined,undefined,true,{...defaultCity(),paramedic:true});
g.configureCar(fit);g.configureHubFleet([{model:'suv',color:'#f3f3ef',livery:'ambulance',fit}]);g.configureTraffic([]);g.start();g.protection=9999;
const bay=g.landmarks.hospital.bay;
const inAmbulance=(at:{x:number;z:number})=>{Object.assign(g.vehicleSettings,{model:'suv',livery:'ambulance'});Object.assign(g.car!,at,{phase:'driving',speed:0});g.update(1/60,{...idle,brake:true});};
const press=()=>{g.update(1/60,{...idle,interact:true,brake:true});g.update(1/60,{...idle,brake:true});};

// The first E asks; Not now (Esc or the button) leaves E to get out of the vehicle.
inAmbulance(bay);assert.equal(g.jobReady,'paramedic');
press();assert.equal(g.jobOffer,'paramedic','the first E asks first');assert.equal(g.job,undefined,'asking does not start a shift');assert.match(g.prompt,/^Start the paramedic shift\? E to start · Esc for not now/);
assert.equal(g.declineOffer(),true,'Not now answers the question');assert.equal(g.jobOffer,undefined);assert.equal(g.jobReady,undefined,'after not now the ambulance stops offering');
press();assert.equal(g.job,undefined,'after not now, E does not start a shift');assert.equal(g.car!.phase,'alighting','after not now, E gets out of the ambulance');
for(let i=0;i<240&&(g.car!.phase as string)!=='parked';i++)g.update(1/60,idle);assert.equal(g.car!.phase,'parked');

// Getting back in offers the job again; moving off withdraws the question.
inAmbulance(bay);assert.equal(g.jobReady,'paramedic','back in the ambulance, the job is offered again');
press();assert.equal(g.jobOffer,'paramedic');g.car!.speed=3;g.update(1/60,idle);assert.equal(g.jobOffer,undefined,'driving off withdraws the question');

// A not now lasts while driving on nearby, and ends further away.
inAmbulance(bay);press();g.declineOffer();inAmbulance({x:bay.x+10,z:bay.z});assert.equal(g.jobReady,undefined,'a short way on, not now still holds');
inAmbulance({x:bay.x+40,z:bay.z});assert.equal(g.jobReady,'paramedic','further on, the ambulance offers the job again');

// Start (E twice, or the button) begins the shift; quitting from the pause card ends it and keeps the pay.
press();assert.equal(g.acceptOffer(),true,'Start answers the question');assert.ok(g.shift,'the shift starts');assert.equal(g.job,'paramedic');
g.shift!.earned=180;const cash=g.cash;
assert.equal(g.quitJob(),true);assert.ok(!g.shift&&!g.job,'quit ends the shift');assert.equal(g.cash,cash,'quitting keeps what was earned');
const last=g.events.at(-1)!;assert.equal(last.type,'paramedic-end');assert.match(last.text,/^Shift ended · 0 saved · \$180 earned/);
assert.equal(g.quitJob(),false,'nothing to quit without a job');

// A taxi asks too, and its shift can be quit.
const t=new EscapeGame({...defaultMission(),location:'urban-block',story:'getaway',extraction:'pickup'},undefined,undefined,100,undefined,undefined,true,{...defaultCity()});
t.configureCar(fit);t.configureTraffic([]);t.start();t.protection=9999;Object.assign(t.vehicleSettings,{model:'saloon',livery:'taxi'});Object.assign(t.car!,{phase:'driving',speed:0});t.update(1/60,{...idle,brake:true});
if(t.jobReady==='taxi'){t.update(1/60,{...idle,interact:true,brake:true});t.update(1/60,{...idle,brake:true});assert.equal(t.jobOffer,'taxi','the taxi asks first');assert.ok(!t.taxi);assert.equal(t.acceptOffer(),true);assert.ok(t.taxi);assert.equal(t.quitJob(),true);assert.ok(!t.taxi);assert.match(t.events.at(-1)!.text,/^Shift ended · 0 fares/);}
else assert.fail('a stopped taxi offers a shift');
console.log('OK city jobs ask first; not now lets the player get out or drive on; Start begins the job and quitting ends it with the pay kept');
