/**
 * The speech model for local integration tests: Ara's copy (public/media, from `npm run media:fetch`), with its
 * split files joined whole, as a test's own model URL serves them.
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { MODEL_PARTS, MODEL_PATH } from '../src/studio/audio/tts';
import { ARA_VOICE_IDS } from '../src/studio/audio/voices';
const from = resolve('public', MODEL_PATH), root = resolve(process.env.STUDIO_TTS_FIXTURE ?? 'out/studio-speech-model');
if (!existsSync(join(from, 'onnx/tts.json'))) throw Error(`The speech model isn't in ${from}. Run npm run media:fetch first.`);
const files = ['onnx/tts.json', 'onnx/unicode_indexer.json', ...['duration_predictor', 'text_encoder', 'vector_estimator', 'vocoder'].map((n) => `onnx/${n}.onnx`), ...ARA_VOICE_IDS.map((v) => `voice_styles/${v}.json`), 'LICENSE', 'NOTICE'];
for (const name of files) {
  const count = MODEL_PARTS[name], data = count ? Buffer.concat(await Promise.all(Array.from({ length: count }, (_, i) => readFile(join(from, `${name}.part${i}`))))) : await readFile(join(from, name));
  await mkdir(dirname(join(root, name)), { recursive: true });await writeFile(join(root, name), data);
  console.log('Ready', name, (data.byteLength / 1024 / 1024).toFixed(1) + ' MiB');
}
console.log(`Speech model ready: ${root}\nModel terms: ${join(root, 'LICENSE')}\nRun: npm run test:studio -- --audio`);
