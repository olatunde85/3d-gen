/**
 * Clips: code that types itself out, its lines highlighted, its errors marked and fixed, its changes shown and its
 * output printed, as a short video. A clip is a list of steps, laid out full frame and timed here, and drawn with
 * Educate's boards (src/studio/board.ts), so the clips and Educate's lessons draw code the same way.
 */
import { BOARD_W, type Board, type BoardItem } from '../../studio/board';
import { CODE_LANGUAGES, diffLines, diffTime, type CodeError, type CodeHighlight, type CodeItem, type CodeLanguage } from '../../studio/code';

export type ClipStep =
  /** New code, typed out (the first step, or a new snippet in place of the last). */
  | { type: 'code'; text: string; lang?: CodeLanguage; title?: string }
  /** The code changes to this: lines going are marked and fold away, new ones type in. */
  | { type: 'change'; text: string }
  /** Lines lit, counted from 1, `to` included. They stay lit until the next highlight, error or change. */
  | { type: 'highlight'; from: number; to?: number }
  /** A line underlined in red with an optional message; with a fix, the line is retyped as `fix`. */
  | { type: 'error'; line: number; message?: string; fix?: string }
  /** A terminal under the code: "$ " lines are commands, typed out; the lines after a command are its output. */
  | { type: 'terminal'; text: string };
export type ClipStepType = ClipStep['type'];

export const CLIP_ASPECTS = { '16:9': [16, 9], '9:16': [9, 16], '1:1': [1, 1] } as const;
export type ClipAspect = keyof typeof CLIP_ASPECTS;

export interface Clip {
  steps: ClipStep[];
  aspect: ClipAspect;
  /** Typing speed: 1 is about 25 characters a second; 0.5 is half that, 2 twice it. */
  speed: number;
  /** Seconds to wait after each step, so it can be read. */
  pause: number;
}

/** A clip laid out and timed: the board to draw (its height in board pixels, its width BOARD_W) and when each step runs. */
export interface CompiledClip {
  board: Board; width: number; height: number; length: number; steps: { start: number; end: number }[];
  /** How far everything is moved down the frame (0 to 1 of its height) from `at`: gliding there over half a second, or at once. */
  shifts: { at: number; dy: number; glide: boolean }[];
}

/** How far a clip's content is moved down the frame at `time` (0 to 1 of its height). */
export function clipShift(clip: CompiledClip, time: number): number {
  let dy = 0;
  for (const s of clip.shifts) {
    if (time < s.at) break;
    const p = s.glide ? Math.min(1, (time - s.at) / 0.5) : 1, e = p * p * (3 - 2 * p);
    dy = dy + (s.dy - dy) * e;
  }
  return dy;
}

export const MAX_CLIP_STEPS = 40, MAX_CLIP_LENGTH = 180, MAX_CODE_LINES = 60, MAX_LINE = 160;

/** The size a clip is made at, in pixels, for its aspect and its larger side (1080 or 1920 for 1080p). */
export function clipPixels(aspect: ClipAspect, long: 1280 | 1920): [number, number] {
  const [a, b] = CLIP_ASPECTS[aspect], short = long === 1920 ? 1080 : 720;
  return a === b ? [short, short] : a > b ? [long, short] : [short, long];
}

/** What's wrong with a clip's steps, in words for the person making it (nothing when it's fine). */
export function checkClip(clip: Clip): string[] {
  const notes: string[] = [];
  if (!clip.steps.length) return ['Add some code to begin.'];
  if (clip.steps.length > MAX_CLIP_STEPS) notes.push(`A clip has up to ${MAX_CLIP_STEPS} steps.`);
  if (clip.steps[0].type !== 'code') notes.push('A clip starts with code.');
  let lines = 0;
  clip.steps.forEach((s, i) => {
    const n = `Step ${i + 1}`;
    if (s.type === 'code' || s.type === 'change') {
      const all = s.text.split('\n');
      if (!s.text.trim()) notes.push(`${n}: the code is empty.`);
      if (all.length > MAX_CODE_LINES) notes.push(`${n}: code has up to ${MAX_CODE_LINES} lines.`);
      if (all.some((l) => l.length > MAX_LINE)) notes.push(`${n}: a line is longer than ${MAX_LINE} characters.`);
      if (s.type === 'code' && s.lang && !CODE_LANGUAGES.includes(s.lang)) notes.push(`${n}: unknown language "${s.lang}".`);
      lines = all.length;
    } else if (s.type === 'highlight') {
      const to = s.to ?? s.from;
      if (!(s.from >= 1 && to >= s.from && to <= lines)) notes.push(`${n}: highlight lines between 1 and ${lines}, the first no later than the last.`);
    } else if (s.type === 'error') {
      if (!(s.line >= 1 && s.line <= lines)) notes.push(`${n}: the error's line is between 1 and ${lines}.`);
    } else if (s.type === 'terminal' && !s.text.trim()) notes.push(`${n}: the terminal is empty.`);
  });
  return notes;
}

const words = (s?: string) => (s ? s.trim().split(/\s+/).filter(Boolean).length : 0);
/** Seconds to type code: about 25 characters a second at speed 1 (runs of spaces count as one), at least a second. */
const typeTime = (text: string, speed: number) => Math.min(60, Math.max(1, text.replace(/\s+/g, ' ').trim().length * 0.04) / speed);
/** Seconds to type a terminal's commands (its output shows at once). */
const terminalTime = (text: string, speed: number) => Math.max(0.8, text.split('\n').filter((l) => l.startsWith('$ ')).reduce((s, l) => s + l.length - 2, 0) * 0.05 / speed);

/**
 * Lays a clip out and times it. Each snippet (a code step and what follows it, up to the next code step) gets the
 * frame to itself: the editor window, and a terminal under it if one comes, sized together to fill the frame as far
 * as reads well. What shows is kept in the middle of the frame: the code alone at first, then the code and its
 * terminal, gliding up as the terminal opens (the clip's `shifts`).
 */
export function compileClip(clip: Clip): CompiledClip {
  const [a, b] = CLIP_ASPECTS[clip.aspect], width = BOARD_W, height = Math.round((BOARD_W * b) / a);
  const speed = Math.min(3, Math.max(0.25, clip.speed || 1)), pause = Math.min(5, Math.max(0, clip.pause ?? 1));
  const board: Board = { id: 'clip', kind: 'screen', font: 'sans', place: 'frame', items: [] };
  const items = board.items as BoardItem[], times: CompiledClip['steps'] = [], shifts: CompiledClip['shifts'] = [];
  let t = 0.4, code: CodeItem | undefined, lines: string[] = [], lit: CodeHighlight | undefined, scene = 0;
  // In font sizes, as drawCode and drawTerminal draw them: a window of `rows` lines, and a terminal at 0.85 of the size.
  const codeDown = (rows: number) => 3.7 + rows * 1.55, GAP = 1.2, MSG = 2.4, TERM = 0.85, termDown = (text: string) => (3.2 + text.split('\n').length * 1.5) * TERM;
  // Where a snippet goes: its window (x, width, top, size) and the height everything it shows takes, in board pixels.
  let place = { x: 0, y: 0, w: 0, size: 32, block: 0, below: false };
  const layout = (from: number) => {
    const texts: string[] = [], terms: string[] = [];
    // The most rows the code shows at once (during a change, the lines going and the lines coming show together), and
    // the room the code and a terminal under it take.
    let now: string[] = [], rows = 1, down = 0, beside = 0, messages = false;
    for (let j = from; j < clip.steps.length; j++) {
      const s = clip.steps[j];
      if (s.type === 'code' && j > from) break;
      if (s.type === 'code') { now = s.text.split('\n');texts.push(s.text); }
      else if (s.type === 'change') { rows = Math.max(rows, diffLines(now, s.text.split('\n')).length);now = s.text.split('\n');texts.push(s.text); }
      else if (s.type === 'error') {
        // An error's message sits to the right of its line, in a smaller bold type, so the window is wide enough for both.
        const line = now[s.line - 1] ?? '';
        if (s.message) { messages = true;beside = Math.max(beside, [...line].length * 0.6 + 1 + [...s.message].length * 0.6 * 0.78 + 0.94 + 4.6); }
        if (s.fix !== undefined) { texts.push(s.fix);if (now[s.line - 1] !== undefined) now[s.line - 1] = s.fix; }
      } else if (s.type === 'terminal') { terms.push(s.text);down = Math.max(down, codeDown(now.length) + GAP + termDown(s.text)); }
      rows = Math.max(rows, now.length);
    }
    const all = texts.flatMap((t) => t.split('\n')), longest = Math.max(12, ...all.map((l) => [...l].length));
    const termLong = Math.max(0, ...terms.flatMap((t) => t.split('\n').map((l) => [...l].length)));
    const across = Math.max(longest * 0.6 + 4.6, (termLong * 0.6 + 3) * TERM);
    down = Math.max(down, codeDown(rows));
    const roomW = width * 0.86, roomH = height * (a > b ? 0.84 : 0.8), most = a > b ? 46 : 52;
    const sizeFor = (w: number, h: number) => Math.max(14, Math.min(most, roomW / w, roomH / h));
    // An error's message goes beside its line if that keeps the code nearly as large; otherwise under the window, with
    // room kept for it (and a terminal further down).
    const below = messages && sizeFor(Math.max(across, beside), down) < 0.88 * sizeFor(across, down + MSG);
    if (below) down += MSG;
    const wide = below ? across : Math.max(across, beside), size = sizeFor(wide, down);
    const w = Math.min(roomW, Math.max(wide * size, width * (a > b ? 0.5 : 0.8)));
    place = { x: (width - w) / 2 / width, y: (height - down * size) / 2 / height, w: w / width, size, block: down * size, below };
  };
  /** Keeps what shows (`shown` board pixels tall, from the window's top) in the middle of the frame from `at`. */
  const centre = (at: number, shown: number, glide: boolean) => {
    const dy = (place.block - shown) / 2 / height, last = shifts[shifts.length - 1];
    if (!last || Math.abs(last.dy - dy) > 1e-4) shifts.push({ at, dy, glide });
  };
  let terminalShown = false;
  const endLit = (at: number) => { if (lit) { lit.duration = Math.max(0.3, at - lit.start);lit = undefined; } };
  clip.steps.forEach((step, i) => {
    const start = t;
    let length = 0;
    switch (step.type) {
      case 'code': {
        endLit(start);
        if (code) items.push({ id: `wipe${scene}`, type: 'clear', start, duration: 0 });
        scene++;layout(i);terminalShown = false;
        centre(start, codeDown(step.text.split('\n').length) * place.size, false);
        const typing = typeTime(step.text, speed);
        code = { id: `s${i}`, type: 'code', start, duration: typing, text: step.text, lang: step.lang ?? 'javascript', x: place.x, y: place.y, width: place.w, size: place.size, lineNumbers: true, highlights: [], errors: [], shadow: true, ...(place.below ? { messages: 'below' as const } : {}), ...(step.title ? { title: step.title } : {}) };
        items.push(code);lines = step.text.split('\n');length = typing;
        break;
      }
      case 'change': {
        if (!code) break;
        endLit(start);
        const before = lines.join('\n');
        // The code as it stands is taken away and the same code, changing, put in its place at once.
        items.push({ id: `wipe-s${i}`, type: 'clear', start, duration: 0 });
        code = { ...code, id: `s${i}`, start, duration: 0, text: step.text, diff: { from: before, at: start + 0.2 }, highlights: [], errors: [] };
        items.push(code);lines = step.text.split('\n');length = 0.2 + diffTime(before, step.text) / Math.sqrt(speed);
        // The terminal went with the code it ran: the code alone is centred again, as it ends up.
        terminalShown = false;centre(start, codeDown(lines.length) * place.size, true);
        break;
      }
      case 'highlight': {
        if (!code) break;
        endLit(start);
        lit = { from: step.from, to: step.to ?? step.from, start };code.highlights.push(lit);length = 1.2;
        break;
      }
      case 'error': {
        if (!code) break;
        endLit(start);
        // Underlined, the message read, then the line retyped as its fix.
        const read = 1 + words(step.message) * 0.28, e: CodeError = { line: step.line, start, ...(step.message ? { message: step.message } : {}) };
        if (step.fix !== undefined) { e.fix = step.fix;e.fixAt = start + read;lines[step.line - 1] = step.fix;length = read + 0.9; } else length = read;
        code.errors.push(e);
        break;
      }
      case 'terminal': {
        if (!code) break;
        // Under the code as it stands, replacing a terminal shown before it.
        if (terminalShown) {
          endLit(start);
          items.push({ id: `wipe-s${i}`, type: 'clear', start, duration: 0 });
          code = { ...code, id: `k${i}`, start, duration: 0, text: lines.join('\n'), highlights: [], errors: [] };delete code.diff;
          items.push(code);
        }
        const gap = GAP + (place.below ? MSG : 0), y = place.y * height + (codeDown(lines.length) + gap) * place.size;
        length = terminalTime(step.text, speed) + 0.5;
        items.push({ id: `s${i}`, type: 'terminal', start: start + 0.5, duration: length - 0.5, text: step.text, x: place.x, y: y / height, width: place.w, size: place.size * TERM, shadow: true });
        terminalShown = true;centre(start, (codeDown(lines.length) + gap + termDown(step.text)) * place.size, true);
        break;
      }
    }
    t = start + length + pause;
    times.push({ start, end: t });
  });
  endLit(t);
  return { board, width, height, length: Math.min(MAX_CLIP_LENGTH, t + 0.6), steps: times, shifts };
}
