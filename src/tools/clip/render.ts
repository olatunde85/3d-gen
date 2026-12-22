/** Drawing a clip's frames, on the page and into a video (MP4, made with mediabunny as Studio's films are). */
import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, canEncodeVideo } from 'mediabunny';
import { drawBoard } from '../../studio/board';
import { clipShift, type CompiledClip } from './compile';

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

/** Draws the clip as it stands at `time` onto a W × H canvas. */
export function drawClip(g: CanvasRenderingContext2D, clip: CompiledClip, time: number, W: number, H: number, backdrop: ClipBackdrop) {
  const [a, b] = CLIP_BACKDROPS[backdrop].stops, grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, a);grad.addColorStop(1, b);
  g.fillStyle = grad;g.fillRect(0, 0, W, H);
  g.save();g.translate(0, clipShift(clip, time) * H);
  drawBoard(g, clip.board, time, W, H, { surface: false });
  g.restore();
}

export async function supportsClipMp4(width: number, height: number) {
  try { return await canEncodeVideo('avc', { width, height, bitrate: 6_000_000 }); } catch { return false; }
}

/** The clip as an MP4 at 30 frames a second, drawn frame by frame (however long each takes). */
export async function clipMp4(clip: CompiledClip, width: number, height: number, backdrop: ClipBackdrop, signal: AbortSignal, progress: (done: number, total: number) => void): Promise<Blob> {
  if (!await supportsClipMp4(width, height)) throw Error('This browser can’t make MP4 video at this size. Try 720p, or a current Chrome, Edge or Safari.');
  const canvas = document.createElement('canvas');canvas.width = width;canvas.height = height;
  const g = canvas.getContext('2d')!, target = new BufferTarget(), output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  // Flat colour and sharp text: a higher rate than a film's keeps the letters crisp.
  const source = new CanvasSource(canvas, { codec: 'avc', bitrate: Math.max(width, height) >= 1920 ? 8_000_000 : 5_000_000, keyFrameInterval: 2 });
  output.addVideoTrack(source, { frameRate: 30 });
  try {
    await output.start();
    const total = Math.round(clip.length * 30);
    for (let f = 0; f < total; f++) {
      signal.throwIfAborted();
      drawClip(g, clip, f / 30, width, height, backdrop);
      await source.add(f / 30, 1 / 30);
      if (f % 6 === 0 || f === total - 1) { progress(f + 1, total);await new Promise<void>((r) => setTimeout(r, 0)); }
    }
    source.close();await output.finalize();
  } catch (error) { await output.cancel().catch(() => {});throw error; }
  if (!target.buffer) throw Error('The encoder made no video.');
  return new Blob([target.buffer], { type: 'video/mp4' });
}
