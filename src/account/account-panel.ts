/**
 * The sign-in window and the account menu, loaded when someone opens <ara-account>. Google and GitHub open in a small
 * window of their own, so the page (and any work in it) stays as it is; where pop-ups are blocked, the page goes there
 * and comes back. Passkeys use the browser's own prompt. Everything here talks to the account service under /api/.
 */
import { accountChanged, type Me } from './account';

// ---- Talking to the service ----

async function post<T = Record<string, unknown>>(path: string, data: unknown = {}): Promise<T> {
  const r = await fetch(path, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(data) });
  const body = await r.json().catch(() => ({})) as T & { error?: string };
  if (!r.ok) throw Error(body.error ?? 'Something went wrong. Try again in a moment.');
  return body;
}
const b64url = (buffer: ArrayBuffer) => { let s = '';for (const b of new Uint8Array(buffer)) s += String.fromCharCode(b);return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const passkeysWork = () => typeof PublicKeyCredential !== 'undefined' && typeof AuthenticatorAttestationResponse !== 'undefined' && 'getPublicKey' in AuthenticatorAttestationResponse.prototype;

interface CreateOptions { challenge: string; rp: PublicKeyCredentialRpEntity; user: { id: string; name: string; displayName: string }; pubKeyCredParams: PublicKeyCredentialParameters[]; authenticatorSelection: AuthenticatorSelectionCriteria; attestation: AttestationConveyancePreference; timeout: number; excludeCredentials: { type: 'public-key'; id: string }[] }
/** Makes a passkey with the browser's prompt: for a new account (`register`) or this one (`add`). */
async function makePasskey(mode: 'register' | 'add', extra: Record<string, unknown> = {}) {
  const o = await post<CreateOptions>('/api/auth/passkey/options', { mode, ...extra });
  const credential = await navigator.credentials.create({ publicKey: { ...o, challenge: bytes(o.challenge), user: { ...o.user, id: bytes(o.user.id) }, excludeCredentials: o.excludeCredentials.map((c) => ({ ...c, id: bytes(c.id) })) } }) as PublicKeyCredential | null;
  if (!credential) throw Error('No passkey was made.');
  const r = credential.response as AuthenticatorAttestationResponse, key = r.getPublicKey();
  if (!key) throw Error('This browser can\'t make that kind of passkey. Try Google or GitHub.');
  return post<{ recoveryCodes?: string[] }>('/api/auth/passkey/register', { id: credential.id, clientDataJSON: b64url(r.clientDataJSON), authenticatorData: b64url(r.getAuthenticatorData()), publicKey: b64url(key), alg: r.getPublicKeyAlgorithm(), ...extra });
}
async function signInWithPasskey() {
  const o = await post<{ challenge: string; rpId: string; userVerification: UserVerificationRequirement; timeout: number }>('/api/auth/passkey/options', { mode: 'login' });
  const credential = await navigator.credentials.get({ publicKey: { ...o, challenge: bytes(o.challenge) } }) as PublicKeyCredential | null;
  if (!credential) throw Error('No passkey was chosen.');
  const r = credential.response as AuthenticatorAssertionResponse;
  await post('/api/auth/passkey/login', { id: credential.id, clientDataJSON: b64url(r.clientDataJSON), authenticatorData: b64url(r.authenticatorData), signature: b64url(r.signature) });
}
/** The person closed the browser's passkey prompt: not worth an error. */
const cancelled = (error: unknown) => error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'AbortError');

/** Off to Google or GitHub in a small window; back here when it closes. `link` adds it to the signed-in account. */
function withProvider(id: string, link = false) {
  const start = (back: string) => `/api/auth/${id}/start?return=${encodeURIComponent(back)}${link ? '&link=1' : ''}`;
  const popup = window.open(start('/api/auth/done'), 'ara-sign-in', 'popup,width=520,height=700');
  if (!popup) { location.href = start(location.pathname + location.search + location.hash);return; }
  // The window says it's done on a channel every Ara tab hears (Google's page cuts its link back to this one).
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel('ara-account') : undefined;
  let finished = false;
  const done = async () => {
    if (finished) return;
    finished = true;channel?.close();removeEventListener('message', fromWindow);removeEventListener('storage', fromStorage);
    const me = await accountChanged();
    const note = /(?:^|;\s*)ara_account_note=([^;]+)/.exec(document.cookie)?.[1];
    if (note) { document.cookie = 'ara_account_note=; Path=/; Max-Age=0; SameSite=Lax';showNote(decodeURIComponent(note)); }
    if (me?.user && !link) close();else if (link && me) view('ways', me);
  };
  const fromWindow = (e: MessageEvent) => { if (e.origin === location.origin && e.data === 'ara-account-done') void done(); };
  const fromStorage = (e: StorageEvent) => { if (e.key === 'ara-account-done') void done(); };
  if (channel) channel.onmessage = (e) => { if (e.data === 'done') void done(); };
  addEventListener('message', fromWindow);addEventListener('storage', fromStorage);
}

// ---- The window, the menu and notes ----

const STYLE = `
:host { all: initial; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; color: #f4f4f5; }
* { box-sizing: border-box; }
dialog { width: min(400px, calc(100vw - 32px)); border: 1px solid #2c2c33; border-radius: 16px; background: #141418; color: inherit; padding: 0; box-shadow: 0 30px 80px rgba(0,0,0,0.6); }
dialog::backdrop { background: rgba(5,5,8,0.62); backdrop-filter: blur(2px); }
.body { padding: 24px; display: grid; gap: 14px; }
.head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
h2 { margin: 0; font-size: 19px; font-weight: 650; letter-spacing: -0.01em; }
p { margin: 0; color: #a1a1aa; font-size: 13.5px; line-height: 1.5; }
.close { width: 30px; height: 30px; border-radius: 8px; border: 0; background: none; color: #a1a1aa; font-size: 17px; cursor: pointer; flex: none; }
.close:hover { background: #222228; color: #fff; }
.stack { display: grid; gap: 8px; }
button.way, button.primary, button.plain, button.danger { font: inherit; font-size: 14px; font-weight: 600; border-radius: 10px; padding: 11px 14px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 10px; border: 1px solid #33333b; background: #1c1c22; color: #f4f4f5; }
button.way:hover, button.plain:hover { background: #24242b; }
button.primary { background: #f4f4f5; color: #0b0b0e; border-color: #f4f4f5; }
button.primary:hover { background: #fff; }
button.danger { background: #3a1416; border-color: #6b2226; color: #ffb4b4; }
button[disabled] { opacity: 0.55; cursor: default; }
button.link { font: inherit; font-size: 13px; background: none; border: 0; padding: 0; color: #9aa6ff; cursor: pointer; text-align: left; }
button.link:hover { text-decoration: underline; }
svg { flex: none; }
.or { display: flex; align-items: center; gap: 10px; color: #71717a; font-size: 12px; }
.or::before, .or::after { content: ''; flex: 1; height: 1px; background: #2c2c33; }
label { display: grid; gap: 6px; font-size: 13px; color: #d4d4d8; }
input { font: inherit; font-size: 14px; padding: 10px 12px; border-radius: 10px; border: 1px solid #33333b; background: #0e0e12; color: #f4f4f5; }
input:focus { outline: 2px solid #7c8cff; outline-offset: 0; border-color: transparent; }
.error { color: #ff9b9b; font-size: 13px; }
.error:empty { display: none; }
.foot { display: flex; flex-wrap: wrap; gap: 6px 16px; }
.codes { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; padding: 14px; border-radius: 10px; background: #0e0e12; border: 1px solid #2c2c33; font: 600 15px ui-monospace, Menlo, monospace; letter-spacing: 0.04em; }
.row { display: flex; gap: 8px; }
.row > button { flex: 1; }
.ways { display: grid; gap: 6px; }
.way-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; border-radius: 10px; background: #1a1a20; font-size: 14px; }
.way-row small { color: #8b8b94; font-size: 12px; display: block; margin-top: 2px; }
.menu { position: fixed; z-index: 2147483000; min-width: 236px; padding: 6px; border-radius: 12px; border: 1px solid #2c2c33; background: #141418; box-shadow: 0 20px 50px rgba(0,0,0,0.55); display: grid; }
.menu[hidden] { display: none; }
.menu .who { padding: 10px 10px 8px; border-bottom: 1px solid #26262c; margin-bottom: 4px; font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.menu button { font: inherit; font-size: 14px; text-align: left; padding: 9px 10px; border-radius: 8px; border: 0; background: none; color: #e4e4e7; cursor: pointer; }
.menu button:hover, .menu button:focus-visible { background: #222228; outline: none; }
.menu button.bad { color: #ff9b9b; }
.menu hr { border: 0; border-top: 1px solid #26262c; margin: 4px 0; }
.toast { position: fixed; z-index: 2147483001; left: 50%; bottom: 24px; transform: translateX(-50%); max-width: calc(100vw - 32px); padding: 11px 16px; border-radius: 10px; background: #f4f4f5; color: #0b0b0e; font-size: 14px; font-weight: 550; box-shadow: 0 12px 30px rgba(0,0,0,0.4); }
.toast[hidden] { display: none; }
`;
const GOOGLE = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C1 16.5 0 20.1 0 24s1 7.5 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>';
const GITHUB = '<svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>';
const MARKS: Record<string, string> = { google: GOOGLE, github: GITHUB };

let root: ShadowRoot | undefined, dialog: HTMLDialogElement, menu: HTMLElement, toast: HTMLElement;
function ensure() {
  if (root) return root;
  const host = document.createElement('div');host.id = 'ara-account-panel';document.body.append(host);
  root = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');style.textContent = STYLE;
  dialog = document.createElement('dialog');dialog.setAttribute('aria-labelledby', 'account-title');
  menu = document.createElement('div');menu.className = 'menu';menu.hidden = true;menu.setAttribute('role', 'menu');
  toast = document.createElement('div');toast.className = 'toast';toast.hidden = true;toast.setAttribute('role', 'status');
  root.append(style, dialog, menu, toast);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  addEventListener('pointerdown', (e) => { if (!menu.hidden && !e.composedPath().includes(menu)) menu.hidden = true; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') menu.hidden = true; });
  return root;
}
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {}, ...kids: (Node | string)[]) => {
  const node = document.createElement(tag);const { class: cls, ...rest } = props;if (cls) node.className = cls;Object.assign(node, rest);node.append(...kids);return node;
};
const button = (cls: string, label: string, run: () => void, mark?: string) => { const b = el('button', { class: cls, type: 'button' });if (mark) b.innerHTML = mark;b.append(label);b.addEventListener('click', run);return b; };
const close = () => { if (dialog.open) dialog.close(); };
let noteTimer = 0;
const NOTES: Record<string, string> = { welcome: 'You\'re signed in.', added: 'Added. You can sign in that way too.', taken: 'That account already signs in to a different Ara account.', failed: 'Signing in didn\'t finish. Try again.', expired: 'That took too long. Try again.' };
/** A short note at the bottom of the page. */
export function showNote(key: string) {
  ensure();toast.textContent = NOTES[key] ?? key;toast.hidden = false;
  clearTimeout(noteTimer);noteTimer = window.setTimeout(() => { toast.hidden = true; }, 4200);
}

type View = 'sign-in' | 'new-passkey' | 'recover' | 'codes' | 'ways' | 'delete';
/** Fills the window with one view and opens it. */
function view(which: View, me: Me, codes?: string[]) {
  ensure();menu.hidden = true;
  const error = el('p', { class: 'error', role: 'alert' } as never);
  const fail = (e: unknown) => { if (!cancelled(e)) error.textContent = (e as Error).message; };
  const head = (title: string, text?: string) => { const x = button('close', '✕', close);x.setAttribute('aria-label', 'Close');return el('div', { class: 'head' }, el('div', { class: 'stack' }, el('h2', { id: 'account-title' }, title), ...(text ? [el('p', {}, text)] : [])), x); };
  const busy = async (b: HTMLButtonElement, run: () => Promise<void>) => { error.textContent = '';b.disabled = true;try { await run(); } catch (e) { fail(e); } finally { b.disabled = false; } };
  const body = el('div', { class: 'body' });
  switch (which) {
    case 'sign-in': {
      body.append(head('Sign in to Ara', 'Optional: everything works without an account. Sign in to keep your lessons, films and characters on all your devices.'));
      const ways = el('div', { class: 'stack' }, ...me.providers.map((p) => button('way', `Continue with ${p.label}`, () => withProvider(p.id), MARKS[p.id])));
      body.append(ways);
      if (passkeysWork()) {
        const pk = button('way', 'Sign in with a passkey', () => void busy(pk, async () => { await signInWithPasskey();await accountChanged();close();showNote('welcome'); }));
        body.append(el('div', { class: 'or' }, 'or'), pk, el('p', {}, 'A passkey is the fingerprint, face or screen lock on your device. There\'s no password to remember or to steal.'));
      }
      body.append(error, el('div', { class: 'foot' }, ...(passkeysWork() ? [button('link', 'New here? Make an account with a passkey', () => view('new-passkey', me))] : []), button('link', 'Use a recovery code', () => view('recover', me))));
      break;
    }
    case 'new-passkey': {
      body.append(head('Make an account with a passkey', 'Your device saves the passkey and asks for your fingerprint, face or screen lock. Ara never sees them.'));
      const name = el('input', { type: 'text', maxLength: 60, autocomplete: 'nickname' as AutoFill, placeholder: 'Optional' });
      body.append(el('label', {}, 'What should we call you?', name));
      // A quick bot check, when the site has one set up.
      let token = '';
      const check = el('div');
      if (me.turnstile) { body.append(check);void turnstile(check, me.turnstile, (t) => { token = t; }); }
      const make = button('primary', 'Make a passkey', () => void busy(make, async () => {
        const made = await makePasskey('register', { name: name.value.trim(), ...(me.turnstile ? { turnstile: token } : {}) });
        const now = await accountChanged();view('codes', now ?? me, made.recoveryCodes);
      }));
      body.append(make, error, el('div', { class: 'foot' }, button('link', 'Back', () => view('sign-in', me))));
      break;
    }
    case 'recover': {
      body.append(head('Use a recovery code', 'Each of the codes you kept when you made your account works once.'));
      const code = el('input', { type: 'text', autocomplete: 'one-time-code', placeholder: 'abcde-23456', spellcheck: false });
      const go = button('primary', 'Sign in', () => void busy(go, async () => {
        await post('/api/auth/recover', { code: code.value });const now = await accountChanged();
        showNote('You\'re signed in. Add a passkey on this device so you won\'t need a code next time.');if (now) view('ways', now);
      }));
      body.append(el('label', {}, 'Recovery code', code), go, error, el('div', { class: 'foot' }, button('link', 'Back', () => view('sign-in', me))));
      break;
    }
    case 'codes': {
      const list = codes ?? [];
      body.append(head('Keep your recovery codes', 'If you lose your device, each code signs you in once. Keep them somewhere safe, such as a password manager. Ara can\'t show them again.'));
      body.append(el('div', { class: 'codes' }, ...list.map((c) => el('span', {}, c))));
      const text = `Ara 3D Gen recovery codes\nEach works once, at https://ara3dgen.com\n\n${list.join('\n')}\n`;
      const copy = button('plain', 'Copy', () => void navigator.clipboard.writeText(text).then(() => { copy.textContent = 'Copied'; }, () => undefined));
      const save = button('plain', 'Save as a file', () => { const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: 'ara-recovery-codes.txt' });a.click();setTimeout(() => URL.revokeObjectURL(a.href), 1000); });
      body.append(el('div', { class: 'row' }, copy, save), button('primary', 'I\'ve kept them', close));
      break;
    }
    case 'ways': {
      const ways = me.ways ?? [];
      body.append(head('Ways to sign in', 'Any of these signs in to this account.'));
      const date = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
      body.append(el('div', { class: 'ways' }, ...ways.map((w) => {
        const remove = button('link', 'Remove', () => void busy(remove, async () => { await post('/api/auth/remove', { kind: w.kind, id: w.id });const now = await accountChanged();if (now) view('ways', now); }));
        return el('div', { class: 'way-row' }, el('div', {}, w.label, el('small', {}, `Added ${date(w.created)}`)), ...(ways.length > 1 ? [remove] : []));
      })));
      const add = me.providers.filter((p) => !ways.some((w) => w.kind === p.id)).map((p) => button('way', `Add ${p.label}`, () => withProvider(p.id, true), MARKS[p.id]));
      if (passkeysWork()) {
        const pk = button('way', 'Add a passkey on this device', () => void busy(pk, async () => { await makePasskey('add');const now = await accountChanged();if (now) view('ways', now);showNote('Passkey added.'); }));
        add.push(pk);
      }
      if (add.length) body.append(el('p', {}, 'Add a way to sign in'), el('div', { class: 'stack' }, ...add));
      body.append(error);
      break;
    }
    case 'delete': {
      body.append(head('Delete your account?', 'Your account and every way you sign in to it are removed straight away, and can\'t be brought back. Work kept in this browser stays here.'));
      const yes = button('danger', 'Delete my account', () => void busy(yes, async () => { await post('/api/account/delete');await accountChanged();close();showNote('Your account is deleted.'); }));
      body.append(el('div', { class: 'row' }, button('plain', 'Keep it', close), yes), error);
      break;
    }
  }
  dialog.replaceChildren(body);
  if (!dialog.open) dialog.showModal();
  // The first thing to do: a field to fill, or the first way to sign in (rather than the close button).
  (body.querySelector('input, button.way, button.primary') as HTMLElement | null)?.focus();
}

/** The account menu, under the person's picture. */
function showMenu(me: Me, anchor: HTMLElement) {
  ensure();
  if (!menu.hidden) { menu.hidden = true;return; }
  const item = (label: string, run: () => void, bad = false) => { const b = el('button', { type: 'button', class: bad ? 'bad' : '' }, label);b.setAttribute('role', 'menuitem');b.addEventListener('click', () => { menu.hidden = true;run(); });return b; };
  const hasPasskey = me.ways?.some((w) => w.kind === 'passkey');
  menu.replaceChildren(el('div', { class: 'who' }, me.user!.name),
    item('Ways to sign in', () => view('ways', me)),
    ...(hasPasskey ? [item('New recovery codes', async () => { try { const { recoveryCodes } = await post<{ recoveryCodes: string[] }>('/api/auth/recovery-codes');view('codes', me, recoveryCodes); } catch (e) { showNote((e as Error).message); } })] : []),
    el('hr'),
    item('Sign out', async () => { await post('/api/auth/signout').catch(() => undefined);await accountChanged();showNote('You\'re signed out.'); }),
    item('Sign out everywhere', async () => { await post('/api/auth/signout-everywhere').catch(() => undefined);await accountChanged();showNote('You\'re signed out on every device.'); }),
    el('hr'),
    item('Delete my account', () => view('delete', me), true));
  const box = anchor.getBoundingClientRect();
  menu.style.top = `${Math.round(box.bottom + 8)}px`;menu.style.right = `${Math.max(8, Math.round(innerWidth - box.right))}px`;
  menu.hidden = false;(menu.querySelector('button') as HTMLElement).focus();
}

/** Opens the sign-in window, or the account menu when signed in. */
export function openAccount(me: Me, anchor: HTMLElement) {
  if (me.user) showMenu(me, anchor);else view('sign-in', me);
}

// Cloudflare's bot check, loaded only when making an account with a passkey on a site that has one.
let turnstileScript: Promise<void> | undefined;
async function turnstile(into: HTMLElement, siteKey: string, done: (token: string) => void) {
  turnstileScript ??= new Promise((ok, fail) => { const s = document.createElement('script');s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.async = true;s.onload = () => ok();s.onerror = () => fail(Error('The quick check could not load.'));document.head.append(s); });
  await turnstileScript;
  (window as unknown as { turnstile: { render(el: HTMLElement, o: Record<string, unknown>): void } }).turnstile.render(into, { sitekey: siteKey, theme: 'dark', callback: done });
}
