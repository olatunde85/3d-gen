/**
 * Capture: the stage as a picture or a short film, at the sizes the places it is posted take. Picking a size shows its
 * crop frame on the stage (the view widens so the frame holds what the stage held); the capture is drawn again at
 * full size from inside the frame, frame by frame, so a film plays at the moves' own speed however long it takes to
 * make.
 *
 * - PNG: the frame as it is now. Transparent PNG: the same without the set (only the character and its shadow).
 * - MP4: 5 or 10 seconds at 30 frames a second, H.264 (made with mediabunny, as Studio's films are). Video has no
 *   transparency: on the transparent set it is filmed in the white studio.
 */
import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, canEncodeVideo } from 'mediabunny';
import type { Viewer } from '../app/viewer';
import { $, el } from '../app/ui/dom';
import { count } from '../core/usage';

export interface Size { id: string; label: string; w: number; h: number; about: string }
export const SIZES: Size[] = [
  { id: '4x5', label: '4:5', w: 1080, h: 1350, about: 'Portrait post' },
  { id: '9x16', label: '9:16', w: 1080, h: 1920, about: 'Story or reel' },
  { id: '1x1', label: '1:1', w: 1080, h: 1080, about: 'Square' },
  { id: '16x9', label: '16:9', w: 1920, h: 1080, about: 'Widescreen' },
];
type Format = 'png' | 'clear' | 'mp4-5' | 'mp4-10';
const FORMATS: [Format, string][] = [['png', 'PNG'], ['clear', 'Transparent PNG'], ['mp4-5', 'MP4 · 5 s'], ['mp4-10', 'MP4 · 10 s']];
const FPS = 30;

export interface CaptureHost {
  viewer: Viewer;
  /** A name for the files (the look's code). */
  name: () => string;
  /** Whether the set is the transparent one. */
  clear: () => boolean;
  /** Runs `make` with the stage on another set (or as it is, with null), and puts the set back after. */
  onStage: <T>(set: 'clear' | 'white' | null, make: () => Promise<T>) => Promise<T>;
  /** Resolves once the character is built. */
  whenIdle: () => Promise<void>;
  /** Called as the bar opens and closes. */
  shown: (open: boolean) => void;
}

const KEY = 'ara.style.capture';

export function captureBar(host: CaptureHost) {
  const { viewer } = host;
  const stage = $('#stage'), canvas = viewer.canvasElement;
  const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as { size?: string; format?: Format }; } catch { return {}; } })();
  let size: Size | null = null, format: Format = FORMATS.some(([f]) => f === saved.format) ? saved.format! : 'png', busy: AbortController | null = null;
  /** The size last picked, picked again when the bar opens. */
  let last = saved.size;
  const remember = () => {
    last = size?.id ?? last;
    try { localStorage.setItem(KEY, JSON.stringify({ size: last, format })); } catch { /* storage unavailable */ }
  };

  const bar = el('div', { className: 'capture-bar', hidden: true, role: 'dialog', ariaLabel: 'Capture' });
  const crop = el('div', { className: 'crop', hidden: true, ariaHidden: 'true' }, el('span', { className: 'crop-size' }));
  const cover = el('div', { className: 'capture-cover', hidden: true });
  stage.append(crop, cover, bar);

  /** The largest frame of the size's shape between the controls at the top of the stage and the bar. */
  const frameRect = (s: Size) => {
    const box = stage.getBoundingClientRect(), top = stage.querySelector('.stage-top .seg')?.getBoundingClientRect();
    const phone = matchMedia('(max-width: 760px)').matches, b = bar.getBoundingClientRect();
    const y0 = (top ? top.bottom - box.top : 48) + 12, y1 = (phone ? b.top - box.top : box.height - 60) - 12;
    // On a computer the bar is a card at the left of the stage: the frame takes the room beside it.
    const x0 = phone ? 12 : b.right - box.left + 16, x1 = box.width - (phone ? 12 : 24), availW = Math.max(40, x1 - x0), availH = Math.max(40, y1 - y0);
    const k = Math.min(availW / s.w, availH / s.h), w = Math.round(s.w * k), h = Math.round(s.h * k);
    return { x: Math.round(x0 + (availW - w) / 2), y: Math.round(y0 + (availH - h) / 2), w, h };
  };
  const place = () => {
    if (!size || bar.hidden) { crop.hidden = true; viewer.setCrop(null); return; }
    const r = frameRect(size);
    crop.hidden = false;
    Object.assign(crop.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
    crop.firstElementChild!.textContent = `${size.w} × ${size.h}`;
    viewer.setCrop(r);
  };
  new ResizeObserver(() => place()).observe(stage);

  const note = el('p', { className: 'capture-note', ariaLive: 'polite' });
  const render = () => {
    const sizes = el('div', { className: 'chips' }, ...SIZES.map((s) => {
      const b = el('button', { className: `chipb${size?.id === s.id ? ' on' : ''}`, title: `${s.about}, ${s.w} × ${s.h}` }, el('span', { textContent: s.label }), el('small', { textContent: `${s.w}×${s.h}` }));
      b.addEventListener('click', () => { size = s; remember(); render(); place(); });
      return b;
    }));
    const formats = el('div', { className: 'chips' }, ...FORMATS.map(([f, label]) => {
      const b = el('button', { className: `chipb${format === f ? ' on' : ''}`, textContent: label });
      b.addEventListener('click', () => { format = f; remember(); render(); });
      return b;
    }));
    const go = el('button', { className: 'pill solid capture-go', textContent: `Save ${format.startsWith('mp4') ? 'MP4' : 'PNG'}` });
    go.addEventListener('click', () => void make());
    const close = el('button', { className: 'capture-close', textContent: '×', ariaLabel: 'Close capture', title: 'Close' });
    close.addEventListener('click', () => toggle(false));
    if (format.startsWith('mp4') && host.clear()) note.textContent = 'Video has no transparency: it is filmed in the white studio.';
    else if (!note.dataset.done) note.textContent = '';
    bar.replaceChildren(
      el('div', { className: 'capture-head' }, el('span', { className: 'kicker', textContent: 'Capture' }), close),
      el('div', { className: 'gtitle' }, el('b', { textContent: 'Size' })), sizes,
      el('div', { className: 'gtitle' }, el('b', { textContent: 'Format' })), formats,
      el('div', { className: 'capture-foot' }, go, note));
  };

  function toggle(open: boolean = bar.hidden === true) {
    if (busy) return;
    bar.hidden = !open;
    if (open) { size = SIZES.find((s) => s.id === last) ?? SIZES[0]; delete note.dataset.done; render(); }
    else { size = null; }
    host.shown(open);
    requestAnimationFrame(place);
  }

  /** The frame drawn now, kept on the stage while the capture is made (the canvas changes size meanwhile). */
  const freeze = () => {
    const still = el('canvas', { width: canvas.width, height: canvas.height });
    still.getContext('2d')!.drawImage(canvas, 0, 0);
    const progress = el('span', { className: 'capture-progress', textContent: 'Capturing…' });
    const stop = el('button', { className: 'pill', textContent: 'Stop' });
    stop.addEventListener('click', () => busy?.abort());
    cover.replaceChildren(still, el('div', { className: 'capture-status' }, el('span', { className: 'spin' }), progress, ...(format.startsWith('mp4') ? [stop] : [])));
    cover.hidden = false;
    return progress;
  };

  async function make() {
    if (!size || busy) return;
    const s = size, f = format, ctl = new AbortController();
    busy = ctl;
    document.body.classList.add('capturing');
    await host.whenIdle();
    const progress = freeze();
    const set = f === 'clear' ? 'clear' : f.startsWith('mp4') && host.clear() ? 'white' : null;
    const name = `ara-style-${host.name().toLowerCase()}-${s.w}x${s.h}${f === 'clear' ? '-transparent' : ''}`;
    try {
      const blob = await host.onStage(set, () => (f.startsWith('mp4') ? film(s, f === 'mp4-10' ? 10 : 5, ctl.signal, (k) => { progress.textContent = `Filming ${Math.round(k * 100)}%`; }) : picture(s)));
      save(blob, `${name}.${f.startsWith('mp4') ? 'mp4' : 'png'}`);
      count('style.capture', `${f}:${s.id}`);
      note.dataset.done = '1';
      note.textContent = `Saved ${name}.${f.startsWith('mp4') ? 'mp4' : 'png'} (${(blob.size / 1048576).toFixed(1)} MB).`;
    } catch (e) {
      if (!ctl.signal.aborted) count('style.capture-failed', 'capture');
      note.dataset.done = '1';
      note.textContent = ctl.signal.aborted ? 'Stopped. Nothing was saved.' : e instanceof Error ? e.message : 'The capture could not be made.';
    } finally {
      busy = null;
      cover.hidden = true;
      cover.replaceChildren();
      document.body.classList.remove('capturing');
      render();
    }
  }

  async function picture(s: Size): Promise<Blob> {
    let out: Blob | null = null;
    await viewer.record({ width: s.w, height: s.h, frames: 1, fps: FPS, each: async (c) => { out = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png')); } });
    if (!out) throw new Error('This browser could not save the picture.');
    return out;
  }

  async function film(s: Size, seconds: number, signal: AbortSignal, step: (k: number) => void): Promise<Blob> {
    const rate = s.w * s.h >= 1920 * 1080 ? 10_000_000 : 8_000_000;
    let can = false;
    try { can = await canEncodeVideo('avc', { width: s.w, height: s.h, bitrate: rate }); } catch { /* not at all */ }
    if (!can) throw new Error('This browser can’t make MP4 video at this size. Try a current Chrome, Edge or Safari, or save a PNG.');
    const target = new BufferTarget(), output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
    const source = new CanvasSource(canvas, { codec: 'avc', bitrate: rate, keyFrameInterval: 2 });
    output.addVideoTrack(source, { frameRate: FPS });
    const frames = seconds * FPS;
    try {
      await output.start();
      await viewer.record({
        width: s.w, height: s.h, frames, fps: FPS,
        each: async (_, i) => {
          signal.throwIfAborted();
          await source.add(i / FPS, 1 / FPS);
          if (i % 6 === 0 || i === frames - 1) { step((i + 1) / frames); await new Promise((r) => setTimeout(r, 0)); }
        },
      });
      source.close();
      await output.finalize();
    } catch (e) {
      await output.cancel().catch(() => {});
      throw e;
    }
    if (!target.buffer) throw new Error('The encoder made no video.');
    return new Blob([target.buffer], { type: 'video/mp4' });
  }

  function save(blob: Blob, file: string) {
    const url = URL.createObjectURL(blob), a = el('a', { href: url, download: file });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  return { toggle, get open() { return !bar.hidden; } };
}
