/**
 * The usage counts Ara keeps, shared by the apps, the command line and the server that adds them up. Each count is a
 * name from this list plus a short detail (an app, a file format, a size band), added to a total for the day. Nothing
 * else is sent or kept: no addresses, IDs, file names, text or times of day. See docs/usage-counts.md.
 */
export const USAGE_EVENTS = {
  web: [
    // Every app: opened (app:device), first view ready (app:device:time), a problem (app or app:kind).
    'open', 'ready', 'error', '3d-failed', '3d-lost',
    // What people make and finish.
    'builder.edit', 'builder.export', 'builder.export-failed',
    'studio.edit', 'studio.play', 'studio.film', 'studio.film-failed',
    'play.export', 'play.export-failed', 'play.publish', 'play.publish-failed',
    'educate.export', 'educate.export-failed',
    'style.look', 'style.edit', 'style.save', 'style.capture', 'style.capture-failed', 'style.fit-check', 'style.to-studio',
    'tool.download', 'tool.failed',
  ],
  cli: ['cli.command', 'cli.version'],
  mcp: ['mcp.start', 'mcp.tool', 'mcp.version'],
} as const;

export type UsageSource = keyof typeof USAGE_EVENTS;
export type WebEvent = (typeof USAGE_EVENTS.web)[number];

/** A detail as it's kept: lower case, spaces as dashes, at most 64 plain characters (else dropped to ''). */
export function usageDetail(value: unknown): string {
  if (value == null) return '';
  const text = String(value).trim().toLowerCase().replace(/\s+/g, '-').slice(0, 64);
  return /^[a-z0-9][a-z0-9._:+-]*$/.test(text) ? text : '';
}

/** A length in seconds as a band, so counts never carry exact numbers: 'under-2s', '2-5s', …, 'over-60s'. */
export function usageBand(seconds: number, edges = [2, 5, 10, 20, 60]): string {
  if (!(seconds >= 0)) return 'unknown';
  if (seconds < edges[0]) return `under-${edges[0]}s`;
  for (let i = 1; i < edges.length; i++) if (seconds < edges[i]) return `${edges[i - 1]}-${edges[i]}s`;
  return `over-${edges[edges.length - 1]}s`;
}
