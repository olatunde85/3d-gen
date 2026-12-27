/**
 * Refuses a deploy whose dist/ is missing part of the site: run by `npm run deploy:site` after the full build, so a
 * plain `npx vite build` (which leaves out the docs and the published schemas) can never go to production.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dist = resolve(import.meta.dirname, '../dist');
const needed = [
  'index.html', 'app/index.html', 'characters/index.html', 'sets/index.html', 'sets/church/index.html', 'studio/index.html', 'play/index.html', 'developers/index.html', 'built-with/index.html', 'tools/retarget-animations/index.html', 'tools/text-to-speech/index.html', 'tools/animate-your-character/index.html', 'tools/rig-a-character/index.html', 'tools/convert-glb-fbx/index.html', 'tools/code-animations/index.html',
  'style/index.html', 'docs/index.html', 'docs/characters/index.html', 'docs/search.json', 'schemas/character.v1.json', 'schemas/studio-film.v2.json',
  'schemas/play-game.v2.json', 'play-runtime/runtime.json', 'media/ara-studio-reel.mp4', 'sitemap.xml', '_headers',
];
const missing = needed.filter((f) => !existsSync(join(dist, f)));
if (missing.length) {
  console.error(`dist/ is incomplete, not deploying. Missing: ${missing.join(', ')}`);
  process.exit(1);
}
// Ara Style's wardrobe: the published one (scripts/style-data.json), and none of the work in progress in vendor/sewn.
const root = resolve(import.meta.dirname, '..'), style = join(root, 'vendor/style');
const published = JSON.parse(readFileSync(join(root, 'scripts/style-data.json'), 'utf8')) as { sha256?: string };
const version = existsSync(join(style, '.version')) ? readFileSync(join(style, '.version'), 'utf8').trim() : undefined;
if (!published.sha256 || version !== published.sha256) {
  console.error('vendor/style is not the published Ara Style wardrobe, not deploying: run npm run style:fetch (or npm run style:publish), then build again');
  process.exit(1);
}
const shipped = new Set((JSON.parse(readFileSync(join(style, 'pieces.json'), 'utf8')) as { id: string }[]).map((p) => p.id));
const listed = (JSON.parse(readFileSync(join(dist, 'assets/catalog.json'), 'utf8')).outfits as { id: string; slot?: string }[]).filter((o) => o.slot);
const extra = [
  ...listed.filter((o) => !shipped.has(o.id)).map((o) => o.id),
  ...readdirSync(join(dist, 'assets'), { recursive: true }).map(String).filter((f) => f.includes('outfit_ara_') && !existsSync(join(style, f)) && !existsSync(join(root, 'public/assets', f))),
];
if (extra.length) {
  console.error(`dist/ carries Ara Style pieces that are not in the published wardrobe, not deploying: ${extra.slice(0, 4).join(', ')}`);
  process.exit(1);
}
if (!existsSync(join(dist, 'assets/style/looks.json')) || listed.length !== shipped.size) {
  console.error('dist/ is missing the Ara Style wardrobe, not deploying: build again with vendor/style in place');
  process.exit(1);
}
console.log(`dist/ complete (${needed.length} key files checked)`);
