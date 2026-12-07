/**
 * Checks Ara Educate's lesson format without a browser: every template opens, plays clean (nothing written over
 * anything else) and keeps to the published schema; the schema knows every field Educate reads; the guide for AI
 * assistants offers only what Educate can do; and what an assistant writes is checked and fixed as Assist does.
 *   npx tsx scripts/educate-check.ts
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LESSON_SETS, STEP_FIELDS, newLesson, compileLesson, lessonLength, parseLesson, reviewLesson } from '../src/educate/lesson';
import { lessonSchema } from '../src/educate/schema';
import { TEMPLATES } from '../src/educate/templates';
import { describeLesson, lessonGuide, parseAssistLesson } from '../src/educate/guide';
import { BOARD_H, BOARD_W, DEFAULT_INK, ERASER, SHAPES, boardSurface, graphemes, inkOn } from '../src/studio/board';
import { layoutWrite } from '../src/studio/maths';
import { durationOf, parseProject } from '../src/studio/project';
import { captionsSrt, chaptersText, lessonChapters, thumbnailProject, thumbnailTime } from '../src/educate/youtube';
import { stepTimes } from '../src/educate/lesson';
import { layoutDiagram, parseTree } from '../src/studio/diagrams';

type Schema = Record<string, any>;
/** Enough of JSON Schema for the lesson schema: types, const, enum, lengths, counts, ranges, patterns, properties. */
function validate(value: unknown, schema: Schema, at = 'lesson'): string[] {
  const problems: string[] = [];
  if ('const' in schema && value !== schema.const) problems.push(`${at}: should be ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) problems.push(`${at}: ${JSON.stringify(value)} isn't one of the choices`);
  const type = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value === 'number' && Number.isInteger(value) && schema.type === 'integer' ? 'integer' : typeof value;
  if (schema.type && schema.type !== type && !(schema.type === 'number' && type === 'number')) problems.push(`${at}: should be ${schema.type}`);
  if (typeof value === 'string') {
    if (schema.maxLength !== undefined && value.length > schema.maxLength) problems.push(`${at}: longer than ${schema.maxLength}`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) problems.push(`${at}: doesn't match ${schema.pattern}`);
  }
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) problems.push(`${at}: below ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) problems.push(`${at}: above ${schema.maximum}`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) problems.push(`${at}: fewer than ${schema.minItems}`);
    if (schema.maxItems !== undefined && value.length > schema.maxItems) problems.push(`${at}: more than ${schema.maxItems}`);
    if (schema.items) value.forEach((v, i) => problems.push(...validate(v, schema.items, `${at}[${i}]`)));
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const k of schema.required ?? []) if (!(k in value)) problems.push(`${at}: needs ${k}`);
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined) continue;
      if (schema.properties?.[k]) problems.push(...validate(v, schema.properties[k], `${at}.${k}`));
      else if (schema.additionalProperties === false) problems.push(`${at}: ${k} isn't a field`);
      else if (typeof schema.additionalProperties === 'object') problems.push(...validate(v, schema.additionalProperties, `${at}.${k}`));
    }
  }
  return problems;
}

const schema: Schema = lessonSchema(), step = schema.properties.steps.items;
// The schema knows every field Educate reads, top level and step.
assert.deepEqual(Object.keys(step.properties).sort(), [...STEP_FIELDS].sort(), 'step fields in the schema match Educate\'s');
for (const k of ['kind', 'version', 'title', 'set', 'board', 'teacher', 'voice', 'captions', 'aspect', 'view', 'steps', 'images']) assert.ok(schema.properties[k], `schema has ${k}`);
console.log('OK the schema covers every field Educate reads');

// Every template opens, keeps to the schema, plays clean and fits the time.
for (const t of TEMPLATES) {
  assert.deepEqual(validate(t.lesson, schema), [], `${t.id} keeps to the schema`);
  const lesson = parseLesson(JSON.stringify(t.lesson));
  compileLesson(lesson);
  assert.deepEqual(reviewLesson(lesson), [], `${t.id} has nothing written over anything else`);
  assert.deepEqual(describeLesson(lesson).warnings, [], `${t.id} has nothing worth a look`);
  const length = lessonLength(lesson);
  assert.ok(length > 30 && length < 600, `${t.id} runs ${length}s`);
}
console.log(`OK ${TEMPLATES.length} templates open, keep to the schema and play clean`);
assert.ok(TEMPLATES.some((t) => t.id === 'masterclass' && lessonLength(t.lesson) > 240), 'the masterclass runs about five minutes');

// The guide offers what Educate has, and holds the brief and a lesson to revise.
const guide = lessonGuide('Photosynthesis for 12-year-olds', TEMPLATES[1].lesson);
assert.match(guide, /Photosynthesis for 12-year-olds/);assert.match(guide, /REVISE THIS LESSON/);
for (const set of Object.keys(LESSON_SETS)) assert.ok(guide.includes(`"${set}"`), `the guide offers ${set}`);
for (const shape of SHAPES) assert.ok(guide.includes(shape), `the guide explains ${shape}`);
assert.doesNotMatch(guide, /"type":"image"/, 'the guide doesn\'t ask for images');
console.log('OK the guide offers what Educate has');

// What an assistant writes: checked, its voice suited to the teacher, its mistakes named.
const written = parseAssistLesson(JSON.stringify({ ...TEMPLATES[1].lesson, teacher: { preset: 'The Nurse' }, voice: 'M2' }));
assert.match(written.voice, /^F[12]$/, 'a woman teacher gets a woman\'s voice');
assert.throws(() => parseAssistLesson(JSON.stringify({ title: 'A film', actors: [] })), /ara-lesson/);
assert.throws(() => parseAssistLesson(JSON.stringify({ ...TEMPLATES[1].lesson, steps: [{ type: 'image', image: 'x' }] })), /image steps/);
assert.throws(() => parseAssistLesson(JSON.stringify({ ...TEMPLATES[1].lesson, teacher: { preset: 'The Nobody' } })), /preset/);
const crowded = { ...TEMPLATES[1].lesson, steps: Array.from({ length: 14 }, (_, i) => ({ type: 'write', text: `Line ${i + 1}`, say: 'A line.' })) };
assert.match(describeLesson(parseAssistLesson(JSON.stringify(crowded))).warnings.join('\n'), /Step 13: the board is full/);
const long = { ...TEMPLATES[1].lesson, steps: [{ type: 'talk', say: 'Long. '.repeat(400).slice(0, 590) }, ...Array.from({ length: 70 }, () => ({ type: 'talk', say: 'And again, a little more about this, at some length, so it keeps on going for quite a while. '.repeat(6) }))] };
assert.throws(() => parseAssistLesson(JSON.stringify(long)), /10 minutes/, 'a lesson over 10 minutes is refused');
console.log('OK assistant lessons checked, voices suited, mistakes named, the board and time limits kept');
// The example in the docs is a lesson that keeps to the schema and opens.
const docs = readFileSync(new URL('../docs/educate.md', import.meta.url), 'utf8'), example = JSON.parse(/```json\n([^]*?)\n```/.exec(docs)![1]);
assert.deepEqual(validate(example, schema), [], 'the docs example keeps to the schema');
assert.equal(example.$schema, 'https://ara3dgen.com/schemas/educate-lesson.v1.json');
compileLesson(parseLesson(JSON.stringify(example)));
console.log('OK the docs example opens');

// For YouTube: captions timed to the voice, in caption-sized pieces; chapters YouTube accepts; a thumbnail moment.
const tpl = (id: string) => parseLesson(JSON.stringify(TEMPLATES.find((t) => t.id === id)!.lesson));
const equation = tpl('equation'), solved = compileLesson(equation), srt = captionsSrt(solved);
const cues = srt.trim().split('\n\n').map((block) => block.split('\n'));
const seconds = (t: string) => { const [h, m, rest] = t.split(':');const [sec, ms] = rest.split(',');return +h * 3600 + +m * 60 + +sec + +ms / 1000; };
let last = 0;
cues.forEach(([n, time, ...text], i) => {
  assert.equal(n, String(i + 1), 'captions are numbered in order');
  const [from, to] = time.split(' --> ').map(seconds);
  assert.ok(from >= last - 1e-3 && to > from, `caption ${n} follows the one before and has a length`);last = to;
  assert.ok(text.length >= 1 && text.length <= 2 && text.join(' ').length <= 84, `caption ${n} is one or two short lines`);
});
const lines = solved.audio.speech;
assert.equal(seconds(cues[0][1].split(' --> ')[0]), +lines[0].start.toFixed(3), 'the first caption starts with the first words');
assert.ok(Math.abs(seconds(cues.at(-1)![1].split(' --> ')[1]) - (lines.at(-1)!.start + lines.at(-1)!.duration)) < 0.01, 'the last caption ends with the last words');
assert.equal(cues.map((c) => c.slice(2).join(' ')).join(' ').replace(/\s+/g, ' '), lines.map((l) => l.text.trim()).join(' ').replace(/\s+/g, ' '), 'the captions say every word, once');
const shortOne = lessonChapters(equation, stepTimes, durationOf(solved));
assert.equal(shortOne.chapters.length, 0, 'a short lesson has no chapters');assert.ok(shortOne.reason, 'and says why');
const tour = tpl('masterclass'), toured = compileLesson(tour), marked = lessonChapters(tour, stepTimes, durationOf(toured));
assert.deepEqual(marked.chapters.map((c) => c.title), ['Welcome', 'The character builder', 'Ara 3D Studio', 'Ara Play', 'Bring your own', 'For developers', 'Ara Educate', 'Recap'], 'marked chapters, in order');
assert.equal(marked.chapters[0].at, 0, 'the first chapter starts the video');
marked.chapters.forEach((c, i) => assert.ok((marked.chapters[i + 1]?.at ?? durationOf(toured)) - c.at >= 10, `chapter ${c.title} lasts ten seconds or more`));
assert.match(chaptersText(marked.chapters), /^0:00 Welcome\n\d:\d\d The character builder/, 'chapters read as YouTube expects');
const unmarked = { ...tour, steps: tour.steps.map(({ chapter: _, ...s }) => s) }, worked = lessonChapters(unmarked, (compileLesson(unmarked), stepTimes), durationOf(toured));
assert.ok(worked.chapters.length >= 3 && worked.chapters[0].title === 'Introduction', 'without marks, chapters come from the lesson');
const moment = thumbnailTime(solved);
assert.ok(moment > lines.at(-2)!.start && moment < durationOf(solved), 'the thumbnail shows the board once it is full');
const still = thumbnailProject(solved);
assert.equal(still.texts.length, 0, 'the thumbnail has no captions');
assert.equal(still.shots.length, 1, 'the thumbnail has one camera, on the room');assert.equal(still.shots[0].target, 'all');
console.log('OK captions, chapters and a thumbnail moment for YouTube');

// A quiz: the question written and asked, a countdown while the class thinks, then the answer in green and ticked.
const fractions = tpl('fractions'), taught = compileLesson(fractions), quizStep = fractions.steps.find((st) => st.type === 'quiz')!, quizTime = stepTimes.get(quizStep.id)!;
const board = taught.boards!.find((b) => b.id === 'board')!, byId = (id: string) => board.items.find((it) => it.id === id)!;
const question = byId(quizStep.id), timer = byId(`${quizStep.id}-timer`), answer = byId(`${quizStep.id}-answer`), tick = byId(`${quizStep.id}-tick`);
assert.ok(question.type === 'write' && timer.type === 'timer' && answer.type === 'write' && tick.type === 'shape', 'a quiz writes its question, counts down, writes its answer and ticks it');
const asked = taught.audio.speech.find((l) => l.id === `say-${quizStep.id}`)!;
assert.ok(timer.start >= question.start + question.duration && timer.start >= asked.start + asked.duration - 0.01, 'the countdown starts once the question is written and asked');
assert.equal(timer.duration, 5, 'five seconds to think, unless the lesson says otherwise');
assert.ok(Math.abs(answer.start - (timer.start + timer.duration)) < 1e-6 && answer.type === 'write' && answer.color === '#1e8a3a', 'the answer is written in green when the countdown ends');
assert.ok(tick.start >= answer.start + answer.duration - 1e-6 && tick.start + tick.duration <= quizTime.end + 1e-6, 'then ticked, within the step');
assert.ok(answer.type === 'write' && question.type === 'write' && answer.y > question.y, 'the answer goes under the question');
const teacher = taught.actors[0];let beatAt = 0;const during = teacher.beats.filter((b) => { const from = beatAt;beatAt += b.duration;return from < timer.start + timer.duration - 0.1 && beatAt > timer.start + 0.1; });
assert.ok(during.every((b) => b.clip === 'idle'), 'the teacher waits with the class during the countdown');
assert.throws(() => parseLesson(JSON.stringify({ ...fractions, steps: [{ id: 'q', type: 'quiz', text: '2 + 2' }] })), /answer/, 'a quiz needs its answer');
assert.throws(() => parseLesson(JSON.stringify({ ...fractions, steps: [{ id: 'q', type: 'quiz', text: '2 + 2', answer: '4', wait: 90 }] })), /wait/, 'thinking time is up to 30 seconds');
console.log('OK quizzes: question, countdown, answer and tick, with the teacher waiting');

// Diagrams: drawn once, then changed in place by the diagram steps after them, the teacher pointing as they change.
const search = tpl('search'), searched = compileLesson(search), drawn = searched.boards!.find((b) => b.id === 'board')!.items.filter((it) => it.type === 'diagram');
assert.equal(drawn.length, 4, 'four diagram steps make four diagram items');
assert.ok(drawn[0].type === 'diagram' && !drawn[0].from && !drawn[0].replaces, 'the first is drawn anew');
drawn.slice(1).forEach((it, n) => {
  const prev = drawn[n];
  assert.ok(it.type === 'diagram' && prev.type === 'diagram' && it.replaces === prev.id && it.from?.pointers === prev.pointers && it.x === prev.x && it.y === prev.y && it.size === prev.size, `change ${n + 1} turns the diagram before it into this one, in place`);
});
const searchTeacher = searched.actors[0];let tt = 0;
const pointsAt = (time: number) => { tt = 0;for (const b of searchTeacher.beats) { if (time < tt + b.duration) return b.clip;tt += b.duration; }return ''; };
const change = drawn[1];assert.equal(pointsAt(change.start + 0.3), 'talk', 'the teacher talks to the class beside the diagram as it changes');
assert.equal(pointsAt(drawn[0].start + 0.3), 'board_write', 'and draws it the first time');
const stacked = compileLesson(tpl('stack')).boards!.find((b) => b.id === 'board')!.items.filter((it) => it.type === 'diagram');
assert.ok(stacked.every((it) => it.type === 'diagram' && it.rows === 3), 'a stack keeps room for its tallest');
const bottomFirst = layoutDiagram({ kind: 'stack', text: '5', rows: 3 }).nodes[0], bottomLater = layoutDiagram({ kind: 'stack', text: '5, 8, 3', rows: 3 }).nodes[0];
assert.equal(bottomFirst.y, bottomLater.y, 'so its bottom stays put as it grows');
const tree = layoutDiagram({ kind: 'tree', text: '8(3(1, 6), 10(, 14))', highlight: '6' });
assert.equal(tree.nodes.length, 6);assert.equal(tree.edges.length, 5, 'a tree joins each node to its children');
const node = (v: string) => tree.nodes.find((n) => n.label === v)!;
assert.ok(node('8').y < node('3').y && node('3').x < node('8').x && node('10').x > node('8').x && node('6').lit, 'left children to the left, right to the right, below their parent');
assert.ok(parseTree('8(, 10)')!.right?.value === '10' && !parseTree('8(, 10)')!.left, 'an empty place is no child');
assert.throws(() => parseLesson(JSON.stringify({ ...search, steps: [{ id: 'd', type: 'diagram', diagram: 'tree', text: '8(3' }] })), /brackets/, 'a tree with unmatched brackets is explained');
assert.throws(() => parseLesson(JSON.stringify({ ...search, steps: [{ id: 'd', type: 'diagram', diagram: 'graph', text: '1' }] })), /diagram is/, 'only known diagrams');
const arr = layoutDiagram({ kind: 'array', text: '4, 9, 2', pointers: 'i=1', highlight: '[2]' });
assert.ok(arr.pointers[0].toX === arr.slots[1].x + arr.slots[1].w / 2 && arr.slots[2].lit && arr.nodes[2].lit, 'pointers point at positions; [2] lights cell 2');
const dup = layoutDiagram({ kind: 'array', text: '7, 7' });assert.notEqual(dup.nodes[0].key, dup.nodes[1].key, 'the same value twice is told apart');
console.log('OK diagrams: drawn, changed in place, stacks grow upward, trees and pointers laid out');

// A student: their own place, voice and shots; the teacher listens and answers towards them.
const loops = tpl('loops'), talked = compileLesson(loops);
assert.deepEqual(talked.actors.map((a) => a.id), ['teacher', 'student'], 'a lesson with a student has two people');
const theirs = talked.audio.speech.filter((l) => l.actor === 'student'), ownLines = loops.steps.filter((st) => st.by === 'student');
assert.equal(theirs.length, ownLines.length, 'the student says their own lines');
assert.ok(theirs.every((l) => l.voice === loops.student!.voice) && loops.student!.voice !== loops.voice, 'in their own voice, not the teacher\'s');
const pupil = talked.actors[1], end = (beats: { duration: number }[]) => beats.reduce((sum, b) => sum + b.duration, 0);
assert.ok(Math.abs(end(pupil.beats) - end(talked.actors[0].beats)) < 0.01, 'the student is there for the whole lesson');
const clipAt = (beats: { clip: string; duration: number }[], t: number) => { let from = 0;for (const b of beats) { if (t < from + b.duration) return b.clip;from += b.duration; }return beats.at(-1)?.clip; };
for (const line of theirs) {
  const mid = line.start + line.duration / 2;
  assert.equal(clipAt(pupil.beats, mid), 'talk', 'the student talks while they speak');
  assert.equal(clipAt(talked.actors[0].beats, mid), 'idle', 'and the teacher listens');
  let from = 0;const shot = talked.shots.find((c) => { const hit = mid >= from && mid < from + c.duration;from += c.duration;return hit; })!;
  assert.equal(shot.target, 'student', 'the camera is on the student as they speak');
}
const board0 = talked.boards![0].place as { x: number; z: number }, gap = Math.hypot(pupil.x - board0.x, pupil.z - board0.z);
assert.ok(gap > 1.2 && pupil.x < board0.x, 'the student stands out in the room, left of the board');
assert.throws(() => parseLesson(JSON.stringify({ ...loops, student: undefined })), /no student/, 'a student\'s line needs a student');
assert.throws(() => parseLesson(JSON.stringify({ ...loops, steps: [{ id: 'w', type: 'write', text: 'x', by: 'student' }] })), /talk step/, 'the student only talks');
const fixed = parseAssistLesson(JSON.stringify({ ...loops, student: { preset: 'The Schoolboy', voice: loops.voice } }));
assert.ok(fixed.student!.voice[0] === 'M' && fixed.student!.voice !== fixed.voice, 'an assistant\'s student gets a voice of their own');
console.log('OK a student: their own lines, voice and shots, with the teacher listening');
// Wiping and pointing: the teacher goes to the writing and wipes it all with an eraser, row by row; a clear board isn't
// wiped; pointing turns towards what's pointed at.
const wiping = parseLesson(JSON.stringify({ ...TEMPLATES[1].lesson, board: { kind: 'chalkboard', font: 'kalam' }, steps: [
  ...['Forces', 'F = m × a', 'push · pull · gravity', 'friction slows things', 'mass in kilograms', 'acceleration in m/s^2', 'weight = m × g'].map((text, i) => ({ id: `w${i}`, type: 'write', text })),
  { id: 'p', type: 'point', say: 'This one.' }, { id: 'c1', type: 'clear', say: 'Let me wipe the board.' }, { id: 'c2', type: 'clear', say: 'It is clear already.' }, { id: 'n', type: 'write', text: 'Newton' }, { id: 'c3', type: 'clear' }] }));
const wiped = compileLesson(wiping), chalk = wiped.boards![0], clears = chalk.items.filter((it) => it.type === 'clear');
assert.equal(clears.length, 3, 'every wipe is on the board');
const [full, empty, one] = clears as Extract<typeof chalk.items[number], { type: 'clear' }>[];
assert.ok(full.wipes && full.wipes.length === 2, 'a full board is wiped a half at a time');
assert.ok(!empty.wipes && empty.duration === 0, 'a board that is clear already is not wiped');
assert.ok(one.wipes?.length === 1 && one.duration < 1, 'one word is one quick wipe');
const { height: chalkH } = boardSurface(chalk);
for (const it of chalk.items.filter((it) => it.type === 'write' && it.start < full.start)) {
  if (it.type !== 'write') continue;
  const l = layoutWrite(it.text), box = [it.x, it.y, it.x + (l.w * it.size) / BOARD_W, it.y + (l.h * it.size) / BOARD_H];
  const covers = full.wipes!.some((w) => { const across = (ERASER.w / ERASER.h) * (w.band / 2) * (BOARD_H / BOARD_W) * 2;return box[0] >= Math.min(w.x0, w.x1) - across / 2 - 1e-6 && box[2] <= Math.max(w.x0, w.x1) + across / 2 + 1e-6 && box[1] >= w.y0 - w.band / 2 - 1e-6 && box[3] <= w.y1 + w.band / 2 + 1e-6; });
  assert.ok(covers, `the eraser goes over "${it.text}"`);
}
for (const w of full.wipes!) assert.ok(w.strokes < 2 || (w.y1 - w.y0) / (w.strokes - 1) <= w.band, 'the eraser\'s rows overlap, leaving nothing between them');
assert.ok(Math.abs(full.wipes![0].band * chalkH - ERASER.h) < 1e-6, 'a row is as high as the eraser');
const wiper = wiped.actors[0];let wt = 0;
const beatsDuring = (a: number, b: number) => wiper.beats.filter((bt) => { const from = wt;wt += bt.duration;const hit = from < b - 0.05 && wt > a + 0.05;return hit; });
for (const w of [...full.wipes!, ...one.wipes!]) { wt = 0;assert.ok(beatsDuring(w.start, w.start + w.duration).every((bt) => bt.clip === 'board_write'), 'the teacher wipes while the eraser moves'); }
wt = 0;const pointing = wiper.beats.find((bt) => bt.clip === 'board_point')!;
assert.ok(pointing.face !== undefined && pointing.face < -20 && pointing.face > -90, 'pointing, the teacher turns from the class towards what they point at');
assert.ok(parseProject(JSON.stringify(wiped)).boards![0].items.some((it) => it.type === 'clear' && it.wipes?.length === 2), 'wipes are kept in a saved film');
console.log('OK wiping: the teacher wipes what is written, row by row, and points towards it');
// Background music: a library track under the lesson, quiet and ducking under the voices; none by default.
{
  const base = JSON.parse(JSON.stringify(TEMPLATES[0].lesson));
  assert.equal(compileLesson(parseLesson(JSON.stringify(base))).audio.music.track, 'none', 'a lesson has no music unless it asks');
  const withMusic = parseLesson(JSON.stringify({ ...base, music: { track: 'happy-education' } }));
  assert.deepEqual(withMusic.music, { track: 'happy-education', volume: 0.2 }, 'music takes the lesson default volume');
  const film = compileLesson(withMusic).audio.music;
  assert.ok(film.track === 'happy-education' && film.volume === 0.2 && film.ducking && film.fadeIn > 0 && film.fadeOut > 0, 'the film plays the music, ducking under the voices');
  assert.equal(parseProject(JSON.stringify(compileLesson(withMusic))).audio.music.track, 'happy-education', 'the music is kept in a saved film');
  assert.equal(parseLesson(JSON.stringify({ ...base, music: { track: 'none' } })).music, undefined, 'music "none" is no music');
  assert.throws(() => parseLesson(JSON.stringify({ ...base, music: { track: 'kazoo' } })), /music.track/);
  assert.throws(() => parseLesson(JSON.stringify({ ...base, music: { track: 'playful-learning', volume: 2 } })), /volume/);
  assert.ok(JSON.stringify(lessonSchema()).includes('playful-learning') && lessonGuide('').includes('"music"'), 'the schema and the guide offer the music');
  console.log('OK background music: a library track under the lesson, ducking under the voices');
}
// Languages: the free voices speak the lesson's, a line is made again in a new one, and Arabic is laid out from the right.
{
  const base = JSON.parse(JSON.stringify(TEMPLATES[0].lesson));
  assert.equal(parseLesson(JSON.stringify(base)).language, undefined, 'a lesson is in English unless it says');
  const french = parseLesson(JSON.stringify({ ...base, language: 'fr' }));
  assert.equal(compileLesson(french).language, 'fr', 'the film is voiced in the lesson\'s language');
  assert.equal(parseProject(JSON.stringify(compileLesson(french))).language, 'fr', 'a saved film keeps its language');
  assert.throws(() => parseLesson(JSON.stringify({ ...base, language: 'yo' })), /language is one of/);
  const said = french.steps.find((s) => s.say)!, voiced = { [said.id]: { asset: 'a'.repeat(64), duration: 2, text: said.say!.trim(), voice: french.voice } };
  assert.ok(!compileLesson(french, voiced).audio.speech.find((c) => c.id === `say-${said.id}`)?.asset, 'a line voiced in English is made again in French');
  assert.ok(compileLesson(french, { [said.id]: { ...voiced[said.id], lang: 'fr' } }).audio.speech.find((c) => c.id === `say-${said.id}`)?.asset, 'a line voiced in French is kept');
  const arabic = compileLesson(parseLesson(JSON.stringify({ ...base, language: 'ar', steps: [{ type: 'write', text: 'المعادلات' }, { type: 'write', text: 'الحل' }] })));
  const written = arabic.boards![0].items.filter((it) => it.type === 'write') as { align: string; x: number }[];
  assert.ok(written.every((it) => it.align === 'right' && it.x > 0.5), 'Arabic is written right to left, from the right of the board');
  assert.ok(lessonGuide('').includes('"language"') && JSON.stringify(lessonSchema()).includes('"vi"'), 'the guide and schema offer the languages');
  console.log('OK languages: voices in the lesson\'s language, Arabic from the right');
}
// Inks show on their board: dark inks as chalk of their colour on a chalkboard, pale ones as markers on a whiteboard.
{
  const light = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));return (Math.max(r, g, b) + Math.min(r, g, b)) / 510; };
  for (const ink of ['#1f3a93', '#c0262d', '#1e8a3a', '#1b1b1b']) assert.ok(light(inkOn(ink, 'chalkboard')) > 0.6, `${ink} shows on a chalkboard`);
  assert.ok(light(inkOn('#ffe58a', 'whiteboard')) < 0.5, 'pale ink shows on a whiteboard');
  assert.equal(inkOn('#1f3a93', 'whiteboard'), '#1f3a93', 'an ink that shows already is kept');
  assert.equal(inkOn(undefined, 'chalkboard'), DEFAULT_INK.chalkboard);
  assert.deepEqual(graphemes('Việt नमस्ते'), ['V', 'i', 'ệ', 't', ' ', 'न', 'म', 'स्ते'], 'whole letters, accents and joined syllables kept together');
  console.log('OK inks show on their board; letters are written whole');
}
// Props: in every room and with either board, a prop gets a clear spot, beside the board where there's room (on the
// left unless the student stands there), and the lesson carries it into the scene.
{
  const { propSpots } = await import('../src/studio/prop-spots');
  const { boardSideSpots } = await import('../src/educate/lesson');
  const newLessonFor = (kind: 'whiteboard' | 'chalkboard', set: string, student: boolean) => {
    const lesson = newLesson(kind);lesson.set = set as typeof lesson.set;
    if (student) lesson.student = { preset: 'The Schoolboy', voice: lesson.voice };
    return lesson;
  };
  let besideBoard = 0;
  for (const kind of ['whiteboard', 'chalkboard'] as const) for (const student of [false, true]) for (const set of Object.keys(LESSON_SETS)) {
    const lesson = newLessonFor(kind, set, student), project = compileLesson(lesson);
    const spots = propSpots({ template: project.template, actors: project.actors }, 'christmas-tree', undefined, boardSideSpots(lesson, 0.62));
    assert.ok(spots.length, `${set} ${kind}: somewhere clear for a tree`);
    assert.equal(new Set(spots.map((s) => s.id)).size, spots.length, 'each spot once');
    if (spots[0].id.startsWith('board-')) besideBoard++;
    if (!student && spots.some((s) => s.id === 'board-left')) assert.equal(spots[0].id, 'board-left', 'left of the board first');
    lesson.props = [{ id: 'prop-1', kind: 'christmas-tree', x: spots[0].x, z: spots[0].z, yaw: 0 }];
    assert.deepEqual(compileLesson(lesson).props, lesson.props, 'the scene has the prop');
    assert.deepEqual(parseLesson(JSON.stringify(lesson)).props, lesson.props, 'a saved lesson keeps its props');
  }
  assert.ok(besideBoard >= 16, `beside the board in most rooms (${besideBoard} of 20)`);
  console.log(`OK props: a clear spot in every room, beside the board in ${besideBoard} of 20`);
}
console.log('Educate checks passed.');
