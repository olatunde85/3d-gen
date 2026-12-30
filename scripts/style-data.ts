/**
 * Ara Style's clothes, shoes, belts, bags and looks live in a GitHub release, not in git, so updating them never grows
 * the repository. `scripts/style-data.json` records which version the site uses.
 *
 *   npm run style:fetch      downloads them into vendor/style (npm run setup-assets runs this unless given --no-style)
 *   npm run style:publish    packs the finished pieces in vendor/sewn, uploads them and records them in style-data.json
 *
 * The dev server and the site build add vendor/style to the asset folder (scripts/style-assets.ts). Without it, the
 * builder lists only the other clothes and Ara Style says how to download its wardrobe.
 * Set ARA_SKIP_STYLE=1 to skip the download, as --no-style does.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync, type Zippable } from 'fflate';
import { download, unzip } from './download';

interface Manifest { repo: string; release: string; asset?: string; sha256?: string; size?: number }
interface PieceEntry { id: string; file: string; thumb?: string; material?: Record<string, unknown>; states?: Record<string, string> }
interface LookEntry { id: string; top: string; jacket?: string; bottom: string; shoes: string }

const root = resolve(import.meta.dirname, '..'), manifestFile = join(root, 'scripts/style-data.json');
const vendor = join(root, 'vendor'), style = join(vendor, 'style'), sewn = join(vendor, 'sewn');
const manifest = JSON.parse(readFileSync(manifestFile, 'utf8')) as Manifest;
const log = (m: string) => console.log(`[style] ${m}`);
const url = (asset: string) => `https://github.com/${manifest.repo}/releases/download/${manifest.release}/${asset}`;
/** Cloudflare serves files up to 25 MiB; every file stays under this. */
const MAX_FILE = 24 * 1024 * 1024;

async function fileSha(file: string) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file, { highWaterMark: 1 << 20 })) hash.update(chunk as Buffer);
  return hash.digest('hex');
}

/** The version vendor/style holds, or undefined. */
export const styleVersion = () => (existsSync(join(style, '.version')) ? readFileSync(join(style, '.version'), 'utf8').trim() : undefined);
export const STYLE_MANIFEST = manifest;

export async function fetchStyleData() {
  if (process.env.ARA_SKIP_STYLE || process.argv.includes('--no-style')) return log('Ara Style wardrobe: skipped');
  if (!manifest.asset || !manifest.sha256) return log('Ara Style wardrobe: not published yet');
  if (styleVersion() === manifest.sha256) return log('Ara Style wardrobe: already present');
  const zip = join(vendor, 'dl', manifest.asset);
  log(`Ara Style wardrobe: downloading (~${Math.round((manifest.size ?? 0) / 1e6)} MB; skip it with npm run setup-assets -- --no-style)…`);
  await download(url(manifest.asset), zip);
  if ((await fileSha(zip)) !== manifest.sha256) { rmSync(zip, { force: true }); throw Error('Ara Style wardrobe: the download failed its checksum; run the command again.'); }
  const part = `${style}.part`;
  rmSync(part, { recursive: true, force: true });
  await unzip(zip, part);
  writeFileSync(join(part, '.version'), manifest.sha256 + '\n');
  rmSync(style, { recursive: true, force: true });
  renameSync(part, style);
  rmSync(zip, { force: true });
}

const readJson = <T>(file: string, fallback?: T): T => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : (fallback as T));
const IMAGE = /\.(jpe?g|png|webp)$/;

/** A pack's PNG normal maps as JPEG, for a pack over the file limit. */
async function smallerPack(file: string) {
  const sharp = (await import('sharp')).default;
  const pack = JSON.parse(readFileSync(file, 'utf8')) as { garments: { normal?: string }[] };
  for (const g of pack.garments) {
    if (!g.normal?.startsWith('iVBOR')) continue;
    g.normal = (await sharp(Buffer.from(g.normal, 'base64')).jpeg({ quality: 95 }).toBuffer()).toString('base64');
  }
  return Buffer.from(JSON.stringify(pack));
}

/**
 * The release: every piece with a wardrobe note (with the pieces it changes into when worn open or rolled), the shoes,
 * the accessory packs, and the looks made only of those. Pieces and packs still being reworked are listed in
 * vendor/sewn/release.json ({ "hold": [ids, pack ids] }) and stay out, with their looks.
 */
async function collect() {
  const pieces = readJson<PieceEntry[]>(join(sewn, 'pieces.json')), notes = readJson<Record<string, unknown>>(join(sewn, 'style/wardrobe.json'));
  const accessories = readJson<Record<string, PieceEntry[]>>(join(sewn, 'accessories.json'), {});
  const hold = new Set(readJson<{ hold?: string[] }>(join(sewn, 'release.json'), {}).hold ?? []);
  const byId = new Map(pieces.map((p) => [p.id, p])), keep = new Set<string>();
  for (const id of Object.keys(notes)) {
    const p = byId.get(id);
    if (!p || hold.has(id)) continue;
    keep.add(id);
    for (const v of Object.values(p.states ?? {})) keep.add(v);
  }
  const shipped = pieces.filter((p) => keep.has(p.id));
  const extra = Object.fromEntries(Object.entries(accessories).map(([k, list]) => [k, list.filter((a) => !hold.has(a.id))]));
  const sewnIds = new Set([...shipped, ...Object.values(extra).flat()].map((p) => p.id));
  // Only Ara's own pieces must be in the release; the older catalog's are on every site already.
  const ok = (id?: string) => !id || id === 'none' || !id.startsWith('ara_') || sewnIds.has(id);
  const looks = readJson<LookEntry[]>(join(sewn, 'style/looks.json')).filter((l) => ok(l.top) && ok(l.jacket) && ok(l.bottom) && ok(l.shoes));
  const shippedNotes = Object.fromEntries(Object.entries(notes).filter(([id]) => keep.has(id)));

  const files: Record<string, Buffer> = {};
  const add = (rel: string, from = join(sewn, rel)) => {
    if (!existsSync(from)) throw Error(`style: ${rel} is missing from vendor/sewn`);
    files[rel] = readFileSync(from);
  };
  for (const p of [...shipped, ...Object.values(extra).flat()]) {
    add(p.file);
    if (p.thumb) add(p.thumb);
    for (const v of new Set(Object.values(p.material ?? {}))) if (typeof v === 'string' && IMAGE.test(v)) add(`textures/${v}`);
  }
  files['pieces.json'] = Buffer.from(JSON.stringify(shipped));
  files['LICENSE.txt'] = Buffer.from(
    "Ara Style's wardrobe (its clothes, shoes, belts, bags and hats, their textures, and the looks with their pictures)\n" +
    'is made by Ara 3D Gen and licensed under Creative Commons Attribution 4.0 International (CC BY 4.0):\n' +
    'https://creativecommons.org/licenses/by/4.0/\n\nCredit: "Ara Style wardrobe by Ara 3D Gen (ara3dgen.com)".\n',
  );
  files['accessories.json'] = Buffer.from(JSON.stringify(extra));
  files['style/looks.json'] = Buffer.from(JSON.stringify(looks, null, 1));
  files['style/wardrobe.json'] = Buffer.from(JSON.stringify(shippedNotes, null, 1));
  add('style/muses.json');
  for (const name of readdirSync(join(sewn, 'style'))) {
    const look = name.match(/^(L\w+)\.jpg$/)?.[1], piece = name.match(/^piece_(\w+)\.jpg$/)?.[1];
    if (name.startsWith('muse_') || (look && looks.some((l) => l.id === look)) || (piece && keep.has(piece))) add(`style/${name}`);
    if (name.endsWith('.ara-pack.json') && !hold.has(name.slice(0, -'.ara-pack.json'.length))) {
      const from = join(sewn, 'style', name);
      files[`style/${name}`] = statSync(from).size > MAX_FILE ? await smallerPack(from) : readFileSync(from);
    }
  }
  const big = Object.entries(files).filter(([, b]) => b.length > MAX_FILE).map(([n]) => n);
  if (big.length) throw Error(`style: over ${MAX_FILE / 2 ** 20} MiB, which the site can't serve: ${big.join(', ')}`);
  return { files, pieces: shipped.length, shoes: extra.shoes?.length ?? 0, looks: looks.length, held: [...hold] };
}

async function publishStyleData(dryRun: boolean) {
  const { files, ...counts } = await collect();
  const entries: Zippable = {};
  // Pictures are compressed already; a fixed date keeps the zip, and so its checksum, the same for the same files.
  for (const name of Object.keys(files).sort()) entries[name] = [files[name], { mtime: new Date('2026-01-01T00:00:00Z'), level: IMAGE.test(name) ? 0 : 6 }];
  const zip = Buffer.from(zipSync(entries)), sha = createHash('sha256').update(zip).digest('hex');
  log(`${counts.pieces} pieces, ${counts.shoes} shoes, ${counts.looks} looks; held back: ${counts.held.join(', ') || 'none'}`);
  log(`${Object.keys(files).length} files, ${(zip.length / 1e6).toFixed(1)} MB`);
  // vendor/style becomes the release, so the dev server and the site build show what was published.
  const install = () => {
    rmSync(style, { recursive: true, force: true });
    for (const [name, bytes] of Object.entries(files)) { const out = join(style, name); mkdirSync(join(out, '..'), { recursive: true }); writeFileSync(out, bytes); }
    writeFileSync(join(style, '.version'), sha + '\n');
  };
  if (dryRun) { install(); return log('dry run: installed in vendor/style, nothing uploaded'); }
  if (sha === manifest.sha256) { install(); return log('unchanged since the last publish'); }
  const gh = (...args: string[]) => execFileSync('gh', [...args, '--repo', manifest.repo], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  try { gh('release', 'view', manifest.release); }
  catch { gh('release', 'create', manifest.release, '--prerelease', '--latest=false', '--title', 'Ara Style wardrobe', '--notes', 'Clothes, shoes, belts, bags and looks for Ara Style, downloaded by `npm run setup-assets`. Not a software release.'); }
  // Each version gets its own asset name, so earlier checkouts keep working.
  const asset = `ara-style-${sha.slice(0, 12)}.zip`, out = join(root, 'out/style');
  mkdirSync(out, { recursive: true });writeFileSync(join(out, asset), zip);
  gh('release', 'upload', manifest.release, join(out, asset), '--clobber');
  writeFileSync(manifestFile, JSON.stringify({ ...manifest, asset, sha256: sha, size: zip.length }, null, 2) + '\n');
  install();
  log(`published ${asset}; commit scripts/style-data.json`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === 'publish') await publishStyleData(process.argv.includes('--dry-run'));
  else await fetchStyleData();
}
