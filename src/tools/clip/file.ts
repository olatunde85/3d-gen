/**
 * Clip files (.ara-clip.json): a code animation's steps and its look, written by hand, by `ara3d clip` or by an AI
 * assistant through the MCP server, and opened in the Code animations page by a link. Checked here strictly, so a
 * mistake is named by its step and field.
 */
import { BOARD_FONTS, type BoardFont } from '../../studio/board';
import { CODE_LANGUAGES, type CodeLanguage, type EditorTheme } from '../../studio/code';
import { DIAGRAM_KINDS } from '../../studio/diagrams';
import { ARA_VOICE_IDS, VOICE_LANGUAGES, isAraVoice, isVoiceLanguage } from '../../studio/audio/voices';
import { CLIP_BACKDROPS, type ClipBackdrop } from './backdrops';
import { BOARD_STEPS, CLIP_ASPECTS, CLIP_MARKS, CODE_STEPS, MAX_CLIP_STEPS, MAX_SAY, checkClip, type Clip, type ClipAspect, type ClipStep } from './compile';

export const CLIP_STYLES = ['code', 'whiteboard', 'chalkboard'] as const;
export type ClipStyle = typeof CLIP_STYLES[number];

export interface ClipFile {
  kind: 'ara-clip'; version: 1;
  /** A name for the clip, for its files. */
  title?: string;
  /** Code in an editor window, or writing and diagrams on a whiteboard or chalkboard. */
  style: ClipStyle;
  /** For code: the editor's theme and the backdrop behind it. */
  theme?: EditorTheme; backdrop?: ClipBackdrop;
  /** For a board: the handwriting. */
  font?: BoardFont;
  aspect: ClipAspect;
  /** Typing and writing speed (1 is normal, 0.25 to 3), and seconds to wait after each step (0 to 5). */
  speed: number; pause: number;
  /** The voice-over's voice and language, for the steps' `say` lines. */
  voice?: string; language?: string;
  steps: ClipStep[];
}

/** The fields each step takes: its own, and `say`, the voice-over's line. */
const STEP_FIELDS: Record<ClipStep['type'], Record<string, 'string' | 'number'>> = {
  code: { text: 'string', lang: 'string', title: 'string' }, change: { text: 'string' }, highlight: { from: 'number', to: 'number' },
  error: { line: 'number', message: 'string', fix: 'string' }, terminal: { text: 'string' },
  write: { text: 'string', color: 'string' }, mark: { shape: 'string', color: 'string' },
  diagram: { kind: 'string', text: 'string', highlight: 'string', pointers: 'string', color: 'string' }, wipe: {},
};
const REQUIRED: Partial<Record<ClipStep['type'], string[]>> = { code: ['text'], change: ['text'], highlight: ['from'], error: ['line'], terminal: ['text'], write: ['text'], mark: ['shape'], diagram: ['kind', 'text'] };
const FILE_FIELDS = ['$schema', 'kind', 'version', 'title', 'style', 'theme', 'backdrop', 'font', 'aspect', 'speed', 'pause', 'voice', 'language', 'steps'];
const list = (values: readonly string[]) => values.map((v) => `"${v}"`).join(', ');

/** A clip file (JSON text) checked and filled in, or an error naming what to fix. */
export function parseClipFile(json: string): ClipFile {
  let v: Record<string, unknown>;
  try { v = JSON.parse(json); } catch (e) { throw Error(`That isn't JSON: ${(e as Error).message}`); }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw Error('A clip file is a JSON object.');
  if (v.kind !== 'ara-clip' || v.version !== 1) throw Error('Choose an Ara clip file (kind "ara-clip", version 1).');
  for (const k of Object.keys(v)) if (!FILE_FIELDS.includes(k)) throw Error(`Unsupported field "${k}". A clip file has ${list(FILE_FIELDS.slice(1))}.`);
  const one = <T extends string>(field: string, values: readonly T[]): T | undefined => {
    if (v[field] === undefined) return undefined;
    if (!values.includes(v[field] as T)) throw Error(`"${field}" is one of ${list(values)}.`);
    return v[field] as T;
  };
  const num = (field: string, low: number, high: number, fallback: number) => {
    if (v[field] === undefined) return fallback;
    if (typeof v[field] !== 'number' || !Number.isFinite(v[field]) || (v[field] as number) < low || (v[field] as number) > high) throw Error(`"${field}" is a number from ${low} to ${high}.`);
    return v[field] as number;
  };
  if (v.title !== undefined && typeof v.title !== 'string') throw Error('"title" is text.');
  if (!Array.isArray(v.steps) || !v.steps.length) throw Error('"steps" is a list of at least one step.');
  if (v.steps.length > MAX_CLIP_STEPS) throw Error(`A clip has up to ${MAX_CLIP_STEPS} steps.`);
  const steps = v.steps.map((s: unknown, i): ClipStep => {
    const n = `Step ${i + 1}`;
    if (!s || typeof s !== 'object' || Array.isArray(s)) throw Error(`${n} is an object with a "type".`);
    const step = s as Record<string, unknown>, type = step.type as ClipStep['type'];
    if (!(type in STEP_FIELDS)) throw Error(`${n}: "type" is one of ${list(Object.keys(STEP_FIELDS))}.`);
    const fields = STEP_FIELDS[type];
    for (const [k, value] of Object.entries(step)) {
      if (k === 'type') continue;
      if (k === 'say') { if (typeof value !== 'string') throw Error(`${n}: "say" is text.`);if (value.length > MAX_SAY) throw Error(`${n}: "say" is up to ${MAX_SAY} characters.`);continue; }
      if (!(k in fields)) throw Error(`${n}: a ${type} step has ${list(['type', ...Object.keys(fields), 'say'])}, not "${k}".`);
      if (typeof value !== fields[k]) throw Error(`${n}: "${k}" is ${fields[k] === 'number' ? 'a number' : 'text'}.`);
      if (fields[k] === 'number' && !Number.isInteger(value)) throw Error(`${n}: "${k}" is a whole number (a line, counted from 1).`);
    }
    for (const k of REQUIRED[type] ?? []) if (step[k] === undefined) throw Error(`${n}: a ${type} step needs "${k}".`);
    if (type === 'code' && step.lang !== undefined && !CODE_LANGUAGES.includes(step.lang as CodeLanguage)) throw Error(`${n}: "lang" is one of ${list(CODE_LANGUAGES)}.`);
    if (type === 'mark' && !CLIP_MARKS.includes(step.shape as never)) throw Error(`${n}: "shape" is one of ${list(CLIP_MARKS)}.`);
    if (type === 'diagram' && !DIAGRAM_KINDS.includes(step.kind as never)) throw Error(`${n}: "kind" is one of ${list(DIAGRAM_KINDS)}.`);
    if (typeof step.color === 'string' && !/^#[0-9a-f]{6}$/i.test(step.color)) throw Error(`${n}: "color" is a colour such as "#c92a2a".`);
    return { ...step } as ClipStep;
  });
  // Unless it's said, a clip whose first step is writing or a diagram is on a whiteboard.
  const style = one('style', CLIP_STYLES) ?? (['write', 'diagram'].includes(steps[0].type) ? 'whiteboard' : 'code');
  const voice = v.voice === undefined ? undefined : isAraVoice(String(v.voice)) ? String(v.voice) : (() => { throw Error(`"voice" is one of ${list(ARA_VOICE_IDS)}.`); })();
  const language = v.language === undefined ? undefined : isVoiceLanguage(v.language) ? v.language : (() => { throw Error(`"language" is one of ${list(VOICE_LANGUAGES.map(([c]) => c))}.`); })();
  const file: ClipFile = {
    kind: 'ara-clip', version: 1, ...(typeof v.title === 'string' && v.title.trim() ? { title: v.title.trim().slice(0, 80) } : {}), style,
    ...(one('theme', ['dark', 'light'] as const) ? { theme: v.theme as EditorTheme } : {}),
    ...(one('backdrop', Object.keys(CLIP_BACKDROPS) as ClipBackdrop[]) ? { backdrop: v.backdrop as ClipBackdrop } : {}),
    ...(one('font', Object.keys(BOARD_FONTS) as BoardFont[]) ? { font: v.font as BoardFont } : {}),
    aspect: one('aspect', Object.keys(CLIP_ASPECTS) as ClipAspect[]) ?? '16:9',
    speed: num('speed', 0.25, 3, 1), pause: num('pause', 0, 5, 1),
    ...(voice ? { voice } : {}), ...(language ? { language } : {}), steps,
  };
  const allowed: readonly string[] = style === 'code' ? CODE_STEPS : BOARD_STEPS;
  steps.forEach((s, i) => { if (!allowed.includes(s.type)) throw Error(`Step ${i + 1}: ${style === 'code' ? `a code clip has ${list(CODE_STEPS)} steps` : `a ${style} clip has ${list(BOARD_STEPS)} steps`}, not "${s.type}".`); });
  if (!voice && steps.some((s) => s.say)) throw Error('Steps have voice-over lines ("say"): choose a "voice" for them, one of ' + `${list(ARA_VOICE_IDS)}.`);
  const problems = checkClip(clipOf(file));
  if (problems.length) throw Error(problems.join(' '));
  return file;
}

/** The clip a file describes, as the page lays it out. */
export function clipOf(file: ClipFile): Clip {
  const board = file.style !== 'code';
  return {
    kind: board ? 'board' : 'code', ...(board ? { board: file.style as 'whiteboard' | 'chalkboard', font: file.font ?? 'kalam' } : {}),
    ...(!board && file.theme === 'light' ? { theme: 'light' as const } : {}),
    steps: file.steps, aspect: file.aspect, speed: file.speed, pause: file.pause,
    ...(file.voice ? { voice: file.voice, lang: file.language ?? 'en' } : {}),
  };
}

/** A clip that types out a code file, named for it: its language from its extension. */
export function clipOfCode(text: string, name: string): ClipFile {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? '';
  const lang: CodeLanguage = ({ js: 'javascript', mjs: 'javascript', cjs: 'javascript', jsx: 'javascript', ts: 'javascript', tsx: 'javascript', py: 'python', html: 'html', htm: 'html', css: 'css', sql: 'sql' } as Record<string, CodeLanguage>)[ext] ?? 'text';
  const code = text.replace(/\r\n?/g, '\n').replace(/\t/g, '  ').replace(/\s+$/, '');
  return parseClipFile(JSON.stringify({ kind: 'ara-clip', version: 1, title: name.replace(/\.[^.]+$/, ''), steps: [{ type: 'code', text: code, lang, title: name }] }));
}

/** What a clip holds, in a line: its style, steps and length. */
export function describeClipFile(file: ClipFile, seconds: number): string {
  const counts = new Map<string, number>();
  for (const s of file.steps) counts.set(s.type, (counts.get(s.type) ?? 0) + 1);
  const said = file.steps.filter((s) => s.say).length;
  const NAMES: Record<string, [string, string]> = { code: ['snippet', 'snippets'], change: ['change', 'changes'], highlight: ['highlight', 'highlights'], error: ['error', 'errors'], terminal: ['terminal', 'terminals'], write: ['writing', 'writings'], mark: ['mark', 'marks'], diagram: ['diagram', 'diagrams'], wipe: ['wipe', 'wipes'] };
  return `${file.style === 'code' ? 'Code' : file.style === 'whiteboard' ? 'A whiteboard' : 'A chalkboard'}, ${file.aspect}: ${[...counts].map(([t, n]) => `${n} ${NAMES[t][n === 1 ? 0 : 1]}`).join(', ')}; about ${Math.round(seconds)} s${said ? ` before the voice-over (${said} line${said > 1 ? 's' : ''} in voice ${file.voice}, which can lengthen it)` : ''}.`;
}

/** The JSON schema of a clip file, for editors and AI assistants. */
export function clipSchema() {
  const say = { type: 'string', maxLength: MAX_SAY, description: 'What the voice-over says as the step plays; the step lasts until it\'s said. Needs "voice".' };
  const step = (type: string, description: string, props: Record<string, object>, required: string[] = []) => ({
    type: 'object', description, required: ['type', ...required], additionalProperties: false, properties: { type: { const: type }, ...props, say },
  });
  const color = { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'Ink, as "#c92a2a"; the board\'s own ink if left out.' };
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'https://ara3dgen.com/schemas/clip.v1.json', title: 'Ara clip (.ara-clip.json)',
    description: 'A short animation of code typing itself out (then highlighted, fixed, changed and run), or of writing, maths and diagrams on a whiteboard, made as an MP4, GIF or transparent video in the Code animations page (https://ara3dgen.com/tools/code-animations/).',
    type: 'object', required: ['kind', 'version', 'steps'], additionalProperties: false,
    properties: {
      $schema: { type: 'string' }, kind: { const: 'ara-clip' }, version: { const: 1 }, title: { type: 'string', maxLength: 80 },
      style: { enum: CLIP_STYLES, description: 'Code in an editor window (code steps), or a whiteboard or chalkboard (write, mark, diagram and wipe steps). Taken from the first step if left out.' },
      theme: { enum: ['dark', 'light'], description: 'The code editor\'s theme (default dark).' },
      backdrop: { enum: Object.keys(CLIP_BACKDROPS), description: 'Behind the code editor (default night).' },
      font: { enum: Object.keys(BOARD_FONTS), description: 'A board\'s handwriting (default kalam).' },
      aspect: { enum: Object.keys(CLIP_ASPECTS), description: '16:9 for YouTube, 9:16 for Shorts and Reels, 1:1 for posts (default 16:9).' },
      speed: { type: 'number', minimum: 0.25, maximum: 3, description: 'Typing and writing speed; 1 is about 25 characters a second (default 1).' },
      pause: { type: 'number', minimum: 0, maximum: 5, description: 'Seconds to wait after each step (default 1).' },
      voice: { enum: ARA_VOICE_IDS, description: 'The voice-over\'s voice, for the steps\' "say" lines: F1 to F5 (women), M1 to M5 (men).' },
      language: { enum: VOICE_LANGUAGES.map(([c]) => c), description: 'The voice-over\'s language (default en).' },
      steps: { type: 'array', minItems: 1, maxItems: MAX_CLIP_STEPS, items: { oneOf: [
        step('code', 'Code typed out: the first step of a code clip, or a new snippet in place of the last.', { text: { type: 'string' }, lang: { enum: CODE_LANGUAGES }, title: { type: 'string', description: 'The window\'s file name, as "app.js".' } }, ['text']),
        step('change', 'The code changes to this: lines going are marked and fold away, new ones type in.', { text: { type: 'string' } }, ['text']),
        step('highlight', 'Lines lit, counted from 1, "to" included, until the next highlight, error or change.', { from: { type: 'integer', minimum: 1 }, to: { type: 'integer', minimum: 1 } }, ['from']),
        step('error', 'A line underlined in red with an optional message; with "fix", the line is retyped as it.', { line: { type: 'integer', minimum: 1 }, message: { type: 'string' }, fix: { type: 'string' } }, ['line']),
        step('terminal', 'A terminal under the code: lines starting "$ " are commands, typed out; the lines after one are its output.', { text: { type: 'string' } }, ['text']),
        step('write', 'Handwriting, a line at a time, maths included: 3/8 a fraction, x^2 a power, x_1 a subscript, √x or sqrt(x+1) a root. Up to 6 lines.', { text: { type: 'string' }, color }, ['text']),
        step('mark', 'A mark on what was written or drawn last.', { shape: { enum: CLIP_MARKS }, color }, ['shape']),
        step('diagram', 'An array, stack, queue, list or tree; straight after one of its kind, it changes that one into this.', { kind: { enum: DIAGRAM_KINDS }, text: { type: 'string', description: 'Values: "3, 8, 1" (a list "3 -> 8 -> 1", a tree "8(3(1, 6), 10(, 14))").' }, highlight: { type: 'string', description: 'Values to light, as "7, 9", or positions in an array, as "[3]".' }, pointers: { type: 'string', description: 'Named pointers, as "lo=0, hi=6".' }, color }, ['kind', 'text']),
        step('wipe', 'The board wiped clean, for a new page.', {}),
      ] } },
    },
  };
}
