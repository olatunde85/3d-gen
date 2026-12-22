/**
 * Export planning: turns the user's export settings into an explicit list of
 * files (names + human-readable descriptions). The UI shows the plan before
 * downloading, and runExport() executes exactly that plan, so what you see is
 * what you get.
 */
import { CLIPS, clipById, type Clip } from '../core/anim/clips';
import { loadedPack } from '../core/packs/registry';
import type { Character } from '../core/human';
import { triangleCount } from '../core/mesh';
import { RIG_LABELS } from '../core/rig/skeletons';
import { WEAPON_LABELS } from '../core/props/weapons';
import {VEHICLE_IDS,VEHICLE_FOR_CLIP,VEHICLE_CLIP,VEHICLE_LABELS,vehicleFor,isCar,isPassengerClip,type VehicleId} from '../core/props/vehicles';
import { STAGE_PROP_LABELS, stagePropFor, type StageProp } from '../core/anim/stage';

export type ExportMode = 'static' | 'rigged' | 'animated';
export type FormatChoice = 'glb' | 'fbx' | 'obj' | 'all';

export interface ExportSettings {
  mode: ExportMode;
  format: FormatChoice;
  /** Clip ids to include (animated mode). */
  clips: string[];
  /** 'embedded': every clip inside the model file. 'separate': model + one file per clip (zip). */
  packaging: 'embedded' | 'separate';
  /** Separate clip files include the mesh (else skeleton + animation only, Unity "model@clip" style). */
  clipMesh: boolean;
  /** Locomotion clips travel (root motion) instead of playing in place. */
  rootMotion: boolean;
  /** Name looping clips "Walk-loop" so Godot imports them as looping. */
  loopSuffix: boolean;
  /** Held weapon: 'held' = in the hand, skinned to the WeaponR bone; 'separate' = its own prop file. */
  weaponFile: 'held' | 'separate';
  /** Include fitted vehicles as independent prop assets. Defaults to true. */
  vehicleFile?: boolean;
  /** Show the ladder, vault obstacle, ledge wall and cover with their clips, and include them as separate prop files. Defaults to true. */
  stageProps?: boolean;
  /** Sports clips performed left-footed: mirrored, so kicks use the left foot and throws the other hand. */
  leftFooted?: boolean;
  /** Builder preview action used to fit a static/rigged vehicle prop. */
  vehiclePreviewClip?:string;
}

/** A clip's own name: a pack's clip as its pack names it, any other as Ara does. */
function ownName(c: Clip): string {
  if (!c.pack) return c.name;
  const p = loadedPack(c.pack.id)?.pack;
  return p?.animations?.find((a) => `${p.id}/${a.id}` === c.id)?.name ?? c.name;
}

/** Clip name as written into exported files. */
export function exportClipName(id: string, s: Pick<ExportSettings, 'loopSuffix'> & { clips?: readonly string[] }): string {
  const c = clipById.get(id)!;
  // A content pack's clip keeps the name it has in its pack (lists in Ara may show it with the pack's name, to tell it
  // from Ara's own). Named like another clip in the same export, it carries its pack's name too, so every animation in
  // a file is unique; without the export's clips, any other clip counts.
  const others = s.clips ? s.clips.map((o) => clipById.get(o)).filter((o) => !!o) : CLIPS, own = ownName(c);
  const name = c.pack && others.some((o) => o !== c && ownName(o) === own) ? `${own} (${c.pack.name})` : own;
  return s.loopSuffix && c.loop ? `${name}-loop` : name;
}

export const DEFAULT_EXPORT: ExportSettings = {
  mode: 'animated',
  format: 'fbx',
  clips: ['idle', 'walk', 'run'],
  packaging: 'embedded',
  clipMesh: false,
  rootMotion: false,
  loopSuffix: false,
  weaponFile: 'held',
  vehicleFile: true,
};

export const MODE_LABELS: Record<ExportMode, { title: string; blurb: string }> = {
  static: { title: 'Static model', blurb: 'Mesh + textures only. For props, renders, 3D printing, or rigging elsewhere.' },
  rigged: { title: 'Rigged model', blurb: 'Mesh + skeleton + skin weights, no animation. Ready for Mixamo / your own animations.' },
  animated: { title: 'Rigged + animations', blurb: 'Mesh + skeleton + the animation clips you pick.' },
};

export interface PlannedFile {
  /** Path inside the zip (or the download name for single files). */
  path: string;
  kind: 'model' | 'clip' | 'obj' | 'meta' | 'prop' | 'vehicle' | 'stage';
  vehicleId?: VehicleId;
  stageProp?: StageProp;
  /** Fitting pose, including static and rigged vehicle exports. */
  vehicleClip?: string;
  format?: 'glb' | 'fbx' | 'obj';
  rigged: boolean;
  /** Clip ids baked into this file. */
  clips: string[];
  /** Skeleton-only animation file (no mesh). */
  meshless: boolean;
  desc: string;
}

export interface ExportPlan {
  settings: ExportSettings;
  /** Effective mode after constraints (e.g. OBJ can't be rigged). */
  mode: ExportMode;
  download: string;
  zipped: boolean;
  files: PlannedFile[];
  notes: string[];
  /** One-line summary for the export bar. */
  summary: string;
}

const FMT = { glb: 'GLB', fbx: 'FBX', obj: 'OBJ' } as const;

export function stemOf(name: string): string {
  return name.trim().replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'character';
}

export function planExport(ch: Character, s: ExportSettings): ExportPlan {
  const notes: string[] = [];
  const stem = stemOf(ch.params.name);
  let mode = s.mode;
  if (mode !== 'static' && !ch.rig) {
    notes.push('This character has no rig (skeleton set to "none"), so it exports as a static model.');
    mode = 'static';
  }
  if (s.format === 'obj' && mode !== 'static') {
    notes.push('OBJ cannot store skeletons or animations: exporting a static OBJ. Pick GLB or FBX to keep the rig.');
    mode = 'static';
  }
  const clips = mode === 'animated' ? s.clips.filter((c) => clipById.has(c)) : [];
  if (mode === 'animated' && !clips.length) {
    notes.push('No animations selected: exporting the rigged model only.');
    mode = 'rigged';
  }
  const formats: ('glb' | 'fbx' | 'obj')[] =
    s.format === 'all' ? (mode === 'static' ? ['glb', 'fbx', 'obj'] : ['glb', 'fbx']) : [s.format];
  if (s.format === 'all' && mode !== 'static') notes.push('OBJ is left out of "All formats" because it cannot hold the rig.');

  const tris = triangleCount(ch.mesh).toLocaleString();
  const textures = new Set(ch.mesh.materials.flatMap((m) => [m.map, m.normalMap, m.roughnessMap]).filter(Boolean)).size;
  const rig = ch.rig;
  const rigDesc = rig ? `${rig.bones.length}-bone ${RIG_LABELS[rig.type].split(' —')[0].split(' (')[0].toLowerCase()}, ${rig.restPose}-pose bind` : '';
  const clipName = (id: string) => exportClipName(id, s);
  const clipList = (ids: string[]) => ids.map(clipName).join(', ');
  const separate = mode === 'animated' && s.packaging === 'separate';
  const weapon = ch.weapon;
  const wName = weapon ? WEAPON_LABELS[weapon.id] : '';
  const propFile = !!weapon && s.weaponFile === 'separate' && formats.some((f) => f !== 'obj');

  const files: PlannedFile[] = [];
  for (const f of formats) {
    const inFolder = formats.length > 1 || separate || f === 'obj';
    const base = (n: string) => (inFolder && formats.length > 1 ? `${f}/${n}` : n);
    if (f === 'obj') {
      files.push({
        path: 'obj/', kind: 'obj', format: 'obj', rigged: false, clips: [], meshless: false,
        desc: `OBJ + MTL + ${textures} texture files (static, quad topology, metres)`,
      });
      continue;
    }
    const embedded = mode === 'animated' && !separate ? clips : [];
    files.push({
      path: base(`${stem}.${f}`), kind: 'model', format: f, rigged: mode !== 'static', clips: embedded, meshless: false,
      desc: [
        `${FMT[f]} model · ${tris} triangles · ${textures} textures embedded`,
        mode === 'static' ? 'static (no skeleton)' : rigDesc,
        embedded.length ? `${embedded.length} animation${embedded.length > 1 ? 's' : ''}: ${clipList(embedded)}` : mode !== 'static' ? 'no animations' : '',
        weapon ? (propFile ? `no weapon (${wName.toLowerCase()} is a separate file)` : `holding ${wName.toLowerCase()}`) : '',
      ].filter(Boolean).join(' · '),
    });
    if (propFile && weapon)
      files.push({
        path: base(`${stem}_${weapon.id}.${f}`), kind: 'prop', format: f, rigged: false, clips: [], meshless: false,
        desc: `${wName} prop · static · origin at the grip: parent it to the ${weapon.id==='grenade'?'Grenade':'WeaponR'} bone with zero offset`,
      });
    if (separate)
      for (const c of clips) {
        const clip = clipById.get(c)!;
        files.push({
          path: base(`${stem}@${c}.${f}`), kind: 'clip', format: f, rigged: true, clips: [c], meshless: !s.clipMesh,
          desc: `${clip.name} · ${clip.duration.toFixed(1)} s ${clip.loop ? 'loop' : 'one-shot'}${s.rootMotion && clip.travel ? ' · root motion' : ''} · ${s.clipMesh ? 'with mesh' : 'skeleton only'}`,
        });
      }
  }
  if(ch.params.vehicle!=='none'&&s.vehicleFile!==false){
    const preview=mode!=='animated'?s.vehiclePreviewClip:undefined;
    const ids=ch.params.vehicle==='auto'?VEHICLE_IDS.filter(id=>clips.some(c=>VEHICLE_FOR_CLIP[c]===id)||preview&&VEHICLE_FOR_CLIP[preview]===id):[ch.params.vehicle];
    if(!rig)notes.push('Vehicle props need a character skeleton for fitting. Choose a rig to include them.');
    else for(const id of ids){
      const available=clips.filter(c=>ch.params.vehicle==='auto'?VEHICLE_FOR_CLIP[c]===id:vehicleFor(id,c)===id);
      const matching=isCar(id)?[false,true].map(passenger=>available.find(c=>isPassengerClip(c)===passenger&&VEHICLE_FOR_CLIP[c]===id&&!clipById.get(c)!.vehicleTransition)??available.find(c=>isPassengerClip(c)===passenger)).filter((c):c is string=>!!c):available.slice(0,1);
      for(const vehicleClip of matching.length?matching:preview&&vehicleFor(id,preview)===id?[preview]:[VEHICLE_CLIP[id]]){
        const name=isCar(id)?`${id}_${isPassengerClip(vehicleClip)?'passenger':'driver'}`:id;
        const animated=mode==='animated'&&matching.includes(vehicleClip);
        const actions=available.filter(c=>!isCar(id)||isPassengerClip(c)===isPassengerClip(vehicleClip));
        for(const format of formats)files.push({path:format==='obj'?`props/${name}/`:`${formats.length>1?format+'/':''}props/${stem}_${name}.${format}`,kind:'vehicle',vehicleId:id,vehicleClip,format,rigged:mode!=='static'&&format!=='obj',clips:animated&&format!=='obj'?actions:[],meshless:false,desc:`${VEHICLE_LABELS[id]} · fitted separate prop${animated&&format!=='obj'?` · ${actions.length} matching vehicle animation${actions.length===1?'':'s'}`:' · static appearance'}`});
      }
    }
    if(rig&&ids.length)notes.push('Vehicle props use the same origin as the rider. Keep both transforms aligned and play their matching clips together. Car, boat and helicopter clips include the fitted cabin/deck height. Static and rigged-only characters remain in their bind pose until a riding/driving clip is applied.');
    if(ch.params.vehicle==='auto'&&!ids.length)notes.push('Match animation includes vehicles for selected riding/driving clips. Play a vehicle action in the builder, or select a specific vehicle in the character recipe, to export a static or rigged vehicle prop.');
  }
  if (rig && s.stageProps !== false) {
    const preview = mode !== 'animated' ? s.vehiclePreviewClip : undefined;
    const props = [...new Set([...clips, ...(preview ? [preview] : [])].map(stagePropFor).filter((p): p is StageProp => !!p))];
    for (const prop of props)
      for (const format of formats)
        files.push({ path: format === 'obj' ? `props/${prop}/` : `${formats.length > 1 ? format + '/' : ''}props/${stem}_${prop}.${format}`, kind: 'stage', stageProp: prop, format, rigged: false, clips: [], meshless: false, desc: `${STAGE_PROP_LABELS[prop]} · static prop sized to the character` });
    if (props.length) notes.push('Stage props share the character\'s origin where the clip starts. Play climbing clips with root motion and the hands and feet stay on the prop.');
  }
  if (mode === 'animated' && s.rootMotion && clips.some((c) => clipById.get(c)!.travel))
    notes.push('Root motion on: walk/run/strafe clips move the hips forward or sideways instead of playing in place.');
  if (mode === 'animated' && s.loopSuffix && clips.some((c) => clipById.get(c)!.loop))
    notes.push('Looping clips are named "…-loop", which Godot imports as looping automatically.');
  if (weapon && mode !== 'static' && !propFile)
    notes.push(weapon.id==='grenade'?'The grenade is skinned to the Grenade root: it follows WeaponR until release, then animates independently. Attach a separately exported grenade to Grenade to retain its thrown motion.':`The ${wName.toLowerCase()} is skinned to the WeaponR bone (child of the right hand). To swap weapons in-engine, export it as a separate file and attach props to WeaponR.`);
  if (weapon && mode === 'static' && !propFile) notes.push(`The ${wName.toLowerCase()} is part of the static mesh, in the rest-pose hand.`);
  if (weapon && s.weaponFile === 'separate' && formats.includes('obj')) notes.push('OBJ keeps the weapon in the mesh (no separate prop file for OBJ).');
  if (separate && !s.clipMesh)
    notes.push('Clip files hold only the skeleton + animation (Unity "model@clip" convention): import the model first, then the clips onto its skeleton.');

  const zipped = files.length > 1 || files[0].kind === 'obj';
  if (zipped) {
    // An imported character isn't made from settings: there are none to save.
    if (!ch.imported) files.push({ path: `${stem}.params.json`, kind: 'meta', rigged: false, clips: [], meshless: false, desc: 'Generator settings: load to regenerate this character' });
    if (rig && mode !== 'static') files.push({ path: `${stem}.rig.json`, kind: 'meta', rigged: false, clips: [], meshless: false, desc: 'Skeleton description (bone names, hierarchy, bind pose)' });
    files.push({ path: 'README.txt', kind: 'meta', rigged: false, clips: [], meshless: false, desc: 'What is in this download' });
    files.push({ path: 'LICENSE.txt', kind: 'meta', rigged: false, clips: [], meshless: false, desc: 'Asset licences' });
    files.push({ path: 'preview.png', kind: 'meta', rigged: false, clips: [], meshless: false, desc: 'Preview image (from the viewer)' });
  }

  const tag = mode === 'static' ? 'static' : mode === 'rigged' ? 'rigged' : separate ? 'anims' : `${clips.length}anims`;
  const download = zipped ? `${stem}_${tag}${s.format === 'all' ? '_all' : formats[0] === 'obj' ? '_obj' : ''}.zip` : files[0].path;
  const fmtText = s.format === 'all' ? formats.map((f) => FMT[f]).join(' + ') : FMT[formats[0]];
  const modeText = mode === 'static' ? 'Static' : mode === 'rigged' ? 'Rigged' : `Rigged + ${clips.length} anim${clips.length > 1 ? 's' : ''}${separate ? ' (1 file each)' : ''}`;
  return { settings: s, mode, download, zipped, files, notes, summary: `${fmtText} · ${modeText}${zipped ? ' · zip' : ''}` };
}

