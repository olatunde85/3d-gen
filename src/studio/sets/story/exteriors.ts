import type {SetBuilder} from '../builder';
import {beam,bench,block,exteriorBounds,fence,glow,METAL,ring} from './details';
function stand(b:SetBuilder,x:number,z:number,yaw:number){
 b.at(x,z,yaw,()=>{
  for(let row=0;row<12;row++){block(b,[80,.48,1.1],[x,.55+row*.66,z-row*1.12],'#9aa49e');
   for(let col=0;col<48;col++){if(col===23||col===24)continue;const sx=x+(col-23.5)*1.55;block(b,[.7,.16,.5],[sx,.9+row*.66,z-row*1.12],'#54748a');block(b,[.7,.45,.1],[sx,1.12+row*.66,z-row*1.12-.24],(row+Math.floor(col/8))%3?'#54748a':'#819696');}
  }
  block(b,[82,.2,3],[x,10.5,z-8],'#c2c8be');for(const dx of [-37,37])block(b,[.25,10,.25],[x+dx,5,z-13],METAL);
 });
}
export function stadium(b:SetBuilder){
 b.floor('#81917b');b.group.userData.spatialRegions=[{id:'football-pitch',kind:'court',bounds:[-34,-52.5,34,52.5],y:0}];
 for(let i=0;i<14;i++)block(b,[68,.012,7.5],[0,-.001,-48.75+i*7.5],i%2?'#698768':'#5f7d60');
 const white='#e4e7d4';for(const x of [-34,34])block(b,[.12,.018,105],[x,.014,0],white);for(const z of [-52.5,0,52.5])block(b,[68,.018,.12],[0,.014,z],white);
 const centre=ring(b,9.15,.06,[0,.023,0],white);centre.rotation.x=Math.PI/2;b.cylinder(.12,.01,[0,.025,0],white);
 for(const side of [-1,1]){
  for(const [width,depth]of [[40.32,16.5],[18.32,5.5]]){const end=side*(52.5-depth);block(b,[width,.018,.12],[0,.016,end],white);for(const x of [-width/2,width/2])block(b,[.12,.018,depth],[x,.016,side*(52.5-depth/2)],white);}
  b.cylinder(.12,.01,[0,.025,side*41.5],white);
  for(const x of [-3.66,3.66]){b.cylinder(.055,2.44,[x,1.22,side*52.5],white);beam(b,[x,2.44,side*52.5],[x,.05,side*54.5],.035,white);}beam(b,[-3.66,2.44,side*52.5],[3.66,2.44,side*52.5],.055,white);
  fence(b,0,side*54.5,7.32,2.4);for(const x of [-3.66,3.66])fence(b,x,side*53.5,2,2.4,Math.PI/2);
  stand(b,0,side*62,side<0?0:Math.PI);
 }
 stand(b,-43,0,Math.PI/2);stand(b,43,0,-Math.PI/2);
 for(const x of [-42,42])for(const z of [-57,57]){block(b,[.24,22,.24],[x,11,z],METAL);block(b,[5.5,2,.3],[x,22,z],'#465760');for(let i=0;i<6;i++)glow(b,[.65,1.3,.08],[x-2.2+i*.88,22,z+.2],'#d8e4dc',.8);}
 b.screen(0,12,-75,10,'#253f4d',0,.6,'HOME  0 : 0  AWAY');bench(b,37,0,4,'#526d7b',-Math.PI/2);bench(b,-37,0,4,'#526d7b',Math.PI/2);exteriorBounds(b);
}
