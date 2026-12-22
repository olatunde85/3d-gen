/**
 * Builds the embed: dist/embed.js, the <ara-character> element with three.js and the library bundled in, so a page
 * needs only one script tag.
 */
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { catalog } from './catalog-plugin.ts';
import { eagerMocap } from '../../scripts/eager-mocap.ts';

export default defineConfig({
  root: import.meta.dirname,
  publicDir: false,
  // The model worker, loaded the first time a model is shown, is found beside embed.js wherever it is served from.
  base: './',
  // The motion capture stays part of the file rather than a separate one (see scripts/eager-mocap.ts).
  plugins: [catalog(), eagerMocap()],
  worker: { format: 'es', plugins: () => [eagerMocap()], rollupOptions: { output: { inlineDynamicImports: true } } },
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: false,
    target: 'es2022',
    minify: true,
    lib: { entry: resolve(import.meta.dirname, 'src/embed.ts'), formats: ['es'], fileName: () => 'embed.js' },
  },
});
