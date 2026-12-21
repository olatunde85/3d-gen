/** Bundles the CLI and the generator code it shares with the website into one dependency-free file for Node. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const require = createRequire(import.meta.url), root = resolve(import.meta.dirname, '../..');
/**
 * Files beside cli.js for ara3d speak: onnxruntime's glue module (its Node build, bundled, imports it from beside
 * itself), the MP3 encoder in its own file (LGPL: kept unchanged and replaceable), and their licences.
 */
const speechFiles = {
  name: 'speech-files',
  generateBundle(this: { emitFile(file: { type: 'asset'; fileName: string; source: Uint8Array | string }): void }) {
    const files: [string, string][] = [
      ['ort-wasm-simd-threaded.mjs', require.resolve('onnxruntime-web/ort-wasm-simd-threaded.mjs')],
      ['lamejs.js', require.resolve('@breezystack/lamejs').replace(/lamejs\.iife\.js$/, 'lamejs.js')],
      ['third-party/NOTICE.txt', resolve(import.meta.dirname, 'third-party/NOTICE.txt')],
      ...['ONNXRUNTIME-LICENSE.txt', 'SUPERTONIC-MIT.txt', 'MODEL-LICENSE.txt'].map((f): [string, string] => [`third-party/${f}`, resolve(root, 'public/third-party/speech', f)]),
      ...['LGPL-3.0.txt', 'GPL-3.0.txt', 'LAME-LGPL.txt'].map((f): [string, string] => [`third-party/${f}`, resolve(root, 'public/third-party/mp3', f)]),
    ];
    for (const [fileName, from] of files) this.emitFile({ type: 'asset', fileName, source: readFileSync(from) });
  },
};

export default defineConfig({
  root: import.meta.dirname,
  plugins: [speechFiles],
  publicDir: false,
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: resolve(import.meta.dirname, 'src/cli.ts'),
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    target: 'node20',
    minify: true,
    rollupOptions: { external: ['@breezystack/lamejs'], output: { entryFileNames: 'cli.js', banner: '#!/usr/bin/env node', codeSplitting: false, paths: { '@breezystack/lamejs': './lamejs.js' } } },
  },
});
