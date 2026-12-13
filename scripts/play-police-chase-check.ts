/**
 * City police chases, headless: the road network joins up, a patrol car catches a slow driver along the streets without
 * getting stuck, a fast driver outruns it and loses a star, and the police do not cool off while they are on the bumper.
 */
import assert from 'node:assert/strict';
import {EscapeGame,type Input} from '../src/play/runtime';
import {defaultMission} from '../src/play/mission';
import {defaultCarFit} from '../src/play/driving';
import {defaultLoadout} from '../src/play/combat';
import {defaultCity} from '../src/play/city';
import {roadGraph,roadRoute} from '../src/play/police-chase';
import {sample} from '../src/play/traffic';
import {distance} from '../src/play/world';

const idle:Input={x:0,z:0,sprint:false,interact:false};
const check=(name:string,fn:()=>void)=>{fn();console.log('OK',name);};
const actors=[{id:'officer',aggression:'balanced' as const,response:'pistol' as const}];

function city(){
 const g=new EscapeGame({...defaultMission(),location:'urban-block',story:'getaway',extraction:'pickup'},actors,{...defaultLoadout(),weapon:'pistol',ammunition:'unlimited'},100,undefined,undefined,true,{...defaultCity(),size:'district',police:true});
 g.configureCar(defaultCarFit());g.configureTraffic([]);g.configurePursuit(defaultCarFit());g.start();g.protection=Infinity;return g;
}
/** The player's car driven round a traffic loop at `speed`, wanted at two stars, for `seconds`; `each` sees every second. */
function drive(g:EscapeGame,speed:number,seconds:number,each:(t:number)=>void=()=>{}){
 const loop=[...g.trafficPaths].sort((a,b)=>b.length-a.length)[0];let s=0;
 const place=()=>{const p=sample(loop,s);Object.assign(g.car!,{x:p.x,z:p.z,yaw:p.yaw,speed,phase:'driving'});Object.assign(g.player,{x:p.x,z:p.z});};
 place();(g as unknown as {raiseHeat(stars:number):void}).raiseHeat(2);
 for(let i=0;i<seconds*60;i++){s+=speed/60;place();g.update(1/60,idle);if(i%60===59)each((i+1)/60);}
}

check('the road network joins every lane, so a route runs between far corners of the district',()=>{
 const g=city(),roads=roadGraph(g.trafficPaths);assert.ok(roads.nodes.length>100,`${roads.nodes.length} road points`);
 const xs=roads.nodes.map(p=>p.x),zs=roads.nodes.map(p=>p.z),a={x:Math.min(...xs),z:Math.min(...zs)},b={x:Math.max(...xs),z:Math.max(...zs)},route=roadRoute(roads,a,b);
 assert.ok(route.length>10,'a route across the district');for(let i=1;i<route.length;i++)assert.ok(distance(route[i-1],route[i])<10,'each step is along a lane or across to a neighbouring one');
});

check('a patrol car comes in along the roads and closes on a slow driver without getting stuck',()=>{
 const g=city();let closest=Infinity,jammed=0,start=0;
 drive(g,8,30,t=>{const gap=distance(g.pursuit!.car,g.car!);if(t===1)start=gap;closest=Math.min(closest,gap);if(g.pursuit!.car.blocked>0)jammed++;});
 assert.equal(g.pursuitActive,true);assert.ok(start>30,`the patrol car arrives from a way off, not beside the player: ${start.toFixed(0)} m`);
 assert.ok(closest<15,`it catches up: closest ${closest.toFixed(1)} m`);assert.ok(jammed<6,`it barely touches anything: jammed ${jammed} of 30 s`);
});

check('a fast car outruns the patrol car and the police lose a star',()=>{
 const g=city();let far=0;
 drive(g,34,30,()=>{if(g.pursuitActive)far=Math.max(far,distance(g.pursuit!.car,g.car!));});
 assert.ok(far>80,`the gap opens: ${far.toFixed(0)} m`);assert.ok(g.hubHeat<2,`a star is lost within 30 s: ${g.hubHeat} stars`);
});

check('the police do not cool off while the patrol car is on the bumper',()=>{
 const g=city();let quietest=0;
 drive(g,8,15);drive(g,7,30,()=>{if(distance(g.pursuit!.car,g.car!)<30)quietest=Math.max(quietest,(g as unknown as {hubQuiet:number}).hubQuiet);});
 assert.ok(g.hubHeat>=2,`still wanted: ${g.hubHeat} stars`);assert.ok(quietest<20,'the cool-down does not run out with police close');
});
