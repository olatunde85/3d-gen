/**
 * Clips: code that types itself out, its lines highlighted, its errors marked and fixed, its changes shown and its
 * output printed, as a short video. A clip is a list of steps, laid out full frame and timed here, and drawn with
 * Educate's boards (src/studio/board.ts), so the clips and Educate's lessons draw code the same way.
 */
import { BOARD_FONTS, BOARD_W, type Board, type BoardFont, type BoardItem, type DiagramItem, type Wipe } from '../../studio/board';
import { checkDiagram, diagramValues, diagramWeight, layoutDiagram, DIAGRAM_KINDS, type DiagramKind } from '../../studio/diagrams';
import { layoutWrite, type Measure } from '../../studio/maths';
import { CODE_LANGUAGES, diffLines, diffTime, type CodeError, type CodeHighlight, type CodeItem, type CodeLanguage, type EditorTheme } from '../../studio/code';

export type ClipStep = (
  /** New code, typed out (the first step, or a new snippet in place of the last). */
  | { type: 'code'; text: string; lang?: CodeLanguage; title?: string }
  /** The code changes to this: lines going are marked and fold away, new ones type in. */
  | { type: 'change'; text: string }
  /** Lines lit, counted from 1, `to` included. They stay lit until the next highlight, error or change. */
  | { type: 'highlight'; from: number; to?: number }
  /** A line underlined in red with an optional message; with a fix, the line is retyped as `fix`. */
  | { type: 'error'; line: number; message?: string; fix?: string }
  /** A terminal under the code: "$ " lines are commands, typed out; the lines after a command are its output. */
  | { type: 'terminal'; text: string }
  // ---- On a whiteboard or chalkboard ----
  /** Writing by hand, maths included (3/8, x^2, √x, x_1), a line at a time. */
  | { type: 'write'; text: string; color?: string }
  /** A mark on what was written or drawn last: underlined, boxed, circled, ticked or crossed. */
  | { type: 'mark'; shape: ClipMark; color?: string }
  /** An array, stack, queue, list or tree. Straight after another of its kind, it changes that one into this. */
  | { type: 'diagram'; kind: DiagramKind; text: string; highlight?: string; pointers?: string; color?: string }
  /** The board wiped clean, for a new page. */
  | { type: 'wipe' }
  /** What the voice-over says as the step plays (the step lasts until it's said). */
) & { say?: string };
export const CLIP_MARKS = ['underline', 'box', 'circle', 'tick', 'cross'] as const;
export type ClipMark = typeof CLIP_MARKS[number];
/** Steps that go on code's editor window, and steps that go on a board. */
export const CODE_STEPS = ['code', 'change', 'highlight', 'error', 'terminal'] as const, BOARD_STEPS = ['write', 'mark', 'diagram', 'wipe'] as const;
export type ClipStepType = ClipStep['type'];

export const CLIP_ASPECTS = { '16:9': [16, 9], '9:16': [9, 16], '1:1': [1, 1] } as const;
export type ClipAspect = keyof typeof CLIP_ASPECTS;

export interface Clip {
  /** Code in an editor window over a backdrop, or writing and diagrams on a board. */
  kind?: 'code' | 'board';
  /** For a board clip: the board and its handwriting. */
  board?: 'whiteboard' | 'chalkboard';
  font?: BoardFont;
  /** For a code clip: the editor's theme, dark unless told. */
  theme?: EditorTheme;
  steps: ClipStep[];
  aspect: ClipAspect;
  /** Typing speed: 1 is about 25 characters a second; 0.5 is half that, 2 twice it. */
  speed: number;
  /** Seconds to wait after each step, so it can be read. */
  pause: number;
  /** The voice-over's voice (one of Ara's voices, F1 to F5 or M1 to M5) and language, for the steps' lines. */
  voice?: string;
  lang?: string;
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

export const MAX_CLIP_STEPS = 40, MAX_CLIP_LENGTH = 180, MAX_CODE_LINES = 60, MAX_LINE = 160, MAX_SAY = 300;

/** What's wrong with the steps' voice-over lines (nothing when they're fine). */
function checkSays(clip: Clip): string[] {
  const notes: string[] = [];
  clip.steps.forEach((s, i) => { if (s.say && s.say.length > MAX_SAY) notes.push(`Step ${i + 1}: a voice-over line is up to ${MAX_SAY} characters; split it over the steps.`); });
  if (clip.voice !== undefined && !/^[FM][1-5]$/.test(clip.voice)) notes.push(`The voice is one of F1 to F5 or M1 to M5.`);
  return notes;
}

/** The size a clip is made at, in pixels, for its aspect and its larger side (1080 or 1920 for 1080p). */
export function clipPixels(aspect: ClipAspect, long: 1280 | 1920): [number, number] {
  const [a, b] = CLIP_ASPECTS[aspect], short = long === 1920 ? 1080 : 720;
  return a === b ? [short, short] : a > b ? [long, short] : [short, long];
}

/** What's wrong with a clip's steps, in words for the person making it (nothing when it's fine). */
export function checkClip(clip: Clip): string[] {
  if (clip.kind === 'board') return [...checkBoardClip(clip), ...checkSays(clip)];
  const notes: string[] = checkSays(clip);
  if (!clip.steps.length) return ['Add some code to begin.'];
  if (clip.steps.length > MAX_CLIP_STEPS) notes.push(`A clip has up to ${MAX_CLIP_STEPS} steps.`);
  if (clip.steps[0].type !== 'code') notes.push('A clip starts with code.');
  if (clip.theme && clip.theme !== 'dark' && clip.theme !== 'light') notes.push(`The editor's theme is dark or light.`);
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
export function compileClip(clip: Clip, measure?: Measure, spoken?: (number | undefined)[]): CompiledClip {
  if (clip.kind === 'board') return compileBoardClip(clip, measure, spoken);
  const [a, b] = CLIP_ASPECTS[clip.aspect], width = BOARD_W, height = Math.round((BOARD_W * b) / a);
  const speed = Math.min(3, Math.max(0.25, clip.speed || 1)), pause = Math.min(5, Math.max(0, clip.pause ?? 1));
  const board: Board = { id: 'clip', kind: 'screen', font: 'sans', place: 'frame', items: [] };
  const items = board.items as BoardItem[], times: CompiledClip['steps'] = [], shifts: CompiledClip['shifts'] = [];
  let t = 0.4, code: CodeItem | undefined, lines: string[] = [], lit: CodeHighlight | undefined, scene = 0;
  const theme = clip.theme === 'light' ? { theme: 'light' as const } : {};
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
        code = { id: `s${i}`, type: 'code', start, duration: typing, text: step.text, lang: step.lang ?? 'javascript', x: place.x, y: place.y, width: place.w, size: place.size, lineNumbers: true, highlights: [], errors: [], shadow: true, ...theme, ...(place.below ? { messages: 'below' as const } : {}), ...(step.title ? { title: step.title } : {}) };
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
        items.push({ id: `s${i}`, type: 'terminal', start: start + 0.5, duration: length - 0.5, text: step.text, x: place.x, y: y / height, width: place.w, size: place.size * TERM, shadow: true, ...theme });
        terminalShown = true;centre(start, (codeDown(lines.length) + gap + termDown(step.text)) * place.size, true);
        break;
      }
    }
    // A step lasts until its voice-over line has been said.
    t = start + Math.max(length, spoken?.[i] ?? 0) + pause;
    times.push({ start, end: t });
  });
  endLit(t);
  return { board, width, height, length: Math.min(MAX_CLIP_LENGTH, t + 0.6), steps: times, shifts };
}

// ---- Board clips: writing, maths, marks and diagrams ----

function checkBoardClip(clip: Clip): string[] {
  const notes: string[] = [];
  if (!clip.steps.length) return ['Add some writing or a diagram to begin.'];
  if (clip.steps.length > MAX_CLIP_STEPS) notes.push(`A clip has up to ${MAX_CLIP_STEPS} steps.`);
  if (clip.font && !(clip.font in BOARD_FONTS)) notes.push(`Unknown handwriting "${clip.font}".`);
  let drawn = false;
  clip.steps.forEach((s, i) => {
    const n = `Step ${i + 1}`;
    if (!(BOARD_STEPS as readonly string[]).includes(s.type)) { notes.push(`${n}: a board clip has writing, marks, diagrams and wipes.`);return; }
    if (s.type === 'write') { if (!s.text.trim()) notes.push(`${n}: the writing is empty.`);else if (s.text.split('\n').length > 6) notes.push(`${n}: writing has up to 6 lines; add another writing step.`);drawn = true; }
    else if (s.type === 'diagram') {
      if (!DIAGRAM_KINDS.includes(s.kind)) notes.push(`${n}: a diagram is an ${DIAGRAM_KINDS.join(', ')}.`);
      else if (!s.text.trim()) notes.push(`${n}: the diagram has no values.`);
      else { const problem = checkDiagram({ kind: s.kind, text: s.text, highlight: s.highlight, pointers: s.pointers });if (problem) notes.push(`${n}: ${problem}`); }
      drawn = true;
    } else if (s.type === 'mark') { if (!drawn) notes.push(`${n}: a mark goes on something written or drawn before it.`);else if (!CLIP_MARKS.includes(s.shape)) notes.push(`${n}: a mark is ${CLIP_MARKS.join(', ')}.`); }
    else if (s.type === 'wipe') { if (!drawn) notes.push(`${n}: there's nothing to wipe yet.`);drawn = false; }
  });
  return notes;
}

/** Seconds to write: as Educate writes, letter by letter (about 12 a second at speed 1), and to draw a diagram. */
const writeTime = (text: string, speed: number) => { const l = layoutWrite(text);return Math.min(10, Math.max(0.7, (l.weight + l.lines.length - 1) * 0.085)) / speed; };
const diagramTime = (s: { kind: DiagramKind; text: string; highlight?: string; pointers?: string }, speed: number) => Math.min(7, 0.6 + diagramWeight(s) * 0.3) / speed;

interface Box { x: number; y: number; w: number; h: number }
/**
 * Lays a board clip out and times it. Each page (up to a wipe) is a column of writing and diagrams in the middle of
 * the frame, in the order they come, as large as reads well: the first writing on a page larger, as its heading; a
 * diagram and the changes after it sized for the largest of them. A page that would overflow is drawn smaller.
 * Writing is measured with `measure` (ems of the board's handwriting, from a canvas) where there is one, or estimated.
 */
function compileBoardClip(clip: Clip, measure?: Measure, spoken?: (number | undefined)[]): CompiledClip {
  const [a, b] = CLIP_ASPECTS[clip.aspect], width = BOARD_W, height = Math.round((BOARD_W * b) / a);
  const speed = Math.min(3, Math.max(0.25, clip.speed || 1)), pause = Math.min(5, Math.max(0, clip.pause ?? 1));
  const kind = clip.board ?? 'whiteboard', board: Board = { id: 'clip', kind, font: clip.font ?? 'kalam', place: 'frame', items: [] };
  const items = board.items as BoardItem[], times: CompiledClip['steps'] = [];
  const roomW = width * (a > b ? 0.8 : 0.86), roomH = height * (a > b ? 0.8 : 0.78), GAP = 0.32;
  // The largest a heading, other writing and a diagram are drawn (in board pixels, the board 1600 across): a tall or
  // square frame has room down it for larger writing than a wide one, across the same width.
  const cap = a > b ? { heading: 104, text: 80, diagram: 84 } : a === b ? { heading: 124, text: 96, diagram: 104 } : { heading: 150, text: 120, diagram: 140 };
  const ink = (c?: string) => (c && /^#[0-9a-f]{6}$/i.test(c) ? { color: c } : {});
  // Where each step of a page goes (in board pixels, before centring), found page by page.
  const boxes = new Map<number, Box & { size: number; rows?: number; replaces?: number }>();
  let from = 0;
  while (from < clip.steps.length) {
    let to = from;
    while (to < clip.steps.length && clip.steps[to].type !== 'wipe') to++;
    const page = clip.steps.slice(from, to).map((s, k) => [s, from + k] as const);
    // Room under something underlined or boxed, in its own size, so what comes next is clear of the mark.
    const below = (i: number) => { const next = clip.steps[i + 1];return next?.type === 'mark' && (next.shape === 'underline' || next.shape === 'box') ? 0.35 : 0; };
    // Laid out at a scale; a page too tall for the frame is laid out again smaller.
    const lay = (scale: number) => {
      const out = new Map<number, Box & { size: number; rows?: number; replaces?: number }>();
      let y = 0, heading = true, chain: { kind: DiagramKind; index: number } | undefined;
      for (const [s, i] of page) {
        if (s.type === 'write') {
          const l = layoutWrite(s.text, measure), most = (heading ? cap.heading : cap.text) * scale;
          const size = Math.max(22, Math.min(most, (roomW / Math.max(0.5, l.w)) * Math.min(1, scale * 1.25)));
          if (out.size) y += GAP * size;
          out.set(i, { x: 0, y, w: l.w * size, h: l.h * size, size });y += l.h * size + below(i) * size;heading = false;chain = undefined;
        } else if (s.type === 'diagram') {
          if (chain && chain.kind === s.kind) { const c = out.get(chain.index)!;out.set(i, { ...c, replaces: chain.index });chain = { kind: s.kind, index: i };continue; }
          // A new diagram and the changes after it, laid out together: sized and placed for the largest of them.
          const states = [];
          for (const [t] of page.slice(page.findIndex(([, j]) => j === i))) { if (t.type === 'diagram' && t.kind === s.kind) states.push({ kind: s.kind, text: t.text, highlight: t.highlight, pointers: t.pointers });else if (t.type !== 'mark') break; }
          const rows = s.kind === 'stack' ? Math.max(1, ...states.map((st) => diagramValues(st).length)) : undefined;
          const laid = states.map((st) => layoutDiagram({ ...st, rows }, measure)), w = Math.max(...laid.map((l) => l.w)), h = Math.max(...laid.map((l) => l.h));
          const size = Math.max(20, Math.min(cap.diagram * scale, roomW / Math.max(1, w), (roomH * 0.62) / Math.max(1, h)));
          if (out.size) y += GAP * 60 * scale;
          out.set(i, { x: 0, y, w: w * size, h: h * size, size, ...(rows ? { rows } : {}) });y += h * size + below(i) * 60 * scale;heading = false;chain = { kind: s.kind, index: i };
        }
      }
      return { out, h: y };
    };
    let scale = 1, laid = lay(scale);
    for (let k = 0; k < 8 && laid.h > roomH; k++) { scale = Math.max(0.2, scale * (roomH / laid.h) * 0.97);laid = lay(scale); }
    // The page's column in the middle of the frame: writing to its left edge, diagrams in its middle.
    const colW = Math.max(1, ...[...laid.out.values()].map((v) => v.w)), left = (width - colW) / 2, top = (height - laid.h) / 2;
    for (const [i, v] of laid.out) {
      const diagram = clip.steps[i].type === 'diagram';
      boxes.set(i, { ...v, x: diagram ? (width - v.w) / 2 : left, y: top + v.y });
    }
    from = to + 1;
  }
  let t = 0.4, last: Box | undefined, onPage: Box[] = [];
  const frac = (v: Box): Box => ({ x: v.x / width, y: v.y / height, w: v.w / width, h: v.h / height });
  clip.steps.forEach((step, i) => {
    const start = t;
    let length = 0;
    const at = boxes.get(i);
    if (step.type === 'write' && at) {
      length = writeTime(step.text, speed);const f = frac(at);
      items.push({ id: `s${i}`, type: 'write', start, duration: length, text: step.text, x: f.x, y: f.y, size: at.size, align: 'left', ...ink(step.color) });
      last = f;onPage.push(f);
    } else if (step.type === 'diagram' && at) {
      const f = frac(at), before = at.replaces !== undefined ? items.find((it) => it.id === `s${at.replaces}`) as DiagramItem | undefined : undefined;
      length = before ? 1.4 / Math.sqrt(speed) : diagramTime(step, speed);
      items.push({ id: `s${i}`, type: 'diagram', kind: step.kind, text: step.text, ...(step.highlight ? { highlight: step.highlight } : {}), ...(step.pointers ? { pointers: step.pointers } : {}), x: f.x, y: f.y, size: at.size, start, duration: length, ...(at.rows ? { rows: at.rows } : {}), ...ink(step.color),
        ...(before ? { from: { text: before.text, ...(before.highlight ? { highlight: before.highlight } : {}), ...(before.pointers ? { pointers: before.pointers } : {}) }, replaces: before.id } : {}) } as DiagramItem);
      last = f;onPage.push(f);
    } else if (step.type === 'mark' && last) {
      // As Educate marks: a box stands a little clear of what it goes round; a tick or cross is a line of writing high,
      // beside the middle of what it marks.
      const s = step.shape, b0 = last, th = Math.min(b0.h, 0.1 * (a > b ? 1 : (a / b) * 1.6)), ty = b0.y + (b0.h - th) / 2;
      const p0: [number, number] = s === 'underline' ? [b0.x, b0.y + b0.h + 0.012] : s === 'tick' || s === 'cross' ? [b0.x + b0.w + 0.02, ty] : s === 'box' ? [b0.x - 0.014, b0.y - 0.012] : [b0.x, b0.y];
      const p1: [number, number] = s === 'underline' ? [b0.x + b0.w, b0.y + b0.h + 0.012] : s === 'tick' || s === 'cross' ? [b0.x + b0.w + 0.02 + th * 0.8 * (b / a), ty + th] : s === 'box' ? [b0.x + b0.w + 0.014, b0.y + b0.h + 0.006] : [b0.x + b0.w, b0.y + b0.h];
      const clampP = (p: [number, number]): [number, number] => [Math.min(0.99, Math.max(0.01, p[0])), Math.min(0.99, Math.max(0.01, p[1]))];
      length = 0.8 / speed;
      items.push({ id: `s${i}`, type: 'shape', shape: s, start, duration: length, from: clampP(p0), to: clampP(p1), width: 6, ...ink(step.color) } as BoardItem);
    } else if (step.type === 'wipe') {
      // Wiped as a whiteboard is: an eraser over what's written, row by row.
      const x0 = Math.max(0.01, Math.min(...onPage.map((o) => o.x)) - 0.03), x1 = Math.min(0.99, Math.max(...onPage.map((o) => o.x + o.w)) + 0.05);
      const y0 = Math.max(0.01, Math.min(...onPage.map((o) => o.y)) - 0.03), y1 = Math.min(0.99, Math.max(...onPage.map((o) => o.y + o.h)) + 0.04);
      const band = 0.16 * Math.min(1, a / b + 0.2), strokes = Math.max(1, Math.ceil((y1 - y0 - band) / (0.85 * band)) + 1);
      length = Math.min(4, strokes * (0.18 + 0.5 * (x1 - x0))) / Math.sqrt(speed);
      const wipe: Wipe = { x0: x0 + 0.03, x1: Math.max(x0 + 0.03, x1 - 0.03), y0: y0 + band / 2, y1: Math.max(y0 + band / 2, y1 - band / 2), strokes, band, start, duration: length };
      items.push({ id: `s${i}`, type: 'clear', start, duration: length, wipes: [wipe] });
      onPage = [];last = undefined;
    }
    t = start + Math.max(length, spoken?.[i] ?? 0) + (step.type === 'wipe' ? 0.3 : pause);
    times.push({ start, end: t });
  });
  return { board, width, height, length: Math.min(MAX_CLIP_LENGTH, t + 0.6), steps: times, shifts: [] };
}
