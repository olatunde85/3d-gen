/** Walking routes through a set: around furniture, walls and water instead of straight through them. */
import type {LocationMap,Rect} from './spatial-types';

export interface Point {x:number;z:number}
export interface RoutePlan {
 /** World points from the start to the goal (the first is the start). */
 points:Point[];
 length:number;
 /** The goal was inside furniture or a wall, so the route ends at the nearest place a character can stand. */
 moved:boolean;
}
export interface RouteOptions {
 /** How far a walker keeps from furniture and walls (metres). */
 clearance?:number;
 /** When the start is inside furniture (a chair), the way the character faces: it steps out that way first. */
 facing?:number;
 /** End exactly at the goal even inside furniture (walking up to a chair to sit): the last step goes straight in. */
 exactGoal?:boolean;
}
/** Furniture a walker steps around: anything between the shins and the head. Rugs and overhead lamps are walked under or over. */
const blocks=(o:{bottom:number;top:number})=>o.bottom<1.6&&o.top>.13;
const CELL=.12,MARGIN=5;

class Grid {
 readonly w:number;readonly h:number;readonly free:Uint8Array;
 constructor(readonly box:Rect,map:LocationMap,radius:number){
  this.w=Math.max(1,Math.ceil((box[2]-box[0])/CELL));this.h=Math.max(1,Math.ceil((box[3]-box[1])/CELL));
  this.free=new Uint8Array(this.w*this.h);
  const land=map.land.bounds;
  for(let j=0;j<this.h;j++)for(let i=0;i<this.w;i++){const p=this.centre(i,j);
   this.free[j*this.w+i]=p.x>=land[0]+radius&&p.x<=land[2]-radius&&p.z>=land[1]+radius&&p.z<=land[3]-radius?1:0;}
  const fill=(r:Rect,grow:number)=>{
   const [a,b]=this.cell(r[0]-grow,r[1]-grow),[c,d]=this.cell(r[2]+grow,r[3]+grow);
   for(let j=Math.max(0,b);j<=Math.min(this.h-1,d);j++)for(let i=Math.max(0,a);i<=Math.min(this.w-1,c);i++){
    // Round the grown corners, so a route bends round a table's corner rather than a square box.
    const p=this.centre(i,j),dx=Math.max(r[0]-p.x,0,p.x-r[2]),dz=Math.max(r[1]-p.z,0,p.z-r[3]);
    if(dx*dx+dz*dz<=grow*grow)this.free[j*this.w+i]=0;}
  };
  for(const o of map.obstacles)if(blocks(o))fill(o.bounds,radius);
  for(const w of map.water)fill(w,radius);
 }
 centre(i:number,j:number):Point{return{x:this.box[0]+(i+.5)*CELL,z:this.box[1]+(j+.5)*CELL};}
 cell(x:number,z:number):[number,number]{return[Math.floor((x-this.box[0])/CELL),Math.floor((z-this.box[1])/CELL)];}
 open(i:number,j:number){return i>=0&&j>=0&&i<this.w&&j<this.h&&this.free[j*this.w+i]===1;}
 clear(p:Point){const [i,j]=this.cell(p.x,p.z);return this.open(i,j);}
 /** A straight walk from a to b stays clear. */
 sees(a:Point,b:Point){const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/(CELL*.4));
  for(let k=1;k<n;k++){const t=k/n;if(!this.clear({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}))return false;}return true;}
 /** The nearest free cell to p, searching outwards ring by ring. */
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

const box=(map:LocationMap,a:Point,b:Point):Rect=>{const m=map.bounds;
 return[Math.max(m[0],Math.min(a.x,b.x)-MARGIN),Math.max(m[1],Math.min(a.z,b.z)-MARGIN),Math.min(m[2],Math.max(a.x,b.x)+MARGIN),Math.min(m[3],Math.max(a.z,b.z)+MARGIN)];};

/** 8-way A* over free cells. */
function search(g:Grid,s:[number,number],e:[number,number]):[number,number][]|undefined{
 const n=g.w*g.h,cost=new Float32Array(n).fill(Infinity),from=new Int32Array(n).fill(-1),done=new Uint8Array(n);
 const goal=e[1]*g.w+e[0],H=(k:number)=>{const dx=Math.abs(k%g.w-e[0]),dz=Math.abs(Math.floor(k/g.w)-e[1]);return Math.max(dx,dz)+(Math.SQRT2-1)*Math.min(dx,dz);};
 // A binary heap of [priority, cell].
 const heap:number[][]=[],push=(f:number,k:number)=>{heap.push([f,k]);let i=heap.length-1;while(i){const p=(i-1)>>1;if(heap[p][0]<=heap[i][0])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;}};
 const pop=()=>{const top=heap[0],last=heap.pop()!;if(heap.length){heap[0]=last;let i=0;for(;;){const l=2*i+1,r=l+1;let m=i;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===i)break;[heap[m],heap[i]]=[heap[i],heap[m]];i=m;}}return top;};
 const start=s[1]*g.w+s[0];cost[start]=0;push(H(start),start);
 while(heap.length){const [,k]=pop();if(done[k])continue;done[k]=1;if(k===goal)break;
  const i=k%g.w,j=Math.floor(k/g.w);
  for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){if(!di&&!dj)continue;const a=i+di,b=j+dj;
   // No cutting a corner between two blocked cells.
   if(!g.open(a,b)||(di&&dj&&(!g.open(i+di,j)||!g.open(i,j+dj))))continue;
   const q=b*g.w+a,c=cost[k]+(di&&dj?Math.SQRT2:1);if(c<cost[q]){cost[q]=c;from[q]=k;push(c+H(q),q);}}}
 if(!done[goal])return undefined;
 const cells:[number,number][]=[];for(let k=goal;k>=0;k=from[k])cells.push([k%g.w,Math.floor(k/g.w)]);
 return cells.reverse();
}

/** Keep only the turning points: each point goes straight to the farthest one it can see. */
function pull(g:Grid,points:Point[]){
 const out=[points[0]];let i=0;
 while(i<points.length-1){let j=points.length-1;while(j>i+1&&!g.sees(points[i],points[j]))j--;out.push(points[j]);i=j;}
 return out;
}
/** Round each corner with a curve, as tight as the furniture around it needs. */
function round(g:Grid,points:Point[],free=0){
 if(points.length<3)return points;
 const out=[points[0]];
 for(let k=1;k<points.length-1;k++){
  const a=out[out.length-1],c=points[k],b=points[k+1],la=Math.hypot(c.x-a.x,c.z-a.z),lb=Math.hypot(b.x-c.x,b.z-c.z);
  let r=Math.min(.9,la*.5,lb*.5),curve:Point[]|undefined;
  for(;r>.05;r*=.6){
   const p={x:c.x+(a.x-c.x)*r/la,z:c.z+(a.z-c.z)*r/la},q={x:c.x+(b.x-c.x)*r/lb,z:c.z+(b.z-c.z)*r/lb},pts:Point[]=[];
   for(let t=0;t<=1.0001;t+=1/6){const u=1-t;pts.push({x:u*u*p.x+2*u*t*c.x+t*t*q.x,z:u*u*p.z+2*u*t*c.z+t*t*q.z});}
   if((k<=free||g.sees(a,p))&&pts.every((x,i)=>!i||g.sees(pts[i-1],x))){curve=pts;break;}
  }
  out.push(...(curve??[c]));
 }
 out.push(points[points.length-1]);
 return out;
}
const lengthOf=(p:Point[])=>p.reduce((s,q,i)=>i?s+Math.hypot(q.x-p[i-1].x,q.z-p[i-1].z):0,0);

/**
 * A walking route from `from` to `to` in a set. Searched with `clearance` from furniture, then straightened and its
 * corners rounded against a slightly closer margin, so it never brushes anything. Undefined when there is no way through.
 */
export function planRoute(map:LocationMap,from:Point,to:Point,options:RouteOptions={}):RoutePlan|undefined{
 const clearance=options.clearance??.34,area=box(map,from,to),g=new Grid(area,map,clearance),fine=new Grid(area,map,clearance*.7);
 const lead:Point[]=[from];let start:Point=from;
 // Standing up from a chair inside the furniture: step out in front of it, then find the way.
 if(!g.clear(from)){
  let out:Point|undefined;
  if(options.facing!==undefined){const a=options.facing*Math.PI/180;
   for(let d=.1;d<=1.6&&!out;d+=.05){const p={x:from.x+Math.sin(a)*d,z:from.z+Math.cos(a)*d};if(g.clear(p))out=p;}}
  if(!out){const c=g.nearest(from);if(!c)return undefined;out=g.centre(...c);}
  start=out;lead.push(out);
 }
 let goal=to,moved=false;
 if(!g.clear(to)){const c=g.nearest(to);if(!c)return undefined;goal=g.centre(...c);moved=!options.exactGoal;}
 const cells=search(g,g.cell(start.x,start.z),g.cell(goal.x,goal.z));
 if(!cells)return undefined;
 const raw=[start,...cells.slice(1,-1).map(c=>g.centre(...c)),goal];
 // The step out of a chair starts inside it, so that first stretch isn't checked.
 const pulled=pull(g,raw);if(options.exactGoal&&goal!==to)pulled.push(to);
 const points=round(fine,[...lead.slice(0,-1),...pulled],lead.length-1).filter((p,i,a)=>!i||Math.hypot(p.x-a[i-1].x,p.z-a[i-1].z)>.01);
 if(points.length<2)points.push(goal);
 const tidy=points.map(p=>({x:Math.round(p.x*1000)/1000,z:Math.round(p.z*1000)/1000}));
 return{points:tidy,length:lengthOf(tidy),moved};
}

/** A straight walk from a to b keeps `clearance` from the set's furniture and stays out of the water. */
export function straightClear(map:LocationMap,a:Point,b:Point,clearance=.2){
 const area:Rect=[Math.min(a.x,b.x)-1,Math.min(a.z,b.z)-1,Math.max(a.x,b.x)+1,Math.max(a.z,b.z)+1],g=new Grid(area,map,clearance);
 // Its first and last steps may be in a chair: sitting down and standing up.
 const l=Math.hypot(b.x-a.x,b.z-a.z),t=Math.min(.6,l/2)/(l||1),p={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},q={x:b.x+(a.x-b.x)*t,z:b.z+(a.z-b.z)*t};
 return g.sees(p,q)&&(l<=1.2||g.clear(p)&&g.clear(q));
}
/** The point `s` metres along a polyline, and the heading there (degrees, 0 = +Z), looking a little ahead. */
export function along(points:readonly Point[],s:number){
 const at=(d:number):Point=>{d=Math.max(0,d);
  for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],l=Math.hypot(b.x-a.x,b.z-a.z);if(d<=l||i===points.length-1){const t=l?Math.min(1,d/l):1;return{x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};}d-=l;}
  return points[points.length-1];};
 const total=lengthOf(points as Point[]),p=at(s);
 // The facing follows the route a step ahead, so the body turns into a bend before it reaches it.
 let ahead=at(Math.min(total,s+.45)),back=at(Math.max(0,s-.1));
 if(Math.hypot(ahead.x-back.x,ahead.z-back.z)<1e-3){back=at(Math.max(0,total-.5));ahead=at(total);}
 return{...p,heading:Math.atan2(ahead.x-back.x,ahead.z-back.z)*180/Math.PI,total};
}
export const routeLength=lengthOf;
