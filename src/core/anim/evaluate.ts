import {PACKED_CANOPY,SUSPENSION_ANCHORS} from '../props/parachute';
import { ARM_HANG } from '../rig/arm-hang';
import {track as propTrack} from './clips/helpers';
import {vehicleStunt} from '../props/vehicle-stunt';
import {clipVehicleMotion,bailoutDrift} from '../props/vehicle-motion';
import {isFirearm} from '../props/weapons';
/**
 * Evaluates clips on any rig: forward kinematics in world space from an
 * "animation rest" (bind pose with relaxed arms), producing per-bone local
 * rotations and the root position. Shared by the viewer and the exporters,
 * so what you preview is exactly what gets exported.
 */
import type { Vec3 } from '../math';
import { boneFor } from '../rig/poses';
import { boneFrame, quatOf, type Rig } from '../rig/rig';
import { clipById, type Ch, type Clip, type HandTarget, type Sample } from './clips';
import { fist,grip } from './clips/helpers';
import { mirrored } from './clips/mirror';
import { PARCEL_REST, PROP_REST } from '../props/carry';
import { carriesParcel, parcelHold } from './clips/interaction';
import { qaxis, qconj, qfromTo, QI, qmul, qrot, type Q, qslerp } from './quat';
import {boardingFrame} from './boarding';
import {mountedWeaponSample,directedWeaponSample,supportsWeaponAim,PADDLING_CLIPS,ENCLOSED_CLIPS,type WeaponPose} from './riding-weapons';
import {RIDING_VEHICLES} from '../props/vehicles';

export interface Frame {
  /** Unarmed controls for fitted props: an aiming hand must not drag the wheel or bars away. */
  vehicleControls?:Frame;
  ridingWeapon?:import('../props/weapons').WeaponId;
  /** Local rotation per bone (relative to its parent), as exported / applied to three.js bones. */
  rot: Q[];
  /** Local position of root bones (parent = -1); other bones keep their rest offsets. */
  rootPos: Map<number, Vec3>;
  /** Optional relative scales for articulated props (rider clips keep unit scale). */
  scale?:Map<number,Vec3>;
  /** Facial blend-shape weights (0..1, in the character's face-shape order), when it has face shapes. */
  morph?: number[];
  /** The clip's own facial animation at this frame: amounts added to the expression, before clamping and blinks. */
  face?: Partial<Record<string, number>>;
}

// --- Face layer ------------------------------------------------------------------------------
// Blinks and eye glances are placed at fixed times inside each clip (never across its end), so
// loops stay seamless and every export of a clip is identical.

const BLINK_LEN = 0.28;
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
/** Closure 0..1, `u` seconds into a blink: fast close, short hold, slower open. */
const blinkCurve = (u: number) => (u < 0 || u > BLINK_LEN ? 0 : u < 0.07 ? smooth(u / 0.07) : u < 0.12 ? 1 : 1 - smooth((u - 0.12) / 0.16));
const hash1 = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Blink closure inside a clip (exports): every 3.4 s from 1.1 s, never across the clip's end. */
function blinkAt(t: number, duration: number): number {
  if (duration < 1.8) return 0;
  for (let b = 1.1; b + BLINK_LEN + 0.05 < duration; b += 3.4) {
    const w = blinkCurve(t - b);
    if (w) return w;
  }
  return 0;
}

/** Blink closure on a continuous clock (live preview): natural, slightly irregular intervals. */
function blinkLive(t: number): number {
  // Blink k happens at k * 3.6 s plus up to 1.6 s of jitter.
  const k = Math.floor(t / 3.6);
  for (const j of [k - 1, k]) {
    const w = blinkCurve(t - (j * 3.6 + hash1(j, 7) * 1.6));
    if (w) return w;
  }
  return 0;
}

/** Eye glances on a continuous clock (live preview). */
function glanceLive(t: number): [number, number] {
  const i = Math.floor(t / 1.6);
  const target = (n: number): [number, number] => [(hash1(n, 1) * 2 - 1) * 7, (hash1(n, 2) * 2 - 1) * 3];
  const f = smooth((t - i * 1.6) / 0.07);
  const a = target(i - 1), b = target(i);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

/** Small automatic eye glances (yaw, pitch degrees), returning to centre before the clip ends. */
function glanceAt(t: number, duration: number): [number, number] {
  if (duration < 1.8) return [0, 0];
  const hash = (i: number, k: number) => {
    const x = Math.sin(i * 127.1 + k * 311.7 + duration * 74.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const s = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const end = duration - 0.35;
  let cur: [number, number] = [0, 0], prev: [number, number] = [0, 0], start = -1;
  for (let i = 0, g = 0.6; g < end; i++, g += 1.6) {
    if (t < g) break;
    prev = cur;
    cur = [(hash(i, 1) * 2 - 1) * 7, (hash(i, 2) * 2 - 1) * 3];
    start = g;
  }
  if (t >= end) [prev, cur, start] = [cur, [0, 0], end];
  if (start < 0) return [0, 0];
  const f = s((t - start) / 0.07); // eyes move fast (saccade)
  return [prev[0] + (cur[0] - prev[0]) * f, prev[1] + (cur[1] - prev[1]) * f];
}

/** Hips height when lying on the back (metres). */
const LYING_HEIGHT = 0.12;
/** Joints checked by the `floor` option (game-rig names; fingers are left out). */
const BODY_JOINT = /^(Hips|Spine\d?|Neck|Head|(Left|Right)(Shoulder|Arm|ForeArm|Hand|UpLeg|Leg|Foot|ToeBase))$/;

const sub3 = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** Range of the rifle's support grip down the barrel from the pistol grip (metres; matches the rifle model). */
export const SUPPORT_MIN = 0.16, SUPPORT_MAX = 0.42;
const add3 = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const norm = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

export interface BakedClip {
  name: string;
  loop: boolean;
  times: number[];
  frames: Frame[];
}

export class Animator {
  readonly restLocal: Q[];
  private restOffset: Vec3[];
  /** Per finger bone: curl axis (toward the palm) in the bone's animation-rest frame. */
  private flexAxis: (Vec3 | null)[];
  /**
   * Limb segments split into several bones (the full rig's upperleg01/02, lowerarm01/02...): the
   * direction (in the first bone's frame) from it to the next animated bone, for aiming the whole
   * segment rather than its first part.
   */
  private segAxis: (Vec3 | null)[];
  /** Channel frame (in the bone's rest frame) for bones that don't point along their segment. */
  private chanFrame: (Q | null)[];
  /** A root bone that starts behind the hips (the full rig's): the hips joint, in its rest frame, which it turns about. */
  private hipPivot: Vec3 | null = null;
  /**
   * Per side, how far a resting hand (HandTarget.touch) moves, in rig space, to meet this body: set by a viewer that
   * measures the gap between the palm and the body (and its clothes), which no clip can know.
   */
  touch: Partial<Record<'Left' | 'Right', Vec3>> = {};
  /** Per side: palm normal in the hand's animation-rest frame. */
  private palmLocal = new Map<string, Vec3>();
  private idx = new Map<string, number>();
  private feet: number[];
  /** Ankle positions in each planting clip's first frame (see Sample.plant). */
  private planted = new Map<string, { Left: Vec3; Right: Vec3 }>();
  private restFootY: number;
  private recoveryFeet:number[];
  private recoveryFloor:number;
  private restWorld: Q[];
  private animRest: Q[];
  private names: (string | null)[];
  /** The body's height over the 1.8 m that clip distances are given at. */
  readonly scale: number;
  /** WeaponR socket bone (-1 if the rig has none) and cached weapon fits. */
  private socket: number;
  private parcel:number;
  private broom:number;
  /** Gym weight joints: a dumbbell for each hand, the kettlebell and the barbell (-1 when not carried). */
  private weights:{DumbbellL:number;DumbbellR:number;Kettlebell:number;Barbell:number};
  private bag:number;
  private floorShift: Vec3 = [0, 0, 0];
  private phone:number;
  private camera:number;
  private fits = new Map<string, { rot: Q; supportZ: number }>();

  /** `face`: the character's blend-shape names and resting (expression) weights, if it has face shapes. */
  constructor(readonly rig: Rig, readonly face?: { names: string[]; defaults: number[] }) {
    const B = rig.bones;
    this.restWorld = B.map((b) => quatOf(b.rot));
    this.restLocal = B.map((b, i) => (b.parent < 0 ? this.restWorld[i] : qmul(qconj(this.restWorld[b.parent]), this.restWorld[i])));
    // Game-rig name for each bone (so clips written against the game rig drive any skeleton).
    const gameNames = [
      'Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'Jaw',
      ...['Left', 'Right'].flatMap((s) => [
        'Eye', 'Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase',
        ...['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].flatMap((f) => [1, 2, 3].map((k) => `Hand${f}${k}`)),
      ].map((n) => s + n)),
    ];
    const byBone = new Map<string, string>();
    for (const g of gameNames) {
      const b = boneFor(rig.type, g);
      if (b) byBone.set(b, g);
    }
    this.names = B.map((b) => byBone.get(b.name) ?? null);
    const kids = B.map((_, i) => B.flatMap((b, j) => (b.parent === i ? [j] : [])));
    this.segAxis = B.map((b, i) => {
      if (!this.names[i]) return null;
      // Down through unanimated bones only (a split segment's other parts) to the next animated one.
      let j = i;
      while (kids[j].length === 1 && !this.names[kids[j][0]]) j = kids[j][0];
      const next = j !== i && kids[j].length === 1 ? kids[j][0] : -1;
      if (next < 0 || !this.names[next]) return null;
      return norm(qrot(qconj(this.restWorld[i]), sub3(B[next].head, b.head)));
    });

    // Channels (X flex, Y twist, Z side) are about each bone's own axes, which follow its direction.
    // Where a bone doesn't point along its segment (a split segment's first part; the full rig's
    // root, which lies flat instead of pointing up the spine as the game rig's Hips does), they're
    // about the axes the segment would have, so a hip twist turns the legs rather than tipping them.
    // That root runs from the back of the pelvis to the hips joint (its tail): the hips' frame
    // points from there up the spine, and they turn about it.
    const spine = this.names.indexOf('Spine');
    this.chanFrame = B.map((b, i) => {
      const flat = this.names[i] === 'Hips' && b.parent < 0 && spine >= 0 && B[spine].parent !== i;
      if (flat) this.hipPivot = qrot(qconj(this.restWorld[i]), sub3(b.tail, b.head));
      const seg = this.segAxis[i] ? qrot(this.restWorld[i], this.segAxis[i]!) : flat ? sub3(B[spine].head, b.tail) : null;
      return seg ? qmul(qconj(this.restWorld[i]), quatOf(boneFrame(seg))) : null;
    });

    // Animation rest: arms lowered to a relaxed hang and elbows nearly straight
    // (MakeHuman's bind pose bends the elbows forward). Works from A- or T-pose binds.
    this.animRest = [...this.restWorld];
    const delta: (Q | null)[] = B.map(() => null);
    // (A split segment's direction is the whole segment's.)
    const dirOf = (i: number): Vec3 => {
      const b = B[i], seg = this.segAxis[i];
      return seg ? qrot(this.restWorld[i], seg) : [b.tail[0] - b.head[0], b.tail[1] - b.head[1], b.tail[2] - b.head[2]];
    };
    const armDir = new Map<string, Vec3>();
    B.forEach((b, i) => {
      const g = this.names[i];
      const inherited = b.parent >= 0 ? delta[b.parent] : null;
      if (g === 'LeftArm' || g === 'RightArm') {
        const s = g === 'LeftArm' ? 1 : -1;
        const hang = ((this.rig.armHang ?? ARM_HANG) * Math.PI) / 180, target: Vec3 = [s * Math.sin(hang), -Math.cos(hang), 0.04];
        armDir.set(g, target);
        delta[i] = qfromTo(dirOf(i), target);
      } else if ((g === 'LeftHand' || g === 'RightHand') && this.rig.heldItems?.includes(g === 'LeftHand' ? 'Left' : 'Right')) {
        // A hand holding a sword keeps the angle it was modelled at, whatever the relaxed arm does.
        delta[i] = QI;
      } else if (g === 'LeftForeArm' || g === 'RightForeArm') {
        const up = armDir.get(g === 'LeftForeArm' ? 'LeftArm' : 'RightArm');
        const carried = inherited ?? QI;
        if (up) {
          // Straighten to the upper arm, keeping a natural ~10 degree forward bend.
          const now = qrot(carried, dirOf(i));
          const target: Vec3 = [up[0], up[1], up[2] + 0.18];
          delta[i] = qmul(qfromTo(now, target), carried);
        } else delta[i] = inherited;
      } else delta[i] = inherited;
      if (delta[i]) this.animRest[i] = qmul(delta[i]!, this.restWorld[i]);
    });
    let top = 0;
    for (const b of B) top = Math.max(top, b.head[1], b.tail[1]);
    this.scale = top / 1.8;
    // Bone offsets from their parent, in the parent's rest frame (for forward kinematics).
    this.restOffset = B.map((b) =>
      b.parent < 0 ? b.head : qrot(qconj(this.restWorld[b.parent]), [b.head[0] - B[b.parent].head[0], b.head[1] - B[b.parent].head[1], b.head[2] - B[b.parent].head[2]]));
    this.names.forEach((n, i) => n && this.idx.set(n, i));
    // Finger curl axes: fingers bend toward the palm. The palm side is where the thumb tip lies
    // relative to the wrist/index/pinky plane (true for A- and T-pose binds alike).
    this.flexAxis = B.map(() => null);
    for (const side of ['Left', 'Right']) {
      const hi = this.idx.get(`${side}Hand`), ii = this.idx.get(`${side}HandIndex1`), pi = this.idx.get(`${side}HandPinky1`), ti = this.idx.get(`${side}HandThumb3`);
      if (hi === undefined || ii === undefined || pi === undefined || ti === undefined) continue;
      const W = B[hi].head, I = B[ii].head, P = B[pi].head, T = B[ti].tail;
      const a: Vec3 = [I[0] - W[0], I[1] - W[1], I[2] - W[2]], b: Vec3 = [P[0] - W[0], P[1] - W[1], P[2] - W[2]];
      let n: Vec3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      if ((T[0] - W[0]) * n[0] + (T[1] - W[1]) * n[1] + (T[2] - W[2]) * n[2] < 0) n = [-n[0], -n[1], -n[2]];
      const dh = delta[hi] ?? QI;
      const nAnim = qrot(dh, n);
      this.palmLocal.set(side, norm(qrot(qconj(this.animRest[hi]), nAnim)));
      B.forEach((bone, i) => {
        if (!(this.names[i] ?? '').startsWith(`${side}Hand`) || i === hi) return;
        const d = qrot(delta[i] ?? QI, [bone.tail[0] - bone.head[0], bone.tail[1] - bone.head[1], bone.tail[2] - bone.head[2]]);
        const axis = norm([d[1] * nAnim[2] - d[2] * nAnim[1], d[2] * nAnim[0] - d[0] * nAnim[2], d[0] * nAnim[1] - d[1] * nAnim[0]]);
        this.flexAxis[i] = norm(qrot(qconj(this.animRest[i]), axis));
      });
    }
    // Lite rigs omit finger joints. Their fitted weapon socket still records the palm
    // plane, so wrist orientation can be solved instead of inheriting arbitrary forearm roll.
    if(!this.palmLocal.has('Right')){
      const hand=this.idx.get('RightHand'),socket=B.find(b=>b.name==='WeaponR');
      if(hand!==undefined&&socket)this.palmLocal.set('Right',norm(qrot(qconj(this.restWorld[hand]),socket.rot.slice(0,3)as Vec3)));
    }
    this.feet = B.map((_, i) => i).filter((i) => /^(Left|Right)(Foot|ToeBase|Toe_End)$/.test(this.names[i] ?? '') || /^(foot|toe\d-\d)\.[LR]$/.test(B[i].name));
    this.restFootY = Math.min(...this.feet.map((i) => B[i].head[1]));
    this.recoveryFeet=[...new Set([...this.feet,...B.flatMap((b,i)=>/^(Left|Right)Toe_End$/.test(b.name)?[i]:[])])];
    this.recoveryFloor=Math.min(...this.recoveryFeet.map(i=>B[i].head[1]));
    this.socket = B.findIndex((b) => b.name === 'WeaponR');
    this.parcel=B.findIndex(b=>b.name==='Parcel');
    this.broom=B.findIndex(b=>b.name==='Broom');
    const joint=(name:string)=>B.findIndex(b=>b.name===name);
    this.weights={DumbbellL:joint('DumbbellL'),DumbbellR:joint('DumbbellR'),Kettlebell:joint('Kettlebell'),Barbell:joint('Barbell')};
    this.bag=B.findIndex(b=>b.name==='BagL');
    this.phone=B.findIndex(b=>b.name==='Phone');
    this.camera=B.findIndex(b=>b.name==='Camera');
  }

  /**
   * Fit a weapon held in the WeaponR socket to a reference frame (e.g. rifle aim):
   * returns the weapon-model -> socket rotation that makes the barrel point along the
   * chest's forward axis, and how far down the barrel the support (left) hand is.
   */
  weaponFit(f: Frame, socket: number): { rot: Q; supportZ: number } {
    const B = this.rig.bones;
    const world: Q[] = [];
    B.forEach((b, i) => (world[i] = b.parent < 0 ? f.rot[i] : qmul(world[b.parent], f.rot[i])));
    const pos = this.positions(f);
    const chest = this.idx.get('Spine2') ?? this.idx.get('Spine1') ?? 0;
    const cd = qmul(world[chest], qconj(this.animRest[chest]));
    const rot = qmul(qconj(world[socket]), cd);
    const lh = this.idx.get('LeftHand');
    const supportZ = lh !== undefined ? qrot(qconj(cd), sub3(pos[lh], pos[socket]))[2] : 0.3;
    return { rot, supportZ };
  }

  /** World-space joint positions for a frame (forward kinematics). */
  positions(f: Frame): Vec3[] {
    const B = this.rig.bones;
    const world: Q[] = [], pos: Vec3[] = [];
    B.forEach((b, i) => {
      if (b.parent < 0) {
        world[i] = f.rot[i];
        pos[i] = f.rootPos.get(i) ?? b.head;
      } else {
        world[i] = qmul(world[b.parent], f.rot[i]);
        const o = qrot(world[b.parent], this.restOffset[i]);
        pos[i] = [pos[b.parent][0] + o[0], pos[b.parent][1] + o[1], pos[b.parent][2] + o[2]];
      }
    });
    return pos;
  }

  /** Bind pose (no animation). */
  bind(): Frame {
    const rootPos = new Map<number, Vec3>();
    this.rig.bones.forEach((b, i) => b.parent < 0 && rootPos.set(i, b.head));
    return { rot: [...this.restLocal], rootPos };
  }

  /**
   * `faceTime`: blink and glance on this continuous clock (seconds) instead of at fixed times inside
   * the clip. The live preview uses it so every clip blinks, as a game layering a face would.
   */
  frame(clip: Clip, time: number, opts: { rootMotion?: boolean; noSupport?: boolean; faceTime?: number; parcelGrounded?:boolean;vehicleLift?:number;/** false: Studio supplies vehicle flight motion. */vehicleMotion?:boolean;weaponPose?:WeaponPose;weaponYaw?:number;weaponPitch?:number;/** Perform a keyframed clip with the other side of the body (a left-footed kick, a left-hand throw). */mirror?:boolean;
    /** Where the reaching hand goes, in floor space, for clips whose hand target only the scene knows (writing on a board, pointing at it); `weight` fades it; `dir` and `palm`, when given, turn the hand (the way the fingers point, the way the palm faces); `flat` opens the hand, fingers together and a little bent, as on the back of a board eraser. */reach?:{pos:[number,number,number];weight?:number;dir?:[number,number,number];palm?:[number,number,number];flat?:boolean} } = {}): Frame {
    if(opts.mirror&&!clip.vehicleTransition)clip=mirrored(clip);
    const weapon=this.rig.weapon??'none',pose=ENCLOSED_CLIPS.has(clip.id)?'hidden':opts.weaponPose??(clip.vehicleTransition||clip.vehicleStunt||clip.category==='Aerial'||clip.category==='Swimming'||weapon==='grenade'&&RIDING_VEHICLES[clip.id]?'hidden':'hold');
    const mounted=weapon!=='none'&&weapon!=='grenade'&&pose!=='hidden'&&!!RIDING_VEHICLES[clip.id];
    let sample=clip.sample(mounted&&PADDLING_CLIPS.has(clip.id)?0:time);
    const reaching=sample.ik?.Right?.space==='floor'?'Right':sample.ik?.Left?.space==='floor'?'Left':undefined;
    if(opts.reach&&reaching){
      // The hand goes where the scene says; the chest turns a little towards it and the head looks at it.
      const [x,y,z]=opts.reach.pos,w=opts.reach.weight??1,yaw=Math.atan2(-x,Math.max(.05,z))*180/Math.PI,pitch=Math.atan2(1.55-y,Math.max(.2,Math.hypot(x,z)))*180/Math.PI;
      const add=(b:string,ch:Ch)=>{const c=sample.bones[b]??[0,0,0];return [c[0]+ch[0]*w,c[1]+ch[1]*w,c[2]+ch[2]*w] as Ch;};
      const flat:Record<string,Ch>={};
      if(opts.reach.flat){
        // The fingers lie along the eraser's back and bend over its top edge at their middle joints (the little finger,
        // shorter, stays flat on the back); the thumb rests along its side.
        for(const f of ['Index','Middle','Ring','Pinky'])for(const [k,deg]of (f==='Pinky'?[[1,8],[2,6],[3,4]]:[[1,10],[2,24],[3,20]])as [number,number][]){const key=`${reaching}Hand${f}${k}`,c=sample.bones[key]??[0,0,0];flat[key]=[c[0]+(deg-c[0])*w,c[1]*(1-w),c[2]*(1-w)];}
        for(const [k,deg]of [[2,6],[3,4]]as const){const key=`${reaching}HandThumb${k}`,c=sample.bones[key]??[0,0,0];flat[key]=[c[0]+(deg-c[0])*w,c[1]*(1-w),c[2]*(1-w)];}}
      sample={...sample,...(opts.reach.flat?{thumbs:{...sample.thumbs,[reaching]:(sample.thumbs?.[reaching]??0)*(1-w)}}:{}),bones:{...sample.bones,...flat,Spine1:add('Spine1',[0,-yaw*.18,0]),Spine2:add('Spine2',[0,-yaw*.18,0]),Neck:add('Neck',[pitch*.3,-yaw*.2,0]),Head:add('Head',[pitch*.35,-yaw*.2,0])},
        ik:{...sample.ik,[reaching]:{...sample.ik![reaching]!,pos:[x,y,z],...(opts.reach.dir?{dir:opts.reach.dir}:{}),...(opts.reach.palm?{palm:opts.reach.palm}:{})}},ikWeight:{...sample.ikWeight,[reaching]:(sample.ikWeight?.[reaching]??1)*w}};
    }
    if(!mounted&&isFirearm(weapon)&&supportsWeaponAim(clip.id)&&opts.weaponPose&&pose!=='hidden'){
      const reference=clipById.get(clip.id==='pistol_aim_one_hand'&&pose==='aim'?'pistol_aim_one_hand':`${weapon}_${pose==='fire'?'fire':pose==='aim'?'aim':'idle'}`)!;
      const upper=reference.sample(time%reference.duration);if(clip.id==='pistol_aim_one_hand'){upper.ik={Right:upper.ik?.Right?{...upper.ik.Right,pos:[-.23,upper.ik.Right.pos[1],upper.ik.Right.pos[2]]}:undefined};for(const key of Object.keys(upper.bones))if(key.startsWith('Left'))delete upper.bones[key];}
      const bones={...sample.bones};
      for(const [key,value]of Object.entries(upper.bones))if(!/(Hips|UpLeg|Leg|Foot|ToeBase)/.test(key))bones[key]=value;
      sample={...sample,bones,ik:upper.ik,thumbs:upper.thumbs};
    }
    if(weapon==='grenade'&&clip.id!=='throw_grenade'&&pose!=='hidden'){sample={...sample,bones:{...sample.bones}};grip(sample.bones,'Right');}
    const carried=this.parcel>=0&&!opts.parcelGrounded&&carriesParcel(clip)?parcelHold(sample):sample;
    const controls=this.holding(this.withEyes(carried, clip, time, opts.faceTime));
    const contact=mounted?this.frameOf(controls,clip,time,opts):undefined;
    let counter=QI;
    if(contact){const world:Q[]=[];this.rig.bones.forEach((b,i)=>world[i]=b.parent<0?contact.rot[i]:qmul(world[b.parent],contact.rot[i]));const chest=this.idx.get('Spine2')!;counter=qconj(qmul(world[chest],qconj(this.animRest[chest])));}
    const s=mounted?this.withEyes(mountedWeaponSample(controls,clip,time,weapon,pose,opts.weaponYaw,counter,opts.weaponPitch),clip,time,opts.faceTime):weapon!=='none'&&supportsWeaponAim(clip.id)&&(opts.weaponYaw!==undefined||opts.weaponPitch!==undefined)?directedWeaponSample(controls,opts.weaponYaw,opts.weaponPitch):controls;
    const frame = clip.vehicleTransition
      ? boardingFrame(this,clip,time,clipById.get('idle')!,clipById.get(clip.vehicleTransition.ride)!,opts.vehicleLift??0)
      : this.frameOf(s, clip, time, opts);
    this.placeParcel(frame,clip,time,opts.rootMotion,opts.parcelGrounded);
    this.placeBroom(frame,clip);
    this.placeWeights(frame,clip);
    // A hand-carried bag is put away while the hands climb or swim.
    if(this.bag>=0&&(clip.category==='Climbing'||clip.category==='Swimming')){frame.scale??=new Map();frame.scale.set(this.bag,[0,0,0]);}
    this.hangBag(frame);
    this.placePhone(frame,carried);
    this.placeCamera(frame,carried);
    if(opts.vehicleLift&&!clip.vehicleTransition){const lift=opts.vehicleLift*(clip.liftWeight?.(time)??1);for(const [i,p]of frame.rootPos)frame.rootPos.set(i,[p[0],p[1]+lift,p[2]]);}
    if(contact){
      if(opts.vehicleLift)for(const [i,p]of contact.rootPos)contact.rootPos.set(i,[p[0],p[1]+opts.vehicleLift,p[2]]);
      frame.vehicleControls=contact;frame.ridingWeapon=weapon;
    }
    if(weapon==='grenade')this.placeGrenade(frame,clip,time,opts);
    if(pose==='hidden'&&weapon!=='none'&&this.socket>=0){frame.scale??=new Map();frame.scale.set(this.socket,[0,0,0]);const g=this.rig.bones.findIndex(b=>b.name==='Grenade');if(g>=0)frame.scale.set(g,[0,0,0]);}
    if(clip.vehicleStunt){const {rotation,translation}=vehicleStunt(clip.vehicleStunt.model,time,clip.duration,this.scale);this.rig.bones.forEach((bone,i)=>{if(bone.parent>=0)return;frame.rot[i]=qmul(rotation,frame.rot[i]);const p=qrot(rotation,frame.rootPos.get(i)??bone.head);frame.rootPos.set(i,p.map((v,d)=>v+translation[d])as Vec3);});}
    // Builder/export: the rider moves with the aircraft's clip-authored flight. Studio flies the aircraft itself,
    // so it only keeps the bail-out's separation from the airframe.
    if(opts.vehicleMotion!==false){const hips=this.rig.bones.findIndex(b=>b.parent<0),m=clipVehicleMotion(clip.id,time,clip.duration,(frame.rootPos.get(hips)?.[2]??0)-.85*this.scale);
     if(m)this.rig.bones.forEach((bone,i)=>{if(bone.parent>=0)return;frame.rot[i]=qmul(m.rotation,frame.rot[i]);const p=qrot(m.rotation,frame.rootPos.get(i)??bone.head);frame.rootPos.set(i,p.map((v,d)=>v+m.translation[d])as Vec3);});}
    else{const drift=bailoutDrift(clip.id,time);if(drift)for(const [i,p]of frame.rootPos)frame.rootPos.set(i,[p[0],p[1],p[2]-drift]);}
    this.placeParachute(frame,clip,time);
    if (this.face) { frame.morph = this.faceWeights(s, clip, time, opts.faceTime);if (s.face) frame.face = s.face; }
    return frame;
  }

  /** The hand's orientation in the animation rest pose, which a carried bag was made hanging from. */
  private bagRelax?: Q;
  /** A hand-carried bag hangs plumb from the grip: it keeps only the hand's turn about the vertical, so a
   * raised, bent or swinging wrist doesn't tilt it off its handle (it pivots at the grip, its joint's head). */
  private hangBag(frame:Frame){
    if(this.bag<0)return;const parent=this.rig.bones[this.bag].parent;if(parent<0)return;
    this.bagRelax??=this.relaxedBone('LeftHand')?.rot;if(!this.bagRelax)return;
    const world:Q[]=[];this.rig.bones.forEach((b,i)=>world[i]=b.parent<0?frame.rot[i]:qmul(world[b.parent],frame.rot[i]));
    const turn=qmul(world[parent],qconj(this.bagRelax)),n=Math.hypot(turn[1],turn[3]);
    const yaw:Q=n>1e-6?[0,turn[1]/n,0,turn[3]/n]:QI;
    frame.rot[this.bag]=qmul(qconj(world[parent]),qmul(yaw,this.bagRelax));
  }

  /** Visual release only: deterministic, exportable and independent of the throwing hand. */
  private placeGrenade(frame:Frame,clip:Clip,time:number,opts:Parameters<Animator['frame']>[2]){
    const index=this.rig.bones.findIndex(b=>b.name==='Grenade');if(index<0)return;
    if(clip.id==='throw_grenade'&&time>.82){
      const release=this.frame(clip,.82,opts),p=release.rootPos.get(index)!,dt=Math.min(time,clip.duration)-.82,k=this.scale;
      frame.rootPos.set(index,[p[0],Math.max(.04*k,p[1]+2.3*k*dt-4.9*k*dt*dt),p[2]+4*k*dt]);
      frame.rot[index]=qmul(qaxis([1,0,0],dt*240),release.rot[index]);return;
    }
    const world:Q[]=[];this.rig.bones.forEach((b,i)=>world[i]=b.parent<0?frame.rot[i]:qmul(world[b.parent],frame.rot[i]));
    frame.rootPos.set(index,this.positions(frame)[this.socket]);frame.rot[index]=world[this.socket];
  }

  private placeParachute(frame:Frame,clip:Clip,time:number){
    const B=this.rig.bones,canopy=B.findIndex(b=>b.name==='ParachuteCanopy');if(canopy<0)return;
    const open=clip.id==='parachute_deploy'?propTrack([0,.55,1.1,1.9,2.4],[0,0,.45,1,1])(time):clip.id==='parachute_glide'?1:clip.id==='parachute_land'?propTrack([0,.9,1.65,2.5,3],[1,1,.7,0,0])(time):0;
    frame.scale??=new Map();const hidden=()=>{frame.scale!.set(canopy,[0,0,0]);for(let i=0;i<SUSPENSION_ANCHORS.length+2;i++)frame.scale!.set(B.findIndex(b=>b.name===`ParachuteLine${i}`),[0,0,0]);};if(!open){hidden();return;}
    const P=this.positions(frame),head=P[this.idx.get('Head')!],chest=P[this.idx.get('Spine2')!],k=this.scale,land=clip.id==='parachute_land'?propTrack([.9,2.35],[0,1])(time):0;
    const centre:Vec3=[head[0]+land*2.5*k,head[1]+2.0*k,head[2]-.08*k-land*1.3*k];centre[1]=centre[1]*(1-land)+.12*k*land;
    const flatten=1-land*.92;frame.rootPos.set(canopy,centre);frame.rot[canopy]=QI;frame.scale.set(canopy,[open/PACKED_CANOPY,open*flatten/PACKED_CANOPY,open/PACKED_CANOPY]);
    const hand=(side:'Left'|'Right')=>P[this.idx.get(side+'Hand')!].map((v,d)=>v+(d===1?.04*k:0))as Vec3;
    for(let n=0;n<SUSPENSION_ANCHORS.length+2;n++){
      const index=B.findIndex(b=>b.name===`ParachuteLine${n}`),anchor=SUSPENSION_ANCHORS[n],left=anchor?anchor[0]>0:n===SUSPENSION_ANCHORS.length;
      const start=anchor?hand(left?'Left':'Right'):[chest[0]+(left?.14:-.14)*k,chest[1]-.1*k,chest[2]]as Vec3;
      const end=anchor?anchor.map((v,d)=>centre[d]+v*open*k*(d===1?flatten:1))as Vec3:hand(left?'Left':'Right');
      const delta=end.map((v,d)=>v-start[d])as Vec3,length=Math.hypot(...delta);frame.rootPos.set(index,start);frame.rot[index]=qfromTo([0,1,0],delta);frame.scale.set(index,[Math.min(1,open*5)/PACKED_CANOPY,length/(k*PACKED_CANOPY),Math.min(1,open*5)/PACKED_CANOPY]);
    }
  }

  /** Pin an existing solved limb without changing any bone offset or scale. Handles split full-rig chains. */
  pinLimb(frame:Frame,side:'Left'|'Right',kind:'arm'|'leg',target:Vec3,pole:Vec3,endOrientation?:Q){
    const B=this.rig.bones,names=kind==='leg'?['UpLeg','Leg','Foot']:['Arm','ForeArm','Hand'];
    const [upper,lower,end]=names.map(n=>this.idx.get(side+n)!);
    const world=()=>{const q:Q[]=[];B.forEach((b,i)=>q[i]=b.parent<0?frame.rot[i]:qmul(q[b.parent],frame.rot[i]));return q;};
    const initial=world(),P=this.positions(frame),S=P[upper],endRotation=endOrientation??initial[end];
    const L1=dist(B[upper].head,B[lower].head),L2=dist(B[lower].head,B[end].head),dir=norm(sub3(target,S));
    const d=Math.max(Math.abs(L1-L2)+1e-5,Math.min(dist(target,S),(L1+L2)*.9999));
    const along=(L1*L1-L2*L2+d*d)/(2*d),height=Math.sqrt(Math.max(0,L1*L1-along*along));
    const dot=pole.reduce((v,x,i)=>v+x*dir[i],0),perp=norm(pole.map((x,i)=>x-dot*dir[i])as Vec3);
    const joint=S.map((x,i)=>x+dir[i]*along+perp[i]*height)as Vec3,reachable=S.map((x,i)=>x+dir[i]*d)as Vec3;
    const aim=(index:number,next:number,to:Vec3)=>{const q=world(),p=this.positions(frame),current=sub3(p[next],p[index]);
      const rotation=qmul(qfromTo(current,sub3(to,p[index])),q[index]);frame.rot[index]=B[index].parent<0?rotation:qmul(qconj(q[B[index].parent]),rotation);};
    aim(upper,lower,joint);aim(lower,end,reachable);
    const q=world();frame.rot[end]=qmul(qconj(q[B[end].parent]),endRotation);
  }

  /** A rigid, level box: on the floor before pickup, then between the two solved wrists. */
  /** The phone shows only in clips that place it (phone call, texting), exactly where the clip's chest-space pose puts it. */
  private placePhone(frame:Frame,s:Sample){
    const index=this.phone;if(index<0)return;
    if(!s.prop)return;
    frame.scale??=new Map();frame.scale.set(index,[1/PROP_REST,1/PROP_REST,1/PROP_REST]);
    const B=this.rig.bones,world:Q[]=[];B.forEach((b,i)=>world[i]=b.parent<0?frame.rot[i]:qmul(world[b.parent],frame.rot[i]));
    const cross3=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const {cd,origin}=this.chestSpace(world,this.positions(frame)),x=norm(s.prop.x),z0=norm(s.prop.z),y=norm(cross3(z0,x)),z=cross3(x,y);
    const at=qrot(cd,s.prop.pos.map(v=>v*this.scale)as Vec3);
    frame.rootPos.set(index,[origin[0]+at[0],origin[1]+at[1],origin[2]+at[2]]);frame.rot[index]=qmul(cd,quatOf([...x,...y,...z]as Parameters<typeof quatOf>[0]));
  }

  /**
   * The camera on its neck strap rides on the chest as it was dressed; a clip that holds it (`camera`, in chest space)
   * lifts it there, blended by its weight.
   */
  private placeCamera(frame:Frame,s:Sample){
    const index=this.camera;if(index<0)return;
    const B=this.rig.bones,chest=this.idx.get('Spine2')??this.idx.get('Spine1')??0,world:Q[]=[];B.forEach((b,i)=>world[i]=b.parent<0?frame.rot[i]:qmul(world[b.parent],frame.rot[i]));
    const pos=this.positions(frame),d=qmul(world[chest],qconj(this.restWorld[chest])),rel=qrot(d,sub3(B[index].head,B[chest].head));
    let at:Vec3=[pos[chest][0]+rel[0],pos[chest][1]+rel[1],pos[chest][2]+rel[2]],rot=d;
    const c=s.camera,w=c?Math.min(1,Math.max(0,c.w)):0;
    if(c&&w>0){
      const cross3=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
      const {cd,origin}=this.chestSpace(world,pos),z=norm(c.fwd),x=norm(cross3(c.up,z)),y=cross3(z,x);
      const o=qrot(cd,c.pos.map(v=>v*this.scale)as Vec3),target:Vec3=[origin[0]+o[0],origin[1]+o[1],origin[2]+o[2]];
      at=at.map((v,i)=>v+(target[i]-v)*w)as Vec3;rot=qslerp(rot,qmul(cd,quatOf([...x,...y,...z]as Parameters<typeof quatOf>[0])),w);
    }
    frame.rootPos.set(index,at);frame.rot[index]=rot;
  }

  /**
   * The middle of a closed fist (where a handle passes through it), not the wrist joint. On rigs without finger joints,
   * halfway along the hand bone.
   */
  private fistAt(frame:Frame,pos:Vec3[],side:'Left'|'Right'):Vec3|undefined{
    const ids=['HandIndex1','HandPinky1','HandIndex2','HandMiddle2','HandRing2','HandMiddle3'].map(n=>this.idx.get(side+n));
    if(ids.every(i=>i!==undefined))return ids.reduce((p,i)=>p.map((v,d)=>v+pos[i!][d]/ids.length)as Vec3,[0,0,0]as Vec3);
    const h=this.idx.get(side+'Hand');if(h===undefined)return undefined;
    const b=this.rig.bones[h],d=qrot(qmul(this.worldOf(frame)[h],qconj(this.restWorld[h])),sub3(b.tail,b.head));
    return [pos[h][0]+d[0]/2,pos[h][1]+d[1]/2,pos[h][2]+d[2]/2];
  }

  /**
   * Gym weights show only in the Fitness clips that lift them (clip.weights). A dumbbell's handle runs through each fist
   * across the knuckles; the barbell's bar through both fists; the kettlebell's handle through both fists with the bell
   * hanging on past the fingers.
   */
  private placeWeights(frame:Frame,clip:Clip){
    const kind=clip.weights,W=this.weights;if(!kind)return;
    const pos=this.positions(frame),show=(index:number)=>{frame.scale??=new Map();frame.scale.set(index,[1/PROP_REST,1/PROP_REST,1/PROP_REST]);};
    // Rotation taking the prop's bar (+X) along d; the props are symmetric end to end, so d's sign is free.
    const along=(d:Vec3):Q=>{if(d[0]<0)d=[-d[0],-d[1],-d[2]];const l=Math.hypot(-d[2],d[1],1+d[0])||1;return [0,-d[2]/l,d[1]/l,(1+d[0])/l];};
    const L=this.fistAt(frame,pos,'Left'),R=this.fistAt(frame,pos,'Right');if(!L||!R)return;
    if(kind==='dumbbells'){
      for(const [side,at] of [['Left',L],['Right',R]] as const){
        const index=side==='Left'?W.DumbbellL:W.DumbbellR;if(index<0)continue;
        const a=this.idx.get(side+'HandIndex1'),b=this.idx.get(side+'HandPinky1'),h=this.idx.get(side+'Hand');
        // Across the knuckles; on rigs without fingers, the bind pose's front-to-back axis (across the knuckles of a
        // flat hand) turned with the hand.
        const d=a!==undefined&&b!==undefined?norm(sub3(pos[b],pos[a])):h!==undefined?norm(qrot(qmul(this.worldOf(frame)[h],qconj(this.restWorld[h])),[0,0,1])):[1,0,0]as Vec3;
        show(index);frame.rootPos.set(index,at);frame.rot[index]=along(d);
      }
      return;
    }
    const index=kind==='barbell'?W.Barbell:W.Kettlebell;if(index<0)return;
    const mid=L.map((v,i)=>(v+R[i])/2)as Vec3;
    // The barbell runs through both fists. The kettlebell's handle is short and the fists nearly touch on it, so it
    // lies across the body (the chest's left-right axis) instead.
    const chest=this.idx.get('Spine2')??this.idx.get('Spine1')??0;
    const x=kind==='barbell'?norm(sub3(L,R)):norm(qrot(qmul(this.worldOf(frame)[chest],qconj(this.restWorld[chest])),[1,0,0]));
    show(index);frame.rootPos.set(index,mid);
    if(kind==='barbell'){frame.rot[index]=along(x);return;}
    // The bell hangs on from the wrists through the fists.
    const lw=this.idx.get('LeftHand'),rw=this.idx.get('RightHand');
    const hang=lw!==undefined&&rw!==undefined?norm(sub3(mid,pos[lw].map((v,i)=>(v+pos[rw][i])/2)as Vec3)):[0,-1,0]as Vec3;
    const k=hang[0]*x[0]+hang[1]*x[1]+hang[2]*x[2],y=norm([-(hang[0]-x[0]*k),-(hang[1]-x[1]*k),-(hang[2]-x[2]*k)]);
    const z:Vec3=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]];
    frame.rot[index]=quatOf([...x,...y,...z]as Parameters<typeof quatOf>[0]);
  }

  /** World rotations of every joint in a frame. */
  private worldOf(frame:Frame):Q[]{const world:Q[]=[];this.rig.bones.forEach((b,i)=>world[i]=b.parent<0?frame.rot[i]:qmul(world[b.parent],frame.rot[i]));return world;}

  /** The broom only shows while sweeping: its handle runs through both hands and the bristles rest on the floor. */
  private placeBroom(frame:Frame,clip:Clip){
    const index=this.broom;if(index<0)return;
    if(clip.id!=='sweep')return;
    frame.scale??=new Map();frame.scale.set(index,[1/PROP_REST,1/PROP_REST,1/PROP_REST]);
    // Through the actual grips: the middle of each closed fist, not the wrist joints.
    const pos=this.positions(frame);
    const L=this.fistAt(frame,pos,'Left'),R=this.fistAt(frame,pos,'Right');if(!L||!R)return;
    const d=norm(R.map((v,i)=>v-L[i])as Vec3),floor=Math.min(...this.feet.map(i=>pos[i][1])),t=(L[1]-floor)/Math.max(.2,-d[1]);
    const tip=L.map((v,i)=>v+d[i]*t)as Vec3,up:Vec3=[-d[0],-d[1],-d[2]],c=[up[2],0,-up[0]],w=1+up[1],l=Math.hypot(c[0],c[2],w)||1;
    frame.rootPos.set(index,tip);frame.rot[index]=[c[0]/l,0,c[2]/l,w/l];
  }

  placeParcel(frame:Frame,clip:Clip,time:number,rootMotion=false,grounded=false){
    const index=this.parcel;if(index<0)return;
    const scale=this.scale,rest=PARCEL_REST.map((v,d)=>v*scale+(rootMotion&&clip.travel?clip.travel[d]*time*scale:0))as Vec3;
    if(grounded||!(['pick_up','put_down'].includes(clip.id)||carriesParcel(clip))){frame.rot[index]=QI;frame.rootPos.set(index,rest);return;}
    const pos=this.positions(frame),left=this.idx.get('LeftHand'),right=this.idx.get('RightHand');if(left===undefined||right===undefined)return;
    const L=pos[left],R=pos[right],x=norm([L[0]-R[0],0,L[2]-R[2]]),z:Vec3=[-x[2],0,x[0]];
    const centre=L.map((v,d)=>(v+R[d])/2+z[d]*.06*scale-(d===1?.02*scale:0))as Vec3;
    const pickupTime=clip.id==='put_down'?clip.duration-time:time;
    const progress=['pick_up','put_down'].includes(clip.id)?smooth((pickupTime-1.8)/.5):1;
    frame.rootPos.set(index,rest.map((v,d)=>v+(centre[d]-v)*progress)as Vec3);
    frame.rot[index]=qslerp(QI,quatOf([x[0],0,x[2],0,1,0,z[0],0,z[2]]),progress);
  }

  /**
   * World rotation and position of a bone (by generic name, e.g. 'LeftHand') in the animation rest
   * pose: arms relaxed at the sides. Props carried in a hand are fitted to this pose.
   */
  relaxedBone(name: string): { rot: Q; pos: Vec3 } | undefined {
    const i = this.idx.get(name);
    if (i === undefined) return undefined;
    const empty: Clip = { id: '', name: '', category: 'Idle & stance', duration: 0, loop: true, sample: () => ({ bones: {}, root: {} }) };
    const r = this.solve({ bones: {}, root: {} }, empty, 0, {});
    return { rot: r.world[i], pos: r.pos[i] };
  }

  /** The resting face (expression + live blinks) for the bind pose, on a continuous clock. */
  restFace(faceTime: number): number[] | undefined {
    if (!this.face) return undefined;
    return this.faceWeights({ bones: {}, root: {} }, { id: '', name: '', category: 'Emotes', duration: 0, loop: true, sample: () => ({ bones: {}, root: {} }) }, 0, faceTime);
  }

  /** Eye bones follow the clip's gaze, or small automatic glances. */
  /**
   * Hands holding a bag's handle: fingers closed round it and the thumb wrapped over them, whatever
   * the clip does with them.
   */
  private holding(s: Sample): Sample {
    if (!this.rig.holds?.length) return s;
    const bones = { ...s.bones }, thumbs = { ...s.thumbs };
    fist(bones, this.rig.holds);
    for (const side of this.rig.holds) thumbs[side] = 1;
    return { ...s, bones, thumbs };
  }

  private withEyes(s: Sample, clip: Clip, time: number, faceTime?: number): Sample {
    if (this.idx.get('LeftEye') === undefined) return s;
    const [yaw, pitch] = s.gaze ?? (faceTime !== undefined ? glanceLive(faceTime) : glanceAt(time, clip.duration));
    if (!yaw && !pitch) return s;
    // Eye bones point forward (+Y): +X tilts the gaze up, +Z turns it to the character's left.
    const ch: Ch = [pitch, 0, yaw];
    return { ...s, bones: { ...s.bones, LeftEye: ch, RightEye: [ch[0], -ch[1], ch[2]] as Ch } };
  }

  /** Blend-shape weights: expression + the clip's face + blinks (a blink overrides wide/squinting eyes). */
  private faceWeights(s: Sample, clip: Clip, time: number, faceTime?: number): number[] {
    const f = this.face!;
    const blink = faceTime !== undefined ? blinkLive(faceTime) : blinkAt(time, clip.duration);
    return f.names.map((n, i) => {
      let w = f.defaults[i] + (s.face?.[n] ?? 0);
      if (blink) {
        if (n === 'eyeBlinkLeft' || n === 'eyeBlinkRight') w = w + (1 - w) * blink;
        else if (/^eye(Wide|Squint)/.test(n)) w *= 1 - blink;
      }
      return Math.min(1, Math.max(0, w));
    });
  }

  private frameOf(s: Sample, clip: Clip, time: number, opts: { rootMotion?: boolean; noSupport?: boolean }): Frame {
    if (s.blend && s.blend.w > 0) {
      const w = Math.min(1, s.blend.w);
      const a = this.frameOf({ ...s, blend: undefined }, clip, time, opts), b = this.frameOf(s.blend.sample, clip, time, opts);
      const rootPos = new Map<number, Vec3>();
      for (const [i, p] of a.rootPos) {
        const q = b.rootPos.get(i) ?? p;
        rootPos.set(i, [p[0] + (q[0] - p[0]) * w, p[1] + (q[1] - p[1]) * w, p[2] + (q[2] - p[2]) * w]);
      }
      const frame={ ...a, rot: a.rot.map((r, i) => qslerp(r, b.rot[i], w)), rootPos };
      if(s.blend.ground&&this.feet.length){
        // Interpolated rotations do not trace straight joint paths: even two grounded endpoint
        // poses can put an intermediate foot below the floor. Correct after the solved blend.
        const positions=this.positions(frame),target=this.positions(b);
        const floor=Math.min(this.recoveryFloor,...this.recoveryFeet.map(i=>target[i][1]));
        const low=Math.min(...this.recoveryFeet.map(i=>positions[i][1])),lift=Math.max(0,floor-low);
        if(lift)for(const [i,p]of rootPos)rootPos.set(i,[p[0],p[1]+lift,p[2]]);
      }
      return frame;
    }
    if (s.plant) s = this.plantFeet(s, clip);
    const left = s.ik?.Left;
    if (left?.support && !opts.noSupport && this.socket >= 0) {
      // Two passes: solve without the support hand, see where the weapon ended up, then
      // put the support hand on it.
      const first = this.solve({ ...s, ik: { ...s.ik, Left: undefined } }, clip, time, opts);
      s = { ...s, ik: { ...s.ik, Left: this.supportTarget(left, first.world, first.pos) } };
    }
    if (s.root.reach) s = this.reachHands(s, clip, time, opts);
    const solved = this.weighIK(s, this.placeFeet(s, this.solve(s, clip, time, opts).frame), clip, time, opts);
    if (s.root.ground && !s.root.floor && !s.mocap && Object.values(s.ik ?? {}).some((h) => h?.space === 'floor')) {
      // Grounding moves the hips after IK. Compensate floor targets by that same offset,
      // otherwise a crouch drags a planted hand away from the object (or into a leg).
      const [i, p] = solved.rootPos.entries().next().value!;
      const b = this.rig.bones[i], r = s.root;
      const before = b.head[1] + (r.y ?? 0) * this.scale + (r.drop ?? 0) * (LYING_HEIGHT - b.head[1])
        + (opts.rootMotion && clip.travel ? clip.travel[1] * time * this.scale : 0);
      const shift = (p[1] - before) / this.scale;
      const ik = { ...s.ik };
      for (const side of ['Left', 'Right'] as const) {
        const h = ik[side];
        if (h?.space === 'floor') ik[side] = { ...h, pos: [h.pos[0], h.pos[1] - shift, h.pos[2]] };
      }
      return this.placeFeet(s, this.solve({ ...s, ik }, clip, time, opts).frame);
    }
    return solved;
  }

  /** See Root.reach: lift the root just enough for each held floor-space hand target to be within 98% of the arm. */
  private reachHands(s: Sample, clip: Clip, time: number, opts: { rootMotion?: boolean }): Sample {
    const { pos } = this.solve(s, clip, time, opts), B = this.rig.bones;
    let lift = 0;
    for (const side of ['Left', 'Right'] as const) {
      const h = s.ik?.[side];
      if (!h || h.space !== 'floor' || (s.ikWeight?.[side] ?? 1) < 0.5) continue;
      const arm = this.idx.get(`${side}Arm`)!, fore = this.idx.get(`${side}ForeArm`)!, hand = this.idx.get(`${side}Hand`)!;
      const reach = 0.98 * (dist(B[fore].head, B[arm].head) + dist(B[hand].head, B[fore].head));
      const T = h.pos.map((v, d) => v * this.scale + this.floorShift[d]) as Vec3, S = pos[arm];
      const flat = Math.hypot(T[0] - S[0], T[2] - S[2]);
      if (flat < reach) lift = Math.max(lift, T[1] - Math.sqrt(reach * reach - flat * flat) - S[1]);
    }
    if (lift <= 0) return s;
    const up = lift / this.scale, feet = { ...s.feet };
    for (const side of ['Left', 'Right'] as const) { const f = feet[side]; if (f?.rise) feet[side] = { ...f, pos: [f.pos[0], f.pos[1] + up * f.rise, f.pos[2]] }; }
    return { ...s, root: { ...s.root, y: (s.root.y ?? 0) + up }, feet };
  }

  /** Fade hands with an `ikWeight` below 1 between their IK pose and their posed (FK) arm. */
  private weighIK(s: Sample, frame: Frame, clip: Clip, time: number, opts: { rootMotion?: boolean }): Frame {
    const sides = (['Left', 'Right'] as const).filter((sd) => s.ik?.[sd] && (s.ikWeight?.[sd] ?? 1) < 1);
    if (!sides.length) return frame;
    const ik = { ...s.ik };
    for (const sd of sides) delete ik[sd];
    const free = this.placeFeet(s, this.solve({ ...s, ik }, clip, time, opts).frame), B = this.rig.bones;
    const chain = new Set<number>();
    for (const sd of sides) { const top = this.idx.get(`${sd}Arm`); if (top === undefined) continue; chain.add(top); B.forEach((b, i) => { if (chain.has(b.parent)) chain.add(i); }); }
    const w = (i: number) => { for (const sd of sides) { const top = this.idx.get(`${sd}Arm`); let j = i; while (j >= 0) { if (j === top) return s.ikWeight![sd]!; j = B[j].parent; } } return 1; };
    return { ...frame, rot: frame.rot.map((q, i) => (chain.has(i) ? qslerp(free.rot[i], q, w(i)) : q)) };
  }

  /** See Sample.plant: each planted foot becomes an ankle target where it stood in the clip's first frame on this body. */
  private plantFeet(s: Sample, clip: Clip): Sample {
    let start = this.planted.get(clip.id);
    if (!start) {
      const first = clip.sample(0), P = this.positions(this.solve({ ...first, plant: undefined, feet: undefined }, clip, 0, {}).frame);
      start = { Left: P[this.idx.get('LeftFoot')!], Right: P[this.idx.get('RightFoot')!] };
      this.planted.set(clip.id, start);
    }
    const feet = { ...s.feet };
    for (const side of ['Left', 'Right'] as const) {
      const w = s.plant![side];
      if (!w || feet[side]) continue;
      // A lifted heel rolls the ankle up and back over the ball of the foot (about 15 cm ahead of it).
      const up = Math.min(0.14, s.heelLift?.[side] ?? 0), back = 0.15 - Math.sqrt(0.15 ** 2 - up ** 2);
      const at = start[side].map((x) => x / this.scale) as Vec3;
      feet[side] = { pos: [at[0], at[1] + up, at[2] - back], pole: [0, 0, 0], weight: w };
    }
    return { ...s, feet };
  }

  /** Legs reach the sample's floor-space ankle targets (rungs, ledges), keeping each foot's posed orientation. */
  private placeFeet(s: Sample, frame: Frame): Frame {
    for (const side of ['Left', 'Right'] as const) {
      const f = s.feet?.[side];
      if (!f) continue;
      let target = f.pos.map((v, d) => v * this.scale + this.floorShift[d]) as Vec3, pole = f.pole;
      const w = f.weight ?? 1, own = f.pole.every((x) => x === 0);
      if (w < 1 || own) {
        // Ease from the leg's own pose: blend the ankle and the knee's bend direction (a zero pole keeps the posed bend).
        const P = this.positions(frame), [hip, knee, ankle] = ['UpLeg', 'Leg', 'Foot'].map((n) => P[this.idx.get(side + n)!]);
        const axis = norm(sub3(ankle, hip)), out = sub3(knee, hip), along = out.reduce((v, x, i) => v + x * axis[i], 0);
        const bend = norm(out.map((x, i) => x - along * axis[i]) as Vec3);
        target = ankle.map((x, d) => x + (target[d] - x) * w) as Vec3;
        pole = own ? bend : (bend.map((x, d) => x + (f.pole[d] - x) * w) as Vec3);
      }
      this.pinLimb(frame, side, 'leg', target, pole);
    }
    return frame;
  }

  /** Socket-space fit of a weapon to its reference aiming clip (cached): see weaponFit. */
  fitFor(kind: 'rifle' | 'pistol'): { rot: Q; supportZ: number } {
    let f = this.fits.get(kind);
    if (!f) {
      const ref = clipById.get(kind === 'rifle' ? 'rifle_aim' : 'pistol_aim')!;
      const raw = this.solve(ref.sample(0), ref, 0, {});
      f = this.weaponFit(raw.frame, this.socket);
      // Handguard where this body's support arm comfortably reaches it in the aim pose
      // (same clamp as the rifle model).
      f.supportZ = Math.min(SUPPORT_MAX, Math.max(SUPPORT_MIN, f.supportZ));
      if (kind === 'rifle') f.supportZ = this.reachableZ(f.rot, raw.world, raw.pos, f.supportZ, SUPPORT_MIN, 0.93);
      this.fits.set(kind, f);
    }
    return f;
  }

  /** Support-hand IK target (chest space) on the rifle's handguard, from the solved weapon pose. */
  private supportTarget(t: HandTarget, world: Q[], pos: Vec3[]): HandTarget {
    const fit = this.fitFor('rifle');
    const k = this.scale;
    const sw = qmul(world[this.socket], fit.rot); // weapon frame -> world
    const at = (p: Vec3): Vec3 => add3(pos[this.socket], qrot(sw, p));
    // Weapon frame: +Z down the barrel, +Y up. Palm under the handguard (bottom at y ~0.036),
    // fingers forward and wrapping up its far side.
    const dirW = norm(qrot(sw, [-0.35, 0.2, 0.91]));
    const palmW = norm(qrot(sw, [0, 1, 0]));
    // If this pose puts the handguard out of reach, slide the hand back along it (it is ~30 cm long).
    const z = this.reachableZ(fit.rot, world, pos, fit.supportZ, fit.supportZ - 0.12, 0.96);
    const C = at([0, 0.033, z]);
    const wrist: Vec3 = [0, 1, 2].map((d) => C[d] - dirW[d] * 0.05 * k - palmW[d] * 0.02 * k) as Vec3;
    const { cd, origin } = this.chestSpace(world, pos);
    const inv = qconj(cd);
    return { ...t, pos: qrot(inv, sub3(wrist, origin)).map((x) => x / k) as Vec3, dir: qrot(inv, dirW), palm: qrot(inv, palmW) };
  }

  /**
   * Largest distance down the barrel (<= zMax, >= zMin) at which the support hand's wrist
   * is within `margin` of the left arm's full reach.
   */
  private reachableZ(fitRot: Q, world: Q[], pos: Vec3[], zMax: number, zMin: number, margin: number): number {
    const B = this.rig.bones;
    const arm = this.idx.get('LeftArm'), fore = this.idx.get('LeftForeArm'), hand = this.idx.get('LeftHand');
    if (arm === undefined || fore === undefined || hand === undefined) return zMax;
    const reach = (dist(B[fore].head, B[arm].head) + dist(B[hand].head, B[fore].head)) * margin;
    const k = this.scale;
    const sw = qmul(world[this.socket], fitRot);
    const dirW = norm(qrot(sw, [-0.35, 0.2, 0.91])), palmW = norm(qrot(sw, [0, 1, 0]));
    for (let z = zMax; z > zMin; z -= 0.005) {
      const C = add3(pos[this.socket], qrot(sw, [0, 0.033, z]));
      const w: Vec3 = [0, 1, 2].map((d) => C[d] - dirW[d] * 0.05 * k - palmW[d] * 0.02 * k) as Vec3;
      if (dist(w, pos[arm]) <= reach) return z;
    }
    return zMin;
  }

  private mocapRests = new Map<string, Q>();
  private mocapGrounds = new Map<string, number>();
  /** Each bone's tip from its joint, in its animation-rest frame (for the floor of upside-down moves). */
  private restTips?: Vec3[];
  /** Grounding key: per clip, or shared by chained cuts. */
  private groundKey = (m: NonNullable<Sample['mocap']>) => m.anchor?.key ?? m.key;
  private mocapGround(m: NonNullable<Sample['mocap']>, clip: Clip): number {
    const key = this.groundKey(m);
    let g = this.mocapGrounds.get(key);
    if (g === undefined) {
      this.mocapGrounds.set(key, 0);
      let low = Infinity;
      const lows: number[] = [];
      if (m.anchor) {
        // Chained cuts: the reference pose (feet planted) touches the floor.
        const { pos } = this.solve({ bones: {}, root: {}, mocap: { ...m, rot: m.anchor.rot, hips: m.anchor.hips } }, clip, 0, {});
        for (const i of this.feet) low = Math.min(low, pos[i][1]);
      } else
        for (let n = 0; n <= 120; n++) {
          const t = (n / 120) * clip.duration;
          const { pos, world } = this.solve(clip.sample(t), clip, t, {});
          for (const i of this.feet) low = Math.min(low, pos[i][1]);
          // Moves danced upside down (a headspin) never put a foot down: then the head or hands find the floor, a
          // body bone resting on it (its joint or its tip: the crown of the head) counted as the lowest foot joint
          // stands at rest. Only the body's own bones count (not hair, skirts or other extras).
          this.restTips ??= this.rig.bones.map((b, i) => qrot(qconj(this.animRest[i]), [b.tail[0] - b.head[0], b.tail[1] - b.head[1], b.tail[2] - b.head[2]]));
          pos.forEach((p, i) => { if (this.names[i] && !this.feet.includes(i)) low = Math.min(low, p[1] + this.restFootY, p[1] + qrot(world[i], this.restTips![i])[1] + this.restFootY); });
          lows.push(low);low = Infinity;
        }
      if (lows.length) {
        // The floor is where the body comes down, not a toe that dips through it for a moment: when the lowest few
        // samples (3%) sit more than 1.5 cm below the rest, they're left out.
        const sorted = [...lows].sort((a, b) => a - b), typical = sorted[Math.floor(sorted.length * 0.03)];
        low = typical - sorted[0] > 0.015 * this.scale ? typical : sorted[0];
      }
      g = this.feet.length ? this.restFootY - low : 0;
      this.mocapGrounds.set(key, g);
    }
    return g;
  }
  /**
   * Rest alignment for a motion-captured bone: our animation-rest bone swung onto the source's rest
   * direction, so source rotations (relative to its rest) can be applied directly.
   */
  private mocapRest(m: NonNullable<Sample['mocap']>, g: string, i: number): Q {
    const key = `${m.key}|${g}`;
    let r = this.mocapRests.get(key);
    if (!r) {
      const t = this.animRest[i];
      const d = qrot(t, this.segAxis[i] ?? [0, 1, 0]);
      r = qmul(m.bias[g] ?? QI, qmul(qfromTo(d, m.dir[g] ?? d), t));
      const side = /^(Left|Right)(Foot|ToeBase)$/.exec(g)?.[1];
      if (side && !m.dir[g]) r = qmul(this.toeOut(side), r);
      const leg = /^(Left|Right)(UpLeg|Leg)$/.exec(g)?.[1];
      if (leg) r = qmul(this.stance(leg), r);
      this.mocapRests.set(key, r);
    }
    return r;
  }

  /**
   * Feet keep their own rest direction under motion capture, so the performer's turn-out comes on top of the body's.
   * Ara's bodies stand with their toes 1.5–3.5° out; a model standing with them further out (10–20° is common) would
   * walk splay-footed, so the turn beyond 4° comes off.
   */
  private toeOut(side: string): Q {
    const i = this.idx.get(`${side}Foot`);
    if (i === undefined) return QI;
    const d = qrot(this.animRest[i], this.segAxis[i] ?? [0, 1, 0]);
    if (Math.hypot(d[0], d[2]) < 0.3) return QI;
    const yaw = (Math.atan2(d[0], d[2]) * 180) / Math.PI;
    return qaxis([0, 1, 0], Math.max(-4, Math.min(4, yaw)) - yaw);
  }

  /**
   * Motion capture sets the legs' directions, which suit Ara's bodies: they stand with each leg 4–6.5° out from the
   * hip (ankle under hip joint, seen from the front). A body standing with its legs closer together or further apart
   * keeps its own stance: its legs turn in (or out) by the difference.
   */
  private stance(side: string): Q {
    const u = this.idx.get(`${side}UpLeg`), f = this.idx.get(`${side}Foot`);
    if (u === undefined || f === undefined) return QI;
    const B = this.rig.bones, s = side === 'Left' ? 1 : -1, hip = B[u].head, ankle = B[f].head;
    const own = (Math.atan2((ankle[0] - hip[0]) * s, hip[1] - ankle[1]) * 180) / Math.PI;
    return qaxis([0, 0, 1], s * (own - Math.max(4, Math.min(6.5, own))));
  }

  /** Chest frame (rotation from the animation rest) and the IK origin at the base of the neck. */
  private chestSpace(world: Q[], pos: Vec3[]): { cd: Q; origin: Vec3 } {
    const B = this.rig.bones;
    const chest = this.idx.get('Spine2') ?? this.idx.get('Spine1') ?? 0;
    const cd = qmul(world[chest], qconj(this.animRest[chest]));
    const neck = this.idx.get('Neck');
    const nOff = neck !== undefined ? qrot(qconj(this.restWorld[chest]), sub3(B[neck].head, B[chest].head)) : [0, 0, 0] as Vec3;
    const no = qrot(world[chest], nOff);
    return { cd, origin: [pos[chest][0] + no[0], pos[chest][1] + no[1], pos[chest][2] + no[2]] };
  }

  /** Root position `p` (its head unturned) moved so the root turns about the hips joint (see hipPivot). */
  private pivot(i: number, world: Q, p: Vec3): Vec3 {
    if (!this.hipPivot) return p;
    const b = this.rig.bones[i], o = qrot(world, this.hipPivot);
    return [p[0] + b.tail[0] - b.head[0] - o[0], p[1] + b.tail[1] - b.head[1] - o[1], p[2] + b.tail[2] - b.head[2] - o[2]];
  }

  private solve(s: Sample, clip: Clip, time: number, opts: { rootMotion?: boolean }): { frame: Frame; world: Q[]; pos: Vec3[] } {
    const B = this.rig.bones;
    const world: Q[] = new Array(B.length);
    const pos: Vec3[] = new Array(B.length);
    const rot: Q[] = new Array(B.length);
    const rootPos = new Map<number, Vec3>();
    const r = s.root;
    // Floor-space contacts travel with root motion, so they stay put relative to the moving body's world.
    this.floorShift = opts.rootMotion && clip.travel ? clip.travel.map((v) => v * time * this.scale) as Vec3 : [0, 0, 0];
    const k = this.scale;
    const rootRot = qmul(qmul(qaxis([0, 1, 0], r.yaw ?? 0), qaxis([1, 0, 0], r.pitch ?? 0)), qaxis([0, 0, 1], -(r.roll ?? 0)));
    const ikDone: Record<string, { T: Vec3 } | undefined> = {};
    // Motion capture: its floor offset is needed while solving (toes), so it's settled first.
    const mocapShift = s.mocap ? this.mocapGround(s.mocap, clip) : 0;
    B.forEach((b, i) => {
      const g = this.names[i];
      const ch: Ch | undefined = g ? s.bones[g] : undefined;
      // Local channel rotation in the bone's own (animation-rest) frame: X flex, Y twist, Z side.
      // Fingers flex about their palm-facing curl axis instead of local X.
      let chq = QI;
      if (ch) {
        const flex = this.flexAxis[i] ? qaxis(this.flexAxis[i]!, ch[0]) : qaxis([1, 0, 0], ch[0]);
        chq = qmul(qmul(qaxis([0, 0, 1], ch[2]), qaxis([0, 1, 0], ch[1])), flex);
        const F = this.chanFrame[i];
        if (F) chq = qmul(qmul(F, chq), qconj(F));
      }
      const base = qmul(this.animRest[i], chq);
      const mc = s.mocap && g ? s.mocap.rot[g] : undefined;
      if (mc) {
        // Motion capture: the source's world rotation applied to this bone's rest alignment.
        world[i] = qmul(mc, this.mocapRest(s.mocap!, g!, i));
        if (b.parent < 0) {
          const H = b.head[1];
          const h = s.mocap!.hips;
          const tr = opts.rootMotion && clip.travel ? clip.travel.map((v) => v * time * k) : [0, 0, 0];
          pos[i] = this.pivot(i, world[i], [b.head[0] + h[0] * H + tr[0], h[1] * H, b.head[2] + h[2] * H + tr[2]]);
          rootPos.set(i, pos[i]);
        } else {
          const o = qrot(world[b.parent], this.restOffset[i]);
          const p = pos[b.parent];
          pos[i] = [p[0] + o[0], p[1] + o[1], p[2] + o[2]];
        }
      } else if (b.parent < 0) {
        world[i] = qmul(rootRot, base);
        const drop = (r.drop ?? 0) * (LYING_HEIGHT - b.head[1]);
        const tr = opts.rootMotion && clip.travel ? clip.travel.map((v) => v * time * k) : [0, 0, 0];
        pos[i] = this.pivot(i, world[i], [b.head[0] + (r.x ?? 0) * k + tr[0], b.head[1] + (r.y ?? 0) * k + drop + tr[1], b.head[2] + (r.z ?? 0) * k + tr[2]]);
        rootPos.set(i, pos[i]);
      } else {
        world[i] = qmul(qmul(world[b.parent], qconj(this.animRest[b.parent])), base);
        const o = qrot(world[b.parent], this.restOffset[i]);
        const p = pos[b.parent];
        pos[i] = [p[0] + o[0], p[1] + o[1], p[2] + o[2]];
      }
      if (s.mocap && (g === 'LeftToeBase' || g === 'RightToeBase')) {
        // Toes bend at the ball of the foot instead of pushing their tips into the floor when the
        // heel lifts (the capture's toes are too noisy to use).
        const len = Math.hypot(b.tail[0] - b.head[0], b.tail[1] - b.head[1], b.tail[2] - b.head[2]);
        const floor = b.tail[1] - mocapShift;
        const d = qrot(world[i], [0, 1, 0]);
        if (pos[i][1] + d[1] * len < floor) {
          const dy = Math.max(-1, Math.min(1, (floor - pos[i][1]) / len));
          const h = Math.hypot(d[0], d[2]) || 1;
          const k = Math.sqrt(1 - dy * dy) / h;
          world[i] = qmul(qfromTo(d, [d[0] * k, dy, d[2] * k]), world[i]);
        }
      }
      if (s.ik && g) this.solveIK(s, g, i, world, pos, ikDone);
      // A hand holding a sword keeps its angle to the forearm: the clip's wrist moves would swing the blade about.
      if ((g === 'LeftHand' || g === 'RightHand') && b.parent >= 0 && this.rig.heldItems?.includes(g === 'LeftHand' ? 'Left' : 'Right')) world[i] = qmul(qmul(world[b.parent], qconj(this.animRest[b.parent])), this.animRest[i]);
      if (s.thumbs && g) this.wrapThumb(s, g, i, world, pos);
    });
    B.forEach((b, i) => (rot[i] = b.parent < 0 ? world[i] : qmul(qconj(world[b.parent]), world[i])));
    if (s.mocap) {
      // Motion capture keeps its own hips height; one offset per clip puts its lowest step on the floor.
      for (const [i, p] of rootPos) rootPos.set(i, [p[0], p[1] + mocapShift, p[2]]);
      for (const p of pos) p[1] += mocapShift;
    }
    if (r.ground || r.lift) {
      // Shift the root so the lowest foot rests on the floor.
      const low = this.feet.length ? Math.min(...this.feet.map((i) => pos[i][1])) : this.restFootY;
      const shift = (r.ground ? this.restFootY - low : 0) + (r.lift ?? 0) * k;
      for (const [i, p] of rootPos) rootPos.set(i, [p[0], p[1] + shift, p[2]]);
      for (const p of pos) p[1] += shift;
    }
    if (r.floor) {
      // Joints sit inside the body: keep hands and feet ~4 cm and the trunk, head and limbs ~7 cm
      // clear of the floor (scaled to the body), lifting the whole body only if something is lower.
      let need = 0;
      this.names.forEach((n, i) => {
        if (!n || !BODY_JOINT.test(n)) return;
        const clear = (/(Hand|Foot|ToeBase)$/.test(n) ? 0.04 : 0.07) * k;
        need = Math.max(need, clear - pos[i][1]);
      });
      if (need > 0) {
        for (const [i, p] of rootPos) rootPos.set(i, [p[0], p[1] + need, p[2]]);
        for (const p of pos) p[1] += need;
      }
    }
    // Not in water, nor in a vehicle's seat, where y = 0 isn't the ground.
    if (!s.mocap && clip.category !== 'Swimming' && (clip.category !== 'Vehicles' || (clip.liftWeight?.(time) ?? 1) < 0.01)) this.liftToes(world, pos, rot);
    return { frame: { rot, rootPos }, world, pos };
  }

  /** Points on each sole, for liftToes: [bone, offset from its head in its rest frame]. */
  private solePoints = new Map<'Left' | 'Right', [number, Vec3][]>();
  /**
   * Keyframed clips, once the body is placed: a foot that would go more than 1 cm into the floor (toes, or the edges
   * of the toes and ball) while its ankle is above it turns at the ankle until it is no deeper, by up to 75°. Feet
   * resting flat are left alone.
   * The rig's toe joint sits mid-foot, so bending the toes there would fold the foot; the ankle turns smoothly.
   */
  private liftToes(world: Q[], pos: Vec3[], rot: Q[]) {
    const B = this.rig.bones, k = this.scale;
    for (const side of ['Left', 'Right'] as const) {
      const a = this.idx.get(`${side}Foot`), t = this.idx.get(`${side}ToeBase`);
      if (a === undefined || t === undefined) continue;
      let pts = this.solePoints.get(side);
      if (!pts) {
        // The rest pose stands on y = 0: the toe tip, the edges of the toes and of the ball of the foot, on the sole.
        const end = B.findIndex((b) => b.parent === t), tip = end >= 0 ? B[end].tail : B[t].tail, ball = B[t].head;
        const at = (i: number, p: Vec3): [number, Vec3] => [i, qrot(qconj(this.restWorld[i]), sub3(p, B[i].head))];
        pts = [at(t, [tip[0], 0, tip[2]]), at(t, [tip[0] + 0.025 * k, 0.004 * k, tip[2] - 0.02 * k]), at(t, [tip[0] - 0.025 * k, 0.004 * k, tip[2] - 0.02 * k]),
          at(a, [ball[0] + 0.045 * k, 0, ball[2] + 0.06 * k]), at(a, [ball[0] - 0.045 * k, 0, ball[2] + 0.06 * k])];
        this.solePoints.set(side, pts);
      }
      const ankle = pos[a];
      if (ankle[1] <= 0) continue;
      let budget = 75;
      const sink = 0.01 * k;
      for (let pass = 0; pass < 3 && budget > 0.5; pass++) {
        let low: Vec3 | null = null;
        for (const [i, o] of pts) {
          const w = qrot(world[i], o), p: Vec3 = [pos[i][0] + w[0], pos[i][1] + w[1], pos[i][2] + w[2]];
          if (p[1] < (low?.[1] ?? -sink)) low = p;
        }
        if (!low) break;
        const v = sub3(low, ankle), L = Math.hypot(...v), dy = (-sink - ankle[1]) / L, h = Math.hypot(v[0], v[2]) || 1e-6, s = Math.sqrt(Math.max(0, 1 - dy * dy)) / h;
        let q = qfromTo([v[0] / L, v[1] / L, v[2] / L], [v[0] * s, dy, v[2] * s]);
        const angle = 2 * Math.acos(Math.min(1, Math.abs(q[3]))) * 180 / Math.PI;
        if (angle > budget) q = qslerp(QI, q, budget / angle);
        budget -= Math.min(angle, budget);
        // The foot and everything below it turn about the ankle.
        const moved = new Set([a]);
        for (let j: number = a; j < B.length; j++) {
          if (j !== a && !moved.has(B[j].parent)) continue;
          moved.add(j);
          world[j] = qmul(q, world[j]);
          if (j !== a) { const o = qrot(q, sub3(pos[j], ankle)); pos[j] = [ankle[0] + o[0], ankle[1] + o[1], ankle[2] + o[2]]; }
        }
      }
      rot[a] = qmul(qconj(world[B[a].parent]), world[a]);
    }
  }

  /** Fist thumb: aim the thumb across the front of the index/middle fingers. */
  private wrapThumb(s: Sample, g: string, i: number, world: Q[], pos: Vec3[]) {
    const m = /^(Left|Right)HandThumb1$/.exec(g);
    if (!m) return;
    const side = m[1] as 'Left' | 'Right';
    const amt = s.thumbs![side] ?? 0;
    const hi = this.idx.get(`${side}Hand`), ii = this.idx.get(`${side}HandIndex1`), mi = this.idx.get(`${side}HandMiddle1`);
    const t3 = this.idx.get(`${side}HandThumb3`);
    const pl = this.palmLocal.get(side);
    if (!amt || hi === undefined || ii === undefined || mi === undefined || t3 === undefined || !pl) return;
    const B = this.rig.bones;
    // Finger bases follow the hand rigidly (metacarpals don't animate).
    const at = (k: number): Vec3 => {
      const o = qrot(world[hi], qrot(qconj(this.restWorld[hi]), sub3(B[k].head, B[hi].head)));
      return [pos[hi][0] + o[0], pos[hi][1] + o[1], pos[hi][2] + o[2]];
    };
    const I = at(ii), M = at(mi);
    const n = qrot(world[hi], pl);
    const f = norm(sub3(M, pos[hi]));
    const k = this.scale;
    // Over the middle phalanges of the curled index/middle fingers, in front of the palm.
    const T: Vec3 = [0, 1, 2].map((d) => I[d] * 0.6 + M[d] * 0.4 + n[d] * 0.032 * k + f[d] * 0.012 * k) as Vec3;
    const chain = qrot(qconj(this.restWorld[i]), sub3(B[t3].tail, B[i].head));
    const q = qfromTo(qrot(world[i], chain), sub3(T, pos[i]));
    // Partial wrap: scale the rotation angle.
    const ang = 2 * Math.acos(Math.min(1, Math.abs(q[3]))) * amt;
    const sn = Math.sqrt(Math.max(1e-12, 1 - q[3] * q[3]));
    const sgn = q[3] < 0 ? -1 : 1;
    const axis: Vec3 = [(q[0] / sn) * sgn, (q[1] / sn) * sgn, (q[2] / sn) * sgn];
    world[i] = qmul(qaxis(axis, (ang * 180) / Math.PI), world[i]);
  }

  /** Two-bone arm IK + hand orientation, applied as the FK pass reaches Arm / ForeArm / Hand. */
  private solveIK(s: Sample, g: string, i: number, world: Q[], pos: Vec3[], done: Record<string, { T: Vec3 } | undefined>) {
    const m = /^(Left|Right)(Arm|ForeArm|Hand)$/.exec(g);
    if (!m) return;
    const side = m[1] as 'Left' | 'Right', part = m[2];
    const t = s.ik![side];
    if (!t) return;
    const B = this.rig.bones;
    // Origin: base of the neck (just above the shoulder line), carried by the chest bone.
    const chest = this.chestSpace(world, pos);
    // Or the hips joint (where the full rig's root, which starts behind it, turns about), carried by the pelvis.
    const hips = this.idx.get('Hips') ?? 0, joint = this.hipPivot ? add3(pos[hips], qrot(world[hips], this.hipPivot)) : pos[hips];
    const { cd, origin } = t.space === 'floor' ? { cd: QI, origin: this.floorShift } : t.space === 'hips' ? { cd: qmul(world[hips], qconj(this.animRest[hips])), origin: joint } : chest;
    const toWorld = (v: Vec3) => qrot(cd, v);
    const fore = this.idx.get(`${side}ForeArm`)!, hand = this.idx.get(`${side}Hand`)!;
    if (part === 'Arm') {
      const S = pos[i];
      const tp = toWorld(t.pos.map((x) => x * this.scale) as Vec3);
      const T: Vec3 = [origin[0] + tp[0], origin[1] + tp[1], origin[2] + tp[2]];
      const nudge = t.touch ? this.touch[side] : undefined;
      if (nudge) for (let k = 0; k < 3; k++) T[k] += nudge[k];
      if (t.tip && t.dir) {
        // Back from the index fingertip to the wrist. The relaxed index curls slightly and sits off the hand's axis,
        // so the tip lies along the hand, a little towards the palm and the thumb side (measured proportions of
        // this rig's own hand-plus-index length).
        const end = this.idx.get(`${side}HandIndex3`), reach = end !== undefined ? dist(B[hand].head, B[end].tail) : 0.18 * this.scale;
        const f = norm(toWorld(t.dir)), pw = t.palm ? toWorld(t.palm) : [0, 0, 0] as Vec3, k0 = pw[0] * f[0] + pw[1] * f[1] + pw[2] * f[2];
        const pu = Math.hypot(pw[0] - f[0] * k0, pw[1] - f[1] * k0, pw[2] - f[2] * k0) > 1e-6 ? norm([pw[0] - f[0] * k0, pw[1] - f[1] * k0, pw[2] - f[2] * k0]) : [0, 0, 0] as Vec3;
        const sd: Vec3 = [f[1] * pu[2] - f[2] * pu[1], f[2] * pu[0] - f[0] * pu[2], f[0] * pu[1] - f[1] * pu[0]], thumb = side === 'Right' ? 1 : -1;
        for (let k = 0; k < 3; k++) T[k] -= reach * (0.955 * f[k] + 0.226 * pu[k] + 0.19 * thumb * sd[k]);
      }
      const L1 = dist(B[fore].head, B[i].head), L2 = dist(B[hand].head, B[fore].head);
      let d = dist(T, S);
      const dir = norm(sub3(T, S));
      d = Math.min(Math.max(d, Math.abs(L1 - L2) + 1e-4), (L1 + L2) * 0.9999);
      const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
      const P = toWorld(t.pole);
      const pd = P[0] * dir[0] + P[1] * dir[1] + P[2] * dir[2];
      const perp = norm([P[0] - dir[0] * pd, P[1] - dir[1] * pd, P[2] - dir[2] * pd]);
      const E: Vec3 = [S[0] + dir[0] * a + perp[0] * h, S[1] + dir[1] * a + perp[1] * h, S[2] + dir[2] * a + perp[2] * h];
      const chain = qrot(qconj(this.restWorld[i]), sub3(B[fore].head, B[i].head)); // elbow in the arm's local frame
      const cur = qrot(world[i], chain);
      const upper = norm(sub3(E, S));
      world[i] = qmul(qfromTo(cur, upper), world[i]);
      // Twist the upper arm about its own axis so its "front" (+Z, the side the elbow flexes
      // toward) faces the wrist: the elbow then bends like a hinge instead of sideways.
      const fw = sub3(T, E);
      const fk = fw[0] * upper[0] + fw[1] * upper[1] + fw[2] * upper[2];
      const want: Vec3 = [fw[0] - upper[0] * fk, fw[1] - upper[1] * fk, fw[2] - upper[2] * fk];
      if (Math.hypot(...want) > 1e-4) {
        const z = qrot(world[i], [0, 0, 1]);
        const zk = z[0] * upper[0] + z[1] * upper[1] + z[2] * upper[2];
        world[i] = qmul(qfromTo(norm([z[0] - upper[0] * zk, z[1] - upper[1] * zk, z[2] - upper[2] * zk]), norm(want)), world[i]);
      }
      done[side] = { T: [S[0] + dir[0] * d, S[1] + dir[1] * d, S[2] + dir[2] * d] };
    } else if (part === 'ForeArm' && done[side]) {
      // pos[i] is now the elbow (its parent, the upper arm, was aimed at it).
      const chain = qrot(qconj(this.restWorld[i]), sub3(B[hand].head, B[i].head));
      const cur = qrot(world[i], chain);
      world[i] = qmul(qfromTo(cur, sub3(done[side]!.T, pos[i])), world[i]);
    } else if (part === 'Hand' && t.dir) {
      const dirW = norm(toWorld(t.dir));
      const y = qrot(world[i], [0, 1, 0]);
      let w = qmul(qfromTo(y, dirW), world[i]);
      const pl = this.palmLocal.get(side);
      if (pl && t.palm) {
        const want = toWorld(t.palm);
        const proj = (v: Vec3) => {
          const k = v[0] * dirW[0] + v[1] * dirW[1] + v[2] * dirW[2];
          return norm([v[0] - dirW[0] * k, v[1] - dirW[1] * k, v[2] - dirW[2] * k]);
        };
        w = qmul(qfromTo(proj(qrot(w, pl)), proj(want)), w);
      }
      world[i] = w;
    }
  }

  /** Frames sampled at `fps` over the clip (inclusive end), quaternion signs kept continuous. */
  bake(clip: Clip, fps = 30, opts: { rootMotion?: boolean;vehicleLift?:number;weaponPose?:WeaponPose;weaponYaw?:number;weaponPitch?:number;mirror?:boolean } = {}): { times: number[]; frames: Frame[] } {
    const n = Math.max(2, Math.round(clip.duration * fps) + 1);
    const times: number[] = [], frames: Frame[] = [];
    for (let f = 0; f < n; f++) {
      const t = Math.min(clip.duration, f / fps);
      const fr = this.frame(clip, t, opts);
      if (frames.length) {
        const prev = frames[frames.length - 1];
        fr.rot = fr.rot.map((q, i) => {
          const p = prev.rot[i];
          return p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3] < 0 ? [-q[0], -q[1], -q[2], -q[3]] : q;
        });
      }
      times.push(t);
      frames.push(fr);
    }
    return { times, frames };
  }
}
