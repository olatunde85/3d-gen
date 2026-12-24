/**
 * App state: the character parameters, the built character and the export settings. Parts of
 * the UI subscribe to changes instead of calling each other:
 *  - 'sync': parameters were replaced (preset, randomize, link), so controls refresh;
 *  - 'params': any parameter change (a new build is needed);
 *  - 'export': export settings changed;
 *  - 'character': a new character was built;
 *  - 'clip': a clip started playing in the viewer ('bind' for the bind pose);
 *  - 'imported': an imported character (a model file) was opened, or Ara's own character came back.
 */
import type { Character } from '../../core/human';
import { DEFAULT_PARAMS, type HumanParams } from '../../core/params';
import { DEFAULT_EXPORT, type ExportSettings } from '../../export';

type Events = { sync: []; params: []; export: []; character: [Character, HumanParams, number]; clip: [string]; imported: [] };

export class Store {
  params: HumanParams;
  current: Character | undefined;
  /** The imported character shown instead of one built from params (its ID), kept across reloads. */
  imported: string | undefined = savedImport();
  readonly exportSettings: ExportSettings = loadExportSettings();
  private listeners: { [K in keyof Events]: ((...a: Events[K]) => void)[] } = { sync: [], params: [], export: [], character: [], clip: [], imported: [] };

  /** `key`: where the character is kept between visits (Ara Style keeps its own, apart from the builder's). */
  constructor(readonly key = '3dgen.human') {
    this.params = loadSaved(key) ?? { ...DEFAULT_PARAMS, name: 'Athletic man' };
  }

  on<K extends keyof Events>(event: K, fn: (...a: Events[K]) => void): void {
    this.listeners[event].push(fn);
  }
  emit<K extends keyof Events>(event: K, ...a: Events[K]): void {
    for (const fn of this.listeners[event]) fn(...a);
  }

  /** Change some parameters and rebuild (controls refresh when age or the outfit change: they gate others). */
  set(patch: Partial<HumanParams>): void {
    this.params = { ...this.params, ...patch };
    if ('age' in patch || 'outfit' in patch) this.emit('sync');
    this.emit('params');
  }

  /** Replace every parameter (preset, randomize) and rebuild. */
  replaceAll(p: HumanParams): void {
    this.params = p;
    this.emit('sync');
    this.emit('params');
  }

  /** Change parameters without a rebuild (the character's name). */
  setQuiet(patch: Partial<HumanParams>): void {
    this.params = { ...this.params, ...patch };
  }

  /** A newly built character, from the parameters it was built with. */
  setCharacter(ch: Character, p: HumanParams, ms: number): void {
    this.current = ch;
    try {
      localStorage.setItem(this.key, JSON.stringify(p));
    } catch {
      /* storage unavailable */
    }
    this.emit('character', ch, p, ms);
  }

  /** Shows an imported character (a model file) instead of building one from params. */
  useImported(ch: Character): void {
    this.imported = ch.imported;
    try { localStorage.setItem('3dgen.imported', ch.imported ?? ''); } catch { /* storage unavailable */ }
    this.current = ch;
    this.emit('imported');
    this.emit('character', ch, ch.params, 0);
  }

  /** Back to the character built from params. */
  leaveImported(): void {
    this.imported = undefined;
    try { localStorage.removeItem('3dgen.imported'); } catch { /* storage unavailable */ }
    this.emit('imported');
    this.emit('sync');
    this.emit('params');
  }

  setExport(patch: Partial<ExportSettings>): void {
    Object.assign(this.exportSettings, patch);
    try {
      localStorage.setItem('3dgen.export', JSON.stringify(this.exportSettings));
    } catch {
      /* storage unavailable */
    }
    // Rigged modes need a skeleton.
    if (this.exportSettings.mode !== 'static' && this.params.rig === 'none' && !this.imported) this.set({ rig: 'game' });
    this.emit('export');
  }
}

function savedImport(): string | undefined {
  try { return localStorage.getItem('3dgen.imported') || undefined; } catch { return undefined; }
}

/** The character kept under `key` (the builder's by default), or null. */
export function loadSaved(key = '3dgen.human'): HumanParams | null {
  try {
    const s = localStorage.getItem(key);
    return s ? { ...DEFAULT_PARAMS, ...JSON.parse(s) } : null;
  } catch {
    return null;
  }
}

function loadExportSettings(): ExportSettings {
  try {
    return { ...DEFAULT_EXPORT, ...JSON.parse(localStorage.getItem('3dgen.export') ?? '{}') };
  } catch {
    return { ...DEFAULT_EXPORT };
  }
}
