/**
 * Checks sewn pieces worn in layers, with the pieces in vendor/sewn listed as the dev server's sewn preview lists them
 * (see sewn-preview.ts). The pieces are private and stay out of the repository, so without vendor/sewn it checks
 * nothing.
 *
 * Under an open outer (a front left open), the top beneath keeps its cloth in the opening: no small holes (closed
 * loops of up to 12 open edges) where hideUnder would cut out the faces round a single point.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AssetLibrary, type AssetSource } from '../src/core/assets';
import { buildHuman } from '../src/core/human';
import type { MeshData } from '../src/core/mesh';
import { DEFAULT_PARAMS, PRESETS } from '../src/core/params';

const root = join(import.meta.dirname, '..'), assets = join(root, 'public/assets'), sewn = join(root, 'vendor/sewn');
if (!existsSync(join(sewn, 'pieces.json'))) {
  console.log('sewn: no vendor/sewn, nothing to check');
  process.exit(0);
}
const pieces = JSON.parse(readFileSync(join(sewn, 'pieces.json'), 'utf8')) as { id: string; slot?: string }[];
const source: AssetSource = {
  read: async (p) => {
    if (p === 'catalog.json') {
      const catalog = JSON.parse(readFileSync(join(assets, p), 'utf8')), ids = new Set(pieces.map((x) => x.id));
      catalog.outfits = [...catalog.outfits.filter((o: { id: string }) => !ids.has(o.id)), ...pieces];
      return new TextEncoder().encode(JSON.stringify(catalog));
    }
    const file = join(sewn, p);
    return new Uint8Array(readFileSync(existsSync(file) ? file : join(assets, p)));
  },
};
const lib = await new AssetLibrary(source).init();

/** Closed loops of at most `most` open edges in a material's faces (points welded at 0.1 mm), by their middles. */
function smallHoles(m: MeshData, material: string, most = 12): string[] {
  const g = m.groups.find((x) => m.materials[x.material].name === material);
  if (!g) return [];
  const P = m.positions, id = new Map<string, number>(), first: number[] = [];
  const point = (i: number) => {
    const k = [0, 1, 2].map((a) => Math.round(P[i * 3 + a] * 1e4)).join();
    if (!id.has(k)) { id.set(k, id.size); first.push(i); }
    return id.get(k)!;
  };
  const uses = new Map<string, number>();
  for (let k = 0; k < g.indices.length; k += 3) for (let e = 0; e < 3; e++) {
    const a = point(g.indices[k + e]), b = point(g.indices[k + ((e + 1) % 3)]), key = a < b ? `${a} ${b}` : `${b} ${a}`;
    uses.set(key, (uses.get(key) ?? 0) + 1);
  }
  const next = new Map<number, number[]>();
  for (const [key, n] of uses) {
    if (n !== 1) continue;
    const [a, b] = key.split(' ').map(Number);
    next.set(a, [...(next.get(a) ?? []), b]);
    next.set(b, [...(next.get(b) ?? []), a]);
  }
  const seen = new Set<number>(), holes: string[] = [];
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    const loop: number[] = [], todo = [start];
    while (todo.length) {
      const v = todo.pop()!;
      if (seen.has(v)) continue;
      seen.add(v); loop.push(v); todo.push(...next.get(v)!);
    }
    if (loop.length > most) continue;
    const mid = [0, 1, 2].map((a) => loop.reduce((t, v) => t + P[first[v] * 3 + a], 0) / loop.length);
    holes.push(`${loop.length} edges at (${mid.map((x) => x.toFixed(3)).join(', ')})`);
  }
  return holes;
}

const has = (id: string) => pieces.some((p) => p.id === id);
const opens = pieces.filter((p) => p.slot === 'outer' && /_open(_|$)/.test(p.id)).map((p) => p.id);
const tops = ['ara_tank_rib', 'ara_tee_rib'].filter(has);
const problems: string[] = [];
let n = 0;
for (const name of ['Businesswoman', 'The Beach Girl'])
  for (const jacket of opens)
    for (const top of tops) {
      const ch = await buildHuman(lib, { ...DEFAULT_PARAMS, ...PRESETS[name], name, outfit: 'none', top, bottom: has('ara_skirt_denim_midi') ? 'ara_skirt_denim_midi' : DEFAULT_PARAMS.bottom, jacket });
      const holes = smallHoles(ch.mesh, 'Top');
      if (holes.length) problems.push(`${name}: ${top} under ${jacket} has holes: ${holes.join('; ')}`);
      n++;
    }
if (problems.length) {
  console.error(`sewn layers:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`sewn layers: ${n} tops under open outers, no holes`);
