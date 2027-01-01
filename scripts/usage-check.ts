/**
 * Checks the usage counts (docs/usage-counts.md) end to end, against a local stand-in for ara3dgen.com/api/count:
 *   - the server side: which counts are kept, and from where (src/count-service);
 *   - the apps, in headless Chrome on the built site: a visit to the builder (opened, first character, first change,
 *     a GLB export), Ara Style (a look chosen), Studio and a tool page; nothing after "Turn off usage counts" on the Privacy page; nothing on a
 *     copy not served from ara3dgen.com;
 *   - the command line and MCP server (packages/cli/dist/cli.js): commands, tools, the assistant's name, the notice
 *     shown once, and nothing with ARA3D_TELEMETRY=0 or from a copy not installed from npm.
 * Run npm run build and build the CLI first (npx vite build --config packages/cli/vite.config.ts).
 *   npx tsx scripts/usage-check.ts
 */
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import type { Readable, Writable } from 'node:stream';
import { handleCount, tally } from '../src/count-service';
import { usageBand, usageDetail } from '../src/core/usage-events';

const root = resolve(import.meta.dirname, '..'), dist = join(root, 'dist'), cli = join(root, 'packages/cli/dist/cli.js');
if (!existsSync(join(dist, 'privacy/index.html'))) throw Error('Build the site first: npm run build');
if (!existsSync(cli)) throw Error('Build the CLI first: npx vite build --config packages/cli/vite.config.ts');

// ---- The server side ----

assert.equal(usageDetail('GLB:Animated'), 'glb:animated');
assert.equal(usageDetail('two words'), 'two-words');
assert.equal(usageDetail('<script>'), '');
assert.equal(usageDetail('x'.repeat(80)).length, 64);
assert.equal(usageBand(1.2), 'under-2s');assert.equal(usageBand(7), '5-10s');assert.equal(usageBand(90), 'over-60s');assert.equal(usageBand(NaN), 'unknown');
const t = tally({ source: 'web', events: [['open', 'builder:phone'], ['open', 'builder:phone'], ['builder.export', 'glb', 500], ['mcp.tool', 'x'], ['made-up', 'x'], 'open'] })!;
assert.deepEqual(Object.fromEntries(t.counts), { 'open\tbuilder:phone': 2, 'builder.export\tglb': 20, 'open\t': 1 });
assert.equal(tally({ source: 'elsewhere', events: [['open']] }), null);
assert.equal(tally({ source: 'cli', events: [['open']] }), null);

const rows: unknown[][] = [];
const db = { prepare: () => ({ bind: (...v: unknown[]) => ({ bind: () => { throw Error(); }, run: async () => v }) }), batch: async (s: { run(): Promise<unknown[]> }[]) => { for (const x of s) rows.push(await x.run());return []; } };
const env = { USAGE: db as never, ORIGINS: 'https://ara3dgen.com' };
const post = (body: string, origin?: string) => handleCount(new Request('https://ara3dgen.com/api/count', { method: 'POST', body, headers: origin ? { origin } : {} }), env);
assert.equal((await post(JSON.stringify({ source: 'web', events: [['open', 'studio:computer']] }), 'https://ara3dgen.com')).status, 204);
assert.equal((await post(JSON.stringify({ source: 'web', events: [['open', 'studio:computer']] }), 'https://elsewhere.example')).status, 403);
assert.equal((await post(JSON.stringify({ source: 'web', events: [['open', 'studio:computer']] }))).status, 403);
assert.equal((await post(JSON.stringify({ source: 'cli', events: [['cli.command', 'export:ok']] }))).status, 204);
assert.equal((await post(JSON.stringify({ source: 'cli', events: [['cli.command', 'export:ok']] }), 'https://ara3dgen.com')).status, 403);
assert.equal((await post('{not json')).status, 400);
assert.equal((await post('x'.repeat(9000))).status, 413);
assert.deepEqual(rows.map((r) => r.slice(1)), [['web', 'open', 'studio:computer', 1], ['cli', 'cli.command', 'export:ok', 1]]);
console.log('✓ server: known counts only, app counts from the site only, daily totals');

// ---- A stand-in for the site: the built files, and /api/count recording what's sent ----

type Event = [string, string, number?];
let received: { source: string; events: Event[] }[] = [];
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.wasm': 'application/wasm' };
const server = createServer((req, res) => {
  const path = decodeURIComponent((req.url ?? '/').split('?')[0]);
  if (path === '/api/count') {
    let body = '';req.on('data', (c) => (body += c));
    req.on('end', () => { try { received.push(JSON.parse(body)); } catch { /* counted as nothing */ } res.statusCode = 204;res.end(); });
    return;
  }
  let file = resolve(dist, '.' + path);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(dist) || !existsSync(file)) { res.statusCode = 404;res.end();return; }
  res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');res.end(readFileSync(file));
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const port = (server.address() as { port: number }).port, site = `http://127.0.0.1:${port}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const counted = (source: string) => received.filter((r) => r.source === source).flatMap((r) => r.events.map(([name, detail = '', n = 1]) => ({ name, detail, n })));
const has = (source: string, name: string, detail?: RegExp) => counted(source).some((e) => e.name === name && (!detail || detail.test(e.detail)));
async function waitFor(check: () => boolean, label: string, ms = 10000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (check()) return;await sleep(100); }
  throw Error(`${label}: not counted. Got ${JSON.stringify(received)}`);
}

// ---- The apps ----

const profile = mkdtempSync(join(tmpdir(), 'ara-usage-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--mute-audio', '--use-angle=metal', '--no-first-run', `--user-data-dir=${profile}`, '--remote-debugging-pipe', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const input = chrome.stdio[3] as Writable, output = chrome.stdio[4] as Readable, pending = new Map<number, (m: any) => void>();
let seq = 0, session = '', buffer = '';
output.on('data', (c: Buffer) => { buffer += c.toString();let n;while ((n = buffer.indexOf('\0')) >= 0) { const m = JSON.parse(buffer.slice(0, n));buffer = buffer.slice(n + 1);if (m.id) { pending.get(m.id)?.(m);pending.delete(m.id); } } });
const send = <T = any>(method: string, params: object = {}, attach = true) => new Promise<T>((ok, fail) => { const id = ++seq;pending.set(id, (m) => (m.error ? fail(Error(m.error.message)) : ok(m.result)));input.write(JSON.stringify({ id, method, params, ...(attach && session ? { sessionId: session } : {}) }) + '\0'); });
const evaluate = async <T = any>(expression: string): Promise<T> => { const r = await send<any>('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);return r.result.value; };
async function until(expression: string, label: string, ms = 90000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await evaluate(expression).catch(() => false)) return;await sleep(200); }
  throw Error(`Timed out: ${label}`);
}
const go = async (path: string) => { await send('Page.navigate', { url: path.startsWith('about:') ? path : site + path });await sleep(300); };

try {
  const { targetId } = await send<{ targetId: string }>('Target.createTarget', { url: 'about:blank' }, false);
  session = (await send<{ sessionId: string }>('Target.attachToTarget', { targetId, flatten: true }, false)).sessionId;
  await send('Page.enable');await send('Runtime.enable');
  await send('Browser.setDownloadBehavior', { behavior: 'deny' }, false);
  await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });

  // A copy not served from ara3dgen.com sends nothing.
  await go('/app/');
  await until(`document.getElementById('loading')?.hidden === true`, 'the builder\'s first character');
  await go('about:blank');await sleep(1500);
  assert.equal(received.length, 0, `a self-hosted copy sent counts: ${JSON.stringify(received)}`);

  // The test stands in for ara3dgen.com from here on.
  await go('/privacy/');
  await evaluate(`localStorage.setItem('ara-usage-endpoint', '/api/count')`);

  // The builder: opened, the first character, the first change, an export.
  await go('/app/');
  await until(`document.getElementById('loading')?.hidden === true`, 'the builder\'s first character');
  await evaluate(`document.getElementById('randomize').click()`);
  await sleep(1500);
  await evaluate(`document.getElementById('export-go').click()`);
  await until(`/Saved|failed/.test(document.body.innerText)`, 'the export', 120000);
  await go('about:blank');
  await waitFor(() => has('web', 'builder.export'), 'builder export');
  for (const [name, detail] of [['open', /^builder:computer$/], ['ready', /^builder:computer:(under-2s|\d+-\d+s|over-60s)$/], ['builder.edit', /^$/], ['builder.export', /^(glb|fbx|obj|all):(static|rigged|animated)$/]] as const) {
    assert.ok(has('web', name, detail), `builder: ${name} ${detail} missing from ${JSON.stringify(counted('web'))}`);
  }
  assert.ok(!has('web', 'builder.export-failed'), 'the builder export failed');
  console.log(`✓ builder: ${counted('web').map((e) => `${e.name} ${e.detail}`).join(', ')}`);

  // Studio: opened and ready.
  received = [];
  await go('/studio/');
  await until(`document.getElementById('loading')?.hidden === true || !document.getElementById('loading')?.offsetParent`, 'Studio');
  await sleep(1000);
  await go('about:blank');
  await waitFor(() => has('web', 'ready', /^studio:/), 'Studio ready');
  assert.ok(has('web', 'open', /^studio:computer$/));
  console.log(`✓ studio: ${counted('web').map((e) => `${e.name} ${e.detail}`).join(', ')}`);

  // Ara Style: opened, the first look, a look chosen (the first change).
  received = [];
  await go('/style/');
  await until(`document.getElementById('loading')?.hidden === true && document.querySelectorAll('#strip .fig').length > 1`, 'Ara Style\'s first look', 120000);
  await evaluate(`document.querySelector('#strip .fig:not(.on)').click()`);
  await sleep(1500);
  await go('about:blank');
  await waitFor(() => has('web', 'style.look'), 'a look chosen in Ara Style');
  for (const [name, detail] of [['open', /^style:computer$/], ['ready', /^style:computer:(under-2s|\d+-\d+s|over-60s)$/], ['style.look', /^l\d+\w*$/], ['style.edit', /^$/]] as const) {
    assert.ok(has('web', name, detail), `style: ${name} ${detail} missing from ${JSON.stringify(counted('web'))}`);
  }
  console.log(`✓ style: ${counted('web').map((e) => `${e.name} ${e.detail}`).join(', ')}`);

  // A tool page: opened.
  received = [];
  await go('/tools/code-animations/');await sleep(1500);
  await go('about:blank');
  await waitFor(() => has('web', 'open', /^clips:computer$/), 'the code animations page');
  console.log('✓ tools: open clips:computer');

  // The Privacy page's switch: off, then nothing is sent.
  await go('/privacy/');
  await until(`!document.getElementById('usage-toggle').hidden`, 'the usage switch');
  assert.match(await evaluate<string>(`document.getElementById('usage-state').textContent`), /on in this browser/);
  await evaluate(`document.getElementById('usage-toggle').click()`);
  assert.match(await evaluate<string>(`document.getElementById('usage-state').textContent`), /off in this browser/);
  assert.equal(await evaluate(`localStorage.getItem('ara-usage-off')`), '1');
  received = [];
  await go('/tools/code-animations/');await sleep(1500);await go('about:blank');await sleep(1500);
  assert.equal(received.length, 0, 'counts were sent after turning them off');
  await go('/privacy/');
  await evaluate(`document.getElementById('usage-toggle').click()`);
  assert.equal(await evaluate(`localStorage.getItem('ara-usage-off')`), null);
  console.log('✓ privacy: the switch turns counts off and back on');
} finally {
  chrome.kill();
  await new Promise((r) => { chrome.once('exit', r);setTimeout(r, 3000); });
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* A leftover temp folder is harmless. */ }
}

// ---- The command line and MCP server ----

const cache = mkdtempSync(join(tmpdir(), 'ara-usage-cache-'));
const cliEnv = (extra: Record<string, string>) => {
  const e: Record<string, string | undefined> = { ...process.env, ARA3D_CACHE: cache, ARA3D_DATA: join(root, 'public/assets'), ...extra };
  for (const key of ['CI', 'DO_NOT_TRACK', 'ARA3D_TELEMETRY']) if (!(key in extra)) delete e[key];
  return e as NodeJS.ProcessEnv;
};
const url = `${site}/api/count`;
/** Runs the CLI without blocking this process, which is also the server it sends to. */
const run = (args: string[], env: NodeJS.ProcessEnv) => new Promise<{ status: number | null; stderr: string }>((done) => {
  const child = spawn(process.execPath, [cli, ...args], { env, stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';child.stderr.on('data', (c) => (stderr += c));
  child.on('exit', (status) => done({ status, stderr }));
});
try {
  received = [];
  const first = await run(['presets'], cliEnv({ ARA3D_USAGE_URL: url }));
  assert.equal(first.status, 0);
  assert.match(first.stderr, /ARA3D_TELEMETRY=0/, 'the notice on the first run');
  const second = await run(['nonsense'], cliEnv({ ARA3D_USAGE_URL: url }));
  assert.equal(second.status, 1);
  assert.doesNotMatch(second.stderr, /ARA3D_TELEMETRY/, 'the notice shows once');
  assert.ok(has('cli', 'cli.command', /^presets:ok$/) && has('cli', 'cli.command', /^unknown:failed$/) && has('cli', 'cli.version', /^\d+\.\d+\.\d+$/), JSON.stringify(received));
  console.log(`✓ command line: ${counted('cli').map((e) => `${e.name} ${e.detail}`).join(', ')}`);

  received = [];
  await run(['presets'], cliEnv({ ARA3D_USAGE_URL: url, ARA3D_TELEMETRY: '0' }));
  await run(['presets'], cliEnv({ ARA3D_USAGE_URL: url, DO_NOT_TRACK: '1' }));
  // Without a test address, a copy that isn't installed from npm (this one) never counts.
  await run(['presets'], cliEnv({}));
  assert.equal(received.length, 0, 'counts sent though turned off');
  console.log('✓ command line: nothing with ARA3D_TELEMETRY=0, DO_NOT_TRACK=1 or from a copy not installed from npm');

  received = [];
  const mcp = spawn(process.execPath, [cli, 'mcp'], { env: cliEnv({ ARA3D_USAGE_URL: url }), stdio: ['pipe', 'pipe', 'pipe'] });
  const lines: string[] = [];let out = '';
  mcp.stdout.on('data', (c: Buffer) => { out += c;let n;while ((n = out.indexOf('\n')) >= 0) { lines.push(out.slice(0, n));out = out.slice(n + 1); } });
  const ask = (m: object) => mcp.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
  ask({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'Usage Check', version: '1' } } });
  ask({ id: 2, method: 'tools/call', params: { name: 'list_presets', arguments: {} } });
  ask({ id: 3, method: 'tools/call', params: { name: 'create_character', arguments: { preset: 'No Such Preset' } } });
  const end = Date.now() + 60000;
  while (lines.length < 3 && Date.now() < end) await sleep(100);
  mcp.stdin.end();
  await new Promise((r) => mcp.once('exit', r));
  assert.ok(has('mcp', 'mcp.start', /^usage-check$/) && has('mcp', 'mcp.version') && has('mcp', 'mcp.tool', /^list_presets:ok$/) && has('mcp', 'mcp.tool', /^create_character:failed$/), JSON.stringify(received));
  assert.ok(!has('cli', 'cli.command', /^mcp:/), 'the MCP server is counted by its tools, not as a command');
  console.log(`✓ MCP server: ${counted('mcp').map((e) => `${e.name} ${e.detail}`).join(', ')}`);
} finally {
  server.close();
  rmSync(cache, { recursive: true, force: true });
}
console.log('Usage counts: all checks passed.');
