/**
 * Passkeys (WebAuthn), checked with Web Crypto alone. A new passkey sends its public key (as the browser gives it,
 * SPKI) and the authenticator's data; signing in sends a signature over the authenticator's data and the browser's
 * record of the request. Both are checked against the challenge Ara issued, the site's own address and its domain.
 * Attestation isn't asked for (as most sites do): Ara doesn't need to know which device made the key.
 */
import { b64url, equalBytes, sha256, unb64url } from './crypto';

/** The key types Ara accepts: Ed25519, ES256 (P-256) and RS256, as COSE numbers browsers use. */
export const PASSKEY_ALGS = [-8, -7, -257] as const;
export class PasskeyError extends Error {}

interface ClientData { type: string; challenge: string; origin: string; crossOrigin?: boolean }
interface Expect { challenge: string; origins: readonly string[]; rpId: string }

function clientData(json: string, type: string, expect: Expect): ClientData {
  let data: ClientData;
  try { data = JSON.parse(new TextDecoder().decode(unb64url(json))) as ClientData; } catch { throw new PasskeyError('The passkey answer could not be read.'); }
  if (data.type !== type) throw new PasskeyError('The passkey answered a different request.');
  if (data.challenge !== expect.challenge) throw new PasskeyError('The passkey request has expired. Try again.');
  if (!expect.origins.includes(data.origin) || data.crossOrigin) throw new PasskeyError('The passkey was made for another site.');
  return data;
}
/** The authenticator's data: the site it's for, whether the person was present, its counter and any new key's ID. */
async function authenticatorData(bytes: Uint8Array, rpId: string) {
  if (bytes.length < 37) throw new PasskeyError('The passkey answer is incomplete.');
  if (!equalBytes(bytes.slice(0, 32), await sha256(rpId))) throw new PasskeyError('The passkey is for another site.');
  const flags = bytes[32], counter = new DataView(bytes.buffer, bytes.byteOffset + 33, 4).getUint32(0);
  if (!(flags & 0x01)) throw new PasskeyError('The passkey needs you to confirm it on your device.');
  let credentialId: string | undefined;
  if (flags & 0x40 && bytes.length >= 55) { const length = (bytes[53] << 8) | bytes[54];credentialId = b64url(bytes.slice(55, 55 + length)); }
  return { counter, credentialId, verified: !!(flags & 0x04) };
}
const importParams = (alg: number): AlgorithmIdentifier | EcKeyImportParams | RsaHashedImportParams =>
  alg === -7 ? { name: 'ECDSA', namedCurve: 'P-256' } : alg === -257 ? { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } : alg === -8 ? { name: 'Ed25519' } : (() => { throw new PasskeyError('This kind of passkey isn\'t supported.'); })();
const verifyParams = (alg: number): AlgorithmIdentifier | EcdsaParams => (alg === -7 ? { name: 'ECDSA', hash: 'SHA-256' } : alg === -257 ? { name: 'RSASSA-PKCS1-v1_5' } : { name: 'Ed25519' });
async function publicKey(spki: string, alg: number) {
  try { return await crypto.subtle.importKey('spki', unb64url(spki) as BufferSource, importParams(alg), false, ['verify']); }
  catch (error) { throw error instanceof PasskeyError ? error : new PasskeyError('The passkey\'s key could not be read.'); }
}
/** An ECDSA signature from an authenticator is DER-encoded; Web Crypto wants r and s side by side, 32 bytes each. */
function derToRaw(der: Uint8Array): Uint8Array {
  if (der[0] !== 0x30) return der;
  let at = 2;const parts: Uint8Array[] = [];
  for (let i = 0; i < 2; i++) {
    if (der[at] !== 0x02) throw new PasskeyError('The passkey\'s signature could not be read.');
    const length = der[at + 1];let value = der.slice(at + 2, at + 2 + length);at += 2 + length;
    while (value.length > 32 && value[0] === 0) value = value.slice(1);
    const padded = new Uint8Array(32);padded.set(value, 32 - value.length);parts.push(padded);
  }
  const raw = new Uint8Array(64);raw.set(parts[0]);raw.set(parts[1], 32);return raw;
}

export interface NewPasskey { id: string; clientDataJSON: string; authenticatorData: string; publicKey: string; alg: number }
/** Checks a new passkey: made for this request and site, its key readable. Returns what to keep. */
export async function verifyRegistration(answer: NewPasskey, expect: Expect) {
  for (const k of ['id', 'clientDataJSON', 'authenticatorData', 'publicKey'] as const) if (typeof answer[k] !== 'string' || answer[k].length > 4096) throw new PasskeyError('The passkey answer is incomplete.');
  if (!PASSKEY_ALGS.includes(answer.alg as never)) throw new PasskeyError('This kind of passkey isn\'t supported.');
  clientData(answer.clientDataJSON, 'webauthn.create', expect);
  const data = await authenticatorData(unb64url(answer.authenticatorData), expect.rpId);
  if (data.credentialId !== answer.id) throw new PasskeyError('The passkey answer doesn\'t match itself.');
  await publicKey(answer.publicKey, answer.alg);
  return { id: answer.id, publicKey: answer.publicKey, alg: answer.alg, counter: data.counter };
}

export interface PasskeySignIn { id: string; clientDataJSON: string; authenticatorData: string; signature: string }
/** Checks a sign-in with a passkey Ara knows: the signature over this request, by this site. Returns its new counter. */
export async function verifyAssertion(answer: PasskeySignIn, stored: { publicKey: string; alg: number; counter: number }, expect: Expect) {
  for (const k of ['id', 'clientDataJSON', 'authenticatorData', 'signature'] as const) if (typeof answer[k] !== 'string' || answer[k].length > 4096) throw new PasskeyError('The passkey answer is incomplete.');
  clientData(answer.clientDataJSON, 'webauthn.get', expect);
  const auth = unb64url(answer.authenticatorData), data = await authenticatorData(auth, expect.rpId);
  const signed = new Uint8Array(auth.length + 32);signed.set(auth);signed.set(await sha256(unb64url(answer.clientDataJSON)), auth.length);
  const signature = stored.alg === -7 ? derToRaw(unb64url(answer.signature)) : unb64url(answer.signature);
  if (!await crypto.subtle.verify(verifyParams(stored.alg), await publicKey(stored.publicKey, stored.alg), signature as BufferSource, signed as BufferSource)) throw new PasskeyError('That passkey didn\'t match. Try again.');
  // A counter that goes backwards means a copied key; passkeys that sync keep it at 0.
  if (data.counter !== 0 && data.counter <= stored.counter) throw new PasskeyError('That passkey may have been copied. Sign in another way and add a new one.');
  return { counter: data.counter };
}
