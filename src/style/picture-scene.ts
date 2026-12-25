/**
 * The picture mode's stage: Studio's scene drawing one to three saved looks on one of Studio's sets, held still at
 * one moment of their poses. Seated models sit on the set's own seats (the seating lifts each pose to its seat's
 * height); standing models stand where the arrangement puts them. The camera faces the furniture, turned, raised or
 * moved in by the view. Loaded the first time the picture mode opens.
 */
import * as THREE from 'three';
import { StudioScene } from '../studio/scene';
import { StudioActor } from '../studio/actor';
import { BUILT_IN_SETS } from '../studio/catalog';
import { beat, beatId, newProject, type ActorTrack, type StudioProject } from '../studio/project';
import { hipsAt } from '../studio/seating';
import { locationMap } from '../studio/spatial-maps';
import { standingRoom } from '../studio/cast-placement';
import { footprint, spatialConflict } from '../studio/spatial-geometry';
import type { Seat } from '../studio/sets/builder';
import type { LocationMap } from '../studio/spatial-types';
import { characterFor } from '../app/characters/build';
import { encodeCharacter } from '../app/share';
import { loadMocap } from '../core/anim/clips/mocap-store';
import type { Engine } from '../app/engine';
import type { AssetLibrary } from '../core/assets';
import type { SetId } from '../studio/catalog';
import type { SavedLook } from './saved';
import { arrangements, pieces, type Arrangement } from './group';

/** The moment of the poses the picture is taken at (seconds): past any settling, mid-breath. */
const MOMENT = 1.5;

export interface Model { look: SavedLook; pose: string }
export interface View { turn: number; height: number; zoom: number }

/**
 * The set's furniture for pictures. Seats at a desk or a table face it, so the table would stand between the camera
 * and the model: those are left out (a low table, a coffee table, is fine).
 */
function usablePieces(map: LocationMap, seats: readonly Seat[]) {
  const atTable = (seat: Seat) => !!spatialConflict(map, footprint({ x: seat.x, y: 0, z: seat.z, yaw: (seat.yaw * 180) / Math.PI }, [-0.2, 0.42, 0.2, 0.8]), 'pedestrian', 0.6, 1.2);
  const [x0, z0, x1, z1] = map.bounds;
  return pieces(seats, (p) => !p.seats.some(atTable), { x: (x0 + x1) / 2, z: (z0 + z1) / 2 });
}
/** Sets whose seats aren't for pictures (the bathroom's is a toilet). */
const NOT_FOR_PICTURES = new Set<string>(['private-bathroom']);

/** The sets with furniture to sit on for a picture (their maps' seats face in degrees). */
export function pictureSets() {
  return BUILT_IN_SETS.filter((s) => { if (NOT_FOR_PICTURES.has(s.id)) return false; const map = locationMap(s.id); return usablePieces(map, map.seats.map((seat) => ({ ...seat, yaw: (seat.yaw * Math.PI) / 180 }))).length > 0; })
    .map((s) => ({ id: s.id, name: s.name, category: s.category }));
}

export class PictureStage {
  readonly scene: StudioScene;
  /** Built models by saved look (and when it was saved), kept while the mode is open so changing the set doesn't rebuild them. */
  private built = new Map<string, Promise<StudioActor>>();
  private ready = loadMocap();
  constructor(canvas: HTMLCanvasElement, private lib: AssetLibrary, private engine: Engine) {
    this.scene = new StudioScene(canvas);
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
          const a = new StudioActor(ch, (file) => this.lib.textureUrl(file));
          await a.ready();
          return a;
        });
        actor.catch(() => this.built.delete(this.key(look)));
        this.built.set(this.key(look), actor);
      }
      out.push(await actor);
    }
    // Models no longer chosen are let go.
    const keep = new Set(looks.map(this.key));
    for (const [k, a] of this.built) if (!keep.has(k)) { this.built.delete(k); a.then((x) => x.dispose(), () => {}); }
    return out;
  }
  /** The ways `n` models can be placed in the set, piece by piece of furniture. */
  arrangements(set: SetId, n: number): Arrangement[] {
    const map = locationMap(set), project = newProject(set);
    const seats = this.scene.seatsFor(project);
    const usable = usablePieces(map, seats);
    const out = usable.flatMap((p) => arrangements(p, n, (x, z) => standingRoom(map, x, z)));
    // A place between two seats joins the set's seats, so the seating finds it and lifts the pose onto it.
    for (const a of out) for (const place of a.places) if (place.kind === 'seat' && !seats.includes(place.seat)) {
      const same = seats.find((s) => Math.hypot(s.x - place.seat.x, s.z - place.seat.z) < 0.01);
      if (same) place.seat = same; else seats.push(place.seat);
    }
    return out;
  }
  /** The picture as a Studio scene: one still shot of everyone, the camera facing the arrangement's furniture. */
  project(set: SetId, arrangement: Arrangement, models: Model[], actors: StudioActor[], view: View): StudioProject {
    const project = newProject(set);
    const tracks: ActorTrack[] = models.map((m, i) => {
      const place = arrangement.places[i], actor = actors[i], id = `model-${i}`;
      const track: ActorTrack = { id, character: encodeCharacter({ ...m.look.params, name: m.look.name }), detail: m.look.params.detail, x: 0, y: 0, z: 0, yaw: 0, beats: [beat(m.pose as never, 6)] };
      if (place.kind === 'seat') {
        track.yaw = Math.round((place.seat.yaw * 180) / Math.PI);
        // Solve the placement that puts the sitting hips on the seat's centre.
        const offset = hipsAt({ x: 0, z: 0, yaw: track.yaw }, { x: 0, z: 0 }, actor.sitterFor(m.pose));
        track.x = place.seat.x - offset.x; track.z = place.seat.z - offset.z;
      } else { track.x = place.x; track.z = place.z; track.yaw = (place.yaw * 180) / Math.PI; }
      return track;
    });
    Object.assign(project, { title: '', caption: false, camera: 'locked', actors: tracks, shots: [{ id: beatId(), duration: 6, shot: 'wide', target: 'all' }] });
    this.aim = { yaw: arrangement.piece.yaw, view };
    return project;
  }
  /** Puts the models on the stage for the project (their tracks, in order). */
  async stage(project: StudioProject, actors: StudioActor[]) {
    await this.scene.setActors(new Map(project.actors.map((t, i) => [t.id, actors[i]])), project, () => {});
    await this.scene.ready();
  }
  /** The way the furniture faces and the view, for the camera. */
  private aim: { yaw: number; view: View } = { yaw: 0, view: { turn: 0, height: 4, zoom: 1 } };
  /**
   * Draws the picture: once to pose everyone, then again with the camera framing them all, whole, head to foot (the
   * bones' reach plus room for hair and shoes), from in front of the furniture.
   */
  draw(project: StudioProject) {
    const { scene } = this;
    scene.freezeCamera = true;
    scene.render(project, MOMENT);
    const box = new THREE.Box3(), p = new THREE.Vector3();
    for (const actor of scene.actors.values()) {
      actor.group.updateMatrixWorld(true);
      for (const bone of actor.mesh.skeleton.bones) box.expandByPoint(p.setFromMatrixPosition(bone.matrixWorld));
    }
    if (box.isEmpty()) { scene.render(project, MOMENT); return; }
    box.min.y = Math.max(0, box.min.y - 0.06); box.max.y += 0.16; box.min.x -= 0.14; box.max.x += 0.14; box.min.z -= 0.14; box.max.z += 0.14;
    const { yaw, view } = this.aim, camera = scene.camera, centre = box.getCenter(new THREE.Vector3());
    const turn = yaw + THREE.MathUtils.degToRad(view.turn), up = THREE.MathUtils.degToRad(view.height);
    const back = new THREE.Vector3(Math.sin(turn) * Math.cos(up), Math.sin(up), Math.cos(turn) * Math.cos(up));
    // The distance at which every corner of the box is inside the frame, with a margin.
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), back).normalize(), upward = new THREE.Vector3().crossVectors(back, right);
    let distance = 0;
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
      const d = new THREE.Vector3(x, y, z).sub(centre), towards = d.dot(back);
      distance = Math.max(distance, Math.abs(d.dot(right)) / (tan * camera.aspect * 0.9) + towards, Math.abs(d.dot(upward)) / (tan * 0.9) + towards);
    }
    camera.position.copy(centre).addScaledVector(back, distance * view.zoom);
    camera.position.y = Math.max(0.15, camera.position.y);
    camera.lookAt(centre);
    scene.render(project, MOMENT);
  }
  /** The picture at full size, as a PNG; the preview's size is put back after. */
  async picture(project: StudioProject, width: number, height: number) {
    const w = this.scene.canvas.width, h = this.scene.canvas.height;
    this.scene.resize(width, height);
    try {
      this.draw(project);
      return await new Promise<Blob>((done, fail) => this.scene.output.toBlob((b) => (b ? done(b) : fail(new Error('The picture could not be made.'))), 'image/png'));
    } finally { this.scene.resize(w, h); this.draw(project); }
  }
}
