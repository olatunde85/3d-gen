/** Photograph the actual sets, without characters; static WebP images need no runtime WebGL. */
import {mkdirSync,writeFileSync} from 'node:fs';
import sharp from 'sharp';
import {SETS,isOutdoorScene} from '../src/studio/catalog';
interface Harness {enabled:boolean;step(name:string,fn:()=>Promise<void>):Promise<void>;evaluate<T=unknown>(js:string):Promise<T>;ready():Promise<void>}
export async function buildLocationThumbnails(h:Harness){
 if(!h.enabled)return;
 await h.step('Location thumbnails render all live sets without changing their geometry',async()=>{
  await h.ready();mkdirSync('public/studio-location-thumbs',{recursive:true});mkdirSync('public/studio-location-previews',{recursive:true});mkdirSync('out/studio-location-thumbnails',{recursive:true});
  await h.evaluate("(async()=>{const p=structuredClone(studio.project);p.actors=p.actors.slice(0,1);Object.assign(p.actors[0],{x:0,y:0,z:0,yaw:0,beats:[{id:'still',clip:'idle',duration:3,move:false,hidden:true}]});p.shots=[{id:'wide',shot:'wide',duration:3,target:'all'}];p.caption=false;p.texts=[];p.audio.muted=true;await studio.setProject(p);window.__thumbnailProject=structuredClone(studio.project);studio.scene.resize(960,600);studio.scene.freezeCamera=true;studio.scene.selectionId=undefined;for(const actor of studio.scene.actors.values())actor.group.visible=false;})()");
  const tiles:{input:Buffer;left:number;top:number}[]=[];
  // --only=mansion,bank photographs just those sets (the contact sheet is left as it was).
  const only=process.argv.find(a=>a.startsWith('--only='))?.slice(7).split(',');
  for(const [index,set]of SETS.entries()){
   if(only&&!only.includes(set.id))continue;
   let eye=[8.5,6,11.5],target=[0,1,-1.7];
   if(isOutdoorScene(set.id)){eye=[16,11,20];target=[0,.5,-4];}
   if(set.family==='street'){eye=[1.2,7,20];target=[0,1,-10];}
   if(set.id==='forest-trail'){eye=[3,6,31];target=[-6,.8,3];}
   if(set.id==='urban-park'){eye=[5,13,38];target=[-1,.5,1];}
   const views:Record<string,{eye:number[];target:number[]}>={
    courtyard:{eye:[5,3,9.5],target:[-2,2,-12]},'airport-lounge':{eye:[7,2.4,5.5],target:[-5,1.3,-7]},'hotel-lobby':{eye:[4,2.8,7.6],target:[-2,1.8,-6]},subway:{eye:[7,2.3,4],target:[-6,1.5,-6]},spa:{eye:[5,4.2,9],target:[-1,.6,-9]},'train-platform':{eye:[9,3.2,7],target:[-6,1.4,-9]},
    campsite:{eye:[-.5,5,10.5],target:[2,.6,-7]},'restaurant-terrace':{eye:[-2,3.8,10],target:[4.5,.6,-5]},'rooftop-bar':{eye:[6,4.5,8],target:[-2,.8,-6]},'wedding-garden':{eye:[4,6,15],target:[0,1,-3]},veranda:{eye:[6,4.5,11],target:[0,1.2,-2.5]},'resort-pool':{eye:[10,7.5,12],target:[-1,.4,-7]},'infinity-pool':{eye:[5,3.3,6.5],target:[-2,-.5,-16]},'mountain-lake':{eye:[6,7,9],target:[-3,2,-20]},
    runway:{eye:[4,3.8,9],target:[0,1,-4]},portrait:{eye:[3.6,2.1,6.2],target:[-1.2,1.4,-3.5]},cyclorama:{eye:[-2,2.6,16],target:[-11,1.4,2]},'art-gallery':{eye:[4,2.2,6.6],target:[-2,1.6,-5]},'photo-loft':{eye:[4.5,2.4,6.4],target:[-2.5,1.7,-4.5]},office:{eye:[3.5,1.9,5.2],target:[-2.4,1.3,-4.5]},'open-office':{eye:[1.5,2.3,6.4],target:[-4.5,1.2,-4.5]},boardroom:{eye:[3.4,2,4.4],target:[-1.6,1.1,-4.2]},newsroom:{eye:[2.6,2.1,5.2],target:[-1.2,1.6,-6]},'recording-studio':{eye:[2.6,2.4,3.4],target:[-.2,.9,-8]},coworking:{eye:[2.4,2.2,6.2],target:[-4,1.3,-4.5]},bedroom:{eye:[-3.4,1.9,5.2],target:[1.8,1.1,-3.4]},'bedroom-night':{eye:[-3.4,1.9,5.2],target:[1.8,1.1,-3.4]},'apartment-loft':{eye:[1.6,2.2,6.2],target:[-1.2,1.4,-5]},boutique:{eye:[1.6,2.1,5.6],target:[-1.4,1.3,-4]},'dining-room':{eye:[2.8,1.9,4.4],target:[-1,1.1,-4]},church:{eye:[2.2,2.4,8.6],target:[-.4,2.6,-8]},'fine-dining':{eye:[4.6,2.1,5.2],target:[-2,1.2,-4]},'night-club':{eye:[3.6,2.6,6.4],target:[-1.4,1.6,-5]},'hospital-room':{eye:[3.6,1.8,3.8],target:[-2,1.1,-3.6]},'police-station':{eye:[4.6,2,5.4],target:[-2.4,1.3,-4]},'interrogation-room':{eye:[3,1.75,2.6],target:[-.8,1,-2.4]},'prison-cell':{eye:[1.9,2.1,1.85],target:[-.6,.9,-2.6]},
    elevator:{eye:[2.2,1.8,5.2],target:[-.7,1.2,-1.4]},'sports-court':{eye:[-4,6,21],target:[10,1,-3]},beach:{eye:[4,2.6,10],target:[-12,1.6,-1]},
    harbour:{eye:[38,36,62],target:[0,0,4]},'city-rooftop':{eye:[30,20,60],target:[-2,0,12]},warehouse:{eye:[-5.5,4.2,11],target:[3,1.2,-8]},'street-cafe':{eye:[5.6,4.8,13.4],target:[-1.2,1.4,-4]},'sunset-beach':{eye:[2,4,24],target:[-8,1.3,-4]},'back-alley':{eye:[1.2,3.4,30],target:[0,1.6,0]},gym:{eye:[4.5,3.2,7.4],target:[-1.5,1,-2.5]},diner:{eye:[5.8,2.2,4.6],target:[-3,1,-2]},'parking-garage':{eye:[-18,1.8,2.2],target:[2,.9,-3.5]},'living-room':{eye:[3.6,2,3.8],target:[-.6,.8,-3.2]},kitchen:{eye:[3.4,2.1,3.8],target:[-1.2,1,-3]},'football-stadium':{eye:[-24,16,50],target:[8,2,-24]},
    highway:{eye:[35,22,45],target:[-8,0,-25]},'military-base':{eye:[34,38,62],target:[0,0,2]},'desert-outpost':{eye:[38,34,48],target:[0,0,-3]},'freight-depot':{eye:[28,26,36],target:[0,0,-1]},'market-street':{eye:[38,34,48],target:[0,0,-3]},'city-block':{eye:[-30,40,46],target:[0,0,-2]},
    'prison-yard':{eye:[21,9,12.5],target:[-6,1.5,-7]},'public-restroom':{eye:[-3.2,1.9,3.1],target:[1.6,1,-1.9]},'private-bathroom':{eye:[-2.7,2.1,2.6],target:[1.4,.8,-1.6]},classroom:{eye:[4.9,2.5,4.9],target:[-1.2,1,-3]},laboratory:{eye:[4.9,2.5,4.9],target:[-1.2,1,-3]},'home-library':{eye:[3.6,2.2,4.6],target:[-.8,1.1,-3.4]},'black-box':{eye:[3.2,3.4,6.6],target:[-.6,2,-3]},mansion:{eye:[48,42,52],target:[-2,0,-8]},bank:{eye:[-14,58,46],target:[-6,0,-12]},'neon-street':{eye:[3.5,2.8,14],target:[-1.5,2.4,-20]},alley:{eye:[1.1,2.3,12],target:[-.3,2.2,-12]},
    // Vehicle interiors are photographed from inside, at the front, looking back down the aisle.
    'train-carriage':{eye:[.75,1.75,4.6],target:[-.1,1.05,-6]},'city-bus':{eye:[.55,1.75,4.4],target:[-.05,1,-4]},
    'private-jet':{eye:[.45,1.5,4],target:[0,.85,-3]},'airliner-cabin':{eye:[.6,1.75,6.2],target:[0,1,-6]},
   };
   if(views[set.id])({eye,target}=views[set.id]);
   const frame=await h.evaluate<string>("(()=>{const s=studio.scene,p=__thumbnailProject;p.template="+JSON.stringify(set.id)+";s.camera.position.set(..."+JSON.stringify(eye)+");s.camera.lookAt(..."+JSON.stringify(target)+");s.render(p,1);return s.output.toDataURL('image/png')})()");
   const input=Buffer.from(frame.split(',')[1],'base64'),webp=await sharp(input).resize(480,300).webp({quality:77}).toBuffer();
   writeFileSync('public/studio-location-thumbs/'+set.id+'.webp',webp);
   writeFileSync('public/studio-location-previews/'+set.id+'.webp',await sharp(input).webp({quality:82}).toBuffer());
   const tile=await sharp(webp).resize(240,150).extend({bottom:23,background:'#1b2027'}).composite([{input:Buffer.from('<svg width="240" height="173"><text x="8" y="166" font-size="11" fill="#e0c5a3">'+set.name.replaceAll('&','&amp;')+'</text></svg>')}]).png().toBuffer();
   tiles.push({input:tile,left:index%6*240,top:Math.floor(index/6)*173});
  }
  if(!only)await sharp({create:{width:1440,height:Math.ceil(SETS.length/6)*173,channels:3,background:'#1b2027'}}).composite(tiles).png().toFile('out/studio-location-thumbnails/contact-sheet.png');
  await h.evaluate("studio.scene.freezeCamera=false;studio.scene.resize(1280,720);for(const actor of studio.scene.actors.values())actor.group.visible=true;studio.scene.render(studio.project,1)");
  console.log('Saved '+(only?.length??SETS.length)+' set thumbnails to public/studio-location-thumbs.');
 });
}
