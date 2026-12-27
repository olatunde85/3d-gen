import {isAerialClip} from './aerial-motion';
import { parseDecor, type Decor } from './set-decor';
import { parseSceneProps, type SceneProp } from './scene-props';
import { isVoiceLanguage, type VoiceLanguage } from './audio/voices';
import {isFlightClip} from './helicopter-flight';
import {manoeuvre} from '../core/props/vehicle-motion';
import {supportsWeaponAim} from '../core/anim/riding-weapons';
/** Version 2 separates the camera track from independently timed actor performances. */
import { clipById } from '../core/anim/clips';
import { missingPackMessage } from '../core/packs/registry';
import { packCharacterItems } from '../core/packs/format';
import { DEFAULT_PARAMS, PRESETS, type Detail } from '../core/params';
import { decodeCharacter, encodeCharacter } from '../app/share';
import { defaultAudio, parseAudio, type FilmAudio } from './audio/schema';
import { parseTextCues, type TextCue } from './text';
import { boardItemEnd, parseBoards, type Board } from './board';
import { BOARD_CLIPS } from '../core/anim/clips/teaching';
import { FILM_LIMITS, LESSON_LIMITS, durationWords, limitsFor } from './limits';
import { noteMissingSet, sceneById, type SetId } from './catalog';
import { DAY_TIMES, isDayTime, type DayTime } from './time-of-day';
import { isWeather, WEATHERS, type Weather } from './weather';
import {studioTravel,travelTime,forcedTravel,MAX_TRAVEL_SPEED,STAGE_LIMIT} from './motion';
import {VEHICLE_SEATS,validateVehicleLinks,type VehicleSeat} from './vehicle-seats';
import {VEHICLE_CHOICES,VEHICLE_FOR_CLIP,RIDING_VEHICLES,type VehicleChoice} from '../core/props/vehicles';
import {WEAPON_POSES,type WeaponPose} from '../core/anim/riding-weapons';
import {isFirearm} from '../core/props/weapons';
import {stagePropFor} from '../core/anim/stage';
import {along} from './route-planner';
import {driveProgress,isRoadDrive} from './drive-route';
import {EXPRESSIONS} from '../core/face';
export type Expression=typeof EXPRESSIONS[number];
export { SETS, type SetId } from './catalog';
export type Action = string;
export type Shot = 'wide' | 'medium' | 'close';
export type CameraMove = 'locked' | 'orbit' | 'dolly';
export interface Beat { id: string; clip: Action; duration: number; move: boolean;travelSpeed?:number;flightHeight?:number;showVehicle?:boolean;showProp?:boolean;showBlood?:boolean;weaponPose?:WeaponPose;weaponYaw?:number;weaponPitch?:number;vehicleId?:string;vehicleSeat?:VehicleSeat;
  /** The way the character faces from this action on (degrees, like the actor's yaw); later actions keep it until another sets it. Walking goes this way. */
  face?:number;
  /** Off stage for this action: not drawn, not framed and left out of the staging check. */
  hidden?:boolean;
  /** The facial expression from this action on (the character's own until one is set). */
  expression?:Expression;
  /** Travels its distance in metres whatever the body size (a smaller body takes more steps): route actions. */
  exact?:boolean;
  /** The board a board action writes on or points at (the scene's first standing board when left out). */
  board?:string;
  /** How fast an on-foot move plays (0.5–2, default 1): the legs and the distance covered both scale. */
  rate?:number;
  /** A route to walk or drive: points in metres from where the action starts, along the set's x and z (not turned with the character). The character follows it over the action's duration, facing along it; it walks round the furniture a straight move would cross. A vehicle pulls away, slows for bends and stops along it (see drive-route.ts). */
  path?:[number,number][] }
export interface ActorTrack { id: string; character: string; detail: Detail; x: number; y: number; z: number; yaw: number; beats: Beat[];vehicle?:VehicleChoice }
export interface CameraShot { view?: View; camera?: CameraMove; id: string; duration: number; shot: Shot; target: string }
export interface View { azimuth: number; elevation: number; zoom: number }
export interface StudioProject {
  kind: 'ara-studio'; version: 2; title: string; template: SetId; actors: ActorTrack[]; shots: CameraShot[];
  camera: CameraMove; view: View; aspect: 'landscape' | 'portrait'; caption: boolean; texts: TextCue[]; audio: FilmAudio;
  /** In a film of several scenes: this scene's name, and how it follows the one before (a cut, or a fade through black). */
  sceneName?: string; transition?: Transition;
  /** A lesson (made in Ara Educate): runs longer and holds more (see limits.ts). */
  lesson?: true;
  /** Whiteboards, chalkboards and screens, and what appears on them (see board.ts). */
  boards?: Board[];
  /** The set's wall colours and posters, for a set that offers them (see set-decor.ts). */
  decor?: Decor;
  /** The time of day the set is shown at (the set's own when absent; see time-of-day.ts). */
  time?: DayTime;
  /** Rain or fog on an outdoor set (clear when absent; see weather.ts). */
  weather?: Weather;
  /** Props standing in the set for the whole scene, such as a Christmas tree (see scene-props.ts). */
  props?: SceneProp[];
  /** The language its lines are spoken in by Ara's own voices (English when absent; see voices.ts). */
  language?: VoiceLanguage;
}
export type Transition = 'cut' | 'fade';
export const CAST = ['The Female Executive', 'The Adventurer', 'The Priest', 'The Miami Dealer', 'The Corporate High-Flier', 'The Gangster'];
export const MAX_DURATION = FILM_LIMITS.duration, MAX_ACTIONS = FILM_LIMITS.actions, MAX_SHOTS = FILM_LIMITS.shots, MAX_ACTORS = 5;
export { FILM_LIMITS, LESSON_LIMITS, limitsFor };
let nextId = 0;
export const beatId = () => `beat-${Date.now().toString(36)}-${++nextId}`;
export const beat = (clip: Action, duration: number, move = false): Beat => ({ id: beatId(), clip, duration, move });
export const trackDuration = (track: { beats: Beat[] }) => track.beats.reduce((sum, b) => sum + b.duration, 0);
export function presetCode(name: string): string {
  if (!PRESETS[name]) throw new Error('Unknown character preset.');
  return encodeCharacter({ ...DEFAULT_PARAMS, ...PRESETS[name], name, detail: 'medium' });
}
export function newActor(character = presetCode('The Adventurer'), detail: Detail = 'medium', id = 'actor-b'): ActorTrack {
  return { id, character, detail, x: 0, y: 0, z: 0, yaw: 0, beats: [beat('idle', 3), beat('talk', 3), beat('wave', 3)] };
}
export function newProject(template: SetId = 'portrait', character?: string, detail: Detail = 'medium'): StudioProject {
  const actor = newActor(character ?? presetCode(template === 'courtyard' ? 'The Adventurer' : 'The Female Executive'), detail, 'actor-a');
  actor.beats = template === 'runway' ? [beat('model_walk', 2.4, true), beat('model_walk', 2.4, true), beat('idle', 3.2)] : template === 'courtyard' ? [beat('walk', 2.5, true), beat('idle', 3), beat('wave', 3)] : [beat('idle', 3), beat('wave', 3), beat('idle', 3)];
  return { kind: 'ara-studio', version: 2, template, title: template === 'portrait' ? 'A character, a story.' : sceneById.get(template)!.name,
    actors: [actor], shots: actor.beats.map((b, i) => ({ id: beatId(), duration: b.duration, shot: (['wide', 'medium', 'close'] as const)[i], target: 'all' })),
    camera: template === 'courtyard' ? 'orbit' : template === 'runway' ? 'locked' : 'dolly', view: { azimuth: 0, elevation: 0, zoom: 1 }, aspect: 'landscape', caption: true, texts: [], audio:defaultAudio() };
}
/** Minimal editable film, separate from the first-visit demonstration. */
export function blankProject(): StudioProject {
  const project=newProject();
  project.title='Untitled film';project.camera='locked';project.caption=false;
  project.actors[0].beats=[beat('idle',3)];
  project.shots=[{id:beatId(),duration:3,shot:'wide',target:'all'}];
  return project;
}
export const durationOf = (p: StudioProject) => Math.ceil(Math.max(p.audio?.music.track!=='none'&&p.audio?.music.duration!==undefined?(p.audio.music.start??0)+p.audio.music.duration:0,p.shots.reduce((sum, s) => sum + s.duration, 0), ...p.actors.map(trackDuration),...(p.texts??[]).map(c=>c.start+c.duration),...(p.audio?.speech??[]).map(c=>c.start+c.duration),...(p.audio?.effects??[]).map(c=>c.start+c.duration),...(p.boards??[]).flatMap(b=>b.items.map(boardItemEnd))) * 30 - 1e-7) / 30;
const member = <T extends string>(v: unknown, values: readonly T[]): v is T => typeof v === 'string' && values.includes(v as T);
function number(v: unknown, min: number, max: number, name: string) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new Error(`Invalid ${name}.`);
  return v;
}
/** A compass direction in degrees, folded into -180..180: 200° faces the same way as -160°. */
function angle(v: unknown, name: string) {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`Invalid ${name}.`);
  const a = ((((v + 180) % 360) + 360) % 360) - 180;
  return a === -180 && v > 0 ? 180 : a;
}
function record(v: unknown): Record<string, unknown> { if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Choose a valid Ara Studio project.'); return v as Record<string, unknown>; }
function parseView(raw:unknown):View { const v=record(raw);return {azimuth:angle(v.azimuth,'camera rotation'),elevation:number(v.elevation,-35,65,'camera elevation'),zoom:number(v.zoom,.5,3,'camera zoom')}; }
/** Migrate saved v1 films; reject unsupported versions and malformed tracks before building models. */
export function parseProject(text: string): StudioProject {
  if (text.length > LESSON_LIMITS.size) throw new Error(`Choose a project smaller than ${LESSON_LIMITS.size / 1_000_000} MB.`);
  let p = record(JSON.parse(text));
  if (p.lesson !== undefined && p.lesson !== true) throw Error('lesson is true, or left out.');
  const limits = limitsFor({ lesson: p.lesson === true });
  if (text.length > limits.size) throw new Error(`Choose a project smaller than ${limits.size / 1000} KB.`);
  if (p.kind !== 'ara-studio' || ![1, 2].includes(p.version as number)) throw new Error('Choose an Ara Studio project (version 1 or 2).');
  if (p.version === 1) {
    if (!Array.isArray(p.beats)) throw new Error('This project has no actions.');
    p = { ...p, version: 2, actors: [{ id: 'actor-a', character: p.character, detail: p.detail ?? 'medium', x: 0, y: 0, z: 0, yaw: 0, beats: p.beats }],
      shots: p.beats.map(raw => { const b = record(raw); return { duration: b.duration, shot: b.shot, target: 'all' }; }), view: { azimuth: 0, elevation: 0, zoom: 1 } };
  }
  // A set imported in another browser is kept by its ID (see noteMissingSet).
  if (typeof p.template !== 'string' || !noteMissingSet(p.template) || !member(p.camera, ['locked', 'orbit', 'dolly']) || !member(p.aspect, ['landscape', 'portrait'])) throw new Error('Unsupported scene or camera.');
  if (!Array.isArray(p.actors) || p.actors.length < 1 || p.actors.length > MAX_ACTORS) throw new Error(`A film needs one to ${MAX_ACTORS} characters.`);
  const ids = new Set<string>();
  const actors: ActorTrack[] = p.actors.map((raw, i) => {
    const a = record(raw);
    if (typeof a.id !== 'string' || !/^[a-zA-Z0-9_-]{1,50}$/.test(a.id) || ids.has(a.id) || ['all','camera'].includes(a.id)) throw new Error('Character IDs must be unique.'); ids.add(a.id);
    if (!member(a.detail, ['low', 'medium', 'high']) || typeof a.character !== 'string' || !decodeCharacter(a.character, a.detail)) throw new Error('Invalid character recipe or detail.');
    if (!Array.isArray(a.beats) || !a.beats.length || a.beats.length > limits.actions) throw new Error(`Use one to ${limits.actions} actions per character.`);
    const actorParams=decodeCharacter(a.character,a.detail)!,inherited=actorParams.vehicle,legacy=a.vehicle??inherited;
    for (const id of packCharacterItems(actorParams)) { const missing = missingPackMessage(id);if (missing) throw Error(`The ${id === actorParams.headStyle ? 'head style' : id === actorParams.outfit ? 'outfit' : 'clothing'} of character ${i + 1}: ${missing}`); }
    const migrate=(clip:string)=>a.vehicle!=='auto'&&(legacy==='sports_car'||legacy==='suv')?(clip==='drive_car'?(legacy==='suv'?'drive_suv':'drive_sports_car'):clip==='sit_passenger'?(legacy==='suv'?'sit_suv_passenger':'sit_sports_car_passenger'):clip):clip;
    const beats = a.beats.map((rawBeat, j) => { const b = record(rawBeat);
      if (typeof b.clip === 'string' && !clipById.has(b.clip)) { const missing = missingPackMessage(b.clip);if (missing) throw Error(`Action ${j + 1} on character ${i + 1}: ${missing}`); }
      if (typeof b.clip !== 'string' || !clipById.has(b.clip) || typeof b.move !== 'boolean') throw new Error(`Invalid action ${j + 1} on character ${i + 1}.`);
      const clip=migrate(b.clip),speed=b.travelSpeed===undefined?undefined:number(b.travelSpeed,.1,MAX_TRAVEL_SPEED,'vehicle travel speed');
      if(b.showVehicle!==undefined&&(typeof b.showVehicle!=='boolean'||!VEHICLE_FOR_CLIP[clip]))throw Error('Vehicle visibility is only available for vehicle actions.');
      if(b.showProp!==undefined&&(typeof b.showProp!=='boolean'||!stagePropFor(clip)))throw Error('Prop visibility is only available for actions with a stage prop (climbing, cover and football).');
      if(b.showBlood!==undefined&&(typeof b.showBlood!=='boolean'||!clipById.get(clip)?.wounds))throw Error('Blood visibility is only available for gunshot reactions.');
      if(speed!==undefined&&!RIDING_VEHICLES[clip]&&!manoeuvre(clip))throw Error('Travel speed is only available for riding/driving actions.');
      const height=b.flightHeight===undefined?undefined:number(b.flightHeight,0,30,'helicopter flight height');if(height!==undefined&&!isFlightClip(clip)&&!isAerialClip(clip))throw Error('Flight height is only available for aircraft and aerial actions.');
      const pitch=b.weaponPitch===undefined?undefined:number(b.weaponPitch,-45,60,'weapon elevation');
      const pose=b.weaponPose,yaw=b.weaponYaw===undefined?undefined:number(b.weaponYaw,-110,110,'mounted weapon direction');
      if(pose!==undefined&&!member(pose,WEAPON_POSES))throw Error('Choose a supported weapon pose.');
      if((pose!==undefined&&pose!=='hidden'||yaw!==undefined||pitch!==undefined)&&!supportsWeaponAim(clip))throw Error('Wield, aim, fire and weapon direction are only available for riding/driving and pistol/rifle performances.');
      const weapon=actorParams.weapon;
      if(((pose!==undefined&&pose!=='hidden')||yaw!==undefined||pitch!==undefined)&&weapon==='grenade')throw Error('Grenades use Throw grenade, not weapon aiming.');
      if(((pose!==undefined&&pose!=='hidden')||yaw!==undefined||pitch!==undefined)&&weapon==='none')throw Error('Equip a weapon before choosing a mounted weapon pose.');
      if(pose==='fire'&&!isFirearm(weapon))throw Error('Only a pistol or rifle can use Fire.');
      if(b.vehicleId!==undefined&&(typeof b.vehicleId!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(b.vehicleId)))throw Error('Use a vehicle ID of 1–80 letters, numbers, underscores or hyphens.');
      if(b.vehicleSeat!==undefined&&!member(b.vehicleSeat,VEHICLE_SEATS))throw Error('Choose a supported vehicle seat.');
      const face=b.face===undefined?undefined:angle(b.face,'facing');
      if(b.hidden!==undefined&&typeof b.hidden!=='boolean')throw Error('Hidden is true or false.');
      if(b.exact!==undefined&&typeof b.exact!=='boolean')throw Error('Exact is true or false.');
      const path=b.path===undefined?undefined:parsePath(b.path,clip);
      if(b.board!==undefined&&(typeof b.board!=='string'||!BOARD_CLIPS.has(clip)))throw Error('board is for Write on the board and Point at the board.');
      const rate=b.rate===undefined?undefined:number(b.rate,.5,2,'move rate');if(rate!==undefined&&(RIDING_VEHICLES[clip]||!clipById.get(clip)?.travel))throw Error('rate is for moves on foot (walks, runs and sidesteps).');
      if(b.expression!==undefined&&!member(b.expression,EXPRESSIONS))throw Error(`Choose an expression: ${EXPRESSIONS.join(', ')}.`);
      return { id: `a${i}-${j}`, clip, duration: number(b.duration, 0.1, 12, 'action duration'), move: (b.move||forcedTravel(clip)) && !!studioTravel(clip),...(speed!==undefined?{travelSpeed:speed}:{}),...(height!==undefined?{flightHeight:height}:{}),...(b.showVehicle!==undefined?{showVehicle:b.showVehicle as boolean}:{}),...(b.showProp!==undefined?{showProp:b.showProp as boolean}:{}),...(b.showBlood!==undefined?{showBlood:b.showBlood as boolean}:{}),...(pose!==undefined?{weaponPose:pose as WeaponPose}:{}),...(yaw!==undefined?{weaponYaw:yaw}:{}),...(pitch!==undefined?{weaponPitch:pitch}:{}),...(b.vehicleId!==undefined?{vehicleId:b.vehicleId as string}:{}),...(b.vehicleSeat!==undefined?{vehicleSeat:b.vehicleSeat as VehicleSeat}:{}),...(face!==undefined?{face}:{}),...(b.hidden===true?{hidden:true}:{}),...(b.exact===true?{exact:true}:{}),...(b.expression!==undefined?{expression:b.expression as Expression}:{}),...(b.board!==undefined?{board:b.board as string}:{}),...(rate!==undefined?{rate}:{}),...(path?{path,exact:true,move:true}:{}) };
    });
    if(a.vehicle!==undefined&&!member(a.vehicle,VEHICLE_CHOICES))throw Error('Choose an available vehicle.');
    return { id: a.id, character: a.character, detail: a.detail, x: number(a.x, -STAGE_LIMIT, STAGE_LIMIT, 'character X'), y: number(a.y ?? 0, 0, 9, 'character elevation'), z: number(a.z, -STAGE_LIMIT, STAGE_LIMIT, 'character Z'), yaw: angle(a.yaw, 'character rotation'), beats,...(a.vehicle==='none'?{vehicle:'none' as const}:a.vehicle!==undefined||inherited!=='none'?{vehicle:'auto' as const}:{}) };
  });
  const boards = parseBoards(p.boards, limits, STAGE_LIMIT);
  // Board actions need a standing board: the one they name, or the scene's first.
  for (const a of actors) for (const b of a.beats) if (BOARD_CLIPS.has(b.clip) && !boards.some((x) => x.place !== 'frame' && (b.board === undefined || x.id === b.board))) throw Error(b.board === undefined ? `${clipById.get(b.clip)?.name}: add a board standing in the set.` : `There's no standing board called ${b.board}.`);
  const framesBoard = (target: string) => target.startsWith('board:') && boards.some((b) => b.id === target.slice(6) && b.place !== 'frame');
  if (!Array.isArray(p.shots) || !p.shots.length || p.shots.length > limits.shots) throw new Error(`Use one to ${limits.shots} camera shots.`);
  const shots = p.shots.map((raw, i): CameraShot => { const s = record(raw);
    if (!member(s.shot, ['wide', 'medium', 'close']) || typeof s.target !== 'string' || s.target !== 'all' && !ids.has(s.target) && !framesBoard(s.target)) throw new Error('Invalid shot framing or subject.');
    if(s.camera!==undefined&&!member(s.camera,['locked','dolly','orbit']))throw Error('Invalid shot camera movement.');
    return { ...(s.view===undefined?{}:{view:parseView(s.view)}),...(s.camera===undefined?{}:{camera:s.camera as CameraMove}),id: `shot-${i}`, duration: number(s.duration, 0.1, 12, 'shot duration'), shot: s.shot, target: s.target };
  });
  const result: StudioProject = { kind: 'ara-studio', version: 2, template: p.template as SetId, title: typeof p.title === 'string' ? p.title.trim().slice(0, 60) : '', actors, shots,
    camera: p.camera, aspect: p.aspect, caption: p.caption === true, texts:parseTextCues(p.texts,ids,limits), audio:parseAudio(p.audio,ids,limits), view: parseView(p.view) };
  if (p.lesson === true) result.lesson = true;
  if (boards.length) result.boards = boards;
  const decor = parseDecor(p.decor);if (decor) result.decor = decor;
  if (p.time !== undefined) { if (!isDayTime(p.time)) throw Error(`time is one of ${DAY_TIMES.join(', ')}.`);result.time = p.time; }
  if (p.weather !== undefined) { if (!isWeather(p.weather)) throw Error(`weather is one of ${WEATHERS.join(', ')}.`);if (p.weather !== 'clear') result.weather = p.weather; }
  const props = parseSceneProps(p.props, STAGE_LIMIT);if (props.length) result.props = props;
  if (p.language !== undefined && p.language !== 'en') { if (!isVoiceLanguage(p.language)) throw Error('Choose a language the voices speak, such as fr or es.');result.language = p.language; }
  if(p.sceneName!==undefined){if(typeof p.sceneName!=='string')throw Error('Invalid scene name.');const name=p.sceneName.trim().slice(0,60);if(name)result.sceneName=name;}
  if(p.transition!==undefined){if(!member(p.transition,['cut','fade']))throw Error('Choose a cut or a fade between scenes.');if(p.transition==='fade')result.transition='fade';}
  const music=result.audio.music;if(music.track!=='none'&&music.duration===undefined&&(music.start??0)>=durationOf(result))throw Error('Music starts beyond the film. Set its duration or move its start earlier.');
  if (durationOf(result) > limits.duration) throw new Error(result.lesson ? `Keep a lesson's scene under ${durationWords(limits.duration)}.` : `Keep films under ${MAX_DURATION} seconds.`);
  validateVehicleLinks(result);
  return result;
}
export function shotAt(p: StudioProject, time: number) {
  let start = 0;
  for (let i = 0; i < p.shots.length; i++) { const s = p.shots[i]; if (time < start + s.duration || i === p.shots.length - 1) return { index: i, shot: s, start, progress: Math.max(0, Math.min(1, (time - start) / s.duration)) }; start += s.duration; }
  throw new Error('Missing camera track.');
}
/** x/z: local travel, centred on the actor's placement; y: height climbed since the start of the film (ladders, ledges). */
/** The consecutive actions around `index` that share one stage prop (a ladder up and down, a ledge hang and climb up, cover). */
export function propSpan<B extends { clip: string }>(beats: B[], index: number): B[] {
  const prop = stagePropFor(beats[index].clip);
  if (!prop) return [];
  let first = index, last = index;
  while (first > 0 && stagePropFor(beats[first - 1].clip) === prop) first--;
  while (last < beats.length - 1 && stagePropFor(beats[last + 1].clip) === prop) last++;
  return beats.slice(first, last + 1);
}
export interface TimelinePoint { index: number; time: number; local: number; phase: number; start: number; x: number; y: number; z: number;
  /** Degrees the character has turned from its yaw by this action (its actions' face). */
  turn: number;
  /** Travel of exact actions, in metres whatever the body size (x and z above scale with the body). */
  fx: number; fz: number;
  /** Distance travelled since the start of the film, backwards negative: `distance` scales with the body, `fdistance` (exact actions) is in metres. */
  distance: number; fdistance: number }
/** The local offset in metres for a body of this scale. */
export const offsetAt = (at: Pick<TimelinePoint, 'x' | 'z' | 'fx' | 'fz'>, scale: number) => ({ x: at.x * scale + at.fx, z: at.z * scale + at.fz });
/** The distance travelled in metres for a body of this scale. */
export const travelledAt = (at: Pick<TimelinePoint, 'distance' | 'fdistance'>, scale: number) => at.distance * scale + at.fdistance;
/** Each action's facing relative to the actor's yaw: the last face set, or 0. */
export function beatTurns(actor: Pick<ActorTrack, 'yaw' | 'beats'>): number[] {
  // Getting back into a vehicle left parked faces it the way it was left, whichever way the walk back faced.
  let turn = 0;const parked = new Map<string, number>();
  return actor.beats.map(b => {
    const face = b.path ? pathFacing(b, pathLength(b)) : b.face; if (face !== undefined) turn = wrapTurn(face - actor.yaw);
    const model = VEHICLE_FOR_CLIP[b.clip], key = b.vehicleId ?? model, direction = clipById.get(b.clip)?.vehicleTransition?.direction;
    if (model && direction === 'board' && face === undefined && parked.has(key)) turn = parked.get(key)!;
    if (model && direction === 'alight') parked.set(key, turn);
    return turn;
  });
}
const wrapTurn = (deg: number) => ((deg % 360) + 540) % 360 - 180;
const pathPoints = (b: Beat) => [{ x: 0, z: 0 }, ...b.path!.map(([x, z]) => ({ x, z }))];
/** A route action's facing (degrees, like yaw) `metres` along its route: along the route, less the way the move travels (a sidestep goes sideways). */
function pathFacing(b: Beat, metres: number) {
  const v = studioTravel(b.clip, b.travelSpeed) ?? [0, 0, 1], route = along(pathPoints(b), metres);
  return route.heading - Math.atan2(v[0], v[2]) * 180 / Math.PI;
}
const pathLength = (b: Beat) => along(pathPoints(b), 0).total;
/** Checks a film's route: up to 200 points, each within the stage. */
function parsePath(raw: unknown, clip: string): [number, number][] {
  if (!Array.isArray(raw) || !raw.length || raw.length > 200) throw Error('A path is a list of 1–200 points, such as [[1, 0], [2, 1.5]].');
  if (!isRoadDrive(clip) && (!clipById.get(clip)?.travel || RIDING_VEHICLES[clip] || VEHICLE_FOR_CLIP[clip])) throw Error('A path is for moves on foot (walks, runs and sidesteps) and for driving or riding a land vehicle.');
  return raw.map(p => { if (!Array.isArray(p) || p.length !== 2 || !p.every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 2 * STAGE_LIMIT)) throw Error(`A path point is [x, z] in metres, within ${2 * STAGE_LIMIT} m.`); return [p[0], p[1]] as [number, number]; });
}
export function timelineAt(p: StudioProject, time: number, actor = p.actors[0]): TimelinePoint {
  const t = Math.max(0, Math.min(trackDuration(actor), time)), turns = beatTurns(actor);
  let start = 0, x = 0, y = 0, z = 0, fx = 0, fz = 0, distance = 0, fdistance = 0, index = actor.beats.length - 1;
  const span = (b: Beat, local: number) => travelTime(b.clip, local * (b.rate ?? 1), b.duration * (b.rate ?? 1));
  // A driven route starts from a stop unless the vehicle is already moving, and stops at its end unless it drives on.
  const driving = (i: number, model: string | undefined) => { const n = actor.beats[i]; return !!n && n.move && isRoadDrive(n.clip) && VEHICLE_FOR_CLIP[n.clip] === model; };
  /** The share of action i's route covered after `local` seconds. */
  const share = (i: number, local: number) => { const b = actor.beats[i], f = Math.min(1, span(b, local) / span(b, b.duration)), model = VEHICLE_FOR_CLIP[b.clip];
    return isRoadDrive(b.clip) ? driveProgress(b.path!, f, !driving(i - 1, model), !driving(i + 1, model)) : f; };
  /** Local travel over `local` seconds of action i, turned by its facing (in the actor's own frame). */
  const step = (i: number, local: number): [number, number, number, number] => {
    const b = actor.beats[i], v = b.move ? studioTravel(b.clip, b.travelSpeed) : undefined;
    if (!v) return [0, 0, 0, 0];
    if (b.path) {
      // A route covers its length over the action, in the set's axes: turned into the character's own frame here.
      const length = pathLength(b), covered = length * share(i, local), p = along(pathPoints(b), covered), a = actor.yaw * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      return [p.x * c - p.z * s, v[1] * span(b, local), p.x * s + p.z * c, covered];
    }
    const k = span(b, local), a = turns[i] * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), tx = v[0] * k, tz = v[2] * k;
    return [tx * c + tz * s, v[1] * k, -tx * s + tz * c, Math.hypot(tx, tz) * Math.sign(v[2] || 1)];
  };
  for (let i = 0; i < actor.beats.length; i++) { const b = actor.beats[i]; if (t < start + b.duration || i === actor.beats.length - 1) { index = i; break; }
    const d = step(i, b.duration); if (b.exact) { fx += d[0]; fz += d[2]; fdistance += d[3]; } else { x += d[0]; z += d[2]; distance += d[3]; } y += d[1]; start += b.duration; }
  const b = actor.beats[index], local = t - start;
  let phase = local; for (let i = clipById.get(b.clip)?.loop ? index - 1 : -1; i >= 0 && actor.beats[i].clip === b.clip; i--) phase += actor.beats[i].duration;
  const d = step(index, local); if (b.exact) { fx += d[0]; fz += d[2]; fdistance += d[3]; } else { x += d[0]; z += d[2]; distance += d[3]; } y += d[1];
  // The placement is the middle of all the travel, scaled and exact parts each.
  actor.beats.forEach((e, i) => { const s = step(i, e.duration); if (e.exact) { fx -= s[0] / 2; fz -= s[2] / 2; } else { x -= s[0] / 2; z -= s[2] / 2; } });
  const turn = b.path ? wrapTurn(pathFacing(b, pathLength(b) * share(index, local)) - actor.yaw) : turns[index];
  return { index, time: t, local, phase, start, x, y, z, turn, fx, fz, distance, fdistance };
}
