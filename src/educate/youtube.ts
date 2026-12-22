/**
 * What a lesson needs on YouTube besides its video: a captions file, chapters for the description, and the moment for
 * a thumbnail. All of it comes from the lesson as made into a scene, so the timings are the video's own.
 */
import { ROLL_TIME } from '../studio/board';
import { speechSrt } from '../studio/captions';
import { readableMaths } from '../studio/maths';
import { durationOf, type StudioProject } from '../studio/project';
import type { Lesson, StepType } from './lesson';

// ---- Captions ----

/** The teacher's words as a captions file (SubRip, .srt), timed as they're spoken in the video. */
export const captionsSrt = (project: StudioProject): string => speechSrt(project.audio.speech);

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
