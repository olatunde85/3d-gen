/**
 * Ara accounts: optional sign-in for ara3dgen.com, on the site's own Worker under /api/ (the rest of the site stays
 * static files). Google, GitHub and passkeys; no email is ever sent, and nothing about devices, places or activity is
 * kept (see migrations/accounts). A signed-in browser carries a random key in an HttpOnly cookie; the database keeps
 * only its hash.
 *
 *   GET  /api/auth/me                      who's signed in (or not), and the ways to sign in on offer
 *   GET  /api/auth/<provider>/start        off to Google or GitHub (?return=/path, &link=1 to add it to this account)
 *   GET  /api/auth/<provider>/callback     back from them: signed in, or the way added
 *   POST /api/auth/passkey/options         a challenge for a new passkey (mode "register" or "add") or a sign-in ("login")
 *   POST /api/auth/passkey/register        a new passkey: a new account, or added to this one
 *   POST /api/auth/passkey/login           signing in with a passkey
 *   POST /api/auth/recover                 signing in with a recovery code
 *   POST /api/auth/recovery-codes          new recovery codes (the old ones stop working)
 *   POST /api/auth/remove                  removes a way to sign in, if another remains
 *   POST /api/auth/signout                 this browser; /signout-everywhere for every one
 *   POST /api/account/delete               the account and everything kept for it
 *
 * Requests that change something must come from the site itself (its Origin) as JSON. Self-hosted copies without
 * this service answer 404 here, and the apps hide their Sign in link.
 */
import { b64url, hex, keyedHash, open, random, seal, sha256 } from './crypto';
import { PROVIDERS, finishSignIn, providerOn, providersOn, startSignIn } from './oauth';
import { PASSKEY_ALGS, PasskeyError, verifyAssertion, verifyRegistration, type NewPasskey, type PasskeySignIn } from './passkeys';

interface D1Result<T> { results: T[] }
interface D1Statement { bind(...values: unknown[]): D1Statement; first<T = Record<string, unknown>>(): Promise<T | null>; all<T = Record<string, unknown>>(): Promise<D1Result<T>>; run(): Promise<unknown> }
export interface D1Database { prepare(sql: string): D1Statement; batch(statements: D1Statement[]): Promise<unknown[]> }
interface RateLimit { limit(options: { key: string }): Promise<{ success: boolean }> }
export interface Env {
  ACCOUNTS: D1Database; SESSION_SECRET: string;
  /** The site's addresses, comma-separated: requests from elsewhere are refused, and the first is the default. */
  ORIGINS?: string;
  /** The passkey domain (default: the site's host name). */
  RP_ID?: string;
  TURNSTILE_SITE_KEY?: string; TURNSTILE_SECRET?: string;
  AUTH_LIMIT?: RateLimit;
  ASSETS?: { fetch(request: Request): Promise<Response> };
  [key: string]: unknown;
}
type Json = Record<string, unknown>;

const DAY = 86_400_000, SESSION_DAYS = 90, SESSION = 'ara_session', OAUTH = 'ara_oauth', PASSKEY = 'ara_passkey', NOTE = 'ara_account_note';
class Refusal extends Error { constructor(message: string, readonly status = 400) { super(message); } }

// ---- Requests and answers ----

const json = (data: unknown, status = 200, extra: HeadersInit = {}) => {
  const headers = new Headers(extra);headers.set('content-type', 'application/json');headers.set('cache-control', 'no-store');
  return new Response(JSON.stringify(data), { status, headers });
};
const cookiesOf = (request: Request) => Object.fromEntries((request.headers.get('cookie') ?? '').split(/;\s*/).filter(Boolean).map((c) => { const i = c.indexOf('=');return [c.slice(0, i), decodeURIComponent(c.slice(i + 1))]; }));
const cookie = (name: string, value: string, maxAge: number, opts: { path?: string; http?: boolean } = {}) =>
  `${name}=${encodeURIComponent(value)}; Path=${opts.path ?? '/'}; Max-Age=${maxAge}; SameSite=Lax; Secure${opts.http === false ? '' : '; HttpOnly'}`;
const originsOf = (env: Env) => (env.ORIGINS ?? 'https://ara3dgen.com').split(',').map((o) => o.trim()).filter(Boolean);
/** The site's own address for this request: its origin when it's one of the site's, else the first. */
const siteOf = (request: Request, env: Env) => { const own = new URL(request.url).origin, all = originsOf(env);return all.includes(own) ? own : all[0]; };
const rpIdOf = (request: Request, env: Env) => env.RP_ID || new URL(siteOf(request, env)).hostname;
/** A path on the site to come back to (never another site). */
const returnPath = (value: string | null) => (value && /^\/(?!\/)/.test(value) && value.length <= 600 && !/[\r\n]/.test(value) ? value : '/');
async function body(request: Request, env: Env): Promise<Json> {
  // Only the site's own pages, sending JSON (a form on another site can't).
  if (!originsOf(env).includes(request.headers.get('origin') ?? '')) throw new Refusal('This request must come from Ara.', 403);
  if (!(request.headers.get('content-type') ?? '').includes('application/json')) throw new Refusal('Send JSON.', 415);
  const text = await request.text();
  if (text.length > 16_384) throw new Refusal('That request is too large.', 413);
  try { const value = JSON.parse(text || '{}');return value && typeof value === 'object' ? value as Json : {}; } catch { throw new Refusal('Send JSON.'); }
}
async function limited(request: Request, env: Env) {
  if (!env.AUTH_LIMIT) return;
  // The address is used for this count only, and not kept.
  const { success } = await env.AUTH_LIMIT.limit({ key: request.headers.get('cf-connecting-ip') ?? 'local' });
  if (!success) throw new Refusal('Too many tries. Wait a minute and try again.', 429);
}

// ---- Sessions ----

interface User { id: string; name: string; picture: string | null }
async function startSession(env: Env, userId: string) {
  const token = random(32), now = Date.now();
  await env.ACCOUNTS.prepare('INSERT INTO sessions (id, user_id, created, expires) VALUES (?, ?, ?, ?)').bind(hex(await sha256(token)), userId, now, now + SESSION_DAYS * DAY).run();
  return cookie(SESSION, token, SESSION_DAYS * 86_400);
}
/** Who this browser is signed in as, if anyone; a session in use is kept going, a day at a time. */
async function signedIn(request: Request, env: Env): Promise<{ user: User; session: string; renew?: string } | undefined> {
  const token = cookiesOf(request)[SESSION];
  if (!token || token.length > 100) return undefined;
  const id = hex(await sha256(token)), now = Date.now();
  const row = await env.ACCOUNTS.prepare('SELECT users.id, users.name, users.picture, sessions.expires FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.id = ? AND sessions.expires > ?').bind(id, now).first<User & { expires: number }>();
  if (!row) return undefined;
  let renew: string | undefined;
  if (row.expires - now < (SESSION_DAYS - 1) * DAY) {
    await env.ACCOUNTS.prepare('UPDATE sessions SET expires = ? WHERE id = ?').bind(now + SESSION_DAYS * DAY, id).run();
    renew = cookie(SESSION, token, SESSION_DAYS * 86_400);
  }
  return { user: { id: row.id, name: row.name, picture: row.picture }, session: id, renew };
}
const mustSignIn = async (request: Request, env: Env) => { const who = await signedIn(request, env);if (!who) throw new Refusal('Sign in first.', 401);return who; };

// ---- Accounts and their ways to sign in ----

async function newUser(env: Env, name: string, picture?: string) {
  const id = random(16);
  await env.ACCOUNTS.prepare('INSERT INTO users (id, name, picture, created) VALUES (?, ?, ?, ?)').bind(id, name.slice(0, 60) || 'Ara account', picture ?? null, Date.now()).run();
  return id;
}
async function waysOf(env: Env, userId: string) {
  const ids = (await env.ACCOUNTS.prepare('SELECT provider, subject, created FROM identities WHERE user_id = ? ORDER BY created').bind(userId).all<{ provider: string; subject: string; created: number }>()).results;
  const keys = (await env.ACCOUNTS.prepare('SELECT id, created FROM passkeys WHERE user_id = ? ORDER BY created').bind(userId).all<{ id: string; created: number }>()).results;
  return [...ids.map((i) => ({ kind: i.provider, label: PROVIDERS[i.provider]?.label ?? i.provider, id: i.subject, created: i.created })), ...keys.map((k) => ({ kind: 'passkey', label: 'Passkey', id: k.id, created: k.created }))];
}
const RECOVERY_LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
const normalCode = (code: string) => code.toLowerCase().replace(/[^a-z0-9]/g, '');
/** Eight new one-time recovery codes (any old ones stop working), shown once. */
async function newRecoveryCodes(env: Env, userId: string) {
  const codes = Array.from({ length: 8 }, () => { const b = crypto.getRandomValues(new Uint8Array(10));const s = Array.from(b, (x) => RECOVERY_LETTERS[x % RECOVERY_LETTERS.length]).join('');return `${s.slice(0, 5)}-${s.slice(5)}`; });
  await env.ACCOUNTS.batch([env.ACCOUNTS.prepare('DELETE FROM recovery_codes WHERE user_id = ?').bind(userId),
    ...await Promise.all(codes.map(async (c) => env.ACCOUNTS.prepare('INSERT INTO recovery_codes (hash, user_id) VALUES (?, ?)').bind(await keyedHash(env.SESSION_SECRET, 'recovery', normalCode(c)), userId)))]);
  return codes;
}

// ---- Handlers ----

async function me(request: Request, env: Env) {
  const who = await signedIn(request, env), providers = providersOn(env).map((id) => ({ id, label: PROVIDERS[id].label }));
  const base = { providers, passkeys: true, ...(env.TURNSTILE_SITE_KEY ? { turnstile: env.TURNSTILE_SITE_KEY } : {}) };
  if (!who) return json({ ...base, user: null });
  const ways = await waysOf(env, who.user.id), codes = await env.ACCOUNTS.prepare('SELECT COUNT(*) AS n FROM recovery_codes WHERE user_id = ?').bind(who.user.id).first<{ n: number }>();
  return json({ ...base, user: { name: who.user.name, picture: who.user.picture }, ways, recoveryCodes: codes?.n ?? 0 }, 200, who.renew ? { 'set-cookie': who.renew } : {});
}

interface OAuthState { p: string; s: string; v: string; r: string; link?: string; exp: number }
async function oauthStart(request: Request, env: Env, provider: string) {
  if (!providerOn(env, provider)) throw new Refusal('That way to sign in isn\'t set up here.', 404);
  await limited(request, env);
  const url = new URL(request.url), back = returnPath(url.searchParams.get('return'));
  const link = url.searchParams.get('link') ? (await mustSignIn(request, env)).user.id : undefined;
  const go = await startSignIn(env, provider, `${siteOf(request, env)}/api/auth/${provider}/callback`);
  const state: OAuthState = { p: provider, s: go.state, v: go.verifier, r: back, ...(link ? { link } : {}), exp: Date.now() + 10 * 60_000 };
  return new Response(null, { status: 302, headers: { location: go.url, 'set-cookie': cookie(OAUTH, await seal(env.SESSION_SECRET, state), 600, { path: '/api/auth' }), 'cache-control': 'no-store' } });
}
async function oauthCallback(request: Request, env: Env, provider: string) {
  const url = new URL(request.url), state = await open<OAuthState>(env.SESSION_SECRET, cookiesOf(request)[OAUTH]);
  const headers = new Headers({ 'cache-control': 'no-store' });headers.append('set-cookie', cookie(OAUTH, '', 0, { path: '/api/auth' }));
  const back = (note?: string) => { headers.set('location', state?.r ?? '/');if (note) headers.append('set-cookie', cookie(NOTE, note, 60, { http: false }));return new Response(null, { status: 302, headers }); };
  if (!state || state.p !== provider || state.exp < Date.now() || url.searchParams.get('state') !== state.s) return back('expired');
  // Cancelled at the provider: back where they were, nothing said.
  const code = url.searchParams.get('code');
  if (!code) return back();
  let profile;
  try { profile = await finishSignIn(env, provider, code, state.v, `${siteOf(request, env)}/api/auth/${provider}/callback`); } catch { return back('failed'); }
  const emailHash = profile.emailVerified && profile.email ? await keyedHash(env.SESSION_SECRET, 'email', profile.email.trim().toLowerCase()) : null;
  const known = await env.ACCOUNTS.prepare('SELECT user_id FROM identities WHERE provider = ? AND subject = ?').bind(provider, profile.subject).first<{ user_id: string }>();
  const addIdentity = (userId: string) => env.ACCOUNTS.prepare('INSERT INTO identities (provider, subject, user_id, email_hash, created) VALUES (?, ?, ?, ?, ?)').bind(provider, profile.subject, userId, emailHash, Date.now()).run();
  if (state.link) {
    // Adding a way to sign in to the account that's signed in.
    const who = await signedIn(request, env);
    if (!who || who.user.id !== state.link) return back('expired');
    if (known && known.user_id !== who.user.id) return back('taken');
    if (!known) await addIdentity(who.user.id);
    if (!who.user.picture && profile.picture) await env.ACCOUNTS.prepare('UPDATE users SET picture = ? WHERE id = ?').bind(profile.picture, who.user.id).run();
    return back('added');
  }
  // Signing in: the account this provider's account belongs to, or the one with the same verified email, or a new one.
  let userId = known?.user_id;
  if (!userId && emailHash) userId = (await env.ACCOUNTS.prepare('SELECT user_id FROM identities WHERE email_hash = ? LIMIT 1').bind(emailHash).first<{ user_id: string }>())?.user_id;
  if (!userId) userId = await newUser(env, profile.name, profile.picture);
  if (!known) await addIdentity(userId);
  headers.append('set-cookie', await startSession(env, userId));
  return back(known ? undefined : 'welcome');
}

interface PasskeyState { c: string; mode: 'register' | 'add' | 'login'; user?: string; exp: number }
async function passkeyOptions(request: Request, env: Env) {
  await limited(request, env);
  const input = await body(request, env), mode = input.mode === 'add' ? 'add' : input.mode === 'register' ? 'register' : 'login';
  const challenge = random(32), rp = { id: rpIdOf(request, env), name: 'Ara 3D Gen' };
  let options: Json;
  if (mode === 'login') options = { challenge, rpId: rp.id, userVerification: 'preferred', timeout: 120_000 };
  else {
    // A new account gets its own ID now; adding a passkey uses the signed-in account's.
    const who = mode === 'add' ? await mustSignIn(request, env) : undefined, userId = who?.user.id ?? random(16);
    const name = who?.user.name ?? (typeof input.name === 'string' && input.name.trim() ? input.name.trim().slice(0, 60) : 'Ara account');
    const existing = who ? (await env.ACCOUNTS.prepare('SELECT id FROM passkeys WHERE user_id = ?').bind(userId).all<{ id: string }>()).results : [];
    options = { challenge, rp, user: { id: b64url(new TextEncoder().encode(userId)), name, displayName: name }, pubKeyCredParams: PASSKEY_ALGS.map((alg) => ({ type: 'public-key', alg })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' }, attestation: 'none', timeout: 120_000, excludeCredentials: existing.map((k) => ({ type: 'public-key', id: k.id })) };
    const state: PasskeyState = { c: challenge, mode, user: userId, exp: Date.now() + 5 * 60_000 };
    return json(options, 200, { 'set-cookie': cookie(PASSKEY, await seal(env.SESSION_SECRET, state), 300, { path: '/api/auth' }) });
  }
  const state: PasskeyState = { c: challenge, mode, exp: Date.now() + 5 * 60_000 };
  return json(options, 200, { 'set-cookie': cookie(PASSKEY, await seal(env.SESSION_SECRET, state), 300, { path: '/api/auth' }) });
}
async function passkeyState(request: Request, env: Env, modes: PasskeyState['mode'][]) {
  const state = await open<PasskeyState>(env.SESSION_SECRET, cookiesOf(request)[PASSKEY]);
  if (!state || !modes.includes(state.mode) || state.exp < Date.now()) throw new Refusal('The passkey request has expired. Try again.');
  return state;
}
const clearPasskey = cookie(PASSKEY, '', 0, { path: '/api/auth' });
async function turnstile(env: Env, token: unknown) {
  if (!env.TURNSTILE_SECRET) return;
  if (typeof token !== 'string' || !token) throw new Refusal('Finish the quick check first.');
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token }) });
  if (!(await r.json() as { success?: boolean }).success) throw new Refusal('The quick check didn\'t pass. Try again.');
}
async function passkeyRegister(request: Request, env: Env) {
  await limited(request, env);
  const input = await body(request, env), state = await passkeyState(request, env, ['register', 'add']);
  const key = await verifyRegistration(input as unknown as NewPasskey, { challenge: state.c, origins: originsOf(env), rpId: rpIdOf(request, env) });
  if (await env.ACCOUNTS.prepare('SELECT 1 FROM passkeys WHERE id = ?').bind(key.id).first()) throw new Refusal('That passkey is already in use.');
  const headers = new Headers({ 'set-cookie': clearPasskey });
  const keep = (userId: string) => env.ACCOUNTS.prepare('INSERT INTO passkeys (id, user_id, public_key, alg, counter, created) VALUES (?, ?, ?, ?, ?, ?)').bind(key.id, userId, key.publicKey, key.alg, key.counter, Date.now());
  if (state.mode === 'add') {
    const who = await mustSignIn(request, env);
    if (who.user.id !== state.user) throw new Refusal('The passkey request has expired. Try again.');
    await keep(who.user.id).run();
    return json({ added: true }, 200, headers);
  }
  // A new account with only a passkey: a quick bot check, and recovery codes in case the device is lost.
  await turnstile(env, input.turnstile);
  const name = typeof input.name === 'string' && input.name.trim() ? input.name.trim().slice(0, 60) : 'Ara account';
  await env.ACCOUNTS.batch([env.ACCOUNTS.prepare('INSERT INTO users (id, name, picture, created) VALUES (?, ?, NULL, ?)').bind(state.user, name, Date.now()), keep(state.user!)]);
  const codes = await newRecoveryCodes(env, state.user!);
  headers.append('set-cookie', await startSession(env, state.user!));
  return json({ created: true, recoveryCodes: codes }, 200, headers);
}
async function passkeyLogin(request: Request, env: Env) {
  await limited(request, env);
  const input = await body(request, env), state = await passkeyState(request, env, ['login']);
  const stored = typeof input.id === 'string' ? await env.ACCOUNTS.prepare('SELECT user_id, public_key, alg, counter FROM passkeys WHERE id = ?').bind(input.id).first<{ user_id: string; public_key: string; alg: number; counter: number }>() : null;
  if (!stored) throw new Refusal('Ara doesn\'t know that passkey. It may belong to an account that was deleted.');
  const { counter } = await verifyAssertion(input as unknown as PasskeySignIn, { publicKey: stored.public_key, alg: stored.alg, counter: stored.counter }, { challenge: state.c, origins: originsOf(env), rpId: rpIdOf(request, env) });
  await env.ACCOUNTS.prepare('UPDATE passkeys SET counter = ? WHERE id = ?').bind(counter, input.id).run();
  const headers = new Headers({ 'set-cookie': clearPasskey });headers.append('set-cookie', await startSession(env, stored.user_id));
  return json({ signedIn: true }, 200, headers);
}
async function recover(request: Request, env: Env) {
  await limited(request, env);
  const input = await body(request, env), code = typeof input.code === 'string' ? normalCode(input.code) : '';
  if (code.length !== 10) throw new Refusal('A recovery code is ten letters and numbers, like abcde-23456.');
  const hash = await keyedHash(env.SESSION_SECRET, 'recovery', code);
  const row = await env.ACCOUNTS.prepare('SELECT user_id FROM recovery_codes WHERE hash = ?').bind(hash).first<{ user_id: string }>();
  if (!row) throw new Refusal('That recovery code isn\'t right, or it has been used.');
  await env.ACCOUNTS.prepare('DELETE FROM recovery_codes WHERE hash = ?').bind(hash).run();
  return json({ signedIn: true }, 200, { 'set-cookie': await startSession(env, row.user_id) });
}
async function remove(request: Request, env: Env) {
  const input = await body(request, env), who = await mustSignIn(request, env), ways = await waysOf(env, who.user.id);
  const way = ways.find((w) => w.kind === input.kind && w.id === input.id);
  if (!way) throw new Refusal('That way to sign in isn\'t on this account.', 404);
  if (ways.length < 2) throw new Refusal('It\'s your only way to sign in. Add another first.');
  if (way.kind === 'passkey') await env.ACCOUNTS.prepare('DELETE FROM passkeys WHERE id = ? AND user_id = ?').bind(way.id, who.user.id).run();
  else await env.ACCOUNTS.prepare('DELETE FROM identities WHERE provider = ? AND subject = ? AND user_id = ?').bind(way.kind, way.id, who.user.id).run();
  return json({ removed: true });
}
async function signOut(request: Request, env: Env, everywhere: boolean) {
  await body(request, env);
  const who = await signedIn(request, env);
  if (who) await env.ACCOUNTS.prepare(everywhere ? 'DELETE FROM sessions WHERE user_id = ?' : 'DELETE FROM sessions WHERE id = ?').bind(everywhere ? who.user.id : who.session).run();
  return json({ signedOut: true }, 200, { 'set-cookie': cookie(SESSION, '', 0) });
}
async function deleteAccount(request: Request, env: Env) {
  await body(request, env);
  const who = await mustSignIn(request, env), id = who.user.id;
  await env.ACCOUNTS.batch(['sessions', 'recovery_codes', 'passkeys', 'identities'].map((t) => env.ACCOUNTS.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(id)).concat(env.ACCOUNTS.prepare('DELETE FROM users WHERE id = ?').bind(id)));
  return json({ deleted: true }, 200, { 'set-cookie': cookie(SESSION, '', 0) });
}

// Google's page cuts the window's link to the page that opened it, so the news goes out on a channel every Ara tab
// hears (and in storage, for browsers without one); then the window closes, or says it can be closed.
const DONE_SCRIPT = "try { new BroadcastChannel('ara-account').postMessage('done'); } catch (e) {} try { localStorage.setItem('ara-account-done', String(Date.now())); } catch (e) {} if (window.opener) { try { window.opener.postMessage('ara-account-done', location.origin); } catch (e) {} } window.close();";
const DONE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Ara 3D Gen</title><body style="font:15px system-ui;background:#0b0b0e;color:#f4f4f5;display:grid;place-items:center;height:100vh;margin:0;text-align:center"><p>Done. You can close this window and go back to Ara.</p><script>${DONE_SCRIPT}</script>`;
/** The script's hash, so the page's content security policy lets only it run (worked out once, when first asked). */
let DONE_HASH = '';
export async function handle(request: Request, env: Env): Promise<Response> {
  const response = await route(request, env);
  // On this computer the site runs over plain http, where Safari drops cookies marked Secure: there they go without.
  if (!siteOf(request, env).startsWith('http://')) return response;
  const cookies = response.headers.getSetCookie();
  if (!cookies.length) return response;
  const headers = new Headers(response.headers);headers.delete('set-cookie');
  for (const c of cookies) headers.append('set-cookie', c.replace(/; Secure/g, ''));
  return new Response(response.body, { status: response.status, headers });
}
async function route(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url), method = request.method;
  if (!DONE_HASH) DONE_HASH = btoa(String.fromCharCode(...await sha256(DONE_SCRIPT)));
  try {
    if (pathname === '/api/auth/me' && method === 'GET') return await me(request, env);
    // The end of signing in through a small window: tell the page that opened it, and close.
    if (pathname === '/api/auth/done' && method === 'GET') return new Response(DONE, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; script-src 'sha256-" + DONE_HASH + "'; style-src 'unsafe-inline'" } });
    const provider = /^\/api\/auth\/([a-z]+)\/(start|callback)$/.exec(pathname);
    if (provider && method === 'GET' && PROVIDERS[provider[1]]) return await (provider[2] === 'start' ? oauthStart(request, env, provider[1]) : oauthCallback(request, env, provider[1]));
    if (method === 'POST') {
      switch (pathname) {
        case '/api/auth/passkey/options': return await passkeyOptions(request, env);
        case '/api/auth/passkey/register': return await passkeyRegister(request, env);
        case '/api/auth/passkey/login': return await passkeyLogin(request, env);
        case '/api/auth/recover': return await recover(request, env);
        case '/api/auth/recovery-codes': { await body(request, env);const who = await mustSignIn(request, env);return json({ recoveryCodes: await newRecoveryCodes(env, who.user.id) }); }
        case '/api/auth/remove': return await remove(request, env);
        case '/api/auth/signout': return await signOut(request, env, false);
        case '/api/auth/signout-everywhere': return await signOut(request, env, true);
        case '/api/account/delete': return await deleteAccount(request, env);
      }
    }
    return json({ error: 'Not found.' }, 404);
  } catch (error) {
    if (error instanceof Refusal) return json({ error: error.message }, error.status);
    if (error instanceof PasskeyError) return json({ error: error.message }, 400);
    console.error(error);
    return json({ error: 'Something went wrong. Try again in a moment.' }, 500);
  }
}

export default {
  fetch(request: Request, env: Env) {
    // Only /api/ comes here (the site's files are served before the Worker runs); anything else is a file.
    if (new URL(request.url).pathname.startsWith('/api/')) return handle(request, env);
    return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404 });
  },
};
