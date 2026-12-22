/**
 * Drawing a clip's frames, on the page and into a file: an MP4 or a WebM with a transparent background (made with
 * mediabunny, as Studio's films are), a GIF (gifenc), or a zip of transparent PNG frames.
 */
import { zip } from 'fflate';
import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, WebMOutputFormat, canEncodeAudio, canEncodeVideo } from 'mediabunny';
import { wavBlob } from '../../studio/audio/encode';
import { ERASER, drawBoard, eraserAt, loadBoardFonts, type ClearItem } from '../../studio/board';
import { clipShift, type CompiledClip } from './compile';
import type { Spoken } from './voice';

/** Backdrops behind the code: gradients, and plain dark. */
export const CLIP_BACKDROPS = {
  night: { label: 'Night', stops: ['#1e2a4a', '#0e1220'] },
  dusk: { label: 'Dusk', stops: ['#5b3a8c', '#d0647a'] },
  ocean: { label: 'Ocean', stops: ['#1b6f8f', '#2a3f8f'] },
  forest: { label: 'Forest', stops: ['#1f5a46', '#0f2a26'] },
  sunrise: { label: 'Sunrise', stops: ['#f0a35e', '#c8508a'] },
  plain: { label: 'Plain', stops: ['#15171d', '#15171d'] },
} as const;
export type ClipBackdrop = keyof typeof CLIP_BACKDROPS;

/** What a clip downloads as. The transparent ones have no backdrop or board behind what's drawn, to lay over other footage. */
export const CLIP_FORMATS = {
  mp4: { label: 'MP4', clear: false },
  gif: { label: 'GIF', clear: false },
  webm: { label: 'WebM, transparent', clear: true },
  png: { label: 'PNG frames, transparent', clear: true },
} as const;
export type ClipFormat = keyof typeof CLIP_FORMATS;

/**
 * Draws the clip as it stands at `time` onto a W × H canvas: code over its backdrop, or a board as it is. With no
 * backdrop (`'none'`), only the code, or the writing and diagrams, are drawn, over a transparent canvas.
 */
export function drawClip(g: CanvasRenderingContext2D, clip: CompiledClip, time: number, W: number, H: number, backdrop: ClipBackdrop | 'none') {
  if (backdrop === 'none') g.clearRect(0, 0, W, H);
  if (clip.board.kind !== 'screen') { drawBoard(g, clip.board, time, W, H, { surface: backdrop !== 'none' });drawEraser(g, clip, time, W, H);return; }
  if (backdrop === 'none') { g.save();g.translate(0, clipShift(clip, time) * H);drawBoard(g, clip.board, time, W, H, { surface: false });g.restore();return; }
  const [a, b] = CLIP_BACKDROPS[backdrop].stops, grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, a);grad.addColorStop(1, b);
  g.fillStyle = grad;g.fillRect(0, 0, W, H);
  g.save();g.translate(0, clipShift(clip, time) * H);
  drawBoard(g, clip.board, time, W, H, { surface: false });
  g.restore();
}

/** The eraser while the board is wiped: a whiteboard eraser, or a chalk duster, held upright, as tall as its band. */
function drawEraser(g: CanvasRenderingContext2D, clip: CompiledClip, time: number, W: number, H: number) {
  for (const item of clip.board.items) {
    if (item.type !== 'clear') continue;
    for (const w of (item as ClearItem).wipes ?? []) {
      if (time < w.start || time > w.start + w.duration) continue;
      const [x, y] = eraserAt(w, (time - w.start) / w.duration), h = w.band * H, wide = (h * ERASER.w) / ERASER.h, chalk = clip.board.kind === 'chalkboard';
      g.save();g.translate(x * W, y * H);
      g.shadowColor = 'rgba(0,0,0,0.3)';g.shadowBlur = h * 0.12;g.shadowOffsetX = h * 0.04;g.shadowOffsetY = h * 0.06;
      g.fillStyle = chalk ? '#9a7048' : '#2f3542';g.beginPath();g.roundRect(-wide / 2, -h / 2, wide, h, wide * 0.25);g.fill();
      g.shadowColor = 'transparent';
      // Its felt, showing at the edge that rubs the board, and a grip down the middle.
      g.fillStyle = chalk ? '#ece6da' : '#d9d4c7';g.fillRect(-wide / 2, -h / 2 + wide * 0.18, wide * 0.18, h - wide * 0.36);
      g.fillStyle = chalk ? '#7d5a39' : '#454c5c';g.beginPath();g.roundRect(-wide * 0.12, -h * 0.36, wide * 0.42, h * 0.72, wide * 0.15);g.fill();
      g.restore();
    }
  }
}

/** Loads the handwriting a clip writes in, so its first frames are drawn in it. */
export const clipFonts = (clip: CompiledClip) => loadBoardFonts([clip.board]);

/** A frame's time, in seconds, for each frame of a clip at `fps`. */
const frameTimes = (clip: CompiledClip, fps: number) => Array.from({ length: Math.max(1, Math.round(clip.length * fps)) }, (_, f) => f / fps);
const breathe = () => new Promise<void>((r) => setTimeout(r, 0));
function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas');canvas.width = width;canvas.height = height;
  return { canvas, g: canvas.getContext('2d', { willReadFrequently: true })! };
}

/** The pixel size a GIF is made at: 720p at most, which keeps the file small enough to post. */
export const gifPixels = ([w, h]: [number, number]): [number, number] => { const k = Math.min(1, 1280 / Math.max(w, h));return [Math.round(w * k), Math.round(h * k)]; };

/** A voice-over to go with a clip: its sound, and its words as captions (.srt). */
export interface ClipSound { voice: Spoken; captions: string }

/**
 * The clip in `format`, drawn frame by frame (however long each takes). A video carries the voice-over, if there is
 * one; PNG frames come with it as a WAV and its captions in the zip. A GIF has no sound.
 */
export async function clipFile(clip: CompiledClip, format: ClipFormat, width: number, height: number, backdrop: ClipBackdrop, signal: AbortSignal, progress: (done: number, total: number) => void, sound?: ClipSound): Promise<Blob> {
  await clipFonts(clip);
  if (format === 'gif') return clipGif(clip, width, height, backdrop, signal, progress);
  if (format === 'png') return clipFrames(clip, width, height, signal, progress, sound);
  return clipVideo(clip, format, width, height, backdrop, signal, progress, sound?.voice);
}

/** A voice-over resampled to 48 kHz, as video's audio encoders take it. */
async function at48k(voice: Spoken): Promise<AudioBuffer> {
  const rate = 48000, ctx = new OfflineAudioContext(1, Math.max(1, Math.ceil((voice.samples.length * rate) / voice.sampleRate)), rate);
  const buffer = ctx.createBuffer(1, voice.samples.length, voice.sampleRate);buffer.copyToChannel(voice.samples as Float32Array<ArrayBuffer>, 0);
  const src = ctx.createBufferSource();src.buffer = buffer;src.connect(ctx.destination);src.start();
  return ctx.startRendering();
}
/** The audio codec for a video's voice-over: AAC in an MP4 where the browser has it, else Opus. */
async function voiceCodec(format: 'mp4' | 'webm') {
  for (const codec of format === 'mp4' ? ['aac', 'opus'] as const : ['opus'] as const) {
    try { if (await canEncodeAudio(codec, { sampleRate: 48000, numberOfChannels: 1, bitrate: 128000 })) return codec; } catch { /* the next */ }
  }
  return undefined;
}

/** Whether this browser can make the video: MP4 (H.264), or WebM (VP9) with its alpha. */
export async function supportsClipVideo(format: 'mp4' | 'webm', width: number, height: number) {
  try { return await canEncodeVideo(format === 'mp4' ? 'avc' : 'vp9', { width, height, bitrate: 6_000_000 }); } catch { return false; }
}

/** The clip as a video at 30 frames a second: an MP4, or a WebM whose background is transparent. */
async function clipVideo(clip: CompiledClip, format: 'mp4' | 'webm', width: number, height: number, backdrop: ClipBackdrop, signal: AbortSignal, progress: (done: number, total: number) => void, voice?: Spoken): Promise<Blob> {
  if (!await supportsClipVideo(format, width, height)) throw Error(format === 'mp4' ? 'This browser can’t make MP4 video at this size. Try 720p, or a current Chrome, Edge or Safari.' : 'This browser can’t make transparent WebM video. Try a current Chrome or Edge, or download PNG frames.');
  const { canvas, g } = canvasOf(width, height), target = new BufferTarget(), clear = format === 'webm';
  const output = new Output({ format: clear ? new WebMOutputFormat() : new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  // Flat colour and sharp text: a higher rate than a film's keeps the letters crisp.
  const source = new CanvasSource(canvas, { codec: clear ? 'vp9' : 'avc', bitrate: Math.max(width, height) >= 1920 ? 8_000_000 : 5_000_000, keyFrameInterval: 2, ...(clear ? { alpha: 'keep' as const } : {}) });
  output.addVideoTrack(source, { frameRate: 30 });
  const codec = voice ? await voiceCodec(format) : undefined;
  if (voice && !codec) throw Error('This browser can’t put sound in a video. Try a current Chrome, Edge or Safari, or download PNG frames, which come with the voice-over as a WAV.');
  const audio = codec ? new AudioBufferSource({ codec, bitrate: 128000 }) : undefined;
  if (audio) output.addAudioTrack(audio);
  try {
    await output.start();
    if (audio && voice) { await audio.add(await at48k(voice));audio.close(); }
    const times = frameTimes(clip, 30);
    for (const [f, t] of times.entries()) {
      signal.throwIfAborted();
      drawClip(g, clip, t, width, height, clear ? 'none' : backdrop);
      await source.add(t, 1 / 30);
      if (f % 6 === 0 || f === times.length - 1) { progress(f + 1, times.length);await breathe(); }
    }
    source.close();await output.finalize();
  } catch (error) { await output.cancel().catch(() => {});throw error; }
  if (!target.buffer) throw Error('The encoder made no video.');
  return new Blob([target.buffer], { type: clear ? 'video/webm' : 'video/mp4' });
}

/**
 * The clip as a looping GIF at 15 frames a second, in one palette taken from frames across the clip (so colours hold
 * steady from frame to frame). A frame the same as the one before only lengthens it, so pauses cost nothing, and each
 * frame after the first holds only the pixels that changed (the rest see-through, onto the frame before), which keeps
 * a textured board small.
 */
async function clipGif(clip: CompiledClip, width: number, height: number, backdrop: ClipBackdrop, signal: AbortSignal, progress: (done: number, total: number) => void): Promise<Blob> {
  const { g } = canvasOf(width, height), fps = 15, times = frameTimes(clip, fps), pixels = () => dither(g.getImageData(0, 0, width, height).data, width);
  // The palette: every 3rd pixel of 12 frames spread over the clip, the last frame included.
  const samples: Uint8ClampedArray[] = [];
  for (let k = 0; k < 12; k++) {
    drawClip(g, clip, Math.min(clip.length, (clip.length * (k + 0.5)) / 12), width, height, backdrop);
    const d = pixels(), part = new Uint8ClampedArray(Math.ceil(d.length / 12) * 4);
    for (let i = 0, j = 0; i < d.length && j < part.length; i += 12, j += 4) part.set(d.subarray(i, i + 4), j);
    samples.push(part);
  }
  const all = new Uint8ClampedArray(samples.reduce((n, s) => n + s.length, 0));
  samples.reduce((at, s) => { all.set(s, at);return at + s.length; }, 0);
  // 255 colours, and the last entry kept for "unchanged".
  const palette = quantize(all, 255), gif = GIFEncoder(), KEEP = 255;
  while (palette.length < 256) palette.push([0, 0, 0]);
  // Delays in hundredths of a second from the clip's start, so rounding never adds up.
  const cs = (t: number) => Math.round(t * 100);
  let held: { index: Uint8Array; start: number } | undefined, before: Uint8ClampedArray | undefined, shown: Uint8Array | undefined, first = true;
  const flush = (end: number) => { if (!held) return;gif.writeFrame(held.index, width, height, { ...(first ? { palette, repeat: 0 } : { transparent: true, transparentIndex: KEEP, dispose: 1 }), delay: Math.max(2, cs(end) - cs(held.start)) * 10 });first = false; };
  for (const [f, t] of times.entries()) {
    signal.throwIfAborted();
    drawClip(g, clip, t, width, height, backdrop);
    const now = pixels();
    if (!before || !same(before, now)) {
      flush(t);
      const index = applyPalette(now, palette), frame = shown ? index.map((v, i) => (v === shown![i] ? KEEP : v)) : index;
      held = { index: frame, start: t };before = now;shown = index;
    }
    if (f % 6 === 0 || f === times.length - 1) { progress(f + 1, times.length);await breathe(); }
  }
  flush(clip.length);gif.finish();
  return new Blob([gif.bytes() as Uint8Array<ArrayBuffer>], { type: 'image/gif' });
}
/**
 * A fine, fixed pattern of light and dark added to every pixel (ordered dithering), so a backdrop's gradient and a
 * window's shadow blend in a GIF's few colours instead of breaking into bands. Fixed to the pixel, so it doesn't
 * shimmer, and a pixel that doesn't change stays the same.
 */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v / 16 - 0.5) * 14);
function dither(d: Uint8ClampedArray, width: number) {
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const n = BAYER[((Math.floor(p / width) & 3) << 2) | (p % width & 3)];
    d[i] += n;d[i + 1] += n;d[i + 2] += n;
  }
  return d;
}
function same(a: Uint8ClampedArray, b: Uint8ClampedArray) {
  const x = new Uint32Array(a.buffer, a.byteOffset, a.length >> 2), y = new Uint32Array(b.buffer, b.byteOffset, b.length >> 2);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
}

/** The clip as transparent PNG frames at 30 frames a second, numbered in order, in a zip, for a video editor. */
async function clipFrames(clip: CompiledClip, width: number, height: number, signal: AbortSignal, progress: (done: number, total: number) => void, sound?: ClipSound): Promise<Blob> {
  const { canvas, g } = canvasOf(width, height), times = frameTimes(clip, 30), files: Record<string, Uint8Array> = {};
  if (sound) {
    files['voice-over.wav'] = new Uint8Array(await wavBlob([sound.voice.samples], sound.voice.sampleRate).arrayBuffer());
    if (sound.captions) files['captions.srt'] = new TextEncoder().encode(sound.captions);
  }
  for (const [f, t] of times.entries()) {
    signal.throwIfAborted();
    drawClip(g, clip, t, width, height, 'none');
    const png = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
    if (!png) throw Error('This browser couldn’t save a frame as PNG.');
    files[`frame-${String(f + 1).padStart(5, '0')}.png`] = new Uint8Array(await png.arrayBuffer());
    if (f % 6 === 0 || f === times.length - 1) progress(f + 1, times.length);
  }
  // PNGs are compressed already: stored as they are.
  const bytes = await new Promise<Uint8Array>((res, rej) => zip(files, { level: 0 }, (e, out) => (e ? rej(e) : res(out))));
  return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/zip' });
}
