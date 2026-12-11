/**
 * Park runs: a short on-foot challenge in each of the city's parks. From the start mark at the end of the park's path,
 * the player runs to the far end of each path in turn (east, north, west) and back to the start, cutting across the
 * lawn between the trees, against the clock. Finishing in time pays a prize plus a bonus for each second to spare.
 */
import type {CityGreen} from './city';
import {distance,type Point} from './world';

export const RUN_PRIZE=50,RUN_REACH=1.8,START_REACH=1.6;
export interface ParkRun {green:CityGreen;points:Point[];next:number;elapsed:number;limit:number}
export type RunEvent={kind:'gate'|'done'|'slow';pay?:number;time?:number};

/** The start mark: the south end of the park's north–south path, by the street. */
export const runStart=(g:CityGreen):Point=>({x:g.x,z:g.z+g.d/2-2.5});
export function startRun(g:CityGreen):ParkRun{
 const r=g.w/2-2.5,q=g.d/2-2.5,points=[{x:g.x+r,z:g.z},{x:g.x,z:g.z-q},{x:g.x-r,z:g.z},runStart(g)];
 let length=0,from=runStart(g);for(const p of points){length+=distance(from,p);from=p;}
 return {green:g,points,next:0,elapsed:0,limit:Math.ceil(length/3.7)+3};
}
export const runPay=(run:ParkRun)=>RUN_PRIZE+Math.max(0,Math.floor(run.limit-run.elapsed))*2;
/** One step of a run, with the player on foot (or not). */
export function runStep(run:ParkRun,dt:number,runner:Point|undefined):RunEvent|undefined{
 run.elapsed+=dt;if(run.elapsed>run.limit||!runner)return {kind:'slow'};
 if(distance(runner,run.points[run.next])>=RUN_REACH)return;
 run.next++;if(run.next<run.points.length)return {kind:'gate'};
 return {kind:'done',pay:runPay(run),time:run.elapsed};
}
