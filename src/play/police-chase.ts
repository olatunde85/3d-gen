/**
 * City police chases. A patrol car hunting a player who is driving follows the district's streets, the lanes the traffic
 * already drives, instead of planning arcs across open ground: it routes along that road network towards the player and,
 * once close with a clear line, drives straight at them. It goes as fast as a police saloon can, easing off for corners,
 * and backs out when it gets jammed. Outrunning it is a real way to lose the police (see `escapeRate`).
 */
import {driveStep,topSpeed,type CarPose,type DrivingSettings} from './driving';
import type {PursuitState} from './pursuit';
import type {TrafficLoop} from './traffic';
import {blocked,distance,type Point,type Rect} from './world';

/** The patrol car: a police saloon at the standard pace, about 28 m/s flat out. */
export const POLICE_CAR:DrivingSettings={model:'saloon',color:'#f1f1ec',pace:'standard'};
/** Within this distance, with nothing solid in between, the patrol car drives straight at its target. */
const DIRECT=38;
/** Nodes closer than this on different lanes join: the two lanes of a street, and the streets at a crossing. */
const LINK=9;

export interface RoadGraph {nodes:Point[];links:number[][]}
/** The road network: every lane point, joined to its neighbours along the lane (both ways) and to nearby points on other lanes. */
export function roadGraph(loops:readonly TrafficLoop[],step=4):RoadGraph{
 const nodes:Point[]=[],links:number[][]=[],lane:number[]=[];
 loops.forEach((loop,l)=>{const first=nodes.length;let last=-1,d=-Infinity;
  loop.points.forEach((p,i)=>{if(loop.at[i]-d<step)return;d=loop.at[i];const k=nodes.length;nodes.push({x:p.x,z:p.z});links.push([]);lane.push(l);if(last>=0){links[k].push(last);links[last].push(k);}last=k;});
  if(last>first){links[first].push(last);links[last].push(first);}});
 // A coarse grid keeps the cross-lane links cheap.
 const cell=new Map<string,number[]>(),key=(x:number,z:number)=>`${Math.floor(x/LINK)},${Math.floor(z/LINK)}`;
 nodes.forEach((p,i)=>{const k=key(p.x,p.z);(cell.get(k)??cell.set(k,[]).get(k)!).push(i);});
 nodes.forEach((p,i)=>{const cx=Math.floor(p.x/LINK),cz=Math.floor(p.z/LINK);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const j of cell.get(`${cx+dx},${cz+dz}`)??[])if(j>i&&lane[j]!==lane[i]&&distance(p,nodes[j])<LINK){links[i].push(j);links[j].push(i);}});
 return {nodes,links};
}

const nearest=(g:RoadGraph,p:Point)=>{let best=0,bd=Infinity;g.nodes.forEach((q,i)=>{const d=(q.x-p.x)**2+(q.z-p.z)**2;if(d<bd){bd=d;best=i;}});return best;};
/** The shortest way along the roads from `from` to `to`, as the lane points to drive through. */
export function roadRoute(g:RoadGraph,from:Point,to:Point):Point[]{
 if(!g.nodes.length)return [];
 const start=nearest(g,from),goal=nearest(g,to),cost=new Map<number,number>([[start,0]]),back=new Map<number,number>(),open=[start],done=new Set<number>();
 while(open.length){let bi=0;for(let i=1;i<open.length;i++){const a=open[i],b=open[bi];if(cost.get(a)!+distance(g.nodes[a],g.nodes[goal])<cost.get(b)!+distance(g.nodes[b],g.nodes[goal]))bi=i;}
  const n=open.splice(bi,1)[0];if(n===goal)break;if(done.has(n))continue;done.add(n);
  for(const m of g.links[n]){const c=cost.get(n)!+distance(g.nodes[n],g.nodes[m]);if(c<(cost.get(m)??Infinity)){cost.set(m,c);back.set(m,n);open.push(m);}}}
 if(!cost.has(goal))return [];
 const path:Point[]=[];for(let n:number|undefined=goal;n!==undefined;n=back.get(n))path.unshift(g.nodes[n]);return path;
}

/** Whether a straight drive from `a` to `b` stays clear of the solid city. */
export function clearLine(a:Point,b:Point,rects:readonly Rect[],radius=1.1){
 const d=distance(a,b),n=Math.ceil(d/2);for(let i=1;i<n;i++){const t=i/n;if(blocked({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},radius,rects))return false;}return true;
}

/** A chase's own memory: when it last planned and how long it has been jammed. */
export interface ChaseMemory {replan:number;stuck:number;reverse:number}
export const newChase=():ChaseMemory=>({replan:0,stuck:0,reverse:0});

/**
 * One step of a patrol car chasing `target` (the player's vehicle, or the player on foot). It stops beside a target
 * that has stopped. `rects` are the solids the car must not cross; `people` it must not run down.
 */
export function chaseStep(p:PursuitState,memory:ChaseMemory,dt:number,target:Point&{yaw?:number;speed?:number},graph:RoadGraph,rects:readonly Rect[],bounds:Rect,people:readonly(Point&{radius:number})[],settings=POLICE_CAR){
 const car=p.car,v=Math.abs(car.speed),top=topSpeed(settings),gap=distance(car,target),moving=Math.abs(target.speed??0);
 // Jammed against something: back out, turning the other way, then try again.
 memory.stuck=car.blocked>.2&&v<2?memory.stuck+dt:Math.max(0,memory.stuck-dt);
 if(memory.stuck>.9){memory.stuck=0;memory.reverse=.9;memory.replan=0;}
 if(memory.reverse>0){memory.reverse-=dt;driveStep(car,dt,-.6,car.steer>0?-1:1,false,settings,rects,bounds,people);return;}
 // Close with a clear line: straight at where the target is heading. Otherwise along the roads.
 const lead=Math.min(1.2,gap/30),ahead={x:target.x+Math.sin(target.yaw??0)*moving*lead,z:target.z+Math.cos(target.yaw??0)*moving*lead};
 let aim:Point;
 if(gap<DIRECT&&clearLine(car,target,rects)){aim=ahead;p.path=[];}
 else{memory.replan-=dt;if(memory.replan<=0||!p.path.length){p.path=roadRoute(graph,car,target);memory.replan=1;}
  while(p.path.length>1&&distance(car,p.path[0])<Math.max(6,v*.45))p.path.shift();
  aim=p.path[0]??target;}
 const error=Math.atan2(Math.sin(Math.atan2(aim.x-car.x,aim.z-car.z)-car.yaw),Math.cos(Math.atan2(aim.x-car.x,aim.z-car.z)-car.yaw));
 // Corners: the sharper the turn ahead, the slower. Closing on a stopped target, it pulls up beside it.
 let want=top*Math.max(.3,1-Math.abs(error)/1.4);
 if(gap<18&&moving<3)want=Math.min(want,Math.max(0,(gap-4.5)*1.2));
 // On the bumper of a moving car it sits a few lengths back rather than ramming it.
 else if(gap<14)want=Math.min(want,Math.max(0,moving+(gap-7)*.9));
 const throttle=v<want?Math.min(1,(want-v)/4+.25):0;
 driveStep(car,dt,throttle,Math.max(-1,Math.min(1,-error*2.2)),v>want+2,settings,rects,bounds,people);
}

/**
 * How fast the police lose a driving player, as a multiple of the usual cool-down: not at all with a pursuer close,
 * three times as fast once every pursuer is far behind.
 */
export function escapeRate(nearestPursuer:number){return nearestPursuer<35?0:nearestPursuer>80?3:1;}

/** A road point a fair way from the player, out of the way, for a fresh patrol car to come in from. */
export function patrolEntry(graph:RoadGraph,player:Point,clear:(p:CarPose)=>boolean,near=55,far=95):CarPose|undefined{
 let best:CarPose|undefined,bd=Infinity;
 for(const [i,p] of graph.nodes.entries()){const d=distance(p,player),score=Math.abs(d-(near+far)/2);if(d<near||d>far||score>=bd||!graph.links[i].length)continue;
  // Facing along the road, towards whichever neighbour brings it nearer the player.
  const toward=graph.links[i].map(j=>graph.nodes[j]).sort((a,b)=>distance(a,player)-distance(b,player))[0],pose={x:p.x,z:p.z,yaw:Math.atan2(toward.x-p.x,toward.z-p.z)};
  if(clear(pose)){bd=score;best=pose;}}
 return best;
}
