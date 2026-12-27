/**
 * Ara Style's wardrobe in the asset folder. Its pieces (pieces.json, with their meshes and textures under the same paths
 * as in public/assets), shoes and other accessories (accessories.json: { "shoes": [...] }) and its looks, notes,
 * pictures and packs (style/) come from vendor/style, downloaded by npm run style:fetch (see scripts/style-data.ts).
 * They join public/assets/catalog.json on the dev server and in the site build; public/assets itself never holds
 * them, so the ara3d-data release doesn't carry them.
 *
 * On the dev server, pieces in vendor/sewn (work in progress, made with the garment tools) are listed too, over the
 * released ones; the site build carries only vendor/style.
 */
import { cpSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';

type Entry = { id: string };

/** The catalog with the pieces and accessories of each folder in `dirs` added, later folders over earlier ones. */
export function withStyle(catalog: Record<string, unknown>, dirs: string[]) {
  const out = { ...catalog } as Record<string, Entry[]>;
  for (const dir of dirs) {
    const pieces = join(dir, 'pieces.json'), extra = join(dir, 'accessories.json');
    const lists: Record<string, Entry[]> = { ...(existsSync(extra) ? JSON.parse(readFileSync(extra, 'utf8')) : {}) };
    if (existsSync(pieces)) lists.outfits = JSON.parse(readFileSync(pieces, 'utf8'));
    for (const [key, items] of Object.entries(lists)) {
      if (!Array.isArray(out[key])) continue;
      const have = new Set(items.map((i) => i.id));
      out[key] = [...out[key].filter((o) => !have.has(o.id)), ...items];
    }
  }
  return out;
}

/**
 * The library's web index (assets/web/index.json) with the wardrobe's textures listed as read at full size: the web copy
 * (smaller textures, scripts/build-web-assets.ts) is made from public/assets only.
 */
export function withStyleTextures(index: { full?: string[] }, dirs: string[]) {
  const names = dirs.flatMap((d) => (existsSync(join(d, 'textures')) ? readdirSync(join(d, 'textures')) : []));
  return { ...index, full: [...new Set([...(index.full ?? []), ...names])] };
}

const SERVED = [/^style\/[\w.-]+\.(json|jpg|webp)$/, /^(proxies|textures|thumbs)\/outfit_ara_[\w.-]+$/];
const TYPES: Record<string, string> = { json: 'application/json', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export function styleAssets(root: string): Plugin {
  const released = join(root, 'vendor/style'), work = join(root, 'vendor/sewn');
  let config: ResolvedConfig;
  return {
    name: 'style-assets',
    configResolved(c) { config = c; },
    configureServer(server) {
      const base = server.config.base.replace(/\/$/, '') + '/assets/';
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '').split('?')[0], dirs = [released, work].filter((d) => existsSync(join(d, 'pieces.json')));
        if (!dirs.length || !path.startsWith(base)) return next();
        const rel = normalize(path.slice(base.length));
        const send = (body: Buffer | string, type: string) => {
          res.setHeader('Content-Type', type);res.setHeader('Cache-Control', 'no-store');res.end(body);
        };
        if (rel === 'catalog.json') return send(JSON.stringify(withStyle(JSON.parse(readFileSync(join(root, 'public/assets/catalog.json'), 'utf8')), dirs)), TYPES.json);
        if (rel === 'web/index.json' && existsSync(join(root, 'public/assets/web/index.json'))) return send(JSON.stringify(withStyleTextures(JSON.parse(readFileSync(join(root, 'public/assets/web/index.json'), 'utf8')), dirs)), TYPES.json);
        if (!SERVED.some((r) => r.test(rel))) return next();
        // The work in progress first, then the release.
        for (const dir of [...dirs].reverse()) {
          const file = join(dir, rel);
          if (file.startsWith(dir) && existsSync(file)) return send(readFileSync(file), TYPES[rel.split('.').pop()!] ?? 'application/octet-stream');
        }
        next();
      });
    },
    // The site build: vendor/style's files beside public/assets' copies in dist/assets, its pieces in the catalog and its
    // textures in the web index.
    closeBundle() {
      if (config.command !== 'build' || config.build.ssr || !existsSync(join(released, 'pieces.json'))) return;
      const assets = join(config.root, config.build.outDir, 'assets');
      if (!existsSync(join(assets, 'catalog.json'))) return;
      for (const sub of ['proxies', 'textures', 'thumbs', 'style']) if (existsSync(join(released, sub))) cpSync(join(released, sub), join(assets, sub), { recursive: true });
      writeFileSync(join(assets, 'catalog.json'), JSON.stringify(withStyle(JSON.parse(readFileSync(join(assets, 'catalog.json'), 'utf8')), [released])));
      const web = join(assets, 'web/index.json');
      if (existsSync(web)) writeFileSync(web, JSON.stringify(withStyleTextures(JSON.parse(readFileSync(web, 'utf8')), [released])));
    },
  };
}
