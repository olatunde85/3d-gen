/**
 * Pictures of the character as it would look with a change (another way of wearing a piece, another colour), made
 * in the background so the cards beside the stage show the user's own character, not a stock photo.
 *
 * A second build worker and a viewer on a canvas off the page make them one at a time, after the character on the
 * stage has been built. Asking again replaces the queue (pictures already made are kept), so changing the outfit
 * never waits behind pictures of the last one.
 */
import type { AssetLibrary } from '../core/assets';
import type { HumanParams } from '../core/params';
import type { Clip } from '../core/anim/clips';
import { Engine } from '../app/engine';
import { Viewer } from '../app/viewer';

interface Job { key: string; params: HumanParams; done: (url: string) => void }

export class Previews {
  private engine: Engine;
  private viewer: Viewer;
  private made = new Map<string, string>();
  private queue: Job[] = [];
  private busy = false;

  constructor(lib: AssetLibrary, assetsUrl: string, private pose: () => Clip | null, private span = 0.8) {
    this.engine = new Engine(lib, assetsUrl);
    const canvas = document.createElement('canvas');
    // On the page (so it has a size) but out of sight.
    canvas.style.cssText = 'position:fixed;left:-10000px;top:0;width:240px;height:320px;pointer-events:none';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.append(canvas);
    this.viewer = new Viewer(canvas, (f) => lib.textureUrl(f));
    this.viewer.paused = true;
    this.viewer.setStage('wall');
  }

  /** Changes textures as they load, as the stage does (see Viewer.textureHook). */
  textureHook(hook: Viewer['textureHook']) {
    this.viewer.textureHook = hook;
  }

  /** Forgets the pictures made (after a change the parameters don't show, such as the chest mark). */
  forget() {
    this.made.clear();
  }

  /** The picture of `params` if it has been made. */
  get(params: HumanParams): string | undefined {
    return this.made.get(key(params));
  }

  /** Asks for pictures of these characters, in order, replacing what was still waiting; each calls back when made. */
  want(list: { params: HumanParams; done: (url: string) => void }[]) {
    this.queue = [];
    for (const x of list) {
      const k = key(x.params), url = this.made.get(k);
      if (url) x.done(url);
      else this.queue.push({ key: k, params: x.params, done: x.done });
    }
    void this.run();
  }

  private async run() {
    if (this.busy) return;
    this.busy = true;
    try {
      for (let job = this.queue.shift(); job; job = this.queue.shift()) {
        const made = this.made.get(job.key);
        if (made) { job.done(made); continue; }
        try {
          const ch = await this.engine.build(job.params);
          this.viewer.show(ch);
          const blob = await this.viewer.still(this.pose(), 1.2, this.span);
          if (!blob) continue;
          const url = URL.createObjectURL(blob);
          this.made.set(job.key, url);
          job.done(url);
        } catch {
          /* a picture that can't be made is left out */
        }
      }
    } finally {
      this.busy = false;
    }
  }
}

/** What a picture depends on: everything but the name. */
export const key = (p: HumanParams) => JSON.stringify({ ...p, name: '' });
