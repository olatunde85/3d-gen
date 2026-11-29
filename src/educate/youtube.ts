/**
 * What a lesson needs on YouTube besides its video: a captions file, chapters for the description, and the moment for
 * a thumbnail. All of it comes from the lesson as made into a scene, so the timings are the video's own.
 */
import { ROLL_TIME } from '../studio/board';
import { readableMaths } from '../studio/maths';
import { durationOf, type StudioProject } from '../studio/project';
import type { Lesson, StepType } from './lesson';

// ---- Captions ----

/** 00:01:02,345, as caption files write times. */
const srtTime = (s: number) => {
  const ms = Math.max(0, Math.round(s * 1000)), h = Math.floor(ms / 3_600_000), m = Math.floor(ms / 60_000) % 60, sec = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`;
};
/** At most this many characters on a caption: two lines of a comfortable length. */
const MOST = 84, LINE = 42;
/** Splits what's said into caption-sized pieces, at sentence ends, then commas, then spaces. */
function pieces(text: string): string[] {
  const out: string[] = [];
  for (const sentence of text.match(/[^.!?]+[.!?]+["”’)]*\s*|[^.!?]+$/g) ?? [text]) {
    let rest = sentence.trim();
    while (rest.length > MOST) {
      const window = rest.slice(0, MOST + 1);
      const cut = Math.max(window.lastIndexOf(', '), window.lastIndexOf('; ')) > MOST / 3 ? Math.max(window.lastIndexOf(', '), window.lastIndexOf('; ')) + 1 : window.lastIndexOf(' ');
      const at = cut > 0 ? cut : MOST;
      out.push(rest.slice(0, at).trim());rest = rest.slice(at).trim();
    }
    if (rest) out.push(rest);
  }
  // Short neighbours share a caption.
  const joined: string[] = [];
  for (const p of out) { const last = joined.length - 1;if (last >= 0 && joined[last].length + 1 + p.length <= MOST / 2) joined[last] += ` ${p}`;else joined.push(p); }
  return joined;
}
/**
 * A caption over two lines when it's long: broken after a comma near the middle if there is one (a natural pause),
 * else at the space nearest the middle, keeping each line to a comfortable length.
 */
function lines(text: string): string {
  if (text.length <= LINE) return text;
  const middle = text.length / 2, cost = (i: number) => Math.abs(i - middle) - (/[,;:]/.test(text[i - 1]) ? text.length / 5 : 0);
  let best = -1;
  for (let i = 1; i < text.length - 1; i++) {
    if (text[i] !== ' ' || Math.max(i, text.length - i - 1) > LINE + 6) continue;
    if (best < 0 || cost(i) < cost(best)) best = i;
  }
  if (best < 0) for (let i = 0; i < text.length; i++) if (text[i] === ' ' && (best < 0 || Math.abs(i - middle) < Math.abs(best - middle))) best = i;
  return best < 0 ? text : `${text.slice(0, best)}\n${text.slice(best + 1)}`;
}

/** The teacher's words as a captions file (SubRip, .srt), timed as they're spoken in the video. */
export function captionsSrt(project: StudioProject): string {
  const cues: [number, number, string][] = [];
  for (const line of [...project.audio.speech].sort((a, b) => a.start - b.start)) {
    const text = line.text.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    // Each piece gets a share of the line's time, by its length.
    const parts = pieces(text), total = parts.reduce((s, p) => s + p.length, 0);
    let at = line.start;
    for (const p of parts) { const length = (line.duration * p.length) / total;cues.push([at, at + length, lines(p)]);at += length; }
  }
  return cues.map(([from, to, text], i) => `${i + 1}\n${srtTime(from)} --> ${srtTime(to)}\n${text}\n`).join('\n');
}

// ---- Chapters ----

export interface Chapter { at: number; title: string }
/** YouTube shows chapters when there are at least three, the first at 0:00 and each at least ten seconds long. */
const SHORTEST = 10, FEWEST = 3;
/** 0:00, 1:05 or 1:02:03, as YouTube reads times in a description. */
export const youtubeTime = (s: number) => {
  const t = Math.floor(s), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, sec = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};
const short = (text: string) => { const first = readableMaths(text.split('\n')[0].trim());return first.length > 60 ? `${first.slice(0, 57).trimEnd()}…` : first; };

/**
 * The lesson's chapters, from the steps marked as starting one, or else worked out from its shape: the opening, each
 * slide, each new piece of code, the first writing after the board is wiped, and the closing words. Each chapter starts
 * where its step's part of the video does (the teacher walking over to it included). `times` is when each step starts
 * and ends, from the lesson as made into a scene. Without three chapters of ten seconds, there are none, and why.
 */
export function lessonChapters(lesson: Lesson, times: ReadonlyMap<string, { start: number; end: number; type: StepType }>, duration: number): { chapters: Chapter[]; reason?: string } {
  const begins = lesson.steps.map((_, i) => (i === 0 ? 0 : times.get(lesson.steps[i - 1].id)?.end ?? 0));
  const marked = lesson.steps.some((s) => s.chapter?.trim());
  const found: Chapter[] = [];
  let wiped = true, file: string | undefined;
  lesson.steps.forEach((step, i) => {
    const at = begins[i];
    if (marked) { if (step.chapter?.trim()) found.push({ at, title: short(step.chapter) });return; }
    if (i === 0 && step.type === 'talk') found.push({ at, title: 'Introduction' });
    else if (step.type === 'slide' && step.title?.trim()) found.push({ at, title: short(step.title) });
    else if (step.type === 'code' && !step.before && (file === undefined || (step.fileName ?? '') !== file)) found.push({ at, title: short(step.fileName || 'The code') });
    else if (step.type === 'write' && wiped && step.text?.trim()) found.push({ at, title: short(step.text) });
    else if (i === lesson.steps.length - 1 && step.type === 'talk' && i > 0) found.push({ at, title: 'Summary' });
    if (step.type === 'code') file = step.fileName ?? '';
    if (step.type === 'clear') wiped = true;else if (step.type === 'write') wiped = false;
  });
  // The first starts the video; a chapter too short is folded into the one before it.
  const chapters: Chapter[] = [];
  for (const c of found) {
    if (!chapters.length) { chapters.push(c.at < SHORTEST ? { at: 0, title: c.title } : { at: 0, title: 'Introduction' });if (c.at >= SHORTEST) chapters.push(c);continue; }
    if (c.at - chapters[chapters.length - 1].at >= SHORTEST) chapters.push(c);
  }
  while (chapters.length > 1 && duration - chapters[chapters.length - 1].at < SHORTEST) chapters.pop();
  if (chapters.length < FEWEST) return { chapters: [], reason: marked
    ? `YouTube needs at least ${FEWEST} chapters of ${SHORTEST} seconds or more. Mark more steps as starting a chapter, or space them further apart.`
    : `This lesson is too short for YouTube chapters: they need at least ${FEWEST} parts of ${SHORTEST} seconds or more.` };
  return { chapters };
}
/** Chapters as lines to paste into a YouTube description. */
export const chaptersText = (chapters: Chapter[]) => chapters.map((c) => `${youtubeTime(c.at)} ${c.title}`).join('\n');

// ---- Thumbnail ----

/**
 * The moment for a thumbnail: the board at its fullest, with the projector screen up; or, in a lesson on the screen
 * alone, its first code or slide once it has fully appeared.
 */
export function thumbnailTime(project: StudioProject): number {
  const duration = durationOf(project), board = project.boards?.find((b) => b.id === 'board'), projector = project.boards?.find((b) => b.id === 'projector');
  const screenUp = (t: number) => !projector?.shown?.some(([from, to]) => t > from - ROLL_TIME && t < to + ROLL_TIME);
  let best = -1, when = -1;
  for (const item of board?.items ?? []) {
    const t = Math.min(duration - 0.05, item.start + item.duration + 0.3);
    if (!screenUp(t)) continue;
    const wipe = Math.max(-1, ...board!.items.filter((it) => it.type === 'clear' && it.start <= t).map((it) => it.start));
    const showing = board!.items.filter((it) => it.type !== 'clear' && it.type !== 'timer' && it.start >= wipe && it.start + it.duration <= t).length;
    if (showing >= best) { best = showing;when = t; }
  }
  if (when >= 0) return when;
  const shown = projector?.items.find((it) => it.type === 'code' || it.type === 'slide');
  return shown ? Math.min(duration - 0.05, shown.start + shown.duration + 1) : duration / 2;
}
/**
 * The lesson as a thumbnail shows it: no captions, and the camera on the whole room, the teacher with the board (as
 * while writing) or with the screen.
 */
export function thumbnailProject(project: StudioProject): StudioProject {
  const shots = project.shots, room = shots.find((s) => s.shot === 'wide' && s.target === 'all' && (s.view?.azimuth ?? 0) !== 0) ?? shots.find((s) => s.shot === 'wide' && s.target === 'all');
  const shot = room ?? { id: 'room', duration: 1, shot: 'wide' as const, target: 'all', view: { azimuth: 0, elevation: 4, zoom: 1 } };
  return { ...project, texts: [], shots: [{ ...shot, id: 'thumbnail', duration: Math.max(1, durationOf(project) + 1) }] };
}
