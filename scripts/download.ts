/**
 * Downloads and unzips for npm run setup-assets and the Ara Style data (scripts/style-data.ts).
 */
import { closeSync, createReadStream, createWriteStream, existsSync, mkdirSync, openSync, renameSync, statSync, writeSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Unzip, UnzipInflate } from 'fflate';

const log = (m: string) => console.log(`[setup-assets] ${m}`);

/** Download a URL to a file with progress; reuses a complete earlier download. */
export async function download(url: string, file: string) {
  const head = await fetch(url, { method: 'HEAD' });
  const size = Number(head.headers.get('content-length') ?? 0);
  if (existsSync(file) && size && statSync(file).size === size) return log(`${file}: already downloaded`);
  mkdirSync(dirname(file), { recursive: true });
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`download failed: ${res.status} ${res.statusText} (${url})`);
  const total = Number(res.headers.get('content-length') ?? size);
  let got = 0, shown = -1;
  const body = Readable.fromWeb(res.body as import('node:stream/web').ReadableStream);
  body.on('data', (c: Buffer) => {
    got += c.length;
    const pct = total ? Math.floor((got / total) * 100) : -1;
    if (pct !== shown && pct % 5 === 0) {
      shown = pct;
      process.stdout.write(`\r[setup-assets] downloading ${(got / 1e6).toFixed(0)} / ${(total / 1e6).toFixed(0)} MB (${pct}%)`);
    }
  });
  const part = `${file}.part`;
  await pipeline(body, createWriteStream(part));
  process.stdout.write('\n');
  renameSync(part, file);
}

/** Stream-unzip `zip` into `dest` (never holds the whole archive in memory). */
export async function unzip(zip: string, dest: string) {
  const root = resolve(dest);
  mkdirSync(root, { recursive: true });
  let files = 0;
  const unz = new Unzip((entry) => {
    if (entry.name.endsWith('/')) return;
    const out = resolve(root, entry.name);
    // Refuse entries that would escape the destination ("zip slip").
    if (!out.startsWith(root + sep)) throw new Error(`unsafe path in zip: ${entry.name}`);
    mkdirSync(dirname(out), { recursive: true });
    const fd = openSync(out, 'w');
    entry.ondata = (err, data, final) => {
      if (err) throw err;
      writeSync(fd, data);
      if (final) {
        closeSync(fd);
        files++;
      }
    };
    entry.start();
  });
  unz.register(UnzipInflate);
  for await (const chunk of createReadStream(zip, { highWaterMark: 1 << 20 })) unz.push(chunk as Uint8Array);
  unz.push(new Uint8Array(0), true);
  log(`unzipped ${files} files into ${dest}`);
}
