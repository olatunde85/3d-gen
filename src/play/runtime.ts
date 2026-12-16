import {pursuitRoute,pursuitStep,type PursuitState} from './pursuit';
import {chaseStep,escapeRate,newChase,patrolEntry,roadGraph,type RoadGraph} from './police-chase';
import {PAINT_COLORS,PAINT_PRICE} from './paint-job';
import {DEPOT_CAP,DEPOT_RATE,OWNER_BONUS,depotOffer,ownerPay} from './taxi-depot';
import {AIR_DURATION,beginAirApproach,advanceAirApproach,airStand,airHull,type AirState,type AirFit} from './air';
import {HARBOUR_BOAT} from '../venues/harbour';
import {stageStepsOrSuggest,needsCompanion,stepLabel,stepDuration} from './objectives';
import {stageSideQuests,type SideQuest} from './side-quests';
import {defaultEnvironment,visibilityMultiplier} from './environment';
import {strongerWeapon,isGun,weaponProfile,type Equipment} from './weapons';
import {roleDefaults,roleProfile} from './enemy-roles';
import {vehicleVolumes} from './vehicle-surfaces';
/** Fixed-step gameplay, independent of the renderer and editor. */
import {route,distance,blocked,clearPath,move,rectOf,type Point,type Rect} from './world';
import {createMission,defaultMission,missionTimeLimit,solidVolumes,missionObstacles,validateMissionEquipment,type MissionSettings,type SpawnPoint,type CheckpointStage} from './mission';
import {stageEnemies,type EnemyRole} from './enemies';
import {updateEnemies,investigate,enemyVolume,type EnemyState,type GuardMode} from './enemy-ai';
export type {GuardMode} from './enemy-ai';
import {motorStep,planTraversal,approachTraversal,traversalPosition,sight,supportAt,type MotorBody,type Traversal} from './motor';
import {mountedAim,defaultLoadout,makeCombatant,tickCombat,reload,spendRound,damage,hitDirection,chest,aimPitch,traceShot,type Combatant,type Loadout,type Point3,type Shot,type ShotTarget,type AmmoSnapshot,type Health,type HitDirection} from './combat';
import {createCompanion,updateCompanion,type CompanionState} from './companion';
import {defaultProgression,placePickups,HEALTH_PACK,AMMO_PACK,MAX_RESERVE,type ProgressionSettings,type Reward} from './progression';
import {GRENADE,safeLaunch,advanceGrenade,blastDamage,type Grenade,type Explosion,type GrenadeThrow} from './grenades';
import {type CityLivery,carLocal,carPoint,defaultDriving,defaultCarFit,pickupAtExtraction,carTouches,carTouchesPerson,carClear,carObstacle,driverStand,motorcycleEntry,passengerStand,passengerEntryClear,entryClear,canReachDoor,driveStep,DRIVE,driveBase,DRIVE_NAMES,type DrivingSettings,type DriveVehicle,type CarState,type CarFit,type CarPose} from './driving';
import {trafficLoops,placeTraffic,trafficStep,trafficRects,type TrafficCar,type TrafficLoop} from './traffic';
import {planCityRaces,planWaterRace,gridRivals,raceStep,startRun,type CityRace,type RaceRun,type RaceResult} from './city-races';
import {KITCHEN,takeOrder,roundStep,SHIFT_ORDERS,type Round} from './food-delivery';
import {DICE_BET,WHEEL_BET,TIP,viceSpotAt} from './vice';
import {PENTHOUSE_SPOTS,ROOF,POOL,LOUNGERS,LOUNGER_TOP,LOUNGER_HEADREST,LOUNGE_HEAD,GARAGE,LIFT_SECONDS,SWIM_LAP,penthouseSpotAt} from './penthouse';
import {RUN_PRIZE,START_REACH,runStart,startRun as startParkRun,runStep,type ParkRun} from './park-run';
import {SHIFT_FARES,nextFare,taxiStep,type TaxiShift} from './taxi';
import {cityPlaces,type CityPlace} from './city-places';
import {callPatient,shiftStep,SHIFT_PATIENTS,type Shift} from './paramedic';
import {defaultCity,extendCity,cityExtent,cityWater,cityPedestrianPosition,CITY_SHOPS,cityLandmarks,SNACK_PRICE,SNACK_HEALTH,type CityLandmarks,type CitySettings} from './city';
import {canBoardPassenger,beginPassenger,stepPassenger} from './passenger';
/** Past this, a patrol car has lost the player and pulls over; a fresh one is sent when the police respond again. */
const PATROL_LOST=220;
/** The city jobs a service vehicle offers, as the game names them, and how far a "not now" lasts while driving on. */
export type CityJob='taxi'|'paramedic'|'delivery';
export const JOB_NAMES:Record<CityJob,string>={taxi:'taxi shift',paramedic:'paramedic shift',delivery:'delivery round'};
const JOB_DECLINE_DRIVE=25;
export const INTERACTIONS={cargo:{clip:'use_press',duration:1.65,contact:.85},key:{clip:'use_press',duration:1.65,contact:.85},door:{clip:'open_door',duration:2.1,contact:.9},rescue:{clip:'use_press',duration:1.65,contact:.85}}as const;
export type Body=MotorBody;
export interface GameEvent {time:number;type:string;text:string}
export interface PedestrianState extends Point {yaw:number;speed:number;aggro:boolean;proactive:boolean;repath:number;path:Point[];combat:Combatant}
export interface Input {x:number;z:number;sprint:boolean;interact:boolean;interactHeld?:boolean;jump?:boolean;crouch?:boolean;aiming?:boolean;aim?:Point3;fire?:boolean;reload?:boolean;throwGrenade?:boolean;throttle?:number;steer?:number;brake?:boolean;melee?:boolean}
export interface Checkpoint {readonly sideQuests?:readonly Readonly<Pick<SideQuest,'id'|'status'|'index'|'elapsed'>>[];readonly chain?:Readonly<{index:number;progress:number;wave:number;assault?:boolean}>;readonly open?:boolean;readonly cargo?:boolean;readonly routeStage?:number;readonly progress?:string;readonly hasKey?:boolean;readonly companion?:Readonly<{rescued:boolean;health:number;spawn:Readonly<SpawnPoint>}>;readonly vehicle?:Readonly<CarPose&{health?:number}>;readonly grenades:number;readonly stage:CheckpointStage;readonly spawn:Readonly<SpawnPoint>;readonly time:number;readonly ammo:Readonly<AmmoSnapshot>;readonly weapon:Equipment;readonly collected:readonly string[];readonly rewards:readonly Readonly<Reward>[];readonly enemies:readonly Readonly<{id:string;health:number;hitDirection?:HitDirection;damageKind?:Combatant['damageKind'];deathFloor?:number;position:Readonly<Point3>;yaw:number}>[]}
export const RESPAWN_PROTECTION=3;
export class EscapeGame {
 player:Body={x:0,z:0,y:0,vy:0,height:1.8,grounded:true,airTime:0,landing:0,yaw:Math.PI,speed:0,radius:.34};
 pursuit?:PursuitState;raceCar?:PursuitState;raceIndex=0;private raceStart?:CarPose;private overwatchTime=0;air?:AirState;get airBusy(){return !!this.air&&this.air.phase!=='waiting';}
 /** What waits at extraction: a helicopter, or at the harbour a boat. */
 get craftName(){return this.air?.kind==='boat'?'boat':'helicopter';}
 get raceActive(){return this.sideQuests.some(q=>q.id==='street-race'&&q.status==='active');}
 car?:CarState;hubFleet:{id:string;model:DriveVehicle;color:string;livery?:CityLivery;car:CarState}[]=[];hubFleetVersion=0;/** Ara Cabs belongs to the player; its takings wait at the office. */taxiOwned=false;depotTill=0;private hubFleetSerial=0;boarding?:{anchor:SpawnPoint;time:number};private vehicleStand?:SpawnPoint;private engineAlert=0;private moraleReported=false;
 get squadMorale(){return this.enemies.some(e=>e.kind==='leader')&&!this.enemies.some(e=>e.kind==='leader'&&e.combat.health>0)?.65:1;}
 get vehicleBusy(){return !!this.car&&this.car.phase!=='parked';}
 readonly enemies:EnemyState[];
 readonly companion?:CompanionState;
 grenades:number;throwing?:GrenadeThrow;readonly projectiles:Grenade[]=[];readonly explosions:Explosion[]=[];private grenadeSequence=0;private grenadeQueued=false;private grenadeAim?:Point3;
 readonly playerCombat;readonly shots:Shot[]=[];private shotSequence=0;
 readonly pickups;readonly collected=new Set<string>();private earned:Reward[]=[];
 readonly sideQuests:SideQuest[];
 readonly pedestrianFought=new Set<number>();readonly pedestrianFoughtAt=new Map<number,number>();readonly pedestrians:PedestrianState[]=[];private streetCash=0;
 get cash(){return this.streetCash+this.sideQuests.reduce((sum,quest)=>sum+(quest.status==='complete'?quest.cash:0),0);}
 /** Moving city traffic; loops are measured once per city layout. */
 traffic:TrafficCar[]=[];trafficPaths:TrafficLoop[]=[];
 /** Street races around the district, the one being run, each race's best time and the latest result. */
 cityRaces:CityRace[]=[];raceRun?:RaceRun;raceBests:Record<string,number>={};raceResult?:RaceResult;private rivalFits:CarFit[]=[];
 /** The paramedic shift under way, if any. */
 shift?:Shift;private shiftSeed=1;
 /** The food delivery round under way, if any. */
 round?:Round;private roundSeed=1;
 /** The taxi shift under way, if any, and the named places fares run between. */
 taxi?:TaxiShift;private taxiSeed=1;private placesCache?:{world:object;list:CityPlace[]};
 get places():CityPlace[]{if(!this.hub)return [];if(this.placesCache?.world!==this.world)this.placesCache={world:this.world,list:cityPlaces(this.world,this.city)};return this.placesCache.list;}
 /** Where the hospital, police station and taxi rank stand in this district. */
 get landmarks(){return this.landmarkCache??=cityLandmarks(this.city);}private landmarkCache?:CityLandmarks;
 get inTaxi(){return this.vehicleSettings.livery==='taxi'&&this.car?.phase==='driving';}
 get taxiReady(){return this.hub&&!this.taxi&&!this.round&&!this.shift&&!this.raceRun&&this.status==='playing'&&this.inTaxi&&Math.abs(this.car!.speed)<.7&&this.places.length>1&&!this.jobDeclinedAt;}
 get onDeliveryBike(){return this.vehicleSettings.livery==='delivery'&&this.car?.phase==='driving';}
 get deliveryReady(){return this.hub&&this.city.foodDelivery&&!this.round&&!this.shift&&!this.raceRun&&!this.taxi&&this.status==='playing'&&this.onDeliveryBike&&Math.abs(this.car!.speed)<.7&&!this.jobDeclinedAt;}
 get inAmbulance(){return this.vehicleSettings.livery==='ambulance'&&this.car?.phase==='driving';}
 get paramedicReady(){return this.hub&&this.city.paramedic&&!this.shift&&!this.round&&!this.raceRun&&!this.taxi&&this.status==='playing'&&this.inAmbulance&&Math.abs(this.car!.speed)<.7&&!this.jobDeclinedAt;}
 get rivalCars(){return this.raceRun?this.raceRun.rivals.map(r=>r.car):[];}
 configureRivals(fits:readonly CarFit[],boat?:CarFit){this.rivalFits=[...fits];this.rivalBoatFit=boat;}private rivalBoatFit?:CarFit;
 /** A race's course: its own buoys on the water, or the traffic loop it shares on land. */
 private raceCourse(race:CityRace){return race.course??this.trafficPaths[race.loop];}/** Horn blasts so far, and where the latest came from. */ horns=0;hornAt?:Point;
 get trafficVolumes(){return this.traffic.map(car=>({...carObstacle(car as unknown as CarState),id:car.id,h:car.fit.height,climbable:false}));}
 configureTraffic(specs:readonly {model:DriveVehicle;color:string;livery?:'taxi';fit:CarFit}[]){
  if(!this.hub){this.traffic=[];return;}
  const solids=[...this.collisionRects,...this.hubFleet.map(slot=>carObstacle(slot.car)),...(this.car?[carObstacle(this.car)]:[])];
  this.trafficPaths=trafficLoops(this.world.bounds.maxX,this.world.bounds.maxZ,solids);this.roadNet=undefined;{const water=cityWater(this.city);this.cityRaces=this.city.races===false?[]:[...planCityRaces(this.world.bounds.maxX,this.world.bounds.maxZ,solids),...(water?[planWaterRace(water)]:[])];}this.traffic=placeTraffic(this.trafficPaths,specs,this.world.start);
 }
 private trafficTick(dt:number){
  if(!this.hub||!this.traffic.length||this.status!=='playing')return;
  const vehicles:CarState[]=[...(this.car?[this.car]:[]),...this.rivalCars,...(this.pursuitActive?[this.pursuit!.car]:[]),...(this.raceActive&&this.raceCar?[this.raceCar.car]:[]),...this.hubFleet.map(slot=>slot.car)];
  const people=[...(this.vehicleBusy?[]:[{...this.player,moving:this.player.speed>.3}]),...this.enemies.filter(e=>e.combat.health>0&&e.y<.5&&!e.vehicle).map(e=>({...e,moving:e.speed>.3})),...this.pedestrians.map((p,i)=>p.combat.health>0?{...this.pedestrianPosition(i),radius:.35,moving:true}:undefined).filter(p=>!!p),...(this.companion&&!this.companion.riding?[this.companion]:[])];
  const horns=trafficStep(this.traffic,this.trafficPaths,dt,vehicles,people);if(horns.length){this.horns++;this.hornAt={x:horns[0].x,z:horns[0].z};}
 }
 pedestrianPosition(index:number){const state=this.pedestrians[index];return state?.aggro?state:cityPedestrianPosition(index,this.time,cityExtent(this.city),this.city.pedestrians);}
 private pedestrianStep(dt:number){if(!this.hub||!this.pedestrians.length||this.status!=='playing')return;const rects=this.collisionRects;for(const [i,p] of this.pedestrians.entries()){tickCombat(p.combat,dt);p.speed=0;if(p.combat.health<=0)continue;const passive=cityPedestrianPosition(i,this.time,cityExtent(this.city),this.city.pedestrians);if(!p.aggro&&p.proactive&&!this.vehicleBusy&&distance(passive,this.player)<5.5){Object.assign(p,passive,{aggro:true});this.emit('pedestrian-hostile','A hostile pedestrian is closing in.');}if(!p.aggro)continue;const d=distance(p,this.player);if(p.combat.melee){p.combat.melee.time+=dt;if(!p.combat.melee.hit&&p.combat.melee.time>=.32){p.combat.melee.hit=true;if(d<1.9&&!this.vehicleBusy&&this.protection===0){this.hurtPlayer(8,hitDirection(this.player,p),'melee');this.emit('pedestrian-hit','A pedestrian struck you.');if(this.playerCombat.health===0){this.playerCombat.deathFloor=supportAt(this.player,this.player.y,this.traversalVolumes,this.player.radius);this.fail('defeated','You were knocked down in a street fight.');}}}if(p.combat.melee.time>.82)p.combat.melee=undefined;continue;}if(this.vehicleBusy||d>22)continue;if(d<1.7){if(p.combat.cooldown===0){p.combat.melee={time:0,target:'player',silent:false,hit:false};p.combat.cooldown=1.35;}continue;}p.repath-=dt;if(p.repath<=0||!p.path.length){p.path=clearPath(p,this.player,rects,.4)?[{x:this.player.x,z:this.player.z}]:route(p,this.player,rects,.4,this.world.bounds);p.repath=1.1;}while(p.path.length&&distance(p,p.path[0])<.55)p.path.shift();const target=p.path[0];if(!target)continue;const gap=distance(p,target),step=Math.min(gap,dt*2.1),next=move(p,(target.x-p.x)/gap*step,(target.z-p.z)/gap*step,.4,rects);p.speed=distance(p,next)/dt;p.yaw=Math.atan2(target.x-p.x,target.z-p.z);p.x=next.x;p.z=next.z;}}

 private bountyId='';
 get bountyTarget(){return this.enemies.find(e=>e.id===this.bountyId)??this.enemies[0];}
 get assaultCarEnabled(){return this.hub?this.city.police:!!this.mission.pursuit||!!this.mission.steps?.some(s=>s.type==='chase'||s.type==='convoy')||!!this.mission.steps?.some(s=>s.type==='defend')&&this.enemies.some(e=>e.kind!=='sniper'&&isGun(e.response));}
 get vehicleObjective(){const type=this.currentStep?.step.type;return type==='chase'||type==='convoy'?type:undefined;}
 get convoySettled(){return !this.vehicleObjective&&this.stagedSteps.some((s,i)=>i<this.stepIndex&&s.step.type==='convoy');}
 get convoyDriverProtected(){return this.vehicleObjective==='convoy'||this.convoySettled;}
 get pursuitActive(){return !!this.pursuit&&(this.hub&&this.hubHeat>=2||!!this.mission.pursuit||this.assaultActive||!!this.vehicleObjective||this.convoySettled);}
 get assaultDriver(){return this.mission.pursuit||this.mission.steps?.some(s=>s.type==='chase'||s.type==='convoy')?this.enemies.find(e=>e.kind!=='sniper'):this.enemies.find(e=>e.kind!=='sniper'&&isGun(e.response));}
 get sideQuestMarker(){const q=this.sideQuests.find(q=>q.status==='active')??this.sideQuests.find(q=>q.status==='available'||q.id==='street-race'&&q.status==='failed');return q?{quest:q,point:q.status==='active'&&q.id==='bounty'?q.index===0?this.bountyTarget:q.start:q.status==='active'?q.checkpoints[q.index]:q.start}:undefined;}
 get rewards():readonly Readonly<Reward>[]{return this.earned;}
 get score(){return this.earned.reduce((n,r)=>n+r.points,0);}
 get objectivesCompleted(){return this.earned.filter(r=>r.kind==='objective').length;}
 get totalObjectives(){if(this.stagedSteps.length)return this.stagedSteps.length+1+(this.car?1:0)+(this.world.cargo?1:0);return (this.car?3:this.companion||this.mission.story==='clear'?2:3)+(this.world.cargo?1:0);}
 get cargoReady(){return !this.world.cargo||this.hasCargo;}
 get routeTarget(){return this.world.getaway?.course?.checkpoints[this.routeStage];}
 get timeLimit(){return missionTimeLimit(this.mission);}
 get readyToDrive(){return !!this.car&&this.car.phase==='driving'&&this.hasKey&&(this.stagedSteps.length>0||this.mission.story!=='clear'||this.cleared)&&(!this.companion||this.companion.rescued&&this.companion.combat.health>0&&this.companion.riding?.phase==='seated');}
 get traversalVolumes(){return [...this.collisionVolumes,...(this.air&&!this.airBusy?[{...airHull(this.air),h:2.4,id:'helicopter',climbable:false}]:[]),...(this.car?vehicleVolumes(this.car):[]),...(this.raceActive&&this.raceCar?vehicleVolumes(this.raceCar.car):[])];}
 get combatVolumes(){const volumes=[...this.collisionVolumes,...(this.air&&!this.airBusy?[{...airHull(this.air),id:'helicopter',h:2.4,climbable:false}]:[]),...(this.pursuitActive?[{...carObstacle(this.pursuit!.car),id:'pursuit',h:.65,climbable:false}]:[]),...(this.raceActive&&this.raceCar?[{...carObstacle(this.raceCar.car),id:'race-rival',h:this.raceCar.car.fit.height,climbable:false}]:[]),...(this.hub?this.hubFleet.map(slot=>({...carObstacle(slot.car),id:slot.id,h:slot.car.fit.height,climbable:false})):[]),...this.trafficVolumes];return this.car&&!this.vehicleBusy?[...volumes,...vehicleVolumes(this.car)]:volumes;}
 get remainingEnemies(){return this.enemies.filter(e=>e.combat.health>0&&!(this.convoyDriverProtected&&e.id===this.pursuit?.driver)).length;}
 get cleared(){return !this.stagedSteps.length&&this.mission.story==='clear'&&this.remainingEnemies===0;}
 get extractionReady(){if(this.stagedSteps.length&&this.stepIndex<this.stagedSteps.length)return false;if(!this.cargoReady||this.routeTarget)return false;return this.car?this.readyToDrive&&this.car.phase==='driving':this.stagedSteps.length?true:this.mission.story==='clear'?this.cleared:this.companion?this.companion.rescued:this.door>.95;}
 get defaultBriefing(){if(this.stagedSteps.length)return this.stagedSteps.map((s,i)=>`${i+1}. ${stepLabel(s.step)}`).join('\n')+(this.air?`\nThen board the waiting ${this.craftName}.`:'\nThen reach extraction.');return (this.world.cargo?`Secure the ${this.world.cargo.kind} before escaping.\n`:'')+this.baseBriefing;}
 private get baseBriefing(){return this.car&&this.companion?'Free your companion, then lead them to the waiting pickup.\nBoard together and drive to extraction.':this.car&&this.mission.story==='clear'?'Clear the enemy squad, board the waiting pickup, and drive to extraction.':this.car?'Find the pickup keys. Board the waiting truck.\nDrive through the checkpoint and stop in the extraction ring.':this.mission.story==='clear'?`Defeat all ${this.enemies.length} ${this.enemies.length===1?'enemy':'enemies'} at the ${this.world.name.toLowerCase()}.\nThen reach the green extraction marker.`:this.companion?`Reach your companion in the ${this.companion.x<0?'north-west':'north-east'} yard.\nFree them and return to extraction together.`:`Find the key. Unlock the security gate.\nReach extraction before the ${this.enemies.length===1?'enemy':'squad'} reaches you.`;}
 get guard(){return this.enemies[0];}
 get mode(){return this.guard.mode;}set mode(value:GuardMode){this.guard.mode=value;}
 get awareness(){return this.guard.awareness;}set awareness(value:number){this.guard.awareness=value;}
 get lastKnown(){return this.guard.lastKnown;}set lastKnown(value:Point){this.guard.lastKnown=value;}
 get threat(){const rank={patrol:0,search:1,investigate:2,chase:3};return this.enemies.filter(e=>e.combat.health>0).sort((a,b)=>(rank[b.mode]-rank[a.mode])*1000+(b.awareness-a.awareness)*100+distance(a,this.player)-distance(b,this.player))[0]??this.guard;}
 damageTaken=0;alarmRaised=false;get medals(){return this.status!=='won'?[]:[...(!this.alarmRaised?['No alarms']:[]),...(this.damageTaken===0?['No damage']:[]),...(this.elapsed<=(this.mission.parTime??180)?['Under par']:[])];}
 flashlight=false;time=0;elapsed=0;attempts=1;protection=0;remainingLives:number|null;hubHeat=0;hubLaunch=false;/** At the mission marker: asked whether to start (E again starts), or turned down until the car leaves the marker. */hubOffer=false;hubDeclined=false;private hubQuiet=0;private patrolOut=false;private chase=newChase();private roadNet?:RoadGraph;private get roads(){return this.roadNet??=roadGraph(this.trafficPaths);}private lastHeatRaise=-10;private policeReinforcement=0;
 get hubMissionReady(){return this.hub&&this.status==='playing'&&!this.hubDeclined&&(!this.city.police||this.hubHeat===0)&&!!this.car&&this.car.phase==='driving'&&pickupAtExtraction(this.car,this.world.exit);}
 /** Not now: the marker stops offering the mission until the car leaves it, so E gets out of the car there as anywhere. */
 declineHubMission(){if(!this.hubOffer)return false;this.hubOffer=false;this.hubDeclined=true;this.emit('hub-declined','Not now · drive on, or press E to get out.');return true;}
 /** Stopped in a service vehicle: asked whether to start its job (E again starts), or turned down until the player gets out or drives on. */
 jobOffer?:CityJob;private jobDeclinedAt?:{x:number;z:number};
 /** The job a stopped service vehicle offers, if any. */
 get jobReady():CityJob|undefined{return this.deliveryReady?'delivery':this.taxiReady?'taxi':this.paramedicReady?'paramedic':undefined;}
 /** Not now: the vehicle stops offering its job until the player drives on or gets out, so E gets out of it. */
 declineJob(){if(!this.jobOffer||!this.car)return false;this.jobOffer=undefined;this.jobDeclinedAt={x:this.car.x,z:this.car.z};this.emit('job-declined','Not now · drive on, or press E to get out.');return true;}
 /** Answers the question on screen: Not now. */
 declineOffer(){return this.declineHubMission()||this.declineJob();}
 /** Answers the question on screen: Start. */
 acceptOffer(){if(this.hubOffer&&this.hubMissionReady){this.hubOffer=false;this.hubLaunch=true;this.emit('hub-mission','Mission marker reached. Starting the next chapter.');return true;}if(this.jobOffer&&this.jobReady===this.jobOffer){this.startJob(this.jobOffer);return true;}return false;}
 /** The city job under way, if any. */
 get job():CityJob|undefined{return this.taxi?'taxi':this.shift?'paramedic':this.round?'delivery':undefined;}
 /** Ends the city job under way at the player's choice; what it has paid so far is kept. */
 quitJob(){
  if(this.taxi){const s=this.taxi;this.taxi=undefined;this.emit('taxi-end',`Shift ended · ${s.served} fares · $${s.earned} earned.`);return true;}
  if(this.shift){const s=this.shift;this.shift=undefined;this.emit('paramedic-end',`Shift ended · ${s.served} saved · $${s.earned} earned.`);return true;}
  if(this.round){const r=this.round;this.round=undefined;this.emit('delivery-end',`Round ended · ${r.delivered} delivered · $${r.earned} earned.`);return true;}
  return false;
 }
 private startJob(kind:CityJob){
  this.jobOffer=undefined;
  if(kind==='delivery'){this.round={delivered:0,earned:0,away:0,order:takeOrder(this.trafficPaths,0,this.roundSeed++,this.places)};this.round.order.collected=true;this.emit('delivery-order',`Delivery round started. Order 1 of ${SHIFT_ORDERS} is in the box: ${this.round.order.limit}s to the door.`);}
  else if(kind==='taxi'){this.taxi={served:0,earned:0,away:0,fare:nextFare(this.places,this.car!,0,this.taxiSeed++)};this.emit('taxi-call',`Taxi shift started. Fare 1 of ${SHIFT_FARES} is waiting at ${this.taxi.fare.from.name}.`);}
  else{this.shift={served:0,earned:0,away:0,patient:callPatient(this.trafficPaths,0,this.shiftSeed++,this.landmarks.hospital.bay,this.places)};this.emit('paramedic-call',`Paramedic shift started. Patient 1 of ${SHIFT_PATIENTS}: reach them within ${this.shift.patient.limit}s, there and back.`);}
 }
 status:'ready'|'playing'|'won'|'caught'='ready';hasCargo=false;routeStage=0;hasKey=false;door=0;opening=false;
 private savedCheckpoint?:Checkpoint;
 get checkpoint(){return this.savedCheckpoint;}
 get canRetry(){return this.status==='caught'&&(this.remainingLives===null||this.remainingLives>0);}
 events:GameEvent[]=[];
 action?:{kind:'key'|'door'|'rescue'|'cargo';time:number;done:boolean;approach:boolean;anchor?:SpawnPoint;approachTime?:number};
 traversal?:Traversal;failure?:'caught'|'time'|'alarm'|'defeated'|'companion-captured'|'companion-defeated'|'vehicle-destroyed';
 readonly world;readonly stagedSteps;downloading=false;stepIndex=0;stepProgress=0;wave=1;assaultActive=false;private waveDelay=0;private waveSerial=0;private vehicleGoalIndex=1;private chaseGoal?:{x:number;z:number};private chaseLanes:{x:number;z:number}[]=[];private chaseRetarget=0;private chaseGiveUp=0;private holdProbe=0;private chaseStuck=0;private chaseUnstick=0;private chaseBad=new Set<{x:number;z:number}>();private chaseUnstickGear=1;private jumpQueued=false;
 private interactionQueued=false;
 private meleeQueued=false;private noiseTime=0;private fireQueued=false;private reloadQueued=false;
 private hubStaticRects?:ReturnType<typeof missionObstacles>;private hubStaticVolumes?:ReturnType<typeof solidVolumes>;
 /** Where a boat may go: the district's open water. Hulls keep a fixed .2 m inside any bounds, so these sit .2 m outside the water. */
 private get boatArea(){const water=this.hub?cityWater(this.city):undefined;if(!water)return;const inside=(r:Rect)=>r.minZ>=water.minZ-.01&&r.maxZ<=water.maxZ+.01&&r.minX>=water.minX-.01&&r.maxX<=water.maxX+.01;return {bounds:{minX:water.minX+.4,maxX:water.maxX-.4,minZ:water.minZ-.18,maxZ:water.maxZ-.4},rects:this.collisionRects.filter(r=>!inside(r))};}
 /** Vehicles stay out of the pawn shop: a bar across its doorway stops them, while people walk in. */
 private get shopDoorBars():Rect[]{return this.hub&&this.city.gunShop?[{minX:this.gunShop.front-.2,maxX:this.gunShop.front+.2,minZ:29.6,maxZ:34.4}]:[];}
 private get collisionRects(){return this.hub?this.hubStaticRects??=missionObstacles(this.world,1):missionObstacles(this.world,this.door);}
 private get collisionVolumes(){return this.hub?this.hubStaticVolumes??=solidVolumes(this.world,1):solidVolumes(this.world,this.door);}
 private velocity={x:0,z:0};private accumulator=0;
 constructor(readonly mission:MissionSettings=defaultMission(),roles:readonly EnemyRole[]=[{id:'enemy-1',aggression:'balanced'}],readonly loadout:Loadout=defaultLoadout(),companionHealth:Health=100,readonly progression:ProgressionSettings=defaultProgression(),readonly vehicleSettings:DrivingSettings=defaultDriving(),readonly hub=false,readonly city:CitySettings=defaultCity()){validateMissionEquipment(mission,loadout,progression);roles=roles.map(r=>({...r,response:r.response??roleDefaults(r.kind??'guard').response,health:r.health??roleDefaults(r.kind??'guard').health}));this.grenades=loadout.grenades??0;this.playerCombat=makeCombatant({...loadout,weapon:progression.weapon==='loadout'?loadout.weapon:'none'});this.remainingLives=mission.lives==='unlimited'?null:mission.lives;this.world=createMission(mission);{const craft=this.world.helipad??this.world.boat;if(craft)this.air={...craft,y:0,phase:'waiting',time:0,kind:this.world.boat?'boat':'helicopter'};}this.stagedSteps=stageStepsOrSuggest(mission,this.world,m=>createMission(m,false));this.sideQuests=stageSideQuests(this.world,mission.sideQuests??[]);if(this.stagedSteps.length)this.world.id+=JSON.stringify(mission.steps);for(const [index,s]of this.stagedSteps.entries())if(s.step.type==='eliminate'&&!roles.some(r=>r.id===s.step.target))throw Error(`objective ${index+1} (eliminate): target "${s.step.target}" is not an enemy in ${this.world.location}, layout "${mission.layout}", variation ${mission.variation}.`);if(this.world.getaway)this.car={...this.world.getaway.pickup,speed:0,steer:0,distance:0,time:0,blocked:0,phase:'parked',fit:defaultCarFit(),health:100,damageCooldown:0};this.pickups=placePickups(this.world,progression);Object.assign(this.player,this.world.start);if(mission.story==='rescue'||mission.story==='clear'){this.door=1;this.opening=true;}if(needsCompanion(mission)){this.companion=createCompanion(this.player,this.world.rescue.captive,companionHealth);this.door=1;this.opening=true;if(this.stagedSteps.length){Object.assign(this.companion,{x:this.world.start.x+.9,z:this.world.start.z,rescued:true,located:true,state:'following'});}}if(this.stagedSteps.length){this.door=1;this.opening=true;this.hasKey=true;}const starts=stageEnemies(this.world,roles);if(roles.filter(r=>r.kind==='sniper').length>Math.min(2,this.world.sniperSpawns.length))throw Error('This location supports at most two elevated snipers.');this.enemies=roles.map((role,i)=>({...this.player,...starts[i],...(role.kind?{kind:role.kind}:{}),id:role.id,aggression:role.aggression,response:role.response??'capture',health:role.health??100,combat:makeCombatant({weapon:isGun(role.response)?role.response:'none',health:role.health??100,ammunition:'unlimited'}),radius:.38,target:'player',mode:'patrol',awareness:0,lastKnown:{...this.world.gate},patrol:i%this.world.patrol.length,repath:i*.07,path:[],unseen:0,searchTime:0,stuck:0}));this.bountyId=this.enemies.find(e=>e.kind==='leader')?.id??this.enemies[0].id;if(hub){this.world.hub=true;this.world.id+='-city-hub';extendCity(this.world,city);this.hasKey=true;this.door=1;this.opening=true;for(const enemy of this.enemies)enemy.combat.health=0;for(let i=0;i<city.pedestrians;i++){const at=cityPedestrianPosition(i,0,cityExtent(city),city.pedestrians);this.pedestrians.push({...at,speed:0,aggro:false,proactive:city.pedestrianHostility==='hostile'||city.pedestrianHostility==='mixed'&&Math.random()<.5,repath:0,path:[],combat:makeCombatant({weapon:'none',health:70,ammunition:24})});}}}
 start(){if(this.status==='ready'){this.status='playing';this.emit('start',this.hub?`Drive to the green mission marker. Side jobs are marked cyan.${this.city.police?' Gunfire will draw police heat.':''}`:this.stagedSteps.length?this.chainProgress:this.car&&this.companion?'Free your companion. Lead them to the blue pickup and board together.':this.car&&this.mission.story==='clear'?'Clear the squad, then board the pickup and drive to extraction.':this.car?`Find the keys, then board the ${DRIVE_NAMES[this.vehicleSettings.model??'pickup']} marked blue.`:this.mission.story==='clear'?'Clear the enemy squad, then reach extraction.':this.companion?`Reach your companion in the ${this.companion.x<0?'north-west':'north-east'} yard. The gate is open.`:`Find the brass key in the ${this.world.key.x<0?'west':'east'} yard.`);}}
 private emit(type:string,text:string){if(['spotted','explosion','grenade-thrown'].includes(type))this.alarmRaised=true;this.events.push({time:this.time,type,text});if(this.events.length>30)this.events.shift();}
 private raiseHeat(stars=1){if(!this.hub||!this.city.police||this.time-this.lastHeatRaise<4)return;this.lastHeatRaise=this.time;this.hubQuiet=0;const previous=this.hubHeat;this.hubHeat=Math.min(3,this.hubHeat+stars);if(this.hubHeat!==previous){this.policeResponse();this.emit('police-heat',`Wanted level ${'★'.repeat(this.hubHeat)}. ${this.hubHeat===1?'Patrol officers are responding.':this.hubHeat===2?'Patrol car in pursuit.':'Helicopter and reinforcements incoming.'}`);}}
 private policeResponse(){if(!this.hub)return;if(!this.city.police){this.hubHeat=0;for(const enemy of this.enemies){enemy.combat.health=0;enemy.vehicle=false;}return;}const driver=this.assaultDriver,active=this.hubHeat===3?this.enemies.length:Math.min(1,this.enemies.length),rects=missionObstacles(this.world,1);for(const [i,enemy] of this.enemies.entries()){if(i>=active&&!(this.hubHeat>=2&&enemy===driver)||this.hubHeat===0){enemy.combat.health=0;enemy.vehicle=false;continue;}if(enemy.combat.health<=0||distance(enemy,this.player)>70){const local=[{x:0,z:-12},{x:12,z:0},{x:-12,z:0},{x:0,z:12},{x:8,z:-8},{x:-8,z:-8}].map(offset=>({x:this.player.x+offset.x,z:this.player.z+offset.z})),at=local.find(p=>!blocked(p,enemy.radius,rects)&&(!this.car||!carTouchesPerson(this.car,this.car.fit,{...p,radius:enemy.radius})))??this.world.enemySpawns.find(p=>distance(p,this.player)>8&&!blocked(p,enemy.radius,rects))??this.world.guard;Object.assign(enemy,at,{y:0,mode:'chase',awareness:1,lastKnown:{x:this.player.x,z:this.player.z},path:[],repath:0,vehicle:false});Object.assign(enemy.combat,makeCombatant({weapon:this.hubHeat===1?'none':'pistol',health:100,ammunition:'unlimited'}));enemy.response=this.hubHeat===1?'capture':'pistol';}else{if(this.hubHeat>=2&&enemy.combat.weapon==='none'){Object.assign(enemy.combat,makeCombatant({weapon:'pistol',health:enemy.combat.health,ammunition:'unlimited'}));enemy.response='pistol';}enemy.mode='chase';enemy.awareness=1;enemy.lastKnown={x:this.player.x,z:this.player.z};}}
  if(this.hubHeat>=2&&this.pursuit){
   // A patrol car already on the chase carries on from where it is; a fresh one comes in along the roads, out of the way.
   if(!this.patrolOut||distance(this.pursuit.car,this.player)>PATROL_LOST){this.configurePursuit(this.pursuit.car.fit);this.chase=newChase();
    if(this.vehicleBusy){const fit=this.pursuit.car.fit,solids=missionObstacles(this.world,1),entry=patrolEntry(this.roads,this.player,pose=>carClear(pose,fit,solids,this.world.bounds));if(entry)Object.assign(this.pursuit.car,entry,{speed:0,steer:0,blocked:0});}}
   this.patrolOut=true;if(driver){driver.mode='chase';driver.vehicle=true;}}else{this.patrolOut=false;if(driver)driver.vehicle=false;}
 }
 /** How far an arrest has gone, 0 to 1: an officer within reach while the player is on foot or stopped. */
 arrest=0;
 private arrestStep(dt:number){
  if(!this.hub||!this.city.police||!this.hubHeat){this.arrest=0;return;}
  const inCar=this.vehicleBusy,at=inCar?this.car!:this.player,still=!inCar||Math.abs(this.car!.speed)<1.2;
  const near=this.enemies.some(e=>e.combat.health>0&&distance(e,at)<(inCar?3.4:2.4));
  this.arrest=still&&near?Math.min(1,this.arrest+dt/2.2):Math.max(0,this.arrest-dt*.4);
  if(this.arrest>=1)this.cityRelease('busted');
 }
 /**
  * Busted (caught by an officer) or wasted (downed in the street): no life is lost. The vehicle stays where it was,
  * any job or race ends, heat clears, and the player walks out of the police station or the hospital poorer.
  */
 private cityRelease(how:'busted'|'wasted'){
  const charge=Math.min(this.cash,how==='busted'?50+100*this.hubHeat:100);this.streetCash-=charge;
  if(this.vehicleBusy&&this.car)Object.assign(this.car,{phase:'parked',speed:0,steer:0});
  if(this.raceRun){this.raceRun=undefined;this.reopenRoads();}this.shift=undefined;this.round=undefined;this.taxi=undefined;this.jobOffer=undefined;this.jobDeclinedAt=undefined;this.parkRun=undefined;this.relax=undefined;this.penthouseLift=undefined;
  this.hubHeat=0;this.arrest=0;this.policeResponse();
  const rects=missionObstacles(this.world,1),h=this.landmarks.hospital.bay,spots=how==='busted'?[this.landmarks.police?.door??{...this.world.start,yaw:0}]:[{x:h.x-2,z:h.z+8,yaw:Math.PI/2},{...h}],spot=spots.find(p=>!blocked(p,this.player.radius,rects))??spots[0];
  Object.assign(this.player,{x:spot.x,z:spot.z,y:0,vy:0,yaw:spot.yaw,speed:0,grounded:true,airTime:0,landing:0});this.velocity={x:0,z:0};
  if(how==='wasted'){const c=this.playerCombat;c.health=c.maxHealth;c.deathFloor=undefined;}
  this.emit(how==='busted'?'city-busted':'city-wasted',how==='busted'?`Busted · fined $${charge}. Released at the police station.`:`Wasted · hospital bill $${charge}.`);
 }
 /** The nearest officer or patrol car still after the player. */
 get nearestPursuer(){let d=Infinity;for(const e of this.enemies)if(e.combat.health>0&&!e.vehicle)d=Math.min(d,distance(e,this.player));if(this.pursuitActive)d=Math.min(d,distance(this.pursuit!.car,this.vehicleBusy&&this.car?this.car:this.player));return d;}
 // At the wheel, the police cool off only once they are left behind: not with a pursuer close, faster once far clear.
 private hubHeatStep(dt:number){if(!this.hub||!this.city.police||!this.hubHeat)return;this.hubQuiet+=dt*(this.vehicleBusy?escapeRate(this.nearestPursuer):1);this.policeReinforcement+=dt;if(this.hubQuiet>=28){this.hubQuiet=0;this.hubHeat--;this.policeResponse();this.emit('police-heat',this.hubHeat?`Wanted level ${'★'.repeat(this.hubHeat)}. Keep moving to lose the patrol.`:'Police heat cleared. Mission markers are available.');}else if(this.policeReinforcement>=12){this.policeReinforcement=0;if(this.enemies.some(e=>e.combat.health===0||e.combat.health>0&&distance(e,this.player)>70))this.policeResponse();}}
 private reward(id:string,label:string,kind:Reward['kind'],points:number){
  if(this.earned.some(r=>r.id===id))return;
  this.earned.push({id,label,kind,points:this.progression.scoring==='off'||kind==='combat'&&this.progression.scoring!=='action'?0:points});
 }
 private unlockPistol(){this.unlockWeapon(this.progression.unlock??'pistol');}
 private unlockWeapon(weapon:'pistol'|'rifle'){
  const c=this.playerCombat;if(c.weapon===weapon)return;
  const equipped=makeCombatant({...this.loadout,weapon});c.weapon=weapon;c.magazine=equipped.magazine;c.reserve=equipped.reserve;
  this.emit('weapon-unlocked',weaponProfile(weapon).name+' acquired. Aim, fire and reload are ready.');
 }
 private objective(id:string,label:string,points:number){
  this.reward(id,label,'objective',points);
  if(this.progression.weapon==='objective'&&(id==='key'||id==='rescue'))this.unlockPistol();
 }
 private collectSupplies(){
  if(this.status!=='playing'||this.vehicleBusy||this.boarding||this.action||this.throwing||this.traversal||!this.player.grounded||this.player.y>.15)return;
  const c=this.playerCombat,rects=[...this.collisionRects,...(this.car?[carObstacle(this.car)]:[])];
  for(const p of this.pickups){
   if(this.collected.has(p.id)||distance(this.player,p)>.85+this.player.radius||!clearPath(this.player,p,rects))continue;
   if(p.kind==='health'){
    if(c.health>=c.maxHealth)continue;const amount=Math.min(HEALTH_PACK,c.maxHealth-c.health);c.health+=amount;this.emit('supply',`Health +${amount}`);
   }else if(p.kind==='ammo'){
    if(!isGun(c.weapon)||c.reserve===null||c.reserve>=MAX_RESERVE)continue;const amount=Math.min(AMMO_PACK,MAX_RESERVE-c.reserve);c.reserve+=amount;this.emit('supply',`Ammunition +${amount}`);
   }else this.unlockPistol();
   this.collected.add(p.id);
  }
 }
 private fail(reason:NonNullable<EscapeGame['failure']>,text:string){
  if(this.status!=='playing')return;
  // Downed in the free-roam city, the player wakes at the hospital instead of losing a life.
  if(this.hub&&reason==='defeated'){this.cityRelease('wasted');return;}this.status='caught';this.failure=reason;
  if(this.remainingLives!==null)this.remainingLives=Math.max(0,this.remainingLives-1);
  this.emit(reason==='time'?'timeout':reason,text);
 }
 /** Restore objectives, never a partial interaction or a pursuer at the point of capture. */
 retry():boolean {
  if(!this.canRetry)return false;
  const checkpoint=this.savedCheckpoint;let spawn=checkpoint?.spawn??{...this.world.start,yaw:Math.PI};const open=this.hub||!!this.stagedSteps.length||this.mission.story==='rescue'||this.mission.story==='clear'||(checkpoint?.open??(checkpoint?.stage==='gate'||!!this.car&&!!checkpoint?.hasKey)),starts=stageEnemies(this.world,this.enemies);
  if(this.stagedSteps.length){const rects=missionObstacles(this.world,open?1:0),safe=(p:Point)=>!blocked(p,this.player.radius,rects)&&starts.every((q,i)=>checkpoint?.enemies.find(e=>e.id===this.enemies[i].id)?.health===0||distance(p,q)>this.player.radius+this.enemies[i].radius+3);if(!safe(spawn)){const choices=[];for(let x=-6;x<=6;x++)for(let z=-6;z<=6;z++){const p={x:spawn.x+x,z:spawn.z+z,yaw:spawn.yaw};if(p.x>this.world.bounds.minX+1&&p.x<this.world.bounds.maxX-1&&p.z>this.world.bounds.minZ+1&&p.z<this.world.bounds.maxZ-1&&safe(p)&&route(spawn,p,rects,this.player.radius,this.world.bounds).length)choices.push(p);}const nearest=choices.sort((a,b)=>distance(a,spawn)-distance(b,spawn))[0];if(nearest)spawn=nearest;}}
  if(this.car){const savedCar={...this.car,...(checkpoint?.vehicle??this.world.getaway!.pickup)},rects=missionObstacles(this.world,open?1:0);if(carTouchesPerson(savedCar,savedCar.fit,{...spawn,radius:this.player.radius})){const stand=driverStand(savedCar),choices=[stand,...[-1,1].flatMap(side=>[-1,0,1].map(offset=>({x:savedCar.x+side*(Math.max(Math.abs(savedCar.fit.box.minX),Math.abs(savedCar.fit.box.maxX))+this.player.radius+.5),z:savedCar.z+offset*1.4,yaw:savedCar.yaw})))];const safe=choices.find(p=>!blocked(p,this.player.radius,rects)&&!carTouchesPerson(savedCar,savedCar.fit,{...p,radius:this.player.radius}));if(safe)spawn=safe;}}
  const retryRects=[...missionObstacles(this.world,open?1:0),...(this.car?[carObstacle({...this.car,...(checkpoint?.vehicle??this.world.getaway!.pickup)})]:[]),...(this.hub?this.hubFleet.map(slot=>carObstacle(slot.car)):[])],safeRetry=(p:Point)=>p.x>this.world.bounds.minX+this.player.radius+.2&&p.x<this.world.bounds.maxX-this.player.radius-.2&&p.z>this.world.bounds.minZ+this.player.radius+.2&&p.z<this.world.bounds.maxZ-this.player.radius-.2&&!blocked(p,this.player.radius,retryRects);
  if(!safeRetry(spawn)){const centers=[spawn,...(this.car?[driverStand({...this.car,...(checkpoint?.vehicle??this.world.getaway!.pickup)})]:[]),this.world.start];let found:typeof spawn|undefined;for(const center of centers){for(let ring=0;ring<=16&&!found;ring++)for(let i=0;i<24;i++){const angle=i*Math.PI/12,p={x:center.x+ring*.35*Math.cos(angle),z:center.z+ring*.35*Math.sin(angle),yaw:spawn.yaw};if(safeRetry(p)){found=p;break;}}if(found)break;}if(!found)throw Error('This checkpoint needs a clear respawn away from vehicles and walls.');spawn=found;}
  if(blocked(spawn,this.player.radius,missionObstacles(this.world,open?1:0))||checkpoint?.stage!=='clear'&&starts.some((p,i)=>checkpoint?.enemies.find(e=>e.id===this.enemies[i].id)?.health!==0&&distance(p,spawn)<this.player.radius+this.enemies[i].radius+3))throw Error('This mission needs a safe retry position.');
  if(this.car){Object.assign(this.car,checkpoint?.vehicle??this.world.getaway!.pickup,{speed:0,steer:0,distance:0,time:0,blocked:0,phase:'parked',health:checkpoint?.vehicle?.health??100,damageCooldown:0});this.engineAlert=0;}
  Object.assign(this.player,spawn,{y:0,vy:0,grounded:true,airTime:0,landing:0,speed:0,crouch:0});
  this.enemies.forEach((enemy,i)=>Object.assign(enemy,starts[i],{y:starts[i].y,vy:0,grounded:true,airTime:0,landing:0,speed:0,yaw:starts[i].yaw,target:'player',mode:'patrol',awareness:0,lastKnown:{...this.world.gate},patrol:i%this.world.patrol.length,repath:i*.07,path:[],unseen:0,searchTime:0,stuck:0}));
  Object.assign(this.playerCombat,makeCombatant({...this.loadout,weapon:checkpoint?.weapon??(this.progression.weapon==='loadout'?this.loadout.weapon:'none')}),checkpoint?.ammo??{});
  this.collected.clear();for(const id of checkpoint?.collected??[])this.collected.add(id);this.earned=(checkpoint?.rewards??[]).map(r=>({...r}));
  for(const quest of this.sideQuests){const saved=checkpoint?.sideQuests?.find(q=>q.id===quest.id);quest.status=quest.id==='street-race'&&saved?.status==='active'?'available':saved?.status??'available';quest.index=quest.status==='available'?0:saved?.index??0;quest.elapsed=quest.status==='available'?0:saved?.elapsed??0;}if(this.raceCar&&this.raceStart){Object.assign(this.raceCar.car,this.raceStart,{speed:0,steer:0,distance:0,blocked:0});this.raceCar.path=[];this.raceCar.replan=0;this.raceIndex=0;}
  for(const e of this.enemies){Object.assign(e.combat,makeCombatant({weapon:isGun(e.response)?e.response:'none',health:e.health??100,ammunition:'unlimited'}));const saved=checkpoint?.enemies.find(s=>s.id===e.id);e.combat.health=saved?.health??e.combat.maxHealth;if(saved?.health===0){Object.assign(e,saved.position,{yaw:saved.yaw});e.combat.hitDirection=saved.hitDirection??'front';e.combat.damageKind=saved.damageKind??'bullet';e.combat.deathFloor=saved.deathFloor??saved.position.y;}}
  this.hasCargo=checkpoint?.cargo??false;this.routeStage=checkpoint?.routeStage??0;this.hasKey=checkpoint?.hasKey??(!!this.stagedSteps.length||!!checkpoint&&(checkpoint.stage==='key'||checkpoint.stage==='gate'||checkpoint.stage==='vehicle'));this.door=open?1:0;this.opening=open;this.time=checkpoint?.time??0;if(this.hub)for(const id of this.pedestrianFought)this.pedestrianFoughtAt.set(id,this.time-12);
  if(this.companion){const c=this.companion,physical={height:c.height,radius:c.radius,animationScale:c.animationScale},health=c.combat.maxHealth as Health;Object.assign(c,createCompanion(this.player,this.world.rescue.captive,health),physical);if(checkpoint?.companion){Object.assign(c,checkpoint.companion.spawn);c.rescued=checkpoint.companion.rescued;c.located=c.rescued;c.combat.health=checkpoint.companion.health;c.state=c.rescued?'following':'captive';}else if(checkpoint?.stage==='rescue'){c.rescued=true;c.located=true;c.state='following';}}
  this.stepIndex=checkpoint?.chain?.index??0;this.stepProgress=checkpoint?.chain?.progress??0;this.wave=checkpoint?.chain?.wave??1;this.assaultActive=checkpoint?.chain?.assault??false;this.vehicleGoalIndex=1;this.chaseGoal=undefined;this.chaseBad.clear();this.waveDelay=0;this.waveSerial=this.wave-1;this.noiseTime=0;this.meleeQueued=false;for(const e of this.enemies)e.foundBodies=[];if(this.companion&&this.stagedSteps.length&&!checkpoint?.companion)Object.assign(this.companion,{x:this.world.start.x+.9,z:this.world.start.z,rescued:true,located:true,state:'following'});
  this.grenades=checkpoint?.grenades??this.loadout.grenades??0;this.throwing=undefined;this.grenadeAim=undefined;this.grenadeQueued=false;this.projectiles.length=0;this.explosions.length=0;
  if(this.air){Object.assign(this.air,this.world.helipad??this.world.boat,{y:0,phase:'waiting',time:0,from:undefined});}if(this.pursuit)this.configurePursuit(this.pursuit.car.fit);this.overwatchTime=this.time;this.moraleReported=this.squadMorale<1;this.boarding=undefined;this.vehicleStand=undefined;this.action=undefined;this.traversal=undefined;this.failure=undefined;this.velocity={x:0,z:0};this.accumulator=0;this.interactionQueued=false;this.jumpQueued=false;this.fireQueued=false;this.reloadQueued=false;this.shots.length=0;
  this.attempts++;this.protection=RESPAWN_PROTECTION;this.status='playing';this.events=[];if(this.hub){this.hubHeat=0;this.hubQuiet=0;this.hubLaunch=false;this.policeResponse();}
  this.emit('respawn',checkpoint?`Checkpoint restored. ${checkpoint.stage==='clear'?'The squad stays defeated. Reach extraction.':checkpoint.stage==='rescue'?'Your companion is free.':open?'The gate is open.':'You have the key.'} Protected for 3 seconds.`:'Back at the start. Protected for 3 seconds.');return true;
 }
 private saveCheckpoint(){
  const routeChanged=this.routeStage>(this.savedCheckpoint?.routeStage??0),cargoChanged=this.hasCargo&&!this.savedCheckpoint?.cargo;
  if(this.projectiles.length>0||this.mission.checkpoints!=='auto'||this.status!=='playing'||this.airBusy||this.boarding||this.action||this.throwing||this.traversal||this.car&&this.car.phase!=='parked'&&!(this.car.phase==='driving'&&(Math.abs(this.car.speed)<.01||routeChanged))||!this.player.grounded||this.player.y>.1||this.companion?.riding&&this.companion.riding.phase!=='seated')return;
  const progress=[this.stepIndex,this.hasKey,this.hasCargo,this.companion?.rescued,this.cleared,this.earned.some(r=>r.id==='vehicle'),this.door===1,this.routeStage,...this.sideQuests.map(q=>q.status+q.index)].join(':');if(this.savedCheckpoint?.progress===progress)return;
  const base=this.stagedSteps.length?(this.stepIndex>0?'gate':undefined):this.car?this.earned.some(r=>r.id==='vehicle')?'vehicle':this.cleared?'clear':this.companion?.rescued?'rescue':this.hasKey?'key':undefined:this.mission.story==='clear'?this.cleared?'clear':undefined:this.companion?this.companion.rescued?'rescue':undefined:this.door===1&&this.opening?'gate':this.hasKey?'key':undefined;
  const stage:CheckpointStage|undefined=routeChanged?'route':cargoChanged?'cargo':base;if(!stage)return;
  const pose=routeChanged?this.world.getaway!.course!.checkpoints[this.routeStage-1]:this.car,parked=this.car&&pose?{...this.car,...pose}:undefined,c=this.companion;
  const spawn=this.hub?{x:this.player.x,z:this.player.z,yaw:this.player.yaw}:this.car?.phase==='driving'&&parked?driverStand(parked):this.stagedSteps.length&&stage==='gate'?{x:this.player.x,z:this.player.z,yaw:this.player.yaw}:stage==='vehicle'||stage==='route'?driverStand(parked!):this.world.checkpoints[stage],companionSpawn=c?c.riding?passengerStand(parked!):{x:c.x,z:c.z,yaw:c.yaw}:undefined;
  this.savedCheckpoint=Object.freeze({...(this.stagedSteps.length?{chain:Object.freeze({index:this.stepIndex,progress:this.stepProgress,wave:this.wave,assault:this.assaultActive})}:{}),open:this.opening&&this.door>.95,progress,cargo:this.hasCargo,routeStage:this.routeStage,hasKey:this.hasKey,...(c?{companion:Object.freeze({rescued:c.rescued,health:c.combat.health,spawn:Object.freeze(companionSpawn!)})}:{}),sideQuests:Object.freeze(this.sideQuests.map(q=>Object.freeze({id:q.id,status:q.status,index:q.index,elapsed:q.elapsed}))),grenades:this.grenades,stage,...(parked?{vehicle:Object.freeze({x:parked.x,z:parked.z,yaw:parked.yaw,health:parked.health})}:{}),spawn:Object.freeze({...spawn}),time:this.time,weapon:this.playerCombat.weapon,collected:Object.freeze([...this.collected]),rewards:Object.freeze(this.earned.map(r=>Object.freeze({...r}))),ammo:Object.freeze({magazine:this.playerCombat.magazine,reserve:this.playerCombat.reserve}),enemies:Object.freeze(this.enemies.map(e=>Object.freeze({id:e.id,health:e.combat.health,hitDirection:e.combat.hitDirection,damageKind:e.combat.damageKind,deathFloor:e.combat.deathFloor,position:Object.freeze({x:e.x,y:e.y,z:e.z}),yaw:e.yaw})))});
  if(!this.hub)this.emit('checkpoint',`Checkpoint saved · ${stage==='route'?`road checkpoint ${this.routeStage}`:stage==='cargo'?`${this.world.cargo!.kind} secured`:stage==='vehicle'?'pickup boarded':stage==='clear'?'squad cleared':stage==='rescue'?'companion freed':stage==='gate'?'gate unlocked':'key collected'}.`);
 }
 configureCar(fit:CarFit){
  if(!this.car)return;const context=`${this.world.location}, layout "${this.mission.layout}", variation ${this.mission.variation}`;if(fit.height>this.world.gateClearance)throw Error(`pickup gate: fitted height ${fit.height.toFixed(2)} m exceeds ${this.world.gateClearance.toFixed(2)} m clearance in ${context}.`);this.car.fit=structuredClone(fit);
  const rects=missionObstacles(this.world,1),path=this.world.getaway!.route;
  for(let j=0;j<path.length;j++){const a=path[Math.max(0,j-1)],b=path[j],angle=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw)),steps=Math.max(1,Math.ceil((distance(a,b)+Math.abs(angle)*6)/.1));for(let i=0;i<=steps;i++){const t=i/steps,p={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,yaw:a.yaw+angle*t};if(!carClear(p,fit,rects,this.world.bounds)){const obstacle=this.world.blocks.find(block=>carTouches(p,fit,rectOf(block)))?.id??(carTouches(p,fit,rects.at(-1)!)?'gate':'perimeter');throw Error(`pickup route segment ${j+1}: fitted vehicle intersects ${obstacle} near (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) in ${context}.`);}}}

  if(!entryClear(this.car,this.player.radius,this.collisionRects))throw Error(`pickup boarding: driver’s door is blocked in ${context}.`);
 }
 configurePursuit(fit:CarFit){if(!this.assaultCarEnabled)return;const rects=missionObstacles(this.world,1),driver=this.assaultDriver,vehicleStep=this.vehicleObjective,candidates=this.hub?[{x:this.player.x+12,z:this.player.z-14,yaw:Math.PI},{x:this.player.x-12,z:this.player.z-14,yaw:Math.PI},{x:this.player.x,z:this.player.z-18,yaw:Math.PI},{x:0,z:this.world.gate.z-12,yaw:0}]:vehicleStep==='convoy'?[{x:this.world.bounds.maxX-9,z:this.world.getaway!.pickup.z+2,yaw:Math.PI},{x:this.world.bounds.minX+5,z:this.world.getaway!.pickup.z+2,yaw:Math.PI},{x:8,z:this.world.getaway!.pickup.z+3,yaw:Math.PI}]:vehicleStep==='chase'?[{x:5,z:this.world.getaway!.pickup.z-8,yaw:0},{x:0,z:this.world.getaway!.pickup.z-8,yaw:0}]:[{x:this.world.bounds.maxX-4,z:this.world.gate.z-7,yaw:0},{x:this.world.bounds.minX+4,z:this.world.gate.z-7,yaw:0},{x:0,z:this.world.gate.z-12,yaw:0}],at=candidates.find(p=>carClear(p,fit,rects,this.world.bounds)&&(!this.car||!carTouches(p,fit,carObstacle(this.car)))&&distance(p,this.player)>7);if(!driver)throw Error('Vehicle objectives need at least one ground enemy to drive the other vehicle.');if(!at)throw Error(`${vehicleStep??'pursuit'} vehicle: no clear starting bay in ${this.world.location}, layout "${this.mission.layout}", variation ${this.mission.variation}.`);this.pursuit={car:{...at,speed:0,steer:0,distance:0,phase:'driving',time:0,blocked:0,fit},driver:driver.id,path:[],replan:0,reported:false};if(vehicleStep==='chase'){const b=this.world.bounds,near=this.world.gate.z+4,far=b.maxZ-4.5,lanes:{x:number;z:number}[]=[];for(let x=b.minX+5;x<=b.maxX-5;x+=5)for(let z=near;z<=far;z+=(far-near)/4)if([0,Math.PI/2].every(yaw=>carClear({x,z,yaw},fit,rects,b)))lanes.push({x,z});this.chaseLanes=lanes;}if(!this.pursuitActive)return;driver.vehicle=true;if(vehicleStep){driver.mode='chase';driver.awareness=1;this.vehicleGoalIndex=1;this.chaseGoal=undefined;this.chaseBad.clear();if(driver.combat.health<=0)Object.assign(driver.combat,makeCombatant({weapon:isGun(driver.response)?driver.response:'none',health:driver.health??100,ammunition:'unlimited'}));}Object.assign(driver,at,{y:0});
  const other=this.enemies.filter(e=>e!==driver&&e.kind!=='sniper'),bay=this.pursuit.car;
  for(const e of other)if(carTouchesPerson(bay,fit,e)){const candidates=[...this.world.enemySpawns,...this.world.patrol,...this.world.supplyRows.flatMap(z=>this.world.supplyLanes.map(x=>({x,z})))],point=candidates.find(p=>!blocked(p,e.radius+.1,rects)&&!carTouchesPerson(bay,fit,{...p,radius:e.radius+.15})&&distance(p,this.world.start)>6&&(!this.companion||distance(p,this.companion)>4)&&other.every(q=>q===e||distance(p,q)>e.radius+q.radius+.7)&&route(p,this.world.patrol[0],rects,e.radius,this.world.bounds).length);if(!point)throw Error('The pursuit bay needs separated infantry positions.');Object.assign(e,point,{path:[],repath:0});}
 }
 configureRace(fit:CarFit){if(!this.sideQuests.some(q=>q.id==='street-race')||!this.car)return;const pickup=this.world.getaway!.pickup,rects=missionObstacles(this.world,1),candidates=[-3,3,8,-10,10,-5,15,-15].flatMap(x=>[pickup.z-1,pickup.z+2,pickup.z+5].map(z=>({x,z,yaw:pickup.yaw}))),goal=this.sideQuests.find(q=>q.id==='street-race')!.checkpoints[0],at=candidates.find(p=>carClear(p,fit,rects,this.world.bounds)&&!carTouches(p,fit,carObstacle(this.car!))&&pursuitRoute({...p,speed:0,steer:0,distance:0,phase:'driving',time:0,blocked:0,fit},goal,[...rects,carObstacle(this.car!)],this.world.bounds).length);if(!at)throw Error(`sideQuests.street-race: rival car needs a clear grid slot in ${this.world.location}, layout "${this.mission.layout}", variation ${this.mission.variation}.`);this.raceStart={...at};this.raceIndex=0;this.raceCar={car:{...at,speed:0,steer:0,distance:0,phase:'driving',time:0,blocked:0,fit},driver:'race-rival',path:[],replan:0,reported:false};}
 configureHubFleet(vehicles:readonly {model:DriveVehicle;color:string;livery?:CityLivery;fit:CarFit}[]){
  if(!this.hub||!this.car)return;
  const extent=cityExtent(this.city),core=[{x:-8,z:18},{x:8,z:18},{x:16,z:18},{x:-8,z:14},{x:8,z:14},{x:16,z:14},{x:-16,z:18},{x:18,z:12}],outer:Point[]=[];
  // Bays sit beside the blocks, clear of the cross streets that traffic uses.
  for(let k=0;39+k*52<extent-12;k++)for(const z of [31+k*52,47+k*52])for(const sign of [-1,1])for(const x of [-9,9])outer.push({x,z:z*sign});
  // One spare car waits by the start; the rest park out along the blocks, farthest rows first, so the busy start stays light.
  const points=[...core.slice(0,1),...outer.filter(p=>Math.abs(p.z)>60),...outer.filter(p=>Math.abs(p.z)<=60),...core.slice(1)],rects=missionObstacles(this.world,1),parked=[carObstacle(this.car)];this.hubFleet=[];
  for(const item of vehicles){const boat=item.model==='motorboat',area=boat?this.boatArea:undefined;if(boat&&!area||item.livery==='garage'&&!this.landmarks.penthouse)continue;const at=(boat?[0,-24,24,-48,48].map(x=>({x,z:area!.bounds.minZ+.2+item.fit.box.maxX+.05,yaw:Math.PI/2})):item.livery==='police'&&this.landmarks.police?[...this.landmarks.police.bays]:item.livery==='taxi'?[...this.landmarks.taxi.bays]:item.livery==='garage'&&this.landmarks.penthouse?[{...GARAGE.bay}]:item.livery==='ambulance'?[...this.landmarks.hospital.bays]:item.livery==='delivery'?[...KITCHEN.bays]:points.map(p=>({...p,yaw:Math.PI}))).find(p=>{const car={...p,speed:0,steer:0,distance:0,phase:'parked' as const,time:0,blocked:0,fit:item.fit,health:100},stand=driverStand(car),obstacles=[...rects,...parked];return distance(p,this.world.start)>5&&carClear(p,item.fit,area?[...area.rects,...parked]:obstacles,area?.bounds??this.world.bounds)&&!blocked(stand,this.player.radius,obstacles)&&(distance(p,this.world.start)>40||!!route(this.world.start,stand,obstacles,this.player.radius,this.world.bounds).length);});if(!at)throw Error(`city hub: ${DRIVE_NAMES[item.model]} needs a reachable parking bay in ${this.world.location}.`);const car:CarState={...at,speed:0,steer:0,distance:0,phase:'parked',time:0,blocked:0,fit:item.fit,health:100};this.hubFleet.push({id:`hub-car-${++this.hubFleetSerial}`,model:item.model,color:item.color,...(item.livery?{livery:item.livery}:{}),car});parked.push(carObstacle(car));}
  this.hubFleetVersion++;
 }
 get nearAir(){return !!this.air&&this.player.grounded&&this.player.y<.15&&distance(this.player,airStand(this.air))<1.65;}
 /** Wanted, at the auto repair in an ordinary car: a respray loses the police. Service liveries can't be resprayed. */
 get paintJobReady(){return this.repairShopNear&&this.city.police&&this.hubHeat>0&&!this.vehicleSettings.livery;}
 /** A new colour, a full repair, and the police lose the car: heat and any arrest in progress are dropped. */
 paintJob(){if(!this.paintJobReady)return undefined;const current=this.vehicleSettings.color,color=PAINT_COLORS.find(c=>c!==current&&PAINT_COLORS.indexOf(c)>PAINT_COLORS.indexOf(current as typeof PAINT_COLORS[number]))??PAINT_COLORS.find(c=>c!==current)!;Object.assign(this.vehicleSettings,{color});if(this.car)this.car.health=100;this.hubHeat=0;this.hubQuiet=0;this.arrest=0;this.policeResponse();this.emit('paint-job',`Resprayed. The police have lost you.`);return color;}
 readonly repairShop=CITY_SHOPS.repair;readonly gunShop=CITY_SHOPS.gun;
 /** Standing at a vehicle's door, E boards it, even inside a shop's ring. */
 private get boardNear(){return !this.vehicleBusy&&(this.canBoardPickup||!!this.nearHubCar);}
 /** The park run under way, if any, and the best time in each park. */
 parkRun?:ParkRun;runBests:Record<string,number>={};
 /** The park whose start mark the player stands on, on foot and free for a run. */
 get parkRunReady(){if(!this.hub||this.status!=='playing'||this.vehicleBusy||this.player.y>.2||this.parkRun||this.taxi||this.round||this.shift||this.raceRun)return undefined;return (this.world.greens??[]).find(g=>g.kind==='park'&&distance(this.player,runStart(g))<START_REACH);}
 /** The lift ride under way (to the roof or the street), and the swim or lie-in under way, in the penthouse. */
 penthouseLift?:{to:'roof'|'street';time:number;moved:boolean};relax?:{kind:'swim'|'lounge';time:number};
 /** The penthouse part the player stands at, on foot and free. */
 get penthouseSpot(){if(!this.hub||this.status!=='playing'||!this.landmarks.penthouse||this.vehicleBusy||this.penthouseLift||this.relax||!this.player.grounded)return undefined;return penthouseSpotAt(this.player);}
 /** The clip the hero plays while relaxing, if any. */
 get relaxClip(){const r=this.relax;if(!r)return undefined;if(r.kind==='lounge')return r.time<2.6?'lie_down':'sleep';const laps=2*SWIM_LAP;return r.time<1?'tread_water':r.time<1+laps?'swim_freestyle':'climb_out_of_water';}
 private penthouseStep(dt:number){
  const p=this.player,S=PENTHOUSE_SPOTS,lift=this.penthouseLift;
  if(lift){lift.time+=dt;const roof=lift.to==='roof';
   if(!lift.moved&&lift.time>=LIFT_SECONDS/2){lift.moved=true;const at=roof?S.down:S.up;Object.assign(p,{x:at.x,z:at.z,y:roof?ROOF:0,vy:0,grounded:true,yaw:roof?Math.PI/2:-Math.PI/2});}
   else if(!lift.moved){const at=roof?S.up:S.down;Object.assign(p,{x:at.x,z:at.z,vy:0,speed:0});}
   if(lift.time>=LIFT_SECONDS){this.penthouseLift=undefined;if(roof)this.emit('penthouse-arrive','Ara Heights penthouse. Swim or lie in the sun to recover.');}
   return;}
  const r=this.relax;if(!r)return;r.time+=dt;const c=this.playerCombat;c.health=Math.min(c.maxHealth,c.health+(r.kind==='swim'?15:25)*dt);
  // Lying on the cushion's top with the head on the headrest, for any height.
  if(r.kind==='lounge'){const l=LOUNGERS[1];Object.assign(p,{x:l.x,z:l.z+LOUNGER_HEADREST+LOUNGE_HEAD*p.height,y:ROOF+LOUNGER_TOP,vy:0,grounded:true,yaw:0,speed:0});return;}
  const laps=2*SWIM_LAP,x0=POOL.x0+1.1,x1=POOL.x1-1.1,lane=S.swim.z,deep=ROOF+.45;
  if(r.time<1){const k=r.time;Object.assign(p,{x:S.swim.x+(x0-S.swim.x)*k,z:lane,y:ROOF+(deep-ROOF)*k,yaw:Math.PI/2});}
  else if(r.time<1+laps){const u=(r.time-1)/SWIM_LAP,lap=Math.floor(u),f=u-lap,out=lap%2===0;Object.assign(p,{x:out?x0+(x1-x0)*f:x1-(x1-x0)*f,z:lane,y:deep,yaw:out?Math.PI/2:-Math.PI/2});}
  else if(r.time<2.4+laps){const k=(r.time-1-laps)/1.4;Object.assign(p,{x:x0+(S.swim.x-x0)*k,z:lane,y:deep+(ROOF-deep)*k,yaw:-Math.PI/2});}
  else{this.relax=undefined;Object.assign(p,{x:S.swim.x,z:lane,y:ROOF,yaw:-Math.PI/2});this.emit('penthouse-relaxed','Out of the pool, refreshed.');return;}
  Object.assign(p,{vy:0,grounded:true,speed:0});
 }
 private endRelax(){const r=this.relax;if(!r)return;this.relax=undefined;const at=r.kind==='swim'?PENTHOUSE_SPOTS.swim:PENTHOUSE_SPOTS.lounge;Object.assign(this.player,{x:at.x,z:at.z,y:ROOF,vy:0,grounded:true});this.emit('penthouse-relaxed',r.kind==='swim'?'Out of the pool, refreshed.':'Up from the lounger, refreshed.');}
 /** The casino game or the club stage the player stands at, on foot, in the vice district. */
 get viceSpot(){if(!this.hub||this.status!=='playing'||!this.landmarks.vice||this.vehicleBusy||this.player.y>.2)return undefined;return viceSpotAt(this.player);}
 /** Street-food carts in the plazas. */
 private get carts(){return this.cartCache??=this.world.blocks.filter(b=>b.id.startsWith('plaza-cart-'));}private cartCache?:{id:string;x:number;z:number}[];
 /** The cart the player stands at, on foot, from the customers' side. */
 get vendorNear(){if(!this.hub||this.status!=='playing'||this.vehicleBusy||this.player.y>.2)return undefined;return this.carts.find(c=>this.player.x<c.x&&distance(this.player,c)<2.1);}
 /** The taxi depot's office door, on foot. */
 get depotOfficeNear(){const d=this.landmarks.taxi.depot;return !!d&&this.hub&&this.status==='playing'&&!this.vehicleBusy&&this.player.y<.5&&distance(this.player,d.office)<1.6;}
 get depotOffer(){return depotOffer(this.taxiOwned,this.depotTill);}
 get repairShopNear(){return this.hub&&this.city.repairShop&&!!this.car&&distance(this.car,this.repairShop)<2.5&&Math.abs(this.car.speed)<.7&&(this.car.phase==='driving'||distance(this.player,this.repairShop)<2.5&&!this.boardNear);}
 get gunShopNear(){return this.hub&&this.city.gunShop&&!this.vehicleBusy&&this.player.grounded&&this.player.y<.1&&distance(this.player,this.gunShop)<2.5&&!this.boardNear;}
 configureAir(fit:AirFit){if(!this.air)return;this.air.fit=fit;
  // The harbour's boat ties up where its pilot boards from the same spot on the pier, whatever the hero's size.
  if(this.air.kind==='boat'&&this.world.boat){const p=fit.stand,x=HARBOUR_BOAT.standX-(Math.cos(this.air.yaw)*p.x+Math.sin(this.air.yaw)*p.z);this.world.boat={...this.world.boat,x};this.air.x=x;}
  for(const point of [airStand(this.air),...(this.companion?[airStand(this.air,true)]:[])])if(blocked(point,.52,missionObstacles(this.world,1))||blocked(point,this.air.kind==='boat'?.2:.3,[airHull(this.air)]))throw Error(this.air.kind==='boat'?'The boat needs a clear place to board from.':'Aircraft entry needs a clear boarding anchor.');}
 private airStep(dt:number,volumes:ReturnType<typeof solidVolumes>){const air=this.air!,friend=this.companion;air.time+=dt;this.playerCombat.aiming=false;this.playerCombat.reload=0;this.velocity={x:0,z:0};
  if(air.phase==='approach'){
   const people=this.enemies.filter(e=>e.combat.health>0&&e.y<2.4),solids=[...volumes,...(this.pursuitActive?[carObstacle(this.pursuit!.car)]:[])];air.approach??=beginAirApproach(air,this.player,friend,solids,this.world.bounds,people);
   const state=advanceAirApproach(air,air.approach,dt,this.player,friend,solids,this.world.bounds,people);
   if(state==='ready'){air.phase='boarding';air.time=0;air.approach=undefined;this.player.speed=0;if(friend)friend.speed=0;}
   else if(state==='blocked'){air.phase='waiting';air.time=0;air.approach=undefined;this.player.speed=0;if(friend)friend.speed=0;this.emit('air-blocked',air.kind==='boat'?'The way onto the boat is blocked. Clear it and try again.':'Aircraft entry is obstructed. Clear both doorways and try again.');}
  }
  else if(air.phase==='boarding'&&air.time>=AIR_DURATION){air.phase='seated';air.time=0;this.emit('air-boarded',air.kind==='boat'?'All aboard. Casting off.':'All aboard. Helicopter extraction preparing.');}
  else if(air.phase==='seated'&&air.time>=2){air.phase='departing';air.time=0;air.from={x:air.x,z:air.z};this.emit('air-departure',air.kind==='boat'?'Full throttle. Extraction underway.':'Lift off. Extraction underway.');}
  else if(air.phase==='alighting'&&air.time>=AIR_DURATION){air.phase='waiting';air.time=0;Object.assign(this.player,airStand(air));if(friend)Object.assign(friend,airStand(air,true));}
  if(air.phase==='departing'){const u=Math.min(1,air.time/4);if(air.kind==='boat'){const d=26*u*u;air.x=air.from!.x+Math.sin(air.yaw)*d;air.z=air.from!.z+Math.cos(air.yaw)*d;}else air.y=8*u*u*(3-2*u);}
  if(air.phase!=='approach'&&air.phase!=='waiting'){Object.assign(this.player,{x:air.x,z:air.z,y:air.y,speed:0});if(friend)Object.assign(friend,{x:air.x,z:air.z,y:air.y,speed:0});}
 }
 private drive(dt:number,input:Input){
  const car=this.car!;this.velocity={x:0,z:0};this.player.speed=0;if(car.phase!=='driving'){this.playerCombat.aiming=false;this.playerCombat.reload=0;}
  if(car.phase==='driving'){
   const healthBefore=car.health??100;const water=driveBase(this.vehicleSettings.model)==='motorboat'?this.boatArea:undefined;driveStep(car,dt,this.readyToDrive?input.throttle??0:0,this.readyToDrive?input.steer??0:0,!this.readyToDrive||!!input.brake,this.vehicleSettings,[...water?.rects??this.collisionRects,...this.shopDoorBars,...this.rivalCars.map(carObstacle),...(this.raceActive&&this.raceCar?[carObstacle(this.raceCar.car)]:[]),...(this.pursuitActive?[carObstacle(this.pursuit!.car)]:[]),...(this.hub?this.hubFleet.map(slot=>carObstacle(slot.car)):[]),...trafficRects(this.traffic)].filter(r=>!carTouches(car,car.fit,r)||!r.obb),water?.bounds??this.world.bounds,[...this.enemies.filter(e=>e.combat.health>0),...(this.companion&&!this.companion.riding?[this.companion]:[])]);
   if(this.hub&&!this.raceRun&&(car.health??100)<healthBefore)this.raiseHeat();if(car.health===0){this.fail('vehicle-destroyed','The pickup is wrecked. Retry from the last checkpoint.');}
   Object.assign(this.player,{x:car.x,z:car.z,yaw:car.yaw});this.player.speed=Math.abs(car.speed);this.engineAlert-=dt;
   if(Math.abs(car.speed)>1&&this.engineAlert<=0){this.engineAlert=2;this.protection=0;for(const e of this.enemies)if(distance(e,car)<18)investigate(e,car);}
  }else{
   car.time+=dt;const duration=car.phase==='boarding'?DRIVE.boarding:DRIVE.alighting,p=Math.min(1,car.time/duration),w=p*p*(3-2*p),stand=this.vehicleStand??driverStand(car),weight=car.phase==='boarding'?1-w:w;
   Object.assign(this.player,{x:car.x+(stand.x-car.x)*weight,z:car.z+(stand.z-car.z)*weight,yaw:car.yaw});
   if(p===1){const boarding=car.phase==='boarding';car.phase=boarding?'driving':'parked';car.time=0;if(boarding){Object.assign(this.player,{x:car.x,z:car.z});}else{Object.assign(this.player,stand);this.vehicleStand=undefined;this.emit('alighted',`${DRIVE_NAMES[this.vehicleSettings.model??'pickup']} parked here. Return to its boarding side to ride again.`);}}
  }
 }
 private get nearCompanion(){const c=this.companion;return !!c&&c.combat.health>0&&distance(this.player,c)<1.85&&sight(this.player,c,this.collisionVolumes);}
 private get nearDeliveryDrop(){return !this.vehicleBusy&&this.player.grounded&&this.player.y<.1?this.sideQuests.find(q=>q.id==='delivery'&&q.status==='active'&&distance(this.player,q.checkpoints[q.index])<1.8):undefined;}
 private get nearHubCar(){if(!this.hub||this.vehicleBusy||!this.player.grounded||this.player.y>.1)return;const rects=this.collisionRects;return this.hubFleet.find(slot=>{const surroundings=[...rects,...this.hubFleet.filter(other=>other!==slot).map(other=>carObstacle(other.car)),...(this.car?[carObstacle(this.car)]:[])];return driveBase(slot.model)==='motorcycle'?!!motorcycleEntry(slot.car,this.player,this.player.radius,surroundings,[],this.world.bounds):canReachDoor(this.player,slot.car,this.player.radius,rects,[carObstacle(slot.car)])&&entryClear(slot.car,this.player.radius,surroundings);});}
 private get nearBountyReturn(){return !this.vehicleBusy&&this.player.grounded&&this.player.y<.1?this.sideQuests.find(q=>q.id==='bounty'&&q.status==='active'&&q.index===1&&distance(this.player,q.start)<1.75):undefined;}
 get cityRaceReady(){return this.hub&&!this.raceRun&&this.status==='playing'&&this.car?.phase==='driving'&&Math.abs(this.car.speed)<.7&&(!this.city.police||this.hubHeat===0)?this.cityRaces.find(race=>!!race.boat===(driveBase(this.vehicleSettings.model)==='motorboat')&&distance(this.car!,race.start)<6):undefined;}
 private get raceReady(){return this.hub&&this.car?.phase==='driving'&&Math.abs(this.car.speed)<.7?this.sideQuests.find(q=>q.id==='street-race'&&(q.status==='available'||q.status==='failed')&&distance(this.car!,q.start)<5):undefined;}
 private get nearSideQuest(){return !this.vehicleBusy&&this.player.grounded&&this.player.y<.1?this.sideQuests.find(q=>(q.status==='available'||q.id==='street-race'&&q.status==='failed')&&(q.id!=='bounty'||this.bountyTarget.combat.health>0)&&(q.id==='street-race'?this.pickupDoorNear:distance(this.player,q.start)<1.75)&&sight(this.player,{...this.player,...q.start},this.collisionVolumes)):undefined;}
 /** A boat's helm steps straight across onto the quay, from anywhere within 18 m of it (a race finishes out on the water); boarding works the same way back. */
 private get boatLanding(){if(!this.car||driveBase(this.vehicleSettings.model)!=='motorboat')return;const water=cityWater(this.city);if(!water||this.car.z-water.minZ>18)return;const p={x:Math.max(water.minX+2,Math.min(water.maxX-2,this.car.x)),z:water.minZ-.9,yaw:Math.PI};return blocked(p,this.player.radius,this.collisionRects)?undefined:p;}
 private get boatBoardable(){const water=cityWater(this.city),land=this.boatLanding;return !!water&&!!land&&!this.vehicleBusy&&this.player.z<water.minZ&&Math.hypot(this.player.x-this.car!.x,this.player.z-this.car!.z)<19;}
 private get pickupDoorNear(){if(!this.car||!this.hasKey)return false;if(driveBase(this.vehicleSettings.model)==='motorboat')return this.boatBoardable;const rects=this.collisionRects;return driveBase(this.vehicleSettings.model)==='motorcycle'?!!motorcycleEntry(this.car,this.player,this.player.radius,rects,this.enemies.filter(e=>e.combat.health>0),this.world.bounds):canReachDoor(this.player,this.car,this.player.radius,rects,vehicleVolumes(this.car));}
 private get canBoardPickup(){return !!this.car&&this.pickupDoorNear&&this.cargoReady&&(driveBase(this.vehicleSettings.model)==='motorcycle'||driveBase(this.vehicleSettings.model)==='motorboat'||entryClear(this.car,this.player.radius,this.collisionRects,this.enemies.filter(e=>e.combat.health>0)))&&(!this.companion||this.companion.riding?.phase==='seated'&&this.companion.combat.health>0||canBoardPassenger(this.companion,this.car,this.collisionRects,[this.player,...this.enemies.filter(e=>e.combat.health>0)],this.world.bounds));}
 get canInteract(){if(this.hubMissionReady)return true;if(this.status!=='playing')return false;if(this.airBusy)return this.air?.phase==='seated';if(this.air&&this.extractionReady&&this.nearAir)return !this.companion||this.companion.rescued&&this.companion.combat.health>0&&distance(this.companion,this.air)<5;if(this.currentStep?.step.type==='download'&&this.nearStep)return true;
  if(this.status!=='playing'||this.airBusy||this.boarding||this.action||this.throwing||this.traversal)return false;
  if(this.repairShopNear||this.gunShopNear||this.vendorNear||this.depotOfficeNear||this.parkRunReady||this.viceSpot||this.penthouseSpot||this.relax)return true;if(this.vehicleBusy)return !!this.raceReady||!!this.cityRaceReady||!!this.paramedicReady||!!this.deliveryReady||!!this.taxiReady||this.car!.phase==='driving'&&Math.abs(this.car!.speed)<.2&&(driveBase(this.vehicleSettings.model)==='motorboat'?!!this.boatLanding:driveBase(this.vehicleSettings.model)==='motorcycle'?!!motorcycleEntry(this.car!,this.player,this.player.radius,this.collisionRects,this.enemies.filter(e=>e.combat.health>0),this.world.bounds):entryClear(this.car!,this.player.radius,this.collisionRects,this.enemies.filter(e=>e.combat.health>0)))&&(!this.companion?.riding||this.companion.riding.phase==='approaching'||this.companion.riding.phase==='seated'&&passengerEntryClear(this.car!,this.companion.radius,this.collisionRects,[...this.enemies.filter(e=>e.combat.health>0)],this.world.bounds));
  if(!this.player.grounded||this.player.y>.1)return false;
  if(this.nearHubCar||this.nearDeliveryDrop||this.nearBountyReturn||this.nearSideQuest)return true;
  if(this.nearCargo)return true;
  if(this.pickupDoorNear)return this.canBoardPickup;
  if(this.mission.story==='clear')return false;if(this.companion)return !this.companion.riding&&this.nearCompanion;
  return !this.hasKey&&distance(this.player,this.world.key)<1.65||!this.car&&this.hasKey&&distance(this.player,this.world.gate)<2.25&&!this.opening;
 }
 private get nearCargo(){return this.player.grounded&&this.player.y<.1&&!!this.world.cargo&&!this.hasCargo&&distance(this.player,this.world.cargo.position)<1.65&&sight(this.player,{...this.player,...this.world.cargo.position,y:.8,height:.4},this.collisionVolumes.filter(v=>v.id!=='mission-cargo-stand'));}
 /** Approach the accessible side of the stand instead of crossing it to a fixed front anchor. */
 private cargoAnchor():SpawnPoint|undefined{
  const cargo=this.world.cargo,stand=this.world.blocks.find(b=>b.id==='mission-cargo-stand');if(!cargo||!stand)return;
  const p=cargo.position,r=this.player.radius+.12,dx=this.player.x-p.x,dz=this.player.z-p.z,d=Math.hypot(dx,dz),nx=d>.01?dx/d:0,nz=d>.01?dz/d:1,w=stand.w/2+r,h=stand.d/2+r;
  const radial=1/Math.max(Math.abs(nx)/w,Math.abs(nz)/h),rects=[...this.traversalVolumes,...this.enemies.filter(e=>e.combat.health>0).map(enemyVolume),...(this.companion&&this.companion.combat.health>0&&!this.companion.riding?[enemyVolume(this.companion)]:[])];
  const candidates=[{x:p.x+nx*radial,z:p.z+nz*radial},{x:p.x-w,z:p.z},{x:p.x+w,z:p.z},{x:p.x,z:p.z-h},{x:p.x,z:p.z+h}];
  if(d<=1.15)candidates.push({x:this.player.x,z:this.player.z});
  const b=this.world.bounds,point=candidates.filter(q=>q.x>b.minX+this.player.radius+.2&&q.x<b.maxX-this.player.radius-.2&&q.z>b.minZ+this.player.radius+.2&&q.z<b.maxZ-this.player.radius-.2&&!blocked(q,this.player.radius,rects)&&clearPath(this.player,q,rects,this.player.radius)).sort((a,b)=>distance(this.player,a)-distance(this.player,b))[0];
  return point?{...point,yaw:Math.atan2(p.x-point.x,p.z-point.z)}:undefined;
 }
 private rescueAnchor():SpawnPoint|undefined {
  const c=this.companion!;const gap=distance(this.player,c),r=Math.max(1,this.player.radius+c.radius+.14),dx=gap>.01?(this.player.x-c.x)/gap:1,dz=gap>.01?(this.player.z-c.z)/gap:0,rects=[...this.collisionRects,enemyVolume(c)];
  const candidates=[{x:c.x+dx*r,z:c.z+dz*r},{x:c.x-r,z:c.z},{x:c.x+r,z:c.z},{x:c.x,z:c.z-r},{x:c.x,z:c.z+r}];
  const p=candidates.filter(p=>!blocked(p,this.player.radius,rects)&&clearPath(this.player,p,rects,this.player.radius)).sort((a,b)=>distance(a,this.player)-distance(b,this.player))[0];return p?{...p,yaw:Math.atan2(c.x-p.x,c.z-p.z)}:undefined;
 }
 get interactLabel(){if(this.paintJobReady)return 'Paint job';if(this.repairShopNear)return 'Repair vehicle';if(this.depotOfficeNear)return this.taxiOwned?'Collect takings':'Buy Ara Cabs';if(this.relax)return this.relax.kind==='swim'?'Climb out':'Get up';if(this.penthouseSpot)return this.penthouseSpot==='up'?'Take the lift up':this.penthouseSpot==='down'?'Take the lift down':this.penthouseSpot==='swim'?'Swim':'Lie on a lounger';if(this.vendorNear)return 'Buy street food';if(this.viceSpot)return this.viceSpot==='dice'?'Roll the dice':this.viceSpot==='wheel'?'Spin the wheel':'Tip the dancers';if(this.parkRunReady)return 'Start park run';if(this.gunShopNear)return 'Visit gun shop';if(this.hubMissionReady)return 'Start next mission';if(this.deliveryReady)return 'Start delivery round';if(this.taxiReady)return 'Start taxi shift';if(this.paramedicReady)return 'Start paramedic shift';if(this.cityRaceReady)return `Start ${this.cityRaceReady.name}`;if(this.raceReady)return 'Start street race';if(this.airBusy)return `Alight ${this.craftName}`;if(this.air&&this.nearAir)return `Board ${this.craftName}`;if(this.currentStep?.step.type==='download'&&this.nearStep)return 'Hold to download';if(this.nearHubCar)return `Take ${DRIVE_NAMES[this.nearHubCar.model]}`;if(this.nearDeliveryDrop)return this.nearDeliveryDrop.index===0?'Hand off parcel':'Deliver parcel';if(this.nearBountyReturn)return 'Confirm bounty';if(this.nearSideQuest)return this.nearSideQuest.id==='delivery'?'Start delivery':this.nearSideQuest.id==='bounty'?'Start bounty':'Start street race';if(this.nearCargo&&!this.vehicleBusy)return `Take ${this.world.cargo!.kind}`;return this.car&&this.hasKey&&(this.vehicleBusy||this.pickupDoorNear)?this.vehicleBusy?`Exit ${DRIVE_NAMES[this.vehicleSettings.model??'pickup']}`:`Board ${DRIVE_NAMES[this.vehicleSettings.model??'pickup']}`:this.companion?this.companion.rescued?this.companion.waiting?'Follow me':'Wait here':'Free':this.hasKey?'Unlock':'Take key';}
 get prompt(){if(this.paintJobReady)return `Paint job · $${PAINT_PRICE} · new colour, full repair, lose the police · E / Interact`;if(this.repairShopNear)return this.hubHeat&&this.vehicleSettings.livery?'Repair vehicle · $100 · a service vehicle can\'t be resprayed · E / Interact':'Repair vehicle · $100 · E / Interact';if(this.depotOfficeNear){const o=this.depotOffer;return o.kind==='buy'?`Ara Cabs · buy the business · $${o.amount.toLocaleString('en-US')} · your fares pay ${OWNER_BONUS*100}% more · E / Interact`:`Ara Cabs · collect the takings · $${o.amount} · E / Interact`;}if(this.vendorNear)return `Street food · $${SNACK_PRICE} · health +${SNACK_HEALTH} · E / Interact`;if(this.penthouseLift)return this.penthouseLift.to==='roof'?'Going up to the penthouse…':'Going down to the street…';if(this.relax)return this.relax.kind==='swim'?'Swimming laps · health returning · E to climb out':'Lying in the sun · health returning · E to get up';if(this.penthouseSpot){const s=this.penthouseSpot;return s==='up'?(this.hubHeat?'Ara Heights · lose the police before going up':'Ara Heights · lift to the penthouse · E / Interact'):s==='down'?'Lift down to the street · E / Interact':s==='swim'?'Swim a few laps · restores health · E / Interact':'Lie in the sun · restores health · E / Interact';}if(this.viceSpot)return this.viceSpot==='dice'?`Dice · bet $${DICE_BET} · 7 or 11 pays ×3, doubles ×2 · E / Interact`:this.viceSpot==='wheel'?`Prize wheel · bet $${WHEEL_BET} · up to ×5 · E / Interact`:`Tip the dancers · $${TIP} · E / Interact`;if(this.parkRun&&!this.vehicleBusy){const r=this.parkRun;return `Park run · run into green ring ${r.next+1} of ${r.points.length} · ${Math.max(0,Math.ceil(r.limit-r.elapsed))}s · hold Shift to sprint`;}if(this.parkRunReady){const best=this.runBests[this.parkRunReady.id];return `Park run · on foot · $${RUN_PRIZE}+${best!==undefined?` · best ${best.toFixed(1)}s`:''} · E / Interact`;}if(this.gunShopNear)return 'Gun pawn shop · E / Interact';if(this.jobOffer)return `Start the ${JOB_NAMES[this.jobOffer]}? E to start · Esc for not now`;if(this.deliveryReady)return `Food delivery · ${SHIFT_ORDERS} orders · E / Interact`;if(this.taxiReady)return `Taxi shift · ${SHIFT_FARES} fares · E / Interact`;if(this.taxi&&this.taxi.fare.boarding>0&&!this.taxi.fare.picked)return 'Passenger getting in…';if(this.round&&this.round.order.handoff>0)return this.round.order.collected?'Handing over the order…':'Collecting the order…';if(this.paramedicReady)return `Paramedic shift · ${SHIFT_PATIENTS} patients · E / Interact`;if(this.shift&&!this.shift.patient.picked&&this.shift.patient.loading>0)return 'Loading the patient…';if(this.cityRaceReady){const race=this.cityRaceReady,best=this.raceBests[race.id];return `${race.name} · ${race.laps} laps · $${race.prizes[0]} to win${best!==undefined?` · best ${best.toFixed(1)}s`:''} · E / Interact`;}if(this.raceRun?.countdown)return `${Math.ceil(this.raceRun.countdown)}…`;if(this.raceReady)return 'Street race · stop and press E / Interact';if(this.hub&&this.car?.phase==='driving'&&pickupAtExtraction(this.car,this.world.exit)&&!this.hubDeclined)return this.hubHeat?'Lose police heat before starting the mission':this.hubOffer?'Start the mission? E to start · Esc for not now':'Mission marker · E / Interact';if(this.airBusy)return this.air?.phase==='approach'?(this.air.kind==='boat'?'Moving to the boat…':'Moving to aircraft doors…'):this.air?.phase==='boarding'?`Boarding ${this.craftName}…`:this.air?.phase==='seated'?'Departing shortly · E to alight':this.air?.phase==='alighting'?`Leaving the ${this.craftName}…`:'Extracting…';if(this.air&&this.nearAir)return this.extractionReady?`Board ${this.craftName}`:'Complete the objectives before extraction';if(this.currentStep?.step.type==='download'&&this.nearStep)return `Hold E / Interact · ${Math.floor(this.stepProgress)}/${stepDuration(this.currentStep.step)}s`; if(this.nearHubCar)return `Take parked ${DRIVE_NAMES[this.nearHubCar.model]} · E / Interact`;if(this.nearDeliveryDrop)return `${this.nearDeliveryDrop.index===0?'Courier handoff':'Final delivery'} · E / Interact`;if(this.nearBountyReturn)return 'Confirm bounty · E / Interact';if(this.nearSideQuest)return this.nearSideQuest.id==='delivery'?'Start timed delivery · E / Interact':this.nearSideQuest.id==='bounty'?'Start bounty contract · E / Interact':'Start street race · E / Interact';if(this.action?.kind==='cargo')return this.action.approach?'Moving into reach…':`Securing ${this.world.cargo!.kind}…`;if(this.nearCargo&&!this.vehicleBusy)return `Take ${this.world.cargo!.kind}`;if(this.boarding)return 'Moving to the driver’s door…';if(this.car&&this.status==='playing'){if(this.car.phase==='boarding')return `Boarding ${DRIVE_NAMES[this.vehicleSettings.model??'pickup']}…`;if(this.car.phase==='alighting')return 'Alighting…';if(this.car.phase==='driving')return this.companion&&!this.readyToDrive?'Waiting for companion to board…':Math.abs(this.car.speed)>=.2?'Brake to exit':this.canInteract?(driveBase(this.vehicleSettings.model)==='motorboat'?'Step onto the quay · E':`Exit ${DRIVE_NAMES[this.vehicleSettings.model??'pickup']}`):driveBase(this.vehicleSettings.model)==='motorboat'?'Steer next to the quay to get off':'Boarding side blocked · move to a clear spot';if(!this.cargoReady&&this.hasKey)return `Secure the ${this.world.cargo!.kind} before boarding`;if(this.hasKey&&(!this.companion||this.pickupDoorNear))return this.canBoardPickup?this.hub?'Board your vehicle · E / Interact':`Board the ${DRIVE_NAMES[this.vehicleSettings.model??'pickup']} · E / Interact`:this.companion?'Bring your following companion to the pickup · keep the passenger door clear':this.hub?'Find the blue vehicle marker or a parked car':`Find the blue ${DRIVE_NAMES[this.vehicleSettings.model??'pickup']} marker`;}if(this.mission.story==='clear')return '';if(this.throwing||this.status!=='playing')return '';if(this.action?.approach)return 'Moving into reach…';if(this.action)return this.action.kind==='rescue'?'Freeing companion…':this.action.kind==='key'?'Picking up key…':'Opening gate…';if(this.player.y>.1||!this.player.grounded||this.traversal)return '';if(this.companion)return this.canInteract?this.companion.rescued?this.companion.waiting?'Ask companion to follow':'Ask companion to wait':'Free companion':'';if(!this.hasKey&&distance(this.player,this.world.key)<1.65)return 'Pick up key';if(distance(this.player,this.world.gate)<2.25&&!this.opening)return this.hasKey?'Unlock gate':'Gate locked · find the key';return '';}
 shotTargets(owner='player'):ShotTarget[]{return [...(owner==='player'?[]:[{id:'player',body:this.player,alive:this.playerCombat.health>0}]),...this.enemies.filter(e=>e.id!==owner&&!(this.convoyDriverProtected&&e.id===this.pursuit?.driver)).map(e=>({id:e.id,body:e,alive:e.combat.health>0})),...(this.companion?[{id:'companion',body:this.companion,alive:this.companion.combat.health>0}]:[])];}
 /** Advance the same simulation at any display refresh rate. Interact is an edge, not held input. */
 update(dt:number,input:Input){if(this.status!=='playing')return;this.accumulator+=Math.min(.1,Math.max(0,dt));this.interactionQueued ||= input.interact;this.jumpQueued ||= !!input.jump;this.meleeQueued ||= !!input.melee;this.fireQueued ||= !!input.fire;this.reloadQueued ||= !!input.reload;if(input.throwGrenade){this.grenadeQueued=true;this.grenadeAim=input.aim?{...input.aim}:undefined;}let melee=this.meleeQueued,interact=this.interactionQueued,jump=this.jumpQueued,fire=this.fireQueued,refill=this.reloadQueued,toss=this.grenadeQueued;while(this.accumulator+1e-9>=1/60&&this.status==='playing'){this.markStepStart();this.step(1/60,{...input,melee,interact,jump,fire,reload:refill,throwGrenade:toss,aim:toss?this.grenadeAim:input.aim});melee=false;this.meleeQueued=false;interact=false;jump=false;fire=!!input.fire;refill=false;toss=false;this.grenadeQueued=false;this.grenadeAim=undefined;this.interactionQueued=false;this.jumpQueued=false;this.fireQueued=false;this.reloadQueued=false;this.accumulator=Math.max(0,this.accumulator-1/60);}}
 /** Where each moving body and vehicle stood when the latest fixed step began. */
 private stepStart=new Map<{x:number;z:number;y?:number;yaw:number},{x:number;z:number;y:number;yaw:number}>();
 private markStepStart(){
  const movers:{x:number;z:number;y?:number;yaw:number}[]=[this.player,...(this.car?[this.car]:[]),...this.traffic,...this.enemies,...(this.companion?[this.companion]:[])];
  if(this.stepStart.size>movers.length*2)this.stepStart.clear();
  for(const m of movers){const s=this.stepStart.get(m);if(s){s.x=m.x;s.z=m.z;s.y=m.y??0;s.yaw=m.yaw;}else this.stepStart.set(m,{x:m.x,z:m.z,y:m.y??0,yaw:m.yaw});}
 }
 /**
  * The simulation advances in fixed 1/60 s steps, but screens can draw faster (120 Hz and up). For drawing, this puts
  * every moving body and vehicle part-way between its last two steps, by how far the clock has run into the next one,
  * so motion stays smooth at any refresh rate. Returns the call that puts the simulated poses back after drawing.
  */
 presentBetweenSteps(){
  const alpha=Math.min(1,Math.max(0,this.accumulator*60)),saved:[{x:number;z:number;y?:number;yaw:number},number,number,number|undefined,number][]=[];
  for(const [m,s]of this.stepStart){
   // A jump of more than a few metres is a teleport (respawn, boarding snap), not motion: draw it where it is.
   if(Math.abs(m.x-s.x)+Math.abs(m.z-s.z)>3)continue;
   saved.push([m,m.x,m.z,m.y,m.yaw]);const turn=Math.atan2(Math.sin(m.yaw-s.yaw),Math.cos(m.yaw-s.yaw));
   m.x=s.x+(m.x-s.x)*alpha;m.z=s.z+(m.z-s.z)*alpha;m.yaw=s.yaw+turn*alpha;if(m.y!==undefined)m.y=s.y+(m.y-s.y)*alpha;
  }
  return ()=>{for(const [m,x,z,y,yaw]of saved){m.x=x;m.z=z;m.yaw=yaw;if(y!==undefined)m.y=y;}};
 }
 /** Drop buffered combat input when focus leaves the game, including sub-frame taps. */
 releaseCombat(){this.meleeQueued=false;this.grenadeAim=undefined;this.grenadeQueued=false;this.fireQueued=false;this.reloadQueued=false;this.interactionQueued=false;this.jumpQueued=false;this.playerCombat.aiming=false;}
 private hurtPlayer(amount:number,direction:HitDirection,kind:'bullet'|'blast'|'melee'='bullet'){this.damageTaken+=Math.min(this.playerCombat.health,amount);damage(this.playerCombat,amount,direction,kind);}
 private shoot(owner:string,body:Body,aim:Point3,volumes:ReturnType<typeof solidVolumes>){
  const targets=this.shotTargets(owner),shooter=owner==='player'?undefined:this.enemies.find(e=>e.id===owner),gun=owner==='player'?this.playerCombat.weapon:shooter?.combat.weapon??'pistol',profile=weaponProfile(gun),enemyDamage=shooter?.kind==='sniper'?50:profile.enemyDamage;
  const shot={...traceShot(body,aim,volumes,targets,shooter?.kind==='sniper'?42:profile.range),weapon:isGun(gun)?gun:undefined,id:++this.shotSequence,owner};this.shots.push(shot);if(this.shots.length>32)this.shots.shift();if(shooter?.kind==='heavy'&&shot.blocked&&Math.hypot(aim.x-this.player.x,aim.z-this.player.z)<4)this.playerCombat.suppression=Math.min(1,(this.playerCombat.suppression??0)+.24);
  if(owner==='player'){
   this.raiseHeat();this.alarmRaised=true;this.protection=0;for(const e of this.enemies)if(distance(e,body)<18)investigate(e,body);
   const enemy=this.enemies.find(e=>e.id===shot.hit);if(enemy){damage(enemy.combat,profile.damage,hitDirection(enemy,body));if(enemy.combat.health===0){enemy.combat.deathFloor=supportAt(enemy,enemy.y,this.traversalVolumes,enemy.radius);enemy.speed=0;enemy.path=[];this.reward(`defeat-${enemy.id}${this.waveSerial?'-wave-'+this.waveSerial:''}`,'Enemy defeated','combat',100);this.emit('enemy-defeated','Enemy down. Keep moving toward extraction.');}else{enemy.lastKnown={x:body.x,z:body.z};if(enemy.mode!=='chase')enemy.mode='investigate';enemy.repath=0;}}
   if(this.mission.plan==='quiet')this.fail('alarm','The gunshot raised the alarm. Stay silent in Leave no trace.');
  }else if(shot.hit==='player'&&this.protection===0){this.hurtPlayer(enemyDamage*(this.mission.difficulty==='easy'?.65:this.mission.difficulty==='hard'?1.35:1),hitDirection(this.player,body));if(this.playerCombat.health===0){this.playerCombat.deathFloor=supportAt(this.player,this.player.y,this.traversalVolumes,this.player.radius);this.fail('defeated','You were defeated. Use cover and watch for enemy aim.');}}
  else if(shot.hit==='companion'&&this.companion?.rescued&&this.protection===0){damage(this.companion.combat,enemyDamage,hitDirection(this.companion,body));if(this.companion.combat.health===0)this.fail('companion-defeated','Your companion was defeated. Keep them out of enemy fire.');}
 }
 private grenadeStep(dt:number,volumes:ReturnType<typeof solidVolumes>){
  for(let i=this.projectiles.length-1;i>=0;i--){const g=this.projectiles[i];advanceGrenade(g,dt,volumes);if(g.age<GRENADE.fuse-1e-7)continue;
   this.projectiles.splice(i,1);this.explosions.push({id:g.id,position:{...g.position},time:this.time});if(this.explosions.length>8)this.explosions.shift();
   this.emit('explosion','Grenade detonated.');this.raiseHeat(2);
   for(const e of this.enemies){if(e.combat.health<=0)continue;const amount=blastDamage(g.position,e,volumes);if(amount){damage(e.combat,amount,hitDirection(e,g.position),'blast');if(e.combat.health===0){e.speed=0;e.path=[];e.combat.deathFloor=supportAt(e,e.y,volumes,e.radius);this.reward(`defeat-${e.id}${this.waveSerial?'-wave-'+this.waveSerial:''}`,'Enemy defeated','combat',100);}}if(e.combat.health>0&&distance(e,g.position)<24)investigate(e,g.position);}
   // Explosions can hurt the thrower and the companion: cover matters for everyone.
   const self=blastDamage(g.position,this.player,volumes);if(self){this.hurtPlayer(self,hitDirection(this.player,g.position),'blast');if(this.playerCombat.health===0){this.playerCombat.deathFloor=supportAt(this.player,this.player.y,this.traversalVolumes,this.player.radius);this.fail('defeated','Caught in the blast. Throw farther away or use cover.');}}
   if(this.companion&&this.companion.combat.health>0){const c=this.companion,amount=blastDamage(g.position,c,volumes);if(amount){damage(c.combat,amount,hitDirection(c,g.position));if(c.combat.health===0)this.fail('companion-defeated','Your companion was caught in the blast. Keep grenades away from them.');}}
   if(this.mission.plan==='quiet')this.fail('alarm','The explosion raised the alarm. Stay silent in Leave no trace.');
  }
 }
 private combatStep(dt:number,input:Input,volumes:ReturnType<typeof solidVolumes>){
  const c=this.playerCombat,ready=!this.downloading&&!this.playerCombat.melee&&!this.airBusy&&!this.boarding&&(!this.vehicleBusy||this.car?.phase==='driving')&&!this.action&&!this.throwing&&!this.traversal&&this.player.grounded&&this.player.landing===0;
  if(input.reload&&ready)reload(c);
  if(input.fire&&ready&&c.aim&&c.aiming){if(spendRound(c))this.shoot('player',this.player,c.aim,volumes);else if(c.magazine===0)reload(c);}
  if(this.status!=='playing')return;
  for(const e of this.enemies){
   const gun=e.combat;gun.aiming=false;
   const target=e.target==='companion'&&this.companion?.rescued?this.companion:this.player,targetId=target===this.companion?'companion':'player';
   const relativeAim=Math.atan2(Math.sin(Math.atan2(target.x-e.x,target.z-e.z)-e.yaw),Math.cos(Math.atan2(target.x-e.x,target.z-e.z)-e.yaw)),reachable=!e.vehicle||Math.abs(relativeAim)<=110*Math.PI/180;
   const role=roleProfile(e.kind),range=e.kind?role.range:e.response==='pistol'?14:weaponProfile(gun.weapon).range,clear=traceShot(e,chest(target),e.vehicle?volumes.filter(v=>v.id!=='pursuit'):volumes,this.shotTargets(e.id),range).hit===targetId,suppress=e.kind==='heavy'&&e.unseen<2.4;
   if(!reachable||gun.health<=0||!isGun(e.response)||this.protection>0||e.mode!=='chase'||distance(e,target)>range||!clear&&!suppress){gun.windup=0;gun.burst=0;continue;}
   if(gun.magazine===0){reload(gun);gun.burst=0;continue;}if(gun.reload>0)continue;
   gun.aiming=true;const aim=clear?chest(target):{x:e.lastKnown.x,y:chest(target).y,z:e.lastKnown.z};
   if(gun.cooldown>0){gun.aim=aim;gun.pitch=aimPitch(e,aim);continue;}
   const temperament=e.aggression==='cautious'?{windup:1.2,interval:1.3}:e.aggression==='relentless'?{windup:.65,interval:.8}:{windup:.9,interval:1},profile=e.kind?{windup:role.windup*temperament.windup,interval:role.interval*temperament.interval}:temperament;
   if(gun.weapon==='rifle'&&(gun.burst??0)>0){gun.aim=aim;gun.pitch=aimPitch(e,aim);if(spendRound(gun)){gun.burst!--;this.shoot(e.id,e,aim,e.vehicle?volumes.filter(v=>v.id!=='pursuit'):volumes);if(gun.burst===0)gun.cooldown=profile.interval;}}
   else{
    if(gun.windup===0){gun.windup=profile.windup;gun.aim=aim;}else gun.windup=Math.max(0,gun.windup-dt);
    if(gun.aim){gun.pitch=aimPitch(e,gun.aim);if(gun.windup===0&&spendRound(gun,gun.weapon==='rifle'?weaponProfile(gun.weapon).interval:profile.interval)){gun.burst=gun.weapon==='rifle'?Math.max(0,(e.kind?role.burst:3)-1):0;this.shoot(e.id,e,gun.aim,e.vehicle?volumes.filter(v=>v.id!=='pursuit'):volumes);if(gun.burst===0)gun.cooldown=profile.interval;}}
   }
   if(this.status!=='playing')return;
  }
 }
 get currentStep(){const s=this.stagedSteps[this.stepIndex];if(s?.step.type==='eliminate'){const target=this.enemies.find(e=>e.id===s.step.target);if(target)return {...s,position:{x:target.x,z:target.z}};}if((s?.step.type==='chase'||s?.step.type==='convoy')&&this.pursuit)return {...s,position:{x:this.pursuit.car.x,z:this.pursuit.car.z}};return s;}
 get nearStep(){const s=this.currentStep;return !!s&&this.player.y<.15&&this.player.grounded&&distance(this.player,s.position)<s.radius&&!this.action&&!this.traversal&&!this.vehicleBusy&&(s.step.type!=='defend'||this.seesHoldCentre);}
 /** A hold counts only in the open area around its marker: a wall between the player and the marker means another block. */
 get seesHoldCentre(){const s=this.currentStep;return !!s&&sight({...this.player,x:s.position.x,z:s.position.z,y:0,crouch:0},{...this.player,crouch:0},this.collisionVolumes);}
 get chainProgress(){const s=this.currentStep;if(!s)return 'Reach extraction';return stepLabel(s.step)+(s.step.type==='download'||s.step.type==='defend'?` · ${Math.floor(this.stepProgress)}/${stepDuration(s.step)}s${s.step.type==='defend'?` · assaults ${Math.max(0,this.wave-1)}/${s.step.waves??2}`:''}`:s.step.type==='survive'?` · wave ${this.wave}/${s.step.waves??1}`:'');}
 private defendAssault(number:number){
  const starts=stageEnemies(this.world,this.enemies),player={x:this.player.x,z:this.player.z};let arrivals=0;
  if(this.pursuit&&!this.mission.pursuit&&!this.assaultActive){const driver=this.enemies.find(e=>e.id===this.pursuit!.driver)!,down=driver.combat.health<=0,fit=this.pursuit.car.fit;this.assaultActive=true;this.configurePursuit(fit);if(down){Object.assign(driver.combat,makeCombatant({weapon:isGun(driver.response)?driver.response:'none',health:driver.health??100,ammunition:'unlimited'}));arrivals++;}}
  this.enemies.forEach((enemy,i)=>{if(enemy.combat.health<=0&&distance(starts[i],player)>5){const at=this.pursuit?.driver===enemy.id?this.pursuit.car:starts[i];Object.assign(enemy,at,{mode:'chase',awareness:1,lastKnown:player,path:[],repath:0,unseen:0,foundBodies:[]});Object.assign(enemy.combat,makeCombatant({weapon:isGun(enemy.response)?enemy.response:'none',health:enemy.health??100,ammunition:'unlimited'}));arrivals++;}else if(enemy.combat.health>0){enemy.mode='chase';enemy.awareness=1;enemy.lastKnown=player;enemy.repath=0;}});
  this.assaultActive=true;this.waveSerial++;this.emit('defend-assault',`Backup assault ${number}: ${this.pursuit?'an armed pickup and ':''}${arrivals?`${arrivals} fresh ${arrivals===1?'enemy':'enemies'}`:'the active squad'} are closing on your position.`);
 }
 private chainStep(dt:number){const staged=this.currentStep;if(!staged)return;const {step,position}=staged;let done=false;
  if(step.type==='reach')done=this.nearStep;
  if(step.type==='download'){if(this.downloading&&!this.playerCombat.melee){this.playerCombat.aiming=false;this.stepProgress+=dt;}done=this.stepProgress>=(stepDuration(step));}
  if(step.type==='defend'){if(this.nearStep)this.stepProgress+=dt;
   // Attackers keep probing: every few seconds they update on the defender and push in from their own side.
   this.holdProbe-=dt;if(this.wave>1&&this.holdProbe<=0){this.holdProbe=3;for(const [i,e]of this.enemies.entries())if(e.combat.health>0&&e.kind!=='sniper'&&e.id!==this.pursuit?.driver){const a=i*2.4+this.time*.3,r=distance(e,this.player)>12?0:2.5;e.mode='chase';e.awareness=1;e.lastKnown={x:this.player.x+Math.sin(a)*r,z:this.player.z+Math.cos(a)*r};e.repath=0;}}const assaults=step.waves??2,duration=stepDuration(step);if(this.wave<=assaults&&this.stepProgress>=duration*this.wave/(assaults+1)){this.defendAssault(this.wave);this.wave++;}done=this.stepProgress>=duration;}
  if(step.type==='eliminate')done=this.enemies.find(e=>e.id===step.target)?.combat.health===0;
  if(step.type==='escort')done=this.nearStep&&!!this.companion?.rescued&&distance(this.companion,position)<3;
  if(step.type==='chase')done=!!this.car&&this.car.phase==='driving'&&!!this.pursuit&&distance(this.car,this.pursuit.car)<5.5;
  if(step.type==='convoy'){const target=this.pursuit?.car;if(this.pursuit&&this.enemies.find(e=>e.id===this.pursuit!.driver)?.combat.health===0)this.fail('vehicle-destroyed','The convoy driver was killed. Protect the escort vehicle.');done=!!target&&!!this.car&&this.car.phase==='driving'&&distance(target,this.stagedSteps[this.stepIndex].position)<6.5&&distance(this.car,target)<14;}
  if(step.type==='survive'&&this.remainingEnemies===0){if(this.wave>=(step.waves??1))done=true;else{this.waveDelay+=dt;if(this.waveDelay>=2){const starts=stageEnemies(this.world,this.enemies).map((p,i)=>this.pursuitActive&&this.pursuit?.driver===this.enemies[i].id?{...p,x:this.pursuit.car.x,z:this.pursuit.car.z,yaw:this.pursuit.car.yaw}:p);if(starts.some(p=>distance(p,this.player)<5)){this.emit('wave-wait','Move away from the reinforcement entry points.');this.waveDelay=0;}else{this.wave++;this.waveSerial++;this.waveDelay=0;this.moraleReported=false;this.enemies.forEach((e,i)=>{Object.assign(e,starts[i],{mode:'investigate',awareness:.6,lastKnown:{x:this.player.x,z:this.player.z},path:[],repath:0,unseen:0,foundBodies:[]});Object.assign(e.combat,makeCombatant({weapon:isGun(e.response)?e.response:'none',health:e.health??100,ammunition:'unlimited'}));});this.emit('reinforcements',`Reinforcements inbound · wave ${this.wave}/${step.waves??1}`);}}}}
  if(done){this.objective('step-'+this.stepIndex,stepLabel(step),500);this.emit('objective-complete',stepLabel(step)+' complete.');this.stepIndex++;this.stepProgress=0;this.wave=this.currentStep?.step.type==='survive'&&this.remainingEnemies===0?0:1;this.waveDelay=0;if(this.vehicleObjective&&this.pursuit)this.configurePursuit(this.pursuit.car.fit);if(this.progression.weapon==='objective')this.unlockPistol();if(this.currentStep)this.emit('objective',this.chainProgress);else this.emit('objective','All steps complete. Reach extraction.');}
 }
 private noise(point:Point,radius:number){for(const enemy of this.enemies)if(enemy.combat.health>0&&Math.hypot(enemy.x-point.x,enemy.z-point.z)<radius)investigate(enemy,point);}
 private meleeStep(dt:number,input:Input){const c=this.playerCombat;
  if(input.melee&&!this.airBusy&&!c.melee&&c.cooldown===0&&this.player.grounded&&this.player.y<.2&&!this.vehicleBusy&&!this.action&&!this.boarding&&!this.traversal&&!this.throwing){const target=this.enemies.filter(e=>e.combat.health>0&&distance(e,this.player)<1.8&&Math.abs(e.y-this.player.y)<.6&&sight(this.player,e,this.combatVolumes)).sort((a,b)=>distance(a,this.player)-distance(b,this.player))[0];if(target){const angle=Math.atan2(this.player.x-target.x,this.player.z-target.z)-target.yaw,silent=(this.player.crouch??0)>.5&&Math.cos(angle)<-.5&&target.mode!=='chase';c.melee={time:0,target:target.id,silent,hit:false};this.player.yaw=Math.atan2(target.x-this.player.x,target.z-this.player.z);c.aiming=false;c.reload=0;c.cooldown=.95;this.protection=0;}else if(this.hub&&(this.city.pedestrianFights||this.city.pedestrianHostility==='mixed'||this.city.pedestrianHostility==='hostile')){for(let i=0;i<this.city.pedestrians;i++){const p=this.pedestrianPosition(i);if(this.pedestrianFought.has(i)||distance(p,this.player)>1.8||blocked(p,.55,this.collisionRects))continue;c.melee={time:0,target:`ped-${i}`,silent:false,hit:false};this.player.yaw=Math.atan2(p.x-this.player.x,p.z-this.player.z);c.cooldown=.95;break;}}}
  if(!c.melee)return;const m=c.melee;m.time+=dt;
  if(!m.hit&&m.time>=.32){m.hit=true;const e=this.enemies.find(e=>e.id===m.target);if(e&&e.combat.health>0&&distance(e,this.player)<1.85&&Math.abs(e.y-this.player.y)<.6&&sight(this.player,e,this.combatVolumes)){damage(e.combat,m.silent?e.combat.health:45,hitDirection(e,this.player),'melee');if(e.combat.health===0){e.speed=0;e.path=[];e.combat.deathFloor=supportAt(e,e.y,this.traversalVolumes,e.radius);this.reward(`defeat-${e.id}${this.waveSerial?'-wave-'+this.waveSerial:''}`,m.silent?'Silent takedown':'Enemy defeated','combat',m.silent?150:100);}else{e.mode='chase';e.awareness=1;e.lastKnown={x:this.player.x,z:this.player.z};}this.emit(m.silent?'takedown':'melee-hit',m.silent?'Silent takedown. Keep the body out of patrol sight.':'Melee strike.');if(!m.silent)this.noise(this.player,8);}else if(m.target?.startsWith('ped-')){const i=Number(m.target.slice(4)),position=this.pedestrianPosition(i),ped=this.pedestrians[i];if(ped&&!this.pedestrianFought.has(i)&&distance(position,this.player)<2){Object.assign(ped,position);damage(ped.combat,35,hitDirection(ped,this.player),'melee');if(this.city.pedestrianHostility!=='peaceful')ped.aggro=true;this.raiseHeat(1);if(ped.combat.health===0){ped.aggro=true;this.pedestrianFought.add(i);this.pedestrianFoughtAt.set(i,this.time);if(this.city.pedestrianFights)this.streetCash+=25;this.emit('pedestrian-fight',this.city.pedestrianFights?'Street fight won · $25 earned.':'Attacker down.');}else this.emit('pedestrian-fight','The pedestrian staggered and may fight back.');}}}
  if(m.time>=.9)c.melee=undefined;
 }
 private deliveryStep(dt:number){
  const round=this.round;if(!round)return;const event=roundStep(round,dt,this.onDeliveryBike?this.car:undefined);if(!event)return;
  if(event.kind==='collected'){this.emit('delivery-order',`Order ${round.delivered+1} collected · ${round.order.limit}s to the door.`);return;}
  if(event.pay)this.streetCash+=event.pay;
  if(event.kind==='delivered'){round.order=takeOrder(this.trafficPaths,round.delivered,this.roundSeed++,this.places);this.emit('delivery-done',`Delivered · $${event.pay} with tip. Back to the kitchen for order ${round.delivered+1} of ${SHIFT_ORDERS}.`);return;}
  this.round=undefined;
  this.emit('delivery-end',event.kind==='complete'?`Round complete · ${SHIFT_ORDERS} orders · $${round.earned} earned.`:event.kind==='late'?`The order went cold. Round over · ${round.delivered} delivered · $${round.earned} earned.`:`Round abandoned · ${round.delivered} delivered · $${round.earned} earned.`);
 }
 private parkRunStep(dt:number){
  const run=this.parkRun;if(!run)return;const event=runStep(run,dt,this.vehicleBusy?undefined:this.player);if(!event)return;
  if(event.kind==='gate'){this.emit('run-gate',`Ring ${run.next} of ${run.points.length}.`);return;}
  this.parkRun=undefined;
  if(event.kind==='slow'){this.emit('run-end','Park run over · out of time.');return;}
  this.streetCash+=event.pay!;const id=run.green.id,best=this.runBests[id],record=best===undefined||event.time!<best;if(record)this.runBests[id]=event.time!;
  this.emit('run-done',`Park run done · ${event.time!.toFixed(1)}s${record?' · new best':''} · $${event.pay}.`);
 }
 private taxiStep(dt:number){
  const shift=this.taxi;if(!shift)return;const event=taxiStep(shift,dt,this.inTaxi?this.car:undefined);if(!event)return;
  if(event.kind==='boarded'){this.emit('taxi-boarded',`Passenger aboard. Drive to ${shift.fare.to.name} · ${Math.max(0,Math.ceil(shift.fare.limit-shift.fare.elapsed))}s.`);return;}
  if(event.pay){event.pay=ownerPay(event.pay,this.taxiOwned);this.streetCash+=event.pay;}
  if(event.kind==='paid'){const from=shift.fare.to;shift.fare=nextFare(this.places,this.car!,shift.served,this.taxiSeed++);this.lastFareDrop={place:from,time:this.time};this.emit('taxi-paid',`Fare paid · $${event.pay}. Next fare waiting at ${shift.fare.from.name}.`);return;}
  if(event.kind==='complete')this.lastFareDrop={place:shift.fare.to,time:this.time};
  this.taxi=undefined;
  this.emit('taxi-end',event.kind==='complete'?`Shift complete · ${SHIFT_FARES} fares · $${shift.earned} earned.`:event.kind==='walked'?`The passenger gave up waiting. Shift over · ${shift.served} fares · $${shift.earned} earned.`:`Shift abandoned · ${shift.served} fares · $${shift.earned} earned.`);
 }
 /** Where the last taxi passenger got out, for a moment, so they can be seen walking off. */
 lastFareDrop?:{place:CityPlace;time:number};
 private paramedicStep(dt:number){
  const shift=this.shift;if(!shift)return;const event=shiftStep(shift,dt,this.inAmbulance?this.car:undefined,this.landmarks.hospital.bay);if(!event)return;
  if(event.kind==='loaded'){this.emit('paramedic-loaded',`Patient aboard. Get them to the hospital bay · ${Math.max(0,Math.ceil(shift.patient.limit-shift.patient.elapsed))}s left.`);return;}
  if(event.pay)this.streetCash+=event.pay;
  if(event.kind==='delivered'){shift.patient=callPatient(this.trafficPaths,shift.served,this.shiftSeed++,this.landmarks.hospital.bay,this.places);this.emit('paramedic-call',`Patient saved · $${event.pay}. Next call: patient ${shift.served+1} of ${SHIFT_PATIENTS}, ${shift.patient.limit}s.`);return;}
  this.shift=undefined;
  this.emit('paramedic-end',event.kind==='complete'?`Shift complete · ${SHIFT_PATIENTS} patients saved · $${shift.earned} earned.`:event.kind==='lost'?`The patient didn't make it. Shift over · ${shift.served} saved · $${shift.earned} earned.`:`Shift abandoned · ${shift.served} saved · $${shift.earned} earned.`);
 }
 private startCityRace(race:CityRace){
  const loop=this.raceCourse(race);this.raceResult=undefined;this.car!.speed=0;
  // The race loop is closed to traffic while the race runs: its cars carry on round the neighbouring blocks.
  const others=race.course?[]:this.trafficPaths.map((_,i)=>i).filter(i=>i!==race.loop);for(const [n,car] of this.traffic.entries())if(car.loop===race.loop&&others.length){car.loop=others[n%others.length];car.s=this.trafficPaths[car.loop].length*.5;car.speed=0;}
  // The district's roads close for the race: traffic waits off the course until it is over.
  if(!race.boat){this.raceTraffic=this.traffic;this.traffic=[];}
  this.raceRun=startRun(race,gridRivals(race,loop,race.boat?this.rivalBoatFit?[this.rivalBoatFit]:[]:this.rivalFits));
  this.emit('city-race',`${race.name} · ${race.laps} laps · $${race.prizes[0]} for the win. Get ready…`);
 }
 private raceTraffic?:typeof this.traffic;
 private reopenRoads(){if(this.raceTraffic){this.traffic=this.raceTraffic;this.raceTraffic=undefined;}}
 private cityRaceStep(dt:number){
  const run=this.raceRun;if(!run)return;const loop=this.raceCourse(run.race),water=run.race.boat?this.boatArea:undefined;
  if(run.countdown>0&&this.car)this.car.speed=0;
  const driving=this.car?.phase==='driving'?this.car:undefined,rects=[...water?.rects??this.collisionRects,...trafficRects(this.traffic),...this.hubFleet.map(slot=>carObstacle(slot.car)),...(this.car?[carObstacle(this.car)]:[])];
  const people=[...(this.vehicleBusy?[]:[this.player]),...this.pedestrians.map((p,i)=>p.combat.health>0?{...this.pedestrianPosition(i),radius:.35}:undefined).filter(p=>!!p)];
  const before=run.countdown,result=raceStep(run,loop,dt,driving,rects,water?.bounds??this.world.bounds,people,this.raceBests[run.race.id]);
  if(before>0&&run.countdown===0)this.emit('city-race-go','Go!');
  if(result==='abandoned'){this.raceRun=undefined;this.reopenRoads();this.emit('city-race-over',`${run.race.name} abandoned. The race marker is still there for another go.`);return;}
  if(!result)return;
  this.raceRun=undefined;this.reopenRoads();this.raceResult=result;this.streetCash+=result.prize;if(result.best)this.raceBests[run.race.id]=result.time;
  const place=['1st','2nd','3rd'][result.place-1]??`${result.place}th`,time=`${Math.floor(result.time/60)}:${(result.time%60).toFixed(1).padStart(4,'0')}`;
  this.emit('city-race-finish',`${run.race.name}: ${place} in ${time}${result.best?' · best time':''}${result.prize?` · $${result.prize} earned`:''}.`);
 }
 private sideQuestStep(dt:number){for(const quest of this.sideQuests){
  if(quest.id==='bounty'&&quest.status==='available'&&this.bountyTarget.combat.health<=0){quest.status='failed';continue;}
  if(quest.status!=='active')continue;quest.elapsed+=dt;
  if(quest.elapsed>quest.limit){quest.status='failed';this.emit('side-quest-failed',`${quest.id==='delivery'?'Delivery':quest.id==='bounty'?'Bounty':'Street race'} timed out.`);continue;}
  if(quest.id==='delivery')continue;
  if(quest.id==='bounty'){if(quest.index===0&&this.bountyTarget.combat.health<=0){quest.index=1;this.emit('bounty-target-down','Target down. Return to the contact to claim your payment.');}continue;}
  const target=quest.checkpoints[quest.index],position=this.car?.phase==='driving'?this.car:undefined;
  if(position&&distance(position,target)<=4.5){quest.index++;if(quest.index===quest.checkpoints.length){quest.status='complete';this.reward('side-'+quest.id,'Street race','bonus',quest.cash);this.emit('side-quest-complete',`Street race won against the rival · $${quest.cash} earned.`);}else this.emit('side-quest-checkpoint',`Street race checkpoint ${quest.index} of ${quest.checkpoints.length}.`);}
  if(quest.status!=='active'||!this.raceCar||quest.elapsed<3)continue;
  const rival=this.raceCar,goal=quest.checkpoints[this.raceIndex];if(!goal)continue;
  if(distance(rival.car,goal)<5.2){this.raceIndex++;if(this.raceIndex===quest.checkpoints.length){quest.status='failed';this.emit('race-rival-won','The rival finished first. Try the race again from the contact.');continue;}}
  pursuitStep(rival,dt,quest.checkpoints[this.raceIndex],{color:'#a83d38',pace:'relaxed',model:'sports_car'},[...missionObstacles(this.world,1),...(this.car?[carObstacle(this.car)]:[])],this.world.bounds,[this.player,...this.enemies.filter(e=>e.combat.health>0)],4.7,.55,3);
 }}
 private step(dt:number,input:Input){
  // Riding the lift or relaxing in the penthouse holds the player still; E (interact) still ends a swim or a lie-in.
  if(this.penthouseLift||this.relax)input={...input,x:0,z:0,jump:false,sprint:false,fire:false,melee:false,throwGrenade:false};
  this.time+=dt;this.elapsed+=dt;this.protection=Math.max(0,this.protection-dt);
  tickCombat(this.playerCombat,dt);for(const e of this.enemies)tickCombat(e.combat,dt);if(this.companion)tickCombat(this.companion.combat,dt);
  const volumes=[...this.collisionVolumes,...(this.air&&this.air.phase!=='departing'?[{...airHull(this.air),h:2.4,id:'helicopter',climbable:false}]:[])];
  // Leaving the marker (or the car) clears its question and a 'not now'.
  if((this.hubOffer||this.hubDeclined)&&!(this.car?.phase==='driving'&&pickupAtExtraction(this.car,this.world.exit))){this.hubOffer=false;this.hubDeclined=false;}
  // A job's question goes when the vehicle moves off; a 'not now' when the player gets out or drives on.
  if(this.jobOffer&&this.jobReady!==this.jobOffer)this.jobOffer=undefined;
  if(this.jobDeclinedAt&&(!(this.inTaxi||this.inAmbulance||this.onDeliveryBike)||Math.hypot(this.car!.x-this.jobDeclinedAt.x,this.car!.z-this.jobDeclinedAt.z)>JOB_DECLINE_DRIVE))this.jobDeclinedAt=undefined;
  this.downloading=!!input.interactHeld&&this.currentStep?.step.type==='download'&&this.nearStep&&Math.hypot(input.x,input.z)<.1&&!input.fire&&!input.jump;this.meleeStep(dt,input);if(this.downloading){this.player.yaw=Math.PI;this.playerCombat.reload=0;}
  const duck=!!input.crouch&&this.player.grounded&&!input.jump&&!this.vehicleBusy&&!this.boarding&&!this.action&&!this.throwing&&!this.traversal;
  this.player.crouch=Math.max(0,Math.min(1,(this.player.crouch??0)+(duck?1:-1)*dt*7));
  if(input.jump&&!this.airBusy&&!this.boarding&&!this.vehicleBusy&&!this.action&&!this.throwing&&!this.traversal&&this.mission.movement==='agile')this.traversal=planTraversal(this.player,{x:input.x,z:input.z},this.car?[...volumes,...vehicleVolumes(this.car)]:volumes);
  if(this.companion&&distance(this.player,this.companion)<3&&sight(this.player,this.companion,volumes))this.companion.located=true;
  if(input.interact&&this.canInteract&&!(this.currentStep?.step.type==='download'&&this.nearStep)){
   if(this.relax)this.endRelax();
   else if(this.penthouseSpot){const s=this.penthouseSpot;if(s==='up'&&this.hubHeat)this.emit('penthouse-heat','Lose the police before going up to the penthouse.');else if(s==='up'||s==='down')this.penthouseLift={to:s==='up'?'roof':'street',time:0,moved:false};else{this.relax={kind:s==='swim'?'swim':'lounge',time:0};this.emit('penthouse-relax',s==='swim'?'Swimming laps.':'Lying in the sun.');}}
   else if(this.parkRunReady){this.parkRun=startParkRun(this.parkRunReady);{const to=this.parkRun.points[0];this.player.yaw=Math.atan2(to.x-this.player.x,to.z-this.player.z);}this.emit('run-start',`Park run started. ${this.parkRun.points.length} green rings · ${this.parkRun.limit}s.`);}
   else if(this.hubMissionReady){this.car!.speed=0;if(this.hubOffer){this.hubOffer=false;this.hubLaunch=true;this.emit('hub-mission','Mission marker reached. Starting the next chapter.');}else{this.hubOffer=true;this.emit('hub-offer','Start the mission? E to start · Esc for not now.');}}
   else if(this.jobReady){const kind=this.jobReady;this.car!.speed=0;if(this.jobOffer===kind)this.startJob(kind);else{this.jobOffer=kind;this.emit('job-offer',`Start the ${JOB_NAMES[kind]}? E to start · Esc for not now.`);}}
   else if(this.cityRaceReady)this.startCityRace(this.cityRaceReady);
   else if(this.raceReady){const quest=this.raceReady;quest.status='active';quest.elapsed=0;quest.index=0;if(this.raceCar&&this.raceStart){Object.assign(this.raceCar.car,this.raceStart,{speed:0,steer:0,distance:0,blocked:0});this.raceCar.path=[];this.raceCar.replan=0;this.raceIndex=0;}this.emit('side-quest',`Street race started · ${quest.limit}s to finish the road course.`);}
   else if(this.air&&(this.airBusy||this.nearAir&&this.extractionReady)){this.air.phase=this.air.phase==='seated'?'alighting':'approach';this.air.time=0;this.air.approach=undefined;}
   else if(this.nearHubCar){const slot=this.nearHubCar!,old=this.car!;this.hubFleet.splice(this.hubFleet.indexOf(slot),1);this.hubFleet.push({id:`hub-car-${++this.hubFleetSerial}`,model:this.vehicleSettings.model??'pickup',color:this.vehicleSettings.color,...(this.vehicleSettings.livery?{livery:this.vehicleSettings.livery}:{}),car:{...old,phase:'parked',speed:0,steer:0,time:0}});this.car={...slot.car,phase:'boarding',time:0};Object.assign(this.vehicleSettings,{model:slot.model,color:slot.color,livery:slot.livery});if(slot.livery==='police'){this.lastHeatRaise=-Infinity;this.raiseHeat(2);}if(!slot.livery)delete this.vehicleSettings.livery;this.hubFleetVersion++;this.savedCheckpoint=undefined;this.playerCombat.reload=0;this.emit('hub-vehicle',`Taking the ${DRIVE_NAMES[slot.model]}. Drive to the mission marker or explore the district.`);}
   else if(this.nearDeliveryDrop){const quest=this.nearDeliveryDrop;quest.index++;if(quest.index<quest.checkpoints.length)this.emit('delivery-handoff',`Courier handoff complete. Reach the final customer with ${Math.max(0,Math.ceil(quest.limit-quest.elapsed))}s left.`);else{quest.status='complete';this.reward('side-delivery','Two-stop courier job','bonus',quest.cash);this.emit('side-quest-complete',`Package delivered · $${quest.cash} earned.`);}}
   else if(this.nearBountyReturn){const quest=this.nearBountyReturn;quest.status='complete';this.reward('side-bounty','Bounty contract','bonus',quest.cash);this.emit('side-quest-complete',`Bounty confirmed · $${quest.cash} earned.`);}
   else if(this.nearSideQuest){const quest=this.nearSideQuest;quest.status='active';quest.elapsed=0;quest.index=0;if(quest.id==='street-race'&&this.raceCar&&this.raceStart){Object.assign(this.raceCar.car,this.raceStart,{speed:0,steer:0,distance:0,blocked:0});this.raceCar.path=[];this.raceCar.replan=0;this.raceIndex=0;}this.emit('side-quest',quest.id==='delivery'?`Courier job started · ${quest.limit}s for two deliveries. Reach the handoff first.`:quest.id==='bounty'?`Bounty started · ${quest.limit}s to defeat the marked target.`:`Street race started · ${quest.limit}s to finish the road course.`);}
   else if(this.nearCargo&&!this.vehicleBusy){const anchor=this.cargoAnchor();if(anchor)this.action={kind:'cargo',time:0,done:false,approach:true,anchor};else this.emit('cargo-reach','Move beside the item to reach it.');}
   else if(this.car&&this.hasKey&&(this.vehicleBusy||this.canBoardPickup)){if(this.car.phase==='driving'){this.vehicleStand=driveBase(this.vehicleSettings.model)==='motorboat'?this.boatLanding:driveBase(this.vehicleSettings.model)==='motorcycle'?motorcycleEntry(this.car,this.player,this.player.radius,this.collisionRects,this.enemies.filter(e=>e.combat.health>0),this.world.bounds)??driverStand(this.car):undefined;this.car.phase='alighting';if(this.companion?.riding?.phase==='seated')this.companion.riding={phase:'alighting',time:0};else if(this.companion)this.companion.riding=undefined;}else{this.boarding={anchor:driveBase(this.vehicleSettings.model)==='motorboat'?{x:this.player.x,z:this.player.z,yaw:this.player.yaw}:driveBase(this.vehicleSettings.model)==='motorcycle'?motorcycleEntry(this.car,this.player,this.player.radius,this.collisionRects,this.enemies.filter(e=>e.combat.health>0),this.world.bounds)??driverStand(this.car):driverStand(this.car),time:0};if(this.companion&&!this.companion.riding)beginPassenger(this.companion);}this.car.time=0;this.car.speed=0;this.velocity={x:0,z:0};this.playerCombat.reload=0;}else if(this.companion){if(this.companion.rescued){this.companion.waiting=!this.companion.waiting;this.companion.repath=0;this.companion.path=[];this.emit('escort-order',this.companion.waiting?'Companion waiting here. Return and ask them to follow when ready.':'Companion following. Reach extraction together.');}else{const anchor=this.rescueAnchor();if(anchor)this.action={kind:'rescue',time:0,done:false,approach:true,anchor};else this.emit('rescue-reach','Move beside your companion to free them.');}}
   else if(!this.hasKey&&distance(this.player,this.world.key)<1.65){this.action={kind:'key',time:0,done:false,approach:true};this.player.yaw=Math.atan2(this.world.key.x-this.player.x,this.world.key.z-this.player.z);}
   else if(this.hasKey&&distance(this.player,this.world.gate)<2.25&&!this.opening){this.action={kind:'door',time:0,done:false,approach:true};this.player.yaw=Math.atan2(this.world.gate.x-this.player.x,this.world.gate.z-this.player.z);}
  }
  if(input.throwGrenade&&!this.airBusy&&!this.boarding&&!this.vehicleBusy&&this.grenades>0&&!this.throwing&&!this.action&&!this.traversal&&this.player.grounded&&this.player.landing===0&&this.playerCombat.reload===0&&input.aim&&[input.aim.x,input.aim.y,input.aim.z].every(Number.isFinite)){
   const target={...input.aim},yaw=Math.atan2(target.x-this.player.x,target.z-this.player.z);this.throwing={time:0,released:false,target,yaw};this.grenades--;this.velocity={x:0,z:0};this.player.yaw=yaw;this.playerCombat.aiming=false;
  }
  if(this.throwing){const t=this.throwing;t.time+=dt;this.player.yaw=t.yaw;if(!t.released&&t.time>=GRENADE.release){t.released=true;this.projectiles.push(safeLaunch(this.player,t.target,volumes,++this.grenadeSequence));this.protection=0;this.emit('grenade-thrown','Grenade thrown. Move away from the blast.');}if(t.time>=GRENADE.duration)this.throwing=undefined;}
  if(this.action||this.traversal||this.throwing)this.playerCombat.reload=0;
  const c=this.playerCombat,validAim=input.aim&&[input.aim.x,input.aim.y,input.aim.z].every(Number.isFinite);
  c.aiming=isGun(c.weapon)&&!!(input.aiming||input.fire)&&!!validAim&&!this.downloading&&!c.melee&&!this.airBusy&&!this.boarding&&(!this.vehicleBusy||this.car?.phase==='driving')&&!this.action&&!this.throwing&&!this.traversal&&this.player.grounded&&c.reload===0;
  if(c.aiming&&input.aim){c.aim=this.car?.phase==='driving'?mountedAim(this.player,input.aim):{...input.aim};c.pitch=aimPitch(this.player,c.aim);}
  const anchor=this.boarding?.anchor??this.action?.anchor??(this.action?.kind==='rescue'?this.action.anchor??this.world.rescue.approach:this.action?.kind==='cargo'?this.world.checkpoints.cargo:this.action?.kind==='key'?this.world.checkpoints.key:this.world.checkpoints.gate);
  if(this.boarding){this.boarding.time+=dt;if(distance(this.player,anchor)<.05){Object.assign(this.player,anchor);this.vehicleStand=this.boarding.anchor;this.boarding=undefined;this.car!.phase='boarding';this.car!.time=0;this.velocity={x:0,z:0};}else if(this.boarding.time>2.5||!(driveBase(this.vehicleSettings.model)==='motorcycle'?!!motorcycleEntry(this.car!,this.boarding.anchor,this.player.radius,volumes,this.enemies.filter(e=>e.combat.health>0),this.world.bounds):entryClear(this.car!,this.player.radius,volumes,this.enemies.filter(e=>e.combat.health>0)))){this.boarding=undefined;this.emit('door-blocked','Move beside a clear driver’s door to board.');}}
  if(this.action?.approach){const a=this.action;a.approachTime=(a.approachTime??0)+dt;
   if(distance(this.player,anchor)<.06){a.approach=false;this.player.yaw=a.anchor?.yaw??(a.kind==='rescue'?anchor.yaw:Math.PI);this.velocity={x:0,z:0};}
   else if(a.approachTime>2.5||input.jump||a.approachTime>.12&&Math.hypot(input.x,input.z)>.1&&input.x*(anchor.x-this.player.x)+input.z*(anchor.z-this.player.z)<=0){this.action=undefined;this.velocity={x:0,z:0};this.emit('interaction-blocked','Approach cancelled. Move closer and interact again.');}
  }
  if(this.action&&!this.action.approach){this.action.time+=dt;const timing=INTERACTIONS[this.action.kind],contact=timing.contact;if(!this.action.done&&this.action.time>=contact){this.action.done=true;if(this.action.kind==='cargo'){this.hasCargo=true;this.objective('cargo',`${this.world.cargo!.kind} secured`,500);this.emit('cargo',`${this.world.cargo!.kind} secured. Finish the mission and get out.`);}else if(this.action.kind==='key'){this.hasKey=true;this.objective('key','Key collected',250);if(this.car){this.opening=true;this.emit('key','Pickup keys collected. Return to the waiting truck.');}else this.emit('key','Key collected. Unlock the gate.');}else if(this.action.kind==='door'){this.opening=true;this.objective('gate','Gate unlocked',350);for(const enemy of this.enemies)if(distance(enemy,this.world.gate)<12)investigate(enemy,{x:this.world.gate.x,z:this.world.gate.z-1.8});this.emit('door','The gate is opening. The guard heard it.');}}if(this.action.time>timing.duration){if(this.action.kind==='rescue'&&this.companion){this.companion.rescued=true;this.objective('rescue','Companion freed',600);this.companion.state='following';this.companion.repath=0;if(this.car)this.hasKey=true;this.emit('rescued',this.car?'Companion freed. Lead them to the pickup and board together.':'Companion freed. Stay close and reach extraction together.');}this.action=undefined;}}
  if(this.opening)this.door=Math.min(1,this.door+dt/1.1);
  const rects=[...this.collisionRects,...(this.air&&this.air.phase!=='departing'?[airHull(this.air)]:[])],n=Math.hypot(input.x,input.z),speed=this.downloading||this.action||this.throwing||c.melee?0:duck?1.15:c.aiming?1.8:c.reload>0?2.15:input.sprint?4.5:2.15;
  // Walking up to a vehicle from its nose or tail first steps out level with the door, then along the side, so the walk never cuts across the body.
  const waypoint=this.boarding&&this.car?(()=>{const car=this.car,me=carLocal(car,this.player),door=carLocal(car,anchor),side=Math.sign(door.x)||1,halfX=side>0?car.fit.box.maxX:-car.fit.box.minX;return me.x*side<halfX+this.player.radius&&Math.abs(me.z-door.z)>.3?carPoint(car,{x:door.x,z:me.z}):anchor;})():anchor;
  const approach=!!this.boarding||this.action?.approach,reach=distance(this.player,waypoint),target=approach?{x:(waypoint.x-this.player.x)/Math.max(reach,1e-6)*1.6,z:(waypoint.z-this.player.z)/Math.max(reach,1e-6)*1.6}:n>.01?{x:input.x/Math.max(1,n)*speed,z:input.z/Math.max(1,n)*speed}:{x:0,z:0};
  const smooth=1-Math.exp(-dt*12);this.velocity.x+=(target.x-this.velocity.x)*smooth;this.velocity.z+=(target.z-this.velocity.z)*smooth;
  const old={x:this.player.x,z:this.player.z};
  if(this.airBusy){this.airStep(dt,volumes);}else if(this.vehicleBusy){this.drive(dt,input);}else if(this.traversal){
   const t=this.traversal;this.velocity={x:0,z:0};
   if(t.approach)approachTraversal(this.player,t,dt,volumes);
   else{t.time=Math.min(t.duration,t.time+dt);Object.assign(this.player,traversalPosition(t));this.player.yaw=Math.atan2(t.normal.x,t.normal.z);this.player.grounded=false;this.player.speed=0;if(t.time>=t.duration){Object.assign(this.player,t.to);this.player.grounded=true;this.player.vy=0;this.player.landing=0;this.traversal=undefined;}}
  }else{
   const actorVolume=[...(this.air?[{...airHull(this.air),h:2.4,id:'helicopter',climbable:false}]:[]),...this.enemies.filter(e=>e.combat.health>0&&Math.abs(this.player.y-e.y)<e.height).map(enemyVolume)];
   if(this.pursuitActive)actorVolume.push({...carObstacle(this.pursuit!.car),h:this.pursuit!.car.fit.height,id:'pursuit',climbable:false});if(this.raceActive&&this.raceCar)actorVolume.push({...carObstacle(this.raceCar.car),h:this.raceCar.car.fit.height,id:'race-rival',climbable:false});if(this.hub)for(const slot of this.hubFleet)actorVolume.push({...carObstacle(slot.car),h:slot.car.fit.height,id:slot.id,climbable:false});actorVolume.push(...this.trafficVolumes);
   if(this.car)actorVolume.push(...vehicleVolumes(this.car));
   if(this.companion&&!this.companion.riding&&this.companion.combat.health>0&&Math.abs(this.player.y-this.companion.y)<this.companion.height)actorVolume.push(enemyVolume(this.companion));
   motorStep(this.player,this.velocity.x*dt,this.velocity.z*dt,dt,[...volumes,...actorVolume],!!input.jump&&this.mission.movement==='agile'&&!this.action&&!this.throwing,this.world.bounds);
   this.player.speed=distance(old,this.player)/dt;
   if(!this.throwing&&(c.aiming&&c.aim||this.player.speed>.06)){const want=c.aiming&&c.aim?Math.atan2(c.aim.x-this.player.x,c.aim.z-this.player.z):Math.atan2(this.player.x-old.x,this.player.z-old.z),delta=Math.atan2(Math.sin(want-this.player.yaw),Math.cos(want-this.player.yaw));this.player.yaw+=delta*Math.min(1,dt*14);}
  }
  if(this.mission.stealth&&this.time-this.noiseTime>1&&this.player.grounded&&this.player.speed>3&&!this.vehicleBusy){this.noise(this.player,7);this.noiseTime=this.time;}
  const friend=this.companion&&this.companion.combat.health>0?this.companion:undefined;
  const reservations=this.car?[carObstacle(this.car),...(this.car.phase==='boarding'||this.car.phase==='alighting'?[{minX:driverStand(this.car).x-this.player.radius-.1,maxX:driverStand(this.car).x+this.player.radius+.1,minZ:driverStand(this.car).z-this.player.radius-.1,maxZ:driverStand(this.car).z+this.player.radius+.1}]:[])]:[];
  if(this.raceActive&&this.raceCar)reservations.push(carObstacle(this.raceCar.car));if(this.hub)reservations.push(...this.hubFleet.map(slot=>carObstacle(slot.car)),...trafficRects(this.traffic));
  if(this.car&&friend?.riding&&friend.riding.phase!=='seated'){const p=passengerStand(this.car),r=friend.radius+.1;reservations.push({minX:p.x-r,maxX:p.x+r,minZ:p.z-r,maxZ:p.z+r});}
  if(this.pursuitActive){const p=this.pursuit!,driver=this.enemies.find(e=>e.id===p.driver)!,vehicleStep=this.vehicleObjective;if(driver.combat.health>0&&(vehicleStep||driver.mode==='chase'||this.hub)&&!this.convoySettled){const driveRoute=this.world.getaway?.route??[],chaseRoute=[{x:5,z:this.world.bounds.maxZ-4.5},{x:5,z:this.world.gate.z+4}],currentGoal=vehicleStep==='chase'?chaseRoute[this.vehicleGoalIndex]:driveRoute[this.vehicleGoalIndex];if(vehicleStep==='convoy'&&currentGoal&&distance(p.car,currentGoal)<6.5&&this.vehicleGoalIndex<driveRoute.length-1)this.vehicleGoalIndex++;const hunter=this.car?.phase==='driving'?this.car:this.player,gap=distance(p.car,hunter);
   // The courier flees: it heads for whichever lane point is furthest from the hunter, choosing again on arrival or when cut off.
   if(vehicleStep==='chase'){this.chaseRetarget-=dt;const lanes=this.chaseLanes.length?this.chaseLanes:chaseRoute;this.chaseGiveUp-=dt;this.chaseStuck=p.car.blocked>.3?this.chaseStuck+dt:0;if(this.chaseGoal&&!p.path.length&&p.replan>2&&distance(p.car,this.chaseGoal)>5){this.chaseBad.add(this.chaseGoal);this.chaseGiveUp=0;this.chaseUnstick=.6;this.chaseUnstickGear*=-1;}if(this.chaseStuck>1){this.chaseGiveUp=0;this.chaseUnstick=.8;this.chaseUnstickGear=p.car.speed<0||p.path[0]?.gear===-1?1:-1;}if(!this.chaseGoal||distance(p.car,this.chaseGoal)<5||this.chaseGiveUp<=0||this.chaseRetarget<=0&&distance(hunter,this.chaseGoal)<distance(p.car,this.chaseGoal)){const last=this.chaseGoal;this.chaseRetarget=1.5;this.chaseGiveUp=8;this.chaseStuck=0;p.replan=0;if(this.chaseBad.size>=lanes.length-1)this.chaseBad.clear();this.chaseGoal=lanes.filter(q=>distance(q,p.car)>10&&q!==last&&!this.chaseBad.has(q)).sort((a,b)=>distance(b,hunter)-distance(a,hunter))[0]??chaseRoute[0];}}
   const target=vehicleStep==='chase'?this.chaseGoal!:vehicleStep?driveRoute[this.vehicleGoalIndex]??this.stagedSteps[this.stepIndex].position:this.player,closeEnough=vehicleStep==='convoy'&&(!this.car||this.car.phase!=='driving'||distance(this.car,p.car)>20);if(closeEnough)p.car.speed=0;else if(this.hub&&!vehicleStep){
    // City police: along the streets after the player (their vehicle when driving), until left far behind.
    const prey=this.vehicleBusy&&this.car?this.car:this.player;if(distance(p.car,prey)>PATROL_LOST)p.car.speed=0;else chaseStep(p,this.chase,dt,prey,this.roads,[...rects,...(this.car?[carObstacle(this.car)]:[]),...trafficRects(this.traffic)],this.world.bounds,[this.player,...this.enemies.filter(e=>e.id!==p.driver&&e.combat.health>0)]);}
   else if(vehicleStep==='chase'&&this.chaseUnstick>0){this.chaseUnstick-=dt;driveStep(p.car,dt,this.chaseUnstickGear*.45,0,false,{color:'#6b5349',pace:'standard'},[...rects,...(this.car?[carObstacle(this.car)]:[]),...trafficRects(this.traffic)],this.world.bounds,[this.player]);if(p.car.blocked>.5)this.chaseUnstickGear*=-1;p.replan=0;}else pursuitStep(p,dt,target,vehicleStep==='chase'?{color:'#6b5349',pace:'standard'}:vehicleStep?{color:'#6b5349',pace:'relaxed'}:{...this.vehicleSettings,pace:'standard'},[...rects,...(this.car?[carObstacle(this.car)]:[]),...trafficRects(this.traffic)],this.world.bounds,[this.player,...(this.companion?[this.companion]:[]),...this.enemies.filter(e=>e.id!==p.driver&&e.combat.health>0)],vehicleStep==='chase'?4.7:6,vehicleStep==='chase'?1:.8,1.4,vehicleStep==='chase'?gap<30?17:13:11);if(!p.reported){p.reported=true;this.emit(vehicleStep?'vehicle-objective':'vehicle-pursuit',vehicleStep==='chase'?'Courier moving. Close the gap in your vehicle.':vehicleStep==='convoy'?'Convoy rolling. Stay close and protect the driver.':'Enemy pickup in pursuit. Break sight and use solid cover.');}}else p.car.speed=0;Object.assign(driver,{x:p.car.x,z:p.car.z,yaw:p.car.yaw,speed:0});reservations.push(carObstacle(p.car));}
  if(this.mission.overwatch&&(!this.hub||this.hubHeat>=3)&&this.time-this.overwatchTime>14){this.overwatchTime=this.time;const threat=this.enemies.filter(e=>e.combat.health>0).sort((a,b)=>distance(a,this.player)-distance(b,this.player))[0];if(threat){const dx=threat.x-this.player.x,dz=threat.z-this.player.z;this.emit('overwatch',`Overwatch: contact ${Math.abs(dx)>Math.abs(dz)?dx>0?'east':'west':dz>0?'south':'north'}, ${Math.round(distance(threat,this.player))} metres.`);}}
  this.pedestrianStep(dt);this.trafficTick(dt);
  updateEnemies({dt,player:this.player,companion:friend,companionActive:friend?.rescued,enemies:this.hub?this.enemies.filter(e=>distance(e,this.player)<70):this.enemies,patrol:this.world.patrol,volumes:this.car&&!this.vehicleBusy?[...volumes,...vehicleVolumes(this.car)]:volumes,rects:[...rects,...reservations],navigationVolumes:this.car?[...volumes,...vehicleVolumes(this.car)]:volumes,bounds:this.world.bounds,protectedPlayer:this.protection>0,morale:this.squadMorale,bodies:!!this.mission.stealth,visibility:body=>(this.mission.difficulty==='easy'?.8:this.mission.difficulty==='hard'?1.15:1)*visibilityMultiplier(this.mission.environment??defaultEnvironment(),body,this.world.bounds,this.world.gate,body===this.player&&this.flashlight),emit:(type,text)=>this.emit(type,text)});
  if(friend?.riding&&this.car){if(!stepPassenger(friend,this.car,dt,rects,[this.player,...this.enemies.filter(e=>e.combat.health>0)],this.world.bounds))this.emit('passenger-blocked','Passenger door blocked. Exit and lead your companion to a clear door.');}
  else if(friend&&!this.airBusy){const state=friend.state;updateCompanion({dt,companion:friend,player:this.player,rects:this.car?[...rects,carObstacle(this.car)]:rects,exit:this.world.exit,bounds:this.world.bounds,others:[this.player,...this.enemies.filter(e=>e.combat.health>0)],busy:!!this.action});if(friend.state!==state&&friend.rescued){if(friend.state==='blocked')this.emit('escort-blocked','Your companion needs a clear ground route. Return and lead them around the obstacle.');else if(friend.state==='ground')this.emit('escort-ground','Your companion is waiting on the ground. Come down to continue.');}}
  this.grenadeStep(dt,volumes);
  if(this.status==='playing')this.combatStep(dt,input,this.combatVolumes);
  if(this.status==='playing')this.chainStep(dt);
  if(this.status==='playing')this.deliveryStep(dt);if(this.status==='playing')this.taxiStep(dt);if(this.status==='playing')this.parkRunStep(dt);if(this.status==='playing')this.penthouseStep(dt);if(this.status==='playing'&&this.hub&&this.taxiOwned)this.depotTill=Math.min(DEPOT_CAP,this.depotTill+DEPOT_RATE*dt);if(this.status==='playing')this.paramedicStep(dt);if(this.status==='playing')this.cityRaceStep(dt);if(this.status==='playing')this.sideQuestStep(dt);if(this.status==='playing')this.hubHeatStep(dt);if(this.status==='playing')this.arrestStep(dt);
  if(this.squadMorale<1&&!this.moraleReported){this.moraleReported=true;this.emit('leader-down','Squad leader down. The remaining guards are shaken.');}
  this.collectSupplies();
  if(this.mission.plan==='timed'&&this.time>=this.timeLimit)this.fail('time','Time ran out. Try a quicker route.');
  if(this.protection===0&&this.mission.plan==='quiet'&&this.enemies.some(e=>e.combat.health>0&&e.mode==='chase'))this.fail('alarm','The alarm was raised. Find a route that stays out of sight.');
  if(!this.hub&&this.protection===0&&this.status==='playing'&&!this.vehicleBusy&&this.enemies.some(e=>e.combat.health>0&&!isGun(e.response)&&e.mode==='chase'&&Math.hypot(e.x-this.player.x,e.z-this.player.z,e.y-this.player.y)<this.player.radius+e.radius+.1&&sight(e,this.player,volumes))){this.fail('caught','Caught by the guard. Try using the containers as cover.');}
  if(this.protection===0&&friend?.rescued&&this.status==='playing'&&friend.riding?.phase!=='seated'&&this.enemies.some(e=>e.combat.health>0&&!isGun(e.response)&&e.mode==='chase'&&distance(e,friend)<e.radius+friend.radius+.1&&sight(e,friend,volumes)))this.fail('companion-captured','Your companion was captured. Stay close and protect their route.');
  if(this.status==='playing'&&this.cleared&&!this.earned.some(r=>r.id==='clear')){if(this.car)this.hasKey=true;this.objective('clear','Squad cleared',800);this.emit('squad-cleared','Squad cleared. Extraction is open.');}
  if(this.car?.phase==='driving'&&this.readyToDrive&&!this.earned.some(r=>r.id==='vehicle')){this.objective('vehicle',this.companion?'Both boarded':`${DRIVE_NAMES[this.vehicleSettings.model??'pickup']} boarded`,350);this.emit('boarded',this.companion?'Both aboard. Drive to extraction and stop in the green ring.':this.hub?`${DRIVE_NAMES[this.vehicleSettings.model??'pickup']} ready. Drive to a mission or city job marker.`:`${DRIVE_NAMES[this.vehicleSettings.model??'pickup']} ready. Accelerate, steer and brake to reach extraction.`);}
  if(!this.hub&&this.status==='playing'&&this.extractionReady&&(this.air?this.air.phase==='departing'&&this.air.time>=4:this.player.y<.15&&(this.car?pickupAtExtraction(this.car,this.world.exit):distance(this.player,this.world.exit)<1.7))&&(!this.companion||!!this.air||this.companion.rescued&&this.companion.combat.health>0&&(this.car?this.companion.riding?.phase==='seated':distance(this.companion,this.world.exit)<2.2))){this.status='won';if(this.progression.reward)this.unlockWeapon(strongerWeapon(this.playerCombat.weapon,this.progression.reward) as 'pistol'|'rifle');if(this.car)this.car.speed=0;this.player.speed=0;this.objective('escape',this.companion?'Both escaped':'Extraction reached',1000);this.reward('time-bonus','Time bonus','bonus',Math.max(0,300-Math.floor(this.elapsed)*2));this.reward('retry-bonus','Few retries bonus','bonus',Math.max(0,200-(this.attempts-1)*50));this.emit('escape',this.companion?'You both made it to extraction.':this.mission.story==='clear'?'Squad cleared. Extraction complete.':`You escaped the ${this.world.name.toLowerCase()}.`);}
  if(this.status==='won'||this.status==='caught'){if(this.car)this.car.speed=0;for(const e of this.enemies)e.speed=0;this.player.speed=0;if(this.companion)this.companion.speed=0;}
  if(this.status==='playing'&&this.car?.phase==='driving'&&this.readyToDrive&&this.routeTarget&&distance(this.car,this.routeTarget)<4.5){this.routeStage++;this.emit('route',this.routeTarget?`Road checkpoint ${this.routeStage} reached. Follow the next gold marker.`:'Road clear. Drive to extraction and stop.');}
  this.saveCheckpoint();
 }
}
