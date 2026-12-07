/**
 * <ara-account>: the one quiet place to sign in, in each app's corner and the site's menu. Signed out it's a "Sign in"
 * link; signed in, the person's picture or initial, which opens their account menu. Nothing shows when the site has
 * no account service (a self-hosted copy), and nothing ever asks on its own. The sign-in window and the menu load only
 * when opened (account-panel.ts).
 */
export interface Me {
  user: { name: string; picture: string | null } | null;
  providers: { id: string; label: string }[];
  passkeys?: boolean; turnstile?: string;
  ways?: { kind: string; label: string; id: string; created: number }[];
  recoveryCodes?: number;
}
const API = '/api/auth/me';
let current: Promise<Me | undefined> | undefined;
/** Who's signed in, asked once per page (and again after a change). Undefined when there's no account service. */
export function whoAmI(fresh = false): Promise<Me | undefined> {
  if (!current || fresh) current = fetch(API, { credentials: 'same-origin', headers: { accept: 'application/json' } })
    .then((r) => (r.ok && (r.headers.get('content-type') ?? '').includes('application/json') ? r.json() as Promise<Me> : undefined)).catch(() => undefined);
  return current;
}
const changes = new EventTarget();
/** Tells every <ara-account> on the page that the account changed (signed in or out, a way added). */
export async function accountChanged() { const me = await whoAmI(true);changes.dispatchEvent(new CustomEvent('change', { detail: me }));return me; }

const STYLE = `
:host { display: inline-flex; align-items: center; }
:host([hidden]) { display: none; }
button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
.sign-in { padding: 6px 2px; opacity: 0.9; white-space: nowrap; }
.sign-in:hover { opacity: 1; text-decoration: underline; text-underline-offset: 3px; }
.me { width: 30px; height: 30px; border-radius: 50%; overflow: hidden; display: grid; place-items: center; background: #3a3f6b; color: #fff; font-weight: 600; font-size: 13px; box-shadow: 0 0 0 1px rgba(255,255,255,0.18); }
.me img { width: 100%; height: 100%; object-fit: cover; }
button:focus-visible { outline: 2px solid #7c8cff; outline-offset: 3px; border-radius: 6px; }
.me:focus-visible { border-radius: 50%; }
`;

class AraAccount extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' });
  private me?: Me;
  connectedCallback() {
    this.hidden = true;
    const style = document.createElement('style');style.textContent = STYLE;this.root.replaceChildren(style);
    void whoAmI().then((me) => this.show(me));
    changes.addEventListener('change', (e) => this.show((e as CustomEvent<Me | undefined>).detail));
    void this.note();
  }
  private show(me: Me | undefined) {
    this.me = me;
    const style = this.root.querySelector('style')!;
    if (!me) { this.hidden = true;this.root.replaceChildren(style);return; }
    const button = document.createElement('button');button.type = 'button';
    if (me.user) {
      button.className = 'me';button.setAttribute('aria-label', `Your account: ${me.user.name}`);button.title = me.user.name;
      if (me.user.picture) {
        const img = document.createElement('img');img.alt = '';img.referrerPolicy = 'no-referrer';img.src = me.user.picture;
        // A picture link that no longer works becomes the initial.
        img.addEventListener('error', () => { button.replaceChildren(initial(me.user!.name)); });
        button.append(img);
      } else button.append(initial(me.user.name));
    } else { button.className = 'sign-in';button.textContent = 'Sign in'; }
    button.addEventListener('click', () => void this.open(button));
    this.root.replaceChildren(style, button);this.hidden = false;
  }
  private async open(anchor: HTMLElement) {
    const { openAccount } = await import('./account-panel');
    openAccount(this.me!, anchor);
  }
  /** A note left by signing in with Google or GitHub (signed in, a way added, or why it didn't work), shown once. */
  private async note() {
    const match = /(?:^|;\s*)ara_account_note=([^;]+)/.exec(document.cookie);
    if (!match || document.querySelector('ara-account') !== this) return;
    document.cookie = 'ara_account_note=; Path=/; Max-Age=0; SameSite=Lax';
    const { showNote } = await import('./account-panel');
    showNote(decodeURIComponent(match[1]));
  }
}
const initial = (name: string) => document.createTextNode((name.trim()[0] ?? 'A').toUpperCase());
if (!customElements.get('ara-account')) customElements.define('ara-account', AraAccount);
// Signed in or out in another tab (or in the small sign-in window): this page follows.
if ('BroadcastChannel' in window) new BroadcastChannel('ara-account').onmessage = () => void accountChanged();
