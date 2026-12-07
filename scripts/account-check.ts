/**
 * Checks Ara accounts end to end on this computer: the account service (src/account-service) runs in Wrangler with a
 * local database, against a stand-in Google and GitHub (which check PKCE as the real ones do) and passkeys made here
 * with Web Crypto. Signing in, the same person by verified email, adding and removing ways, recovery codes, signing
 * out, deleting the account, and the refusals: another site, a stale challenge, a wrong signature.
 *   npm run test:accounts
 */
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { b64url, sha256 } from '../src/account-service/crypto';

const root = resolve(import.meta.dirname, '..'), state = mkdtempSync(join(tmpdir(), 'ara-accounts-')), PORT = 8799, SITE = `http://localhost:${PORT}`;
const config = join(root, 'wrangler.accounts.jsonc');

// ---- A stand-in Google and GitHub ----
const people: Record<string, { sub: string; name: string; email: string; verified: boolean }> = {
  ada: { sub: 'g-ada', name: 'Ada Google', email: 'Ada@Example.com', verified: true },
  adaHub: { sub: '101', name: 'Ada Hub', email: 'ada@example.com', verified: true },
  sam: { sub: '202', name: 'Sam Hub', email: 'sam@example.com', verified: true },
  kim: { sub: '303', name: 'Kim Hub', email: 'kim@example.com', verified: false },
};
let next = 'ada';
const codes = new Map<string, { who: string; challenge: string; redirect: string }>();
const fake = createServer(async (req, res) => {
  const url = new URL(req.url!, 'http://x');
  if (url.pathname.endsWith('/authorize')) {
    const code = b64url(crypto.getRandomValues(new Uint8Array(12)));
    assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
    codes.set(code, { who: next, challenge: url.searchParams.get('code_challenge')!, redirect: url.searchParams.get('redirect_uri')! });
    res.writeHead(302, { location: `${url.searchParams.get('redirect_uri')}?code=${code}&state=${url.searchParams.get('state')}` }).end();return;
  }
  if (url.pathname.endsWith('/token')) {
    let text = '';for await (const chunk of req) text += chunk;
    const form = new URLSearchParams(text), grant = codes.get(form.get('code') ?? '');
    // PKCE, as the providers check it: the verifier must hash to the challenge sent at the start.
    if (!grant || b64url(await sha256(form.get('code_verifier') ?? '')) !== grant.challenge || form.get('redirect_uri') !== grant.redirect) { res.writeHead(400, { 'content-type': 'application/json' }).end(JSON.stringify({ error: 'invalid_grant' }));return; }
    codes.delete(form.get('code')!);
    const p = people[grant.who];
    if (url.pathname.startsWith('/google')) {
      const claims = { iss: 'https://accounts.google.com', aud: 'google-id', sub: p.sub, name: p.name, email: p.email, email_verified: p.verified, picture: 'https://example.com/ada.png', exp: Math.floor(Date.now() / 1000) + 600 };
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ id_token: `x.${b64url(new TextEncoder().encode(JSON.stringify(claims)))}.y` }));
    } else res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ access_token: `t-${grant.who}` }));
    return;
  }
  const who = (req.headers.authorization ?? '').replace('Bearer t-', ''), p = people[who];
  if (url.pathname === '/github/api/user') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ id: Number(p.sub), login: p.name.split(' ')[0].toLowerCase(), name: p.name, avatar_url: 'https://example.com/a.png' }));return; }
  if (url.pathname === '/github/api/user/emails') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify([{ email: p.email, primary: true, verified: p.verified }]));return; }
  res.writeHead(404).end();
});
await new Promise<void>((ok) => fake.listen(0, '127.0.0.1', ok));
const FAKE = `http://127.0.0.1:${(fake.address() as { port: number }).port}`;

// ---- The service, in Wrangler, with a fresh local database ----
execFileSync('npx', ['wrangler@4', 'd1', 'migrations', 'apply', 'ACCOUNTS', '--local', '-c', config, '--persist-to', state], { cwd: root, stdio: 'ignore' });
const vars = { SESSION_SECRET: 'a-test-secret-that-is-long-enough-for-accounts', ORIGINS: SITE, RP_ID: 'localhost',
  GOOGLE_CLIENT_ID: 'google-id', GOOGLE_CLIENT_SECRET: 's', GOOGLE_AUTHORIZE_URL: `${FAKE}/google/authorize`, GOOGLE_TOKEN_URL: `${FAKE}/google/token`,
  GITHUB_CLIENT_ID: 'github-id', GITHUB_CLIENT_SECRET: 's', GITHUB_AUTHORIZE_URL: `${FAKE}/github/authorize`, GITHUB_TOKEN_URL: `${FAKE}/github/token`, GITHUB_API_URL: `${FAKE}/github/api` };
const worker = spawn('npx', ['wrangler@4', 'dev', '-c', config, '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', state, ...Object.entries(vars).flatMap(([k, v]) => ['--var', `${k}:${v}`])], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';worker.stdout.on('data', (d) => { log += d; });worker.stderr.on('data', (d) => { log += d; });
const stop = () => { worker.kill();fake.close();try { rmSync(state, { recursive: true, force: true }); } catch { /* left for the system to clear */ } };
process.on('exit', stop);
for (let i = 0; ; i++) {
  if (i > 120) { console.error(log);throw Error('The account service did not start.'); }
  try { if ((await fetch(`${SITE}/api/auth/me`)).ok) break; } catch { /* not yet */ }
  await new Promise((r) => setTimeout(r, 500));
}

// ---- A browser: its cookies, and requests from the site ----
class Browser {
  jar = new Map<string, string>();
  take(res: Response) { for (const c of res.headers.getSetCookie()) { const [pair, ...attrs] = c.split(/;\s*/), i = pair.indexOf('='), name = pair.slice(0, i), value = decodeURIComponent(pair.slice(i + 1));if (attrs.some((a) => /^max-age=0$/i.test(a)) || !value) this.jar.delete(name);else this.jar.set(name, value); } return res; }
  headers(extra: Record<string, string> = {}) { return { cookie: [...this.jar].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('; '), ...extra }; }
  async get(path: string) { return this.take(await fetch(path.startsWith('http') ? path : SITE + path, { headers: this.headers(), redirect: 'manual' })); }
  async post(path: string, data: unknown = {}, origin = SITE) { return this.take(await fetch(SITE + path, { method: 'POST', headers: this.headers({ origin, 'content-type': 'application/json' }), body: JSON.stringify(data) })); }
  async me() { return (await (await this.get('/api/auth/me')).json()) as { user: { name: string; picture: string | null } | null; ways?: { kind: string; id: string }[]; providers: { id: string }[]; recoveryCodes?: number }; }
  /** Through Google or GitHub and back, as `who`. Returns where it came back to and the note it left. */
  async oauth(provider: string, who: string, extra = '') {
    next = who;
    const start = await this.get(`/api/auth/${provider}/start?return=${encodeURIComponent('/educate/#template=loops')}${extra}`);
    assert.equal(start.status, 302, `${provider} start redirects`);
    const atProvider = await fetch(start.headers.get('location')!, { redirect: 'manual' });
    const back = await this.get(atProvider.headers.get('location')!);
    assert.equal(back.status, 302, 'the callback redirects back');
    const note = this.jar.get('ara_account_note');this.jar.delete('ara_account_note');
    return { to: back.headers.get('location'), note };
  }
}

// ---- Passkeys, made here as a device would ----
const enc = new TextEncoder();
function derOf(raw: Uint8Array) {
  const int = (b: Uint8Array) => { let i = 0;while (i < b.length - 1 && b[i] === 0) i++;let v = b.slice(i);if (v[0] & 0x80) v = Uint8Array.of(0, ...v);return Uint8Array.of(0x02, v.length, ...v); };
  const r = int(raw.slice(0, 32)), s = int(raw.slice(32));return Uint8Array.of(0x30, r.length + s.length, ...r, ...s);
}
class Device {
  keys!: CryptoKeyPair; id = crypto.getRandomValues(new Uint8Array(16)); counter = 0;
  async make() { this.keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;return this; }
  async authData(flags: number, attested: boolean) {
    const head = new Uint8Array(37);head.set(await sha256('localhost'));head[32] = flags;new DataView(head.buffer).setUint32(33, this.counter);
    if (!attested) return head;
    return Uint8Array.of(...head, ...new Uint8Array(16), 0, this.id.length, ...this.id);
  }
  async create(options: { challenge: string }, origin = SITE) {
    const clientData = enc.encode(JSON.stringify({ type: 'webauthn.create', challenge: options.challenge, origin }));
    return { id: b64url(this.id), clientDataJSON: b64url(clientData), authenticatorData: b64url(await this.authData(0x45, true)), publicKey: b64url(new Uint8Array(await crypto.subtle.exportKey('spki', this.keys.publicKey))), alg: -7 };
  }
  async sign(options: { challenge: string }, opts: { origin?: string; tamper?: boolean } = {}) {
    const clientData = enc.encode(JSON.stringify({ type: 'webauthn.get', challenge: options.challenge, origin: opts.origin ?? SITE })), auth = await this.authData(0x05, false);
    const signed = Uint8Array.of(...auth, ...await sha256(clientData));
    const raw = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, this.keys.privateKey, signed));
    if (opts.tamper) raw[5] ^= 1;
    return { id: b64url(this.id), clientDataJSON: b64url(clientData), authenticatorData: b64url(auth), signature: b64url(derOf(raw)) };
  }
}
const error = async (res: Response) => ((await res.json()) as { error?: string }).error ?? '';

try {
  // Signed out: the ways on offer.
  const a = new Browser();
  const out = await a.me();
  assert.equal(out.user, null);assert.deepEqual(out.providers.map((p) => p.id), ['google', 'github'], 'providers with keys set are offered');
  console.log('OK signed out, Google and GitHub offered');

  // Google: a new account, back where they were.
  const g = await a.oauth('google', 'ada');
  assert.equal(g.to, '/educate/#template=loops', 'back to the page they signed in from');assert.equal(g.note, 'welcome');
  let me = await a.me();
  assert.equal(me.user?.name, 'Ada Google');assert.equal(me.user?.picture, 'https://example.com/ada.png');
  assert.deepEqual(me.ways?.map((w) => w.kind), ['google']);
  console.log('OK Google: a new account, signed in, back on the page');

  // GitHub with the same verified email (in other letters): the same account.
  const b = new Browser();
  await b.oauth('github', 'adaHub');
  me = await b.me();
  assert.equal(me.user?.name, 'Ada Google', 'the same person by verified email');
  assert.deepEqual(me.ways?.map((w) => w.kind).sort(), ['github', 'google']);
  // An unverified email never joins an account.
  const k = new Browser();await k.oauth('github', 'kim');assert.equal((await k.me()).user?.name, 'Kim Hub');
  console.log('OK the same verified email is the same account; an unverified one is not');

  // Adding a way: Sam's GitHub to Ada's account? Sam has none yet, so it's added. Kim's is taken.
  const added = await a.oauth('github', 'sam', '&link=1');
  assert.equal(added.note, 'added');
  assert.equal((await a.me()).ways?.length, 3);
  const taken = await a.oauth('github', 'kim', '&link=1');
  assert.equal(taken.note, 'taken', 'a provider account on another Ara account is not moved');
  // Removing it again.
  assert.equal((await a.post('/api/auth/remove', { kind: 'github', id: '202' })).status, 200);
  assert.equal((await a.me()).ways?.length, 2);
  console.log('OK ways added (not taken from another account) and removed');

  // A forged or stale return, and a stray callback.
  const evil = await a.get('/api/auth/google/start?return=//evil.example/x');
  next = 'ada';const there = await fetch(evil.headers.get('location')!, { redirect: 'manual' }), home = await a.get(there.headers.get('location')!);
  assert.equal(home.headers.get('location'), '/', 'only paths on the site');
  const stray = await new Browser().get('/api/auth/google/callback?code=x&state=y');
  assert.equal(stray.status, 302);assert.match(stray.headers.getSetCookie().join(), /ara_account_note=expired/, 'a callback without its start is refused');
  console.log('OK returns stay on the site; stray callbacks are refused');

  // Passkeys: a new account with only a passkey, its recovery codes, then signing in with it.
  const p = new Browser(), device = await new Device().make();
  const first = await p.post('/api/auth/passkey/options', { mode: 'register', name: 'Lin' });
  let options = await first.json() as { challenge: string; rp: { id: string }; user: { name: string }; error?: string };
  assert.equal(first.status, 200, options.error ?? "passkey options");
  assert.equal(options.rp.id, 'localhost');assert.equal(options.user.name, 'Lin');
  const made = await p.post('/api/auth/passkey/register', { ...await device.create(options), name: 'Lin' });
  const madeBody = await made.json() as { recoveryCodes: string[] };
  assert.equal(made.status, 200);assert.equal(madeBody.recoveryCodes.length, 8, 'eight recovery codes');
  me = await p.me();
  assert.equal(me.user?.name, 'Lin');assert.deepEqual(me.ways?.map((w) => w.kind), ['passkey']);assert.equal(me.recoveryCodes, 8);
  const q = new Browser();
  options = await (await q.post('/api/auth/passkey/options', { mode: 'login' })).json() as typeof options;
  assert.equal((await q.post('/api/auth/passkey/login', await device.sign(options))).status, 200);
  assert.equal((await q.me()).user?.name, 'Lin', 'signed in with the passkey');
  console.log('OK a passkey account: made, recovery codes, signed in with it');

  // Refusals: another site's page, the wrong site in the passkey, a wrong signature, a used challenge, a lost cookie.
  assert.equal((await q.post('/api/auth/passkey/options', { mode: 'login' }, 'https://evil.example')).status, 403, 'requests from another site are refused');
  const r = new Browser();
  options = await (await r.post('/api/auth/passkey/options', { mode: 'login' })).json() as typeof options;
  assert.match(await error(await r.post('/api/auth/passkey/login', await device.sign(options, { origin: 'https://evil.example' }))), /another site/);
  options = await (await r.post('/api/auth/passkey/options', { mode: 'login' })).json() as typeof options;
  assert.match(await error(await r.post('/api/auth/passkey/login', await device.sign(options, { tamper: true }))), /didn't match/);
  options = await (await r.post('/api/auth/passkey/options', { mode: 'login' })).json() as typeof options;
  const other = await device.sign({ challenge: b64url(crypto.getRandomValues(new Uint8Array(32))) });
  assert.match(await error(await r.post('/api/auth/passkey/login', other)), /expired/, 'a signature for another challenge is refused');
  r.jar.clear();
  assert.match(await error(await r.post('/api/auth/passkey/login', await device.sign(options))), /expired/, 'without its challenge cookie, refused');
  assert.equal((await r.me()).user, null, 'and nobody is signed in');
  console.log('OK refused: other sites, wrong signatures, stale challenges');

  // A second passkey on the account, and the only way can't be removed.
  const second = await new Device().make();
  options = await (await p.post('/api/auth/passkey/options', { mode: 'add' })).json() as typeof options;
  assert.equal((await p.post('/api/auth/passkey/register', await second.create(options))).status, 200);
  assert.equal((await p.me()).ways?.length, 2);
  const g2 = new Browser();await g2.oauth('google', 'ada');
  assert.match(await error(await g2.post('/api/auth/remove', { kind: 'github', id: '101' })), /^$/);
  assert.match(await error(await g2.post('/api/auth/remove', { kind: 'google', id: 'g-ada' })), /only way/, 'the last way to sign in stays');
  console.log('OK a passkey added to an account; the last way to sign in stays');

  // Recovery codes: one signs in once.
  const code = madeBody.recoveryCodes[0].toUpperCase(), lost = new Browser();
  assert.equal((await lost.post('/api/auth/recover', { code })).status, 200);
  assert.equal((await lost.me()).user?.name, 'Lin');
  assert.match(await error(await new Browser().post('/api/auth/recover', { code })), /used/, 'a code works once');
  const fresh = await (await lost.post('/api/auth/recovery-codes')).json() as { recoveryCodes: string[] };
  assert.equal(fresh.recoveryCodes.length, 8);
  assert.match(await error(await new Browser().post('/api/auth/recover', { code: madeBody.recoveryCodes[1] })), /isn't right/, 'new codes replace the old');
  console.log('OK recovery codes sign in once, and can be replaced');

  // Signing out here, then everywhere.
  assert.equal((await q.post('/api/auth/signout')).status, 200);assert.equal((await q.me()).user, null);
  assert.equal((await p.me()).user?.name, 'Lin', 'other browsers stay signed in');
  await p.post('/api/auth/signout-everywhere');
  assert.equal((await p.me()).user, null);assert.equal((await lost.me()).user, null, 'signed out everywhere');
  console.log('OK signed out here, and everywhere');

  // Deleting the account: gone, and its passkey and codes with it.
  const z = new Browser();
  options = await (await z.post('/api/auth/passkey/options', { mode: 'login' })).json() as typeof options;
  device.counter = 0;assert.equal((await z.post('/api/auth/passkey/login', await device.sign(options))).status, 200);
  assert.equal((await z.post('/api/account/delete')).status, 200);
  assert.equal((await z.me()).user, null);
  options = await (await z.post('/api/auth/passkey/options', { mode: 'login' })).json() as typeof options;
  assert.match(await error(await z.post('/api/auth/passkey/login', await device.sign(options))), /doesn't know/, 'its passkey is forgotten');
  assert.match(await error(await new Browser().post('/api/auth/recover', { code: fresh.recoveryCodes[0] })), /isn't right/, 'and its recovery codes');
  const rows = execFileSync('npx', ['wrangler@4', 'd1', 'execute', 'ACCOUNTS', '--local', '-c', config, '--persist-to', state, '--json', '--command',
    "SELECT (SELECT COUNT(*) FROM users WHERE name = 'Lin') AS users, (SELECT COUNT(*) FROM passkeys) AS passkeys, (SELECT COUNT(*) FROM recovery_codes) AS codes"], { cwd: root, encoding: 'utf8' });
  const left = JSON.parse(rows)[0].results[0];
  assert.deepEqual([left.users, left.passkeys, left.codes], [0, 0, 0], 'nothing of the account is left');
  console.log('OK a deleted account leaves nothing behind');
  console.log('Account checks passed.');
} finally { stop(); }
process.exit(0);
