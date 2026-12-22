/**
 * A clip's voice-over: each step's line spoken in one of Ara's voices, on this device (as the Text to speech page
 * speaks), laid on one track at the moments the steps start, and written out as captions.
 */
import { speechSrt } from '../../studio/captions';
import type { Clip, CompiledClip } from './compile';

/** A line as spoken: its sound, mono. */
export interface Spoken { samples: Float32Array; sampleRate: number }
/** Speaks a line: Ara's voices on this device in the browser (src/studio/audio/tts.ts). */
export type Speaker = (text: string, voice: string, lang: string, signal?: AbortSignal) => Promise<Spoken>;

/** A line as it's spoken: spaces tidied. Tags such as <laugh> are kept for the voice. */
export const sayText = (text: string) => text.replace(/\s+/g, ' ').trim();
/** A line as it's read in captions: without the voice's tags. */
const captionText = (text: string) => sayText(text.replace(/<\s*[a-z]+\s*>/gi, ' '));
const keyOf = (voice: string, lang: string, text: string) => `${voice}|${lang}|${text}`;

/** The lines spoken so far, kept while the page is open, so a line changes only when its words or voice do. */
export class VoiceOver {
  private lines = new Map<string, Spoken>();
  constructor(private speak: Speaker) {}

  /** Each step's line, as voiced so far (undefined for a step with no line, or one not voiced yet). */
  spoken(clip: Clip): (Spoken | undefined)[] {
    return clip.steps.map((s) => (clip.voice && s.say && sayText(s.say) ? this.lines.get(keyOf(clip.voice, clip.lang ?? 'en', sayText(s.say))) : undefined));
  }
  /** Each step's line in seconds, for laying the clip out. */
  seconds(clip: Clip): (number | undefined)[] { return this.spoken(clip).map((l) => (l ? l.samples.length / l.sampleRate : undefined)); }
  /** How many of the clip's lines are still to be voiced. */
  missing(clip: Clip): number { const now = this.spoken(clip);return clip.voice ? clip.steps.filter((s, i) => s.say && sayText(s.say) && !now[i]).length : 0; }
  /** Voices the lines not voiced yet, one after another. */
  async voice(clip: Clip, progress: (done: number, total: number) => void, signal?: AbortSignal) {
    if (!clip.voice) return;
    const lang = clip.lang ?? 'en', todo = [...new Set(clip.steps.map((s) => sayText(s.say ?? '')).filter((t) => t && !this.lines.has(keyOf(clip.voice!, lang, t))))];
    for (const [n, text] of todo.entries()) {
      progress(n, todo.length);
      this.lines.set(keyOf(clip.voice, lang, text), await this.speak(text, clip.voice, lang, signal));
    }
    progress(todo.length, todo.length);
  }
}

/** When each line is said: from the start of its step, for as long as it takes. */
function said(clip: Clip, compiled: CompiledClip, lines: (Spoken | undefined)[]) {
  return clip.steps.flatMap((s, i) => {
    const l = lines[i], at = compiled.steps[i];
    return l && at && s.say ? [{ start: at.start, duration: l.samples.length / l.sampleRate, text: s.say }] : [];
  });
}

/** The voice-over as one mono track, the clip's length, at the voices' own sample rate; undefined with no lines. */
export function voiceTrack(clip: Clip, compiled: CompiledClip, lines: (Spoken | undefined)[]): Spoken | undefined {
  const parts = said(clip, compiled, lines);
  if (!parts.length) return undefined;
  const rate = lines.find(Boolean)!.sampleRate, samples = new Float32Array(Math.ceil(compiled.length * rate));
  clip.steps.forEach((_, i) => {
    const l = lines[i], at = compiled.steps[i];
    if (!l || !at) return;
    const from = Math.round(at.start * rate);
    samples.set(l.samples.subarray(0, Math.max(0, samples.length - from)), from);
  });
  return { samples, sampleRate: rate };
}

/** The voice-over's words as captions (.srt), timed as they're said in the clip; empty with no lines. */
export function clipCaptions(clip: Clip, compiled: CompiledClip, lines: (Spoken | undefined)[]): string {
  return speechSrt(said(clip, compiled, lines).map((p) => ({ ...p, text: captionText(p.text) })).filter((p) => p.text));
}
