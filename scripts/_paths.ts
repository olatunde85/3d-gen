import {WAREHOUSE_EXAMPLE} from '../src/studio/examples/warehouse';
import {cafeScene} from '../src/studio/examples/reel';
import {VehicleStage} from '../src/studio/vehicle-stage';
for(const p of [WAREHOUSE_EXAMPLE as any, cafeScene() as any]){console.log('==',p.template);
for(const a of p.actors){let t=0;const out:string[]=[];for(const bt of a.beats){const s=new VehicleStage(p,t+0.001,new Map()).actor(a);out.push(`${bt.clip}${bt.move?'*':''}@${t.toFixed(1)}(${s.x.toFixed(1)},${s.z.toFixed(1)},${Math.round(s.yaw*180/Math.PI)})`);t+=bt.duration;}const s=new VehicleStage(p,t-0.001,new Map()).actor(a);out.push(`end(${s.x.toFixed(1)},${s.z.toFixed(1)})`);console.log(a.id,a.carry??'',out.join(' '));}
console.log('shots',JSON.stringify((p.shots??[]).map((s:any)=>[s.shot,s.target,s.duration,s.view])).slice(0,600));}
