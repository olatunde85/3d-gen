/**
 * Sewn pieces in preview: on the dev server only, the builder lists the pieces in vendor/sewn (pieces.json with their
 * packs and textures, under the same paths as in public/assets) as if they were installed. Nothing is copied into
 * public/assets, so site builds and the data release never carry them. Ara Style's looks for those pieces (style/looks.json,
 * style/wardrobe.json and the lineup pictures) are served from vendor/sewn/style the same way.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import type { Plugin } from 'vite';

export function sewnPreview(root: string): Plugin {
  const dir = join(root, 'vendor/sewn'), list = join(dir, 'pieces.json');
  return {
    name: 'sewn-preview',
    apply: 'serve',
    configureServer(server) {
      const base = server.config.base.replace(/\/$/, '') + '/assets/';
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '').split('?')[0];
        if (!existsSync(list) || !path.startsWith(base)) return next();
        const rel = normalize(path.slice(base.length));
        if (rel === 'catalog.json') {
          const catalog = JSON.parse(readFileSync(join(root, 'public/assets/catalog.json'), 'utf8'));
          const pieces = JSON.parse(readFileSync(list, 'utf8')) as { id: string }[], ids = new Set(pieces.map((p) => p.id));
          catalog.outfits = [...catalog.outfits.filter((o: { id: string }) => !ids.has(o.id)), ...pieces];
          // Shoes and other accessories, by the catalog list each joins (accessories.json: { "shoes": [...] }).
          const extra = join(dir, 'accessories.json');
          if (existsSync(extra)) for (const [key, items] of Object.entries(JSON.parse(readFileSync(extra, 'utf8')) as Record<string, { id: string }[]>)) {
            const have = new Set(items.map((i) => i.id));
            if (Array.isArray(catalog[key])) catalog[key] = [...catalog[key].filter((o: { id: string }) => !have.has(o.id)), ...items];
          }
          res.setHeader('Content-Type', 'application/json');res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(catalog));return;
        }
        const file = join(dir, rel);
        // Ara Style's private looks and wardrobe notes, with their lineup pictures.
        if (/^style\/[\w.-]+\.(json|jpg|webp)$/.test(rel) && file.startsWith(dir) && existsSync(file)) {
          res.setHeader('Content-Type', rel.endsWith('.json') ? 'application/json' : rel.endsWith('.jpg') ? 'image/jpeg' : 'image/webp');
          res.setHeader('Cache-Control', 'no-store');res.end(readFileSync(file));return;
        }
        if (/^(proxies|textures|thumbs)\/outfit_ara_[\w.-]+$/.test(rel) && file.startsWith(dir) && existsSync(file)) {
          res.setHeader('Content-Type', rel.endsWith('.jpg') ? 'image/jpeg' : rel.endsWith('.png') ? 'image/png' : 'application/octet-stream');
          res.setHeader('Cache-Control', 'no-store');res.end(readFileSync(file));return;
        }
        next();
      });
    },
  };
}
