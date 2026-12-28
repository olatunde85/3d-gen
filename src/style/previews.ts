/**
 * Pictures of the character as it would look with a change (another way of wearing a piece, another colour), made
 * in the background so the cards beside the stage show the user's own character, not a stock photo.
 *
 * The stage's build worker and a viewer on a canvas off the page make them one at a time, each once the character on
 * the stage has been built and the user has paused (no click or key for a moment), with a frame drawn between them, so
 * a change the user asks for doesn't wait behind a picture and the stage keeps moving while they come. Asking again
 * replaces the queue (pictures already made are kept, the most recently used of them), so changing the outfit never
 * waits behind pictures of the last one.
 */
import type { AssetLibrary } from '../core/assets';
import type { HumanParams } from '../core/params';
import type { Clip } from '../core/anim/clips';
import type { Engine } from '../app/engine';
import { Viewer } from '../app/viewer';

interface Job { key: string; params: HumanParams; done: (url: string) => void }

/** The pictures kept (small JPEGs); the least recently used go first. */
const KEEP_PICTURES = 160;
/** Textures the picture viewer keeps: those used by the last this many pictures (one outfit's ways, and the next). */
const KEEP_TEXTURES_FOR = 12;
/** How long the user has to pause (no click or key) before a picture is made, in ms. */
const QUIET_MS = 1200;
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class Previews {
  private viewer: Viewer;
  private made = new Map<string, string>();
  private queue: Job[] = [];
  private busy = false;
  /** Whether pictures are being made (or waiting to be). */
  get working() { return this.busy; }
  private lastInput = performance.now();
  /** Called with true when pictures start being made and false once none are waiting (the stage holds its walk meanwhile). */
  onBusy?: (busy: boolean) => void;

  /** `engine` builds the characters (the stage's own, so one copy of the data serves both); `idle` resolves once the stage's character is built. */
  constructor(lib: AssetLibrary, private engine: Engine, private idle: () => Promise<void>, private pose: () => Clip | null, private span = 0.8) {
    const canvas = document.createElement('canvas');
    // On the page (so it has a size) but out of sight.
    canvas.style.cssText = 'position:fixed;left:-10000px;top:0;width:240px;height:320px;pointer-events:none';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.append(canvas);
    this.viewer = new Viewer(canvas, (f) => lib.textureUrl(f));
    this.viewer.paused = true;
    this.viewer.setStage('wall');
    const touch = () => { this.lastInput = performance.now(); };
    for (const t of ['pointerdown', 'keydown'] as const) addEventListener(t, touch, { capture: true, passive: true });
  }

  /** Once the stage's character is built and the user has paused. */
  private async quiet() {
    for (;;) {
      await this.idle();
      const wait = this.lastInput + QUIET_MS - performance.now();
      if (wait <= 0) return;
      await sleep(wait);
    }
  }

  /** Changes textures as they load, as the stage does (see Viewer.textureHook). */
  textureHook(hook: Viewer['textureHook']) {
    this.viewer.textureHook = hook;
  }

  /** Forgets the pictures made (after a change the parameters don't show, such as the chest mark). */
  forget() {
    for (const url of this.made.values()) URL.revokeObjectURL(url);
    this.made.clear();
  }

  /** The picture of `params` if it has been made. */
  get(params: HumanParams): string | undefined {
    return this.hit(pictured(params));
  }

  /** A picture made, marked as just used. */
  private hit(k: string): string | undefined {
    const url = this.made.get(k);
    if (url) { this.made.delete(k); this.made.set(k, url); }
    return url;
  }

  private keep(k: string, url: string) {
    this.made.set(k, url);
    for (const [old, u] of this.made) {
      if (this.made.size <= KEEP_PICTURES) break;
      URL.revokeObjectURL(u);
      this.made.delete(old);
    }
  }

  /** Asks for pictures of these characters, in order, replacing what was still waiting; each calls back when made. */
  want(list: { params: HumanParams; done: (url: string) => void }[]) {
    this.queue = [];
    for (const x of list) {
      const k = pictured(x.params), url = this.hit(k);
      if (url) x.done(url);
      else this.queue.push({ key: k, params: x.params, done: x.done });
    }
    void this.run();
  }

  private async run() {
    if (this.busy) return;
    if (!this.queue.length) return;
    this.busy = true;
    this.onBusy?.(true);
    try {
      for (let job = this.queue.shift(); job; job = this.queue.shift()) {
        // The stage's character first, and a frame for the stage between pictures.
        const asked = this.queue;
        await this.quiet();
        await nextFrame();
        // Asked again meanwhile: the new list says what's wanted (this one is in it if it still is).
        if (asked !== this.queue) continue;
        const made = this.hit(job.key);
        if (made) { job.done(made); continue; }
        try {
          await this.quiet();
          const ch = await this.engine.build(job.params);
          await nextFrame();
          this.viewer.show(ch);
          await nextFrame();
          await this.viewer.prepare();
          const blob = await this.viewer.still(this.pose(), 1.2, this.span);
          // The picture is all that's wanted of it: the character's data goes until the next one.
          this.viewer.clear();
          this.viewer.dropTextures(KEEP_TEXTURES_FOR);
          if (!blob) continue;
          const url = URL.createObjectURL(blob);
          this.keep(job.key, url);
          job.done(url);
        } catch {
          /* a picture that can't be made is left out */
        }
      }
    } finally {
      this.busy = false;
      this.onBusy?.(false);
    }
  }
}

/** What a character depends on: everything but the name. */
export const key = (p: HumanParams) => JSON.stringify({ ...p, name: '' });
/** Whether an accessory is a pair of socks. */
const isSock = (id: string) => id.endsWith('_socks');
/**
 * What a picture depends on: the character but its shoes and socks, which the picture's framing (head to mid-shin)
 * leaves out, so another pair of shoes keeps the pictures already made.
 */
const pictured = (p: HumanParams) => JSON.stringify({
  ...p, name: '', shoes: '', accessories: p.accessories.filter((a) => !isSock(a)),
  garmentStyles: Object.fromEntries(Object.entries(p.garmentStyles).filter(([id]) => !isSock(id) && id !== p.shoes)),
});
