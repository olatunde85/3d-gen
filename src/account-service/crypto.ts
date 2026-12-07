/** Small cryptographic helpers for the account service, on Web Crypto (the same in a Worker and in Node). */
const enc = new TextEncoder(), dec = new TextDecoder();

export const b64url = (bytes: Uint8Array) => { let s = '';for (const b of bytes) s += String.fromCharCode(b);return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const unb64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
export const random = (bytes = 32) => b64url(crypto.getRandomValues(new Uint8Array(bytes)));
export const sha256 = async (data: Uint8Array | string) => new Uint8Array(await crypto.subtle.digest('SHA-256', (typeof data === 'string' ? enc.encode(data) : data) as BufferSource));
export const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
export const equalBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);

/** The service's secret, checked: every key below comes from it. */
function secretOf(secret: string | undefined) {
  if (!secret || secret.length < 32) throw Error('Accounts are not configured: SESSION_SECRET must be at least 32 characters.');
  return secret;
}
/** A keyed hash (HMAC-SHA-256) of `data` for one purpose: an email or a recovery code, never readable back. */
export async function keyedHash(secret: string | undefined, purpose: string, data: string) {
  const key = await crypto.subtle.importKey('raw', await sha256(`${secretOf(secret)}:${purpose}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data))));
}
async function sealKey(secret: string | undefined) {
  return crypto.subtle.importKey('raw', await sha256(`${secretOf(secret)}:seal`), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
/** Encrypts a small value for a cookie the browser carries between two steps (sign-in state, a passkey challenge). */
export async function seal(secret: string | undefined, value: unknown) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await sealKey(secret), enc.encode(JSON.stringify(value))));
  const out = new Uint8Array(12 + data.length);out.set(iv);out.set(data, 12);return b64url(out);
}
/** Opens a sealed value, or undefined if it was changed, made with another secret, or isn't one. */
export async function open<T>(secret: string | undefined, sealed: string | undefined): Promise<T | undefined> {
  if (!sealed || sealed.length > 4096) return undefined;
  try { const bytes = unb64url(sealed);return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, await sealKey(secret), bytes.slice(12)))) as T; }
  catch { return undefined; }
}
