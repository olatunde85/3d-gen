/**
 * The assisted rigger: a skeleton and skin weights for a bare humanlike model, from a few points marked on it.
 *
 * Ara's own body is the template. Its skeleton is placed inside the model from the marks (chin, groin, elbows, wrists,
 * knees) and the model's shape (cross-sections for the spine and ankles, the hands' flat side, the feet's length); its
 * body is then bent and stretched bone by bone onto that skeleton, and each vertex of the model takes the skin
 * weights of the body vertices nearest to it, as Ara's clothing and hair take theirs.
 *
 * The model is upright (+Y), facing +Z with its left side towards +X, in metres (as imported characters are read).
 */
import type { Vec3 } from '../math';
import type { Rig, RigBone, Mat3 } from '../rig/rig';
import { boneFrame } from '../rig/rig';

/** The least and most of a list, of any length (spreading a long list into Math.min overflows the stack). */
const least = (xs: number[]) => { let m = Infinity;for (const x of xs) if (x < m) m = x;return m; };
const most = (xs: number[]) => { let m = -Infinity;for (const x of xs) if (x > m) m = x;return m; };

/** Points marked on the model: the middle of the body or limb at each place. */
export interface Marks {
  chin: Vec3;
  groin: Vec3;
  leftElbow: Vec3; rightElbow: Vec3;
  leftWrist: Vec3; rightWrist: Vec3;
  leftKnee: Vec3; rightKnee: Vec3;
}

/** Ara's body, rigged, as the template: its positions, triangles, skin and skeleton (bind pose). */
export interface Template {
  positions: Float32Array;
  triangles: Uint32Array;
  joints: Uint16Array;
  weights: Float32Array;
  rig: Rig;
}

export interface Fitted {
  bones: RigBone[];
  restPose: 'A' | 'T';
  /** 4 bone indices and 4 weights per model vertex. */
  joints: Uint16Array;
  weights: Float32Array;
  /** The template body bent onto the skeleton (positions), for checking the fit. */
  body: Float32Array;
}

type V = Vec3;
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V): V => { const l = len(a) || 1;return [a[0] / l, a[1] / l, a[2] / l]; };
const mid = (a: V, b: V): V => mul(add(a, b), 0.5);
const lerp = (a: V, b: V, t: number): V => add(a, mul(sub(b, a), t));
const at = (p: Float32Array, i: number): V => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];

/** Rotation taking unit vector a onto unit vector b (the shortest turn). */
function turn(a: V, b: V): Mat3 {
  const v = cross(a, b), c = dot(a, b);
  if (c < -0.9999) { const ax = norm(Math.abs(a[0]) < 0.9 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0]));return axisMat(ax, Math.PI); }
  const k = 1 / (1 + c);
  return [v[0] * v[0] * k + c, v[0] * v[1] * k - v[2], v[0] * v[2] * k + v[1],
    v[1] * v[0] * k + v[2], v[1] * v[1] * k + c, v[1] * v[2] * k - v[0],
    v[2] * v[0] * k - v[1], v[2] * v[1] * k + v[0], v[2] * v[2] * k + c];
}
function axisMat(ax: V, ang: number): Mat3 {
  const [x, y, z] = ax, c = Math.cos(ang), s = Math.sin(ang), t = 1 - c;
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
}
/** Row-major matrices here (unlike rig.ts's column-major ones): m times v. */
const mulMV = (m: Mat3, v: V): V => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const mm = (a: Mat3, b: Mat3): Mat3 => { const o = new Array(9).fill(0) as Mat3;for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) o[r * 3 + c] += a[r * 3 + k] * b[k * 3 + c];return o; };

/** Vertices of `p` matching `keep`, as points. */
function pick(p: Float32Array, keep: (v: V) => boolean): V[] {
  const out: V[] = [];
  for (let i = 0; i < p.length / 3; i++) { const v = at(p, i);if (keep(v)) out.push(v); }
  return out;
}
const centroid = (pts: V[]): V | undefined => pts.length ? mul(pts.reduce(add, [0, 0, 0] as V), 1 / pts.length) : undefined;

/** The direction the points spread least in (a flat hand's palm side), by power iteration on the inverse spread. */
function flatSide(pts: V[]): V {
  const c = centroid(pts)!;
  const m = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (const p of pts) { const d = sub(p, c);for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) m[r * 3 + k] += d[r] * d[k]; }
  // Largest two directions by power iteration; the flat side is across both.
  const power = (deflate?: V): V => {
    let v: V = deflate ? norm(cross(deflate, [0.3, 0.5, 0.8])) : [0.6, 0.5, 0.4];
    for (let i = 0; i < 60; i++) {
      let w: V = [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
      if (deflate) w = sub(w, mul(deflate, dot(w, deflate)));
      v = norm(w);
    }
    return v;
  };
  const a = power(), b = power(a);
  return norm(cross(a, b));
}

/**
 * How far along `u` from `from` the armpit is: where the body below the arm stops being the arm's own thickness and
 * reaches down the side of the trunk. Undefined when it isn't found.
 */
function armpit(p: Float32Array, from: V, u: V, s: number): number | undefined {
  const down0: V = [0, -1, 0], down = norm(sub(down0, mul(u, dot(down0, u)))), step = 0.005 * s;
  let arm = 0;
  for (let t = 0; t < 0.45 * s; t += step) {
    const c = add(from, mul(u, t));
    let below = 0;
    for (let i = 0; i < p.length / 3; i++) {
      const d = sub(at(p, i), c), a = dot(d, u);
      if (Math.abs(a) > 0.006 * s) continue;
      const q = sub(d, mul(u, a));
      if (len(q) < 0.4 * s) below = Math.max(below, dot(q, down));
    }
    if (t < 0.03 * s) arm = Math.max(arm, below);
    else if (below > Math.max(3 * arm, 0.12 * s)) return t;
  }
  return undefined;
}

/**
 * Places the template's skeleton inside the model: the joints by name, in the model's space.
 */
export function placeSkeleton(model: Float32Array, marks: Marks, t: Template, restPose: 'A' | 'T' = restPoseOf(marks)): Map<string, V> {
  const bones = t.rig.bones, ja = new Map(bones.map((b) => [b.name, b.head] as [string, V]));
  const J = (n: string) => ja.get(n)!;
  const out = new Map<string, V>();

  // The model's floor and height, and the template's.
  let lo = Infinity, hi = -Infinity;
  for (let i = 1; i < model.length; i += 3) { lo = Math.min(lo, model[i]);hi = Math.max(hi, model[i]); }
  let tlo = Infinity, thi = -Infinity;
  for (let i = 1; i < t.positions.length; i += 3) { tlo = Math.min(tlo, t.positions[i]);thi = Math.max(thi, t.positions[i]); }
  const H = hi - lo, s = H / (thi - tlo);

  // The template's marks, by the same definitions.
  const ta = {
    chin: J('Head'), groin: mid(J('LeftUpLeg'), J('RightUpLeg')),
    leftElbow: J('LeftForeArm'), rightElbow: J('RightForeArm'), leftWrist: J('LeftHand'), rightWrist: J('RightHand'),
    leftKnee: J('LeftLeg'), rightKnee: J('RightLeg'),
  };
  // Heights along the trunk map from the template's groin-to-chin span onto the model's.
  const ky = (marks.chin[1] - marks.groin[1]) / (ta.chin[1] - ta.groin[1]);
  const trunkY = (y: number) => marks.groin[1] + (y - ta.groin[1]) * ky;
  const centreAt = (y: number): V => lerp(marks.groin, marks.chin, (y - marks.groin[1]) / (marks.chin[1] - marks.groin[1]));

  /**
   * The middle of the trunk's cross-section at a height (arms left out), in the model and the template: halfway
   * between its front and back, so detail on one side (a belt, a collar) doesn't pull it.
   */
  const core = (p: Float32Array, y: number, cx: number, half: number, band: number): V | undefined => {
    const pts = pick(p, (v) => Math.abs(v[1] - y) < band && Math.abs(v[0] - cx) < half);
    if (pts.length < 4) return undefined;
    const zs = pts.map((v) => v[2]);
    return [cx, y, (least(zs) + most(zs)) / 2];
  };

  // Trunk: hips, spine, neck and head keep their depth relative to the trunk's middle at their height.
  for (const n of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) {
    const a = J(n), y = n === 'Head' ? marks.chin[1] : trunkY(a[1]), c = centreAt(y);
    const tc = core(t.positions, a[1], 0, 0.06, 0.015), mc = core(model, y, c[0], 0.06 * s, 0.015 * s);
    const z = tc && mc ? mc[2] + (a[2] - tc[2]) * s : c[2] + (a[2] - ta.groin[2]) * s;
    out.set(n, n === 'Head' ? marks.chin : [c[0], y, z]);
  }
  // The top of the head: the highest point above it.
  const head = out.get('Head')!, top = pick(model, (v) => Math.hypot(v[0] - head[0], v[2] - head[2]) < 0.08 * s).reduce((m, v) => Math.max(m, v[1]), head[1]);
  out.set('HeadTop_End', [head[0], top, head[2]]);

  for (const S of ['Left', 'Right'] as const) {
    const l = S === 'Left', side = l ? 1 : -1;
    const elbow = l ? marks.leftElbow : marks.rightElbow, wrist = l ? marks.leftWrist : marks.rightWrist, knee = l ? marks.leftKnee : marks.rightKnee;
    const tElbow = l ? ta.leftElbow : ta.rightElbow, tWrist = l ? ta.leftWrist : ta.rightWrist;

    // Legs: the hip joints keep their place beside the groin; knees are marked; ankles sit at the template's ankle
    // height under the middle of the lower shin (a slice at the ankle itself runs along the foot, or a boot, and lands
    // too far forward), and the toes reach the front of the foot.
    out.set(`${S}UpLeg`, add(marks.groin, mul(sub(J(`${S}UpLeg`), ta.groin), s)));
    out.set(`${S}Leg`, knee);
    const ay = lo + (J(`${S}Foot`)[1] - tlo) * s, shin = ay + (knee[1] - ay) * 0.25;
    const column = centroid(pick(model, (v) => Math.abs(v[1] - shin) < 0.012 * s && Math.hypot(v[0] - knee[0], v[2] - knee[2]) < 0.12 * s));
    const ankle: V = column ? [column[0], ay, column[2]] : [knee[0], ay, knee[2]];
    out.set(`${S}Foot`, ankle);
    const foot = pick(model, (v) => v[1] < ay && Math.hypot(v[0] - ankle[0], v[2] - ankle[2]) < 0.2 * s && v[2] > ankle[2]);
    const tip = foot.reduce<V | undefined>((m, v) => (!m || v[2] > m[2] ? v : m), undefined) ?? add(ankle, mul(sub(J(`${S}Toe_End`), J(`${S}Foot`)), s));
    const tAnkle = J(`${S}Foot`), tTip = J(`${S}Toe_End`), tBall = J(`${S}ToeBase`);
    const along = dot(sub(tBall, tAnkle), sub(tTip, tAnkle)) / dot(sub(tTip, tAnkle), sub(tTip, tAnkle));
    out.set(`${S}Toe_End`, [tip[0], lo + (tTip[1] - tlo) * s, tip[2]]);
    const ball = lerp(ankle, tip, along);
    out.set(`${S}ToeBase`, [ball[0], lo + (tBall[1] - tlo) * s, ball[2]]);

    // Arms: elbows and wrists are marked. The shoulder joint sits at the template's height on the trunk, an upper
    // arm's length from the elbow (the template's, scaled as the forearm is).
    const fore = len(sub(wrist, elbow)) / len(sub(tWrist, tElbow));
    const upper = len(sub(J(`${S}ForeArm`), J(`${S}Arm`))) * fore;
    const ay2 = trunkY(J(`${S}Arm`)[1]), c = centreAt(ay2);
    const az = out.get('Spine2')![2] + (J(`${S}Arm`)[2] - J('Spine2')[2]) * s;
    let arm: V;
    if (restPose === 'T') {
      // Arms held out straight: the shoulder is on the line through the wrist and elbow, 2.5 cm (on a person) in from
      // the armpit, as in rigs made by hand (else an upper arm's length from the elbow).
      const u = norm(sub(elbow, wrist)), pit = armpit(model, elbow, u, s);
      arm = add(elbow, mul(u, pit !== undefined ? pit + 0.025 * s : upper));
    } else {
      const dy = ay2 - elbow[1], dz = az - elbow[2], dx2 = upper * upper - dy * dy - dz * dz;
      arm = [dx2 > 0 ? elbow[0] - side * Math.sqrt(dx2) : c[0] + J(`${S}Arm`)[0] * s, ay2, az];
      // Arms down: the shoulder is found from the body's outline on this side. Coming down from the neck it widens
      // steeply (the slope of the shoulder) until it reaches the top of the arm, then runs on down the arm; the joint
      // is just under that bend, an upper arm's thickness in from the edge. Proportions scaled from the template's
      // put it in the neck or chest on bodies unlike it (a cartoon's big head and short arms).
      const fa = sub(wrist, elbow), fl = dot(fa, fa), ds: number[] = [];
      for (const v of pick(model, (v) => len(sub(v, lerp(elbow, wrist, 0.5))) < 0.5 * Math.sqrt(fl) + 0.05 * s)) {
        const t = dot(sub(v, elbow), fa) / fl;
        if (t > 0.2 && t < 0.8) ds.push(len(sub(v, add(elbow, mul(fa, t)))));
      }
      ds.sort((x, y) => x - y);
      const thick = ds.length > 8 ? ds[ds.length >> 1] * 1.3 : 0.045 * s, step = 0.01 * s, y0 = elbow[1], rows = Math.floor((marks.chin[1] - y0) / step);
      const outline = new Float64Array(Math.max(rows, 0)).fill(-Infinity);
      for (let i = 0; i < model.length; i += 3) {
        const r = Math.floor((model[i + 1] - y0) / step), x = side * (model[i] - c[0]);
        if (r >= 0 && r < rows && x > 0 && x < 0.4 * s && Math.abs(model[i + 2] - az) < 0.12 * s && x > outline[r]) outline[r] = x;
      }
      let neck = -1;
      for (let r = Math.floor(rows / 2); r < rows; r++) if (outline[r] > 0 && (neck < 0 || outline[r] < outline[neck])) neck = r;
      // Below the neck: the steepest part of the slope (the base of the neck can have a smaller one), then down to
      // where it flattens onto the arm. (Over 4 cm, so the outline's small wobbles don't count.)
      const slope = (r: number) => (outline[r - 2] - outline[r + 2]) / (4 * step);
      let steepest = -1, bend = -1;
      for (let r = Math.max(3, neck - Math.round(0.15 * s / step)); r < neck; r++) if (outline[r - 2] > 0 && outline[r + 2] > 0 && (steepest < 0 || slope(r) > slope(steepest))) steepest = r;
      if (steepest > 0 && slope(steepest) > 0.8) for (let r = steepest - 1; r > 2; r--) if (slope(r) < 0.7) { bend = r;break; }
      const found: V | undefined = bend > 0 && outline[bend] - thick > 0.04 * s ? [c[0] + side * (outline[bend] - thick), y0 + (bend + 0.5) * step - 0.3 * thick, az] : undefined;
      // Trusted only near where the template puts it: an outline that is no body's (a cape, big hair) is passed over.
      if (found && len(sub(found, arm)) < 0.2 * s) arm = found;
      // Its depth: the middle of the arm there, front to back.
      const slab = pick(model, (v) => Math.abs(v[1] - arm[1]) < 0.02 * s && Math.abs(v[0] - (arm[0] + side * 0.03 * s)) < 0.015 * s);
      if (slab.length > 4) { const zs = slab.map((v) => v[2]);arm[2] = (least(zs) + most(zs)) / 2; }
    }
    arm[0] = side * Math.max(side * (arm[0] - c[0]), 0.08 * s) + c[0];
    out.set(`${S}Arm`, arm);
    // The collarbone keeps its place relative to the shoulder.
    const clav = J(`${S}Shoulder`), tArm = J(`${S}Arm`);
    out.set(`${S}Shoulder`, [c[0] + (clav[0] / tArm[0]) * (arm[0] - c[0]), arm[1] + (clav[1] - tArm[1]) * s, arm[2] + (clav[2] - tArm[2]) * s]);
    out.set(`${S}ForeArm`, elbow);
    out.set(`${S}Hand`, wrist);

    // Hands: the template's hand, turned so its forearm and flat side line up with the model's, at the model's scale.
    const dirM = norm(sub(wrist, elbow)), dirT = norm(sub(tWrist, tElbow));
    const handOf = (p: Float32Array, w: V, d: V, r: number) => pick(p, (v) => len(sub(v, w)) < r && dot(sub(v, w), d) > 0.005);
    const handM = handOf(model, wrist, dirM, 0.11 * s), handT = handOf(t.positions, tWrist, dirT, 0.11);
    let R = turn(dirT, dirM);
    if (handM.length > 30 && handT.length > 30) {
      const nT = mulMV(R, flatSide(handT)), nM0 = flatSide(handM);
      // Only the turn about the forearm; the flat side's sign is unknown, so the nearer of the two.
      const nM = dot(nT, nM0) < 0 ? mul(nM0, -1) : nM0;
      const pT = norm(sub(nT, mul(dirM, dot(nT, dirM)))), pM = norm(sub(nM, mul(dirM, dot(nM, dirM))));
      const ang = Math.atan2(dot(cross(pT, pM), dirM), dot(pT, pM));
      R = mm(axisMat(dirM, ang), R);
    }
    const handLen = handM.length ? most(handM.map((v) => dot(sub(v, wrist), dirM))) / most(handT.map((v) => dot(sub(v, tWrist), dirT))) : s;
    for (const b of bones) if (b.name.startsWith(`${S}Hand`) && b.name !== `${S}Hand`) out.set(b.name, add(wrist, mulMV(R, mul(sub(b.head, tWrist), handLen))));
  }
  // Anything else (a socket, face bones) moves with its nearest placed parent.
  for (const b of bones) if (!out.has(b.name)) {
    let p = b.parent;
    while (p >= 0 && !out.has(bones[p].name)) p = bones[p].parent;
    out.set(b.name, p >= 0 ? add(out.get(bones[p].name)!, mul(sub(b.head, bones[p].head), s)) : mul(b.head, s));
  }
  return out;
}

/** Bones at the placed joints, pointing at their main child as Ara's own are. */
function bonesAt(t: Template, joints: Map<string, V>): RigBone[] {
  const bones = t.rig.bones;
  return bones.map((b, i) => {
    const head = joints.get(b.name)!;
    // The tail follows the template's: towards the same child, else on in the same direction.
    const child = bones.findIndex((c) => c.parent === i && len(sub(c.head, b.tail)) < 1e-4);
    let tail: V;
    if (child >= 0) tail = joints.get(bones[child].name)!;
    else { const p = b.parent >= 0 ? joints.get(bones[b.parent].name)! : sub(head, [0, 0.1, 0]);const d = sub(b.tail, b.head), pd = b.parent >= 0 ? sub(b.head, bones[b.parent].head) : d;tail = add(head, mul(norm(len(pd) > 1e-6 && b.parent >= 0 ? sub(head, p) : d), len(d))); }
    if (len(sub(tail, head)) < 1e-5) tail = add(head, [0, 0.03, 0]);
    return { name: b.name, parent: b.parent, head, tail, rot: boneFrame(sub(tail, head)) };
  });
}

/** Bends the template's body onto the placed bones: each bone's part turns with it and stretches with its length. */
/** Distance from p to the segment a-b. */
function toSegment(p: V, a: V, b: V): number {
  const ab = sub(b, a), l2 = dot(ab, ab), f = l2 ? Math.min(1, Math.max(0, dot(sub(p, a), ab) / l2)) : 0;
  return len(sub(p, add(a, mul(ab, f))));
}
const median = (xs: number[]) => { const a = xs.slice().sort((x, y) => x - y);return a[a.length >> 1]; };

/**
 * How thick the model is round each bone against the template (the template's scale where there is too little to
 * tell): the middle distance of the vertices nearest each bone, in both.
 */
function girths(model: Float32Array, t: Template, placed: RigBone[], s: number): number[] {
  const bones = t.rig.bones, B = bones.length;
  const inModel: number[][] = Array.from({ length: B }, () => []), inTemplate: number[][] = Array.from({ length: B }, () => []);
  for (let i = 0; i < model.length / 3; i++) {
    const p = at(model, i);
    let best = -1, bd = Infinity;
    for (let b = 0; b < B; b++) { const d = toSegment(p, placed[b].head, placed[b].tail);if (d < bd) { bd = d;best = b; } }
    inModel[best].push(bd);
  }
  for (let v = 0; v < t.positions.length / 3; v++) {
    let best = 0;
    for (let q = 1; q < 4; q++) if (t.weights[v * 4 + q] > t.weights[v * 4 + best]) best = q;
    const b = t.joints[v * 4 + best];
    inTemplate[b].push(toSegment(at(t.positions, v), bones[b].head, bones[b].tail));
  }
  return bones.map((_, b) => inModel[b].length < 20 || inTemplate[b].length < 20 ? s : Math.min(1.8 * s, Math.max(0.6 * s, median(inModel[b]) / (median(inTemplate[b]) || 1))));
}

function bendBody(t: Template, placed: RigBone[], girth: number[]): Float32Array {
  const bones = t.rig.bones;
  const xf = bones.map((b, i) => {
    const da = sub(b.tail, b.head), dt = sub(placed[i].tail, placed[i].head);
    const R = turn(norm(da), norm(dt)), k = len(dt) / (len(da) || 1), u = norm(da);
    return { ha: b.head, ht: placed[i].head, R, k, u, g: girth[i] };
  });
  const n = t.positions.length / 3, out = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) {
    const p = at(t.positions, v);
    let acc: V = [0, 0, 0], wsum = 0;
    for (let q = 0; q < 4; q++) {
      const w = t.weights[v * 4 + q];
      if (!w) continue;
      const x = xf[t.joints[v * 4 + q]], d = sub(p, x.ha), along = dot(d, x.u);
      // Stretched along the bone by its change in length, across it to the model's thickness there.
      const scaled = add(mul(sub(d, mul(x.u, along)), x.g), mul(x.u, along * x.k));
      acc = add(acc, mul(add(x.ht, mulMV(x.R, scaled)), w));
      wsum += w;
    }
    const q = wsum ? mul(acc, 1 / wsum) : p;
    out.set(q, v * 3);
  }
  return out;
}

/** Points in cubic cells (typed arrays), for the k nearest to a point. */
export class Cells {
  private start: Int32Array;
  private items: Int32Array;
  private lo: V;
  private dims: V;
  constructor(private pts: Float32Array, private size: number) {
    const n = pts.length / 3, lo: V = [Infinity, Infinity, Infinity], hi: V = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], pts[i * 3 + a]);hi[a] = Math.max(hi[a], pts[i * 3 + a]); }
    this.lo = lo;
    this.dims = [0, 1, 2].map((a) => Math.max(1, Math.ceil((hi[a] - lo[a]) / size) + 1)) as V;
    const count = new Int32Array(this.dims[0] * this.dims[1] * this.dims[2] + 1), cell = new Int32Array(n);
    for (let i = 0; i < n; i++) { cell[i] = this.cellOf(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]);count[cell[i] + 1]++; }
    for (let c = 1; c < count.length; c++) count[c] += count[c - 1];
    this.start = count.slice();
    this.items = new Int32Array(n);
    const fill = count.slice();
    for (let i = 0; i < n; i++) this.items[fill[cell[i]]++] = i;
  }
  private clampCell(x: number, a: number) { return Math.min(this.dims[a] - 1, Math.max(0, Math.floor((x - this.lo[a]) / this.size))); }
  private cellOf(x: number, y: number, z: number) { return (this.clampCell(x, 0) * this.dims[1] + this.clampCell(y, 1)) * this.dims[2] + this.clampCell(z, 2); }
  /** The k nearest points to p (indices and distances, nearest first), among those `keep` accepts. */
  nearest(p: V, k: number, keep?: (i: number) => boolean): { v: number; d: number }[] {
    const best: { v: number; d: number }[] = [], c = [0, 1, 2].map((a) => this.clampCell(p[a], a));
    const maxR = Math.max(...this.dims);
    for (let r = 0; r <= maxR; r++) {
      for (let x = c[0] - r; x <= c[0] + r; x++) {
        if (x < 0 || x >= this.dims[0]) continue;
        for (let y = c[1] - r; y <= c[1] + r; y++) {
          if (y < 0 || y >= this.dims[1]) continue;
          for (let z = c[2] - r; z <= c[2] + r; z++) {
            if (z < 0 || z >= this.dims[2] || Math.max(Math.abs(x - c[0]), Math.abs(y - c[1]), Math.abs(z - c[2])) !== r) continue;
            const cell = (x * this.dims[1] + y) * this.dims[2] + z;
            for (let q = this.start[cell]; q < this.start[cell + 1]; q++) {
              const v = this.items[q];
              if (keep && !keep(v)) continue;
              const d = Math.hypot(this.pts[v * 3] - p[0], this.pts[v * 3 + 1] - p[1], this.pts[v * 3 + 2] - p[2]);
              if (best.length < k) { best.push({ v, d });best.sort((a, b) => a.d - b.d); }
              else if (d < best[k - 1].d) { best[k - 1] = { v, d };best.sort((a, b) => a.d - b.d); }
            }
          }
        }
      }
      // Done once every point not yet searched is further than the kth found.
      if (best.length >= k && best[k - 1].d <= r * this.size) break;
    }
    return best;
  }
}

/**
 * Skin weights for the model's vertices from the bent body. Vertices at the same place (a seam) count as one. Each
 * takes the weights of the body vertices nearest to it; a separate piece that sits off the body (a hair bun, glasses)
 * takes those at the one place it is nearest the body, so it moves as one; then the weights are smoothed along the
 * model's surface, so a vertex nearer another limb than its own (an arm's inside against the chest) follows its
 * neighbours.
 */
function skinModel(model: Float32Array, triangles: Uint32Array, body: Float32Array, t: Template, bones: RigBone[], s: number): { joints: Uint16Array; weights: Float32Array } {
  const n = model.length / 3, B = t.rig.bones.length;
  // Seams: one id per place.
  const ids = new Map<string, number>(), weld = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const key = `${Math.round(model[i * 3] * 1e4)},${Math.round(model[i * 3 + 1] * 1e4)},${Math.round(model[i * 3 + 2] * 1e4)}`;
    let id = ids.get(key);
    if (id === undefined) ids.set(key, (id = ids.size));
    weld[i] = id;
  }
  const m = ids.size, first = new Int32Array(m).fill(-1);
  for (let i = 0; i < n; i++) if (first[weld[i]] < 0) first[weld[i]] = i;
  // Neighbours along the surface, and the separate pieces.
  const nbr: Set<number>[] = Array.from({ length: m }, () => new Set());
  const root = Int32Array.from({ length: m }, (_, i) => i);
  const find = (a: number): number => { while (root[a] !== a) a = root[a] = root[root[a]];return a; };
  for (let f = 0; f + 2 < triangles.length; f += 3) {
    const a = weld[triangles[f]], b = weld[triangles[f + 1]], c = weld[triangles[f + 2]];
    nbr[a].add(b);nbr[a].add(c);nbr[b].add(a);nbr[b].add(c);nbr[c].add(a);nbr[c].add(b);
    root[find(b)] = find(a);root[find(c)] = find(a);
  }
  // Nearest body vertices for each place.
  const grid = new Cells(body, 0.03), W = new Float32Array(m * B), dist = new Float32Array(m), nearestBody = new Int32Array(m);
  for (let w = 0; w < m; w++) {
    const near = grid.nearest(at(model, first[w]), 6);
    dist[w] = near[0].d;nearestBody[w] = near[0].v;
    let sum = 0;
    for (const { v, d } of near) {
      const f = 1 / (d + 0.01);
      for (let q = 0; q < 4; q++) { const x = t.weights[v * 4 + q] * f;W[w * B + t.joints[v * 4 + q]] += x;sum += x; }
    }
    for (let b = 0; b < B; b++) W[w * B + b] /= sum || 1;
  }
  // Pieces that sit off the body (shoulder pads, hair buns, glasses) follow the model's surface under them, as
  // clothing follows a body; the rest take the body's weights directly.
  const pieces = new Map<number, number[]>();
  for (let w = 0; w < m; w++) { const r = find(w);let l = pieces.get(r);if (!l) pieces.set(r, (l = []));l.push(w); }
  const off = new Uint8Array(m);
  for (const piece of pieces.values()) if (median(piece.map((w) => dist[w])) > 0.03 * s) for (const w of piece) off[w] = 1;
  // Smoothing reaches about 3 cm on a person whatever the mesh's density: spreading by one edge per pass, that takes
  // about (reach / edge)^2 passes.
  let edges = 0, edgeLen = 0;
  for (let w = 0; w < m; w++) for (const o of nbr[w]) if (o > w) { edgeLen += len(sub(at(model, first[w]), at(model, first[o])));edges++; }
  const passes = Math.min(40, Math.max(3, Math.round((0.03 * s / (edgeLen / (edges || 1) || 0.01)) ** 2)));
  const smooth = (which: number, times: number) => {
    for (let it = 0; it < times; it++) {
      const next = W.slice();
      for (let w = 0; w < m; w++) {
        if (off[w] !== which || !nbr[w].size) continue;
        for (let b = 0; b < B; b++) {
          let acc = 0;
          for (const o of nbr[w]) acc += W[o * B + b];
          next[w * B + b] = 0.5 * W[w * B + b] + (0.5 * acc) / nbr[w].size;
        }
      }
      W.set(next);
    }
  };
  // On the body's pieces, places well away from the body (hair hanging beside the head, a long skirt's hem) take the
  // weights of the nearest place near the body along the model's surface, not of whatever body part is nearest in
  // space (an arm held out beside the hair).
  const far = 0.03 * s, from = new Int32Array(m).fill(-1), along = new Float64Array(m).fill(Infinity);
  const heap: [number, number][] = [];
  const push = (d: number, w: number) => { heap.push([d, w]);let i = heap.length - 1;while (i) { const p = (i - 1) >> 1;if (heap[p][0] <= heap[i][0]) break;[heap[p], heap[i]] = [heap[i], heap[p]];i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop()!;if (heap.length) { heap[0] = last;let i = 0;for (;;) { const l = 2 * i + 1, r = l + 1;let k = i;if (l < heap.length && heap[l][0] < heap[k][0]) k = l;if (r < heap.length && heap[r][0] < heap[k][0]) k = r;if (k === i) break;[heap[k], heap[i]] = [heap[i], heap[k]];i = k; } }return top; };
  for (let w = 0; w < m; w++) if (!off[w] && dist[w] <= far) { from[w] = w;along[w] = 0;push(0, w); }
  while (heap.length) {
    const [d, w] = pop();
    if (d > along[w]) continue;
    for (const o of nbr[w]) {
      if (off[o]) continue;
      const nd = d + len(sub(at(model, first[w]), at(model, first[o])));
      if (nd < along[o]) { along[o] = nd;from[o] = from[w];push(nd, o); }
    }
  }
  for (let w = 0; w < m; w++) if (!off[w] && from[w] >= 0 && from[w] !== w) W.copyWithin(w * B, from[w] * B, from[w] * B + B);
  smooth(0, passes);
  const onIds = [...Array(m).keys()].filter((w) => !off[w]);
  if (onIds.length && onIds.length < m) {
    const onPts = new Float32Array(onIds.length * 3);
    onIds.forEach((w, k) => onPts.set(at(model, first[w]), k * 3));
    const surface = new Cells(onPts, 0.03);
    // Each piece only takes the bones nearest its middle (within half as far again as the nearest): a pad on the
    // shoulder follows the collarbone and the arm under it, a hair bun only the head.
    for (const piece of pieces.values()) {
      if (!off[piece[0]]) continue;
      const anchor = piece.reduce((a, b) => (dist[b] < dist[a] ? b : a)), near = onIds[surface.nearest(at(model, first[anchor]), 1)[0].v];
      const c = centroid(piece.map((w) => at(model, first[w])))!, ds = bones.map((b) => toSegment(c, b.head, b.tail)), dmin = least(ds);
      const allowed = new Set(ds.flatMap((d, b) => (d <= dmin * 1.5 + 0.01 * s ? [b] : [])));
      for (const w of piece) {
        const o = onIds[surface.nearest(at(model, first[w]), 1)[0].v];
        let sum = 0;
        for (let b = 0; b < B; b++) { const x = allowed.has(b) ? W[o * B + b] : 0;W[w * B + b] = x;sum += x; }
        if (sum < 0.2) W.copyWithin(w * B, near * B, near * B + B);
        else for (let b = 0; b < B; b++) W[w * B + b] /= sum;
      }
    }
    smooth(1, passes);
  }
  // The four strongest per vertex.
  const joints = new Uint16Array(n * 4), weights = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const w = weld[i], top: [number, number][] = [];
    for (let b = 0; b < B; b++) { const x = W[w * B + b];if (x > 1e-4) top.push([b, x]); }
    top.sort((a, b) => b[1] - a[1]);
    const four = top.slice(0, 4), sum = four.reduce((a, [, x]) => a + x, 0) || 1;
    four.forEach(([b, x], q) => { joints[i * 4 + q] = b;weights[i * 4 + q] = x / sum; });
  }
  return { joints, weights };
}

/**
 * Ara's bodies (a man's and a woman's) in both rest poses: of those in the model's rest pose, the one that lies
 * closest to the model once bent onto its skeleton is the template.
 */
export interface Templates { A: Template[]; T: Template[] }

/** The model's rest pose from its marks: wrists level with the shoulders for a T-pose, by the hips for an A-pose. */
export function restPoseOf(marks: Marks): 'A' | 'T' {
  const r = ((marks.leftWrist[1] + marks.rightWrist[1]) / 2 - marks.groin[1]) / (marks.chin[1] - marks.groin[1]);
  return r > 0.45 ? 'T' : 'A';
}

/** Rigs a bare model from its marks: `triangles` index `model`'s vertices. */
export function fitRig(model: Float32Array, triangles: Uint32Array, marks: Marks, templates: Templates): Fitted {
  const restPose = restPoseOf(marks);
  let lo = Infinity, hi = -Infinity;
  for (let i = 1; i < model.length; i += 3) { lo = Math.min(lo, model[i]);hi = Math.max(hi, model[i]); }
  const tried = templates[restPose].map((t) => {
    const joints = placeSkeleton(model, marks, t, restPose), bones = bonesAt(t, joints);
    let tlo = Infinity, thi = -Infinity;
    for (let i = 1; i < t.positions.length; i += 3) { tlo = Math.min(tlo, t.positions[i]);thi = Math.max(thi, t.positions[i]); }
    const s = (hi - lo) / (thi - tlo), body = bendBody(t, bones, girths(model, t, bones, s));
    // How far the model lies from the bent body, over a sample of its vertices.
    const cells = new Cells(body, 0.03), n = model.length / 3, step = Math.max(1, Math.floor(n / 3000));
    let gap = 0;
    for (let i = 0; i < n; i += step) gap += cells.nearest(at(model, i), 1)[0].d;
    return { t, bones, s, body, gap };
  });
  const best = tried.reduce((a, b) => (b.gap < a.gap ? b : a));
  return { bones: best.bones, restPose, ...skinModel(model, triangles, best.body, best.t, best.bones, best.s), body: best.body };
}
