/**
 * What the tools pages with a character on a stage share: files dropped or chosen, a model file opened as the builder
 * opens one, the play bar and skeleton switch under the preview, and the download.
 */
import type { AssetLibrary } from '../core/assets';
import type { Character } from '../core/human';
import type { Equipment } from '../core/props/equip';
import type { Engine } from '../app/engine';
import type { Viewer } from '../app/viewer';
import { droppedFiles } from '../app/files';
import { convertModel, registerTextures, SITE_MODEL_LIMIT } from '../app/characters/store';

export const MODEL_TYPES = ['glb', 'gltf', 'vrm', 'fbx'];
export const ext = (name: string) => name.split('.').pop()!.toLowerCase();

/** Files dropped on `el` (a folder's too) go to `take`; files dropped elsewhere aren't opened by the browser in place of the page. */
export function dropTarget(el: HTMLElement, take: (files: File[], folder?: string) => void) {
  el.addEventListener('dragover', (e) => { e.preventDefault();el.classList.add('over'); });
  el.addEventListener('dragleave', () => el.classList.remove('over'));
  el.addEventListener('drop', async (e) => {
    e.preventDefault();el.classList.remove('over');
    const { files, folder } = await droppedFiles(e.dataTransfer!);
    take(files, folder);
  });
}
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => e.preventDefault());

/** A file input whose chosen files go to `take`; it is cleared, so the same file can be chosen again. */
export function chooseFiles(input: HTMLInputElement, take: (files: File[]) => void) {
  input.addEventListener('change', () => { take([...input.files!]);input.value = ''; });
}

/** A model without a skeleton: the rigger can give it one. */
export class Unrigged extends Error {
  constructor(message = 'It has no skeleton yet, so it can’t be animated.') { super(message); }
}

/** Opens the rigger with these files (a model with no skeleton and the files beside it). */
export function rigInstead(files: File[]) {
  void import('./handoff').then(({ handOff }) => handOff(files, '../rig-a-character/'));
}

export interface OpenedModel {
  /** The character as converted, without props, and its textures (registered with the library). */
  base: Character;
  textures: [string, Uint8Array][];
  /** The model file's name and what's known about it, for the character card. */
  name: string;
  facts: string;
}

/**
 * Opens a rigged model from `files` (the model and the files beside it, such as its textures) and makes it the
 * character exports use, with `equipment` when given. An error says what's wrong, in words for the visitor.
 */
export async function openModel(files: File[], engine: Engine, lib: AssetLibrary, progress: (label: string) => void, equipment?: Equipment): Promise<OpenedModel & { ch: Character }> {
  const model = files.find((f) => MODEL_TYPES.includes(ext(f.name)));
  if (!model) throw Error('Choose a GLB, glTF, VRM or FBX file.');
  if (model.size > SITE_MODEL_LIMIT) throw Error(`${(model.size / 1e6).toFixed(0)} MB. The browser takes models up to ${SITE_MODEL_LIMIT / 1e6} MB; the command line takes bigger ones.`);
  const beside = await Promise.all(files.filter((f) => f !== model).map(async (f) => [f.name.toLowerCase(), new Uint8Array(await f.arrayBuffer())] as [string, Uint8Array]));
  const result = await convertModel(`tool-${Date.now().toString(36)}`, model.name, new Uint8Array(await model.arrayBuffer()), progress, beside).catch((error: Error) => {
    // No skeleton, or one whose joints Ara can't tell apart: either way, Ara's rigger can give it one.
    throw /no skeleton/i.test(error.message) ? new Unrigged() : /couldn't find the .* in this skeleton/i.test(error.message) ? new Unrigged('Ara can’t tell which of its bones are which, so it can’t be animated as it is.') : error;
  });
  registerTextures(lib, result.textures);
  const ch = await engine.use(result.character, result.textures, equipment);
  const r = result.report;
  const facts = [`${(ch.height * 100).toFixed(0)} cm`, `${r.bones} bones`, r.faceShapes.length ? `${r.faceShapes.length} face shape${r.faceShapes.length === 1 ? '' : 's'}` : '', ...r.notes].filter(Boolean).join(' · ');
  return { base: result.character, textures: result.textures, name: model.name, facts, ch };
}

/** The play bar (progress and time of the clip playing, while `bar` shows) and the Skeleton switch. */
export function stageControls(viewer: Viewer, bar: HTMLElement, progress: HTMLElement, time: HTMLElement, skeleton: HTMLButtonElement) {
  const tick = () => {
    const clip = viewer.playing;
    if (clip && !bar.hidden) { progress.style.width = `${(100 * viewer.clipTime) / clip.duration}%`;time.textContent = `${viewer.clipTime.toFixed(1)} / ${clip.duration.toFixed(1)} s`; }
    requestAnimationFrame(tick);
  };
  tick();
  skeleton.addEventListener('click', () => { const on = skeleton.getAttribute('aria-pressed') !== 'true';skeleton.setAttribute('aria-pressed', String(on));viewer.setSkeleton(on); });
}

/** Saves an exported file through the browser; the line to show afterwards comes back. */
export function saveFile(file: { name: string; mime: string; data: Uint8Array }): string {
  const url = URL.createObjectURL(new Blob([file.data as BlobPart], { type: file.mime }));
  Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return `Downloaded ${file.name} (${(file.data.length / 1e6).toFixed(1)} MB).`;
}

/** The checked value of a group of radio buttons. */
export const choice = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)!.value;
