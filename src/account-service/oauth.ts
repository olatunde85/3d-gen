/**
 * Signing in with another account (Google, GitHub, and LinkedIn when it's set up): each is a few settings. Ara sends
 * the person to the provider with a one-time state and a PKCE challenge, gets a code back, swaps it for the person's
 * profile and keeps only their account number there, a name, a picture link and whether their email is verified.
 * A provider is on when its client ID and secret are set on the service.
 */
import { b64url, sha256 } from './crypto';

export interface Profile { subject: string; name: string; picture?: string; email?: string; emailVerified: boolean }
export interface ProviderEnv { [key: string]: unknown }
interface Provider {
  label: string;
  authorize: string; token: string; scope: string;
  /** OpenID Connect providers give an ID token with the profile; GitHub's comes from its API. */
  profile: 'id-token' | 'github';
  issuers?: string[];
  /** Asked for every time, so a shared computer doesn't sign in as whoever used it last. */
  extra?: Record<string, string>;
}
export const PROVIDERS: Record<string, Provider> = {
  google: {
    label: 'Google', authorize: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token',
    scope: 'openid email profile', profile: 'id-token', issuers: ['https://accounts.google.com', 'accounts.google.com'], extra: { prompt: 'select_account' },
  },
  github: {
    label: 'GitHub', authorize: 'https://github.com/login/oauth/authorize', token: 'https://github.com/login/oauth/access_token',
    scope: 'read:user user:email', profile: 'github',
  },
  linkedin: {
    label: 'LinkedIn', authorize: 'https://www.linkedin.com/oauth/v2/authorization', token: 'https://www.linkedin.com/oauth/v2/accessToken',
    scope: 'openid profile email', profile: 'id-token', issuers: ['https://www.linkedin.com', 'https://www.linkedin.com/oauth'],
  },
};
export type ProviderId = keyof typeof PROVIDERS;
const upper = (id: string) => id.toUpperCase();
/** A provider's address, which tests can point at a stand-in (GOOGLE_AUTHORIZE_URL and so on). */
const setting = (env: ProviderEnv, key: string) => (typeof env[key] === 'string' ? env[key] as string : undefined);
const address = (env: ProviderEnv, id: string, which: 'AUTHORIZE' | 'TOKEN' | 'API', fallback: string) => setting(env, `${upper(id)}_${which}_URL`) || fallback;
export const providerOn = (env: ProviderEnv, id: string) => !!(PROVIDERS[id] && setting(env, `${upper(id)}_CLIENT_ID`) && setting(env, `${upper(id)}_CLIENT_SECRET`));
export const providersOn = (env: ProviderEnv) => Object.keys(PROVIDERS).filter((id) => providerOn(env, id));

/** Where to send the person, and the one-time values to keep until they come back. */
export async function startSignIn(env: ProviderEnv, id: string, redirectUri: string) {
  const p = PROVIDERS[id], state = b64url(crypto.getRandomValues(new Uint8Array(24))), verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const url = new URL(address(env, id, 'AUTHORIZE', p.authorize));
  for (const [k, v] of Object.entries({ client_id: setting(env, `${upper(id)}_CLIENT_ID`)!, redirect_uri: redirectUri, response_type: 'code', scope: p.scope, state, code_challenge: b64url(await sha256(verifier)), code_challenge_method: 'S256', ...p.extra })) url.searchParams.set(k, v);
  return { url: url.href, state, verifier };
}

async function form(url: string, body: Record<string, string>) {
  const response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body: new URLSearchParams(body) });
  const data = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok || data.error) throw Error(`The sign-in could not be finished (${String(data.error_description ?? data.error ?? response.status)}).`);
  return data;
}
/**
 * The claims in an ID token. It comes straight from the provider's token address over HTTPS in answer to Ara's own
 * request, so (as OpenID Connect allows) its signature needn't be checked again; its audience, issuer and age are.
 */
function idToken(token: unknown, clientId: string, issuers: string[]): Record<string, unknown> {
  if (typeof token !== 'string') throw Error('The sign-in could not be finished (no ID token).');
  const payload = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((token.split('.')[1].length + 3) % 4)), (c) => c.charCodeAt(0)))) as Record<string, unknown>;
  const audience = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audience.includes(clientId) || !issuers.includes(String(payload.iss)) || Number(payload.exp) * 1000 < Date.now() - 60_000) throw Error('The sign-in could not be finished (the ID token is not for Ara).');
  return payload;
}
const picture = (url: unknown) => (typeof url === 'string' && /^https:\/\//.test(url) && url.length <= 500 ? url : undefined);
const nameOf = (...names: unknown[]) => String(names.find((n) => typeof n === 'string' && n.trim()) ?? 'Ara account').trim().slice(0, 60);

/** Swaps the code from the provider for the person's profile. */
export async function finishSignIn(env: ProviderEnv, id: string, code: string, verifier: string, redirectUri: string): Promise<Profile> {
  const p = PROVIDERS[id], clientId = setting(env, `${upper(id)}_CLIENT_ID`)!;
  const tokens = await form(address(env, id, 'TOKEN', p.token), { grant_type: 'authorization_code', code, redirect_uri: redirectUri, client_id: clientId, client_secret: setting(env, `${upper(id)}_CLIENT_SECRET`)!, code_verifier: verifier });
  if (p.profile === 'id-token') {
    const claims = idToken(tokens.id_token, clientId, p.issuers ?? []);
    if (typeof claims.sub !== 'string' || !claims.sub) throw Error('The sign-in could not be finished (no account number).');
    return { subject: claims.sub, name: nameOf(claims.name, claims.given_name), picture: picture(claims.picture), email: typeof claims.email === 'string' ? claims.email : undefined, emailVerified: claims.email_verified === true || claims.email_verified === 'true' };
  }
  // GitHub: the profile and the verified primary email from its API.
  const api = address(env, id, 'API', 'https://api.github.com'), headers = { authorization: `Bearer ${String(tokens.access_token)}`, accept: 'application/vnd.github+json', 'user-agent': 'Ara-3D-Gen' };
  const user = await (await fetch(`${api}/user`, { headers })).json() as Record<string, unknown>;
  if (typeof user.id !== 'number' && typeof user.id !== 'string') throw Error('The sign-in could not be finished (no GitHub account).');
  const emails = await (await fetch(`${api}/user/emails`, { headers })).json().catch(() => []) as { email: string; primary: boolean; verified: boolean }[];
  const primary = Array.isArray(emails) ? emails.find((e) => e.primary && e.verified) : undefined;
  return { subject: String(user.id), name: nameOf(user.name, user.login), picture: picture(user.avatar_url), email: primary?.email, emailVerified: !!primary };
}
