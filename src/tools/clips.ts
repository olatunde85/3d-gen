/**
 * The Code animations page: code that types itself out, then the steps after it (lines highlighted, an error marked
 * and fixed, a change, a terminal's output, new code), previewed on the page and downloaded as an MP4. Laid out and
 * timed in src/tools/clip/compile.ts, drawn with Educate's boards.
 */
import { siteMenu } from '../landing/nav';
import { CODE_LANGUAGES, type CodeLanguage } from '../studio/code';
import { checkClip, clipPixels, compileClip, type Clip, type ClipAspect, type ClipStep, type CompiledClip } from './clip/compile';
import { CLIP_BACKDROPS, clipMp4, drawClip, type ClipBackdrop } from './clip/render';
import { choice } from './stage';

siteMenu();

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const LANGS: Record<CodeLanguage, string> = { javascript: 'JavaScript', python: 'Python', html: 'HTML', css: 'CSS', sql: 'SQL', text: 'Plain text' };
const code = $<HTMLTextAreaElement>('ca-code'), lang = $<HTMLSelectElement>('ca-lang'), title = $<HTMLInputElement>('ca-title');
const list = $<HTMLOListElement>('ca-steps'), notes = $<HTMLParagraphElement>('ca-notes');
const canvas = $<HTMLCanvasElement>('ca-canvas'), stage = $<HTMLDivElement>('ca-stage'), playBtn = $<HTMLButtonElement>('ca-play');
const track = $<HTMLDivElement>('ca-track'), clock = $<HTMLSpanElement>('ca-time');
const speed = $<HTMLSelectElement>('ca-speed'), quality = $<HTMLSelectElement>('ca-quality'), backdrops = $<HTMLDivElement>('ca-backdrops');
const save = $<HTMLButtonElement>('ca-save'), status = $<HTMLParagraphElement>('ca-status');

for (const l of CODE_LANGUAGES) lang.add(new Option(LANGS[l], l));

/** The steps after the first code, as the page edits them. */
type Edit =
  | { type: 'highlight'; from: number; to: number }
  | { type: 'error'; line: number; message: string; fix: string; fixes: boolean }
  | { type: 'change'; text: string }
  | { type: 'terminal'; text: string }
  | { type: 'code'; text: string; lang: CodeLanguage; title: string };
const LABELS: Record<Edit['type'], string> = { highlight: 'Highlight lines', error: 'Error', change: 'Change the code', terminal: 'Terminal', code: 'New code' };

code.value = `function average(numbers) {
  let total = 0;
  for (const n of numbers) total += n;
  return total / numbers.lenght;
}

console.log(average([3, 5, 7]));`;
title.value = 'average.js';
let edits: Edit[] = [
  { type: 'highlight', from: 3, to: 3 },
  { type: 'error', line: 4, message: 'lenght is not a property', fix: '  return total / numbers.length;', fixes: true },
  { type: 'terminal', text: '$ node average.js\n5' },
];
let backdrop: ClipBackdrop = 'night';

/** The code as it stands before step `n` of the edits (the first code, changed and fixed by the steps before it). */
function codeBefore(n: number): string {
  let lines = code.value.split('\n');
  for (const e of edits.slice(0, n)) {
    if (e.type === 'change' || e.type === 'code') lines = e.text.split('\n');
    if (e.type === 'error' && e.fixes && lines[e.line - 1] !== undefined) lines[e.line - 1] = e.fix;
  }
  return lines.join('\n');
}

function clipNow(): Clip {
  const steps: ClipStep[] = [{ type: 'code', text: code.value, lang: lang.value as CodeLanguage, ...(title.value.trim() ? { title: title.value.trim() } : {}) }];
  for (const e of edits) {
    if (e.type === 'highlight') steps.push({ type: 'highlight', from: e.from, to: Math.max(e.from, e.to) });
    else if (e.type === 'error') steps.push({ type: 'error', line: e.line, ...(e.message.trim() ? { message: e.message.trim() } : {}), ...(e.fixes ? { fix: e.fix } : {}) });
    else if (e.type === 'code') steps.push({ type: 'code', text: e.text, lang: e.lang, ...(e.title.trim() ? { title: e.title.trim() } : {}) });
    else steps.push({ type: e.type, text: e.text });
  }
  return { steps, aspect: choice('ca-size') as ClipAspect, speed: +speed.value, pause: 1 };
}

// ---- The steps list ----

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
const area = (value: string, set: (v: string) => void, rows: number) => {
  const a = Object.assign(document.createElement('textarea'), { value, rows, spellcheck: false });a.className = 'ca-code';
  a.addEventListener('input', () => { set(a.value);changed(); });
  return a;
};

function renderSteps() {
  list.replaceChildren(...edits.map((e, n) => {
    const li = document.createElement('li');li.className = 'ca-item';
    const head = document.createElement('div');head.className = 'ca-item-head';
    const go = Object.assign(document.createElement('button'), { type: 'button', className: 'ca-go', textContent: `${n + 2}. ${LABELS[e.type]}`, title: 'Play from here' });
    go.addEventListener('click', () => { seek(compiled?.steps[n + 1]?.start ?? 0);play(); });
    const up = Object.assign(document.createElement('button'), { type: 'button', className: 'ca-icon', textContent: '↑', title: 'Move up', disabled: n === 0 });
    up.addEventListener('click', () => { [edits[n - 1], edits[n]] = [edits[n], edits[n - 1]];renderSteps();changed(); });
    const del = Object.assign(document.createElement('button'), { type: 'button', className: 'ca-icon', textContent: '×', title: 'Remove' });
    del.setAttribute('aria-label', `Remove step ${n + 2}`);up.setAttribute('aria-label', `Move step ${n + 2} up`);
    del.addEventListener('click', () => { edits.splice(n, 1);renderSteps();changed(); });
    head.append(go, up, del);
    const body = document.createElement('div');body.className = 'ca-item-body';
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
    else {
      const l = document.createElement('select');for (const k of CODE_LANGUAGES) l.add(new Option(LANGS[k], k));l.value = e.lang;
      l.addEventListener('change', () => { e.lang = l.value as CodeLanguage;changed(); });
      body.append(field('Language', l), field('File name', text(e.title, (v) => (e.title = v), 'Optional')), field('Code', area(e.text, (v) => (e.text = v), Math.min(10, e.text.split('\n').length + 1)), true));
    }
    li.append(head, body);
    return li;
  }));
  markStep();
}
/** Errors whose fixed line the person has written themselves, so moving the line doesn't replace it. */
const fixEdited = new WeakSet<Edit>();

for (const b of document.querySelectorAll<HTMLButtonElement>('[data-add]')) b.addEventListener('click', () => {
  const now = codeBefore(edits.length), lines = now.split('\n'), type = b.dataset.add as Edit['type'];
  const at = Math.min(lines.length, 1);
  edits.push(type === 'highlight' ? { type, from: at, to: at }
    : type === 'error' ? { type, line: at, message: '', fix: lines[at - 1] ?? '', fixes: true }
      : type === 'change' ? { type, text: now }
        : type === 'terminal' ? { type, text: '$ ' }
          : { type, text: '', lang: lang.value as CodeLanguage, title: '' });
  renderSteps();changed();
  list.lastElementChild?.querySelector<HTMLElement>('textarea, input')?.focus();
  list.lastElementChild?.scrollIntoView({ block: 'nearest' });
});

// ---- Preview ----

let compiled: CompiledClip | undefined, time = 0, playing = false, last = 0;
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
  drawClip(g, compiled, time, canvas.width, canvas.height, backdrop);
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  clock.textContent = `${fmt(time)} / ${fmt(compiled.length)}`;
  (track.querySelector('b') as HTMLElement).style.width = `${(100 * time) / compiled.length}%`;
  markStep();
}
function markStep() {
  const n = compiled ? compiled.steps.findIndex((s) => time >= s.start && time < s.end) : -1;
  [...list.children].forEach((li, i) => li.classList.toggle('on', playing && i + 1 === n));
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
  requestAnimationFrame(tick);
}
function pause() { playing = false;playBtn.textContent = '▶';playBtn.setAttribute('aria-label', 'Play');markStep(); }
function tick(now: number) {
  if (!playing || !compiled) return;
  time += (now - last) / 1000;last = now;
  if (time >= compiled.length) { time = compiled.length;draw();pause();return; }
  draw();requestAnimationFrame(tick);
}
playBtn.addEventListener('click', () => (playing ? pause() : play()));
const scrub = (e: PointerEvent) => { const r = track.getBoundingClientRect();seek(((e.clientX - r.left) / r.width) * (compiled?.length ?? 0)); };
track.addEventListener('pointerdown', (e) => { pause();track.setPointerCapture(e.pointerId);scrub(e); });
track.addEventListener('pointermove', (e) => { if (track.hasPointerCapture(e.pointerId)) scrub(e); });

let timer = 0;
function changed() {
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    const clip = clipNow(), problems = checkClip(clip);
    notes.textContent = problems.join(' ');notes.classList.toggle('error', problems.length > 0);
    // While a step is unfinished, the preview keeps the last clip that worked.
    if (!problems.length) compiled = compileClip(clip);
    save.disabled = !compiled || problems.length > 0;
    ticks();seek(time);
  }, 120);
}
code.addEventListener('input', changed);title.addEventListener('input', changed);lang.addEventListener('change', changed);speed.addEventListener('change', changed);
for (const r of document.querySelectorAll<HTMLInputElement>('input[name="ca-size"]')) r.addEventListener('change', () => { fit();changed(); });

backdrops.replaceChildren(...Object.entries(CLIP_BACKDROPS).map(([id, b]) => {
  const btn = Object.assign(document.createElement('button'), { type: 'button', title: b.label });
  btn.style.background = `linear-gradient(135deg, ${b.stops[0]}, ${b.stops[1]})`;btn.setAttribute('aria-label', b.label);btn.setAttribute('aria-pressed', String(id === backdrop));
  btn.addEventListener('click', () => { backdrop = id as ClipBackdrop;for (const o of backdrops.children) o.setAttribute('aria-pressed', String(o === btn));draw(); });
  return btn;
}));

// ---- Download ----

let busy: AbortController | undefined;
save.addEventListener('click', async () => {
  if (busy) { busy.abort();return; }
  if (!compiled) return;
  pause();
  const [w, h] = clipPixels(choice('ca-size') as ClipAspect, quality.value === '720' ? 1280 : 1920);
  busy = new AbortController();save.textContent = 'Stop';status.classList.remove('error');
  try {
    const blob = await clipMp4(compiled, w, h, backdrop, busy.signal, (done, total) => { status.textContent = `Making the video… ${Math.round((100 * done) / total)}%`; });
    const name = `${(title.value.trim().replace(/\.[^.]+$/, '') || 'code').replace(/[^\w-]+/g, '-')}-animation.mp4`;
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    status.textContent = `Downloaded ${name} (${(blob.size / 1e6).toFixed(1)} MB, ${Math.round(compiled.length)} s).`;
  } catch (error) {
    status.textContent = busy.signal.aborted ? 'Stopped.' : (error as Error).message;status.classList.toggle('error', !busy.signal.aborted);
  } finally { busy = undefined;save.textContent = 'Download MP4'; }
});

new ResizeObserver(fit).observe(stage);
renderSteps();changed();
setTimeout(play, 400);
