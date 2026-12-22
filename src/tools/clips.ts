/**
 * The Code animations page: code that types itself out, then the steps after it (lines highlighted, an error marked
 * and fixed, a change, a terminal's output, new code); or, on the Whiteboard tab, writing and maths by hand, marks and
 * diagrams that change step by step, with a voice-over if wanted (a line a step, in one of Ara's voices, with captions).
 * Previewed on the page and downloaded as an MP4, a GIF, or a transparent WebM or PNG frames. Laid out and timed in
 * src/tools/clip/compile.ts, drawn with Educate's boards.
 */
import { count, startUsage } from '../core/usage';
import { siteMenu } from '../landing/nav';
import { BOARD_FONTS, boardFamilies, loadBoardFonts, type BoardFont } from '../studio/board';
import { CODE_LANGUAGES, type CodeLanguage, type EditorTheme } from '../studio/code';
import { DIAGRAM_LABELS, type DiagramKind } from '../studio/diagrams';
import { checkClip, clipPixels, compileClip, type Clip, type ClipAspect, type ClipMark, type ClipStep, type CompiledClip } from './clip/compile';
import { CLIP_BACKDROPS, CLIP_FORMATS, clipFile, drawClip, gifPixels, type ClipBackdrop, type ClipFormat } from './clip/render';
import { VoiceOver, clipCaptions, voiceTrack } from './clip/voice';
import { parseClipFile, type ClipFile } from './clip/file';
import { clearLinkedFile, hasLinkedFile, linkedFile } from '../app/links';
import { choice } from './stage';
import { araVoicesSaved, speakLocally } from '../studio/audio/tts';
import { ARA_VOICE_IDS, VOICE_DOWNLOAD } from '../studio/audio/voices';

siteMenu();
startUsage('clips');

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const LANGS: Record<CodeLanguage, string> = { javascript: 'JavaScript', python: 'Python', html: 'HTML', css: 'CSS', sql: 'SQL', text: 'Plain text' };
const code = $<HTMLTextAreaElement>('ca-code'), lang = $<HTMLSelectElement>('ca-lang'), title = $<HTMLInputElement>('ca-title');
const list = $<HTMLOListElement>('ca-steps'), notes = $<HTMLParagraphElement>('ca-notes');
const boardList = $<HTMLOListElement>('cb-steps'), boardNotes = $<HTMLParagraphElement>('cb-notes'), fontPick = $<HTMLSelectElement>('cb-font');
const canvas = $<HTMLCanvasElement>('ca-canvas'), stage = $<HTMLDivElement>('ca-stage'), playBtn = $<HTMLButtonElement>('ca-play');
const track = $<HTMLDivElement>('ca-track'), clock = $<HTMLSpanElement>('ca-time');
const speed = $<HTMLSelectElement>('ca-speed'), quality = $<HTMLSelectElement>('ca-quality'), backdrops = $<HTMLDivElement>('ca-backdrops');
const save = $<HTMLButtonElement>('ca-save'), status = $<HTMLParagraphElement>('ca-status');
const themePick = $<HTMLSelectElement>('ca-theme'), formatPick = $<HTMLSelectElement>('ca-format');
for (const [id, f] of Object.entries(CLIP_FORMATS)) formatPick.add(new Option(f.label, id));
const voicePick = $<HTMLSelectElement>('ca-voice'), firstSay = $<HTMLInputElement>('ca-say'), captionsBtn = $<HTMLButtonElement>('ca-captions');
voicePick.add(new Option('None', ''));
for (const id of ARA_VOICE_IDS) voicePick.add(new Option(`${id[0] === 'F' ? 'Female' : 'Male'} ${id[1]}`, id));

for (const l of CODE_LANGUAGES) lang.add(new Option(LANGS[l], l));
for (const [id, f] of Object.entries(BOARD_FONTS)) fontPick.add(new Option(f.label, id));

type Mode = 'code' | 'board';
let mode: Mode = 'code';

/** The code steps after the first code, as the page edits them. */
type Edit = (
  | { type: 'highlight'; from: number; to: number }
  | { type: 'error'; line: number; message: string; fix: string; fixes: boolean }
  | { type: 'change'; text: string }
  | { type: 'terminal'; text: string }
  | { type: 'code'; text: string; lang: CodeLanguage; title: string }
  /** What the voice-over says. */
) & { say?: string };
const LABELS: Record<Edit['type'], string> = { highlight: 'Highlight lines', error: 'Error', change: 'Change the code', terminal: 'Terminal', code: 'New code' };

/** The whiteboard's steps, as the page edits them. */
type BoardEdit = (
  | { type: 'write'; text: string; color: string }
  | { type: 'mark'; shape: ClipMark; color: string }
  | { type: 'diagram'; kind: DiagramKind; text: string; highlight: string; pointers: string; color: string }
  | { type: 'wipe' }
) & { say?: string };
const BOARD_LABELS: Record<BoardEdit['type'], string> = { write: 'Writing', mark: 'Mark', diagram: 'Diagram', wipe: 'Wipe the board' };
const MARK_LABELS: Record<ClipMark, string> = { underline: 'Underline', box: 'Box', circle: 'Circle', tick: 'Tick', cross: 'Cross' };
const INKS: Record<string, string> = { '': 'Board’s own', '#1f3a93': 'Blue', '#1b1b1b': 'Black', '#c92a2a': 'Red', '#1e8a3a': 'Green' };

code.value = `function average(numbers) {
  let total = 0;
  for (const n of numbers) total += n;
  return total / numbers.lenght;
}

console.log(average([3, 5, 7]));`;
title.value = 'average.js';
firstSay.value = 'Here’s a function that works out the average of some numbers.';
let edits: Edit[] = [
  { type: 'highlight', from: 3, to: 3, say: 'The loop adds each number to the total.' },
  { type: 'error', line: 4, message: 'lenght is not a property', fix: '  return total / numbers.length;', fixes: true, say: 'But length is spelt wrong here, so let’s fix it.' },
  { type: 'terminal', text: '$ node average.js\n5', say: 'Run it, and the average of three, five and seven is five.' },
];
const ARRAY = '1, 3, 5, 7, 9, 11, 13';
let boardEdits: BoardEdit[] = [
  { type: 'write', text: 'Binary search', color: '', say: 'Binary search finds a value in a sorted list.' },
  { type: 'mark', shape: 'underline', color: '' },
  { type: 'diagram', kind: 'array', text: ARRAY, highlight: '', pointers: 'lo=0, hi=6', color: '', say: 'Let’s look for nine, between the first place and the last.' },
  { type: 'diagram', kind: 'array', text: ARRAY, highlight: '[3]', pointers: 'lo=0, mid=3, hi=6', color: '', say: 'Seven, in the middle, is too small, so we look to its right.' },
  { type: 'diagram', kind: 'array', text: ARRAY, highlight: '[5]', pointers: 'lo=4, mid=5, hi=6', color: '', say: 'Eleven is too big, so we look to its left.' },
  { type: 'diagram', kind: 'array', text: ARRAY, highlight: '9', pointers: 'lo=4, hi=4', color: '', say: 'And there’s nine.' },
  { type: 'write', text: 'Found 9 in 3 steps', color: '#1e8a3a', say: 'Found in three steps.' },
  { type: 'mark', shape: 'tick', color: '#1e8a3a' },
  { type: 'wipe' },
  { type: 'write', text: 'At most log_2(n) + 1 steps', color: '', say: 'Each step halves the list, so it takes at most log two of n, plus one, steps.' },
  { type: 'write', text: 'n = 1000  →  10 steps', color: '', say: 'A thousand values take just ten.' },
  { type: 'mark', shape: 'box', color: '#c92a2a' },
];
let backdrop: ClipBackdrop = 'night';
/** From a clip file: the pause after each step, the voice-over's language and the clip's name. */
let pauseAfter = 1, language = 'en', clipTitle = '';

/** The code as it stands before step `n` of the edits (the first code, changed and fixed by the steps before it). */
function codeBefore(n: number): string {
  let lines = code.value.split('\n');
  for (const e of edits.slice(0, n)) {
    if (e.type === 'change' || e.type === 'code') lines = e.text.split('\n');
    if (e.type === 'error' && e.fixes && lines[e.line - 1] !== undefined) lines[e.line - 1] = e.fix;
  }
  return lines.join('\n');
}

const boardKind = () => choice('cb-board') as 'whiteboard' | 'chalkboard';
const voiceOn = () => voicePick.value !== '';
/** A step's voice-over line, when there's a voice and the line has words. */
const said = (say?: string) => (voiceOn() && say?.trim() ? { say: say.trim() } : {});
function clipNow(): Clip {
  const common = { aspect: choice('ca-size') as ClipAspect, speed: +speed.value, pause: pauseAfter, ...(voiceOn() ? { voice: voicePick.value, lang: language } : {}) };
  if (mode === 'board') {
    const ink = (c: string) => (c ? { color: c } : {});
    const steps: ClipStep[] = boardEdits.map((e): ClipStep => ({ ...(e.type === 'write' ? { type: 'write', text: e.text, ...ink(e.color) }
      : e.type === 'mark' ? { type: 'mark', shape: e.shape, ...ink(e.color) }
        : e.type === 'diagram' ? { type: 'diagram', kind: e.kind, text: e.text, ...(e.highlight.trim() ? { highlight: e.highlight } : {}), ...(e.pointers.trim() ? { pointers: e.pointers } : {}), ...ink(e.color) }
          : { type: 'wipe' }), ...said(e.say) }));
    return { kind: 'board', board: boardKind(), font: fontPick.value as BoardFont, steps, ...common };
  }
  const steps: ClipStep[] = [{ type: 'code', text: code.value, lang: lang.value as CodeLanguage, ...(title.value.trim() ? { title: title.value.trim() } : {}), ...said(firstSay.value) }];
  for (const e of edits) {
    if (e.type === 'highlight') steps.push({ type: 'highlight', from: e.from, to: Math.max(e.from, e.to), ...said(e.say) });
    else if (e.type === 'error') steps.push({ type: 'error', line: e.line, ...(e.message.trim() ? { message: e.message.trim() } : {}), ...(e.fixes ? { fix: e.fix } : {}), ...said(e.say) });
    else if (e.type === 'code') steps.push({ type: 'code', text: e.text, lang: e.lang, ...(e.title.trim() ? { title: e.title.trim() } : {}), ...said(e.say) });
    else steps.push({ type: e.type, text: e.text, ...said(e.say) });
  }
  return { kind: 'code', steps, ...(themePick.value === 'light' ? { theme: themePick.value as EditorTheme } : {}), ...common };
}

// ---- The steps lists ----

const field = (label: string, input: HTMLElement, wide = false) => {
  const l = document.createElement('label');l.className = wide ? 'ca-field wide' : 'ca-field';
  l.append(Object.assign(document.createElement('span'), { textContent: label }), input);
  return l;
};
const number = (value: number, set: (v: number) => void) => {
  const i = Object.assign(document.createElement('input'), { type: 'number', min: '1', value: String(value) });
  i.addEventListener('input', () => { set(Math.max(1, Math.round(+i.value || 1)));changed(); });
  return i;
};
const text = (value: string, set: (v: string) => void, placeholder = '') => {
  const i = Object.assign(document.createElement('input'), { type: 'text', value, placeholder });
  i.addEventListener('input', () => { set(i.value);changed(); });
  return i;
};
const area = (value: string, set: (v: string) => void, rows: number, hand = false) => {
  const a = Object.assign(document.createElement('textarea'), { value, rows, spellcheck: hand });a.className = hand ? 'ca-code ca-hand' : 'ca-code';
  a.addEventListener('input', () => { set(a.value);changed(); });
  return a;
};
const select = <T extends string>(options: Record<string, string>, value: T, set: (v: T) => void) => {
  const s = document.createElement('select');for (const [k, label] of Object.entries(options)) s.add(new Option(label, k));s.value = value;
  s.addEventListener('change', () => { set(s.value as T);changed(); });
  return s;
};

/** A step's card: its number and name (choose to play from it), move up and remove. */
function card<T>(items: T[], n: number, label: string, first: number, redraw: () => void) {
  const li = document.createElement('li');li.className = 'ca-item';
  const head = document.createElement('div');head.className = 'ca-item-head';
  const go = Object.assign(document.createElement('button'), { type: 'button', className: 'ca-go', textContent: `${n + first}. ${label}`, title: 'Play from here' });
  go.addEventListener('click', () => { seek(compiled?.steps[n + first - 1]?.start ?? 0);play(); });
  const up = Object.assign(document.createElement('button'), { type: 'button', className: 'ca-icon', textContent: '↑', title: 'Move up', disabled: n === 0 });
  up.addEventListener('click', () => { [items[n - 1], items[n]] = [items[n], items[n - 1]];redraw();changed(); });
  const del = Object.assign(document.createElement('button'), { type: 'button', className: 'ca-icon', textContent: '×', title: 'Remove' });
  del.setAttribute('aria-label', `Remove step ${n + first}`);up.setAttribute('aria-label', `Move step ${n + first} up`);
  del.addEventListener('click', () => { items.splice(n, 1);redraw();changed(); });
  head.append(go, up, del);
  const body = document.createElement('div');body.className = 'ca-item-body';
  li.append(head, body);
  return { li, body };
}
/** The step's voice-over line, under its other fields, while there's a voice. */
function sayField(e: { say?: string }, body: HTMLElement, placeholder: string) {
  if (voiceOn()) body.append(field('Says', text(e.say ?? '', (v) => (e.say = v), placeholder), true));
}

function renderSteps() {
  list.replaceChildren(...edits.map((e, n) => {
    const { li, body } = card(edits, n, LABELS[e.type], 2, renderSteps);
    if (e.type === 'highlight') body.append(field('From line', number(e.from, (v) => (e.from = v))), field('To line', number(e.to, (v) => (e.to = v))));
    else if (e.type === 'error') {
      const fix = text(e.fix, (v) => (e.fix = v), 'The line as it should be');fix.disabled = !e.fixes;
      const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: e.fixes });
      box.addEventListener('change', () => { e.fixes = box.checked;fix.disabled = !box.checked;changed(); });
      const fixes = document.createElement('label');fixes.className = 'cv-check ca-fixes';fixes.append(box, 'Then fix it');
      const line = number(e.line, (v) => { e.line = v;const now = codeBefore(n).split('\n')[v - 1];if (now !== undefined && !fixEdited.has(e)) { e.fix = now;fix.value = now; } });
      fix.addEventListener('input', () => fixEdited.add(e));
      body.append(field('Line', line), field('Message', text(e.message, (v) => (e.message = v), 'What’s wrong (optional)')), fixes, field('Fixed line', fix, true));
    } else if (e.type === 'change') body.append(field('The code after the change', area(e.text, (v) => (e.text = v), Math.min(10, e.text.split('\n').length + 1)), true));
    else if (e.type === 'terminal') body.append(field('Lines starting with $ are commands; the lines under one are its output', area(e.text, (v) => (e.text = v), Math.min(8, e.text.split('\n').length + 1)), true));
    else body.append(field('Language', select(LANGS, e.lang, (v) => (e.lang = v))), field('File name', text(e.title, (v) => (e.title = v), 'Optional')), field('Code', area(e.text, (v) => (e.text = v), Math.min(10, e.text.split('\n').length + 1)), true));
    sayField(e, body, 'What the voice-over says (optional)');
    return li;
  }));
  markStep();
}
/** Errors whose fixed line the person has written themselves, so moving the line doesn't replace it. */
const fixEdited = new WeakSet<Edit>();

function renderBoardSteps() {
  boardList.replaceChildren(...boardEdits.map((e, n) => {
    const { li, body } = card(boardEdits, n, BOARD_LABELS[e.type], 1, renderBoardSteps);
    if (e.type === 'write') body.append(field('Words or maths', area(e.text, (v) => (e.text = v), Math.min(4, e.text.split('\n').length + 1), true), true), field('Ink', select(INKS, e.color, (v) => (e.color = v))));
    else if (e.type === 'mark') body.append(field('Mark what’s above', select(MARK_LABELS, e.shape, (v) => (e.shape = v))), field('Ink', select(INKS, e.color, (v) => (e.color = v))));
    else if (e.type === 'diagram') {
      body.append(field('Kind', select(DIAGRAM_LABELS, e.kind, (v) => (e.kind = v))), field('Ink', select(INKS, e.color, (v) => (e.color = v))),
        field(e.kind === 'tree' ? 'Values, as 8(3(1, 6), 10(, 14))' : e.kind === 'list' ? 'Values, as 3 -> 8 -> 1' : 'Values, as 3, 8, 1', text(e.text, (v) => (e.text = v)), true),
        field('Highlight', text(e.highlight, (v) => (e.highlight = v), e.kind === 'array' ? '7, or [3] for a position' : 'Values, as 7, 9')),
        field('Pointers', text(e.pointers, (v) => (e.pointers = v), e.kind === 'array' ? 'i=0, j=3' : 'head=3')));
    } else body.append(Object.assign(document.createElement('p'), { className: 'cv-hint ca-wide', textContent: 'An eraser wipes what’s written, and the next steps start a new page.' }));
    sayField(e, body, 'What the voice-over says (optional)');
    return li;
  }));
  markStep();
}

for (const b of document.querySelectorAll<HTMLButtonElement>('[data-add]')) b.addEventListener('click', () => {
  const now = codeBefore(edits.length), lines = now.split('\n'), type = b.dataset.add as Edit['type'];
  const at = Math.min(lines.length, 1);
  edits.push(type === 'highlight' ? { type, from: at, to: at }
    : type === 'error' ? { type, line: at, message: '', fix: lines[at - 1] ?? '', fixes: true }
      : type === 'change' ? { type, text: now }
        : type === 'terminal' ? { type, text: '$ ' }
          : { type, text: '', lang: lang.value as CodeLanguage, title: '' });
  renderSteps();changed();focusLast(list);
});
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-add-board]')) b.addEventListener('click', () => {
  const type = b.dataset.addBoard as BoardEdit['type'];
  // A diagram after a diagram starts as a copy of it, ready to change.
  const before = [...boardEdits].reverse().find((e) => e.type !== 'mark');
  boardEdits.push(type === 'write' ? { type, text: '', color: '' }
    : type === 'mark' ? { type, shape: 'underline', color: '' }
      : type === 'diagram' ? (before?.type === 'diagram' ? { ...before } : { type, kind: 'array', text: '3, 8, 1, 9', highlight: '', pointers: '', color: '' })
        : { type: 'wipe' });
  renderBoardSteps();changed();focusLast(boardList);
});
function focusLast(l: HTMLElement) {
  l.lastElementChild?.querySelector<HTMLElement>('textarea, input')?.focus();
  l.lastElementChild?.scrollIntoView({ block: 'nearest' });
}

// ---- Tabs ----

const tabs = [...document.querySelectorAll<HTMLButtonElement>('[data-mode]')];
function setMode(m: Mode) {
  mode = m;
  for (const t of tabs) { const on = t.dataset.mode === m;t.setAttribute('aria-selected', String(on));t.tabIndex = on ? 0 : -1; }
  for (const el of document.querySelectorAll<HTMLElement>('[data-panel]')) el.hidden = el.dataset.panel !== m;
  time = 0;compiled = undefined;pause();status.textContent = '';playWhenReady = true;changed(true);
}
/** Set when a tab opens, so its clip plays as soon as it's laid out. */
let playWhenReady = false;
for (const t of tabs) {
  t.addEventListener('click', () => setMode(t.dataset.mode as Mode));
  t.addEventListener('keydown', (e) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;const next = tabs[(tabs.indexOf(t) + 1) % tabs.length];next.focus();setMode(next.dataset.mode as Mode); });
}

// ---- Preview ----

let compiled: CompiledClip | undefined, time = 0, playing = false, last = 0;
/** The clip `compiled` was laid out from. */
let compiledFrom: Clip | undefined;
function fit() {
  const [w, h] = clipPixels(choice('ca-size') as ClipAspect, 1920), box = stage.getBoundingClientRect();
  const room = { w: box.width - 32, h: box.height - 70 }, scale = Math.min(room.w / w, room.h / h);
  const cw = Math.max(1, Math.floor(w * scale)), ch = Math.max(1, Math.floor(h * scale)), dpr = Math.min(2, devicePixelRatio || 1);
  canvas.style.width = `${cw}px`;canvas.style.height = `${ch}px`;
  if (canvas.width !== Math.round(cw * dpr)) { canvas.width = Math.round(cw * dpr);canvas.height = Math.round(ch * dpr); }
  draw();
}
function draw() {
  const g = canvas.getContext('2d')!;
  if (!compiled) { g.clearRect(0, 0, canvas.width, canvas.height);return; }
  drawClip(g, compiled, time, canvas.width, canvas.height, CLIP_FORMATS[format()].clear ? 'none' : backdrop);
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  clock.textContent = `${fmt(time)} / ${fmt(compiled.length)}`;
  (track.querySelector('b') as HTMLElement).style.width = `${(100 * time) / compiled.length}%`;
  markStep();
}
function markStep() {
  const n = compiled ? compiled.steps.findIndex((s) => time >= s.start && time < s.end) : -1, first = mode === 'code' ? 1 : 0;
  [...(mode === 'code' ? list : boardList).children].forEach((li, i) => li.classList.toggle('on', playing && i + first === n));
}
function ticks() {
  track.querySelectorAll('i').forEach((i) => i.remove());
  if (!compiled) return;
  for (const s of compiled.steps.slice(1)) { const i = document.createElement('i');i.style.left = `${(100 * s.start) / compiled.length}%`;track.append(i); }
}
function seek(t: number) { time = Math.max(0, Math.min(compiled?.length ?? 0, t));draw(); }
function play() {
  if (!compiled) return;
  if (time >= compiled.length - 0.05) time = 0;
  playing = true;playBtn.textContent = '❚❚';playBtn.setAttribute('aria-label', 'Pause');last = performance.now();
  startSound();
  requestAnimationFrame(tick);
}
function pause() { playing = false;stopSound();playBtn.textContent = '▶';playBtn.setAttribute('aria-label', 'Play');markStep(); }
function tick(now: number) {
  if (!playing || !compiled) return;
  // With a voice-over, the preview keeps to the sound's clock while the sound plays (a browser can hold sound back).
  time = sound?.ctx.state === 'running' ? sound.ctx.currentTime - sound.from : time + (now - last) / 1000;last = now;
  if (time >= compiled.length) { time = compiled.length;draw();pause();return; }
  draw();requestAnimationFrame(tick);
}
playBtn.addEventListener('click', async () => {
  if (playing) return pause();
  if (await voiceLines()) play();
});

// ---- Voice-over ----

/** Lines voiced so far. Ara's voices speak on this device, one line at a time. */
const voices = new VoiceOver((words, voice, language, signal) => speakLocally(words, voice, (message) => { if (/load|download/i.test(message)) status.textContent = message; }, signal, language));
let sound: { ctx: AudioContext; node: AudioBufferSourceNode; from: number } | undefined, soundCtx: AudioContext | undefined, soundOf: { clip: CompiledClip; buffer: AudioBuffer } | undefined;
/** The voice-over for the clip as previewed: its lines, its track, and its captions. */
function voiceOf() {
  if (!compiled || !compiledFrom || !voiceOn()) return undefined;
  const lines = voices.spoken(compiledFrom), voice = voiceTrack(compiledFrom, compiled, lines);
  return voice ? { voice, captions: clipCaptions(compiledFrom, compiled, lines) } : undefined;
}
function startSound() {
  stopSound();
  const v = voiceOf();
  if (!v || !compiled) return;
  soundCtx ??= new AudioContext();
  if (soundOf?.clip !== compiled) { const buffer = soundCtx.createBuffer(1, v.voice.samples.length, v.voice.sampleRate);buffer.copyToChannel(v.voice.samples as Float32Array<ArrayBuffer>, 0);soundOf = { clip: compiled, buffer }; }
  void soundCtx.resume();
  const node = soundCtx.createBufferSource();node.buffer = soundOf.buffer;node.connect(soundCtx.destination);
  const at = soundCtx.currentTime + 0.05;node.start(at, time);
  sound = { ctx: soundCtx, node, from: at - time };
}
function stopSound() { try { sound?.node.stop(); } catch { /* not started */ }sound = undefined; }
let voicing = false;
/** Voices the lines not voiced yet (the first time, Ara's voices download), then lays the clip out to their lengths. */
async function voiceLines(): Promise<boolean> {
  if (!compiledFrom || !voiceOn() || !voices.missing(compiledFrom) || voicing) return !voicing;
  voicing = true;playBtn.disabled = true;save.disabled = true;status.classList.remove('error');
  const fresh = !await araVoicesSaved();
  try {
    await voices.voice(compiledFrom, (done, total) => { if (done < total) status.textContent = `Voicing line ${done + 1} of ${total}…${fresh && done === 0 ? ` The first time, Ara’s voices download (${VOICE_DOWNLOAD}) and are kept on this device.` : ''}`; });
    status.textContent = '';
    await rebuild();
    return true;
  } catch (error) {
    status.textContent = (error as Error).message;status.classList.add('error');
    return false;
  } finally { voicing = false;playBtn.disabled = false;save.disabled = !compiled; }
}
function voiceChanged() {
  const on = voiceOn();
  for (const el of document.querySelectorAll<HTMLElement>('[data-voice]')) el.hidden = !on;
  renderSteps();renderBoardSteps();changed();
}
voicePick.addEventListener('change', voiceChanged);firstSay.addEventListener('input', () => changed());
captionsBtn.addEventListener('click', async () => {
  if (!await voiceLines()) return;
  const v = voiceOf();
  if (!v?.captions) { status.textContent = 'Write what the voice-over says on a step first.';return; }
  const url = URL.createObjectURL(new Blob([v.captions], { type: 'application/x-subrip' }));
  Object.assign(document.createElement('a'), { href: url, download: `${fileStem()}-captions.srt` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
});
const scrub = (e: PointerEvent) => { const r = track.getBoundingClientRect();seek(((e.clientX - r.left) / r.width) * (compiled?.length ?? 0)); };
track.addEventListener('pointerdown', (e) => { pause();track.setPointerCapture(e.pointerId);scrub(e); });
track.addEventListener('pointermove', (e) => { if (track.hasPointerCapture(e.pointerId)) scrub(e); });

/** Widths of writing in the board's handwriting, in ems, once its font has loaded. */
const measurer = document.createElement('canvas').getContext('2d')!;
let fontsReady = Promise.resolve(), fontKey = '';
function measureFor(font: BoardFont) {
  const f = BOARD_FONTS[font];
  return (t: string) => { measurer.font = `${f.weight} 100px ${boardFamilies(f, t)}`;return measurer.measureText(t).width / 100; };
}

let timer = 0;
function changed(now = false) {
  clearTimeout(timer);
  timer = window.setTimeout(() => void rebuild(), now ? 0 : 120);
}
/** Checks the steps and lays the clip out again (to its voice-over's lengths, as voiced so far). */
async function rebuild() {
  {
    const clip = clipNow(), problems = checkClip(clip), out = mode === 'code' ? notes : boardNotes;
    out.textContent = problems.join(' ');out.classList.toggle('error', problems.length > 0);
    // While a step is unfinished, the preview keeps the last clip that worked.
    if (!problems.length) {
      if (clip.kind === 'board') {
        // Laid out with the handwriting's own widths, once it has loaded.
        const key = `${clip.font}|${clip.steps.map((s) => ('text' in s ? s.text : '')).join('|')}`;
        if (key !== fontKey) { fontKey = key;fontsReady = loadBoardFonts([{ id: 'clip', kind: clip.board!, font: clip.font!, place: 'frame', items: clip.steps.filter((s) => s.type === 'write').map((s, i) => ({ id: `w${i}`, type: 'write', start: 0, duration: 0, text: (s as { text: string }).text, x: 0, y: 0, size: 40, align: 'left' })) }]); }
        await fontsReady;
        if (mode !== 'board') return;
        const now = clipNow();
        compiled = compileClip(now, measureFor(clip.font!), voices.seconds(now));compiledFrom = now;
      } else { compiled = compileClip(clip, undefined, voices.seconds(clip));compiledFrom = clip; }
    }
    save.disabled = !compiled || problems.length > 0 || voicing;
    if (playing) { stopSound();startSound(); }
    ticks();seek(time);
    if (playWhenReady && compiled) { playWhenReady = false;play(); }
  }
}
code.addEventListener('input', () => changed());themePick.addEventListener('change', () => changed());title.addEventListener('input', () => changed());lang.addEventListener('change', () => changed());speed.addEventListener('change', () => changed());
fontPick.addEventListener('change', () => changed());
for (const r of document.querySelectorAll<HTMLInputElement>('input[name="cb-board"]')) r.addEventListener('change', () => changed());
for (const r of document.querySelectorAll<HTMLInputElement>('input[name="ca-size"]')) r.addEventListener('change', () => { fit();changed(); });

backdrops.replaceChildren(...Object.entries(CLIP_BACKDROPS).map(([id, b]) => {
  const btn = Object.assign(document.createElement('button'), { type: 'button', title: b.label });
  btn.style.background = `linear-gradient(135deg, ${b.stops[0]}, ${b.stops[1]})`;btn.setAttribute('aria-label', b.label);btn.setAttribute('aria-pressed', String(id === backdrop));
  btn.addEventListener('click', () => { backdrop = id as ClipBackdrop;for (const o of backdrops.children) o.setAttribute('aria-pressed', String(o === btn));draw(); });
  return btn;
}));

// ---- Download ----

const format = () => formatPick.value as ClipFormat;
const EXTENSIONS: Record<ClipFormat, string> = { mp4: '-animation.mp4', gif: '-animation.gif', webm: '-animation.webm', png: '-frames.zip' };
/** A transparent file shows its preview over a checkerboard, with no backdrop to choose; a GIF is made at 720p at most. */
function formatChanged() {
  const f = format(), clear = CLIP_FORMATS[f].clear;
  stage.classList.toggle('clear', clear);
  for (const b of backdrops.children) (b as HTMLButtonElement).disabled = clear;
  backdrops.title = clear ? 'A transparent file has no backdrop' : '';
  quality.disabled = f === 'gif';quality.title = f === 'gif' ? 'A GIF is made at 720p at most, to keep it small' : '';
  if (!busy) label();
  status.textContent = '';draw();
}
const label = () => { save.textContent = `Download ${({ mp4: 'MP4', gif: 'GIF', webm: 'WebM', png: 'PNG frames' } as const)[format()]}`; };
formatPick.addEventListener('change', formatChanged);

const fileStem = () => {
  const from = clipTitle ? clipTitle : mode === 'code' ? title.value.trim().replace(/\.[^.]+$/, '') || 'code' : (boardEdits.find((e) => e.type === 'write') as { text: string } | undefined)?.text.split('\n')[0].slice(0, 40) || 'whiteboard';
  return from.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'clip';
};
let busy: AbortController | undefined;
save.addEventListener('click', async () => {
  if (busy) { busy.abort();return; }
  if (!compiled) return;
  pause();
  if (!await voiceLines() || !compiled) return;
  const f = format(), voice = f === 'gif' ? undefined : voiceOf(), size = clipPixels(choice('ca-size') as ClipAspect, quality.value === '720' ? 1280 : 1920), [w, h] = f === 'gif' ? gifPixels(size) : size;
  busy = new AbortController();save.textContent = 'Stop';status.classList.remove('error');
  const making = f === 'gif' ? 'the GIF' : f === 'png' ? 'the frames' : 'the video';
  try {
    const blob = await clipFile(compiled, f, w, h, backdrop, busy.signal, (done, total) => { status.textContent = `Making ${making}… ${Math.round((100 * done) / total)}%`; }, voice);
    const name = `${fileStem()}${EXTENSIONS[f]}`, url = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    status.textContent = `Downloaded ${name} (${(blob.size / 1e6).toFixed(1)} MB, ${Math.round(compiled.length)} s)${f === 'gif' && voiceOf() ? '. A GIF has no sound: the captions download on their own' : ''}.`;
    count('tool.download', `clips:${f}:${mode}:${choice('ca-size')}${voice ? ':voice' : ''}`);
  } catch (error) {
    status.textContent = busy.signal.aborted ? 'Stopped.' : (error as Error).message;status.classList.toggle('error', !busy.signal.aborted);
    if (!busy.signal.aborted) count('tool.failed', 'clips');
  } finally { busy = undefined;label(); }
});

new ResizeObserver(fit).observe(stage);
renderSteps();renderBoardSteps();
// The Whiteboard tab opens from a link to #whiteboard.

// ---- A clip from a link (from `ara3d clip`, an AI assistant or a shared address) ----

/** Puts a clip file's steps and look on the page. */
function openClip(file: ClipFile) {
  const say = (s: ClipStep) => (s.say ? { say: s.say } : {});
  for (const r of document.querySelectorAll<HTMLInputElement>('input[name="ca-size"]')) r.checked = r.value === file.aspect;
  if (![...speed.options].some((o) => +o.value === file.speed)) speed.add(new Option(`${file.speed}×`, String(file.speed)));
  speed.value = String([...speed.options].find((o) => +o.value === file.speed)!.value);
  pauseAfter = file.pause;language = file.language ?? 'en';clipTitle = file.title ?? '';
  voicePick.value = file.voice ?? '';
  if (file.style === 'code') {
    const [first, ...rest] = file.steps as Extract<ClipStep, { type: 'code' }>[];
    code.value = first.text;lang.value = first.lang ?? 'javascript';title.value = first.title ?? '';firstSay.value = first.say ?? '';
    themePick.value = file.theme ?? 'dark';backdrop = file.backdrop ?? 'night';
    for (const b of backdrops.children) b.setAttribute('aria-pressed', String(b.getAttribute('aria-label') === CLIP_BACKDROPS[backdrop].label));
    let now = first.text.split('\n');
    edits = (rest as ClipStep[]).map((s): Edit => {
      if (s.type === 'highlight') return { type: 'highlight', from: s.from, to: s.to ?? s.from, ...say(s) };
      if (s.type === 'error') { const e: Edit = { type: 'error', line: s.line, message: s.message ?? '', fix: s.fix ?? now[s.line - 1] ?? '', fixes: s.fix !== undefined, ...say(s) };if (s.fix !== undefined) now[s.line - 1] = s.fix;return e; }
      if (s.type === 'code') { now = s.text.split('\n');return { type: 'code', text: s.text, lang: s.lang ?? 'javascript', title: s.title ?? '', ...say(s) }; }
      if (s.type === 'change') now = s.text.split('\n');
      return { type: s.type as 'change' | 'terminal', text: (s as { text: string }).text, ...say(s) };
    });
  } else {
    for (const r of document.querySelectorAll<HTMLInputElement>('input[name="cb-board"]')) r.checked = r.value === file.style;
    fontPick.value = file.font ?? 'kalam';
    boardEdits = file.steps.map((s): BoardEdit => s.type === 'write' ? { type: 'write', text: s.text, color: s.color ?? '', ...say(s) }
      : s.type === 'mark' ? { type: 'mark', shape: s.shape, color: s.color ?? '', ...say(s) }
        : s.type === 'diagram' ? { type: 'diagram', kind: s.kind, text: s.text, highlight: s.highlight ?? '', pointers: s.pointers ?? '', color: s.color ?? '', ...say(s) }
          : { type: 'wipe', ...say(s) });
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-voice]')) el.hidden = !voiceOn();
  renderSteps();renderBoardSteps();fit();
  setMode(file.style === 'code' ? 'code' : 'board');
}

/** Opens the clip the page address carries, if it carries one. */
function openLinked() {
  if (!hasLinkedFile(location.hash, 'clip')) return false;
  pause();
  linkedFile(location.hash, 'clip').then((text) => { openClip(parseClipFile(text!));clearLinkedFile('clip'); })
    .catch((error: Error) => { clearLinkedFile('clip');status.textContent = `Couldn’t open the clip: ${error.message}`;status.classList.add('error'); });
  return true;
}
// A link pasted into this page while it's open opens too.
addEventListener('hashchange', openLinked);
if (!openLinked()) setMode(location.hash === '#whiteboard' ? 'board' : 'code');
