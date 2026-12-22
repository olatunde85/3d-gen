/**
 * The GLB ↔ FBX page: a rigged character from another tool, with its own animations, written in the other format.
 * It is the builder's own pipeline: the model is opened as the builder opens one, its animations are read from the
 * same file as animation files are (a content pack kept on this page only), and the download is the builder's export.
 * Everything runs in the browser.
 */
import { count, startUsage } from '../core/usage';
import { siteMenu } from '../landing/nav';
import { AssetLibrary, fetchSource } from '../core/assets';
import { clipById } from '../core/anim/clips';
import { registerPack, unregisterPack, type Pack } from '../core/packs';
import { DEFAULT_EXPORT, type ExportSettings } from '../export/plan';
import { Engine } from '../app/engine';
import { Viewer } from '../app/viewer';
import { convertFiles } from '../app/packs/store';
import { choice, chooseFiles, dropTarget, ext, MODEL_TYPES, openModel as readModel, rigInstead, saveFile, stageControls, Unrigged } from './stage';
import type { Character } from '../core/human';

siteMenu();
startUsage('convert');

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const assetsUrl = new URL(`${import.meta.env.BASE_URL}assets/`, location.href).href;
const lib = await new AssetLibrary(fetchSource(assetsUrl)).initCatalog();
const engine = new Engine(lib, assetsUrl);
const viewer = new Viewer($<HTMLCanvasElement>('cv-view'), (f) => lib.textureUrl(f));

/** The character, its name for the download button, and its own animations (one pack, kept on this page only). */
let character: Character | undefined;
let label = '';
let pack: Pack | undefined;
let selected = '';
let busy = false;

const clipList = $<HTMLUListElement>('cv-clips'), animStatus = $<HTMLParagraphElement>('cv-anim-status'), animNotes = $<HTMLUListElement>('cv-anim-notes');
const whoCard = $<HTMLDivElement>('cv-who'), download = $<HTMLButtonElement>('cv-download'), dlStatus = $<HTMLParagraphElement>('cv-dl-status');
const tag = $<HTMLParagraphElement>('cv-tag'), hint = $<HTMLDivElement>('cv-empty'), bar = $<HTMLDivElement>('cv-bar');
const separate = document.querySelector<HTMLInputElement>('input[name="cv-pack"][value="separate"]')!, root = $<HTMLInputElement>('cv-root');

const say = (el: HTMLElement, text: string, error = false) => { el.textContent = text;el.classList.toggle('error', error); };
const clipId = (id: string) => `${pack!.id}/${id}`;
/** Played when the character has no animations of its own, so it isn't frozen. */
const IDLE = clipById.get('idle') ?? null;

// --- The character and its animations ----------------------------------------------------------------------------

async function open(files: File[]) {
  const model = files.find((f) => MODEL_TYPES.includes(ext(f.name)));
  const name = model?.name ?? 'No model';
  if (pack) { unregisterPack(pack.id);pack = undefined; }
  character = undefined;selected = '';
  renderClips();say(animStatus, 'Reading its animations…');animNotes.replaceChildren();say(dlStatus, '');
  showWho({ name, note: 'Reading…' });update();
  try {
    const m = await readModel(files, engine, lib, (step) => showWho({ name, note: step }));
    showWho({ name: m.name, note: m.facts });
    character = m.ch;
    label = m.name;
    // The other format is the one to write.
    for (const input of document.querySelectorAll<HTMLInputElement>('input[name="cv-format"]')) input.checked = input.value === (ext(m.name) === 'fbx' ? 'glb' : 'fbx');
    viewer.show(m.ch);
    viewer.play(IDLE);
    update();
    await readAnimations(model!);
  } catch (error) { showWho({ name, error: (error as Error).message, ...(error instanceof Unrigged ? { rig: files } : {}) });say(animStatus, '');update(); }
}

/** Its own animations, read from the same file as animation files are. A VRM file holds none. */
async function readAnimations(model: File) {
  if (ext(model.name) === 'vrm') return say(animStatus, 'VRM files hold no animations: it downloads rigged, without any.');
  say(animStatus, 'Reading its animations…');
  try {
    const { pack: next, skipped } = await convertFiles([{ name: model.name, bytes: new Uint8Array(await model.arrayBuffer()) }], { name: model.name.replace(/\.[^.]+$/, '') });
    pack = next;
    registerPack(JSON.stringify(pack), { replace: true });
    say(animStatus, '');
    animNotes.replaceChildren(...skipped.map((s) => Object.assign(document.createElement('li'), { textContent: `Left out ${s.file}: ${s.reason}.` })));
    play(pack.animations![0].id);
  } catch {
    say(animStatus, 'It has no animations of its own: it downloads rigged, without any. Add some with Animate your character or Retarget animations.');
  }
  update();
}

function renderClips() {
  clipList.replaceChildren(...(pack?.animations ?? []).map((a) => {
    const li = document.createElement('li');
    li.classList.toggle('on', a.id === selected);
    const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'cv-clip', title: `Play ${a.name}` });
    btn.append(Object.assign(document.createElement('span'), { textContent: a.name }), Object.assign(document.createElement('small'), { textContent: `${a.motion.duration.toFixed(1)} s${a.motion.loop ? ' · loops' : ''}` }));
    btn.addEventListener('click', () => play(a.id));
    li.append(btn);
    return li;
  }));
}

function play(id: string) {
  selected = id;
  renderClips();
  if (character && pack) viewer.play(clipById.get(clipId(id)) ?? IDLE);
  update();
}

/** The character card: the model file's type, with what's known about it. */
function showWho(w: { name: string; note?: string; error?: string; rig?: File[] }) {
  const badge = Object.assign(document.createElement('span'), { className: 'cv-badge', textContent: w.error && !w.name.includes('.') ? '!' : ext(w.name) });
  const text = document.createElement('div');
  const note = Object.assign(document.createElement('small'), { textContent: w.error ?? w.note ?? '' });
  note.classList.toggle('error', !!w.error);
  text.append(Object.assign(document.createElement('b'), { textContent: w.name }), note);
  const parts: HTMLElement[] = [badge, text];
  const files = w.rig;
  if (files) {
    const rig = Object.assign(document.createElement('button'), { type: 'button', className: 'cv-change', textContent: 'Rig it with Ara' });
    rig.addEventListener('click', () => rigInstead(files));
    parts.push(rig);
  }
  whoCard.replaceChildren(...parts);
  whoCard.hidden = false;
  whoCard.classList.toggle('warn', !!files);
}

// --- Download ----------------------------------------------------------------------------------------------------

async function save() {
  if (!character || busy) return;
  busy = true;update();
  const clips = pack?.animations?.map((a) => clipId(a.id)) ?? [];
  const settings: ExportSettings = {
    ...DEFAULT_EXPORT, mode: clips.length ? 'animated' : 'rigged', format: choice('cv-format') as 'glb' | 'fbx', clips,
    packaging: clips.length ? choice('cv-pack') as 'embedded' | 'separate' : 'embedded', clipMesh: false, rootMotion: clips.length > 0 && root.checked,
  };
  try {
    say(dlStatus, saveFile(await engine.export(settings, undefined, (step) => say(dlStatus, step))));count('tool.download', `convert:${settings.format}`);
  } catch (error) { say(dlStatus, (error as Error).message, true);count('tool.failed', 'convert'); }
  busy = false;update();
}
download.addEventListener('click', () => void save());

// --- State on screen ---------------------------------------------------------------------------------------------

function update() {
  const count = pack?.animations?.length ?? 0, format = choice('cv-format').toUpperCase();
  download.disabled = !character || busy;
  download.textContent = busy ? 'Preparing…' : character ? `Download as ${format}${count ? ` with ${count} animation${count === 1 ? '' : 's'}` : ''}` : 'Add a character to download';
  // One file per animation and root motion are about animations.
  separate.disabled = root.disabled = !count;
  if (!count) { separate.checked = false;document.querySelector<HTMLInputElement>('input[name="cv-pack"][value="embedded"]')!.checked = true;root.checked = false; }
  hint.hidden = !!character;
  bar.hidden = !(character && pack && selected);
  const clip = pack && selected ? pack.animations!.find((a) => a.id === selected) : undefined;
  tag.replaceChildren(...(character ? clip ? [Object.assign(document.createElement('b'), { textContent: clip.name }), ` on ${label}`] : [label] : []));
}
for (const input of document.querySelectorAll<HTMLInputElement>('input[name="cv-format"]')) input.addEventListener('change', update);

stageControls(viewer, bar, $('cv-progress'), $('cv-time'), $('cv-skeleton'));

// --- Files in: choose or drop ------------------------------------------------------------------------------------

dropTarget($('cv-model-drop'), (files) => void open(files));
dropTarget($('cv-stage'), (files) => void open(files));
chooseFiles($('cv-model-file'), (files) => void open(files));
// Until a character is added, its card is left out and its animations' place says what goes there.
whoCard.hidden = true;
say(animStatus, 'Its own animations show here, to play and check before you download.');
update();
// Phones and tablets can't drop files.
if (matchMedia('(pointer: coarse)').matches) hint.textContent = 'Choose your rigged character to see it here';
