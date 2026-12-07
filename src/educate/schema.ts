/**
 * The JSON schema of an Ara Educate lesson file (.ara-lesson.json; published at /schemas/educate-lesson.v1.json), from
 * the same lists Educate checks lessons by. Educate checks more when it opens a lesson (a graph's formula, how long the
 * lesson runs); the schema catches the shape and the names.
 */
import { PRESETS } from '../core/params';
import { BOARD_FONTS, SHAPES } from '../studio/board';
import { CODE_LANGUAGES } from '../studio/code';
import { LESSON_MUSIC_VOLUME, LESSON_SETS, MAX_STEPS, WRITING_BOARDS } from './lesson';
import { MUSIC_TRACKS } from '../studio/audio/tracks';
import { VOICE_LANGUAGES } from '../studio/audio/voices';
import { POSTER_THEMES, WALL_COLOURS } from '../studio/set-decor';
import { MAX_SCENE_PROPS, SCENE_PROP_KINDS, SCENE_PROP_LABELS } from '../studio/scene-props';

export function lessonSchema() {
  const text = (max: number, description?: string) => ({ type: 'string', maxLength: max, ...(description ? { description } : {}) });
  const point = { type: 'array', minItems: 2, maxItems: 2, items: { type: 'number', minimum: 0, maximum: 1 }, description: '[across, down], 0 to 1 of the board.' };
  const region = { type: 'array', minItems: 4, maxItems: 4, items: { type: 'number', minimum: 0, maximum: 1 }, description: '[x, y, width, height], 0 to 1 of the image.' };
  const line = { type: 'integer', minimum: 1, maximum: 40 };
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema', title: 'Ara Educate lesson, version 1',
    description: 'A lesson for Ara Educate: a teacher, a writing board, and steps in order (write, mark, show on the projector screen, point, talk), each with what the teacher says. Educate times it, lays it out and films it.',
    type: 'object', required: ['kind', 'version', 'steps'], additionalProperties: false,
    properties: {
      $schema: { type: 'string', description: 'This schema\'s address, so editors check the file as you type.' },
      kind: { const: 'ara-lesson' }, version: { const: 1 },
      title: text(80),
      set: { enum: Object.keys(LESSON_SETS), default: 'classroom', description: 'Where the lesson happens. The board hangs on the room\'s back wall; in every set but black-box, its walls and posters can be chosen (room).' },
      board: { type: 'object', additionalProperties: false, description: 'The board the teacher writes on. Slides, code and terminals go on a projector screen that comes down for them.', properties: {
        kind: { enum: [...WRITING_BOARDS], default: 'whiteboard' },
        font: { enum: Object.keys(BOARD_FONTS), default: 'kalam', description: 'The handwriting ("sans" is plain type).' },
      } },
      teacher: { type: 'object', additionalProperties: false, properties: {
        preset: { enum: Object.keys(PRESETS), default: 'The Doctor', description: 'An Ara character preset. Carried items, weapons and sunglasses are left off for lessons.' },
        character: { type: 'string', description: 'A character code from the Ara builder (its share link\'s code), instead of a preset.' },
      } },
      student: { type: 'object', required: ['voice'], additionalProperties: false, description: 'A student who asks and answers, standing at the front beside the board. Their lines are talk steps with "by": "student".', properties: {
        preset: { enum: Object.keys(PRESETS), default: 'The Schoolgirl', description: 'An Ara character preset.' },
        character: { type: 'string', description: 'A character code from the Ara builder, instead of a preset.' },
        voice: { type: 'string', description: 'The student\'s voice, as for the teacher: best a different one.' },
      } },
      voice: { type: 'string', default: 'M1', description: 'F1 to F5 (a woman\'s voice), M1 to M5 (a man\'s), made free in the browser; or a provider voice such as gemini/Kore, made with the person\'s own key. A line can start with <laugh> (voices F2, F5, M3) or <breath> (M2, M5).' },
      captions: { type: 'boolean', default: true, description: 'Show what the teacher says as captions.' },
      aspect: { enum: ['landscape', 'portrait'], default: 'landscape' },
      view: { type: 'object', additionalProperties: false, description: 'A turn of the camera added to every shot.', properties: { azimuth: { type: 'number', minimum: -180, maximum: 180 }, elevation: { type: 'number', minimum: -30, maximum: 50 }, zoom: { type: 'number', minimum: 0.5, maximum: 2.5 } } },
      room: { type: 'object', additionalProperties: false, description: `In a set whose room can be chosen (${Object.entries(LESSON_SETS).filter(([, v]) => v?.decor).map(([k]) => k).join(', ')}): its wall colours and the posters on its walls.`, properties: {
        walls: { enum: Object.keys(WALL_COLOURS), description: Object.entries(WALL_COLOURS).map(([k, v]) => `${k}: ${v.label.toLowerCase()}`).join('; ') },
        posters: { enum: Object.keys(POSTER_THEMES), default: 'general', description: 'Posters for a subject: general (learning), maths, science, coding, languages or art.' },
      } },
      props: { type: 'array', maxItems: MAX_SCENE_PROPS, description: 'Props standing in the room for the whole lesson. x and z are metres on the floor (the board is on the far wall, at z about -5.5; x runs across the room, 0 in the middle); keep them clear of the desks and of where the teacher walks along the board.', items: { type: 'object', required: ['kind', 'x', 'z'], additionalProperties: false, properties: {
        id: { type: 'string', pattern: '^[a-zA-Z0-9_-]{1,50}$' },
        kind: { enum: [...SCENE_PROP_KINDS], description: SCENE_PROP_KINDS.map((k) => `${k}: ${SCENE_PROP_LABELS[k].toLowerCase()}`).join('; ') },
        x: { type: 'number' }, z: { type: 'number' }, yaw: { type: 'number', minimum: -180, maximum: 180, default: 0, description: 'Turn, in degrees.' },
      } } },
      language: { enum: VOICE_LANGUAGES.map(([c]) => c), default: 'en', description: `The language the lesson is in (its steps written in it): Ara\'s free voices speak it. ${VOICE_LANGUAGES.map(([c, n]) => `${c}: ${n}`).join(', ')}.` },
      music: { type: 'object', additionalProperties: false, required: ['track'], description: 'Music from Ara\'s library under the whole lesson: quiet, and quieter still while anyone speaks.', properties: {
        track: { enum: MUSIC_TRACKS.filter((t) => t.id !== 'none').map((t) => t.id), description: MUSIC_TRACKS.filter((t) => t.id !== 'none').map((t) => `${t.id}: ${t.description.toLowerCase()}`).join('; ') },
        volume: { type: 'number', minimum: 0, maximum: 1, default: LESSON_MUSIC_VOLUME, description: 'How loud, from 0 to 1. Keep it low (0.1 to 0.3) so the teacher is easy to hear.' },
      } },
      images: { type: 'object', description: 'The images image steps use, by ID, as data: URLs (PNG, JPEG or WebP). Educate writes these when it saves a lesson.', additionalProperties: { type: 'string', pattern: '^data:image/(png|jpeg|webp);base64,' } },
      steps: { type: 'array', minItems: 1, maxItems: MAX_STEPS, items: {
        type: 'object', required: ['type'], additionalProperties: false,
        properties: {
          id: { type: 'string', pattern: '^[a-zA-Z0-9_-]{1,40}$' },
          type: { enum: ['write', 'quiz', 'diagram', 'shape', 'slide', 'code', 'terminal', 'image', 'clear', 'point', 'talk'] },
          by: { const: 'student', description: 'talk: the student says this line (the lesson needs a student).' },
          say: text(600, 'What the teacher says during the step (the student, on a talk step with "by": "student"), written as it\'s said aloud.'),
          chapter: text(100, 'Starts a chapter of the video with this title, for YouTube\'s chapters. Left out on every step, chapters are worked out from the lesson.'),
          pause: { type: 'number', minimum: 0, maximum: 10, description: 'Seconds to wait after the step (default 0.4).' },
          text: text(6000, 'write: the handwriting (short lines, \\n between them); code: the code; terminal: lines, commands starting with "$ ".'),
          diagram: { enum: ['array', 'stack', 'queue', 'list', 'tree'], description: 'diagram: which kind (default array); its values go in text.' },
          highlight: text(200, 'diagram: values to light up, separated by commas; [2] is the cell at position 2 of an array.'),
          pointers: text(200, 'diagram (array or list): named arrows, like i=0, j=3: a position in an array, a value in a list.'),
          answer: text(200, 'quiz: the answer, written in green and ticked after the countdown.'),
          wait: { type: 'number', minimum: 2, maximum: 30, description: 'quiz: seconds the countdown runs while the class thinks (default 5).' },
          size: { type: 'number', minimum: 24, maximum: 160, description: 'write: the writing\'s size (left out, it\'s sized to read well and fit).' },
          color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'write or shape: the ink.' },
          shape: { enum: [...SHAPES], description: 'shape: underline, circle, box, tick and cross mark the writing before it; line and arrow go from/to; axes and graph draw a plot.' },
          from: point, to: point,
          fn: text(200, 'graph: a formula in x, such as 2*x+1 or sin(x).'),
          range: { type: 'array', minItems: 4, maxItems: 4, items: { type: 'number' }, description: 'graph: [xMin, xMax, yMin, yMax].' },
          title: text(120, 'slide: its title.'),
          bullets: { type: 'array', maxItems: 8, items: text(160), description: 'slide: its points, shown one by one.' },
          lang: { enum: [...CODE_LANGUAGES], description: 'code: the language, for its colours.' },
          fileName: text(60, 'code: the name on the editor\'s tab.'),
          highlights: { type: 'array', maxItems: 40, items: { type: 'object', required: ['from'], additionalProperties: false, properties: { from: line, to: line, at: { type: 'number', minimum: 0, description: 'Seconds after the code is typed.' } } } },
          errors: { type: 'array', maxItems: 40, items: { type: 'object', required: ['line'], additionalProperties: false, properties: { line, message: text(80), fix: text(200, 'The line, corrected: retyped a moment later.') } } },
          before: text(6000, 'code: the code before a change; the step then shows the change to its text.'),
          image: { type: 'string', pattern: '^[a-zA-Z0-9_-]{1,64}$', description: 'image: the image\'s ID (in images).' },
          on: { enum: ['board', 'projector'], description: 'image: where it shows (the projector screen unless "board").' },
          focus: { type: 'array', maxItems: 12, items: { type: 'object', required: ['kind'], additionalProperties: false, properties: { kind: { enum: ['zoom', 'highlight', 'all'] }, region } }, description: 'image: zooms and highlights, in order; "all" zooms back out.' },
          x: { type: 'number', minimum: 0, maximum: 1 }, y: { type: 'number', minimum: 0, maximum: 1 },
        },
      } },
    },
  };
}
