import * as THREE from 'three';
import type {SetBuilder} from '../builder';
import {basin,block,glow,METAL,shell,toilet,WHITE,windowPanel} from './details';
function tiledWalls(b:SetBuilder,color:string){
 // Thin grout lines batch into one mesh rather than allocating one texture per tile.
 for(let y=.4;y<2.5;y+=.4)block(b,[11.9,.012,.006],[0,y,-5.48],'#b6c4bd');for(let x=-5.8;x<6;x+=.6)block(b,[.012,2.4,.006],[x,1.2,-5.48],'#b6c4bd');
 for(const side of [-1,1]){b.wall(10.9,1.25,[side*5.98,.625,0],color,side<0?Math.PI/2:-Math.PI/2);for(let y=.4;y<1.3;y+=.4)block(b,[.006,.012,10.8],[side*5.97,y,0],'#b6c4bd');}
}
function mirror(b:SetBuilder,x:number,y:number,z:number,width:number,height:number){
 b.wall(width,height,[x,y,z],'#536e79');for(const dx of [-width/2,width/2])block(b,[.035,height+.05,.04],[x+dx,y,z+.015],METAL);for(const dy of [-height/2,height/2])block(b,[width,.035,.04],[x,y+dy,z+.015],METAL);
 // Stylized highlights rather than a second scene renderer or a false promise of live reflection.
 for(const dx of [-width*.22,width*.22]){const stripe=block(b,[.05,height*.8,.008],[x+dx,y,z+.008],'#8ca9af');stripe.rotation.z=-.18;}
}
export function publicRestroom(b:SetBuilder){
 shell(b,'#d4ddd6','#a5b1a7');tiledWalls(b,'#c0d0c8');
 for(let i=0;i<3;i++){const x=-4.4+i*1.35;toilet(b,x,-4.4);for(const dx of [-.63,.63])block(b,[.055,1.85,1.65],[x+dx,1.2,-4.32],'#718e8b');block(b,[1.24,.04,.08],[x,2.15,-3.48],METAL);
  // Last stall is visibly open, revealing the recognizable fixtures inside.
  const panel=block(b,[1.13,1.75,.055],[x,1.2,-3.46],'#90a6a0');if(i===2){panel.rotation.y=-.85;panel.position.set(x-.2,1.2,-3.1);}else{block(b,[.045,.2,.025],[x+.4,1.25,-3.42],METAL);b.label('VACANT',[x,1.7,-3.41],.52,'#dfe8de','#466e68');}
 }
 block(b,[3.9,.16,.62],[3.15,.82,-4.63],'#b5c6bb');for(const x of [1.8,3.15,4.5]){basin(b,x,-4.5);mirror(b,x,1.8,-5.43,.9,1.25);glow(b,[1,.045,.08],[x,2.5,-5.33],'#dbe8dd',.9);}
 // Urinals face the aisle on the left wall, away from the central performance area.
 for(const z of [-1.6,.1])b.at(-5.55,z,Math.PI/2,()=>{b.ball([.25,.4,.18],[-5.55,.7,z],WHITE);b.ball([.16,.22,.07],[-5.55,.76,z+.15],'#71979f');block(b,[.055,.25,.055],[-5.55,1.19,z],METAL);});
 for(const z of [-2.45,1])block(b,[.6,1.4,.05],[-5.4,1.1,z],'#8ea6a0');b.label('WASHROOM',[.6,3.1,-5.43],2,'#415d63','#d4ddd6');b.box([.38,.42,.16],[5.75,1.25,-2.5],'#7e908d');
}
export function bathroom(b:SetBuilder){
 shell(b,'#c8c8ba','#b8b1a1');tiledWalls(b,'#bfc9bf');windowPanel(b,3.3,-5.44,2.3,1.1,2.85);
 // Tub rim is open, with an inset basin and continuous rounded outside shell.
 b.box([2.8,.62,1.4],[2.7,.34,-2.9],'#e5e5dc');b.box([2.46,.04,1.06],[2.7,.65,-2.9],'#92afb0');
 for(const dz of [-.66,.66])b.box([2.8,.12,.12],[2.7,.72,-2.9+dz],WHITE);for(const dx of [-1.32,1.32])b.box([.13,.12,1.2],[2.7+dx,.72,-2.9],WHITE);
 b.cylinder(.025,.9,[4.35,.45,-2.7],METAL);block(b,[.35,.035,.045],[4.2,.92,-2.7],METAL);
 // Shower tray and glazing sit at the rear; the entrance stays open.
 block(b,[2.4,.08,2.2],[-3.8,.04,-4.2],'#d5ded5');const glassMat=b.material('#91b1b4',.18,.1);glassMat.transparent=true;glassMat.opacity=.22;glassMat.depthWrite=false;glassMat.side=THREE.DoubleSide;
 const glass=b.wall(2.3,2.5,[-3.8,1.3,-3.08],'#91b1b4');glass.material=glassMat;glass.castShadow=false;for(const x of [-4.95,-2.65])block(b,[.025,2.55,.025],[x,1.3,-3.06],METAL);
 block(b,[.035,2,.035],[-4.8,1.4,-5.25],METAL);block(b,[.6,.035,.035],[-4.5,2.4,-5.25],METAL);const head=b.cylinder(.2,.035,[-4.23,2.4,-5.25],METAL);head.castShadow=false;
 block(b,[2.1,.7,.6],[-4.2,.5,-1.1],'#8c846b');basin(b,-4.2,-1.1);mirror(b,-4.2,1.75,-1.39,1.65,1.25);toilet(b,4.8,-4.55);
 for(let i=0;i<3;i++)b.box([.55,.06,.32],[-3.65,.97+i*.065,-1.1],i%2?'#c7bb9e':WHITE);block(b,[1.6,.014,.85],[3.3,.005,-1.7],'#9b998b');b.plant(1.1,-4.8,1.1);
}
