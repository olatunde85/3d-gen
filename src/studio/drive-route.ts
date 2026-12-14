/**
 * Driving a route: which actions may follow one, and how a vehicle covers it. It pulls away from a stop, eases off for
 * bends (the tighter the bend, the slower, as a driver keeps the sideways pull steady) and brakes to a stop at the end,
 * so a route's distance is not covered at an even speed. The speed's shape is fixed by the route; the action's duration
 * sets how fast it is overall.
 */
import {along,routeLength,type Point} from './route-planner';

/** The operator's riding actions of land vehicles: these may drive a route. */
export const ROAD_DRIVES:ReadonlySet<string>=new Set(['drive_car','drive_sports_car','drive_suv','drive_pickup','drive_tank','ride_motorcycle','ride_bicycle','ride_horse']);
export const isRoadDrive=(clip:string)=>ROAD_DRIVES.has(clip);
/** How tight a vehicle turns at walking pace (metres, its path's radius). */
export const turningRadius=(clip:string)=>clip==='ride_bicycle'||clip==='ride_horse'?2:clip==='ride_motorcycle'?3:clip==='drive_tank'?4:5;

const STEP=.25;
/** Bends gentler than this radius are taken at full speed (metres). */
const EASY_BEND=15;
/** The slowest share of full speed in the tightest bend. */
const SLOWEST=.3;

/** A route as an action stores it: points in metres from where the action starts. */
export type Route=readonly (readonly [number,number])[];
interface Profile {time:Float64Array;share:Float64Array;total:number}
const cache=new WeakMap<object,Map<string,Profile>>();

/** Relative speed at each step along the route (1 = full speed), and the relative time it takes. */
function profile(path:Route,fromRest:boolean,toRest:boolean):Profile{
 const key=`${fromRest}${toRest}`,byFlags=cache.get(path)??new Map<string,Profile>();cache.set(path,byFlags);
 const known=byFlags.get(key);if(known)return known;
 const points:Point[]=[{x:0,z:0},...path.map(([x,z])=>({x,z}))];
 const length=routeLength(points),n=Math.max(2,Math.ceil(length/STEP)),ds=length/n;
 // The heading along the route, then how fast it turns per metre, averaged over a car's length.
 const heading=Array.from({length:n+1},(_,i)=>along(points,i*ds).heading*Math.PI/180);
 const turn=heading.map((_,i)=>{const a=heading[Math.max(0,i-1)],b=heading[Math.min(n,i+1)],d=Math.atan2(Math.sin(b-a),Math.cos(b-a));return Math.abs(d)/(ds*(Math.min(n,i+1)-Math.max(0,i-1))||1);});
 const span=Math.max(1,Math.round(2/ds)),speed=new Float64Array(n+1);
 for(let i=0;i<=n;i++){let sum=0,k=0;for(let j=Math.max(0,i-span);j<=Math.min(n,i+span);j++){sum+=turn[j];k++;}const radius=1/Math.max(1e-6,sum/k);speed[i]=Math.max(SLOWEST,Math.min(1,Math.sqrt(radius/EASY_BEND)));}
 // Speeding up and slowing down take a stretch of road: no faster than a car can gain or lose speed over it.
 const ramp=Math.max(ds,Math.min(10,length*.3));
 if(fromRest)speed[0]=0;if(toRest)speed[n]=0;
 for(let i=1;i<=n;i++)speed[i]=Math.min(speed[i],Math.sqrt(speed[i-1]**2+ds/ramp));
 for(let i=n-1;i>=0;i--)speed[i]=Math.min(speed[i],Math.sqrt(speed[i+1]**2+ds/ramp));
 const time=new Float64Array(n+1),share=new Float64Array(n+1);
 for(let i=1;i<=n;i++){time[i]=time[i-1]+ds/Math.max(.03,(speed[i-1]+speed[i])/2);share[i]=i/n;}
 const total=time[n];for(let i=0;i<=n;i++)time[i]/=total;
 const made={time,share,total};byFlags.set(key,made);return made;
}
/** The share of the route covered after share `f` of the action's time. */
export function driveProgress(path:Route,f:number,fromRest:boolean,toRest:boolean){
 if(f<=0)return 0;if(f>=1)return 1;
 const {time,share}=profile(path,fromRest,toRest);
 let lo=0,hi=time.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(time[m]<=f)lo=m;else hi=m;}
 const t=(f-time[lo])/((time[hi]-time[lo])||1);return share[lo]+(share[hi]-share[lo])*t;
}
/** Seconds to drive the route at `speed` metres a second where nothing slows it. */
export const driveSeconds=(path:Route,speed:number,fromRest:boolean,toRest:boolean)=>profile(path,fromRest,toRest).total/speed;
