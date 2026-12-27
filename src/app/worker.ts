/**
 * Generation worker: builds characters and runs exports off the main thread,
 * so the UI and the 3D view stay fluid while they work. Messages are handled
 * one at a time, in order.
 */
import { AssetLibrary, fetchSource } from '../core/assets';
import { buildHuman, type Character } from '../core/human';
import { neededTargets } from '../core/morph';
import { packCharacterItems } from '../core/packs/format';
import type { HumanParams } from '../core/params';
import type { ExportFile, ExportSettings } from '../export';
import type { Equipment } from '../core/props/equip';

export type ToWorker =
  | { type: 'init'; assets: string }
  | { type: 'packs'; packs: { text: string; url?: string }[] }
  | { type: 'use'; id: number; assets: string; ch: Character; textures: [string, Uint8Array][]; equipment?: Equipment }
  | { type: 'build'; id: number; assets: string; params: HumanParams }
  | { type: 'export'; id: number; assets: string; settings: ExportSettings; previewPng?: Uint8Array };

export type FromWorker =
  | { type: 'progress'; id: number; label: string; frac?: number }
  | { type: 'built'; id: number; ch: Character; textures: [string, Uint8Array][] }
  | { type: 'exported'; id: number; file: ExportFile }
  | { type: 'error'; id: number; message: string };

let lib: Promise<AssetLibrary> | undefined;
let current: Character | undefined;
let packsUsed = false;
/** The latest pack sync: a build waits for it, so a character wearing a pack's garment finds it. */
let packsSynced: Promise<void> = Promise.resolve();
const sent = new Set<string>();
const post = (m: FromWorker, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(m, transfer);

/** Generated textures (fabrics, tattoos, hair, props) the main thread hasn't seen yet. */
function unsent(L: AssetLibrary): [string, Uint8Array][] {
  const textures: [string, Uint8Array][] = [];
  for (const name of L.generatedNames())
    if (!sent.has(name)) {
      sent.add(name);
      textures.push([name, L.peekTexture(name)!]);
    }
  return textures;
}

/** The asset library, loaded on first use. Body shapes load as each character needs them (see AssetLibrary.initWeb). */
function start(assets: string): Promise<AssetLibrary> {
  if (!lib) {
    const load = new AssetLibrary(fetchSource(assets)).initWeb();
    // A load that fails (the connection dropped) is tried again by the next request.
    load.catch(() => { if (lib === load) lib = undefined; });
    lib = load;
  }
  return lib;
}

async function handle(m: ToWorker) {
  // Content packs and exporting load their code when first needed, so the first character isn't kept waiting for it
  // (with no packs, and none added before, there's nothing to sync).
  if (m.type === 'packs') {
    if (!m.packs.length && !packsUsed) return;
    packsUsed = true;
    packsSynced = packsSynced.then(() => import('../core/packs/registry')).then((r) => r.syncPacks(m.packs)).catch(() => undefined);
    return packsSynced;
  }
  if (m.type === 'init') return void start(m.assets);
  try {
    // Every request says where the data is, so a request that arrives before 'init' still finds it.
    const L = await start(m.assets);
    if (m.type === 'use') {
      // An imported character: it isn't built here, it's exported as it is, with any props it's given.
      for (const [name, bytes] of m.textures) if (!L.hasTexture(name)) L.registerTexture(name, bytes);
      current = m.equipment ? (await import('../core/props/equip')).equipCharacter(m.ch, m.equipment, L) : m.ch;
      post({ type: 'built', id: m.id, ch: current, textures: unsent(L) });
    } else if (m.type === 'build') {
      await L.loadTargets(neededTargets(L, m.params));
      if (packCharacterItems(m.params).length) await packsSynced;
      current = await buildHuman(L, m.params, { onStage: (label) => post({ type: 'progress', id: m.id, label }) });
      post({ type: 'built', id: m.id, ch: current, textures: unsent(L) });
    } else {
      if (!current) throw new Error('no character built yet');
      const { planExport, runExport } = await import('../export');
      const plan = planExport(current, m.settings);
      const file = await runExport(L, current, plan, {
        previewPng: m.previewPng,
        onProgress: (label, frac) => post({ type: 'progress', id: m.id, label, frac }),
      });
      post({ type: 'exported', id: m.id, file }, [file.data.buffer]);
    }
  } catch (e) {
    post({ type: 'error', id: 'id' in m ? m.id : -1, message: (e as Error).message ?? String(e) });
  }
}

let chain = Promise.resolve();
// Chunks this worker loads later (packs, exports, props) share code with this file. If a browser runs this file a
// second time for them, the first copy keeps handling messages, with the character it has built.
const scope = self as unknown as { araGeneration?: true };
if (!scope.araGeneration) {
  scope.araGeneration = true;
  self.onmessage = (e: MessageEvent<ToWorker>) => {
    chain = chain.then(() => handle(e.data)).catch(() => undefined);
  };
}
