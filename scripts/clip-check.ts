/**
 * Checks code animation clips without a browser: at every size, each window and terminal sits inside the frame with
 * room round it, the code fits its window, an error's message doesn't cover its line, steps run in order, and
 * unfinished steps are named.
 *   npx tsx scripts/clip-check.ts
 */
import assert from 'node:assert/strict';
import { CLIP_ASPECTS, checkClip, clipShift, compileClip, type ClipAspect, type ClipStep } from '../src/tools/clip/compile';
import type { CodeItem, TerminalItem } from '../src/studio/code';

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
console.log(`OK clips: ${checked} clips laid out inside the frame, messages clear of their lines, steps in order`);
