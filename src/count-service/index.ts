/**
 * Usage counts for ara3dgen.com, on the site's own Worker.
 *
 *   POST /api/count   { "source": "web" | "cli" | "mcp", "events": [[name, detail?], …] }
 *
 * Each event adds one to a daily total for its name and detail (see src/core/usage-events.ts for the list). Only the
 * totals are kept: no addresses, IDs, times of day or anything else about who sent them. The address is used for
 * a rate limit only, and not kept. Answers 204 whether or not anything was counted, so senders never wait or retry.
 */
import { USAGE_EVENTS, usageDetail, type UsageSource } from '../core/usage-events';

interface D1Statement { bind(...values: unknown[]): D1Statement; run(): Promise<unknown> }
interface D1Database { prepare(sql: string): D1Statement; batch(statements: D1Statement[]): Promise<unknown[]> }
interface RateLimit { limit(options: { key: string }): Promise<{ success: boolean }> }
export interface CountEnv {
  USAGE?: D1Database;
  COUNT_LIMIT?: RateLimit;
  /** The site's addresses, comma-separated: app counts are taken only from its own pages. */
  ORIGINS?: string;
}

const MAX_BODY = 8_192, MAX_EVENTS = 60;
const KNOWN: Record<string, Set<string>> = Object.fromEntries(Object.entries(USAGE_EVENTS).map(([source, names]) => [source, new Set<string>(names)]));
const done = (status = 204) => new Response(null, { status, headers: { 'cache-control': 'no-store' } });

/** The day's totals to add, from a request body: { "name\tdetail": times }. Unknown names and odd details are left out. */
export function tally(body: unknown): { source: UsageSource; counts: Map<string, number> } | null {
  if (!body || typeof body !== 'object') return null;
  const { source, events } = body as { source?: unknown; events?: unknown };
  if (typeof source !== 'string' || !KNOWN[source] || !Array.isArray(events)) return null;
  const counts = new Map<string, number>();
  for (const event of events.slice(0, MAX_EVENTS)) {
    const [name, detail, times] = Array.isArray(event) ? event : [event];
    if (typeof name !== 'string' || !KNOWN[source].has(name)) continue;
    const key = `${name}\t${usageDetail(detail)}`;
    const n = Math.min(20, Math.max(1, Math.floor(Number(times) || 1)));
    counts.set(key, (counts.get(key) ?? 0) + n);
  }
  return counts.size ? { source: source as UsageSource, counts } : null;
}

export async function handleCount(request: Request, env: CountEnv): Promise<Response> {
  if (request.method === 'OPTIONS') return done();
  if (request.method !== 'POST') return done(405);
  if (!env.USAGE) return done();
  const length = Number(request.headers.get('content-length') ?? 0);
  if (length > MAX_BODY) return done(413);
  if (env.COUNT_LIMIT) {
    const { success } = await env.COUNT_LIMIT.limit({ key: request.headers.get('cf-connecting-ip') ?? 'local' });
    if (!success) return done(429);
  }
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return done(413);
    body = JSON.parse(text);
  } catch { return done(400); }
  const found = tally(body);
  if (!found) return done();
  // App counts come from the site's own pages; the command line and MCP server send none of an Origin.
  const origin = request.headers.get('origin');
  const origins = (env.ORIGINS ?? 'https://ara3dgen.com').split(',').map((o) => o.trim());
  if (found.source === 'web' ? !origins.includes(origin ?? '') : origin != null) return done(403);
  const day = new Date().toISOString().slice(0, 10);
  const add = env.USAGE.prepare('INSERT INTO counts (day, source, name, detail, n) VALUES (?, ?, ?, ?, ?) ON CONFLICT (day, source, name, detail) DO UPDATE SET n = n + excluded.n');
  try {
    await env.USAGE.batch([...found.counts].map(([key, n]) => { const [name, detail] = key.split('\t');return add.bind(day, found.source, name, detail, n); }));
  } catch { /* a count is never worth an error */ }
  return done();
}
