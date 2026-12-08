import type {SetBuilder} from '../builder';
import {surfaceBlock,bench,block,exteriorBounds,fence,glow,METAL,ring,shell,tower} from './details';
export function prisonYard(b:SetBuilder){
 b.floor('#939e94');surfaceBlock(b,'yard-access-path','walkway',[12,.012,360],[0,-.003,0],'#a4aba1');
 for(const side of [-1,1]){b.wall(72,5.5,[0,2.75,side*38],'#9aa39b',side<0?0:Math.PI);fence(b,side*36,0,76,5,Math.PI/2);tower(b,side*16,-29);}
 for(let x=-33;x<=33;x+=3){const coil=ring(b,.3,.015,[x,5.75,-38],METAL);coil.rotation.y=Math.PI/2;}block(b,[70,.025,.025],[0,5.8,-38],METAL);
 for(const x of [-12,12]){bench(b,x,-4,2.4,'#8c9389',x<0?Math.PI/2:-Math.PI/2);block(b,[7,.05,.05],[x,2.8,-8],METAL);for(const dx of [-3.5,3.5])block(b,[.08,2.8,.08],[x+dx,1.4,-8],METAL);}
 // A separate exercise court, not a raised obstruction on the main access path.
 surfaceBlock(b,'exercise-court','court',[12,.014,18],[-21,.003,-8],'#7d8d7c');for(const x of [-26.5,-15.5])block(b,[.06,.018,17],[x,.015,-8],'#dbded0');for(const z of [-16.5,.5])block(b,[11,.018,.06],[-21,.015,z],'#dbded0');
 for(const x of [-30,30]){block(b,[.18,6,.18],[x,3,-24],METAL);glow(b,[1.2,.3,.18],[x,6,-24],'#d8e1d4',.8);}
 for(const z of [-110,-70,70,110])for(const side of [-1,1])block(b,[18,5.5,16],[side*25,2.75,z],'#a2aaa0');exteriorBounds(b);
}
export function elevator(b:SetBuilder){
 shell(b,'#929e9e','#59666a',5,4.8,3.15);
 for(const x of [-1.05,1.05])b.wall(2.05,2.65,[x,1.325,-2.36],'#7b898e');for(const x of [-2.15,0,2.15])block(b,[.045,2.8,.04],[x,1.4,-2.31],'#bcc3bd');
 b.label('08  ↑',[0,2.9,-2.32],.8,'#e9ce8b','#27343b');
 for(const x of [-2.45,2.45]){block(b,[.06,.06,3.8],[x,1.03,0],METAL);for(const z of [-1.7,1.7])block(b,[.09,.045,.05],[x,1.03,z],METAL);}
 b.at(2.46,-.9,-Math.PI/2,()=>{block(b,[.3,1,.025],[2.46,1.3,-.9],'#35454d');for(let i=0;i<8;i++){const button=b.cylinder(.033,.014,[2.46+(i%2?-.065:.065),1.05+Math.floor(i/2)*.14,-.872],'#c4cec6');button.rotation.x=Math.PI/2;}glow(b,[.045,.045,.02],[2.46,1.65,-.868],'#d5bc70');});
 b.wall(.34,.85,[1.78,1.45,-2.3],'#35454d');for(let i=0;i<8;i++){const button=b.cylinder(.03,.015,[1.78+(i%2?-.065:.065),1.2+Math.floor(i/2)*.14,-2.27],'#c4cec6');button.rotation.x=Math.PI/2;}b.label('08  ↑',[1.78,2,-2.27],.4,'#e9ce8b','#27343b');
 const light=b.wall(3.8,3,[0,3.1,0],'#d5e1db');light.rotation.x=Math.PI/2;light.material=b.material('#d5e1db',.5,0,.8);light.castShadow=false;
}
