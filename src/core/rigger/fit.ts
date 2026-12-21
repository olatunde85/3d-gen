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
import { bareCrotch, findChin, middleAt } from './landmarks';

/** The least and most of a list, of any length (spreading a long list into Math.min overflows the stack). */
const least = (xs: number[]) => { let m = Infinity;for (const x of xs) if (x < m) m = x;return m; };
const most = (xs: number[]) => { let m = -Infinity;for (const x of xs) if (x > m) m = x;return m; };

/**
 * Points marked on the model: the middle of the body or limb at each place. The chin is the bottom of the chin, the
 * groin the body's crotch (where the legs meet, under any loose clothing); the rest are joints.
 */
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
  /** Hands found holding something, which moves with the hand. */
  held: ('Left' | 'Right')[];
  /** Triangles (by their place in the triangle list) to leave out: those joining a held item to the body. */
  cut: Uint32Array;
}

type V = Vec3;
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V): V => { const l = len(a) || 1;return [a[0] / l, a[1] / l, a[2] / l]; };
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

/** The template's floor, its chin and crotch as marks would be put on it, found once per template. */
const landmarksOf = new WeakMap<Template, { floor: number; chin: V; groin: V }>();
function templateLandmarks(t: Template) {
  let lm = landmarksOf.get(t);
  if (!lm) {
    const p = t.positions, J = (n: string) => t.rig.bones.find((b) => b.name === n)!.head;
    let lo = Infinity, hi = -Infinity;
    for (let i = 1; i < p.length; i += 3) { lo = Math.min(lo, p[i]);hi = Math.max(hi, p[i]); }
    const H = hi - lo, chin = findChin(p, hi) ?? lo + (J('Head')[1] - lo) / 1.05, crotch = bareCrotch(p, hi);
    lm = { floor: lo, chin: middleAt(p, 0, chin, 0.012 * H), groin: middleAt(p, 0, crotch, 0.012 * H) };
    landmarksOf.set(t, lm);
  }
  return lm;
}
/** How much bigger the model's body is than the template's: by the chin's height, as hair and hats add to the top. */
export function bodyScale(marks: Marks, floor: number, t: Template): number {
  const lm = templateLandmarks(t);
  return (marks.chin[1] - floor) / (lm.chin[1] - lm.floor);
}

/**
 * Places the template's skeleton inside the model: the joints by name, in the model's space.
 */
export function placeSkeleton(model: Float32Array, marks: Marks, t: Template, restPose: 'A' | 'T' = restPoseOf(marks)): Map<string, V> {
  const bones = t.rig.bones, ja = new Map(bones.map((b) => [b.name, b.head] as [string, V]));
  const J = (n: string) => ja.get(n)!;
  const out = new Map<string, V>();

  // The model's floor and size against the template's.
  let lo = Infinity;
  for (let i = 1; i < model.length; i += 3) lo = Math.min(lo, model[i]);
  const lm = templateLandmarks(t), tlo = lm.floor, s = bodyScale(marks, lo, t);

  // The template's marks, by the same definitions.
  const ta = {
    chin: lm.chin, groin: lm.groin,
    leftElbow: J('LeftForeArm'), rightElbow: J('RightForeArm'), leftWrist: J('LeftHand'), rightWrist: J('RightHand'),
    leftKnee: J('LeftLeg'), rightKnee: J('RightLeg'),
  };
  // Heights along the trunk map from the template's groin-to-chin span onto the model's.
  const ky = (marks.chin[1] - marks.groin[1]) / (ta.chin[1] - ta.groin[1]);
  const trunkY = (y: number) => marks.groin[1] + (y - ta.groin[1]) * ky;
  const centreAt = (y: number): V => lerp(marks.groin, marks.chin, (y - marks.groin[1]) / (marks.chin[1] - marks.groin[1]));

  /**
   * The front and back of the trunk's cross-section at a height (arms left out), in the model and the template.
   */
  const core = (p: Float32Array, y: number, cx: number, half: number, band: number): { front: number; back: number } | undefined => {
    const pts = pick(p, (v) => Math.abs(v[1] - y) < band && Math.abs(v[0] - cx) < half);
    if (pts.length < 4) return undefined;
    const zs = pts.map((v) => v[2]);
    return { front: most(zs), back: least(zs) };
  };

  // Trunk: hips, spine, neck and head keep their depth relative to the trunk's front and back at their height:
  // halfway, so detail on one side (a belt, a collar) doesn't pull them. Where the front and back disagree by much
  // and the middle is out of line with the hips and neck (a bag on the back), the spine goes by the side in line.
  const depth: Record<string, { mid: number; front: number; back: number } | number> = {};
  // The neck and head go by the chin alone, as on Ara's bodies (the groin's guess is the rougher of the two).
  const byChin = (y: number) => marks.chin[1] + (y - ta.chin[1]) * s;
  const heightOf = (n: string, y: number) => (n === 'Neck' || n === 'Head' ? byChin(y) : trunkY(y));
  for (const n of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) {
    const a = J(n), y = heightOf(n, a[1]), c = centreAt(y);
    const tc = core(t.positions, a[1], 0, 0.06, 0.015), mc = core(model, y, c[0], 0.06 * s, 0.015 * s);
    depth[n] = tc && mc ? {
      mid: (mc.front + mc.back) / 2 + (a[2] - (tc.front + tc.back) / 2) * s, front: mc.front + (a[2] - tc.front) * s, back: mc.back + (a[2] - tc.back) * s,
    } : c[2] + (a[2] - ta.groin[2]) * s;
    out.set(n, [c[0], y, 0]);
  }
  const zOf = (n: string) => { const d = depth[n];return typeof d === 'number' ? d : d.mid; };
  for (const n of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) {
    const d = depth[n], j = out.get(n)!;
    let z = zOf(n);
    if (typeof d !== 'number' && n.startsWith('Spine') && Math.abs(d.front - d.back) > 0.04 * s) {
      // The line from the hips to the neck, curved as the template's spine is.
      const k = (J(n)[1] - J('Hips')[1]) / (J('Neck')[1] - J('Hips')[1]), bow = J(n)[2] - (J('Hips')[2] + (J('Neck')[2] - J('Hips')[2]) * k);
      const line = zOf('Hips') + (zOf('Neck') - zOf('Hips')) * k + bow * s;
      // Loose clothes widen both sides alike and leave the middle where it was; a bag only one.
      const side = Math.abs(d.front - line) < Math.abs(d.back - line) ? d.front : d.back;
      if (Math.abs(d.mid - line) > 0.03 * s && Math.abs(side - line) < 0.5 * Math.abs(d.mid - line)) z = side;
    }
    j[2] = z;
  }
  // The top of the head: the highest point above it.
  const head = out.get('Head')!, top = pick(model, (v) => Math.hypot(v[0] - head[0], v[2] - head[2]) < 0.08 * s).reduce((m, v) => Math.max(m, v[1]), head[1]);
  out.set('HeadTop_End', [head[0], top, head[2]]);

  const shoulders = {} as Record<'Left' | 'Right', { arm: V; centre: number; off: number }>;
  for (const S of ['Left', 'Right'] as const) {
    const l = S === 'Left', side = l ? 1 : -1;
    const elbow = l ? marks.leftElbow : marks.rightElbow, wrist = l ? marks.leftWrist : marks.rightWrist, knee = l ? marks.leftKnee : marks.rightKnee;
    const tElbow = l ? ta.leftElbow : ta.rightElbow, tWrist = l ? ta.leftWrist : ta.rightWrist;

    // Legs: the hip joints keep their place beside and above the crotch (higher as the legs are longer); knees are
    // marked; ankles sit at the template's ankle height under the middle of the lower shin (a slice at the ankle itself
    // runs along the foot, or a boot, and lands too far forward), and the toes reach the front of the foot.
    const hip = J(`${S}UpLeg`), kl = (marks.groin[1] - lo) / (ta.groin[1] - tlo);
    out.set(`${S}UpLeg`, [marks.groin[0] + (hip[0] - ta.groin[0]) * s, lo + (hip[1] - tlo) * kl, marks.groin[2] + (hip[2] - ta.groin[2]) * s]);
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
      // Arms held out straight: the shoulder is on the line through the wrist and elbow, across from where the
      // template has it at the model's size (on Ara's bodies a man's sits further out from his armpit than a woman's).
      // Where that is far from 2.5 cm (on a person) in from the armpit (a cartoon's build), the armpit decides.
      const u = norm(sub(elbow, wrist)), pit = armpit(model, elbow, u, s);
      const byPit = add(elbow, mul(u, pit !== undefined ? pit + 0.025 * s : upper));
      const along = Math.abs(u[0]) > 0.5 ? (c[0] + J(`${S}Arm`)[0] * s - elbow[0]) / u[0] : -1;
      const byTemplate = along > 0 ? add(elbow, mul(u, along)) : undefined;
      arm = byTemplate && len(sub(byTemplate, byPit)) < 0.1 * s ? byTemplate : byPit;
    } else {
      // Where the template has it, at the model's size: the outline's shoulder is trusted only near it.
      const tmpl: V = [c[0] + J(`${S}Arm`)[0] * s, ay2, az];
      arm = tmpl;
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
      if (found && len(sub(found, tmpl)) < 0.1 * s) arm = found;
      // Its depth: the middle of the arm there, front to back.
      const slab = pick(model, (v) => Math.abs(v[1] - arm[1]) < 0.02 * s && Math.abs(v[0] - (arm[0] + side * 0.03 * s)) < 0.015 * s);
      // (Unless that is far from the trunk's: a bag's straps over the shoulder.)
      if (slab.length > 4) { const zs = slab.map((v) => v[2]), z = (least(zs) + most(zs)) / 2;if (Math.abs(z - az) < 0.05 * s) arm[2] = z; }
    }
    arm[0] = side * Math.max(side * (arm[0] - c[0]), 0.08 * s) + c[0];
    shoulders[S] = { arm, centre: c[0], off: len(sub(arm, [c[0] + J(`${S}Arm`)[0] * s, ay2, az])) };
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
    // Its size: how far the hand reaches past the wrist, walking out along the forearm until the surface stops (a
    // fixed ball round the wrist cuts a big hand and a small one alike). Kept near the body's size: a bag held in the
    // hand carries the walk on.
    const reach = (p: Float32Array, w: V, d: V, k: number) => {
      const ts: number[] = [];
      for (let i = 0; i < p.length; i += 3) {
        const r: V = [p[i] - w[0], p[i + 1] - w[1], p[i + 2] - w[2]], a = dot(r, d);
        if (a > 0.005 * k && a < 0.3 * k && len(sub(r, mul(d, a))) < 0.05 * k) ts.push(a);
      }
      ts.sort((a, b) => a - b);
      let last = 0;
      for (const a of ts) { if (a - last > 0.015 * k) break; last = a; }
      return last;
    };
    const rM = reach(model, wrist, dirM, s), rT = reach(t.positions, tWrist, dirT, 1);
    const handLen = rM > 0 && rT > 0 ? Math.min(1.2 * s, Math.max(0.85 * s, rM / rT)) : s;
    for (const b of bones) if (b.name.startsWith(`${S}Hand`) && b.name !== `${S}Hand`) out.set(b.name, add(wrist, mulMV(R, mul(sub(b.head, tWrist), handLen))));
  }
  // The shoulders match, as bodies do: where they don't (a strap or a badge on one side taken for the shoulder), the
  // one nearer where the template has it is mirrored to the other.
  {
    const L = shoulders.Left, R = shoulders.Right;
    if (Math.abs((L.arm[0] - L.centre) + (R.arm[0] - R.centre)) > 0.03 * s || Math.abs(L.arm[1] - R.arm[1]) > 0.03 * s) {
      const [keep, other] = L.off <= R.off ? [L, R] : [R, L];
      other.arm = [other.centre - (keep.arm[0] - keep.centre), keep.arm[1], keep.arm[2]];
    }
    for (const S of ['Left', 'Right'] as const) {
      const arm = shoulders[S].arm, c = shoulders[S].centre;
      out.set(`${S}Arm`, arm);
      // The collarbone keeps its place relative to the shoulder.
      const clav = J(`${S}Shoulder`), tArm = J(`${S}Arm`);
      out.set(`${S}Shoulder`, [c + (clav[0] / tArm[0]) * (arm[0] - c), arm[1] + (clav[1] - tArm[1]) * s, arm[2] + (clav[2] - tArm[2]) * s]);
    }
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
  /**
   * A near point within `reach` that `keep` accepts: the nearest among the first `budget` looked at, its own cell's
   * first (where points crowd, as in hair, any of the nearby ones will do).
   */
  near(p: V, reach: number, keep: (i: number) => boolean, budget: number): { v: number; d: number } | undefined {
    const c = [0, 1, 2].map((a) => this.clampCell(p[a], a)), R = Math.ceil(reach / this.size);
    let best: { v: number; d: number } | undefined, seen = 0;
    for (let r = 0; r <= R; r++) {
      for (let x = Math.max(0, c[0] - r); x <= Math.min(this.dims[0] - 1, c[0] + r); x++) {
        for (let y = Math.max(0, c[1] - r); y <= Math.min(this.dims[1] - 1, c[1] + r); y++) {
          for (let z = Math.max(0, c[2] - r); z <= Math.min(this.dims[2] - 1, c[2] + r); z++) {
            if (Math.max(Math.abs(x - c[0]), Math.abs(y - c[1]), Math.abs(z - c[2])) !== r) continue;
            const cell = (x * this.dims[1] + y) * this.dims[2] + z;
            for (let q = this.start[cell]; q < this.start[cell + 1]; q++) {
              if (++seen > budget) return best;
              const v = this.items[q];
              if (!keep(v)) continue;
              const d = Math.hypot(this.pts[v * 3] - p[0], this.pts[v * 3 + 1] - p[1], this.pts[v * 3 + 2] - p[2]);
              if (d <= reach && (!best || d < best.d)) best = { v, d };
            }
          }
        }
      }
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
function skinModel(model: Float32Array, triangles: Uint32Array, body: Float32Array, t: Template, bones: RigBone[], s: number): { joints: Uint16Array; weights: Float32Array; held: ('Left' | 'Right')[]; cut: Uint32Array } {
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
  // Hands and forearms hang beside the hips and thighs: a place far nearer a forearm or hand bone than any other
  // (the upper arm aside) follows only that arm, even where the body bent onto the skeleton lies nearer a thigh.
  const tb = t.rig.bones, deforms = new Uint8Array(B), dominant = new Int32Array(body.length / 3);
  for (let v = 0; v < dominant.length; v++) {
    let best = 0;
    for (let q = 1; q < 4; q++) if (t.weights[v * 4 + q] > t.weights[v * 4 + best]) best = q;
    dominant[v] = t.joints[v * 4 + best];deforms[dominant[v]] = 1;
  }
  const armOf = tb.map((b) => /^(Left|Right)(ForeArm|Hand)/.exec(b.name)?.[1]), upperOf = tb.map((b) => /^(Left|Right)Arm$/.exec(b.name)?.[1]);
  const armAt = (p: V): Uint8Array | undefined => {
    const near = { Left: Infinity, Right: Infinity };
    let other = Infinity;
    for (let b = 0; b < B; b++) {
      if (!deforms[b]) continue;
      const d = toSegment(p, bones[b].head, bones[b].tail), side = armOf[b] as 'Left' | 'Right' | undefined;
      if (side) near[side] = Math.min(near[side], d);else if (!upperOf[b]) other = Math.min(other, d);
    }
    const side = near.Left < near.Right ? 'Left' : 'Right';
    if (!(near[side] < 0.5 * other)) return undefined;
    return Uint8Array.from(tb, (_, i) => (armOf[i] === side || upperOf[i] === side ? 1 : 0));
  };
  // Nearest body vertices for each place.
  const grid = new Cells(body, 0.03), W = new Float32Array(m * B), dist = new Float32Array(m), nearestBody = new Int32Array(m);
  for (let w = 0; w < m; w++) {
    const p = at(model, first[w]), arm = armAt(p), all = grid.nearest(p, 6);
    const own = arm ? grid.nearest(p, 6, (v) => arm[dominant[v]] === 1) : [];
    const near = own.length ? own : all;
    dist[w] = all[0].d;nearestBody[w] = all[0].v;
    let sum = 0;
    for (const { v, d } of near) {
      const f = 1 / (d + 0.01);
      for (let q = 0; q < 4; q++) { const j = t.joints[v * 4 + q], x = t.weights[v * 4 + q] * f * (!own.length || arm![j] ? 1 : 0);W[w * B + j] += x;sum += x; }
    }
    if (!sum) for (const { v } of near) for (let q = 0; q < 4; q++) { W[w * B + t.joints[v * 4 + q]] += t.weights[v * 4 + q];sum += t.weights[v * 4 + q]; }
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
  // Layers: clothing lies a few millimetres over the skin, smoothed along its own surface it can come to follow other
  // bones than the skin under it (a vest's neckline less of the neck), and then the skin shows through as it moves.
  // Places on different pieces within a centimetre or so, that already follow much the same bones (not one thigh
  // against the other), share their weights.
  {
    const pts = new Float32Array(m * 3);
    for (let w = 0; w < m; w++) pts.set(at(model, first[w]), w * 3);
    const reach = 0.012 * s, cells = new Cells(pts, reach), partner = new Int32Array(m).fill(-1);
    const alike = (a: number, b: number) => {
      let ab = 0, aa = 0, bb = 0;
      for (let k = 0; k < B; k++) { const x = W[a * B + k], y = W[b * B + k];ab += x * y;aa += x * x;bb += y * y; }
      return ab > 0.5 * Math.sqrt(aa * bb);
    };
    for (let w = 0; w < m; w++) {
      if (off[w]) continue;
      const r = find(w), o = cells.near(at(model, first[w]), reach, (o) => !off[o] && find(o) !== r, 400);
      if (o && alike(w, o.v)) partner[w] = o.v;
    }
    for (let it = 0; it < 4; it++) {
      const next = W.slice();
      for (let w = 0; w < m; w++) if (partner[w] >= 0) for (let b = 0; b < B; b++) next[w * B + b] = 0.5 * (W[w * B + b] + W[partner[w] * B + b]);
      W.set(next);
    }
  }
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
        if (sum < 0.2) {
          // The surface under it has none of its bones (a hand cut off by a sleeve, beside the thigh): the body's own
          // weights for those bones, where it has them.
          W.fill(0, w * B, w * B + B);sum = 0;
          for (const { v, d } of grid.nearest(at(model, first[w]), 6, (v) => allowed.has(dominant[v]))) {
            for (let q = 0; q < 4; q++) { const j = t.joints[v * 4 + q], x = allowed.has(j) ? t.weights[v * 4 + q] / (d + 0.01) : 0;W[w * B + j] += x;sum += x; }
          }
          if (!sum) { W.copyWithin(w * B, near * B, near * B + B);sum = 1; }
        }
        for (let b = 0; b < B; b++) W[w * B + b] /= sum;
      }
    }
    smooth(1, passes);
  }
  // Something held (a sword, a staff, a rifle) moves with the hand as one.
  const items = heldItems(m, (w) => at(model, first[w]), nbr, dist, bones, s, find, off);
  for (const item of items) for (const w of item.places) { W.fill(0, w * B, w * B + B);W[w * B + item.hand] = 1; }
  // A model made in one piece may have the item's surface joined to the body's where they touch (a blade to the robe
  // beside it): those joining faces would stretch into sheets as the hand moves away, so they are left out. Faces
  // joining it to its own hand and forearm stay.
  const cut: number[] = [];
  if (items.length) {
    const itemOf = new Int32Array(m).fill(-1);
    items.forEach((item, k) => { for (const w of item.places) itemOf[w] = k; });
    const strongest = (w: number) => { let best = 0;for (let b = 1; b < B; b++) if (W[w * B + b] > W[w * B + best]) best = b;return best; };
    const ownArm = items.map((item) => { const side = bones[item.hand].name.startsWith('Left') ? 'Left' : 'Right';return new Set(bones.flatMap((b, i) => (b.name.startsWith(`${side}Hand`) || b.name === `${side}ForeArm` ? [i] : []))); });
    for (let f = 0; f + 2 < triangles.length; f += 3) {
      const ws = [weld[triangles[f]], weld[triangles[f + 1]], weld[triangles[f + 2]]], k = ws.map((w) => itemOf[w]).find((x) => x >= 0);
      if (k === undefined) continue;
      if (ws.some((w) => itemOf[w] !== k && !ownArm[k].has(strongest(w)))) cut.push(f / 3);
    }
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
  return { joints, weights, held: items.map((i) => (bones[i.hand].name.startsWith('Left') ? 'Left' : 'Right')), cut: Uint32Array.from(cut) };
}

/**
 * Things held in the hands: a straight, thin run of the model's surface from inside the fist out to a point well clear of
 * the body (a sword, a staff, a rifle), whether a piece of its own or part of the same surface as the hand. Left to the
 * nearest body parts, a sword hanging beside the leg follows the thigh and bends as the legs move.
 * A run counts as thin where, along most of it, little else lies just outside it (a skirt under the hand is a sheet,
 * with surface all round the line). Each item is the surface within reach of its line, joined to its far end.
 */
function heldItems(m: number, point: (w: number) => V, nbr: Set<number>[], dist: Float32Array, bones: RigBone[], s: number, pieceOf: (w: number) => number, off: Uint8Array): { hand: number; places: number[] }[] {
  const out: { hand: number; places: number[] }[] = [], r = 0.035 * s, taken = new Uint8Array(m);
  const pts = Array.from({ length: m }, (_, w) => point(w));
  for (const S of ['Left', 'Right']) {
    const hand = bones.findIndex((b) => b.name === `${S}Hand`), knuckle = bones.find((b) => b.name === `${S}HandMiddle1`);
    if (hand < 0) continue;
    const wrist = bones[hand].head, grip = knuckle ? lerp(wrist, knuckle.head, 0.6) : lerp(wrist, bones[hand].tail, 0.5);
    // Its far end: well clear of the body, at least a forearm's length from the fist. Spread-out candidates, the
    // farthest first.
    const far = [...Array(m).keys()].filter((w) => !taken[w] && dist[w] > 0.08 * s && len(sub(pts[w], grip)) > 0.3 * s && len(sub(pts[w], grip)) < 1.4 * s);
    far.sort((a, b) => len(sub(pts[b], grip)) - len(sub(pts[a], grip)));
    const tips: number[] = [];
    for (const w of far) { if (tips.length >= 40) break;if (tips.every((t) => len(sub(pts[t], pts[w])) > 0.06 * s)) tips.push(w); }
    for (const tip of tips) {
      // The line: from the fist to the far end, then fitted (twice) to the surface along its outer half, which lies
      // clear of the hand and anything beside it; it must still pass through the fist.
      let a = grip, u = norm(sub(pts[tip], grip)), L = len(sub(pts[tip], grip));
      const tOf = new Float32Array(m), perp = new Float32Array(m);
      const measure = () => { for (let w = 0; w < m; w++) { const d = sub(pts[w], a), t = dot(d, u);tOf[w] = t;perp[w] = len(sub(d, mul(u, t))); } };
      measure();
      for (let it = 0; it < 2; it++) {
        const near = [...Array(m).keys()].filter((w) => perp[w] < 2 * r && tOf[w] > 0.4 * L && tOf[w] < L + 0.02 * s).map((w) => pts[w]);
        if (near.length < 6) break;
        const c = centroid(near)!, cov = [0, 0, 0, 0, 0, 0, 0, 0, 0];
        for (const q of near) { const d = sub(q, c);for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) cov[x * 3 + y] += d[x] * d[y]; }
        let dir = u;
        for (let k = 0; k < 20; k++) dir = norm([cov[0] * dir[0] + cov[1] * dir[1] + cov[2] * dir[2], cov[3] * dir[0] + cov[4] * dir[1] + cov[5] * dir[2], cov[6] * dir[0] + cov[7] * dir[1] + cov[8] * dir[2]]);
        if (dot(dir, u) < 0) dir = mul(dir, -1);
        a = add(c, mul(dir, dot(sub(grip, c), dir)));u = dir;L = dot(sub(pts[tip], a), u);
        measure();
      }
      if (len(sub(a, grip)) > 0.1 * s || L < 0.3 * s) continue;
      // Covered from just past the fist to the end: edges lying along the line fill it, however long they are.
      const from = 0.12 * s, K = 12, step = (L - from) / K, cover = new Uint8Array(K), inside = new Array(K).fill(0), ring = new Array(K).fill(0);
      const slice = (t: number) => Math.floor((t - from) / step);
      for (let w = 0; w < m; w++) {
        const k = slice(tOf[w]);
        if (k < 0 || k >= K) continue;
        if (perp[w] < r) inside[k]++;else if (perp[w] < 2.5 * r) ring[k]++;
        if (perp[w] >= 2 * r) continue;
        for (const o of nbr[w]) {
          if (perp[o] >= 2 * r) continue;
          const a = Math.max(0, slice(Math.min(tOf[w], tOf[o]))), b = Math.min(K - 1, slice(Math.max(tOf[w], tOf[o])));
          for (let j = a; j <= b; j++) cover[j] = 1;
        }
      }
      const isolated = inside.filter((n, k) => ring[k] <= Math.max(3, 0.3 * n)).length;
      if (cover.filter((c) => !c).length > 1 || isolated < K / 2) continue;
      // How thick it is, where nothing else is near (a blade near the hand may pass a robe it mustn't take along).
      const clearPerps: number[] = [];
      for (let w = 0; w < m; w++) { const k = slice(tOf[w]);if (k >= 0 && k < K && perp[w] < 2 * r && ring[k] <= Math.max(3, 0.3 * inside[k])) clearPerps.push(perp[w]); }
      const thick = clearPerps.length ? Math.min(1.3 * r, 1.2 * clearPerps.sort((x, y) => x - y)[Math.floor(clearPerps.length * 0.95)] + 0.005 * s) : 1.3 * r;
      // The item: the surface within that of the line, reached from its far end, from just behind the fist (a pommel) on.
      const keep = (w: number) => !taken[w] && perp[w] < thick && tOf[w] > -0.06 * s && tOf[w] < L + 0.02 * s;
      const places = [tip], seen = new Set([tip]);
      for (let i = 0; i < places.length; i++) for (const o of nbr[places[i]]) if (!seen.has(o) && keep(o)) { seen.add(o);places.push(o); }
      // Its other parts, made as pieces of their own: those clear of the body that lie wholly within a hand's length of
      // the line (a guard, a sight), and those that lie tight along it (a grip inside the fist; a glove doesn't).
      // A piece mostly taken already is all of it (a stock running back along the forearm).
      const pieces = new Map<number, number[]>(), already = new Map<number, number>();
      for (let w = 0; w < m; w++) {
        if (taken[w]) continue;
        const k = pieceOf(w);
        if (seen.has(w)) already.set(k, (already.get(k) ?? 0) + 1);else (pieces.get(k) ?? pieces.set(k, []).get(k)!).push(w);
      }
      for (const [k, piece] of pieces) {
        const clear = off[piece[0]], reach = clear ? 0.15 * s : r, back = clear ? 0.5 * s : 0.1 * s;
        if ((already.get(k) ?? 0) > piece.length || piece.every((w) => perp[w] < reach && tOf[w] > -back && tOf[w] < L + 0.02 * s)) places.push(...piece);
      }
      for (const w of places) taken[w] = 1;
      out.push({ hand, places });
      break;
    }
  }
  return out;
}

/**
 * Ara's bodies (a man's and a woman's) in both rest poses: of those in the model's rest pose, the one that lies
 * closest to the model once bent onto its skeleton is the template.
 */
export interface Templates { A: Template[]; T: Template[] }

/** The model's rest pose from its marks: wrists level with the shoulders for a T-pose, by the hips for an A-pose. */
export function restPoseOf(marks: Marks): 'A' | 'T' {
  const r = ((marks.leftWrist[1] + marks.rightWrist[1]) / 2 - marks.groin[1]) / (marks.chin[1] - marks.groin[1]);
  return r > 0.58 ? 'T' : 'A';
}

/** Rigs a bare model from its marks: `triangles` index `model`'s vertices. */
export function fitRig(model: Float32Array, triangles: Uint32Array, marks: Marks, templates: Templates): Fitted {
  const restPose = restPoseOf(marks);
  let lo = Infinity;
  for (let i = 1; i < model.length; i += 3) lo = Math.min(lo, model[i]);
  const tried = templates[restPose].map((t) => {
    const joints = placeSkeleton(model, marks, t, restPose), bones = bonesAt(t, joints);
    const s = bodyScale(marks, lo, t), body = bendBody(t, bones, girths(model, t, bones, s));
    // How far the model lies from the bent body, over a sample of its vertices.
    const cells = new Cells(body, 0.03), n = model.length / 3, step = Math.max(1, Math.floor(n / 3000));
    let gap = 0;
    for (let i = 0; i < n; i += step) gap += cells.nearest(at(model, i), 1)[0].d;
    return { t, bones, s, body, gap };
  });
  const best = tried.reduce((a, b) => (b.gap < a.gap ? b : a));
  return { bones: best.bones, restPose, ...skinModel(model, triangles, best.body, best.t, best.bones, best.s), body: best.body };
}

