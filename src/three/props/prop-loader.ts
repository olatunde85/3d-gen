/**
 * Loading a prop file into a 3D model (see core/props/prop-models.ts for the file's details and the list of loaded
 * props). The model is registered with its details, so the vehicle builders find it by the prop's ID.
 */
import * as T from 'three';
import { withoutImages } from '../../core/glb';
import { fail, readPropFile, type PropInfo } from '../../core/props/prop-models';

/** A prop ready to place: its details, and a model to copy for each use. */
export interface PropModel extends PropInfo {
  /** The model as loaded, in metres, facing +Z; each use takes a copy. */
  template: T.Object3D;
  seats: { driver: T.Vector3; passenger?: T.Vector3 };
}

/** A registered prop whose 3D model was loaded here. */
export const isPropModel = (prop: PropInfo | undefined): prop is PropModel => !!prop && 'template' in prop;

/** Builds a prop from its file. `textures: false` reads its geometry alone (outside a browser). */
export async function loadPropModel(bytes: ArrayBuffer, options: { textures?: boolean } = {}): Promise<PropModel> {
  const { manifest, cost } = readPropFile(bytes);
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const gltf = await new GLTFLoader().parseAsync(options.textures === false ? withoutImages(bytes) : bytes, '');
  const template = gltf.scene;
  template.updateMatrixWorld(true);
  // Vehicles batch their static parts by material: every mesh keeps the same data (position, normal, uv).
  template.traverse((o) => {
    const g = (o as T.Mesh).geometry;
    if (!g) return;
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    g.morphAttributes = {};
  });
  const role = (name: string) => { let found: T.Object3D | undefined;template.traverse((o) => { if (!found && o.userData.ara_role === name) found = o; });return found; };
  const at = (o?: T.Object3D) => o && o.getWorldPosition(new T.Vector3());
  const driver = at(role('seat_driver'));
  if (!driver) fail('it has no driver\'s seat (an empty with ara_role "seat_driver")');
  let wheels = 0;
  template.traverse((o) => { if (o.userData.ara_role === 'wheel') wheels++; });
  if (wheels < 3) fail('its wheels aren\'t tagged (objects with ara_role "wheel")');
  const passenger = at(role('seat_passenger'));
  const paint = paintOf(template);
  return { manifest, cost, template, seats: { driver: driver!, ...(passenger ? { passenger } : {}) }, ...(paint ? { paint } : {}) };
}

/** The paint colour a model is designed in, as #rrggbb (its material tagged paint), if it has one. */
function paintOf(model: T.Object3D): string | undefined {
  let colour: string | undefined;
  model.traverse((o) => {
    const mats = (o as T.Mesh).material;
    for (const m of (Array.isArray(mats) ? mats : mats ? [mats] : []) as T.MeshStandardMaterial[]) if (!colour && m.userData.ara_role === 'paint' && m.color) colour = `#${m.color.getHexString(T.SRGBColorSpace)}`;
  });
  return colour;
}
