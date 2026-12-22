/**
 * Usage counts from the apps: which apps open, what people finish, where things go wrong. Counts are kept in the
 * page and sent together when the page is hidden or closed (and every 30 seconds while there are some), to
 * ara3dgen.com/api/count, which keeps daily totals only. See src/core/usage-events.ts for the list.
 *
 * Counting happens on ara3dgen.com only: never on self-hosted copies or the dev server, never when the browser asks
 * sites not to track (Global Privacy Control or Do Not Track), and never after "Turn off usage counts" on the Privacy
 * page. `count()` never throws and never waits.
 */
import { usageBand, usageDetail, type WebEvent } from './usage-events';

const OFF_KEY = 'ara-usage-off';
/** For tests: another address to send counts to (any host), set in local storage. */
const ENDPOINT_KEY = 'ara-usage-endpoint';
const SITE_HOSTS = ['ara3dgen.com', 'www.ara3dgen.com'];

const queue = new Map<string, number>();
const sentOnce = new Set<string>();
let timer = 0, listening = false, app = '';

function store(): Storage | null { try { return localStorage; } catch { return null; } }

function endpoint(): string | null {
  if (typeof window === 'undefined') return null;
  const override = store()?.getItem(ENDPOINT_KEY);
  if (override) return override;
  return SITE_HOSTS.includes(location.hostname) ? '/api/count' : null;
}

/** Whether this browser counts: off when the browser asks sites not to track, or after it was turned off here. */
export function usageOn(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.globalPrivacyControl === true || nav.doNotTrack === '1') return false;
  return store()?.getItem(OFF_KEY) !== '1';
}
export function setUsageOn(on: boolean) {
  const s = store();
  if (!s) return;
  if (on) s.removeItem(OFF_KEY); else { s.setItem(OFF_KEY, '1');queue.clear(); }
}

function flush() {
  clearTimeout(timer);timer = 0;
  if (!queue.size) return;
  const url = endpoint();
  const events = [...queue].map(([key, n]) => { const [name, detail] = key.split('\t');return n > 1 ? [name, detail, n] : [name, detail]; });
  queue.clear();
  if (!url || !usageOn()) return;
  const body = JSON.stringify({ source: 'web', events });
  try {
    if (!navigator.sendBeacon?.(url, new Blob([body], { type: 'text/plain' }))) {
      void fetch(url, { method: 'POST', body, keepalive: true, headers: { 'content-type': 'text/plain' } }).catch(() => {});
    }
  } catch { /* never mind */ }
}

function listen() {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  addEventListener('pagehide', flush);
}

/** Adds one to a count, e.g. count('builder.export', 'glb'). */
export function count(name: WebEvent, detail?: string | number) {
  try {
    if (!endpoint() || !usageOn()) return;
    const key = `${name}\t${usageDetail(detail)}`;
    queue.set(key, (queue.get(key) ?? 0) + 1);
    listen();
    if (!timer) timer = window.setTimeout(flush, 30_000);
  } catch { /* never mind */ }
}

/** Counts once per page visit (e.g. the first change, the first play). */
export function countOnce(name: WebEvent, detail?: string | number) {
  const key = `${name}\t${usageDetail(detail)}`;
  if (sentOnce.has(key)) return;
  sentOnce.add(key);
  count(name, detail);
}

/** The kind of device, roughly: a phone, a tablet or a computer. */
export function deviceKind(): 'phone' | 'tablet' | 'computer' {
  try {
    if (!matchMedia('(pointer: coarse)').matches) return 'computer';
    return Math.min(screen.width, screen.height) < 600 ? 'phone' : 'tablet';
  } catch { return 'computer'; }
}

let readyCounted = false;

/**
 * Starts counting for an app page: counts the visit (app and kind of device) and the problems that stop it working
 * (errors, the 3D view failing to start or being lost). Call once at start-up; `app` is a short name like 'builder'.
 */
export function startUsage(appName: string) {
  if (app) return;
  app = appName;
  count('open', `${app}:${deviceKind()}`);
  if (typeof window === 'undefined') return;
  let errors = 0;
  const problem = (kind: string) => { if (errors++ < 3) count('error', `${app}:${kind}`); };
  addEventListener('error', (e) => { if (e.error || e.message) problem(e.error?.name ?? 'error'); });
  addEventListener('unhandledrejection', (e) => problem(e.reason?.name ?? 'rejection'));
  // A lost 3D view (usually the graphics memory running out) fires on its canvas, which bubbles nowhere: listen
  // on the document in the capture phase.
  document.addEventListener('webglcontextlost', () => countOnce('3d-lost', app), true);
}

/** The first character or scene is on screen: counts how long that took since the page was asked for, as a band. */
export function usageReady() {
  if (readyCounted || !app) return;
  readyCounted = true;
  count('ready', `${app}:${deviceKind()}:${usageBand(performance.now() / 1000)}`);
}

/** Makes the 3D view's renderer, counting a device where it can't start. */
export function withRenderer<T>(make: () => T): T {
  try { return make(); } catch (error) { countOnce('3d-failed', app || 'unknown');throw error; }
}

/** The current app's short name (for counts made in shared code). */
export const usageApp = () => app;
