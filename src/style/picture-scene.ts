/**
 * The picture mode's stage: Studio's scene drawing one to three saved looks on one of Ara Style's sets, held still at
 * one moment of their poses. Seated models sit on the set's own seats (the seating lifts each pose to its seat's
 * height); standing models stand where the arrangement puts them. The camera faces the furniture, turned, raised or
 * moved in by the view. Loaded the first time the picture mode opens.
 */
import * as THREE from 'three';
import { StudioScene } from '../studio/scene';
import { StudioActor } from '../studio/actor';
import { unmarkedTextures } from './mark';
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
import { STAGES } from './stages';

/** The moment of the poses the picture is taken at (seconds): past any settling, mid-breath. */
const MOMENT = 1.5;

export interface Model { look: SavedLook; pose: string }
export interface View { turn: number; height: number; zoom: number }

/**
 * The set's furniture for pictures. Seats at a desk or a table face it, so the table would stand between the camera
 * and the model, and seats close in front of a wall leave no room for the camera: those are left out (a low table, a
 * coffee table, is fine).
 */
function usablePieces(map: LocationMap, seats: readonly Seat[]) {
  const atTable = (seat: Seat) => !!spatialConflict(map, footprint({ x: seat.x, y: 0, z: seat.z, yaw: (seat.yaw * 180) / Math.PI }, [-0.2, 0.42, 0.2, 0.8]), 'pedestrian', 0.6, 1.2);
  // A row with another row of seats in front of it (an audience's back rows) is hidden behind that row.
  const rowAhead = (seat: Seat) => seats.some((o) => {
    if (o === seat) return false;
    const dx = o.x - seat.x, dz = o.z - seat.z, ahead = dx * Math.sin(seat.yaw) + dz * Math.cos(seat.yaw), across = dx * Math.cos(seat.yaw) - dz * Math.sin(seat.yaw);
    return ahead > 0.3 && ahead < 2.5 && Math.abs(across) < 0.9;
  });
  // A seat facing a wall close in front of it (a dressing table's chair) leaves no room for the camera: less than
  // 1.6 m to the set's edge, or anything table-high or taller in the way within it.
  const facesWall = (seat: Seat) => {
    const yaw = seat.yaw, ax = seat.x + Math.sin(yaw) * 1.6, az = seat.z + Math.cos(yaw) * 1.6;
    if (ax < map.bounds[0] || ax > map.bounds[2] || az < map.bounds[1] || az > map.bounds[3]) return true;
    return !!spatialConflict(map, footprint({ x: seat.x, y: 0, z: seat.z, yaw: (yaw * 180) / Math.PI }, [-0.25, 0.42, 0.25, 1.2]), 'pedestrian', 0.6, 1.9);
  };
  const [x0, z0, x1, z1] = map.bounds;
  return pieces(seats, (p) => !p.seats.some((seat) => atTable(seat) || rowAhead(seat) || facesWall(seat)), { x: (x0 + x1) / 2, z: (z0 + z1) / 2 });
}

/** Ara Style's own sets (see stages.ts) that have furniture to sit on for a picture, under Ara Style's names. */
export function pictureSets() {
  const sets = new Set<string>(BUILT_IN_SETS.map((s) => s.id));
  return STAGES.filter((stage) => {
    if (!sets.has(stage.id)) return false;
    const map = locationMap(stage.id as SetId);
    return usablePieces(map, map.seats.map((seat) => ({ ...seat, yaw: (seat.yaw * Math.PI) / 180 }))).length > 0;
  }).map((stage) => ({ id: stage.id as SetId, name: stage.name }));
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
  /** Each built set's own seats (by its seat list), before places between seats join it. */
  private ownSeats = new WeakMap<Seat[], Seat[]>();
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
    // Models no longer chosen are let go.
    const keep = new Set(looks.map(this.key));
    for (const [k, a] of this.built) if (!keep.has(k)) { this.built.delete(k); a.then((x) => x.dispose(), () => {}); }
    return out;
  }
  /** The ways `n` models can be placed in the set, piece by piece of furniture. */
  arrangements(set: SetId, n: number): Arrangement[] {
    const map = locationMap(set), project = newProject(set);
    const seats = this.scene.seatsFor(project);
    // The set's own seats, as built. Places between seats added for an earlier count give way, so they never count
    // as seats of the furniture (a sofa's seats a half seat apart would put two models on top of each other).
    let own = this.ownSeats.get(seats);
    if (!own) this.ownSeats.set(seats, (own = [...seats]));
    seats.length = own.length;
    const usable = usablePieces(map, own);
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
    this.aim = { yaw: arrangement.piece.yaw, view }; this.map = locationMap(set);
    return project;
  }
  /** Puts the models on the stage for the project (their tracks, in order). */
  async stage(project: StudioProject, actors: StudioActor[]) {
    await this.scene.setActors(new Map(project.actors.map((t, i) => [t.id, actors[i]])), project, () => {});
    await this.scene.ready();
  }
  /** The way the furniture faces and the view, for the camera. */
  private aim: { yaw: number; view: View } = { yaw: 0, view: { turn: 0, height: 4, zoom: 1 } };
  /** The set's map: its tall things, which the camera keeps from between it and the models. */
  private map: LocationMap = locationMap('portrait' as SetId);
  /**
   * Draws the picture: once to pose everyone, then again with the camera framing them all, whole, head to foot (the
   * bones' reach plus room for hair and shoes), from in front of the furniture. Where something tall in the set (a
   * lamp, a reflector, a pillar) would stand between the camera and a model, the camera turns to the nearest way
   * round it that sees everyone.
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
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), up = THREE.MathUtils.degToRad(view.height);
    /** Where the camera stands, turned `turn` (radians) round from straight in front of the furniture. */
    const place = (turn: number) => {
      const back = new THREE.Vector3(Math.sin(turn) * Math.cos(up), Math.sin(up), Math.cos(turn) * Math.cos(up));
      const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), back).normalize(), upward = new THREE.Vector3().crossVectors(back, right);
      // The distance at which every corner of the box is inside the frame, with a margin.
      let distance = 0;
      for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
        const d = new THREE.Vector3(x, y, z).sub(centre), towards = d.dot(back);
        distance = Math.max(distance, Math.abs(d.dot(right)) / (tan * camera.aspect * 0.9) + towards, Math.abs(d.dot(upward)) / (tan * 0.9) + towards);
      }
      const at = centre.clone().addScaledVector(back, distance * view.zoom);
      at.y = Math.max(0.15, at.y);
      return at;
    };
    const turn = yaw + THREE.MathUtils.degToRad(view.turn);
    const clear = [0, 12, -12, 24, -24, 36, -36].map((d) => place(turn + THREE.MathUtils.degToRad(d))).find((at) => this.sees(at));
    camera.position.copy(clear ?? place(turn));
    camera.lookAt(centre);
    scene.render(project, MOMENT);
    for (const canvas of [scene.output, scene.canvas]) this.sign(canvas.getContext('2d')!, canvas.width, canvas.height);
  }
  /** The Ara mark, drawn from the site's logo once it has loaded (the picture is drawn again then). */
  private mark = Object.assign(new Image(), { src: `${import.meta.env.BASE_URL}logo.svg` });
  readonly marked = this.mark.decode().catch(() => {});
  /**
   * The signature in the picture's bottom right corner: the Ara mark and "Ara Style", sized to the picture, light on a
   * soft shadow so it reads on any set.
   */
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
  /**
   * Whether the camera at `at` sees every model's head and hips past the set's tall things (taller than a table; the
   * models' own furniture doesn't count).
   */
  private sees(at: THREE.Vector3) {
    const points: THREE.Vector3[] = [], feet: { x: number; z: number }[] = [];
    for (const actor of this.scene.actors.values()) {
      feet.push({ x: actor.group.position.x, z: actor.group.position.z });
      for (const name of ['Head', 'Hips']) { const bone = actor.mesh.skeleton.bones.find((b) => b.name === name || b.name.endsWith(`:${name}`)); if (bone) points.push(new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld)); }
    }
    const own = (b: readonly number[]) => feet.some((f) => f.x > b[0] - 0.6 && f.x < b[2] + 0.6 && f.z > b[1] - 0.6 && f.z < b[3] + 0.6);
    const boxes = this.map.obstacles.filter((o) => o.top > 0.8 && !own(o.bounds)).map((o) => new THREE.Box3(new THREE.Vector3(o.bounds[0], o.bottom, o.bounds[1]), new THREE.Vector3(o.bounds[2], o.top, o.bounds[3])));
    const ray = new THREE.Ray(), hit = new THREE.Vector3();
    return points.every((p) => {
      ray.origin.copy(at); ray.direction.copy(p).sub(at).normalize();
      const far = at.distanceTo(p);
      return boxes.every((b) => !ray.intersectBox(b, hit) || at.distanceTo(hit) > far);
    });
  }
  /** The picture at full size, as a PNG; the preview's size is put back after. */
  async picture(project: StudioProject, width: number, height: number) {
    const w = this.scene.canvas.width, h = this.scene.canvas.height;
    await this.marked;
    this.scene.resize(width, height);
    try {
      this.draw(project);
      return await new Promise<Blob>((done, fail) => this.scene.output.toBlob((b) => (b ? done(b) : fail(new Error('The picture could not be made.'))), 'image/png'));
    } finally { this.scene.resize(w, h); this.draw(project); }
  }
}
