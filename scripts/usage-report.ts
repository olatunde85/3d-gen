/**
 * Prints the usage counts kept by ara3dgen.com (docs/usage-counts.md): the totals for each count over the last few
 * days, and how many visits to each app got to a first change and to something finished. Reads the live database
 * with Wrangler, so it needs a Wrangler login with access to the site's account.
 *   npm run usage            the last 7 days
 *   npm run usage -- 30      the last 30 days
 */
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const days = Math.max(1, Math.min(365, Number(process.argv[2]) || 7));
const since = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
const sql = `SELECT source, name, detail, SUM(n) AS n FROM counts WHERE day >= '${since}' GROUP BY source, name, detail ORDER BY source, name, n DESC`;
const raw = execFileSync('npx', ['wrangler@4', 'd1', 'execute', 'USAGE', '--remote', '--json', '-c', 'wrangler.site.jsonc', '--command', sql], { cwd: resolve(import.meta.dirname, '..'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const rows = (JSON.parse(raw)[0]?.results ?? []) as { source: string; name: string; detail: string; n: number }[];

console.log(`Usage counts since ${since} (${days} day${days > 1 ? 's' : ''})\n`);
if (!rows.length) { console.log('Nothing counted yet.');process.exit(0); }
let heading = '';
for (const r of rows) {
  const group = `${r.source} · ${r.name}`;
  if (group !== heading) { heading = group;console.log(`\n${group}`); }
  console.log(`  ${String(r.n).padStart(7)}  ${r.detail || '—'}`);
}

// How far visits get: opened → changed something → finished.
const total = (name: string, match: (detail: string) => boolean = () => true) => rows.filter((r) => r.source === 'web' && r.name === name && match(r.detail)).reduce((a, r) => a + r.n, 0);
const opened = (app: string) => total('open', (d) => d.startsWith(`${app}:`));
const share = (n: number, of: number) => (of ? `${Math.round((100 * n) / of)}%` : '—');
console.log('\nHow far visits get');
for (const [app, edit, done, label] of [['builder', 'builder.edit', 'builder.export', 'exported'], ['studio', 'studio.edit', 'studio.film', 'made a film']] as const) {
  const o = opened(app), e = total(edit), d = total(done);
  console.log(`  ${app.padEnd(8)} ${o} opened · ${e} changed something (${share(e, o)}) · ${d} ${label} (${share(d, o)})`);
}
const style = opened('style'), styled = total('style.capture') + total('style.save');
console.log(`  style    ${style} opened · ${total('style.edit')} changed something (${share(total('style.edit'), style)}) · ${styled} saved a look or made a picture or video (${share(styled, style)})`);
const educate = opened('educate');
console.log(`  educate  ${educate} opened · ${total('educate.export')} made a lesson video (${share(total('educate.export'), educate)})`);
const play = opened('play');
console.log(`  play     ${play} opened · ${total('play.export')} downloaded a game · ${total('play.publish')} published`);
