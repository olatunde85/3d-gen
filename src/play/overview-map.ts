/**
 * The full map: the whole level at a glance, north up. Streets are drawn light and buildings dark, so the way to go
 * reads first. Each place worth a trip is one round icon with a pictogram, and a key down the side names it and gives its
 * distance, so the map itself carries no text to crowd it. Moving traffic stays off; only things you can use show.
 */
import type {EscapeGame} from './runtime';
import {cityWater} from './city';
import {KITCHEN} from './food-delivery';
import {stepLabel} from './objectives';
import {isGreenBlock} from './city-greens';
import {drawMapIcon,type MapIcon} from './map-icons';

interface Place {at:{x:number;z:number};glyph:string;icon?:MapIcon;color:string;name:string;ring?:boolean}
type Dot=[string,string,boolean];
const PANEL=260;

/** Places for the key, most useful first. */
function places(game:EscapeGame):Place[]{
 const list:Place[]=[],exit=game.world.helipad??game.world.boat??game.world.exit;
 if(game.hub){
  const shift=game.shift,round=game.round,run=game.raceRun;
  if(shift)list.push({at:shift.patient.picked?game.landmarks.hospital.bay:shift.patient.at,glyph:'!',icon:'alert',color:'#ff5a5f',name:shift.patient.picked?'Take the patient to hospital':'Patient waiting'});
  if(game.taxi){const f=game.taxi.fare;list.push({at:f.picked?f.to.at:f.from.at,glyph:'!',icon:'alert',color:'#e0b020',name:f.picked?`Drop-off · ${f.to.name}`:`Passenger at ${f.from.name}`});}
  if(round)list.push({at:round.order.collected?round.order.to:KITCHEN.bay,glyph:'!',icon:'alert',color:'#ffa94d',name:round.order.collected?'Customer':'Collect the order'});
  if(run){const c=run.race.checkpoints[run.index];if(c)list.push({at:c,glyph:'!',icon:'alert',color:'#f2c94c',name:`Next gate · ${run.index+1}/${run.race.checkpoints.length}`});}
  list.push({at:exit,glyph:'M',icon:'flag',color:'#3fcf9a',name:'Next mission'});
  if(game.city.paramedic)list.push({at:game.landmarks.hospital.bay,glyph:'H',icon:'hospital',color:'#e5484d',name:'Hospital · paramedic jobs'});
  if(game.city.foodDelivery)list.push({at:KITCHEN.bay,glyph:'F',icon:'food',color:'#f08c2e',name:'Kitchen · food delivery'});
  if(game.city.gunShop)list.push({at:game.gunShop,glyph:'G',icon:'gun',color:'#a374c4',name:'Pawn shop · guns'});
  if(!game.taxi&&!round&&!shift&&!run)list.push({at:game.landmarks.taxi.bay,glyph:'T',icon:'taxi',color:'#d9a92b',name:game.landmarks.taxi.depot?'Ara Cabs · taxi depot':'Taxi rank · taxi jobs'});
  if(game.landmarks.penthouse)list.push({at:game.landmarks.penthouse.lobby,glyph:'A',icon:'home',color:'#7fb2c9',name:'Ara Heights · penthouse'});
  if(game.landmarks.vice)list.push({at:game.landmarks.vice.casino,glyph:'C',icon:'casino',color:'#c9a24a',name:'Ara Casino · dice and wheel'},{at:game.landmarks.vice.club,glyph:'N',icon:'club',color:'#d0559a',name:'Velvet Club · dancers'});
  if(game.city.police&&game.landmarks.police)list.push({at:game.landmarks.police.door,glyph:'P',icon:'police',color:'#2f6fd0',name:'Police station'});
  if(game.city.repairShop)list.push({at:game.repairShop,glyph:'R',icon:'repair',color:'#c98a55',name:'Auto repair'});
  if(!run)game.cityRaces.forEach((race,i)=>list.push({at:race.start,glyph:String(i+1),color:'#d9a92b',name:`${race.name} · $${race.prizes[0]}`}));
  for(const job of game.sideQuests)if(job.status==='available')list.push({at:job.start,glyph:'J',icon:'job',color:'#3fb6b0',name:'Side job'});
 }else{
  const needsKey=(game.mission.story==='escape'||game.mission.story==='getaway')&&!game.hasKey;
  if(game.currentStep)list.push({at:game.currentStep.position,glyph:'!',icon:'alert',color:'#e0b13f',name:stepLabel(game.currentStep.step)});
  if(needsKey)list.push({at:game.world.key,glyph:'K',icon:'key',color:'#d9a92b',name:'Key'});
  if(game.world.cargo&&!game.hasCargo)list.push({at:game.world.cargo.position,glyph:'B',icon:'case',color:'#a374c4',name:game.world.cargo.kind==='briefcase'?'Briefcase':'Package'});
  if(game.companion&&!game.companion.riding)list.push({at:game.companion,glyph:'A',icon:'person',color:'#3aa6c9',name:'Companion'});
  list.push({at:exit,glyph:'E',icon:'exit',color:game.extractionReady?'#3fcf9a':'#5d6b70',name:(game.world.helipad?'Helipad':game.world.boat?'Boat':'Extraction')+(game.extractionReady?'':' · not open yet')});
  list.push({at:{x:game.world.gate.x,z:game.world.gate.z},glyph:'G',icon:'gate',color:'#b08a52',name:game.opening?'Gate · open':'Gate'});
  if(game.checkpoint)list.push({at:game.checkpoint.spawn,glyph:'',color:'#91d5f0',name:'Checkpoint',ring:true});
 }
 if(game.car&&!game.vehicleBusy)list.push({at:game.car,glyph:'V',icon:'car',color:'#3aa6c9',name:'Your vehicle'});
 return list;
}

export function drawOverviewMap(canvas:HTMLCanvasElement,game:EscapeGame,place:string){
 const g=canvas.getContext('2d')!,w=canvas.width,h=canvas.height,u=w/(canvas.clientWidth||w),panel=PANEL*u,mw=w-panel,pad=16*u;
 const B=game.world.bounds,bw=B.maxX-B.minX,bd=B.maxZ-B.minZ,scale=Math.min((mw-pad*2)/bw,(h-pad*2)/bd),ox=(mw-bw*scale)/2,oy=(h-bd*scale)/2;
 const at=(p:{x:number;z:number})=>({x:ox+(p.x-B.minX)*scale,y:oy+(p.z-B.minZ)*scale});
 const me=game.vehicleBusy&&game.car?game.car:game.player;
 g.save();g.clearRect(0,0,w,h);g.fillStyle='#0f1f25';g.fillRect(0,0,w,h);
 // Ground, then streets (light) and buildings (dark), then water.
 g.fillStyle=game.hub?'#24363c':'#2b3c42';g.fillRect(ox,oy,bw*scale,bd*scale);
 if(game.hub){
  g.strokeStyle='#5f767b';g.lineJoin='round';g.lineCap='round';g.lineWidth=Math.max(3*u,9*scale);
  for(const loop of game.trafficPaths){const n=loop.points.length;g.beginPath();for(let i=0;i<=n;i+=3){const q=at(loop.points[i%n]);i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y);}g.closePath();g.stroke();}
  g.fillStyle='#5f767b';for(const loop of game.trafficPaths)for(const c of loop.crossings){const q=at({x:c.x-6,z:c.z-6});g.fillRect(q.x,q.y,12*scale,12*scale);}
 }
 for(const green of game.world.greens??[]){const q=at({x:green.x-green.w/2,z:green.z-green.d/2});g.fillStyle=green.kind==='park'?'#3f6b45':'#56666a';g.fillRect(q.x,q.y,green.w*scale,green.d*scale);}
 for(const b of game.world.blocks){if(isGreenBlock(b.id))continue;const q=at({x:b.x-b.w/2,z:b.z-b.d/2});g.fillStyle=b.kind==='water'?'#2c6a88':game.hub?'#18282e':'#5f7375';g.fillRect(q.x,q.y,b.w*scale,b.d*scale);}
 const water=game.hub?cityWater(game.city):undefined;
 if(water){const q=at({x:(water.minX+water.maxX)/2,z:(water.minZ+water.maxZ)/2});g.fillStyle='#9fd0e6';g.font=`italic 600 ${Math.round(13*u)}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText('Harbour',q.x,q.y);}
 // Small dots for things that come in numbers.
 const dot=(p:{x:number;z:number},color:string,r:number,square=false)=>{const q=at(p);g.fillStyle=color;g.beginPath();if(square)g.rect(q.x-r*u,q.y-r*u,r*2*u,r*2*u);else g.arc(q.x,q.y,r*u,0,Math.PI*2);g.fill();};
 const dots:Dot[]=[];
 if(game.hub){if(game.hubFleet.length)dots.push(['#8db6cf','Vehicles to take',false]);for(const slot of game.hubFleet)if(slot.car!==game.car)dot(slot.car,'#8db6cf',3);
  if(game.raceRun){dots.push(['#e2483d','Rival',false]);for(const r of game.raceRun.rivals)dot(r.car,'#e2483d',5);}}
 const live=game.enemies.filter(e=>e.combat.health<=0?false:true);if(live.length){dots.push(['#e2a76a','Guard',false]);for(const e of live)dot(e,e.mode==='chase'?'#ff8770':'#e2a76a',4);}
 const loose=game.pickups.filter(p=>!game.collected.has(p.id));
 for(const [kind,color,label] of [['health','#e0f2c8','Health'],['ammo','#c9ae67','Ammo']] as const)if(loose.some(p=>p.kind===kind))dots.push([color,label,true]);
 if(loose.some(p=>p.kind!=='health'&&p.kind!=='ammo'))dots.push(['#edf4f1','Weapon',true]);
 for(const p of loose)dot(p,p.kind==='health'?'#e0f2c8':p.kind==='ammo'?'#c9ae67':'#edf4f1',3,true);
 // Icons: one per place. Ones that would sit on top of each other are moved apart, with a short line back to the spot.
 const list=places(game),r=11*u,placed:{x:number;y:number}[]=[];
 for(const p of list){const q=at(p.at);let spot=q;
  for(let ring=0;ring<4&&placed.some(o=>Math.hypot(o.x-spot.x,o.y-spot.y)<r*2.1);ring++)for(let k=0;k<8;k++){const a=k*Math.PI/4-Math.PI/2,c={x:q.x+Math.cos(a)*r*2.2*(ring+1),y:q.y+Math.sin(a)*r*2.2*(ring+1)};if(!placed.some(o=>Math.hypot(o.x-c.x,o.y-c.y)<r*2.1)){spot=c;break;}}
  placed.push(spot);
  if(spot!==q){g.strokeStyle='#e8efe9aa';g.lineWidth=1.5*u;g.beginPath();g.moveTo(q.x,q.y);g.lineTo(spot.x,spot.y);g.stroke();g.fillStyle='#e8efe9';g.beginPath();g.arc(q.x,q.y,2.2*u,0,Math.PI*2);g.fill();}
  icon(g,spot.x,spot.y,r,p);
 }
 // You: a big arrow with a halo.
 const you=at(me);g.save();g.translate(you.x,you.y);g.fillStyle='#ffffff30';g.beginPath();g.arc(0,0,17*u,0,Math.PI*2);g.fill();g.rotate(Math.atan2(Math.cos(me.yaw),Math.sin(me.yaw)));g.scale(1.9*u,1.9*u);
 g.fillStyle='#ffffff';g.strokeStyle='#0f1f25';g.lineWidth=1.6;g.beginPath();g.moveTo(7,0);g.lineTo(-5,5);g.lineTo(-2.5,0);g.lineTo(-5,-5);g.closePath();g.stroke();g.fill();g.restore();
 // North, top left of the map.
 g.fillStyle='#c9d8d1';g.font=`bold ${Math.round(12*u)}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText('N ↑',ox+18*u,oy+16*u);
 // The key.
 const px=mw+8*u;g.fillStyle='#13262dee';g.fillRect(mw,0,panel,h);g.fillStyle='#2b4149';g.fillRect(mw,0,1.5*u,h);
 let y=pad+8*u;g.textAlign='left';g.fillStyle='#e9f1ec';g.font=`700 ${Math.round(15*u)}px system-ui,sans-serif`;g.fillText(place,px+6*u,y);y+=26*u;
 g.font=`${Math.round(13*u)}px system-ui,sans-serif`;
 const far=(p:{x:number;z:number})=>`${Math.round(Math.hypot(p.x-me.x,p.z-me.z))} m`;
 const row=(draw:(x:number,y:number)=>void,text:string,right?:string)=>{if(y>h-34*u)return;draw(px+16*u,y);g.font=`${Math.round(13*u)}px system-ui,sans-serif`;g.textBaseline='middle';g.fillStyle='#d6e2dc';g.textAlign='left';g.fillText(fit(g,text,panel-(right?96:44)*u),px+34*u,y);if(right){g.fillStyle='#8fa5a0';g.textAlign='right';g.fillText(right,w-12*u,y);}y+=25*u;};
 row((x,yy)=>{g.save();g.translate(x,yy);g.rotate(-Math.PI/2);g.scale(1.2*u,1.2*u);g.fillStyle='#fff';g.beginPath();g.moveTo(7,0);g.lineTo(-5,5);g.lineTo(-2.5,0);g.lineTo(-5,-5);g.closePath();g.fill();g.restore();},'You');
 for(const p of list)row((x,yy)=>icon(g,x,yy,9*u,p),p.name,far(p.at));
 if(dots.length){y+=6*u;for(const [color,text,square] of dots)row((x,yy)=>{g.fillStyle=color;g.beginPath();if(square)g.rect(x-4*u,yy-4*u,8*u,8*u);else g.arc(x,yy,4.5*u,0,Math.PI*2);g.fill();},text);}
 g.fillStyle='#8fa5a0';g.textAlign='left';g.font=`${Math.round(12*u)}px system-ui,sans-serif`;g.fillText('M or Esc to close',px+6*u,h-pad);
 g.restore();
}
function icon(g:CanvasRenderingContext2D,x:number,y:number,r:number,p:Place){
 g.lineWidth=r*.22;g.strokeStyle='#0f1f25';g.fillStyle=p.ring?'transparent':p.color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);if(!p.ring)g.fill();g.stroke();
 if(p.ring){g.strokeStyle=p.color;g.lineWidth=r*.3;g.beginPath();g.arc(x,y,r*.72,0,Math.PI*2);g.stroke();return;}
 g.strokeStyle='#ffffffcc';g.lineWidth=r*.12;g.beginPath();g.arc(x,y,r*.9,0,Math.PI*2);g.stroke();
 if(p.icon){drawMapIcon(g,p.icon,x,y,r*.6,p.color);return;}
 g.fillStyle='#fff';g.font=`800 ${Math.round(r*1.15)}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(p.glyph,x,y+r*.06);
}
function fit(g:CanvasRenderingContext2D,text:string,max:number){if(g.measureText(text).width<=max)return text;let t=text;while(t.length>1&&g.measureText(t+'…').width>max)t=t.slice(0,-1);return t+'…';}
