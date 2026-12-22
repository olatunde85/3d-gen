/** Captions (SubRip, .srt) for spoken lines: used for lessons' videos and code animations' voice-overs. */

/** 00:01:02,345, as caption files write times. */
const srtTime = (s: number) => {
  const ms = Math.max(0, Math.round(s * 1000)), h = Math.floor(ms / 3_600_000), m = Math.floor(ms / 60_000) % 60, sec = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`;
};
/** At most this many characters on a caption: two lines of a comfortable length. */
const MOST = 84, LINE = 42;
/** Splits what's said into caption-sized pieces, at sentence ends, then commas, then spaces. */
function pieces(text: string): string[] {
  const out: string[] = [];
  for (const sentence of text.match(/[^.!?]+[.!?]+["”’)]*\s*|[^.!?]+$/g) ?? [text]) {
    let rest = sentence.trim();
    while (rest.length > MOST) {
      const window = rest.slice(0, MOST + 1);
      const cut = Math.max(window.lastIndexOf(', '), window.lastIndexOf('; ')) > MOST / 3 ? Math.max(window.lastIndexOf(', '), window.lastIndexOf('; ')) + 1 : window.lastIndexOf(' ');
      const at = cut > 0 ? cut : MOST;
      out.push(rest.slice(0, at).trim());rest = rest.slice(at).trim();
    }
    if (rest) out.push(rest);
  }
  // Short neighbours share a caption.
  const joined: string[] = [];
  for (const p of out) { const last = joined.length - 1;if (last >= 0 && joined[last].length + 1 + p.length <= MOST / 2) joined[last] += ` ${p}`;else joined.push(p); }
  return joined;
}
/**
 * A caption over two lines when it's long: broken after a comma near the middle if there is one (a natural pause),
 * else at the space nearest the middle, keeping each line to a comfortable length.
 */
function lines(text: string): string {
  if (text.length <= LINE) return text;
  const middle = text.length / 2, cost = (i: number) => Math.abs(i - middle) - (/[,;:]/.test(text[i - 1]) ? text.length / 5 : 0);
  let best = -1;
  for (let i = 1; i < text.length - 1; i++) {
    if (text[i] !== ' ' || Math.max(i, text.length - i - 1) > LINE + 6) continue;
    if (best < 0 || cost(i) < cost(best)) best = i;
  }
  if (best < 0) for (let i = 0; i < text.length; i++) if (text[i] === ' ' && (best < 0 || Math.abs(i - middle) < Math.abs(best - middle))) best = i;
  return best < 0 ? text : `${text.slice(0, best)}\n${text.slice(best + 1)}`;
}

/** Spoken lines as a captions file (SubRip, .srt): each line split into caption-sized pieces, timed by their length. */
export function speechSrt(speech: readonly { start: number; duration: number; text: string }[]): string {
  const cues: [number, number, string][] = [];
  for (const line of [...speech].sort((a, b) => a.start - b.start)) {
    const text = line.text.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    // Each piece gets a share of the line's time, by its length.
    const parts = pieces(text), total = parts.reduce((s, p) => s + p.length, 0);
    let at = line.start;
    for (const p of parts) { const length = (line.duration * p.length) / total;cues.push([at, at + length, lines(p)]);at += length; }
  }
  return cues.map(([from, to, text], i) => `${i + 1}\n${srtTime(from)} --> ${srtTime(to)}\n${text}\n`).join('\n');
}
