import '../account/load';
import {isAerialClip,aerialStartHeight} from './aerial-motion';
import {isFlightClip} from './helicopter-flight';
import {animationGroup} from '../core/anim/groups';
import {supportsWeaponAim} from '../core/anim/riding-weapons';
import { AssetLibrary, fetchSource } from '../core/assets';
import { DEFAULT_PARAMS, PRESETS } from '../core/params';
import { CLIPS, clipById } from '../core/anim/clips';
import { Engine } from '../app/engine';
import { decodeCharacter, encodeCharacter } from '../app/share';
import { characterFor } from '../app/characters/build';
import { importedCharacters } from '../app/characters/store';
import { StudioActor } from './actor';
import { StudioScene } from './scene';
import { hasSet, importSetFile, loadedSet, loadSet, removeSet, restoreSets, setDetails, setPreview } from './set-store';
import { exportMovie, exportFilm, supportsMp4, audioCodec } from './export';
import { MAX_SCENES, filmDuration, filmJson, historyEntry, parseFilm, readHistoryEntry, sceneLabel, shareFilmSettings, fadeLevel } from './film';
import { setupScenes } from './scenes-ui';
import { defaultAudio } from './audio/schema';
import { CAST, MAX_ACTORS, MAX_ACTIONS, MAX_SHOTS, MAX_DURATION, beat, beatId, blankProject, propSpan, durationOf, newProject, parseProject, presetCode, shotAt, timelineAt, trackDuration, type ActorTrack, type Expression, type StudioProject } from './project';
import { EXPRESSIONS } from '../core/face';
import { carryNeeded } from '../core/props/clip-carry';
import { SETS, BUILT_IN_SETS, SCENE_CATEGORIES, isImportedSet, variantsOf, isMissingSet, onSetsChange, sceneById, searchScenes, type SetId } from './catalog';
import { animationCategories, animationFilters, searchAnimations, actionNote } from './animations';
import { orbitControls } from './orbit';
import {timelineHandles} from './timeline-handles';
import {clipWindow} from './timeline-resize';
import { loadStudioFilm } from './assist';
import { onClipsChange } from '../core/anim/clips';
import { onPacksChange, packCharacterItems, preparePacks, splitItemId } from '../core/packs';
import { packHead, packHeads } from '../core/packs/heads';
import { loadLantern } from '../app/packs/lantern';
import { restorePacks } from '../app/packs/store';
import { openPacks, packSummary } from '../app/packs/dialog';
import { clearLinkedFile, hasLinkedFile, linkedFile } from '../app/links';
import { resolveTextActor } from './text';
import { setupTextEditor } from './text-ui';
import { setupSoundEditor } from './audio/ui';
import { AudioPlayback, SpeechAudioRequired } from './audio/mix';
import { resolveSpeechActor } from './audio/schema';
import { hasSound } from './blasts';
import { audioProjectBundle, openAudioBundle } from './audio/bundle';
import { setupAssist } from './assist-ui';
import { settleCast } from './cast-placement';
import { DAY_TIMES, naturalTime, sceneTime, relit, type DayTime } from './time-of-day';
import { WEATHERS, hasWeather, sceneWeather } from './weather';
import { setupCast, type CastChoice } from './cast-ui';
import { setupActions, clipMeta } from './action-ui';
import { useCapableModels } from '../app/keys/providers';
import type { BuildProgress } from '../app/assist/panel';
import { setupStudioTour } from './tour';
import { seatCast, seatedAt } from './seating';
import { addCastActor, addHandshake, arrangeCast, castArrangement, ARRANGEMENTS, ARRANGEMENT_LABELS, type Arrangement } from './staging';
import { MUSIC_TRACKS } from './audio/tracks';
import { SESSION_KEY, readEditorSession, type EditorState } from './session';
import { reconcileWeaponActions,equipActor, WEAPONS, WEAPON_LABELS, CARRIED, CARRY_LABELS } from './equipment';

import {VEHICLE_FOR_CLIP,RIDING_VEHICLES,VEHICLE_LABELS,VEHICLE_LIVERY_LABELS,bodiesFor,isCar,liveriesFor,vehicleModelChoices,vehicleModelValue,vehicleName,vehicleStyleForModel,type VehicleStyle} from '../core/props/vehicles';
import {importChosenProp,restoreProps} from '../app/props/store';
import {defaultWeaponYaw,type WeaponPose} from '../core/anim/riding-weapons';
import {isFirearm} from '../core/props/weapons';
import {STAGE_PROP_LABELS,stagePropFor} from '../core/anim/stage';

import {studioTravel,forcedTravel,VEHICLE_SPEED,STAGE_LIMIT} from './motion';
import {vehicleCatalog,vehicleKey,assignVehicle,availableVehicleSeats,seatsForVehicle,SEAT_LABELS,type VehicleSeat} from './vehicle-seats';
import {readCharacterSettings} from '../app/character-file';
import {setupSpatialReview,fittedSpatialBodies} from './spatial-ui';
import {setupPropsUI} from './props-ui';
import {routeLines,walkTo} from './walk-to';
import {driveAfter,driveTo} from './drive-to';
import {isRoadDrive} from './drive-route';
import {sceneMap} from './spatial-maps';
import {count,countOnce,startUsage,usageReady} from '../core/usage';
import {usageBand} from '../core/usage-events';
startUsage('studio');

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const input = (id: string) => $<HTMLInputElement>(id), select = (id: string) => $<HTMLSelectElement>(id), button = (id: string) => $<HTMLButtonElement>(id);
const BASE = import.meta.env.BASE_URL, STORAGE = 'ara.studio.project.v2', HANDOFF = 'ara.studio.handoff';
if (import.meta.env.DEV) $<HTMLAnchorElement>('video-licence').href = 'https://github.com/Vanilagy/mediabunny/blob/main/LICENSE';
const soundtrack=new AudioPlayback();let playToken=0,preparingSound=false;
const scene = new StudioScene($<HTMLCanvasElement>('film'));
// An imported set loads in the background: the scene is drawn again when it arrives.
scene.onSetReady = () => { dirty = true; };
/** Characters imported in the builder and kept in this browser, for the cast picker. */
let yours: Awaited<ReturnType<typeof importedCharacters>> = [];
// A film opens with no character selected: the whole picture shows, without a selection ring.
let project = newProject(), scenes: StudioProject[] = [project], sceneIndex = 0, playAll = false, time = 0, selectedActor = project.actors[0].id, selected = 0, cameraSelection = true;
let characterSelected=false,importedActorSelected=false;
let playing = false, repeat = true, loading = true, exporting = false, dirty = true, titleEditing = false;
let engine: Engine, lib: AssetLibrary;
let speechToFix:string|undefined,speechScene=0;
/** The first dialogue line in the film still waiting for a voice, and its scene. */
const filmPendingSpeech=()=>{const all=film();for(const [index,s]of all.entries()){const cue=s.audio.muted?undefined:s.audio.speech.find(c=>c.volume>0&&!c.asset);if(cue)return{index,id:cue.id};}return undefined;};
let movieUrl = '', renderedRecipe = '', movieInfo = '', noticeTimer = 0, capabilityToken = 0;
let controller: AbortController | undefined;
let walkPicking=false,clickToPlace=false,importing=false,placementBefore:string|undefined,timelineDragBefore:string|undefined;
const history: string[] = [], builtRecipes = new Map<string, string>();
const propsUI=setupPropsUI({project:()=>project,edit:change=>edit(change),canEdit:()=>!loading&&!exporting&&!importing&&!placementBefore&&!timelineDragBefore});
const pendingSpeech=()=>project.audio.muted?[]:project.audio.speech.filter(c=>c.volume>0&&!c.asset);
const actorTrack = () => project.actors.find(a => a.id === selectedActor) ?? project.actors[0];
const actorName = (a: ActorTrack) => decodeCharacter(a.character, a.detail)?.name || 'Your character';
const filename = () => (project.title || 'ara-film').normalize('NFKD').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'ara-film';
function notify(text: string) { $('notice').textContent = text; $('notice').classList.add('show'); clearTimeout(noticeTimer); noticeTimer = window.setTimeout(() => $('notice').classList.remove('show'), 6000); }
/** The cast panel and the character picker (see cast-ui.ts). */
const castUI=setupCast({
  project:()=>project,selected:()=>characterSelected?selectedActor:undefined,presets:[...CAST,...Object.keys(PRESETS).filter(n=>!CAST.includes(n))],yours:()=>yours,
  identify:a=>{const params=decodeCharacter(a.character,a.detail)??DEFAULT_PARAMS;return {name:params.name||'Your character',preset:Object.hasOwn(PRESETS,params.name)&&presetCode(params.name)===a.character?params.name:undefined,imported:params.imported};},
  canEdit:()=>!loading&&!exporting&&!importing&&!placementBefore&&!timelineDragBefore,
  select:id=>{characterSelected=true;selectedActor=id;cameraSelection=false;selected=0;renderUI();$('film').focus({preventScroll:true});},
  add:choice=>void edit(p=>{const actor=addCastActor(p,{code:characterCode(choice),detail:'medium'});if(!actor)return;characterSelected=true;selectedActor=actor.id;selected=0;cameraSelection=false;}),
  swap:choice=>void edit(p=>{p.actors.find(a=>a.id===selectedActor)!.character=characterCode(choice);}),
  remove:id=>void removeActor(id),
  openFile:()=>input('custom-character-file').click(),
  editLink:document.getElementById('edit-character') as HTMLAnchorElement,
});
/** The action picker (see action-ui.ts): adds an action after the selected one, or changes the selected action. */
const actionUI=setupActions({
  current:()=>cameraSelection?undefined:actorTrack().beats[selected]?.clip,
  who:()=>actorName(actorTrack()).replace(/^The /,''),
  canEdit:()=>characterSelected&&!loading&&!exporting&&!importing&&!placementBefore&&!timelineDragBefore,
  pick:(clip,mode)=>void edit(p=>{
    const a=p.actors.find(a=>a.id===selectedActor)!;
    if(mode==='swap'){applyClip(a,selected,clip);return;}
    const d=Math.min(3,MAX_DURATION-trackDuration(a));if(d<0.1||a.beats.length>=MAX_ACTIONS)return;
    const at=cameraSelection?a.beats.length:Math.min(selected+1,a.beats.length);a.beats.splice(at,0,beat('idle',d));applyClip(a,at,clip);
    cameraSelection=false;selected=at;time=a.beats.slice(0,at).reduce((sum,b)=>sum+b.duration,0);setPlaying(false);
  }),
});
/** A picked character as a character code; one imported in the builder comes with the props it was given there. */
function characterCode(choice:CastChoice){
  if('preset'in choice)return presetCode(choice.preset);
  const own=yours.find(c=>c.id===choice.imported)!;
  return encodeCharacter({...DEFAULT_PARAMS,name:own.name,imported:own.id,rig:'game',...(own.equipment??{}),...(own.equipment?.vehicle?{}:{vehicle:'auto'})});
}
function download(blob: Blob, name: string) { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000); }
const codeTime = (t: number) => `${Math.floor(t / 60).toString().padStart(2, '0')}:${Math.floor(t % 60).toString().padStart(2, '0')}:${Math.min(29, Math.floor((t % 1) * 30 + 0.001)).toString().padStart(2, '0')}`;
/** Every scene, with the open one as it is now; the film-wide settings follow the open scene. */
function film(open: StudioProject = project): StudioProject[] { return shareFilmSettings(scenes.map((s, i) => i === sceneIndex ? open : s), open); }
function setFilm(list: StudioProject[], index: number) { scenes = list; sceneIndex = Math.max(0, Math.min(list.length - 1, index)); project = scenes[sceneIndex]; }
/** Undo keeps the last 30 steps, and no more than about 2.5 MB of them so the saved session stays loadable. */
function remember(open: StudioProject = project) {
  history.push(historyEntry(film(open), sceneIndex));
  let size = history.reduce((n, h) => n + h.length, 0);
  while (history.length > 30 || (history.length > 1 && size > 2_500_000)) size -= history.shift()!.length;
}
let sessionTimer=0,lastSessionSave=0;
function editorState(): EditorState {
  return {selectedActor,selected,characterSelected,cameraSelection,time,repeat,clickToPlace,
    sceneSearch:input('scene-search').value,sceneCategory:select('scene-category').value,
    animationSearch:input('animation-search').value,animationCategory:select('animation-category').value,resolution:select('resolution').value as '720'|'1080',
    text:{open:$<HTMLDialogElement>('text-dialog').open,selected:select('text-cue').value},
    sound:{open:$<HTMLDialogElement>('sound-dialog').open,selected:soundEditor.selected(),tab:soundEditor.tab(),selectedEffect:soundEditor.selectedEffect()},
    assist:assist.state(),
    scroll:{library:document.querySelector('.library')!.scrollTop,inspector:document.querySelector('.inspector')!.scrollTop,sets:$('set-list').scrollTop,page:window.scrollY}};
}
function saveSession():boolean {
  clearTimeout(sessionTimer);sessionTimer=0;
  if(loading||importing)return false; // Never replace the last complete film with a model build in progress.
  try {
    const before=timelineDragBefore??placementBefore;const savedProject=before?JSON.parse(before) as StudioProject:project;
    const all=film(savedProject);localStorage.setItem(SESSION_KEY,JSON.stringify({version:1,project:savedProject,film:filmJson(all),scene:sceneIndex,editor:editorState(),history}));
    localStorage.setItem(STORAGE,JSON.stringify(filmJson(all)));
    lastSessionSave=performance.now();$('save-status').textContent='Saved on this device';return true;
  } catch { $('save-status').textContent='Use Save project to keep a copy';return false; }
}
function scheduleSessionSave(){clearTimeout(sessionTimer);sessionTimer=window.setTimeout(saveSession,250);}
function save(){return saveSession();}
function restoreEditor(state:EditorState,undoHistory:string[]){
  selectedActor=state.selectedActor;selected=state.selected;characterSelected=state.characterSelected;cameraSelection=state.cameraSelection;
  time=state.time;repeat=state.repeat;clickToPlace=state.clickToPlace;history.splice(0,history.length,...undoHistory);
  input('scene-search').value=state.sceneSearch;select('scene-category').value=state.sceneCategory;
  input('animation-search').value=state.animationSearch;select('animation-category').value=state.animationCategory;select('resolution').value=state.resolution;
  assist.restore(state.assist);textEditor.select(state.text.selected);soundEditor.select(state.sound.selected);
  soundEditor.restore(state.sound);
  button('repeat').classList.toggle('on',repeat);button('repeat').setAttribute('aria-pressed',String(repeat));
  button('place-actor').setAttribute('aria-pressed',String(clickToPlace));button('place-actor').textContent=clickToPlace?'Click a spot…':'Click to place';$('film').classList.toggle('click-placement',clickToPlace);
}
for(const event of ['input','change','click','keyup','pointerup'])document.addEventListener(event,scheduleSessionSave);
for(const element of document.querySelectorAll('dialog,details'))for(const event of ['close','toggle'])element.addEventListener(event,scheduleSessionSave);
for(const element of document.querySelectorAll('.library,.inspector,#set-list'))element.addEventListener('scroll',scheduleSessionSave,{passive:true});
window.addEventListener('scroll',scheduleSessionSave,{passive:true});
window.addEventListener('pagehide',()=>{saveSession();setPlaying(false);});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveSession();});
/** The film-wide picture settings for the open scene: the title card only in scene 1, and fades between scenes. */
function frame(at = time) { scene.titleCard = sceneIndex === 0; scene.darkness = fadeLevel(film(), sceneIndex, at); }
/** At the end of a scene: carry on into the next one when playing the whole film, or repeat, or stop. */
function sceneEnded() {
  if (playAll && sceneIndex < scenes.length - 1) { void showScene(sceneIndex + 1, true); return; }
  if (!repeat) { time = durationOf(project); setPlaying(false); return; }
  if (playAll && scenes.length > 1 && sceneIndex > 0) { void showScene(0, true); return; }
  time = 0; setPlaying(true);
}
function setPlaying(on: boolean) {
  const token=++playToken;soundtrack.stop();soundEditor.stop();preparingSound=false;
  playing=on&&!loading&&!exporting&&!importing&&!placementBefore&&!timelineDragBefore;
  if(playing)countOnce('studio.play');
  if(playing&&time>=durationOf(project)-.001)time=0;
  if(playing&&hasSound(project)){
    preparingSound=true;
    void soundtrack.play(project,time,()=>{if(token!==playToken)return;time=durationOf(project);sceneEnded();}).then(started=>{
      if(token!==playToken)return;preparingSound=false;if(!started)setPlaying(false);
    }).catch(error=>{if(token===playToken){setPlaying(false);if(error instanceof SpeechAudioRequired)soundEditor.open(error.cueId,true);else notify((error as Error).message);}});
  }
  button('play').textContent=playing?'Ⅱ':'▶';button('play').setAttribute('aria-label',playing?'Pause film':'Play film');dirty=true;
}
function lock() {
  for (const e of document.querySelectorAll<HTMLButtonElement | HTMLInputElement | HTMLSelectElement>('.workspace button,.workspace input,.workspace select,.file-tools button')) e.disabled = loading || exporting || importing || !!placementBefore || !!timelineDragBefore;
  if (!loading && !exporting && !importing && !placementBefore && !timelineDragBefore) {
    const items = cameraSelection ? project.shots : actorTrack().beats;
    button('undo').disabled = !history.length; button('remove-beat').disabled = items.length === 1;
    button('earlier').disabled = selected === 0; button('later').disabled = selected === items.length - 1;
    button('add-beat').disabled = actorTrack().beats.length >= MAX_ACTIONS || trackDuration(actorTrack()) > MAX_DURATION - 0.1;
    button('add-shot').disabled = project.shots.length >= MAX_SHOTS || project.shots.reduce((s, b) => s + b.duration, 0) > MAX_DURATION - 0.1;
    input('movement').disabled = !studioTravel(actorTrack().beats[Math.min(selected, actorTrack().beats.length-1)].clip)||forcedTravel(actorTrack().beats[Math.min(selected, actorTrack().beats.length-1)].clip);
    const current=actorTrack().beats[Math.min(selected,actorTrack().beats.length-1)],passenger=(current.vehicleSeat??'operator')!=='operator';
    button('walk-to').disabled=!!VEHICLE_FOR_CLIP[current.clip]&&!driveAfter(current)||passenger||actorTrack().beats.length>=MAX_ACTIONS&&!current.path;
    // A route action faces along its route.
    if(current.path)input('beat-face').disabled=true;
    if(passenger){input('movement').disabled=true;input('show-vehicle').disabled=true;input('vehicle-travel-speed').disabled=true;input('helicopter-height').disabled=true;}
    select('blocking').disabled = project.actors.length !== 2;
  }
  input('title').disabled=loading||exporting||importing||!!placementBefore||!!timelineDragBefore;
  if(!characterSelected){for(const id of ['actor-weapon','actor-carry','show-vehicle','beat-vehicle','beat-vehicle-seat','beat-weapon-pose','beat-weapon-yaw','beat-weapon-pitch','beat-face','beat-expression','beat-hidden','vehicle-travel-speed','helicopter-height','vehicle-color','vehicle-accentColor','vehicle-seatColor','vehicle-finish','vehicle-variant','actor-x','actor-y','actor-z','actor-yaw','action','beat-duration','movement','clip-length','add-beat','animation-search','animation-category','place-actor'])($<HTMLInputElement>(id)).disabled=true;}
  if(!characterSelected||importedActorSelected)select('cast-head-style').disabled=button('cast-head-lantern').disabled=true;
  $('deselect-actor').hidden=!characterSelected;
  for(const guard of document.querySelectorAll<HTMLElement>('.select-first'))guard.hidden=characterSelected||loading||exporting||importing;
  for(const hint of document.querySelectorAll<HTMLElement>('.select-first-hint')){hint.hidden=characterSelected;if(characterSelected)hint.classList.remove('urgent');}
  $('edit-character').setAttribute('aria-disabled',String(!characterSelected||loading||exporting||importing||!!placementBefore||!!timelineDragBefore));
  $('edit-character').tabIndex=characterSelected?0:-1;
  for(const pinned of document.querySelectorAll<HTMLButtonElement>('[data-pinned]'))pinned.disabled=true;
  $('loading').hidden = !loading;
  scenesUI?.render();
  button('play-all').hidden=scenes.length<2;button('play-all').disabled=loading||exporting||importing;button('play-all').setAttribute('aria-pressed',String(playAll&&scenes.length>1));
}
function dimensions(size = 720) { return project.aspect === 'landscape' ? { width: Math.round(size * 16 / 9), height: size } : { width: size, height: Math.round(size * 16 / 9) }; }
function renderCameraControls(){
  const active=shotAt(project,time),v=active.shot.view??project.view;
  $('view-readout').textContent=`${active.shot.view||active.shot.camera?`Shot ${active.index+1}`:'Film'} · ${Math.round(v.azimuth)}° · ${v.zoom.toFixed(1)}×`;
  if(cameraSelection){const shot=project.shots[selected],view=shot.view??project.view;
    input('shot-custom-camera').checked=!!shot.view||!!shot.camera;$('shot-camera-settings').hidden=!input('shot-custom-camera').checked;
    for(const key of ['azimuth','elevation','zoom']as const)if(document.activeElement!==input(`shot-${key}`))input(`shot-${key}`).value=String(Number(view[key].toFixed(3)));
    select('shot-camera').value=shot.camera??project.camera;
  }
}
function seekSelectedShot(){time=project.shots.slice(0,selected).reduce((sum,s)=>sum+s.duration,0);setPlaying(false);}
function renderPosition() {
  const total = durationOf(project);renderCameraControls();
  $('timecode').replaceChildren(document.createTextNode(codeTime(time) + ' '));
  const rest = document.createElement('span'); rest.textContent = `/ ${codeTime(total)}`; $('timecode').append(rest);
  input('scrub').value = String(time); $('playhead').style.left = `${time / total * 100}%`;
  for (const el of document.querySelectorAll<HTMLElement>('.beat')) {
    const index = Number(el.dataset.index), id = el.dataset.actor;
    const at = id ? timelineAt(project, time, project.actors.find(a => a.id === id)!).index : shotAt(project,time).index;
    el.classList.toggle('active', index === at);
  }
}
/** The sets last chosen in the set picker, newest first (kept in this browser). */
const RECENT_SETS='ara.studio.recentSets';
function recentSets():SetId[]{try{const v=JSON.parse(localStorage.getItem(RECENT_SETS)??'[]');return Array.isArray(v)?v.filter((id):id is SetId=>typeof id==='string'):[];}catch{return [];}}
function rememberSet(id:SetId){try{localStorage.setItem(RECENT_SETS,JSON.stringify([id,...recentSets().filter(r=>r!==id)].slice(0,8)));}catch{ /* Recent sets are a convenience. */ }}
/** A set's picture: an imported set's own preview, or the photograph of the built-in set. */
const setPicture=(id:SetId)=>setPreview(id)??(isImportedSet(id)?'':`${import.meta.env.BASE_URL}studio-location-thumbs/${id}.webp`);
/** The scene's time of day: a place built at that time (the night bedroom) is chosen as it is, other sets are relit. */
function renderTime(){
  const imported=isImportedSet(project.template),now=sceneTime(project),locked=loading||exporting||importing;
  $('set-time').replaceChildren(...DAY_TIMES.map(t=>{const b=document.createElement('button');b.type='button';b.className='set-variant';b.dataset.time=t;b.textContent=t[0].toUpperCase()+t.slice(1);
    b.setAttribute('aria-pressed',String(!imported&&t===now));b.disabled=imported||locked;b.title=imported?'An imported set keeps the light it was baked with':`Show this scene's set ${t==='day'?'by day':t==='dusk'?'at dusk':'at night'}${t===naturalTime(project.template)?' (the set\'s own time)':''}`;
    b.addEventListener('click',()=>{if(t!==sceneTime(project))void edit(p=>setTime(p,t));});return b;}));
}
/** The scene's weather on an outdoor set: clear, rain or fog (indoor and imported sets are always clear). */
function renderWeather(){
  const can=hasWeather(project.template),now=sceneWeather(project),locked=loading||exporting||importing;
  $('set-weather').replaceChildren(...WEATHERS.map(w=>{const b=document.createElement('button');b.type='button';b.className='set-variant';b.dataset.weather=w;b.textContent=w[0].toUpperCase()+w.slice(1);
    b.setAttribute('aria-pressed',String(can&&w===now));b.disabled=!can||locked;b.title=!can?(isImportedSet(project.template)?'An imported set keeps the weather it was made with':'Weather shows on outdoor sets'):w==='clear'?'A clear sky':w==='rain'?'Rain falling and a wet, shining ground':'Fog closing the distance in';
    b.addEventListener('click',()=>{if(w!==sceneWeather(project))void edit(p=>{if(w==='clear')delete p.weather;else p.weather=w;});});return b;}));
}
function setTime(p:typeof project,t:DayTime){
  const variant=variantsOf(p.template)?.ids.find(id=>naturalTime(id)===t);
  if(variant&&variant!==p.template){p.template=variant;settleCast(p);}
  delete p.time;if(sceneTime(p)!==t)p.time=t;
}
function renderScenes() {
  const focused=(document.activeElement as HTMLElement)?.dataset.set;
  const current=sceneById.get(project.template)!,picture=setPicture(current.id);
  $('scene-count').textContent=`${SETS.length} sets`;$('set-current-name').textContent=current.name;$('set-current-meta').textContent=`${current.category} · ${relit(project)?sceneTime(project):current.mood}${sceneWeather(project)!=='clear'?` · ${sceneWeather(project)}`:''}`;renderTime();renderWeather();
  const img=$<HTMLImageElement>('set-current-picture');img.hidden=!picture;if(picture&&img.getAttribute('src')!==picture)img.src=picture;
  const category=select('scene-category').value;
  $('set-chips').replaceChildren(...['',...SCENE_CATEGORIES].map(c=>{const chip=document.createElement('button');chip.type='button';chip.className='set-chip';chip.textContent=c||'All';chip.setAttribute('aria-pressed',String(c===category));chip.addEventListener('click',()=>{select('scene-category').value=c;select('scene-category').dispatchEvent(new Event('change'));});return chip;}));
  const query=input('scene-search').value,results = searchScenes(query, category);
  $('scene-empty').hidden = !!results.length; $('set-list').replaceChildren();
  const pick=(id:SetId)=>{const picker=$<HTMLDialogElement>('set-picker'),forScene=pickerMode==='scene'&&picker.open;if(picker.open)picker.close();rememberSet(id);if(forScene)void addScene(false,id);else void edit(p=>{p.template=id;settleCast(p);if(variantsOf(id)||p.time===naturalTime(id))delete p.time;});};
  const tile=(s:typeof SETS[number],variants?:typeof SETS)=>{
    const card = document.createElement('button'); card.type='button'; card.className = 'set-tile'; card.dataset.set = s.id; card.style.setProperty('--scene-accent',s.accent);
    const on=(variants??[s]).some(v=>v.id===project.template);card.setAttribute('aria-pressed',String(on));card.classList.toggle('active',on);
    const src=setPicture(s.id),frame=document.createElement('span');frame.className='set-tile-picture';
    const img=document.createElement('img');img.alt='';img.loading='lazy';img.decoding='async';if(src)img.src=src;else img.hidden=true;frame.append(img);
    const tag=document.createElement('small'),name=document.createElement('strong');
    const details=setDetails(s.id);tag.textContent=`${details?`${details.author} · `:''}${s.category} · ${variants?variants.map(v=>v.mood).join(' / '):s.mood}`;name.textContent=variants?variantsOf(s.id)!.name:s.name;
    card.title=details?`${s.name} ${details.release}, by ${details.author} · ${details.license}`:s.subtitle;
    card.append(frame,name,tag);card.addEventListener('click',()=>pick(s.id));
    if(!variants)return card;
    // A place at several times of day: one card, a toggle per version; pointing at a toggle shows that version.
    const item=document.createElement('div'),row=document.createElement('div');item.className='set-item';row.className='set-variants';row.setAttribute('role','group');row.setAttribute('aria-label',`${name.textContent}: time of day`);
    for(const v of variants){const b=document.createElement('button');b.type='button';b.className='set-variant';b.dataset.set=v.id;b.textContent=v.mood[0].toUpperCase()+v.mood.slice(1);b.title=v.name;b.setAttribute('aria-pressed',String(v.id===project.template));
      const show=()=>{const p=setPicture(v.id);if(p)img.src=p;},back=()=>{if(src)img.src=src;};
      b.addEventListener('pointerenter',show);b.addEventListener('focus',show);b.addEventListener('pointerleave',back);b.addEventListener('blur',back);b.addEventListener('click',()=>pick(v.id));row.append(b);}
    item.append(card,row);return item;
  };
  const shown=new Set<SetId>(),cards:HTMLElement[]=[];
  for (const s of results) {
    if(shown.has(s.id))continue;
    const group=variantsOf(s.id),variants=group?results.filter(r=>group.ids.includes(r.id)):undefined;
    for(const v of variants??[s])shown.add(v.id);
    // The card shows the version in the film, else the first.
    cards.push(variants&&variants.length>1?tile(variants.find(v=>v.id===project.template)??variants[0],variants):tile(s));
  }
  // Recently chosen sets head the full list.
  const recent=!query.trim()&&!category?recentSets().filter(id=>id!==project.template).map(id=>SETS.find(s=>s.id===id)).filter((s):s is typeof SETS[number]=>!!s).slice(0,5):[];
  const heading=(text:string)=>{const h=document.createElement('h3');h.className='set-list-heading';h.textContent=text;return h;};
  if(recent.length)$('set-list').append(heading('Recent'),...recent.map(s=>tile(s)),heading('All sets'));
  $('set-list').append(...cards);
  for(const card of $('set-list').querySelectorAll<HTMLButtonElement>('.set-tile'))card.tabIndex=-1;
  const first=$('set-list').querySelector<HTMLButtonElement>('.set-tile.active')??$('set-list').querySelector<HTMLButtonElement>('.set-tile');if(first)first.tabIndex=0;
  if(focused)$('set-list').querySelector<HTMLButtonElement>(`[data-set="${focused}"]`)?.focus({preventScroll:true});
}
function renderAnimations() {
  const b = actorTrack().beats[Math.min(selected, actorTrack().beats.length-1)], clips = searchAnimations(input('animation-search').value,select('animation-category').value);
  const picker = select('action'); picker.replaceChildren();
  if(!clips.some(c=>c.id===b.clip))picker.append(new Option(`${clipById.get(b.clip)?.name??b.clip} · current`,b.clip));
  for(const category of animationCategories()){const group=document.createElement('optgroup');group.label=category;for(const c of clips.filter(c=>animationGroup(c)===category))group.append(new Option(c.name,c.id));if(group.children.length)picker.append(group);}
  picker.value=b.clip;$('animation-count').textContent=`${clips.length} / ${CLIPS.length}`;$('action-note').textContent=actionNote(b.clip,decodeCharacter(actorTrack().character,actorTrack().detail)?.weapon,loading?undefined:scene.seatsFor(project).length);$('action-note').title=$('action-note').textContent||'';
  $('pack-summary').textContent=packSummary();
  const clip=clipById.get(b.clip);$('action-current-name').textContent=clip?.name??b.clip;$('action-current-meta').textContent=clip?clipMeta(clip):'';
  renderWalkTo(b);
  actionUI.refresh();
}
function renderVehicleLinks(actor:ActorTrack){
 const b=actor.beats[Math.min(selected,actor.beats.length-1)],model=VEHICLE_FOR_CLIP[b.clip];if(!model)return;
 const picker=select('beat-vehicle'),catalog=vehicleCatalog(project),source=catalog.get(vehicleKey(actor,b));
 picker.replaceChildren(new Option('Own vehicle',''));
 for(const entry of catalog.values())if(entry.model===model&&(entry.actor.id===actor.id||seatsForVehicle(model).length>1))picker.append(new Option(`${entry.actor.id===actor.id?'This vehicle':`Share · Character ${project.actors.indexOf(entry.actor)+1} · ${actorName(entry.actor)}`} · ${VEHICLE_LABELS[model]}${entry.beat.vehicleId?` · ${entry.id}`:''}`,entry.id));
 picker.value=b.vehicleId??'';
 const guest=source?.actor.id!==actor.id&&!!b.vehicleId,seats=guest?seatsForVehicle(model).filter(s=>s!=='operator'):['operator']as const;
 const free=b.vehicleId?availableVehicleSeats(project,actor.id,selected,b.vehicleId):[];
 select('beat-vehicle-seat').replaceChildren(...seats.map(s=>{const o=new Option(model==='helicopter'&&s==='operator'?'Pilot':SEAT_LABELS[s],s);o.disabled=guest&&!free.includes(s);return o;}));select('beat-vehicle-seat').value=b.vehicleSeat??'operator';
 $('vehicle-link-note').textContent=guest?`Entry, ride and exit use this seat on the shared vehicle. Travel follows its ${model==='helicopter'?'pilot':'driver'} automatically.`:'Vehicles wait in the set before boarding and remain parked after exit. Link other characters to this vehicle to add passengers.';
}
function renderTiming(){
  const total=durationOf(project);input('scrub').max=String(total);$('duration-label').textContent=`${Number(total.toFixed(2))} seconds`;
  $('ruler').replaceChildren();for(let i=0;i<=4;i++){const tick=document.createElement('span');tick.textContent=`${Number((total*i/4).toFixed(1))}s`;$('ruler').append(tick);}
}
let lastBlockClick={key:'',at:0};
function renderTracks() {
  const total=durationOf(project);$('tracks').replaceChildren();
  const row=(label:string,id:string|undefined,items: {duration:number}[])=>{
    const lane=document.createElement('div');lane.className='track-lane';const heading=document.createElement('div');heading.className='track-name';heading.textContent=label;lane.append(heading);
    const blocks=document.createElement('div');blocks.className='track-blocks';
    items.forEach((raw,i)=>{
      const camera=!id, item=raw as typeof project.shots[number] & typeof project.actors[number]['beats'][number];
      const el=document.createElement('button');el.className=`beat${(cameraSelection===camera&&(!id||id===selectedActor)&&i===selected)?' selected':''}`;el.dataset.index=String(i);if(id)el.dataset.actor=id;
      el.style.width=`${item.duration/total*100}%`;el.style.flex='0 0 auto';
      const title=document.createElement('strong'),note=document.createElement('small');title.textContent=camera?`${i+1}. ${item.shot==='wide'?'Full body':item.shot==='close'?'Close-up':'Medium'}`:clipById.get(item.clip)!.name;
      note.textContent=`${Number(item.duration.toFixed(2))}s${camera?' · '+(item.target==='all'?'Cast':`Character ${project.actors.findIndex(a=>a.id===item.target)+1}`):item.move?' · travel':''}${!camera&&item.weaponPose?' · '+({hold:'wield',aim:'aim',fire:'fire',hidden:'weapon hidden'}[item.weaponPose]):''}`;
      el.append(title,note);el.setAttribute('aria-label',`${label}: ${title.textContent}, ${note.textContent}`);el.setAttribute('aria-pressed',String(el.classList.contains('selected')));
      el.addEventListener('click',()=>{
        // A second click on the same action (the timeline is drawn again in between) opens the action picker.
        const key=`${id??'camera'}:${i}`,again=!!id&&lastBlockClick.key===key&&performance.now()-lastBlockClick.at<450;lastBlockClick={key,at:performance.now()};
        cameraSelection=camera;if(id)selectedActor=id;characterSelected=!!id;selected=i;time=items.slice(0,i).reduce((sum,b)=>sum+b.duration,0);setPlaying(false);renderUI();
        if(again){lastBlockClick={key:'',at:0};actionUI.open('swap');}});blocks.append(timeline.decorate(el,camera?{kind:'camera',index:i}:{kind:'action',actor:id!,index:i}));
    });
    const length=items.reduce((s,b)=>s+b.duration,0);if(total-length>0.05){const hold=document.createElement('div');hold.className='track-hold';hold.style.flex='1';hold.textContent='Hold';
      // Double-clicking the hold after a character's last action adds one there.
      if(id){hold.title='Double-click to add an action here';hold.addEventListener('dblclick',()=>{cameraSelection=false;selectedActor=id;characterSelected=true;selected=items.length-1;setPlaying(false);renderUI();actionUI.open('add');});}
      blocks.append(hold);}
    lane.append(blocks);$('tracks').append(lane);
  };
  row('CAMERA',undefined,project.shots);for(const [i,a]of project.actors.entries())row(`${i+1} · ${actorName(a)}`,a.id,a.beats);
  if(project.texts.length){const lane=document.createElement('div');lane.className='track-lane text-track';const label=document.createElement('div');label.className='track-name';label.textContent='TEXT & SUBTITLES';const blocks=document.createElement('div');blocks.className='text-track-blocks';
    const ends:number[]=[];for(const cue of [...project.texts].sort((a,b)=>a.start-b.start)){let level=ends.findIndex(end=>end<=cue.start);if(level<0)level=ends.length;ends[level]=cue.start+cue.duration;
      const b=document.createElement('button');b.className='text-beat';b.textContent=cue.text||'Text';b.title=`${cue.style}: ${cue.text} (${cue.start}s–${cue.start+cue.duration}s)`;b.style.left=`${cue.start/total*100}%`;b.style.width=`${cue.duration/total*100}%`;b.style.top=`${Math.min(level,3)*23}px`;b.addEventListener('click',()=>{time=cue.start+.01;setPlaying(false);textEditor.open(cue.id);});blocks.append(timeline.decorate(b,{kind:'text',id:cue.id}));}
    blocks.style.height=`${Math.min(4,ends.length)*23}px`;lane.append(label,blocks);$('tracks').append(lane);}

  if(project.audio.speech.length||project.audio.music.track!=='none'){
    const lane=document.createElement('div');lane.className='track-lane text-track';const label=document.createElement('div');label.className='track-name';label.textContent=project.audio.muted?'SOUND · MUTED':'SOUND';
    const blocks=document.createElement('div');blocks.className='text-track-blocks';let rows=0;
    if(project.audio.music.track!=='none'){const music=document.createElement('button');music.className='text-beat music-beat';music.style.left=`${(project.audio.music.start??0)/total*100}%`;music.style.width=`${(project.audio.music.duration??Math.max(.1,total-(project.audio.music.start??0)))/total*100}%`;music.textContent=`Music · ${MUSIC_TRACKS.find(t=>t.id===project.audio.music.track)?.name??project.audio.music.track}`;music.onclick=()=>soundEditor.open();blocks.append(timeline.decorate(music,{kind:'music'}));rows++;}
    const ends:number[]=[];for(const cue of [...project.audio.speech].sort((a,b)=>a.start-b.start)){let level=ends.findIndex(t=>t<=cue.start);if(level<0)level=ends.length;ends[level]=cue.start+cue.duration;
      const clip=document.createElement('button');clip.className='text-beat audio-beat';clip.style.left=`${cue.start/total*100}%`;clip.style.width=`${cue.duration/total*100}%`;clip.style.top=`${(rows+Math.min(level,2))*23}px`;clip.textContent=`${cue.asset?'':'○ '}${cue.name}`;clip.title=`${cue.name} · ${cue.effect} · ${cue.start.toFixed(1)}s`;clip.onclick=()=>{time=cue.start;setPlaying(false);soundEditor.open(cue.id);};blocks.append(timeline.decorate(clip,{kind:'speech',id:cue.id}));}
    blocks.style.height=`${(rows+Math.min(3,ends.length))*23}px`;lane.append(label,blocks);$('tracks').append(lane);
  }

  if(project.audio.effects.length){
    const lane=document.createElement('div');lane.className='track-lane text-track';const label=document.createElement('div');label.className='track-name';label.textContent=project.audio.muted?'SOUND EFFECTS · MUTED':'SOUND EFFECTS';
    const blocks=document.createElement('div');blocks.className='text-track-blocks';const ends:number[]=[];
    for(const cue of [...project.audio.effects].sort((a,b)=>a.start-b.start)){let level=ends.findIndex(end=>end<=cue.start);if(level<0)level=ends.length;ends[level]=cue.start+cue.duration;
      const b=document.createElement('button');b.className='text-beat effect-beat';b.textContent=cue.name;b.title=`${cue.name} · ${cue.start.toFixed(2)}s`;b.style.left=`${cue.start/total*100}%`;b.style.width=`${cue.duration/total*100}%`;b.style.top=`${Math.min(level,2)*23}px`;b.onclick=()=>{time=cue.start;setPlaying(false);soundEditor.openEffects(cue.id);};blocks.append(timeline.decorate(b,{kind:'effect',id:cue.id}));}
    blocks.style.height=`${Math.min(3,ends.length)*23}px`;lane.append(label,blocks);$('tracks').append(lane);
  }

}
function renderUI() {
  if(!project.actors.some(a=>a.id===selectedActor)){selectedActor=project.actors[0].id;characterSelected=false;}
  if(!characterSelected){cameraSelection=true;clickToPlace=false;button('place-actor').setAttribute('aria-pressed','false');button('place-actor').textContent='Click to place';$('film').classList.remove('click-placement');}
  const a=actorTrack(), ai=project.actors.indexOf(a), items=cameraSelection?project.shots:a.beats;
  selected=Math.max(0,Math.min(selected,items.length-1));
  scene.selectionId=characterSelected?selectedActor:undefined;$('scene-name').textContent=(scenes.length>1?`Scene ${sceneIndex+1} · `:'')+sceneById.get(project.template)!.name;renderScenes();renderSetFiles();propsUI.render();
  castUI.render();
  const params=decodeCharacter(a.character,a.detail)??DEFAULT_PARAMS;
  importedActorSelected=!!params.imported;
  select('cast-head-style').value=characterSelected?params.headStyle??'':'';
  $('cast-head-note').textContent=!characterSelected?'Select a character to change their head style.'
    :params.imported?'Head styles are available for Ara characters only.'
    :params.headStyle&&!packHead(params.headStyle,params.gender>=0.5?'male':'female')?'Using Human. This style has no version for this body.':'';
  $('key-help').textContent=characterSelected?'Arrows: move · Ctrl/⌘ + arrows: turn / height · Esc: deselect':'Arrows: orbit · click a character to select';
  $<HTMLAnchorElement>('edit-character').href=`${BASE}app/#${new URLSearchParams({c:a.character,detail:a.detail})}`;
  renderTiming();
  const choices=select('timeline-selection');choices.replaceChildren();
  const shots=document.createElement('optgroup');shots.label='Camera';project.shots.forEach((s,i)=>shots.append(new Option(`${i+1}. ${s.shot} · ${s.duration}s`,`camera:${i}`)));choices.append(shots);
  for(const [i,actor]of project.actors.entries()){const group=document.createElement('optgroup');group.label=`${i+1} · ${actorName(actor)}`;actor.beats.forEach((b,j)=>group.append(new Option(`${j+1}. ${clipById.get(b.clip)!.name} · ${b.duration}s`,`${actor.id}:${j}`)));choices.append(group);}
  choices.value=`${cameraSelection?'camera':selectedActor}:${selected}`;
  renderTracks();$('beat-title').textContent=cameraSelection?`Camera shot ${selected+1}`:`Character ${ai+1} · action ${selected+1}`;$('shot-count').textContent=`${selected+1} of ${items.length}`;
  $('action-settings').hidden=cameraSelection;$('shot-settings').hidden=!cameraSelection;
  if(cameraSelection){const s=project.shots[selected];select('shot').value=s.shot;input('shot-duration').value=String(s.duration);select('shot-target').replaceChildren(new Option('Entire cast','all'));for(const [i,actor]of project.actors.entries())select('shot-target').append(new Option(`Character ${i+1} · ${actorName(actor)}`,actor.id));select('shot-target').value=s.target;}
  else{const b=a.beats[selected];const mounted=params.weapon!=='grenade'&&supportsWeaponAim(b.clip);$('weapon-action-settings').hidden=params.weapon==='none';select('beat-weapon-pose').value=b.weaponPose??'auto';for(const option of select('beat-weapon-pose').options)option.disabled=option.value!=='auto'&&option.value!=='hidden'&&(!mounted||option.value==='fire'&&!isFirearm(params.weapon));$('weapon-yaw-row').hidden=!mounted||b.weaponPose==='hidden';input('beat-weapon-yaw').value=String(b.weaponYaw??(RIDING_VEHICLES[b.clip]?defaultWeaponYaw(b.clip,b.vehicleSeat):0));$('weapon-pitch-row').hidden=!mounted||b.weaponPose==='hidden';input('beat-weapon-pitch').value=String(b.weaponPitch??0);renderAnimations();input('beat-duration').value=String(b.duration);input('movement').checked=b.move;const prop=stagePropFor(b.clip);$('show-prop-row').hidden=!prop;if(prop){$('show-prop-label').textContent=`Show ${STAGE_PROP_LABELS[prop].toLowerCase()}`;input('show-prop').checked=propSpan(a.beats,selected).every(x=>x.showProp!==false);}const shot=!!clipById.get(b.clip)?.wounds;$('show-blood-row').hidden=!shot;if(shot)input('show-blood').checked=b.showBlood!==false;const ride=VEHICLE_FOR_CLIP[b.clip];$('vehicle-action-settings').hidden=!ride&&!isAerialClip(b.clip);$('vehicle-link-settings').hidden=!ride;input('show-vehicle').checked=b.showVehicle??a.vehicle!=='none';$('helicopter-height-row').hidden=(!isFlightClip(b.clip)&&!isAerialClip(b.clip))||(b.vehicleSeat??'operator')!=='operator';input('helicopter-height').value=b.flightHeight===undefined?'':String(b.flightHeight);input('helicopter-height').placeholder=isAerialClip(b.clip)?'Auto · '+aerialStartHeight(b)+' m':'Auto · 3 m when moving';$('flight-height-label').textContent=isAerialClip(b.clip)?'Start height (m)':'Flight height (m)';$('flight-height-note').textContent=isAerialClip(b.clip)?'Descends to the next aerial action’s start height. Land parachute reaches ground at touchdown.':'Clear for automatic height. 0 stays grounded; a positive height takes off and lands across the flight sequence.';$('vehicle-speed-row').hidden=!ride||!b.move;input('vehicle-travel-speed').value=String(b.travelSpeed??(ride?Math.abs(studioTravel(b.clip)?.[2]??VEHICLE_SPEED[ride]):1));}
  if(!cameraSelection){renderVehicleLinks(a);const b=a.beats[selected];input('beat-face').value=b.face===undefined?'':String(b.face);select('beat-expression').value=b.expression??'';input('beat-hidden').checked=!!b.hidden;}
  $('blocking-title').textContent=characterSelected?`Character ${ai+1} placement`:'Character placement';for(const key of ['x','y','z','yaw']as const)input(`actor-${key}`).value=String(a[key]);select('blocking').value=castArrangement(project.actors);
  $('cast-staging').hidden=project.actors.length>2;
  $('blocking-hint').textContent=project.actors.length<2?'Add another character to arrange the cast.':`Moves and turns all ${project.actors.length} characters.`;
  $('equipment-title').textContent='Equipment';select('actor-weapon').value=params.weapon;select('actor-carry').value=params.carry;
  const currentBeat=a.beats[Math.min(selected,a.beats.length-1)],vehicle=VEHICLE_FOR_CLIP[currentBeat.clip],source=vehicleCatalog(project).get(vehicleKey(a,currentBeat)),shared=source&&source.actor.id!==a.id,vehicleStyle=source?decodeCharacter(source.actor.character,source.actor.detail)!.vehicleStyle:params.vehicleStyle;
  $('vehicle-appearance').hidden=!vehicle||(!shared&&!(currentBeat.showVehicle??a.vehicle!=='none'));
  for(const key of ['color','accentColor','seatColor']as const)input(`vehicle-${key}`).value=vehicleStyle[key];
  for(const key of ['finish','variant']as const)select(`vehicle-${key}`).value=vehicleStyle[key];
  {const bodies=vehicle?bodiesFor(vehicle):[],designs=vehicle?liveriesFor(vehicle,vehicleStyle):[];
   // Ara's model, its other bodies, imported cars standing in for it, and a way to import one.
   select('vehicle-body').replaceChildren(...(vehicle?vehicleModelChoices(vehicle).map(c=>new Option(c.label,c.value)):[]));select('vehicle-body').value=vehicle?vehicleModelValue(vehicle,vehicleStyle):'';$('vehicle-body-field').hidden=!bodies.length&&!(vehicle&&isCar(vehicle));button('import-car').hidden=!(import.meta.env.DEV&&vehicle&&isCar(vehicle));
   select('vehicle-livery').replaceChildren(...designs.map(d=>new Option(VEHICLE_LIVERY_LABELS[d],d)));select('vehicle-livery').value=vehicleStyle.livery??'none';$('vehicle-livery-field').hidden=!designs.length;
   input('vehicle-number').value=String(vehicleStyle.number??(vehicleStyle.body==='kart'?8:7));$('vehicle-number-field').hidden=!designs.length||vehicleStyle.livery!=='racing';}
  {const box=input('vehicle-delivery-box');box.checked=!!vehicleStyle.deliveryBox;$('vehicle-delivery-box-field').hidden=vehicle!=='motorcycle'||!!vehicleStyle.body;}
  const vehicleLabel=vehicle?vehicleName(vehicle,vehicleStyle):'';
  $('vehicle-note').textContent=vehicle?(shared?`${vehicleLabel} shared with ${actorName(source.actor)}. Appearance edits apply to the shared vehicle.`:`${vehicleLabel} follows this action. Visibility and travel are on the right.`):'Choose a riding or driving action to add its vehicle.';
  select('camera').value=project.camera;input('title').value=project.title;input('caption').checked=project.caption;$('stage').dataset.aspect=project.aspect;
  renderCameraControls();
  for(const aspect of ['landscape','portrait'])button(aspect).setAttribute('aria-pressed',String(project.aspect===aspect));
  const pending=pendingSpeech();$('speech-needed').hidden=!pending.length;$('speech-needed-copy').textContent=`${pending.length===1?'1 dialogue clip is':`${pending.length} dialogue clips are`} ready for a voice.`;
  textEditor.render();soundEditor.render();$('sound-readout').textContent=project.audio.muted?'Sound muted':hasSound(project)?'Sound on':'Silent film';lock();renderPosition();fitFilm();dirty=true;scheduleSessionSave();
}
/** Set while Assist builds a film: it shows each character's progress. */
let castProgress:((p:BuildProgress)=>void)|undefined;
/**
 * Characters imported in another browser (or removed from this one) can't open here: an Ara character stands in for
 * each, with its name and props, so the film still opens and plays.
 */
async function standIn(){
  const kept=new Set((await importedCharacters()).map(c=>c.id)),missing:string[]=[];
  for(const a of project.actors){
    const p=decodeCharacter(a.character,a.detail);if(!p?.imported||kept.has(p.imported))continue;
    const base=decodeCharacter(presetCode(CAST[1]),a.detail)!;missing.push(p.name||'An imported character');
    a.character=encodeCharacter({...base,name:p.name||base.name,weapon:p.weapon,carry:p.carry,vehicle:p.vehicle,vehicleStyle:p.vehicleStyle});
  }
  if(missing.length)notify(`${missing.join(' and ')} ${missing.length>1?'were':'was'} imported from a model file in another browser, so ${missing.length>1?'Ara characters stand':'an Ara character stands'} in. Open the model in the builder here and choose it in the cast to use it.`);
}
/** Built characters not in the open scene, kept so that moving between scenes doesn't rebuild them. */
const spareActors:StudioActor[]=[],actorRecipes=new Map<StudioActor,string>(),MAX_SPARE=8;
const recipeOf=(a:ActorTrack)=>`${a.detail}:${a.character}`;
async function syncActors() {
  await standIn();
  const next=new Map<string,StudioActor>(),made:StudioActor[]=[],free=[...scene.actors.values(),...spareActors];
  // Keep each character on the same track where possible, then reuse any free copy of the same recipe.
  for(const a of project.actors){const existing=scene.actors.get(a.id);if(existing&&actorRecipes.get(existing)===recipeOf(a)&&free.includes(existing)){free.splice(free.indexOf(existing),1);next.set(a.id,existing);}}
  for(const a of project.actors){if(next.has(a.id))continue;const i=free.findIndex(actor=>actorRecipes.get(actor)===recipeOf(a));if(i>=0)next.set(a.id,free.splice(i,1)[0]);}
  const todo=project.actors.filter(a=>!next.has(a.id));
  const report=(stage:string,fraction:number)=>castProgress?.({stage,fraction,items:project.actors.map(a=>({label:actorName(a),state:next.has(a.id)&&!todo.slice(made.length).includes(a)?'done':a===todo[made.length]?'active':'waiting'}))});
  try{
    for(const a of todo){
      const params=decodeCharacter(a.character,a.detail);if(!params)throw Error('The character recipe could not be opened.');
      const step=`${params.imported?'Opening':'Building'} ${actorName(a)} · ${made.length+1} of ${todo.length}`,share=(k:number,frac:number)=>.05+.85*(k+frac)/todo.length;
      $('loading-label').textContent=`Building character ${project.actors.indexOf(a)+1}…`;report(step,share(made.length,0));
      // Ara's characters are built from the recipe; imported ones open from this browser, with the recipe's props.
      const ch=await characterFor(params,engine,lib,(label,frac)=>{$('loading-label').textContent=label;report(step,share(made.length,frac??0));});
      const actor=new StudioActor(ch,file=>lib.textureUrl(file));made.push(actor);actorRecipes.set(actor,recipeOf(a));await actor.ready();next.set(a.id,actor);
    }
    if(todo.length)report('Placing the cast on the set',.95);
    const ordered=new Map(project.actors.map(a=>[a.id,next.get(a.id)!]));
    for(const actor of ordered.values()){const i=spareActors.indexOf(actor);if(i>=0)spareActors.splice(i,1);}
    await scene.setActors(ordered,project,actor=>{spareActors.push(actor);
      while(spareActors.length>MAX_SPARE){const old=spareActors.shift()!;actorRecipes.delete(old);old.dispose();}});
    builtRecipes.clear();for(const a of project.actors)builtRecipes.set(a.id,recipeOf(a));
  }catch(e){for(const actor of made)if(![...scene.actors.values()].includes(actor)){actorRecipes.delete(actor);actor.dispose();}throw e;}
}
/** Characters who sit use the set's furniture: move them onto the nearest free seat (part of the same edit). */
function seatCharacters(announce:boolean){
  const moved=seatCast(project,scene.seatsFor(project),new Map([...scene.actors].map(([id,a])=>{const track=project.actors.find(t=>t.id===id),at=track&&seatedAt(project,track);return [id,a.sitterFor(at?track.beats[at.index].clip:undefined)];})));
  if(!moved.length)return;
  project=parseProject(JSON.stringify(project));
  if(announce)notify(`${moved.map(id=>actorName(project.actors.find(a=>a.id===id)!)).join(' and ')} ${moved.length>1?'take':'takes'} the nearest seat in the set.`);
}
const needsBuild=()=>project.actors.length!==scene.actors.size||project.actors.some(a=>builtRecipes.get(a.id)!==`${a.detail}:${a.character}`);
/** A new set shows the loading state at once and is built after it paints, so picking a set never seems to hang. */
async function prepareSet(next:StudioProject){
  if(!scene.needsSet(next))return;
  loading=true;$('loading-label').textContent='Setting the scene…';$('loading-detail').textContent=sceneById.get(next.template)?.name??'';renderUI();
  await new Promise<void>(done=>requestAnimationFrame(()=>setTimeout(done,0)));
  try{await scene.prepareSet(next);}finally{loading=false;$('loading-label').textContent='Preparing your set…';$('loading-detail').textContent='Building your Ara character';}
}
async function apply(next: StudioProject, keepHistory=true) {
  if(loading||exporting)return false;
  let valid:StudioProject;try{valid=parseProject(JSON.stringify(next));}catch(e){notify((e as Error).message);renderUI();return false;}
  let applied=true;
  // An imported set is loaded before its scene shows, so seats and staging use it at once.
  if(valid.template!==project.template)announceMissingSet(valid.template);
  if(hasSet(valid.template)&&!loadedSet(valid.template)){loading=true;renderUI();try{await loadSet(valid.template);}catch(e){loading=false;notify(`That set couldn't load: ${(e as Error).message}`);renderUI();return false;}loading=false;}
  await prepareSet(valid);
  const previous=project;if(keepHistory)remember();project=valid;soundtrack.invalidate();time=Math.min(time,durationOf(project));setPlaying(false);
  if(needsBuild()){loading=true;renderUI();try{await syncActors();}catch(e){applied=false;project=previous;if(keepHistory)history.pop();notify(`Character unchanged: ${(e as Error).message}`);}finally{loading=false;}}
  if(applied)seatCharacters(true);
  const {width,height}=dimensions();scene.resize(width,height);renderUI();save();return applied;
}
function edit(fn:(p:StudioProject)=>void){if(!loading)countOnce('studio.edit');const next=structuredClone(project);fn(next);
  for(const actor of next.actors)if(project.actors.find(a=>a.id===actor.id)?.character!==actor.character)reconcileWeaponActions(actor);
  return apply(next);}
function undo(){if(loading||exporting||importing||placementBefore||timelineDragBefore||!history.length)return;
  const step=readHistoryEntry(history.pop()!);void applyFilm(step.scenes,step.index,false);}
/** Replaces every scene and opens one of them, building any characters it needs. */
async function applyFilm(list: StudioProject[], index = 0, keepHistory = true) {
  if(loading||exporting)return false;
  const before={scenes:film(),index:sceneIndex};if(keepHistory)remember();
  scenes=list;sceneIndex=Math.max(0,Math.min(list.length-1,index));
  if(await apply(list[sceneIndex],false))return true;
  setFilm(before.scenes,before.index);if(keepHistory)history.pop();renderUI();return false;
}
/** Opens another scene of the film for editing (or as playback reaches it). */
async function showScene(index: number, play = false) {
  if(exporting||index<0||index>=scenes.length)return;
  const keep=play;setFilm(film(),index);time=0;soundtrack.invalidate();if(!keep)setPlaying(false);else{playing=false;}
  selectedActor=project.actors[0].id;characterSelected=false;cameraSelection=true;selected=0;
  if(needsBuild()){loading=true;renderUI();try{await syncActors();}catch(e){notify((e as Error).message);}finally{loading=false;}}
  if(!keep)await prepareSet(project);
  seatCharacters(false);renderUI();save();if(keep)setPlaying(true);
}
/** A change to the film's scenes (adding, removing, reordering, naming): returns the scene to open afterwards. */
function editFilm(change:(list:StudioProject[])=>number|void){
  if(loading||exporting||importing||placementBefore||timelineDragBefore)return;
  const list=structuredClone(film()),open=change(list);void applyFilm(list,open??sceneIndex).then(ok=>{if(ok)selectSceneStart();});
}
function selectSceneStart(){time=0;selectedActor=project.actors[0].id;characterSelected=false;cameraSelection=true;selected=0;setPlaying(false);renderUI();}
/** A new scene in the same set with the same cast, standing where they were, and one wide shot. */
function addScene(duplicate:boolean,template?:SetId){return editFilm(list=>{if(list.length>=MAX_SCENES)return;const copy=duplicate?structuredClone(list[sceneIndex]):nextScene(list[sceneIndex]);if(template){copy.template=template;settleCast(copy);}if(duplicate&&copy.sceneName)copy.sceneName=`${copy.sceneName} (copy)`.slice(0,60);list.splice(sceneIndex+1,0,copy);return sceneIndex+1;});}
function nextScene(base:StudioProject):StudioProject{
  const fresh=structuredClone(base);
  // Each character carries on as the last scene left them: seated characters stay seated, the rest stand.
  fresh.actors=fresh.actors.map(a=>{const last=a.beats[a.beats.length-1]?.clip??'idle';return {...a,beats:[beat(['sit_down','sit_idle'].includes(last)?'sit_idle':'idle',3)]};});
  fresh.shots=[{id:beatId(),duration:3,shot:'wide',target:'all'}];
  fresh.texts=[];fresh.audio=defaultAudio();delete fresh.sceneName;delete fresh.transition;
  return fresh;
}
let scenesUI:ReturnType<typeof setupScenes>|undefined;
scenesUI=setupScenes({film:()=>film(),index:()=>sceneIndex,
  canEdit:()=>!loading&&!exporting&&!importing&&!placementBefore&&!timelineDragBefore,
  open:index=>void showScene(index),
  add:duplicate=>{if(!duplicate){openSetPicker('scene');return;}addScene(true);},
  remove:()=>editFilm(list=>{if(list.length<2)return;list.splice(sceneIndex,1);notify('Scene deleted. Undo brings it back.');return Math.min(sceneIndex,list.length-1);}),
  move:offset=>editFilm(list=>{const to=sceneIndex+offset;if(to<0||to>=list.length)return;[list[sceneIndex],list[to]]=[list[to],list[sceneIndex]];return to;}),
  rename:name=>void edit(p=>{const n=name.trim().slice(0,60);if(n)p.sceneName=n;else delete p.sceneName;}),
  transition:kind=>void edit(p=>{if(kind==='fade')p.transition='fade';else delete p.transition;}),
});
button('play-all').addEventListener('click',()=>{playAll=!playAll;lock();});
const timeline=timelineHandles(document.querySelector<HTMLElement>('.timeline-scroll')!,{
  project:()=>project,canEdit:()=>!loading&&!exporting&&!importing&&!placementBefore&&!timelineDragBefore&&!document.querySelector('dialog[open]'),
  begin:ref=>{timelineDragBefore=JSON.stringify(project);setPlaying(false);scene.freezeCamera=true;
    if(ref.kind==='camera'||ref.kind==='action'){cameraSelection=ref.kind==='camera';characterSelected=ref.kind==='action';selected=ref.index;if(ref.kind==='action')selectedActor=ref.actor;}
    renderUI();
  },
  preview:(next,ref)=>{project=next;time=Math.min(time,durationOf(project));if(ref.kind==='camera'||ref.kind==='action')selected=ref.index;dirty=true;renderTiming();renderTracks();renderPosition();
    const timing=clipWindow(project,ref);if(ref.kind==='camera')input('shot-duration').value=String(Number(timing.duration.toFixed(3)));else if(ref.kind==='action')input('beat-duration').value=String(Number(timing.duration.toFixed(3)));
    $('key-help').textContent=`${timing.start.toFixed(2)}s – ${(timing.start+timing.duration).toFixed(2)}s · ${timing.duration.toFixed(2)}s · Esc: cancel`;
    for(const b of $('tracks').querySelectorAll<HTMLButtonElement>('button'))b.disabled=true;
  },
  end:cancelled=>{const before=timelineDragBefore;timelineDragBefore=undefined;scene.freezeCamera=false;if(!before)return;
    if(cancelled)project=JSON.parse(before)as StudioProject;
    else if(JSON.stringify(project)!==before){remember(JSON.parse(before) as StudioProject);soundtrack.invalidate();}
    time=Math.min(time,durationOf(project));renderUI();save();
  },error:notify,
});
input('scene-search').placeholder=`Search ${SETS.length} sets…`;
for(const c of SCENE_CATEGORIES)select('scene-category').append(new Option(c,c));
input('scene-search').addEventListener('input',renderScenes);
onSetsChange(()=>{input('scene-search').placeholder=`Search ${SETS.length} sets…`;renderScenes();renderSetFiles();});
/** Shows the set import row: and, when the film's set is imported, a way to remove it. */
function renderSetFiles(){const id=project.template,ours=hasSet(id);button('remove-set').hidden=!ours;if(ours)button('remove-set').textContent=`Remove “${sceneById.get(id)!.name}”`;}
/** Says when the film's set isn't in this browser (it was imported elsewhere, or removed). */
function announceMissingSet(id:SetId){if(isMissingSet(id))notify(`This film uses the set “${sceneById.get(id)!.name}” (${id}), which isn't in this browser. Import its set file to see it.`);}
async function importSets(files:readonly File[]){
  const sets=files.filter(f=>/\.glb$/i.test(f.name));
  if(!sets.length){notify('Choose a set file (.glb) to import.');return;}
  if(loading||exporting||importing)return;
  importing=true;lock();
  try{
    for(const file of sets){
      notify(`Importing ${file.name}…`);
      const set=await importSetFile(file);scene.invalidateSet(set.id);
      await edit(p=>{p.template=set.id;settleCast(p);});
      $('set-list').querySelector(`[data-set="${set.id}"]`)?.scrollIntoView({block:'nearest'});
      notify(set.replaced?`Updated “${set.name}” to ${set.release}.`:`Imported “${set.name}” ${set.release} by ${set.author}. It's kept in this browser.`);
    }
  }catch(e){notify((e as Error).message);}
  finally{importing=false;renderUI();}
}
button('import-set').addEventListener('click',()=>input('set-file').click());
input('set-file').addEventListener('change',()=>{const files=[...input('set-file').files??[]];input('set-file').value='';void importSets(files);});
button('remove-set').addEventListener('click',async()=>{
  const id=project.template,name=sceneById.get(id)?.name;if(!hasSet(id)||!confirm(`Remove the set “${name}” from this browser? Films that use it keep it, and show a plain stage until you import it again.`))return;
  await removeSet(id);scene.invalidateSet(id);dirty=true;renderUI();notify(`Removed “${name}”.`);
});
// A set file dropped on the set list imports it.
const library=document.querySelector<HTMLElement>('.library')!;
library.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('Files')){e.preventDefault();library.classList.add('dropping');}});
library.addEventListener('dragleave',e=>{if(!library.contains(e.relatedTarget as Node))library.classList.remove('dropping');});
library.addEventListener('drop',e=>{library.classList.remove('dropping');if(!e.dataTransfer?.files.length)return;e.preventDefault();void importSets([...e.dataTransfer.files]);});select('scene-category').addEventListener('change',renderScenes);
$('set-list').addEventListener('keydown',e=>{if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const cards=[...$('set-list').querySelectorAll<HTMLButtonElement>('.set-tile')],columns=Math.max(1,getComputedStyle($('set-list')).gridTemplateColumns.split(' ').length),step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[e.key as 'ArrowLeft']??0;const at=cards.indexOf(document.activeElement as HTMLButtonElement),to=e.key==='Home'?0:e.key==='End'?cards.length-1:Math.max(0,Math.min(cards.length-1,at+step));cards.forEach((b,i)=>b.tabIndex=i===to?0:-1);cards[to]?.focus();});
// The set picker: the current set opens it; it shows the chosen set and puts the search in reach.
button('set-current').addEventListener('click',()=>openSetPicker('set'));
/** Opens the set picker: to change this scene's set, or to choose the set of a new scene after it. */
function openSetPicker(mode:'set'|'scene'){const picker=$<HTMLDialogElement>('set-picker');if(picker.open)return;pickerMode=mode;
  $('set-picker-title').textContent=mode==='scene'?'Choose the next scene’s set':'Choose a set';$('set-picker-hint').textContent=mode==='scene'?'The new scene follows this one, with the same cast.':'Changing the set keeps your characters, actions and dialogue.';
  picker.showModal();const active=$('set-list').querySelector<HTMLButtonElement>('.set-tile.active');if($('set-list').querySelector('.set-list-heading'))$('set-list').scrollTop=0;else active?.scrollIntoView({block:'center'});(matchMedia('(pointer:fine)').matches?input('scene-search'):active??input('scene-search')).focus({preventScroll:true});}
let pickerMode:'set'|'scene'='set';
button('close-set-picker').addEventListener('click',()=>$<HTMLDialogElement>('set-picker').close());
$('set-picker').addEventListener('click',e=>{if(e.target===e.currentTarget)$<HTMLDialogElement>('set-picker').close();});
select('timeline-selection').addEventListener('change',()=>{const [id,index]=select('timeline-selection').value.split(':');cameraSelection=id==='camera';if(!cameraSelection)selectedActor=id;characterSelected=!cameraSelection;selected=Number(index);const items=cameraSelection?project.shots:actorTrack().beats;time=items.slice(0,selected).reduce((sum,b)=>sum+b.duration,0);setPlaying(false);renderUI();});
/** The category menu: Ara's groups, then one per content pack (kept when the chosen one is still there). */
function fillAnimationCategories(){const menu=select('animation-category'),chosen=menu.value;menu.replaceChildren(new Option('All animations',''),...animationFilters().map(c=>new Option(c,c)));menu.value=animationFilters().includes(chosen)?chosen:'';}
fillAnimationCategories();
onClipsChange(()=>{fillAnimationCategories();renderAnimations();});
/** Packs used by the open film, which can't be removed while it uses them. */
const packsInUse=()=>[...new Set(film().flatMap(s=>s.actors.flatMap(a=>{
  const params=decodeCharacter(a.character,a.detail);
  return [...a.beats.map(b=>b.clip),...(params?packCharacterItems(params):[])].map(id=>splitItemId(id)?.pack);
})).filter((id):id is string=>!!id))];
for(const id of ['animation-packs','cast-head-import'])button(id).addEventListener('click',()=>openPacks({inUse:packsInUse}));

function fillHeadStyles(){
  const styles=packHeads(),menu=select('cast-head-style'),previous=menu.value;
  menu.replaceChildren(new Option('Human',''),...styles.map(s=>new Option(`${s.name} · ${s.pack.name}`,s.id)));
  if(styles.some(s=>s.id===previous))menu.value=previous;
  button('cast-head-lantern').hidden=styles.length>0;
}
fillHeadStyles();
onPacksChange(fillHeadStyles);
function changeHeadStyle(actorId:string,headStyle?:string){
  return edit(p=>{
    const actor=p.actors.find(a=>a.id===actorId)!;
    const params=decodeCharacter(actor.character,actor.detail)!;
    actor.character=encodeCharacter({...params,headStyle,headShapes:undefined,headHair:undefined,headFace:undefined,headColors:undefined});
  });
}
select('cast-head-style').addEventListener('change',()=>void changeHeadStyle(selectedActor,select('cast-head-style').value||undefined));
button('cast-head-lantern').addEventListener('click',async()=>{
  const actorId=selectedActor;
  importing=true;setPlaying(false);lock();
  $('cast-head-note').textContent='Loading Lantern…';
  try{
    const style=await loadLantern();
    await changeHeadStyle(actorId,style);
  }
  catch(error){notify((error as Error).message);}
  finally{importing=false;renderUI();saveSession();}
});
input('animation-search').addEventListener('input',renderAnimations);select('animation-category').addEventListener('change',renderAnimations);
/** Characters imported in the builder, kept in this browser (listed again when the page comes back into view). */
const listYours=()=>void importedCharacters().then(list=>{const changed=JSON.stringify(list)!==JSON.stringify(yours);yours=list;if(changed&&!loading)renderUI();});
listYours();window.addEventListener('focus',listYours);
input('custom-character-file').addEventListener('change',async()=>{
  const file=input('custom-character-file').files?.[0];if(!file||loading||exporting||importing)return;
  importing=true;setPlaying(false);lock();
  try{
    if(project.actors.length>=MAX_ACTORS)throw Error(`A film supports up to ${MAX_ACTORS} characters.`);
    if(file.size>100_000)throw Error('Use character settings smaller than 100 KB.');
    const params=readCharacterSettings(await file.text(),lib.catalog);
    if(await edit(p=>{const a=addCastActor(p,{code:encodeCharacter(params),detail:params.detail});if(a){selectedActor=a.id;characterSelected=true;selected=0;cameraSelection=false;}}))notify(`Added ${params.name||'your custom character'} to the cast.`);
  }catch(error){notify((error as Error).message);}finally{input('custom-character-file').value='';importing=false;renderUI();saveSession();}
});
/** Takes a character out of this scene; their shots follow the whole cast and their lines go to the narrator. */
async function removeActor(removed:string){
  if(project.actors.length<=1)return;
  const name=actorName(project.actors.find(a=>a.id===removed)!).replace(/^The /,'');
  if(await edit(p=>{if(p.actors.length<=1)return;p.actors=p.actors.filter(a=>a.id!==removed);for(const s of p.shots)if(s.target===removed)s.target='all';p.texts=p.texts.filter(c=>c.anchor==='screen'||resolveTextActor(c.anchor)!==removed);for(const c of p.audio.speech)if(c.actor!=='narrator'&&resolveSpeechActor(c.actor)===removed)c.actor='narrator';for(const c of p.audio.effects)if(c.actor===removed)delete c.actor;selectedActor=p.actors[0].id;characterSelected=true;selected=0;cameraSelection=false;}))notify(`Removed ${name}. Undo brings them back.`);
}
for(const key of ['x','y','z','yaw']as const)input(`actor-${key}`).addEventListener('change',()=>void edit(p=>p.actors.find(a=>a.id===selectedActor)![key]=Number(input(`actor-${key}`).value)));
select('blocking').addEventListener('change',async()=>{
  const value=select('blocking').value as Arrangement;if(project.actors.length!==2||!ARRANGEMENTS.includes(value))return;
  // Handshake also ends both timelines with the handshake, starting together.
  try{if(!await edit(p=>{arrangeCast(p.actors,value);if(value==='handshake')addHandshake(p.actors);}))return;}catch(e){notify((e as Error).message);renderUI();return;}
  notify(castArrangement(project.actors)===value?`${ARRANGEMENT_LABELS[value]} applied to all ${project.actors.length} characters.`:'Cast placement updated. Seated characters use the set’s seats.');
});
button('undo').addEventListener('click',undo);button('play').addEventListener('click',()=>setPlaying(!playing));button('restart').addEventListener('click',()=>{time=0;if(playing)setPlaying(true);dirty=true;renderPosition();});
button('repeat').addEventListener('click',()=>{repeat=!repeat;button('repeat').classList.toggle('on',repeat);button('repeat').setAttribute('aria-pressed',String(repeat));});
input('scrub').addEventListener('input',()=>{setPlaying(false);time=Number(input('scrub').value);dirty=true;renderPosition();});
select('action').addEventListener('change',()=>{const clip=select('action').value;if(!clipById.has(clip))return;void edit(p=>applyClip(p.actors.find(a=>a.id===selectedActor)!,selected,clip));});
/** Gives an action another animation, with the length, travel and props that animation needs. */
function applyClip(actor:ActorTrack,index:number,clip:string){
  const b=actor.beats[index];const priorModel=VEHICLE_FOR_CLIP[b.clip];b.clip=clip;const chosen=clipById.get(b.clip)!;if(chosen.vehicleTransition||forcedTravel(b.clip))b.duration=chosen.duration;
  // A one-off animation plays in full: its action takes the animation's own length (up to 12 s, within the film's limit). Loops keep the length set.
  else if(!chosen.loop){const a=actor,room=MAX_DURATION-(trackDuration(a)-b.duration);b.duration=Math.max(.1,Math.min(12,room,Math.round(chosen.duration*100)/100));}b.move=forcedTravel(b.clip);delete b.travelSpeed;delete b.flightHeight;delete b.showVehicle;if(!stagePropFor(b.clip))delete b.showProp;delete b.weaponPose;delete b.weaponYaw;delete b.weaponPitch;if(priorModel!==VEHICLE_FOR_CLIP[b.clip]){delete b.vehicleId;delete b.vehicleSeat;}const a=actor;a.vehicle='auto';
  // A phone call, sweeping, a lift and so on bring their item when the character carries nothing.
  const need=carryNeeded(b.clip);if(need&&decodeCharacter(a.character,a.detail)?.carry==='none')a.character=equipActor(a,'carry',need);
}
input('beat-duration').addEventListener('change',()=>void edit(p=>p.actors.find(a=>a.id===selectedActor)!.beats[selected].duration=Number(input('beat-duration').value)));
button('clip-length').addEventListener('click',()=>void edit(p=>{const b=p.actors.find(a=>a.id===selectedActor)!.beats[selected];b.duration=Math.min(12,clipById.get(b.clip)!.duration);}));
select('beat-weapon-pose').addEventListener('change',()=>void edit(p=>{const b=p.actors.find(a=>a.id===selectedActor)!.beats[selected],value=select('beat-weapon-pose').value;if(value==='auto')delete b.weaponPose;else b.weaponPose=value as WeaponPose;}));
input('beat-weapon-yaw').addEventListener('change',()=>void edit(p=>{p.actors.find(a=>a.id===selectedActor)!.beats[selected].weaponYaw=Number(input('beat-weapon-yaw').value);}));
input('show-prop').addEventListener('change',()=>void edit(p=>{const a=p.actors.find(a=>a.id===selectedActor)!;for(const b of propSpan(a.beats,selected))b.showProp=input('show-prop').checked;}));
input('show-blood').addEventListener('change',()=>void edit(p=>{p.actors.find(a=>a.id===selectedActor)!.beats[selected].showBlood=input('show-blood').checked;}));
for(const id of EXPRESSIONS)select('beat-expression').append(new Option(id[0].toUpperCase()+id.slice(1),id));
input('beat-face').addEventListener('change',()=>void edit(p=>{const b=p.actors.find(a=>a.id===selectedActor)!.beats[selected],v=input('beat-face').value.trim();if(v===''||!Number.isFinite(Number(v)))delete b.face;else b.face=((Number(v)%360)+540)%360-180;}));
select('beat-expression').addEventListener('change',()=>void edit(p=>{const b=p.actors.find(a=>a.id===selectedActor)!.beats[selected],v=select('beat-expression').value;if(v)b.expression=v as Expression;else delete b.expression;}));
input('beat-hidden').addEventListener('change',()=>void edit(p=>{const b=p.actors.find(a=>a.id===selectedActor)!.beats[selected];if(input('beat-hidden').checked)b.hidden=true;else delete b.hidden;}));
input('show-vehicle').addEventListener('change',()=>void edit(p=>{p.actors.find(a=>a.id===selectedActor)!.beats[selected].showVehicle=input('show-vehicle').checked;}));
input('vehicle-travel-speed').addEventListener('change',()=>void edit(p=>{p.actors.find(a=>a.id===selectedActor)!.beats[selected].travelSpeed=Number(input('vehicle-travel-speed').value);}));
input('helicopter-height').addEventListener('change',()=>void edit(p=>{const b=p.actors.find(a=>a.id===selectedActor)!.beats[selected];if(input('helicopter-height').value.trim()==='')delete b.flightHeight;else b.flightHeight=Number(input('helicopter-height').value);}));
select('beat-vehicle').addEventListener('change',()=>{
 const id=select('beat-vehicle').value||undefined,source=id?vehicleCatalog(project).get(id):undefined,guest=source&&source.actor.id!==selectedActor,free=id&&guest?availableVehicleSeats(project,selectedActor,selected,id):[];
 if(guest&&!free.length){notify('All passenger seats are occupied during this sequence. Choose another vehicle or change the timing.');renderUI();return;}
 void edit(p=>assignVehicle(p,selectedActor,selected,id,guest?free[0]:'operator'));
});
select('beat-vehicle-seat').addEventListener('change',()=>void edit(p=>assignVehicle(p,selectedActor,selected,select('beat-vehicle').value||undefined,select('beat-vehicle-seat').value as VehicleSeat)));
input('movement').addEventListener('change',()=>void edit(p=>p.actors.find(a=>a.id===selectedActor)!.beats[selected].move=input('movement').checked));
select('shot').addEventListener('change',()=>void edit(p=>p.shots[selected].shot=select('shot').value as typeof p.shots[number]['shot']));
select('shot-target').addEventListener('change',()=>void edit(p=>p.shots[selected].target=select('shot-target').value));
input('shot-duration').addEventListener('change',()=>void edit(p=>p.shots[selected].duration=Number(input('shot-duration').value)));
input('shot-custom-camera').addEventListener('change',()=>{seekSelectedShot();void edit(p=>{const shot=p.shots[selected];if(input('shot-custom-camera').checked){shot.view=structuredClone(p.view);shot.camera=p.camera;}else{delete shot.view;delete shot.camera;}});});
for(const key of ['azimuth','elevation','zoom']as const)input(`shot-${key}`).addEventListener('change',()=>{seekSelectedShot();void edit(p=>{const shot=p.shots[selected];shot.view={...(shot.view??p.view),[key]:Number(input(`shot-${key}`).value)};});});
select('shot-camera').addEventListener('change',()=>{seekSelectedShot();void edit(p=>p.shots[selected].camera=select('shot-camera').value as typeof p.camera);});
select('camera').addEventListener('change',()=>void edit(p=>p.camera=select('camera').value as typeof p.camera));
for(const aspect of ['landscape','portrait']as const)button(aspect).addEventListener('click',()=>void edit(p=>p.aspect=aspect));
input('title').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();input('title').blur();}});
input('title').addEventListener('blur',()=>titleEditing=false);input('title').addEventListener('input',()=>{if(loading||exporting)return;if(!titleEditing){remember();titleEditing=true;}project.title=input('title').value.slice(0,60);save();lock();dirty=true;});
input('caption').addEventListener('change',()=>void edit(p=>p.caption=input('caption').checked));
button('view-reset').addEventListener('click',()=>void edit(p=>{const shot=shotAt(p,time).shot;if(shot.view||shot.camera)shot.view={azimuth:0,elevation:0,zoom:1};else p.view={azimuth:0,elevation:0,zoom:1};}));
/** The Walk to… button: waiting for a click on the floor, changing this action's route, or adding a walk. */
function renderWalkTo(b=actorTrack().beats[Math.min(selected,actorTrack().beats.length-1)]){
  const routed=!!b.path&&selected>0;
  button('walk-to').textContent=walkPicking?(driveAfter(b)?'Click the road…':'Click the floor…'):routed?'Change where it goes…':driveAfter(b)?'Drive to a spot…':'Walk to a spot…';
  button('walk-to').setAttribute('aria-pressed',String(walkPicking));$('film').classList.toggle('walk-picking',walkPicking);
  button('walk-to').title=driveAfter(b)?'Then click where the vehicle should go: it drives there along the roads and round anything in the way, then stops':'Then click the floor: the character walks there round the furniture, standing up first if seated';
  scene.routes=characterSelected&&!loading?routeLines(project,actorTrack().id,cameraSelection?-1:selected,fittedSpatialBodies(scene.actors)):[];
  scene.routeOccluders=scene.routes.length?sceneMap(project).obstacles:[];
}
function stopWalkPicking(){if(!walkPicking)return;walkPicking=false;renderWalkTo();}
button('walk-to').addEventListener('click',()=>{
  walkPicking=!walkPicking;if(walkPicking){clickToPlace=false;button('place-actor').setAttribute('aria-pressed','false');button('place-actor').textContent='Click to place';$('film').classList.remove('click-placement');setPlaying(false);notify(driveAfter(actorTrack().beats[selected])?'Click where the vehicle should drive to. Esc cancels.':'Click the floor where the character should walk to. Esc cancels.');}
  renderWalkTo();
});
// Runs before the camera's own pointer handling, so the click picks a spot rather than orbiting or selecting.
scene.canvas.addEventListener('pointerdown',e=>{
  if(!walkPicking||e.button!==0||loading||exporting||importing)return;
  e.stopImmediatePropagation();e.preventDefault();walkPicking=false;
  const point=scene.groundPoint(e.clientX,e.clientY,actorTrack().y),track=actorTrack(),b=track.beats[selected],replace=!!b.path&&selected>0;
  if(!point){renderWalkTo();notify('Click the floor of the set.');return;}
  const draft=structuredClone(project);let result;
  if(driveAfter(b)){
    // A routed drive is planned again from the start of the drive it belongs to.
    let first=selected;if(replace&&isRoadDrive(b.clip))while(first>0&&track.beats[first-1].clip===b.clip&&track.beats[first-1].path)first--;
    result=driveTo(draft,track.id,replace?first-1:selected,point,fittedSpatialBodies(scene.actors),replace);
  }else result=walkTo(draft,track.id,replace?selected-1:selected,point,fittedSpatialBodies(scene.actors),replace);
  notify(result.message);
  if(!result.ok){renderWalkTo();return;}
  void edit(p=>{p.actors=draft.actors;selected=result.index!;});
},{capture:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&walkPicking){e.preventDefault();e.stopPropagation();stopWalkPicking();}},{capture:true});
function clearSelection(){
  if(!characterSelected)return false;
  stopWalkPicking();
  characterSelected=false;cameraSelection=true;selected=shotAt(project,time).index;clickToPlace=false;
  button('place-actor').setAttribute('aria-pressed','false');button('place-actor').textContent='Click to place';$('film').classList.remove('click-placement');
  renderUI();return true;
}
button('deselect-actor').addEventListener('click',()=>clearSelection());
$('stage').addEventListener('pointerdown',e=>{if(e.target!==scene.canvas&&!loading&&!exporting&&!importing&&!placementBefore&&!timelineDragBefore)clearSelection();});
function fitFilm(){
  const stage=$('stage'),frame=stage.querySelector<HTMLElement>('.film-frame')!,style=getComputedStyle(stage);
  const width=stage.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight),height=stage.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom),ratio=project.aspect==='landscape'?16/9:9/16;
  if(width>0&&height>0){const w=Math.min(width,height*ratio);frame.style.width=`${w}px`;frame.style.height=`${w/ratio}px`;}
}
new ResizeObserver(fitFilm).observe($('stage'));addEventListener('resize',fitFilm);
function setWide(wide:boolean,persist=true){
  document.querySelector('.workspace')!.classList.toggle('wide',wide);
  button('expand-view').setAttribute('aria-pressed',String(wide));button('expand-view').innerHTML=wide?'Show editor <span aria-hidden="true">⤡</span>':'Expand <span aria-hidden="true">⤢</span>';
  try{if(persist)localStorage.setItem('ara.studio.wide',wide?'1':'0');}catch{ /* The layout choice is a convenience. */ }
}
// Drag the handle between preview and timeline; the split is remembered.
{
  const handle=$('timeline-resizer'),director=document.querySelector<HTMLElement>('.director')!,timeline=document.querySelector<HTMLElement>('.timeline')!;
  const setMax=(px?:number)=>{
    if(px===undefined){director.style.removeProperty('--timeline-max');try{localStorage.removeItem('ara.studio.timeline');}catch{ /* Optional. */ }return;}
    const max=Math.max(90,Math.min(director.clientHeight-260,px));director.style.setProperty('--timeline-max',`${Math.round(max)}px`);
    try{localStorage.setItem('ara.studio.timeline',String(Math.round(max)));}catch{ /* Optional. */ }
  };
  handle.addEventListener('pointerdown',e=>{
    e.preventDefault();handle.setPointerCapture(e.pointerId);handle.classList.add('dragging');
    const startY=e.clientY,start=timeline.getBoundingClientRect().height;
    const move=(m:PointerEvent)=>setMax(start+startY-m.clientY);
    const up=()=>{handle.classList.remove('dragging');handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',up);handle.removeEventListener('pointercancel',up);};
    handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',up);handle.addEventListener('pointercancel',up);
  });
  handle.addEventListener('dblclick',()=>setMax());
  // Fade the bottom edge while more rows are hidden below.
  const rows=document.querySelector<HTMLElement>('.timeline-scroll')!,hint=()=>rows.classList.toggle('more',rows.scrollTop+rows.clientHeight<rows.scrollHeight-2);
  rows.addEventListener('scroll',hint);new ResizeObserver(hint).observe(rows);new MutationObserver(hint).observe(rows,{childList:true,subtree:true});
  handle.addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();e.stopPropagation();setMax(timeline.getBoundingClientRect().height+(e.key==='ArrowUp'?30:-30));}});
  try{const saved=Number(localStorage.getItem('ara.studio.timeline'));if(saved>0)director.style.setProperty('--timeline-max',`${saved}px`);}catch{ /* Default split. */ }
}
// Character-only controls explain how to select someone instead of silently ignoring clicks.
const SELECT_FIRST='Select a character first: click them in the preview, or choose one under The cast.';
for(const id of ['equipment-settings','actor-placement-settings']){
  const section=$(id),heading=section.querySelector('h2')!,hint=document.createElement('p'),guard=document.createElement('button');
  hint.className='select-first-hint';hint.textContent='Select a character to change this.';heading.after(hint);
  guard.type='button';guard.className='select-first';guard.title=SELECT_FIRST;guard.setAttribute('aria-label',SELECT_FIRST);section.append(guard);
  guard.addEventListener('click',()=>{
    hint.textContent=SELECT_FIRST;hint.classList.remove('urgent');void hint.offsetWidth;hint.classList.add('urgent');
    const cast=$('cast-roster');cast.classList.remove('attention');void cast.offsetWidth;cast.classList.add('attention');setTimeout(()=>cast.classList.remove('attention'),1700);notify(SELECT_FIRST);
  });
}
button('expand-view').addEventListener('click',()=>setWide(button('expand-view').getAttribute('aria-pressed')!=='true'));
try{if(localStorage.getItem('ara.studio.wide')==='1')setWide(true);}catch{ /* Default layout. */ }
button('place-actor').addEventListener('click',()=>{clickToPlace=!clickToPlace;button('place-actor').setAttribute('aria-pressed',String(clickToPlace));button('place-actor').textContent=clickToPlace?'Click a spot…':'Click to place';$('film').classList.toggle('click-placement',clickToPlace);});
for(const id of WEAPONS)select('actor-weapon').append(new Option(WEAPON_LABELS[id],id));
for(const id of CARRIED)select('actor-carry').append(new Option(CARRY_LABELS[id],id));
for(const key of ['color','accentColor','seatColor','finish','variant']as const){
  const control=$<HTMLInputElement|HTMLSelectElement>(`vehicle-${key}`);
  control.addEventListener('change',()=>void edit(p=>{const selectedTrack=p.actors.find(a=>a.id===selectedActor)!,b=selectedTrack.beats[Math.min(selected,selectedTrack.beats.length-1)],a=vehicleCatalog(p).get(vehicleKey(selectedTrack,b))?.actor??selectedTrack,params=decodeCharacter(a.character,a.detail)!;params.vehicleStyle={...params.vehicleStyle,[key]:control.value}as VehicleStyle;a.character=encodeCharacter(params);}));
}
/** Model, design and race number edit the vehicle this beat rides, or the shared vehicle it boards. */
const editVehicleStyle=(change:(style:VehicleStyle,model:NonNullable<typeof VEHICLE_FOR_CLIP[string]>)=>VehicleStyle)=>void edit(p=>{const selectedTrack=p.actors.find(a=>a.id===selectedActor)!,b=selectedTrack.beats[Math.min(selected,selectedTrack.beats.length-1)],model=VEHICLE_FOR_CLIP[b.clip];if(!model)return;const a=vehicleCatalog(p).get(vehicleKey(selectedTrack,b))?.actor??selectedTrack,params=decodeCharacter(a.character,a.detail)!;params.vehicleStyle=change(params.vehicleStyle,model);a.character=encodeCharacter(params);});
select('vehicle-body').addEventListener('change',()=>{const value=select('vehicle-body').value;editVehicleStyle((style,model)=>vehicleStyleForModel(model,value,style));});
// Ara's own cars, made in Blender (studio-props/): imported while developing (the button shows in dev builds only).
button('import-car').addEventListener('click',()=>input('car-file').click());
input('car-file').addEventListener('change',()=>{const file=input('car-file').files?.[0];input('car-file').value='';
  void importChosenProp(file,notify).then(id=>{if(id)editVehicleStyle((style,model)=>vehicleStyleForModel(model,`prop:${id}`,style));});});
select('vehicle-livery').addEventListener('change',()=>editVehicleStyle(style=>{const next={...style},value=select('vehicle-livery').value;if(value==='none')delete next.livery;else next.livery=value as VehicleStyle['livery'];return next;}));
input('vehicle-delivery-box').addEventListener('change',()=>editVehicleStyle(style=>({...style,deliveryBox:input('vehicle-delivery-box').checked})));
input('vehicle-number').addEventListener('change',()=>editVehicleStyle(style=>{const n=Math.round(Number(input('vehicle-number').value));return Number.isFinite(n)&&n>=0&&n<100?{...style,number:n}:style;}));
for(const [id,slot]of [['actor-weapon','weapon'],['actor-carry','carry']]as const)select(id).addEventListener('change',()=>void edit(p=>{const a=p.actors.find(a=>a.id===selectedActor)!;a.character=equipActor(a,slot,select(id).value);}));
orbitControls($<HTMLCanvasElement>('film'),()=>shotAt(project,time).shot.view??project.view,()=>!loading&&!exporting&&!importing&&!timelineDragBefore,()=>{remember();setPlaying(false);},v=>{const shot=shotAt(project,time).shot;if(shot.view||shot.camera)shot.view=v;else project.view=v;dirty=true;renderCameraControls();},()=>{lock();save();},{
  pick:(x,y)=>{setPlaying(false);frame();scene.render(project,time);return scene.pickActor(x,y);},
  select:id=>{characterSelected=true;selectedActor=id;cameraSelection=false;selected=timelineAt(project,time,actorTrack()).index;setPlaying(false);renderUI();},
  selected:()=>{if(!characterSelected)return;const a=actorTrack(),rendered=scene.actors.get(a.id);if(!rendered)return;const position=rendered.stagePosition,p=position.clone().project(scene.camera),r=scene.canvas.getBoundingClientRect();return{id:a.id,x:a.x,y:a.y,z:a.z,worldX:position.x,worldZ:position.z,screenX:r.left+(p.x+1)*r.width/2,screenY:r.top+(1-p.y)*r.height/2};},
  deselect:clearSelection,
  nudge:(key,modified)=>{
    if(!characterSelected)return false;
    if(!placementBefore){placementBefore=JSON.stringify(project);scene.freezeCamera=true;setPlaying(false);lock();}
    const a=actorTrack();
    if(modified){if(key==='ArrowLeft'||key==='ArrowRight')a.yaw=((a.yaw+(key==='ArrowLeft'?-5:5)+540)%360)-180;else a.y=Math.round(Math.max(0,Math.min(3,a.y+(key==='ArrowUp'?.05:-.05)))*1000)/1000;}
    else{const m=scene.camera.matrixWorld.elements,length=Math.hypot(m[8],m[10])||1;
      const dx=key==='ArrowLeft'?-m[0]:key==='ArrowRight'?m[0]:key==='ArrowUp'?-m[8]/length:m[8]/length;
      const dz=key==='ArrowLeft'?-m[2]:key==='ArrowRight'?m[2]:key==='ArrowUp'?-m[10]/length:m[10]/length;
      a.x=Math.max(-STAGE_LIMIT,Math.min(STAGE_LIMIT,a.x+dx*.1));a.z=Math.max(-STAGE_LIMIT,Math.min(STAGE_LIMIT,a.z+dz*.1));}
    for(const field of ['x','y','z','yaw']as const)input(`actor-${field}`).value=String(Number(a[field].toFixed(3)));dirty=true;return true;
  },
  point:(x,y,elevation)=>scene.groundPoint(x,y,elevation),clickToPlace:()=>clickToPlace,
  begin:()=>{placementBefore=JSON.stringify(project);scene.freezeCamera=true;setPlaying(false);lock();},
  move:(x,z)=>{const a=actorTrack();a.x=Math.max(-STAGE_LIMIT,Math.min(STAGE_LIMIT,x));a.z=Math.max(-STAGE_LIMIT,Math.min(STAGE_LIMIT,z));input('actor-x').value=String(Number(a.x.toFixed(2)));input('actor-z').value=String(Number(a.z.toFixed(2)));dirty=true;},
  end:cancelled=>{const before=placementBefore;placementBefore=undefined;scene.freezeCamera=false;if(!before)return;
    if(cancelled)project=JSON.parse(before) as StudioProject;
    else if(JSON.stringify(project)!==before){remember(JSON.parse(before) as StudioProject);const a=actorTrack();a.x=Number(a.x.toFixed(3));a.z=Number(a.z.toFixed(3));save();}
    renderUI();frame();scene.render(project,time);dirty=false;
  },
});
button('add-beat').addEventListener('click',()=>actionUI.open('add'));
button('change-action').addEventListener('click',()=>actionUI.open('swap'));
button('add-shot').addEventListener('click',()=>void edit(p=>{const d=Math.min(3,MAX_DURATION-p.shots.reduce((s,b)=>s+b.duration,0));if(d<0.1||p.shots.length>=MAX_SHOTS)return;p.shots.push({id:beatId(),duration:d,shot:'wide',target:'all'});cameraSelection=true;selected=p.shots.length-1;}));
button('remove-beat').addEventListener('click',()=>void edit(p=>{const items=cameraSelection?p.shots:p.actors.find(a=>a.id===selectedActor)!.beats;if(items.length>1)items.splice(selected,1);selected=Math.max(0,selected-1);}));
for(const [id,offset]of [['earlier',-1],['later',1]]as const)button(id).addEventListener('click',()=>void edit(p=>{const items=cameraSelection?p.shots:p.actors.find(a=>a.id===selectedActor)!.beats,to=selected+offset;if(to<0||to>=items.length)return;[items[selected],items[to]]=[items[to],items[selected]];selected=to;}));
async function saveProject():Promise<boolean>{save();button('save-project').disabled=true;try{
  const all=film();
  if(all.some(s=>s.audio.speech.some(c=>c.asset)))download(await audioProjectBundle(all),`${filename()}.ara-studio.zip`);
  else download(new Blob([JSON.stringify(filmJson(all),null,2)],{type:'application/json'}),`${filename()}.ara-studio.json`);
  notify('Editable project saved, including attached audio.');return true;
}catch(error){notify((error as Error).message);return false;}finally{lock();}}
button('save-project').addEventListener('click',()=>void saveProject());
const newProjectDialog=$<HTMLDialogElement>('new-project-dialog');
button('new-project').addEventListener('click',()=>{
  if(loading||exporting||importing||placementBefore||timelineDragBefore||document.querySelector('dialog[open]'))return;
  setPlaying(false);saveSession();$('new-project-message').textContent='';newProjectDialog.showModal();
});
button('cancel-new-project').addEventListener('click',()=>newProjectDialog.close());
newProjectDialog.addEventListener('cancel',event=>{if(importing)event.preventDefault();});
async function startNewProject(keepCopy:boolean){
  if(loading||exporting||importing||placementBefore||timelineDragBefore)return;
  importing=true;lock();
  for(const id of ['cancel-new-project','confirm-new-project','save-new-project'])button(id).disabled=true;
  $('new-project-message').textContent=keepCopy?'Saving your current film…':'Preparing a fresh project…';
  try{
    if(keepCopy&&!await saveProject()){$('new-project-message').textContent=$('notice').textContent;return;}
    if(!await applyFilm([blankProject()])){$('new-project-message').textContent=$('notice').textContent;return;}
    selectedActor=project.actors[0].id;selected=0;characterSelected=true;cameraSelection=false;time=0;repeat=true;clickToPlace=false;titleEditing=false;
    for(const id of ['scene-search','scene-category','animation-search','animation-category'])input(id).value='';
    button('repeat').classList.add('on');button('repeat').setAttribute('aria-pressed','true');
    button('place-actor').setAttribute('aria-pressed','false');button('place-actor').textContent='Click to place';$('film').classList.remove('click-placement');
    assist.restore({});textEditor.select('');soundEditor.select('');
    if(movieUrl)URL.revokeObjectURL(movieUrl);movieUrl='';renderedRecipe='';movieInfo='';speechToFix=undefined;
    const preview=$<HTMLVideoElement>('export-preview');preview.removeAttribute('src');preview.load();preview.hidden=true;
    $('download-film').removeAttribute('href');$('download-film').hidden=true;
    try{sessionStorage.removeItem(HANDOFF);}catch{/* Optional builder handover. */}
    const hash=new URLSearchParams(location.hash.slice(1));for(const key of ['c','detail','studioReturn'])hash.delete(key);historyReplaceHash(hash.toString());
    renderUI();newProjectDialog.close();$('film').focus({preventScroll:true});
    for(const element of document.querySelectorAll('.library,.inspector,#set-list,.timeline-scroll'))element.scrollTop=element.scrollLeft=0;
    notify('New project ready. Undo brings back your previous film.');
  }catch(error){$('new-project-message').textContent=(error as Error).message;}
  finally{importing=false;for(const id of ['cancel-new-project','confirm-new-project','save-new-project'])button(id).disabled=false;lock();saveSession();}
}
button('confirm-new-project').addEventListener('click',()=>void startNewProject(false));
button('save-new-project').addEventListener('click',()=>void startNewProject(true));
button('load-project').addEventListener('click',()=>input('project-file').click());
async function importStudioProject(source: string | File): Promise<boolean> {
  if(loading||exporting||importing||placementBefore||timelineDragBefore)return false;
  saveSession();importing=true;setPlaying(false);lock();
  try {
    const bundle=typeof source!=='string'&&(/\.zip$/i.test(source.name)||source.type==='application/zip');
    if(!bundle&&typeof source!=='string'&&source.size>500_000)throw Error('Use JSON smaller than 500 KB.');
    const next=bundle?await openAudioBundle(source as File,lib.catalog):await loadStudioFilm(typeof source==='string'?source:await source.text(),lib.catalog);
    if(!await applyFilm(next))return false;
    selectedActor=project.actors[0].id;characterSelected=false;cameraSelection=true;selected=0;time=0;
    renderUI();return true;
  } finally {importing=false;lock();saveSession();}
}
/** Assist writes one scene: it replaces the open scene, keeping that scene's name and place in the film. */
async function replaceOpenScene(next: StudioProject): Promise<boolean> {
  if(loading||exporting||importing||placementBefore||timelineDragBefore)return false;
  saveSession();importing=true;setPlaying(false);lock();
  try {
    const list=film(),old=list[sceneIndex],scene={...next};delete scene.sceneName;delete scene.transition;
    if(old.sceneName)scene.sceneName=old.sceneName;if(old.transition)scene.transition=old.transition;
    list[sceneIndex]=scene;if(!await applyFilm(list,sceneIndex))return false;
    selectedActor=project.actors[0].id;characterSelected=false;cameraSelection=true;selected=0;time=0;
    renderUI();return true;
  } finally {importing=false;lock();saveSession();}
}
input('project-file').addEventListener('change',async()=>{
  const file=input('project-file').files?.[0];if(!file)return;
  input('project-file').setAttribute('aria-busy','true');
  try{await importStudioProject(file);}catch(e){notify((e as Error).message);}
  finally{input('project-file').value='';input('project-file').setAttribute('aria-busy','false');}
});
const soundEditor=setupSoundEditor({project:()=>project,film:()=>film(),time:()=>time,actor:()=>characterSelected?selectedActor:undefined,pause:()=>setPlaying(false),
  canEdit:()=>!loading&&!exporting&&!importing&&!placementBefore&&!timelineDragBefore,edit:(fn,remember=true)=>{const next=structuredClone(project);fn(next);return apply(next,remember);},download,changed:()=>soundtrack.invalidate()});
const textEditor=setupTextEditor({project:()=>project,time:()=>time,actor:()=>characterSelected?selectedActor:undefined,
  canEdit:()=>!loading&&!exporting&&!importing&&!placementBefore&&!timelineDragBefore,edit:(fn,keepHistory=true)=>{const next=structuredClone(project);fn(next);return apply(next,keepHistory);},
  seek:t=>{time=t;setPlaying(false);renderPosition();dirty=true;},download});
useCapableModels();
const assist=setupAssist({project:()=>project,catalog:()=>lib.catalog,update:next=>apply(next),bodies:()=>fittedSpatialBodies(scene.actors),canEdit:()=>!loading&&!exporting&&!importing&&!placementBefore&&!timelineDragBefore,
  load:(next,progress)=>{castProgress=progress;return replaceOpenScene(next).finally(()=>castProgress=undefined);}});
setupSpatialReview({project:()=>project,actors:()=>scene.actors,canOpen:()=>!loading&&!exporting&&!importing&&!placementBefore&&!timelineDragBefore,pause:()=>setPlaying(false),seek:t=>{time=t;renderPosition();dirty=true;},download});
const tour=setupStudioTour({canOpen:()=>!loading&&!exporting&&!importing&&!placementBefore&&!timelineDragBefore,begin:()=>{
  const wide=document.querySelector('.workspace')!.classList.contains('wide');setPlaying(false);setWide(false,false);
  return()=>setWide(wide,false);
}});
button('prepare-speech').addEventListener('click',()=>soundEditor.open(pendingSpeech()[0]?.id,true));
button('snapshot').addEventListener('click',()=>{frame();scene.render(project,time);scene.output.toBlob(b=>{if(b)download(b,`${filename()}-frame.png`);},'image/png');});
$('edit-character').addEventListener('click',e=>{if(!characterSelected||loading||exporting||importing||placementBefore){e.preventDefault();return;}try{const token=crypto.randomUUID();sessionStorage.setItem(HANDOFF,JSON.stringify({token,actorId:actorTrack().id,project,film:filmJson(film()),scene:sceneIndex}));$<HTMLAnchorElement>('edit-character').href=`${BASE}app/#${new URLSearchParams({c:actorTrack().character,detail:actorTrack().detail,studioReturn:token})}`;}catch{ /* The ordinary character link still works if session storage is unavailable. */ }});
document.addEventListener('keydown',e=>{if((e.target as HTMLElement).closest('input,select,textarea,button')||document.querySelector('dialog[open]'))return;if(e.code==='Space'){e.preventDefault();setPlaying(!playing);}if(e.key.toLowerCase()==='f'&&!e.metaKey&&!e.ctrlKey&&!e.altKey)button('expand-view').click();if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo();}if((e.key==='Delete'||e.key==='Backspace')&&characterSelected&&project.actors.length>1&&!loading&&!exporting&&!importing&&!placementBefore&&!timelineDragBefore){e.preventDefault();void removeActor(selectedActor);}});
let lastTime=performance.now();
function tick(now:number){const elapsed=Math.min(.1,Math.max(0,(now-lastTime)/1000));lastTime=now;
  if(!exporting&&!loading&&scene.actors.size){
    if(playing&&!preparingSound){time=soundtrack.position()??time+elapsed;const total=durationOf(project);if(time>=total){time=total;sceneEnded();}dirty=true;if(now-lastSessionSave>1000)saveSession();}
    if(dirty){frame();scene.render(project,time);renderPosition();dirty=false;}
  }requestAnimationFrame(tick);}
requestAnimationFrame(tick);
const dialog = $<HTMLDialogElement>('export-dialog');
async function updateCapability() {
  const token = ++capabilityToken, size = Number(select('resolution').value), { width, height } = dimensions(size);
  const waiting=filmPendingSpeech(),sound=film().some(hasSound);speechToFix=waiting?.id;speechScene=waiting?.index??sceneIndex;$('export-fix-audio').hidden=!speechToFix;$('export-audio-label').textContent=sound?'Stereo soundtrack':'Silent MP4';
  if(speechToFix){button('start-export').disabled=true;$('export-message').textContent=`Add a voice to your dialogue${scenes.length>1?` in ${sceneLabel(film(),speechScene)}`:''} before exporting. Generate speech or attach your own recording.`;return;}
  button('start-export').disabled = true; $('export-message').textContent = 'Checking video export on this browser…';
  const supported = await supportsMp4(width, height),soundSupported=!sound||!!await audioCodec();
  if (token !== capabilityToken || !dialog.open) return;
  button('start-export').disabled = !supported||!soundSupported;
  $('export-message').textContent = !soundSupported?'This browser cannot encode MP4 audio. Save the WAV soundtrack, use another browser, or mute the film.':supported ? '' : 'This browser cannot encode this MP4 size. Try 720p, or use a current Chrome, Edge or Safari browser. You can still save a frame or project.';
}
button('open-export').addEventListener('click', () => {
  setPlaying(false); $('export-length').textContent = `${Number(filmDuration(film()).toFixed(1))} seconds${scenes.length>1?` · ${scenes.length} scenes`:''}`;
  $('export-options').hidden = false; $('export-progress').hidden = true; $('cancel-export').hidden = true;
  const hasFilm = !!movieUrl && renderedRecipe === JSON.stringify(film());
  $('download-film').hidden = !hasFilm; $('export-preview').hidden = !hasFilm; $('render-again').hidden = !hasFilm; $('start-export').hidden = hasFilm;
  $('export-options').hidden = hasFilm; $('export-message').textContent = hasFilm ? movieInfo : '';
  $('export-fix-audio').hidden=true;dialog.showModal(); if (!hasFilm) void updateCapability();
});
button('export-fix-audio').addEventListener('click',async()=>{dialog.close();const cue=speechToFix;if(speechScene!==sceneIndex)await showScene(speechScene);soundEditor.open(cue,true);});
button('render-again').addEventListener('click', () => { $('render-again').hidden = true; $('export-options').hidden = false; $('start-export').hidden = false; $('download-film').hidden = true; $('export-preview').hidden = true; void updateCapability(); });
select('resolution').addEventListener('change', () => void updateCapability());
button('close-export').addEventListener('click', () => { if (exporting) controller?.abort(); else dialog.close(); });
button('cancel-export').addEventListener('click', () => controller?.abort());
dialog.addEventListener('cancel', (e) => { if (exporting) { e.preventDefault(); controller?.abort(); } });
button('start-export').addEventListener('click', async () => {
  if (exporting || loading) return;
  const all = film(), recipe = JSON.stringify(all), snapshot = parseFilm(JSON.stringify(filmJson(all))), openScene = sceneIndex, before = time, size = Number(select('resolution').value), { width, height } = dimensions(size);
  controller = new AbortController(); exporting = true; lock(); $('export-options').hidden = true; $('export-progress').hidden = false;
  $('start-export').hidden = true; $('render-again').hidden = true; $('cancel-export').hidden = false; $('export-message').textContent = '';
  $<HTMLProgressElement>('render-progress').value = 0; $('render-status').textContent = 'Preparing frames…'; $('export-preview').hidden = true; $('download-film').hidden = true;
  const started = performance.now();
  try {
    // Each scene's cast goes on the stage in turn; the open scene and its cast come back afterwards.
    const cast = async (index: number) => { project = snapshot[index]; sceneIndex = index; await syncActors(); };
    if (snapshot.length > 1) await cast(0);
    const blob = await exportFilm(scene, snapshot, { width, height, signal: controller.signal, prepare: cast, progress: (done, total) => {
      $<HTMLProgressElement>('render-progress').value = done / total * 100;
      $('render-status').textContent = `Frame ${done} of ${total} · ${Math.round(done / total * 100)}% · ${Math.round((performance.now() - started) / 1000)}s elapsed`;
    } });
    if (movieUrl) URL.revokeObjectURL(movieUrl); movieUrl = URL.createObjectURL(blob);
    const link = $<HTMLAnchorElement>('download-film'); link.href = movieUrl; link.download = `${filename()}.mp4`; link.hidden = false;
    $<HTMLVideoElement>('export-preview').src = movieUrl; $('export-preview').hidden = false;
    count('studio.film', `${snapshot[0]?.aspect ?? 'landscape'}:${size}p:${usageBand(filmDuration(all), [15, 30, 60, 120, 300])}`);
    renderedRecipe = recipe; movieInfo = `Your film is ready. ${(blob.size / 1024 / 1024).toFixed(1)} MB · ${width} × ${height}`;
    $('export-message').textContent = movieInfo; $('render-again').hidden = false;
    $('render-status').textContent = 'Every frame rendered. Ready to download.';
  } catch (e) {
    $('export-message').textContent = controller.signal.aborted ? 'Export cancelled. Your project is safe.' : (e as Error).message;
    $('export-options').hidden = false; $('start-export').hidden = false;
    if (!controller.signal.aborted) count('studio.film-failed', e instanceof SpeechAudioRequired ? 'speech' : (e as Error)?.name ?? 'error');
    if(e instanceof SpeechAudioRequired){speechToFix=e.cueId;speechScene=Math.max(0,snapshot.findIndex(s=>s.audio.speech.some(c=>c.id===e.cueId)));$('export-fix-audio').hidden=false;}
  } finally {
    if (snapshot.length > 1) { setFilm(all, openScene); try { await syncActors(); } catch (error) { notify((error as Error).message); } }
    exporting = false; controller = undefined; time = before; dirty = true; $('cancel-export').hidden = true; renderUI(); lock();
    if (!button('start-export').hidden) button('start-export').disabled = false;
  }
});
window.addEventListener('beforeunload', (e) => { saveSession();if (exporting) { e.preventDefault(); } });

async function start() {
  const hash=new URLSearchParams(location.hash.slice(1)),code=hash.get('c');
  // A set's page links here with #set=<id>: a new film in that set, or a new scene in it after the open one.
  const linkedSet=BUILT_IN_SETS.find(s=>s.id===hash.get('set'))?.id;
  let recovered:ReturnType<typeof readEditorSession>,resume:EditorState|undefined,acceptedLink=false,returned=false,sceneInSet:SetId|undefined;
  // Content packs and imported sets first: the saved film, and one returning from the builder, may use them.
  await Promise.all([restorePacks(),restoreSets(),restoreProps()]);
  for(const saved of [()=>JSON.parse(localStorage.getItem(SESSION_KEY)||'null')?.film,()=>localStorage.getItem(STORAGE),()=>JSON.parse(sessionStorage.getItem(HANDOFF)||'null')?.film])
    try{const film=saved();if(film)await preparePacks(film);}catch{ /* A pack that can't load is reported when the film opens. */ }
  try{recovered=readEditorSession(localStorage.getItem(SESSION_KEY));}catch{ /* Storage may be unavailable. */ }
  function recover(){
    if(recovered){setFilm(recovered.film,recovered.scene);restoreEditor(recovered.editor,recovered.history);resume=recovered.editor;return true;}
    const saved=localStorage.getItem(STORAGE)||localStorage.getItem('ara.studio.project.v1');if(saved)setFilm(parseFilm(saved),0);
    return !!saved;
  }
  try{
    if(code){
      if(!decodeCharacter(code,'medium'))throw Error('The character link is invalid.');
      const d=hash.get('detail'),detail=d==='low'||d==='high'?d:'medium';
      const pending=hash.get('studioReturn')?JSON.parse(sessionStorage.getItem(HANDOFF)||'null'):null;
      if(pending&&pending.token===hash.get('studioReturn')){
        if(pending.film)setFilm(parseFilm(JSON.stringify(pending.film)),Number(pending.scene)||0);else setFilm([parseProject(JSON.stringify(pending.project))],0);
        if(recovered){restoreEditor(recovered.editor,recovered.history);resume=recovered.editor;}
        const a=project.actors.find(a=>a.id===pending.actorId);if(!a)throw Error('The selected character is missing.');
        remember();a.character=code;a.detail=detail;reconcileWeaponActions(a);selectedActor=a.id;characterSelected=true;cameraSelection=false;
        project=parseProject(JSON.stringify(project));scenes[sceneIndex]=project;returned=true;
      }else if(!recovered&&(performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined)?.type==='reload'&&(localStorage.getItem(STORAGE)||localStorage.getItem('ara.studio.project.v1'))){
        // Recover edits made by older versions that left the original character recipe in the URL.
        recover();
      }else setFilm([newProject('portrait',code,detail)],0);
      acceptedLink=true;
    }else if(linkedSet){
      if(recover())sceneInSet=linkedSet;else{const p=newProject(linkedSet);settleCast(p);setFilm([p],0);}
      acceptedLink=true;
    }else recover();
  }catch(e){notify((e as Error).message);try{recover();}catch{ /* Keep the default project if saved data is invalid. */ }}
  renderUI();
  try{
    await loadCast();
    // The added scene loads its set while the rest starts, so drop the link now: a reload must not add it again.
    if(sceneInSet){hash.delete('set');historyReplaceHash(hash.toString());const before=film().length;await addScene(false,sceneInSet);notify(film().length>before?`Added a scene in the ${sceneById.get(sceneInSet)!.name.toLowerCase()} after this one.`:'Your film has the most scenes it can hold: change a scene\'s set to use this one.');}
    // A link can carry a film (#film=…, or #src= for a hosted file): it opens like a file from disk.
    if(hasLinkedFile(location.hash,'film')){try{const text=await linkedFile(location.hash,'film');if(text&&await importStudioProject(text)){clearLinkedFile('film');notify('Opened the film from the link.');}}catch(e){notify((e as Error).message);}}
    if(resume){
      document.querySelector('.library')!.scrollTop=resume.scroll.library;document.querySelector('.inspector')!.scrollTop=resume.scroll.inspector;$('set-list').scrollTop=resume.scroll.sets;window.scrollTo(0,resume.scroll.page);
      if(resume.assist.open)void assist.open();else if(resume.text.open)textEditor.open(resume.text.selected);else if(resume.sound.open){if(resume.sound.tab==='effects')soundEditor.openEffects(resume.sound.selectedEffect);else{soundEditor.open(resume.sound.selected);if(resume.sound.tab==='music')soundEditor.restore({tab:'music'});}}
    }
    const saved=save();
    if(acceptedLink&&saved){
      // Consume an import once; reloading must reopen the edited film rather than recreate the incoming character.
      for(const key of ['c','detail','studioReturn','set'])hash.delete(key);
      historyReplaceHash(hash.toString());if(returned)sessionStorage.removeItem(HANDOFF);
    }
    tour.ready();usageReady();
  }catch(e){castFailed(e);}
}
/** The set and the characters of the open scene, with Ara's data and the character builder ready first. */
async function loadCast(){
  const assets=new URL(`${BASE}assets/`,location.href).href;
  if(!lib)lib=await new AssetLibrary(fetchSource(assets)).initCatalog();
  if(!engine)engine=new Engine(lib,assets);
  if(hasSet(project.template))await loadSet(project.template).catch(e=>notify((e as Error).message));else announceMissingSet(project.template);
  await syncActors();seatCharacters(false);loading=false;renderUI();
}
// A cast that can't load offers a way on: try again with a fresh character builder, or start a new project (undo
// brings the film back), so no one is left on a frame they can't leave.
function castFailed(e:unknown){
  countOnce('error','studio:load');
  $('loading').classList.add('failed');$('loading-label').textContent='The cast could not load.';$('loading-detail').textContent='Try again, or start a new project: undo brings this film back.';notify((e as Error).message);
  $('load-actions').hidden=false;button('retry-cast').disabled=button('fresh-cast').disabled=false;
}
async function retryCast(fresh:boolean){
  button('retry-cast').disabled=button('fresh-cast').disabled=true;
  $('loading').classList.remove('failed');$('load-actions').hidden=true;
  $('loading-label').textContent='Preparing your set…';$('loading-detail').textContent='Building your Ara character';
  if(fresh){remember();setFilm([blankProject()],0);selectedActor=project.actors[0].id;selected=0;characterSelected=false;cameraSelection=true;time=0;}
  renderUI();
  try{
    engine?.restart();await loadCast();save();tour.ready();usageReady();
    if(fresh)notify('New project ready. Undo brings back your previous film.');
  }catch(e){castFailed(e);}
}
button('retry-cast').addEventListener('click',()=>void retryCast(false));
button('fresh-cast').addEventListener('click',()=>void retryCast(true));
function historyReplaceHash(hash:string){const url=new URL(location.href);url.hash=hash;window.history.replaceState(window.history.state,'',url);}

void start();
if(new URLSearchParams(location.hash.slice(1)).has('demo'))Object.assign(window,{studio:{scene,importSet:importSetFile,get project(){return project;},seek:(t:number)=>{time=t;dirty=true;setPlaying(false);},get ready(){return !loading&&!importing&&scene.actors.size===project.actors.length;},exportMovie,exportFilm,supportsMp4,setProject:apply,get film(){return film();},get sceneIndex(){return sceneIndex;},setFilm:applyFilm,showScene,sets:SETS,audio:{playback:soundtrack,editor:soundEditor}}});

input('beat-weapon-pitch').addEventListener('change',()=>void edit(p=>{p.actors.find(a=>a.id===selectedActor)!.beats[selected].weaponPitch=Number(input('beat-weapon-pitch').value);}));
