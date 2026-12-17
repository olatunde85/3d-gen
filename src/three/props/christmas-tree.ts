/**
 * A decorated indoor Christmas tree (a fir, about 2.1 m tall), built from a seed so the same tree comes back every
 * time. The foliage is a few hundred drooping branch sprays: crossed, double-faced strips textured with a painted
 * fir spray (needles and side shoots, transparent between them), darker towards the trunk, lit as one rounded crown
 * rather than as flat cards. Glossy baubles hang among the branch tips, warm bulbs wind round the tree with a soft
 * halo each, a satin ribbon swags down it, a gold star tops it, and a skirt and a few wrapped presents sit under it.
 * Metres, standing on the floor at the origin.
 */
import * as T from 'three';
import { rng } from '../../core/math';

export interface ChristmasTreeOptions {
  /** Total height in metres, star included (default 2.1). */
  height?: number;
  seed?: number;
  /** Dark set: the bulbs' halos and the glow inside the tree are stronger. */
  night?: boolean;
}

/** Shared textures (drawn once per page). */
let sprayTexture: T.CanvasTexture | undefined, haloTexture: T.CanvasTexture | undefined, paperTextures: T.CanvasTexture[] | undefined;

const canvas = (w: number, h: number) => { const c = document.createElement('canvas');c.width = w;c.height = h;return c; };
const asTexture = (c: HTMLCanvasElement, srgb = true) => {
  const t = new T.CanvasTexture(c);
  t.flipY = false;if (srgb) t.colorSpace = T.SRGBColorSpace;t.anisotropy = 8;t.generateMipmaps = true;
  return t;
};

/**
 * A fir spray seen from above, running along u (0 at the stem's base, 1 at its tip) and centred across v: a stem
 * with flat needles on both sides, and close-set side shoots angled forwards (with shoots of their own), needled the
 * same way and shorter towards the tip, so the spray is a full, feathery frond. Drawn twice: first a dark, offset
 * pass (the shade under the needles), then the needles in mixed greens with paler fresh growth at the tips.
 * Transparent between the needles.
 */
function firSpray(): T.CanvasTexture {
  if (sprayTexture) return sprayTexture;
  const W = 1024, H = 512, c = canvas(W, H), g = c.getContext('2d')!;
  g.clearRect(0, 0, W, H);
  g.lineCap = 'round';
  const greens = ['#1b3720', '#21412a', '#28492d', '#2f5533', '#37603a', '#2a4c39', '#1e3f30', '#335a40'];
  const draw = (shadow: boolean) => {
    const r = rng(7);
    const shoot = (x0: number, y0: number, a: number, len: number, needle: number, width: number) => {
      const dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx, off = shadow ? 3 : 0;
      g.strokeStyle = shadow ? '#0b170d' : '#4a3a26';g.lineWidth = width + (shadow ? 2 : 0);g.globalAlpha = 1;
      g.beginPath();g.moveTo(x0 + off, y0 + off);g.lineTo(x0 + dx * len + off, y0 + dy * len + off);g.stroke();
      const step = needle * 0.11;
      for (let s = 0; s < len; s += step * (0.75 + 0.5 * r())) {
        const t = s / len, n = needle * (1 - 0.4 * t * t) * (0.8 + 0.35 * r());
        for (const side of [-1, 1]) {
          // Needles leave the twig at 45-70 degrees, pointing forwards.
          const spread = (0.8 + 0.4 * r()) * side, ca = Math.cos(spread), sa = Math.sin(spread);
          const ex = dx * ca - dy * sa, ey = dy * ca + dx * sa;
          const px = x0 + dx * s + off, py = y0 + dy * s + off, bend = (r() - 0.3) * 0.12 * side;
          const shade = greens[Math.floor(r() * greens.length)], fresh = t > 0.82 && r() < 0.6;
          g.strokeStyle = shadow ? '#0a160c' : fresh ? (r() < 0.5 ? '#4d7a43' : '#5a874b') : shade;
          g.lineWidth = Math.max(1.6, needle * 0.1) + (shadow ? 1.5 : 0);
          g.globalAlpha = shadow ? 0.55 : 0.95;
          g.beginPath();g.moveTo(px, py);g.quadraticCurveTo(px + ex * n * 0.5 + nx * bend * n, py + ey * n * 0.5 + ny * bend * n, px + ex * n, py + ey * n);g.stroke();
          // A paler line along some needles (the light catching them).
          if (!shadow && r() < 0.3) { g.strokeStyle = '#5f8458';g.lineWidth = 0.9;g.globalAlpha = 0.55;g.beginPath();g.moveTo(px + ex * n * 0.25, py + ey * n * 0.25);g.lineTo(px + ex * n * 0.8, py + ey * n * 0.8);g.stroke(); }
        }
      }
    };
    const cy = H / 2, len = W * 0.97;
    // Side shoots first (under the main stem's needles), alternating sides, close-set, shorter towards the tip.
    for (let s = W * 0.03, side = 1; s < len * 0.9; s += W * (0.028 + 0.018 * r()), side = -side) {
      const t = s / len, slen = H * 0.47 * (1 - 0.7 * t) * (0.75 + 0.35 * r()), a = side * (0.55 + 0.25 * r());
      shoot(s, cy, a, slen, 34 * (1 - 0.3 * t), 3 * (1 - 0.5 * t));
      // Shoots of their own on the longer ones.
      if (slen > H * 0.16) for (let q = 0.25; q < 0.85; q += 0.2) {
        const bx = s + Math.cos(a) * slen * q, by = cy + Math.sin(a) * slen * q, out = r() < 0.5 ? 1 : -1;
        shoot(bx, by, a + out * (0.55 + 0.25 * r()), slen * (0.3 + 0.15 * r()) * (1 - q * 0.5), 24, 1.6);
      }
    }
    shoot(0, cy, 0, len, 38, 5);
  };
  draw(true);draw(false);
  g.globalAlpha = 1;
  sprayTexture = asTexture(c);
  return sprayTexture;
}

/** A soft round glow, for the bulbs' halos. */
function halo(): T.CanvasTexture {
  if (haloTexture) return haloTexture;
  const S = 128, c = canvas(S, S), g = c.getContext('2d')!;
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(255,236,190,1)');grad.addColorStop(0.18, 'rgba(255,214,150,0.55)');grad.addColorStop(0.5, 'rgba(255,190,110,0.12)');grad.addColorStop(1, 'rgba(255,170,90,0)');
  g.fillStyle = grad;g.fillRect(0, 0, S, S);
  haloTexture = asTexture(c);
  return haloTexture;
}

/** Wrapping papers: deep red with fine gold stripes, forest green with small gold dots, cream with red stars. */
function papers(): T.CanvasTexture[] {
  if (paperTextures) return paperTextures;
  const make = (draw: (g: CanvasRenderingContext2D, S: number) => void) => { const S = 256, c = canvas(S, S), g = c.getContext('2d')!;draw(g, S);const t = asTexture(c);t.wrapS = t.wrapT = T.RepeatWrapping;return t; };
  paperTextures = [
    make((g, S) => { g.fillStyle = '#7d1622';g.fillRect(0, 0, S, S);g.strokeStyle = '#c9a250';g.lineWidth = 3;for (let x = -S; x < 2 * S; x += 32) { g.beginPath();g.moveTo(x, 0);g.lineTo(x + S, S);g.stroke(); } }),
    make((g, S) => { g.fillStyle = '#1f4a34';g.fillRect(0, 0, S, S);g.fillStyle = '#d8b660';for (let y = 0; y < S; y += 32) for (let x = (y / 32) % 2 ? 16 : 0; x < S; x += 32) { g.beginPath();g.arc(x, y, 3.5, 0, 7);g.fill(); } }),
    make((g, S) => { g.fillStyle = '#efe6d4';g.fillRect(0, 0, S, S);g.fillStyle = '#a3222c';
      for (let y = 32; y < S; y += 64) for (let x = (y / 64) % 2 ? 0 : 32; x < S + 32; x += 64) { g.beginPath();for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? 5 : 12;g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }g.closePath();g.fill(); } }),
  ];
  return paperTextures;
}

/** The crown's radius (to the branch tips) at height y, for a tree whose foliage runs from `base` to `top`. */
const crownRadius = (y: number, base: number, top: number, width: number) => {
  const t = Math.max(0, Math.min(1, (y - base) / (top - base)));
  // A fir's outline: nearly straight, a little fuller low down and rounded at the very bottom.
  return width * Math.pow(1 - t, 1.08) * (1 - 0.25 * Math.pow(Math.max(0, 1 - t / 0.06), 2));
};

/**
 * Foliage: each spray is a strip from near the trunk out past the crown's edge, drooping and lifting again at the tip,
 * made of two strips crossed at 70 degrees along its length so it never shows edge-on. Each face is built both ways
 * round with the same normals, which point out from the crown (lit as a rounded mass, as a real tree reads).
 */
function foliage(r: () => number, base: number, top: number, width: number): T.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  const SEG = 4;
  const spray = (y0: number, angle: number, len: number, droop: number, wide: number, tint: number, upright = 0, from = 0.03, dark = 0.38) => {
    const dir = new T.Vector3(Math.cos(angle), 0, Math.sin(angle)), side = new T.Vector3(-dir.z, 0, dir.x);
    const start = new T.Vector3(dir.x * from, y0, dir.z * from);
    const flip = r() < 0.5 ? 1 : 0, roll = (r() - 0.5) * 0.5;
    // The spray's centre line: out and down, the tip lifting back up (a fir branch's sweep), or up for the top shoots.
    const point = (t: number) => {
      const out = len * t, sag = droop * len * (Math.sin(Math.PI * t * 0.85) * 0.75 + t * 0.35) - len * 0.18 * t * t * t;
      return start.clone().addScaledVector(dir, out * (1 - upright * 0.7)).add(new T.Vector3(0, -sag * (1 - upright) + upright * out, 0));
    };
    for (const plane of [0, 1]) {
      // Plane 0 lies nearly flat (rolled a little), plane 1 is tilted 70 degrees about the branch.
      const a = roll + (plane ? 1.2 : 0);
      const across = side.clone().multiplyScalar(Math.cos(a)).add(new T.Vector3(0, Math.sin(a), 0));
      const w = wide * (plane ? 0.72 : 1);
      for (const face of [0, 1]) {
        const o = pos.length / 3;
        for (let k = 0; k <= SEG; k++) {
          const t = k / SEG, c = point(t), halfW = (w / 2) * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.08)));
          for (const s of [-1, 1]) {
            const p = c.clone().addScaledVector(across, s * halfW);
            pos.push(p.x, p.y, p.z);
            // The crown's own surface normal (out from the axis, tilted up by the cone's slope), so the tree is lit as
            // one rounded mass, the same at the narrow top as at the wide bottom.
            const h = Math.hypot(p.x, p.z) > 1e-4 ? new T.Vector3(p.x, 0, p.z).normalize() : dir;
            const n = new T.Vector3(h.x * 0.94, 0.34, h.z * 0.94).normalize();
            nor.push(n.x, n.y, n.z);
            uv.push(t * 0.985 + 0.005, flip ? (s < 0 ? 1 : 0) : (s < 0 ? 0 : 1));
            // Darker towards the trunk and low down inside; tips lighter.
            const light = (dark + (1 - dark) * Math.pow(t, 0.8)) * tint;
            col.push(light * 0.96, light, light * 0.94);
          }
        }
        for (let k = 0; k < SEG; k++) {
          const a0 = o + k * 2, b0 = a0 + 1, a1 = a0 + 2, b1 = a0 + 3;
          if (face) idx.push(a0, a1, b0, b0, a1, b1);else idx.push(a0, b0, a1, b0, b1, a1);
        }
      }
    }
  };
  // Whorls of branches up the trunk, each turned from the last; between them, shorter sprays filling in; and over
  // them all, a shell of short sprays reaching out to the crown's edge, so the outside is dense like a nursery fir's.
  let y = base;
  for (let level = 0; y < top - 0.05; level++) {
    const R = crownRadius(y, base, top, width), count = Math.max(5, Math.round(7 + 12 * (R / width)));
    const turn = level * 2.399;
    for (let i = 0; i < count; i++) {
      const angle = turn + (i / count) * Math.PI * 2 + (r() - 0.5) * 0.45;
      const len = R * (0.98 + 0.16 * r()) + 0.04;
      spray(y + (r() - 0.5) * 0.03, angle, len, 0.13 + 0.08 * r(), Math.min(0.5, 0.24 + 0.4 * len), 0.88 + 0.2 * r());
    }
    // Fillers: shorter, steeper sprays between the whorls that hide the trunk and give the crown depth.
    const fill = Math.round(count * 1.1);
    for (let i = 0; i < fill; i++) {
      const yy = y + 0.03 + r() * 0.07, Rf = crownRadius(yy, base, top, width);
      const len = Rf * (0.6 + 0.3 * r()) + 0.03;
      spray(yy, r() * Math.PI * 2, len, 0.2 + 0.12 * r(), Math.min(0.42, 0.2 + 0.4 * len), 0.72 + 0.2 * r(), 0, 0.03, 0.3);
    }
    // The outer shell: shoots from part-way out to just past the edge, at all heights between whorls.
    const shell = Math.round(count * 1.5);
    for (let i = 0; i < shell; i++) {
      const yy = y + (r() - 0.2) * 0.1, Rs = crownRadius(yy, base, top, width), from = Rs * (0.45 + 0.15 * r());
      const len = Rs * (1.02 + 0.08 * r()) - from + 0.02;
      if (len < 0.05) continue;
      spray(yy, r() * Math.PI * 2, len, 0.16 + 0.12 * r(), Math.min(0.36, 0.16 + 0.5 * len), 0.95 + 0.2 * r(), 0, from, 0.6);
    }
    y += 0.115 - 0.03 * (y - base) / (top - base) + (r() - 0.5) * 0.02;
  }
  // The leader: a few upright shoots at the top for the star to sit on.
  for (let i = 0; i < 14; i++) spray(top - 0.22 + i * 0.012, (i / 14) * Math.PI * 2 + r() * 0.4, 0.14 + 0.08 * r(), 0, 0.12, 1.05, 0.55 + 0.4 * r(), 0.005, 0.7);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** A five-pointed star with faceted faces (each point a ridge from the middle, front and back), standing upright. */
function starGeometry(size: number): T.BufferGeometry {
  const rim: T.Vector3[] = [];
  for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? size * 0.42 : size;rim.push(new T.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, 0)); }
  const pos: number[] = [];
  for (const z of [size * 0.22, -size * 0.22]) {
    const apex = new T.Vector3(0, 0, z);
    for (let k = 0; k < 10; k++) {
      const a = rim[k], b = rim[(k + 1) % 10];
      const [p, q] = z > 0 ? [a, b] : [b, a];
      pos.push(apex.x, apex.y, apex.z, p.x, p.y, p.z, q.x, q.y, q.z);
    }
  }
  const g = new T.BufferGeometry();g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));g.computeVertexNormals();
  return g;
}

/** A wrapped present: the box, a ribbon both ways round it, and a bow on top. */
function present(w: number, h: number, d: number, paper: T.Material, ribbon: T.Material, r: () => number): T.Group {
  const g = new T.Group();
  const box = new T.Mesh(new T.BoxGeometry(w, h, d), paper);box.position.y = h / 2;g.add(box);
  // Scale the paper's pattern to the box (about 12 cm a repeat).
  const uvs = box.geometry.getAttribute('uv') as T.BufferAttribute;
  for (let i = 0; i < uvs.count; i++) uvs.setXY(i, uvs.getX(i) * Math.max(w, d) * 8, uvs.getY(i) * Math.max(h, d) * 8);
  const band = 0.022, lift = 0.002;
  const a = new T.Mesh(new T.BoxGeometry(w + lift * 2, h + lift * 2, band), ribbon);a.position.y = h / 2;g.add(a);
  const b = new T.Mesh(new T.BoxGeometry(band, h + lift * 2, d + lift * 2), ribbon);b.position.y = h / 2;g.add(b);
  // Bow: two loops and two tails.
  for (const s of [-1, 1]) {
    const loop = new T.Mesh(new T.TorusGeometry(0.03, 0.008, 6, 14), ribbon);
    loop.scale.set(1, 0.65, 1.6);loop.rotation.set(Math.PI / 2, 0, s * 0.5);loop.position.set(s * 0.028, h + 0.018, 0);loop.rotation.y = s * 0.3;g.add(loop);
    const tail = new T.Mesh(new T.BoxGeometry(0.018, 0.003, 0.06), ribbon);tail.position.set(s * 0.015, h + 0.004, 0.03);tail.rotation.y = s * 0.5;g.add(tail);
  }
  const knot = new T.Mesh(new T.SphereGeometry(0.013, 10, 8), ribbon);knot.position.y = h + 0.012;g.add(knot);
  g.rotation.y = (r() - 0.5) * 0.8;
  g.traverse((o) => { if ((o as T.Mesh).isMesh) { o.castShadow = true;o.receiveShadow = true; } });
  return g;
}

/** The tree, standing on the floor at the origin. Dispose with disposeChristmasTree. */
export function christmasTree(options: ChristmasTreeOptions = {}): T.Group {
  const H = options.height ?? 2.1, r = rng(options.seed ?? 25), night = !!options.night;
  const group = new T.Group();group.name = 'Christmas tree';
  const k = H / 2.1;
  const base = 0.3 * k, top = H - 0.16 * k, width = 0.66 * k;

  // Stand: a woven basket round the trunk's foot, under a skirt.
  const skirtMat = new T.MeshStandardMaterial({ name: 'Tree skirt', color: '#7a1420', roughness: 0.82 });
  const trimMat = new T.MeshStandardMaterial({ name: 'Tree skirt trim', color: '#b8924a', roughness: 0.4, metalness: 0.6 });
  // The skirt: a disc with soft folds round its edge.
  {
    const seg = 96, rings = 6, pos: number[] = [], idx: number[] = [];
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, rr = 0.09 + (0.58 * k - 0.09) * (j / rings);
      const fold = 0.012 * (j / rings) ** 2 * Math.sin(a * 11 + 1.3) + 0.006 * Math.sin(a * 23);
      pos.push(Math.cos(a) * rr, 0.012 + 0.045 * (1 - j / rings) ** 1.5 + fold, Math.sin(a) * rr);
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1;idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry();g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));g.setIndex(idx);g.computeVertexNormals();
    const skirt = new T.Mesh(g, skirtMat);skirt.receiveShadow = true;group.add(skirt);
    // A gold braid round the edge.
    const border = new T.Mesh(new T.TorusGeometry(0.58 * k, 0.009, 6, 128), trimMat);
    border.rotation.x = Math.PI / 2;border.position.y = 0.014;border.receiveShadow = border.castShadow = true;group.add(border);
  }
  // Trunk.
  const bark = new T.MeshStandardMaterial({ name: 'Bark', color: '#4a3524', roughness: 0.95 });
  const trunkTop = top - 0.12 * k, trunk = new T.Mesh(new T.CylinderGeometry(0.012 * k, 0.045 * k, trunkTop, 10), bark);trunk.position.y = trunkTop / 2;trunk.castShadow = true;group.add(trunk);

  // Foliage.
  const needles = new T.MeshStandardMaterial({
    name: 'Fir needles', map: firSpray(), alphaTest: 0.45, vertexColors: true, roughness: 0.78, metalness: 0, side: T.FrontSide,
    color: '#d4ded2',
  });
  const crown = new T.Mesh(foliage(r, base, top, width), needles);crown.castShadow = true;crown.receiveShadow = true;crown.name = 'Branches';
  group.add(crown);
  // A dark core inside the branches, so the far side of the room never shows through the middle of the tree.
  const core = new T.Mesh(new T.ConeGeometry(width * 0.5, top - base - 0.1, 16, 1, true), new T.MeshStandardMaterial({ name: 'Inner branches', color: '#08120a', roughness: 1 }));
  core.position.y = base + (top - base - 0.1) / 2;group.add(core);

  // The surface the decorations sit on: a little inside the branch tips.
  const surface = (y: number, a: number, inset: number) => { const R = crownRadius(y, base, top, width) * inset;return new T.Vector3(Math.cos(a) * R, y, Math.sin(a) * R); };

  // Ribbon: a wide satin ribbon in swags, three turns down the tree.
  {
    const ribbonMat = new T.MeshPhysicalMaterial({ name: 'Satin ribbon', color: '#c2a061', roughness: 0.42, metalness: 0.25, sheen: 0.6, sheenColor: new T.Color('#fff0c8'), side: T.DoubleSide });
    const pts: T.Vector3[] = [], turns = 3.2, n = 520, y0 = top - 0.28 * k, y1 = base + 0.12;
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = t * turns * Math.PI * 2 + 0.6;
      // Swags: between tie points (every ~quarter turn) the ribbon dips.
      const swag = Math.sin(((t * turns * 4) % 1) * Math.PI) * 0.06 * k;
      const yy = y0 + (y1 - y0) * t - swag;
      pts.push(surface(yy, a, 0.9 + 0.08 * Math.sin(((t * turns * 4) % 1) * Math.PI)));
    }
    const pos: number[] = [], nor: number[] = [], idx: number[] = [], wid = 0.042 * k;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)];
      const tan = q.clone().sub(o).normalize(), out = new T.Vector3(p.x, 0, p.z).normalize();
      const across = new T.Vector3().crossVectors(tan, out).normalize();
      // The ribbon lies against the tree, twisting a little.
      const tw = 0.35 * Math.sin(i * 0.05);
      const w = across.clone().multiplyScalar(Math.cos(tw)).addScaledVector(out, Math.sin(tw)).multiplyScalar(wid / 2);
      pos.push(p.x - w.x, p.y - w.y, p.z - w.z, p.x + w.x, p.y + w.y, p.z + w.z);
      const nrm = new T.Vector3().crossVectors(tan, w).normalize();
      if (nrm.dot(out) < 0) nrm.negate();
      nor.push(nrm.x, nrm.y, nrm.z, nrm.x, nrm.y, nrm.z);
      if (i < pts.length - 1) { const a = i * 2;idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new T.BufferGeometry();g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));g.setIndex(idx);
    const ribbon = new T.Mesh(g, ribbonMat);ribbon.castShadow = true;ribbon.name = 'Ribbon';group.add(ribbon);
  }

  // Baubles: glossy glass in deep red, gold and champagne, a few larger; each with a gold cap.
  {
    const glass = new T.MeshPhysicalMaterial({ name: 'Baubles', roughness: 0.12, metalness: 0.75, clearcoat: 1, clearcoatRoughness: 0.06 });
    const capMat = new T.MeshStandardMaterial({ name: 'Bauble caps', color: '#c9a24a', roughness: 0.3, metalness: 1 });
    const colours = ['#8e0f1c', '#a3121f', '#c49a3c', '#d8c08a', '#7a0c18', '#b8892e'].map((c) => new T.Color(c));
    const sphere = new T.SphereGeometry(1, 16, 10), cap = new T.CylinderGeometry(0.22, 0.26, 0.28, 10);
    const places: { p: T.Vector3; s: number }[] = [];
    const count = Math.round(58 * k);
    for (let i = 0; i < count; i++) {
      // Spread evenly over the crown (golden angle), jittered, a few more low down where the tree is wider.
      const t = (i + 0.5) / count, yy = base + 0.1 + (top - base - 0.35) * (1 - Math.sqrt(1 - t * 0.97)) * 1.0;
      const a = i * 2.39996 + (r() - 0.5) * 0.4, s = (0.032 + 0.018 * r() + (r() < 0.12 ? 0.018 : 0)) * k;
      const p = surface(yy + (r() - 0.5) * 0.04, a, 0.95 + 0.07 * r());
      p.y -= s * 0.6;
      places.push({ p, s });
    }
    const balls = new T.InstancedMesh(sphere, glass, places.length), caps = new T.InstancedMesh(cap, capMat, places.length);
    const m = new T.Matrix4(), q = new T.Quaternion();
    places.forEach(({ p, s }, i) => {
      balls.setMatrixAt(i, m.compose(p, q, new T.Vector3(s, s, s)));
      balls.setColorAt(i, colours[Math.floor(r() * colours.length)]);
      caps.setMatrixAt(i, m.compose(p.clone().add(new T.Vector3(0, s * 1.02, 0)), q, new T.Vector3(s, s, s)));
    });
    balls.castShadow = true;caps.castShadow = false;balls.name = 'Baubles';
    group.add(balls, caps);
  }

  // String lights: warm bulbs winding round the tree, each with a soft halo.
  {
    const bulbs: T.Vector3[] = [], turns = 7.5, n = Math.round(190 * k);
    for (let i = 0; i < n; i++) {
      // Evenly over the crown's surface: fewer near the top, where it's narrow.
      const t = i / n, a = t * turns * Math.PI * 2 + (r() - 0.5) * 0.25, yy = top - 0.1 - (top - base - 0.05) * Math.sqrt(t) + (r() - 0.5) * 0.04;
      bulbs.push(surface(yy, a, 0.78 + 0.2 * r()));
    }
    const bulbMat = new T.MeshStandardMaterial({ name: 'Bulbs', color: '#ffe2a8', emissive: '#ffc977', emissiveIntensity: night ? 4 : 1.6, roughness: 0.4 });
    const lights = new T.InstancedMesh(new T.SphereGeometry(0.0065 * k, 6, 4), bulbMat, bulbs.length), m = new T.Matrix4();
    bulbs.forEach((p, i) => lights.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)));
    lights.name = 'Bulbs';group.add(lights);
    const haloGeo = new T.BufferGeometry().setFromPoints(bulbs);
    const halos = new T.Points(haloGeo, new T.PointsMaterial({ name: 'Bulb glow', map: halo(), size: (night ? 0.05 : 0.026) * k, transparent: true, opacity: night ? 0.8 : 0.4, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true }));
    halos.name = 'Bulb glow';halos.renderOrder = 2;group.add(halos);
  }

  // The star.
  {
    const gold = new T.MeshPhysicalMaterial({ name: 'Star', color: '#f0c860', roughness: 0.18, metalness: 1, emissive: '#a87a20', emissiveIntensity: night ? 1.1 : 0.45, clearcoat: 0.8, clearcoatRoughness: 0.08 });
    const star = new T.Mesh(starGeometry(0.11 * k), gold);
    star.position.set(0, top + 0.06 * k, 0);star.castShadow = true;star.name = 'Star';group.add(star);
    const stem = new T.Mesh(new T.CylinderGeometry(0.006, 0.009, 0.1 * k, 8), gold);stem.position.set(0, top - 0.02 * k, 0);group.add(stem);
  }

  // Presents under the tree.
  {
    const [red, green, cream] = papers();
    const paper = [red, green, cream].map((map, i) => new T.MeshStandardMaterial({ name: `Wrapping paper ${i + 1}`, map, roughness: 0.55 }));
    const ribbons = [new T.MeshStandardMaterial({ name: 'Gift ribbon gold', color: '#c9a24a', roughness: 0.3, metalness: 0.7 }), new T.MeshStandardMaterial({ name: 'Gift ribbon red', color: '#a01624', roughness: 0.4 })];
    const gifts: [number, number, number, number, number, number, number][] = [
      // x, z, w, h, d, paper, ribbon
      [0.42, 0.28, 0.3, 0.2, 0.24, 0, 0], [0.12, 0.48, 0.22, 0.28, 0.22, 2, 1], [-0.36, 0.38, 0.36, 0.14, 0.26, 1, 0], [-0.1, 0.62, 0.16, 0.12, 0.16, 0, 0], [0.5, -0.18, 0.2, 0.16, 0.2, 1, 1],
    ];
    for (const [x, z, w, h, d, p, rb] of gifts) { const gift = present(w * k, h * k, d * k, paper[p], ribbons[rb], r);gift.position.set(x * k, 0.01, z * k);group.add(gift); }
  }
  group.userData.footprint = 0.6 * k;
  return group;
}

/** Releases the tree's geometry and materials (the shared textures stay for the next tree). */
export function disposeChristmasTree(group: T.Object3D) {
  const shared = new Set<T.Texture | undefined>([sprayTexture, haloTexture, ...(paperTextures ?? [])]);
  group.traverse((o) => {
    const m = o as T.Mesh;
    if (!m.geometry) return;
    m.geometry.dispose();
    for (const mat of (Array.isArray(m.material) ? m.material : [m.material]) as T.MeshStandardMaterial[]) {
      if (mat.map && !shared.has(mat.map)) mat.map.dispose();
      mat.dispose();
    }
  });
}
