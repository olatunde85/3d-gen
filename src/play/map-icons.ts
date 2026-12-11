/**
 * Small white pictograms for map markers, drawn in a unit circle so the same icon serves the full map and the
 * corner map: a cross for the hospital, a star for the police, a car for the taxi rank and so on.
 */
export type MapIcon='hospital'|'food'|'gun'|'taxi'|'police'|'repair'|'home'|'casino'|'club'|'flag'|'job'|'key'|'case'|'exit'|'gate'|'car'|'person'|'alert';

/** Draws `icon` in white, centred on (x, y), filling a circle of radius `r`; `ink` paints details cut out of it. */
export function drawMapIcon(g:CanvasRenderingContext2D,icon:MapIcon,x:number,y:number,r:number,ink='#0f1f25'){
 g.save();g.translate(x,y);g.scale(r,r);g.fillStyle='#fff';g.strokeStyle='#fff';g.lineCap='round';g.lineJoin='round';
 const poly=(...p:number[])=>{g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.closePath();g.fill();};
 const rect=(x0:number,y0:number,w:number,h:number,round=0)=>{g.beginPath();g.roundRect(x0,y0,w,h,round);g.fill();};
 const line=(width:number,...p:number[])=>{g.lineWidth=width;g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.stroke();};
 const disc=(cx:number,cy:number,rad:number,color='#fff')=>{g.fillStyle=color;g.beginPath();g.arc(cx,cy,rad,0,Math.PI*2);g.fill();g.fillStyle='#fff';};
 const car=(dy=0)=>{g.beginPath();g.moveTo(-.62,.2+dy);g.lineTo(-.62,-.02+dy);g.lineTo(-.4,-.08+dy);g.lineTo(-.24,-.3+dy);g.lineTo(.22,-.3+dy);g.lineTo(.4,-.08+dy);g.lineTo(.62,-.02+dy);g.lineTo(.62,.2+dy);g.closePath();g.fill();disc(-.34,.22+dy,.13,ink);disc(.34,.22+dy,.13,ink);disc(-.34,.22+dy,.07);disc(.34,.22+dy,.07);};
 switch(icon){
  case 'hospital':rect(-.16,-.56,.32,1.12,.04);rect(-.56,-.16,1.12,.32,.04);break;
  case 'food':line(.1,-.26,-.5,-.26,-.18);line(.1,-.4,-.5,-.4,-.22,-.26,-.08,-.12,-.22,-.12,-.5);line(.13,-.26,-.08,-.26,.52);g.beginPath();g.moveTo(.22,.52);g.lineTo(.22,-.52);g.quadraticCurveTo(.48,-.3,.42,.06);g.lineTo(.3,.06);g.lineTo(.3,.52);g.closePath();g.fill();break;
  case 'gun':poly(-.58,-.3,.56,-.3,.56,-.06,-.04,-.06,-.12,.5,-.42,.5,-.3,-.06,-.58,-.06);line(.08,-.02,-.06,.06,.16,-.1,.16);break;
  case 'taxi':rect(-.17,-.56,.34,.18,.04);car(.08);break;
  case 'police':{g.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rad=i%2?.28:.62;g.lineTo(Math.cos(a)*rad,Math.sin(a)*rad+.04);}g.closePath();g.fill();break;}
  case 'repair':line(.2,-.38,.4,.16,-.14);g.beginPath();g.arc(.26,-.26,.28,0,Math.PI*2);g.fill();disc(.38,-.38,.13,ink);poly(.3,-.62,.62,-.3,.5,-.18,.18,-.5);break;
  case 'home':poly(0,-.6,.62,-.04,.46,-.04,.46,.5,-.46,.5,-.46,-.04,-.62,-.04);g.fillStyle=ink;rect(-.12,.12,.24,.38,.03);break;
  case 'casino':rect(-.46,-.46,.92,.92,.16);for(const [px,py] of [[-.22,-.22],[.22,-.22],[0,0],[-.22,.22],[.22,.22]])disc(px,py,.09,ink);break;
  case 'club':poly(-.5,-.5,.5,-.5,.06,.04,-.06,.04);rect(-.05,0,.1,.38);rect(-.3,.38,.6,.12,.05);line(.07,.18,-.62,.04,-.36);disc(.2,-.62,.08);break;
  case 'flag':line(.12,-.36,.58,-.36,-.56);poly(-.3,-.56,.5,-.36,-.3,-.12);break;
  case 'job':case 'case':rect(-.56,-.26,1.12,.74,.1);g.lineWidth=.1;g.beginPath();g.roundRect(-.2,-.46,.4,.26,.06);g.stroke();g.fillStyle=ink;rect(-.56,.02,1.12,.06);break;
  case 'key':g.lineWidth=.16;g.beginPath();g.arc(-.3,0,.24,0,Math.PI*2);g.stroke();line(.14,-.06,0,.58,0);line(.12,.44,0,.44,.2);line(.12,.26,0,.26,.16);break;
  case 'exit':line(.16,-.4,.4,.36,-.36);poly(.48,-.48,.48,.02,-.02,-.48);break;
  case 'gate':for(const gx of [-.36,-.12,.12,.36])rect(gx-.05,-.5,.1,1);rect(-.48,-.5,.96,.12);rect(-.48,.26,.96,.1);break;
  case 'car':car(.02);break;
  case 'person':disc(0,-.34,.2);g.beginPath();g.moveTo(-.36,.56);g.quadraticCurveTo(-.36,-.08,0,-.08);g.quadraticCurveTo(.36,-.08,.36,.56);g.closePath();g.fill();break;
  case 'alert':rect(-.1,-.58,.2,.72,.08);disc(0,.42,.12);break;
 }
 g.restore();
}
