/** ara3d: generate rigged, animated Ara characters from the command line. */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { basename, join, resolve as resolvePath } from 'node:path';
import { parseArgs } from 'node:util';
import { buildHuman } from '../../../src/core/human';
import { triangleCount } from '../../../src/core/mesh';
import { DEFAULT_PARAMS, DETAILS, PRESETS, newFace, randomParams, type HumanParams } from '../../../src/core/params';
import { planExport, runExport, type ExportFormat, type ExportSettings } from '../../../src/export';
import { CLIPS } from '../../../src/core/anim/clips';
import { animationGroup } from '../../../src/core/anim/groups';
import { characterExample, characterSchema, parseCharacterInput } from '../../../src/app/character-assist';
import { assistSchema } from '../../../src/studio/assist';
import { playSchema } from '../../../src/play/schema';
import { loadLibrary } from './data';
import { mcpCommand } from './mcp';
import { convertAnimationFiles, packCommand, usePackFiles } from './pack';
import { loadedPack, missingPackMessage, registerPack, type Pack } from '../../../src/core/packs';
import { setById, WEAR_EXCLUSIVE, WEAR_STATES, type WearState } from '../../../src/core/garments';
import { PACK_EXTENSION } from '../../../src/core/packs/format';
import { packSlot, wearPackGarment } from '../../../src/core/packs/garments';
import { marksFile, readMarks, readModel, type RigRequest } from './models';
import { LANGUAGES_TEXT, speak, SPEAK_FORMATS, SPEAK_LIMIT, VOICES_TEXT, type SpeakFormat } from './speak';
import type { AssetLibrary } from '../../../src/core/assets';

/** A rigged model from another tool as an Ara character, its textures (found near it) registered with the character
 *  data. With `rig`, a model without a skeleton is rigged, and the marks used are written beside the output. */
async function modelCharacter(lib: AssetLibrary, file: string, rig?: RigRequest & { out: string }) {
  try {
    const { imported, found, rigged, keptRig } = await readModel(lib, file, rig);
    if (keptRig) note(`${basename(file)}: it has a skeleton already, so it keeps its own. Use --rig-again (ara3d rig --again) to give it Ara's instead.`);
    if (found) note(`${basename(file)}: ${found}.`);
    if (rigged && rig) {
      const marks = join(rig.out, `${basename(file).replace(/\.[^.]+$/, '')}.marks.json`);
      writeSafely(marks, new TextEncoder().encode(marksFile(rigged.marks, rigged.restPose)));
      note(`${basename(file)}: rigged with Ara's skeleton (${rigged.restPose}-pose); the points it used are in ${marks}. If a part moves wrongly, move its point there and run again with --marks.`);
    }
    for (const line of imported.report.notes) note(`${basename(file)}: ${line}`);
    return imported.character;
  } catch (error) {
    const message = (error as Error).message;
    // A skeleton Ara can't read, or none: its own rig can be replaced by Ara's.
    const tip = /couldn't find the .* in this skeleton/i.test(message) ? ' Or give it Ara\'s skeleton instead: add --rig-again (ara3d rig <model> --again).'
      : /no skeleton/i.test(message) && !rig ? ' Or rig it here: add --rig (ara3d rig <model>).' : '';
    throw new UserError(`${file}: ${message}${tip}`);
  }
}
import { packSchema } from '../../../src/core/packs/schema';
import { setSchema } from '../../../src/studio/set-schema';
import { lessonSchema } from '../../../src/educate/schema';
import { clipOf, clipOfCode, clipSchema, describeClipFile, parseClipFile } from '../../../src/tools/clip/file';
import { compileClip } from '../../../src/tools/clip/compile';
import { fileLink } from '../../../src/app/links';
import { setCommand } from './set';
import { carryForClips } from './library/generate';
import { finish, megabytes, note, result, seconds, status } from './status';
import { explain, isFatal, removeLeftovers, UserError, writeSafely } from './safety';
import { WEAPONS } from '../../../src/core/props/weapons';
import { CARRIED } from '../../../src/core/props/carry';
import { equipCharacter } from '../../../src/core/props/equip';
import { VEHICLE_CHOICES, VEHICLE_FOR_CLIP } from '../../../src/core/props/vehicles';
import PACKAGE from '../package.json';
import { sendUsage, usage } from './usage';

const FORMATS: readonly ExportFormat[] = ['glb', 'fbx', 'obj', 'zip'];

const HELP = `ara3d ${PACKAGE.version}: realistic, rigged and animated 3D characters, built on your machine.

Usage
  ara3d export [options]          Build characters and write GLB, FBX, OBJ or ZIP files
  ara3d presets                   List the preset characters
  ara3d animations                List the animation clips and their groups
  ara3d props                     List the weapons, carried items and vehicles
  ara3d new <name> [--preset P]   Write a starter character file to edit
  ara3d schema [character|film|game|lesson|clip|pack|set]  Print a JSON schema (for editors and AI tools)
  ara3d rig <model> [options]     Give a humanlike model without a skeleton Ara's, and write it as a
                                  rigged GLB (or FBX): the same as export --model <model> --rig
                                  --no-animations, and takes the export options
  ara3d speak "<words>" [options] Speak up to ${SPEAK_LIMIT} characters in one of Ara's voices, on this
                                  machine, and write an MP3 or WAV: --voice, --lang, --out
                                  file.mp3|file.wav, --text-file words.txt. The voices (about 220 MB)
                                  download once. Voices: ${VOICES_TEXT}.
                                  Languages (--lang): ${LANGUAGES_TEXT}
  ara3d convert <model> [options] A rigged character from GLB to FBX, or FBX to GLB, with its own
                                  animations (ara3d convert --help)
  ara3d retarget <files|folders>  Put animation files (FBX from Mixamo, GLB, glTF, BVH) onto your
                                  own rigged character or an Ara character, as GLB or FBX
                                  (ara3d retarget --help)
  ara3d pack new|build|check|body Make a content pack from your own animations (FBX from
                                  Mixamo, glTF, BVH) and garments (OBJ, GLB), or check one
                                  (ara3d pack --help)
  ara3d set check <file|address>  Check an Ara Studio set file, made in Blender (ara3d set --help)
  ara3d clip <file> [--save F]    Check a code animation (an .ara-clip.json, or a code file to type
                                  out) and print a link that opens it in the Code animations page,
                                  to play and download as an MP4, GIF or transparent video.
                                  --save F writes the checked clip file (ara3d schema clip)
  ara3d mcp                       Run as an MCP server, so AI assistants can make characters,
                                  films, lessons and games
                                  (Claude Code: claude mcp add ara3d -- npx -y ara3d mcp)

Export options
  --preset <name>        A preset, such as "The Soldier" (see ara3d presets)
  --all-presets          Every preset
  --random <seed|a-b>    Random characters from a seed or a range, such as 1-200
  --new-face <seed|a-b>  A different face for each preset, random or --params character, from
                         a seed or a range: --preset "The Soldier" --new-face 1-5 gives five
                         different soldiers. Everything else is kept
  --params <file>        A character file (repeatable): a params.json from an export, or an
                         "ara-character" file from ara3d new or an AI assistant
  --model <file>         A rigged character model from another tool (repeatable): GLB, glTF or
                         FBX, such as a Mixamo or Ready Player Me character. Ara's animations
                         (and any --pack) are baked into it; --weapon, --carry and --vehicle
                         fit props to it
  --rig                  Give a --model without a skeleton Ara's: eight points are guessed from its
                         shape (a humanlike model standing in a T- or A-pose), and written to
                         <name>.marks.json in --out
  --rig-again            The same for a rigged --model, replacing its own skeleton
  --marks <file>         Joints to rig with instead of the guesses: a .marks.json, edited
  --formats <list>       glb, fbx, obj, zip, comma-separated (default glb)
  --detail <level>       low, medium or high
  --animations <list>    Only these clips or groups, comma-separated, such as
                         walk,run,idle or locomotion,shooter (see ara3d animations)
  --no-animations        Rigged but without animation clips (smaller files)
  --pack <file|url>      A content pack whose animations and garments to add (repeatable): its
                         clips are named <pack>/<clip>, and the pack's ID picks all of them
  --outfit <id>          Dress every character in this outfit: an outfit or outfit set ID, or a
                         pack's garment, <pack>/<garment> (see ara3d pack check)
  --wear <pack/garment>  Put a pack's garment on every character (repeatable): a top, bottom,
                         outer layer or dress with its other clothes, shoes, a hat, glasses, a
                         belt or a bag. After a colon, how it is worn: street/tee:halfTucked
                         (tucked, halfTucked, open, long, rolled, cuffed, buttoned or
                         unbuttoned, comma-separated)
  --root-motion          Walks, runs and strafes move forward instead of playing in place
  --separate-clips       The model plus one file per clip, in a zip (Unity's model@clip style)
  --weapon <id>          A weapon in the hand: rifle, pistol, sword, knife or grenade
  --carry <id>           Something to carry, such as backpack, briefcase, phone or dumbbells
  --vehicle <id>         A vehicle fitted to the rider, such as motorcycle or horse; auto
                         fits the vehicle that the chosen riding clips need
  --separate-props       The weapon as its own file too (vehicles always are)
  --out <dir>            Output folder (default ./ara3d-out)
  --debug                Show technical details when something fails

Examples
  npx ara3d export --preset "The Soldier"
  npx ara3d export --random 1-50 --formats glb --detail low --out characters
  npx ara3d export --preset "The Soldier" --animations locomotion,pistol_fire --root-motion
  npx ara3d export --preset "The Soldier" --weapon rifle --vehicle motorcycle --animations locomotion,vehicles
  npx ara3d new hero && npx ara3d export --params hero.json --formats glb,fbx
  npx ara3d rig statue.glb --formats glb,fbx
  npx ara3d convert hero.glb --formats fbx
  npx ara3d speak "Welcome to the lab." --voice M2 --out welcome.mp3
  npx ara3d export --model statue.glb --rig --animations walk,run,idle

The character data (about 50 MB) downloads on first run and is cached. Characters are
CC0 (MakeHuman data); see https://ara3dgen.com/docs/ for engines, rigging and formats.`;

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'character';

function seeds(value: string, flag = '--random') {
  const range = /^(\d+)-(\d+)$/.exec(value);
  if (!range) { if (!/^\d+$/.test(value)) throw new UserError(`${flag} takes a seed or a range such as 1-200, not "${value}".`);return [Number(value)]; }
  const [a, b] = [Number(range[1]), Number(range[2])];
  if (b < a || b - a >= 10_000) throw new UserError(`${flag} ranges go low to high and cover at most 10,000 seeds.`);
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
}

/** Clip IDs from a list of clip IDs and group names (a clip category, such as locomotion or shooter, or a pack's ID). */
function clipList(value: string) {
  const ids = new Set<string>();
  for (const item of value.split(',').map((s) => s.trim()).filter(Boolean)) {
    const clip = CLIPS.find((c) => c.id === item), group = CLIPS.filter((c) => c.category.toLowerCase() === item.toLowerCase() || c.pack?.id === item);
    if (clip) ids.add(clip.id);
    else if (group.length) for (const c of group) ids.add(c.id);
    else throw new UserError(item.includes('/') && !CLIPS.some((c) => c.pack?.id === item.split('/')[0]) ? `"${item}" comes from the ${item.split('/')[0]} pack: add it with --pack <file|url>.` : `Unknown animation "${item}". Run ara3d animations to list clips and groups.`);
  }
  return [...ids];
}

/** The same export settings as the builder's Export panel, from the command-line options. */
function settings(character: { rig?: unknown; params: HumanParams }, format: ExportFormat, clips: string[], values: { 'root-motion'?: boolean; 'separate-clips'?: boolean; 'separate-props'?: boolean }): ExportSettings {
  const mode = !character.rig || format === 'obj' ? 'static' : character.params.animations ? 'animated' : 'rigged';
  return {
    mode, format: format === 'zip' ? 'all' : format, clips, packaging: values['separate-clips'] ? 'separate' : 'embedded', clipMesh: false,
    rootMotion: !!values['root-motion'], loopSuffix: false, weaponFile: values['separate-props'] ? 'separate' : 'held', stageProps: false,
  };
}

/** A vehicle with none of its riding clips selected would only stand beside the character: say how to add them. */
function ridingTip(jobs: HumanParams[], clips: string[], chosen: boolean) {
  if (!chosen) return;
  for (const vehicle of new Set(jobs.map((j) => j.vehicle).filter((v) => v !== 'none' && v !== 'auto'))) {
    const own = Object.entries(VEHICLE_FOR_CLIP).filter(([, v]) => v === vehicle).map(([clip]) => clip);
    if (own.length && !own.some((c) => clips.includes(c))) note(`Tip: no ${vehicle} clips are selected. Add some to --animations, such as ${own.slice(0, 3).join(',')}, or the vehicles group.`);
  }
}

function propsCommand() {
  console.log(`Weapons (--weapon)\n  ${WEAPONS.filter((w) => w !== 'none').join(', ')}\n`);
  console.log(`Carried items (--carry)\n  ${CARRIED.filter((c) => c !== 'none').join(', ')}\n`);
  console.log(`Vehicles (--vehicle)\n  ${VEHICLE_CHOICES.filter((v) => v !== 'none').join(', ')}\n  auto fits the vehicle that the selected riding clips need.`);
}

async function animationsCommand(args: string[]) {
  const { values } = parseArgs({ args, strict: true, options: { pack: { type: 'string', multiple: true } } });
  await usePackFiles(values.pack ?? []);
  const groups = new Map<string, string[]>();
  for (const c of CLIPS) { const g = animationGroup(c);groups.set(g, [...(groups.get(g) ?? []), `${c.id}${c.loop ? ' (loop)' : ''}`]); }
  console.log(`${CLIPS.length} clips. Pass clip IDs, category names (the part before any "·") or a pack's ID to --animations.\n`);
  for (const [group, ids] of groups) console.log(`${group}\n  ${ids.join(', ')}\n`);
}

/** ara3d speak "words": Ara's voices, as on the Text to speech page, written as MP3 or WAV. */
async function speakCommand(args: string[]) {
  const { values, positionals } = parseArgs({ args, strict: true, allowPositionals: true, options: {
    voice: { type: 'string', default: 'F3' }, lang: { type: 'string', default: 'en' }, out: { type: 'string' }, 'text-file': { type: 'string' },
  } });
  if (values['text-file'] && positionals.length) throw new UserError('Give the words or --text-file, not both.');
  if (values['text-file'] && !existsSync(values['text-file'])) throw new UserError(`No such file: ${values['text-file']}`);
  const text = values['text-file'] ? readFileSync(values['text-file'], 'utf8').trim() : positionals.join(' ');
  if (!text.trim()) throw new UserError('Give the words to speak: ara3d speak "Hello there" --voice F3 --out hello.mp3');
  const out = values.out ?? `${slug(text.split(/\s+/).slice(0, 5).join(' ')).slice(0, 40)}.mp3`, ext = /\.([a-z0-9]+)$/i.exec(out)?.[1]?.toLowerCase();
  if (!ext || !(SPEAK_FORMATS as readonly string[]).includes(ext)) throw new UserError('--out ends in .mp3 or .wav.');
  const started = performance.now();
  status('Loading Ara\'s voices...');
  const made = await speak(text, { voice: values.voice, lang: values.lang, format: ext as SpeakFormat }, (message) => status(message.replace(/…$/, '...')));
  writeSafely(out, made.bytes);
  result(`${made.voice}: ${made.seconds.toFixed(1)} s of speech, ${seconds(performance.now() - started)} -> ${resolvePath(out)} (${megabytes(made.bytes.length)})`);
  finish();
}

/** ara3d clip <file>: a clip file, or a code file to type out, checked, and the link that opens it in the Code animations page. */
async function clipCommand(args: string[]) {
  const { values, positionals } = parseArgs({ args, strict: true, allowPositionals: true, options: { save: { type: 'string' } } });
  const path = positionals[0];
  if (!path || positionals.length > 1) throw new UserError('Give one file: ara3d clip steps.ara-clip.json, or a code file such as ara3d clip app.py');
  if (!existsSync(path)) throw new UserError(`No such file: ${path}`);
  const text = readFileSync(path, 'utf8');
  let clip;
  try { clip = /\.json$/i.test(path) ? parseClipFile(text) : clipOfCode(text, basename(path)); } catch (error) { throw new UserError(`${path}: ${(error as Error).message}`); }
  if (values.save) {
    if (!/\.json$/i.test(values.save)) throw new UserError('--save ends in .json, such as clip.ara-clip.json.');
    writeSafely(values.save, new TextEncoder().encode(JSON.stringify(clip, null, 2) + '\n'));
  }
  result(`Checked: ${describeClipFile(clip, compileClip(clipOf(clip)).length)}`);
  if (values.save) result(`Saved: ${resolvePath(values.save)}`);
  result(`Open it to play it and download an MP4, a GIF or a transparent video${clip.voice ? ' (the voice-over is made in the browser)' : ''}:\n${fileLink('clip', JSON.stringify(clip))}`);
}

/** ara3d rig <model>: export --model <model> --rig, without animations unless they're asked for. */
async function rigCommand(args: string[]) {
  const model = args[0];
  if (!model || model.startsWith('-')) throw new UserError('Give the model: ara3d rig <model.glb|.gltf|.fbx> [--formats glb,fbx] [--marks file] [--again]');
  const rest = args.slice(1).map((a) => (a === '--again' ? '--rig-again' : a));
  const animated = rest.some((a) => a === '--animations' || a.startsWith('--animations='));
  return exportCommand(['--model', model, ...(rest.includes('--rig-again') ? [] : ['--rig']), ...(animated ? [] : ['--no-animations']), ...rest]);
}

async function exportCommand(args: string[]) {
  const { values } = parseArgs({ args, strict: true, options: {
    preset: { type: 'string', multiple: true }, 'all-presets': { type: 'boolean' }, random: { type: 'string' }, params: { type: 'string', multiple: true },
    formats: { type: 'string', default: 'glb' }, detail: { type: 'string' }, animations: { type: 'string' }, 'no-animations': { type: 'boolean' },
    'root-motion': { type: 'boolean' }, 'separate-clips': { type: 'boolean' }, out: { type: 'string', default: 'ara3d-out' },
    weapon: { type: 'string' }, carry: { type: 'string' }, vehicle: { type: 'string' }, 'separate-props': { type: 'boolean' },
    outfit: { type: 'string' }, wear: { type: 'string', multiple: true }, pack: { type: 'string', multiple: true }, model: { type: 'string', multiple: true }, 'new-face': { type: 'string' },
    rig: { type: 'boolean' }, 'rig-again': { type: 'boolean' }, marks: { type: 'string' },
  } });
  await usePackFiles(values.pack ?? []);
  if ((values.rig || values['rig-again'] || values.marks) && !values.model?.length) throw new UserError('--rig, --rig-again and --marks rig models: use them with --model.');
  if (values.marks && (values.model?.length ?? 0) > 1) throw new UserError('--marks belong to one model: rig one at a time with them.');
  let marks;
  if (values.marks) { try { marks = readMarks(JSON.parse(readFileSync(values.marks, 'utf8'))); } catch (error) { throw new UserError(`${values.marks}: ${(error as Error).message}`); } }
  const rig: (RigRequest & { out: string }) | undefined = values.rig || values['rig-again'] || values.marks ? { again: !!values['rig-again'], ...(marks ? { marks } : {}), out: values.out! } : undefined;
  const formats = values.formats!.split(',').map((f) => f.trim()) as ExportFormat[];
  for (const f of formats) if (!FORMATS.includes(f)) throw new UserError(`Unknown format "${f}". Use ${FORMATS.join(', ')}.`);
  if (values.detail && !(DETAILS as readonly string[]).includes(values.detail)) throw new UserError(`--detail is one of ${DETAILS.join(', ')}.`);
  for (const name of values.preset ?? []) if (!PRESETS[name]) throw new UserError(`Unknown preset "${name}". Run ara3d presets to list them.`);
  for (const file of [...values.params ?? [], ...values.model ?? []]) if (!existsSync(file)) throw new UserError(`No such file: ${file}`);
  const clips = values.animations ? clipList(values.animations) : CLIPS.map((c) => c.id);
  if (values.animations && values['no-animations']) throw new UserError('Use either --animations or --no-animations.');
  if ((values.animations || values['root-motion'] || values['separate-clips']) && (values['no-animations'] || formats.every((f) => f === 'obj')))
    throw new UserError('--animations, --root-motion and --separate-clips need animated output: glb, fbx or zip, without --no-animations.');
  const choice = (flag: string, value: string | undefined, options: readonly string[]) => { if (value !== undefined && !options.includes(value)) throw new UserError(`Unknown ${flag} "${value}". Use one of: ${options.join(', ')}.`); };
  choice('--weapon', values.weapon, WEAPONS);choice('--carry', values.carry, CARRIED);choice('--vehicle', values.vehicle, VEHICLE_CHOICES);
  if (!values.preset && !values['all-presets'] && !values.random && !values.params && !values.model) throw new UserError('Choose characters with --preset, --all-presets, --random, --params or --model. Run ara3d --help for examples.');

  const begun = performance.now(), lib = await loadLibrary();
  const overrides: Partial<HumanParams> = {};
  if (values.detail) overrides.detail = values.detail as HumanParams['detail'];
  if (values['no-animations']) overrides.animations = false;
  // Prop flags override only what they name, so a character file keeps its other props.
  if (values.weapon) overrides.weapon = values.weapon as HumanParams['weapon'];
  if (values.carry) overrides.carry = values.carry as HumanParams['carry'];
  else if (values.animations && carryForClips(clips)) overrides.carry = carryForClips(clips);
  if (values.vehicle) overrides.vehicle = values.vehicle as HumanParams['vehicle'];
  if (values.outfit) {
    const id = values.outfit, missing = missingPackMessage(id);
    if (id.includes('/') ? missing : id !== 'none' && !setById.has(id) && !lib.catalog.outfits.some((o) => o.id === id)) throw new UserError(id.includes('/') ? (loadedPack(id.split('/')[0]) ? missing! : `"${id}" comes from the ${id.split('/')[0]} pack: add it with --pack <file|url>.`) : `Unknown outfit "${id}". The outfit IDs are listed in ara3d schema character.`);
    overrides.outfit = id;
  }
  // A pack's garments worn by every Ara character, in the order given (each replaces what is worn in its slot).
  // After a colon, how a piece is worn (street/tee:halfTucked).
  const worn = new Map<string, WearState[]>();
  const wear = [...(values.outfit?.includes('/') && packSlot(values.outfit) !== 'outfit' ? [values.outfit] : []), ...(values.wear ?? []).map((w) => {
    const [id, how] = w.split(':');
    if (how === undefined) return w;
    const states = how.split(',').filter(Boolean), bad = states.find((x) => !(WEAR_STATES as readonly string[]).includes(x)), both = WEAR_EXCLUSIVE.find((g) => g.filter((x) => states.includes(x)).length > 1);
    if (bad || !states.length) throw new UserError(`--wear ${w}: after the colon, how it is worn: ${WEAR_STATES.join(', ')}.`);
    if (both) throw new UserError(`--wear ${w}: use one of ${both.join(', ')}.`);
    worn.set(id, states as WearState[]);
    return id;
  })];
  if (wear.includes(overrides.outfit ?? '')) delete overrides.outfit;
  for (const id of wear) {
    const missing = missingPackMessage(id);
    if (!id.includes('/') || missing) throw new UserError(!id.includes('/') ? `--wear takes a pack's garment, <pack>/<garment> (see ara3d pack check): "${id}" isn't one.` : loadedPack(id.split('/')[0]) ? missing! : `"${id}" comes from the ${id.split('/')[0]} pack: add it with --pack <file|url>.`);
    if (!packSlot(id)) throw new UserError(`"${id}" is an animation, not a garment.`);
  }
  const jobs: (HumanParams & { model?: string })[] = [];
  const presets = values['all-presets'] ? Object.keys(PRESETS) : values.preset ?? [];
  for (const name of presets) jobs.push({ ...DEFAULT_PARAMS, ...PRESETS[name], name, ...overrides });
  if (values.random) for (const seed of seeds(values.random)) jobs.push({ ...randomParams(seed, lib.catalog), name: `random_${seed}`, ...overrides });
  for (const file of values.params ?? []) {
    // Both an "ara-character" file and a builder export's params.json are accepted.
    try { jobs.push({ ...parseCharacterInput(readFileSync(file, 'utf8'), lib.catalog), ...overrides }); }
    catch (error) { throw new UserError(`${file}: ${(error as Error).message}`); }
  }
  for (const job of jobs) for (const id of wear) {
    Object.assign(job, wearPackGarment(job, id));
    const states = worn.get(id);
    if (states) job.garmentStyles = { ...job.garmentStyles, [id]: { ...job.garmentStyles[id], wear: states } };
  }
  // New faces: each Ara character once per face seed, named after it.
  if (values['new-face']) {
    if (!jobs.length) throw new UserError('--new-face changes Ara characters: use it with --preset, --all-presets, --random or --params.');
    const faces = seeds(values['new-face'], '--new-face'), base = jobs.splice(0);
    if (base.length * faces.length > 10_000) throw new UserError('--new-face makes at most 10,000 characters in one run.');
    for (const job of base) for (const seed of faces) jobs.push({ ...newFace(job, seed, lib.catalog), name: `${job.name}_face${seed}` });
  }

  // Imported models: named after their files; they keep their own look and rig, and take the props asked for (all but
  // the backpack, which is clothing fitted over Ara's bodies).
  if (values.model?.length && overrides.carry === 'backpack') { note('The backpack fits Ara\'s own characters only, so imported models are exported without it.'); }
  for (const file of values.model ?? []) {
    jobs.push({ ...DEFAULT_PARAMS, name: basename(file).replace(/\.[^.]+$/, ''), model: file, weapon: overrides.weapon ?? 'none', carry: overrides.carry && overrides.carry !== 'backpack' ? overrides.carry : 'none', vehicle: overrides.vehicle ?? 'none', ...(values['no-animations'] ? { animations: false } : {}) });
  }
  ridingTip(jobs, clips, !!values.animations);
  mkdirSync(values.out!, { recursive: true });removeLeftovers(values.out!);
  let files = 0, bytes = 0;
  const failed: string[] = [];
  for (const [i, params] of jobs.entries()) {
    const prefix = jobs.length > 1 ? `[${i + 1}/${jobs.length}] ` : '', started = performance.now(), written: string[] = [];
    // One failed character is reported and skipped; errors that would repeat for every character (permissions, a
    // full disk) stop the run.
    try {
      status(`${prefix}${params.name}: ${params.model ? 'reading the model' : 'building the character'}...`);
      const character = params.model ? equipCharacter(await modelCharacter(lib, params.model, rig), params, lib) : await buildHuman(lib, params);
      if (params.model && params.animations === false) character.params = { ...character.params, animations: false };
      for (const format of formats) {
        status(`${prefix}${params.name}: writing ${format.toUpperCase()}...`);
        const file = await runExport(lib, character, planExport(character, settings(character, format, clips, values)));
        writeSafely(join(values.out!, file.name), file.data);written.push(`${file.name} (${megabytes(file.data.length)})`);files++;bytes += file.data.length;
      }
      result(`${prefix}${params.name}: ${(character.height * 100).toFixed(0)} cm, ${triangleCount(character.mesh).toLocaleString('en')} triangles, ${seconds(performance.now() - started)} -> ${written.join(', ')}`);
    } catch (error) {
      if (isFatal(error) || jobs.length === 1) throw error;
      failed.push(params.name);note(`${prefix}${params.name}: failed: ${explain(error)}`);debug(error);
    }
  }
  finish();
  const made = jobs.length - failed.length;
  note(`${failed.length ? `Finished with errors: ${made} of ${jobs.length} characters written, ${failed.length} failed (${failed.join(', ')})` : `Done: ${made} character${made === 1 ? '' : 's'}`}, ${files} file${files === 1 ? '' : 's'} (${megabytes(bytes)}) in ${seconds(performance.now() - begun)}, in ${resolvePath(values.out!)}`);
  if (failed.length) process.exitCode = 1;
}

const RETARGET_HELP = `ara3d retarget: animation files retargeted onto a rigged character, as GLB or FBX

Usage
  ara3d retarget <files|folders...> --model <your character>   Onto your own rigged character
  ara3d retarget <files|folders...> --preset <name>            Onto an Ara character

Animations from Mixamo (FBX), Blender and most tools (GLB, glTF) and motion capture (BVH) are
retargeted, so motion made for one skeleton plays on another of any proportions.

Options
  --model <file>     A rigged character from another tool: GLB, glTF, VRM or FBX (repeatable)
  --preset <name>    An Ara preset, such as "The Soldier" (repeatable; see ara3d presets)
  --params <file>    An Ara character file (repeatable)
  --formats <list>   glb, fbx or zip, comma-separated (default glb)
  --separate-clips   The character plus one file per animation, in a zip; the animation files
                     hold only the skeleton and its motion (Unity's model@clip style)
  --root-motion      Walks and runs move forward instead of playing in place
  --detail <level>   low, medium or high (Ara characters)
  --name <name>      What to call the animations' group (default: the folder's name)
  --save-pack        Also write the animations as a content pack, to use again in Ara
  --out <dir>        Output folder (default ./ara3d-out)

Examples
  npx ara3d retarget ~/Downloads/mixamo --model hero.fbx --formats fbx
  npx ara3d retarget dance.bvh --preset "The Footballer" --formats glb,fbx
  npx ara3d retarget moves/ --model hero.glb --formats fbx --separate-clips`;

/** ara3d retarget: animation files converted as for a pack, then baked into the characters by the export. */
async function retargetCommand(args: string[]) {
  if (!args.length || args.includes('--help') || args.includes('-h')) return console.log(RETARGET_HELP);
  const { values, positionals } = parseArgs({ args, allowPositionals: true, strict: true, options: {
    model: { type: 'string', multiple: true }, preset: { type: 'string', multiple: true }, params: { type: 'string', multiple: true },
    formats: { type: 'string', default: 'glb' }, detail: { type: 'string' }, 'root-motion': { type: 'boolean' }, 'separate-clips': { type: 'boolean' },
    name: { type: 'string' }, 'save-pack': { type: 'boolean' }, out: { type: 'string', default: 'ara3d-out' },
  } });
  if (!positionals.length) throw new UserError('Give the animation files or folders: ara3d retarget <files|folders> --model <your character>');
  if (!values.model && !values.preset && !values.params) throw new UserError('Choose who the animations go onto: --model <your rigged character> or --preset "The Soldier" (see ara3d presets).');
  if (values.formats!.split(',').some((f) => f.trim() === 'obj')) throw new UserError('OBJ files hold no animation: use glb, fbx or zip.');
  for (const name of values.preset ?? []) if (!PRESETS[name]) throw new UserError(`Unknown preset "${name}". Run ara3d presets to list them.`);
  for (const file of [...values.params ?? [], ...values.model ?? []]) if (!existsSync(file)) throw new UserError(`No such file: ${file}`);
  const { pack, skipped } = await convertAnimationFiles(positionals, values.name);
  finish();
  registerPack(pack);
  for (const s of skipped) note(`  skipped ${s.file}: ${s.reason}`);
  const count = pack.animations!.length;
  note(`Converted ${count} animation${count === 1 ? '' : 's'}: ${pack.animations!.map((a) => a.name).join(', ')}`);
  if (values['save-pack']) {
    mkdirSync(values.out!, { recursive: true });
    const file = join(values.out!, `${pack.id}${PACK_EXTENSION}`);
    writeSafely(file, new TextEncoder().encode(JSON.stringify(pack)));note(`Wrote ${file}, to add in Ara (Add animations) or pass to ara3d export --pack.`);
  }
  const pass = ['--animations', pack.id, '--formats', values.formats!, '--out', values.out!];
  for (const flag of ['model', 'preset', 'params'] as const) for (const v of values[flag] ?? []) pass.push(`--${flag}`, v);
  if (values.detail) pass.push('--detail', values.detail);
  if (values['root-motion']) pass.push('--root-motion');
  if (values['separate-clips']) pass.push('--separate-clips');
  return exportCommand(pass);
}

const CONVERT_HELP = `ara3d convert: a rigged character from GLB to FBX, or FBX to GLB, with its own animations

Usage
  ara3d convert <model> [options]

The model (GLB, glTF, VRM or FBX) is read as Ara reads your own characters: it keeps its look, skin
and face shapes, stands upright in metres, and its skeleton takes the standard (Mixamo) bone names.
Its own animations come along, moving the body and fingers. The other format is written unless
--formats says otherwise.

Options
  --formats <list>   glb, fbx or zip, comma-separated (default: FBX for a GLB, glTF or VRM; GLB for
                     an FBX)
  --separate-clips   The character plus one file per animation, in a zip; the animation files
                     hold only the skeleton and its motion (Unity's model@clip style)
  --root-motion      Walks and runs move forward instead of playing in place
  --out <dir>        Output folder (default ./ara3d-out)

Examples
  npx ara3d convert hero.glb
  npx ara3d convert mixamo-hero.fbx --formats glb
  npx ara3d convert hero.glb --formats fbx --separate-clips`;

/** ara3d convert <model>: the model's own animations converted as for a pack, then written with it by the export. */
async function convertCommand(args: string[]) {
  if (!args.length || args.includes('--help') || args.includes('-h')) return console.log(CONVERT_HELP);
  const { values, positionals } = parseArgs({ args, allowPositionals: true, strict: true, options: {
    formats: { type: 'string' }, 'root-motion': { type: 'boolean' }, 'separate-clips': { type: 'boolean' }, out: { type: 'string', default: 'ara3d-out' },
  } });
  const model = positionals[0];
  if (!model || positionals.length > 1) throw new UserError('Give one model: ara3d convert <model.glb|.gltf|.vrm|.fbx> [--formats fbx]');
  if (!existsSync(model)) throw new UserError(`No such file: ${model}`);
  const type = /\.([a-z0-9]+)$/i.exec(model)?.[1]?.toLowerCase() ?? '';
  if (!['glb', 'gltf', 'vrm', 'fbx'].includes(type)) throw new UserError('ara3d convert takes a GLB, glTF, VRM or FBX model.');
  const formats = values.formats ?? (type === 'fbx' ? 'glb' : 'fbx');
  if (formats.split(',').some((f) => f.trim() === 'obj')) throw new UserError('OBJ files hold no skeleton or animation: use glb, fbx or zip.');
  // Its own animations, read from the same file as animation files are (a VRM keeps none: VRM files hold no clips).
  let pack: Pack | undefined, skipped: { file: string; reason: string }[] = [];
  if (type !== 'vrm') {
    try { ({ pack, skipped } = await convertAnimationFiles([model], basename(model).replace(/\.[^.]+$/, ''))); } catch { /* none of its own */ }
  }
  finish();
  for (const s of skipped) note(`  left out ${s.file}: ${s.reason}`);
  if (pack) {
    registerPack(pack);
    const count = pack.animations!.length;
    note(`${basename(model)}: ${count} animation${count === 1 ? '' : 's'} of its own: ${pack.animations!.map((a) => a.name).join(', ')}`);
  } else note(`${basename(model)}: no animations of its own, so it's written rigged, without any.`);
  if (!pack && (values['root-motion'] || values['separate-clips'])) throw new UserError('--root-motion and --separate-clips need animations, and this model has none of its own.');
  const pass = ['--model', model, '--formats', formats, '--out', values.out!, ...(pack ? ['--animations', pack.id] : ['--no-animations'])];
  if (values['root-motion']) pass.push('--root-motion');
  if (values['separate-clips']) pass.push('--separate-clips');
  return exportCommand(pass);
}

function newCommand(args: string[]) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { preset: { type: 'string' } } });
  const name = positionals[0];
  if (!name) throw new UserError('Give the character a name: ara3d new <name>');
  const preset = values.preset ?? characterExample().preset;
  if (!PRESETS[preset]) throw new UserError(`Unknown preset "${preset}". Run ara3d presets to list them.`);
  const file = `${slug(name)}.json`;
  if (existsSync(file)) throw new UserError(`${file} already exists.`);
  const { kind, version } = characterExample();
  writeFileSync(file, JSON.stringify({ $schema: 'https://ara3dgen.com/schemas/character.v1.json', kind, version, preset, params: { name } }, null, 2) + '\n');
  console.log(`Wrote ${file}. Edit it (your editor checks it against the schema), then: ara3d export --params ${file}`);
}

async function schemaCommand(args: string[]) {
  const which = args[0] ?? 'character';
  if (which === 'pack') return console.log(JSON.stringify(packSchema(), null, 2));
  if (which === 'set') return console.log(JSON.stringify({ $id: 'https://ara3dgen.com/schemas/studio-set.v1.json', ...setSchema() }, null, 2));
  if (which === 'lesson') return console.log(JSON.stringify({ $id: 'https://ara3dgen.com/schemas/educate-lesson.v1.json', ...lessonSchema() }, null, 2));
  if (which === 'clip') return console.log(JSON.stringify(clipSchema(), null, 2));
  if (which !== 'character' && which !== 'film' && which !== 'game') throw new UserError('ara3d schema takes character, film, game, lesson, clip, pack or set.');
  const { catalog } = await loadLibrary();finish();
  console.log(JSON.stringify(which === 'character' ? characterSchema(catalog) : which === 'film' ? assistSchema(catalog) : playSchema(catalog), null, 2));
}

async function main(argv: string[]) {
  const [command, ...rest] = argv;
  if (!command || command === '--help' || command === '-h' || command === 'help') return console.log(HELP);
  if (command === '--version' || command === '-v') return console.log(PACKAGE.version);
  if (command === 'export') return exportCommand(rest);
  if (command === 'presets') return console.log(Object.keys(PRESETS).join('\n'));
  if (command === 'animations') return animationsCommand(rest);
  if (command === 'retarget') return retargetCommand(rest);
  if (command === 'convert') return convertCommand(rest);
  if (command === 'rig') return rigCommand(rest);
  if (command === 'speak') return speakCommand(rest);
  if (command === 'pack') return packCommand(rest);
  if (command === 'set') return setCommand(rest);
  if (command === 'props') return propsCommand();
  if (command === 'new') return newCommand(rest);
  if (command === 'schema') return schemaCommand(rest);
  if (command === 'mcp') return mcpCommand();
  if (command === 'clip') return clipCommand(rest);
  throw new UserError(`Unknown command "${command}". Run ara3d --help.`);
}

/** --debug (or ARA3D_DEBUG=1) adds the technical detail behind an error. */
const DEBUG = process.argv.includes('--debug') || !!process.env.ARA3D_DEBUG;
function debug(error: unknown) { if (DEBUG) console.error((error as Error)?.stack ?? error); }

const COMMANDS = ['export', 'presets', 'animations', 'retarget', 'convert', 'rig', 'speak', 'pack', 'set', 'props', 'new', 'schema', 'clip', 'mcp', 'help', 'version'];
const argv = process.argv.slice(2).filter((a) => a !== '--debug');
/** The command, for the usage count: a known name only (the MCP server counts its own tools). */
const counted = (() => {
  const first = argv[0];
  if (!first || ['--help', '-h'].includes(first)) return 'help';
  if (['--version', '-v'].includes(first)) return 'version';
  return COMMANDS.includes(first) ? first : 'unknown';
})();
main(argv).then(() => {
  if (counted !== 'mcp') usage('cli', 'cli.command', `${counted}:${process.exitCode ? 'failed' : 'ok'}`);
}, (error: unknown) => {
  finish();console.error(`ara3d: ${explain(error)}`);debug(error);
  // Expected problems already say what to do; anything else may need the details.
  if (!DEBUG && !(error instanceof UserError) && !(error as NodeJS.ErrnoException)?.code) console.error('Run again with --debug for technical details.');
  process.exitCode = 1;
  usage('cli', 'cli.command', `${counted}:failed`);
}).finally(() => {
  if (counted !== 'mcp') usage('cli', 'cli.version', PACKAGE.version);
  return sendUsage();
});
