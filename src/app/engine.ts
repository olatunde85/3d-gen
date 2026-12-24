/** Main-thread client for the generation worker (see worker.ts). */
import type { AssetLibrary } from '../core/assets';
import type { Character } from '../core/human';
import type { HumanParams } from '../core/params';
import type { Equipment } from '../core/props/equip';
import type { ExportFile, ExportSettings } from '../export';
import type { FromWorker, ToWorker } from './worker';
import { loadedPacks, onPacksChange } from '../core/packs/registry';

type Progress = (label: string, frac?: number) => void;
/** A request without its id (distributes over the message union). */
type WorkerRequest = ToWorker extends infer T ? (T extends { id: number } ? Omit<T, 'id' | 'assets'> : never) : never;
interface Pending {
  resolve: (v: never) => void;
  reject: (e: Error) => void;
  progress?: Progress;
}

export class Engine {
  private worker!: Worker;
  private pending = new Map<number, Pending>();
  private next = 1;

  /** `lib` receives the textures the worker generates, so the viewer can show them. */
  constructor(private lib: AssetLibrary, private assets: string) {
    this.start();
    // The worker exports animations too, so it gets every content pack this page has, now and as they change.
    onPacksChange(() => this.sendPacks());
  }

  private start() {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    this.worker = worker;
    this.send({ type: 'init', assets: this.assets });
    this.sendPacks();
    // A worker that fails to load or crashes fails every pending call (instead of hanging).
    worker.onerror = (e) => {
      if (worker !== this.worker) return;
      const err = Object.assign(new Error(e.message || 'generation worker failed to start'), { workerFailed: true });
      for (const p of this.pending.values()) p.reject(err);
      this.pending.clear();
    };
    worker.onmessage = (e: MessageEvent<FromWorker>) => {
      if (worker !== this.worker) return;
      const m = e.data;
      const p = this.pending.get(m.id);
      if (!p) return;
      if (m.type === 'progress') return p.progress?.(m.label, m.frac);
      this.pending.delete(m.id);
      if (m.type === 'error') return p.reject(new Error(m.message));
      if (m.type === 'built') {
        for (const [name, data] of m.textures) this.lib.registerTexture(name, data);
        return p.resolve(m.ch as never);
      }
      p.resolve(m.file as never);
    };
  }

  /**
   * Starts a fresh worker in place of this one (calls still waiting on the old one fail), for a page that wants to try
   * again after something went wrong.
   */
  restart() {
    this.worker.terminate();
    const err = new Error('The character builder was restarted.');
    for (const p of this.pending.values()) p.reject(err);
    this.pending.clear();
    this.start();
  }

  private sendPacks() {
    this.send({ type: 'packs', packs: loadedPacks().map((p) => ({ text: p.text, url: p.url })) });
  }

  private send(m: ToWorker, transfer: Transferable[] = []) {
    this.worker.postMessage(m, transfer);
  }

  private call<T>(m: WorkerRequest, progress?: Progress): Promise<T> {
    const id = this.next++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (v: never) => void, reject, progress });
      this.send({ ...m, id, assets: this.assets } as ToWorker);
    });
  }

  /**
   * Makes an imported character (with its textures) the one exports use, with `equipment` (its props) added to it
   * when given: the character with them comes back.
   */
  use(ch: Character, textures: [string, Uint8Array][], equipment?: Equipment): Promise<Character> {
    return this.call({ type: 'use', ch, textures, ...(equipment ? { equipment } : {}) });
  }

  /** Builds a character. If the worker itself failed (it didn't load, or crashed), a fresh one tries once more. */
  async build(params: HumanParams, progress?: Progress): Promise<Character> {
    try {
      return await this.call<Character>({ type: 'build', params }, progress);
    } catch (e) {
      if (!(e as { workerFailed?: boolean }).workerFailed) throw e;
      this.restart();
      return this.call<Character>({ type: 'build', params }, progress);
    }
  }

  /** Exports the most recently built character. */
  export(settings: ExportSettings, previewPng: Uint8Array | undefined, progress?: Progress): Promise<ExportFile> {
    return this.call({ type: 'export', settings, previewPng }, progress);
  }
}
