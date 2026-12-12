/**
 * The venue builder: the mansion and the bank are built with it, once for Studio and once for Ara Play.
 *
 * It makes the art (meshes with surfaces that keep their scale in metres, so a marble floor's tiles are the same size
 * in every room), the solids Ara Play walks against (boxes, some raised: an upper floor is a slab with a baseY), seats,
 * water and named spots. Art is grouped in sections: a wall, a ceiling or a roof can be cut away (Studio hides it when
 * it stands between the camera and the cast; Play fades it when it hides the player).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { surfaceMaps, TILE, type Surface } from './textures';

export interface VenueSolid { id: string; x: number; z: number; w: number; d: number; h: number; baseY?: number; kind: 'wall' | 'crate' | 'building' | 'container' }
export interface VenueSeat { x: number; y: number; z: number; yaw: number }
export interface Rect { minX: number; maxX: number; minZ: number; maxZ: number }
/** What a section is: cutaway sections hide (Studio) or fade (Play) when they stand between the camera and the cast. */
export type SectionKind = 'static' | 'wall' | 'ceiling' | 'roof' | 'upper';

export interface Look {
  surface?: Surface; color?: string; rough?: number; metal?: number; emissive?: string; glow?: number; opacity?: number;
  /** Glass and water: see-through, reflective. */
  clear?: boolean; side?: 'double'; flat?: boolean; normal?: number; env?: number;
  /** A window lit from inside after dark: it glows this colour when Studio shows the set at night, and stays unlit otherwise. */
  lit?: string;
}

const key = (l: Look) => JSON.stringify(l);

export class VenueBuilder {
  readonly group = new THREE.Group();
  readonly solids: VenueSolid[] = [];
  readonly seats: VenueSeat[] = [];
  readonly water: Rect[] = [];
  readonly regions: { id: string; kind: 'walkway' | 'road' | 'dock' | 'court' | 'stage'; bounds: [number, number, number, number]; y: number }[] = [];
  /** Named places (doors, terminals, landmarks): staging and the docs use them. */
  readonly spots: Record<string, { x: number; z: number; y?: number; yaw?: number }> = {};
  private materials = new Map<string, THREE.MeshStandardMaterial>();
  private current: THREE.Group;
  private frames: THREE.Matrix4[] = [new THREE.Matrix4()];
  private solidCount = 0;
  private pieces = 0;
  /** paint: false builds the shapes and solids without painting surface textures (measuring a venue for Play's collision). */
  constructor(readonly name: string, readonly paint = true) { this.current = this.section('base', 'static'); }

  /** A new section of art; pieces go into it until the next. */
  section(name: string, kind: SectionKind, run?: () => void): THREE.Group {
    const g = new THREE.Group();g.name = name;g.userData.section = kind;this.group.add(g);
    if (!run) { this.current = g;return g; }
    const before = this.current;this.current = g;try { run(); } finally { this.current = before; }
    return g;
  }
  /** A tall piece (a bookcase, a wardrobe) in a section of its own, so it alone is cut away or fades when it hides the cast. */
  piece(run: () => void) { return this.section(`piece-${++this.pieces}`, 'wall', run); }
  /** Places what `run` builds at (x, y, z), turned by yaw (radians; 0 faces +Z). Solids and seats follow. */
  at(x: number, y: number, z: number, yaw: number, run: () => void) {
    const m = this.frame.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1)));
    this.frames.push(m);try { run(); } finally { this.frames.pop(); }
  }
  private get frame() { return this.frames[this.frames.length - 1]; }
  /** A point in the current frame, in world space. */
  world(x: number, y: number, z: number) { return new THREE.Vector3(x, y, z).applyMatrix4(this.frame); }
  private get yaw() { const e = new THREE.Euler().setFromRotationMatrix(this.frame, 'YXZ');return e.y; }

  material(look: Look): THREE.MeshStandardMaterial {
    const k = key(look);let m = this.materials.get(k);if (m) return m;
    const maps = look.surface && this.paint ? surfaceMaps(look.surface) : {};
    const params: THREE.MeshPhysicalMaterialParameters = {
      color: look.color ?? (look.surface && maps.map ? '#ffffff' : look.color ?? '#cccccc'), roughness: look.rough ?? .7, metalness: look.metal ?? 0,
      ...(maps.map && look.surface !== 'water' ? { map: maps.map } : {}), ...(maps.normal ? { normalMap: maps.normal, normalScale: new THREE.Vector2(look.normal ?? 1, look.normal ?? 1) } : {}),
      ...(look.emissive ? { emissive: new THREE.Color(look.emissive), emissiveIntensity: look.glow ?? 1 } : look.lit ? { emissive: new THREE.Color(look.lit), emissiveIntensity: 0 } : {}),
      ...(look.opacity !== undefined ? { transparent: true, opacity: look.opacity, depthWrite: look.opacity > .9 } : {}),
      ...(look.side ? { side: THREE.DoubleSide } : {}), ...(look.flat ? { flatShading: true } : {}),
    };
    m = look.clear ? new THREE.MeshPhysicalMaterial({ ...params, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: look.env ?? 1.6 }) : new THREE.MeshStandardMaterial(params);
    if (look.env !== undefined && !look.clear) m.envMapIntensity = look.env;
    if (look.lit && !look.emissive) m.userData.lit = true;
    this.materials.set(k, m);return m;
  }

  /** Adds a mesh in the current frame and section. */
  mesh(geometry: THREE.BufferGeometry, look: Look | THREE.Material, opts: { cast?: boolean; receive?: boolean } = {}): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, look instanceof THREE.Material ? look : this.material(look));
    mesh.applyMatrix4(this.frame);mesh.castShadow = opts.cast ?? true;mesh.receiveShadow = opts.receive ?? true;
    this.current.add(mesh);return mesh;
  }
  /**
   * A box of size [w, h, d] centred at [x, y, z]. Its surface keeps its size in metres: texture coordinates come from
   * where each face is, so neighbouring boxes line up.
   */
  box(size: number[], pos: number[], look: Look, opts: { rx?: number; ry?: number; rz?: number; round?: number; cast?: boolean; receive?: boolean } = {}) {
    const [w, h, d] = size, g = opts.round ? new RoundedBoxGeometry(w, h, d, 2, Math.min(opts.round, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d);
    if (opts.rx || opts.ry || opts.rz) g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0)));
    g.translate(pos[0], pos[1], pos[2]);worldUV(g, look.surface ? TILE[look.surface] : 1);
    return this.mesh(g, look, opts);
  }
  cylinder(rTop: number, rBottom: number, h: number, pos: number[], look: Look, opts: { seg?: number; rx?: number; rz?: number; cast?: boolean; open?: boolean } = {}) {
    const g = new THREE.CylinderGeometry(rTop, rBottom, h, opts.seg ?? 20, 1, !!opts.open);
    if (opts.rx || opts.rz) g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(opts.rx ?? 0, 0, opts.rz ?? 0)));
    g.translate(pos[0], pos[1], pos[2]);if (look.surface) scaleUV(g, h / TILE[look.surface], 2 * Math.PI * rBottom / TILE[look.surface]);
    return this.mesh(g, look, opts);
  }
  sphere(r: number, pos: number[], look: Look, opts: { scale?: number[]; seg?: number; cast?: boolean } = {}) {
    const g = new THREE.SphereGeometry(r, opts.seg ?? 16, Math.max(6, Math.round((opts.seg ?? 16) * .6)));
    if (opts.scale) g.scale(opts.scale[0], opts.scale[1], opts.scale[2]);g.translate(pos[0], pos[1], pos[2]);
    return this.mesh(g, look, opts);
  }
  /** A turned profile ([radius, height] pairs) around the vertical axis, standing at pos. */
  lathe(profile: number[][], pos: number[], look: Look, seg = 16, opts: { cast?: boolean } = {}) {
    const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);g.translate(pos[0], pos[1], pos[2]);
    return this.mesh(g, look, opts);
  }
  /** A flat shape (outline points [x, z]) as a slab from y to y + h. */
  slab(outline: number[][], y: number, h: number, look: Look, holes: number[][][] = []) {
    const s = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));for (const hole of holes) s.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z))));
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });g.rotateX(-Math.PI / 2);g.translate(0, y, 0);worldUV(g, look.surface ? TILE[look.surface] : 1);
    return this.mesh(g, look);
  }
  /** A thin quad facing +Z (or rotated by yaw), for pictures, signs and screens. */
  panel(w: number, h: number, pos: number[], material: THREE.Material, yaw = 0) {
    const g = new THREE.PlaneGeometry(w, h);g.rotateY(yaw);g.translate(pos[0], pos[1], pos[2]);return this.mesh(g, material, { cast: false });
  }

  /** A solid for Ara Play, given in the current frame (turns of 90° keep it exact; h is measured from the frame's floor). */
  solid(x: number, z: number, w: number, d: number, h: number, opts: { baseY?: number; kind?: VenueSolid['kind']; id?: string } = {}) {
    // A frame raised to an upper floor raises the solid with it.
    const c = this.world(x, 0, z), turned = Math.abs(Math.sin(this.yaw)) > .7, lift = Math.abs(c.y) > 1e-6 ? c.y : 0, base = (opts.baseY ?? 0) + lift;
    const s: VenueSolid = { id: `${this.name}-${opts.id ?? 'solid'}-${++this.solidCount}`, x: +c.x.toFixed(3), z: +c.z.toFixed(3), w: +(turned ? d : w).toFixed(3), d: +(turned ? w : d).toFixed(3), h: +(h + lift).toFixed(3), kind: opts.kind ?? 'crate', ...(base ? { baseY: +base.toFixed(3) } : {}) };
    this.solids.push(s);return s;
  }
  seat(x: number, y: number, z: number, yaw = 0) { const c = this.world(x, y, z);this.seats.push({ x: +c.x.toFixed(3), y: +c.y.toFixed(3), z: +c.z.toFixed(3), yaw: +(yaw + this.yaw).toFixed(4) }); }
  spot(name: string, x: number, z: number, extra: { y?: number; yaw?: number } = {}) { const c = this.world(x, 0, z);this.spots[name] = { x: +c.x.toFixed(3), z: +c.z.toFixed(3), ...extra }; }

  /** Finishes the art: each section's pieces that share a material become one mesh, and the sections know their extent. */
  finish(compact = true) {
    for (const g of this.group.children as THREE.Group[]) {
      if (compact) compactGroup(g);
      const box = new THREE.Box3().setFromObject(g);g.userData.box = box.isEmpty() ? undefined : box;
    }
    this.group.name = this.name;
    return this;
  }
}

/** Texture coordinates in metres over `tile`: each face takes the two world axes it spans. */
export function worldUV(g: THREE.BufferGeometry, tile: number) {
  const p = g.attributes.position, n = g.attributes.normal ?? (g.computeVertexNormals(), g.attributes.normal), uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = ay >= ax && ay >= az ? [p.getX(i), p.getZ(i)] : ax >= az ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
    uv[i * 2] = u / tile;uv[i * 2 + 1] = v / tile;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
function scaleUV(g: THREE.BufferGeometry, su: number, sv: number) { const uv = g.attributes.uv;for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sv, uv.getY(i) * su); }

/** Merges a group's plain meshes that share a material (and shadow flags) into one mesh each. */
export function compactGroup(group: THREE.Group) {
  const buckets = new Map<string, THREE.Mesh[]>();
  for (const child of [...group.children]) {
    const m = child as THREE.Mesh;if (!m.isMesh || m.children.length || Array.isArray(m.material) || (m as THREE.InstancedMesh).isInstancedMesh || m.userData.keep) continue;
    const k = `${(m.material as THREE.Material).uuid}:${m.castShadow}:${m.receiveShadow}`;const list = buckets.get(k);if (list) list.push(m);else buckets.set(k, [m]);
  }
  for (const meshes of buckets.values()) {
    if (meshes.length < 2) continue;
    const parts = meshes.map((m) => { m.updateMatrix();let g = m.geometry.clone().applyMatrix4(m.matrix);if (g.index) g = g.toNonIndexed();for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));return g; });
    const merged = mergeGeometries(parts, false);if (!merged) continue;
    const mesh = new THREE.Mesh(merged, meshes[0].material);mesh.castShadow = meshes[0].castShadow;mesh.receiveShadow = meshes[0].receiveShadow;
    for (const m of meshes) { m.geometry.dispose();m.removeFromParent(); }
    for (const p of parts) p.dispose();
    group.add(mesh);
  }
}
