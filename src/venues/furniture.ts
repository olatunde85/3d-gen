/**
 * Furniture and dressing for the venue sets, each placed at (x, z) facing yaw (radians; 0 faces +Z) and adding its
 * solid and seats. Shapes are rounded where real things are soft (cushions, mattresses) and turned where they're
 * turned (lamp bases, legs, vases).
 */
import * as THREE from 'three';
import type { Look, VenueBuilder } from './kit';
import { BRASS, CHROME, GLASS, IRON } from './architecture';

const WOOD: Look = { surface: 'walnut', rough: .42 };
export const OAK: Look = { surface: 'oak', rough: .5 };
const fabric = (color: string, surface: 'linen' | 'velvet' | 'leather' = 'linen'): Look => ({ surface, color, rough: surface === 'leather' ? .45 : .9 });

/** A sofa `seats` places wide. */
export function sofa(b: VenueBuilder, x: number, z: number, yaw: number, opts: { seats?: number; color?: string; surface?: 'linen' | 'velvet' | 'leather'; legs?: Look } = {}) {
  const n = opts.seats ?? 3, w = n * .68 + .34, look = fabric(opts.color ?? '#d9d2c4', opts.surface ?? 'linen');
  b.at(x, 0, z, yaw, () => {
    b.box([w, .22, .9], [0, .3, 0], look, { round: .06 });
    b.box([w, .5, .2], [0, .62, -.36], look, { round: .08 });
    for (const s of [-1, 1]) b.box([.18, .36, .9], [s * (w / 2 - .09), .5, 0], look, { round: .07 });
    for (let i = 0; i < n; i++) {
      const cx = -w / 2 + .17 + .34 + i * .68;
      b.box([.66, .14, .66], [cx, .48, .08], look, { round: .06 });
      b.box([.6, .44, .16], [cx, .68, -.24], look, { round: .07, rx: -.18 });
      b.seat(cx, .55, .12, 0);
    }
    // A pair of throw pillows.
    for (const s of [-1, 1]) b.box([.4, .38, .12], [s * (w / 2 - .45), .72, -.12], fabric(opts.color === '#2b3a4c' ? '#c9a45c' : '#b4876a', 'velvet'), { round: .05, rx: -.3, ry: s * .3 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cylinder(.025, .02, .18, [sx * (w / 2 - .08), .09, sz * .36], opts.legs ?? BRASS, { seg: 8 });
    b.solid(0, 0, w, .9, .8, { id: 'sofa' });
  });
}
export function armchair(b: VenueBuilder, x: number, z: number, yaw: number, opts: { color?: string; surface?: 'linen' | 'velvet' | 'leather' } = {}) {
  const look = fabric(opts.color ?? '#7c5b48', opts.surface ?? 'velvet');
  b.at(x, 0, z, yaw, () => {
    b.box([.9, .24, .85], [0, .3, 0], look, { round: .07 });b.box([.9, .62, .2], [0, .66, -.33], look, { round: .09 });
    for (const s of [-1, 1]) b.box([.17, .42, .85], [s * .37, .5, 0], look, { round: .08 });
    b.box([.58, .13, .6], [0, .48, .06], look, { round: .06 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cylinder(.025, .02, .18, [sx * .38, .09, sz * .35], WOOD, { seg: 8 });
    b.seat(0, .545, .1, 0);b.solid(0, 0, .9, .85, .8, { id: 'armchair' });
  });
}
export function coffeeTable(b: VenueBuilder, x: number, z: number, yaw: number, w = 1.3, d = .7, top: Look = { surface: 'marble', rough: .15 }) {
  b.at(x, 0, z, yaw, () => {
    b.box([w, .05, d], [0, .42, 0], top, { round: .01 });
    for (const sx of [-1, 1]) b.box([.04, .4, d - .1], [sx * (w / 2 - .1), .2, 0], BRASS);
    b.box([w - .2, .02, d - .1], [0, .12, 0], { surface: 'walnut', rough: .4 });
    // Books and a bowl on top.
    b.box([.3, .05, .22], [-w * .22, .47, 0], { color: '#2d4a63', rough: .7 });b.box([.26, .04, .2], [-w * .22, .515, .01], { color: '#c9b48a', rough: .7 });
    b.lathe([[0, 0], [.08, 0], [.14, .05], [.16, .09], [.15, .09], [.12, .045], [0, .03]], [w * .2, .445, 0], { color: '#1e3b4f', rough: .2 }, 20);
    b.solid(0, 0, w, d, .47, { id: 'table' });
  });
}
/** A rug with a woven pattern, a few millimetres thick. */
export function rug(b: VenueBuilder, x: number, z: number, w: number, d: number, surface: 'carpet-red' | 'carpet-blue' | 'carpet-sand', yaw = 0) {
  b.at(x, 0, z, yaw, () => {
    const g = new THREE.BoxGeometry(w, .012, d);const uv = g.attributes.uv;for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i));
    g.translate(0, .008, 0);b.mesh(g, { surface, rough: .95 }, { cast: false });
  });
}
export function diningSet(b: VenueBuilder, x: number, z: number, yaw: number, opts: { length?: number; chairs?: number; top?: Look; chair?: string } = {}) {
  const len = opts.length ?? 3.2, n = opts.chairs ?? 4;
  b.at(x, 0, z, yaw, () => {
    b.box([len, .06, 1.15], [0, .75, 0], opts.top ?? { surface: 'walnut', rough: .3 }, { round: .01 });
    b.box([len - .3, .1, .95], [0, .67, 0], WOOD);
    for (const sx of [-1, 1]) b.lathe([[.0, 0], [.2, 0], [.2, .05], [.07, .12], [.05, .5], [.09, .62], [.0, .64]], [sx * (len / 2 - .5), 0, 0], WOOD, 16);
    // Place settings and candlesticks.
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const cx = -len / 2 + (i + .5) * len / n;
      chair(b, cx, s * .78, s > 0 ? Math.PI : 0, opts.chair);
      b.cylinder(.13, .12, .015, [cx, .79, s * .32], { color: '#f6f4ef', rough: .25 }, { seg: 24 });
      b.lathe([[0, 0], [.03, 0], [.012, .02], [.008, .1], [.035, .12], [.04, .2], [.0, .2]], [cx + .2, .785, s * .3], { color: '#dfe9ec', rough: .05, opacity: .45, clear: true }, 12, { cast: false });
    }
    for (const cx of [-.5, .5]) { b.lathe([[0, 0], [.06, 0], [.02, .04], [.015, .28], [.03, .3], [0, .3]], [cx, .78, 0], BRASS, 12);b.cylinder(.012, .012, .14, [cx, 1.15, 0], { color: '#f7f1e3', emissive: '#ffd79a', glow: .5 }, { seg: 8, cast: false }); }
    b.lathe([[0, 0], [.1, 0], [.16, .05], [.16, .08], [0, .06]], [0, .78, 0], { color: '#e8e3d6', rough: .3 }, 20);
    for (let i = 0; i < 5; i++) b.sphere(.04, [Math.cos(i * 1.3) * .07, .86, Math.sin(i * 1.3) * .07], { color: ['#c0412f', '#e0b23c', '#7aa040', '#d8692e', '#8e3a59'][i], rough: .4 }, { seg: 10 });
    b.solid(0, 0, len, 1.15, .79, { id: 'dining' });
  });
}
export function chair(b: VenueBuilder, x: number, z: number, yaw: number, color = '#e9e2d3') {
  b.at(x, 0, z, yaw, () => {
    const seat = fabric(color, 'velvet');
    b.box([.48, .08, .48], [0, .47, 0], seat, { round: .03 });
    b.box([.46, .62, .05], [0, .82, -.23], seat, { round: .025, rx: -.08 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box([.04, .45, .04], [sx * .2, .225, sz * .2], WOOD);
    b.box([.48, .04, .05], [0, 1.13, -.25], WOOD, { rx: -.08 });
    b.seat(0, .51, .04, 0);
  });
}
export function bed(b: VenueBuilder, x: number, z: number, yaw: number, opts: { w?: number; color?: string; throw?: string } = {}) {
  const w = opts.w ?? 1.9;
  b.at(x, 0, z, yaw, () => {
    b.box([w + .1, .32, 2.15], [0, .2, 0], WOOD, { round: .03 });
    b.box([w, .26, 2.05], [0, .48, .02], { color: '#f4f2ec', rough: .85, surface: 'linen' }, { round: .08 });
    b.box([w + .04, .06, 1.45], [0, .62, .32], { color: opts.color ?? '#e8e4da', surface: 'linen', rough: .9 }, { round: .03 });
    b.box([w + .08, .05, .55], [0, .66, .72], { color: opts.throw ?? '#5d3b3f', surface: 'velvet', rough: .85 }, { round: .025 });
    for (const s of [-1, 1]) { b.box([w * .42, .2, .5], [s * w * .23, .7, -.72], { color: '#f8f6f1', surface: 'linen', rough: .9 }, { round: .09, rx: -.25 }); }
    b.box([w * .3, .26, .14], [0, .74, -.56], { color: opts.throw ?? '#5d3b3f', surface: 'velvet', rough: .85 }, { round: .06, rx: -.3 });
    // Upholstered headboard with buttons.
    b.box([w + .3, 1.25, .14], [0, .95, -1.08], fabric(opts.color === '#2b3a4c' ? '#334155' : '#c9bca6', 'velvet'), { round: .07 });
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) b.sphere(.018, [-w / 2 + .1 + i * (w - .2) / 4, .65 + j * .27, -1.005], BRASS, { seg: 6, cast: false });
    b.solid(0, 0, w + .1, 2.2, .7, { id: 'bed' });
    for (const s of [-1, 1]) { b.seat(s * (w / 2 - .25), .62, .2, s > 0 ? Math.PI / 2 : -Math.PI / 2); }
    for (const s of [-1, 1]) nightstand(b, s * (w / 2 + .45), -.85, 0);
  });
}
export function nightstand(b: VenueBuilder, x: number, z: number, yaw: number) {
  b.at(x, 0, z, yaw, () => {
    b.box([.55, .55, .45], [0, .3, 0], WOOD, { round: .015 });b.box([.5, .015, .02], [0, .38, .225], BRASS);
    for (const sx of [-1, 1]) b.box([.04, .04, .04], [sx * .22, .02, 0], BRASS);
    tableLamp(b, 0, .575, 0);
    b.solid(0, 0, .55, .45, .58, { id: 'nightstand' });
  });
}
export function tableLamp(b: VenueBuilder, x: number, y: number, z: number, shade = '#f4ead6') {
  b.lathe([[0, 0], [.09, 0], [.1, .04], [.13, .14], [.12, .24], [.05, .3], [.03, .34], [0, .34]], [x, y, z], { color: '#2f5560', rough: .2 }, 20);
  b.lathe([[.1, .0], [.18, 0], [.12, .24], [.1, .24]], [x, y + .3, z], { color: shade, emissive: '#ffd9a0', glow: .55, side: 'double', rough: .9 }, 24, { cast: false });
}
export function floorLamp(b: VenueBuilder, x: number, z: number) {
  b.cylinder(.17, .19, .03, [x, .015, z], BRASS);b.cylinder(.012, .012, 1.55, [x, .8, z], BRASS, { seg: 8 });
  b.lathe([[.12, 0], [.24, 0], [.16, .3], [.12, .3]], [x, 1.45, z], { color: '#f2e7cf', emissive: '#ffd9a0', glow: .6, side: 'double', rough: .9 }, 24, { cast: false });
}
export function wardrobe(b: VenueBuilder, x: number, z: number, yaw: number, w = 1.8) {
  b.piece(() => b.at(x, 0, z, yaw, () => {
    b.box([w, 2.3, .62], [0, 1.15, 0], { surface: 'oak', color: '#e7ddd0', rough: .45 }, { round: .01 });
    const n = Math.round(w / .6);for (let i = 1; i < n; i++) b.box([.01, 2.2, .01], [-w / 2 + i * w / n, 1.15, .312], { color: '#8c7a66' });
    for (let i = 0; i < n; i++) b.box([.02, .45, .03], [-w / 2 + (i + .5) * w / n + (i % 2 ? -.2 : .2) * w / n, 1.2, .33], BRASS);
    b.solid(0, 0, w, .62, 2.3, { id: 'wardrobe', kind: 'wall' });
  }));
}
/** A desk, its chair and a computer whose screen can carry a picture (pass a material). */
export function desk(b: VenueBuilder, x: number, z: number, yaw: number, opts: { w?: number; screen?: THREE.Material; top?: Look; chairColor?: string; papers?: boolean } = {}) {
  const w = opts.w ?? 1.7;
  b.at(x, 0, z, yaw, () => {
    b.box([w, .05, .8], [0, .76, 0], opts.top ?? WOOD, { round: .01 });
    for (const sx of [-1, 1]) b.box([.06, .74, .72], [sx * (w / 2 - .05), .37, 0], opts.top ?? WOOD);
    b.box([w * .5, .55, .6], [w * .22, .32, 0], opts.top ?? WOOD);
    for (let i = 0; i < 3; i++) b.box([.02, .1, .02], [w * .22, .2 + i * .18, .305], BRASS);
    if (opts.screen) monitor(b, 0, .785, -.2, opts.screen);
    b.box([.44, .015, .15], [0, .79, .12], { color: '#2b2d30', rough: .5 });
    if (opts.papers !== false) { b.box([.24, .01, .32], [-w * .3, .79, .05], { color: '#f2f0ea', rough: .9 }, { ry: .2 });b.lathe([[0, 0], [.04, 0], [.04, .1], [0, .1]], [w * .38, .785, -.15], { color: '#3a5a6e', rough: .4 }, 10); }
    officeChair(b, 0, .65, Math.PI, opts.chairColor);
    b.solid(0, 0, w, .8, .8, { id: 'desk' });
  });
}
export function monitor(b: VenueBuilder, x: number, y: number, z: number, screen: THREE.Material, w = .62) {
  b.box([.22, .015, .16], [x, y + .008, z], { color: '#25272a', rough: .4, metal: .4 });b.box([.04, .25, .03], [x, y + .13, z - .03], { color: '#25272a', rough: .4, metal: .4 });
  b.box([w, w * .6, .035], [x, y + .4, z], { color: '#141517', rough: .35 });
  b.panel(w - .03, w * .6 - .03, [x, y + .4, z + .019], screen);
}
export function officeChair(b: VenueBuilder, x: number, z: number, yaw: number, color = '#2c2e33') {
  b.at(x, 0, z, yaw, () => {
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5;b.box([.04, .03, .32], [Math.sin(a) * .15, .07, Math.cos(a) * .15], CHROME, { ry: a });b.sphere(.03, [Math.sin(a) * .3, .03, Math.cos(a) * .3], { color: '#111' }, { seg: 6 }); }
    b.cylinder(.025, .025, .38, [0, .27, 0], CHROME, { seg: 8 });
    b.box([.52, .08, .5], [0, .49, 0], fabric(color, 'leather'), { round: .035 });
    b.box([.5, .62, .07], [0, .88, -.25], fabric(color, 'leather'), { round: .035, rx: -.1 });
    b.seat(0, .53, .03, 0);
  });
}
/** Floor-to-ceiling bookshelves, w wide, books painted on each shelf. */
export function bookshelf(b: VenueBuilder, x: number, z: number, yaw: number, w = 2, h = 2.6) {
  b.piece(() => b.at(x, 0, z, yaw, () => {
    b.box([w, h, .08], [0, h / 2, -.17], WOOD);
    for (const sx of [-1, 1]) b.box([.05, h, .38], [sx * (w / 2 - .025), h / 2, 0], WOOD);
    const shelves = Math.floor(h / .4);
    for (let i = 0; i <= shelves; i++) b.box([w, .035, .38], [0, .05 + i * (h - .1) / shelves, 0], WOOD);
    const books = new THREE.PlaneGeometry(w - .1, h - .15);const uv = books.attributes.uv;for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w - .1), uv.getY(i) * (shelves / 4));
    books.translate(0, h / 2, -.06);b.mesh(books, { surface: 'books', rough: .8 }, { cast: false });
    b.solid(0, 0, w, .4, h, { id: 'shelf', kind: 'wall' });
  }));
}
export function grandPiano(b: VenueBuilder, x: number, z: number, yaw: number) {
  const black: Look = { color: '#0d0d0f', rough: .08, metal: .1, clear: true, env: 1.2 };
  b.at(x, 0, z, yaw, () => {
    // The curved case: a piano outline extruded.
    const s = new THREE.Shape();s.moveTo(-.75, .75);s.lineTo(.75, .75);s.lineTo(.75, -.2);s.bezierCurveTo(.75, -.9, .1, -.7, -.1, -1.3);s.bezierCurveTo(-.3, -1.8, -.75, -1.7, -.75, -1);s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: .32, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2 });g.rotateX(Math.PI / 2);g.translate(0, .98, 0);b.mesh(g, black);
    const lid = new THREE.ExtrudeGeometry(s, { depth: .02, bevelEnabled: false });lid.rotateX(Math.PI / 2);lid.translate(0, 0, 0);lid.translate(0, 1.0, 0);b.mesh(lid, black);
    
    b.box([1.45, .06, .3], [0, .72, .88], black);b.box([1.38, .03, .16], [0, .76, .86], { color: '#f6f3ea', rough: .3 });
    for (let i = 0; i < 36; i++) if ([1, 3, 6, 8, 10].includes(i % 12)) b.box([.022, .02, .09], [-.66 + i * .038, .785, .82], { color: '#111' }, { cast: false });
    for (const [lx, lz] of [[-.6, .6], [.6, .6], [-.2, -1.25]]) b.lathe([[0, 0], [.06, 0], [.07, .1], [.05, .3], [.07, .6], [.05, .66], [0, .66]], [lx, 0, lz], black, 12);
    b.box([.9, .08, .38], [0, .48, 1.35], fabric('#1b1b1d', 'leather'), { round: .03 });for (const sx of [-1, 1]) b.box([.05, .45, .3], [sx * .4, .24, 1.35], black);
    b.seat(0, .52, 1.35, Math.PI);
    b.solid(0, -.4, 1.55, 2.4, 1, { id: 'piano' });
  });
}
/** A tiered crystal chandelier hanging from y. */
export function chandelier(b: VenueBuilder, x: number, y: number, z: number, scale = 1) {
  const crystal: Look = { color: '#ffffff', rough: .02, metal: .2, opacity: .75, clear: true, emissive: '#fff1d6', glow: .35, env: 2.5 };
  b.cylinder(.008, .008, 1.1 * scale, [x, y - .55 * scale, z], BRASS, { seg: 6, cast: false });
  for (const [ring, r, n] of [[0, .62, 16], [1, .42, 12], [2, .22, 8]] as const) {
    const ry = y - 1.15 * scale + ring * .22 * scale, rr = r * scale;
    const torus = new THREE.TorusGeometry(rr, .018 * scale, 6, 40);torus.rotateX(Math.PI / 2);torus.translate(x, ry, z);b.mesh(torus, BRASS, { cast: false });
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
      b.cylinder(.018 * scale, .022 * scale, .07 * scale, [px, ry + .05 * scale, pz], { color: '#fff7ea', emissive: '#ffd59a', glow: 1.6 }, { seg: 8, cast: false });
      for (let k = 0; k < 2; k++) b.sphere(.022 * scale, [px, ry - .07 * scale - k * .07 * scale, pz], crystal, { seg: 6, cast: false });
    }
  }
  b.sphere(.12 * scale, [x, y - 1.3 * scale, z], crystal, { seg: 10, cast: false });
}
export function pendant(b: VenueBuilder, x: number, y: number, z: number, look: Look = BRASS) {
  b.cylinder(.006, .006, .9, [x, y - .45, z], IRON, { seg: 4, cast: false });
  b.lathe([[.0, 0], [.03, 0], [.22, -.18], [.23, -.2], [.0, -.2]], [x, y - .9, z], { ...look, side: 'double' }, 24, { cast: false });
  b.sphere(.06, [x, y - 1.06, z], { color: '#fff7e6', emissive: '#ffe3b0', glow: 2 }, { seg: 10, cast: false });
}
export function sconce(b: VenueBuilder, x: number, y: number, z: number, yaw: number) {
  b.at(x, y, z, yaw, () => { b.box([.1, .16, .03], [0, 0, .015], BRASS);b.lathe([[.0, 0], [.04, 0], [.08, .14], [.07, .14]], [0, .02, .1], { color: '#f6ead2', emissive: '#ffd9a0', glow: .9, side: 'double' }, 16, { cast: false }); });
}
/** A framed painting: an abstract landscape painted in code (seeded, so each is its own). */
export function painting(b: VenueBuilder, x: number, y: number, z: number, yaw: number, w: number, h: number, seed: number) {
  b.at(x, y, z, yaw, () => {
    b.box([w + .14, h + .14, .05], [0, 0, .025], { color: '#b08d4c', rough: .3, metal: .7 });
    b.panel(w, h, [0, 0, .052], artMaterial(seed));
  });
}
const art = new Map<number, THREE.MeshStandardMaterial>();
function artMaterial(seed: number) {
  let m = art.get(seed);if (m) return m;
  m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .8 });
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');c.width = 256;c.height = 192;const g = c.getContext('2d');
    if (g && 'fillRect' in g) {
      let s = seed * 9301 + 49297;const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
      const palettes = [['#d9c8a3', '#8aa5a8', '#3d5b6b', '#c47e52', '#efe6d0'], ['#e4d3b4', '#b96a4a', '#5a6e4b', '#2f3e46', '#f0e8d8'], ['#a7c2c9', '#f1e3c6', '#cf9a62', '#3c4a5c', '#7a8c6a']];
      const p = palettes[seed % palettes.length];
      const sky = g.createLinearGradient(0, 0, 0, 120);sky.addColorStop(0, p[1]);sky.addColorStop(1, p[4]);g.fillStyle = sky;g.fillRect(0, 0, 256, 192);
      for (let layer = 0; layer < 4; layer++) {
        g.fillStyle = p[(layer + 2) % 5];g.beginPath();g.moveTo(0, 192);
        let y = 90 + layer * 22 + r() * 20;for (let x = 0; x <= 256; x += 16) { y += (r() - .5) * 18;g.lineTo(x, y); }
        g.lineTo(256, 192);g.closePath();g.globalAlpha = .85;g.fill();g.globalAlpha = 1;
      }
      g.fillStyle = p[3];g.beginPath();g.arc(60 + r() * 140, 40 + r() * 30, 14 + r() * 10, 0, Math.PI * 2);g.globalAlpha = .7;g.fill();g.globalAlpha = 1;
      for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(255,255,255,${r() * .05})`;g.fillRect(r() * 256, r() * 192, 2, 1); }
      const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;m.map = t;
    }
  }
  art.set(seed, m);return m;
}
/** A potted plant: a turned pot and a crown of leaves. */
export function plant(b: VenueBuilder, x: number, z: number, h = 1.4, pot: Look = { color: '#e8e2d6', rough: .35 }, y = 0) {
  b.lathe([[0, 0], [.16, 0], [.22, .05], [.25, .38], [.27, .4], [.27, .42], [0, .42]], [x, y, z], pot, 20);
  b.cylinder(.24, .24, .02, [x, y + .41, z], { color: '#3e2e22', rough: 1 }, { seg: 16, cast: false });
  const leaf: Look = { surface: 'leaves', color: '#5f8f4a', rough: .8, side: 'double' };
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, tilt = .35 + (i % 3) * .2, len = h * (.45 + (i % 4) * .08);
    const g = new THREE.PlaneGeometry(.22, len, 1, 4);const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const v = (p.getY(k) + len / 2) / len;p.setX(k, p.getX(k) * Math.sin(Math.PI * Math.min(1, v * 1.1 + .05)));p.setZ(k, -Math.pow(v, 2) * len * .35); }
    g.translate(0, len / 2, 0);g.rotateX(-tilt);g.rotateY(a);g.translate(x, y + .42, z);g.computeVertexNormals();b.mesh(g, leaf, { cast: i % 2 === 0 });
  }
  b.solid(x, z, .5, .5, y + .9, { id: 'plant' });
}
/** A tree: trunk and a cluster of leafy blobs. */
export function tree(b: VenueBuilder, x: number, z: number, h = 6, seed = 1) {
  const bark: Look = { color: '#5b4a3c', rough: .95, surface: 'concrete' };
  b.cylinder(.14 * h / 6, .22 * h / 6, h * .5, [x, h * .25, z], bark, { seg: 10 });
  const leaf: Look = { surface: 'leaves', color: seed % 2 ? '#7fa060' : '#6f9658', rough: .9, flat: false };
  for (let i = 0; i < 7; i++) {
    const a = i * 2.1 + seed, r = i === 0 ? 0 : h * .18, y = h * (.62 + (i % 3) * .1);
    const g = new THREE.IcosahedronGeometry(h * (i === 0 ? .24 : .17), 2);const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const n = 1 + .12 * Math.sin(p.getX(k) * 9 + seed) * Math.cos(p.getY(k) * 7 + i);p.setXYZ(k, p.getX(k) * n, p.getY(k) * n * .85, p.getZ(k) * n); }
    g.computeVertexNormals();g.translate(x + Math.cos(a) * r, y, z + Math.sin(a) * r);b.mesh(g, leaf);
  }
  b.solid(x, z, .5, .5, h * .5, { id: 'tree', kind: 'wall' });
}
export function palm(b: VenueBuilder, x: number, z: number, h = 6) {
  const trunk: Look = { color: '#8c7558', rough: .95 };
  const pts: THREE.Vector3[] = [];for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector3(x + Math.sin(i / 8 * 1.2) * .5, i / 8 * h, z));
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, .16, 8);b.mesh(g, trunk);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2, frond = new THREE.PlaneGeometry(.5, 2.4, 1, 6), p = frond.attributes.position;
    for (let k = 0; k < p.count; k++) { const v = Math.min(1, Math.max(0, (p.getY(k) + 1.2) / 2.4));p.setX(k, p.getX(k) * Math.sin(Math.PI * v));p.setZ(k, Math.pow(v, 1.8) * 1.1); }
    frond.translate(0, 1.2, 0);frond.rotateX(Math.PI / 2 - .3);frond.rotateY(a);frond.translate(pts[8].x, h, z);frond.computeVertexNormals();
    b.mesh(frond, { surface: 'leaves', color: '#7a9a4e', rough: .85, side: 'double' });
  }
  b.solid(x, z, .45, .45, h, { id: 'palm', kind: 'wall' });
}
/** Clipped hedge, w × d × h, with softened edges. */
export function hedge(b: VenueBuilder, x: number, z: number, w: number, d: number, h: number, solid = true) {
  b.box([w, h, d], [x, h / 2, z], { surface: 'hedge', rough: .95, normal: 1.4 }, { round: Math.min(.15, w / 3, d / 3) });
  if (solid) b.solid(x, z, w, d, h, { id: 'hedge' });
}
export function topiary(b: VenueBuilder, x: number, z: number, y = 0) {
  b.lathe([[0, 0], [.22, 0], [.26, .45], [.28, .48], [0, .48]], [x, y, z], { surface: 'ashlar', color: '#efe7da', rough: .8 }, 16);
  b.sphere(.42, [x, y + .9, z], { surface: 'hedge', rough: .95 }, { seg: 16 });b.cylinder(.03, .03, .2, [x, y + .52, z], { color: '#5b4a3c' }, { seg: 6 });
  b.solid(x, z, .6, .6, y + 1.3, { id: 'topiary' });
}
/** A three-tier stone fountain in a round basin, with water. */
export function fountain(b: VenueBuilder, x: number, z: number, r = 3) {
  const stone: Look = { surface: 'travertine', color: '#efe7da', rough: .7 };
  const rim = new THREE.TorusGeometry(r, .22, 10, 64);rim.rotateX(Math.PI / 2);rim.translate(x, .42, z);b.mesh(rim, stone);
  b.cylinder(r + .05, r + .15, .42, [x, .21, z], stone, { seg: 64, open: true });
  b.cylinder(r - .05, r - .05, .03, [x, .32, z], WATER_LOOK, { seg: 64 });
  b.lathe([[0, 0], [.5, 0], [.35, .3], [.3, 1.1], [.45, 1.2], [1.3, 1.3], [1.35, 1.45], [0, 1.4]], [x, 0, z], stone, 32);
  b.cylinder(1.25, 1.25, .02, [x, 1.38, z], WATER_LOOK, { seg: 40 });
  b.lathe([[0, 0], [.18, 0], [.14, .7], [.6, .8], [.65, .92], [0, .9]], [x, 1.4, z], stone, 24);
  b.cylinder(.58, .58, .02, [x, 2.28, z], WATER_LOOK, { seg: 32 });
  b.lathe([[0, 0], [.1, 0], [.07, .4], [.14, .5], [.0, .75]], [x, 2.3, z], stone, 16);
  // Falling water: translucent sheets from each tier.
  for (const [ry, rr, hh] of [[1.4, 1.32, 1.05], [2.3, .64, .9]] as const) b.cylinder(rr, rr + .06, hh, [x, ry - hh / 2, z], { color: '#d8eef3', opacity: .22, rough: .05, side: 'double' }, { seg: 40, open: true, cast: false });
  b.solid(x, z, r * 2 + .4, r * 2 + .4, .65, { id: 'fountain', kind: 'wall' });
  b.water.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r });
}
export const WATER_LOOK: Look = { surface: 'water', color: '#2f9fb8', rough: .03, metal: .1, opacity: .82, clear: true, normal: .35, env: 1.8 };
/** A sun lounger with a cushion. */
export function lounger(b: VenueBuilder, x: number, z: number, yaw: number, cushion = '#f2efe8') {
  b.at(x, 0, z, yaw, () => {
    b.box([.72, .06, 1.95], [0, .32, 0], { surface: 'deck', color: '#c9a77e', rough: .6 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box([.05, .3, .05], [sx * .32, .15, sz * .85], { surface: 'deck', color: '#b08f68' });
    b.box([.68, .08, 1.3], [0, .39, .3], fabric(cushion), { round: .035 });
    b.box([.68, .08, .7], [0, .58, -.62], fabric(cushion), { round: .035, rx: .6 });
    b.box([.44, .03, .7], [.02, .44, .3], { color: '#3a7f9a', rough: .9 }, { round: .01 });
    b.seat(0, .43, .3, 0);b.solid(0, 0, .72, 1.95, .45, { id: 'lounger' });
  });
}
export function parasol(b: VenueBuilder, x: number, z: number, color = '#f1ece1', r = 1.5) {
  b.cylinder(.3, .34, .08, [x, .04, z], { color: '#d8d2c4', rough: .6 });b.cylinder(.025, .025, 2.4, [x, 1.2, z], { surface: 'oak', rough: .5 }, { seg: 8 });
  const canopy = new THREE.ConeGeometry(r, .5, 8, 1, true);canopy.translate(x, 2.35, z);b.mesh(canopy, { color, rough: .9, side: 'double', surface: 'linen' });
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2;b.box([.02, .2, .02], [x + Math.cos(a) * r, 2.0, z + Math.sin(a) * r], { color }); }
}
export function outdoorTable(b: VenueBuilder, x: number, z: number, chairs = 4) {
  b.cylinder(.55, .55, .04, [x, .74, z], { color: '#f4f1ea', rough: .3 }, { seg: 32 });b.cylinder(.04, .04, .72, [x, .37, z], IRON, { seg: 8 });b.cylinder(.3, .32, .03, [x, .015, z], IRON);
  for (let i = 0; i < chairs; i++) {
    const a = i / chairs * Math.PI * 2 + .4, cx = x + Math.sin(a) * .9, cz = z + Math.cos(a) * .9;
    b.at(cx, 0, cz, a + Math.PI, () => {
      b.box([.46, .04, .44], [0, .46, 0], IRON);b.box([.46, .45, .03], [0, .7, -.21], IRON);for (let k = -2; k <= 2; k++) b.box([.02, .4, .02], [k * .09, .7, -.205], { color: '#2a2c2e' });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box([.025, .46, .025], [sx * .2, .23, sz * .19], IRON);
      b.box([.42, .05, .4], [0, .5, .01], fabric('#e9e2d3'), { round: .02 });b.seat(0, .52, .02, 0);
    });
  }
  b.solid(x, z, 1.1, 1.1, .78, { id: 'patio-table' });
}
export function lampPost(b: VenueBuilder, x: number, z: number, h = 3.6) {
  b.cylinder(.16, .2, .4, [x, .2, z], IRON, { seg: 12 });b.cylinder(.05, .07, h - .4, [x, .2 + (h - .4) / 2, z], IRON, { seg: 10 });
  b.lathe([[0, 0], [.12, 0], [.2, .4], [.16, .42], [.0, .5]], [x, h - .05, z], IRON, 8);
  b.cylinder(.14, .11, .36, [x, h + .15, z], { color: '#fff4dc', emissive: '#ffd99a', glow: 1.4, opacity: .9 }, { seg: 8, cast: false });
  b.solid(x, z, .35, .35, h, { id: 'lamp', kind: 'wall' });
  // Where its light is, for a set shown at night (Studio lights the lamps nearest the cast).
  ((b.group.userData.lamps ??= []) as number[][]).push(b.world(x, h + .15, z).toArray());
}
export function bench(b: VenueBuilder, x: number, z: number, yaw: number) {
  b.at(x, 0, z, yaw, () => {
    for (let i = 0; i < 5; i++) b.box([1.7, .035, .08], [0, .45, -.18 + i * .09], { surface: 'deck', color: '#b38e63' });
    for (let i = 0; i < 3; i++) b.box([1.7, .08, .03], [0, .62 + i * .12, -.25], { surface: 'deck', color: '#b38e63' }, { rx: -.15 });
    for (const sx of [-1, 1]) { b.box([.05, .45, .45], [sx * .75, .22, 0], IRON);b.box([.05, .4, .05], [sx * .75, .65, -.24], IRON); }
    b.seat(-.4, .47, .02, 0);b.seat(.4, .47, .02, 0);b.solid(0, 0, 1.7, .5, .5, { id: 'bench' });
  });
}
/** A parked car: a smooth body, glasshouse, wheels and lamps; solid for Play. */
export function car(b: VenueBuilder, x: number, z: number, yaw: number, paint = '#1d2c3c', kind: 'saloon' | 'suv' | 'van' = 'saloon') {
  const body: Look = { color: paint, rough: .18, metal: .6, clear: true, env: 1.4 }, glass: Look = { color: '#1d262c', rough: .05, metal: .3, clear: true, env: 2 };
  const L = kind === 'van' ? 5.6 : kind === 'suv' ? 4.9 : 4.9, W = kind === 'van' ? 2.05 : 1.92, H = kind === 'van' ? 2.3 : kind === 'suv' ? 1.75 : 1.42;
  b.at(x, 0, z, yaw, () => {
    b.box([W, H * .42, L], [0, .32 + H * .21, 0], body, { round: .16 });
    if (kind === 'van') { b.box([W - .04, H * .55, L * .72], [0, .32 + H * .42 + H * .27, -L * .12], body, { round: .12 });b.box([W - .02, H * .3, .05], [0, H * .78, L * .26], glass);for (const s of [-1, 1]) b.box([.04, H * .22, L * .16], [s * W / 2, H * .78, L * .17], glass); }
    else {
      const cab = L * (kind === 'suv' ? .55 : .48);
      b.box([W - .12, H * .4, cab], [0, .32 + H * .42 + H * .19, -L * .04], glass, { round: .14 });
      b.box([W - .1, .06, cab - .2], [0, .32 + H * .82, -L * .04], body, { round: .03 });
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.cylinder(.36, .36, .26, [sx * (W / 2 - .12), .36, sz * L * .33], { color: '#151617', rough: .85 }, { rz: Math.PI / 2, seg: 20 });
      b.cylinder(.22, .22, .27, [sx * (W / 2 - .12), .36, sz * L * .33], CHROME, { rz: Math.PI / 2, seg: 12, cast: false });
    }
    for (const sx of [-1, 1]) { b.box([.34, .1, .04], [sx * (W / 2 - .3), .62, L / 2 + .01], { color: '#f8f4e8', emissive: '#ffffff', glow: .3 });b.box([.3, .09, .04], [sx * (W / 2 - .3), .66, -L / 2 - .01], { color: '#8a1616', emissive: '#a01010', glow: .3 }); }
    b.box([W * .5, .12, .03], [0, .52, L / 2 + .02], CHROME);
    b.solid(0, 0, W, L, H, { id: 'car', kind: 'container' });
  });
}
/** A wall-hung flat screen with a picture. */
export function wallScreen(b: VenueBuilder, x: number, y: number, z: number, yaw: number, w: number, material: THREE.Material) {
  b.at(x, y, z, yaw, () => { b.box([w + .06, w * .58, .06], [0, 0, .03], { color: '#111214', rough: .3 });b.panel(w, w * .56, [0, 0, .062], material); });
}
/** A stone fireplace with a mantel and a glowing fire. */
export function fireplace(b: VenueBuilder, x: number, z: number, yaw: number) {
  const stone: Look = { surface: 'marble', rough: .25 };
  b.at(x, 0, z, yaw, () => {
    b.box([2, 1.25, .45], [0, .625, 0], stone);b.box([1.1, .8, .3], [0, .4, .1], { color: '#151210', rough: 1 });
    b.box([2.3, .1, .55], [0, 1.3, .03], stone);b.box([2.2, .12, .5], [0, .06, .2], stone);
    for (let i = 0; i < 3; i++) b.cylinder(.06, .06, .7, [-.15 + i * .15, .12, .2], { color: '#4a3424', rough: 1 }, { rz: Math.PI / 2, seg: 8 });
    b.sphere(.22, [0, .25, .2], { color: '#ffb35c', emissive: '#ff8a2a', glow: 2.2, opacity: .85 }, { scale: [1.6, .8, .5], seg: 10, cast: false });
    for (const sx of [-.7, .7]) b.lathe([[0, 0], [.07, 0], [.1, .1], [.05, .3], [0, .3]], [sx, 1.35, 0], BRASS, 12);
    b.solid(0, 0, 2.3, .6, 1.35, { id: 'fireplace' });
  });
}
export function vase(b: VenueBuilder, x: number, y: number, z: number, color = '#2f5560', h = .5) {
  b.lathe([[0, 0], [.08, 0], [.16, h * .3], [.13, h * .7], [.06, h * .9], [.08, h], [0, h]].map(([r, v]) => [r * h / .5, v]), [x, y, z], { color, rough: .15, clear: true, env: 1 }, 20);
  for (let i = 0; i < 7; i++) b.sphere(.06, [x + Math.cos(i) * .1, y + h + .12 + (i % 3) * .06, z + Math.sin(i) * .1], { color: ['#f2e9e4', '#e8b4b8', '#f7d6c4'][i % 3], rough: .8 }, { seg: 8, cast: false });
}
export { GLASS, BRASS, CHROME, IRON };
