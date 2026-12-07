/**
 * Ara Educate's lesson: a list of steps (write this, underline it, show this code, say this), with a set, a board and
 * a teacher. Ara works out the rest: when each step happens, where it goes on the board, where the teacher stands and
 * what they do, and what the camera shows. A lesson becomes an ordinary Studio scene (`lesson: true`, with a board),
 * so the preview, Studio and the video all play it the same way.
 */
import { parseDecor, type Decor } from '../studio/set-decor';
import { parseSceneProps, type SceneProp } from '../studio/scene-props';
import { STAGE_LIMIT } from '../studio/motion';
import { BOARD_FONTS, BOARD_H, BOARD_W, DEFAULT_INK, ERASER, ROLL_TIME, SHAPES, boardSurface, type Board, type BoardFont, type BoardItem, type Region, type Shape, type Wipe } from '../studio/board';
import { CODE_LANGUAGES, diffTime, type CodeLanguage } from '../studio/code';
import { layoutWrite } from '../studio/maths';
import { checkDiagram, diagramValues, diagramWeight, layoutDiagram, DIAGRAM_KINDS, type DiagramKind } from '../studio/diagrams';
import type { DiagramItem } from '../studio/board';
import { LESSON_LIMITS } from '../studio/limits';
import { offsetAt, parseProject, presetCode, timelineAt, type Beat, type CameraShot, type StudioProject } from '../studio/project';
import { decodeCharacter, encodeCharacter } from '../app/share';
import type { TextCue } from '../studio/text';
import type { SetId } from '../studio/catalog';
import { shownText } from '../studio/audio/expressions';
import { MUSIC_TRACKS, type MusicId } from '../studio/audio/tracks';
import { VOICE_LANGUAGES, isVoiceLanguage, type VoiceLanguage } from '../studio/audio/voices';

// ---- The lesson file ----

export type StepType = 'write' | 'quiz' | 'diagram' | 'shape' | 'slide' | 'code' | 'terminal' | 'image' | 'clear' | 'point' | 'talk';
/** One thing done to a step's image, in order: zoom into a region, highlight one, or zoom back out to all of it. */
export interface ImageAction { kind: 'zoom' | 'highlight' | 'all'; region?: Region }
export interface Step {
  id: string; type: StepType;
  /** What the teacher says during the step (or, on a talk step, the student when `by` is 'student'). */
  say?: string;
  /** Who says a talk step's line: the student, when the lesson has one (the teacher otherwise). */
  by?: 'student';
  /** Starts a chapter of the video with this title (for YouTube's chapters). */
  chapter?: string;
  /** Seconds to wait after it (default 0.4). */
  pause?: number;
  // write (and a quiz's question)
  text?: string; size?: number; color?: string;
  // quiz: the answer, written after the class has had `wait` seconds (2 to 30, default 5) to think
  answer?: string; wait?: number;
  // diagram: which kind, its values in `text` (see diagrams.ts), values to highlight, and pointers such as i=2
  diagram?: DiagramKind; highlight?: string; pointers?: string;
  // shape: round or under the step before it ('underline', 'circle', 'box', 'tick', 'cross'), or placed by from/to
  shape?: Shape; from?: [number, number]; to?: [number, number]; fn?: string; range?: [number, number, number, number];
  // slide
  title?: string; bullets?: string[];
  // code and terminal
  lang?: CodeLanguage; fileName?: string; highlights?: { from: number; to?: number; at?: number }[]; errors?: { line: number; message?: string; fix?: string }[];
  /** A code step shown as a change: the code before it, which then changes to the step's text. */
  before?: string;
  // image: its ID (see images.ts), where it shows (the projector screen unless 'board') and what's done to it
  image?: string; on?: 'board' | 'projector'; focus?: ImageAction[];
  /** Where a write, code or terminal step goes (0 to 1 across and down); laid out down the board when left out. */
  x?: number; y?: number;
}
export interface Lesson {
  kind: 'ara-lesson'; version: 1; title: string; set: SetId;
  /** The board the teacher writes on; slides, code and terminals go on a projector screen that comes down for them. */
  board: { kind: WritingBoard; font: BoardFont };
  teacher: { preset?: string; character?: string };
  /** A student who asks and answers (talk steps with `by: 'student'`), standing at the front beside the board. */
  student?: { preset?: string; character?: string; voice: string };
  /** The teacher's voice: F1 to F5 or M1 to M5 (free voices in the browser) or a provider voice such as gemini/Kore. */
  voice: string;
  /** Show what the teacher says as captions. */
  captions: boolean;
  aspect: 'landscape' | 'portrait';
  /** Your turn of the camera, added to every shot's own angle: degrees round and up, and how far (1 = as chosen). */
  view?: { azimuth: number; elevation: number; zoom: number };
  /** The room's wall colours and posters, in a set that offers them (see set-decor.ts). */
  room?: Decor;
  /** Props standing in the room for the whole lesson, such as a Christmas tree (see scene-props.ts). */
  props?: SceneProp[];
  /** Music from Ara's library under the whole lesson, quiet, and quieter still while anyone speaks (volume 0 to 1). */
  music?: { track: LessonMusic; volume: number };
  /** The language the lesson is in, which Ara's free voices speak (English when absent). */
  language?: VoiceLanguage;
  steps: Step[];
}
export type LessonMusic = Exclude<MusicId, 'none'>;
/** How loud a lesson's music is unless it says: well under the voices. */
export const LESSON_MUSIC_VOLUME = 0.2;
/** When each step of the last lesson made into a scene starts and ends (seconds), for the editor's list and timeline. */
export const stepTimes = new Map<string, { start: number; end: number; type: StepType }>();
/** A line already voiced: its audio and length, for the words and voice it was made with. */
export interface Voiced { asset: string; duration: number; text: string; voice: string; lang?: string }

/** Sets that suit a lesson, each with where its board stands (x, z metres; facing yaw degrees). */
/**
 * The sets lessons are given in, each with where its board goes (`wall`: hung on the wall, no legs) and whether its
 * walls and posters can be chosen (`decor`).
 */
export const LESSON_SETS: Partial<Record<SetId, { label: string; board: { x: number; z: number; yaw: number; wall?: true }; decor?: true }>> = {
  classroom: { label: 'Classroom', board: { x: 0, z: -5.47, yaw: 0, wall: true }, decor: true },
  laboratory: { label: 'Laboratory', board: { x: 0, z: -5.47, yaw: 0, wall: true }, decor: true },
  'black-box': { label: 'Studio (plain)', board: { x: 0, z: -5.97, yaw: 0, wall: true } },
  office: { label: 'Office', board: { x: 0, z: -5.47, yaw: 0, wall: true }, decor: true },
  'home-library': { label: 'Home library', board: { x: 0, z: -5.47, yaw: 0, wall: true }, decor: true },
};
export const WRITING_BOARDS = ['whiteboard', 'chalkboard'] as const;
export type WritingBoard = typeof WRITING_BOARDS[number];
const BOARD_WIDTH: Record<WritingBoard, number> = { whiteboard: 1.9, chalkboard: 2.2 };

/**
 * Where a prop shows in the lesson's shots: against the wall just beside the board, clear of where the teacher walks
 * (and, on the left, of the student). Each side lists a few places, nearest the board first, for rooms with furniture
 * there; the first clear one is used. A prop's radius sets how far out from the wall it stands.
 */
export function boardSideSpots(lesson: Lesson, radius: number): { id: string; label: string; x: number; z: number }[] {
  const spot = LESSON_SETS[lesson.set]?.board;
  if (!spot) return [];
  const yaw = (spot.yaw * Math.PI) / 180, base = BOARD_WIDTH[lesson.board.kind] / 2 + 0.45 + radius;
  const at = (a: number, out: number) => ({ x: spot.x + a * Math.cos(yaw) + out * Math.sin(yaw), z: spot.z - a * Math.sin(yaw) + out * Math.cos(yaw) });
  const tries: [number, number][] = [];
  for (let da = 0; da <= 1.51; da += 0.3) for (let out = radius + 0.25; out <= radius + 1.31; out += 0.15) tries.push([da, out]);
  tries.sort((p, q) => p[0] + p[1] - (q[0] + q[1]));
  return (['left', 'right'] as const).flatMap((side) => tries.map(([da, out]) => ({ id: `board-${side}`, label: `Beside the board, ${side}`, ...at((side === 'right' ? 1 : -1) * (base + da), out) })));
}

export function newLesson(kind: WritingBoard = 'whiteboard'): Lesson {
  return {
    kind: 'ara-lesson', version: 1, title: 'A new lesson', set: 'classroom', board: { kind, font: 'kalam' },
    teacher: { preset: 'The Doctor' }, voice: 'M1', captions: true, aspect: 'landscape',
    steps: [
      { id: 's1', type: 'talk', say: 'Today we look at one simple idea.' },
      { id: 's2', type: 'write', text: 'A new lesson', size: 80, say: 'Here it is.' },
      { id: 's3', type: 'shape', shape: 'underline' },
    ],
  };
}

/** How long a lesson runs, in seconds, before its voices are made (the editor's own step times are kept). */
export function lessonLength(lesson: Lesson): number {
  const kept = new Map(stepTimes);
  try { compileLesson(lesson);return Math.max(0, ...[...stepTimes.values()].map((s) => s.end)); }
  finally { stepTimes.clear();kept.forEach((v, k) => stepTimes.set(k, v)); }
}

// ---- Reading a lesson ----

const record = (v: unknown, label: string) => { if (!v || typeof v !== 'object' || Array.isArray(v)) throw Error(`${label} must be an object.`);return v as Record<string, unknown>; };
export const STEP_FIELDS = ['id', 'type', 'by', 'say', 'chapter', 'pause', 'text', 'answer', 'wait', 'diagram', 'highlight', 'pointers', 'size', 'color', 'shape', 'from', 'to', 'fn', 'range', 'title', 'bullets', 'lang', 'fileName', 'highlights', 'errors', 'before', 'image', 'on', 'focus', 'x', 'y'];
export const MAX_STEPS = 200;

/** Checks a lesson file and fills in defaults. The board's details are checked again when it becomes a scene. */
export function parseLesson(text: string): Lesson {
  if (text.length > 1_000_000) throw Error('Choose a lesson smaller than 1 MB.');
  const v = record(JSON.parse(text), 'A lesson');
  if (v.kind !== 'ara-lesson' || v.version !== 1) throw Error('Choose an Ara Educate lesson (kind "ara-lesson", version 1).');
  for (const k of Object.keys(v)) if (!['$schema', 'kind', 'version', 'title', 'set', 'board', 'teacher', 'student', 'voice', 'captions', 'aspect', 'view', 'room', 'props', 'music', 'language', 'steps', 'images'].includes(k)) throw Error(`Unsupported field ${k}.`);
  // Lessons made before the projector screen could choose a screen as their board: they write on a whiteboard now.
  const board = record(v.board ?? {}, 'board'), kind = (board.kind === 'screen' ? 'whiteboard' : board.kind ?? 'whiteboard') as WritingBoard;
  if (!WRITING_BOARDS.includes(kind)) throw Error(`board.kind is ${WRITING_BOARDS.join(' or ')}.`);
  const font = (board.font === undefined || board.font === 'sans' && board.kind === 'screen' ? 'kalam' : board.font) as BoardFont;
  if (!(font in BOARD_FONTS)) throw Error(`board.font is ${Object.keys(BOARD_FONTS).join(', ')}.`);
  const set = (v.set ?? 'classroom') as SetId;
  if (!LESSON_SETS[set]) throw Error(`set is one of ${Object.keys(LESSON_SETS).join(', ')}.`);
  const teacher = record(v.teacher ?? { preset: 'The Doctor' }, 'teacher');
  const student = v.student === undefined || v.student === null ? undefined : record(v.student, 'student');
  if (student && (typeof student.voice !== 'string' || !student.voice)) throw Error('student needs a voice: F1 to F5, M1 to M5 or a provider voice.');
  if (!Array.isArray(v.steps) || !v.steps.length || v.steps.length > MAX_STEPS) throw Error(`A lesson has 1 to ${MAX_STEPS} steps.`);
  const ids = new Set<string>();
  const steps = v.steps.map((raw, i): Step => {
    const s = record(raw, `Step ${i + 1}`);
    for (const k of Object.keys(s)) if (!STEP_FIELDS.includes(k)) throw Error(`Step ${i + 1}: unsupported field ${k}.`);
    const type = s.type as StepType;
    if (!['write', 'quiz', 'diagram', 'shape', 'slide', 'code', 'terminal', 'image', 'clear', 'point', 'talk'].includes(type)) throw Error(`Step ${i + 1}: type is write, quiz, diagram, shape, slide, code, terminal, image, clear, point or talk.`);
    if (type === 'quiz' && (typeof s.text !== 'string' || !s.text.trim() || typeof s.answer !== 'string' || !s.answer.trim())) throw Error(`Step ${i + 1}: a quiz needs its question (text) and its answer.`);
    if (type === 'diagram') {
      const kind = (s.diagram ?? 'array') as DiagramKind;
      if (!DIAGRAM_KINDS.includes(kind)) throw Error(`Step ${i + 1}: diagram is ${DIAGRAM_KINDS.join(', ')}.`);
      for (const k of ['text', 'highlight', 'pointers']) if (s[k] !== undefined && (typeof s[k] !== 'string' || (s[k] as string).length > (k === 'text' ? 600 : 200))) throw Error(`Step ${i + 1}: ${k} is text.`);
      if (typeof s.text !== 'string' || !s.text.trim()) throw Error(`Step ${i + 1}: a diagram needs its values (text).`);
      const problem = checkDiagram({ kind, text: s.text });if (problem) throw Error(`Step ${i + 1}: ${problem}`);
    }
    if (s.answer !== undefined && (typeof s.answer !== 'string' || s.answer.length > 200)) throw Error(`Step ${i + 1}: answer is up to 200 characters.`);
    if (s.wait !== undefined && (typeof s.wait !== 'number' || !(s.wait >= 2 && s.wait <= 30))) throw Error(`Step ${i + 1}: wait is 2 to 30 seconds.`);
    if (type === 'image' && (typeof s.image !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(s.image))) throw Error(`Step ${i + 1}: an image step needs its image.`);
    const id = typeof s.id === 'string' && /^[a-zA-Z0-9_-]{1,40}$/.test(s.id) && !ids.has(s.id) ? s.id : `step-${i + 1}`;
    ids.add(id);
    if (s.by !== undefined && (s.by !== 'student' || type !== 'talk')) throw Error(`Step ${i + 1}: by is "student", on a talk step (the student's line).`);
    if (s.by === 'student' && !student) throw Error(`Step ${i + 1}: the student says this, but the lesson has no student. Add one (student) or leave out by.`);
    if (s.say !== undefined && (typeof s.say !== 'string' || s.say.length > 600)) throw Error(`Step ${i + 1}: say is up to 600 characters.`);
    if (s.chapter !== undefined && (typeof s.chapter !== 'string' || s.chapter.length > 100)) throw Error(`Step ${i + 1}: chapter is a title of up to 100 characters.`);
    if (type === 'shape' && !SHAPES.includes(s.shape as Shape)) throw Error(`Step ${i + 1}: shape is ${SHAPES.join(', ')}.`);
    if (s.before !== undefined && (typeof s.before !== 'string' || s.before.length > 6000)) throw Error(`Step ${i + 1}: before is code of up to 6000 characters.`);
    if (type === 'code' && s.lang !== undefined && !CODE_LANGUAGES.includes(s.lang as CodeLanguage)) throw Error(`Step ${i + 1}: lang is ${CODE_LANGUAGES.join(', ')}.`);
    return { ...(s as unknown as Step), id, type };
  });
  return {
    kind: 'ara-lesson', version: 1, title: typeof v.title === 'string' ? v.title.slice(0, 80) : 'A lesson', set,
    board: { kind, font }, teacher: { ...(typeof teacher.preset === 'string' ? { preset: teacher.preset } : {}), ...(typeof teacher.character === 'string' ? { character: teacher.character } : {}) },
    ...(student ? { student: { ...(typeof student.preset === 'string' ? { preset: student.preset } : {}), ...(typeof student.character === 'string' ? { character: student.character } : {}), voice: student.voice as string } } : {}),
    voice: typeof v.voice === 'string' ? v.voice : 'F2', captions: v.captions !== false, aspect: v.aspect === 'portrait' ? 'portrait' : 'landscape', steps,
    ...(viewOf(v.view) ? { view: viewOf(v.view) } : {}),
    ...(roomOf(v.room, set) ? { room: roomOf(v.room, set) } : {}),
    ...(v.props !== undefined && parseSceneProps(v.props, STAGE_LIMIT).length ? { props: parseSceneProps(v.props, STAGE_LIMIT) } : {}),
    ...(musicOf(v.music) ? { music: musicOf(v.music) } : {}),
    ...(v.language === undefined || v.language === 'en' ? {} : isVoiceLanguage(v.language) ? { language: v.language } : (() => { throw Error(`language is one of ${VOICE_LANGUAGES.map(([c]) => c).join(', ')}.`); })()),
  };
}
/** A lesson's music: a track from Ara's library and how loud, or none. */
function musicOf(raw: unknown): Lesson['music'] {
  if (raw === undefined || raw === null) return undefined;
  const m = record(raw, 'music');
  for (const k of Object.keys(m)) if (k !== 'track' && k !== 'volume') throw Error(`music: unsupported field ${k}.`);
  if (m.track === 'none') return undefined;
  if (typeof m.track !== 'string' || !MUSIC_TRACKS.some((t) => t.id === m.track)) throw Error(`music.track is one of ${MUSIC_TRACKS.filter((t) => t.id !== 'none').map((t) => t.id).join(', ')}.`);
  if (m.volume !== undefined && (typeof m.volume !== 'number' || !(m.volume >= 0 && m.volume <= 1))) throw Error('music.volume is from 0 to 1.');
  return { track: m.track as LessonMusic, volume: m.volume ?? LESSON_MUSIC_VOLUME };
}
/** A lesson's room choices, for a set that has them (another set's choices are dropped). */
function roomOf(raw: unknown, set: SetId): Decor | undefined {
  if (raw === undefined || raw === null) return undefined;
  const decor = parseDecor(raw);
  return LESSON_SETS[set]?.decor ? decor : undefined;
}
function viewOf(raw: unknown): Lesson['view'] {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>, n = (x: unknown, a: number, b: number, d: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d);
  return { azimuth: n(r.azimuth, -180, 180, 0), elevation: n(r.elevation, -30, 50, 0), zoom: n(r.zoom, 0.5, 2.5, 1) };
}

// ---- From steps to a scene ----

/** The teacher's character, with nothing in their hands (the marker or chalk goes there) and no sunglasses. */
export function teacherFor(teacher: Lesson['teacher']): string {
  const code = teacher.character ?? presetCode(teacher.preset ?? 'The Doctor'), params = decodeCharacter(code, 'medium');
  if (!params) return code;
  return encodeCharacter({ ...params, carry: 'none', weapon: 'none', accessories: params.accessories.filter((a) => !/sunglass|aviator/.test(a)) });
}

const words = (s?: string) => (s ? s.trim().split(/\s+/).filter(Boolean).length : 0);
/** Seconds to say a line, before its voice is made (the voice's own length replaces it). */
export const speechTime = (say?: string) => (say?.trim() ? 0.6 + words(say) * 0.36 : 0);
/** Seconds a step takes to appear on the board. */
function drawTime(step: Step): number {
  switch (step.type) {
    // Letters and strokes (a fraction's bar, a root sign) as written; a new line as a letter.
    case 'write': case 'quiz': { const laid = layoutWrite(step.text ?? '');return Math.min(8, Math.max(0.7, (laid.weight + laid.lines.length - 1) * 0.085)); }
    case 'shape': return step.shape === 'graph' ? 2.6 : step.shape === 'axes' ? 1.2 : 0.8;
    case 'slide': return 1 + 0.9 * (step.bullets?.length ?? 0);
    case 'code': return Math.min(18, Math.max(1.5, (step.text ?? '').replace(/\s+/g, ' ').length * 0.04));
    case 'terminal': return 1.6;
    case 'diagram': return Math.min(7, 0.6 + diagramWeight({ kind: step.diagram ?? 'array', text: step.text ?? '', highlight: step.highlight, pointers: step.pointers }) * 0.3);
    case 'clear': return 1.1;
    case 'image': return 0.8;
    default: return 0;
  }
}

interface Box { x: number; y: number; w: number; h: number }
/** Where an item sits on the board (0 to 1 across and down), with room round it, for wiping it off. */
function boundsOf(item: BoardItem): Box | undefined {
  switch (item.type) {
    case 'write': { const l = layoutWrite(item.text), w = (l.w * item.size) / BOARD_W;return { x: item.align === 'right' ? item.x - w : item.align === 'center' ? item.x - w / 2 : item.x, y: item.y, w, h: (l.h * item.size) / BOARD_H }; }
    case 'diagram': { const l = layoutDiagram(item);return { x: item.x, y: item.y, w: (l.w * item.size) / BOARD_W, h: (l.h * item.size) / BOARD_H }; }
    case 'image': return { x: item.x, y: item.y, w: item.w, h: item.h };
    case 'timer': { const rx = (item.size * 0.6) / BOARD_W, ry = (item.size * 0.6) / BOARD_H;return { x: item.x - rx, y: item.y - ry, w: 2 * rx, h: 2 * ry }; }
    case 'shape': {
      // A circle is drawn a little outside the box it's given.
      const w = Math.abs(item.to[0] - item.from[0]), h = Math.abs(item.to[1] - item.from[1]), px = (item.shape === 'circle' ? w * 0.1 : 0) + 0.015, py = (item.shape === 'circle' ? h * 0.18 : 0) + 0.02;
      return { x: Math.min(item.from[0], item.to[0]) - px, y: Math.min(item.from[1], item.to[1]) - py, w: w + 2 * px, h: h + 2 * py };
    }
    default: return undefined;
  }
}
/**
 * Where things go: down the board's left column, then its right one; a clear starts again at the top. Right to left
 * (Arabic), the right column first, each thing against its column's right edge.
 */
class Layout {
  private y = 0.09;
  private column = 0;
  last?: Box;
  /** Set when something didn't fit below what's there, and was put over it. */
  full = false;
  constructor(private screen: boolean, private rtl = false) {}
  reset() { this.y = 0.09;this.column = 0;this.last = undefined; }
  place(w: number, h: number, x?: number, y?: number): Box {
    if (x !== undefined && y !== undefined) return (this.last = { x, y, w, h });
    const width = this.screen ? 0.9 : 0.42;
    if (this.y + h > 0.94 && (this.column === 0 && !this.screen)) { this.column = 1;this.y = 0.09; }
    if (this.y + h > 0.94 + 1e-6) this.full = true;
    const left = this.screen ? 0.05 : 0.05 + (this.rtl ? 1 - this.column : this.column) * 0.5, bw = Math.min(w, width);
    const box = { x: this.rtl ? left + width - bw : left, y: Math.min(this.y, 0.94 - h), w: bw, h };
    this.y = box.y + h + 0.045;
    return (this.last = box);
  }
}

/** Turns a lesson into a Studio scene: board items in time, the teacher's actions, the camera and the narration. */
/** Where a step happens: slides, code and terminals on the projector screen; writing, marks and wipes on the board. */
export const surfaceOf = (step: Pick<Step, 'type' | 'on'>): 'board' | 'projector' | undefined =>
  step.type === 'image' ? (step.on === 'board' ? 'board' : 'projector')
    : step.type === 'slide' || step.type === 'code' || step.type === 'terminal' ? 'projector' : step.type === 'write' || step.type === 'quiz' || step.type === 'diagram' || step.type === 'shape' || step.type === 'clear' ? 'board' : undefined;

/**
 * The size code or a terminal is shown at on the projector screen: 36 (32 for a terminal), smaller for long code so
 * all of it fits, across and down.
 */
function screenSize(step: Step): number {
  const texts = [step.text ?? '', ...(step.before !== undefined ? [step.before] : [])].map((t) => t.split('\n'));
  const lines = Math.max(...texts.map((t) => t.length)), longest = Math.max(1, ...texts.flat().map((l) => [...l].length));
  const code = step.type === 'code';
  const down = (0.86 * BOARD_H) / (code ? lines * 1.55 + 3.7 : lines * 1.5 + 3.2), across = (0.9 * BOARD_W) / (longest * 0.6 + (code ? 4 : 3));
  return Math.max(16, Math.floor(Math.min(code ? 36 : 32, down, across)));
}

/** Notes on a lesson that plays but won't look right: writing over writing, a screen too full. */
export function reviewLesson(lesson: Lesson): string[] {
  const notes: string[] = [];
  const kept = new Map(stepTimes);
  try { compileLesson(lesson, {}, notes); } finally { stepTimes.clear();kept.forEach((v, k) => stepTimes.set(k, v)); }
  return notes;
}

export function compileLesson(lesson: Lesson, voices: Record<string, Voiced> = {}, notes?: string[]): StudioProject {
  // A voiced line counts when it was made with the step's words and the lesson's voice.
  const student = lesson.student, byStudent = (step: Step) => !!student && step.by === 'student' && step.type === 'talk';
  const voiceFor = (step: Step) => (byStudent(step) ? student!.voice : lesson.voice);
  const voiceOf = (step: Step) => { const v = voices[step.id];return v && v.text === step.say?.trim() && v.voice === voiceFor(step) && (v.lang ?? 'en') === (lesson.language ?? 'en') ? v : undefined; };
  const kind = lesson.board.kind, spot = LESSON_SETS[lesson.set]!.board;
  const place = { ...spot, width: BOARD_WIDTH[kind] };
  const board: Board = { id: 'board', kind, font: lesson.board.font, place, items: [] };
  // The projector screen hangs just in front of the board and a little wider, and comes down only when needed.
  const usesProjector = lesson.steps.some((s) => surfaceOf(s) === 'projector');
  const projector: Board = { id: 'projector', kind: 'projector', font: 'sans', place: { ...spot, z: spot.z + 0.09 * Math.cos((spot.yaw * Math.PI) / 180), x: spot.x + 0.09 * Math.sin((spot.yaw * Math.PI) / 180), width: BOARD_WIDTH[kind] + 0.1 }, items: [], shown: [] };
  const { width: bw } = boardSurface(board), yaw = (place.yaw * Math.PI) / 180;
  // Along the board (metres from its middle) to a point in the set, `out` metres in front of it.
  const at = (along: number, out: number) => ({ x: place.x + along * Math.cos(yaw) + out * Math.sin(yaw), z: place.z - along * Math.sin(yaw) + out * Math.cos(yaw) });
  const rtl = lesson.language === 'ar', layouts = { board: new Layout(false, rtl), projector: new Layout(true, rtl) };
  const beats: Beat[] = [], shots: CameraShot[] = [], speech: StudioProject['audio']['speech'] = [], texts: TextCue[] = [];
  let t = 0, teacherT = 0;
  // The teacher: where they stand along the board, and which way they face (board-relative).
  let station = -bw / 4;
  const path: number[] = [station];
  // Board-relative facing: writing faces the board (turned a little to the class). Sidesteps face the board square on, so they travel along it (a turned
  // sidestep would drift towards or away from it).
  const facing = { write: 180 - 22, talk: 12 };
  const addBeat = (clip: string, duration: number, face: number, extra: Partial<Beat> = {}) => {
    let left = duration;
    while (left > 1e-3) { const d = Math.min(12, left);beats.push({ id: `b${beats.length}`, clip, duration: +d.toFixed(3), move: false, face: (face + place.yaw + 540) % 360 - 180, ...extra });left -= d; }
    teacherT += duration;
  };
  // The student stands at the front, left of the board and out in the room, clear of the furniture in every lesson set,
  // and watches the teacher. Angles here are board-relative facings (0 towards the class, 90 along the board).
  const pupil = { along: -bw / 2 - 0.75, out: 1.1 }, OUT = 0.45, deg = 180 / Math.PI;
  const towardsPupil = (along: number) => Math.atan2(pupil.along - along, pupil.out - OUT) * deg;
  const towardsTeacher = (along: number) => Math.atan2(along - pupil.along, OUT - pupil.out) * deg;
  const pupilBeats: Beat[] = [];
  let pupilT = 0;
  const addPupilBeat = (clip: string, duration: number, face: number) => {
    let left = duration;
    while (left > 1e-3) { const d = Math.min(12, left);pupilBeats.push({ id: `p${pupilBeats.length}`, clip, duration: +d.toFixed(3), move: false, face: (face + place.yaw + 540) % 360 - 180 });left -= d; }
    pupilT += duration;
  };
  const turn = lesson.view ?? { azimuth: 0, elevation: 0, zoom: 1 };
  const addShot = (duration: number, shot: CameraShot['shot'], target: string, own: CameraShot['view'] = { azimuth: 0, elevation: 4, zoom: 1 }) => {
    const view = { azimuth: ((own.azimuth + turn.azimuth + 540) % 360) - 180, elevation: Math.max(-30, Math.min(60, own.elevation + turn.elevation)), zoom: Math.max(0.5, Math.min(3, own.zoom * turn.zoom)) };
    let left = duration;
    while (left > 1e-3) { const d = Math.min(12, left);shots.push({ id: `c${shots.length}`, duration: +d.toFixed(3), shot, target, view });left -= d; }
  };
  // Moves along the board: the teacher turns and walks there, upright, as people do, then turns back for the next
  // action. A short way is walked at an easier pace (a step or two), a long one at a full walk (1.49 m a second).
  const stepTo = (along: number) => {
    const d = along - station;
    if (Math.abs(d) < 0.35) return 0;
    const rate = Math.min(1, Math.max(0.7, Math.abs(d) / 1.2)), time = Math.abs(d) / (1.49 * rate);
    // Facing the board, the right is +along: walking right faces +along.
    addBeat('walk', time, d > 0 ? 90 : -90, { move: true, exact: true, ...(rate < 1 ? { rate: +rate.toFixed(2) } : {}) });
    station = along;path.push(station);
    return time;
  };
  // Writing big enough to read from the back of the room: the lesson's first writing larger, as its heading; a long
  // line smaller, so it fits its half of the board.
  const heading = lesson.steps.find((s) => s.type === 'write');
  const diagramSize = (l: { w: number; h: number }) => Math.max(26, Math.min(72, Math.floor((0.42 * BOARD_W) / Math.max(1, l.w)), Math.floor((0.5 * BOARD_H) / Math.max(1, l.h))));
  const writingSize = (step: Step) => {
    if (step.size) return step.size;
    const wide = Math.max(0.5, layoutWrite(step.text ?? '').w);
    return Math.max(36, Math.min(step === heading ? 88 : 68, Math.floor((0.42 * BOARD_W) / wide)));
  };

  stepTimes.clear();
  let lastSurface: 'board' | 'projector' = 'board', down = false, lastWipe = 0;
  // Where the board's items start since it was last wiped.
  let boardFrom = 0;
  // The diagram on the board, which a diagram of the same kind after it changes rather than drawing anew.
  let diagram: { item: DiagramItem; box: Box } | undefined;
  // A new diagram and the changes after it (until a wipe or a diagram of another kind), laid out together, so it's
  // sized and placed for the largest of them and a stack keeps room to grow.
  const chainOf = (from: number) => {
    const kind = lesson.steps[from].diagram ?? 'array', states = [];
    for (let j = from; j < lesson.steps.length; j++) {
      const s = lesson.steps[j];
      if (s.type === 'clear' || (s.type === 'diagram' && (s.diagram ?? 'array') !== kind)) break;
      if (s.type === 'diagram') states.push({ kind, text: s.text ?? '', highlight: s.highlight, pointers: s.pointers });
    }
    const rows = kind === 'stack' ? Math.max(1, ...states.map((st) => diagramValues(st).length)) : undefined;
    const laid = states.map((st) => layoutDiagram({ ...st, rows }));
    return { rows, w: Math.max(...laid.map((l) => l.w)), h: Math.max(...laid.map((l) => l.h)) };
  };
  lesson.steps.forEach((step, i) => {
    const changes = step.type === 'diagram' && diagram?.item.kind === (step.diagram ?? 'array') ? diagram : undefined;
    const voiced = voiceOf(step), said = voiced ? voiced.duration + 0.15 : speechTime(step.say), draw0 = changes ? 1.4 : drawTime(step);
    // A change to code: the code before it shows first (at once, if it's what the screen shows already), then changes.
    const before = step.type === 'code' && step.before?.trim() ? step.before : undefined;
    const showing = before !== undefined && [...projector.items].reverse().find((it) => it.type === 'code' && it.start >= lastWipe);
    let draw = before === undefined ? draw0 : showing && showing.type === 'code' && showing.text === before ? 0 : drawTime({ ...step, text: before });
    const change = before === undefined ? 0 : 0.5 + diffTime(before, step.text ?? '');
    let start = t;
    const surface = surfaceOf(step) ?? (step.type === 'point' ? lastSurface : undefined);
    const layout = surface === 'projector' ? layouts.projector : layouts.board, target = surface === 'projector' ? projector : board;
    // The projector screen rolls back up before the board is written on again (it comes down below, as the teacher
    // goes over to it).
    if (surface === 'board' && down) { projector.shown![projector.shown!.length - 1][1] = start;start += ROLL_TIME;down = false; }
    // Where it goes on its surface.
    let box: Box | undefined, answerBox: Box | undefined, answerSize = 0;
    if (step.type === 'write' || step.type === 'quiz') {
      const laid = layoutWrite(step.text ?? ''), size = writingSize(step);
      box = layout.place(laid.w * size / BOARD_W, laid.h * size / BOARD_H, step.x, step.y);
      // A quiz's answer goes under its question, as large as the question if it fits its column.
      if (step.type === 'quiz') {
        const a = layoutWrite(step.answer ?? '');answerSize = Math.max(36, Math.min(size, Math.floor((0.42 * BOARD_W) / Math.max(0.5, a.w))));
        const w = a.w * answerSize / BOARD_W, h = a.h * answerSize / BOARD_H;
        answerBox = step.x !== undefined && step.y !== undefined ? layout.place(w, h, step.x, step.y + box.h + 0.03) : layout.place(w, h);
      }
    } else if (step.type === 'code' || step.type === 'terminal') {
      // As drawn: a code window's title bar, padding and lines; a terminal's bar, padding and lines.
      const lines = (step.text ?? '').split('\n'), size = screenSize(step), was = step.before?.split('\n').length ?? 0;
      box = { w: 0.9, h: (step.type === 'code' ? Math.max(lines.length, was) * 1.55 + 3.7 : lines.length * 1.5 + 3.2) * size / BOARD_H, x: 0, y: 0 };
    } else if (step.type === 'shape' && step.from && step.to) box = { x: Math.min(step.from[0], step.to[0]), y: Math.min(step.from[1], step.to[1]), w: Math.abs(step.to[0] - step.from[0]), h: Math.abs(step.to[1] - step.from[1]) };
    else if (step.type === 'shape' && (step.shape === 'axes' || step.shape === 'graph')) box = layout.place(0.4, 0.4);
    else if (step.type === 'image') box = surface === 'projector' ? { x: 0.04, y: 0.05, w: 0.92, h: 0.9 } : layout.place(0.42, 0.5);
    else if (step.type === 'shape') box = layout.last;
    else if (step.type === 'diagram') {
      // A diagram's size: as large as reads well, within its half of the board and half its height.
      if (changes) { box = changes.box;layout.last = box; }
      else { const chain = chainOf(i), size = diagramSize(chain);box = layout.place((chain.w * size) / BOARD_W, (chain.h * size) / BOARD_H, step.x, step.y); }
    }
    if (step.type === 'clear') { layout.reset();diagram = undefined; }
    // A screen shows one thing at a time: a new slide or new code replaces what was there; a terminal joins code (and
    // replaces anything else).
    const onScreen = projector.items.filter((it) => it.type !== 'clear' && it.start >= lastWipe);
    const replaces = step.type === 'terminal' ? onScreen.some((it) => it.type !== 'code' && it.type !== 'terminal') : step.type === 'slide' || step.type === 'code' || step.type === 'image';
    if (surface === 'projector' && replaces && onScreen.length) {
      projector.items.push({ id: `${step.id}-wipe`, type: 'clear', start, duration: 0 });lastWipe = start;layouts.projector.reset();
    }
    if (step.type === 'code' || step.type === 'terminal') box = layouts.projector.place(box!.w, box!.h, step.x, step.y);
    // Anything that went over what was there already.
    for (const [where, l] of [['board', layouts.board], ['screen', layouts.projector]] as const) {
      if (!l.full) continue;
      l.full = false;
      notes?.push(where === 'board' ? `Step ${i + 1}: the board is full by here, so this goes over earlier writing. Add a Wipe step before it.` : `Step ${i + 1}: the screen is full by here, so this goes over what's on it. Shorten the code or the terminal output.`);
    }
    // Where the teacher goes: beside what they write, reaching across it so their body is clear of the line (past the
    // board's left edge for the first column if need be); beside the projector screen for what it shows; and to point
    // at the board, beside what they point at, on its right.
    const writes = surface === 'board' && step.type !== 'point' && step.type !== 'image' && step.type !== 'clear' && !changes;
    if (writes && box) start += stepTo(Math.max(-bw / 2 - 0.35, Math.min(bw / 2 - 0.3, (box.x + box.w / 2 - 0.5) * bw - 0.42)));
    // On the projector screen the camera shows the screen alone, so the teacher talks to the class beside it rather
    // than pointing (an arm reaching into the shot).
    const points = step.type === 'point' || (step.type === 'image' && surface === 'board');
    if (surface === 'projector') {
      const from = start;start += stepTo(bw / 2 + 0.5);
      // The screen rolls down while the teacher goes over to it, and is down by the time they get there.
      if (!down) { start = Math.max(start, from + ROLL_TIME);projector.shown!.push([start, LESSON_LIMITS.duration]);down = true; }
    }
    // A diagram changing: the teacher stands beside it on the left, where it was drawn from, and talks to the class while
    // it changes (an arm reaching across would cover what's changing).
    else if (changes) start += stepTo(Math.max(-bw / 2 - 0.35, (changes.box.x - 0.5) * bw - 0.45));
    // To point at the board (at what was written last, or a picture put up), the teacher stands just to its right.
    else if (points && surface === 'board') { const last = layouts.board.last ?? { x: 0.3, y: 0.3, w: 0.2, h: 0.1 };start += stepTo(Math.min(bw / 2 + 0.45, (last.x + last.w - 0.5) * bw + 0.5)); }
    // A wipe: the teacher goes to what's written and wipes it with the eraser, a patch at a time (as much as an arm
    // reaches from where they stand), stepping along between patches. A clear board needs no wiping.
    let wipes: Wipe[] | undefined;
    if (step.type === 'clear') {
      const marks = board.items.slice(boardFrom).map(boundsOf).filter((b): b is Box => !!b);
      const { height } = boardSurface(board), band = ERASER.h / height, across = ERASER.w / bw;
      if (teacherT < start - 1e-3) addBeat('idle', start - teacherT, facing.talk);
      for (const left of [true, false]) {
        const column = marks.filter((m) => m.x + m.w / 2 < 0.5 === left);
        if (!column.length) continue;
        const x0 = Math.max(0.005, Math.min(...column.map((m) => m.x)) - 0.01), x1 = Math.min(0.995, Math.max(...column.map((m) => m.x + m.w)) + 0.01);
        const y0 = Math.max(0.005, Math.min(...column.map((m) => m.y)) - 0.012), y1 = Math.min(0.995, Math.max(...column.map((m) => m.y + m.h)) + 0.012);
        const pieces = Math.max(1, Math.ceil(((x1 - x0) * bw) / 1.02));
        for (let k = 0; k < pieces; k++) {
          const a = x0 + ((x1 - x0) * k) / pieces, b = x0 + ((x1 - x0) * (k + 1)) / pieces;
          // The eraser's middle stays inside the patch; its rows overlap, so nothing is left between them. A stroke takes
          // longer the further it goes (a brisk hand: about 2 metres a second at its fastest).
          const cx0 = a + across / 2, cx1 = Math.max(cx0, b - across / 2), cy0 = y0 + band / 2, cy1 = Math.max(cy0, y1 - band / 2);
          const strokes = (cy1 - cy0) * height < 0.01 ? 1 : Math.ceil(((cy1 - cy0) * height) / (0.85 * ERASER.h)) + 1;
          const duration = +(strokes * (0.16 + 0.45 * (cx1 - cx0) * bw) + 0.15).toFixed(3);
          stepTo(Math.max(-bw / 2 - 0.3, Math.min(bw / 2 - 0.1, ((a + b) / 2 - 0.5) * bw - 0.15)));
          (wipes ??= []).push({ x0: cx0, x1: cx1, y0: cy0, y1: cy1, strokes, band, start: +teacherT.toFixed(3), duration });
          addBeat('board_write', duration, facing.write, { board: 'board' });
        }
      }
      draw = wipes ? teacherT - start : 0;
    }
    // The teacher catches up with the lesson's clock (they wait, facing the class, while nothing is happening).
    if (teacherT < start - 1e-3) addBeat('idle', start - teacherT, facing.talk);
    const length = Math.max(draw, said) + (step.pause ?? 0.4);
    // A quiz: the question asked (written and said), the class's time to think, then the answer written and ticked.
    const wait = step.wait ?? 5, asked = Math.max(draw, said) + 0.3, answerDraw = step.type === 'quiz' ? drawTime({ id: '', type: 'write', text: step.answer }) : 0;
    const ink = step.color && /^#[0-9a-fA-F]{6}$/.test(step.color) ? step.color : undefined;
    const put = (item: BoardItem) => target.items.push(item);
    switch (step.type) {
      case 'write': put({ id: step.id, type: 'write', start, duration: draw, text: step.text ?? '', x: rtl ? box!.x + box!.w : box!.x, y: box!.y, size: writingSize(step), ...(ink ? { color: ink } : {}), align: rtl ? 'right' : 'left' });break;
      case 'diagram': {
        const kind = step.diagram ?? 'array', chain = changes ? undefined : chainOf(i), size = changes ? changes.item.size : diagramSize(chain!), rows = changes ? changes.item.rows : chain!.rows;
        const item: DiagramItem = { id: step.id, type: 'diagram', kind, text: step.text ?? '', ...(step.highlight ? { highlight: step.highlight } : {}), ...(step.pointers ? { pointers: step.pointers } : {}), x: box!.x, y: box!.y, size, start, duration: draw, ...(ink ? { color: ink } : {}), ...(rows ? { rows } : {}),
          ...(changes ? { from: { text: changes.item.text, ...(changes.item.highlight ? { highlight: changes.item.highlight } : {}), ...(changes.item.pointers ? { pointers: changes.item.pointers } : {}) }, replaces: changes.item.id, x: changes.item.x, y: changes.item.y } : {}) };
        put(item);diagram = { item, box: box! };
        break;
      }
      case 'quiz': {
        const size = writingSize(step), right = kind === 'chalkboard' ? '#a6e3a1' : '#1e8a3a', ask = start + asked, reveal = ask + wait, a = answerBox!;
        put({ id: step.id, type: 'write', start, duration: draw, text: step.text ?? '', x: rtl ? box!.x + box!.w : box!.x, y: box!.y, size, ...(ink ? { color: ink } : {}), align: rtl ? 'right' : 'left' });
        // The countdown beside the question.
        put({ id: `${step.id}-timer`, type: 'timer', start: ask, duration: wait, x: Math.min(0.94, box!.x + box!.w + 0.035 + (size * 0.8) / BOARD_W), y: Math.min(0.93, Math.max(0.07, box!.y + box!.h * 0.45)), size: size * 1.6 });
        put({ id: `${step.id}-answer`, type: 'write', start: reveal, duration: answerDraw, text: step.answer ?? '', x: rtl ? a.x + a.w : a.x, y: a.y, size: answerSize, color: right, align: rtl ? 'right' : 'left' });
        const tick = (x: number, y: number): [number, number] => [Math.min(1, x), Math.min(1, y)];
        const th = Math.min(a.h, (answerSize * 1.1) / BOARD_H), ty = a.y + (a.h - th) / 2;
        put({ id: `${step.id}-tick`, type: 'shape', shape: 'tick', start: reveal + answerDraw, duration: 0.8, from: tick(a.x + a.w + 0.025, ty), to: tick(a.x + a.w + 0.025 + th * 0.9, ty + th), width: 6, color: right });
        break;
      }
      case 'shape': {
        const s = step.shape!, b = box ?? { x: 0.3, y: 0.3, w: 0.3, h: 0.1 };
        // A box stands a little clear of the writing it goes round, so it never runs through a letter.
        // A tick or cross is a line of writing high, beside the middle of what it marks (a fraction is two lines high).
        const th = Math.min(b.h, 0.1), ty = b.y + (b.h - th) / 2;
        const from: [number, number] = step.from ?? (s === 'underline' ? [b.x, b.y + b.h + 0.012] : s === 'tick' || s === 'cross' ? [b.x + b.w + 0.02, ty] : s === 'box' ? [b.x - 0.014, b.y - 0.008] : [b.x, b.y]);
        const to: [number, number] = step.to ?? (s === 'underline' ? [b.x + b.w, b.y + b.h + 0.012] : s === 'tick' || s === 'cross' ? [b.x + b.w + 0.02 + th * 0.8, ty + th] : s === 'box' ? [b.x + b.w + 0.014, b.y + b.h] : [b.x + b.w, b.y + b.h]);
        const clampP = (p: [number, number]): [number, number] => [Math.min(1, Math.max(0, p[0])), Math.min(1, Math.max(0, p[1]))];
        put({ id: step.id, type: 'shape', start, duration: draw, shape: s, from: clampP(from), to: clampP(to), width: 6, ...(ink ? { color: ink } : {}), ...(s === 'graph' ? { fn: step.fn ?? 'x', range: step.range ?? [-5, 5, -5, 5] } : {}) } as BoardItem);
        break;
      }
      case 'slide': put({ id: step.id, type: 'slide', start, duration: draw, title: step.title ?? '', bullets: step.bullets ?? [] });break;
      case 'code': {
        const lines = (step.text ?? '').split('\n').length;
        const after = start + draw + change;
        put({ id: step.id, type: 'code', start, duration: draw, ...(before !== undefined ? { diff: { from: before, at: start + draw + 0.5 } } : {}), text: step.text ?? '', lang: step.lang ?? 'javascript', x: box!.x, y: box!.y, width: box!.w, size: screenSize(step), ...(step.fileName ? { title: step.fileName } : {}), lineNumbers: true,
          highlights: (step.highlights ?? []).map((h) => ({ from: Math.min(lines, h.from), to: Math.min(lines, h.to ?? h.from), start: after + (h.at ?? 0.3) })),
          errors: (step.errors ?? []).map((e, n) => ({ line: Math.min(lines, e.line), start: after + 0.5 + n * 0.3, ...(e.message ? { message: e.message } : {}), ...(e.fix ? { fix: e.fix, fixAt: after + 2.2 + n * 0.3 } : {}) })) });
        break;
      }
      case 'terminal': put({ id: step.id, type: 'terminal', start, duration: draw, text: step.text ?? '$ ', x: box!.x, y: box!.y, width: box!.w, size: screenSize(step) });break;
      case 'clear': {
        const first = wipes?.[0].start ?? start, last = wipes ? Math.max(...wipes.map((w) => w.start + w.duration)) : start;
        put({ id: step.id, type: 'clear', start: first, duration: +(last - first).toFixed(3), ...(wipes ? { wipes } : {}) });boardFrom = board.items.length;
        break;
      }
      case 'image': {
        const actions = step.focus ?? [], each = actions.length ? Math.max(2.2, (said - draw) / actions.length) : 0;
        put({ id: step.id, type: 'image', start, duration: draw, image: step.image!, x: box!.x, y: box!.y, w: box!.w, h: box!.h,
          focus: actions.map((a, n) => ({ at: start + draw + 0.3 + n * each, kind: a.kind, ...(a.region ? { region: a.region } : {}) })) });
        break;
      }
    }
    // A code step's errors and fixes take their own time.
    const extra = step.type === 'quiz' ? asked - draw + wait + answerDraw + 0.9 : step.type === 'image' ? (step.focus?.length ? 0.3 + step.focus.length * Math.max(2.2, (said - draw) / step.focus.length) : 0.6) : step.type === 'code' ? change + Math.max(0, ...(step.errors ?? []).map((e, n) => (e.fix ? 3.2 : 1.2) + n * 0.3), ...(step.highlights ?? []).map((h) => (h.at ?? 0.3) + 0.6)) : 0;
    const total = Math.max(length, draw + extra + 0.3);
    // What the teacher does: writes while the board draws, points at what's shown, or talks to the class.
    if (step.type === 'quiz') {
      // Writes the question and asks it, waits with the class, then writes the answer and ticks it.
      const done = asked + wait + answerDraw + 0.8;
      addBeat('board_write', draw, facing.write, { board: 'board' });addBeat(said > draw ? 'talk' : 'idle', asked - draw, facing.talk);
      addBeat('idle', wait, facing.talk);addBeat('board_write', answerDraw + 0.8, facing.write, { board: 'board' });
      if (total - done > 0.05) addBeat('idle', total - done, facing.talk);
    }
    // Wiping is staged above; then the teacher talks to the class.
    else if (step.type === 'clear') { if (total - draw > 0.05) addBeat(said > draw ? 'talk' : 'idle', total - draw, facing.talk); }
    else if (writes && draw > 0) { addBeat('board_write', draw, facing.write, { board: 'board' });if (total - draw > 0.05) addBeat(said > draw ? 'talk' : 'idle', total - draw, said > draw ? facing.talk : facing.write); }
    else if (points) {
      // Turned halfway between the class and what they point at, so the arm points out to the side, the face is seen.
      const last = layouts.board.last ?? { x: 0.3, w: 0.2 }, focus = surface === 'projector' ? 0 : (last.x + last.w / 2 - 0.5) * bw;
      const p = Math.min(total, 3);addBeat('board_point', p, (Math.atan2(focus - station, -OUT) * deg) / 2, { board: surface ?? 'board' });if (total - p > 0.05) addBeat(said > p ? 'talk' : 'idle', total - p, facing.talk); }
    else if (byStudent(step)) addBeat('idle', total, towardsPupil(station));
    // Answering the student, the teacher turns half towards them.
    else if (step.type === 'talk' && byStudent(lesson.steps[i - 1] ?? step)) addBeat(said > 0 ? 'talk' : 'idle', total, (towardsPupil(station) + facing.talk) / 2);
    else addBeat(said > 0 ? 'talk' : 'idle', total, facing.talk);
    // The student watches the teacher, and talks to them for their own lines.
    if (student) {
      if (pupilT < start - 1e-3) addPupilBeat('idle', start - pupilT, towardsTeacher(station));
      // Speaking, they turn half towards the class, as people on a stage do, so their face is seen.
      if (byStudent(step)) { addPupilBeat('talk', Math.min(total, said + 0.2), towardsTeacher(station) / 2);if (start + total - pupilT > 0.05) addPupilBeat('idle', start + total - pupilT, towardsTeacher(station)); }
      else addPupilBeat('idle', start + total - pupilT, towardsTeacher(station));
    }
    // What the camera shows: the whole room to begin with, the screen while it shows something, the teacher and the
    // board together while they write (from the side away from them, so the writing isn't behind them), the teacher
    // while they talk.
    // While the teacher crosses the room or the projector screen rolls, the whole room; then the step's own shot.
    let shotLength = start + total - t;
    if (i > 0 && start - t > 0.6) { addShot(start - t, 'wide', 'all');shotLength = total; }
    if (i === 0) addShot(shotLength, 'wide', 'all');
    // The student's line: the student, from in front of them, on the class's side (clear of the teacher).
    else if (byStudent(step)) addShot(shotLength, 'medium', 'student', { azimuth: Math.round(((towardsTeacher(station) / 2 + place.yaw - 13.75 - 10 + 540) % 360) - 180), elevation: 4, zoom: 1 });
    else if (step.type === 'talk') addShot(shotLength, 'medium', 'teacher');
    else if (step.type === 'point') addShot(shotLength, 'wide', 'all');
    // A diagram changing: the board, from the side away from the teacher, large enough to follow the change.
    else if (changes) addShot(shotLength, 'close', 'board:board', { azimuth: 30, elevation: 3, zoom: 1.15 });
    else if (surface === 'projector') addShot(shotLength, 'medium', 'board:projector');
    else if (step.type === 'quiz') {
      // The question asked from the room; then the whole board, from the side away from the teacher, for the countdown and
      // the answer, where the class can read them; then the room again.
      const board = wait + answerDraw + 0.8, rest = total - asked - board;
      addShot(shotLength - total + asked, 'wide', 'all', { azimuth: 26, elevation: 5, zoom: 0.78 });addShot(board, 'medium', 'board:board', { azimuth: 38, elevation: 4, zoom: 1.18 });
      if (rest > 0.05) addShot(rest, 'wide', 'all', { azimuth: 26, elevation: 5, zoom: 0.78 });
    } else addShot(shotLength, 'wide', 'all', { azimuth: 26, elevation: 5, zoom: 0.78 });
    if (step.say?.trim()) {
      const duration = Math.min(voiced?.duration ?? said, LESSON_LIMITS.duration - start);
      speech.push({ source: 'tts', id: `say-${step.id}`, name: `Step ${i + 1}`, actor: byStudent(step) ? 'student' : 'teacher', text: step.say.trim(), voice: voiceFor(step), start, duration, offset: 0, speed: 1, volume: 1.35, pan: 0, effect: 'natural', ...(voiced ? { asset: voiced.asset } : {}) } as never);
      if (lesson.captions && shownText(step.say)) texts.push({ id: `cap-${step.id}`, text: shownText(step.say), start, duration: Math.min(duration + 0.3, LESSON_LIMITS.duration - start), style: 'subtitle', anchor: 'screen', x: 0.5, y: 0.92, size: 26, color: '#ffffff', background: '#151820' });
    }
    if (surface) lastSurface = surface;
    stepTimes.set(step.id, { start, end: start + total, type: step.type });
    t = start + total;
  });
  if (t > LESSON_LIMITS.duration) {
    const over = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
    throw Error(`This lesson runs ${over(t)}; a lesson can be up to ${LESSON_LIMITS.duration / 60} minutes. Shorten some steps or remove a few.`);
  }
  if (teacherT < t - 1e-3) addBeat('idle', t - teacherT, facing.talk);
  if (student && pupilT < t - 1e-3) addPupilBeat('idle', t - pupilT, towardsTeacher(station));
  if (down) projector.shown![projector.shown!.length - 1][1] = Math.min(LESSON_LIMITS.duration, t + ROLL_TIME);
  const standAt = at(path[0], OUT), pupilAt = at(pupil.along, pupil.out);
  const project = {
    kind: 'ara-studio', version: 2, lesson: true, title: lesson.title, template: lesson.set, aspect: lesson.aspect, caption: false,
    camera: 'locked', view: { azimuth: 0, elevation: 4, zoom: 1 },
    actors: [{ id: 'teacher', character: teacherFor(lesson.teacher), detail: 'medium', x: +standAt.x.toFixed(3), y: 0, z: +standAt.z.toFixed(3), yaw: (facing.talk + place.yaw + 540) % 360 - 180, beats },
      ...(student ? [{ id: 'student', character: teacherFor(student), detail: 'medium', x: +pupilAt.x.toFixed(3), y: 0, z: +pupilAt.z.toFixed(3), yaw: pupilBeats[0]?.face ?? 0, beats: pupilBeats }] : [])],
    shots, texts, boards: usesProjector ? [board, projector] : [board], audio: { speech, effects: [], music: lesson.music
      // The music fades in, ducks under every line, and fades out at the end.
      ? { track: lesson.music.track, volume: lesson.music.volume, ducking: true, fadeIn: 1.5, fadeOut: 2.5 }
      : { track: 'none' } },
    // A room with posters to choose shows learning posters unless the lesson chooses others.
    ...(LESSON_SETS[lesson.set]?.decor ? { decor: { posters: 'general', ...lesson.room } } : {}),
    ...(lesson.props?.length ? { props: lesson.props } : {}),
    ...(lesson.language ? { language: lesson.language } : {}),
  };
  // Studio measures a character's travel from a placement in the middle of it, in their own facing: ask it where each
  // one starts, and move the placement so they start where they should.
  const draft = parseProject(JSON.stringify(project));
  draft.actors.forEach((actor, n) => {
    const want = n === 0 ? standAt : pupilAt, o = offsetAt(timelineAt(draft, 0, actor), 1), a = (actor.yaw * Math.PI) / 180;
    actor.x = +(want.x - (o.x * Math.cos(a) + o.z * Math.sin(a))).toFixed(3);
    actor.z = +(want.z - (-o.x * Math.sin(a) + o.z * Math.cos(a))).toFixed(3);
  });
  return parseProject(JSON.stringify(draft));
}
export { DEFAULT_INK };
