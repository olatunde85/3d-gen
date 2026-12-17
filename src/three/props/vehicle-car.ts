/**
 * Ara's closed cars: the coupe (modern sports car), saloon and muscle car, from one coachwork generator measured
 * around the seated rider. The SUV and pickup have their own squared-off bodywork (see vehicle-suv.ts).
 *
 * The lower body is a single smooth shell lofted around a plan outline: each station along the outline carries the
 * same side section (rocker, door, shoulder crease, rounded top), so the shoulder line wraps from the flanks into the
 * nose and tail. The bonnet and boot lid are height fields that share the shell's top edge, so there are no seams.
 * Wheel openings are cut from the section's lower edge and finished with a rolled lip and a dark liner. Lamps, grilles,
 * trim and liveries are laid on the shell in its own (along the outline, height) coordinates, so they wrap round
 * corners. The cabin is a roof and glass canopy over the shell's waist, with side panels around real window openings.
 */
import * as T from 'three';
import {buildRuggedCar} from './vehicle-suv';
import {VehicleKit,v,raceNumber,type V} from './vehicle-kit';

const clamp01=(x:number)=>Math.min(1,Math.max(0,x));
const smooth=(x:number)=>{const t=clamp01(x);return t*t*(3-2*t);};
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
/** Smooth, overshoot-free interpolation through knots (Fritsch–Carlson). */
function spline(knots:[number,number][]){
 const n=knots.length,xs=knots.map(k=>k[0]),ys=knots.map(k=>k[1]),d:number[]=[],m:number[]=[];
 for(let i=0;i<n-1;i++)d.push((ys[i+1]-ys[i])/(xs[i+1]-xs[i]));
 m[0]=d[0];m[n-1]=d[n-2];for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:(d[i-1]+d[i])/2;
 for(let i=0;i<n-1;i++){if(d[i]===0){m[i]=m[i+1]=0;continue;}const a=m[i]/d[i],b=m[i+1]/d[i],h=a*a+b*b;if(h>9){const t=3/Math.sqrt(h);m[i]=t*a*d[i];m[i+1]=t*b*d[i];}}
 return (x:number)=>{
  if(x<=xs[0])return ys[0];if(x>=xs[n-1])return ys[n-1];let i=0;while(x>xs[i+1])i++;
  const h=xs[i+1]-xs[i],t=(x-xs[i])/h,t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*ys[i]+(t3-2*t2+t)*h*m[i]+(-2*t3+3*t2)*ys[i+1]+(t3-t2)*h*m[i+1];
 };
}
type Kind='coupe'|'saloon'|'muscle';
/** Proportions in metres for a 1.8 m rider; heights that depend on the rider are filled in from the fit. */
interface Design{
 kind:Kind;half:number;waist:number;flareF:number;flareR:number;wheelR:number;tyreW:number;rimRatio:number;spokes:number;
 front:number;rear:number;endF:number;endR:number;cornerF:number;cornerR:number;squareF:number;squareR:number;
 sill:number;chin:number;tailBottom:number;noseTop:number;tailTop:number;
 /** Shell top edge along the side, as [z, height] knots. */
 rim:[number,number][];hood:[number,number][];deck:[number,number][];
 cowl:number;roofFront:number;roofRear:number;deckBase:number;roofHalf:number;roofCrown:number;
 /** Inset of the side section from the plan outline, by height through the section (0 at the bottom, 1 at the top edge). */
 section:[number,number][];
 /** The same for the nose: a raked face leaning back to the bonnet. */
 nose:[number,number][];
 /** A concave sweep along the doors, deepest ahead of the rear wheel: depth, and height through the section. */
 scoop?:{depth:number;q:number};
 doors:{front:number;rear:number}[];caliper?:string;
 /** Lowest roof height: a saloon keeps family headroom over the low seats. */
 minRoof:number;
}
function designFor(k:VehicleKit,variant?:'saloon'|'muscle'):Design{
 const s=k.fit.scale,H=k.fit.average('hip');
 const kind:Kind=variant??'coupe',hip=H.y/s,belt=hip+(kind==='saloon'?.52:kind==='muscle'?.47:.45);
 const wedge:[number,number][]=[[0,.055],[.08,.022],[.2,0],[.45,.014],[.7,.045],[.86,.08],[.95,.11],[1,.13]];
 const sportSection:[number,number][]=[[0,.075],[.05,.05],[.12,.04],[.17,.026],[.24,.016],[.34,.009],[.46,.003],[.58,0],[.68,.003],[.76,.011],[.81,.019],[.84,.03],[.89,.046],[.94,.064],[1,.085]];
 if(kind==='coupe')return {kind,half:.99,waist:.035,flareF:.02,flareR:.055,wheelR:.37,tyreW:.27,rimRatio:.8,spokes:10,front:1.64,rear:-1.42,endF:2.36,endR:-2.12,cornerF:.5,cornerR:.5,squareF:3.4,squareR:3.4,
  sill:.11,chin:.1,tailBottom:.2,noseTop:.57,tailTop:.85,minRoof:0,
  rim:[[-2.12,.86],[-1.8,.9],[-1.25,.935],[-.55,belt+.02],[.3,belt],[1.2,belt-.02],[1.64,.85],[2.05,.72],[2.36,.58]],
  hood:[[1.2,belt-.025],[1.64,.775],[2.05,.66],[2.36,.58]],deck:[[-2.12,.89],[-1.8,.925]],
  cowl:1.2,roofFront:.08,roofRear:-.72,deckBase:-1.8,roofHalf:.64,roofCrown:.05,section:sportSection,nose:wedge,scoop:{depth:.045,q:.42},doors:[{front:.9,rear:-.42}],caliper:'#c81f26'};
 if(kind==='muscle')return {kind,half:.99,waist:.02,flareF:.02,flareR:.055,wheelR:.37,tyreW:.28,rimRatio:.75,spokes:5,front:1.78,rear:-1.42,endF:2.5,endR:-2.12,cornerF:.4,cornerR:.36,squareF:4.4,squareR:4.4,
  sill:.12,chin:.12,tailBottom:.22,noseTop:.74,tailTop:.9,minRoof:0,
  rim:[[-2.12,.9],[-1.75,.93],[-1.2,.95],[-.5,belt+.02],[.3,belt],[1.1,belt-.01],[1.78,.86],[2.5,.76]],
  hood:[[1.1,belt],[1.78,.87],[2.5,.77]],deck:[[-2.12,.93],[-1.6,.95]],
  cowl:1.1,roofFront:.1,roofRear:-.75,deckBase:-1.6,roofHalf:.66,roofCrown:.04,
  section:[[0,.07],[.05,.045],[.12,.038],[.17,.025],[.26,.014],[.4,.004],[.55,0],[.7,.003],[.8,.008],[.86,.014],[.9,.026],[.95,.045],[1,.07]],nose:[[0,.05],[.1,.02],[.25,0],[.6,.008],[.85,.03],[1,.08]],doors:[{front:.9,rear:-.42}],caliper:'#2b2e33'};
 return {kind,half:.95,waist:.02,flareF:.012,flareR:.022,wheelR:.35,tyreW:.24,rimRatio:.74,spokes:5,front:1.58,rear:-1.6,endF:2.3,endR:-2.42,cornerF:.55,cornerR:.5,squareF:3.3,squareR:3.4,
  sill:.14,chin:.13,tailBottom:.25,noseTop:.72,tailTop:.98,minRoof:1.46,
  rim:[[-2.42,.98],[-1.9,1.01],[-1.3,belt+.03],[-.3,belt+.01],[.3,belt],[1.0,belt-.03],[1.58,.89],[2.05,.8],[2.3,.72]],
  hood:[[1.0,belt-.02],[1.58,.88],[2.05,.8],[2.3,.72]],deck:[[-2.42,1.0],[-2.25,1.03],[-1.85,1.03]],
  cowl:1.0,roofFront:.3,roofRear:-1.12,deckBase:-1.85,roofHalf:.64,roofCrown:.05,section:sportSection,nose:[[0,.05],[.1,.02],[.25,0],[.55,.008],[.8,.03],[.92,.06],[1,.09]],scoop:{depth:.012,q:.36},doors:[{front:.9,rear:-.45},{front:-.5,rear:-1.36}]};
}

/** The plan outline (right half) as a polyline from the tail centre to the nose centre, measured by length along it. */
class Outline{
 readonly x:number[]=[];readonly z:number[]=[];readonly u:number[]=[];readonly length:number;
 constructor(readonly d:Design){
  const N=1600;const halfAt=(z:number)=>d.half-d.waist*Math.exp(-(((z-(d.cowl+d.deckBase)/2)/1.1)**2))+d.flareF*Math.exp(-(((z-d.front)/.55)**2))+d.flareR*Math.exp(-(((z-d.rear)/.6)**2));
  for(let i=0;i<=N;i++){
   const t=i/N,z=d.endR+(d.endF-d.endR)*(.5-.5*Math.cos(Math.PI*t));
   const eF=clamp01((z-(d.endF-d.cornerF))/d.cornerF),eR=clamp01(((d.endR+d.cornerR)-z)/d.cornerR);
   const f=(1-eF**d.squareF)**(1/d.squareF)*(1-eR**d.squareR)**(1/d.squareR);
   this.x.push(halfAt(z)*f);this.z.push(z);
  }
  let u=0;this.u.push(0);for(let i=1;i<=N;i++){u+=Math.hypot(this.x[i]-this.x[i-1],this.z[i]-this.z[i-1]);this.u.push(u);}this.length=u;
 }
 /** Point and outward plan normal at length `u`. */
 at(u:number){
  const U=this.u;let lo=0,hi=U.length-1;u=Math.min(this.length,Math.max(0,u));while(hi-lo>1){const m=(lo+hi)>>1;if(U[m]<=u)lo=m;else hi=m;}
  const t=(u-U[lo])/Math.max(1e-9,U[hi]-U[lo]),x=lerp(this.x[lo],this.x[hi],t),z=lerp(this.z[lo],this.z[hi],t);
  const a=Math.max(0,lo-2),b=Math.min(U.length-1,hi+2),tx=this.x[b]-this.x[a],tz=this.z[b]-this.z[a],l=Math.hypot(tx,tz)||1;
  // On the centre line the surface faces straight ahead or back, so both halves meet without a crack.
  const w=Math.min(1,x/.04),nx=tz/l*w,nz=-tx/l,n=Math.hypot(nx,nz)||1;
  return {x,z,nx:nx/n,nz:nz/n};
 }
 /** Length along the side where it reaches `z` (the side runs monotonically front to back between the corners). */
 uAtZ(z:number){let lo=0,hi=this.length;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(this.at(m).z<z)lo=m;else hi=m;}return (lo+hi)/2;}
}

/** Geometry helpers: indexed grids with consistent outward winding. */
function gridGeometry(rows:V[][],flip=false){
 const p:number[]=[],uv:number[]=[],index:number[]=[],R=rows.length,C=rows[0].length;
 rows.forEach((row,i)=>row.forEach((q,j)=>{p.push(q.x,q.y,q.z);uv.push(j/(C-1),i/(R-1));}));
 for(let i=0;i<R-1;i++)for(let j=0;j<C-1;j++){const a=i*C+j,b=a+1,c=a+C,d=c+1;index.push(...(flip?[a,b,c,b,d,c]:[a,c,b,b,c,d]));}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index);geo.computeVertexNormals();return geo;
}
/** Mirror geometry across the car's centre plane (x = cx), keeping faces outward. */
function mirrored(geo:T.BufferGeometry,cx:number){
 const g=geo.clone(),P=g.getAttribute('position');for(let i=0;i<P.count;i++)P.setX(i,2*cx-P.getX(i));
 const I=g.index;if(I){for(let i=0;i<I.count;i+=3){const a=I.getX(i);I.setX(i,I.getX(i+2));I.setX(i+2,a);}}else{const n=P.count;for(let i=0;i<n;i+=3)for(const attr of Object.values(g.attributes)){for(let c=0;c<attr.itemSize;c++){const a=attr.getComponent(i,c);attr.setComponent(i,c,attr.getComponent(i+2,c));attr.setComponent(i+2,c,a);}}}
 g.computeVertexNormals();return g;
}

export function buildCoveredCar(k:VehicleKit,variant?:'saloon'|'muscle'){
 // The SUV and pickup have their own bodywork.
 if(k.fit.id==='suv'||k.fit.id==='pickup'){buildRuggedCar(k);return;}
 const d=designFor(k,variant),s=k.fit.scale,H=k.fit.average('hip'),driver=!k.fit.clip.id.includes('passenger'),cx=(driver?-.36:.36)*s,z0=H.z;
 const S=(x:number)=>x*s,P=(x:number,y:number,z:number)=>v(cx+x*s,y*s,z0+z*s);
 const sport=k.style.variant==='sport';
 const roofY=Math.max(d.minRoof,Math.max(...k.fit.samples.map(c=>c.headTop.y+.12*s))/s);
 const outline=new Outline(d),L=outline.length,rimSide=spline(d.rim),section=spline(d.section),noseSection=spline(d.nose),hoodY=spline(d.hood),deckY=spline(d.deck);
 const dRim=section(1),archR=d.wheelR+.035;
 // Materials beyond the kit's: polished chrome, gloss black trim, a soft cabin and brake calipers.
 const chrome=new T.MeshStandardMaterial({name:'Vehicle chrome',color:'#e6e9ec',roughness:.12,metalness:1});
 const gloss=new T.MeshPhysicalMaterial({name:'Vehicle gloss black',color:'#08090b',roughness:.18,metalness:.1,clearcoat:1,clearcoatRoughness:.05});
 const cabin=new T.MeshStandardMaterial({name:'Vehicle cabin',color:'#1d1f22',roughness:.85});
 const caliper=d.caliper?new T.MeshStandardMaterial({name:'Vehicle caliper',color:d.caliper,roughness:.35,metalness:.3}):k.dark;
 const plate=new T.MeshStandardMaterial({name:'Vehicle plate',color:'#eceee8',roughness:.45});
 k.glass.color.set('#141a1f');k.glass.opacity=.74;k.glass.roughness=0;k.glass.metalness=0;k.glass.envMapIntensity=1.4;
 const roofMat=sport?gloss:k.paint;

 // ---- Shell coordinates -------------------------------------------------------------------------------------------
 /** Station along the outline: point, normal, how far it faces forward/back, bottom and top edge heights. */
 const station=(u:number)=>{
  const o=outline.at(u),front=smooth((o.nz-.25)/.6),back=smooth((-o.nz-.25)/.6);
  const rim=lerp(lerp(rimSide(o.z),d.noseTop,front),d.tailTop,back);
  const bottom=lerp(lerp(d.sill,d.chin,front),d.tailBottom,back);
  // Wheel openings are cut from the flanks only, so the nose and tail wrap round in front of and behind the wheels.
  let low=bottom;const flank=smooth((Math.abs(o.nx)-.55)/.3);for(const axle of [d.front,d.rear])if(Math.abs(o.z-axle)<archR)low=Math.max(low,bottom+(d.wheelR+Math.sqrt(archR*archR-(o.z-axle)**2)-bottom)*flank);
  return {...o,front,back,rim,bottom,low:Math.min(low,rim-.06)};
 };
 /** How far the surface sits inside the plan outline at a station, `q` of the way up its section. */
 const insetAt=(st:ReturnType<typeof station>,q:number)=>{
  let inset=lerp(section(q),noseSection(q),st.front);
  if(d.scoop){const side=1-st.front-st.back,f=smooth((.75-st.z)/1.5)*smooth((st.z-(d.rear+archR+.03))/.1),wq=lerp(.07,.17,f);inset+=side*d.scoop.depth*f*Math.exp(-(((q-d.scoop.q-.04*f)/wq)**2));}
  return inset;
 };
 /** A point on the shell's right side at length `u` and height `y`, `off` metres proud of the surface. */
 const shell=(u:number,y:number,off=0)=>{const st=station(u),q=clamp01((y-st.bottom)/(st.rim-st.bottom)),inset=insetAt(st,q)-off;return P(st.x-st.nx*inset,y,st.z-st.nz*inset);};
 const uSide=(z:number)=>outline.uAtZ(z);

 // ---- Lower shell: both sides, bonnet and boot lid as one smooth mesh --------------------------------------------
 const breaks=[d.cowl,d.deckBase,d.front-archR,d.front+archR,d.rear-archR,d.rear+archR,...d.doors.flatMap(o=>[o.front,o.rear])].map(uSide);
 const us=[...Array.from({length:150},(_,i)=>L*(.5-.5*Math.cos(Math.PI*i/149))),...breaks].sort((a,b)=>a-b).filter((u,i,a)=>!i||u-a[i-1]>.004);
 // Both ends must reach the centre line exactly, or the halves leave a crack down the nose and tail.
 us[us.length-1]=L;
 const Q=[0,.03,.07,.12,.17,.23,.3,.38,.46,.54,.62,.69,.75,.79,.82,.845,.87,.9,.93,.96,.985,1];
 const sideRows:V[][]=[],rimIndex=Q.length+1;
 for(const u of us){
  const st=station(u),row:V[]=[],qb=clamp01((st.low-st.bottom)/(st.rim-st.bottom)),pt=(inset:number,y:number)=>P(st.x-st.nx*inset,y,st.z-st.nz*inset);
  const yAt=(q:number)=>st.bottom+q*(st.rim-st.bottom),db=insetAt(st,qb),dr=insetAt(st,1);
  row.push(pt(db+.05,st.low+.03),pt(db+.014,st.low));
  for(const q of Q){const qq=qb+(1-qb)*q;row.push(pt(insetAt(st,qq),yAt(qq)));}
  row.push(pt(dr+.05,st.rim-.012),pt(dr+.065,st.rim-.075));
  sideRows.push(row);
 }
 // Right side rows run tail to nose (+z) and up (+y): faces wind outward with the default order transposed.
 const positions:number[]=[],index:number[]=[],uvs:number[]=[],C=sideRows[0].length,N=sideRows.length;
 const push=(q:V,a:number,b:number)=>{positions.push(q.x,q.y,q.z);uvs.push(a,b);return positions.length/3-1;};
 const right=sideRows.map((row,i)=>row.map((q,j)=>push(q,i/(N-1),j/(C-1)))),left=sideRows.map((row,i)=>row.map((q,j)=>i===0||i===N-1?right[i][j]:push(v(2*cx-q.x,q.y,q.z),i/(N-1),j/(C-1))));
 // The halves share their nose and tail centre rows, so the normals there are averaged and leave no shading seam.
 for(let i=0;i<N-1;i++)for(let j=0;j<C-1;j++){
  const [a,b,c,e]=[right[i][j],right[i+1][j],right[i][j+1],right[i+1][j+1]],[a2,b2,c2,e2]=[left[i][j],left[i+1][j],left[i][j+1],left[i+1][j+1]];
  index.push(a,c,b,b,c,e,a2,b2,c2,b2,e2,c2);
 }
 // Bonnet and boot lid: height fields across the shell's top edge, crowned towards the centre line.
 const K=26,lid=(rows:number[],centre:(z:number)=>number)=>{
  let prev:number[]|undefined;
  for(const i of rows){
   const R=sideRows[i][rimIndex],xr=R.x-cx,z=R.z,y=R.y,top=Math.max(y,centre((z-z0)/s)*s),row=[left[i][rimIndex]];
   for(let c=1;c<=K;c++){const x=-xr+2*xr*c/(K+1),t=Math.min(1,Math.abs(x)/Math.max(1e-6,Math.abs(xr)));row.push(push(v(cx+x,y+(top-y)*(1-t**2.4),z),c/(K+1),i/(N-1)));}
   row.push(right[i][rimIndex]);
   if(prev)for(let c=0;c<=K;c++){const a=prev[c],b=prev[c+1],e=row[c],f=row[c+1];index.push(a,e,b,b,e,f);}
   prev=row;
  }
 };
 const hoodRows=us.map((u,i)=>[u,i]as const).filter(([u])=>outline.at(u).z>=d.cowl-1e-6).map(([,i])=>i);
 const deckRows=us.map((u,i)=>[u,i]as const).filter(([u])=>outline.at(u).z<=d.deckBase+1e-6).map(([,i])=>i);
 lid(hoodRows,hoodY);lid(deckRows,(z)=>deckY(z)+(d.kind==='coupe'?.025*smooth((z-d.endR)/.12)-.02*smooth((z-d.endR-.06)/.25):0));
 {const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geo.setIndex(index);geo.computeVertexNormals();k.mesh(geo,k.paint);}
 /** The bonnet surface at (x, z), for trim laid on it. */
 const hoodAt=(x:number,z:number,lidY:(z:number)=>number,off=0)=>{const u=uSide(z),st=station(u),xr=st.x-st.nx*insetAt(st,1),top=Math.max(st.rim,lidY(z)),t=Math.min(1,Math.abs(x)/xr);return P(x,st.rim+(top-st.rim)*(1-t**2.4)+off,z);};

 // Underbody, and dark liners inside every wheel opening.
 {const rows:V[][]=[];for(let i=0;i<=40;i++){const u=L*i/40,st=station(u),row:V[]=[];for(let j=0;j<=1;j++)row.push(P((j?1:-1)*(st.x-st.nx*.06),st.bottom+.006,st.z-st.nz*.06));rows.push(row);}k.mesh(gridGeometry(rows,true),k.rubber);}
 for(const axle of [d.front,d.rear])for(const side of [-1,1]){
  const u=uSide(axle),st=station(u),outer=st.x-st.nx*section(.3)-.012,depth=d.tyreW+.12;
  const liner=k.mesh(new T.CylinderGeometry(S(archR-.01),S(archR-.01),S(depth),28,1,true,-.35,Math.PI+.7),k.rubber);liner.material.side=T.DoubleSide;liner.rotation.z=Math.PI/2;liner.position.copy(P(side*(outer-depth/2),d.wheelR,axle));
 }

 // ---- Cabin canopy: windscreen, roof and rear glass over the waist ------------------------------------------------
 const ws=spline([[d.roofFront,roofY],[(d.roofFront+d.cowl)/2,lerp(roofY,rimSide(d.cowl),.5)+.05],[d.cowl,rimSide(d.cowl)]]);
 const bl=spline([[d.deckBase,rimSide(d.deckBase)],[(d.roofRear+d.deckBase)/2,lerp(roofY,rimSide(d.deckBase),.5)+.06],[d.roofRear,roofY]]);
 const topY=(z:number)=>z>=d.roofFront?ws(z):z<=d.roofRear?bl(z):roofY+.012*Math.sin(Math.PI*(z-d.roofRear)/(d.roofFront-d.roofRear));
 /** Glass line on the waist: just inboard of the shell's rolled top edge. */
 const baseX=(z:number)=>{const st=station(uSide(z));return st.x-st.nx*(dRim+.035);},baseY=(z:number)=>rimSide(z)-.015;
 const halfTop=(z:number)=>{
  if(z>=d.roofFront){const t=(d.cowl-z)/(d.cowl-d.roofFront);return lerp(baseX(d.cowl),d.roofHalf,clamp01(t)**.8);}
  if(z<=d.roofRear){const t=(d.roofRear-z)/(d.roofRear-d.deckBase);return lerp(d.roofHalf,baseX(d.deckBase)*.95,clamp01(t)**1.3);}
  return d.roofHalf*(1-.035*(((z-(d.roofFront+d.roofRear)/2)/((d.roofFront-d.roofRear)/2))**2));
 };
 const crownAt=(z:number)=>z>=d.roofFront?lerp(d.roofCrown,Math.max(0,hoodY(d.cowl)-rimSide(d.cowl)),clamp01((z-d.roofFront)/(d.cowl-d.roofFront))):z<=d.roofRear?lerp(d.roofCrown,Math.max(0,deckY(d.deckBase)-rimSide(d.deckBase)),clamp01((d.roofRear-z)/(d.roofRear-d.deckBase))):d.roofCrown;
 const sideX=(z:number,y:number)=>{const b=baseY(z),t=clamp01((y-b)/Math.max(1e-4,topY(z)-b));return baseX(z)+(halfTop(z)-baseX(z))*t**1.15;};
 {
  const zs:number[]=[];const add=(a:number,b:number,n:number)=>{for(let i=0;i<n;i++)zs.push(lerp(a,b,i/n));};
  add(d.cowl,d.roofFront,16);add(d.roofFront,d.roofRear,14);add(d.roofRear,d.deckBase,16);zs.push(d.deckBase);
  const Cc=34,rows=zs.map(z=>{const xr=halfTop(z),row:V[]=[];for(let c=0;c<=Cc;c++){const x=-xr+2*xr*c/Cc,t=Math.abs(x)/xr;row.push(P(x,topY(z)+crownAt(z)*(1-t**2.4),z));}
   // A rounded drip rail turns the canopy edge down onto the side panels.
   const r0=row[0],r1=row[Cc];row.unshift(P((r0.x-cx)/s-.004,(r0.y)/s-.018,z));row.push(P((r1.x-cx)/s+.004,(r1.y)/s-.018,z));return row;});
  // Split the canopy by region: glass with a black frit border, a painted (or black) roof, painted rear pillars.
  const iWsEnd=16,iRoofEnd=30,cols=rows[0].length;
  const region=(i:number,j:number)=>{
   const edge=j<=1||j>=cols-3;
   if(i<iWsEnd)return edge||i===0||i===iWsEnd-1?gloss:k.glass;
   if(i<iRoofEnd)return roofMat;
   const c=Math.abs((j-cols/2+.5)/(cols/2));if(c>.74)return k.paint;
   return c>.66||i===iRoofEnd||i>=zs.length-2?gloss:k.glass;
  };
  const buckets=new Map<T.Material,number[]>(),flat:number[]=[],uvs2:number[]=[];rows.forEach((row,i)=>row.forEach(q=>{flat.push(q.x,q.y,q.z);uvs2.push(0,i/(rows.length-1));}));
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<cols-1;j++){const m=region(i,j),a=i*cols+j,b=a+1,c=a+cols,e=c+1,list=buckets.get(m)??[];list.push(a,b,c,b,e,c);buckets.set(m,list);}
  for(const [m,list]of buckets){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(flat,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uvs2,2));geo.setIndex(list);geo.computeVertexNormals();k.mesh(geo,m);}
 }
 // Side panels from the waist to the roof edge, with the window openings cut out, projected onto the canopy's side.
 const openings=windowOpenings(d,{topY,baseY,roofY});
 {
  const outer=new T.Shape(),n=60;
  for(let i=0;i<=n;i++){const z=lerp(d.deckBase,d.cowl,i/n);if(i)outer.lineTo(z,baseY(z));else outer.moveTo(z,baseY(z));}
  for(let i=0;i<=n;i++){const z=lerp(d.cowl,d.deckBase,i/n);outer.lineTo(z,topY(z)-.001);}
  outer.closePath();for(const o of openings)outer.holes.push(new T.Path(o.getPoints(10)));
  const project=(geo:T.BufferGeometry,side:number,off:number)=>{const A=geo.getAttribute('position');for(let i=0;i<A.count;i++){const z=A.getX(i),y=A.getY(i),q=P(side*(sideX(z,y)+off),y,z);A.setXYZ(i,q.x,q.y,q.z);}
   if(side>0){const I=geo.index!;for(let i=0;i<I.count;i+=3){const a=I.getX(i);I.setX(i,I.getX(i+2));I.setX(i+2,a);}}geo.computeVertexNormals();return geo;};
  for(const side of [-1,1]){
   k.mesh(project(new T.ShapeGeometry(outer,12),side,0),k.paint);
   for(const o of openings){
    k.mesh(project(new T.ShapeGeometry(o,14),side,-.012),k.glass);
    const pts=o.getSpacedPoints(90).map(p=>P(side*(sideX(p.x,p.y)+.002),p.y,p.x));k.mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts,true),120,S(.009),6,true),d.kind==='saloon'?chrome:gloss);
   }
  }
 }

 // ---- Wheels -----------------------------------------------------------------------------------------------------
 for(const axle of [d.front,d.rear])for(const side of [-1,1]){
  const st=station(uSide(axle)),x=st.x-st.nx*section(.3)-.012-d.tyreW/2;
  const spin=carWheel(k,`Wheel_${axle===d.front?'front':'rear'}_${side}`,P(side*x,d.wheelR,axle),side,d,{chrome,caliper});
  k.updates.push((_,t)=>{spin.rotation.x=t/k.fit.clip.duration*Math.PI*6;});
 }

 // ---- Lamps, grilles and trim on the shell ---------------------------------------------------------------------
 /** A band on the shell between lengths u0..u1, its edges given as heights along it, mirrored to both sides (the
  * mirrored copy, on the car's right, in `mirrorMat`). */
 const band=(u0:number,u1:number,top:(t:number)=>number,bottom:(t:number)=>number,off:number,mat:T.Material,n=24,m=3,both=true,mirrorMat=mat)=>{
  const rows:V[][]=[];for(let i=0;i<=n;i++){const t=i/n,u=lerp(u0,u1,t),a=bottom(t),b=top(t),row:V[]=[];for(let j=0;j<=m;j++)row.push(shell(u,lerp(a,b,j/m),off));rows.push(row);}
  const geo=gridGeometry(rows,true);k.mesh(geo,mat);if(both)k.mesh(mirrored(geo,cx),mirrorMat);
 };
 const uNose=L,uTail=0,nose=(a:number)=>L-a;
 const rimAt=(u:number)=>station(u).rim,lowAt=(u:number)=>station(u).bottom;
 const cap=(t:number,w=.18)=>Math.sqrt(smooth(t/w)*smooth((1-t)/w));
 // Headlamps: a tapered sliver that wraps the front corner under the bonnet edge, with an LED brow and two lenses.
 const muscle=d.kind==='muscle',coupe=d.kind==='coupe',hu0=nose(muscle?.42:coupe?.3:.34),hu1=nose(muscle?.92:coupe?1.2:1.02),hh=muscle?.1:d.kind==='saloon'?.085:.085;
 const hTop=(t:number)=>rimAt(lerp(hu0,hu1,t))-.024,hBot=(t:number)=>hTop(t)-hh*(.5+.5*Math.sin(Math.PI*Math.min(1,t*1.25)))*cap(t,.1);
 band(hu0,hu1,hTop,hBot,.004,gloss,30,4);
 band(hu0,hu1,(t)=>hTop(t)-.008,(t)=>lerp(hTop(t),hBot(t),.75),.007,chrome,30,3);
 band(hu0,hu1,hTop,(t)=>hTop(t)-.012*cap(t,.06),.01,k.light,30,1);
 for(const [f0,f1]of muscle?[[.22,.36],[.5,.64]]:[[.2,.32],[.38,.5]])band(lerp(hu0,hu1,f0),lerp(hu0,hu1,f1),(t)=>lerp(hTop(lerp(f0,f1,t)),hBot(lerp(f0,f1,t)),.3),(t)=>lerp(hTop(lerp(f0,f1,t)),hBot(lerp(f0,f1,t)),.7),.011,k.light,6,1);
 // Indicators at the outer end of each headlamp; the shell's +x side is the car's left.
 {const f0=muscle?.7:.66,f1=muscle?.84:.8,at=(t:number,q:number)=>lerp(hTop(lerp(f0,f1,t)),hBot(lerp(f0,f1,t)),q);band(lerp(hu0,hu1,f0),lerp(hu0,hu1,f1),(t)=>at(t,.15),(t)=>at(t,.85),.011,k.indicatorLeft,6,1,true,k.indicatorRight);}
 // Grille and intakes: a wide lower mouth with slats, outer intakes and a splitter blade.
 const mouth=d.kind==='saloon'?.46:.5,cy=lowAt(uNose),mh=muscle?.3:d.kind==='saloon'?.2:.22;
 band(nose(mouth),uNose,(t)=>cy+.07+mh-.025*(1-cap(t*2,.25)),()=>cy+.07,.003,gloss,16,4);
 for(const f of [.25,.5,.75])band(nose(mouth-.02),uNose,()=>cy+.07+mh*f+.005,()=>cy+.07+mh*f-.005,.006,d.kind==='saloon'?chrome:k.dark,12,1);
 if(!muscle)band(nose(mouth+.08),nose(.92),(t)=>cy+.07+mh*(1-.35*t),()=>cy+.07,.003,gloss,12,3);
 band(nose(1.0),uNose,()=>cy+.03,()=>cy-.005,.02,gloss,20,1);
 if(muscle)band(nose(.4),uNose,()=>rimAt(uNose)-.035,()=>rimAt(uNose)-.2,.004,gloss,14,3);
 // Tail: a full-width light bar under the boot lip, wrapping into the corners, over a dark panel.
 const tu1=d.half*1.04,tTop=(t:number)=>rimAt(lerp(uTail,tu1,t))-.04;
 band(uTail,tu1,tTop,(t)=>tTop(t)-.11*cap(t*.5+.5,.05),.003,gloss,26,2);
 band(uTail,tu1,(t)=>tTop(t)-.02,(t)=>tTop(t)-(d.kind==='saloon'?.075:.05)*(1-.35*smooth((t-.75)/.25)),.006,k.tail,26,2);
 // Indicators and reversing lamps in the dark panel under the light bar.
 {const low=d.kind==='saloon'?.08:.058;band(lerp(uTail,tu1,.55),lerp(uTail,tu1,.75),(t)=>tTop(.55+.2*t)-low,(t)=>tTop(.55+.2*t)-low-.036,.007,k.indicatorLeft,8,1,true,k.indicatorRight);
  band(lerp(uTail,tu1,.3),lerp(uTail,tu1,.47),(t)=>tTop(.3+.17*t)-low,(t)=>tTop(.3+.17*t)-low-.036,.007,k.reverse,8,1);}
 // Lamp positions for the glow and the headlamp pools: one per side, front and back.
 {const fh=.35,hy=lerp(hTop(fh),hBot(fh),.5),h=shell(lerp(hu0,hu1,fh),hy,.06),t=shell(lerp(uTail,tu1,.62),tTop(.62)-.035,.05);
  k.group.userData.lamps={head:[h,v(2*cx-h.x,h.y,h.z)].map(p=>p.toArray()),tail:[t,v(2*cx-t.x,t.y,t.z)].map(p=>p.toArray())};}
 // Diffuser and exhausts.
 band(uTail,d.half*.8,()=>lowAt(uTail)+.13,()=>lowAt(uTail)-.01,.005,gloss,16,2);
 for(const off of d.kind==='saloon'?[.6]:[.48,.6]){const st=station(off),c=shell(off,lowAt(uTail)+.075,-.02);
  for(const side of [-1,1]){const at=v(side>0?c.x:2*cx-c.x,c.y,c.z),dir=v(side*st.nx,0,st.nz);
   const pipe=k.mesh(new T.CylinderGeometry(S(.036),S(.04),S(.1),20,1,true),chrome);pipe.material.side=T.DoubleSide;pipe.quaternion.setFromUnitVectors(v(0,1,0),dir);pipe.position.copy(at);
   const inner=k.mesh(new T.CircleGeometry(S(.032),16),k.rubber);inner.quaternion.setFromUnitVectors(v(0,0,1),dir);inner.position.copy(at).addScaledVector(dir,S(.02));}}
 // Side intakes ahead of the rear wheels on the coupe.
 if(d.kind==='coupe'){const a=uSide(d.rear+archR+.12),b=uSide(d.rear+archR+.62),y0=lowAt(a)+.25;band(a,b,(t)=>y0+.18*smooth(t*1.6),(t)=>y0+.02*t,.003,gloss,16,3);}
 // Plates front and back, with simple seven-segment registrations.
 for(const [u,front]of (d.kind==='coupe'||d.kind==='muscle'?[[uTail,false]]:[[uNose,true],[uTail,false]])as [number,boolean][]){
  const y=front?lowAt(u)+.16:rimAt(u)-.27;band(front?u-.26:u,front?u:u+.26,()=>y+.055,()=>y-.055,.012,plate,6,1);
  const c=shell(u,y,.014),reg=raceNumber(k,front?48:72,S(.07),k.rubber);reg.position.set(c.x,c.y,c.z);if(!front)reg.rotation.y=Math.PI;k.group.add(reg);
 }
 // Door shut lines, flush handles, sills and mirrors.
 for(const door of d.doors){
  for(const z of [door.front,door.rear]){const u=uSide(z);band(u-.0025,u+.0025,()=>rimAt(u)-.02,()=>station(u).low+.06,.0015,k.rubber,1,8);}
  const u=uSide(door.rear+.2);band(u,u+.15,()=>rimAt(u)-.075,()=>rimAt(u)-.1,.004,d.kind==='saloon'?chrome:gloss,4,1);
 }
 band(uSide(d.rear+archR+.02),uSide(d.front-archR-.02),()=>d.sill+.06,()=>d.sill-.005,.008,gloss,20,2);
 // Door mirrors: a slim black arm from the door top and a painted housing with its glass facing back.
 for(const side of [-1,1]){
  const z=d.cowl-.26,x0=baseX(z),y0=baseY(z)+.02,head=P(side*(x0+.19),y0+.1,z-.06);
  k.tube(P(side*(x0+.02),y0+.03,z-.02),P(side*(x0+.15),y0+.09,z-.05),S(.013),gloss);
  const housing=k.ellipsoid(head,v(S(.11),S(.055),S(.075)),k.paint);housing.rotation.y=-side*.1;
  const face=k.mesh(new T.CircleGeometry(1,24),chrome);face.scale.set(S(.095),S(.044),1);face.rotation.y=Math.PI;face.position.copy(head).add(v(0,0,S(-.072)));
 }
 // Cowl panel and wipers at the foot of the windscreen.
 {const rows:V[][]=[];for(let i=0;i<=1;i++){const z=d.cowl+i*.07,xr=baseX(z)-.02,row:V[]=[];for(let j=0;j<=20;j++){const x=-xr+2*xr*j/20;row.push(hoodAt(x,z,hoodY,.004));}rows.push(row);}k.mesh(gridGeometry(rows),gloss);}
 for(const x of [-.32,.22]){const a=hoodAt(x,d.cowl+.02,hoodY,.012),b=P(x+.42,topY(d.cowl-.08)+.01,d.cowl-.08);k.tube(a,b,S(.007),k.rubber);}
 k.mesh(new T.ConeGeometry(S(.03),S(.08),4),gloss).position.copy(P(0,roofY+.04,d.roofRear+.12));

 // ---- Cabin interior -------------------------------------------------------------------------------------------
 const seatY=Math.min(...k.fit.samples.map(c=>c.hip.y))/s-.085,floorY=Math.max(d.sill+.01,k.fit.lift/s);
 const cabinFront=d.cowl-.05,cabinRear=d.deckBase+.15,doorX=(z:number)=>baseX(z)-.09;
 /** Door cuts take everything outboard of this (see articulateDoors), so the dashboard stays inside it. */
 const innerX=Math.min(...d.doors.map(o=>Math.min(baseX(o.front),baseX(o.rear))))-.16;
 {const rows:V[][]=[];for(let i=0;i<=12;i++){const z=lerp(cabinRear,cabinFront,i/12),xr=doorX(z),row:V[]=[];for(let j=0;j<=1;j++)row.push(P((j*2-1)*xr,floorY,z));rows.push(row);}k.mesh(gridGeometry(rows),cabin);}
 for(const side of [-1,1]){
  // Door cards: from the waist cap down to the floor, with an armrest.
  const rows:V[][]=[];for(let i=0;i<=16;i++){const z=lerp(cabinRear,cabinFront,i/16),row:V[]=[];for(const y of [floorY,lerp(floorY,baseY(z),.55),baseY(z)-.05])row.push(P(side*(doorX(z)+(y>floorY?.025:0)),y,z));rows.push(row);}
  const geo=gridGeometry(rows,side<0);k.mesh(geo,k.seat);
  k.box(P(side*(doorX(.2)-.03),seatY+.27,.05),v(S(.08),S(.05),S(.7)),cabin);
 }
 // Dashboard: a swept shelf under the windscreen with a binnacle in front of the driver, and a console.
 {
  const hands=k.fit.average('left').add(k.fit.average('right')).multiplyScalar(.5),dashTop=Math.min(hands.y/s+.03,rimSide(d.cowl)-.0),dashBack=hands.z/s-z0/s+.24;
  const prof=new T.Shape();prof.moveTo(cabinFront,dashTop-.38);prof.lineTo(cabinFront,rimSide(d.cowl)-.02);prof.quadraticCurveTo(lerp(cabinFront,dashBack,.5),dashTop+.04,dashBack,dashTop);prof.quadraticCurveTo(dashBack-.1,dashTop-.12,dashBack-.04,dashTop-.38);prof.closePath();
  const w=innerX*2-.04,geo=new T.ExtrudeGeometry(prof,{depth:S(w),bevelEnabled:false,curveSegments:10});geo.scale(s,s,1);geo.rotateY(-Math.PI/2);geo.translate(cx+S(w/2),0,z0);k.mesh(geo,cabin);
  const bin=k.mesh(new T.CylinderGeometry(S(.17),S(.17),S(.36),20,1,true,-Math.PI/2,Math.PI),cabin);bin.material.side=T.DoubleSide;bin.rotation.z=Math.PI/2;bin.scale.set(1,1,.5);bin.position.copy(P(.36,dashTop-.02,dashBack-.05));
  const screen=k.box(P(-.02,dashTop+.03,dashBack-.06),v(S(.28),S(.12),S(.02)),gloss);screen.rotation.x=-.25;
  k.box(P(0,floorY+.16,(dashBack+(-.5))/2),v(S(.24),S(.26),S(dashBack+.5)),cabin);
 }
 const sportSeat=d.kind==='coupe'||d.kind==='muscle';
 for(const x of [-.36,.36])bucketSeat(k,P(x,seatY,0),sportSeat);
 // Headliner: the cabin's lining under the roof panel.
 k.box(P(0,roofY-.035,(d.roofFront+d.roofRear)/2),v(S(d.roofHalf*1.7),S(.02),S((d.roofFront-d.roofRear)*.92)),cabin);
 if(d.kind==='saloon'){
  k.box(P(0,seatY-.01,-.91),v(S(1.4),S(.12),S(.45)),k.seat);
  const back=k.box(P(0,seatY+.25,-1.18),v(S(1.4),S(.57),S(.11)),k.seat);back.rotation.x=-.1;
  for(const x of [-.44,0,.44])k.box(P(x,seatY+.62,-1.2),v(S(.27),S(.17),S(.1)),k.seat);
 }
 const wheel=k.steering(.18*s,28*Math.PI/180,driver?v():v(.72*s,0,0));
 if(!driver){k.updates.pop();wheel.position.set(.72*s,H.y+.27*s,z0+.43*s);wheel.rotation.x=-.45;}
 k.tube(v(driver?0:.72*s,H.y+.02*s,z0+.59*s),v(driver?0:.72*s,H.y+.2*s,z0+.48*s),.03*s,k.dark);

 // ---- Model extras ---------------------------------------------------------------------------------------------
 if(d.kind==='muscle'){
  // A raised bonnet scoop with a dark intake, and a ducktail spoiler.
  const z1=d.front-.05,z2=d.cowl-.1,rows:V[][]=[];for(let i=0;i<=10;i++){const z=lerp(z1,z2,i/10),hgt=.07*smooth(i/2.5),row:V[]=[];for(let j=0;j<=10;j++){const x=(j/10-.5)*.56,t=Math.abs(x)/.28;row.push(hoodAt(x,z,hoodY,hgt*(1-t**6)));}rows.push(row);}
  k.mesh(gridGeometry(rows,true),sport?gloss:k.paint);
  const mouth=hoodAt(0,z1+.01,hoodY);k.box(v(mouth.x,mouth.y+S(.035),mouth.z),v(S(.46),S(.05),S(.02)),gloss);
 }

 // ---- Liveries -------------------------------------------------------------------------------------------------
 const livery=k.style.livery;
 if(livery==='stripes'||livery==='racing'){
  const stripe=new T.MeshStandardMaterial({name:'Vehicle stripes',color:livery==='racing'?k.style.accentColor:'#f1f1ec',roughness:.3,metalness:.15});
  for(const [x0,x1]of [[-.2,-.07],[.07,.2]]){
   for(const [za,zb,lidY]of [[d.cowl+.02,d.endF-.01,hoodY],[d.endR+.02,d.deckBase,(z:number)=>deckY(z)]]as const){const rows:V[][]=[];for(let i=0;i<=24;i++){const z=lerp(za,zb,i/24),row:V[]=[];for(let j=0;j<=2;j++)row.push(hoodAt(lerp(x0,x1,j/2),z,lidY,.003));rows.push(row);}k.mesh(gridGeometry(rows),stripe);}
   const rows:V[][]=[];for(let i=0;i<=20;i++){const z=lerp(d.roofFront,d.roofRear,i/20),row:V[]=[];for(let j=0;j<=2;j++){const x=lerp(x0,x1,j/2),t=Math.abs(x)/halfTop(z);row.push(P(x,topY(z)+crownAt(z)*(1-t**2.4)+.003,z));}rows.push(row);}k.mesh(gridGeometry(rows,true),stripe);
  }
 }
 if(livery==='racing'||livery==='police'||livery==='taxi'||livery==='ambulance'){
  const white=new T.MeshStandardMaterial({name:'Vehicle roundel',color:'#f4f4f0',roughness:.4}),ink=new T.MeshStandardMaterial({name:'Vehicle number',color:'#16181b',roughness:.4});
  const door=d.doors[0],mid=(door.front+door.rear)/2,y=lerp(d.sill,rimSide(mid),.5);
  if(livery==='racing')for(const side of [-1,1]){
   const u=uSide(mid),c=shell(u,y,.006),st=station(u),roundel=k.mesh(new T.CircleGeometry(S(.2),32),white);roundel.position.set(side>0?c.x:2*cx-c.x,c.y,c.z);roundel.rotation.y=side*Math.PI/2;
   const number=raceNumber(k,k.style.number??7,S(.2),ink);const c2=shell(u,y,.012);number.position.set(side>0?c2.x:2*cx-c2.x,c2.y,c2.z);number.rotation.y=side*Math.PI/2;k.group.add(number);void st;
  }else{
   // A band along the doors: blue on police cars, red on ambulances, black and white checks on taxis.
   const color=livery==='police'?'#1c3f8f':livery==='ambulance'?'#c8202a':'#16181b',bandMat=new T.MeshStandardMaterial({name:'Vehicle band',color,roughness:.35});
   const a=uSide(d.rear+archR+.05),b=uSide(d.front-archR-.05);
   if(livery==='taxi'){const n=Math.round((b-a)/.13);for(let i=0;i<n;i++)for(const row of [0,1]){const u0=lerp(a,b,i/n),u1=lerp(a,b,(i+1)/n),yy=y+row*.07;band(u0,u1,()=>yy+.035,()=>yy-.035,.004,(i+row)%2?white:bandMat,2,1);}}
   else band(a,b,()=>y+.09,()=>y-.09,.004,bandMat,30,2);
   if(livery==='ambulance'){const u=uSide(d.rear+archR+.45),yy=rimSide(d.rear)-.12;band(u-.17,u+.17,()=>yy+.055,()=>yy-.055,.008,bandMat,4,1);band(u-.055,u+.055,()=>yy+.17,()=>yy-.17,.008,bandMat,2,2);}
  }
  const top=P(0,topY((d.roofFront+d.roofRear)/2)+crownAt(0),(d.roofFront+d.roofRear)/2);
  if(livery==='police'||livery==='ambulance'){
   k.box(v(top.x,top.y+S(.035),top.z),v(S(.95),S(.06),S(.22)),k.dark);
   for(const side of [-1,1])k.box(v(top.x+side*S(.24),top.y+S(.085),top.z),v(S(.42),S(.065),S(.2)),new T.MeshStandardMaterial({name:side<0?'Vehicle beacon red':'Vehicle beacon blue',color:side<0?'#e0262f':'#2a5be8',emissive:side<0?'#c0141c':'#1c46d8',emissiveIntensity:.9,roughness:.2}));
  }
  if(livery==='taxi'){
   k.box(v(top.x,top.y+S(.03),top.z),v(S(.5),S(.05),S(.2)),k.dark);
   k.box(v(top.x,top.y+S(.1),top.z),v(S(.46),S(.13),S(.16)),new T.MeshStandardMaterial({name:'Vehicle roof sign',color:'#f6d94a',emissive:'#a8860c',emissiveIntensity:.5,roughness:.3}));
  }
 }
 // Door cuts follow this car's openings (see articulateDoors): the front door's upper edge runs just ahead of its window.
 const frontWindow=openings[0].getPoints(12),ys=frontWindow.map(p=>p.y),yLo=Math.min(...ys),yHi=Math.max(...ys);
 const lo=frontWindow.filter(p=>p.y<yLo+.05).reduce((a,b)=>b.x>a.x?b:a),hi=frontWindow.filter(p=>p.y>yHi-.05).reduce((a,b)=>b.x>a.x?b:a);
 const nz=-(hi.y-lo.y),ny=hi.x-lo.x,len=Math.hypot(nz,ny),ahead=Math.min(...frontWindow.map(p=>(nz*p.x+ny*p.y)/len));
 k.group.userData.doorSpec={doors:d.doors.map((o,i)=>({front:z0+o.front*s,rear:z0+o.rear*s,bottom:(d.sill+.03)*s,top:(roofY-.04)*s,
  inner:innerX*s,hinge:station(uSide(o.front)).x*s,cx,
  // n·(z, y) >= d keeps a point behind and below the screen pillar.
  ...(i?{}:{pillar:{nz:nz/len,ny:ny/len,d:(ahead-.02)*s+(nz/len)*z0}})}))};
}

/** Window openings in side view (z along the car, y up). */
function windowOpenings(d:Design,c:{topY:(z:number)=>number;baseY:(z:number)=>number;roofY:number}){
 const rail=.06,sill=.035,pillar=.075,shapes:T.Shape[]=[];
 const zOnScreen=(y:number)=>{let lo=d.roofFront,hi=d.cowl;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(c.topY(m)>y)lo=m;else hi=m;}return (lo+hi)/2;};
 const zOnBack=(y:number)=>{let lo=d.deckBase,hi=d.roofRear;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(c.topY(m)>y)hi=m;else lo=m;}return (lo+hi)/2;};
 /** A window between zRear and the screen pillar (or zFront), following the roof edge, with rounded corners. */
 const pane=(zRear:number,zFront:number|undefined,rearSlant=0,r=.05)=>{
  const pts:[number,number][]=[];const yb=(z:number)=>c.baseY(z)+sill,yt=(z:number)=>c.topY(z)-rail;
  const zfTop=zFront??zOnScreen(c.roofY-rail)-pillar*.6,zfBottom=zFront??zOnScreen(c.baseY(d.cowl-.2)+sill+.02)-pillar;
  pts.push([zRear,yb(zRear)]);const n=8;for(let i=1;i<=n;i++){const z=lerp(zRear,zfBottom,i/n);pts.push([z,yb(z)]);}
  if(zFront===undefined)for(let i=1;i<n;i++){const y=lerp(yb(zfBottom),yt(zfTop),i/n);pts.push([zOnScreen(y+rail*.4)-pillar,y]);}
  for(let i=0;i<=n;i++){const z=lerp(zfTop,zRear+rearSlant,i/n);pts.push([z,Math.min(yt(z),c.roofY-rail)]);}
  const shape=new T.Shape();pts.forEach(([z,y],i)=>i?shape.lineTo(z,y):shape.moveTo(z,y));shape.closePath();return roundCorners(shape,r);
 };
 const [front,rearDoor]=d.doors;
 shapes.push(pane(front.rear+.04,undefined));
 if(rearDoor)shapes.push(pane(rearDoor.rear+.04,rearDoor.front-.05,0));
 const quarterFront=(rearDoor??front).rear-.05,yLow=c.baseY(quarterFront)+sill+.09;
 // A quarter light behind the last door, under the falling roof line.
 const zEnd=zOnBack(yLow+rail),shape=new T.Shape(),n=10;shape.moveTo(quarterFront,c.baseY(quarterFront)+sill);
 shape.lineTo(zEnd,c.baseY(zEnd)+sill);for(let i=0;i<=n;i++){const z=lerp(zEnd+.02,quarterFront,i/n);shape.lineTo(z,Math.max(c.baseY(z)+sill+.02,Math.min(c.topY(z)-rail,c.roofY-rail)));}shape.closePath();
 if(quarterFront-zEnd>.12)shapes.push(roundCorners(shape,.04));
 return shapes;
}
/** Round a polygon's sharp corners. */
function roundCorners(shape:T.Shape,radius:number){
 const pts=shape.getPoints(1).slice(0,-1),out=new T.Shape();
 pts.forEach((p,i)=>{
  const a=pts[(i+pts.length-1)%pts.length],b=pts[(i+1)%pts.length],la=p.distanceTo(a),lb=p.distanceTo(b),turn=Math.abs(new T.Vector2().subVectors(p,a).normalize().cross(new T.Vector2().subVectors(b,p).normalize()));
  const r=turn<.15?0:Math.min(radius,la*.45,lb*.45),s=p.clone().lerp(a,r/la),e=p.clone().lerp(b,r/lb);
  if(!i)out.moveTo(s.x,s.y);else out.lineTo(s.x,s.y);if(r)out.quadraticCurveTo(p.x,p.y,e.x,e.y);
 });out.closePath();return out;
}

/** A sculpted seat: cushion and back with side bolsters; sports seats carry an integrated headrest. */
function bucketSeat(k:VehicleKit,at:V,sport:boolean){
 const s=k.fit.scale,S=(x:number)=>x*s;
 k.box(at.clone().add(v(0,S(-.03),0)),v(S(.46),S(.1),S(.48)),k.seat);
 for(const side of [-1,1])k.box(at.clone().add(v(side*S(.22),S(.0),S(.0))),v(S(.08),S(.15),S(.48)),k.seat);
 const back=new T.Group();back.position.copy(at).add(v(0,S(.02),S(-.28)));back.rotation.x=-.16;k.group.add(back);
 k.box(v(0,S(.3),0),v(S(.46),S(.6),S(.1)),k.seat,back);
 for(const side of [-1,1])k.box(v(side*S(.22),S(.25),S(.04)),v(S(.08),S(.5),S(.14)),k.seat,back);
 if(sport){k.box(v(0,S(.68),0),v(S(.3),S(.2),S(.1)),k.seat,back);k.box(v(0,S(.68),S(.006)),v(S(.07),S(.05),S(.1)),k.dark,back);}
 else{k.box(v(0,S(.72),S(.0)),v(S(.26),S(.16),S(.09)),k.seat,back);k.tube(v(S(-.07),S(.6),0),v(S(-.07),S(.66),0),S(.008),k.dark,back);k.tube(v(S(.07),S(.6),0),v(S(.07),S(.66),0),S(.008),k.dark,back);}
}

/**
 * A road wheel: tyre with sidewall and tread, a concave multi-spoke rim with a polished lip, lug nuts and centre cap, a
 * ventilated disc that turns with it, and a caliper that steers with the wheel but does not spin. Returns the spinning part.
 */
/** A road wheel: tyre with tread, alloy rim and brake; the `Wheel_hub` child spins. */
export function carWheel(k:VehicleKit,name:string,at:V,side:number,d:Pick<Design,'wheelR'|'tyreW'|'rimRatio'|'spokes'>,m:{chrome:T.Material;caliper:T.Material}){
 const s=k.fit.scale,r=d.wheelR*s,w=d.tyreW*s,rim=r*d.rimRatio,outer=k.component(name,at),spin=k.component('Wheel_hub',v(),outer);spin.userData.wheelRadius=r;
 // Tyre: lathe profile from the bead, over the bulging sidewall, across a flat tread.
 const prof=[[rim*.98,-.42],[rim*1.02,-.47],[rim+(r-rim)*.45,-.5],[r*.975,-.47],[r,-.4],[r,.4],[r*.975,.47],[rim+(r-rim)*.45,.5],[rim*1.02,.47],[rim*.98,.42]].map(([a,b])=>new T.Vector2(a,b*w));
 const tyre=k.mesh(new T.LatheGeometry(prof,64),k.rubber,spin);tyre.rotation.z=Math.PI/2;
 for(const y of [-.22,0,.22]){const g=k.mesh(new T.TorusGeometry(r*1.001,w*.022,4,64),k.dark,spin);g.rotation.y=Math.PI/2;g.position.x=y*w;}
 // Rim: dark barrel, polished outer lip, concave spokes, hub, lug nuts and centre cap; all facing outward (side).
 const face=side*w*.36;
 const barrel=k.mesh(new T.CylinderGeometry(rim*.97,rim*.97,w*.86,40,1,true),k.dark,spin);barrel.material.side=T.DoubleSide;barrel.rotation.z=Math.PI/2;
 const lip=k.mesh(new T.TorusGeometry(rim*.985,r*.022,8,64),m.chrome,spin);lip.rotation.y=Math.PI/2;lip.position.x=face;
 const n=d.spokes,twin=n===10,count=twin?5:n;
 // A bright flange round the face, between the lip and the spokes.
 const flange=k.mesh(new T.RingGeometry(rim*.86,rim*.985,64,1),k.trim,spin);flange.rotation.y=side*Math.PI/2;flange.position.x=face+side*r*.004;
 for(let i=0;i<count;i++)for(const off of twin?[-.1,.1]:[0]){
  const a=(i/count)*Math.PI*2+off,shape=new T.Shape(),w0=(twin?.06:n===5?.15:.1)*r,w1=(twin?.05:n===5?.12:.08)*r,r0=r*.17,r1=rim*.9;
  shape.moveTo(r0,-w0);shape.lineTo(r1,-w1);shape.lineTo(r1,w1);shape.lineTo(r0,w0);shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth:r*.07,bevelEnabled:true,bevelSize:r*.012,bevelThickness:r*.012,bevelSegments:2,steps:1});
  // Lay the spoke in the wheel plane and dish it: the hub sits further out than the rim.
  const A=geo.getAttribute('position');for(let j=0;j<A.count;j++){const rr=A.getX(j),tt=A.getY(j),depth=A.getZ(j),dish=(1-(rr-r0)/(r1-r0))*r*.09;A.setXYZ(j,side*(face/side+dish-depth*.6),Math.sin(a)*rr+Math.cos(a)*tt,Math.cos(a)*rr-Math.sin(a)*tt);}
  if(side<0){const I=geo.index;if(I)for(let j=0;j<I.count;j+=3){const t=I.getX(j);I.setX(j,I.getX(j+2));I.setX(j+2,t);}else{for(let j=0;j<A.count;j+=3){const t=[A.getX(j),A.getY(j),A.getZ(j)];A.setXYZ(j,A.getX(j+2),A.getY(j+2),A.getZ(j+2));A.setXYZ(j+2,t[0],t[1],t[2]);}}}
  geo.computeVertexNormals();k.mesh(geo,k.trim,spin);
 }
 const hub=k.mesh(new T.CylinderGeometry(r*.2,r*.22,r*.1,24),k.trim,spin);hub.rotation.z=Math.PI/2;hub.position.x=face+side*r*.09;
 const capc=k.mesh(new T.CylinderGeometry(r*.075,r*.085,r*.04,20),k.dark,spin);capc.rotation.z=Math.PI/2;capc.position.x=face+side*r*.15;
 for(let i=0;i<5;i++){const a=i/5*Math.PI*2+.3,nut=k.mesh(new T.CylinderGeometry(r*.022,r*.022,r*.05,6),m.chrome,spin);nut.rotation.z=Math.PI/2;nut.position.set(face+side*r*.13,Math.sin(a)*r*.13,Math.cos(a)*r*.13);}
 // Disc (turns) and caliper (steers only), behind the spokes.
 const discR=rim*.8,disc=k.mesh(new T.CylinderGeometry(discR,discR,w*.1,40),m.chrome,spin);disc.scale.set(1,1,1);disc.rotation.z=Math.PI/2;disc.position.x=face-side*w*.3;
 const hat=k.mesh(new T.CylinderGeometry(discR*.45,discR*.45,w*.16,24),m.chrome,spin);hat.rotation.z=Math.PI/2;hat.position.x=face-side*w*.24;
 const cal=k.mesh(new T.TorusGeometry(discR*.86,r*.06,8,10,Math.PI*.22),m.caliper,outer);cal.rotation.y=Math.PI/2;cal.rotation.z=Math.PI*.5;cal.scale.set(1,1,1.4);cal.position.x=face-side*w*.2;
 return spin;
}
