/**
 * The runway's stage: Studio's scene drawing one to five saved looks walking the runway show set, one after another,
 * and then all of them together, standing side by side at the runway's end. The show is a Studio scene (each model a
 * track of actions: hidden until its turn, out down the runway, a pose at the end (women), a turn, back up it); the
 * camera stands at the runway's end, a long lens looking back up it to the lit doorway. The film is made frame by
 * frame at 30 frames a second, so a slow device still makes a smooth one.
 */
import * as THREE from 'three';
import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, canEncodeAudio, canEncodeVideo } from 'mediabunny';
import { StudioScene } from '../studio/scene';
import { StudioActor } from '../studio/actor';
import { unmarkedTextures } from './mark';
import { beatId, newProject, durationOf, type ActorTrack, type Beat, type StudioProject } from '../studio/project';
import { clipById } from '../core/anim/clips';
import { characterFor } from '../app/characters/build';
import { encodeCharacter } from '../app/share';
import { loadMocap } from '../core/anim/clips/mocap-store';
import type { Engine } from '../app/engine';
import type { AssetLibrary } from '../core/assets';
import type { SetId } from '../studio/catalog';
import type { SavedLook } from './saved';

export const MAX_MODELS = 5;

/** A model: the look, its walk and its pose. Women pose at the runway's end; men turn without posing. Both pose in
 * the line at the end. */
export interface Walker { look: SavedLook; walk: string; pose: string; woman: boolean }

/** The runway show set (see catalog.ts): the runway runs from the doorway at z −12 to its end at z 13.4, 1.66 m wide. */
const SET = 'runway' as SetId;
/** Where the models come out (just past the doorway) and where they stop (short of the runway's end). */
const DOOR = -10.6, END = 7.6;
/** The lanes: out on the left of the runway (seen from the camera), back on the right, so models pass each other. */
const OUT_X = -0.5, BACK_X = 0.55;
/** How fast the models walk (m/s), each walk played faster or slower to it (within what looks natural). */
const PACE = 1.65;
/** The line at the end: side by side, this far apart, this far up the runway. */
const LINE_GAP = 0.8, LINE_Z = 7.2;
/** How long each holds its pose at the runway's end, and how long the line holds at the end of the show. */
const POSE_HOLD = 1.7, LINE_HOLD = 3.6;
/** The turn at the runway's end, cut where it has come round (the clip stands still after), so the walk back follows on. */
const TURN = 'turn_right_180', TURN_FOR = 1.5;

const travel = (clip: string) => Math.hypot(...(clipById.get(clip)?.travel ?? [0, 0, 1.39])) / (clipById.get(clip)?.duration ?? 1);
const b = (clip: string, duration: number, extra: Partial<Beat> = {}): Beat => ({ id: beatId(), clip, duration: +duration.toFixed(3), move: false, ...extra });

/** A walk along a route (points from where it starts, metres), its legs at the speed the route is walked at. */
function walk(clip: string, route: [number, number][], face?: number): Beat {
  let length = 0, at: [number, number] = [0, 0];
  for (const p of route) { length += Math.hypot(p[0] - at[0], p[1] - at[1]); at = p; }
  const own = travel(clip), rate = Math.max(0.5, Math.min(2, PACE / own));
  return b(clip, length / (own * rate), { move: true, exact: true, rate: +rate.toFixed(3), path: route, ...(face === undefined ? {} : { face }) });
}

/** The show, as a Studio scene, and when each part of it happens. */
export function showProject(walkers: Walker[]): StudioProject {
  const project = newProject(SET);
  const tracks: ActorTrack[] = [];
  const n = walkers.length;
  if (!n) { Object.assign(project, { title: '', caption: false, camera: 'locked', actors: [], shots: [{ id: beatId(), duration: 1, shot: 'wide', target: 'all' }] }); return project; }
  let start = 0, lastBack = 0;
  const outs: number[] = [];
  walkers.forEach((w, i) => {
    const out = walk(w.walk, [[0, END - DOOR]], 0);
    const pose = w.woman ? [b(w.pose, POSE_HOLD)] : [], turn = b(TURN, TURN_FOR);
    const back = walk(w.walk, [[BACK_X - OUT_X, -0.8], [BACK_X - OUT_X, DOOR - END + 0.4]], 180);
    const beats: Beat[] = [];
    if (start > 0) beats.push(b('idle', start, { hidden: true }));
    beats.push(out, ...pose, turn, back);
    const backAt = start + out.duration + (pose[0]?.duration ?? 0) + turn.duration + back.duration;
    lastBack = Math.max(lastBack, backAt);
    outs.push(start);
    tracks.push({ id: `model-${i}`, character: encodeCharacter({ ...w.look.params, name: w.look.name }), detail: w.look.params.detail, x: OUT_X, y: 0, z: DOOR, yaw: 0, beats });
    // The next sets off as this one is most of the way down the runway.
    start += out.duration * 0.62;
  });
  // The finale: out again one after another, each to its place in the line (the first to the far left), then all
  // facing the camera, holding.
  if (n > 1) {
    const finale = Math.max(lastBack - 4.5, start + 2), spacing = 1.25;
    const spots = walkers.map((_, i) => (i - (n - 1) / 2) * LINE_GAP);
    let showEnd = 0;
    const arrive: number[] = [];
    walkers.forEach((w, i) => {
      const track = tracks[i], at = trackEnd(track), leave = finale + i * spacing;
      const route: [number, number][] = [[0, LINE_Z - DOOR - 1.6], [spots[i] - OUT_X, LINE_Z - DOOR]];
      const wait = b('idle', Math.max(0.05, leave - at), { hidden: true, face: 0 });
      // Back where it came out, out of sight, before setting off again.
      const reset = walk(w.walk, [[OUT_X - BACK_X, 0.01]], 0);
      reset.hidden = true; reset.duration = 0.05;
      const out = walk(w.walk, route, 0);
      track.beats.push(reset, wait, out);
      arrive.push(leave + reset.duration + out.duration);
    });
    showEnd = Math.max(...arrive) + LINE_HOLD;
    walkers.forEach((w, i) => { const t = tracks[i]; t.beats.push(b(w.pose, Math.max(0.5, showEnd - trackEnd(t)), { face: 0 })); });
  } else {
    const t = tracks[0]; t.beats.push(b('idle', 0.6, { hidden: true }));
  }
  const total = Math.max(...tracks.map(trackEnd));
  for (const t of tracks) { const d = total - trackEnd(t); if (d > 0.01) t.beats.push(b(t.beats.at(-1)!.clip, d, { hidden: t.beats.at(-1)!.hidden })); }
  const shots = Array.from({ length: Math.ceil(total / 12) }, (_, k) => ({ id: beatId(), duration: Math.min(12, total - k * 12), shot: 'wide' as const, target: 'all' }));
  Object.assign(project, { title: '', caption: false, camera: 'locked', actors: tracks, shots });
  return project;
}
const trackEnd = (t: ActorTrack) => t.beats.reduce((s, x) => s + x.duration, 0);

export class RunwayStage {
  readonly scene: StudioScene;
  private built = new Map<string, Promise<StudioActor>>();
  private ready = loadMocap();
  constructor(canvas: HTMLCanvasElement, private lib: AssetLibrary, private engine: Engine) {
    this.scene = new StudioScene(canvas);
    this.scene.freezeCamera = true; this.scene.titleCard = false;
  }
  private key = (look: SavedLook) => `${look.id}:${look.at}`;
  /** Builds the looks' models (one at a time; the build worker is shared), reporting each as it starts. */
  async cast(looks: SavedLook[], progress?: (label: string) => void) {
    await this.ready;
    const out: StudioActor[] = [];
    for (const [i, look] of looks.entries()) {
      let actor = this.built.get(this.key(look));
      if (!actor) {
        progress?.(`Dressing ${look.name} · ${i + 1} of ${looks.length}`);
        actor = characterFor({ ...look.params, name: look.name }, this.engine, this.lib).then(async (ch) => {
          // A look saved with its chest mark off shows its top without the mark, as in the Lookbook.
          const a = new StudioActor(ch, look.mark === false ? await unmarkedTextures(this.lib, look.params) : (file) => this.lib.textureUrl(file));
          await a.ready();
          return a;
        });
        actor.catch(() => this.built.delete(this.key(look)));
        this.built.set(this.key(look), actor);
      }
      out.push(await actor);
    }
    const keep = new Set(looks.map(this.key));
    for (const [k, a] of this.built) if (!keep.has(k)) { this.built.delete(k); a.then((x) => x.dispose(), () => {}); }
    return out;
  }
  /** Puts the models on the stage for the show (one actor may walk as several models: each saved look once). */
  async stage(project: StudioProject, actors: StudioActor[]) {
    await this.scene.setActors(new Map(project.actors.map((t, i) => [t.id, actors[i]])), project, () => {});
    await this.scene.ready();
    // Studio stands a track where the middle of its whole route is; each model is moved so its route starts at the
    // doorway instead (a shift of the whole route, so it is measured once, at the start).
    this.scene.render(project, 0);
    for (const t of project.actors) {
      const at = this.scene.actors.get(t.id)?.group.position;
      if (at) { t.x += OUT_X - at.x; t.z += DOOR - at.z; }
    }
  }
  /**
   * The camera at the runway's end: a long lens, a little above eye height, looking back up the runway; in a tall
   * frame it stands further back so the line at the end still fits. Whoever stands at the runway's end is seen whole,
   * head to foot.
   */
  private aim() {
    const camera = this.scene.camera, tall = camera.aspect < 1;
    camera.fov = tall ? 36 : 24; camera.updateProjectionMatrix();
    camera.position.set(0, tall ? 1.5 : 1.42, tall ? 19.5 : 15.2);
    camera.lookAt(tall ? new THREE.Vector3(0, 1.75, 7) : new THREE.Vector3(0, 0.92, 4));
  }
  draw(project: StudioProject, time: number) {
    this.aim(); this.scene.render(project, time);
    this.sign(this.scene.output.getContext('2d')!, this.scene.output.width, this.scene.output.height);
  }
  private mark = Object.assign(new Image(), { src: `${import.meta.env.BASE_URL}logo.svg` });
  readonly marked = this.mark.decode().catch(() => {});
  /** The Ara mark and "Ara Style" in the bottom right corner, light on a soft shadow. */
  private sign(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const u = Math.min(w, h), size = u * 0.05, pad = u * 0.035, font = Math.round(u * 0.03);
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, .45)'; ctx.shadowBlur = u * 0.012;
    ctx.font = `700 ${font}px -apple-system, BlinkMacSystemFont, "Helvetica Neue", "Segoe UI", Roboto, Arial, sans-serif`;
    ctx.textBaseline = 'middle';
    const ara = 'Ara ', style = 'Style', wAra = ctx.measureText(ara).width, wStyle = ctx.measureText(style).width;
    const y = h - pad - size / 2, textX = w - pad - wAra - wStyle;
    if (this.mark.complete && this.mark.naturalWidth) ctx.drawImage(this.mark, textX - size - u * 0.012, y - size / 2, size, size);
    ctx.fillStyle = '#f4f4f5'; ctx.fillText(ara, textX, y);
    ctx.fillStyle = '#6d8dff'; ctx.fillText(style, textX + wAra, y);
    ctx.restore();
  }
  /** The show as an MP4 at `width` × `height`, 30 frames a second; the preview's size is put back after. */
  async film(project: StudioProject, width: number, height: number, signal: AbortSignal, progress: (done: number, total: number) => void, sound?: AudioBuffer): Promise<Blob> {
    const bitrate = Math.max(width, height) >= 1920 ? 8_000_000 : 4_500_000;
    if (!(await canEncodeVideo('avc', { width, height, bitrate }).catch(() => false))) throw new Error('This browser cannot make MP4 video at this size. Try a current Chrome, Edge or Safari.');
    await this.marked;
    const target = new BufferTarget(), output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
    const source = new CanvasSource(this.scene.output, { codec: 'avc', bitrate, keyFrameInterval: 2 });
    output.addVideoTrack(source, { frameRate: 30 });
    let audio: AudioBufferSource | undefined;
    if (sound) {
      let codec: 'aac' | 'opus' | undefined;
      for (const c of ['aac', 'opus'] as const) if (!codec && new Mp4OutputFormat().getSupportedAudioCodecs().includes(c) && await canEncodeAudio(c, { sampleRate: sound.sampleRate, numberOfChannels: sound.numberOfChannels, bitrate: 160_000 }).catch(() => false)) codec = c;
      if (!codec) throw new Error('This browser cannot put music in the video. Choose No music, or try a current Chrome, Edge or Safari.');
      audio = new AudioBufferSource({ codec, bitrate: 160_000 });
      output.addAudioTrack(audio);
    }
    const old = { w: this.scene.canvas.width, h: this.scene.canvas.height };
    const total = Math.round(durationOf(project) * 30);
    try {
      this.scene.resize(width, height);
      await output.start();
      if (audio && sound) { await audio.add(sound); audio.close(); }
      await this.scene.warmup(project);
      for (let f = 0; f < total; f++) {
        signal.throwIfAborted();
        this.draw(project, f / 30);
        await source.add(f / 30, 1 / 30);
        if (f % 3 === 0 || f === total - 1) { progress(f + 1, total); await new Promise<void>((r) => setTimeout(r, 0)); }
      }
      source.close(); await output.finalize();
    } catch (e) { await output.cancel().catch(() => {}); throw e; } finally { this.scene.resize(old.w, old.h); }
    if (!target.buffer) throw new Error('The video could not be made.');
    return new Blob([target.buffer], { type: 'video/mp4' });
  }
  dispose() { for (const a of this.built.values()) a.then((x) => x.dispose(), () => {}); this.built.clear(); this.scene.dispose(); }
}
