/**
 * Ara's own voices on this machine, as on the Text to speech page (Supertonic 3, studio/audio/supertonic.ts): `ara3d
 * speak` and the MCP text_to_speech tool. The voice model (about 205 MB) and its runtime (15 MB) download once from
 * the media release, checked against their checksums, and are cached. `ARA3D_VOICES` points at a folder holding them
 * instead (its supertonic-3 and runtime folders, as in public/media/voices).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as ort from 'onnxruntime-web';
import MEDIA from '../../../scripts/media.json';
import { mp3Blob, wavBlob } from '../../../src/studio/audio/encode';
import { EXPRESSIONS } from '../../../src/studio/audio/expressions';
import { MODEL_PARTS, modelFiles, supertonic, type Speech } from '../../../src/studio/audio/supertonic';
import { ARA_VOICE_IDS, isVoiceLanguage, VOICE_LANGUAGES } from '../../../src/studio/audio/voices';
import { cacheRoot, download } from './data';
import { megabytes, note } from './status';
import { ensureSpace, UserError } from './safety';

export const SPEAK_LIMIT = 600, SPEAK_FORMATS = ['mp3', 'wav'] as const;
export type SpeakFormat = typeof SPEAK_FORMATS[number];
const MODEL = 'voices/supertonic-3/', RUNTIME = 'voices/runtime/ort-wasm-simd-threaded.wasm';
type Entry = { asset: string; sha256: string; size: number };
const FILES = MEDIA.files as Record<string, Entry>;

/** The voices in a line, for help and the assistant's tool. */
export const VOICES_TEXT = `${ARA_VOICE_IDS.join(', ')} (F women, M men; default F3). <laugh> at the start of a line laughs in ${EXPRESSIONS.laugh.join(', ')}; <breath> breathes in ${EXPRESSIONS.breath.join(', ')}`;
export const LANGUAGES_TEXT = VOICE_LANGUAGES.map(([code, english]) => `${code} ${english}`).join(', ');

/** What the first run downloads, and whether it has. */
/** The model's licence and notice travel with it (OpenRAIL-M asks for that). */
const TERMS = [`${MODEL}LICENSE`, `${MODEL}NOTICE`];
const NEEDED = [RUNTIME, ...TERMS, ...modelFiles(MODEL_PARTS).map((f) => MODEL + f)];
const cached = (name: string) => FILES[name] && join(cacheRoot(), 'voices', FILES[name].asset);
let told = false;

/** A voice file: from ARA3D_VOICES, the cache, or the media release (checked, then cached). */
async function voiceFile(name: string): Promise<Uint8Array> {
  const local = process.env.ARA3D_VOICES;
  if (local) {
    const path = join(local, name.slice('voices/'.length));
    if (!existsSync(path)) throw new UserError(`ARA3D_VOICES is set to ${local}, but ${name.slice('voices/'.length)} isn't there. Point it at a folder holding supertonic-3 and runtime, or unset it.`);
    return readFileSync(path);
  }
  const entry = FILES[name];
  if (!entry) throw new UserError(`This build of ara3d has no ${name === RUNTIME ? 'speech runtime' : 'voice model'} attached. Set ARA3D_VOICES to a folder holding it.`);
  const file = cached(name)!;
  if (existsSync(file)) { const bytes = readFileSync(file);if (bytes.length === entry.size) return bytes; }
  const folder = join(cacheRoot(), 'voices');
  mkdirSync(folder, { recursive: true });
  if (!told) {
    told = true;
    const left = NEEDED.filter((n) => FILES[n] && !existsSync(cached(n)!)).reduce((sum, n) => sum + FILES[n].size, 0);
    ensureSpace(folder, left, 'Ara\'s voices');
    note(`Downloading Ara's voices (${megabytes(left)}) once; they're kept in ${folder}. The voice model is Supertone's Supertonic 3, under OpenRAIL-M with use restrictions: its licence is kept with it.`);
  }
  const url = `https://github.com/${MEDIA.repo}/releases/download/${MEDIA.release}/${entry.asset}`;
  const bytes = await download(url, entry.size, `Ara's voices (${name.split('/').pop()})`, `\nCheck your connection and run ara3d again; files already downloaded are kept.`);
  if (createHash('sha256').update(bytes).digest('hex') !== entry.sha256) throw new UserError(`${name} failed its checksum: the download was damaged. Run ara3d again.`);
  writeFileSync(`${file}.part`, bytes);renameSync(`${file}.part`, file);
  return bytes;
}

let speech: Speech | undefined;
/** The engine, loaded once: its runtime given as bytes, its glue module found beside it. */
async function engine(progress: (message: string) => void) {
  if (speech) return speech;
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmBinary = await voiceFile(RUNTIME);
  for (const name of TERMS) await voiceFile(name);
  speech = supertonic(ort, {
    parts: MODEL_PARTS,
    download: async (path) => { const b = await voiceFile(MODEL + path);return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; },
  }, progress);
  return speech;
}

/** Speaks `text` in one of Ara's voices: the file's bytes and the speech's length in seconds. */
export async function speak(text: string, options: { voice?: string; lang?: string; format?: SpeakFormat }, progress: (message: string) => void = () => {}) {
  const voice = (options.voice ?? 'F3').toUpperCase(), lang = options.lang ?? 'en', format = options.format ?? 'mp3';
  if (!(ARA_VOICE_IDS as readonly string[]).includes(voice)) throw new UserError(`Unknown voice "${options.voice}". Use ${ARA_VOICE_IDS.join(', ')}.`);
  if (!isVoiceLanguage(lang)) throw new UserError(`Unknown language "${lang}". Use one of: ${VOICE_LANGUAGES.map(([c]) => c).join(', ')}.`);
  if (!SPEAK_FORMATS.includes(format)) throw new UserError(`Unknown format "${format}". Use mp3 or wav.`);
  if (!text.trim()) throw new UserError('Give the words to speak.');
  if (text.length > SPEAK_LIMIT) throw new UserError(`That's ${text.length} characters; Ara speaks up to ${SPEAK_LIMIT} at a time (about 40 seconds). Split it into shorter lines.`);
  const { samples, sampleRate } = await (await engine(progress)).speak(text, voice, lang);
  const blob = format === 'mp3' ? await mp3Blob(samples, sampleRate) : wavBlob([samples], sampleRate);
  return { bytes: new Uint8Array(await blob.arrayBuffer()), seconds: samples.length / sampleRate, voice, lang, format };
}
