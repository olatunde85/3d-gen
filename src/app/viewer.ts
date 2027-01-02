import { stagePropFor, stageScenery, placeStageProp } from '../three/props/stage-props';
import { withRenderer } from '../core/usage';
import { Blood } from '../three/props/blood';
import * as THREE from 'three';
import { shadeInside } from '../three/cloth-inside';
import { SkirtLegs } from '../three/skirt-legs';
import {Vehicle} from '../three/props/vehicle';
import {DEFAULT_VEHICLE_STYLE,vehicleFor,vehicleLift,type VehicleChoice,type VehicleStyle} from '../core/props/vehicles';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Character } from '../core/human';
import { Animator, type Frame } from '../core/anim/evaluate';
import type { Clip } from '../core/anim/clips';
import { mirrored } from '../core/anim/clips/mirror';

/** A walk there and back (see Viewer.route). */
type Shot = [az: number, span: number];
export interface Route { from: number; to: number; walk: Clip; turn: Clip; turnBack: Clip; hold?: Clip; holdFor?: number }
import { localTransform, quatOf } from '../core/rig/rig';

/** The spotlight (see Viewer.spot): how much the set's own light dims at full spot, and how fast the stage eases (per second). */
const SPOT_DIM = 0.82, SPOT_RATE = 3.2;
/** The spotlight's strength at full spot. */
const SPOT_POWER = 3.4;

/** three.js viewport that displays a generated Character. */
export class Viewer {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
  private controls: OrbitControls;
  private mesh: THREE.Mesh | null = null;
  /** Closing the gap under a resting hand (HandTarget.touch): when to measure next, how many times so far, and the body's vertices (not the arms'). */
  private touchFit: { at: number; n: number; verts: number[] | null } = { at: 0, n: 0, verts: null };
  private helper: THREE.SkeletonHelper | null = null;
  private bones: THREE.Bone[] = [];
  private animator: Animator | null = null;
  private clip: Clip | null = null;
  private clipStart = 0;
  speed = 1;
  /** Preview root motion (travel) for locomotion clips. */
  rootMotion = false;
  /** Show the ladder, vault obstacle, ledge wall or cover with the clips built against them. */
  stageProps = true;
  /** Play sports clips left-footed (mirrored). */
  leftFooted = false;
  /** Play every clip mirrored, left for right (Ara Style's pose mirror). */
  mirror = false;
  private mirrorNow = () => this.mirror || (this.leftFooted && this.clip?.category === 'Sports');
  /** Show blood with the gunshot reactions. */
  blood = true;
  private bleed: Blood | null = null;
  private lastFrame: Frame | null = null;
  /** One fitted vehicle at a time; shared with Studio and exports. */
  private ride:Vehicle|null=null;
  private propGroup:THREE.Group|null=null;
  private stageKey='';
  private floor!:{ground:THREE.Object3D;grid:THREE.Object3D;water:THREE.Object3D};
  private rideKey='';
  private vehicleStyle:VehicleStyle=DEFAULT_VEHICLE_STYLE;
  private riderScale=1;
  private vehicle:VehicleChoice='none';
  private blendFrom: Frame | null = null;
  private blendStart = 0;
  /** Called with (clip, time) every frame while a clip plays (for the timeline UI). */
  onTick?: (clip: Clip | null, t: number) => void;
  private loader = new THREE.TextureLoader();
  private texCache = new Map<string, THREE.Texture>();
  /** For each cached texture, the count of characters shown when it was last used (see dropTextures). */
  private texUsed = new Map<string, number>();
  private shown = 0;
  /**
   * The last character's materials, kept until the next one has been drawn: their shader programs then stay in use,
   * so a character shown in place of a like one isn't held up compiling them all again.
   */
  private retired: THREE.Material[] = [];
  private pendingTextures = 0;
  private framedHeight = 0;
  /** The shown character's height (the close-up always follows it). */
  private height = 0;
  wireframe = false;
  showSkeleton = false;

  /** `alpha`: the canvas can be see-through where no set is drawn (Ara Style's transparent background). */
  constructor(private canvas: HTMLCanvasElement, private textureUrl: (file: string) => string, opts: { alpha?: boolean } = {}) {
    this.renderer = withRenderer(() => new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, alpha: !!opts.alpha }));
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.scene.background = new THREE.Color('#18181b');
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;

    const key = new THREE.DirectionalLight('#fff4ea', 2.4);
    key.position.set(2, 4, 3);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.015;
    Object.assign(key.shadow.camera, { left: -1.5, right: 1.5, top: 2.5, bottom: -0.5, near: 0.5, far: 12 });
    this.scene.add(key);
    const rim = new THREE.DirectionalLight('#b8c8ff', 1.2);
    rim.position.set(-2.5, 3, -3);
    this.scene.add(rim);
    this.lights = { key, rim };

    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(4, 64).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#2a2a2f', roughness: 1 }),
    );
    ground.receiveShadow = true;
    this.scene.add(ground);
    const grid = new THREE.GridHelper(8, 32, '#45454d', '#35353c');
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.5;
    grid.position.y = 0.001;
    this.scene.add(grid);
    // Swimming clips float at a water surface on the floor plane: show see-through water instead of the floor.
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(4, 64).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#2f8aa0', roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }),
    );
    water.visible = false;
    this.scene.add(water);
    this.floor = { ground, grid, water };

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.minDistance = 0.3;
    this.camera.position.set(1.4, 1.3, 4.2);
    this.controls.target.set(0, 0.9, 0);
    // Taking the camera in hand stops a route's shots for a while (see walkShots).
    this.controls.addEventListener('start', () => { this.shotsPausedTill = this.ms() / 1000 + 8; });

    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
    this.lastStep = this.ms();
    const loop = () => {
      requestAnimationFrame(loop);
      if (this.paused || this.recording) return;
      this.step();
    };
    loop();
  }

  /**
   * The viewer's clock, in milliseconds: the page's clock run at `timeScale` (0 holds every move where it is), or
   * the frame being recorded (see `record`).
   */
  private ms(): number {
    return this.fixedNow ?? this.clockAt + (performance.now() - this.clockReal) * this.clockRate;
  }
  private clockAt = performance.now();
  private clockReal = this.clockAt;
  private clockRate = 1;
  private fixedNow: number | null = null;
  private lastStep = 0;
  private recording = false;
  /** How fast moves play: 1 as recorded, 0.5 half as fast, 0 held still (the turn on the spot and a walk's camera too). */
  get timeScale(): number { return this.clockRate; }
  set timeScale(r: number) {
    this.clockAt = this.ms();
    this.clockReal = performance.now();
    this.clockRate = Math.max(0, r);
  }

  /** One frame: the character turned, walked and posed for the clock's time, and drawn. */
  private step() {
    const now = this.ms();
    if (this.turnSpeed) this.facing = (this.facing + this.turnSpeed * (now - this.lastStep) / 1000) % 360;
    this.lastStep = now;
    if (this.mesh) this.mesh.rotation.y = ((this.facing + this.routeYaw) * Math.PI) / 180;
    this.walk();
    this.tick();
    // a close look at an ear or a wrist follows the posed bone while the pose settles, then leaves the view to the user
    if (performance.now() < this.aimUntil && this.straightOn && !this.legs.length) this.frontView(false);
    this.controls.update();
    this.lightSpot();
    this.renderer.render(this.scene, this.camera);
    this.release();
  }
  private aimUntil = 0;

  /**
   * Records `frames` frames at `fps`, each `width` × `height` pixels, of what the crop frame holds (see `setCrop`; the
   * whole canvas without one), from the moment the call is made: the clock steps a frame at a time, however long each
   * takes to draw and `each` to keep, so moves play at their own speed in the recording. The canvas holds each frame
   * when `each` is called (its size changes while recording: cover it on the page).
   */
  async record(o: { width: number; height: number; frames: number; fps: number; each: (canvas: HTMLCanvasElement, frame: number) => Promise<void> | void; /** false: the whole view, as framed without the crop frame. */ crop?: boolean }) {
    const ratio = this.renderer.getPixelRatio(), start = this.ms(), v = o.crop === false ? null : this.cropView();
    if (!v) this.camera.clearViewOffset();
    this.recording = true;
    try {
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(o.width, o.height, false);
      if (v) this.camera.setViewOffset(v.full, v.r.h, v.r.x - v.left, 0, v.r.w, v.r.h);
      else { this.camera.aspect = o.width / o.height; this.camera.updateProjectionMatrix(); }
      for (let f = 0; f < o.frames; f++) {
        this.fixedNow = start + (f * 1000 * this.clockRate) / o.fps;
        this.step();
        await o.each(this.canvas, f);
      }
    } finally {
      // The clock carries on from the last frame recorded.
      this.clockAt = this.fixedNow ?? start;
      this.clockReal = performance.now();
      this.fixedNow = null;
      this.renderer.setPixelRatio(ratio);
      this.resize();
      this.recording = false;
    }
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.applyCrop();
    if (this.framing !== 'full') this.reframe();
  }

  /**
   * Pictures made for some texture files in place of the files themselves (Ara Style's tops without their mark):
   * `wants` says which (the same file always gets the same answer while it does), `make` makes one from the file's URL.
   */
  textureHook?: { wants(file: string): boolean; make(file: string, url: string): Promise<TexImageSource> };

  private texture(file: string, color: boolean): THREE.Texture {
    const custom = !!this.textureHook?.wants(file), key = file + color + (custom ? '|made' : '');
    let t = this.texCache.get(key);
    if (!t) {
      this.pendingTextures++;
      const done = () => { this.pendingTextures--; };
      const url = this.textureUrl(file);
      if (custom) {
        const made = new THREE.Texture();
        t = made;
        this.textureHook!.make(file, url).then((img) => { made.image = img; made.needsUpdate = true; done(); })
          // The file as it is, if the picture can't be made.
          .catch(() => this.loader.load(url, (x) => { made.image = x.image; made.needsUpdate = true; done(); }, undefined, done));
      } else t = this.loader.load(url, done, undefined, done);
      t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = 8;
      t.wrapS = t.wrapT = THREE.RepeatWrapping; // procedural fabrics tile beyond 0..1
      this.texCache.set(key, t);
    }
    this.texUsed.set(key, this.shown);
    return t;
  }

  /**
   * Frees the textures no character among the last `keep` shown has used (the cache otherwise keeps every texture
   * ever shown, on the graphics card too). One asked for again later loads again.
   */
  dropTextures(keep: number) {
    for (const [key, at] of this.texUsed) {
      if (this.shown - at < keep) continue;
      this.texCache.get(key)?.dispose();
      this.texCache.delete(key);
      this.texUsed.delete(key);
    }
  }

  /**
   * Takes the character away, letting its data go (for a viewer that only makes pictures, between them). Its materials
   * are kept until the next character is drawn, so the shader programs they use are kept for it.
   */
  clear() {
    this.bleed?.dispose();
    this.bleed = null;
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      if (this.mesh instanceof THREE.SkinnedMesh) this.mesh.skeleton.dispose();
      this.release();
      this.retired = this.mesh.material as THREE.Material[];
      this.mesh = null;
    }
    this.skirtLegs?.dispose();
    this.skirtLegs = undefined;
    this.bones = [];
    this.animator = null;
    this.touchFit = { at: 0, n: 0, verts: null };
    this.drawSkeleton();
    // The renderer's lists of what it drew last would otherwise hold on to the character until the next frame.
    this.renderer.renderLists.dispose();
  }

  /** Lets the materials of the character replaced go, once its successor has been drawn. */
  private release() {
    for (const m of this.retired) m.dispose();
    this.retired = [];
  }

  /** Keeps the shown character's skirt off its legs. */
  private skirtLegs?: SkirtLegs;

  /**
   * Where point `index` of the shown character's mesh is drawn, in the mesh's space: skinned, and pushed off the legs
   * where the cloth hangs free of them (see SkirtLegs.getVertexPosition). Undefined before a character is shown.
   */
  vertexPosition(index: number, target = new THREE.Vector3()): THREE.Vector3 | undefined {
    if (!(this.mesh instanceof THREE.SkinnedMesh)) return this.mesh ? target.fromBufferAttribute(this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute, index) : undefined;
    return this.skirtLegs ? this.skirtLegs.getVertexPosition(this.mesh, index, target) : this.mesh.getVertexPosition(index, target);
  }

  show(ch: Character) {
    const { mesh: m } = ch;
    this.bleed?.dispose();
    this.bleed = null;
    this.shown++;
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      if (this.mesh instanceof THREE.SkinnedMesh) this.mesh.skeleton.dispose();
      // Two characters shown without a frame between: the first one's materials go now (the second's keep the programs).
      this.release();
      this.retired = this.mesh.material as THREE.Material[];
    }
    this.skirtLegs?.dispose();
    this.skirtLegs = undefined;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(m.normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(m.uvs, 2));
    if (m.morphs) {
      // Facial blend shapes (offsets relative to the rest positions).
      geo.morphAttributes.position = m.morphs.deltas.map((d, i) => {
        const a = new THREE.BufferAttribute(d, 3);
        a.name = m.morphs!.names[i];
        return a;
      });
      geo.morphTargetsRelative = true;
    }
    const total = m.groups.reduce((n, g) => n + g.indices.length, 0);
    const index = new Uint32Array(total);
    let o = 0;
    for (const g of m.groups) {
      index.set(g.indices, o);
      geo.addGroup(o, g.indices.length, g.material);
      o += g.indices.length;
    }
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    const mats = m.materials.map((mt) => {
      const mat = mt.unlit ? new THREE.MeshBasicMaterial({
        name: mt.name, color: mt.color, map: mt.map ? this.texture(mt.map, true) : null,
        side: mt.doubleSided ? THREE.DoubleSide : THREE.FrontSide, wireframe: this.wireframe, toneMapped: false,
      }) : new THREE.MeshStandardMaterial({
        name: mt.name,
        color: new THREE.Color(mt.color),
        roughness: mt.roughnessMap ? 1 : mt.roughness,
        metalness: mt.metalness,
        map: mt.map ? this.texture(mt.map, true) : null,
        normalMap: mt.normalMap ? this.texture(mt.normalMap, false) : null,
        roughnessMap: mt.roughnessMap ? this.texture(mt.roughnessMap, false) : null,
        metalnessMap: mt.roughnessMap ? this.texture(mt.roughnessMap, false) : null,
        side: mt.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
        emissive: mt.emissive ? new THREE.Color(mt.emissive) : new THREE.Color(0),
        emissiveIntensity: mt.emissive ? 1.6 : 0,
        wireframe: this.wireframe,
      });
      // Double-sided cloth would otherwise shadow itself (acne).
      if (mt.doubleSided) mat.shadowSide = THREE.FrontSide;
      if (mt.doubleSided && mt.inside !== undefined && mat instanceof THREE.MeshStandardMaterial) shadeInside(mat, mt.inside);
      if (mt.alpha === 'mask') {
        mat.alphaTest = 0.5;
        mat.alphaToCoverage = true;
      } else if (mt.alpha === 'blend') {
        mat.transparent = true;
        mat.opacity = mt.opacity ?? 1;
        mat.depthWrite = !!mt.keepDepth;
        // Without an alpha test, transparent texels of a textured overlay (tattoos, stubble) would still cast shadows.
        if (mt.map) mat.alphaTest = 0.01;
      }
      return mat;
    });
    if (ch.rig && m.joints && m.weights) {
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(m.joints, 4));
      geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(m.weights, 4));
      // A skirt is kept off the legs as they move.
      this.skirtLegs = SkirtLegs.for(ch);
      this.skirtLegs?.dress(geo, m.hang!, mats);
      const sk = new THREE.SkinnedMesh(geo, mats);
      this.skirtLegs?.shadows(sk);
      this.bones = ch.rig.bones.map((b, i) => {
        const bone = new THREE.Bone();
        bone.name = b.name;
        const { t, R } = localTransform(ch.rig!.bones, i);
        bone.position.set(...t);
        bone.quaternion.set(...quatOf(R));
        return bone;
      });
      ch.rig.bones.forEach((b, i) => (b.parent >= 0 ? this.bones[b.parent] : sk).add(this.bones[i]));
      sk.updateMatrixWorld(true);
      sk.bind(new THREE.Skeleton(this.bones));
      this.mesh = sk;
    } else {
      this.bones = [];
      this.mesh = new THREE.Mesh(geo, mats);
    }
    // Resting expression (animation updates it per frame on rigged characters).
    m.morphs?.defaults.forEach((x, i) => this.mesh!.morphTargetInfluences && (this.mesh!.morphTargetInfluences[i] = x));
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.scene.add(this.mesh);
    this.findSoles();
    this.drawSkeleton();
    this.animator = ch.rig && this.bones.length ? new Animator(ch.rig, ch.face) : null;
    this.touchFit = { at: this.ms() / 1000 + 0.6, n: 0, verts: null };
    this.dropVehicle();
    this.vehicle = ch.params.vehicle ?? 'none';this.vehicleStyle=ch.params.vehicleStyle??DEFAULT_VEHICLE_STYLE;this.riderScale=ch.rig?Math.max(...ch.rig.bones.flatMap(b=>[b.head[1],b.tail[1]]))/1.8:ch.height/1.8;

    // Re-frame only when the height changes noticeably, so tweaking sliders doesn't jump the camera;
    // the face close-up always follows the face.
    this.height = ch.height;
    if (Math.abs(ch.height - this.framedHeight) > 0.2 || (this.faceMode && Math.abs(ch.height - this.framedHeight) > 0.02)) {
      this.framedHeight = ch.height;
      this.frame();
    }
    this.tick();
  }

  private faceMode = false;
  /** A clip that climbs (up or down a ladder) plays with the body raised: the full-body view frames it higher. */
  private climbing = false;

  private frame() {
    const h = this.framedHeight || 1.75;
    if (this.faceMode) {
      this.controls.target.set(0, h * 0.93, 0.02);
      this.camera.position.set(0.22, h * 0.95, 0.7);
    } else if(this.ride){
      const box=this.ride.bounds,size=box.getSize(new THREE.Vector3()),centre=box.getCenter(new THREE.Vector3());centre.y=Math.max(centre.y,this.height*.55);const d=Math.max(size.x,size.y+this.height*.4,size.z)*1.4+.5;this.controls.target.copy(centre);this.camera.position.copy(centre).add(new THREE.Vector3(d*.4,d*.28,d));
    } else if (this.straightOn && !this.climbing) {
      this.frontView();
    } else {
      // Full body with a little headroom for jumps and raised weapons; a climb from the floor to the top of the reach.
      const dist = this.climbing ? h * 3 + 0.5 : h * 2.45 + 0.5, mid = this.climbing ? h * 0.75 : h * 0.5;
      this.controls.target.set(0, mid, 0);
      this.camera.position.set(dist * 0.33, mid + h * 0.1, dist);
    }
  }

  /** Close-up on the face (or back to full body). */
  focusFace(on: boolean) {
    this.faceMode = on;
    if (this.height) this.framedHeight = this.height;
    this.frame();
  }

  private drawSkeleton() {
    if (this.helper) {
      this.scene.remove(this.helper);
      this.helper.dispose();
      this.helper = null;
    }
    if (!this.mesh || !this.bones.length) return;
    this.helper = new THREE.SkeletonHelper(this.mesh);
    (this.helper.material as THREE.LineBasicMaterial).depthTest = false;
    this.helper.renderOrder = 10;
    this.helper.visible = this.showSkeleton;
    this.scene.add(this.helper);
  }

  private tick() {
    if (!this.animator) return;
    const now = this.ms() / 1000;
    let t = 0, el = 0;
    let frame: Frame;
    if (this.clip) {
      el = (now - this.clipStart) * this.speed;
      t = this.clip.loop ? el % this.clip.duration : Math.min(el, this.clip.duration);
      frame = this.animator.frame(this.clip, t, { rootMotion: this.rootMotion, mirror: this.mirrorNow(), faceTime: now,vehicleLift:vehicleFor(this.vehicle,this.clip.id)?vehicleLift(vehicleFor(this.vehicle,this.clip.id)!,this.riderScale,this.vehicleStyle):0 });
    } else frame = { ...this.animator.bind(), morph: this.animator.restFace(now) };
    // Crossfade from the previous clip over 0.25 s.
    if (this.blendFrom) {
      const w = Math.min(1, (now - this.blendStart) / 0.25);
      if (w >= 1 || this.blendFrom.rot.length !== frame.rot.length) this.blendFrom = null;
      else {
        const from = this.blendFrom;
        const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
        frame = {
          ...frame,
          rot: frame.rot.map((q, i) => {
            qa.set(...from.rot[i]);
            qb.set(...q);
            qa.slerp(qb, w);
            return [qa.x, qa.y, qa.z, qa.w];
          }),
          rootPos: new Map([...frame.rootPos].map(([i, p]) => {
            const f = from.rootPos.get(i) ?? p;
            return [i, [f[0] + (p[0] - f[0]) * w, f[1] + (p[1] - f[1]) * w, f[2] + (p[2] - f[2]) * w]];
          })),
          morph: frame.morph,
        };
      }
    }
    if(this.clip)this.animator.placeParcel(frame,this.clip,t,this.rootMotion);
    this.lastFrame = frame;
    // Follow travelling characters with the camera target.
    if (this.rootMotion && this.clip?.travel) {
      const rp = [...frame.rootPos.values()][0];
      if (rp) this.controls.target.set(rp[0], this.controls.target.y, rp[2]);
    }
    frame.rot.forEach((q, i) => {this.bones[i].quaternion.set(q[0], q[1], q[2], q[3]);this.bones[i].scale.set(...(frame.scale?.get(i)??[1,1,1]));});
    for (const [i, p] of frame.rootPos) this.bones[i].position.set(p[0], p[1], p[2]);
    this.fitTouch(now);
    this.keepOnFloor();
    const inf = this.mesh?.morphTargetInfluences;
    if (inf) {
      // Face: the clip's weights, or the resting expression in the bind pose; crossfaded like the bones.
      const want = frame.morph ?? this.animator.face?.defaults ?? [];
      const w = this.blendFrom ? Math.min(1, (now - this.blendStart) / 0.25) : 1;
      want.forEach((x, i) => (inf[i] = inf[i] + (x - inf[i]) * w));
    }
    this.updateStageProp(t);
    // Blood keeps spreading while the last pose holds.
    this.updateBlood(el);
    const swimming = this.clip?.category === 'Swimming';
    this.floor.water.visible = swimming;this.floor.ground.visible = !swimming && this.stage !== 'venue' && this.stage !== 'clear';this.floor.grid.visible = !swimming && this.stage === 'floor';
    this.updateVehicle(frame,t);
    this.onTick?.(this.clip, t);
  }

  /** The lowest points of the made figure (soles, or bare feet): checked each frame by keepOnFloor. */
  private soles: number[] = [];
  private floorTick = 0;
  private findSoles() {
    this.soles = [];
    const pos = this.mesh?.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (!pos) return;
    let lo = Infinity;
    for (let i = 0; i < pos.count; i++) lo = Math.min(lo, pos.getY(i));
    // The lowest point in each centimetre of the plan, within 8 mm of the bottom: the whole of each sole's outline, where
    // a turning sole dips, in a few hundred points.
    const cell = new Map<string, number>();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i); if (y > lo + 0.008) continue;
      const k = `${Math.round(pos.getX(i) * 100)},${Math.round(pos.getZ(i) * 100)}`, j = cell.get(k);
      if (j === undefined || y < pos.getY(j)) cell.set(k, i);
    }
    this.soles = [...cell.values()];
  }
  /**
   * Posed, a figure's lowest points can dip below where they were made: a sole turns with the foot, its heel and toe
   * going down a few millimetres. The figure is lifted by the deepest dip (up to 3 cm), never lowered, so shoes stand on
   * the floor and a raised foot or a jump is left as it is. Not in the water or on a vehicle.
   */
  private keepOnFloor() {
    const m = this.mesh;
    if (!m || !(m instanceof THREE.SkinnedMesh) || !this.soles.length || (this.floorTick = (this.floorTick + 1) % 2)) return;
    if (this.clip?.category === 'Swimming' || this.ride) { m.position.y = 0; return; }
    m.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    let lo = Infinity;
    for (const i of this.soles) { this.vertexPosition(i, v); lo = Math.min(lo, v.y); }
    if (Number.isFinite(lo)) m.position.y = Math.min(0.03, Math.max(0, -lo));   // posed points are in the figure's own space
  }
  private updateVehicle(frame:Frame,time:number){
    const id=this.clip&&vehicleFor(this.vehicle,this.clip.id),key=id?`${id}:${this.clip!.id}`:'';
    if(!id){if(this.ride){this.dropVehicle();if(!this.faceMode)this.frame();}return;}
    if(key!==this.rideKey){
      this.dropVehicle();this.ride=new Vehicle(id,this.animator!.rig,this.animator!,this.clip!,this.vehicleStyle);this.rideKey=key;this.scene.add(this.ride.group);
      if(!this.faceMode)this.frame();
    }
    this.ride!.update(time,frame);
  }
  /** The clip's stage prop (rebuilt when the clip, character or switch changes). */
  private updateStageProp(t: number) {
    const mirror = this.leftFooted && this.clip?.category === 'Sports';
    const key = this.stageProps && this.clip && stagePropFor(this.clip.id) ? `${this.clip.id}:${this.riderScale}:${mirror}` : '';
    if (key !== this.stageKey) {
      if (this.propGroup) { this.scene.remove(this.propGroup); this.propGroup.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); }
      this.propGroup = key ? stageScenery(this.clip!.id, this.riderScale, mirror) ?? null : null;
      if (this.propGroup) this.scene.add(this.propGroup);
      this.stageKey = key;
    }
    if (this.propGroup) placeStageProp(this.propGroup, this.clip!.travel, t, this.riderScale, this.rootMotion);
  }
  /** Blood for a gunshot reaction, built the first time one plays on this character. */
  private updateBlood(t: number) {
    const shot = this.blood && !!this.clip?.wounds && this.mesh instanceof THREE.SkinnedMesh && !!this.animator;
    if (shot && !this.bleed) { this.bleed = new Blood(this.mesh as THREE.SkinnedMesh, this.animator!, this.riderScale); this.scene.add(this.bleed.group); }
    this.bleed?.update(shot ? [{ clip: this.clip!, elapsed: t }] : []);
  }
  private dropVehicle(){if(this.ride){this.scene.remove(this.ride.group);this.ride.dispose();this.ride=null;this.rideKey='';}}

  /**
   * A resting hand (a hand on the hip) meets this body: a few times after the clip starts, the gap from the palm to
   * the nearest point of the body or its clothes is measured, and the animator moves the hand by what's left over
   * (the palm's own thickness kept). No clip can know how wide a body and its clothes are.
   */
  private fitTouch(now: number) {
    const f = this.touchFit, a = this.animator, mesh = this.mesh as THREE.SkinnedMesh | null;
    if (!a || !this.clip || !mesh?.isSkinnedMesh || f.n >= 3 || now < f.at) return;
    const ik = (this.mirrorNow() ? mirrored(this.clip) : this.clip).sample(0).ik, sides = (['Left', 'Right'] as const).filter((sd) => ik?.[sd]?.touch);
    if (!sides.length) { f.n = 3; return; }
    f.at = now + 0.25; f.n++;
    mesh.updateMatrixWorld(true);
    const geo = mesh.geometry, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
    if (!f.verts) {
      const arm = new Set(this.bones.flatMap((b, i) => (/hand|arm|wrist|finger|thumb|metacarpal|clavicle|shoulder/i.test(b.name) ? [i] : [])));
      f.verts = [];
      for (let i = 0; i < geo.attributes.position.count; i++) {
        let top = 0, w = -1;
        for (let k = 0; k < 4; k++) { const x = sw.getComponent(i, k); if (x > w) { w = x; top = si.getComponent(i, k); } }
        if (!arm.has(top)) f.verts.push(i);
      }
    }
    const v = new THREE.Vector3(), near = new THREE.Vector3();
    for (const sd of sides) {
      const l = sd[0], knuckles = [`${sd}HandIndex1`, `${sd}HandMiddle1`, `${sd}HandRing1`, `finger2-1.${l}`, `finger3-1.${l}`, `finger4-1.${l}`].map((n) => this.bones.find((b) => b.name === n)).filter((b): b is THREE.Bone => !!b);
      if (!knuckles.length) continue;
      const palm = knuckles.reduce((p, b) => p.add(mesh.worldToLocal(b.getWorldPosition(v.clone()))), new THREE.Vector3()).multiplyScalar(1 / knuckles.length);
      let best = Infinity;
      for (const i of f.verts) { mesh.getVertexPosition(i, v); const d = v.distanceToSquared(palm); if (d < best) { best = d; near.copy(v); } }
      const gap = Math.sqrt(best), move = gap - 0.013 * this.riderScale;
      if (!isFinite(gap) || Math.abs(move) < 0.001) continue;
      const dir = near.sub(palm).normalize().multiplyScalar(move), was = a.touch[sd] ?? [0, 0, 0];
      a.touch[sd] = [was[0] + dir.x, was[1] + dir.y, was[2] + dir.z];
    }
  }

  /** Play a clip (null = bind pose). One-shot clips hold their last frame. */
  play(clip: Clip | null) {
    if (this.lastFrame) {
      this.blendFrom = this.lastFrame;
      this.blendStart = this.ms() / 1000;
    }
    this.clip = clip;
    this.clipStart = this.ms() / 1000;
    this.touchFit = { ...this.touchFit, at: this.clipStart + 0.6, n: 0 };
    if (this.animator) this.animator.touch = {};
    const climbing = !!clip?.travel?.[1];
    if (climbing !== this.climbing) { this.climbing = climbing;if (!this.faceMode) this.frame(); }
    this.tick();
  }

  get playing(): Clip | null {
    return this.clip;
  }

  /** Seconds into the playing clip: looping clips wrap, one-shots hold at their end. */
  get clipTime(): number {
    if (!this.clip) return 0;
    const t = this.ms() / 1000 - this.clipStart;
    return this.clip.loop ? t % this.clip.duration : Math.min(t, this.clip.duration);
  }

  setWireframe(on: boolean) {
    this.wireframe = on;
    if (this.mesh) for (const m of this.mesh.material as THREE.MeshStandardMaterial[]) m.wireframe = on;
  }

  setSkeleton(on: boolean) {
    this.showSkeleton = on;
    if (this.helper) this.helper.visible = on;
  }

  private lights!: { key: THREE.DirectionalLight; rim: THREE.DirectionalLight };
  private wall: THREE.Mesh | null = null;
  private stage: 'floor' | 'wall' | 'white' | 'clear' | 'venue' = 'floor';
  private venue: THREE.Group | null = null;
  /** Which way the character faces, in degrees (0 = towards the camera's start); the set and lights stay put. */
  facing = 0;
  /** Degrees per second the character turns on the spot (0 = still). */
  turnSpeed = 0;

  /**
   * The set the character stands in: the builder's dark floor with its grid; Ara Style's warm studio wall, lit from the
   * front left so the character casts a soft shadow on the wall behind; the white studio (the same wall and floor in
   * white, lit white); nothing at all (`clear`: the canvas see-through round the character, with only its shadow on
   * the floor, for a viewer made with `alpha`); or one of Studio's sets (a venue: its group, colours and exposure),
   * the character standing at its origin.
   */
  setStage(stage: 'floor' | 'wall' | 'white' | 'clear' | { group: THREE.Group; background: string; key: string; fill: string; exposure: number }) {
    this.undim();
    const kind = typeof stage === 'string' ? stage : 'venue';
    if (this.venue) { this.scene.remove(this.venue); this.venue = null; }
    this.stage = kind;
    const venue = typeof stage === 'string' ? null : stage, { key, rim } = this.lights, ground = this.floor.ground as THREE.Mesh;
    const wall = kind === 'wall', white = kind === 'white', clear = kind === 'clear', studio = white || clear;
    if ((wall || white) && !this.wall) {
      this.wall = new THREE.Mesh(new THREE.PlaneGeometry(16, 8), new THREE.MeshStandardMaterial({ color: '#ad8670', roughness: 1 }));
      this.wall.position.set(0, 4, -0.55);
      this.wall.receiveShadow = true;
      this.scene.add(this.wall);
    }
    if (this.wall) {
      this.wall.visible = wall || white;
      (this.wall.material as THREE.MeshStandardMaterial).color.set(white ? '#efeeeb' : '#ad8670');
    }
    if (clear && !this.shadowFloor) {
      this.shadowFloor = new THREE.Mesh(new THREE.CircleGeometry(12, 64).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.22 }));
      this.shadowFloor.receiveShadow = true;
      this.scene.add(this.shadowFloor);
    }
    if (this.shadowFloor) this.shadowFloor.visible = clear;
    if (venue) {
      this.venue = venue.group;
      // Ceilings would hide the character from the camera's height; the camera stays inside the set's open floor.
      venue.group.traverse((o) => { if (o.userData.ceiling) o.visible = false; });
      this.scene.add(venue.group);
    }
    this.scene.background = clear ? null : new THREE.Color(venue ? venue.background : wall ? '#ad8670' : white ? '#efeeeb' : '#18181b');
    this.scene.fog = venue ? new THREE.Fog(venue.background, 12, 45) : null;
    this.renderer.toneMappingExposure = venue ? venue.exposure : studio ? 1.0 : 1.1;
    (ground.material as THREE.MeshStandardMaterial).color.set(wall ? '#9c7560' : white ? '#e4e2de' : '#2a2a2f');
    ground.visible = kind !== 'venue' && !clear;
    this.floor.grid.visible = kind === 'floor';
    // The key light keeps with a walker (see walk): it is placed where it would be with the character where it is.
    key.position.set(...((venue ? [3.2, 6, 4] : wall || studio ? [-2.6, 3.0, 3.2] : [2, 4, 3]) as [number, number, number])).add(this.walked);
    key.color.set(venue ? venue.key : wall ? '#ffdcb8' : studio ? '#fffaf4' : '#fff4ea');
    key.intensity = venue ? 3 : wall ? 2.6 : studio ? 2.3 : 2.4;
    Object.assign(key.shadow.camera, venue ? { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 25 } : wall || studio ? { left: -3, right: 3, top: 3.5, bottom: -1.5, near: 0.5, far: 14 } : { left: -1.5, right: 1.5, top: 2.5, bottom: -0.5, near: 0.5, far: 12 });
    key.shadow.camera.updateProjectionMatrix();
    rim.color.set(venue ? venue.fill : wall ? '#ffd0a8' : studio ? '#f4f6ff' : '#b8c8ff');
    rim.intensity = venue ? 1.8 : wall ? 0.5 : studio ? 0.8 : 1.2;
    this.scene.environmentIntensity = venue ? 0.5 : wall ? 0.7 : studio ? 0.75 : 0.55;
  }
  /**
   * The spotlight (Ara Style, while a look comes in): at 1 the set's own lights, its glow and its backdrop are dimmed
   * (SPOT_DIM) and one light from above, on the camera's side, falls on the character, with a pool of light round its
   * feet; at 0 the set is lit as usual. The stage eases from one to the other (SPOT_RATE), on the clock of the page, so
   * it eases while moves are held still too.
   */
  spot = 0;
  private spotNow = 0;
  private spotAt = 0;
  private spotLight: THREE.SpotLight | null = null;
  /** The set's lights, glow and backdrop as they were before the spotlight dimmed them. */
  private lit = { lights: new Map<THREE.Light, number>(), glow: -1, backdrop: null as THREE.Color | null };

  private lightSpot() {
    const t = performance.now(), dt = this.spotAt ? Math.min(0.1, (t - this.spotAt) / 1000) : 0;
    this.spotAt = t;
    if (!this.spot && !this.spotNow) return;
    this.spotNow += (this.spot - this.spotNow) * (1 - Math.exp(-dt * SPOT_RATE));
    if (Math.abs(this.spot - this.spotNow) < 0.003) this.spotNow = this.spot;
    if (!this.spotNow) { this.undim(); if (this.spotLight) this.spotLight.visible = false; return; }
    const a = this.spotNow * this.spotNow * (3 - 2 * this.spotNow), dim = 1 - SPOT_DIM * a;
    let light = this.spotLight;
    if (!light) {
      light = this.spotLight = new THREE.SpotLight('#fff3e6', 0, 0, 0.36, 0.75, 0);
      light.castShadow = true;
      light.shadow.mapSize.set(1024, 1024);
      light.shadow.bias = -0.0004;
      light.shadow.normalBias = 0.02;
      this.scene.add(light, light.target);
    }
    light.visible = true;
    light.intensity = SPOT_POWER * a;
    // From above, on the camera's side of the character, aimed at its middle.
    const h = this.height || 1.7, at = new THREE.Vector3(this.walked.x, h * 0.5, this.walked.z);
    const side = this.camera.position.clone().sub(at).setY(0);
    if (side.lengthSq() < 1e-6) side.set(0, 0, 1);
    light.position.copy(at).addScaledVector(side.normalize(), 1.4).add(new THREE.Vector3(0, h * 1.55, 0));
    light.target.position.copy(at);
    light.target.updateMatrixWorld();
    const lit = this.lit;
    this.scene.traverse((o) => {
      const l = o as THREE.Light;
      if (!l.isLight || l === light) return;
      if (!lit.lights.has(l)) lit.lights.set(l, l.intensity);
      l.intensity = lit.lights.get(l)! * dim;
    });
    if (lit.glow < 0) lit.glow = this.scene.environmentIntensity;
    this.scene.environmentIntensity = lit.glow * dim;
    if (this.scene.background instanceof THREE.Color) {
      lit.backdrop ??= this.scene.background.clone();
      this.scene.background.copy(lit.backdrop).multiplyScalar(dim);
    }
  }

  /** The set's lights, glow and backdrop as they were before the spotlight. */
  private undim() {
    const lit = this.lit;
    for (const [l, v] of lit.lights) l.intensity = v;
    lit.lights.clear();
    if (lit.glow >= 0) this.scene.environmentIntensity = lit.glow;
    lit.glow = -1;
    if (lit.backdrop && this.scene.background instanceof THREE.Color) this.scene.background.copy(lit.backdrop);
    lit.backdrop = null;
  }

  /** The floor that shows only shadows, on the clear stage. */
  private shadowFloor: THREE.Mesh | null = null;

  /**
   * A route (Ara Style): the character walks `walk` the way it faces from `from` to `to` metres (as many whole strides
   * as fit), holds `hold` for `holdFor` seconds, turns round with `turn`, walks back with its back to the camera, turns
   * round with `turnBack` and sets out again, over and over. The camera and the key light keep with it, looking from
   * where they were, so the walk back is seen from behind. Null = in place.
   */
  get route(): Route | null { return this.routeOf; }
  set route(r: Route | null) {
    const had = !!this.legs.length;
    this.routeOf = r;
    this.legs = [];
    this.shot = null;
    if (!r || !this.animator || !r.walk.travel?.[2]) {
      if (r) this.routeOf = null;
      this.routeYaw = 0;
      // Back in place, framed as before the walk.
      if (had && this.mesh) {
        this.lights.key.position.sub(this.walked);
        this.lights.key.target.position.sub(this.walked);
        this.lights.key.target.updateMatrixWorld();
        this.walked.set(0, 0, 0);
        this.mesh.position.x = this.mesh.position.z = 0;
        this.frame();
      }
      return;
    }
    // A recorded walk can travel a little off the way its hips face: the walker is turned to put its travel on the line.
    const [tx, , tz] = r.walk.travel, off = (Math.atan2(tx, tz) * 180) / Math.PI;
    const stride = Math.hypot(tx, tz) * r.walk.duration * this.animator.scale, n = Math.max(1, Math.floor((r.to - r.from) / stride));
    const walk = n * r.walk.duration, end = r.from + n * stride, hold = r.hold ? r.holdFor ?? 1 : 0;
    // Each leg's shots, [azimuth, span] by how far into the leg: the azimuth in degrees round the character from straight
    // ahead of the walk out (0 = in front of it on the way out, behind it on the way back), the span how much of its
    // height the picture holds (1.12 = the whole figure, close; 1.6 = the whole figure with room round it). Every shot
    // shows the whole body.
    this.legs = [
      { clip: r.walk, d: walk, at: (t) => r.from + (t / walk) * (end - r.from), yaw: -off, shot: (f) => (f < 0.45 ? [0, 1.55] : [34, 1.1]) },
      ...(r.hold ? [{ clip: r.hold, d: hold, at: () => end, yaw: 0, shot: (): Shot => [14, 1.12] }] : []),
      { clip: r.turn, d: r.turn.duration, at: () => end, yaw: 0, shot: () => [40, 1.25] },
      { clip: r.walk, d: walk, at: (t) => end - (t / walk) * (end - r.from), yaw: 180 - off, shot: (f) => (f < 0.5 ? [0, 1.45] : [100, 1.12]) },
      { clip: r.turnBack, d: r.turnBack.duration, at: () => r.from, yaw: 180, shot: () => [50, 1.35] },
    ];
    this.routeStart = this.ms() / 1000;
    this.leg = -1;
  }
  private routeOf: Route | null = null;
  private legs: { clip: Clip; d: number; at: (t: number) => number; yaw: number; shot: (f: number) => Shot }[] = [];
  /** The route's camera: the shot it is easing towards, as it is now; null = not started (or not on a route). */
  private shot: { az: number; span: number; at: number } | null = null;
  private shotsPausedTill = 0;
  private leg = -1;
  private routeStart = 0;
  /** Degrees the route has turned the character from `facing` (about 180 on the way back). */
  private routeYaw = 0;
  private walked = new THREE.Vector3();
  private walk() {
    if (!this.mesh) return;
    const to = new THREE.Vector3();
    if (this.routeOf && this.legs.length) {
      const now = this.ms() / 1000, total = this.legs.reduce((s, l) => s + l.d, 0);
      let t = ((now - this.routeStart) * this.speed) % total, i = 0;
      while (i < this.legs.length - 1 && t >= this.legs[i].d) t -= this.legs[i++].d;
      const leg = this.legs[i];
      if (i !== this.leg) {
        // Into the next leg: crossfade from the last frame, turned with the character when it has just turned round
        // (the turn's own last frame faces back, the walk's first faces forward).
        const from = this.lastFrame, turned = leg.yaw - this.routeYaw;
        this.leg = i;
        this.clip = leg.clip;
        this.routeYaw = leg.yaw;
        if (from) { this.blendFrom = turned ? this.turnFrame(from, -turned) : from; this.blendStart = now; }
      }
      this.clipStart = now - t / (this.speed || 1);
      const yaw = (this.facing * Math.PI) / 180;
      to.set(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(leg.at(t));
      this.mesh.rotation.y = ((this.facing + this.routeYaw) * Math.PI) / 180;
      this.walkShots(leg.shot(t / leg.d), to, now);
    }
    const d = to.clone().sub(this.walked);
    if (!d.lengthSq()) return;
    this.walked.copy(to);
    this.mesh.position.x = to.x;
    this.mesh.position.z = to.z;
    this.camera.position.add(d);
    this.controls.target.add(d);
    this.lights.key.position.add(d);
    this.lights.key.target.position.add(d);
    this.lights.key.target.updateMatrixWorld();
  }
  /**
   * The route's camera, like a fashion film's: it eases from shot to shot round the walker (from the front with room
   * round it, a closer three-quarter, close at the pose, behind on the way back, then alongside), always aimed at it
   * and always showing the whole body.
   * Dragging or zooming takes over for a few seconds, and the shots carry on from wherever the camera was left.
   */
  private walkShots([az, span]: Shot, at: THREE.Vector3, now: number) {
    const h = this.height || this.framedHeight || 1.75, tan = Math.tan((this.camera.fov * Math.PI) / 360), yaw = (this.facing * Math.PI) / 180;
    if (now < this.shotsPausedTill || !this.shot) {
      // Where the camera is now, as a shot (where the person left it, or where it was before the walk).
      const o = this.camera.position.clone().sub(this.controls.target);
      const rel = ((Math.atan2(o.x, o.z) - yaw) * 180) / Math.PI;
      this.shot = { az: (((rel % 360) + 540) % 360) - 180, span: Math.max(0.3, (o.length() * 2 * tan) / h - 0.1), at: now };
      if (now < this.shotsPausedTill) return;
    }
    const s = this.shot, k = 1 - Math.exp(-Math.min(0.1, now - s.at) * 1.3);
    s.at = now;
    s.az += (((((az - s.az) % 360) + 540) % 360) - 180) * k;
    s.span = Math.max(1.12, s.span + (span - s.span) * k);
    const dist = (h * (s.span + 0.1)) / (2 * tan), a = yaw + (s.az * Math.PI) / 180, cy = h * 0.5;
    this.controls.target.set(at.x, cy, at.z);
    this.camera.position.set(at.x + Math.sin(a) * dist, cy + h * 0.04, at.z + Math.cos(a) * dist);
    // walk() then adds this frame's step to both; take it off so they land where set.
    const step = at.clone().sub(this.walked);
    this.controls.target.sub(step);
    this.camera.position.sub(step);
  }
  /** A frame as seen by a character turned `deg` degrees: its root bones turned back by as much, so it stays put. */
  private turnFrame(f: Frame, deg: number): Frame {
    const B = this.animator!.rig.bones, q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (deg * Math.PI) / 180), a = new THREE.Quaternion(), v = new THREE.Vector3();
    return {
      ...f,
      rot: f.rot.map((r, i) => (B[i].parent < 0 ? (a.set(...r).premultiply(q), [a.x, a.y, a.z, a.w]) : r)),
      rootPos: new Map([...f.rootPos].map(([i, p]) => [i, (v.set(...p).applyQuaternion(q), [v.x, v.y, v.z])])),
    };
  }

  /** Frame the character straight on whenever it is framed (Ara Style), instead of from the front right. */
  straightOn = false;
  /**
   * How much of the character a straight-on view holds (Ara Style): the whole figure, the head and shoulders down to
   * the waist (portrait), the feet and shins (footwear), its left ear from that side (earrings), or one
   * wrist from a little to its own side. A walk is always filmed full length.
   */
  framing: 'full' | 'portrait' | 'feet' | 'ears' | 'wrist_l' | 'wrist_r' = 'full';
  /** Looks at the character straight on (front, side or back come from turning it with `facing`). */
  frontView(fresh = true) {
    const h = this.framedHeight || 1.75;
    if (this.framing === 'ears' || this.framing === 'wrist_l' || this.framing === 'wrist_r') {
      if (fresh) this.aimUntil = performance.now() + 900;
      // A close look at an accessory's spot: the ear, or the wrist where the hand bone starts in the pose shown.
      const left = this.framing !== 'wrist_r', names = left ? ['LeftHand', 'wrist.L', 'hand.L'] : ['RightHand', 'wrist.R', 'hand.R'];
      const bone = this.framing === 'ears' ? undefined : this.bones.find((b) => names.includes(b.name));
      this.mesh?.updateMatrixWorld(true);
      const at = bone ? bone.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(h * 0.044, h * 0.915, -h * 0.01);
      const span = h * (this.framing === 'ears' ? 0.15 : 0.13), aspect = this.cropTo ? this.cropTo.w / this.cropTo.h : this.camera.aspect;
      const dist = (span * Math.max(1, 0.8 / aspect)) / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
      // the character's left is +x as it faces the camera; the view comes round 35° towards the side looked at
      const a = ((left ? 1 : -1) * (this.framing === 'ears' ? 55 : 35) * Math.PI) / 180;
      this.controls.target.copy(at);
      this.camera.position.set(at.x + Math.sin(a) * dist, at.y + span * 0.05, at.z + Math.cos(a) * dist);
      return;
    }
    // The height looked at, and the least height and width the view holds there, as shares of the character's height.
    const [at, tall, wide] = this.framing === 'portrait' ? [0.8, 0.56, 0.4] : this.framing === 'feet' ? [0.05, 0.3, 0.34] : [0.5, 0, 0];
    if (!tall) {
      const dist = h * 2.0 + 0.5;
      this.controls.target.set(0, h * 0.5, 0);
      this.camera.position.set(0, h * 0.56, dist);
      return;
    }
    // In a narrow view (a phone, a story's crop frame) the width decides.
    const aspect = this.cropTo ? this.cropTo.w / this.cropTo.h : this.camera.aspect, tan = Math.tan((this.camera.fov * Math.PI) / 360);
    const dist = (h * Math.max(tall, wide / aspect)) / (2 * tan);
    this.controls.target.set(0, h * at, 0);
    this.camera.position.set(0, h * (at + (this.framing === 'feet' ? 0.1 : 0.02)), dist);
  }
  /** Frames the character again as `framing` says (where a walk isn't moving the camera). */
  reframe() {
    if (!this.legs.length && !this.faceMode && !this.ride) this.frame();
  }
  /**
   * A crop frame on the canvas (CSS pixels; null = none), as Ara Style shows one for a capture: the view is widened and
   * shifted so that what the whole canvas showed fits inside the frame, and `record` records only what is inside it.
   */
  setCrop(r: { x: number; y: number; w: number; h: number } | null) {
    this.cropTo = r && r.w > 0 && r.h > 0 ? r : null;
    this.applyCrop();
    if (this.framing !== 'full') this.reframe();
  }
  private cropTo: { x: number; y: number; w: number; h: number } | null = null;
  /** The crop frame as a view offset: the full view `full` CSS pixels across, its left edge at `left` on the canvas. */
  private cropView() {
    const r = this.cropTo, { clientWidth: cw, clientHeight: ch } = this.canvas;
    if (!r || !cw || !ch) return null;
    const full = (r.h * cw) / ch;
    return { r, cw, ch, full, left: r.x + r.w / 2 - full / 2 };
  }
  private applyCrop() {
    const v = this.cropView();
    if (v) this.camera.setViewOffset(v.full, v.r.h, -v.left, -v.r.y, v.cw, v.ch);
    else this.camera.clearViewOffset();
  }

  /** Stops drawing frames (a viewer that only makes stills: see `still`). */
  paused = false;

  /** Resolves once every texture asked for so far has loaded (or failed). */
  async texturesReady(): Promise<void> {
    while (this.pendingTextures > 0) await new Promise((r) => setTimeout(r, 40));
  }

  /**
   * Readies the shown character for drawing a little at a time, letting the page draw between: its textures loaded and
   * sent to the graphics card one by one, then its shaders compiled (without holding up the page, where the browser
   * can). For a viewer making pictures beside another that should keep moving.
   */
  async prepare(): Promise<void> {
    await this.texturesReady();
    const textures = new Set<THREE.Texture>();
    for (const m of (this.mesh?.material ?? []) as THREE.MeshStandardMaterial[])
      for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap]) if (t?.image) textures.add(t);
    for (const t of textures) {
      const t0 = performance.now();
      this.renderer.initTexture(t);
      if (performance.now() - t0 > 8) await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    }
    await this.renderer.compileAsync(this.scene, this.camera);
  }

  /**
   * Draws one frame of the shown character `t` seconds into `clip`, straight on, framed from the top of the head
   * down `span` of its height (1 = the whole figure), and returns it as a JPEG.
   */
  async still(clip: Clip | null, t: number, span = 1): Promise<Blob | null> {
    this.blendFrom = null;
    this.clip = clip;
    this.clipStart = this.ms() / 1000 - t;
    const h = this.height || this.framedHeight || 1.75, fov = (this.camera.fov * Math.PI) / 180;
    const view = h * (span + 0.06), centre = h * (1.02 - span / 2) ;
    const dist = view / (2 * Math.tan(fov / 2));
    this.controls.target.set(0, centre, 0);
    this.camera.position.set(0, centre + h * 0.02, dist);
    this.camera.lookAt(this.controls.target);
    await this.texturesReady();
    if (this.mesh) this.mesh.rotation.y = (this.facing * Math.PI) / 180;
    this.tick();
    // Shaders not made yet compile without holding up the page (where the browser can), before the frame is drawn.
    await this.renderer.compileAsync(this.scene, this.camera);
    this.renderer.render(this.scene, this.camera);
    this.release();
    return new Promise((res) => this.canvas.toBlob(res, 'image/jpeg', 0.86));
  }

  /** Limits how far the camera can be swung round (radians either side of the front; Infinity = freely). */
  limitOrbit(azimuth: number) {
    this.controls.minAzimuthAngle = -azimuth;
    this.controls.maxAzimuthAngle = azimuth;
  }

  /** Where a bone of the shown character is on the canvas (CSS pixels, current pose), or undefined. */
  bonePoint(name: string): { x: number; y: number } | undefined {
    const bone = this.bones.find((b) => b.name === name);
    if (!bone) return undefined;
    const v = bone.getWorldPosition(new THREE.Vector3()).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - v.y) / 2) * this.canvas.clientHeight };
  }

  /** The canvas this viewer renders to (for share images). */
  get canvasElement(): HTMLCanvasElement {
    return this.canvas;
  }

  /** Where the character is on the canvas right now (device pixels, current pose and camera), with a margin. */
  characterRect(margin = 0.08): { x: number; y: number; w: number; h: number } | null {
    if (!this.mesh) return null;
    this.mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.mesh);
    if (box.isEmpty()) return null;
    const W = this.canvas.width, H = this.canvas.height;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      const v = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(this.camera);
      const px = ((v.x + 1) / 2) * W, py = ((1 - v.y) / 2) * H;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    const mx = (x1 - x0) * margin, my = (y1 - y0) * margin;
    x0 = Math.max(0, x0 - mx); y0 = Math.max(0, y0 - my); x1 = Math.min(W, x1 + mx); y1 = Math.min(H, y1 + my);
    return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
  }

  async snapshot(): Promise<Uint8Array> {
    const blob = await new Promise<Blob | null>((res) => this.canvas.toBlob(res, 'image/png'));
    return blob ? new Uint8Array(await blob.arrayBuffer()) : new Uint8Array();
  }
}
