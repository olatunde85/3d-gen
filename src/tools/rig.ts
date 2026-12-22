/**
 * The Rig your character page: a humanlike model without a skeleton, given Ara's. The visitor checks eight points Ara
 * guesses (chin, groin, elbows, wrists, knees) and moves any that are off with a click; the rigger (core/rigger) then
 * places Ara's skeleton and copies its body's skin weights onto the model. The rigged model plays Ara's animations at
 * once, downloads as a GLB, or goes on to Animate your character. Everything runs in the browser.
 */
import { count, startUsage } from '../core/usage';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { siteMenu } from '../landing/nav';
import { AssetLibrary, fetchSource } from '../core/assets';
import { clipById } from '../core/anim/clips';
import type { Marks, Template } from '../core/rigger/fit';
import { centre, guessMarks, MARK_KEYS, plainMeshes, pointsOf, rigMeshes, standUp, templateOf, templateParams } from '../three/rigger/model';
import type { Character } from '../core/human';
import { Engine } from '../app/engine';
import { Viewer } from '../app/viewer';
import { readAnimationFile } from '../three/packs/build';
import { chooseFiles, dropTarget, ext, openModel, saveFile, stageControls } from './stage';
import { handOff, takeHandoff } from './handoff';

siteMenu();
startUsage('rig');

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const BASE = import.meta.env.BASE_URL;
const assetsUrl = new URL(`${BASE}assets/`, location.href).href;
const lib = await new AssetLibrary(fetchSource(assetsUrl)).initCatalog();
const engine = new Engine(lib, assetsUrl);
const viewer = new Viewer($<HTMLCanvasElement>('cv-view'), (f) => lib.textureUrl(f));

const whoCard = $<HTMLDivElement>('cv-who'), status = $<HTMLParagraphElement>('cv-dl-status'), rigButton = $<HTMLButtonElement>('rg-rig');
const tag = $<HTMLParagraphElement>('cv-tag'), hint = $<HTMLDivElement>('cv-empty'), bar = $<HTMLDivElement>('cv-bar');
const markCanvas = $<HTMLCanvasElement>('rg-view'), viewCanvas = $<HTMLCanvasElement>('cv-view');
const say = (text: string, error = false) => { status.textContent = text;status.classList.toggle('error', error); };

// --- The marking stage: the model as loaded, with the marks on it ------------------------------------------------

const renderer = new THREE.WebGLRenderer({ canvas: markCanvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xffffff, 0x404050, 2.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(1, 2, 3);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 1000);
const controls = new OrbitControls(camera, markCanvas);
controls.enableDamping = true;
/** Turns and stands the model up: what is marked and rigged is the model as this shows it. */
const pivot = new THREE.Group();
scene.add(pivot);
function resize() {
  const w = markCanvas.clientWidth, h = markCanvas.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(markCanvas);
renderer.setAnimationLoop(() => { controls.update();renderer.render(scene, camera); });

const KEYS = MARK_KEYS;
type Key = typeof KEYS[number];
const LABELS: Record<Key, string> = { chin: 'Chin', groin: 'Groin', leftElbow: 'Left elbow', rightElbow: 'Right elbow', leftWrist: 'Left wrist', rightWrist: 'Right wrist', leftKnee: 'Left knee', rightKnee: 'Right knee' };
/** Where each point goes, said under the view for the chosen one. */
const WHERE: Record<Key, string> = { chin: 'the bottom of the chin', groin: 'where the legs meet, on the body under loose clothes', leftElbow: 'the middle of the elbow', rightElbow: 'the middle of the elbow', leftWrist: 'the middle of the wrist', rightWrist: 'the middle of the wrist', leftKnee: 'the middle of the knee', rightKnee: 'the middle of the knee' };
const COLOURS: Record<Key, number> = { chin: 0xfbbf24, groin: 0xf472b6, leftElbow: 0x60a5fa, rightElbow: 0x34d399, leftWrist: 0x60a5fa, rightWrist: 0x34d399, leftKnee: 0x60a5fa, rightKnee: 0x34d399 };

/** The model: its name, the files it came in, its meshes and its height. */
let model: { name: string; files: File[]; meshes: THREE.Mesh[]; height: number } | undefined;
const marks = new Map<Key, THREE.Vector3>(), moved = new Set<Key>();
let current: Key = 'chin';
const dots = new Map<Key, THREE.Mesh>();
for (const k of KEYS) {
  const dot = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: COLOURS[k], depthTest: false, transparent: true }));
  dot.renderOrder = 10;
  dot.visible = false;
  dots.set(k, dot);
  scene.add(dot);
}

const list = $<HTMLOListElement>('rg-marks');
function renderMarks() {
  list.replaceChildren(...KEYS.map((k) => {
    const li = document.createElement('li');
    const b = Object.assign(document.createElement('button'), { type: 'button' });
    b.setAttribute('aria-pressed', String(k === current));
    b.style.setProperty('--dot', `#${COLOURS[k].toString(16).padStart(6, '0')}`);
    b.append(Object.assign(document.createElement('span'), { textContent: LABELS[k] }), Object.assign(document.createElement('small'), { textContent: moved.has(k) ? 'Placed' : 'Guessed' }));
    b.addEventListener('click', () => { current = k;renderMarks(); });
    li.append(b);
    return li;
  }));
  const size = (model?.height ?? 1.7) * 0.014;
  for (const [k, dot] of dots) {
    const p = marks.get(k);
    dot.visible = !!p && !markCanvas.hidden;
    if (p) dot.position.copy(p);
    dot.scale.setScalar(k === current ? size * 1.7 : size);
    (dot.material as THREE.MeshBasicMaterial).opacity = k === current ? 1 : 0.75;
  }
  tag.textContent = model && !markCanvas.hidden ? `Drag a point to move it · ${LABELS[current]}: ${WHERE[current]}` : '';
}

/** The model's vertices in the marking scene, as one list. */
const points = () => pointsOf(model!.meshes);

const raycaster = new THREE.Raycaster();
/** The middle of the model along a ray: halfway between where it goes in and where it comes out. */
function middleAlong(origin: THREE.Vector3, dir: THREE.Vector3): THREE.Vector3 | undefined {
  raycaster.set(origin, dir);
  const hits = raycaster.intersectObjects(model!.meshes, false);
  if (!hits.length) return undefined;
  const near = hits[0], far = hits.find((h) => h.distance > near.distance + model!.height * 0.002);
  return far ? near.point.clone().lerp(far.point, 0.5) : near.point.clone().addScaledVector(dir, model!.height * 0.03);
}

/** Ara's guess at each mark from the model's shape. */
function guess() {
  if (!model) return;
  const g = guessMarks(points(), model.height);
  marks.clear();moved.clear();
  for (const k of KEYS) marks.set(k, new THREE.Vector3(...g[k]));
  current = 'chin';
  renderMarks();
}

// Marks are dragged: grab a dot and slide it over the model; it stays in the middle of the body along the line of
// sight. A click on the model (not a drag) moves the chosen mark there. The camera turns only when no dot is held.
const toNdc = (e: PointerEvent) => { const r = markCanvas.getBoundingClientRect();return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); };
/** The dot under the pointer, if any: the nearest on screen within a finger's reach. */
function dotAt(e: PointerEvent): Key | undefined {
  const r = markCanvas.getBoundingClientRect(), reach = e.pointerType === 'touch' ? 24 : 14;
  let best: Key | undefined, bestD = reach;
  for (const k of KEYS) {
    const p = marks.get(k);
    if (!p) continue;
    const s = p.clone().project(camera), d = Math.hypot((s.x + 1) / 2 * r.width + r.left - e.clientX, (1 - s.y) / 2 * r.height + r.top - e.clientY);
    if (d < bestD) { bestD = d;best = k; }
  }
  return best;
}
/** Where the pointer puts a mark: the middle of the body under it, or, off the body, the same depth as before. */
function markAt(e: PointerEvent, k: Key): THREE.Vector3 | undefined {
  raycaster.setFromCamera(toNdc(e), camera);
  const at = middleAlong(raycaster.ray.origin.clone(), raycaster.ray.direction.clone());
  if (at || !marks.has(k)) return at;
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), marks.get(k)!);
  return raycaster.ray.intersectPlane(plane, new THREE.Vector3()) ?? undefined;
}
function setMark(k: Key, at: THREE.Vector3) { marks.set(k, at);moved.add(k); }
let held: Key | undefined, down: { x: number; y: number } | undefined;
// In the capture phase, so a held dot keeps the camera still.
markCanvas.addEventListener('pointerdown', (e) => {
  if (!model || e.button > 0) return;
  down = { x: e.clientX, y: e.clientY };
  held = dotAt(e);
  if (!held) return;
  e.stopImmediatePropagation();
  markCanvas.setPointerCapture(e.pointerId);
  current = held;markCanvas.style.cursor = 'grabbing';
  renderMarks();
}, { capture: true });
markCanvas.addEventListener('pointermove', (e) => {
  if (!model) return;
  if (!held) { markCanvas.style.cursor = e.buttons ? '' : dotAt(e) ? 'grab' : 'crosshair';return; }
  e.stopImmediatePropagation();
  const at = markAt(e, held);
  if (at) { setMark(held, at);renderMarks(); }
}, { capture: true });
markCanvas.addEventListener('pointerup', (e) => {
  if (!model || !down) return;
  const click = Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 5;
  if (held) { e.stopImmediatePropagation();markCanvas.releasePointerCapture(e.pointerId);held = undefined;markCanvas.style.cursor = 'grab';down = undefined;renderMarks();return; }
  down = undefined;
  if (!click) return;
  // A click places the chosen mark only on the body.
  raycaster.setFromCamera(toNdc(e), camera);
  const at = middleAlong(raycaster.ray.origin.clone(), raycaster.ray.direction.clone());
  if (at) { setMark(current, at);renderMarks(); }
}, { capture: true });
$('rg-guess').addEventListener('click', guess);

// --- Opening a model ---------------------------------------------------------------------------------------------

/** Waits for the meshes' textures to load and leaves out any that have no picture (a file that names pictures on its
 *  maker's computer, which aren't here): a rigged GLB can't be written with them. Returns how many were left out. */
async function dropMissingTextures(meshes: THREE.Mesh[]): Promise<number> {
  let dropped = 0;
  for (const mat of new Set(meshes.flatMap((m) => [m.material].flat()))) {
    const slots = mat as unknown as Record<string, THREE.Texture | null>;
    for (const key of Object.keys(slots)) {
      const tex = slots[key];
      if (!tex?.isTexture) continue;
      const img = tex.image as (HTMLImageElement & { data?: unknown }) | undefined;
      if (img instanceof HTMLImageElement && !img.complete) await new Promise((r) => { img.addEventListener('load', r, { once: true });img.addEventListener('error', r, { once: true });setTimeout(r, 8000); });
      if (img && ((img.naturalWidth ?? img.width) > 0 || img.data)) continue;
      slots[key] = null;mat.needsUpdate = true;dropped++;
    }
  }
  return dropped;
}

function showWho(w: { name: string; note?: string; error?: string; animate?: File[]; again?: File[] }) {
  const face = Object.assign(document.createElement('span'), { className: 'cv-badge', textContent: w.error && !w.animate ? '!' : w.name.includes('.') ? ext(w.name) : '' });
  const text = document.createElement('div');
  const note = Object.assign(document.createElement('small'), { textContent: w.error ?? w.note ?? '' });
  note.classList.toggle('error', !!w.error);
  text.append(Object.assign(document.createElement('b'), { textContent: w.name }), note);
  whoCard.replaceChildren(face, text);
  if (w.animate) {
    const files = w.animate, go = Object.assign(document.createElement('button'), { type: 'button', className: 'cv-change', textContent: 'Animate it' });
    go.addEventListener('click', () => void handOff(files, '../animate-your-character/?rigged'));
    whoCard.append(go);
  }
  if (w.again) {
    const files = w.again, go = Object.assign(document.createElement('button'), { type: 'button', className: 'cv-change', textContent: 'Rig it again' });
    go.title = 'Replace its skeleton with Ara’s';
    go.addEventListener('click', () => void open(files, true));
    whoCard.append(go);
  }
  whoCard.classList.toggle('warn', !!(w.animate || w.again));
}

/** Frames the model as it stands, and guesses its marks again. */
function place(H: number) {
  model!.height = H;
  controls.target.set(0, H * 0.5, 0);
  camera.position.set(0, H * 0.55, H * 2.6);
  camera.near = H * 0.01;camera.far = H * 50;camera.updateProjectionMatrix();
  guess();
}
function turn(by: number) { if (!model) return;pivot.rotation.y += by;place(centre(pivot)); }
$('rg-left').addEventListener('click', () => turn(Math.PI / 2));
$('rg-right').addEventListener('click', () => turn(-Math.PI / 2));

/** Opens a model to rig. One that is rigged already opens only when `again` is set: its skeleton and weights are left
 *  out and it is rigged as if it had none, as it stands in its bind pose. */
async function open(files: File[], again = false) {
  const file = files.find((f) => ['glb', 'gltf', 'fbx', 'vrm'].includes(ext(f.name)));
  if (!file) return showWho({ name: 'No model', error: 'Choose a GLB, glTF or FBX file.' });
  showWho({ name: file.name, note: 'Reading…' });
  try {
    const beside = new Map(await Promise.all(files.filter((f) => f !== file).map(async (f) => [f.name.toLowerCase(), new Uint8Array(await f.arrayBuffer())] as [string, Uint8Array])));
    const read = await readAnimationFile(new Uint8Array(await file.arrayBuffer()), file.name, { files: beside });
    if ('bvh' in read) throw Error('That is an animation, not a model.');
    const { meshes, skinned } = plainMeshes(read.root);
    if (skinned && !again) return showWho({ name: file.name, error: 'It’s rigged already, so it can be animated as it is. Rig it again to give it Ara’s skeleton instead.', animate: files, again: files });
    if (!meshes.length) throw Error('There is no mesh in this file.');
    const root = new THREE.Group();
    for (const m of meshes) root.add(m);
    // Both sides take clicks while marking; the rigged model keeps each material's own.
    for (const m of meshes) for (const mat of [m.material].flat()) { mat.userData.side ??= mat.side;mat.side = THREE.DoubleSide; }
    const missing = await dropMissingTextures(meshes);
    pivot.clear();pivot.add(root);
    model = { name: file.name, files, meshes, height: 1 };
    const tris = meshes.reduce((n, m) => n + (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3, 0);
    showWho({ name: file.name, note: `${meshes.length} mesh${meshes.length === 1 ? '' : 'es'} · ${Math.round(tris).toLocaleString()} triangles${missing ? ` · ${missing} texture${missing === 1 ? '' : 's'} missing (drop the pictures with the model)` : ''}` });
    showMarking();
    place(standUp(pivot, meshes));
    $('rg-turn').hidden = false;
    hint.hidden = true;
    rigButton.disabled = false;
    say('');
  } catch (error) { showWho({ name: file.name, error: (error as Error).message }); }
}

// --- Rigging -----------------------------------------------------------------------------------------------------

/** Ara's bare bodies (a man's and a woman's) in a rest pose, as rigging templates, built once. */
const templates = new Map<string, Promise<Template>>();
function template(restPose: 'A' | 'T', gender: number): Promise<Template> {
  const key = `${restPose}${gender}`;
  if (!templates.has(key)) templates.set(key, engine.build(templateParams(restPose, gender)).then(templateOf));
  return templates.get(key)!;
}

let rigged: File | undefined;

async function rig() {
  if (!model) return;
  rigButton.disabled = true;
  try {
    const m = Object.fromEntries(KEYS.map((k) => [k, marks.get(k)!.toArray()])) as unknown as Marks;
    const { root, fit } = await rigMeshes(model.meshes, m, model.height, async (pose) => {
      say('Preparing Ara’s bodies…');
      const bodies = [await template(pose, 1), await template(pose, 0)];
      say('Placing the skeleton and copying the weights…');
      await new Promise((r) => setTimeout(r, 30));
      return bodies;
    }, model.name.replace(/\.[^.]+$/, ''));
    const pose = fit.restPose;
    say('Writing the rigged model…');
    await dropMissingTextures(model.meshes);
    const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
    const glb = await new GLTFExporter().parseAsync(root, { binary: true }) as ArrayBuffer;
    rigged = new File([glb], `${root.name}-rigged.glb`, { type: 'model/gltf-binary' });

    // It opens as any rigged model does, and plays.
    const opened = await openModel([rigged], engine, lib, (label) => say(label));
    showPreview(opened.ch);
    say(`Rigged: ${fit.bones.length} bones, ${pose}-pose. Try the animations; if a part moves wrongly, adjust its marks and rig again.`);
  } catch (error) { say((error as Error).message, true);count('tool.failed', 'rig'); }
  rigButton.disabled = false;
}
rigButton.addEventListener('click', () => void rig());

// --- Before and after: marking, then the rigged model moving -----------------------------------------------------

const TRY = ['walk', 'run', 'wave', 'squat', 'punch_combo', 'sit_idle'];
const tryRow = $<HTMLDivElement>('rg-try');
tryRow.replaceChildren(...TRY.map((id) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'cv-change', textContent: clipById.get(id)!.name.replace(/ \(.*\)$/, '') });
  b.dataset.clip = id;
  b.addEventListener('click', () => play(id));
  return b;
}));
function play(id: string) {
  viewer.play(clipById.get(id) ?? null);
  for (const b of tryRow.querySelectorAll<HTMLButtonElement>('button')) b.setAttribute('aria-pressed', String(b.dataset.clip === id));
  tag.textContent = `${clipById.get(id)!.name} on ${model?.name ?? ''}`;
}

function showMarking() {
  markCanvas.hidden = false;viewCanvas.hidden = true;
  tryRow.hidden = true;bar.hidden = true;$('cv-skeleton').hidden = true;
  $('rg-after').hidden = true;rigButton.hidden = false;
  controls.enabled = true;
  renderMarks();
}
function showPreview(ch: Character) {
  markCanvas.hidden = true;viewCanvas.hidden = false;
  controls.enabled = false;
  viewer.show(ch);
  play('walk');
  tryRow.hidden = false;bar.hidden = false;$('cv-skeleton').hidden = false;
  $('rg-after').hidden = false;rigButton.hidden = true;
  renderMarks();
}
$('rg-back').addEventListener('click', showMarking);
$('rg-save').addEventListener('click', async () => { if (rigged) { say(saveFile({ name: rigged.name, mime: rigged.type, data: new Uint8Array(await rigged.arrayBuffer()) }));count('tool.download', 'rig'); } });
$('rg-animate').addEventListener('click', () => { if (rigged) void handOff([rigged], '../animate-your-character/?rigged'); });

stageControls(viewer, bar, $('cv-progress'), $('cv-time'), $('cv-skeleton'));
dropTarget($('cv-model-drop'), (files) => void open(files));
dropTarget($('cv-stage'), (files) => void open(files));
chooseFiles($('cv-model-file'), (files) => void open(files));
if (matchMedia('(pointer: coarse)').matches) hint.textContent = 'Choose a model to rig';
showWho({ name: 'No model yet', note: 'A humanlike model standing in a T-pose or A-pose' });
renderMarks();
// A model sent here from another tools page (it had no skeleton, or one Ara can't read) opens at once, ready to rig.
void takeHandoff().then((files) => { if (files) void open(files, true); });
// For the page checks on the dev server: where a mark's dot is on screen.
if (import.meta.env.DEV) {
  Object.assign(window, {
    __rgDot: (k: Key) => { const p = marks.get(k)!.clone().project(camera), r = markCanvas.getBoundingClientRect();return { x: Math.round((p.x + 1) / 2 * r.width + r.left), y: Math.round((1 - p.y) / 2 * r.height + r.top) }; },
  });
}
