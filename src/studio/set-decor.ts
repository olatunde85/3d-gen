/**
 * A set's decor, chosen per film or lesson (a film's `decor`): the colours its walls are painted and the posters on
 * them. A set offers it by naming its materials: 'Wall paint' (the walls above the dado), 'Wall lower' (below it) and
 * 'Poster 1', 'Poster 2'... (pictures in portrait, about 5:7, their texture filling them). The classroom made for Ara
 * Educate does (studio-sets/classroom.py). Changing decor changes only colours and pictures: the baked light stays.
 */
import * as THREE from 'three';

export const WALL_COLOURS = {
  classic: { label: 'Slate blue', upper: '#7b8c9f', lower: '#46556a' },
  sky: { label: 'Sky blue', upper: '#6893b6', lower: '#37597a' },
  sage: { label: 'Sage green', upper: '#8fa888', lower: '#4b6648' },
  sand: { label: 'Sand and terracotta', upper: '#c4a079', lower: '#8e4f35' },
  sunny: { label: 'Mustard and teal', upper: '#d1ad4c', lower: '#2c7470' },
  lilac: { label: 'Lilac', upper: '#a091ba', lower: '#5b4a79' },
  stone: { label: 'Stone grey', upper: '#7e7c77', lower: '#4a4844' },
} as const;
export type WallColours = keyof typeof WALL_COLOURS;
export const POSTER_THEMES = { general: 'Learning', maths: 'Maths', science: 'Science', coding: 'Coding', languages: 'Languages', art: 'Art' } as const;
export type PosterTheme = keyof typeof POSTER_THEMES;
export interface Decor { walls?: WallColours; posters?: PosterTheme }

export function parseDecor(v: unknown): Decor | undefined {
  if (v === undefined) return undefined;
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw Error('decor is { walls, posters }.');
  const d = v as Record<string, unknown>;
  for (const k of Object.keys(d)) if (k !== 'walls' && k !== 'posters') throw Error(`decor: unsupported field ${k}.`);
  if (d.walls !== undefined && !(typeof d.walls === 'string' && d.walls in WALL_COLOURS)) throw Error(`decor walls is one of ${Object.keys(WALL_COLOURS).join(', ')}.`);
  if (d.posters !== undefined && !(typeof d.posters === 'string' && d.posters in POSTER_THEMES)) throw Error(`decor posters is one of ${Object.keys(POSTER_THEMES).join(', ')}.`);
  const out: Decor = {};
  if (d.walls) out.walls = d.walls as WallColours;
  if (d.posters) out.posters = d.posters as PosterTheme;
  return Object.keys(out).length ? out : undefined;
}

/** Whether a set has decor to choose (its materials named for it). */
export function hasDecor(group: THREE.Object3D) {
  let found = false;
  group.traverse((o) => { if (!found && materialsOf(o).some((m) => /^(Wall paint|Wall lower|Poster \d+)/.test(m.name))) found = true; });
  return found;
}

const materialsOf = (o: THREE.Object3D) => { const m = (o as THREE.Mesh).material;return (o as THREE.Mesh).isMesh ? (Array.isArray(m) ? m : [m]) as THREE.MeshStandardMaterial[] : []; };
const posters = new Map<string, THREE.CanvasTexture>();

/** Paints a set's walls and puts up its posters as `decor` asks (the set's own, where it asks for nothing). */
export function applyDecor(group: THREE.Object3D, decor: Decor | undefined) {
  group.traverse((o) => {
    for (const m of materialsOf(o)) {
      const name = m.name, kept = m.userData as { colour?: THREE.Color; map?: THREE.Texture | null };
      if (/^Wall (paint|lower)/.test(name)) {
        kept.colour ??= m.color.clone();
        const choice = decor?.walls && WALL_COLOURS[decor.walls];
        if (choice) m.color.set(name.startsWith('Wall paint') ? choice.upper : choice.lower);else m.color.copy(kept.colour);
      }
      const poster = /^Poster (\d+)/.exec(name);
      if (poster) {
        if (kept.map === undefined) kept.map = m.map;
        const map = decor?.posters ? posterTexture(decor.posters, Number(poster[1]) - 1) : kept.map;
        if (m.map !== map) { m.map = map;m.needsUpdate = true; }
      }
    }
  });
}

function posterTexture(theme: PosterTheme, index: number): THREE.CanvasTexture {
  const key = `${theme}:${index}`;
  let t = posters.get(key);
  if (!t) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;canvas.height = 720;
    drawPoster(canvas.getContext('2d')!, theme, index, 512, 720);
    t = new THREE.CanvasTexture(canvas);
    // As glTF textures are: not flipped, in sRGB.
    t.flipY = false;t.colorSpace = THREE.SRGBColorSpace;t.anisotropy = 4;
    posters.set(key, t);
  }
  return t;
}

// ---- The posters: original pictures for a classroom wall, six to a theme ----

type G = CanvasRenderingContext2D;
const SANS = '"Helvetica Neue", Arial, sans-serif';
const INK = '#26303a', PAPER = '#f7f3ea';
const HUES = ['#e5823a', '#2f7fbf', '#45a05a', '#d4464f', '#8a63c2', '#e9b93a', '#2aa6a0'];

function frame(g: G, w: number, h: number, title: string, band: string) {
  g.fillStyle = PAPER;g.fillRect(0, 0, w, h);
  g.fillStyle = band;g.fillRect(0, 0, w, 118);
  g.fillStyle = '#ffffff';g.font = `700 50px ${SANS}`;g.textAlign = 'center';g.textBaseline = 'middle';
  fit(g, title, w / 2, 62, w - 50, 50, 700);
}
function fit(g: G, text: string, x: number, y: number, max: number, size: number, weight = 600) {
  let s = size;
  do { g.font = `${weight} ${s}px ${SANS}`;s -= 2; } while (g.measureText(text).width > max && s > 12);
  g.fillText(text, x, y);
}
function words(g: G, text: string, x: number, y: number, size: number, colour = INK, weight = 600) {
  g.fillStyle = colour;g.font = `${weight} ${size}px ${SANS}`;g.textAlign = 'center';g.textBaseline = 'middle';g.fillText(text, x, y);
}
function circle(g: G, x: number, y: number, r: number, fill: string) { g.fillStyle = fill;g.beginPath();g.arc(x, y, r, 0, Math.PI * 2);g.fill(); }
function arrow(g: G, x0: number, y0: number, x1: number, y1: number) {
  g.strokeStyle = INK;g.fillStyle = INK;g.lineWidth = 5;g.beginPath();g.moveTo(x0, y0);g.lineTo(x1, y1);g.stroke();
  const a = Math.atan2(y1 - y0, x1 - x0);g.beginPath();g.moveTo(x1, y1);g.lineTo(x1 - 18 * Math.cos(a - 0.45), y1 - 18 * Math.sin(a - 0.45));g.lineTo(x1 - 18 * Math.cos(a + 0.45), y1 - 18 * Math.sin(a + 0.45));g.fill();
}
function list(g: G, items: string[], y0: number, step: number, size: number, w: number) {
  items.forEach((t, i) => { circle(g, 70, y0 + i * step, 13, HUES[i % HUES.length]);g.fillStyle = INK;g.font = `600 ${size}px ${SANS}`;g.textAlign = 'left';g.textBaseline = 'middle';g.fillText(t, 100, y0 + i * step, w - 130); });
}
function box(g: G, x: number, y: number, w: number, h: number, fill: string, text?: string, size = 30) {
  g.fillStyle = fill;g.beginPath();g.roundRect(x, y, w, h, 14);g.fill();
  if (text) words(g, text, x + w / 2, y + h / 2, size, '#ffffff', 700);
}

const DRAW: Record<PosterTheme, ((g: G, w: number, h: number) => void)[]> = {
  general: [
    (g, w, h) => { frame(g, w, h, 'Read every day', HUES[0]);for (let i = 0; i < 6; i++) box(g, 110 + (i % 2) * 18, 520 - i * 62, 290, 54, HUES[(i + 1) % HUES.length]);words(g, 'A page a day', w / 2, 640, 36); },
    (g, w, h) => { frame(g, w, h, 'Ask questions', HUES[1]);words(g, '?', w / 2, 360, 280, HUES[1], 800);words(g, 'Every good answer', w / 2, 590, 32);words(g, 'starts with one', w / 2, 635, 32); },
    (g, w, h) => { frame(g, w, h, 'Our planets', HUES[4]);circle(g, 40, 420, 120, '#f2b632');['#9a8f86', '#d9a35b', '#3d7fc2', '#c4583a', '#d8b07a', '#e2cf96', '#8fc6d8', '#4466c0'].forEach((c, i) => circle(g, 190 + i * 40, 420 + (i % 2 ? 40 : -40), [8, 12, 13, 10, 26, 22, 17, 16][i], c));words(g, 'Eight planets round one star', w / 2, 640, 28); },
    (g, w, h) => { frame(g, w, h, 'Be kind', HUES[3]);g.fillStyle = HUES[3];g.beginPath();g.moveTo(w / 2, 520);g.bezierCurveTo(60, 380, 140, 210, w / 2, 300);g.bezierCurveTo(372, 210, 452, 380, w / 2, 520);g.fill();words(g, 'Help someone today', w / 2, 630, 32); },
    (g, w, h) => { frame(g, w, h, 'Shapes', HUES[2]);circle(g, 150, 300, 80, HUES[0]);box(g, 290, 220, 160, 160, HUES[1]);g.fillStyle = HUES[4];g.beginPath();g.moveTo(150, 430);g.lineTo(240, 600);g.lineTo(60, 600);g.fill();g.fillStyle = HUES[5];g.beginPath();g.moveTo(370, 430);g.lineTo(460, 515);g.lineTo(370, 600);g.lineTo(280, 515);g.fill(); },
    (g, w, h) => { frame(g, w, h, 'Never stop learning', HUES[6]);list(g, ['Listen', 'Try', 'Make mistakes', 'Try again', 'Share'], 220, 92, 38, w); },
  ],
  maths: [
    (g, w, h) => { frame(g, w, h, 'Times tables', HUES[1]);g.textAlign = 'center';g.textBaseline = 'middle';for (let r = 1; r <= 10; r++) for (let c = 1; c <= 10; c++) { const x = 30 + (c - 1) * 45.2, y = 140 + (r - 1) * 56;g.fillStyle = r === 1 || c === 1 ? HUES[(r + c) % HUES.length] : (r + c) % 2 ? '#ffffff' : '#efe8da';g.fillRect(x, y, 44, 54);g.fillStyle = r === 1 || c === 1 ? '#fff' : INK;g.font = `600 ${r * c > 9 ? 20 : 24}px ${SANS}`;g.fillText(String(r * c), x + 22, y + 28); } },
    (g, w, h) => { frame(g, w, h, 'Fractions', HUES[0]);[[1, 2], [1, 3], [1, 4]].forEach(([, d], i) => { const cx = 130 + (i % 2) * 250, cy = 270 + Math.floor(i / 2) * 230 + (i === 2 ? 0 : 0), x = i === 2 ? w / 2 : cx;for (let k = 0; k < d; k++) { g.fillStyle = k === 0 ? HUES[i + 1] : '#e4ddcf';g.beginPath();g.moveTo(x, cy);g.arc(x, cy, 90, -Math.PI / 2 + (k * 2 * Math.PI) / d, -Math.PI / 2 + ((k + 1) * 2 * Math.PI) / d);g.closePath();g.fill(); }words(g, `1/${d}`, x, cy + 125, 36); }); },
    (g, w, h) => { frame(g, w, h, 'Number line', HUES[2]);g.strokeStyle = INK;g.lineWidth = 5;g.beginPath();g.moveTo(40, 380);g.lineTo(w - 40, 380);g.stroke();for (let n = -5; n <= 5; n++) { const x = w / 2 + n * 42;g.beginPath();g.moveTo(x, 362);g.lineTo(x, 398);g.stroke();words(g, String(n), x, 430, 24, n < 0 ? HUES[3] : n > 0 ? HUES[1] : INK); }words(g, 'Smaller ← → Bigger', w / 2, 560, 32); },
    (g, w, h) => { frame(g, w, h, 'Circles', HUES[4]);g.strokeStyle = INK;g.lineWidth = 6;g.beginPath();g.arc(w / 2, 340, 150, 0, Math.PI * 2);g.stroke();g.strokeStyle = HUES[3];g.beginPath();g.moveTo(w / 2, 340);g.lineTo(w / 2 + 150, 340);g.stroke();words(g, 'r', w / 2 + 75, 315, 34, HUES[3], 700);words(g, 'C = 2πr', w / 2, 560, 44, INK, 700);words(g, 'A = πr²', w / 2, 625, 44, INK, 700); },
    (g, w, h) => { frame(g, w, h, 'Place value', HUES[5]);['H', 'T', 'O'].forEach((t, i) => { box(g, 60 + i * 135, 200, 120, 80, HUES[i + 1], t, 40);words(g, ['3', '4', '7'][i], 120 + i * 135, 370, 110, INK, 700); });words(g, '300 + 40 + 7', w / 2, 560, 40); },
    (g, w, h) => { frame(g, w, h, 'Angles', HUES[6]);[[30, 'acute'], [90, 'right'], [140, 'obtuse']].forEach(([a, name], i) => { const x = 90, y = 260 + i * 150, r = 90;g.strokeStyle = INK;g.lineWidth = 5;g.beginPath();g.moveTo(x + r * 1.5, y);g.lineTo(x, y);g.lineTo(x + r * 1.5 * Math.cos((-(a as number) * Math.PI) / 180), y + r * 1.5 * Math.sin((-(a as number) * Math.PI) / 180));g.stroke();g.fillStyle = INK;g.font = `600 34px ${SANS}`;g.textAlign = 'left';g.fillText(`${a}°  ${name}`, 290, y - 10); }); },
  ],
  science: [
    (g, w, h) => { frame(g, w, h, 'The water cycle', HUES[1]);circle(g, 420, 200, 45, '#f2b632');circle(g, 160, 230, 50, '#dfe6ee');circle(g, 210, 220, 60, '#dfe6ee');g.fillStyle = '#3d7fc2';g.fillRect(0, 560, w, 160);arrow(g, 380, 540, 300, 300);arrow(g, 160, 300, 140, 540);words(g, 'evaporation', 395, 430, 24);words(g, 'rain', 110, 430, 24); },
    (g, w, h) => { frame(g, w, h, 'States of matter', HUES[0]);['solid', 'liquid', 'gas'].forEach((s, i) => { const y = 250 + i * 160;g.strokeStyle = INK;g.lineWidth = 4;g.strokeRect(50, y - 60, 140, 120);for (let k = 0; k < (i === 2 ? 5 : 12); k++) circle(g, i === 0 ? 72 + (k % 4) * 32 : 70 + ((k * 37) % 110), i === 0 ? y - 40 + Math.floor(k / 4) * 34 : y - 45 + ((k * 53) % 100), 12, HUES[i + 1]);words(g, s, 340, y, 40); }); },
    (g, w, h) => { frame(g, w, h, 'Parts of a plant', HUES[2]);g.strokeStyle = '#3f8a3a';g.lineWidth = 12;g.beginPath();g.moveTo(w / 2, 560);g.lineTo(w / 2, 280);g.stroke();circle(g, w / 2, 250, 55, HUES[5]);circle(g, w / 2, 250, 22, HUES[0]);g.fillStyle = '#56a84b';g.beginPath();g.ellipse(w / 2 - 70, 420, 70, 28, -0.5, 0, Math.PI * 2);g.fill();g.strokeStyle = '#8a6440';g.lineWidth = 5;for (const dx of [-50, -15, 20, 55]) { g.beginPath();g.moveTo(w / 2, 560);g.lineTo(w / 2 + dx, 650);g.stroke(); }words(g, 'flower', 400, 250, 26);words(g, 'leaf', 110, 470, 26);words(g, 'roots', 400, 640, 26); },
    (g, w, h) => { frame(g, w, h, 'Magnets', HUES[3]);box(g, 70, 240, 170, 90, HUES[3], 'N', 44);box(g, 240, 240, 170, 90, HUES[1], 'S', 44);box(g, 70, 420, 170, 90, HUES[3], 'N', 44);box(g, 270, 420, 170, 90, HUES[3], 'N', 44);words(g, 'Opposites attract', w / 2, 370, 28);words(g, 'Alike push apart', w / 2, 550, 28); },
    (g, w, h) => { frame(g, w, h, 'Be a scientist', HUES[4]);list(g, ['Ask a question', 'Guess an answer', 'Test it', 'Look closely', 'Share what you found'], 210, 95, 34, w); },
    (g, w, h) => { frame(g, w, h, 'Light', HUES[5]);circle(g, 120, 330, 70, '#f2b632');for (let i = 0; i < 6; i++) { g.fillStyle = HUES[i % HUES.length];g.beginPath();g.moveTo(230, 330);g.lineTo(470, 230 + i * 40);g.lineTo(470, 250 + i * 40);g.fill(); }words(g, 'White light is', w / 2, 560, 32);words(g, 'every colour together', w / 2, 605, 32); },
  ],
  coding: [
    (g, w, h) => { frame(g, w, h, 'Binary', HUES[1]);g.textAlign = 'left';for (let n = 0; n < 8; n++) { const y = 180 + n * 62;words(g, String(n), 120, y, 34, HUES[n % HUES.length], 700);words(g, n.toString(2).padStart(3, '0'), 330, y, 38, INK, 700); } },
    (g, w, h) => { frame(g, w, h, 'If this, then that', HUES[0]);box(g, 156, 170, 200, 70, HUES[2], 'Start', 30);g.fillStyle = HUES[5];g.beginPath();g.moveTo(w / 2, 300);g.lineTo(w / 2 + 130, 380);g.lineTo(w / 2, 460);g.lineTo(w / 2 - 130, 380);g.fill();words(g, 'raining?', w / 2, 380, 30, INK, 700);arrow(g, w / 2, 240, w / 2, 298);box(g, 30, 540, 180, 70, HUES[1], 'umbrella', 26);box(g, 300, 540, 180, 70, HUES[3], 'sunhat', 26);arrow(g, w / 2 - 90, 430, 140, 535);arrow(g, w / 2 + 90, 430, 380, 535);words(g, 'yes', 135, 470, 24);words(g, 'no', 395, 470, 24); },
    (g, w, h) => { frame(g, w, h, 'Loops', HUES[2]);g.strokeStyle = HUES[2];g.lineWidth = 10;g.beginPath();g.arc(w / 2, 360, 140, 0.3, Math.PI * 2 - 0.1);g.stroke();arrow(g, w / 2 + 134, 380, w / 2 + 130, 410);words(g, 'repeat', w / 2, 340, 44, INK, 700);words(g, '10 times', w / 2, 395, 34);words(g, 'Do it again, the same way', w / 2, 600, 28); },
    (g, w, h) => { frame(g, w, h, 'Variables', HUES[4]);[['name', '"Ada"'], ['age', '12'], ['score', '99']].forEach(([n, v], i) => { const y = 230 + i * 150;box(g, 60, y, 180, 100, HUES[i], v, 34);words(g, n, 370, y + 50, 38, INK, 700); });words(g, 'A box with a label', w / 2, 670, 28); },
    (g, w, h) => { frame(g, w, h, 'Debugging', HUES[3]);list(g, ['Read the error', 'Find the line', 'Change one thing', 'Run it again', 'Celebrate!'], 210, 95, 36, w); },
    (g, w, h) => { frame(g, w, h, 'Code is a recipe', HUES[6]);g.fillStyle = '#1f2630';g.fillRect(40, 170, w - 80, 420);g.font = `600 30px Menlo, Consolas, monospace`;g.textAlign = 'left';g.textBaseline = 'middle';[['#c792ea', 'for'], ['#82aaff', '  stir()'], ['#c792ea', 'if'], ['#82aaff', '  taste()'], ['#ffcb6b', 'serve()']].forEach(([c, t], i) => { g.fillStyle = c;g.fillText(t, 70, 220 + i * 70); }); },
  ],
  languages: [
    (g, w, h) => { frame(g, w, h, 'A B C', HUES[0]);g.textAlign = 'center';g.textBaseline = 'middle';'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach((c, i) => { const x = 70 + (i % 5) * 93, y = 190 + Math.floor(i / 5) * 92;g.fillStyle = HUES[i % HUES.length];g.font = `800 58px ${SANS}`;g.fillText(c, x, y); }); },
    (g, w, h) => { frame(g, w, h, 'Hello!', HUES[1]);['Hello', 'Hola', 'Bonjour', 'Olá', 'Hallo', 'Ciao', 'Hej'].forEach((t, i) => words(g, t, w / 2, 190 + i * 72, 40, HUES[i % HUES.length], 700)); },
    (g, w, h) => { frame(g, w, h, 'Parts of speech', HUES[2]);[['noun', 'a cat'], ['verb', 'runs'], ['adjective', 'quick'], ['adverb', 'quickly']].forEach(([a, b], i) => { box(g, 40, 180 + i * 120, 200, 80, HUES[i], a, 28);words(g, b, 370, 220 + i * 120, 34); }); },
    (g, w, h) => { frame(g, w, h, 'Punctuation', HUES[3]);[['.', 'full stop'], [',', 'comma'], ['?', 'question mark'], ['!', 'exclamation']].forEach(([a, b], i) => { words(g, a, 100, 210 + i * 120, 80, HUES[i], 800);words(g, b, 320, 215 + i * 120, 32); }); },
    (g, w, h) => { frame(g, w, h, 'Vowels', HUES[4]);'AEIOU'.split('').forEach((c, i) => { circle(g, 90 + i * 83, 360, 38, HUES[i]);words(g, c, 90 + i * 83, 362, 44, '#fff', 800); });words(g, 'Every word needs one', w / 2, 560, 30); },
    (g, w, h) => { frame(g, w, h, 'Read, write, speak, listen', HUES[5]);['Read', 'Write', 'Speak', 'Listen'].forEach((t, i) => box(g, 60 + (i % 2) * 205, 220 + Math.floor(i / 2) * 210, 185, 180, HUES[i + 1], t, 34)); },
  ],
  art: [
    (g, w, h) => { frame(g, w, h, 'Colour wheel', HUES[0]);for (let i = 0; i < 12; i++) { g.fillStyle = `hsl(${i * 30}, 70%, 55%)`;g.beginPath();g.moveTo(w / 2, 400);g.arc(w / 2, 400, 190, (i * Math.PI) / 6, ((i + 1) * Math.PI) / 6);g.closePath();g.fill(); }circle(g, w / 2, 400, 70, PAPER); },
    (g, w, h) => { frame(g, w, h, 'Primary colours', HUES[3]);circle(g, 180, 330, 110, 'rgba(220,40,50,0.8)');circle(g, 330, 330, 110, 'rgba(40,90,200,0.8)');circle(g, 255, 460, 110, 'rgba(240,200,40,0.8)'); },
    (g, w, h) => { frame(g, w, h, 'Lines', HUES[1]);g.strokeStyle = INK;g.lineWidth = 6;g.beginPath();g.moveTo(60, 220);g.lineTo(450, 220);g.stroke();g.beginPath();for (let x = 60; x <= 450; x += 10) g.lineTo(x, 330 + Math.sin(x / 20) * 30);g.stroke();g.beginPath();for (let i = 0; i < 9; i++) g.lineTo(60 + i * 49, i % 2 ? 420 : 480);g.stroke();g.setLineDash([18, 14]);g.beginPath();g.moveTo(60, 580);g.lineTo(450, 580);g.stroke();g.setLineDash([]); },
    (g, w, h) => { frame(g, w, h, 'Warm and cool', HUES[0]);['#d4464f', '#e5823a', '#e9b93a'].forEach((c, i) => box(g, 50, 180 + i * 140, 190, 120, c));['#2f7fbf', '#45a05a', '#8a63c2'].forEach((c, i) => box(g, 270, 180 + i * 140, 190, 120, c));words(g, 'warm', 145, 640, 30);words(g, 'cool', 365, 640, 30); },
    (g, w, h) => { frame(g, w, h, 'Look closely', HUES[6]);circle(g, 220, 340, 120, '#ffffff');g.strokeStyle = INK;g.lineWidth = 14;g.beginPath();g.arc(220, 340, 120, 0, Math.PI * 2);g.stroke();g.beginPath();g.moveTo(305, 425);g.lineTo(420, 540);g.stroke();words(g, 'Draw what you see', w / 2, 630, 30); },
    (g, w, h) => { frame(g, w, h, 'Art is everywhere', HUES[4]);for (let i = 0; i < 14; i++) { g.fillStyle = HUES[i % HUES.length];g.beginPath();g.ellipse(80 + ((i * 97) % 360), 200 + ((i * 61) % 400), 40 + (i % 3) * 14, 24 + (i % 4) * 10, i, 0, Math.PI * 2);g.fill(); } },
  ],
};

function drawPoster(g: G, theme: PosterTheme, index: number, w: number, h: number) {
  const set = DRAW[theme];
  set[index % set.length](g, w, h);
}
