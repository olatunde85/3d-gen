/** Ara's own voices in the browser: Supertonic 3 (supertonic.ts) in a worker, its files kept in the browser's cache. */
import * as ort from 'onnxruntime-web/wasm';
import { supertonic, type Speech } from './supertonic';
import { VOICE_CACHE } from './voices';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import wasmModuleUrl from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url';
ort.env.wasm.numThreads = 1;ort.env.wasm.wasmPaths = { wasm: new URL(wasmUrl, import.meta.url).href, mjs: new URL(wasmModuleUrl, import.meta.url).href };
/** The cache the model is kept in, and earlier ones (an older model) that are only taking up room. */
const CACHE = VOICE_CACHE, OLD_CACHES = ['ara-studio-tts-v1'];
const send = (value: unknown) => self.postMessage(value);
let base = '', speech: Speech | undefined;

async function download(path: string, label: string): Promise<ArrayBuffer> {
  const url = base + '/' + path;
  let cache: Cache | undefined;
  try { cache = await caches.open(CACHE);const stored = await cache.match(url);if (stored) return stored.arrayBuffer(); } catch { /* Fetch still works when browser caching is disabled. */ }
  const response = await fetch(url);
  if (!response.ok) throw Error(`Could not download ${path} (${response.status}). Check your connection or speech-model URL.`);
  const total = Number(response.headers.get('content-length')) || 0, reader = response.body?.getReader();
  if (!reader) return response.arrayBuffer();
  const chunks: Uint8Array[] = [];
  let length = 0, last = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    chunks.push(value);length += value.byteLength;
    if (length - last > 1024 * 1024) { send({ type: 'progress', message: `Downloading ${label} · ${(length / 1024 / 1024).toFixed(0)}${total ? ' / ' + (total / 1024 / 1024).toFixed(0) : ''} MB` });last = length; }
  }
  const data = new Uint8Array(length);
  let offset = 0;
  for (const c of chunks) { data.set(c, offset);offset += c.length; }
  if (cache) try { await cache.put(url, new Response(data, { headers: { 'Content-Type': 'application/octet-stream' } })); } catch { /* A complete model can still be used without a persistent cache. */ }
  return data.buffer;
}

self.onmessage = async (event: MessageEvent<{ text: string; voice: string; base: string; parts?: Record<string, number>; lang?: string }>) => {
  try {
    const { text, voice, lang = 'en' } = event.data, modelBase = event.data.base.replace(/\/$/, '');
    for (const old of OLD_CACHES) void caches.delete(old).catch(() => {});
    if (speech && base !== modelBase) { await speech.release();speech = undefined; }
    base = modelBase;
    speech ??= supertonic(ort, { download, parts: event.data.parts ?? {} }, (message) => send({ type: 'progress', message }));
    const { samples, sampleRate } = await speech.speak(text, voice, lang);
    (self as unknown as Worker).postMessage({ type: 'result', samples, sampleRate }, [samples.buffer]);
  } catch (error) { send({ type: 'error', message: (error as Error).message }); }
};
