/**
 * Driving routes through a set. A vehicle leaves the way it faces and keeps clear of walls, furniture, parked props and
 * water by its own half-width. Where the set marks roads it keeps to them, and on a road wide enough for two lanes it
 * keeps to the right-hand lane, near the lane's middle, crossing over only to turn. Corners become curves as wide as the
 * vehicle's turning circle and the space around them allow. Given the vehicle's length too, its whole body is kept
 * clear on bends and turns, easing through narrow gaps down their middle, and it stops short where it wouldn't fit.
 */
import type {LocationMap,Rect} from './spatial-types';
import {routeLength,type Point} from './route-planner';

const CELL=.25,MARGIN=20,BUCKET=4,BODY_MARGIN=.2;
/** Anything a vehicle can't pass: between a kerb's height and a van's roof (overpasses and sign gantries pass overhead). */
const blocks=(o:{bottom:number;top:number})=>o.bottom<2.4&&o.top>.25;
/** Extra cost per metre off the road, and on the wrong side of it. */
const OFF_ROAD=3,WRONG_SIDE=4,OFF_LANE=.8;

interface Road {rect:Rect;along:'x'|'z';width:number}
export interface DriveStart {x:number;z:number;yaw:number}
export interface DrivePlan {points:Point[];length:number;moved:boolean}
export interface DriveOptions {
 /** How far the vehicle's middle keeps from anything in the way (metres): half its width and a margin. */
 clearance:number;
 /** The widest curve a corner gets (metres). */
 radius:number;
 /** Half the vehicle's width and length (metres): its whole body is kept clear on bends, not only its middle. */
 body?:{halfWidth:number;halfLength:number};
}

/** The vehicle's whole body, a rectangle round its middle turned with its heading, against everything it can't pass. */
export class Body {
 private buckets=new Map<number,Rect[]>();
 constructor(map:LocationMap,area:Rect,readonly halfWidth:number,readonly halfLength:number){
  const reach=Math.hypot(halfWidth,halfLength),near=(r:Rect)=>r[2]>area[0]-reach&&r[0]<area[2]+reach&&r[3]>area[1]-reach&&r[1]<area[3]+reach;
  for(const r of [...map.obstacles.filter(blocks).map(o=>o.bounds),...map.water])if(near(r))
   for(let j=Math.floor(r[1]/BUCKET);j<=Math.floor(r[3]/BUCKET);j++)for(let i=Math.floor(r[0]/BUCKET);i<=Math.floor(r[2]/BUCKET);i++){
    const k=i*65536+j;let list=this.buckets.get(k);if(!list)this.buckets.set(k,list=[]);list.push(r);}
 }
 /** Whether the body at p, heading `heading` radians (0 along +z), overlaps anything. */
 hits(p:Point,heading:number){
  const ux=Math.sin(heading),uz=Math.cos(heading),hl=this.halfLength,hw=this.halfWidth;
  const ex=Math.abs(ux)*hl+Math.abs(uz)*hw,ez=Math.abs(uz)*hl+Math.abs(ux)*hw,seen=new Set<Rect>();
  for(let j=Math.floor((p.z-ez)/BUCKET);j<=Math.floor((p.z+ez)/BUCKET);j++)for(let i=Math.floor((p.x-ex)/BUCKET);i<=Math.floor((p.x+ex)/BUCKET);i++)
   for(const r of this.buckets.get(i*65536+j)??[]){
    if(seen.has(r))continue;seen.add(r);
    const rx=(r[2]-r[0])/2,rz=(r[3]-r[1])/2,dx=(r[0]+r[2])/2-p.x,dz=(r[1]+r[3])/2-p.z;
    // Separated along either set axis, or along the body's length or width: no overlap.
    if(Math.abs(dx)>=rx+ex||Math.abs(dz)>=rz+ez)continue;
    if(Math.abs(dx*ux+dz*uz)>=hl+rx*Math.abs(ux)+rz*Math.abs(uz))continue;
    if(Math.abs(dx*uz-dz*ux)>=hw+rx*Math.abs(uz)+rz*Math.abs(ux))continue;
    return true;
   }
  return false;
 }
}

/** How far each spot is from the nearest thing a vehicle can't pass, for easing a route into the middle of a gap. */
class Clearance {
 readonly w:number;readonly h:number;private d:Float32Array;
 constructor(readonly box:Rect,map:LocationMap){
  this.w=Math.max(1,Math.ceil((box[2]-box[0])/CELL));this.h=Math.max(1,Math.ceil((box[3]-box[1])/CELL));
  const d=this.d=new Float32Array(this.w*this.h).fill(1e9),land=map.land.bounds;
  for(let j=0;j<this.h;j++)for(let i=0;i<this.w;i++){const x=box[0]+(i+.5)*CELL,z=box[1]+(j+.5)*CELL;if(x<land[0]||x>land[2]||z<land[1]||z>land[3])d[j*this.w+i]=0;}
  for(const r of [...map.obstacles.filter(blocks).map(o=>o.bounds),...map.water]){
   const a=Math.max(0,Math.floor((r[0]-box[0])/CELL)),b=Math.max(0,Math.floor((r[1]-box[1])/CELL)),c=Math.min(this.w-1,Math.floor((r[2]-box[0])/CELL)),e=Math.min(this.h-1,Math.floor((r[3]-box[1])/CELL));
   for(let j=b;j<=e;j++)for(let i=a;i<=c;i++)d[j*this.w+i]=0;}
  // Two chamfer passes: distances in metres, near enough to Euclidean.
  const D=CELL*Math.SQRT2,w=this.w;
  for(let j=0;j<this.h;j++)for(let i=0;i<w;i++){const k=j*w+i;let v=d[k];
   if(i>0)v=Math.min(v,d[k-1]+CELL);if(j>0){v=Math.min(v,d[k-w]+CELL);if(i>0)v=Math.min(v,d[k-w-1]+D);if(i<w-1)v=Math.min(v,d[k-w+1]+D);}d[k]=v;}
  for(let j=this.h-1;j>=0;j--)for(let i=w-1;i>=0;i--){const k=j*w+i;let v=d[k];
   if(i<w-1)v=Math.min(v,d[k+1]+CELL);if(j<this.h-1){v=Math.min(v,d[k+w]+CELL);if(i<w-1)v=Math.min(v,d[k+w+1]+D);if(i>0)v=Math.min(v,d[k+w-1]+D);}d[k]=v;}
 }
 private at(i:number,j:number){i=Math.max(0,Math.min(this.w-1,i));j=Math.max(0,Math.min(this.h-1,j));return this.d[j*this.w+i];}
 /** The way to more room from p, as a unit vector, or undefined on a flat spot. */
 uphill(p:Point):Point|undefined{
  const i=Math.floor((p.x-this.box[0])/CELL),j=Math.floor((p.z-this.box[1])/CELL),gx=this.at(i+1,j)-this.at(i-1,j),gz=this.at(i,j+1)-this.at(i,j-1),l=Math.hypot(gx,gz);
  return l>1e-6?{x:gx/l,z:gz/l}:undefined;
 }
}

class Grid {
 readonly w:number;readonly h:number;readonly free:Uint8Array;readonly road:Int16Array;
 constructor(readonly box:Rect,map:LocationMap,clearance:number,readonly roads:Road[]){
  this.w=Math.max(1,Math.ceil((box[2]-box[0])/CELL));this.h=Math.max(1,Math.ceil((box[3]-box[1])/CELL));
  this.free=new Uint8Array(this.w*this.h);this.road=new Int16Array(this.w*this.h).fill(-1);
  const land=map.land.bounds;
  for(let j=0;j<this.h;j++)for(let i=0;i<this.w;i++){const p=this.centre(i,j),k=j*this.w+i;
   this.free[k]=p.x>=land[0]+clearance&&p.x<=land[2]-clearance&&p.z>=land[1]+clearance&&p.z<=land[3]-clearance?1:0;
   this.road[k]=roads.findIndex(r=>p.x>=r.rect[0]&&p.x<=r.rect[2]&&p.z>=r.rect[1]&&p.z<=r.rect[3]);}
  const fill=(r:Rect,grow:number)=>{
   const [a,b]=this.cell(r[0]-grow,r[1]-grow),[c,d]=this.cell(r[2]+grow,r[3]+grow);
   for(let j=Math.max(0,b);j<=Math.min(this.h-1,d);j++)for(let i=Math.max(0,a);i<=Math.min(this.w-1,c);i++){
    const p=this.centre(i,j),dx=Math.max(r[0]-p.x,0,p.x-r[2]),dz=Math.max(r[1]-p.z,0,p.z-r[3]);
    if(dx*dx+dz*dz<=grow*grow)this.free[j*this.w+i]=0;}
  };
  for(const o of map.obstacles)if(blocks(o))fill(o.bounds,clearance);
  for(const w of map.water)fill(w,clearance);
 }
 centre(i:number,j:number):Point{return{x:this.box[0]+(i+.5)*CELL,z:this.box[1]+(j+.5)*CELL};}
 cell(x:number,z:number):[number,number]{return[Math.floor((x-this.box[0])/CELL),Math.floor((z-this.box[1])/CELL)];}
 open(i:number,j:number){return i>=0&&j>=0&&i<this.w&&j<this.h&&this.free[j*this.w+i]===1;}
 clear(p:Point){const [i,j]=this.cell(p.x,p.z);return this.open(i,j);}
 roadAt(p:Point){const [i,j]=this.cell(p.x,p.z);return i>=0&&j>=0&&i<this.w&&j<this.h?this.road[j*this.w+i]:-1;}
 /**
  * The extra cost per metre of driving through p heading (dx, dz): off the road, on the wrong side of a two-lane road
  * (driving on the right), or away from the middle of the lane. Crossing a road costs nothing extra.
  */
 penalty(p:Point,dx:number,dz:number,along=.5){
  if(!this.roads.length)return 0;
  const n=this.roadAt(p);if(n<0)return OFF_ROAD;
  const r=this.roads[n],l=Math.hypot(dx,dz)||1,a=(r.along==='x'?dx:dz)/l;
  if(Math.abs(a)<along||r.width<5)return 0;
  // Driving along +x the right-hand side is +z; along +z it is -x.
  const centre=r.along==='x'?(r.rect[1]+r.rect[3])/2:(r.rect[0]+r.rect[2])/2,off=r.along==='x'?(p.z-centre)*Math.sign(a):(centre-p.x)*Math.sign(a);
  return off<0?WRONG_SIDE:OFF_LANE*Math.abs(off-r.width/4)/(r.width/4);
 }
 /** A straight drive from a to b stays clear, on the road where it starts and ends on one, and on its right side while it runs along it (turning, it may cross the middle). */
 drives(a:Point,b:Point){
  const l=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(l/(CELL*.4)),dx=b.x-a.x,dz=b.z-a.z,onRoad=this.roads.length>0&&this.roadAt(a)>=0&&this.roadAt(b)>=0;
  for(let k=1;k<n;k++){const t=k/n,p={x:a.x+dx*t,z:a.z+dz*t};if(!this.clear(p))return false;
   if(onRoad&&this.penalty(p,dx,dz,.9)>=OFF_ROAD)return false;}
  return true;
 }
 nearest(p:Point):[number,number]|undefined{
  const [ci,cj]=this.cell(p.x,p.z);let best:[number,number]|undefined,bestD=Infinity;
  for(let r=0;r<Math.max(this.w,this.h);r++){
   for(let j=cj-r;j<=cj+r;j++)for(let i=ci-r;i<=ci+r;i++){
    if(Math.max(Math.abs(i-ci),Math.abs(j-cj))!==r||!this.open(i,j))continue;
    const c=this.centre(i,j),d=Math.hypot(c.x-p.x,c.z-p.z);if(d<bestD){bestD=d;best=[i,j];}}
   if(best&&r*CELL>bestD+CELL)break;
  }
  return best;
 }
}

/** 8-way A* where each step costs its length, more off the road or on its wrong side. */
function search(g:Grid,s:[number,number],e:[number,number]):[number,number][]|undefined{
 const n=g.w*g.h,cost=new Float32Array(n).fill(Infinity),from=new Int32Array(n).fill(-1),done=new Uint8Array(n);
 const goal=e[1]*g.w+e[0],H=(k:number)=>Math.hypot(k%g.w-e[0],Math.floor(k/g.w)-e[1]);
 const heap:number[][]=[],push=(f:number,k:number)=>{heap.push([f,k]);let i=heap.length-1;while(i){const p=(i-1)>>1;if(heap[p][0]<=heap[i][0])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;}};
 const pop=()=>{const top=heap[0],last=heap.pop()!;if(heap.length){heap[0]=last;let i=0;for(;;){const l=2*i+1,r=l+1;let m=i;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===i)break;[heap[m],heap[i]]=[heap[i],heap[m]];i=m;}}return top;};
 const start=s[1]*g.w+s[0];cost[start]=0;push(H(start),start);
 while(heap.length){const [,k]=pop();if(done[k])continue;done[k]=1;if(k===goal)break;
  const i=k%g.w,j=Math.floor(k/g.w);
  for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){if(!di&&!dj)continue;const a=i+di,b=j+dj;
   if(!g.open(a,b)||(di&&dj&&(!g.open(i+di,j)||!g.open(i,j+dj))))continue;
   const q=b*g.w+a,len=di&&dj?Math.SQRT2:1,c=cost[k]+len*(1+g.penalty(g.centre(a,b),di,dj));
   if(c<cost[q]){cost[q]=c;from[q]=k;push(c+H(q),q);}}}
 if(!done[goal])return undefined;
 const cells:[number,number][]=[];for(let k=goal;k>=0;k=from[k])cells.push([k%g.w,Math.floor(k/g.w)]);
 return cells.reverse();
}

/** Keep only the turning points: each goes straight on to the farthest point it can drive to directly. */
function pull(g:Grid,points:Point[]){
 const out=[points[0]];let i=0;
 while(i<points.length-1){let j=points.length-1;while(j>i+1&&!g.drives(points[i],points[j]))j--;out.push(points[j]);i=j;}
 return out;
}
/** Each corner becomes a curve, as wide as the turning circle and the space around it allow, sampled every half metre or so. */
function round(g:Grid,points:Point[],radius:number,body?:Body){
 if(points.length<3)return points;
 const out=[points[0]];
 for(let k=1;k<points.length-1;k++){
  const a=out[out.length-1],c=points[k],b=points[k+1],la=Math.hypot(c.x-a.x,c.z-a.z),lb=Math.hypot(b.x-c.x,b.z-c.z);
  // How far back from the corner the curve starts for this radius: the sharper the corner, the further.
  const ua={x:(a.x-c.x)/la,z:(a.z-c.z)/la},ub={x:(b.x-c.x)/lb,z:(b.z-c.z)/lb},cos=Math.max(-.999,Math.min(.999,ua.x*ub.x+ua.z*ub.z)),half=Math.acos(cos)/2;
  let back=Math.min(radius/Math.tan(half),la*(k===1?.9:.5),lb*(k===points.length-2?.9:.5)),curve:Point[]|undefined;
  for(;back>.1;back*=.7){
   const p={x:c.x+ua.x*back,z:c.z+ua.z*back},q={x:c.x+ub.x*back,z:c.z+ub.z*back},pts:Point[]=[],steps=Math.max(4,Math.ceil(back*2/.5));
   for(let s=0;s<=steps;s++){const t=s/steps,u=1-t;pts.push({x:u*u*p.x+2*u*t*c.x+t*t*q.x,z:u*u*p.z+2*u*t*c.z+t*t*q.z});}
   if(pts.every((x,i)=>!i||g.clear(x)&&g.drives(pts[i-1],x)&&!body?.hits(x,Math.atan2(x.x-pts[i-1].x,x.z-pts[i-1].z)))){curve=pts;break;}
  }
  out.push(...(curve??[c]));
 }
 out.push(points[points.length-1]);
 return out;
}

/**
 * Eases the whole route into flowing curves: points every half metre, each drawn towards the middle of its neighbours
 * over many passes, so a turn spreads into one arc instead of a short bend between straights. A point only moves where
 * the vehicle still fits and, on a road, stays on it and on the right side of it. With the vehicle's `body`, a point
 * where its corners would clip something (cutting a bend past a post, say) moves sideways until they don't. The first two
 * points (the way the vehicle faces) and the last stay put.
 */
function smooth(g:Grid,points:Point[],body?:Body,room?:Clearance,passes=60){
 const total=routeLength(points),n=Math.max(2,Math.round(total/.5)),out:Point[]=[];
 for(let k=0,i=1,walked=0;k<=n;k++){const d=total*k/n;
  while(i<points.length-1&&walked+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z)<d){walked+=Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z);i++;}
  const a=points[i-1],b=points[i],l=Math.hypot(b.x-a.x,b.z-a.z)||1,t=Math.min(1,(d-walked)/l);out.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});}
 // A vehicle parked against something, or stopping against it, can't help that within a length of either end.
 const facing=(a:Point,c:Point)=>Math.atan2(c.x-a.x,c.z-a.z),step=total/n,length=body?2*body.halfLength:0,last=out.length-1;
 const fromStuck=!!body?.hits(out[0],facing(out[0],out[1])),toStuck=!!body?.hits(out[last],facing(out[last-1],out[last]));
 const guarded=(i:number)=>!!body&&!(fromStuck&&i*step<length)&&!(toStuck&&(last-i)*step<length);
 for(let pass=0;pass<passes;pass++)for(let i=2;i<last;i++){
  const a=out[i-1],c=out[i+1],p=out[i],h=facing(a,c),guard=guarded(i);
  // The body faces as the film turns it (see along in route-planner.ts): mostly towards the route a little ahead.
  const fits=(q:Point)=>{const u=unit(a,q),v=unit(q,c);return!body!.hits(q,Math.atan2(.45*v.x+.1*u.x,.45*v.z+.1*u.z));};
  if(guard&&!fits(p)){
   // Towards more room, across the way it's going, a little each pass: through a gap, that's its middle.
   const up=room!.uphill(p),side={x:Math.cos(h),z:-Math.sin(h)},across=up&&up.x*side.x+up.z*side.z;
   if(across){const q={x:p.x+side.x*Math.sign(across)*.05,z:p.z+side.z*Math.sign(across)*.05};if(g.clear(q))out[i]=q;}
   continue;
  }
  const q={x:p.x+((a.x+c.x)/2-p.x)*.5,z:p.z+((a.z+c.z)/2-p.z)*.5};
  if(!g.clear(q))continue;
  if(g.roads.length&&g.roadAt(p)>=0&&g.penalty(q,c.x-a.x,c.z-a.z,.97)>=OFF_ROAD)continue;
  if(guard&&!fits(q))continue;
  out[i]=q;
 }
 // Straight runs need only their ends.
 return out.filter((p,i)=>{if(!i||i===out.length-1)return true;const a=out[i-1],b=out[i+1],h1=Math.atan2(p.x-a.x,p.z-a.z),h2=Math.atan2(b.x-p.x,b.z-p.z);return Math.abs(Math.atan2(Math.sin(h2-h1),Math.cos(h2-h1)))>.004;});
}

/** Points every `step` metres along a route, with its ends. */
function resample(points:Point[],step:number){
 const total=routeLength(points),n=Math.max(1,Math.round(total/step)),out:Point[]=[];
 for(let k=0,i=1,walked=0;k<=n;k++){const d=total*k/n;
  while(i<points.length-1&&walked+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z)<d){walked+=Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z);i++;}
  const a=points[i-1],b=points[i],l=Math.hypot(b.x-a.x,b.z-a.z)||1,t=Math.min(1,(d-walked)/l);out.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});}
 return out;
}
const unit=(a:Point,b:Point)=>{const l=Math.hypot(b.x-a.x,b.z-a.z)||1;return{x:(b.x-a.x)/l,z:(b.z-a.z)/l};};
/** How much a route turns at point i (radians). */
const straightness=(l:Point[],i:number)=>{const a=l[i-1],p=l[i],b=l[i+1],h1=Math.atan2(p.x-a.x,p.z-a.z),h2=Math.atan2(b.x-p.x,b.z-p.z);return Math.abs(Math.atan2(Math.sin(h2-h1),Math.cos(h2-h1)));};

const roadsOf=(map:LocationMap):Road[]=>map.regions.filter(r=>r.kind==='road').map(r=>{const wx=r.bounds[2]-r.bounds[0],wz=r.bounds[3]-r.bounds[1];return{rect:r.bounds,along:wx>=wz?'x':'z',width:Math.min(wx,wz)};});

/**
 * A U-turn to the left (driving on the right) or else to the right: driving on ahead to the first place the whole turning
 * circle fits, then round it. Its points from `from` to where it comes out facing back, or undefined if it never fits.
 */
function uTurn(g:Grid,fine:Grid,from:Point,dir:Point,radius:number,body?:Body):Point[]|undefined{
 const left={x:dir.z,z:-dir.x},onRoad=g.roads.length>0&&g.roadAt(from)>=0;
 // On a road, first look for a place where the whole turn stays on it (a junction or a wider stretch).
 for(const keep of onRoad?[true,false]:[false])for(const r of [radius,radius*.75])for(let d=0;d<=40;d+=1){
  const p={x:from.x+dir.x*d,z:from.z+dir.z*d};if(d&&!fine.drives(from,p))break;
  for(const side of [1,-1]){
   const c={x:p.x+left.x*side*r,z:p.z+left.z*side*r},arc:Point[]=[];
   for(let k=0;k<=16;k++){const t=k/16*Math.PI;arc.push({x:c.x-left.x*side*r*Math.cos(t)+dir.x*r*Math.sin(t),z:c.z-left.z*side*r*Math.cos(t)+dir.z*r*Math.sin(t)});}
   if(arc.every((q,i)=>g.clear(q)&&(!keep||g.roadAt(q)>=0)&&(!i||fine.drives(arc[i-1],q)&&!body?.hits(q,Math.atan2(q.x-arc[i-1].x,q.z-arc[i-1].z)))))return[from,...(d?[p]:[]),...arc.slice(1)];
  }
 }
 return undefined;
}

/**
 * A driving route from a vehicle's place and heading to `to`. Undefined when there is no way through. A goal inside
 * something is moved to the nearest place the vehicle fits. A goal behind the vehicle takes a U-turn where there's room.
 */
export function planDrive(map:LocationMap,from:DriveStart,to:Point,options:DriveOptions):DrivePlan|undefined{
 const a=from.yaw*Math.PI/180,dir={x:Math.sin(a),z:Math.cos(a)},reach={x:from.x+dir.x*45,z:from.z+dir.z*45},m=map.bounds;
 const area:Rect=[Math.max(m[0],Math.min(from.x,to.x,reach.x)-MARGIN),Math.max(m[1],Math.min(from.z,to.z,reach.z)-MARGIN),Math.min(m[2],Math.max(from.x,to.x,reach.x)+MARGIN),Math.min(m[3],Math.max(from.z,to.z,reach.z)+MARGIN)];
 const roads=roadsOf(map),g=new Grid(area,map,options.clearance,roads),fine=new Grid(area,map,options.clearance*.8,roads);
 let goal=to,moved=false;
 if(!g.clear(to)){const c=g.nearest(to);if(!c)return undefined;goal=g.centre(...c);moved=true;}
 /** From a place and heading: straight ahead first, then the cheapest way, its corners kept. */
 const leg=(at:Point,heading:Point):Point[]|undefined=>{
  let lead:Point=at;
  for(let d=options.radius;d>=.5;d-=.5){const p={x:at.x+heading.x*d,z:at.z+heading.z*d};if(fine.drives(at,p)&&g.clear(p)){lead=p;break;}}
  let start=lead;if(!g.clear(start)){const c=g.nearest(start);if(!c)return undefined;start=g.centre(...c);}
  const cells=search(g,g.cell(start.x,start.z),g.cell(goal.x,goal.z));
  if(!cells)return undefined;
  return[at,...pull(fine,[start,...cells.slice(1,-1).map(c=>g.centre(...c)),goal])].filter((p,i,list)=>!i||Math.hypot(p.x-list[i-1].x,p.z-list[i-1].z)>.05);
 };
 const body=options.body&&new Body(map,area,options.body.halfWidth+BODY_MARGIN,options.body.halfLength+BODY_MARGIN);
 let route=leg(from,dir);if(!route)return undefined;
 // Heading back the way it came after its first stretch: turn round first instead of on the spot.
 if(route.length>=3){const v={x:route[2].x-route[1].x,z:route[2].z-route[1].z},l=Math.hypot(v.x,v.z)||1;
  if((v.x*dir.x+v.z*dir.z)/l<-.35){const turn=uTurn(g,fine,from,dir,options.radius,body),end=turn?.[turn.length-1],back=end&&leg(end,{x:-dir.x,z:-dir.z});if(turn&&back)route=[...turn,...back.slice(1)];}}
 const points=smooth(fine,round(fine,route,options.radius,body).filter((p,i,list)=>!i||Math.hypot(p.x-list[i-1].x,p.z-list[i-1].z)>.01),body,body&&new Clearance(area,map));
 if(points.length<2)points.push(goal);
 // Stopping where the body doesn't fit (beside a parked car or a post): stop short, where it does and isn't mid-swerve.
 if(body){const at=(i:number)=>body.hits(points[i],Math.atan2(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
  if(points.length>2&&at(points.length-1)){const dense=resample(points,.25);let k=dense.length-1;while(k>1&&(body.hits(dense[k],Math.atan2(dense[k].x-dense[k-1].x,dense[k].z-dense[k-1].z))||straightness(dense,k-1)>.1))k--;
   if(k>1&&routeLength(dense.slice(0,k+1))>1){points.splice(0,points.length,...dense.slice(0,k+1).filter((_,i,l)=>i<2||i===l.length-1||straightness(l,i)>.004));moved=true;}}}
 const tidy=points.map(p=>({x:Math.round(p.x*1000)/1000,z:Math.round(p.z*1000)/1000}));
 return{points:tidy,length:routeLength(tidy),moved};
}
