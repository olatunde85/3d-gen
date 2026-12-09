/**
 * The public set pages: /sets/ lists every Studio set as a picture card, and /sets/<id>/ gives each set a page of its
 * own (picture, description, Open in Studio, similar sets) so search engines can find each place. Both are plain
 * HTML made from Studio's set catalog: the list is filled into sets/index.html, and the set pages are made from it,
 * on the dev server on request and in the build as files.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { BUILT_IN_SETS, SET_VARIANTS, type SceneDefinition } from '../src/studio/catalog.ts';

const SITE = 'https://ara3dgen.com';
const ROOT = resolve(import.meta.dirname, '..');
const CATEGORY_ORDER = ['Homes', 'Workplaces', 'City', 'Leisure', 'Outdoors', 'Travel', 'Studios'];
const MOOD = { day: 'By day', sunset: 'At sunset', night: 'At night' } as const;
/** Clearer page names where Studio's list uses a mood name. */
const PAGE_NAME: Record<string, string> = {
  portrait: 'Portrait studio', runway: 'Runway show', courtyard: 'Stone cloister', 'fine-dining': 'Fine-dining restaurant',
  'private-bathroom': 'Private bathroom', 'neon-street': 'Neon-lit street', 'back-alley': 'Back alley',
  'interrogation-room': 'Interrogation room', 'desert-outpost': 'Desert compound',
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pageName = (s: SceneDefinition) => PAGE_NAME[s.id] ?? s.name;
const sets = [...BUILT_IN_SETS].sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || a.index - b.index);
const meta = (s: SceneDefinition) => `${s.category} · ${MOOD[s.mood]}`;
/** A search-result length description: the set's first sentence or two, cut at a word. */
function summary(s: SceneDefinition) {
  const text = `${pageName(s)}, a free 3D set for animated films. ${s.subtitle}`;
  if (text.length <= 158) return text;
  return `${text.slice(0, 157).replace(/[\s,;:]+\S*$/, '')}…`;
}

/** A set's card. `up` leads from the page the card is on to /sets/. */
function card(s: SceneDefinition, base: string, up: string) {
  return `<li class="set" data-category="${esc(s.category)}" data-search="${esc(`${s.tags} ${pageName(s).toLowerCase()}`)}">
  <a class="set-open" href="${up}${s.id}/"><span class="set-pic"><img src="${base}studio-location-thumbs/${s.id}.webp" alt="${esc(pageName(s))}" loading="lazy" width="480" height="300" /></span><span class="set-name">${esc(pageName(s))}</span><span class="set-meta">${esc(meta(s))}</span></a>
  <a class="set-studio" href="${up}../studio/#set=${s.id}">Open in Studio</a>
</li>`;
}
const grid = (base: string) => `<ul class="sets-grid" id="sets-grid">\n${sets.map((s) => card(s, base, '')).join('\n')}\n</ul>`;

/** Up to four sets most like this one: the same kind of place in the same group first, then the same group, then the same kind of place. */
function similar(s: SceneDefinition) {
  const rest = sets.filter((o) => o.id !== s.id);
  const rank = (o: SceneDefinition) => (o.family === s.family ? 0 : 2) + (o.category === s.category ? 0 : 1);
  return rest.filter((o) => rank(o) < 3).sort((a, b) => rank(a) - rank(b)).slice(0, 4);
}

function setMain(s: SceneDefinition, base: string) {
  const variant = SET_VARIANTS.find((v) => v.ids.includes(s.id));
  const others = (variant?.ids ?? []).filter((id) => id !== s.id).map((id) => BUILT_IN_SETS.find((o) => o.id === id)!);
  const also = others.length ? `<p class="set-also">Also ${others.map((o) => `<a href="../${o.id}/">${esc(MOOD[o.mood].toLowerCase())}</a>`).join(', ')}.</p>` : '';
  return `<main id="main" class="set-page">
      <nav class="set-crumbs" aria-label="Breadcrumb"><a href="../">Sets</a><span aria-hidden="true">/</span><a href="../?filter=${encodeURIComponent(s.category)}">${esc(s.category)}</a></nav>
      <div class="set-hero">
        <figure class="set-figure"><img src="${base}studio-location-previews/${s.id}.webp" alt="${esc(`The ${pageName(s).toLowerCase()} set in Ara Studio`)}" width="960" height="600" fetchpriority="high" /></figure>
        <div class="set-info">
          <p class="chars-eyebrow">${esc(meta(s))}</p>
          <h1>${esc(pageName(s))}</h1>
          <p class="set-lede">${esc(s.subtitle)}</p>
          ${also}
          <div class="set-cta"><a class="btn btn-primary" href="../../studio/#set=${s.id}">Open in Studio</a><a class="btn btn-ghost" href="../">All sets</a></div>
          <p class="set-note">Free, in your browser. Add characters, have them walk, sit and talk, then export your film as an MP4.</p>
        </div>
      </div>
      <section class="set-more" aria-labelledby="set-more">
        <h2 id="set-more">More sets like this</h2>
        <ul class="sets-grid">
${similar(s).map((o) => card(o, base, '../')).join('\n')}
        </ul>
      </section>
    </main>`;
}

/** A set's page, made from the sets list page (its head, header and footer, which may carry built asset links). */
export function setPage(list: string, s: SceneDefinition, base: string) {
  const title = `${pageName(s)}: Free 3D Set for Animated Films | Ara 3D Gen`, url = `${SITE}/sets/${s.id}/`, description = summary(s);
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Sets', item: `${SITE}/sets/` },
    { '@type': 'ListItem', position: 2, name: pageName(s), item: url },
  ] };
  const swap = (html: string, pattern: RegExp, value: string) => {
    if (!pattern.test(html)) throw new Error(`set pages: sets/index.html has no ${pattern}`);
    return html.replace(pattern, value);
  };
  let html = list.replace(/(href|src)="\.\.\//g, '$1="../../');
  html = swap(html, /<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  html = swap(html, /<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${esc(description)}" />`);
  html = swap(html, /<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${url}" />`);
  html = swap(html, /<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${url}" />`);
  html = swap(html, /<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${esc(`${pageName(s)}: a free 3D set`)}" />`);
  html = swap(html, /<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${esc(description)}" />`);
  html = swap(html, /<meta property="og:image" content="[^"]*" \/>/, `<meta property="og:image" content="${SITE}/studio-location-previews/${s.id}.webp" />\n    <script type="application/ld+json">${JSON.stringify(crumbs)}</script>`);
  html = swap(html, /<a class="skip" href="#main">[^<]*<\/a>/, '<a class="skip" href="#main">Skip to the set</a>');
  return swap(html, /<main id="main"[\s\S]*<\/main>/, setMain(s, base));
}

export function setPages(): Plugin {
  let base = '/', outDir = 'dist';
  return {
    name: 'set-pages',
    configResolved(config) { base = config.base; outDir = resolve(config.root, config.build.outDir); },
    transformIndexHtml: {
      order: 'pre',
      handler: (html, ctx) => (ctx.path.replace(/^\//, '') === 'sets/index.html' ? html.replace('<!--sets-grid-->', grid(base)) : html),
    },
    configureServer(server) {
      // /sets/<id>/ on the dev server: made on request, as the build writes it.
      server.middlewares.use(async (req, res, next) => {
        const id = /^\/sets\/([a-z0-9-]+)\/(?:\?.*)?$/.exec(req.url ?? '')?.[1], s = sets.find((o) => o.id === id);
        if (!s) return next();
        try {
          const list = await server.transformIndexHtml('/sets/index.html', readFileSync(join(ROOT, 'sets/index.html'), 'utf8'));
          res.setHeader('Content-Type', 'text/html');res.end(setPage(list, s, base));
        } catch (e) { next(e); }
      });
    },
    closeBundle() {
      const listFile = join(outDir, 'sets/index.html');
      if (!existsSync(listFile)) return;
      const list = readFileSync(listFile, 'utf8');
      for (const s of sets) {
        for (const dir of ['studio-location-thumbs', 'studio-location-previews'])
          if (!existsSync(join(ROOT, 'public', dir, `${s.id}.webp`))) throw new Error(`set pages: public/${dir}/${s.id}.webp is missing (npm run build:studio-thumbnails)`);
        mkdirSync(join(outDir, 'sets', s.id), { recursive: true });
        writeFileSync(join(outDir, 'sets', s.id, 'index.html'), setPage(list, s, base));
      }
      const sitemap = join(outDir, 'sitemap.xml');
      if (existsSync(sitemap)) {
        const url = (path: string, priority: string) => `  <url>\n    <loc>${SITE}/${path}</loc>\n    <changefreq>monthly</changefreq>\n    <priority>${priority}</priority>\n  </url>\n`;
        const urls = url('sets/', '0.8') + sets.map((s) => url(`sets/${s.id}/`, '0.6')).join('');
        writeFileSync(sitemap, readFileSync(sitemap, 'utf8').replace('</urlset>', `${urls}</urlset>`));
      }
    },
  };
}
