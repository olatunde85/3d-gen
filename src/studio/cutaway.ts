/**
 * Cutaways for the venue sets (the mansion, the bank): a wall, floor or roof that stands between the camera and the cast
 * is hidden, so a shot from outside sees into the room. Sections overhead don't shadow the cast (the key light stands a
 * few metres above it, which in a house is above the next floor).
 */
import * as THREE from 'three';

const ray = new THREE.Ray(), hit = new THREE.Vector3(), direction = new THREE.Vector3();

/** points: where the cast is (chest and head heights). */
export function applyCutaway(group: THREE.Group, camera: THREE.Vector3, points: THREE.Vector3[]) {
  const top = Math.max(-Infinity, ...points.map((p) => p.y));
  for (const section of group.children) {
    const kind = section.userData.section as string | undefined, box = section.userData.box as THREE.Box3 | undefined;
    if (!kind || kind === 'static' || !box) continue;
    let hide = false;
    if (!box.containsPoint(camera)) for (const p of points) {
      if (box.containsPoint(p)) continue;
      const length = direction.copy(p).sub(camera).length();ray.set(camera, direction.normalize());
      if (ray.intersectBox(box, hit) && hit.distanceTo(camera) < length) { hide = true;break; }
    }
    section.visible = !hide;
    // Overhead sections light the cast as if open to the sky.
    const overhead = points.length > 0 && box.min.y > top + .05, key = overhead ? 'overhead' : 'normal';
    if (section.userData.shadowMode !== key) {
      section.userData.shadowMode = key;
      section.traverse((o) => { const m = o as THREE.Mesh;if (!m.isMesh) return;m.userData.cast ??= m.castShadow;m.castShadow = overhead ? false : m.userData.cast; });
    }
  }
}
