/**
 * Checks code animation clips without a browser: at every size, each window and terminal sits inside the frame with
 * room round it, the code fits its window, an error's message doesn't cover its line, steps run in order, and
 * unfinished steps are named.
 *   npx tsx scripts/clip-check.ts
 */
import assert from 'node:assert/strict';
import { CLIP_ASPECTS, checkClip, clipShift, compileClip, type ClipAspect, type ClipStep } from '../src/tools/clip/compile';
import type { CodeItem, TerminalItem } from '../src/studio/code';
import type { DiagramItem, ShapeItem, WriteItem } from '../src/studio/board';
import { layoutWrite } from '../src/studio/maths';
import { layoutDiagram } from '../src/studio/diagrams';
import { VoiceOver, clipCaptions, voiceTrack } from '../src/tools/clip/voice';

const average = 'function average(numbers) {\n  let total = 0;\n  for (const n of numbers) total += n;\n  return total / numbers.lenght;\n}\n\nconsole.log(average([3, 5, 7]));';
const CLIPS: Record<string, ClipStep[]> = {
  bug: [{ type: 'code', text: average, title: 'average.js' }, { type: 'highlight', from: 3 }, { type: 'error', line: 4, message: 'lenght is not a property', fix: '  return total / numbers.length;' }, { type: 'terminal', text: '$ node average.js\n5' }],
  change: [{ type: 'code', lang: 'python', text: 'def greet(name):\n    print(f"Hello, {name}!")\n\ngreet("Ada")' }, { type: 'terminal', text: '$ python greet.py\nHello, Ada!' },
    { type: 'change', text: 'def greet(name, times=1):\n    for _ in range(times):\n        print(f"Hello, {name}!")\n\ngreet("Ada", 2)' }, { type: 'terminal', text: '$ python greet.py\nHello, Ada!\nHello, Ada!' }, { type: 'terminal', text: '$ python -V\nPython 3.13.1' }],
  long: [{ type: 'code', lang: 'sql', text: Array.from({ length: 30 }, (_, i) => `SELECT column_${i}, other_column_${i} FROM a_fairly_long_table_name_${i} WHERE id = ${i};`).join('\n') }, { type: 'error', line: 30, message: 'a long message about what went wrong on this line' }],
  snippets: [{ type: 'code', text: 'let a = 1;' }, { type: 'code', lang: 'html', text: '<p class="note">Hi</p>' }, { type: 'highlight', from: 1 }],
};

let checked = 0;
for (const [name, steps] of Object.entries(CLIPS)) {
  for (const aspect of Object.keys(CLIP_ASPECTS) as ClipAspect[]) {
    const clip = { steps, aspect, speed: 1, pause: 1 }, label = `${name} ${aspect}`;
    assert.deepEqual(checkClip(clip), [], label);
    const c = compileClip(clip);
    assert.equal(c.steps.length, steps.length, label);
    c.steps.forEach((s, i) => { assert.ok(s.end > s.start, `${label} step ${i + 1}`);if (i) assert.ok(s.start >= c.steps[i - 1].end - 1e-9, `${label} step ${i + 1} order`); });
    assert.ok(c.length >= c.steps[c.steps.length - 1].end && c.length <= 180, label);
    for (const item of c.board.items) {
      if (item.type !== 'code' && item.type !== 'terminal') continue;
      const it = item as CodeItem | TerminalItem, size = it.size;
      // Its height, as drawCode and drawTerminal draw it, at its tallest.
      const rows = Math.max(...[it.text, ...(it.type === 'code' && it.diff ? [it.diff.from] : [])].map((t) => t.split('\n').length));
      const h = (it.type === 'code' ? 3.7 + rows * 1.55 : 3.2 + rows * 1.5) * size / c.height;
      for (const t of [it.start, it.start + 0.6, it.start + it.duration + 2]) {
        const y = it.y + clipShift(c, t);
        assert.ok(it.x >= 0.05 && it.x + it.width <= 0.95, `${label} ${it.id} across: ${it.x}–${it.x + it.width}`);
        assert.ok(y >= 0.05 && y + h <= 0.97, `${label} ${it.id} down at ${t.toFixed(1)}: ${y.toFixed(3)}–${(y + h).toFixed(3)}`);
      }
      // The longest line fits in the window (monospaced, 0.6 of the size a letter, beside the line numbers).
      if (it.type === 'code') {
        const longest = Math.max(...it.text.split('\n').map((l) => l.length));
        assert.ok((longest * 0.6 + 4.6) * size <= it.width * c.width + 1, `${label} ${it.id}: code wider than its window`);
        // A message beside its line ends inside the window, clear of the line.
        if (it.messages !== 'below') for (const e of it.errors) if (e.message) {
          const line: string = it.text.split('\n')[e.line - 1];
          assert.ok((line.length * 0.6 + 1 + e.message.length * 0.468 + 0.94 + 4.6) * size <= it.width * c.width + 1, `${label} ${it.id}: message over its line`);
        }
      }
      assert.ok(size >= 14, `${label} ${it.id}: text too small (${size})`);
    }
    checked++;
  }
}
// The page's narrow frames put messages under the window rather than shrink the code.
assert.equal((compileClip({ steps: CLIPS.bug, aspect: '9:16', speed: 1, pause: 1 }).board.items.find((i) => i.type === 'code') as CodeItem).messages, 'below');
assert.equal((compileClip({ steps: CLIPS.bug, aspect: '16:9', speed: 1, pause: 1 }).board.items.find((i) => i.type === 'code') as CodeItem).messages, undefined);
// A faster clip is shorter.
assert.ok(compileClip({ steps: CLIPS.bug, aspect: '16:9', speed: 2, pause: 1 }).length < compileClip({ steps: CLIPS.bug, aspect: '16:9', speed: 1, pause: 1 }).length);
// Unfinished steps are named.
const notes = (steps: ClipStep[]) => checkClip({ steps, aspect: '16:9', speed: 1, pause: 1 });
assert.deepEqual(notes([]), ['Add some code to begin.']);
assert.match(notes([{ type: 'code', text: 'a' }, { type: 'highlight', from: 3 }]).join(), /Step 2: highlight lines between 1 and 1/);
assert.match(notes([{ type: 'code', text: 'a' }, { type: 'error', line: 0 }]).join(), /Step 2: the error's line/);
assert.match(notes([{ type: 'code', text: ' ' }]).join(), /Step 1: the code is empty/);
assert.match(notes([{ type: 'terminal', text: '$ ls' }]).join(), /starts with code/);

// Board clips: writing, maths, marks and diagrams down the middle of the frame, page by page, each clear of the next.
const ARRAY = '1, 3, 5, 7, 9, 11, 13';
const BOARDS: Record<string, ClipStep[]> = {
  search: [{ type: 'write', text: 'Binary search' }, { type: 'mark', shape: 'underline' }, { type: 'diagram', kind: 'array', text: ARRAY, pointers: 'lo=0, hi=6' },
    { type: 'diagram', kind: 'array', text: ARRAY, highlight: '[3]', pointers: 'lo=0, mid=3, hi=6' }, { type: 'diagram', kind: 'array', text: ARRAY, highlight: '9', pointers: 'lo=4, hi=4' },
    { type: 'write', text: 'Found 9 in 3 steps' }, { type: 'mark', shape: 'tick' }, { type: 'wipe' },
    { type: 'write', text: 'At most log_2(n) + 1 steps' }, { type: 'write', text: 'n = 1000 → 10 steps\nx^2 + 3/8 = √(y+1)' }, { type: 'mark', shape: 'box' },
    { type: 'diagram', kind: 'tree', text: '8(3(1, 6), 10(, 14))', highlight: '6' }],
  full: [...Array.from({ length: 6 }, (_, i): ClipStep => ({ type: 'write', text: `A fairly long line of writing, number ${i + 1}` })), { type: 'diagram', kind: 'stack', text: '1, 2, 3, 4, 5, 6' }, { type: 'diagram', kind: 'stack', text: '1, 2, 3, 4, 5, 6, 7, 8' }],
};
for (const [name, steps] of Object.entries(BOARDS)) {
  for (const aspect of Object.keys(CLIP_ASPECTS) as ClipAspect[]) {
    const clip = { kind: 'board' as const, board: 'whiteboard' as const, font: 'kalam' as const, steps, aspect, speed: 1, pause: 1 }, label = `board ${name} ${aspect}`;
    assert.deepEqual(checkClip(clip), [], label);
    const c = compileClip(clip), H = c.height;
    assert.equal(c.steps.length, steps.length, label);
    // Each page's boxes, top to bottom, inside the frame and clear of each other (a diagram's changes share its box).
    let page: { id: string; y: number; h: number; x: number; w: number }[] = [];
    const finish = () => {
      page.sort((p, q) => p.y - q.y);
      page.forEach((p, i) => {
        assert.ok(p.x >= 0.04 && p.x + p.w <= 0.96 && p.y >= 0.04 && p.y + p.h <= 0.96, `${label} ${p.id} outside the frame: ${JSON.stringify(p)}`);
        if (i) assert.ok(p.y >= page[i - 1].y + page[i - 1].h - 1e-6, `${label} ${p.id} over ${page[i - 1].id}`);
      });
      page = [];
    };
    for (const item of c.board.items) {
      if (item.type === 'clear') { finish();continue; }
      if (item.type === 'write') { const it = item as WriteItem, l = layoutWrite(it.text);page.push({ id: it.id, x: it.x, y: it.y, w: (l.w * it.size) / c.width, h: (l.h * it.size) / H }); }
      else if (item.type === 'diagram' && !(item as DiagramItem).replaces) { const it = item as DiagramItem, l = layoutDiagram(it);page.push({ id: it.id, x: it.x, y: it.y, w: (l.w * it.size) / c.width, h: (l.h * it.size) / H }); }
      else if (item.type === 'shape') {
        // An underline or a box ends above whatever comes after it on the page.
        const it = item as ShapeItem, bottom = Math.max(it.from[1], it.to[1]), next = c.board.items[c.board.items.indexOf(item) + 1];
        if (next && (next.type === 'write' || next.type === 'diagram')) assert.ok(bottom < (next as WriteItem).y, `${label} ${it.id} runs into ${next.id}`);
      }
    }
    finish();
    checked++;
  }
}
assert.match(checkClip({ kind: 'board', steps: [{ type: 'mark', shape: 'box' }], aspect: '16:9', speed: 1, pause: 1 }).join(), /Step 1: a mark goes on something/);
assert.match(checkClip({ kind: 'board', steps: [{ type: 'diagram', kind: 'tree', text: '8(3' }], aspect: '16:9', speed: 1, pause: 1 }).join(), /Step 1: .*brackets/);
assert.match(checkClip({ kind: 'board', steps: [{ type: 'code', text: 'x' }], aspect: '16:9', speed: 1, pause: 1 }).join(), /writing, marks, diagrams and wipes/);

// A voice-over: each step lasts until its line is said, the lines go on one track at their steps' starts, and the
// captions are timed to them, without the voice's tags.
for (const kind of ['code', 'board'] as const) {
  const steps: ClipStep[] = kind === 'code' ? [{ type: 'code', text: 'let a = 1;', say: 'One line.' }, { type: 'highlight', from: 1, say: 'Lit, <laugh> nicely.' }, { type: 'highlight', from: 1 }]
    : [{ type: 'write', text: 'x^2', say: 'x squared.' }, { type: 'mark', shape: 'underline', say: 'Underlined, <breath> twice.' }, { type: 'wipe' }];
  const clip = { kind, voice: 'F3', steps, aspect: '16:9' as const, speed: 1, pause: 0.5 }, rate = 1000;
  assert.deepEqual(checkClip(clip), [], `${kind} voice-over`);
  const said: string[] = [];
  const voices = new VoiceOver(async (text, voice) => { said.push(`${voice}:${text}`);return { samples: new Float32Array(rate * 6).fill(0.5), sampleRate: rate }; });
  assert.equal(voices.missing(clip), 2);
  await voices.voice(clip, () => {});
  assert.deepEqual(said, steps.filter((st) => st.say).map((st) => `F3:${st.say}`), `${kind}: each line voiced once`);
  assert.equal(voices.missing(clip), 0);
  const plain = compileClip(clip), voiced = compileClip(clip, undefined, voices.seconds(clip));
  for (const i of [0, 1]) assert.ok(voiced.steps[i].end - voiced.steps[i].start >= 6 + 0.5 - 1e-9, `${kind} step ${i + 1} waits for its line`);
  assert.ok(voiced.length > plain.length + 6, `${kind}: the voice-over lengthens the clip`);
  const lines = voices.spoken(clip), track = voiceTrack(clip, voiced, lines)!;
  assert.equal(track.samples.length, Math.ceil(voiced.length * rate));
  assert.equal(track.samples[Math.round(voiced.steps[1].start * rate) + 10], 0.5, `${kind}: the second line starts with its step`);
  assert.equal(track.samples[Math.round(voiced.steps[2].start * rate) + 10], 0, `${kind}: a step with no line is quiet`);
  const srt = clipCaptions(clip, voiced, lines);
  assert.match(srt, /^1\n00:00:00,400 --> 00:00:06,400\n/, `${kind} captions: ${srt}`);
  assert.ok(!srt.includes('<'), `${kind} captions leave out the voice's tags`);
}
assert.match(checkClip({ steps: [{ type: 'code', text: 'x', say: 'a'.repeat(301) }], aspect: '16:9', speed: 1, pause: 1 }).join(), /Step 1: a voice-over line is up to 300/);
assert.match(checkClip({ voice: 'Q7', steps: [{ type: 'code', text: 'x' }], aspect: '16:9', speed: 1, pause: 1 }).join(), /F1 to F5 or M1 to M5/);
console.log(`OK clips: ${checked} clips laid out inside the frame, messages clear of their lines, marks clear of what follows, steps in order; voice-overs timed, on one track and captioned`);
