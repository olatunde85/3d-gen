/** Paramedic shifts: the hospital and its ambulance bay, patients at reachable kerbs, loading, delivery pay, a lost patient. */
import assert from 'node:assert/strict';
import {EscapeGame} from '../src/play/runtime';
import {defaultMission,missionObstacles} from '../src/play/mission';
import {defaultCity} from '../src/play/city';
import {defaultCarFit} from '../src/play/driving';
import {HOSPITAL_COLOR,callPatient,SHIFT_PATIENTS} from '../src/play/paramedic';
import {blocked,distance} from '../src/play/world';

const fit=defaultCarFit(),idle={x:0,z:0,sprint:false,interact:false};
const city=(paramedic:boolean)=>new EscapeGame({...defaultMission(),location:'urban-block',story:'getaway',extraction:'pickup'},undefined,undefined,100,undefined,undefined,true,{...defaultCity(),paramedic});
assert.ok(!city(false).world.blocks.some(b=>b.color===HOSPITAL_COLOR),'no hospital with paramedic shifts off');
const g=city(true),hospital=g.world.blocks.find(b=>b.id===g.landmarks.hospital.blockId)!;assert.equal(hospital.color,HOSPITAL_COLOR,'the hospital takes its block');
g.configureCar(fit);g.configureHubFleet([{model:'suv',color:'#f3f3ef',livery:'ambulance',fit}]);g.configureTraffic([]);g.start();g.protection=9999;
const ambulance=g.hubFleet.find(slot=>slot.livery==='ambulance')!;assert.ok(ambulance&&g.landmarks.hospital.bays.some(b=>distance(b,ambulance.car)<.01),'the ambulance waits in a hospital bay');
const solids=missionObstacles(g.world,1);
for(let seed=1;seed<=60;seed++){const p=callPatient(g.trafficPaths,seed%SHIFT_PATIENTS,seed,g.landmarks.hospital.bay);assert.ok(!blocked(p.at,.8,solids),`patient ${seed} lies on open ground`);const d=distance(p.at,g.landmarks.hospital.bay);assert.ok(d>50&&d<245,`patient ${seed} is a drive away (${d.toFixed(0)} m)`);assert.ok(p.limit>=20&&p.limit<120,`patient ${seed} time ${p.limit}s`);}
// Driving the ambulance into the bay offers a shift; a plain car does not.
Object.assign(g.car!,g.landmarks.hospital.bay,{phase:'driving',speed:0});assert.ok(!g.paramedicReady,'only the ambulance starts a shift');
Object.assign(g.vehicleSettings,{model:'suv',livery:'ambulance'});assert.ok(g.paramedicReady,'the ambulance in the bay starts a shift');
const press=()=>{g.update(1/60,{...idle,interact:true,brake:true});g.update(1/60,{...idle,brake:true});};
press();assert.equal(g.jobOffer,'paramedic','the first E asks first');assert.equal(g.job,undefined,'the first E does not start a shift');press();assert.ok(g.shift,'E again starts the shift');
const patient=g.shift!.patient;Object.assign(g.car!,patient.at,{speed:0});for(let i=0;i<240&&!patient.picked;i++)g.update(1/60,{...idle,brake:true});assert.ok(patient.picked,'stopping beside the patient loads them');
const before=g.cash;Object.assign(g.car!,g.landmarks.hospital.bay,{speed:0});g.update(1/60,{...idle,brake:true});assert.equal(g.shift!.served,1,'the bay takes the patient');assert.ok(g.cash-before>=150,'a saved patient pays');
const next=g.shift!.patient;assert.ok(next!==patient&&!next.picked,'the next call comes in');next.elapsed=next.limit+.1;g.update(1/60,{...idle,brake:true});assert.ok(!g.shift,'a lost patient ends the shift');
assert.ok(g.paramedicReady,'another shift can start');
console.log(`OK hospital, ambulance bay, 60 reachable calls, loading, $${g.cash-before} delivery and a lost patient`);
console.log('Paramedic contracts passed.');
