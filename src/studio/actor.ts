import {flightHeight} from './helicopter-flight';
import {jetAttitude,type JetAttitude} from './jet-flight';
import {placeBall,stagePropFor,stageScenery} from '../three/props/stage-props';
import {Blood,type BloodHit} from '../three/props/blood';
import {manoeuvre} from '../core/props/vehicle-motion';
/** Studio's render adapter. Uses the generator's unmodified mesh, materials and Animator. */
import * as THREE from 'three';
import { shadeInside } from '../three/cloth-inside';
import { SkirtLegs } from '../three/skirt-legs';
import type { Character } from '../core/human';
import { Animator, type Frame } from '../core/anim/evaluate';
import { clipById, type Clip } from '../core/anim/clips';
import { localTransform, quatOf } from '../core/rig/rig';
import type { ActorTrack, StudioProject, Beat } from './project';
import {Vehicle} from '../three/props/vehicle';
import {vehicleFor,vehicleLift,VEHICLE_FOR_CLIP,type VehicleChoice} from '../core/props/vehicles';
import { boneFor } from '../core/rig/poses';
import { beatTurns, timelineAt } from './project';
import { EXPRESSION_WEIGHTS, weightsArray } from '../core/face';
import { MOUTH_SHAPES } from './lipsync';
import { speakingMouth } from './mouths';
import { parcelStateAt } from './parcel';
import { GRENADE_FUSE, GRENADE_RELEASE, grenadeThrows } from './blasts';
import {VehicleStage,type VehicleBody} from './vehicle-stage';
import {passengerFrame} from './vehicle-performance';
import {FilmDrivingReader} from './film-driving';
import {headlightLevel} from '../three/props/vehicle-lights';
import {sceneTime} from './time-of-day';
import {doorOpenAt,boardProgress} from '../core/props/vehicle-actions';
import {ridingClip,boardingScale} from '../core/props/vehicle-actions';
import type { Seat } from './sets/builder';
import { hipsAt, isSeated, nearestSeat, seatedAt, SEAT_REACH, SEATED_POSES, type Sitter } from './seating';
import { BOARD_CLIPS } from '../core/anim/clips/teaching';
import { boardFocus, boardPen, boardSurface, boardWorld, DEFAULT_INK, ERASER, type Board } from './board';

export class StudioActor {
  readonly group = new THREE.Group();
  readonly mesh: THREE.SkinnedMesh;
  readonly animator: Animator;
  readonly scale: number;
  readonly height: number;
  framingPadding = 0;
  /** Off stage for the current action (not drawn or framed). */
  hidden = false;
  framingBounds?:THREE.Box3;
  private blockingOffset = new THREE.Vector3();
  /** Camera/selection follow authored entry footwork as well as the actor's travel track. */
  get stagePosition(){return this.group.localToWorld(this.blockingOffset.clone());}
  private bones: THREE.Bone[];
  /** The marker in the hand while writing on a board. */
  private marker?: THREE.Mesh;
  private eraser?: THREE.Group;
  /** Which way the right palm faces from its bones (learnt at the board, where it faces the board). */
  private palmSign = 1;
  /** Where the hips sit in each seated pose, by clip (see sitterFor). */
  private sittingHips = new Map<string, [number, number, number]>();
  private rides=new Map<string,Vehicle>();
  private base={position:new THREE.Vector3(),yaw:0};
  private jet?:JetAttitude;
  private stageGroups=new Map<string,THREE.Group>();
  private bleed?:Blood;
  private vehiclePlan?:VehicleStage;
  private driving=new FilmDrivingReader();
  /** The headlamp level for the scene's time of day; unset, it follows the scene's time (see headlightLevel). */
  headlights?:number;
  private hipCache=new Map<string,[number,number,number]>();
  get vehicleBody():VehicleBody{return {scale:this.scale,boardingScale:boardingScale(this.character.rig!),weapon:this.character.params.weapon,hip:(clip,model)=>{
    const style=this.character.params.vehicleStyle,key=`${clip}/${model??''}/${style?.model??''}`;let hip=this.hipCache.get(key);if(!hip){const action=clipById.get(clip)!,id=model??VEHICLE_FOR_CLIP[clip],frame=this.animator.frame(action,0,{vehicleLift:id?vehicleLift(id,this.scale,style):0,weaponPose:'hidden',vehicleMotion:false}),index=this.character.rig!.bones.findIndex(b=>b.name===boneFor(this.character.rig!.type,'Hips'));hip=this.animator.positions(frame)[index];this.hipCache.set(key,hip);}return hip;
  }};}
  private stage(project:StudioProject,time:number,track=project.actors[0]){return this.vehiclePlan?.project===project&&this.vehiclePlan.time===time?this.vehiclePlan:new VehicleStage(project,time,this.vehiclePlan?.bodies??new Map([[track.id,this.vehicleBody]]));}
  private textures: THREE.Texture[] = [];
  /** Keeps a skirt off the legs. */
  private skirtLegs?: SkirtLegs;
  constructor(readonly character: Character, texture: (file: string) => string) {
    const { mesh: m, rig } = character;
    if (!rig || !m.joints || !m.weights) throw new Error('Studio needs a rigged character.');
    this.height = character.height;
    this.scale = Math.max(...rig.bones.flatMap((b) => [b.head[1], b.tail[1]])) / 1.8;
    this.animator = new Animator(rig, character.face);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(m.normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(m.uvs, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(m.joints, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(m.weights, 4));
    if (m.morphs) {
      geo.morphTargetsRelative = true;
      geo.morphAttributes.position = m.morphs.deltas.map((d, i) => { const a = new THREE.BufferAttribute(d, 3); a.name = m.morphs!.names[i]; return a; });
    }
    const all = new Uint32Array(m.groups.reduce((sum, g) => sum + g.indices.length, 0));
    let offset = 0;
    for (const g of m.groups) { all.set(g.indices, offset); geo.addGroup(offset, g.indices.length, g.material); offset += g.indices.length; }
    geo.setIndex(new THREE.BufferAttribute(all, 1));
    const cache = new Map<string, THREE.Texture>(), loader = new THREE.TextureLoader();
    const get = (file: string, color: boolean) => {
      const key = `${color}:${file}`;
      let t = cache.get(key);
      if (!t) { t = loader.load(texture(file)); t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; cache.set(key, t); this.textures.push(t); }
      return t;
    };
    const materials = m.materials.map((mt) => {
      const material = mt.unlit ? new THREE.MeshBasicMaterial({
        name: mt.name, color: mt.color, map: mt.map ? get(mt.map, true) : null,
        side: mt.doubleSided ? THREE.DoubleSide : THREE.FrontSide, toneMapped: false,
      }) : new THREE.MeshStandardMaterial({ name: mt.name, color: mt.color,
        roughness: mt.roughnessMap ? 1 : mt.roughness, metalness: mt.metalness,
        map: mt.map ? get(mt.map, true) : null, normalMap: mt.normalMap ? get(mt.normalMap, false) : null,
        roughnessMap: mt.roughnessMap ? get(mt.roughnessMap, false) : null, metalnessMap: mt.roughnessMap ? get(mt.roughnessMap, false) : null,
        side: mt.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
        emissive: mt.emissive ?? '#000000', emissiveIntensity: mt.emissive ? 1.6 : 0,
      });
      if (mt.doubleSided) material.shadowSide = THREE.FrontSide;
      if (mt.doubleSided && mt.inside !== undefined && material instanceof THREE.MeshStandardMaterial) shadeInside(material, mt.inside);
      if (mt.alpha === 'mask') { material.alphaTest = 0.5; material.alphaToCoverage = true; }
      if (mt.alpha === 'blend') { material.transparent = true; material.opacity = mt.opacity ?? 1; material.depthWrite = !!mt.keepDepth; if (mt.map) material.alphaTest = 0.01; }
      return material;
    });
    // A skirt is kept off the legs as they move.
    this.skirtLegs = SkirtLegs.for(character);
    this.skirtLegs?.dress(geo, m.hang!, materials);
    this.mesh = new THREE.SkinnedMesh(geo, materials);
    this.skirtLegs?.shadows(this.mesh);
    this.bones = rig.bones.map((b, i) => { const bone = new THREE.Bone(), { t, R } = localTransform(rig.bones, i);
      bone.name = b.name; bone.position.set(...t); bone.quaternion.set(...quatOf(R)); return bone; });
    rig.bones.forEach((b, i) => (b.parent < 0 ? this.mesh : this.bones[b.parent]).add(this.bones[i]));
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(this.bones));
    this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    // Animated limbs must not be culled against the static bind-pose bounding sphere.
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
  }
  async ready() {
    // TextureLoader is asynchronous. Export must never encode the untextured first frame.
    await Promise.all(this.textures.map((t) => new Promise<void>((resolve, reject) => {
      const image = t.image as HTMLImageElement | undefined;
      if (image?.complete && image.naturalWidth > 0) return resolve();
      const poll = setInterval(() => { const img = t.image as HTMLImageElement | undefined;
        if (img?.complete && img.naturalWidth > 0) { clearInterval(poll); clearTimeout(timeout); resolve(); } }, 30);
      const timeout = setTimeout(() => { clearInterval(poll); reject(new Error('A character texture could not load. Please try again.')); }, 25_000);
    })));
  }
  /**
   * Where the hand goes at the board, in this character's floor space. Writing: the right hand holds the marker just
   * off the surface where the pen is (resting at the side once it has been still a moment). Wiping: the open hand lies
   * on the eraser's back, flat on the board. Pointing: the hand on the side of what's pointed at (`left`) reaches along the
   * line from its shoulder to it, the arm almost straight and the finger along that line.
   */
  private boardReach(project: StudioProject, time: number, beat: Beat, state: { x: number; y: number; z: number; yaw: number }) {
    const board = project.boards?.find((x) => x.place !== 'frame' && (beat.board === undefined || x.id === beat.board));
    if (!board) return undefined;
    const a = (state.yaw * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
    // Set to floor space: a point, or (without the move and the scale) a direction.
    const local = ([wx, wy, wz]: [number, number, number]): [number, number, number] => { const dx = wx - state.x, dz = wz - state.z;return [(dx * cos - dz * sin) / this.scale, (wy - state.y) / this.scale, (dx * sin + dz * cos) / this.scale]; };
    const turn = ([x, y, z]: [number, number, number]): [number, number, number] => [x * cos - z * sin, y, x * sin + z * cos];
    if (beat.clip === 'board_point') {
      const at = boardFocus(board, time), on = local(boardWorld(board, at[0], at[1], 0));
      const left = on[0] > 0, shoulder: [number, number, number] = [left ? 0.17 : -0.17, 1.42, 0.02];
      const to = [on[0] - shoulder[0], on[1] - shoulder[1], on[2] - shoulder[2]], d = Math.hypot(to[0], to[1], to[2]) || 1;
      const dir: [number, number, number] = [to[0] / d, to[1] / d, to[2] / d], reach = Math.max(0.35, Math.min(d - 0.12, 0.62));
      return { pos: [shoulder[0] + dir[0] * reach, shoulder[1] + dir[1] * reach, shoulder[2] + dir[2] * reach] as [number, number, number], dir, palm: [0, -1, 0] as [number, number, number], weight: 1, left };
    }
    const pen = boardPen(board, time), weight = 1 - Math.min(1, Math.max(0, (pen.still - 0.8) / 0.6)), eased = weight * weight * (3 - 2 * weight);
    if (pen.erasing) {
      // The wrist sits behind the eraser's back and a little below its middle, the fist closed over it.
      const { height } = boardSurface(board), yaw = board.place === 'frame' ? 0 : (board.place.yaw * Math.PI) / 180;
      // The palm on the eraser's back, the fingers bending over its top edge: the wrist that far below the eraser's
      // middle (from the wrist to the middle knuckles of the fingers, less half the eraser), just off its back.
      return { pos: local(boardWorld(board, pen.at[0], pen.at[1] + (0.135 * this.scale - ERASER.h / 2) / height, ERASER.depth + 0.02)), dir: [0, 1, 0] as [number, number, number], palm: turn([-Math.sin(yaw), 0, -Math.cos(yaw)]), flat: true, weight: eased };
    }
    return { pos: local(boardWorld(board, pen.at[0], pen.at[1], 0.085)), weight: eased };
  }
  /**
   * At the board, what's in the right hand: the marker, in the colour being written, from the fist to the pen's point
   * on the board as the hand writes and held in the fist once the hand rests; or the eraser under the open hand, flat
   * on the board while the hand is at it and held against the palm away from it (stepping along between patches).
   */
  private placeMarker(project: StudioProject, time: number, beat: Beat, before?: Beat, after?: Beat) {
    const writing = beat.clip === 'board_write' ? project.boards?.find((x) => x.place !== 'frame' && (beat.board === undefined || x.id === beat.board)) : undefined;
    // Between the patches of a wipe, the one wiping steps along with the eraser still in hand.
    const between = !writing && beat.move && before?.clip === 'board_write' && after?.clip === 'board_write';
    const wiping = between ? project.boards?.find((x) => { if (x.place === 'frame') return false;const p = boardPen(x, time);return p.erasing && p.still === 0; }) : undefined;
    const board = writing ?? wiping;
    const index = this.character.rig!.bones.findIndex((b) => b.name === boneFor(this.character.rig!.type, 'RightHand'));
    if (!board || index < 0) { if (this.marker) this.marker.visible = false;if (this.eraser) this.eraser.visible = false;return; }
    const pen = boardPen(board, time), chalk = board.kind === 'chalkboard';
    this.group.updateMatrixWorld(true);
    const hand = this.bones[index], wrist = hand.getWorldPosition(new THREE.Vector3()), q = hand.getWorldQuaternion(new THREE.Quaternion());
    const fingers = new THREE.Vector3(0, 1, 0).applyQuaternion(q), across = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const fist = wrist.clone().addScaledVector(fingers, 0.075 * this.scale);
    if (pen.erasing) {
      if (this.marker) this.marker.visible = false;
      if (!this.eraser || this.eraser.name !== (chalk ? 'duster' : 'eraser')) {
        if (this.eraser) { this.eraser.removeFromParent();this.eraser.traverse((o) => { const m = o as THREE.Mesh;if (m.isMesh) { m.geometry.dispose();(m.material as THREE.Material).dispose(); } }); }
        // A felt pad under a back: grey felt on black for a whiteboard; pale felt on wood for chalk. Its felt face is at
        // z = 0, its back at z = depth.
        const eraser = new THREE.Group(), felt = 0.012, back = ERASER.depth - felt;
        const pad = new THREE.Mesh(new THREE.BoxGeometry(ERASER.w, ERASER.h, felt), new THREE.MeshStandardMaterial({ color: chalk ? '#d9cfb8' : '#8e9093', roughness: 1 }));pad.position.z = felt / 2;
        const top = new THREE.Mesh(new THREE.BoxGeometry(ERASER.w * 0.96, ERASER.h * 0.98, back), new THREE.MeshStandardMaterial({ color: chalk ? '#8a6440' : '#26282c', roughness: chalk ? 0.7 : 0.45 }));top.position.z = felt + back / 2;
        for (const m of [pad, top]) { m.castShadow = true;eraser.add(m); }
        eraser.name = chalk ? 'duster' : 'eraser';this.eraser = eraser;this.group.add(eraser);
      }
      // The palm from the hand's own bones: its middle part way from the wrist to the knuckles, facing out of the palm.
      const at = (name: string) => { const i = this.character.rig!.bones.findIndex((b) => b.name === boneFor(this.character.rig!.type, name));return i < 0 ? undefined : this.bones[i].getWorldPosition(new THREE.Vector3()); };
      const indexBase = at('RightHandIndex1'), pinkyBase = at('RightHandPinky1'), bases = ['RightHandIndex1', 'RightHandMiddle1', 'RightHandRing1', 'RightHandPinky1'].map(at).filter((p): p is THREE.Vector3 => !!p);
      // The knuckles' middle, between the middle and ring fingers: the eraser sits centred under the hand.
      const knuckles = bases.length ? bases.reduce((sum, p) => sum.add(p), new THREE.Vector3()).multiplyScalar(1 / bases.length) : fist;
      const along = knuckles.clone().sub(wrist).normalize(), middle = wrist.clone().lerp(knuckles, 0.85);
      const facing = indexBase && pinkyBase ? new THREE.Vector3().crossVectors(indexBase.clone().sub(wrist), pinkyBase.clone().sub(wrist)).normalize() : across.clone();
      const yaw = ((board.place === 'frame' ? 0 : board.place.yaw) * Math.PI) / 180, normal = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const surface = new THREE.Vector3(...boardWorld(board, 0.5, 0.5, 0)), off = middle.clone().sub(surface).dot(normal);
      // Which way the palm faces is learnt at the board, where it faces the board.
      if (writing && off < ERASER.depth + 0.06) this.palmSign = facing.dot(normal) < 0 ? 1 : -1;
      const palm = facing.multiplyScalar(this.palmSign), world = new THREE.Matrix4();
      if (writing && off < ERASER.depth + 0.06) {
        // Flat on the board under the palm, upright along the fingers, its top edge just under the lowest of the middle
        // knuckles where the fingers bend over it (so they bend over the edge, not into the eraser).
        const up = along.clone().addScaledVector(normal, -along.dot(normal)).normalize(), side = new THREE.Vector3().crossVectors(up, normal);
        const bends = ['RightHandIndex2', 'RightHandMiddle2', 'RightHandRing2'].map(at).filter((p): p is THREE.Vector3 => !!p).map((p) => p.clone().sub(middle).dot(up));
        const top = bends.length ? Math.min(...bends) - 0.004 * this.scale : ERASER.h / 2;
        world.makeBasis(side, up, normal).setPosition(middle.clone().addScaledVector(up, top - ERASER.h / 2).addScaledVector(normal, 0.001 - off));
      } else {
        // Against the palm: its back to the palm, its felt facing out.
        const out = palm.clone(), up = along.clone().addScaledVector(out, -along.dot(out)).normalize(), side = new THREE.Vector3().crossVectors(up, out.clone().negate());
        world.makeBasis(side, up, out.clone().negate()).setPosition(middle.clone().addScaledVector(out, 0.015 * this.scale + ERASER.depth));
      }
      const inGroup = new THREE.Matrix4().copy(this.group.matrixWorld).invert().multiply(world);
      inGroup.decompose(this.eraser.position, this.eraser.quaternion, this.eraser.scale);
      this.eraser.visible = true;
      return;
    }
    if (this.eraser) this.eraser.visible = false;
    // Chalk is a short white stick; a marker is longer and thicker.
    const want = chalk ? 'chalk' : 'marker';
    if (this.marker?.name !== want) {
      if (this.marker) { this.marker.removeFromParent();this.marker.geometry.dispose();(this.marker.material as THREE.Material).dispose(); }
      const body = chalk ? new THREE.CylinderGeometry(0.0058, 0.0062, 1, 12) : new THREE.CylinderGeometry(0.0095, 0.0095, 1, 14);
      this.marker = new THREE.Mesh(body, new THREE.MeshStandardMaterial({ roughness: chalk ? 0.95 : 0.45 }));this.marker.name = want;this.marker.castShadow = true;this.group.add(this.marker);
    }
    const ink = this.inkAt(board, time);
    (this.marker.material as THREE.MeshStandardMaterial).color.set(ink);
    const tip = new THREE.Vector3(...boardWorld(board, pen.at[0], pen.at[1], 0.003));
    // Its tip on the pen's point and its back in the fist; held across the fist when the hand is away from the board.
    const length = chalk ? 0.075 : 0.13, toBoard = tip.clone().sub(fist), onBoard = toBoard.length() < length + 0.06;
    const dir = onBoard ? toBoard.clone().normalize() : across.clone().multiplyScalar(-1);
    const centre = onBoard ? tip.clone().addScaledVector(dir, -length / 2) : fist.clone().addScaledVector(dir, length * 0.2);
    this.marker.visible = true;
    this.marker.scale.set(1, length, 1);
    this.marker.position.copy(this.group.worldToLocal(centre));
    const local = dir.clone().transformDirection(this.group.matrixWorld.clone().invert());
    this.marker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), local);
  }
  /** The colour of the writing at `time`: the item being drawn, or the board's ink. */
  private inkAt(board: Board, time: number) {
    let colour: string = DEFAULT_INK[board.kind];
    for (const item of board.items) if (item.start <= time && 'color' in item) colour = item.color ?? DEFAULT_INK[board.kind];
    return colour;
  }
  frame(project: StudioProject, time: number, track = project.actors[0]): Frame {
    const at = timelineAt(project, time, track), b = track.beats[at.index], clip = clipById.get(b.clip)!;
    const faceTime = time + Math.max(0, project.actors.indexOf(track)) * 0.83;
    // An exact walk covers its metres at any size: a smaller body steps faster.
    const pace = (b.exact && b.move ? 1 / this.scale : 1) * (b.rate ?? 1), local = clip.loop ? (at.phase * pace) % clip.duration : Math.min(at.phase * pace, clip.duration);
    const parcel=parcelStateAt(track,at.time),id=vehicleFor(this.vehicleChoice(track,b),clip.id);
    const lift=id?vehicleLift(id,this.scale,this.character.params.vehicleStyle):0;
    const stage=this.stage(project,time,track),state=stage.actor(track);
    const reach=BOARD_CLIPS.has(clip.id)?this.boardReach(project,time,b,state):undefined;
    // Pointing is done with the hand on the board's side: the left hand (the clip mirrored) when the board is on the left.
    const mirror=clip.id==='board_point'&&!!reach&&'left' in reach&&!!reach.left;
    let frame = state.passenger?passengerFrame(this.animator,b,local,state,this.scale,faceTime):this.animator.frame(clip, local, { vehicleMotion:false,faceTime,parcelGrounded:parcel.grounded,vehicleLift:lift,weaponPose:b.weaponPose,weaponPitch:b.weaponPitch,weaponYaw:b.weaponYaw,reach,mirror });
    frame=this.withExpression(frame,track,at.index);
    const previousClip=clipById.get(track.beats[Math.max(0,at.index-1)].clip)!,fromVehicle=VEHICLE_FOR_CLIP[previousClip.id],toVehicle=VEHICLE_FOR_CLIP[clip.id];
    // Also ease between actions on the same vehicle (driving ↔ gunner, flying ↔ bail-out) and from a bail-out into free fall.
    const blend=(!fromVehicle&&!toVehicle)||(!!fromVehicle&&fromVehicle===toVehicle&&!clip.vehicleTransition&&!previousClip.vehicleTransition&&!clip.vehicleStunt&&!previousClip.vehicleStunt)||(manoeuvre(previousClip.id)==='bailout'&&!toVehicle)||(!toVehicle&&previousClip.vehicleTransition?.direction==='alight')||(!fromVehicle&&clip.vehicleTransition?.direction==='board')||(clip.vehicleTransition?.direction==='alight'&&ridingClip(previousClip.id)===clip.vehicleTransition.ride);
    const turns=beatTurns(track),changed=at.index>0&&(turns[at.index-1]!==turns[at.index]||this.expressionOf(track,at.index-1)!==this.expressionOf(track,at.index));
    if (blend&&at.index && at.local < 0.3 && (track.beats[at.index - 1].clip !== b.clip || !clip.loop || changed)) {
      const previous = track.beats[at.index - 1], fromClip = clipById.get(previous.clip)!;
      const prior = timelineAt(project, Math.max(0, at.start - 0.000001), track);
      const priorPhase = (prior.phase + 0.000001) * (previous.exact && previous.move ? 1 / this.scale : 1);
      const fromTime = fromClip.loop ? priorPhase % fromClip.duration : Math.min(priorPhase, fromClip.duration);
      const priorState=this.stage(project,prior.time,track).actor(track);
      const from = this.withExpression(priorState.passenger?passengerFrame(this.animator,previous,fromTime,priorState,this.scale,faceTime):this.animator.frame(fromClip, fromTime, { vehicleMotion:false,faceTime,parcelGrounded:parcelStateAt(track,prior.time).grounded,weaponPose:previous.weaponPose,weaponPitch:previous.weaponPitch,weaponYaw:previous.weaponYaw,vehicleLift:vehicleFor(this.vehicleChoice(track,previous),fromClip.id)?vehicleLift(vehicleFor(this.vehicleChoice(track,previous),fromClip.id)!,this.scale):0 }),track,at.index-1);
      // Blend in the current group's coordinates, so a door/seat offset cannot slide a foot at a join.
      const inv=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),-state.yaw*Math.PI/180),turn=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),priorState.yaw*Math.PI/180).premultiply(inv),delta=new THREE.Vector3(priorState.x-state.x,priorState.y-state.y,priorState.z-state.z).applyQuaternion(inv);
      for(const [i,p]of from.rootPos)from.rootPos.set(i,new THREE.Vector3(...p).applyQuaternion(turn).add(delta).toArray());
      this.character.rig!.bones.forEach((bone,i)=>{if(bone.parent<0)from.rot[i]=new THREE.Quaternion(...from.rot[i]).premultiply(turn).toArray();});
      const w = at.local / 0.3, ease = w * w * (3 - 2 * w);
      const rootPos = new Map(frame.rootPos);
      for (const [i, p] of rootPos) { const q = from.rootPos.get(i)!; rootPos.set(i, p.map((v, d) => q[d] + (v - q[d]) * ease) as [number, number, number]); }
      const a = new THREE.Quaternion(), c = new THREE.Quaternion();
      frame = { ...frame, rootPos, morph: frame.morph?.map((v, i) => (from.morph?.[i] ?? v) + (v - (from.morph?.[i] ?? v)) * ease), rot: frame.rot.map((q, i) => a.set(...from.rot[i]).slerp(c.set(...q), ease).toArray() as [number, number, number, number]) };
    }
    if(frame.ridingWeapon&&at.index&&at.local<.3){
      const previous=track.beats[at.index-1];
      if(previousClip.vehicleTransition?.direction==='board'||previous.clip===b.clip&&(previous.weaponPose!==b.weaponPose||previous.weaponYaw!==b.weaponYaw||previous.weaponPitch!==b.weaponPitch)){
        const prior=timelineAt(project,Math.max(0,at.start-.000001),track),t=previousClip.loop?(prior.phase+.000001)%previousClip.duration:Math.min(prior.phase+.000001,previousClip.duration);
        const priorState=this.stage(project,prior.time,track).actor(track),from=priorState.passenger?passengerFrame(this.animator,previous,t,priorState,this.scale,faceTime):this.animator.frame(previousClip,t,{vehicleMotion:false,vehicleLift:lift,weaponPose:previous.weaponPose,weaponPitch:previous.weaponPitch,weaponYaw:previous.weaponYaw}),rig=this.character.rig!,names=new Set([boneFor(rig.type,'RightShoulder'),boneFor(rig.type,'Neck'),boneFor(rig.type,'Head')]),chain=new Set<number>();
        rig.bones.forEach((bone,i)=>{if(bone.name===boneFor(rig.type,'RightShoulder')||chain.has(bone.parent))chain.add(i);});
        const u=at.local/.3,w=u*u*(3-2*u),a=new THREE.Quaternion(),c=new THREE.Quaternion();
        frame.rot=frame.rot.map((q,i)=>chain.has(i)||names.has(rig.bones[i].name)?a.set(...from.rot[i]).slerp(c.set(...q),w).toArray()as [number,number,number,number]:q);
      }
    }
    this.animator.placeParcel(frame,clip,local,false,parcel.grounded);
    if(lift){const i=this.character.rig!.bones.findIndex(b=>b.name==='Parcel'),p=frame.rootPos.get(i);if(p)frame.rootPos.set(i,[p[0],p[1]+lift,p[2]]);}
    if(parcel.grounded&&parcel.releasedAt!==undefined){
      const index=this.character.rig!.bones.findIndex(b=>b.name==='Parcel'),position=frame.rootPos.get(index);
      if(position){const dropped=timelineAt(project,parcel.releasedAt,track);frame.rootPos.set(index,[position[0]+(dropped.x-at.x)*this.scale+dropped.fx-at.fx,position[1],position[2]+(dropped.z-at.z)*this.scale+dropped.fz-at.fz]);}
    }
    // A released grenade belongs to the set, so a later walk cannot pull it back into the hand.
    if(this.character.params.weapon==='grenade'&&clip.id!=='throw_grenade'){
      const last=grenadeThrows(track,'grenade').filter(start=>start<at.start).pop();
      if(last!==undefined){const g=this.character.rig!.bones.findIndex(b=>b.name==='Grenade'),source=this.animator.frame(clipById.get('throw_grenade')!,Math.min(2.2,time-last)),origin=this.stage(project,last+.82,track).actor(track),rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),(origin.yaw-state.yaw)*Math.PI/180),position=new THREE.Vector3(...source.rootPos.get(g)!).applyAxisAngle(new THREE.Vector3(0,1,0),origin.yaw*Math.PI/180).add(new THREE.Vector3(origin.x-state.x,origin.y-state.y,origin.z-state.z)).applyAxisAngle(new THREE.Vector3(0,1,0),-state.yaw*Math.PI/180);frame.rootPos.set(g,position.toArray());frame.rot[g]=new THREE.Quaternion(...source.rot[g]).premultiply(rotation).toArray();if(time>=last+GRENADE_FUSE)(frame.scale??=new Map()).set(g,[0,0,0]);else if(b.weaponPose!=='hidden')frame.scale?.delete(g);}
    }
    // Once it has gone off (blasts.ts), the grenade is gone.
    if(this.character.params.weapon==='grenade'&&clip.id==='throw_grenade'&&time-at.start>=GRENADE_FUSE)(frame.scale??=new Map()).set(this.character.rig!.bones.findIndex(b=>b.name==='Grenade'),[0,0,0]);
    return frame;
  }
  private grenadeRest?:THREE.Vector3;
  /** Where each of the track's thrown grenades comes to rest in the set (as the throw leaves it, above), and when it goes off. */
  blasts(project:StudioProject,track:ActorTrack){
    if(this.character.params.weapon!=='grenade')return [];
    if(!this.grenadeRest){const g=this.character.rig!.bones.findIndex(b=>b.name==='Grenade');this.grenadeRest=new THREE.Vector3(...this.animator.frame(clipById.get('throw_grenade')!,GRENADE_FUSE).rootPos.get(g)!);}
    return grenadeThrows(track,'grenade').map((start,i)=>{const origin=this.stage(project,start+GRENADE_RELEASE,track).actor(track),position=this.grenadeRest!.clone().applyAxisAngle(new THREE.Vector3(0,1,0),origin.yaw*Math.PI/180).add(new THREE.Vector3(origin.x,origin.y,origin.z));position.y=origin.y;return {time:start+GRENADE_FUSE,seed:i+1,position};});
  }
  /** The expression in force at action `index`: the last one an action set, or undefined for the character's own. */
  private expressionOf(track: ActorTrack, index: number) {
    for (let i = index; i >= 0; i--) if (track.beats[i].expression) return track.beats[i].expression;
  }
  /** The frame with action `index`'s expression in place of the character's resting one. */
  private withExpression(frame: Frame, track: ActorTrack, index: number): Frame {
    const id = this.expressionOf(track, index), face = this.character.face;
    if (!id || !face || !frame.morph) return frame;
    const w = weightsArray(EXPRESSION_WEIGHTS[id] ?? {}, face.names);
    return { ...frame, morph: frame.morph.map((v, i) => Math.min(1, Math.max(0, v - face.defaults[i] + w[i]))) };
  }
  private mouthShapes?: number[];
  /** A character with lines speaks them: the mouth follows their voice, whatever the body is doing. */
  private speak(frame: Frame, project: StudioProject, time: number, track: ActorTrack) {
    const face = this.character.face;
    if (!face || !frame.morph) return;
    const mouth = speakingMouth(project, track.id, time);
    if (!mouth) return;
    this.mouthShapes ??= MOUTH_SHAPES.map((name) => face.names.indexOf(name));
    // The jaw adds to the face's own (a laugh, a gasp); the mouth shapes are the voice's alone.
    this.mouthShapes.forEach((i, k) => { if (i >= 0) frame.morph![i] = Math.min(1, (MOUTH_SHAPES[k] === 'jawOpen' ? frame.morph![i] : face.defaults[i] ?? 0) + mouth[k]); });
  }
  pose(project: StudioProject, time: number, track: ActorTrack = project.actors[0], seats: readonly Seat[] = [],vehicles?:VehicleStage) {
    this.vehiclePlan=vehicles;
    const frame = this.frame(project, time, track);
    this.speak(frame, project, time, track);
    frame.rot.forEach((q, i) => {this.bones[i].quaternion.set(...q);this.bones[i].scale.set(...(frame.scale?.get(i)??[1,1,1]));});
    for (const [i, p] of frame.rootPos) this.bones[i].position.set(...p);
    frame.morph?.forEach((w, i) => { if (this.mesh.morphTargetInfluences) this.mesh.morphTargetInfluences[i] = w; });
    const at = timelineAt(project, time, track);
    const stage=this.stage(project,time,track),state=stage.actor(track);
    this.blockingOffset.set(0,0,0);
    if(clipById.get(track.beats[at.index].clip)?.vehicleTransition){
      const root=this.character.rig!.bones.findIndex(b=>b.name===boneFor(this.character.rig!.type,'Hips')),p=frame.rootPos.get(root),rest=this.character.rig!.bones[root];
      if(p)this.blockingOffset.set(p[0]-rest.head[0],0,p[2]-rest.head[2]);
    }
    this.group.position.set(state.x,state.y,state.z);this.group.rotation.set(0,state.yaw*Math.PI/180,0);
    this.hidden=!!track.beats[at.index].hidden;this.group.visible=!this.hidden;
    this.group.position.y += this.seatLift(project, track, seats, track.beats[at.index].clip, at.phase);
    this.base={position:this.group.position.clone(),yaw:this.group.rotation.y};
    this.placeMarker(project,time,track.beats[at.index],track.beats[at.index-1],track.beats[at.index+1]);
    // A flown jet pitches and banks about its main-gear contact; the pilot rides in the same frame.
    this.jet=state.vehicle?.model==='jet'&&!state.passenger?jetAttitude(project,track,time,this.scale):undefined;
    if(this.jet){
      const ride=this.rides.get(state.vehicle!.id),pivot=new THREE.Vector3(0,0,ride?ride.fit.average('hip').z-.85*this.scale:0),turn=new THREE.Quaternion().setFromEuler(new THREE.Euler(-this.jet.pitch,0,this.jet.roll));
      this.group.quaternion.multiply(turn);this.group.position.add(pivot.clone().sub(pivot.clone().applyQuaternion(turn)).applyAxisAngle(new THREE.Vector3(0,1,0),this.base.yaw)).add(new THREE.Vector3(0,this.jet.bob,0));
    }
    this.group.updateMatrixWorld(true);
    this.props(project,time,track,frame);
    if(this.character.params.carry==='parachute'&&track.beats[at.index].clip.startsWith('parachute_')){const canopy=this.bones.find(b=>b.name==='ParachuteCanopy');if(canopy&&canopy.scale.x>1){const open=canopy.scale.x*.002,centre=canopy.getWorldPosition(new THREE.Vector3()),r=Math.max(.35,2.9*open)*this.scale;if(open<.2)centre.lerp(this.group.position,1-open/.2);this.framingBounds=new THREE.Box3(new THREE.Vector3(centre.x-r,this.group.position.y,centre.z-1.1*this.scale),new THREE.Vector3(centre.x+r,Math.max(centre.y+.8*this.scale*open,this.group.position.y+this.height),centre.z+1.1*this.scale*open));}}
    this.group.updateMatrixWorld(true);
  }
  /** The scale and sitting-hip position the seating needs, for a seated clip (a seated pose of its own, or sit_idle's). */
  sitterFor(clip = 'sit_idle'): Sitter {
    const id = SEATED_POSES.includes(clip) ? clip : 'sit_idle';
    let hips = this.sittingHips.get(id);
    if (!hips) {
      const rig = this.character.rig!, bone = rig.bones.findIndex(b => b.name === boneFor(rig.type, 'Hips'));
      hips = [...this.animator.positions(this.animator.frame(clipById.get(id)!, 0))[Math.max(0, bone)]] as [number, number, number];
      this.sittingHips.set(id, hips);
    }
    return { scale: this.scale, hips };
  }
  get sitter(): Sitter { return this.sitterFor(); }
  /** Raises or lowers the sitting pose to the seat's height, easing in while sitting down and out while standing up. */
  private seatLift(project: StudioProject, track: ActorTrack, seats: readonly Seat[], clip: string, phase: number) {
    if (!isSeated(clip) || !seats.length) return 0;
    const at = seatedAt(project, track)!, sitter = this.sitterFor(track.beats[at.index].clip), hips = hipsAt(track, at, sitter), found = nearestSeat(seats, hips.x, hips.z);
    if (!found || found.distance > SEAT_REACH) return 0;
    const duration = clipById.get(clip)!.duration, t = Math.min(1, phase / duration);
    const weight = clip === 'sit_down' ? t : clip === 'stand_up' ? 1 - t : 1;
    // The pose sits on a surface 8 cm (at reference height) below its hips.
    return (found.seat.y - (sitter.hips[1] - 0.08 * this.scale)) * weight * weight * (3 - 2 * weight);
  }
  private vehicleChoice(track:ActorTrack,b:Beat):VehicleChoice{return (b.showVehicle??track.vehicle!=='none')?'auto':'none';}
  private props(project:StudioProject,time:number,track:ActorTrack,frame:Frame){
    const stage=this.stage(project,time,track),current=stage.actor(track),keep=new Set<string>();this.framingPadding=0;this.framingBounds=undefined;
    for(const state of stage.vehicles.values()){
      if(state.owner.id!==track.id)continue;keep.add(state.id);let ride=this.rides.get(state.id);
      if(ride&&(ride.id!==state.model||ride.fit.clip.id!==ridingClip(state.reference.id))){ride.group.removeFromParent();ride.dispose();this.rides.delete(state.id);ride=undefined;}
      if(!ride){ride=new Vehicle(state.model,this.character.rig!,this.animator,state.reference,this.character.params.vehicleStyle);ride.filmMotion=true;ride.group.userData.studioVehicle=state.id;this.rides.set(state.id,ride);this.group.add(ride.group);}
      ride.group.visible=state.visible;
      const base=this.base,delta=new THREE.Vector3(state.x-base.position.x,state.y-base.position.y,state.z-base.position.z).applyAxisAngle(new THREE.Vector3(0,1,0),-base.yaw);
      ride.group.position.copy(delta);ride.group.rotation.y=state.yaw*Math.PI/180-base.yaw;
      const doors=stage.transitions(state.id),waiting=state.model==='helicopter'&&!!state.active&&!state.active.beat.move&&flightHeight(state.active.beat)===0;
      ride.update(state.clip.loop?state.phase%state.clip.duration:manoeuvre(state.clip.id)==='bailout'?state.phase:Math.min(state.phase,state.clip.duration),state.parked?undefined:frame,state.distance,state.clip,state.parked||state.model==='helicopter'&&(doors.some(d=>d.clip.vehicleTransition)||waiting));
      {const drive=this.driving.read(project,time,stage.bodies,state,this.headlights??headlightLevel(sceneTime(project)));ride.setLights(drive.brake,drive.headlights,drive);ride.steer(drive.curvature);}
      if(state.model==='jet'){const own=current.vehicle?.id===state.id?this.jet:undefined;ride.setFlight(own?.retract??0,own?.throttle??0);}
      if(stage.armed(state.id))ride.group.traverse(o=>{if(o.name.startsWith('Window_'))o.scale.y=.001;});
      // Boarding doors follow the entry; a bail-out opens the right-hand door or canopy (a crash escape the driver's door) and leaves it open.
      const doorOpening=(d:{clip:Clip;time:number})=>d.clip.vehicleTransition?doorOpenAt(boardProgress(d.clip.vehicleTransition,d.time,d.clip.duration)):Math.min(1,d.time/.3);
      ride.group.traverse(o=>{if(o.userData.doorSide){let opening=0;for(const door of doors){const rear=door.seat.startsWith('rear'),side=!door.clip.vehicleTransition?(manoeuvre(door.clip.id)==='crash'?1:-1):state.model==='helicopter'?(door.seat==='front-passenger'||door.seat==='rear-left'?1:-1):door.seat==='rear-left'?1:door.seat==='rear-right'||door.seat==='front-passenger'?-1:door.clip.id.includes('passenger')?-1:1;if(!!o.userData.rearDoor===rear&&o.userData.doorSide===side)opening=Math.max(opening,doorOpening(door));}o.rotation.y=-o.userData.doorSide*opening*1.3;}if(o.name==='Canopy'){const opening=Math.max(0,...doors.map(d=>doorOpening(d)));o.rotation.z=-opening*1.3;}if(o.name==='Boarding_gate'){const opening=Math.max(0,...doors.map(d=>doorOpening(d)));o.rotation.y=opening*1.5;}});
      if(current.vehicle?.id===state.id&&state.visible){this.framingBounds=ride.framingBounds;const size=this.framingBounds.getSize(new THREE.Vector3());this.framingPadding=Math.max(size.x,size.z)*.43;}
    }
    for(const [id,ride]of this.rides)if(!keep.has(id)){ride.group.removeFromParent();ride.dispose();this.rides.delete(id);}
    this.stageScenery(project,track,time);
    this.blood(project,time,track);
  }
  /**
   * Ladders, obstacles, ledges and cover belong to the set: each span (consecutive ladder actions share a ladder; a
   * ledge hang shares its wall with the climb up) places its scenery where the span begins, for the whole film.
   * Switching the prop off on any action of a span hides it for that span.
   */
  private stageScenery(project:StudioProject,track:ActorTrack,time:number){
    const kind=stagePropFor,spans:{key:string;clip:string;start:number;end:number;hidden:boolean}[]=[];
    // Each football action has its own ball; other props are shared by consecutive actions that use them.
    let start=0;track.beats.forEach((b,i)=>{const prop=kind(b.clip);if(prop&&(i===0||prop==='football'||kind(track.beats[i-1].clip)!==prop))spans.push({key:`${prop}:${i}:${b.clip}:${this.scale}`,clip:b.clip==='ladder_down'?'ladder_up':b.clip,start,end:start+b.duration,hidden:false});if(prop&&b.showProp===false)spans.at(-1)!.hidden=true;start+=b.duration;});
    const keep=new Set(spans.map(x=>x.key));
    for(const [key,g]of this.stageGroups)if(!keep.has(key)){g.removeFromParent();g.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();(o.material as THREE.Material).dispose();}});this.stageGroups.delete(key);}
    for(const span of spans){
      let g=this.stageGroups.get(span.key);
      if(!g){g=stageScenery(span.clip,this.scale);if(!g)continue;this.stageGroups.set(span.key,g);this.group.add(g);}
      // Placed at the span's starting pose, in this actor group's frame.
      const origin=this.stage(project,span.start,track).actor(track);
      g.position.copy(new THREE.Vector3(origin.x-this.base.position.x,origin.y-this.base.position.y,origin.z-this.base.position.z).applyAxisAngle(new THREE.Vector3(0,1,0),-this.base.yaw));
      g.rotation.set(0,origin.yaw*Math.PI/180-this.base.yaw,0);g.visible=!span.hidden;
      if(g.userData.ball){g.visible&&=time>=span.start&&time<=span.end;placeBall(g,Math.min(time-span.start,clipById.get(span.clip)!.duration),this.scale);}
    }
  }
  /**
   * Blood from gunshot reactions belongs to the set, like the scenery: it stays where it fell for the rest of the film,
   * even when the actor gets up and moves on. Built the first time a film shows a gunshot on this actor.
   */
  private blood(project:StudioProject,time:number,track:ActorTrack){
    const hits:BloodHit[]=[];let start=0;
    for(const b of track.beats){
      if(start>time)break;
      const clip=clipById.get(b.clip)!;
      if(clip.wounds&&b.showBlood!==false){
        const origin=this.stage(project,start,track).actor(track),yaw=-this.base.yaw;
        const offset=new THREE.Vector3(origin.x-this.base.position.x,origin.y-this.base.position.y,origin.z-this.base.position.z).applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
        hits.push({clip,elapsed:time-start,place:new THREE.Matrix4().makeRotationY(origin.yaw*Math.PI/180+yaw).setPosition(offset)});
      }
      start+=b.duration;
    }
    if(hits.length&&!this.bleed){this.bleed=new Blood(this.mesh,this.animator,this.scale);this.group.add(this.bleed.group);}
    this.bleed?.update(hits);
  }
  detach() { this.group.removeFromParent(); }
  dispose() { this.bleed?.dispose();this.marker?.geometry.dispose();(this.marker?.material as THREE.Material | undefined)?.dispose();this.rides.forEach(r=>r.dispose());this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material[]).forEach((m) => m.dispose());
    this.mesh.skeleton.dispose(); this.textures.forEach((t) => t.dispose()); this.skirtLegs?.dispose(); this.group.removeFromParent(); }
}
