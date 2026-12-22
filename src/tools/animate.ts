/**
 * The Animate your character page: a rigged character from another tool with Ara's own animations and props,
 * previewed and downloaded as GLB or FBX. An Ara character stands in until one is dropped, so the animations can be
 * tried at once. It is the builder's pipeline: the model is opened and fitted with props as the builder opens an
 * imported character, and the download is the builder's export. Everything runs in the browser.
 */
import { count, startUsage } from '../core/usage';
import { siteMenu } from '../landing/nav';
import { AssetLibrary, fetchSource } from '../core/assets';
import { CLIPS, clipById, type Clip } from '../core/anim/clips';
import { animationMatches } from '../core/anim/groups';
import { DEFAULT_PARAMS, PRESETS } from '../core/params';
import { CARRIED, CARRY_LABELS, type CarryId } from '../core/props/carry';
import type { Equipment } from '../core/props/equip';
import { carryClip, WEAPON_IDLE } from '../core/props/showcase';
import { WEAPONS, WEAPON_LABELS, type WeaponId } from '../core/props/weapons';
import { DEFAULT_EXPORT, type ExportSettings } from '../export/plan';
import { Engine } from '../app/engine';
import { Viewer } from '../app/viewer';
import { presetSlug } from '../characters/slug';
import type { Character } from '../core/human';
import { choice, chooseFiles, dropTarget, ext, MODEL_TYPES, openModel, rigInstead, saveFile, stageControls, Unrigged, type OpenedModel } from './stage';
import { takeHandoff } from './handoff';

siteMenu();
startUsage('animate');

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const BASE = import.meta.env.BASE_URL;
const assetsUrl = new URL(`${BASE}assets/`, location.href).href;
const lib = await new AssetLibrary(fetchSource(assetsUrl)).initCatalog();
const engine = new Engine(lib, assetsUrl);
const viewer = new Viewer($<HTMLCanvasElement>('cv-view'), (f) => lib.textureUrl(f));

/** The Ara character that stands in until the visitor's own is dropped. */
const EXAMPLE = 'The Explorer';
/** The visitor's model, once opened; until then the example. */
let model: OpenedModel | undefined;
let character: Character | undefined;
/** Every carried item but the backpack, which is clothing fitted over Ara's own bodies (as in the builder). */
const CARRY_CHOICES = CARRIED.filter((c) => c !== 'backpack');
/** Ticked for the download, in list order. */
const picked = new Set(['idle', 'walk', 'run']);
let playing = 'idle';
let busy = false, exporting = false;
/** Counts builds, so only the latest one is shown. */
let builds = 0;

const whoCard = $<HTMLDivElement>('cv-who'), download = $<HTMLButtonElement>('cv-download'), dlStatus = $<HTMLParagraphElement>('cv-dl-status');
const tag = $<HTMLParagraphElement>('cv-tag'), hint = $<HTMLDivElement>('cv-empty'), bar = $<HTMLDivElement>('cv-bar');
const weapon = $<HTMLSelectElement>('an-weapon'), carry = $<HTMLSelectElement>('an-carry');
const vehicles = $<HTMLInputElement>('an-vehicles'), stageProps = $<HTMLInputElement>('an-stage'), root = $<HTMLInputElement>('cv-root');
const say = (el: HTMLElement, text: string, error = false) => { el.textContent = text;el.classList.toggle('error', error); };
const label = () => model?.name ?? EXAMPLE;

// --- Character ---------------------------------------------------------------------------------------------------

const equipment = (): Equipment => ({ weapon: weapon.value as WeaponId, carry: carry.value as CarryId, vehicle: vehicles.checked ? 'auto' : 'none' });

/** The character card: the example's portrait or the model file's type, with what's known about it. */
function showWho(w: { name: string; example?: boolean; note?: string; error?: string; rig?: File[] }) {
  const face = Object.assign(document.createElement('span'), { className: w.example ? 'cv-face' : 'cv-badge', textContent: w.example ? '' : MODEL_TYPES.includes(ext(w.name)) ? ext(w.name) : '!' });
  if (w.example) face.append(Object.assign(document.createElement('img'), { src: `${BASE}media/characters/${presetSlug(w.name)}.webp`, alt: '' }));
  const text = document.createElement('div');
  const note = Object.assign(document.createElement('small'), { textContent: w.error ?? w.note ?? '' });
  note.classList.toggle('error', !!w.error);
  text.append(Object.assign(document.createElement('b'), { textContent: w.name }), note);
  whoCard.replaceChildren(face, text);
  if (w.rig) {
    const files = w.rig, rig = Object.assign(document.createElement('button'), { type: 'button', className: 'cv-change', textContent: 'Rig it with Ara' });
    rig.addEventListener('click', () => rigInstead(files));
    whoCard.append(rig);
  }
  whoCard.classList.toggle('warn', !!w.rig);
}

/** Builds the character with the chosen props (the example, or the model as converted) and shows it. */
async function rebuild(then?: string) {
  const n = ++builds;
  busy = true;update();
  try {
    const ch = model
      ? await engine.use(model.base, [], equipment())
      : await engine.build({ ...DEFAULT_PARAMS, ...PRESETS[EXAMPLE], name: EXAMPLE, detail: 'medium', ...equipment() });
    if (n !== builds) return;
    if (!model) showWho({ name: EXAMPLE, example: true, note: 'An Ara character, until you drop yours in' });
    show(ch, then);
  } catch (error) {
    if (n === builds) showWho({ name: label(), example: !model, error: (error as Error).message });
  }
  if (n === builds) { busy = false;update(); }
}

async function openOwn(files: File[]) {
  const name = files.find((f) => MODEL_TYPES.includes(ext(f.name)))?.name ?? 'No model';
  const n = ++builds;
  busy = true;update();
  showWho({ name, note: 'Reading…' });
  try {
    const m = await openModel(files, engine, lib, (stage) => { if (n === builds) showWho({ name, note: stage }); }, equipment());
    if (n !== builds) return;
    model = m;
    showWho({ name: m.name, note: m.facts });
    hint.hidden = true;
    show(m.ch);
  } catch (error) {
    if (n !== builds) return;
    // The card says what went wrong (and offers the rigger for a model with no skeleton); the character on the stage
    // is still the one downloads use.
    showWho({ name, error: (error as Error).message, ...(error instanceof Unrigged ? { rig: files } : {}) });
    busy = false;update();
    return;
  }
  busy = false;update();
}

function show(ch: Character, then?: string) {
  character = ch;
  viewer.show(ch);
  play(then ?? playing);
}

// --- Animations --------------------------------------------------------------------------------------------------

const list = $<HTMLDivElement>('an-list'), search = $<HTMLInputElement>('an-search'), group = $<HTMLSelectElement>('an-group');
const CATEGORIES = [...new Set(CLIPS.map((c) => c.category))];
group.replaceChildren(
  new Option(`All animations (${CLIPS.length})`, ''),
  ...CATEGORIES.map((c) => new Option(`${c} (${CLIPS.filter((k) => k.category === c).length})`, c)),
);
const rows = new Map<string, HTMLDivElement>(), heads = new Map<string, HTMLHeadingElement>();
const duration = (c: Clip) => `${c.duration.toFixed(1)} s${c.loop ? ' · loops' : ''}`;
for (const cat of CATEGORIES) {
  const head = Object.assign(document.createElement('h3'), { className: 'an-head', textContent: cat });
  heads.set(cat, head);
  list.append(head);
  for (const c of CLIPS.filter((k) => k.category === cat)) {
    const row = Object.assign(document.createElement('div'), { className: 'an-row', role: 'listitem' });
    const tick = Object.assign(document.createElement('input'), { type: 'checkbox', checked: picked.has(c.id), ariaLabel: `Download ${c.name}` });
    tick.addEventListener('change', () => { if (tick.checked) picked.add(c.id);else picked.delete(c.id);update(); });
    const name = Object.assign(document.createElement('button'), { type: 'button', className: 'cv-clip', title: `Play ${c.name}` });
    name.append(Object.assign(document.createElement('span'), { textContent: c.name }), Object.assign(document.createElement('small'), { textContent: duration(c) }));
    name.addEventListener('click', () => play(c.id));
    row.append(tick, name);
    rows.set(c.id, row);
    list.append(row);
  }
}

function filter() {
  const q = search.value, cat = group.value;
  const shown = new Set<string>();
  for (const c of CLIPS) { const on = animationMatches(c, q, cat);rows.get(c.id)!.hidden = !on;if (on) shown.add(c.category); }
  for (const [cat, head] of heads) head.hidden = !shown.has(cat);
  $('an-none').hidden = shown.size > 0;
}
search.addEventListener('input', filter);
group.addEventListener('change', filter);
list.after(Object.assign(document.createElement('p'), { id: 'an-none', className: 'cv-hint', textContent: 'No animation by that name.', hidden: true }));

$('an-clear').addEventListener('click', () => {
  picked.clear();
  for (const row of rows.values()) row.querySelector('input')!.checked = false;
  update();
});

function play(id: string) {
  playing = id;
  rows.forEach((row, k) => row.classList.toggle('on', k === id));
  if (character) viewer.play(clipById.get(id) ?? null);
  update();
}

// --- Props -------------------------------------------------------------------------------------------------------

weapon.replaceChildren(...WEAPONS.map((w) => new Option(WEAPON_LABELS[w], w)));
carry.replaceChildren(...CARRY_CHOICES.map((c) => new Option(CARRY_LABELS[c], c)));
// A prop is shown off by the animation that uses it.
weapon.addEventListener('change', () => void rebuild(WEAPON_IDLE[weapon.value as WeaponId]));
carry.addEventListener('change', () => void rebuild(carryClip(carry.value as CarryId)));
vehicles.addEventListener('change', () => void rebuild());
stageProps.addEventListener('change', () => { viewer.stageProps = stageProps.checked; });
/** The Props step folds to one line saying what is chosen. */
function sumProps() {
  const held = [weapon, carry].filter((s) => s.value !== 'none').map((s) => s.selectedOptions[0].text);
  const extras = [vehicles.checked && 'vehicles', stageProps.checked && 'scenery'].filter(Boolean).join(' and ');
  $('an-props-sum').textContent = [held.length ? held.join(', ') : 'Nothing in hand', extras && `${extras[0].toUpperCase()}${extras.slice(1)}`].filter(Boolean).join(' · ');
}
for (const c of [weapon, carry, vehicles, stageProps]) c.addEventListener('change', sumProps);
sumProps();
root.addEventListener('change', () => { viewer.rootMotion = root.checked; });

// --- Download ----------------------------------------------------------------------------------------------------

async function save() {
  if (!character || busy || !picked.size) return;
  busy = exporting = true;update();
  const settings: ExportSettings = {
    ...DEFAULT_EXPORT, mode: 'animated', format: choice('cv-format') as 'glb' | 'fbx', clips: CLIPS.filter((c) => picked.has(c.id)).map((c) => c.id),
    packaging: choice('cv-pack') as 'embedded' | 'separate', clipMesh: false, rootMotion: root.checked, stageProps: stageProps.checked, vehicleFile: true,
  };
  try { say(dlStatus, saveFile(await engine.export(settings, undefined, (stage) => say(dlStatus, stage))));count('tool.download', `animate:${settings.format}`); }
  catch (error) { say(dlStatus, (error as Error).message, true);count('tool.failed', 'animate'); }
  busy = exporting = false;update();
}
download.addEventListener('click', () => void save());

// --- State on screen ---------------------------------------------------------------------------------------------

function update() {
  const count = picked.size;
  $('an-count').textContent = `${count} of ${CLIPS.length} to download`;
  $<HTMLButtonElement>('an-clear').hidden = !count;
  download.disabled = !character || busy || !count;
  download.textContent = exporting ? 'Preparing…' : count ? `Download ${count} animation${count === 1 ? '' : 's'} on ${label().replace(/\.[^.]+$/, '')}` : 'Tick animations to download';
  const clip = clipById.get(playing);
  bar.hidden = !(character && clip);
  tag.replaceChildren(...(character ? clip ? [Object.assign(document.createElement('b'), { textContent: clip.name }), ` on ${label()}`] : [label()] : []));
}

stageControls(viewer, bar, $('cv-progress'), $('cv-time'), $('cv-skeleton'));
dropTarget($('cv-model-drop'), (files) => void openOwn(files));
dropTarget($('cv-stage'), (files) => void openOwn(files));
chooseFiles($('cv-model-file'), (files) => void openOwn(files));
// Phones and tablets can't drop files.
if (matchMedia('(pointer: coarse)').matches) hint.textContent = 'Choose your character to see it move';
update();
// A model rigged on the rigger page comes back here to be animated.
void rebuild().then(async () => { if (new URLSearchParams(location.search).has('rigged')) { const files = await takeHandoff();if (files) await openOwn(files); } });
