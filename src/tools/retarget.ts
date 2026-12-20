/**
 * The Retarget animations page: animation files (FBX, GLB, glTF, BVH) onto a rigged character from another tool, or
 * onto one of Ara's, previewed and downloaded as GLB or FBX. An Ara character stands on the stage from the start, so
 * animations play as soon as they're added. It is the builder's own pipeline: the animations become a
 * content pack (kept on this page only), the model is opened as the builder opens one, and the download is the
 * builder's export. Everything runs in the browser.
 */
import { siteMenu } from '../landing/nav';
import { AssetLibrary, fetchSource } from '../core/assets';
import { clipById } from '../core/anim/clips';
import { DEFAULT_PARAMS, PRESETS } from '../core/params';
import { registerPack, unregisterPack, type Pack } from '../core/packs';
import { DEFAULT_EXPORT, type ExportSettings } from '../export/plan';
import { ANIMATION_FILE_TYPES } from '../three/packs/build';
import { Engine } from '../app/engine';
import { Viewer } from '../app/viewer';
import { droppedFiles } from '../app/files';
import { convertFiles } from '../app/packs/store';
import { convertModel, registerTextures, SITE_MODEL_LIMIT } from '../app/characters/store';
import { presetSlug } from '../characters/slug';
import type { Character } from '../core/human';

siteMenu();

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const BASE = import.meta.env.BASE_URL;
const assetsUrl = new URL(`${BASE}assets/`, location.href).href;
const lib = await new AssetLibrary(fetchSource(assetsUrl)).initCatalog();
const engine = new Engine(lib, assetsUrl);
const viewer = new Viewer($<HTMLCanvasElement>('cv-view'), (f) => lib.textureUrl(f));

const MODEL_TYPES = ['glb', 'gltf', 'vrm', 'fbx'];
const ext = (name: string) => name.split('.').pop()!.toLowerCase();
const isAnimation = (f: File) => (ANIMATION_FILE_TYPES as readonly string[]).includes(ext(f.name));

/** The converted animations: one pack, kept on this page only. */
let pack: Pack | undefined;
/** The Ara character on the stage when the page opens. */
const FIRST = 'The Explorer';
/** Who they go on: a model file's character or an Ara preset, once built. */
let who: { label: string; fileStem: string } | undefined;
let character: Character | undefined;
let selected = '';
let busy = false;

const clipList = $<HTMLUListElement>('cv-clips'), animStatus = $<HTMLParagraphElement>('cv-anim-status'), animNotes = $<HTMLUListElement>('cv-anim-notes');
const whoCard = $<HTMLDivElement>('cv-who'), download = $<HTMLButtonElement>('cv-download'), dlStatus = $<HTMLParagraphElement>('cv-dl-status');
const tag = $<HTMLParagraphElement>('cv-tag'), hint = $<HTMLDivElement>('cv-empty'), bar = $<HTMLDivElement>('cv-bar');

const say = (el: HTMLElement, text: string, error = false) => { el.textContent = text;el.classList.toggle('error', error); };
const seconds = (s: number) => `${s.toFixed(1)} s`;
const clipId = (id: string) => `${pack!.id}/${id}`;
/** Played until there are animations, so the character on the stage is alive. */
const IDLE = clipById.get('idle') ?? null;

// --- Animations --------------------------------------------------------------------------------------------------

async function addAnimations(files: File[], folder?: string) {
  const usable = files.filter(isAnimation);
  if (!usable.length) return say(animStatus, 'Choose FBX, GLB, glTF or BVH animation files.', true);
  say(animStatus, 'Reading the files…');
  try {
    const bytes = await Promise.all(usable.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));
    const { pack: next, added, skipped } = await convertFiles(bytes, { into: pack, name: pack ? undefined : folder ?? 'My animations', progress: (done, total, label) => { if (done < total) say(animStatus, `Converting ${done + 1} of ${total}: ${label}`); } });
    pack = next;
    registerPack(JSON.stringify(pack), { replace: true });
    say(animStatus, '');
    animNotes.replaceChildren(...skipped.map((s) => Object.assign(document.createElement('li'), { textContent: `Skipped ${s.file}: ${s.reason}.` })));
    renderClips();
    if (added.length) play(added[0].id);
  } catch (error) { say(animStatus, (error as Error).message, true); }
  update();
}

function removeAnimation(id: string) {
  if (!pack) return;
  const left = pack.animations!.filter((a) => a.id !== id);
  if (!left.length) { unregisterPack(pack.id);pack = undefined;selected = '';viewer.play(IDLE); }
  else {
    pack = { ...pack, animations: left };
    registerPack(JSON.stringify(pack), { replace: true });
    if (selected === id) play(left[0].id);
  }
  renderClips();update();
}

function renderClips() {
  clipList.replaceChildren(...(pack?.animations ?? []).map((a) => {
    const li = document.createElement('li');
    li.classList.toggle('on', a.id === selected);
    const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'cv-clip', title: `Play ${a.name}` });
    btn.append(Object.assign(document.createElement('span'), { textContent: a.name }), Object.assign(document.createElement('small'), { textContent: `${seconds(a.motion.duration)}${a.motion.loop ? ' · loops' : ''}` }));
    btn.addEventListener('click', () => play(a.id));
    const x = Object.assign(document.createElement('button'), { type: 'button', className: 'cv-remove', textContent: '×', ariaLabel: `Remove ${a.name}` });
    x.addEventListener('click', () => removeAnimation(a.id));
    li.append(btn, x);
    return li;
  }));
}

function play(id: string) {
  selected = id;
  renderClips();
  if (character && pack) viewer.play(clipById.get(clipId(id)) ?? IDLE);
  update();
}

// --- Character ---------------------------------------------------------------------------------------------------

async function openModel(files: File[]) {
  const model = files.find((f) => MODEL_TYPES.includes(ext(f.name)));
  if (!model) return showWho({ name: 'No model', error: 'Choose a GLB, glTF, VRM or FBX file.' });
  if (model.size > SITE_MODEL_LIMIT) return showWho({ name: model.name, error: `${(model.size / 1e6).toFixed(0)} MB. The browser takes models up to ${SITE_MODEL_LIMIT / 1e6} MB; the command line takes bigger ones.` });
  showWho({ name: model.name, note: 'Reading…' });
  try {
    const beside = await Promise.all(files.filter((f) => f !== model).map(async (f) => [f.name.toLowerCase(), new Uint8Array(await f.arrayBuffer())] as [string, Uint8Array]));
    const result = await convertModel(`retarget-${Date.now().toString(36)}`, model.name, new Uint8Array(await model.arrayBuffer()), (label) => showWho({ name: model.name, note: label }), beside);
    registerTextures(lib, result.textures);
    const ch = await engine.use(result.character, result.textures);
    const r = result.report;
    showWho({ name: model.name, note: [`${(ch.height * 100).toFixed(0)} cm`, `${r.bones} bones`, r.faceShapes.length ? `${r.faceShapes.length} face shapes` : '', ...r.notes].filter(Boolean).join(' · ') });
    show(ch, model.name, model.name.replace(/\.[^.]+$/, ''));
  } catch (error) { showWho({ name: model.name, error: (error as Error).message }); }
}

const portrait = (name: string) => `${BASE}media/characters/${presetSlug(name)}.webp`;

/** The character card: an Ara character's portrait, or a model file's type, with what's known about it. */
function showWho(w: { name: string; preset?: boolean; note?: string; error?: string }) {
  const face = w.preset
    ? Object.assign(document.createElement('span'), { className: 'cv-face' })
    : Object.assign(document.createElement('span'), { className: 'cv-badge', textContent: w.error && !w.name.includes('.') ? '!' : ext(w.name) });
  if (w.preset) face.append(Object.assign(document.createElement('img'), { src: portrait(w.name), alt: '' }));
  const text = document.createElement('div');
  const note = Object.assign(document.createElement('small'), { textContent: w.error ?? w.note ?? '' });
  note.classList.toggle('error', !!w.error);
  text.append(Object.assign(document.createElement('b'), { textContent: w.name }), note);
  const change = Object.assign(document.createElement('button'), { type: 'button', className: 'cv-change', textContent: w.preset ? 'Change' : 'Ara characters' });
  change.addEventListener('click', openPicker);
  whoCard.replaceChildren(face, text, change);
}

async function buildPreset(name: string) {
  showWho({ name, preset: true, note: 'Building…' });
  try {
    const ch = await engine.build({ ...DEFAULT_PARAMS, ...PRESETS[name], name, detail: 'medium' });
    showWho({ name, preset: true, note: `Ara character · ${(ch.height * 100).toFixed(0)} cm` });
    show(ch, name, name.replace(/^The /, '').replace(/\s+/g, '_'));
  } catch (error) { showWho({ name, preset: true, error: (error as Error).message }); }
}

function show(ch: Character, label: string, fileStem: string) {
  character = ch;
  who = { label, fileStem };
  viewer.show(ch);
  viewer.play(pack && selected ? clipById.get(clipId(selected)) ?? IDLE : IDLE);
  update();
}

// The character browser: every Ara character, with a search.
const picker = $<HTMLDialogElement>('cv-picker'), presetGrid = $<HTMLDivElement>('cv-presets'), search = $<HTMLInputElement>('cv-search');
presetGrid.replaceChildren(...Object.keys(PRESETS).map((name) => {
  const b = Object.assign(document.createElement('button'), { type: 'button' });
  b.dataset.preset = name;
  b.append(Object.assign(document.createElement('img'), { src: portrait(name), alt: '', loading: 'lazy' }), Object.assign(document.createElement('span'), { textContent: name.replace(/^The /, '') }));
  b.addEventListener('click', () => { picker.close();void buildPreset(name); });
  return b;
}));
function openPicker() {
  for (const b of presetGrid.querySelectorAll<HTMLButtonElement>('button')) b.setAttribute('aria-pressed', String(b.dataset.preset === who?.label));
  search.value = '';filterPresets();
  picker.showModal();
  presetGrid.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ block: 'center' });
}
function filterPresets() {
  const q = search.value.trim().toLowerCase();
  let shown = 0;
  for (const b of presetGrid.querySelectorAll<HTMLButtonElement>('button')) { const on = b.dataset.preset!.toLowerCase().includes(q);b.hidden = !on;shown += +on; }
  $('cv-none').hidden = shown > 0;
}
search.addEventListener('input', filterPresets);
$('cv-picker-close').addEventListener('click', () => picker.close());
// A click on the backdrop closes it.
picker.addEventListener('click', (e) => { if (e.target === picker) picker.close(); });

// --- Download ----------------------------------------------------------------------------------------------------

const choice = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)!.value;

async function save() {
  if (!pack || !character || busy) return;
  busy = true;update();
  const settings: ExportSettings = {
    ...DEFAULT_EXPORT, mode: 'animated', format: choice('cv-format') as 'glb' | 'fbx', clips: pack.animations!.map((a) => clipId(a.id)),
    packaging: choice('cv-pack') as 'embedded' | 'separate', clipMesh: false, rootMotion: $<HTMLInputElement>('cv-root').checked,
  };
  try {
    const file = await engine.export(settings, undefined, (label) => say(dlStatus, label));
    const url = URL.createObjectURL(new Blob([file.data as BlobPart], { type: file.mime }));
    const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    say(dlStatus, `Downloaded ${file.name} (${(file.data.length / 1e6).toFixed(1)} MB).`);
  } catch (error) { say(dlStatus, (error as Error).message, true); }
  busy = false;update();
}
download.addEventListener('click', () => void save());

// --- State on screen ---------------------------------------------------------------------------------------------

function update() {
  const ready = !!pack && !!character;
  download.disabled = !ready || busy;
  const count = pack?.animations?.length ?? 0;
  download.textContent = busy ? 'Preparing…' : ready ? `Download ${count} animation${count === 1 ? '' : 's'} on ${who!.label}` : pack ? 'Download' : 'Add animations to download';
  hint.hidden = !!pack;
  bar.hidden = !(ready && selected);
  const clip = pack && selected ? pack.animations!.find((a) => a.id === selected) : undefined;
  tag.replaceChildren(...(character && who ? clip ? [Object.assign(document.createElement('b'), { textContent: clip.name }), ` on ${who.label}`] : [who.label] : []));
}

const progress = $<HTMLElement>('cv-progress'), time = $<HTMLSpanElement>('cv-time');
const tick = () => {
  const clip = viewer.playing;
  if (clip && !bar.hidden) { progress.style.width = `${(100 * viewer.clipTime) / clip.duration}%`;time.textContent = `${viewer.clipTime.toFixed(1)} / ${clip.duration.toFixed(1)} s`; }
  requestAnimationFrame(tick);
};
tick();

const skeleton = $<HTMLButtonElement>('cv-skeleton');
skeleton.addEventListener('click', () => { const on = skeleton.getAttribute('aria-pressed') !== 'true';skeleton.setAttribute('aria-pressed', String(on));viewer.setSkeleton(on); });

// --- Files in: choose or drop ------------------------------------------------------------------------------------

function dropTarget(el: HTMLElement, take: (files: File[], folder?: string) => void) {
  el.addEventListener('dragover', (e) => { e.preventDefault();el.classList.add('over'); });
  el.addEventListener('dragleave', () => el.classList.remove('over'));
  el.addEventListener('drop', async (e) => {
    e.preventDefault();el.classList.remove('over');
    const { files, folder } = await droppedFiles(e.dataTransfer!);
    take(files, folder);
  });
}
dropTarget($('cv-anim-drop'), (files, folder) => void addAnimations(files, folder));
dropTarget($('cv-stage'), (files, folder) => void addAnimations(files, folder));
dropTarget($('cv-model-drop'), (files) => void openModel(files));
$<HTMLInputElement>('cv-anim-files').addEventListener('change', (e) => { const input = e.target as HTMLInputElement;void addAnimations([...input.files!]);input.value = ''; });
$<HTMLInputElement>('cv-model-file').addEventListener('change', (e) => { const input = e.target as HTMLInputElement;void openModel([...input.files!]);input.value = ''; });
// Files dropped anywhere else on the page aren't opened by the browser in place of it.
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => e.preventDefault());
update();
// Phones and tablets can't drop files.
if (matchMedia('(pointer: coarse)').matches) hint.textContent = 'Add animations to see them on this character';
void buildPreset(FIRST);
