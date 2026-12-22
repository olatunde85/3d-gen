/**
 * Checks the ara3d MCP server (packages/cli/dist/cli.js mcp) the way an AI assistant uses it: the handshake, the tool
 * list, each tool, characters written to disk with a builder link, progress messages and mistakes reported as tool
 * errors. Uses the local character data. Build the CLI first: npx vite build --config packages/cli/vite.config.ts
 *   npx tsx scripts/mcp-check.ts
 */
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { unzipSync } from 'fflate';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { decodeCharacter } from '../src/app/share';
import { linkedFile } from '../src/app/links';
import { assistExample } from '../src/studio/assist';
import { playExample } from '../src/play/assist';
import { QUICKSTART_EXAMPLE } from '../packages/cli/src/film-quickstart';
import { FIXTURE_ID, setFile } from './set-fixture';
import { TEMPLATES } from '../src/educate/templates';
import { parseClipFile } from '../src/tools/clip/file';
import { parseLesson } from '../src/educate/lesson';
import { EXPRESSIONS } from '../src/studio/audio/expressions';
import { ARA_VOICE_IDS, VOICE_LANGUAGES } from '../src/studio/audio/voices';
import { MARK_KEYS } from '../src/three/rigger/model';

const root = resolve(import.meta.dirname, '..'), cli = join(root, 'packages/cli/dist/cli.js');
if (!existsSync(cli)) throw Error('Build the CLI first: npx vite build --config packages/cli/vite.config.ts');
const out = mkdtempSync(join(tmpdir(), 'ara-mcp-'));
const voices = join(root, 'public/media/voices');
const server = spawn(process.execPath, [cli, 'mcp'], { env: { ...process.env, ARA3D_DATA: join(root, 'public/assets'), ARA3D_OUT: out, ARA3D_VOICES: voices }, stdio: ['pipe', 'pipe', 'pipe'] });
let stderr = '';server.stderr.on('data', (c) => { stderr += c; });
const waiting = new Map<number, (m: any) => void>(), progress: any[] = [];
const lines: string[] = [];
createInterface({ input: server.stdout }).on('line', (line) => {
  lines.push(line);
  const m = JSON.parse(line); // Every line on stdout must be a JSON-RPC message.
  if (m.method === 'notifications/progress') progress.push(m.params);
  else if (m.id !== undefined) waiting.get(m.id)?.(m);
});
let seq = 0;
const request = (method: string, params?: object) => new Promise<any>((ok) => { const id = ++seq;waiting.set(id, ok);server.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) }) + '\n'); });
const call = async (name: string, args: object = {}, meta?: object) => (await request('tools/call', { name, arguments: args, ...(meta ? { _meta: meta } : {}) })).result as { content: { type: string; text: string }[]; isError: boolean };

try {
  const init = await request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'check', version: '1' } });
  assert.equal(init.result.protocolVersion, '2025-06-18');assert.equal(init.result.serverInfo.name, 'ara3d');assert.ok(init.result.capabilities.tools);
  server.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  const tools = (await request('tools/list')).result.tools.map((t: any) => t.name);
  assert.deepEqual(tools, ['list_presets', 'list_animations', 'list_props', 'character_schema', 'create_character', 'retarget_animations', 'convert_character', 'text_to_speech', 'film_guide', 'create_film', 'lesson_guide', 'create_lesson', 'create_clip', 'game_guide', 'create_game']);
  console.log('OK handshake and tools:', tools.join(', '));

  assert.match((await call('list_presets')).content[0].text, /^The Soldier$/m);
  const dances = (await call('list_animations', { search: 'dance' })).content[0].text;
  assert.match(dances, /dance_groove/);assert.doesNotMatch(dances, /\brun\b \(/);
  assert.match((await call('list_props')).content[0].text, /Vehicles: .*motorcycle/);
  // The character schema comes in parts that each fit one answer, and ends with the detail sliders' list.
  const LIMIT = 20_000;
  const schemaParts: string[] = [];
  for (let part = 1; part < 10; part++) { const t = (await call('character_schema', { part })).content[0].text;schemaParts.push(t);assert.ok(t.length <= LIMIT, `character_schema part ${part}: ${t.length} characters`);if (!/Continue with/.test(t)) break; }
  assert.match(schemaParts[0], /"\$schema"/);assert.match(schemaParts.join(''), /Slider IDs are group\/name; two-way \(-1\.\.1\) unless a range is given\. \w+\/: [\w-]+/);
  assert.equal((await call('character_schema', { part: 99 })).isError, true);
  console.log('OK lists and schema');

  // A preset with changes, in two formats, with progress messages.
  const made = await call('create_character', { preset: 'The Female Executive', animations: ['walk', 'wave'], formats: ['glb', 'fbx'], carry: 'none', colors: { outfit: '#1d2a44' } }, { progressToken: 'p1' });
  assert.equal(made.isError, false, made.content[0].text);
  const text = made.content[0].text, files = [...text.matchAll(/^\s+(\/\S+\.(?:glb|fbx))/gm)].map((m) => m[1]);
  assert.equal(files.length, 2, text);
  for (const f of files) assert.ok(f.startsWith(out) && existsSync(f), `${f} written`);
  assert.equal(readFileSync(files.find((f) => f.endsWith('.glb'))!).subarray(0, 4).toString(), 'glTF');
  const link = /#c=([\w-]+)/.exec(text)![1], shared = decodeCharacter(link, 'medium')!;
  assert.equal(shared.carry, 'none');assert.equal(shared.garmentStyles.set_pantsuit?.color, '#1d2a44');
  assert.ok(progress.some((p) => p.progressToken === 'p1') && progress.every((p) => p.progress <= p.total));
  console.log(`OK create_character: ${files.length} files, builder link, ${progress.length} progress messages\n${text.split('\n')[0]}`);

  // A designed character, with no animations.
  const designed = await call('create_character', { character: { preset: 'The Adventurer', params: { name: 'Desert scout', ageYears: 40 } }, animations: [], detail: 'low' });
  assert.equal(designed.isError, false, designed.content[0].text);assert.match(designed.content[0].text, /Made Desert scout/);
  console.log('OK designed character:', designed.content[0].text.split('\n')[0]);
  // new_face: the same preset with a different face, and the same number gives the same face; not for imported models.
  const faceOf = async (args: Record<string, unknown>) => { const r = await call('create_character', { preset: 'The Soldier', animations: [], detail: 'low', ...args }); assert.equal(r.isError, false, r.content[0].text); const p = decodeCharacter(/#c=([\w-]+)/.exec(r.content[0].text)![1], 'low')!; return { face: JSON.stringify(p.modifiers), outfit: p.outfit }; };
  const [plainFace, face7, face7again, face8] = [await faceOf({}), await faceOf({ new_face: 7 }), await faceOf({ new_face: 7 }), await faceOf({ new_face: 8 })];
  assert.notEqual(face7.face, plainFace.face, 'new_face changes the face');assert.equal(face7.outfit, plainFace.outfit, 'new_face keeps the outfit');
  assert.equal(face7again.face, face7.face, 'the same new_face gives the same face');assert.notEqual(face8.face, face7.face, 'another new_face gives another face');
  const modelFace = await call('create_character', { model: 'hero.glb', new_face: 1 });assert.equal(modelFace.isError, true);assert.match(modelFace.content[0].text, /imported model keeps its own face/);
  console.log('OK new_face: a different face, the same for the same number, refused for imported models');
  // A model from another tool (the GLB just written stands in for one): a rifle and animations on it, written as GLB.
  const modelFile = join(out, readdirSync(out).find((f) => f.endsWith('.glb'))!);
  const model = await call('create_character', { model: modelFile, name: 'Imported hero', weapon: 'rifle', animations: ['idle', 'rifle_aim'], formats: ['glb'], out_dir: 'models' }), modelText = model.content[0].text;
  assert.equal(model.isError, false, modelText);assert.match(modelText, /^Read Imported hero: \d+ cm tall, \d+ bones/);assert.match(modelText, /has no builder link/);
  const written = /Files:\n {2}(.+\.glb) \(/.exec(modelText)?.[1];
  assert.ok(written && existsSync(written), `model written: ${modelText}`);
  const json = (() => { const d = readFileSync(written!);return JSON.parse(d.subarray(20, 20 + d.readUInt32LE(12)).toString()); })();
  assert.deepEqual(json.animations.map((a: { name: string }) => a.name).sort(), ['Idle', 'Rifle aim idle'].sort(), 'its animations');
  assert.ok(json.nodes.some((n: { name?: string }) => n.name === 'WeaponR'), 'the rifle on its WeaponR socket');
  for (const [args, expected] of [[{ model: join(out, 'nobody.fbx') }, /there's no file/], [{ model: join(out, 'hero.obj') }, /GLB, glTF, VRM or FBX/], [{ model: modelFile, colors: { top: '#ffffff' } }, /keeps its own look/], [{ model: modelFile, preset: 'The Bride' }, /exactly one of/]] as const) {
    const r = await call('create_character', args);assert.equal(r.isError, true);assert.match(r.content[0].text, expected);
  }
  console.log('OK model from another tool:', modelText.split('\n')[0]);
  // Rigging: the same model given Ara's skeleton afresh, its points reported and written, then rigged again at those
  // points; a rigged model asked only to rig keeps its own skeleton.
  const rigged = await call('create_character', { model: modelFile, name: 'Rigged hero', rig_again: true, animations: ['walk'], formats: ['glb'], out_dir: 'rigged' }), riggedText = rigged.content[0].text;
  assert.equal(rigged.isError, false, riggedText);assert.match(riggedText, /Rigged with Ara's skeleton \([AT]-pose\), its points guessed/);
  const marks = JSON.parse(/guessed from its shape: (\{.*?\})\. If a part/.exec(riggedText)![1]) as Record<string, number[]>;
  assert.equal(Object.keys(marks).length, 8);assert.ok(marks.chin[1] > marks.groin[1] && marks.groin[1] > marks.leftKnee[1], `joints in order: ${JSON.stringify(marks)}`);
  assert.ok(existsSync(join(out, 'rigged', 'Rigged hero.marks.json')), `marks file written: ${riggedText}`);
  const atMarks = await call('create_character', { model: modelFile, rig_again: true, marks: { ...marks, leftKnee: [marks.leftKnee[0], marks.leftKnee[1] + 0.02, marks.leftKnee[2]] } });
  assert.equal(atMarks.isError, false, atMarks.content[0].text);assert.match(atMarks.content[0].text, /at the points given/);
  assert.match((await call('create_character', { model: modelFile, rig: true })).content[0].text, /keeps its own\. rig_again replaces it/);
  for (const [args, expected] of [[{ preset: 'The Soldier', rig: true }, /use it with model/], [{ model: modelFile, marks }, /use them with rig or rig_again/], [{ model: modelFile, rig_again: true, marks: { ...marks, chin: [0, 1] } }, /marks: give chin as \[x, y, z\]/]] as const) {
    const r = await call('create_character', args);assert.equal(r.isError, true, JSON.stringify(args));assert.match(r.content[0].text, expected);
  }
  console.log('OK rigging a model:', riggedText.split('\n\n')[1].slice(0, 60));
  // Animation files onto a character: motion capture (BVH) onto the model, and onto a preset as one file per clip.
  const bvh = join(root, 'vendor/mocap/cmu/02_01.bvh');
  const glbOf = (path: string) => { const d = readFileSync(path);return JSON.parse(d.subarray(20, 20 + d.readUInt32LE(12)).toString()); };
  const converted = await call('retarget_animations', { files: [bvh], model: modelFile, name: 'Mocap walks', out_dir: 'converted' }), convertedText = converted.content[0].text;
  assert.equal(converted.isError, false, convertedText);assert.match(convertedText, /^Converted 1 animation: 02 01/);
  const convertedFile = /Files:\n {2}(.+\.glb) \(/.exec(convertedText)?.[1];
  assert.ok(convertedFile && existsSync(convertedFile), convertedText);
  assert.deepEqual(glbOf(convertedFile!).animations.map((a: { name: string }) => a.name), ['02 01'], 'only the converted animation');
  const clipsZip = await call('retarget_animations', { files: [bvh], preset: 'The Soldier', formats: ['fbx'], separate_clips: true, save_pack: true, out_dir: 'converted' }), zipText = clipsZip.content[0].text;
  assert.equal(clipsZip.isError, false, zipText);assert.match(zipText, /Pack: .+\.ara-pack\.json/);
  const zipped = unzipSync(readFileSync(/Files:\n {2}(.+\.zip) \(/.exec(zipText)![1]));
  assert.ok(Object.keys(zipped).some((f) => /@[\w-]+\/02_01\.fbx$/.test(f)), `a clip file: ${Object.keys(zipped).join(', ')}`);
  for (const [args, expected] of [[{ files: [bvh] }, /exactly one of model/], [{ files: [bvh], model: modelFile, preset: 'The Soldier' }, /exactly one of model/], [{ files: [join(out, 'none.fbx')], preset: 'The Soldier' }, /No such file/]] as const) {
    const r = await call('retarget_animations', args);assert.equal(r.isError, true);assert.match(r.content[0].text, expected);
  }
  console.log('OK retarget_animations:', convertedText.split('\n')[0]);
  // The same on the command line. A model from another tool keeps its own licence in the download.
  const cliOut = join(out, 'cli-retarget'), ran = spawnSync(process.execPath, [cli, 'retarget', bvh, '--model', modelFile, '--formats', 'glb', '--separate-clips', '--out', cliOut], { encoding: 'utf8', env: { ...process.env, ARA3D_DATA: join(root, 'public/assets') } });
  assert.equal(ran.status, 0, ran.stderr);assert.match(ran.stderr, /Converted 1 animation: 02 01/);
  const cliZip = unzipSync(readFileSync(join(cliOut, readdirSync(cliOut).find((f) => f.endsWith('.zip'))!)));
  const licence = new TextDecoder().decode(Object.entries(cliZip).find(([f]) => f.endsWith('LICENSE.txt'))![1]);
  assert.match(licence, /keeps that file's licence/);assert.doesNotMatch(licence, /MakeHuman/);assert.match(licence, /keep the licence of the files they were converted from/);
  assert.match(spawnSync(process.execPath, [cli, 'retarget', bvh], { encoding: 'utf8' }).stderr, /Choose who the animations go onto/);
  console.log('OK ara3d retarget, and the licence of a converted model');
  // Converting a model: the imported hero's GLB (with its idle and rifle aim) as FBX with both animations, then that FBX
  // back to GLB; a model with no animations of its own comes out rigged. The same on the command line.
  const asFbx = await call('convert_character', { model: written, out_dir: 'convert' }), asFbxText = asFbx.content[0].text;
  assert.equal(asFbx.isError, false, asFbxText);assert.match(asFbxText, /^Kept 2 animations of its own/);
  const fbxFile = /Files:\n {2}(.+\.fbx) \(/.exec(asFbxText)?.[1];
  assert.ok(fbxFile && existsSync(fbxFile), asFbxText);
  const backText = (await call('convert_character', { model: fbxFile, out_dir: 'convert-back' })).content[0].text;
  assert.match(backText, /^Kept 2 animations of its own/);
  const backFile = /Files:\n {2}(.+\.glb) \(/.exec(backText)?.[1];
  assert.equal(glbOf(backFile!).animations.length, 2, backText);
  const bare = await call('convert_character', { model: modelFile, out_dir: 'convert-bare', formats: ['glb'] });
  assert.equal(bare.isError, false, bare.content[0].text);
  for (const [args, expected] of [[{ model: join(out, 'none.fbx') }, /no file at/], [{ model: join(out, 'notes.txt') }, /GLB, glTF, VRM or FBX/]] as const) {
    const r = await call('convert_character', args);assert.equal(r.isError, true);assert.match(r.content[0].text, expected);
  }
  const convertOut = join(out, 'cli-convert'), convertRan = spawnSync(process.execPath, [cli, 'convert', written!, '--out', convertOut], { encoding: 'utf8', env: { ...process.env, ARA3D_DATA: join(root, 'public/assets') } });
  assert.equal(convertRan.status, 0, convertRan.stderr);assert.match(convertRan.stderr, /2 animations of its own/);
  assert.ok(readdirSync(convertOut).some((f) => f.endsWith('.fbx')), 'ara3d convert writes FBX for a GLB');
  console.log('OK convert_character and ara3d convert:', asFbxText.split('\n')[0].slice(0, 70));
  // ara3d rig: a rigged GLB and its marks file, then the same at those marks.
  const rigOut = join(out, 'cli-rig'), cliEnv = { ...process.env, ARA3D_DATA: join(root, 'public/assets') };
  const rigRan = spawnSync(process.execPath, [cli, 'rig', modelFile, '--again', '--out', rigOut], { encoding: 'utf8', env: cliEnv });
  assert.equal(rigRan.status, 0, rigRan.stderr);assert.match(rigRan.stderr, /rigged with Ara's skeleton \([AT]-pose\)/);
  const marksPath = join(rigOut, readdirSync(rigOut).find((f) => f.endsWith('.marks.json'))!);
  assert.ok(readdirSync(rigOut).some((f) => f.endsWith('.glb')), 'the rigged GLB');
  const marksRan = spawnSync(process.execPath, [cli, 'rig', modelFile, '--again', '--marks', marksPath, '--out', join(out, 'cli-rig-marks')], { encoding: 'utf8', env: cliEnv });
  assert.equal(marksRan.status, 0, marksRan.stderr);
  assert.match(spawnSync(process.execPath, [cli, 'export', '--preset', 'The Soldier', '--rig'], { encoding: 'utf8', env: cliEnv }).stderr, /use them with --model/);
  assert.match(spawnSync(process.execPath, [cli, 'rig'], { encoding: 'utf8', env: cliEnv }).stderr, /Give the model/);
  console.log('OK ara3d rig, and rigging again at its marks');
  // The guides name the voices, languages, sounds and rigging points by hand: they must match the code.
  const cliDoc = readFileSync(join(root, 'docs/cli.md'), 'utf8'), and = (xs: readonly string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0]);
  assert.deepEqual([...ARA_VOICE_IDS], ['F1', 'F2', 'F3', 'F4', 'F5', 'M1', 'M2', 'M3', 'M4', 'M5'], 'docs/cli.md says F1 to F5 and M1 to M5');
  assert.match(cliDoc, new RegExp(`lists all ${VOICE_LANGUAGES.length}\\b`), 'docs/cli.md: the number of languages');
  assert.ok(cliDoc.includes(`for a laugh (voices ${and(EXPRESSIONS.laugh)})`) && cliDoc.includes(`for a breath (${and(EXPRESSIONS.breath)})`), 'docs/cli.md: the voices that laugh and breathe');
  assert.equal(MARK_KEYS.length, 8, 'docs/cli.md and the rig page say eight points');assert.match(cliDoc, /guesses eight points/);
  // Speech in Ara's voices, from the local copy of the model (public/media/voices, as npm run media:fetch leaves it).
  if (existsSync(join(voices, 'runtime/ort-wasm-simd-threaded.wasm'))) {
    const spoken = await call('text_to_speech', { text: 'Welcome to the lab. 2 + 2 is 4.', voice: 'M2', out_dir: 'speech' }), spokenText = spoken.content[0].text;
    assert.equal(spoken.isError, false, spokenText);assert.match(spokenText, /^Spoke \d+\.\d s in voice M2/);
    const mp3 = /\n {2}(.+\.mp3) \(/.exec(spokenText)?.[1];
    assert.ok(mp3 && existsSync(mp3) && readFileSync(mp3).length > 20_000, `an MP3: ${spokenText}`);
    const head = readFileSync(mp3!).subarray(0, 3);assert.ok(head.toString() === 'ID3' || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0), 'an MP3 header');
    for (const [args, expected] of [[{ text: 'Hi', voice: 'X9' }, /Unknown voice/], [{ text: 'word '.repeat(130) }, /up to 600/], [{ text: '  ' }, /words to speak/]] as const) {
      const r = await call('text_to_speech', args);assert.equal(r.isError, true, JSON.stringify(args));assert.match(r.content[0].text, expected);
    }
    const wav = join(out, 'cli-speech.wav'), said = spawnSync(process.execPath, [cli, 'speak', 'Bonjour à tous.', '--lang', 'fr', '--voice', 'f1', '--out', wav], { encoding: 'utf8', env: { ...cliEnv, ARA3D_VOICES: voices } });
    assert.equal(said.status, 0, said.stderr);assert.equal(readFileSync(wav).subarray(0, 4).toString(), 'RIFF');
    assert.match(spawnSync(process.execPath, [cli, 'speak', 'Hi', '--out', join(out, 'x.ogg')], { encoding: 'utf8', env: cliEnv }).stderr, /ends in \.mp3 or \.wav/);
    console.log('OK text_to_speech and ara3d speak:', spokenText.split('\n')[0]);
  } else console.log('SKIPPED speech: no local voice model in public/media/voices (npm run media:fetch)');
  // Without formats, only the link: no file, and the assistant is told to ask which format the user wants.
  const before = existsSync(out) ? readdirSync(out).length : 0;
  const linkOnly = await call('create_character', { preset: 'Teen', name: 'Linked teen', height_cm: 158 }), linkText = linkOnly.content[0].text;
  assert.equal(linkOnly.isError, false, linkText);assert.match(linkText, /No files written \(link only\)\. Ask the user/);assert.match(linkText, /https:\/\/ara3dgen\.com\/app\/#c=/);
  assert.equal(existsSync(out) ? readdirSync(out).length : 0, before, 'a link-only character wrote a file');
  // height_cm fits the height slider to the centimetres asked for.
  const cm = Number(/(\d+) cm tall/.exec(linkText)![1]);assert.ok(Math.abs(cm - 158) <= 1, `asked for 158 cm, got ${cm} cm`);
  console.log('OK link only and height_cm:', linkText.split('\n')[0]);
  // A wrong ID lists the ones allowed.
  const pattern = await call('create_character', { character: { preset: 'Teen', params: { garmentStyles: { pencil_skirt_midi: { pattern: 'tartan' } } } } });
  assert.equal(pattern.isError, true);assert.match(pattern.content[0].text, /use one of solid, ankara_web/);

  // Mistakes come back as tool errors the assistant can read and fix.
  for (const [args, expected] of [[{ preset: 'Nobody' }, /Unknown preset "Nobody"/], [{ preset: 'The Bride', random: 3 }, /exactly one of/], [{ preset: 'The Bride', animations: ['moonwalk'] }, /Unknown animation "moonwalk"/], [{ preset: 'The Bride', colors: { shirt: '#ffffff' } }, /Unknown colour "shirt"/]] as const) {
    const r = await call('create_character', { ...args, formats: ['glb'] });
    assert.equal(r.isError, true);assert.match(r.content[0].text, expected);
  }
  // Films and games: guides in parts small enough for one tool answer, then files checked, saved and linked.
  for (const tool of ['film_guide', 'game_guide']) {
    const overview = (await call(tool, { brief: 'A short chase' })).content[0].text;
    const topics = [...overview.matchAll(/^- ([a-z0-9-]+): .*?(?:, (\d+) parts)?\)$/gm)].map((m) => [m[1], Number(m[2] ?? 1)] as const);
    assert.ok(overview.length <= LIMIT && topics.length >= 5, `${tool} overview: ${overview.length} characters, ${topics.length} topics`);
    for (const [topic, parts] of topics) for (let n = 1; n <= parts; n++) {
      const t = (await call(tool, { topic: n === 1 ? topic : `${topic}-${n}` }));assert.equal(t.isError, false, t.content[0].text);
      assert.ok(t.content[0].text.length <= LIMIT, `${tool} ${topic} part ${n}: ${t.content[0].text.length} characters`);
      // A JSON piece of a split topic is valid JSON on its own.
      for (const line of t.content[0].text.split('\n')) { const j = /^(?:JSON at [^:]+: )?([[{].*)$/.exec(line);if (j && parts > 1) JSON.parse(j[1]); }
    }
    const wrong = await call(tool, { topic: 'nope' });assert.equal(wrong.isError, true);assert.match(wrong.content[0].text, /Unknown topic/);
    console.log(`OK ${tool}: overview ${Math.round(overview.length / 1000)}k characters, topics ${topics.join(', ')}`);
  }
  // The quickstart is one short answer and brings the set's map when the location is given.
  const quick = (await call('film_guide', { brief: 'A mother finds her daughter gone', location: 'bedroom-night' })).content[0].text;
  assert.match(quick, /^ARA STUDIO FILM QUICKSTART/);assert.match(quick, /STAGING MAP: bedroom-night/);assert.match(quick, /- core-rules: /);
  assert.ok(quick.length < 16_000, `the quickstart with its map is ${quick.length} characters`);
  // Its worked example, with a character made earlier passed as its builder link, is a clean film.
  const example = structuredClone(QUICKSTART_EXAMPLE) as { actors: Record<string, unknown>[] };delete example.actors[0].preset;example.actors[0].character = /https:\/\/ara3dgen\.com\/app\/#c=\S+/.exec(linkText)![0];
  const routed = (await call('create_film', { film: example })).content[0].text;
  assert.match(routed, /^Checked: Bedroom at night · Linked teen \+ Businesswoman/m, routed);assert.match(routed, /Staging check: every character/);
  console.log(`OK quickstart: ${Math.round(quick.length / 1000)}k characters with the map; its example film checks clean`);
  // Any set's staging map comes from the guide: no asking the user to export one.
  const court = (await call('film_guide', { topic: 'location-map', location: 'sports-court' })).content[0].text;
  assert.match(court, /"id":"sports-court"/);assert.ok(court.length <= LIMIT);
  const guideText = (await call('film_guide', { topic: 'coordinates-and-travel-calculation' })).content[0].text;assert.doesNotMatch(guideText, /ask the user to send/);
  for (let n = 1, more = true; more; n++) { const t = (await call('film_guide', { topic: n === 1 ? 'location-map' : `location-map-${n}`, location: 'forest-trail' })).content[0].text;assert.ok(t.length <= LIMIT, `forest-trail map part ${n}`);more = /Continue with/.test(t);if (n > 1) assert.match(t, /^STAGING MAP: forest-trail \(part/); }
  assert.equal((await call('film_guide', { topic: 'location-map', location: 'the-moon' })).isError, true);
  assert.equal((await call('film_guide', { topic: 'location-map' })).isError, true);
  // A set made in Blender: its file brings its staging note and map; films in it are checked against it, and say to
  // import the file in Studio. A set whose file isn't given is reported.
  const setPath = join(out, 'tiny-yard.glb');writeFileSync(setPath, setFile());
  const yard = (await call('film_guide', { brief: 'Two friends meet', set_files: [setPath] })).content[0].text;
  assert.match(yard, /STAGING MAP: tester\/tiny-yard/);assert.match(yard, /A 1 m box at x=2, z=1/);
  const notLoaded = await call('film_guide', { location: 'someone/other-set' });
  assert.equal(notLoaded.isError, true);assert.match(notLoaded.content[0].text, /isn't loaded: pass its set file/);
  const yardFilm = { ...structuredClone(QUICKSTART_EXAMPLE), template: FIXTURE_ID };
  const inYard = (await call('create_film', { film: yardFilm, set_files: [setPath] })).content[0].text;
  assert.match(inYard, new RegExp(`Set tester/tiny-yard: import ${setPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} in Studio`), inYard);
  const elsewhere = (await call('create_film', { film: { ...yardFilm, template: 'someone/missing-set' } })).content[0].text;
  assert.match(elsewhere, /Set someone\/missing-set isn't loaded, so the staging check used a plain empty room/, elsewhere);
  assert.equal((await call('create_film', { film: yardFilm, set_files: [join(out, 'none.glb')] })).isError, true);
  console.log('OK set files: film_guide brings their maps, create_film checks against them and says to import them');
  const film = await call('create_film', { film: assistExample() });
  assert.equal(film.isError, false, film.content[0].text);assert.match(film.content[0].text, /^Staging check: /m);
  // A walk straight through the set's walls is reported, so the assistant can fix it.
  const blocked = assistExample();blocked.actors[0] = { ...blocked.actors[0], x: 0, z: 0, yaw: 90, beats: [{ id: 'cross', clip: 'walk', duration: 12, move: true }] };
  const walls = (await call('create_film', { film: blocked })).content[0].text;
  assert.match(walls, /Staging check: \d+ problems?/, walls);
  const filmText = film.content[0].text, filmFile = /Saved: (.+)$/m.exec(filmText)![1], filmLink = /(https:\/\/ara3dgen\.com\/studio\/#film=[\w-]+)/.exec(filmText)![1];
  assert.ok(filmFile.startsWith(out) && existsSync(filmFile) && filmFile.endsWith('.ara-studio.json'));
  assert.deepEqual(JSON.parse((await linkedFile(new URL(filmLink).hash, 'film'))!), assistExample());
  console.log('OK create_film:', filmText.split('\n')[0]);
  // A film of three scenes in different sets: each scene is checked and summarised, the link carries all of them.
  const scene = (template: string, sceneName: string, extra = {}) => { const { kind, version, title, aspect, caption, ...rest } = assistExample() as Record<string, unknown>;void kind;void version;void title;void aspect;void caption;return { ...rest, template, sceneName, ...extra }; };
  const threeStops = { kind: 'ara-studio', version: 3, title: 'Three stops', aspect: 'landscape', caption: true, scenes: [scene('city-bus', 'On the bus'), scene('train-carriage', 'The train', { transition: 'fade' }), scene('airliner-cabin', 'Flying home')] };
  const multi = await call('create_film', { film: threeStops }), multiText = multi.content[0].text;
  assert.equal(multi.isError, false, multiText);assert.match(multiText, /^Checked: 3 scenes/m);assert.match(multiText, /Scene 2 \(The train\), fading in: Train carriage/);
  const multiFile = JSON.parse(readFileSync(/Saved: (.+)$/m.exec(multiText)![1], 'utf8'));assert.equal(multiFile.version, 3);assert.equal(multiFile.scenes.length, 3);assert.equal(multiFile.scenes[1].transition, 'fade');
  // The warehouse example's places put characters inside the bus, train and airliner seats and walls: they're moved out, and the link carries the saved film.
  assert.match(multiText, /^Moved out of furniture to where they can stand: Scene \d/m);
  assert.deepEqual(JSON.parse((await linkedFile(new URL(/(https:\/\/ara3dgen\.com\/studio\/#film=[\w-]+)/.exec(multiText)![1]).hash, 'film'))!), multiFile);
  const tooMany = await call('create_film', { film: { ...threeStops, scenes: Array(6).fill(threeStops.scenes[0]) } });assert.equal(tooMany.isError, true);assert.match(tooMany.content[0].text, /one to 5 scenes/);
  const badScene = await call('create_film', { film: { ...threeStops, scenes: [threeStops.scenes[0], { ...threeStops.scenes[1], template: 'the-moon' }] } });assert.equal(badScene.isError, true);assert.match(badScene.content[0].text, /Scene 2/);
  const filmWide = await call('create_film', { film: { ...threeStops, scenes: [{ ...threeStops.scenes[0], title: 'Wrong place' }] } });assert.equal(filmWide.isError, true);assert.match(filmWide.content[0].text, /on the film/);
  assert.match((await call('film_guide', { topic: 'core-rules' })).content[0].text, /FILMS OF SEVERAL SCENES/);
  console.log('OK create_film with scenes:', multiText.split('\n')[0]);
  const game = await call('create_game', { game: playExample() });
  assert.equal(game.isError, false, game.content[0].text);
  const gameText = game.content[0].text, gameLink = /(https:\/\/ara3dgen\.com\/play\/#game=[\w-]+)/.exec(gameText)![1];
  assert.ok(existsSync(/Saved: (.+)$/m.exec(gameText)![1]));assert.deepEqual(JSON.parse((await linkedFile(new URL(gameLink).hash, 'game'))!), playExample());
  console.log('OK create_game:', gameText.split('\n')[0]);
  // Chapters in any order: a mission after a runner and a race, a rescue after a chapter with objective steps, and
  // a briefcase at night; the summary covers every chapter.
  const runner = { theme: 'market-street', lanes: 3, startSpeed: 10, maxSpeed: 24, speedRamp: 'steady', obstacles: ['barrier-low', 'gap'], powerUps: ['magnet'], chaser: 'none', goal: { type: 'distance', target: 1500 }, revive: true };
  const base = playExample(), night = { time: 'night', weather: 'rain' };
  const story = await call('create_game', { game: { ...base, mode: 'runner', runner, chapters: [
    { id: 'race', mode: 'race', identity: { title: 'Chase', briefing: 'Catch them.' }, race: { track: 'harbour-sprint', laps: 2, opponents: 3, aiSkill: 'medium' } },
    { id: 'depot', mode: 'mission', identity: { title: 'Depot', briefing: 'Find the case.' }, mission: { story: 'escape', extraction: 'foot', location: 'depot', layout: 'dense', variation: 3, cargo: 'briefcase', environment: night } },
  ] } });
  assert.equal(story.isError, false, story.content[0].text);
  assert.match(story.content[0].text, /Chapter 1: [^]*Endless runner[^]*Chapter 2: [^]*Arcade race[^]*Chapter 3: [^]*Escape/);
  const steps = await call('create_game', { game: { ...base, mission: { ...base.mission, story: 'escape', extraction: 'foot', steps: [{ type: 'reach', label: 'Find the office' }, { type: 'download', duration: 10 }] }, companion: undefined, chapters: [
    { id: 'rescue', mode: 'mission', identity: { title: 'Rescue', briefing: 'Free her.' }, mission: { story: 'rescue', location: 'urban-block' }, companion: base.companion },
  ] } });
  assert.equal(steps.isError, false, steps.content[0].text);
  console.log('OK chapters in any order, briefcase at night, every chapter summarised');
  const badGame = await call('create_game', { game: { ...playExample(), mission: { ...playExample().mission, story: 'flee' } } });
  assert.equal(badGame.isError, true);assert.match(badGame.content[0].text, /Escape|story/);
  const badFilm = await call('create_film', { film: { ...assistExample(), template: 'the-moon' } });
  assert.equal(badFilm.isError, true);
  console.log('OK film and game mistakes reported as tool errors:', badGame.content[0].text.split('\n')[0], '/', badFilm.content[0].text.split('\n')[0]);

  // Lessons: the guide carries the brief (and a lesson to revise); a lesson is checked, saved and opens in Educate from
  // its link; what's worth a look is listed; mistakes name the step.
  const lessonGuideText = (await call('lesson_guide', { brief: 'Fractions with pizza' })).content[0].text;
  assert.match(lessonGuideText, /Fractions with pizza/);assert.match(lessonGuideText, /"kind": "ara-lesson"/);
  assert.match((await call('lesson_guide', { brief: 'Shorter', lesson: TEMPLATES[1].lesson })).content[0].text, /REVISE THIS LESSON[^]*Solving for x/);
  const sample = TEMPLATES.find((t) => t.id === 'python')!.lesson;
  const lessonCall = await call('create_lesson', { lesson: sample });
  assert.equal(lessonCall.isError, false, lessonCall.content[0].text);
  const lessonText = lessonCall.content[0].text, lessonLink = /(https:\/\/ara3dgen\.com\/educate\/#lesson=[\w-]+)/.exec(lessonText)![1];
  assert.ok(existsSync(/Saved: (.+)$/m.exec(lessonText)![1]));assert.doesNotMatch(lessonText, /Worth a look/);
  assert.deepEqual(parseLesson((await linkedFile(new URL(lessonLink).hash, 'lesson'))!).steps.map((s) => s.type), sample.steps.map((s) => s.type));
  console.log('OK create_lesson:', lessonText.split('\n')[0]);
  const crowded = { ...sample, steps: Array.from({ length: 14 }, (_, i) => ({ type: 'write', text: `Line ${i + 1}`, say: `Line ${i + 1}.` })) };
  assert.match((await call('create_lesson', { lesson: crowded })).content[0].text, /Worth a look[^]*Step 13: the board is full/);
  const badLesson = await call('create_lesson', { lesson: { ...sample, steps: [{ type: 'shape', shape: 'graph', fn: 'x +* 2' }] } });
  assert.equal(badLesson.isError, true);
  const imageLesson = await call('create_lesson', { lesson: { ...sample, steps: [{ type: 'image', image: 'abc' }] } });
  assert.equal(imageLesson.isError, true);assert.match(imageLesson.content[0].text, /image steps/);
  console.log('OK lesson review notes and mistakes:', badLesson.content[0].text.split('\n')[0]);

  // Clips: checked, saved and opened in the Code animations page from the link; mistakes name the step and field.
  const clipSteps = { title: 'Off by one', voice: 'F3', steps: [{ type: 'code', lang: 'python', text: 'for i in range(1, 10):\n    print(i)', title: 'count.py', say: 'Count to ten.' }, { type: 'error', line: 1, message: 'stops at nine', fix: 'for i in range(1, 11):' }, { type: 'terminal', text: '$ python count.py\n1\n…\n10' }] };
  const clipCall = await call('create_clip', { clip: clipSteps });
  assert.equal(clipCall.isError, false, clipCall.content[0].text);
  const clipText = clipCall.content[0].text, clipLink = /(https:\/\/ara3dgen\.com\/tools\/code-animations\/#clip=[\w-]+)/.exec(clipText)![1];
  assert.match(clipText, /^Checked: Code, 16:9: 1 snippet, 1 error, 1 terminal; about \d+ s before the voice-over \(1 line in voice F3/);
  assert.ok(existsSync(/Saved: (.+\.ara-clip\.json)$/m.exec(clipText)![1]));
  assert.deepEqual(parseClipFile((await linkedFile(new URL(clipLink).hash, 'clip'))!).steps, clipSteps.steps);
  const badClip = await call('create_clip', { clip: { steps: [{ type: 'code', text: 'x' }, { type: 'highlight', from: 1, line: 2 }] } });
  assert.equal(badClip.isError, true);assert.match(badClip.content[0].text, /Step 2: a highlight step has "type", "from", "to", "say", not "line"/);
  const boardClip = await call('create_clip', { clip: { steps: [{ type: 'write', text: 'x^2' }, { type: 'code', text: 'x' }] } });
  assert.equal(boardClip.isError, true);assert.match(boardClip.content[0].text, /Step 2: a whiteboard clip has "write", "mark", "diagram", "wipe" steps, not "code"/);
  console.log('OK create_clip:', clipText.split('\n')[0]);

  assert.equal((await request('nope/method')).error.code, -32601);
  console.log('OK mistakes reported as tool errors');
  assert.ok(lines.every((l) => { try { JSON.parse(l);return true; } catch { return false; } }), 'stdout carries only JSON-RPC');
  console.log('MCP checks passed.');
} catch (error) {
  console.error(stderr);throw error;
} finally {
  server.stdin.end();server.kill();
  rmSync(out, { recursive: true, force: true });
}
