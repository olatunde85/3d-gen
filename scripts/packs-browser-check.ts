/**
 * Imports in a real browser. Content packs: adding a pack in the Packs window, importing animation files, its
 * animations in the builder's browser and exports (made in the builder's worker), the pack kept across a reload and
 * shared with Studio, a film link that loads the pack it needs, and a pack in use that can't be removed. Characters: a
 * rigged model opened as an imported character, playing and exporting animations, kept across a reload. The test
 * files are made from Ara's own characters and animations.
 *   npm run test:packs:browser   (--no-build reuses dist/; SHOTS=<folder> saves screenshots; CHROME=<path>)
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { tmpdir } from 'node:os';
import type { Readable, Writable } from 'node:stream';
import { Texture, TextureLoader } from 'three';
import { build } from 'vite';
import { fileLink } from '../src/app/links';
import { buildHuman } from '../src/core/human';
import { DEFAULT_PARAMS, PRESETS } from '../src/core/params';
import { buildPack } from '../src/three/packs/build';
import { DEFAULT_EXPORT, planExport, runExport } from '../src/export';
import { presetCode } from '../src/studio/project';
import { nodeLibrary } from './node-assets';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOTS = process.env.SHOTS;

// The test pack: Ara's own wave and walk, exported and converted back.
(globalThis as { self?: unknown }).self ??= globalThis;
TextureLoader.prototype.load = function (_url: string, onLoad?: (t: Texture) => void) { const t = new Texture();onLoad?.(t);return t; } as TextureLoader['load'];
const lib = await nodeLibrary(), ch = await buildHuman(lib, { ...DEFAULT_PARAMS, ...PRESETS['The Adventurer'], detail: 'low' });
const glb = await runExport(lib, ch, planExport(ch, { ...DEFAULT_EXPORT, mode: 'animated', format: 'glb', packaging: 'embedded', clips: ['wave', 'walk'], stageProps: false }));
// FBX files as Mixamo gives them, for importing in the Packs window: one of them twice, as a numbered copy.
const fbx = await runExport(lib, ch, planExport(ch, { ...DEFAULT_EXPORT, mode: 'animated', format: 'fbx', packaging: 'embedded', clips: ['cheer'], stageProps: false }));
const downloads = mkdtempSync(join(tmpdir(), 'packs-files-'));
for (const name of ['victory cheer.fbx', 'victory cheer (2).fbx']) writeFileSync(join(downloads, name), fbx.data);
// A rigged character model from another tool, without animations (Ara's own export stands in for one).
const model = await runExport(lib, ch, planExport(ch, { ...DEFAULT_EXPORT, mode: 'rigged', format: 'fbx', packaging: 'embedded', clips: [], stageProps: false }));
writeFileSync(join(downloads, 'Hero Model.fbx'), model.data);
const PACK = JSON.stringify(await buildPack({ id: 'check-moves', name: 'Check moves', author: 'Ara', license: 'CC0-1.0', animations: [
  { file: 'moves.glb', clip: 'Wave', id: 'big_wave', name: 'Big wave', category: 'Emotes' },
  { file: 'moves.glb', clip: 'Walk', id: 'stroll', name: 'Stroll', category: 'Locomotion' },
] }, async () => glb.data));

if (!process.argv.includes('--no-build')) await build({ logLevel: 'error' });
const dist = join(import.meta.dirname, '../dist');
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg' };
const server = createServer((req, res) => {
  const path = decodeURIComponent((req.url ?? '/').split('?')[0]);
  // The pack, as a host that lets other sites read it serves it.
  if (path === '/packs/check-moves.ara-pack.json') { res.setHeader('content-type', 'application/json');res.setHeader('access-control-allow-origin', '*');res.end(PACK);return; }
  let p = join(dist, path);
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
  if (!p.startsWith(dist) || !existsSync(p)) { res.statusCode = 404;res.end();return; }
  res.setHeader('content-type', TYPES[extname(p)] ?? 'application/octet-stream');res.end(readFileSync(p));
});
await new Promise<void>((r) => server.listen(4473, '127.0.0.1', r));
const site = 'http://127.0.0.1:4473', packUrl = `${site}/packs/check-moves.ara-pack.json`;

const profile = mkdtempSync(join(tmpdir(), 'packs-check-'));
const chrome = spawn(CHROME, ['--headless=new', '--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', `--user-data-dir=${profile}`, '--remote-debugging-pipe', '--window-size=1400,1000', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const toChrome = chrome.stdio[3] as Writable, fromChrome = chrome.stdio[4] as Readable;
let nextId = 0, session: string | undefined, buf = '';
const pending = new Map<number, (m: { result?: unknown; error?: { message: string } }) => void>();
const errors: string[] = [];
fromChrome.on('data', (c: Buffer) => {
  buf += c.toString('utf8');let i;
  while ((i = buf.indexOf('\0')) >= 0) {
    const m = JSON.parse(buf.slice(0, i));buf = buf.slice(i + 1);
    if (m.id !== undefined) pending.get(m.id)?.(m);
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  }
});
function send<T = Record<string, unknown>>(method: string, params: object = {}, withSession = true): Promise<T> {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    pending.set(id, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result as T)));
    toChrome.write(JSON.stringify({ id, method, params, ...(withSession && session ? { sessionId: session } : {}) }) + '\0');
  });
}
async function e<T = unknown>(js: string): Promise<T> {
  const r = await send<{ result: { value: T }; exceptionDetails?: { text: string; exception?: { description?: string } } }>('Runtime.evaluate', { expression: js, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}
async function w(js: string, what: string, ms = 120000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await e<boolean>(js).catch(() => false)) return;await new Promise((r) => setTimeout(r, 150)); }
  throw new Error(`timed out waiting for ${what}`);
}
const pause = (ms = 300) => new Promise((r) => setTimeout(r, ms));
async function shot(name: string) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  const r = await send<{ data: string }>('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(r.data, 'base64'));
}
async function go(url: string) { await send('Page.navigate', { url });await pause(800);await w('document.readyState==="complete"', 'page load'); }
const assert = (ok: unknown, what: string) => { if (!ok) throw new Error(what); };
const results: [string, boolean, string?][] = [];
async function step(name: string, fn: () => Promise<void>) {
  try { await fn();results.push([name, true]); } catch (error) { results.push([name, false, (error as Error).message]);await shot(`failed-${results.length}`); }
}

const { targetId } = await send<{ targetId: string }>('Target.createTarget', { url: 'about:blank' }, false);
session = (await send<{ sessionId: string }>('Target.attachToTarget', { targetId, flatten: true }, false)).sessionId;
await send('Page.enable');await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 1000, deviceScaleFactor: 1, mobile: false });
const builderReady = 'window.ara?.store.current && document.querySelector("#loading").hidden';

await step('Builder: add a pack by its address in the Packs window', async () => {
  await go(`${site}/app/#demo`);await w(builderReady, 'the builder');
  await e('document.querySelector(".anim-browse").click()');await w('document.querySelector("#anim-pop.open")', 'the animation browser');
  await e('document.querySelector(".anim-packs").click()');await w('document.getElementById("packs-dialog")?.open', 'Packs');
  await e(`(()=>{document.querySelector('#packs-dialog .pk-address').open=true;const i=document.querySelector('#packs-dialog [data-r=url]');i.value=${JSON.stringify(packUrl)};document.querySelector('#packs-dialog [data-r=add]').click();})()`);
  await w('/Added Check moves: 2 animations/.test(document.querySelector("#packs-dialog [data-r=status]").textContent)', 'the pack added');
  assert(/1 pack · 2 animations/.test(await e<string>('document.querySelector("#packs-dialog [data-r=summary]").textContent')), 'summary');
  await shot('1-packs-window');
});
await step('Builder: animation files dropped in become a pack, with names and groups filled in and copies skipped', async () => {
  const { root } = await send<{ root: { nodeId: number } }>('DOM.getDocument');
  const { nodeId } = await send<{ nodeId: number }>('DOM.querySelector', { nodeId: root.nodeId, selector: '#packs-dialog [data-r=file]' });
  await send('DOM.setFileInputFiles', { nodeId, files: ['victory cheer.fbx', 'victory cheer (2).fbx'].map((f) => join(downloads, f)) });
  await w('/Imported 1 animation into My animations/.test(document.querySelector("#packs-dialog [data-r=status]").textContent)', 'the import', 120000);
  assert(/Skipped 1: victory cheer \(2\)\.fbx \(the same as victory cheer\.fbx\)/.test(await e<string>('document.querySelector("#packs-dialog [data-r=status]").textContent')), 'the copy skipped');
  const fields = await e<string[]>('[...document.querySelectorAll("#packs-dialog .pk-edit [data-field]")].map(f=>f.value)');
  assert(fields.join('|') === 'My animations|Victory cheer|Emotes', `editor: ${fields.join('|')}`);
  await shot('2-imported');
});
await step('Builder: renaming an imported animation updates the lists at once', async () => {
  await e(`(()=>{const i=document.querySelector('#packs-dialog .pk-edit [data-field=name]');i.value='Big cheer';i.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await e('document.querySelector("#packs-dialog [data-r=done]").click()');
  await w('[...document.querySelectorAll(".anim-tab")].some(t=>t.firstChild.textContent==="My animations")', 'the imported pack\'s tab');
  await e('[...document.querySelectorAll(".anim-tab")].find(t=>t.firstChild.textContent==="My animations").click()');
  const names = await e<string>('[...document.querySelectorAll(".anim-clip")].map(b=>b.firstChild.textContent).join()');
  assert(names === 'Big cheer', `renamed in the browser: ${names}`);
});
await step('Builder: the pack has its own tab, and its animations play', async () => {
  await e('document.querySelector("#packs-dialog")?.open && document.querySelector("#packs-dialog [data-r=done]").click()');
  const tabs = await e<string[]>('[...document.querySelectorAll(".anim-tab")].map(t=>t.firstChild.textContent)');
  assert(tabs.includes('Check moves'), `tabs: ${tabs.join(', ')}`);
  await e('[...document.querySelectorAll(".anim-tab")].find(t=>t.firstChild.textContent==="Check moves").click()');
  const clips = await e<string[]>('[...document.querySelectorAll(".anim-clip")].map(b=>b.dataset.id)');
  assert(clips.join() === 'check-moves/big_wave,check-moves/stroll', `clips: ${clips.join()}`);
  await e('document.querySelector(\'.anim-clip[data-id="check-moves/big_wave"]\').click()');
  await w('window.ara.viewer.clip?.id==="check-moves/big_wave"', 'the pack clip playing');
  await pause(1200);await shot('2-builder-pack-tab');
});
await step('Builder: exports from the worker include the pack\'s animations', async () => {
  const names = await e<string[]>(`(async()=>{const f=await ara.engine.export({...ara.store.exportSettings,mode:'animated',format:'glb',packaging:'embedded',clips:['idle','check-moves/stroll','check-moves/big_wave'],stageProps:false});
    const d=f.data,v=new DataView(d.buffer,d.byteOffset),n=v.getUint32(12,true);return JSON.parse(new TextDecoder().decode(d.subarray(20,20+n))).animations.map(a=>a.name);})()`);
  assert(names.join('|') === 'Idle|Stroll|Big wave', `animations: ${names.join('|')}`);
});
await step('Builder: a rigged character model opens as an imported character, plays Ara\'s and the pack\'s animations and exports with them', async () => {
  const { root } = await send<{ root: { nodeId: number } }>('DOM.getDocument');
  const { nodeId } = await send<{ nodeId: number }>('DOM.querySelector', { nodeId: root.nodeId, selector: '#character-settings-file' });
  await send('DOM.setFileInputFiles', { nodeId, files: [join(downloads, 'Hero Model.fbx')] });
  await w('window.ara.store.current?.imported && document.querySelector("#imported-panel .imp-facts")', 'the imported character', 120000);
  const facts = await e<string>('document.querySelector("#imported-panel .imp-facts").textContent');
  assert(/bones \(\d+ animated\) · A-pose · 34 face shapes/.test(facts), `facts: ${facts}`);
  assert(await e<boolean>('document.body.classList.contains("imported-character") && getComputedStyle(document.querySelector(".mode-switch")).display==="none"'), 'Ara\'s controls step aside');
  await e('ara.play("wave")');await pause(1200);await shot('5-imported-character');
  const names = await e<string[]>(`(async()=>{const f=await ara.engine.export({...ara.store.exportSettings,mode:'animated',format:'glb',packaging:'embedded',clips:['idle','check-moves/big_wave'],stageProps:false});
    const d=f.data,v=new DataView(d.buffer,d.byteOffset),n=v.getUint32(12,true);return [f.name,...JSON.parse(new TextDecoder().decode(d.subarray(20,20+n))).animations.map(a=>a.name)];})()`);
  assert(names.join('|') === 'Hero_Model.glb|Idle|Big wave', `export: ${names.join('|')}`);
});
await step('Builder: the imported character takes props: a weapon in its hand and a carried bag', async () => {
  const choose = (prop: string, value: string) => e(`(()=>{const s=document.querySelector('#imported-panel [data-e=${prop}]');s.value='${value}';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await choose('weapon', 'rifle');
  await w('window.ara.store.current?.weapon?.id==="rifle" && window.ara.store.current.rig.bones.some(b=>b.name==="WeaponR")', 'the rifle', 60000);
  await pause(1500);await shot('5b-imported-rifle');
  await choose('carry', 'handbag');
  await w('window.ara.store.current?.rig.bones.some(b=>b.name==="BagL") && window.ara.store.current.weapon?.id==="rifle"', 'the handbag', 60000);
  assert(await e<string>('document.querySelector("#imported-panel [data-e=weapon]").value') === 'rifle', 'the panel shows the weapon');
  await e('ara.play("walk")');await pause(1200);await shot('5c-imported-handbag');
});
await step('Studio: the imported character goes to Studio with its props, is in the cast picker, and Edit character brings it back', async () => {
  const verts = await e<number>('ara.store.current.mesh.positions.length/3');
  assert(!(await e<boolean>('document.getElementById("studio-btn").disabled')), 'the Studio button works for it');
  await e('document.getElementById("studio-btn").click()');
  // Studio saves the film and takes the character out of the address; opened again (with its test handle), it reopens the film.
  await w('location.pathname.endsWith("/studio/") && !location.hash.includes("c=")', 'Studio', 180000);
  // (By way of a blank page: a change of the address after # alone doesn't reload the page.)
  await go('about:blank');await go(`${site}/studio/#demo`);
  await w('window.studio?.ready', 'Studio with the imported character', 180000);
  const actor = await e<{ verts: number; weapon?: string }>('({verts:studio.scene.actor.mesh.geometry.attributes.position.count,weapon:studio.scene.actor.character.weapon?.id})');
  assert(actor.verts === verts && actor.weapon === 'rifle', `Studio's character: ${JSON.stringify(actor)}`);
  await e(`(()=>{const pick=document.getElementById('timeline-selection');pick.value=studio.project.actors[0].id+':0';pick.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await e(`document.querySelector('.cast-row .cast-more').click();document.querySelector('#cast-menu [data-act=swap]').click()`);
  assert(await e<boolean>(`[...document.querySelectorAll('#cast-picker .cast-tile[data-imported]')].some(t=>t.querySelector('strong').textContent==='Hero Model'&&t.classList.contains('active'))`), 'the cast picker lists it');
  await e(`document.getElementById('close-cast-picker').click()`);
  await shot('5d-studio-imported');
  await go((await e<string>('document.getElementById("edit-character").href')).replace('/app/#', '/app/#demo&'));
  await w('window.ara?.store.current?.imported && window.ara.store.current.weapon?.id==="rifle"', 'the imported character back in the builder', 120000);
});
await step('Builder: the imported character opens again after a reload, with its props; Back to Ara characters returns to them', async () => {
  await go(`${site}/app/#demo`);
  await w('window.ara?.store.current?.imported && document.querySelector("#imported-panel .imp-facts")', 'the imported character again', 120000);
  assert(await e<boolean>('window.ara.store.current.weapon?.id==="rifle" && window.ara.store.current.rig.bones.some(b=>b.name==="BagL")'), 'its props are kept');
  await e('document.querySelector("#imported-panel [data-act=leave]").click()');
  await w('window.ara.store.current && !window.ara.store.current.imported && !window.ara.store.imported', 'Ara\'s character', 120000);
  assert(await e<boolean>('document.getElementById("imported-panel").hidden && !document.body.classList.contains("imported-character") && getComputedStyle(document.querySelector(".mode-switch")).display!=="none"'), 'controls back');
  // Your characters lists it, and opens it again with one click.
  await w('[...document.querySelectorAll("#your-characters button")].some(b=>b.textContent==="Hero Model")', 'Your characters');
  await shot('6-your-characters');
  await e('[...document.querySelectorAll("#your-characters button")].find(b=>b.textContent==="Hero Model").click()');
  await w('window.ara.store.current?.imported && document.querySelector("#your-characters button[aria-pressed=true]")?.textContent==="Hero Model"', 'opened from Your characters', 120000);
  await e('document.querySelector("#imported-panel [data-act=leave]").click()');
  await w('window.ara.store.current && !window.ara.store.imported', 'Ara\'s character again', 120000);
});
await step('The pack stays in this browser: after a reload, in the builder and in Studio', async () => {
  await go(`${site}/app/#demo`);await w(builderReady, 'the builder again');
  await w('[...document.querySelectorAll(".anim-tab")].some(t=>t.firstChild.textContent==="Check moves")', 'the pack restored');
  await go(`${site}/studio/#demo`);await w('window.studio?.ready', 'Studio', 180000);
  await w('[...document.querySelectorAll("#animation-category option")].some(o=>o.value==="Check moves")', 'the pack in Studio');
  assert(/2 packs · 3 animations/.test(await e<string>('document.getElementById("pack-summary").textContent')), 'Studio summary');
});
await step('Studio: a film link brings the pack it needs to a browser that doesn\'t have it', async () => {
  // A fresh browser state: no packs kept.
  await e('indexedDB.deleteDatabase("ara-packs");localStorage.clear()');
  const film = { kind: 'ara-studio', version: 2, title: 'Pack link', template: 'portrait', camera: 'locked', aspect: 'landscape', caption: false, view: { azimuth: 0, elevation: 0, zoom: 1 },
    packs: [{ id: 'check-moves', name: 'Check moves', url: packUrl }],
    actors: [{ id: 'a', character: presetCode('The Adventurer'), detail: 'medium', x: 0, y: 0, z: 0, yaw: 0, beats: [{ clip: 'check-moves/stroll', duration: 2, move: false }, { clip: 'check-moves/big_wave', duration: 2, move: false }] }],
    shots: [{ duration: 4, shot: 'wide', target: 'all' }] };
  // From a blank page: a link to the page already open would only change its # part, without opening Studio again.
  await send('Page.navigate', { url: 'about:blank' });await pause(300);
  await go(fileLink('film', JSON.stringify(film), site).replace('/studio/#', '/studio/#demo&'));
  await w('window.studio?.ready && studio.project.title==="Pack link"', 'the film from the link', 180000);
  assert(await e<string>('studio.project.actors[0].beats.map(b=>b.clip).join()') === 'check-moves/stroll,check-moves/big_wave', 'film actions');
  await e('studio.seek(3)');await pause(1500);await shot('3-studio-film-link');
  const saved = await e<{ packs?: { id: string; url?: string }[] }>('JSON.parse(localStorage.getItem("ara.studio.project.v2"))');
  assert(saved.packs?.[0]?.url === packUrl, 'the saved film lists the pack');
});
await step('Studio: choosing a one-off animation gives its action the animation\'s own length; a loop keeps the length set', async () => {
  const pick = (id: string) => e(`(()=>{const s=document.getElementById('action');s.value=${JSON.stringify(id)};s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await e(`(()=>{const s=document.getElementById('timeline-selection');s.value='a:0';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);await pause(200);
  await pick('check-moves/big_wave');await pause(400);
  const duration = await e<number>('studio.project.actors[0].beats[0].duration');
  const wave = JSON.parse(PACK).animations.find((a: { id: string }) => a.id === 'big_wave').motion;
  assert(Math.abs(duration - Math.round(wave.duration * 100) / 100) < 1e-6, `the wave's action lasts ${duration} s, the wave ${wave.duration} s`);
  await e(`(()=>{const i=document.getElementById('beat-duration');i.value='5';i.dispatchEvent(new Event('change',{bubbles:true}));})()`);await pause(300);
  await pick('check-moves/stroll');await pause(400);
  assert(await e<number>('studio.project.actors[0].beats[0].duration') === 5, 'the loop keeps 5 s');
});
await step('Studio: a pack the film uses can\'t be removed', async () => {
  await e('document.getElementById("animation-packs").click()');await w('document.getElementById("packs-dialog")?.open', 'Packs');
  assert(await e<boolean>('!document.querySelector("#packs-dialog [data-act=remove][data-id=check-moves]") && /In use/.test(document.querySelector("#packs-dialog [data-r=list]").textContent)'), 'in use');
  await shot('4-in-use');
});

async function openHeadPacks(prefix: 'head' | 'cast-head') {
  const style = `document.getElementById("${prefix}-style")`;
  const button = `document.getElementById("${prefix}-import")`;
  const lantern = `document.getElementById("${prefix}-lantern")`;
  assert(await e<boolean>(`${style}?.checkVisibility() && ${style}.options.length===1 && ${style}.selectedOptions[0].text==="Human"`), 'Human visible before importing styles');
  assert(await e<boolean>(`${lantern}?.checkVisibility() && !${lantern}.disabled && ${lantern}.textContent.trim()==="Try an example head style"`), 'Lantern available before importing styles');
  assert(await e<boolean>(`${button}?.checkVisibility() && ${button}.textContent.trim()==="Import head style…"`), 'head style import visible');
  await e(`${button}.click()`);
  await w('document.getElementById("packs-dialog")?.open && document.querySelector("#packs-dialog [data-r=file]")', 'Packs with file import');
  await e('document.querySelector("#packs-dialog [data-r=done]").click()');
}

await step('Studio: Head style opens Packs and the example applies Dawn to the selected actor', async () => {
  await e('document.querySelector("#packs-dialog [data-r=done]").click()');
  await e('document.querySelector(".tour-skip")?.click()');
  await e('document.querySelector(".cast-member").click()');
  await openHeadPacks('cast-head');
  await e('document.getElementById("cast-head-lantern").click()');
  await w('studio.scene.actor.character.params.headStyle==="lantern/dawn" && studio.scene.actor.character.mesh.materials.some(m=>m.name==="Head · Face")', 'Dawn on the actor');
  assert(await e<boolean>('document.getElementById("cast-head-style").value==="lantern/dawn" && !document.getElementById("cast-head-lantern").checkVisibility()'), 'Studio shows the loaded style');
  await shot('7-studio-lantern');
  await w('!document.getElementById("cast-head-style").disabled', 'Studio ready to edit the actor again');
  await e(`(()=>{const s=document.getElementById('cast-head-style');s.value='';s.dispatchEvent(new Event('change'));})()`);
  await w('!studio.scene.actor.character.params.headStyle && !studio.scene.actor.character.mesh.materials.some(m=>m.name==="Head · Face")', 'Human back on the actor');
});

const chooseHead = (value: string) => e(`(()=>{const sel=document.getElementById('head-style');sel.value=${JSON.stringify(value)};sel.dispatchEvent(new Event('change'));})()`);
async function freshHeadBuilder() {
  // Start without any packs installed by previous steps in this temporary profile.
  await go('about:blank');
  await send('Storage.clearDataForOrigin', { origin: site, storageTypes: 'indexeddb,local_storage' });
  await go(`${site}/app/#demo`);await w(builderReady, 'the builder');
  await e('document.querySelectorAll(".mode-switch button")[1].click()');
}

async function checkHeadStatus(message: string) {
  await w('!document.getElementById("head-lantern").disabled', 'the example request to finish');
  const messages = await e<string[]>('[...document.querySelectorAll("#head-styles [role=status]")].filter(s=>s.checkVisibility()).map(s=>s.textContent.trim())');
  assert(messages.includes(message), `Expected "${message}", saw ${JSON.stringify(messages)}`);
}

await step('Builder: an existing lantern pack gets a plain explanation and stays installed', async () => {
  await freshHeadBuilder();
  const file = join(downloads, 'lantern.ara-pack.json');
  writeFileSync(file, JSON.stringify({ ...JSON.parse(PACK), id: 'lantern', name: 'My moves' }));
  await e('document.getElementById("head-import").click()');
  const { root } = await send<{ root: { nodeId: number } }>('DOM.getDocument');
  const { nodeId } = await send<{ nodeId: number }>('DOM.querySelector', { nodeId: root.nodeId, selector: '#packs-dialog [data-r=file]' });
  await send('DOM.setFileInputFiles', { nodeId, files: [file] });
  await w('document.querySelector("#packs-dialog [data-r=status]").textContent.includes("Added My moves")', 'the animation pack named lantern');
  await e('document.querySelector("#packs-dialog [data-r=done]").click()');
  await e('document.getElementById("head-lantern").click()');
  await checkHeadStatus('You already have a pack named Lantern.');
  assert(await e<boolean>('document.getElementById("head-style").options.length===1 && !ara.store.params.headStyle'), 'Dawn was not installed');
  await e('document.getElementById("head-import").click()');
  await w('document.querySelector("#packs-dialog [data-r=list]").textContent.includes("My moves")', 'the original pack still listed');
});

await step('Builder: changing the character during download keeps Human and explains how to choose Dawn', async () => {
  await freshHeadBuilder();
  // Hold the real response until the edited body has rendered, even on a cache hit.
  await e(`(()=>{
    const original = window.fetch;
    window.fetch = async (...args) => {
      if (!String(args[0]).includes('lantern')) return original(...args);
      window.fetch = original;
      const response = await original(...args);
      await new Promise(resolve => { window.releaseLantern = resolve; });
      return response;
    };
    document.getElementById('head-lantern').click();
  })()`);
  await w('typeof window.releaseLantern==="function"', 'the Lantern response');
  const gender = await e<number>('ara.store.params.gender < 0.5 ? 1 : 0');
  await e(`ara.store.set({gender:${gender}})`);
  await w(`ara.store.current.params.gender===${gender}`, 'the edited body');
  await e('window.releaseLantern()');
  await checkHeadStatus('Lantern is ready. Choose Dawn under Head style.');
  assert(await e<boolean>(`ara.store.params.gender===${gender} && !ara.store.params.headStyle && document.getElementById("head-style").value===""`), 'edited character keeps Human');
  await chooseHead('lantern/dawn');
  await w('ara.store.current.params.headStyle==="lantern/dawn"', 'Dawn available by choice');
});

await step('Builder: the example loads Dawn for both bodies, with ten sliders and a rigged GLB', async () => {
  await freshHeadBuilder();
  await openHeadPacks('head');
  await e('document.getElementById("head-lantern").click()');
  await w('ara.store.current.params.headStyle==="lantern/dawn"', 'Dawn in the builder');
  assert(await e<boolean>('document.getElementById("head-style").value==="lantern/dawn" && !document.getElementById("head-lantern").checkVisibility()'), 'Builder shows the loaded style');
  for (const gender of [0, 1]) {
    await e(`ara.store.set({gender:${gender}})`);
    await w(`ara.store.current.params.gender===${gender} && ara.store.current.params.headStyle==="lantern/dawn" && ara.store.current.mesh.materials.some(m=>m.name==="Head · Face")`, 'Dawn on body ' + gender);
    const value = gender ? -0.5 : 0.5;
    assert(await e<boolean>('document.querySelectorAll("#head-shapes input[type=range]").length===10'), 'ten Dawn sliders');
    await e(`(()=>{const i=document.querySelector("#head-shapes input");i.closest("details").open=true;i.value=${value};i.dispatchEvent(new Event("input"));})()`);
    await w(`Object.values(ara.store.current.params.headShapes??{}).includes(${value})`, 'Dawn slider applied on body ' + gender);
    // Dawn's choices: three cuts, two face styles and three colours, under Head style. The cut picked on one body stays on the other.
    assert(await e<boolean>(`[...document.querySelectorAll("#head-hair option")].map(o=>o.textContent).join()==="Layered bob,Windswept,Short crop"
      && [...document.querySelectorAll("#head-face option")].map(o=>o.textContent).join()==="Classic,Soft"
      && ["hair","skin","eyes"].every(a=>document.getElementById("head-color-"+a).checkVisibility())
      && document.getElementById("head-hair").value===${gender ? '"bob"' : '"windswept"'} && !document.getElementById("head-painted").checkVisibility()`), 'Dawn choices on body ' + gender);
    const pick = (id: string, v: string) => e(`(()=>{const i=document.getElementById("${id}");i.value="${v}";i.dispatchEvent(new Event("change"));})()`);
    const hairTriangles = '(m=>m.groups.find(g=>m.materials[g.material].name==="Head · Hair").indices.length/3)(ara.store.current.mesh)';
    await pick('head-hair', 'bob');
    await pick('head-face', gender ? 'soft' : 'classic');
    await w(`ara.store.current.params.headHair==="bob" && ara.store.current.params.headFace===${gender ? '"soft"' : '"classic"'} && ${hairTriangles}===9504`, 'the bob and the other face on body ' + gender);
    await pick('head-color-hair', '#e6c27a');
    await w('ara.store.current.mesh.materials.some(m=>m.map?.endsWith("_haire6c27a.png")) && document.getElementById("head-painted").checkVisibility()', 'blonde hair on body ' + gender);
    // A ready swatch sets the colour and shows as chosen; the painted swatch returns that area to its painted colour.
    await e('document.querySelector("#head-swatches-hair button[title=Silver]").click()');
    await w('ara.store.current.params.headColors?.hair==="#c3c5cc" && document.querySelector("#head-swatches-hair button[title=Silver]").getAttribute("aria-pressed")==="true" && ara.store.current.mesh.materials.some(m=>m.map?.endsWith("_hairc3c5cc.png"))', 'the silver swatch on body ' + gender);
    await e('document.querySelector("#head-swatches-hair button.painted").click()');
    await w('!ara.store.current.params.headColors?.hair && document.querySelector("#head-swatches-hair button.painted").getAttribute("aria-pressed")==="true"', 'painted hair from its swatch on body ' + gender);
    await pick('head-color-hair', '#e6c27a');
    await w('ara.store.current.mesh.materials.some(m=>m.map?.endsWith("_haire6c27a.png"))', 'blonde hair again on body ' + gender);
    await shot('8-builder-lantern-choices-' + gender);
    await e('document.getElementById("head-painted").click()');
    await w('!ara.store.current.params.headColors && !ara.store.current.mesh.materials.some(m=>m.map?.includes("_hair"))', 'painted colours again on body ' + gender);
    await shot('8-builder-lantern-' + gender);
  }
  const names = await e<string[]>(`(async()=>{const f=await ara.engine.export({...ara.store.exportSettings,mode:'rigged',format:'glb',packaging:'embedded',clips:[],stageProps:false});
    const d=f.data,v=new DataView(d.buffer,d.byteOffset),n=v.getUint32(12,true),g=JSON.parse(new TextDecoder().decode(d.subarray(20,20+n)));
    return g.meshes.flatMap(m=>m.primitives.map(p=>g.materials[p.material].name));})()`);
  assert(names.includes('Head · Face') && names.includes('Head · Hair'), 'Dawn face and hair in the exported GLB');
  await chooseHead('');
  await w('!ara.store.current.params.headStyle', 'Human after Dawn');
});

await step('Builder: a head pack adds a style only after import and keeps the human fallback', async () => {
  const file = join(downloads, 'portraits.ara-pack.json');
  const female = {
    parts: [{ name: 'Test', color: '#e3aa91', positions: [-.45, 0, 0, .45, 0, 0, 0, -1, 0], indices: [0, 1, 2] }],
    shapes: [{ id: 'wide', name: 'Width', min: -1, max: 1, default: 0.25, deltas: [[0, -.05, 0, 0, 1, .05, 0, 0]] }],
  };
  writeFileSync(file, JSON.stringify({ kind: 'ara-pack', version: 1, id: 'portraits', name: 'Portraits', license: 'MIT',
    heads: [{ id: 'small', name: 'Small', variants: { female } }] }));
  await go(`${site}/app/#demo`);await w(builderReady, 'the builder');
  await e('document.querySelectorAll(".mode-switch button")[1].click()');
  assert(await e<boolean>(`document.getElementById("head-style").checkVisibility() && !document.querySelector("#head-style option[value='portraits/small']")`), 'Small unavailable before import');
  await e('document.getElementById("head-import").click()');
  const { root } = await send<{ root: { nodeId: number } }>('DOM.getDocument');
  const { nodeId } = await send<{ nodeId: number }>('DOM.querySelector', { nodeId: root.nodeId, selector: '#packs-dialog [data-r=file]' });
  await send('DOM.setFileInputFiles', { nodeId, files: [file] });
  await w('/Added Portraits: 1 head style/.test(document.querySelector("#packs-dialog [data-r=status]").textContent)', 'the style count');
  await e('document.querySelector("#packs-dialog [data-r=done]").click()');
  const hair = await e<string>('ara.store.params.hair');
  await e('ara.store.set({gender:1})');
  await chooseHead('portraits/small');
  assert(await e<boolean>('/Using Human/.test(document.querySelector("#head-styles .hint").textContent)'), 'unsupported body');
  assert(await e<boolean>('!document.querySelector("#head-shapes input")'), 'no sliders for unsupported bodies');
  await e('ara.store.set({gender:0})');
  await w('ara.store.current.params.gender===0 && ara.store.current.params.headStyle==="portraits/small"', 'the matching variant');
  assert(await e<boolean>('document.getElementById("head-style").value==="portraits/small"'), 'selection follows the body');
  const range = 'document.querySelector("#head-shapes input")';
  assert(await e<boolean>(`${range}.closest("details").querySelector("summary").textContent==="Face details"`), 'existing face controls');
  assert(await e<boolean>(`${range}.min==="-1" && ${range}.max==="1" && ${range}.valueAsNumber===0.25`), 'shape range and default');
  await e(`${range}.closest("details").open=true; ${range}.value="0.75"; ${range}.dispatchEvent(new Event("input"))`);
  await w('ara.store.current.params.headShapes?.wide===0.75', 'the worker used the new shape value');
  await e(`${range}.dispatchEvent(new MouseEvent("dblclick"))`);
  assert(await e<boolean>('ara.store.params.headShapes.wide===0.25'), 'double click resets to the pack default');
  await chooseHead('');
  assert(await e<boolean>('!ara.store.params.headShapes && !document.querySelector("#head-shapes input")'), 'shapes cleared');
  await w('!ara.store.current.params.headStyle', 'the human head restored');
  assert(await e<string>('ara.store.params.hair') === hair, 'original hair preserved');
});

const exited = new Promise<void>((r) => chrome.once('exit', () => r()));
void send('Browser.close', {}, false).catch(() => chrome.kill());
server.close();
await exited;
rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
rmSync(downloads, { recursive: true, force: true });
for (const [name, ok, why] of results) console.log(`${ok ? '✓' : '✗'} ${name}${why ? `\n    ${why}` : ''}`);
if (errors.length) console.log(`Page errors:\n${errors.slice(0, 8).map((x) => '  ' + x.split('\n')[0]).join('\n')}`);
const failed = results.filter((r) => !r[1]).length;
console.log(`Imports in the browser: ${results.length - failed} of ${results.length} passed.`);
process.exit(failed || errors.length ? 1 : 0);
