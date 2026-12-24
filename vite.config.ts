import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Connect, type Plugin } from 'vite';
import { studioLicenses } from './scripts/build-studio-licenses.ts';
import { playRuntime } from './scripts/build-play-runtime.ts';
import { eagerMocap } from './scripts/eager-mocap.ts';
import { catalog } from './packages/cli/catalog-plugin.ts';
import { setPages } from './scripts/set-pages.ts';
import { sewnPreview } from './scripts/sewn-preview.ts';

/** /studio goes to /studio/ on the dev and preview servers, as it does on ara3dgen.com, instead of the landing page. */
function folderSlash(): Plugin {
  const redirect = (root: string): Connect.NextHandleFunction => (req, res, next) => {
    const url = req.url ?? '', at = url.indexOf('?'), path = at < 0 ? url : url.slice(0, at), query = at < 0 ? '' : url.slice(at);
    if (/^\/[\w-]+(\/[\w-]+)*$/.test(path) && existsSync(resolve(root, '.' + path, 'index.html'))) {
      res.statusCode = 307;res.setHeader('Location', path + '/' + query);res.end();return;
    }
    next();
  };
  return {
    name: 'folder-slash',
    configureServer: (server) => { server.middlewares.use(redirect(server.config.root)); },
    configurePreviewServer: (server) => { server.middlewares.use(redirect(resolve(server.config.root, server.config.build.outDir))); },
  };
}

/** Ara accounts are in a build only with ARA_ACCOUNTS=on; otherwise the pages lose their Sign in placeholders. */
const accounts = process.env.ARA_ACCOUNTS === 'on';
function accountTags(): Plugin {
  return { name: 'account-tags', apply: 'build', transformIndexHtml: (html) => (accounts ? html : html.replace(/\s*<ara-account\b[^>]*><\/ara-account>/g, '')) };
}

export default defineConfig({
  // Set BASE_PATH (e.g. /3d-gen/) when hosting under a sub-path, such as GitHub Pages.
  base: process.env.BASE_PATH ?? '/',
  // Workers carry the motion capture in their own code (see scripts/eager-mocap.ts).
  worker: { format: 'es', plugins: () => [eagerMocap()] },
  // The importers (packs and characters) load these model readers on demand in workers. Bundled up front, the dev
  // server never re-bundles mid-session, which would leave open pages with outdated copies ("Importing a module
  // script failed").
  optimizeDeps: { include: ['three/examples/jsm/loaders/FBXLoader.js', 'three/examples/jsm/loaders/GLTFLoader.js'] },
  plugins: [folderSlash(),studioLicenses(),playRuntime(),catalog(),setPages(),accountTags(),sewnPreview(import.meta.dirname)],
  define: { 'import.meta.env.VITE_ARA_ACCOUNTS': JSON.stringify(accounts ? 'on' : '') },
  // Ara accounts: /api/ goes to the account service when it runs on this computer (npm run dev:accounts). Without
  // it, the apps hide their Sign in link.
  server: { proxy: { '/api/': { target: 'http://127.0.0.1:8787', changeOrigin: false } } },
  preview: { proxy: { '/api/': { target: 'http://127.0.0.1:8787', changeOrigin: false } } },
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        // Landing page at the site root; the generator app at /app/.
        main: resolve(import.meta.dirname, 'index.html'),
        app: resolve(import.meta.dirname, 'app/index.html'),
        studio: resolve(import.meta.dirname, 'studio/index.html'),
        play: resolve(import.meta.dirname, 'play/index.html'),
        educate: resolve(import.meta.dirname, 'educate/index.html'),
        style: resolve(import.meta.dirname, 'style/index.html'),
        terms: resolve(import.meta.dirname, 'terms/index.html'),
        privacy: resolve(import.meta.dirname, 'privacy/index.html'),
        developers: resolve(import.meta.dirname, 'developers/index.html'),
        characters: resolve(import.meta.dirname, 'characters/index.html'),
        sets: resolve(import.meta.dirname, 'sets/index.html'),
        builtWith: resolve(import.meta.dirname, 'built-with/index.html'),
        retargetAnimations: resolve(import.meta.dirname, 'tools/retarget-animations/index.html'),
        textToSpeech: resolve(import.meta.dirname, 'tools/text-to-speech/index.html'),
        animateYourCharacter: resolve(import.meta.dirname, 'tools/animate-your-character/index.html'),
        rigACharacter: resolve(import.meta.dirname, 'tools/rig-a-character/index.html'),
        convertGlbFbx: resolve(import.meta.dirname, 'tools/convert-glb-fbx/index.html'),
        codeAnimations: resolve(import.meta.dirname, 'tools/code-animations/index.html'),
        // Engine-side GLB check page: only built for `npm run test:gltf`, not for the public site.
        ...(process.env.STUDIO_AUDIO_CHECK?{studioAudioCheck:resolve(import.meta.dirname,'studio-audio-check.html')} : {}),
        ...(process.env.GLTF_CHECK ? { gltfCheck: resolve(import.meta.dirname, 'gltf-check.html') } : {}),
      },
    },
  },
});
