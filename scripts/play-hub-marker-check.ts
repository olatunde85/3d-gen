/** The city's mission marker asks before starting the next mission, and "not now" leaves the player free in the city. */
import assert from 'node:assert/strict';
import {EscapeGame,type Input} from '../src/play/runtime';
import {defaultMission} from '../src/play/mission';
import {defaultCarFit} from '../src/play/driving';

const idle:Input={x:0,z:0,sprint:false,interact:false};
const hub=new EscapeGame({...defaultMission(),location:'urban-block',story:'getaway',extraction:'pickup'},undefined,undefined,100,undefined,undefined,true);
hub.configureCar(defaultCarFit());hub.start();hub.protection=Infinity;
const atMarker=()=>{hub.car!.phase='driving';Object.assign(hub.car!,hub.world.exit,{speed:0});hub.update(1/60,{...idle,brake:true});};
const press=()=>{hub.update(1/60,{...idle,interact:true,brake:true});hub.update(1/60,{...idle,brake:true});};
atMarker();assert.equal(hub.hubMissionReady,true,'parked on the marker offers the mission');
press();assert.equal(hub.hubOffer,true,'the first E asks first');assert.equal(hub.hubLaunch,false,'the first E does not start the mission');
assert.equal(hub.declineHubMission(),true);assert.equal(hub.hubMissionReady,false,'not now: the marker stops offering');
press();assert.equal(hub.hubLaunch,false,'after not now, E does not start the mission');assert.equal(hub.car!.phase,'alighting','after not now, E gets out of the car');
for(let i=0;i<240&&(hub.car!.phase as string)!=='parked';i++)hub.update(1/60,idle);
hub.car!.phase='driving';Object.assign(hub.car!,{x:hub.world.exit.x+40,z:hub.world.exit.z,speed:0});hub.update(1/60,{...idle,brake:true});assert.equal(hub.hubDeclined,false,'leaving the marker clears not now');
atMarker();press();assert.equal(hub.hubLaunch,false);press();assert.equal(hub.hubLaunch,true,'E twice starts the mission');assert.equal(hub.status,'playing');
console.log('OK the mission marker asks first; not now lets the player get out or drive on, and E twice starts the mission');
