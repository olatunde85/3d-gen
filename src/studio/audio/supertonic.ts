/**
 * Ara's own voices: Supertonic 3, run on this device, for the browser's speech worker and the command line alike. Each
 * brings its own onnxruntime (the web build, or the same in Node) and its own way of fetching and keeping the model's
 * files. Model inputs follow Supertone's MIT Web example.
 */
import type * as Ort from 'onnxruntime-web';
import { spokenText } from './expressions';
import { speakNumbers } from './numbers';
import { ARA_VOICE_IDS } from './voices';

type Config = { ae: { sample_rate: number; base_chunk_size: number }; ttl: { latent_dim: number; chunk_compress_factor: number } };
type Style = { style_ttl: { dims: number[]; data: unknown[] }; style_dp: { dims: number[]; data: unknown[] } };
export interface SpeechFiles {
  /** A model file by its path in the model's folder; `label` names it in progress messages. */
  download(path: string, label: string): Promise<ArrayBuffer>;
  /** Files served in parts (path.part0, path.part1…), by how many. */
  parts: Record<string, number>;
}
export interface Speech {
  /** Speaks up to 600 characters in one of Ara's voices: mono samples at the model's rate. */
  speak(text: string, voice: string, lang?: string): Promise<{ samples: Float32Array; sampleRate: number }>;
  release(): Promise<void>;
}

/** The model files served in parts of up to 24 MiB (by the site and the media release), by how many. */
export const MODEL_PARTS: Record<string, number> = { 'onnx/vector_estimator.onnx': 6, 'onnx/vocoder.onnx': 3 };

export const NAMES = ['duration_predictor', 'text_encoder', 'vector_estimator', 'vocoder'] as const;

/** The model's files, every part listed (for downloading them all, or checking they're kept). */
export const modelFiles = (parts: Record<string, number>) => ['onnx/tts.json', 'onnx/unicode_indexer.json', ...NAMES.flatMap((name) => {
  const path = `onnx/${name}.onnx`, count = parts[path] ?? 0;
  return count ? Array.from({ length: count }, (_, i) => `${path}.part${i}`) : [path];
})];

export function supertonic(ort: typeof Ort, files: SpeechFiles, progress: (message: string) => void): Speech {
  let ready: Promise<void> | undefined, config: Config, indexer: number[], sessions: Ort.InferenceSession[] = [];
  /** A model file: in one piece, or joined from its parts. */
  async function resource(path: string): Promise<ArrayBuffer> {
    const count = files.parts[path];
    if (!count) return files.download(path, path.split('/').pop()!);
    const pieces: Uint8Array[] = [];
    for (let i = 0; i < count; i++) pieces.push(new Uint8Array(await files.download(`${path}.part${i}`, `${path.split('/').pop()} · part ${i + 1} of ${count}`)));
    const whole = new Uint8Array(pieces.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of pieces) { whole.set(p, at);at += p.length; }
    return whole.buffer;
  }
  const json = async <T>(path: string) => JSON.parse(new TextDecoder().decode(await resource(path))) as T;
  const load = () => (ready ??= (async () => {
    config = await json<Config>('onnx/tts.json');indexer = await json<number[]>('onnx/unicode_indexer.json');
    for (const name of NAMES) {
      progress(`Preparing ${name.replace(/_/g, ' ')}…`);
      const bytes = await resource(`onnx/${name}.onnx`);
      sessions.push(await ort.InferenceSession.create(new Uint8Array(bytes), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }));
    }
  })().catch(async (error) => { await release();throw error; }));
  async function release() {
    for (const session of sessions) await session.release().catch(() => {});
    sessions = [];ready = undefined;
  }

  function normalize(text: string, lang: string) {
    let out = text.normalize('NFKD').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').replace(/[–—‑]/g, '-').replace(/[“”]/g, '"').replace(/[‘’`´]/g, "'").replace(/[[\]|/_#→←]/g, ' ').replace(/[♥☆♡©\\]/g, '').replace(/@/g, ' at ').replace(/\s+/g, ' ').trim();
    if (!out) throw Error('Enter dialogue containing words.');
    if (!/[.!?;:,'"…]$/.test(out)) out += '.';
    return `<${lang}>${out}</${lang}>`;
  }
  async function infer(text: string, voice: string, lang: string): Promise<Float32Array> {
    const processed = normalize(text, lang), codes = Array.from(processed), ids = new BigInt64Array(codes.map((c) => BigInt(indexer[c.codePointAt(0)!] ?? -1)));
    const textIds = new ort.Tensor('int64', ids, [1, ids.length]), mask = new ort.Tensor('float32', new Float32Array(ids.length).fill(1), [1, 1, ids.length]);
    const style = await json<Style>(`voice_styles/${voice}.json`);
    const ttl = new ort.Tensor('float32', Float32Array.from(style.style_ttl.data.flat(Infinity) as number[]), style.style_ttl.dims), dp = new ort.Tensor('float32', Float32Array.from(style.style_dp.data.flat(Infinity) as number[]), style.style_dp.dims);
    const held: Ort.Tensor[] = [textIds, mask, ttl, dp];
    try {
      const durationResult = await sessions[0].run({ text_ids: textIds, style_dp: dp, text_mask: mask }), duration = Number(durationResult.duration.data[0]);
      Object.values(durationResult).forEach((t) => t.dispose());
      if (!Number.isFinite(duration) || duration <= 0 || duration > 60) throw Error('This dialogue is too long. Split it into shorter speech clips.');
      const encoded = await sessions[1].run({ text_ids: textIds, style_ttl: ttl, text_mask: mask });held.push(...Object.values(encoded));
      const chunk = config.ae.base_chunk_size * config.ttl.chunk_compress_factor, frames = Math.ceil(Math.floor(duration * config.ae.sample_rate) / chunk), dims = config.ttl.latent_dim * config.ttl.chunk_compress_factor;
      let seed = 2166136261;
      for (const c of text + voice) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
      const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0;return (seed + 0.5) / 4294967296; };
      let latent = new Float32Array(frames * dims);
      for (let i = 0; i < latent.length; i++) latent[i] = Math.sqrt(-2 * Math.log(Math.max(0.0001, random()))) * Math.cos(2 * Math.PI * random());
      const latentMask = new ort.Tensor('float32', new Float32Array(frames).fill(1), [1, 1, frames]), totalStep = new ort.Tensor('float32', new Float32Array([8]), [1]);held.push(latentMask, totalStep);
      for (let step = 0; step < 8; step++) {
        progress(`Generating speech · ${step + 1} / 8`);
        const xt = new ort.Tensor('float32', latent, [1, dims, frames]), current = new ort.Tensor('float32', new Float32Array([step]), [1]);
        const result = await sessions[2].run({ noisy_latent: xt, text_emb: encoded.text_emb, style_ttl: ttl, latent_mask: latentMask, text_mask: mask, current_step: current, total_step: totalStep });
        latent = Float32Array.from(result.denoised_latent.data as Float32Array);xt.dispose();current.dispose();Object.values(result).forEach((t) => t.dispose());
      }
      const xt = new ort.Tensor('float32', latent, [1, dims, frames]);held.push(xt);
      const output = await sessions[3].run({ latent: xt });
      // The line's predicted length can fall a little short of its last sound: keep a tenth of a second more, faded out.
      const rate = config.ae.sample_rate, all = output.wav_tts.data as Float32Array, end = Math.min(all.length, Math.floor((duration + 0.1) * rate)), waveform = Float32Array.from(all.subarray(0, end)), fade = Math.min(end, Math.round(0.03 * rate));
      for (let i = 0; i < fade; i++) waveform[end - fade + i] *= 1 - (i + 1) / fade;
      Object.values(output).forEach((t) => t.dispose());
      return waveform;
    } finally { for (const tensor of held) tensor.dispose(); }
  }

  return {
    release,
    async speak(input, voice, lang = 'en') {
      if (input.length > 600 || !input.trim() || !(ARA_VOICE_IDS as readonly string[]).includes(voice)) throw Error('Choose a voice and enter up to 600 characters.');
      // The laughs and breaths this voice makes well, and numbers and maths in words (in English).
      let text = spokenText(input, voice);
      if (lang === 'en') text = speakNumbers(text);
      await load();
      const chunks = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [text], audio: Float32Array[] = [];
      for (const sentence of chunks) {
        const pieces = sentence.match(/[\s\S]{1,250}(?:\s|$)|[\s\S]{1,250}/g) ?? [sentence];
        for (const part of pieces) if (part.trim()) audio.push(await infer(part.trim(), voice, lang));
      }
      const gap = Math.round(config.ae.sample_rate * 0.15), length = audio.reduce((n, c) => n + c.length, 0) + Math.max(0, audio.length - 1) * gap;
      if (length / config.ae.sample_rate > 60) throw Error('Generated speech exceeds 60 seconds. Shorten the script.');
      if (!length || audio.some((chunk) => chunk.some((sample) => !Number.isFinite(sample)))) throw Error('The speech engine returned invalid audio. Try generating a shorter take.');
      const samples = new Float32Array(length);
      let offset = 0;
      for (const chunk of audio) { samples.set(chunk, offset);offset += chunk.length + gap; }
      return { samples, sampleRate: config.ae.sample_rate };
    },
  };
}
