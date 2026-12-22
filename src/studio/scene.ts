/** Fixed-time scene rendering: no animation, camera or face state depends on wall-clock time. */
import { withRenderer } from '../core/usage';
import { applyDecor } from './set-decor';
import { ScenePropsView } from './scene-props';
import * as THREE from 'three';
import { applyCutaway } from './cutaway';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { StudioActor } from './actor';
import { createSet, disposeSet, type StudioSet } from './sets';
import { durationOf, shotAt, type StudioProject } from './project';
import { drawTextCues, resolveTextActor, type TextLayout } from './text';
import { sceneById,isImportedSet,isOutdoorScene } from './catalog';
import {VehicleStage} from './vehicle-stage';
import { BAKED_LAYER } from './set-files';
import { hasSet, loadedSet, loadSet } from './set-store';
import { boardFocus, boardFontKey, drawBoard, loadBoardFonts, type Board } from './board';
import { BoardModel } from './board-model';
import { onMouthReady, prepareMouths } from './mouths';
import { SetAtmosphere } from './atmosphere';
import { sceneWeather, weatherLight, WET_AREA } from './weather';
import { Glow } from './glow';
import { blastGlow, blastTexture, Burst } from '../three/fx/blast';
import { glowAt, glowSet, lightFor, litWindows, naturalTime, relit, sceneTime, STUDIO_LAMP, windowView } from './time-of-day';
import { headlightLevel } from '../three/props/vehicle-lights';

/** Where the lamps sit round the cast on a night set without lamp posts: high, to either side, as if from street lamps out of shot. */
const OFF_CAMERA_LAMPS = [[3.2, 4.6, 2.6], [-3.4, 4.8, -2.8]] as const;

/** What a shot frames: a character, or a board standing in the set. */
interface Framed { stagePosition: THREE.Vector3; height: number; halfWidth?: number; framingPadding: number; framingBounds?: THREE.Box3; group: THREE.Object3D }

export class StudioScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly output = document.createElement('canvas');
  readonly camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.03, 1000);
  private decorKey = '';
  /** The scene's props standing in the set (see scene-props.ts). */
  private props?: ScenePropsView;
  readonly scene = new THREE.Scene();
  readonly actors = new Map<string, StudioActor>();
  selectionId?: string;
  /** Preview-only: the selected character's walking routes, drawn on the floor. */
  routes: { points: { x: number; z: number }[]; y: number; selected: boolean }[] = [];
  /** The set's furniture as boxes, so a route behind a table is drawn faintly rather than over it. */
  routeOccluders: { bounds: [number, number, number, number]; bottom: number; top: number }[] = [];
  textLayouts: TextLayout[] = [];
  freezeCamera = false;
  /** The film's title card shows only in a film's first scene. */
  titleCard = true;
  /** Black over the picture, 0 to 1: the fades between scenes. */
  darkness = 0;
  private readonly raycaster = new THREE.Raycaster();
  get actor() { return this.actors.values().next().value as StudioActor | undefined; }
  private set?: StudioSet;
  private environment: THREE.WebGLRenderTarget;
  private key = new THREE.DirectionalLight('#fff3df', 3);
  private rim = new THREE.DirectionalLight('#dce6ff', 1.8);
  private fill = new THREE.HemisphereLight('#f3f4ff', '#6d675f', 1.3);
  /** An imported set loading in the background (see set-store.ts): a plain stage stands in, and onSetReady says when it's here. */
  private setLoading?: Promise<unknown>;
  /** Boards standing in the set, by board ID, and the shape each was built for. */
  private boards = new Map<string, { model: BoardModel; built: string }>();
  private boardFonts?: Promise<void>;
  private boardFontKey = '';
  /** Called when something arrives that a still frame should be drawn again with: a set, or a line's mouth. */
  onSetReady?: () => void;
  /** Under the cast on a baked set: catches the cast's shadows (the set's own light is baked). */
  /** A set's weather (rain, a wet floor) and the glow round its lights, when its file asks for them. */
  private atmosphere = new SetAtmosphere(this.scene);
  private glow?: Glow;
  /** Thrown grenades going off (see blasts.ts), one burst for each in the film. */
  private bursts: Burst[] = [];
  private blastTexture?: THREE.Texture;
  /** Night's lamp pools: the lamp posts nearest the cast, when a set is shown at night (see time-of-day.ts). */
  private lamps = Array.from({ length: 4 }, () => Object.assign(new THREE.PointLight(STUDIO_LAMP.color, 0, STUDIO_LAMP.distance, STUDIO_LAMP.decay), { visible: false }));
  private lampPosts: THREE.Vector3[] = [];
  private offCameraLamps = false;
  /** The warm flare a blast throws on the set and the cast, added with a film's first blast and unlit between blasts, so a blast doesn't recompile the set's shaders. */
  private blastLight = new THREE.PointLight('#ffa860', 0, 22, 1.6);
  private shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.42 }));
  constructor(readonly canvas: HTMLCanvasElement) {
    onMouthReady(() => this.onSetReady?.());
    this.renderer = withRenderer(() => new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }));
    this.renderer.setPixelRatio(1); this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.setClearAlpha(1);
    const pmrem = new THREE.PMREMGenerator(this.renderer), room = new RoomEnvironment();
    this.environment = pmrem.fromScene(room, 0.04); this.scene.environment = this.environment.texture;
    this.scene.environmentIntensity = 0.5; pmrem.dispose(); room.dispose();
    this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.normalBias = 0.018; this.key.shadow.bias = -0.0002;
    this.key.shadow.radius = 4;
    Object.assign(this.key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 25 });
    this.scene.add(this.key, this.key.target, this.rim, this.fill, ...this.lamps);
    this.resize(1280, 720);
  }
  resize(width: number, height: number) {
    this.output.width = this.canvas.width = width; this.output.height = this.canvas.height = height;
    this.renderer.setSize(width, height, false); this.camera.aspect = width / height; this.camera.updateProjectionMatrix();
    this.glow?.setSize(width, height);
  }
  /** Puts a cast on the stage. Characters leaving it are released: disposed, unless `release` keeps them for another scene. */
  async setActors(next: Map<string, StudioActor>, project: StudioProject, release = (actor: StudioActor) => actor.dispose()) {
    const previous = new Map(this.actors);
    for(const actor of previous.values())actor.detach();
    this.actors.clear();for(const [id,actor]of next){this.actors.set(id,actor);this.scene.add(actor.group);}
    try { await this.warmup(project); }
    catch(error){
      for(const actor of next.values())actor.detach();this.actors.clear();
      for(const [id,actor]of previous){this.actors.set(id,actor);this.scene.add(actor.group);}throw error;
    }
    const staying=new Set(next.values());for(const actor of previous.values())if(!staying.has(actor))release(actor);
  }
  /** Imported sets that failed to load: the stand-in stays rather than trying again every frame. */
  private setFailed = new Set<string>();
  /** Builds the set again on the next frame: its file was imported again or removed. */
  invalidateSet(id: string) {
    this.setFailed.delete(id);
    if (this.set?.group.name === id) { disposeSet(this.set.group);this.set = undefined; }
  }
  async ready() { await Promise.all([...this.actors.values()].map(a => a.ready()));await this.setLoading;await this.boardFonts; }
  /** Whether showing this project means building a set (it isn't the one showing). */
  needsSet(project: StudioProject) { return this.set?.group.name !== builtName(project); }
  /** Builds the project's set and compiles its materials ahead of its first frame, so that frame doesn't stall. */
  async prepareSet(project: StudioProject) {
    this.updateSet(project);
    try { await this.renderer.compileAsync(this.scene, this.camera); } catch { /* The first frame compiles anything left. */ }
  }
  /** The seats in the project's set, building the set if it isn't showing yet. */
  seatsFor(project: StudioProject) { this.updateSet(project); return this.set!.seats; }
  private updateSet(project: StudioProject) {
    // A lesson's set is built for lessons (see SetBuilder.lesson), so it's a different build of the same set.
    const built = builtName(project);
    if (this.set?.group.name === built) return;
    // An imported set loads first: a plain dark stage stands in meanwhile, and the scene is drawn again once it's here.
    // A set that isn't in this browser keeps the stand-in.
    if (isImportedSet(project.template) && !loadedSet(project.template)) {
      if (!this.setLoading && hasSet(project.template) && !this.setFailed.has(project.template)) { const id = project.template;this.setLoading = loadSet(id).then(() => { this.setLoading = undefined;this.onSetReady?.(); }, (error) => { this.setLoading = undefined;this.setFailed.add(id);console.error(error);this.onSetReady?.(); }); }
      if (this.set?.group.name !== 'loading') { this.setAtmosphere(undefined);this.setLamps([]);if (this.set) disposeSet(this.set.group);this.set = { group: Object.assign(new THREE.Group(), { name: 'loading' }), seats: [], background: '#15171a', floor: '#000000', key: '#fff3df', fill: '#dce6ff', exposure: 1 };this.scene.add(this.set.group);this.scene.background = new THREE.Color('#15171a'); }
      return;
    }
    if (this.set) disposeSet(this.set.group);
    this.set = createSet(project.template, { lesson: !!project.lesson }); this.set.group.name = built; this.scene.add(this.set.group);
    this.shadowCatcher.removeFromParent();
    this.scene.background = new THREE.Color(this.set.background);
    const view = this.set.group.userData.viewDistance as [number, number] | undefined;
    this.scene.fog = view ? new THREE.Fog(this.set.background, view[0], view[1]) : new THREE.Fog(this.set.background, isOutdoorScene(project.template)?100:project.template === 'runway' ? 10 : 14, isOutdoorScene(project.template)?450:project.template === 'runway' ? 35 : 60);
    this.renderer.toneMappingExposure = this.set.exposure;
    this.key.color.set(this.set.key); this.rim.color.set(this.set.fill);
    this.key.intensity = project.template === 'runway' ? 3.4 : 3;
    const night = sceneById.get(project.template)?.mood === 'night';
    this.fill.intensity = night ? 0.45 : 1.2;
    this.scene.environmentIntensity = night ? 0.22 : 0.5;
    this.key.intensity = night ? 1.7 : 3; this.rim.intensity=night?1.3:1.8;
    // Another time of day than the set's own: the sky, the sun and the fill at that time, and at night the lamps.
    const time = relit(project) ? lightFor(project) : undefined;
    if (time) {
      this.scene.background = new THREE.Color(time.sky);this.scene.fog!.color.set(time.sky);this.renderer.toneMappingExposure = time.exposure;
      this.key.color.set(time.key);this.key.intensity = time.keyIntensity;this.rim.color.set(time.rim);this.rim.intensity = time.rimIntensity;
      this.fill.color.set(time.fill);this.fill.groundColor.set(time.ground);this.fill.intensity = time.fillIntensity;this.scene.environmentIntensity = time.env;
    } else { this.fill.color.set('#f3f4ff');this.fill.groundColor.set('#6d675f'); }
    glowSet(this.set.group, time ? glowAt(sceneTime(project), naturalTime(project.template)) : 1);
    litWindows(this.set.group, sceneTime(project) === 'night');
    if (time && !isOutdoorScene(project.template)) windowView(this.set.group, sceneTime(project));
    const posts = ((this.set.group.userData.lamps ?? []) as number[][]).map((p) => new THREE.Vector3().fromArray(p));
    this.setLamps(time?.lamps ? posts : [], !!time?.lamps && !posts.length);
    // A baked set lights the cast as its bake lights the room: the key from its sun, a matching fill, no fog.
    const baked = this.set.baked?.manifest;
    if (baked) {
      const { sun, fill } = baked.light;
      this.key.color.set(sun.color);this.key.intensity = sun.intensity;this.rim.intensity = 0.6;
      this.fill.color.set(fill.color);this.fill.groundColor.set('#3a342e');this.fill.intensity = fill.intensity;
      this.scene.fog = null;
      // The environment lights the cast softly and gives the set's surfaces a sheen over their baked light: a bright
      // room's sheen would make glossy paint shine like a lamp at night, so night sets take little of it.
      this.scene.environmentIntensity = baked.mood === 'night' ? 0.08 : 0.3;
      const [x0, z0, x1, z1] = baked.room;
      this.shadowCatcher.scale.set(x1 - x0, 1, z1 - z0);this.shadowCatcher.position.set((x0 + x1) / 2, 0.003, (z0 + z1) / 2);
      this.shadowCatcher.receiveShadow = true;this.scene.add(this.shadowCatcher);
    }
    this.setAtmosphere(baked);
    // Weather over the set's own (or relit) light: a greyer sky, a dimmer key, fog closer in, and rain on a wet floor.
    const weather = sceneWeather(project), w = weatherLight(weather, sceneTime(project) === 'night');
    if (w) {
      const sky = new THREE.Color(this.scene.background instanceof THREE.Color ? this.scene.background : '#8a96a3').lerp(new THREE.Color(w.grey), w.mix);
      this.scene.background = sky;
      if (this.scene.fog instanceof THREE.Fog) { this.scene.fog.color.copy(sky);this.scene.fog.near = w.fog[0];this.scene.fog.far = Math.min(this.scene.fog.far, w.fog[1]); }
      this.key.intensity *= w.key;this.renderer.toneMappingExposure *= w.exposure;
      if (weather === 'rain') this.atmosphere.apply({ rain: true, wet: w.wet, floor: WET_AREA }, WET_AREA, this.camera);
    }
  }
  /** Night's lamps: the set's lamp posts nearest the cast, or where there are none within 12 m, two lamps out of shot that follow the cast (light from street lamps off camera). */
  private setLamps(posts: THREE.Vector3[], offCamera = false) {
    this.lampPosts = posts;this.offCameraLamps = offCamera;
    // Visible lamps are fixed when the set is shown (a change recompiles shaders); one that isn't needed in a shot is turned down.
    const count = offCamera ? OFF_CAMERA_LAMPS.length : posts.length ? Math.max(OFF_CAMERA_LAMPS.length, Math.min(posts.length, this.lamps.length)) : 0;
    this.lamps.forEach((lamp, i) => { lamp.visible = i < count;lamp.intensity = 0; });
  }
  private setAtmosphere(manifest: import('./set-files').SetManifest | undefined) {
    const atmosphere = manifest?.atmosphere;
    this.atmosphere.apply(atmosphere, manifest?.room ?? [0, 0, 1, 1], this.camera);
    if (atmosphere?.glow) {
      this.glow ??= new Glow(this.renderer, () => this.renderBaked(), this.canvas.width, this.canvas.height);
      this.glow.strength = atmosphere.glow;
    } else { this.glow?.dispose();this.glow = undefined; }
  }
  /** Puts the scene's boards in the set (built again when their kind or place changes) and shows each as it stands at `time`. */
  private updateBoards(project: StudioProject, time: number) {
    const standing = (project.boards ?? []).filter((b) => b.place !== 'frame');
    for (const [id, entry] of this.boards) if (!standing.some((b) => b.id === id)) { entry.model.dispose();this.boards.delete(id); }
    // The fonts the boards use load once; the boards are drawn again when they arrive.
    const fontKey = boardFontKey(project.boards ?? []);
    if (fontKey && fontKey !== this.boardFontKey) {
      this.boardFontKey = fontKey;
      this.boardFonts = loadBoardFonts(project.boards!).then(() => { for (const { model } of this.boards.values()) model.invalidate();this.onSetReady?.(); });
    }
    for (const board of standing) {
      const built = JSON.stringify([board.kind, board.place]);
      let entry = this.boards.get(board.id);
      if (entry?.built !== built) { entry?.model.dispose();entry = { model: new BoardModel(board), built };this.boards.set(board.id, entry);this.scene.add(entry.model.group); }
      entry.model.update(board, time);
    }
  }
  /** Draws every board again (an image it shows has arrived). */
  invalidateBoards() { for (const { model } of this.boards.values()) model.invalidate(); }
  /** A standing board as something a shot can frame. */
  private boardFrame(model: BoardModel): Framed {
    return { stagePosition: model.group.position.clone(), height: (model.group.userData.surfaceCentre as number) + model.height / 2, halfWidth: model.width / 2 + 0.1, framingPadding: 0, framingBounds: new THREE.Box3().setFromObject(model.group), group: model.group };
  }
  render(project: StudioProject, time: number) {
    this.updateSet(project);
    // The set's wall colours and posters, as the film chooses (applied again when the set or the choice changes).
    const decorKey = `${this.set?.group.uuid}|${JSON.stringify(project.decor ?? {})}`;
    if (this.set && decorKey !== this.decorKey) { applyDecor(this.set.group, project.decor);this.decorKey = decorKey; }
    this.updateBoards(project, time);
    this.props ??= new ScenePropsView(this.scene);
    this.props.update(project.props, this.set?.baked ? this.set.baked.manifest.mood === 'night' : sceneTime(project) === 'night');
    const at = shotAt(project, time), beat = at.shot;
    const vehicles=new VehicleStage(project,time,new Map([...this.actors].map(([id,actor])=>[id,actor.vehicleBody])));
    // An imported set keeps the time it was baked at, and its cars' headlamps follow it.
    const mood = this.set?.baked?.manifest.mood, headlights = mood ? headlightLevel(mood === 'night' ? 'night' : mood === 'sunset' ? 'dusk' : 'day') : undefined;
    for (const track of project.actors) { const actor = this.actors.get(track.id); if (actor) { actor.headlights = headlights; actor.pose(project, time, track, this.set?.seats, vehicles); } }
    const blasts=project.actors.flatMap(track=>this.actors.get(track.id)?.blasts(project,track)??[]);
    while(this.bursts.length<blasts.length){const burst=new Burst(this.blastTexture??=blastTexture());this.bursts.push(burst);this.scene.add(burst.group);}
    this.bursts.forEach((burst,i)=>{const blast=blasts[i];burst.show(blast?time-blast.time:-1,blast?.seed);if(blast)burst.group.position.copy(blast.position);});
    if(blasts.length&&!this.blastLight.parent)this.scene.add(this.blastLight);let glow=0;for(const blast of blasts){const g=blastGlow(time-blast.time);if(g>glow){glow=g;this.blastLight.position.copy(blast.position).setY(blast.position.y+1.2);}}this.blastLight.intensity=glow*160;
    // Off-stage characters are not framed; a shot of only off-stage characters frames everyone on stage.
    const onStage: Framed[] = project.actors.map(a => this.actors.get(a.id)).filter((a): a is StudioActor => !!a && !a.hidden);
    const chosen: Framed[] = project.actors.filter(a => beat.target === 'all' || a.id === beat.target).map(a => this.actors.get(a.id)).filter((a): a is StudioActor => !!a && !a.hidden);
    // Boards standing in the set join a shot of everyone; a shot of one board frames that board.
    const boardShot = beat.target.startsWith('board:') ? this.boards.get(beat.target.slice(6))?.model : undefined;
    const shotBoard: Board | undefined = boardShot && project.boards?.find((b) => `board:${b.id}` === beat.target);
    if (beat.target === 'all') for (const { model } of this.boards.values()) chosen.push(this.boardFrame(model));
    const subjects = boardShot ? [] : chosen.length ? chosen : onStage;
    const position=(a:Framed)=>a.stagePosition;
    const h = Math.max(1.6, ...subjects.map(a => a.height)), center = new THREE.Vector3();
    for (const a of subjects) center.add(position(a)); if(subjects.length)center.multiplyScalar(1/subjects.length);
    const u = at.progress, eased = u * u * (3 - 2 * u);
    const view=beat.view??project.view,cameraMove=beat.camera??project.camera;
    let angle = (project.template === 'courtyard' ? -0.32 : project.template === 'runway' ? 0.1 : 0.24) + THREE.MathUtils.degToRad(view.azimuth);
    if (cameraMove === 'orbit') angle += (eased - 0.5) * 0.6;
    const size = { wide: 1.28, medium: 0.82, close: 0.43 }[beat.shot];
    const targetY = center.y + h * { wide: 0.51, medium: 0.7, close: 0.88 }[beat.shot];
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    let extent = 0, depth = 0;
    for(const a of subjects){const dx=position(a).x-center.x,dz=position(a).z-center.z;
      extent=Math.max(extent,Math.abs(dx*Math.cos(angle)-dz*Math.sin(angle))+(a.halfWidth??a.height*0.29));
      depth=Math.max(depth,Math.abs(dx*Math.sin(angle)+dz*Math.cos(angle)));
    }
    let distance = Math.max(h*size/(2*tan),extent/(tan*this.camera.aspect))*view.zoom + depth + Math.max(0,...subjects.map(a=>a.framingPadding));
    if (cameraMove === 'dolly') distance *= 1.07 - 0.12 * eased;
    const elevation=THREE.MathUtils.degToRad(view.elevation);
    if(beat.shot==='wide')for(const actor of subjects){const bounds=actor.framingBounds;if(!bounds)continue;let fit=0;for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){const dx=x-center.x,dz=z-center.z,dy=y-targetY,lateral=dx*Math.cos(angle)-dz*Math.sin(angle),forward=dx*Math.sin(angle)+dz*Math.cos(angle),up=dy*Math.cos(elevation)-forward*Math.sin(elevation),towards=dy*Math.sin(elevation)+forward*Math.cos(elevation);fit=Math.max(fit,Math.abs(lateral)/(tan*this.camera.aspect)+towards,Math.abs(up)/tan+towards);}distance=Math.max(distance,fit*1.08*view.zoom);}
    if(boardShot&&!this.freezeCamera){
      // Square on to the board (turned by the shot's azimuth): wide shows the whole board and its stand, medium the
      // surface, close a third of it.
      const span={wide:1.45,medium:1.08,close:.5}[beat.shot],across=boardShot.width*span/2,up=boardShot.height*span/2;
      // A close shot follows the writing, kept within the board.
      let c=boardShot.centre;
      if(beat.shot==='close'&&shotBoard){const [u,v]=boardFocus(shotBoard,time),w=boardShot.width,bh=boardShot.height,halfW=Math.min(w/2,across),halfH=Math.min(bh/2,up);
        const lx=THREE.MathUtils.clamp((u-.5)*w,-w/2+halfW*.9,w/2-halfW*.9),ly=THREE.MathUtils.clamp((.5-v)*bh,-bh/2+halfH*.9,bh/2-halfH*.9);
        c=boardShot.group.localToWorld(new THREE.Vector3(lx,(boardShot.group.userData.surfaceCentre as number)+ly,0));}
      const yaw=boardShot.group.rotation.y+THREE.MathUtils.degToRad(view.azimuth)+(cameraMove==='orbit'?(eased-.5)*.35:0);
      let d=Math.max(across/(tan*this.camera.aspect),up/tan)*view.zoom;if(cameraMove==='dolly')d*=1.07-.12*eased;
      this.camera.position.set(c.x+Math.sin(yaw)*d*Math.cos(elevation),c.y+Math.sin(elevation)*d,c.z+Math.cos(yaw)*d*Math.cos(elevation));
      this.camera.lookAt(c);center.copy(c).setY(0);
    }else if(!this.freezeCamera){this.camera.position.set(center.x+Math.sin(angle)*distance*Math.cos(elevation),Math.max(0.12,targetY+h*0.025+Math.sin(elevation)*distance),center.z+Math.cos(angle)*distance*Math.cos(elevation));
    this.camera.lookAt(center.x, targetY, center.z); }
    // Wide exterior shots need depth precision for paths, water and road markings hundreds of metres away.
    const near=Math.max(.03,Math.min(.5,this.camera.position.distanceTo(center)/300));
    if(Math.abs(this.camera.near-near)>.001){this.camera.near=near;this.camera.updateProjectionMatrix();}
    const sun = this.set?.baked?.manifest.light.sun.direction;
    if (sun) this.key.position.set(center.x - sun[0] * 12, center.y - sun[1] * 12, center.z - sun[2] * 12);
    else this.key.position.set(center.x + (project.template === 'courtyard' ? -3.5 : 3.2), center.y + (relit(project) ? lightFor(project).keyHeight : 6), center.z + 4);
    // The lamp posts nearest the cast light it, each from just under its lamp (or lamps out of shot follow the cast).
    const nearest = Math.min(...this.lampPosts.map((p) => Math.hypot(p.x - center.x, p.z - center.z)));
    if (this.offCameraLamps || (this.lampPosts.length && nearest > 12)) {
      this.lamps.forEach((lamp) => { lamp.intensity = 0; });
      OFF_CAMERA_LAMPS.forEach((o, i) => { this.lamps[i].position.set(center.x + o[0], center.y + o[1], center.z + o[2]);this.lamps[i].intensity = STUDIO_LAMP.intensity * .7; });
    }
    else if (this.lampPosts.length) [...this.lampPosts].sort((a, b) => a.distanceToSquared(center) - b.distanceToSquared(center)).slice(0, this.lamps.length).forEach((p, i) => { this.lamps[i].position.set(p.x, p.y - .35, p.z);this.lamps[i].intensity = STUDIO_LAMP.intensity; });
    const shadowExtent=Math.max(5,...subjects.map(a=>a.group.position.distanceTo(center)+2));
    if(Math.abs(this.key.shadow.camera.right-shadowExtent)>0.01){Object.assign(this.key.shadow.camera,{left:-shadowExtent,right:shadowExtent,top:shadowExtent,bottom:-shadowExtent});this.key.shadow.camera.updateProjectionMatrix();}
    this.key.target.position.set(center.x,center.y+.8,center.z);this.rim.position.set(center.x-3,center.y+4,center.z-4);
    if (this.set?.group.userData.venue) applyCutaway(this.set.group, this.camera.position, (subjects.length ? subjects : onStage).flatMap((a) => { const p = position(a);return [new THREE.Vector3(p.x, p.y + a.height * .55, p.z), new THREE.Vector3(p.x, p.y + a.height * .95, p.z)]; }));
    this.atmosphere.update(time, this.camera);
    if (this.set?.baked) { if (this.glow) this.glow.render(); else this.renderBaked(); } else this.renderer.render(this.scene, this.camera);
    // Compositing in one output canvas makes preview, PNG and MP4 use exactly the same picture.
    const ctx = this.output.getContext('2d')!, W = this.output.width, H = this.output.height;
    ctx.drawImage(this.renderer.domElement, 0, 0);
    // A board that fills the frame covers the picture.
    for (const board of project.boards ?? []) if (board.place === 'frame') drawBoard(ctx, board, time, W, H);
    if (project.caption && project.title && this.titleCard) {
      const duration = durationOf(project),titleLift=(project.texts??[]).some(c=>c.style==='subtitle'&&c.anchor==='screen'&&c.y>.7&&time>=c.start&&time<c.start+c.duration)?.11:0;
      const opacity = Math.min(1, time / 0.65, (duration - time) / 0.4);
      ctx.save(); ctx.globalAlpha = Math.max(0, opacity);
      const gradient = ctx.createLinearGradient(0, H * 0.6, 0, H); gradient.addColorStop(0, 'rgba(0,0,0,0)'); gradient.addColorStop(1, 'rgba(0,0,0,.48)');
      ctx.fillStyle = gradient; ctx.fillRect(0, H * 0.6, W, H * 0.4);
      const pad = W * 0.05;
      ctx.fillStyle = '#e4b77e'; ctx.font = `600 ${Math.round(H * 0.016)}px system-ui, sans-serif`;
      ctx.fillText('A R A   S T U D I O', pad, H * (0.84-titleLift));
      let font = Math.round(H * (project.aspect === 'portrait' ? 0.033 : 0.042));
      do { ctx.font = `500 ${font--}px Georgia, serif`; } while (ctx.measureText(project.title).width > W - pad * 2 && font > 12);
      ctx.fillStyle = '#fff'; ctx.fillText(project.title, pad, H * (0.91-titleLift));
      ctx.restore();
    }
    this.textLayouts=drawTextCues(ctx,project.texts??[],time,W,H,id=>{
      const actor=this.actors.get(resolveTextActor(id));if(!actor)return;
      const bone=actor.mesh.skeleton.bones.find(b=>b.name==='HeadTop_End')??actor.mesh.skeleton.bones.find(b=>b.name==='Head'||b.name==='head');
      const point=bone?new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld):actor.group.position.clone().add(new THREE.Vector3(0,actor.height,0));
      if(bone?.name!=='HeadTop_End')point.y+=actor.height*.12;
      point.project(this.camera);if(point.z< -1||point.z>1||Math.abs(point.x)>1.1||Math.abs(point.y)>1.3)return;
      return{x:(point.x+1)/2,y:(1-point.y)/2};
    });
    if (this.darkness > 0) { ctx.save(); ctx.globalAlpha = Math.min(1, this.darkness); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    const visible = this.canvas.getContext('2d')!; visible.clearRect(0, 0, W, H); visible.drawImage(this.output, 0, 0);
    this.drawSelection(visible);
  }
  /**
   * A baked set in two passes: the set first, in its baked light alone (the cast's lights off, so nothing lights it
   * twice), then the cast and everything else over it in lights matched to the bake, keeping the set's depth so it
   * hides what's behind it.
   */
  private renderBaked() {
    const lights = [this.key, this.rim, this.fill], background = this.scene.background;
    for (const light of lights) light.visible = false;
    this.camera.layers.set(BAKED_LAYER);
    this.renderer.render(this.scene, this.camera);
    for (const light of lights) light.visible = true;
    this.camera.layers.set(0);
    this.scene.background = null;this.renderer.autoClear = false;
    this.renderer.render(this.scene, this.camera);
    this.renderer.autoClear = true;this.scene.background = background;
  }
  private pointerRay(x: number, y: number) {
    const rect=this.canvas.getBoundingClientRect();
    this.raycaster.setFromCamera(new THREE.Vector2((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2),this.camera);
    return this.raycaster.ray;
  }
  groundPoint(x: number, y: number, elevation=0) {
    const point=this.pointerRay(x,y).intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-elevation),new THREE.Vector3());
    return point?{x:point.x,z:point.z}:undefined;
  }
  pickActor(x: number, y: number) {
    this.pointerRay(x,y);let closest=Infinity,selected:string|undefined;
    for(const [id,actor]of this.actors){
      // Conservative posed-bone bounds avoid stale bind-pose bounds when picking animated meshes.
      const inverse=new THREE.Matrix4().copy(actor.mesh.matrixWorld).invert(),bounds=new THREE.Box3(),point=new THREE.Vector3();
      for(const bone of actor.mesh.skeleton.bones)bounds.expandByPoint(point.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(inverse));
      bounds.expandByScalar(actor.height*.25+(actor.character.params.weapon!=='none'?1:0));
      actor.mesh.boundingBox=bounds;actor.mesh.boundingSphere=bounds.getBoundingSphere(new THREE.Sphere());
      const hit=this.raycaster.intersectObject(actor.mesh,false)[0];if(hit&&hit.distance<closest){closest=hit.distance;selected=id;}
    }
    return selected;
  }
  /** Preview-only: a ring with a dark outline at the feet and a name tag above the head, legible on any set. */
  private drawSelection(ctx: CanvasRenderingContext2D) {
    const actor=this.selectionId?this.actors.get(this.selectionId):undefined;if(!actor)return;
    const W=this.canvas.width,H=this.canvas.height,origin=actor.stagePosition,radius=actor.height*.3;
    // Sized for the screen, whatever the film's resolution or the preview's size.
    const u=Math.max(W/1280,W/(this.canvas.clientWidth||W)),ring='#8ea6ff',ink='rgba(10,12,16,.8)';
    const project=(p:THREE.Vector3)=>{p.project(this.camera);return{x:(p.x+1)*W/2,y:(1-p.y)*H/2,z:p.z};};
    const stroke=()=>{ctx.strokeStyle=ink;ctx.lineWidth=5.5*u;ctx.stroke();ctx.strokeStyle=ring;ctx.lineWidth=2.6*u;ctx.stroke();};
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    this.drawRoutes(ctx,project,u,ring,ink);
    let visible=false,whole=true;const points=[];
    for(let i=0;i<=64;i++){const a=i/64*Math.PI*2,p=project(new THREE.Vector3(origin.x+Math.cos(a)*radius,origin.y+.018,origin.z+Math.sin(a)*radius));points.push(p);if(p.z< -1||p.z>1)whole=false;else if(p.x>=0&&p.x<=W&&p.y>=0&&p.y<=H)visible=true;}
    if(visible){
      ctx.beginPath();let started=false;for(const p of points){if(p.z< -1||p.z>1){started=false;continue;}if(!started)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);started=true;}
      if(whole){ctx.fillStyle='rgba(244,199,143,.2)';ctx.fill();}
      stroke();
    } else {
      // Close shots may exclude the feet; corner marks still identify the selected subject.
      const projected=actor.mesh.skeleton.bones.map(b=>project(new THREE.Vector3().setFromMatrixPosition(b.matrixWorld))).filter(p=>p.z>=-1&&p.z<=1);
      if(projected.length){const minX=Math.min(...projected.map(p=>p.x))-8*u,maxX=Math.max(...projected.map(p=>p.x))+8*u,minY=Math.min(...projected.map(p=>p.y))-8*u,maxY=Math.max(...projected.map(p=>p.y))+8*u;
        if(maxX>0&&minX<W&&maxY>0&&minY<H){const left=Math.max(8*u,minX),right=Math.min(W-8*u,maxX),top=Math.max(8*u,minY),bottom=Math.min(H-8*u,maxY),d=Math.min(18*u,W*.02);ctx.beginPath();for(const [x,y,sx,sy]of [[left,top,1,1],[right,top,-1,1],[left,bottom,1,-1],[right,bottom,-1,-1]]){ctx.moveTo(x+sx*d,y);ctx.lineTo(x,y);ctx.lineTo(x,y+sy*d);}stroke();}
      }
    }
    // Name tag, kept inside the frame.
    const bone=actor.mesh.skeleton.bones.find(b=>b.name==='HeadTop_End')??actor.mesh.skeleton.bones.find(b=>b.name==='Head'||b.name==='head');
    const head=bone?new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld):origin.clone().add(new THREE.Vector3(0,actor.height,0));
    if(bone?.name!=='HeadTop_End')head.y+=actor.height*.1;
    const tip=project(head);
    if(tip.z>=-1&&tip.z<=1){
      const name=actor.character.params.name||'Selected character',size=Math.round(13*u),padX=10*u,h=24*u,gap=10*u;
      ctx.font=`650 ${size}px system-ui,-apple-system,'Segoe UI',sans-serif`;const w=Math.min(W*.5,ctx.measureText(name).width+padX*2);
      const x=Math.min(W-w-6*u,Math.max(6*u,tip.x-w/2)),y=Math.min(H-h-6*u,Math.max(6*u,tip.y-gap-h-6*u)),r=h/2;
      ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowBlur=8*u;ctx.fillStyle=ring;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();ctx.shadowBlur=0;
      const px=Math.min(x+w-r,Math.max(x+r,tip.x));ctx.beginPath();ctx.moveTo(px-6*u,y+h-0.5);ctx.lineTo(px,y+h+6*u);ctx.lineTo(px+6*u,y+h-0.5);ctx.closePath();ctx.fill();
      ctx.fillStyle='#1d1f24';ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillText(name,x+w/2,y+h/2+0.5*u,w-padX*2);
    }
    ctx.restore();
  }
  private drawRoutes(ctx: CanvasRenderingContext2D, project: (p: THREE.Vector3) => { x: number; y: number; z: number }, u: number, colour: string, ink: string) {
    const eye = new THREE.Vector3().setFromMatrixPosition(this.camera.matrixWorld);
    // Whether furniture stands between the camera and a point on the floor (a ray through the furniture's boxes).
    const hidden = (p: THREE.Vector3) => this.routeOccluders.some(o => {
      const d = p.clone().sub(eye), lo = [o.bounds[0], o.bottom, o.bounds[1]], hi = [o.bounds[2], o.top, o.bounds[3]], from = [eye.x, eye.y, eye.z], dir = [d.x, d.y, d.z];
      let near = 0, far = .985;
      for (let k = 0; k < 3; k++) {
        if (Math.abs(dir[k]) < 1e-9) { if (from[k] < lo[k] || from[k] > hi[k]) return false; continue; }
        let a = (lo[k] - from[k]) / dir[k], b = (hi[k] - from[k]) / dir[k]; if (a > b) [a, b] = [b, a];
        near = Math.max(near, a); far = Math.min(far, b); if (near > far) return false;
      }
      return true;
    });
    for (const route of this.routes) {
      // Samples every few centimetres, each drawn plainly or faintly as the furniture hides it.
      const samples: { x: number; y: number; hidden: boolean }[] = [];
      for (let i = 1; i < route.points.length; i++) {
        const a = route.points[i - 1], b = route.points[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .06));
        for (let k = i === 1 ? 0 : 1; k <= n; k++) {
          const w = new THREE.Vector3(a.x + (b.x - a.x) * k / n, route.y + .02, a.z + (b.z - a.z) * k / n), q = project(w.clone());
          if (q.z < -1 || q.z > 1) return;
          samples.push({ x: q.x, y: q.y, hidden: hidden(w) });
        }
      }
      if (samples.length < 2) continue;
      const run = [0];for (let i = 1; i < samples.length; i++) run.push(run[i - 1] + Math.hypot(samples[i].x - samples[i - 1].x, samples[i].y - samples[i - 1].y));
      ctx.setLineDash([9 * u, 7 * u]);
      // Runs of plain and faint stretches, each one path so the dashes flow on.
      for (let i = 1; i < samples.length;) {
        const faint = samples[i - 1].hidden || samples[i].hidden;let j = i;
        while (j + 1 < samples.length && (samples[j].hidden || samples[j + 1].hidden) === faint) j++;
        ctx.globalAlpha = (route.selected ? 1 : .55) * (faint ? .3 : 1);ctx.lineDashOffset = run[i - 1];
        ctx.beginPath();ctx.moveTo(samples[i - 1].x, samples[i - 1].y);for (let k = i; k <= j; k++) ctx.lineTo(samples[k].x, samples[k].y);
        if (!faint) { ctx.strokeStyle = ink;ctx.lineWidth = 4.5 * u;ctx.stroke(); }
        ctx.strokeStyle = colour;ctx.lineWidth = 2 * u;ctx.stroke();i = j + 1;
      }
      ctx.setLineDash([]);ctx.lineDashOffset = 0;const end = samples[samples.length - 1];
      ctx.globalAlpha = (route.selected ? 1 : .55) * (end.hidden ? .3 : 1);
      ctx.beginPath();ctx.arc(end.x, end.y, 5 * u, 0, Math.PI * 2);ctx.fillStyle = colour;ctx.fill();ctx.strokeStyle = ink;ctx.lineWidth = 2 * u;ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  async warmup(project: StudioProject) { await prepareMouths(project);this.render(project, 0); await this.renderer.compileAsync(this.scene, this.camera); this.render(project, 0); }
  dispose() { new Set(this.actors.values()).forEach(a => a.dispose());this.bursts.forEach(b => b.dispose());this.blastTexture?.dispose(); this.atmosphere.dispose();this.glow?.dispose(); if (this.set) disposeSet(this.set.group); this.environment.dispose(); this.key.shadow.map?.dispose(); this.renderer.dispose(); }
}
/** The set as built for a scene: a lesson's build of it, and the time it's shown at when that isn't its own. */
const builtName = (p: StudioProject) => `${p.template}${p.lesson ? '|lesson' : ''}${relit(p) ? `@${sceneTime(p)}` : ''}${sceneWeather(p) !== 'clear' ? `~${sceneWeather(p)}` : ''}`;
