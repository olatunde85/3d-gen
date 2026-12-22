import {headlightLevel} from '../three/props/vehicle-lights';
import {withRenderer} from '../core/usage';
import {AirView} from './air-view';
import {CITY_SHOPS,cityWater} from './city';
import {RIVAL_CARS,RIVAL_BOAT,RACE_CHECKPOINT,rivalColor} from './city-races';
import {HOSPITAL_COLOR,LOAD_SECONDS} from './paramedic';
import {KITCHEN,KITCHEN_COLOR} from './food-delivery';
/** City service vehicles: the ambulance's paint, or the delivery bike's box. */
const serviceStyle=(livery?:CityLivery)=>livery==='taxi'?{livery:'taxi' as const}:livery==='police'?{livery:'police' as const,accentColor:'#16181b'}:livery==='ambulance'?{livery:'ambulance' as const}:livery==='delivery'?{deliveryBox:true,accentColor:'#26343e'}:{};
import {animateWater} from './water';
import {cityGreens,isGreenBlock} from './city-greens';
import {ParkLife} from './park-life';
import {RUN_REACH,START_REACH,runStart} from './park-run';
import {ViceView,viceDressing} from './vice-view';
import {PenthouseView,penthouseDressing} from './penthouse-view';
import {isPenthouseDrawn} from './penthouse';
import {depotDressing} from './taxi-depot-view';
import {taxiDepotAt} from './taxi-depot';
import {drawMapIcon,type MapIcon} from './map-icons';
import {BOARD_SECONDS,FARE_REACH} from './taxi';
import {waterfront,kitchenDressing,hospitalDressing,policeStationDressing,gunShopDressing,repairShopDressing,SHOPKEEPER_SPOTS} from './shop-dressing';
import {AtmosphereView} from './atmosphere';
import {alongWalk,carPoint,passengerStand,pickupExtractionRadius,walkAround,type DriveVehicle,type CityLivery} from './driving';
import * as T from 'three';
import {useCarSky} from './outdoor-environment';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {SetBuilder} from '../studio/sets/builder';
import {KEY,EXIT,DOOR,blocked,type Block} from './world';
import {isVenueLocation,isVenueBlock,venueArt} from '../venues/play-location';
import {dressLocation} from '../venues/locations';
import {locationDefinition} from './locations';
import {liveTerminal} from '../venues/screens';
import {terminalState} from './terminal-screen';
import type {MissionWorld} from './mission';
import type {EscapeGame} from './runtime';
import {GrenadeView} from './grenade-view';
import {DrivingView} from './driving-view';
import type {GameActor} from './actor';
import {CombatView} from './combat-view';
import {chest,traceShot,makeCombatant,defaultLoadout,type Point3} from './combat';
import {solidVolumes,missionObstacles} from './mission';
import {PickupView} from './pickup-view';
import {PlayCamera} from './camera';
import {TrafficView} from './traffic-view';
import type {CameraSettings,CameraView} from './presentation';
/** A race checkpoint: the ground ring the car must pass and a light column above it. */
function raceGateMarker(strength:number){const group=new T.Group(),material=(opacity:number)=>new T.MeshBasicMaterial({color:'#f2c94c',transparent:true,opacity,side:T.DoubleSide,depthWrite:false});
 group.add(new T.Mesh(new T.RingGeometry(RACE_CHECKPOINT-.35,RACE_CHECKPOINT,64).rotateX(-Math.PI/2),material(.7*strength)));
 const column=new T.Mesh(new T.CylinderGeometry(.9,.9,26,16,1,true),material(.3*strength));column.position.y=13;group.add(column);return group;}

/**
 * A park run ring on the lawn: a filled disc, its rim and, for a ring to reach, a light column seen across the park
 * (the ring after it shows fainter, without one). Raised over the paths (the lawn and paths are a few centimetres thick).
 */
function runMarker(radius:number,beam:boolean,strength=1){const group=new T.Group(),material=(opacity:number)=>new T.MeshBasicMaterial({color:'#b6ff3b',transparent:true,opacity:opacity*strength,side:T.DoubleSide,depthWrite:false});
 group.add(new T.Mesh(new T.CircleGeometry(radius-.4,40).rotateX(-Math.PI/2),material(.26)),new T.Mesh(new T.RingGeometry(radius-.4,radius,48).rotateX(-Math.PI/2),material(.9)));
 if(beam){const column=new T.Mesh(new T.CylinderGeometry(.55,.55,9,16,1,true),material(.22));column.position.y=4.5;group.add(column);}
 group.renderOrder=2;group.visible=false;return group;}

export class GameScene {
 readonly scene=new T.Scene();readonly renderer:T.WebGLRenderer;readonly views=new PlayCamera();
 get camera(){return this.views.camera;}
 get view(){return this.views.view;}
 get azimuth(){return this.views.azimuth;}set azimuth(value:number){this.views.azimuth=value;}
 get zoom(){return this.views.zoom;}set zoom(value:number){this.views.zoom=value;}
 readonly atmosphere=new AtmosphereView();readonly combat=new CombatView();readonly grenades=new GrenadeView();
 readonly supplies=new PickupView();air?:AirView;overwatch?:AirView;pickup?:DrivingView;pursuitView?:DrivingView;pursuitActor?:GameActor;raceView?:DrivingView;raceActor?:GameActor;private hubFleetViews=new Map<string,DrivingView>();private traffic?:TrafficView;private trafficGame?:EscapeGame;private beacons?:T.MeshStandardMaterial[];private hubFleetVersion=-1;private parkLife!:ParkLife;private waterClock=0;private hubPeople:GameActor[]=[];
 private door=new T.Group();private key=new T.Group();private exit:T.Mesh;private marker:T.Mesh;private defendZone:T.Mesh;private questMarker:T.Mesh;private repairMarker:T.Mesh;private gunShopMarker:T.Mesh;
 private companionRing:T.Mesh;private cargo=new T.Group();private parcel=new T.Group();private roadMarker:T.Mesh;private smoke=new T.Group();private sun:T.DirectionalLight;
 private terminals:{index:number;update:ReturnType<typeof liveTerminal>['update']}[]=[];
 private worldGroup=new T.Group();private worldId='';private hubPedSolids?:ReturnType<typeof missionObstacles>;private occluders:T.Group[]=[];private farCull:{object:T.Object3D;x:number;z:number;r:number}[]=[];private warmFrames=0;private interiorDoors:{left:T.Mesh;right:T.Mesh;x:number;z:number;width:number;open:number}[]=[];private shopDoors:{left:T.Mesh;right:T.Mesh;x:number;z:number;open:number}[]=[];private ray=new T.Raycaster();
 private size={w:0,h:0};
 constructor(readonly canvas:HTMLCanvasElement){
  this.renderer=withRenderer(()=>new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'}));this.renderer.setPixelRatio(this.pixelRatio());this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.12;
  this.parkLife=new ParkLife(this.scene);this.vice=new ViceView(this.scene);this.penthouse=new PenthouseView(this.scene);this.scene.add(this.runRing,this.runNext,this.runStarts);this.fareBay.visible=false;this.scene.add(this.fareBay);this.scene.background=new T.Color('#b6c2c6');this.scene.fog=new T.Fog('#b6c2c6',45,110);
  {const pmrem=new T.PMREMGenerator(this.renderer),room=new RoomEnvironment();this.scene.environment=pmrem.fromScene(room,.04).texture;room.dispose();pmrem.dispose();}this.scene.environmentIntensity=.5;useCarSky(this.renderer);
  this.scene.add(this.atmosphere.group,this.smoke);for(let i=0;i<4;i++)this.smoke.add(new T.Mesh(new T.SphereGeometry(.38,8,6),new T.MeshBasicMaterial({color:'#4e5555',transparent:true,opacity:.3,depthWrite:false})));const sun=new T.DirectionalLight('#ffe2ad',3.1);sun.position.set(-12,22,10);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:70});sun.shadow.normalBias=.025;this.sun=sun;this.scene.add(sun,sun.target);
  this.parcel.add(new T.Mesh(new T.BoxGeometry(.42,.32,.36),new T.MeshStandardMaterial({color:'#bd9361',roughness:.9})));this.parcel.add(new T.Mesh(new T.BoxGeometry(.06,.34,.38),new T.MeshStandardMaterial({color:'#e2c8a0',roughness:.85})));this.scene.add(this.parcel);
  this.scene.add(this.combat.group,this.grenades.group);
  this.scene.add(this.supplies.group);
  const gate=new SetBuilder();gate.box([2.9,2.3,.24],[1.45,1.15,0],'#aa7745',.5,.4);for(const x of [.2,2.7])gate.box([.08,2,.06],[x,1.15,.15],'#d4b787');gate.label('STAFF ONLY',[1.45,1.65,.135],1.4,'#eee4c9','#705035');gate.group.name='plain';this.door.add(gate.group);
  // The venues' gate: a wrought-iron leaf with a brass ring.
  const iron=new SetBuilder();iron.group.name='iron';iron.group.visible=false;for(const y of [.25,1.2,2.45])iron.box([2.9,.07,.06],[1.45,y,0],'#1d1f21',.5,.6);for(let x=.06;x<2.9;x+=.16){iron.box([.026,2.5,.026],[x,1.3,0],'#1d1f21',.5,.6);iron.box([.05,.1,.05],[x,2.6,0],'#c9a45c',.3,.9);}for(const x of [.04,2.86])iron.box([.08,2.6,.08],[x,1.3,0],'#1d1f21',.5,.6);const ringMesh=new T.Mesh(new T.TorusGeometry(.42,.03,8,32),new T.MeshStandardMaterial({color:'#c9a45c',metalness:.9,roughness:.28}));ringMesh.position.set(1.45,1.7,0);iron.group.add(ringMesh);this.door.add(iron.group);this.door.position.set(-1.45,0,DOOR.z);this.scene.add(this.door);
  const brass=new T.MeshStandardMaterial({color:'#e9bf62',metalness:.65,roughness:.28});const ring=new T.Mesh(new T.TorusGeometry(.14,.04,8,24),brass);this.key.add(ring);const shaft=new T.Mesh(new T.BoxGeometry(.09,.4,.07),brass);shaft.position.y=-.28;this.key.add(shaft);for(const y of [-.43,-.34]){const tooth=new T.Mesh(new T.BoxGeometry(.18,.055,.07),brass);tooth.position.set(.06,y,0);this.key.add(tooth);}this.key.position.set(KEY.x,1.2,KEY.z);this.scene.add(this.key);
  this.marker=new T.Mesh(new T.RingGeometry(.55,.62,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#e9bf62',transparent:true,opacity:.8,side:T.DoubleSide}));this.marker.position.set(KEY.x,.018,KEY.z);this.scene.add(this.marker);
  this.defendZone=new T.Mesh(new T.RingGeometry(7.85,8,96).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#e9bf62',transparent:true,opacity:.45,side:T.DoubleSide,depthWrite:false}));this.scene.add(this.defendZone);
  this.questMarker=new T.Mesh(new T.RingGeometry(.7,.82,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#82e0dc',transparent:true,opacity:.9,side:T.DoubleSide}));this.scene.add(this.questMarker);
  this.repairMarker=new T.Mesh(new T.RingGeometry(1.7,1.88,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#e8a66f',transparent:true,opacity:.75,side:T.DoubleSide}));this.repairMarker.position.set(CITY_SHOPS.repair.x,.026,CITY_SHOPS.repair.z);this.scene.add(this.repairMarker);
  this.gunShopMarker=new T.Mesh(new T.RingGeometry(1.05,1.2,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#d5aeec',transparent:true,opacity:.75,side:T.DoubleSide}));this.gunShopMarker.position.set(CITY_SHOPS.gun.x,.026,CITY_SHOPS.gun.z);this.scene.add(this.gunShopMarker);
  this.exit=new T.Mesh(new T.RingGeometry(1.25,1.5,64).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#57d7b1',transparent:true,opacity:.6,side:T.DoubleSide}));this.exit.position.set(EXIT.x,.025,EXIT.z);this.scene.add(this.exit);
  this.companionRing=new T.Mesh(new T.RingGeometry(.52,.6,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#87d8ed',transparent:true,opacity:.8,side:T.DoubleSide}));this.companionRing.visible=false;this.scene.add(this.companionRing);
  this.roadMarker=new T.Mesh(new T.RingGeometry(2.2,2.5,64).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#e3c66e',side:T.DoubleSide,transparent:true,opacity:.8}));this.roadMarker.visible=false;this.scene.add(this.roadMarker);
  new ResizeObserver(()=>this.resize()).observe(canvas);this.resize();
 }
 private setWorld(world:MissionWorld){
  if(world.id===this.worldId)return;this.worldGroup.removeFromParent();const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>();this.worldGroup.traverse(o=>{if(o instanceof T.Mesh){geometries.add(o.geometry);for(const material of Array.isArray(o.material)?o.material:[o.material]){materials.add(material);for(const value of Object.values(material))if(value instanceof T.Texture)textures.add(value);}}});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());this.worldGroup=new T.Group();this.occluders=[];this.terminals=[];this.interiorDoors=[];this.shopDoors=[];this.worldId=world.id;this.hubPedSolids=world.hub?missionObstacles(world,1):undefined;
  // A venue (the mansion, the bank) brings its own art: its solids, walls and gate partition are drawn by it, not as boxes.
  const venueId=isVenueLocation(world.location)?world.location:undefined,venue=venueId?venueArt(venueId):undefined,original=venueId?locationDefinition(venueId).blocks:[];
  // The other locations are drawn block by block by their own art (src/venues/locations.ts).
  const dressing=venue?undefined:dressLocation(world);
  for(const child of this.door.children)child.visible=(child.name==='iron')===!!(venue||dressing);
  const military=world.location!=='depot',setMinZ=world.getaway?.course?.startZ??world.bounds.minZ,b=new SetBuilder('day','stone');if(!venue&&!dressing)b.floor(world.location==='desert-compound'?'#bdab83':world.location==='market-street'?'#a99a83':world.location==='urban-block'?'#777e82':military?'#9da08b':'#8b9290',Math.max(140,Math.abs(world.bounds.minZ)*2+30));
  // All solid world props use the very same dimensions as the gameplay colliders.
  // A city plot's buildings share one builder, so a whole plot costs a few draw calls and fades as one.
  const plots=new Map<string,{c:SetBuilder;minX:number;maxX:number;minZ:number;maxZ:number}>();
  for(let block of world.blocks){const plot=/^(city-block-[we]\d+-[ns]\d+)-\d+$/.exec(block.id)?.[1],shared=plot?plots.get(plot)??{c:new SetBuilder(),minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity}:undefined,c=shared?.c??new SetBuilder();
   if(plot&&shared){plots.set(plot,shared);shared.minX=Math.min(shared.minX,block.x-block.w/2);shared.maxX=Math.max(shared.maxX,block.x+block.w/2);shared.minZ=Math.min(shared.minZ,block.z-block.d/2);shared.maxZ=Math.max(shared.maxZ,block.z+block.d/2);}
   if(block.id.startsWith('objective-terminal-')){this.addTerminal(block);continue;}
   if(block.kind==='water'){this.worldGroup.add(waterfront(block));continue;}
   if(isGreenBlock(block.id)||isPenthouseDrawn(block.id))continue;
   if(dressing?.drawn.has(block.id)||/^shop-(gun|repair)-(counter|bench|keeper)$/.test(block.id))continue;
   if(venue){
    if(isVenueBlock(world.location,block.id)||block.id.startsWith('partition-'))continue;
    const was=original.find(o=>o.id===block.id);
    // A helicopter landing zone moves the south wall out (the venue's south side moves with it) and lengthens the side walls: only the added length is drawn.
    // (At the harbour a boat's pier takes the north wall out over the water, where nothing is drawn.)
    if(was&&block.id!=='south'&&(block.id==='west'||block.id==='east')&&block.d>was.d+.01){const from=was.z+was.d/2,to=block.z+block.d/2;if(to-from<.01)continue;block={...block,z:(from+to)/2,d:to-from};}
    else if(was)continue;
   }
   // The roof occupies the top 18 cm of a building, rather than sharing its
   // top face with a second full-height box (which flickers as the view moves).
   const bodyHeight=block.kind==='building'?block.h-.18:block.h-(block.baseY??0);
   if(block.id.startsWith('road-cone-')){const cone=new T.Mesh(new T.ConeGeometry(block.w/2,block.h-.08,12),c.material(block.color,.8));cone.position.set(block.x,.08+(block.h-.08)/2,block.z);cone.castShadow=true;cone.receiveShadow=true;c.group.add(cone);}else c.box([block.w,bodyHeight,block.d],[block.x,(block.baseY??0)+bodyHeight/2,block.z],block.color,.85);
   if(block.id.startsWith('road-block-')){for(let x=block.x-block.w/2+.4;x<block.x+block.w/2-.3;x+=1.4)for(const side of [-1,1]){c.box([.5,.32,.03],[x,.68,block.z+side*(block.d/2+.018)],'#3d423b');}}else if(block.id.startsWith('road-cone-')){c.box([.43,.08,.43],[block.x,.04,block.z],'#424b42');const stripe=new T.Mesh(new T.CylinderGeometry(.075,.115,.1,12),c.material('#f3dca7',.8));stripe.position.set(block.x,.42,block.z);c.group.add(stripe);}
   else if(block.kind==='container'){
    for(let z=-block.d/2+.25;z<block.d/2;z+=.45)for(const side of [-1,1])c.box([.045,block.h-.12,.045],[block.x+side*(block.w/2+.015),block.h/2,block.z+z],block.color);
    c.label(block.id==='store-03'?'03 / FREIGHT':'ARA / LOGISTICS',[block.x,1.65,block.z+block.d/2+.035],Math.min(2.5,block.w-.4),'#e0ded1',block.color);
   }else if(block.id.startsWith('city-block-')){
    c.box([block.w,.18,block.d],[block.x,block.h-.09,block.z],'#57666c',.65);
    // A band of glass per floor on every side, and a darker shopfront at street level, so each block reads as a lived-in building.
    for(const [nx,nz] of [[0,1],[0,-1],[1,0],[-1,0]]){const along=nz?block.w:block.d,fx=block.x+nx*(block.w/2+.02),fz=block.z+nz*(block.d/2+.02),size=(w:number,h:number):[number,number,number]=>nz?[w,h,.04]:[.04,h,w];
     c.box(size(along-.8,2.2),[fx,1.25,fz],'#3e4a4f',.35,.2);
     for(let y=4.6;y<block.h-1.2;y+=3.2)c.box(size(along-1.6,1.25),[fx,y,fz],'#8aa2aa',.22,.35);}
   }else if(block.kind==='building'){
    c.box([block.w,.18,block.d],[block.x,block.h-.09,block.z],world.location==='desert-compound'?'#aa8a64':world.location==='urban-block'?'#697175':'#46594d',.7);
    const front=block.z+block.d/2+.015;
    if(block.id==='hangar'&&world.location==='military-base'){
     c.box([block.w*.76,2.8,.018],[block.x,1.4,front],'#354947');
     for(let y=.25;y<2.8;y+=.32)c.box([block.w*.76,.025,.025],[block.x,y,front+.012],'#809187');
    }else{
     c.box([1.05,2,.018],[block.x,1,front],'#3d5147');
     for(const side of [-1,1]){c.box([1.25,.85,.02],[block.x+side*block.w*.3,1.7,front],'#aabfc0',.25,.35);c.box([.04,.85,.03],[block.x+side*block.w*.3,1.7,front+.015],'#405348');}
    }
    if(world.location==='urban-block')for(let y=3.5;y<block.h-1;y+=1.7)for(const side of [-1,1])c.box([1.2,.9,.025],[block.x+side*block.w*.28,y,front+.02],'#79969c',.25,.3);
    c.label(world.location==='desert-compound'?'COMPOUND':world.location==='market-street'?(block.id==='hangar'?'MARKET':'VILLAGE STORE'):world.location==='urban-block'?'CITY / '+block.id.toUpperCase():block.id==='hangar'?'HANGAR  /  04':block.id==='command'?'OPERATIONS':'BARRACKS',[block.x,block.h-.43,front+.025],block.w*.64,'#e4e6cf','#495e52');
   }else if(block.kind==='crate'&&block.h>.7&&!block.baseY){
    for(const y of [.12,block.h-.12])c.box([block.w+.02,.07,block.d+.02],[block.x,y,block.z],'#655037');
   }
   if(plot)continue;
   c.compact();c.group.userData.fade=1;c.group.userData.blockId=block.id;c.group.userData.bounds={x:block.x,z:block.z,r:Math.hypot(block.w,block.d)*.6};this.occluders.push(c.group);this.worldGroup.add(c.group);
  }
  if(world.greens?.length)this.worldGroup.add(cityGreens(world.greens,world.blocks));
  for(const [id,{c,minX,maxX,minZ,maxZ}] of plots){c.compact();c.group.userData.fade=1;c.group.userData.blockId=id;c.group.userData.bounds={x:(minX+maxX)/2,z:(minZ+maxZ)/2,r:Math.hypot(maxX-minX,maxZ-minZ)*.6};this.occluders.push(c.group);this.worldGroup.add(c.group);}
  for(const [id,shop,label,color] of [['repair',CITY_SHOPS.repair,'ARA / VEHICLE REPAIR','#d9935d'],['gun',CITY_SHOPS.gun,'ARA / GUN PAWN','#b98ac9']] as const){if(!world.blocks.some(block=>block.id===`shop-${id}-roof`))continue;const facade=new SetBuilder(),side=shop.side;facade.box([9.6,.06,10],[side*24.7,.035,32],id==='repair'?'#726e66':'#555d61');facade.box([.1,.16,4],[shop.front,2.51,32],color);const sign=facade.label(label,[shop.front-side*.09,2.84,32],4.3,'#fff8eb','#243a3d');sign.rotation.y=side<0?Math.PI/2:-Math.PI/2;const big=facade.label(id==='gun'?'PAWN SHOP':'AUTO REPAIR',[shop.front-side*.12,4.6,32],8.6,'#ffffff',color);big.rotation.y=sign.rotation.y;this.worldGroup.add(facade.group,id==='gun'?gunShopDressing():repairShopDressing());const material=new T.MeshStandardMaterial({color:id==='repair'?'#9b6e4b':'#5b5064',metalness:.2,roughness:.55}),panel=(z:number)=>{const mesh=new T.Mesh(new T.BoxGeometry(.09,2.35,1.75),material);mesh.position.set(shop.front,1.175,z);mesh.castShadow=true;this.worldGroup.add(mesh);return mesh;};this.shopDoors.push({left:panel(31.1),right:panel(32.9),x:shop.front,z:32,open:0});}
  {const hospital=world.blocks.find(block=>block.id.startsWith('city-block-')&&block.color===HOSPITAL_COLOR);if(hospital)this.worldGroup.add(hospitalDressing(hospital));const kitchen=world.blocks.find(block=>block.id===KITCHEN.blockId&&block.color===KITCHEN_COLOR);if(kitchen)this.worldGroup.add(kitchenDressing(kitchen));const station=world.blocks.find(block=>block.id.startsWith('city-block-')&&block.color==='#4d6a86');if(station)this.worldGroup.add(policeStationDressing(station));if(world.blocks.some(block=>block.id==='vice-casino-roof'))this.worldGroup.add(viceDressing());{const north=world.blocks.find(block=>block.id==='taxi-depot-wall-north');if(north)this.worldGroup.add(depotDressing(taxiDepotAt(north.z+16.8)));}if(world.blocks.some(block=>block.id==='penthouse-pool')){const p=penthouseDressing();this.worldGroup.add(p.group,p.roof);this.occluders.push(p.roof);}}
  for(const doorway of world.doors){const material=new T.MeshStandardMaterial({color:world.location==='urban-block'?'#51656d':'#806f58',metalness:.35,roughness:.48});const panel=(side:number)=>{const mesh=new T.Mesh(new T.BoxGeometry(doorway.width/2,2.25,.075),material);mesh.position.set(doorway.x+side*doorway.width/4,1.125,doorway.z+.06);mesh.castShadow=true;mesh.receiveShadow=true;this.worldGroup.add(mesh);return mesh;};this.interiorDoors.push({...doorway,left:panel(-1),right:panel(1),open:0});}
  for(const p of world.blocks.filter(b=>b.id.startsWith('floodlight-')))b.box([.65,.25,.35],[p.x,4,p.z],'#d4d1bc');
  if(world.location==='market-street'&&!dressing){for(const block of world.blocks.filter(b=>b.kind==='building')){b.box([block.w+.2,.12,1.5],[block.x,2.5,block.z+block.d/2+.75],'#a45848');}}
  if(military&&!venue&&!dressing){
   // Studio military-set palette and architecture, adapted to this collision-verified play area.
   b.box([6,.012,world.bounds.maxZ-setMinZ-.5],[0,.002,(setMinZ+world.bounds.maxZ)/2],'#7c8178');
   b.box([world.bounds.maxX-world.bounds.minX-.5,.012,4],[0,.003,-12],'#7c8178');
   for(let z=setMinZ+2;z<world.bounds.maxZ-1;z+=4)b.box([.12,.014,1.5],[0,.01,z],'#dbddc7');
   if(world.location==='military-base'){const pad=new T.Mesh(new T.RingGeometry(3,3.1,48).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:'#d9ddc4',roughness:.9}));pad.position.set(15,.014,15);b.group.add(pad);
   for(const x of [14.2,15.8])b.box([.1,.018,2.4],[x,.012,15],'#d9ddc4');b.box([1.6,.018,.1],[15,.012,15],'#d9ddc4');}
   // Towers and background barracks sit beyond the solid perimeter, outside navigable bounds.
   if(world.location==='military-base')for(const x of [world.bounds.minX-2,world.bounds.maxX+2])for(const z of [setMinZ-1,world.bounds.maxZ-1]){
    for(const dx of [-1,1])for(const dz of [-1,1])b.box([.16,5,.16],[x+dx,2.5,z+dz],'#4d5d50');
    b.box([2.8,.18,2.8],[x,4.9,z],'#495e52');b.box([2.6,1.5,2.6],[x,5.7,z],'#7d8975');
    b.box([2.3,.65,.03],[x,5.9,z+1.32],'#a2b7b4',.25,.3);b.box([3.2,.2,3.2],[x,6.6,z],'#495e52');
   }
   for(const x of [-34,34])for(const [i,z]of [-22,3,28].entries()){const h=world.location==='urban-block'?10+i*4:world.location==='market-street'?4.5:3.6,color=world.location==='urban-block'?'#7e8b91':world.location==='desert-compound'?'#b69a72':'#a29478';b.box([9,h,10],[x,h/2,z],color);b.box([9.5,.2,10.5],[x,h+.1,z],world.location==='military-base'?'#5a685d':'#8c8b7b');if(world.location==='urban-block')for(let y=2;y<h-1;y+=2)for(const dx of [-2,0,2])b.box([1.1,1.1,.04],[x+dx,y,z+5.03],'#516b78');if(world.location==='desert-compound')b.palm(x+(x>0?-6:6),z+5,5+i);if(world.location==='market-street')b.tree(x+(x>0?-6:6),z+5,4+i);}
   b.label(world.location==='market-street'?'MARKET / CHECKPOINT':world.location==='urban-block'?'CITY / CHECKPOINT':world.location==='desert-compound'?'COMPOUND / EXIT':'CHECKPOINT  /  STOP',[world.gate.x,world.gateClearance+.5,world.gate.z],3.7,'#e4e6cf','#495e52');
  }else if(!venue&&!dressing){
   for(let z=-3;z<14;z+=3)b.box([.12,.012,1.5],[0,.005,z],'#d9c691');
   for(const x of [-12,12]){b.box([.12,.015,11],[x,.008,8],'#c2c6b9');b.box([2.4,.015,.12],[x,.008,13.4],'#c2c6b9');}
   for(let i=0;i<11;i++){const x=-35+i*7,h=5+(i%4)*2;b.box([5,h,5],[x,h/2,Math.min(-28,world.bounds.minZ-10)],'#75878c');}
   b.label('AUTHORIZED EXIT',[world.gate.x,world.gateClearance+.5,world.gate.z],3.7,'#e7e4d3','#344c4f');
  }
  if(world.getaway?.course){const start=world.getaway.course.startZ,end=world.bounds.minZ;b.box([world.bounds.maxX*2-.5,.02,start-end],[0,.025,(start+end)/2],'#737e79');for(let z=start-2;z>end+2;z-=6)b.box([.12,.015,2],[0,.045,z],'#e1d8ae');for(const x of [-world.bounds.maxX+1,world.bounds.maxX-1])b.box([.12,.015,start-end],[x,.045,(start+end)/2],'#c5cbb6');}
  this.cargo=new T.Group();if(world.cargo){const c=new SetBuilder(),p=world.cargo.position;
   if(world.cargo.kind==='briefcase'){c.box([.5,.3,.16],[p.x,.97,p.z],'#3f4e49',.45,.3);for(const x of [-.14,.14])c.box([.035,.06,.02],[p.x+x,.99,p.z+.09],'#c6c7ae',.25,.6);for(const x of [-.09,.09])c.box([.025,.09,.03],[p.x+x,1.16,p.z],'#bdbea5',.3,.6);c.box([.2,.025,.03],[p.x,1.2,p.z],'#bdbea5');}
   else{c.box([.48,.36,.36],[p.x,.99,p.z],'#b18e61');c.box([.065,.365,.365],[p.x,.99,p.z],'#e1c99b');c.box([.2,.07,.012],[p.x+.09,1.01,p.z+.19],'#e7e2d1');}
   c.compact();this.cargo=c.group;this.worldGroup.add(this.cargo);
  }
  if(world.story==='rescue')b.label('HOLDING AREA',[world.rescue.captive.x,1.9,setMinZ+.24],3.3,'#dbf7ff','#304e57');
  else if(world.story==='escape')b.label('KEY CONTROL',[world.key.x,1.9,world.gate.z+.24],4,'#e8e4cb','#455658');
  if(!venue)b.box([world.gateWidth+.6,.3,.5],[world.gate.x,world.gateClearance+.15,world.gate.z],'#344c4f');if(world.getaway&&!venue)for(const side of [-1,1])b.box([.2,world.gateClearance+.3,.3],[world.gate.x+side*(world.gateWidth/2+.17),(world.gateClearance+.3)/2,world.gate.z],'#344c4f');
  b.compact();this.worldGroup.add(b.group);
  if(venue)this.placeVenue(venue.group,world,original);
  if(dressing)this.placeVenue(dressing.group,world,world.blocks);
  if(world.helipad){const pad=world.helipad;const across=Math.abs(Math.sin(pad.yaw))>.7;b.box(across?[11,.018,9]:[9,.018,11],[pad.x,.012,pad.z],'#6e7e76');b.label('H',[pad.x,.03,pad.z],3,'#d6e5c4','#6e7e76');}
  const sign=new SetBuilder();sign.label(world.hub?'NEXT MISSION':'EXTRACTION',[world.exit.x,2.1,world.exit.z-1.8],3,'#c7ffe8','#276354');this.worldGroup.add(sign.group);this.scene.add(this.worldGroup);
  // In the city, the parts of the world small enough to sit in one place (a plot's buildings, a shop front) are drawn only
  // while they are inside the fog; the ground, the roads and the parks stay.
  // Everything is drawn for the first frames, while the city loads, so no building is first sent to the graphics card
  // (a stall) when it later comes out of the fog.
  this.farCull=[];this.warmFrames=3;if(world.hub)for(const part of this.worldGroup.children){const box=new T.Box3().setFromObject(part);if(box.isEmpty())continue;const size=box.getSize(new T.Vector3());if(Math.max(size.x,size.z)>70)continue;const c=box.getCenter(new T.Vector3());this.farCull.push({object:part,x:c.x,z:c.z,r:Math.hypot(size.x,size.z)/2});}this.worldGroup.updateMatrixWorld(true);
 }
 /** A venue's sections join the world; walls, floors and roofs fade (each with its own materials) when they hide the player. */
 private placeVenue(group:T.Group,world:MissionWorld,original:readonly Block[]){
  const south=world.blocks.find(b=>b.id==='south'),was=original.find(b=>b.id==='south');
  for(const section of [...group.children]){
   if(section.name==='gate-wings'&&world.gateWidth>2.95)continue;
   // The chain across the harbour's pier comes down when a boat waits there.
   if(section.name==='pier-chain'&&world.boat)continue;
   if(section.name==='perimeter-south'&&south&&was)section.position.z+=south.z-was.z;
   this.worldGroup.add(section);
   const kind=section.userData.section as string|undefined,box=section.userData.box as T.Box3|undefined;
   if(!kind||kind==='static'||!box)continue;
   const own=new Map<T.Material,T.Material>();
   section.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh)return;const material=m.material as T.Material;let copy=own.get(material);if(!copy){copy=material.clone();own.set(material,copy);}m.material=copy;});
   const centre=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());
   section.userData.fade=1;section.userData.bounds={x:centre.x,z:centre.z,r:Math.hypot(size.x,size.z)/2};this.occluders.push(section as T.Group);
  }
 }
 /** A download terminal: a console with a monitor whose screen shows the download (see terminal-screen.ts). */
 private addTerminal(block:Block){
  const index=Number(block.id.slice('objective-terminal-'.length)),g=new T.Group(),screen=liveTerminal('Secure terminal');
  const metal=new T.MeshStandardMaterial({color:'#39434a',metalness:.55,roughness:.38}),dark=new T.MeshStandardMaterial({color:'#15191c',metalness:.35,roughness:.45}),glow=new T.MeshStandardMaterial({color:'#5cc8ff',emissive:'#5cc8ff',emissiveIntensity:1.6});
  const add=(geometry:T.BufferGeometry,material:T.Material,x:number,y:number,z:number,rx=0,parent:T.Object3D=g)=>{const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.rotation.x=rx;m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;};
  add(new T.BoxGeometry(.58,.86,.38),metal,0,.43,0);add(new T.BoxGeometry(.66,.05,.46),dark,0,.885,.02);
  add(new T.BoxGeometry(.46,.018,.15),dark,0,.92,.13,-.08);for(let i=0;i<4;i++)add(new T.BoxGeometry(.42,.004,.02),metal,0,.931,.08+i*.033,-.08);
  add(new T.BoxGeometry(.6,.018,.012),glow,0,.62,.196);add(new T.BoxGeometry(.05,.22,.05),metal,0,1.02,-.12);
  const head=new T.Group();head.position.set(0,1.3,-.1);head.rotation.x=-.12;g.add(head);
  add(new T.BoxGeometry(.66,.42,.045),dark,0,0,0,0,head);const face=new T.Mesh(new T.PlaneGeometry(.62,.3625),screen.material);face.position.z=.024;head.add(face);
  g.position.set(block.x,0,block.z);this.worldGroup.add(g);this.terminals.push({index,update:screen.update});
 }
 configurePickup(actor:GameActor,game:EscapeGame,companion?:GameActor){
  if(game.air){const kind=game.air.kind??'helicopter';if(!this.air||this.air.hero!==actor||this.air.companion!==companion||this.air.kind!==kind){this.air?.dispose();this.air=new AirView(actor,companion,false,kind);this.scene.add(this.air.group);}game.configureAir(this.air.fit);}else{this.air?.dispose();this.air=undefined;}
  if(game.mission.overwatch){if(!this.overwatch||this.overwatch.hero!==actor){this.overwatch?.dispose();this.overwatch=new AirView(actor,undefined,true);this.scene.add(this.overwatch.group);}}else{this.overwatch?.dispose();this.overwatch=undefined;}

  if(!game.assaultCarEnabled){this.pursuitView?.dispose();this.pursuitView=undefined;}
  if(!game.car){this.pickup?.dispose();this.pickup=undefined;return;}
  if(!this.pickup||this.pickup.actor!==actor||this.pickup.passengerActor!==companion||this.pickup.settings.color!==game.vehicleSettings.color||this.pickup.settings.model!==game.vehicleSettings.model||this.pickup.settings.livery!==game.vehicleSettings.livery||this.pickup.passengerRadius!==(game.companion?.radius??game.player.radius)){this.pickup?.dispose();this.pickup=new DrivingView(actor,game.vehicleSettings,game.player.radius,game.companion?.radius,serviceStyle(game.vehicleSettings.livery));this.scene.add(this.pickup.vehicle.group);}
  game.configureCar(this.pickup.fit);if(companion){this.pickup.configurePassenger(companion,game.car!);game.configureCar(this.pickup.fit);}
 }
 /** Pixels per CSS pixel, capped for speed; recordings raise the cap through `window.araPixelRatioCap`. */
 private pixelRatio(){return Math.min(devicePixelRatio,(window as {araPixelRatioCap?:number}).araPixelRatioCap??1.25);}
 private resize(){const r=this.canvas.getBoundingClientRect(),ratio=this.pixelRatio();if(!r.width||!r.height||r.width===this.size.w&&r.height===this.size.h&&ratio===this.renderer.getPixelRatio())return;this.size={w:r.width,h:r.height};this.renderer.setPixelRatio(ratio);this.renderer.setSize(r.width,r.height,false);}
 configurePursuit(actor:GameActor,game:EscapeGame){if(!game.assaultCarEnabled)return;const police=game.hub&&game.city.police;if(!this.pursuitView||this.pursuitActor!==actor||(this.pursuitView.settings.model==='saloon')!==police){this.pursuitView?.dispose();this.pursuitActor=actor;this.beacons=undefined;this.pursuitView=police?new DrivingView(actor,{model:'saloon',color:'#f1f1ec',pace:'standard'},.38,.38,{livery:'police',accentColor:'#16181b'}):new DrivingView(actor,{color:'#6b5349',pace:'standard'},.38);this.scene.add(this.pursuitView.vehicle.group);}game.configurePursuit(this.pursuitView.fit);}
 private rivals:{view:DrivingView;actor:GameActor;boat?:boolean;color?:string}[]=[];private rivalRun?:object;private patient?:GameActor;private customer?:GameActor;private fareActor?:GameActor;private served?:{order:object;x:number;z:number;yaw:number;age:number};private patientCombat=makeCombatant({...defaultLoadout(),health:100});private patientSerial?:object;readonly vice:ViceView;private penthouse:PenthouseView;private runRing=runMarker(RUN_REACH,true);private runNext=runMarker(RUN_REACH,false,.4);private runStarts=new T.Group();
 private fareBay=(()=>{const g=new T.Group(),m=(color:string)=>new T.MeshBasicMaterial({color,transparent:true,side:T.DoubleSide,depthWrite:false});g.add(new T.Mesh(new T.CircleGeometry(FARE_REACH-1,48).rotateX(-Math.PI/2),m('#f2c230')),new T.Mesh(new T.RingGeometry(FARE_REACH-1.35,FARE_REACH-1,48).rotateX(-Math.PI/2),m('#ffd84a')));const beam=new T.Mesh(new T.CylinderGeometry(.5,.5,14,16,1,true),m('#ffd84a'));beam.position.y=7;g.add(beam);g.renderOrder=2;return g;})();private orderRing=new T.Mesh(new T.RingGeometry(1.6,1.95,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#ffa94d',transparent:true,opacity:.8,side:T.DoubleSide,depthWrite:false}));private patientRing=new T.Mesh(new T.RingGeometry(2.2,2.6,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#ff5a5f',transparent:true,opacity:.8,side:T.DoubleSide,depthWrite:false}));
 private raceStarts:T.Mesh[]=[];/** The checkpoint to reach, with a tall light column seen over the rooftops, and the one after it, dimmer, so the turn can be planned. */
 private raceGates=[raceGateMarker(1),raceGateMarker(.5),raceGateMarker(.3)];
 /** City street races: the rival's car, driven by a clone of one of the city's people, and the start and checkpoint rings. */
 private configureCityRaces(actor:GameActor,game:EscapeGame){
  for(const r of this.rivals){r.view.dispose();r.actor.dispose();}this.rivals=[];for(const m of this.raceStarts){m.removeFromParent();m.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(o.material as T.Material).dispose();}});}this.raceStarts=[];
  this.patient?.dispose();this.patient=undefined;this.customer?.dispose();this.customer=undefined;this.fareActor?.dispose();this.fareActor=undefined;this.patientRing.removeFromParent();this.orderRing.removeFromParent();if(game.hub&&game.city.foodDelivery){this.orderRing.visible=false;this.scene.add(this.orderRing);}
  if(game.hub&&game.city.foodDelivery&&this.hubPeople.length){this.customer=this.hubPeople[0].clone();this.customer.render.group.visible=false;this.scene.add(this.customer.render.group);}
  if(game.hub&&game.city.paramedic&&this.hubPeople.length){this.patient=this.hubPeople[this.hubPeople.length-1].clone();this.patient.render.group.visible=false;this.scene.add(this.patient.render.group);this.patientRing.visible=false;this.scene.add(this.patientRing);}
  if(!game.hub||!game.cityRaces.length){for(const m of this.raceGates)m.removeFromParent();return;}
  for(const [i,look]of RIVAL_CARS.entries()){const driver=(this.hubPeople[i%Math.max(1,this.hubPeople.length)]??actor).clone(),view=new DrivingView(driver,{model:look.model,color:look.color,pace:'fast'},.38,.38,{livery:'racing',number:7+i});view.vehicle.group.visible=false;driver.render.group.visible=false;this.scene.add(view.vehicle.group,driver.render.group);this.rivals.push({view,actor:driver,color:look.color});}
  if(cityWater(game.city)){const driver=(this.hubPeople[1%Math.max(1,this.hubPeople.length)]??actor).clone(),view=new DrivingView(driver,{model:RIVAL_BOAT.model,color:RIVAL_BOAT.color,pace:'fast'},.38,.38);view.vehicle.group.visible=false;driver.render.group.visible=false;this.scene.add(view.vehicle.group,driver.render.group);this.rivals.push({view,actor:driver,boat:true});}
  game.configureRivals(this.rivals.filter(r=>!r.boat).map(r=>r.view.fit),this.rivals.find(r=>r.boat)?.view.fit);
  for(const race of game.cityRaces){const ring=new T.Mesh(new T.RingGeometry(2.6,3.1,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#f2c94c',transparent:true,opacity:.8,side:T.DoubleSide,depthWrite:false}));ring.position.set(race.start.x,race.boat?.07:.03,race.start.z);const column=new T.Mesh(new T.CylinderGeometry(2.4,2.4,18,20,1,true),new T.MeshBasicMaterial({color:'#f2c94c',transparent:true,opacity:.16,side:T.DoubleSide,depthWrite:false}));column.position.y=9;ring.add(column);this.scene.add(ring);this.raceStarts.push(ring);}
  for(const m of this.raceGates){m.visible=false;this.scene.add(m);}
 }
 configureRace(actor:GameActor,game:EscapeGame){this.raceView?.dispose();this.raceActor?.dispose();this.raceView=undefined;this.raceActor=undefined;if(!game.sideQuests.some(q=>q.id==='street-race'))return;const rival=actor.clone(),view=new DrivingView(rival,{model:'sports_car',color:'#a83d38',pace:'relaxed'},.38);try{game.configureRace(view.fit);}catch(error){view.dispose();rival.dispose();throw error;}this.raceActor=rival;this.raceView=view;this.scene.add(view.vehicle.group);}
 private keepers:{gun?:GameActor;repair?:GameActor}={};
 configureHubPedestrians(actors:GameActor[],keepers:{gun?:GameActor;repair?:GameActor}={}){for(const actor of [...this.hubPeople,...Object.values(this.keepers)])actor?.render.group.removeFromParent();this.hubPeople=actors;this.keepers=keepers;for(const actor of [...actors,...Object.values(keepers)]){if(!actor)continue;actor.render.group.rotation.z=0;this.scene.add(actor.render.group);}}
 configureHubFleet(actor:GameActor,game:EscapeGame){
  if(!game.hub){this.configureCityRaces(actor,game);for(const view of this.hubFleetViews.values())view.dispose();this.hubFleetViews.clear();this.hubFleetVersion=-1;this.traffic?.dispose();this.traffic=undefined;this.trafficGame=undefined;return;}
  let initial:DrivingView[]|undefined;
  if(!game.hubFleet.length&&this.hubFleetVersion<0){const models=['sports_car','danfo','suv','keke','motorcycle','saloon','pickup','van','scooter','muscle','truck','bus','quad']as const,colors=['#a83d38','#536268','#c79239','#506d79','#b7a76f','#356e5c'];const specs:{model:DriveVehicle;color:string;livery?:CityLivery}[]=[...Array.from({length:game.city.traffic},(_,i)=>({model:models[i%models.length],color:colors[(i*3+Math.floor(i/4))%colors.length]})),...(game.city.paramedic?[{model:'suv' as const,color:'#f3f3ef',livery:'ambulance' as const}]:[]),...(game.city.police?[0,1].map(()=>({model:'saloon' as const,color:'#f1f1ec',livery:'police' as const})):[]),{model:'saloon' as const,color:'#f2c230',livery:'taxi' as const},...(game.landmarks.taxi.depot?[0,1,2].map(()=>({model:'saloon' as const,color:'#f2c230',livery:'taxi' as const})):[]),...(game.landmarks.penthouse?[{model:'sports_car' as const,color:'#15171c',livery:'garage' as const}]:[]),...(game.city.foodDelivery?[{model:'motorcycle' as const,color:'#e77838',livery:'delivery' as const}]:[]),...(cityWater(game.city)?[{model:'motorboat' as const,color:'#ece9e0'}]:[])];initial=specs.map(item=>new DrivingView(actor,{model:item.model,color:item.color,pace:'standard'},game.player.radius,game.player.radius,serviceStyle(item.livery)));try{game.configureHubFleet(specs.map((item,i)=>({...item,fit:initial![i].fit})));}catch(error){initial.forEach(view=>view.dispose());throw error;}}
  const next=new Map<string,DrivingView>();for(const [i,slot]of game.hubFleet.entries()){const view=this.hubFleetViews.get(slot.id)??initial?.[i]??new DrivingView(actor,{model:slot.model,color:slot.color,pace:'standard'},game.player.radius,game.player.radius,serviceStyle(slot.livery));next.set(slot.id,view);if(!view.vehicle.group.parent)this.scene.add(view.vehicle.group);}for(const [id,view]of this.hubFleetViews)if(!next.has(id))view.dispose();this.hubFleetViews=next;this.hubFleetVersion=game.hubFleetVersion;
  // Moving traffic is measured once per district visit, after the parked cars that its streets must avoid.
  if(this.trafficGame!==game){this.trafficGame=game;if(this.traffic&&this.traffic.actor!==actor){this.traffic.dispose();this.traffic=undefined;}
   if(game.city.movingTraffic>0){this.traffic??=new TrafficView(actor,game.player.radius);game.configureTraffic(this.traffic.specs(game.city.movingTraffic));this.traffic.paveRoads(game.trafficPaths);this.scene.add(this.traffic.group);}else{this.traffic?.dispose();this.traffic=undefined;game.configureTraffic([]);}this.configureCityRaces(actor,game);}
 }
 configureCamera(settings:CameraSettings,game:EscapeGame){this.views.configure(settings,game.player);this.positionCamera(game,0);}
 setView(view:CameraView,game:EscapeGame){const changed=this.views.setView(view,game.player);this.positionCamera(game,0);return changed;}
 cycleView(game:EscapeGame,direction=1){const changed=this.views.cycle(game.player,direction);this.positionCamera(game,0);return changed;}
 rotate(horizontal:number,vertical=0){this.views.rotate(horizontal,vertical);}
 dolly(delta:number){this.views.dolly(delta);}
 resetCamera(game:EscapeGame){this.views.reset(game.player);this.positionCamera(game,0);}
 private positionCamera(game:EscapeGame,dt:number){this.views.update(game.player,dt,this.size.w/Math.max(1,this.size.h),this.size.h,game.vehicleBusy?game.car:undefined,{aiming:game.playerCombat.aiming,blocks:game.world.blocks});}
 projectPoint(p:Point3){const v=new T.Vector3(p.x,p.y,p.z).project(this.camera);return {x:(v.x+1)*this.size.w/2,y:(1-v.y)*this.size.h/2,visible:v.z<1&&v.z>-1&&Math.abs(v.x)<1.1&&Math.abs(v.y)<1.1,nx:v.x,ny:v.y,behind:v.z>1,w:this.size.w,h:this.size.h};}
 pickGrenade(point:{x:number;y:number},game:EscapeGame):Point3 {
  const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(point.x,point.y),this.camera);
  let hit=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3()),distance=hit?hit.distanceTo(ray.ray.origin):Infinity;
  for(const v of solidVolumes(game.world,game.door)){const p=ray.ray.intersectBox(new T.Box3(new T.Vector3(v.minX,v.baseY??0,v.minZ),new T.Vector3(v.maxX,v.h,v.maxZ)),new T.Vector3());if(p&&p.distanceTo(ray.ray.origin)<distance){hit=p;distance=p.distanceTo(ray.ray.origin);}}
  return hit?{x:hit.x,y:hit.y,z:hit.z}:{x:game.player.x-Math.sin(this.azimuth)*8,y:0,z:game.player.z-Math.cos(this.azimuth)*8};
 }
 pickAim(point:{x:number;y:number},game:EscapeGame):Point3&{id?:string}{
  const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(point.x,point.y),this.camera);let best:{distance:number;id:string;point:Point3}|undefined;
  for(const e of game.enemies){if(e.combat.health<=0)continue;const box=new T.Box3(new T.Vector3(e.x-e.radius-.12,e.y,e.z-e.radius-.12),new T.Vector3(e.x+e.radius+.12,e.y+e.height,e.z+e.radius+.12)),hit=ray.ray.intersectBox(box,new T.Vector3());if(hit){const distance=hit.distanceTo(ray.ray.origin);if(!best||distance<best.distance)best={distance,id:e.id,point:chest(e)};}}
  if(best)return {...best.point,id:best.id};
  const hit=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-chest(game.player).y),new T.Vector3());
  return hit?{x:hit.x,y:hit.y,z:hit.z}:this.forwardAim(game);
 }
 forwardAim(game:EscapeGame):Point3{return {x:game.player.x-Math.sin(this.azimuth)*15,y:chest(game.player).y,z:game.player.z-Math.cos(this.azimuth)*15};}
 autoAim(game:EscapeGame,preferred?:string):Point3&{id?:string}{
  const targets=game.shotTargets(),volumes=game.combatVolumes;
  const candidates=targets.filter(t=>t.id!=='companion'&&t.alive&&Math.hypot(t.body.x-game.player.x,t.body.z-game.player.z)<24&&this.projectPoint(chest(t.body)).visible&&traceShot(game.player,chest(t.body),volumes,targets).hit===t.id).sort((a,b)=>(a.id===preferred?-1000:0)-(b.id===preferred?-1000:0)+Math.hypot(a.body.x-game.player.x,a.body.z-game.player.z)-Math.hypot(b.body.x-game.player.x,b.body.z-game.player.z));
  return candidates.length?{...chest(candidates[0].body),id:candidates[0].id}:this.forwardAim(game);
 }
 render(game:EscapeGame,dt:number,paused=false){
  this.setWorld(game.world);for(const terminal of this.terminals)terminal.update(terminalState(game,terminal.index));if(game.hub&&this.hubFleetVersion!==game.hubFleetVersion&&this.pickup){this.configurePickup(this.pickup.actor,game);this.configureHubFleet(this.pickup.actor,game);}else if(game.hub&&this.pickup&&this.pickup.settings.color!==game.vehicleSettings.color)this.configurePickup(this.pickup.actor,game,this.pickup.passengerActor);for(const door of this.interiorDoors){const near=Math.hypot(game.player.x-door.x,game.player.z-door.z)<3.3;door.open+=(Number(near)-door.open)*Math.min(1,dt*5);const slide=door.open*door.width*.52;door.left.position.x=door.x-door.width/4-slide;door.right.position.x=door.x+door.width/4+slide;}for(const door of this.shopDoors){const near=Math.hypot(game.player.x-door.x,game.player.z-door.z)<5.2||!!game.car&&Math.hypot(game.car.x-door.x,game.car.z-door.z)<6;door.open+=(Number(near)-door.open)*Math.min(1,dt*5);door.left.position.z=31.1-door.open*1.8;door.right.position.z=32.9+door.open*1.8;}this.key.position.x=game.world.key.x;this.key.position.z=game.world.key.z;this.marker.position.set(game.world.key.x,.018,game.world.key.z);this.exit.position.set(game.world.helipad?.x??game.world.exit.x,.025,game.world.helipad?.z??game.world.exit.z);
  this.door.scale.x=game.world.gateWidth/2.9;this.door.position.set(game.world.gate.x-game.world.gateWidth/2,0,game.world.gate.z);this.door.rotation.y=game.door*Math.PI/2;this.key.visible=(game.mission.story==='escape'||game.mission.story==='getaway')&&!game.hasKey;this.marker.visible=this.key.visible||!!game.currentStep;if(game.currentStep)this.marker.position.set(game.currentStep.position.x,.025,game.currentStep.position.z);
  this.defendZone.visible=game.currentStep?.step.type==='defend';if(this.defendZone.visible)this.defendZone.position.set(game.currentStep!.position.x,.019,game.currentStep!.position.z);
  const side=game.sideQuestMarker;this.questMarker.visible=!!side;if(side)this.questMarker.position.set(side.point.x,.03,side.point.z);
  this.repairMarker.visible=game.hub&&game.city.repairShop;this.gunShopMarker.visible=game.hub&&game.city.gunShop;
  if(!paused)animateWater(this.waterClock+=dt,this.sun,this.scene.background instanceof T.Color?this.scene.background:undefined);
  this.key.rotation.y=game.time*1.1;this.key.position.y=1.2+Math.sin(game.time*2)*.09;
  const delivery=game.sideQuests.find(q=>q.id==='delivery');this.parcel.visible=delivery?.status==='available';if(delivery?.status==='available'){this.parcel.position.set(delivery.start.x,.2,delivery.start.z);this.parcel.rotation.y=0;}
  this.exit.visible=game.mission.story==='clear'||(game.companion?game.companion.rescued:game.hasKey);(this.exit.material as T.MeshBasicMaterial).color.set(game.hub&&game.hubHeat?'#c8b08a':game.extractionReady?'#57d7b1':'#a5ac9b');(this.exit.material as T.MeshBasicMaterial).opacity=.45+Math.sin(game.time*2)*.2;
  this.companionRing.visible=game.car?!game.vehicleBusy:!!game.companion&&game.companion.combat.health>0;this.companionRing.scale.setScalar(game.car?3:1);if(game.car)this.companionRing.position.set(game.car.x,.022,game.car.z);if(game.companion&&!game.car)this.companionRing.position.set(game.companion.x,.022,game.companion.z);
  if(game.car&&this.pickup){this.pickup.feel.headlights=headlightLevel(game.mission.environment?.time);this.pickup.update(game.car,this.pickup.actor.vehicleFrame,game.companion);}this.smoke.visible=!!game.car&&game.car.health!==undefined&&game.car.health<60;if(this.smoke.visible&&game.car){const hood=carPoint(game.car,{x:0,z:game.car.fit.box.maxZ*.5});this.smoke.position.set(hood.x,game.car.fit.height*.8,hood.z);for(let i=0;i<this.smoke.children.length;i++){const cloud=this.smoke.children[i]as T.Mesh,p=(game.time*.55+i/this.smoke.children.length)%1;cloud.position.set(Math.sin(game.time*1.2+i*2)*.26,p*1.8,Math.cos(game.time+i)*.2);cloud.scale.setScalar(.45+p*.9);(cloud.material as T.MeshBasicMaterial).opacity=(1-p)*(.16+(60-game.car.health!)/180);}}this.exit.scale.setScalar(game.car?pickupExtractionRadius(game.car.fit)/1.5:1);
  this.cargo.visible=!!game.world.cargo&&!game.hasCargo;this.roadMarker.visible=!!game.routeTarget;if(game.routeTarget)this.roadMarker.position.set(game.routeTarget.x,.065,game.routeTarget.z);const lightZ=game.world.getaway?.course?game.player.z:0,lightX=game.world.getaway?.course?game.player.x:0;this.sun.position.set(lightX-12,22,lightZ+10);this.sun.target.position.set(lightX,0,lightZ);this.sun.target.updateMatrixWorld(true);
  if(this.pursuitView){this.pursuitView.vehicle.group.visible=game.pursuitActive;if(game.pursuitActive){this.pursuitView.update(game.pursuit!.car,this.pursuitActor?.vehicleFrame);
   // Police beacons alternate red and blue.
   if(this.pursuitView.settings.model==='saloon'){if(!this.beacons){const found=new Set<T.MeshStandardMaterial>();this.pursuitView.vehicle.group.traverse(o=>{const m=(o as T.Mesh).material as T.MeshStandardMaterial|undefined;if(m?.name?.startsWith('Vehicle beacon'))found.add(m);});this.beacons=[...found];}const on=Math.floor(game.time*5)%2;for(const m of this.beacons)m.emissiveIntensity=(m.name.endsWith('red')?on:1-on)?3:.15;}}}
  if(this.traffic&&game.hub)this.traffic.update(game.traffic,this.camera,headlightLevel(game.mission.environment?.time),paused?0:dt);if(this.raceView&&this.raceActor&&game.raceCar){this.raceView.vehicle.group.visible=game.raceActive;if(game.raceActive){const car=game.raceCar.car,body={...game.player,x:car.x,z:car.z,yaw:car.yaw,speed:0};this.raceActor.update(body,paused?0:dt,game.time,undefined,false,undefined,undefined,undefined,car);this.raceView.update(car,this.raceActor.vehicleFrame);}}{const fog=this.scene.fog,cx=this.camera.position.x,cz=this.camera.position.z,far=fog instanceof T.Fog&&game.hub?fog.far+6:Infinity;const warm=this.warmFrames>0;if(warm)this.warmFrames--;for(const part of this.farCull)part.object.visible=warm||Math.hypot(part.x-cx,part.z-cz)-part.r<far;for(const slot of game.hubFleet){const view=this.hubFleetViews.get(slot.id);if(!view)continue;const shown=warm||slot.car.phase!=='parked'||Math.hypot(slot.car.x-cx,slot.car.z-cz)<far;view.vehicle.group.visible=shown;if(shown)view.update(slot.car);}}if(game.hub){const solids=this.hubPedSolids!;for(const [i,person]of this.hubPeople.entries()){const state=game.pedestrians[i],pace=state?.aggro?state.speed:game.hubHeat?1.8:1.05,{x,z,yaw}=game.pedestrianPosition(i),near=Math.hypot(x-game.player.x,z-game.player.z)<52,clear=!blocked({x,z},.55,solids);const foughtAt=game.pedestrianFoughtAt.get(i),down=foughtAt!==undefined;person.render.group.visible=near&&clear&&(!down||game.time-foughtAt<12);if(near&&clear&&!down)person.update({...game.player,x,z,y:0,vy:0,height:person.render.height,animationScale:person.render.scale,grounded:true,airTime:0,landing:0,yaw,speed:pace,crouch:0},paused?0:dt,game.time,undefined,false,undefined,state?.aggro?state.combat:undefined);person.render.group.rotation.z=down?-Math.min(1,(game.time-foughtAt)*3)*Math.PI/2:0;}}if(game.hub)for(const shop of ['gun','repair']as const){const actor=this.keepers[shop];if(!actor)continue;const spot=SHOPKEEPER_SPOTS[shop],on=shop==='gun'?game.city.gunShop:game.city.repairShop,near=Math.hypot(spot.x-game.player.x,spot.z-game.player.z)<45;actor.render.group.visible=on&&near;if(on&&near)actor.update({...game.player,x:spot.x,z:spot.z,y:0,vy:0,height:actor.render.height,animationScale:actor.render.scale,grounded:true,airTime:0,landing:0,yaw:spot.yaw,speed:0,crouch:0},paused?0:dt,game.time,undefined,false);}{const run=game.raceRun;
   // A street rival repainted at the start when its colour is close to the player's car, so the two never look alike.
   if(run&&run!==this.rivalRun&&!run.race.boat){const color=rivalColor(game.vehicleSettings.color);for(const [i,r]of this.rivals.entries()){if(r.boat||r.color===color)continue;const look=RIVAL_CARS[i%RIVAL_CARS.length];r.view.dispose();r.view=new DrivingView(r.actor,{model:look.model,color,pace:'fast'},.38,.38,{livery:'racing',number:7+i});r.view.vehicle.group.visible=false;this.scene.add(r.view.vehicle.group);r.color=color;}}this.rivalRun=run;
   const field=this.rivals.filter(r=>!!r.boat===!!run?.race.boat);for(const r of this.rivals){const car=run?.rivals[field.indexOf(r)]?.car;r.view.vehicle.group.visible=r.actor.render.group.visible=!!car;if(car){r.actor.update({...game.player,x:car.x,z:car.z,yaw:car.yaw,speed:0},paused?0:dt,game.time,undefined,false,undefined,undefined,undefined,car);r.view.update(car,r.actor.vehicleFrame);}}
   for(const [i,ring]of this.raceStarts.entries()){ring.visible=game.hub&&!run;(ring.material as T.MeshBasicMaterial).opacity=.55+Math.sin(game.time*3+i)*.25;}
   // The patient stands at the kerb, wounded, and waves the ambulance down; once it stops alongside they walk to its side door and climb in.
   const shift=game.shift,waiting=shift&&!shift.patient.picked;if(this.patient){this.patient.render.group.visible=!!waiting;if(waiting){const p=shift.patient,c=this.patientCombat;
    if(this.patientSerial!==p){this.patientSerial=p;c.health=100;this.patient.blood.reset(100);c.health=55;c.hitAge=0;c.hitDirection='front';}else c.hitAge+=dt;
    const car=game.car,k=car&&p.loading>0?Math.min(1,p.loading/LOAD_SECONDS):0,door=car?passengerStand(car):p.at,walk=car?walkAround(car,car.fit,p.at,door):[p.at,p.at],step=alongWalk(walk,k),{x,z}=step,walking=k>0&&k<1;
    const near=car&&Math.hypot(car.x-p.at.x,car.z-p.at.z)<40;this.patient.idleClip=near&&!walking?'wave':undefined;
    this.patient.update({...game.player,x,z,y:0,vy:0,height:this.patient.render.height,animationScale:this.patient.render.scale,grounded:true,airTime:0,landing:0,yaw:walking?step.yaw:car?Math.atan2(car.x-p.at.x,car.z-p.at.z):p.yaw,speed:walking?Math.max(1.3,walk.slice(1).reduce((n,q,i)=>n+Math.hypot(q.x-walk[i].x,q.z-walk[i].z),0)/LOAD_SECONDS):0,crouch:0},paused?0:dt,game.time,undefined,false,undefined,c);}}
   // The customer waits at their door for the order, waving as the bike pulls up.
   this.parkLife.update(game,this.hubPeople,paused?0:dt);this.vice.update(game,paused?0:dt);this.penthouse.update(game,paused?0:dt);
   {const f=game.taxi?.fare;this.fareBay.visible=!!f;if(f){const at=f.picked?f.to.at:f.from.at,pulse=.5+.5*Math.sin(game.time*4);this.fareBay.position.set(at.x,.05,at.z);const [disc,ring,beam]=this.fareBay.children as T.Mesh[];(disc.material as T.MeshBasicMaterial).opacity=.16+.1*pulse;(ring.material as T.MeshBasicMaterial).opacity=.6+.35*pulse;(beam.material as T.MeshBasicMaterial).opacity=.12+.08*pulse;}}
   {// The run: the ring to reach now, pulsing, and the one after it, faint. Before a run, each park's start ring.
    const r=game.parkRun,pulse=.5+.5*Math.sin(game.time*5),after=r?.points[r.next+1];this.runRing.visible=!!r;this.runNext.visible=!!after;
    if(r){const at=r.points[r.next];this.runRing.position.set(at.x,.075,at.z);this.runRing.scale.setScalar(.95+.08*pulse);}
    if(after){this.runNext.position.set(after.x,.07,after.z);this.runNext.scale.setScalar(.8);}
    const parks=game.hub&&!r?(game.world.greens??[]).filter(g=>g.kind==='park'):[];
    while(this.runStarts.children.length<parks.length){const m=runMarker(START_REACH+.3,true);m.visible=true;this.runStarts.add(m);}
    this.runStarts.children.forEach((m,i)=>{const g=parks[i];m.visible=!!g;if(g){const at=runStart(g);m.position.set(at.x,.075,at.z);m.scale.setScalar(.95+.06*pulse);}});}
   // A taxi passenger waits at the kerb by their place, waving the cab down, walks to its door, and after the ride strolls off.
   if(game.hub&&this.hubPeople.length&&!this.fareActor){this.fareActor=this.hubPeople[1%this.hubPeople.length].clone();this.scene.add(this.fareActor.render.group);}
   if(this.fareActor){const a=this.fareActor,f=game.taxi?.fare,drop=game.lastFareDrop,step=paused?0:dt,body=(x:number,z:number,yaw:number,speed:number)=>a.update({...game.player,x,z,y:0,vy:0,height:a.render.height,animationScale:a.render.scale,grounded:true,airTime:0,landing:0,yaw,speed,crouch:0},step,game.time,undefined,false);
    if(game.hub&&f&&!f.picked){const car=game.car,k=car&&f.boarding>0?Math.min(1,f.boarding/BOARD_SECONDS):0,door=car?passengerStand(car):f.from.at,x=f.from.at.x+(door.x-f.from.at.x)*k,z=f.from.at.z+(door.z-f.from.at.z)*k,near=!!car&&Math.hypot(car.x-x,car.z-z)<40;
     a.render.group.visible=k<.98;a.idleClip=k>0?undefined:near?'wave':'phone_call';body(x,z,k>0?Math.atan2(door.x-f.from.at.x,door.z-f.from.at.z):near&&car?Math.atan2(car.x-x,car.z-z):f.from.yaw,k>0?1.4:0);}
    else if(game.hub&&drop&&game.time-drop.time<5){const t=game.time-drop.time,yaw=drop.place.yaw+Math.PI/2;a.render.group.visible=true;a.idleClip=undefined;body(drop.place.at.x+Math.sin(yaw)*1.3*t,drop.place.at.z+Math.cos(yaw)*1.3*t,yaw,1.3);}
    else a.render.group.visible=false;}
   // Once the food is handed over the customer strolls off along the pavement, then goes.
   if(this.customer){const o=game.round?.order,show=!!o&&o.collected;if(this.served&&(show&&o!==this.served.order))this.served=undefined;
    if(!show&&this.served&&this.served.age<5){const w=this.served,step=paused?0:dt;w.age+=step;w.x+=Math.sin(w.yaw)*1.3*step;w.z+=Math.cos(w.yaw)*1.3*step;this.customer.render.group.visible=true;this.customer.idleClip=undefined;
     this.customer.update({...game.player,x:w.x,z:w.z,y:0,vy:0,height:this.customer.render.height,animationScale:this.customer.render.scale,grounded:true,airTime:0,landing:0,yaw:w.yaw,speed:1.3,crouch:0},step,game.time,undefined,false);}
    else this.customer.render.group.visible=show;
    if(show&&this.served?.order!==o)this.served={order:o,x:o.to.x,z:o.to.z,yaw:o.yaw+Math.PI/2,age:0};
    if(show){const near=Math.hypot(game.player.x-o.to.x,game.player.z-o.to.z)<30;this.customer.idleClip=near?'wave':'phone_call';this.customer.update({...game.player,x:o.to.x,z:o.to.z,y:0,vy:0,height:this.customer.render.height,animationScale:this.customer.render.scale,grounded:true,airTime:0,landing:0,yaw:near?Math.atan2(game.player.x-o.to.x,game.player.z-o.to.z):o.yaw,speed:0,crouch:0},paused?0:dt,game.time,undefined,false);}}
   const round=game.round;this.orderRing.visible=!!round;if(round){const at=round.order.collected?round.order.to:KITCHEN.bay;this.orderRing.position.set(at.x,.035,at.z);(this.orderRing.material as T.MeshBasicMaterial).opacity=.5+Math.sin(game.time*5)*.3;}
   this.patientRing.visible=!!shift;if(shift){const at=shift.patient.picked?game.landmarks.hospital.bay:shift.patient.at;this.patientRing.position.set(at.x,.035,at.z);(this.patientRing.material as T.MeshBasicMaterial).opacity=.5+Math.sin(game.time*5)*.3;}
   for(const m of this.raceStarts)m.visible=!run;const y=run?.race.boat?.08:.04;for(const [k,m]of this.raceGates.entries()){const gate=run?.race.checkpoints[run.index+k];m.visible=!!gate;if(gate)m.position.set(gate.x,y,gate.z);}}
  this.air?.update(game);if(this.overwatch)this.overwatch.group.visible=!game.hub||game.hubHeat>=3;this.overwatch?.update(game);this.atmosphere.update(game,this.sun,this.scene);this.positionCamera(game,paused?0:dt);this.supplies.update(game,this.camera);this.combat.update(game,paused?0:dt);this.grenades.update(game,paused?0:dt);this.fadeObstructions(game,dt);this.renderer.render(this.scene,this.camera);
 }
 private fadeObstructions(game:EscapeGame,dt:number){
  const target=new T.Vector3(game.player.x,game.player.y+.25,game.player.z),direction=target.clone().sub(this.camera.position),distance=direction.length();this.ray.set(this.camera.position,direction.normalize());this.ray.far=distance-.15;const hit=new Set<T.Object3D>();
  const dx=target.x-this.camera.position.x,dz=target.z-this.camera.position.z,span=dx*dx+dz*dz;const boxed=this.occluders.filter(group=>group.userData.box);for(const group of boxed){const box=group.userData.box as T.Box3;if(box.containsPoint(target))continue;const at=this.ray.ray.intersectBox(box,new T.Vector3());if(at&&at.distanceTo(this.camera.position)<distance-.15)hit.add(group);}
  const nearby=this.occluders.filter(group=>!group.userData.box).filter(group=>{const b=group.userData.bounds as {x:number;z:number;r:number}|undefined;if(!b)return true;const t=span?Math.max(0,Math.min(1,((b.x-this.camera.position.x)*dx+(b.z-this.camera.position.z)*dz)/span)):0;return Math.hypot(b.x-this.camera.position.x-dx*t,b.z-this.camera.position.z-dz*t)<b.r+1;});
  for(const intersection of this.ray.intersectObjects(nearby,true)){let object=intersection.object;while(object.parent&&object.parent!==this.worldGroup)object=object.parent;hit.add(object);}
  for(const group of this.occluders){const goal=hit.has(group)?.18:1,old=Number(group.userData.fade);if(Math.abs(goal-old)<.006)continue;const opacity=old+(goal-old)*(1-Math.exp(-dt*12));group.userData.fade=opacity;group.traverse(o=>{if(o instanceof T.Mesh)for(const material of Array.isArray(o.material)?o.material:[o.material]){const base=material.userData.baseOpacity??=material.opacity,clear=material.userData.baseTransparent??=material.transparent,transparent=opacity<.99||clear;if(material.transparent!==transparent){material.transparent=transparent;material.needsUpdate=true;}material.opacity=base*opacity;material.depthWrite=!transparent;}});}
 }
 /**
  * The on-screen map turns with the camera, so up on the map is where the camera looks and the controls point. The
  * player's arrow sits a little below the middle with more room ahead; the range widens with speed. The current
  * goal, extraction and other places to go stay pinned to the edge, pointing the way, when they are off the map;
  * passing things (traffic, enemies, pickups) only show when they are on it.
  */
 private mapRange=0;
 map(canvas:HTMLCanvasElement,game:EscapeGame){
  const g=canvas.getContext('2d')!,w=canvas.width,h=canvas.height,me=game.vehicleBusy&&game.car?game.car:game.player,moving=game.vehicleBusy&&game.car?Math.abs(game.car.speed):0;
  const base=game.hub?55:Math.min(30,Math.max(18,Math.hypot(game.world.bounds.maxX-game.world.bounds.minX,game.world.bounds.maxZ-game.world.bounds.minZ)*.32)),want=base*(1+Math.min(1,moving/22)*.9);
  this.mapRange=this.mapRange?this.mapRange+(want-this.mapRange)*.15:want;
  const az=this.views.azimuth,s=Math.sin(az),c=Math.cos(az),scale=(w/2)/this.mapRange,cx=w/2,cy=h*.6;
  const at=(p:{x:number;z:number})=>{const dx=p.x-me.x,dz=p.z-me.z;return {x:cx+(dx*c-dz*s)*scale,y:cy-(-dx*s-dz*c)*scale};};
  const inset=7,inside=(q:{x:number;y:number},m=0)=>q.x>=m&&q.x<=w-m&&q.y>=m&&q.y<=h-m;
  g.save();g.clearRect(0,0,w,h);g.beginPath();g.roundRect(0,0,w,h,10);g.clip();g.fillStyle='#2b3c42';g.fillRect(0,0,w,h);
  // Outside the playable area is darker, so the edges of the level read at a glance.
  const B=game.world.bounds;if(!game.hub){g.fillStyle='#172b32';g.fillRect(0,0,w,h);const k=[at({x:B.minX,z:B.minZ}),at({x:B.maxX,z:B.minZ}),at({x:B.maxX,z:B.maxZ}),at({x:B.minX,z:B.maxZ})];g.fillStyle='#2b3c42';g.beginPath();k.forEach((q,i)=>i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y));g.closePath();g.fill();}
  // The city's streets, lighter than the plots between them, so the way to drive reads like a road map.
  if(game.hub){const B2=game.world.bounds;g.fillStyle='#172b32';g.fillRect(0,0,w,h);const k=[at({x:B2.minX,z:B2.minZ}),at({x:B2.maxX,z:B2.minZ}),at({x:B2.maxX,z:B2.maxZ}),at({x:B2.minX,z:B2.maxZ})];g.fillStyle='#22343a';g.beginPath();k.forEach((q,i)=>i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y));g.closePath();g.fill();
   g.strokeStyle='#4a5c61';g.lineJoin='round';g.lineCap='round';g.lineWidth=Math.max(2,5.6*scale);
   for(const loop of game.trafficPaths){const n=loop.points.length;g.beginPath();for(let i=0;i<=n;i+=3){const q=at(loop.points[i%n]);i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y);}g.closePath();g.stroke();}
   g.fillStyle='#4a5c61';for(const loop of game.trafficPaths)for(const c of loop.crossings){const k=[at({x:c.x-7,z:c.z-7}),at({x:c.x+7,z:c.z-7}),at({x:c.x+7,z:c.z+7}),at({x:c.x-7,z:c.z+7})];g.beginPath();k.forEach((q,i)=>i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y));g.closePath();g.fill();}}
  const reach=this.mapRange*1.6;g.fillStyle='#687b7c';
  for(const green of game.world.greens??[]){const k=[at({x:green.x-green.w/2,z:green.z-green.d/2}),at({x:green.x+green.w/2,z:green.z-green.d/2}),at({x:green.x+green.w/2,z:green.z+green.d/2}),at({x:green.x-green.w/2,z:green.z+green.d/2})];g.fillStyle=green.kind==='park'?'#3f6b45':'#56666a';g.beginPath();k.forEach((q,i)=>i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y));g.closePath();g.fill();}
  const blockFill='#687b7c';for(const b of game.world.blocks){if(isGreenBlock(b.id))continue;g.fillStyle=b.kind==='water'?'#2f6f8f':blockFill;if(Math.abs(b.x-me.x)>reach+b.w&&Math.abs(b.z-me.z)>reach+b.d||Math.hypot(b.x-me.x,b.z-me.z)>reach+Math.hypot(b.w,b.d))continue;const k=[at({x:b.x-b.w/2,z:b.z-b.d/2}),at({x:b.x+b.w/2,z:b.z-b.d/2}),at({x:b.x+b.w/2,z:b.z+b.d/2}),at({x:b.x-b.w/2,z:b.z+b.d/2})];g.beginPath();k.forEach((q,i)=>i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y));g.closePath();g.fill();}
  const gate=game.world.gate,hinge=at({x:gate.x-game.world.gateWidth/2,z:gate.z}),leaf=at({x:gate.x-game.world.gateWidth/2+game.world.gateWidth*Math.cos(game.door*Math.PI/2),z:gate.z-game.world.gateWidth*Math.sin(game.door*Math.PI/2)});
  g.strokeStyle=game.opening?'#74dfba':'#e6b262';g.lineWidth=3;g.beginPath();g.moveTo(hinge.x,hinge.y);g.lineTo(leaf.x,leaf.y);g.stroke();
  // North on the rim, under the markers so a goal in that direction stays readable.
  const dirX=s,dirY=-c,t=Math.min((dirX>0?w-9-cx:cx-9)/Math.max(1e-6,Math.abs(dirX)),(dirY>0?h-9-cy:cy-9)/Math.max(1e-6,Math.abs(dirY)));
  g.fillStyle='#aec4b7';g.font='bold 9px ui-monospace,monospace';g.textAlign='center';g.textBaseline='middle';g.fillText('N',cx+dirX*t,cy+dirY*t);
  // A marker on the map, or for places worth going to, a pointer on the edge in their direction.
  const mark=(p:{x:number;z:number},color:string,r:number,pin=false,square=false,icon?:MapIcon)=>{
   const q=at(p);if(icon&&inside(q,r+2)){const R=r+2.5;g.fillStyle=color;g.strokeStyle='#0f1f25';g.lineWidth=1.2;g.beginPath();g.arc(q.x,q.y,R,0,Math.PI*2);g.fill();g.stroke();drawMapIcon(g,icon,q.x,q.y,R*.62,color);return;}
   if(inside(q,r)){g.fillStyle=color;g.beginPath();if(square)g.rect(q.x-r,q.y-r,r*2,r*2);else g.arc(q.x,q.y,r,0,Math.PI*2);g.fill();return;}
   if(!pin)return;const dx=q.x-cx,dy=q.y-cy,t=Math.min((dx>0?w-inset-cx:cx-inset)/Math.max(1e-6,Math.abs(dx)),(dy>0?h-inset-cy:cy-inset)/Math.max(1e-6,Math.abs(dy))),ex=cx+dx*t,ey=cy+dy*t,a=Math.atan2(dy,dx);
   g.fillStyle=color;g.beginPath();g.moveTo(ex+Math.cos(a)*6,ey+Math.sin(a)*6);g.lineTo(ex+Math.cos(a+2.4)*5,ey+Math.sin(a+2.4)*5);g.lineTo(ex+Math.cos(a-2.4)*5,ey+Math.sin(a-2.4)*5);g.closePath();g.fill();
  };
  if(game.hub)for(const car of game.traffic)mark(car,'#c9c4b8',2.5);
  if(game.hub)for(const slot of game.hubFleet)mark(slot.car,'#8db6cf',3.5);
  for(const p of game.pickups)if(!game.collected.has(p.id))mark(p,p.kind==='health'?'#e0f2c8':p.kind==='ammo'?'#c9ae67':'#edf4f1',2.5,false,true);
  if(game.checkpoint){const q=at(game.checkpoint.spawn);if(inside(q)){g.strokeStyle='#91d5f0';g.lineWidth=2;g.beginPath();g.arc(q.x,q.y,6,0,Math.PI*2);g.stroke();}}
  if(game.hub&&game.city.repairShop)mark(game.repairShop,'#e8a66f',4,true,false,'repair');
  if(game.hub){const L=game.landmarks;if(L.police&&game.city.police)mark(L.police.door,'#2f6fd0',4,false,false,'police');if(!game.taxi&&!game.round&&!game.shift&&!game.raceRun)mark(L.taxi.bay,'#d9a92b',4,false,false,'taxi');if(L.penthouse)mark(L.penthouse.lobby,'#7fb2c9',4,false,false,'home');if(L.vice){mark(L.vice.casino,'#c9a24a',4,false,false,'casino');mark(L.vice.club,'#d0559a',4,false,false,'club');}}
  // City jobs: the hospital (red) and the kitchen (orange) always; during a job, its current goal, large and pinned.
  if(game.hub&&game.city.paramedic)mark(game.landmarks.hospital.bay,'#e5484d',4.5,!game.round&&!game.raceRun,true,'hospital');
  if(game.hub&&game.city.foodDelivery)mark(KITCHEN.bay,'#f08c2e',4.5,!game.shift&&!game.raceRun,true,'food');
  if(game.shift){const p=game.shift.patient;mark(p.picked?game.landmarks.hospital.bay:p.at,'#ff5a5f',6.5,true);}
  if(game.parkRun){const r=game.parkRun;mark(r.points[r.next],'#b6ff3b',5,true);}
  else if(game.hub&&!game.taxi&&!game.round&&!game.shift&&!game.raceRun)for(const g of game.world.greens??[])if(g.kind==='park')mark(runStart(g),'#b6ff3b',3.5,false);
  if(game.taxi){const f=game.taxi.fare;mark(f.picked?f.to.at:f.from.at,'#f2c230',6.5,true);}
  if(game.round){const o=game.round.order;mark(o.collected?o.to:KITCHEN.bay,'#ffa94d',6.5,true);}
  if(game.hub&&!game.raceRun&&!game.shift&&!game.round)for(const race of game.cityRaces)mark(race.start,'#f2c94c',3.5);
  if(game.raceRun){const run=game.raceRun;for(let k=2;k>=0;k--){const c=run.race.checkpoints[run.index+k];if(c)mark(c,'#f2c94c',k?3:5,!k);}for(const r of run.rivals)mark(r.car,'#e2483d',4.5,true);}
  if(game.hub&&game.city.gunShop)mark(game.gunShop,'#a374c4',4,true,false,'gun');
  for(const job of game.sideQuests){if(job.status==='available')mark(job.start,'#82e0dc',4,true);else if(job.status==='active')mark(job.id==='bounty'?(job.index?job.start:game.bountyTarget):job.checkpoints[job.index],'#82e0dc',5,true);}
  if(game.raceActive&&game.raceCar)mark(game.raceCar.car,'#e77263',5,true);
  if(game.world.cargo&&!game.hasCargo)mark(game.world.cargo.position,'#d3a8e2',3.5,true,true);
  const needsKey=(game.mission.story==='escape'||game.mission.story==='getaway')&&!game.hasKey;if(needsKey)mark(game.world.key,'#e9bf62',3.5,true);
  const exit=game.world.helipad??game.world.boat??game.world.exit;mark(exit,game.extractionReady||game.hub?'#74dfba':'#738086',4.5,game.extractionReady||game.hub);
  if(game.currentStep)mark(game.currentStep.position,'#f0ca70',4.5,true);
  if(game.routeTarget){const q=at(game.routeTarget);if(inside(q,7)){g.strokeStyle='#e3c66e';g.lineWidth=2;g.beginPath();g.arc(q.x,q.y,5,0,Math.PI*2);g.stroke();}else mark(game.routeTarget,'#e3c66e',5,true);}
  for(const enemy of game.enemies){if(enemy.combat.health<=0)continue;mark(enemy,enemy.mode==='chase'?'#ff8770':'#e2a76a',3.5);}
  if(game.companion&&!game.companion.riding){const q=at(game.companion);mark(game.companion,game.companion.combat.health>0?'#87d8ed':'#738086',4.5,true);if(inside(q,4.5)){g.fillStyle='#173842';g.font='bold 7px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('C',q.x,q.y+.5);}}
  if(game.car&&!game.vehicleBusy)mark(game.car,'#87d8ed',4.5,true);
  // The player as an arrow pointing the way they face.
  const yaw=me.yaw,fx=Math.sin(yaw),fz=Math.cos(yaw),a=Math.atan2(-(-fx*s-fz*c),fx*c-fz*s);
  g.translate(cx,cy);g.rotate(a);g.fillStyle='#f7f5e6';g.strokeStyle='#183038';g.lineWidth=1.5;g.beginPath();g.moveTo(7,0);g.lineTo(-5,5);g.lineTo(-2.5,0);g.lineTo(-5,-5);g.closePath();g.stroke();g.fill();
  g.restore();
  // The label names the place and how far the current goal is.
  const goal=game.routeTarget??game.currentStep?.position??(needsKey?game.world.key:game.world.cargo&&!game.hasCargo?game.world.cargo.position:game.extractionReady||game.hub?exit:undefined),label=canvas.nextElementSibling as HTMLElement|null;
  if(label){const name=label.dataset.place??label.textContent??'';label.textContent=goal?`${name} · ${Math.round(Math.hypot(goal.x-me.x,goal.z-me.z))} M`:name;}
 }
}
