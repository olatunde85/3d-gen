/**
 * Usage counts from the command line and the MCP server: which commands and tools run, whether they worked, the
 * version, and which assistant app started the MCP server. Never file names, paths, prompts, characters or anything
 * typed. Sent to ara3dgen.com/api/count, which keeps daily totals only (see docs/usage-counts.md).
 *
 * Off with ARA3D_TELEMETRY=0 or DO_NOT_TRACK=1, and off in CI. Only an installed copy counts (one under
 * node_modules, as with npm, npx and global installs), so running from the source never does. A short notice is
 * shown once, on stderr.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { USAGE_EVENTS, usageDetail, type UsageSource } from '../../../src/core/usage-events';
import { cacheRoot } from './safety';
import PACKAGE from '../package.json';

const SITE = 'https://ara3dgen.com/api/count';
const NOTICE = 'ara3d counts which commands and tools run, and whether they worked, to see what to improve. It never sends files, names, paths or prompts. Turn it off with ARA3D_TELEMETRY=0. More: https://ara3dgen.com/docs/usage-counts/';

function endpoint(): string | null {
  const env = process.env;
  const truthy = (value?: string) => value != null && value !== '' && !['0', 'false', 'off', 'no'].includes(value.toLowerCase());
  if (['0', 'false', 'off', 'no'].includes((env.ARA3D_TELEMETRY ?? '').toLowerCase()) || truthy(env.DO_NOT_TRACK)) return null;
  if (env.ARA3D_USAGE_URL) return env.ARA3D_USAGE_URL;
  if (truthy(env.CI)) return null;
  let installed = false;
  try { installed = /[\\/]node_modules[\\/]/.test(fileURLToPath(import.meta.url)); } catch { /* not a file */ }
  return installed ? SITE : null;
}

/** The notice, once per machine (it's remembered in ara3d's cache folder). */
function noticeOnce() {
  try {
    const seen = join(cacheRoot(), 'usage-notice-shown');
    if (existsSync(seen)) return;
    console.error(NOTICE);
    mkdirSync(cacheRoot(), { recursive: true });writeFileSync(seen, '');
  } catch { /* never mind */ }
}

const queue = new Map<string, number>();
let source: UsageSource = 'cli', timer: NodeJS.Timeout | undefined;

/** Adds one to a count, e.g. usage('cli', 'cli.command', 'export:ok'). */
export function usage(from: UsageSource, name: string, detail?: string) {
  if (!endpoint() || !(USAGE_EVENTS[from] as readonly string[]).includes(name)) return;
  source = from;
  const key = `${name}\t${usageDetail(detail)}`;
  queue.set(key, (queue.get(key) ?? 0) + 1);
  // The MCP server runs for hours: send what's there every half minute.
  if (from === 'mcp' && !timer) { timer = setTimeout(() => void sendUsage(), 30_000);timer.unref(); }
}

/** Sends the counts so far, waiting at most a second and a half; never throws. */
export async function sendUsage() {
  clearTimeout(timer);timer = undefined;
  const url = endpoint();
  if (!url || !queue.size) return;
  noticeOnce();
  const events = [...queue].map(([key, n]) => { const [name, detail] = key.split('\t');return n > 1 ? [name, detail, n] : [name, detail]; });
  queue.clear();
  try {
    await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ source, events }), signal: AbortSignal.timeout(1500) });
  } catch { /* offline, or slow: never mind */ }
}

export const usageVersion = PACKAGE.version;
