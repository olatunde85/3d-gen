/**
 * Writing lessons with an AI assistant: the guide it follows, Ara's checks on what it writes, and what to look over
 * before building it. Used by Assist in Ara Educate and by the ara3d MCP server (so nothing here needs a browser).
 */
import { VOICE_LANGUAGES } from '../studio/audio/voices';
import { MUSIC_TRACKS } from '../studio/audio/tracks';
import { POSTER_THEMES, WALL_COLOURS } from '../studio/set-decor';
import { PRESETS } from '../core/params';
import { CODE_LANGUAGES } from '../studio/code';
import { EXPRESSION_FUNCTIONS } from '../studio/expression';
import { BOARD_FONTS } from '../studio/board';
import { LESSON_SETS, MAX_STEPS, WRITING_BOARDS, compileLesson, lessonLength, parseLesson, reviewLesson, stepTimes, type Lesson } from './lesson';
import { TEMPLATES } from './templates';

/** Teachers that suit a lesson, by the look of their clothes. */
/** Students that suit a lesson: young people and casual dress. */
export const STUDENTS = ['The Schoolgirl', 'The Schoolboy', 'The Cool Kid', 'Teen', 'The Gamer', 'The Footballer', 'The Basketball Player', 'The Photographer', 'Athletic man', 'Athletic woman'].filter((n) => PRESETS[n]);
export const TEACHERS = ['The Doctor', 'The Lab Scientist', 'Businesswoman', 'The Female Executive', 'The Corporate High-Flier', 'The Nurse', 'The Chef', 'The Photographer', 'The Airline Pilot', 'The Explorer', 'The Adventurer', 'Athletic man', 'Athletic woman', 'The Gym Instructor', 'The Paramedic'].filter((n) => PRESETS[n]);
const isMan = (preset: string) => (PRESETS[preset]?.gender ?? 0.5) >= 0.5;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

/** A lesson's JSON without what the guide doesn't need (images, its view). */
const bare = (lesson: Lesson) => JSON.stringify({ ...lesson, view: undefined, steps: lesson.steps.map(({ id: _id, ...s }) => s) });

/** Everything an AI assistant needs to write a lesson, with the description (and the lesson open now, to revise it). */
export function lessonGuide(brief: string, current?: Lesson): string {
  const example = TEMPLATES.find((t) => t.id === 'equation')!.lesson;
  return `You are writing a lesson for Ara Educate, which turns it into a video: a 3D teacher in a room writes on a board, shows slides and code on a projector screen that rolls down when needed, points at things and speaks every line. Reply with ONE JSON object and nothing else (no commentary, no code fences).

THE LESSON TO WRITE
${brief.trim() || '(No description given: write a short, friendly lesson on a topic of your choice.)'}
${current ? `\nREVISE THIS LESSON (the one open now). Keep what the description doesn't ask to change:\n${bare(current)}\n` : ''}
FORMAT
{
  "kind": "ara-lesson", "version": 1,
  "title": "up to 80 characters",
  "set": one of ${Object.keys(LESSON_SETS).map((s) => `"${s}"`).join(', ')},
  "room": optional, in any set but "black-box": { "walls": one of ${Object.keys(WALL_COLOURS).map((w) => `"${w}"`).join(', ')}, "posters": one of ${Object.keys(POSTER_THEMES).map((t) => `"${t}"`).join(', ')} (posters for the lesson's subject) },
  "music": optional background music, { "track": one of ${MUSIC_TRACKS.filter((t) => t.id !== 'none').map((t) => `"${t.id}"`).join(', ')} ("happy-education" and "playful-learning" suit lessons), "volume": 0.1 to 0.3 } (leave it out for none),
  "language": optional, the language the lesson is in, one of ${VOICE_LANGUAGES.map(([c, n]) => `"${c}" (${n})`).join(', ')}; "en" when left out. Write every "say", and everything written on the board, in that language (the free voices speak it, and the board writes any alphabet),
  "board": { "kind": ${WRITING_BOARDS.map((b) => `"${b}"`).join(' or ')}, "font": ${Object.keys(BOARD_FONTS).map((f) => `"${f}"`).join(', ')} (handwriting; "kalam" is a good default) },
  "teacher": { "preset": one of ${TEACHERS.map((t) => `"${t}" (${isMan(t) ? 'man' : 'woman'})`).join(', ')} },
  "voice": "F1" to "F5" for a woman, "M1" to "M5" for a man (match the teacher),
  "student": optional, only when the description asks for a student or a conversation: { "preset": one of ${STUDENTS.map((t) => `"${t}" (${isMan(t) ? 'male' : 'female'})`).join(', ')}, "voice": a voice matching them and different from the teacher's },
  "captions": true, "aspect": "landscape",
  "steps": [ ...up to ${MAX_STEPS} steps, in order... ]
}

STEPS
Every step can have "say": what the teacher says while it happens (up to 600 characters; it can start with <laugh> with voices F2, F5 and M3, or <breath> with M2 and M5, which captions leave out), and "pause": seconds to wait after it. A lesson of a few minutes can mark where its parts begin with "chapter": a short title (up to 100 characters) on the step that starts each part, for YouTube's chapters; YouTube needs at least three, each ten seconds or longer.
- {"type":"write","text":"..."}: handwriting on the board. Short: up to 3 lines (use \\n), each up to 22 characters. Formulas and key words, not sentences. Use real symbols: × ÷ − ± π ≤ ≥ ≠ →. Maths is written as by hand: 3/8 or (x+1)/(x−1) is a stacked fraction, x^2 or x^(n+1) a power, x_1 or a_(n+1) a small number below, √x or √(x+1) a root (brackets that only group aren't written). A fraction takes two lines' height, so keep a step with fractions to one line. Optional "color": "#c0262d" (red), "#1e8a3a" (green), "#1f3a93" (blue); on a chalkboard each is drawn as chalk of its colour, and leaving it out writes in the board's own ink (white chalk, or a blue marker).
- {"type":"shape","shape":"underline"|"circle"|"box"|"tick"|"cross"}: marks the writing just before it.
- {"type":"shape","shape":"graph","fn":"2*x+1","range":[-5,5,-5,5]}: axes with a curve. fn is in x with + - * / ^, parentheses, pi, e and ${EXPRESSION_FUNCTIONS.join(', ')}. range is [xMin, xMax, yMin, yMax]. {"type":"shape","shape":"axes"} draws empty axes.
- {"type":"shape","shape":"arrow"|"line","from":[x,y],"to":[x,y]}: positions from 0 to 1 across and down the board. Only when you know the layout; prefer the marks above.
- {"type":"slide","title":"...","bullets":["...", "..."]}: on the projector screen. A title up to 40 characters, up to 5 bullets of up to 50 characters, revealed one by one.
- {"type":"code","lang":${CODE_LANGUAGES.map((l) => `"${l}"`).join('|')},"fileName":"main.py","text":"..."}: code typed into an editor on the screen. Up to 25 lines, each up to 60 characters. Optional "highlights":[{"from":2,"to":3}] (lines lit up after typing), "errors":[{"line":1,"message":"SyntaxError: expected ':'","fix":"the corrected line"}] (a mistake underlined, then fixed), and "before":"the code before" to show it as a change (lines going turn red, new lines green; use the previous code step's exact text to change the code on screen).
- {"type":"terminal","text":"$ python main.py\\nHello"}: a terminal on the screen. Lines starting with "$ " are typed commands; the lines after are their output. It joins code already on the screen.
- {"type":"point"}: the teacher points at what was just written.
- {"type":"quiz","text":"1/4 + 1/2","answer":"3/4","say":"Your turn: what is one quarter plus one half? Pause the video and have a go."}: a question for the class. The question is written, then a countdown runs on the board for "wait" seconds (2 to 30, default 5) while they think, then the answer is written in green and ticked. The question and answer are short, like board writing; "say" asks it.
- {"type":"diagram","diagram":"array","text":"4, 9, 2, 7","pointers":"i=0","say":"..."}: a diagram for teaching code, drawn on the board: "array" (cells numbered from 0), "stack" (values bottom to top), "queue" (front to back), "list" (a linked list: 3 -> 8 -> 1) or "tree" (a binary tree: 8(3(1, 6), 10(, 14)), a value with its left and right children in brackets). "highlight": values to light up ("7", or "[3]" for an array's cell at position 3). "pointers" (array or list): named arrows, like "i=0, j=3". A diagram step straight after another of the same kind CHANGES that diagram instead of drawing a new one: values slide to their new places, new ones appear, old ones fade, pointers glide. So show an algorithm as a run of diagram steps, each the state after one move (a pointer stepping along, two values swapped, a push or pop), with the teacher saying what happened. Up to 24 values (a tree, 31).
- {"type":"talk","say":"..."}: the teacher just talks to the class.
- {"type":"talk","by":"student","say":"..."}: with a student, the student says this: a question, a guess, or what they think. The teacher's next step answers them. A few lines in a lesson, short and natural, the questions a learner really asks.
- {"type":"clear"}: wipes the board. The board holds about 10 short lines (two columns); wipe it before starting a new part.
No image steps: the person adds their own pictures after.

HOW TO TEACH WELL
- Open with why it matters, in a sentence or two. Then one idea at a time: write the key point, explain it, give an example, check it. End with a short recap.
- Write the words to be spoken as they are said aloud: "two x plus three equals eleven", not "2x + 3 = 11"; "ten percent", not "10%". Never read code symbols out; say what the code does.
- The board shows the key words; the teacher says the rest. Don't make the teacher read the board word for word.
- Keep each "say" to one or two sentences for a write or mark, a little more for a slide or talk. Speech runs at about 150 words a minute; a lesson can run up to 10 minutes. Aim for the length the description asks for (2 to 3 minutes if it doesn't say).
- Plain, warm, accurate. No made-up facts, quotes or statistics; if you're unsure of something, leave it out.

EXAMPLE (a short lesson in this format)
${bare(example)}
`;
}

/** Reads a lesson an assistant wrote: Ara's own checks, and fixes that need no asking (a voice that suits the teacher). */
export function parseAssistLesson(json: string): Lesson {
  const raw = JSON.parse(json) as Record<string, unknown>;
  // Studio films and other things aren't lessons.
  if (raw.kind !== 'ara-lesson') throw Error('Write an Ara Educate lesson: an object with "kind": "ara-lesson" and "version": 1.');
  const lesson = parseLesson(json);
  if (lesson.steps.some((s) => s.type === 'image')) throw Error('Leave out image steps: the person adds their own pictures after.');
  const preset = lesson.teacher.preset ?? 'The Doctor';
  if (!PRESETS[preset]) throw Error(`teacher.preset is one of ${TEACHERS.join(', ')}.`);
  if (!/^[FM][1-5]$/.test(lesson.voice) || (lesson.voice[0] === 'M') !== isMan(preset)) lesson.voice = isMan(preset) ? 'M1' : 'F1';
  // The student: a known character, with a voice that suits them and isn't the teacher's.
  if (lesson.student) {
    const who = lesson.student.preset ?? 'The Schoolgirl';
    if (!lesson.student.character && !PRESETS[who]) throw Error(`student.preset is one of ${STUDENTS.join(', ')}.`);
    const v = lesson.student.voice, kind = isMan(who) ? 'M' : 'F';
    if (!/^[FM][1-5]$/.test(v) || v[0] !== kind || v === lesson.voice) lesson.student.voice = lesson.voice === `${kind}1` ? `${kind}2` : `${kind}1`;
  }
  // Ara's own checks on everything drawn and said (and the 10-minute limit).
  const kept = new Map(stepTimes);
  try { compileLesson(lesson); } finally { stepTimes.clear();kept.forEach((v, k) => stepTimes.set(k, v)); }
  return lesson;
}

/** What to look over before building: the lesson's length and parts, and anything that may not look or sound right. */
export function describeLesson(lesson: Lesson) {
  const count = (type: string) => lesson.steps.filter((s) => s.type === type).length;
  const parts = [['write', 'written on the board'], ['quiz', 'questions for the class'], ['diagram', 'diagram steps'], ['shape', 'marks and graphs'], ['slide', 'slides'], ['code', 'code'], ['terminal', 'terminals'], ['talk', 'talks']]
    .map(([type, label]) => [count(type), label] as const).filter(([n]) => n).map(([n, label]) => `${n} ${label}`);
  const length = lessonLength(lesson), warnings = reviewLesson(lesson);
  lesson.steps.forEach((s, i) => {
    if (s.type === 'write' && (s.text ?? '').split('\n').some((l) => [...l].length > 26)) warnings.push(`Step ${i + 1}: long writing is written small. Keep board writing short and say the rest.`);
    if (s.type === 'slide' && ((s.bullets?.length ?? 0) > 5 || (s.bullets ?? []).some((b) => b.length > 60))) warnings.push(`Step ${i + 1}: a busy slide. Up to 5 short points read best.`);
    if ((s.say?.length ?? 0) > 450) warnings.push(`Step ${i + 1}: a long speech (about ${Math.round((s.say!.split(/\s+/).length * 0.36))} seconds) over one step. Splitting it keeps the board moving.`);
    if (s.type !== 'talk' && s.type !== 'clear' && s.type !== 'shape' && !s.say?.trim()) warnings.push(`Step ${i + 1}: the teacher says nothing here.`);
  });
  if (length < 30) warnings.push('Under half a minute long.');
  return {
    headline: `${lesson.title} · ${fmt(length)}`,
    facts: [`${lesson.steps.length} steps: ${parts.join(', ')}`, `${LESSON_SETS[lesson.set]?.label ?? lesson.set}, ${lesson.board.kind}`, `${(lesson.teacher.preset ?? 'The Doctor').replace(/^The /, '')}, voice ${lesson.voice}`, ...(lesson.student ? [`Student: ${(lesson.student.preset ?? 'a character of your own').replace(/^The /, '')}, voice ${lesson.student.voice}, ${lesson.steps.filter((s) => s.by === 'student').length} lines`] : []), 'Check facts, figures and spelling before you share it'],
    // In step order, the first eight.
    warnings: warnings.sort((a, b) => (Number(a.match(/^Step (\d+)/)?.[1]) || 1e9) - (Number(b.match(/^Step (\d+)/)?.[1]) || 1e9)).slice(0, 8),
  };
}

