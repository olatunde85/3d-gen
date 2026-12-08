/** Two small, self-contained sets. All geometry and textures are original and deterministic. */
import * as THREE from 'three';


export interface StudioSet { group: THREE.Group; background: string; floor: string; key: string; fill: string; exposure: number; seats: { x: number; y: number; z: number; yaw: number }[] }
export function createOriginalSet(id: 'portrait' | 'runway'): StudioSet {
  const group = new THREE.Group(), seats: StudioSet['seats'] = [];
  const palette = {
    portrait: { background: '#b8b3aa', floor: '#b8b3aa', key: '#fff5e8', fill: '#e4ebff', exposure: 1.05 },
    runway: { background: '#14171c', floor: '#202329', key: '#fff0d8', fill: '#c4d7ff', exposure: 1.12 },
  }[id];
  const material = (color: string, roughness = 0.85, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const box = (size: [number, number, number], pos: [number, number, number], mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat); m.position.set(...pos); m.castShadow = true; m.receiveShadow = true; group.add(m); return m;
  };
  const floorMat = material(palette.floor, id === 'runway' ? 0.3 : 0.9);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000).rotateX(-Math.PI / 2), floorMat); floor.receiveShadow = true; floor.position.y = -0.008; group.add(floor);
  if(id==='runway')group.userData.spatialRegions=[{id:'runway',kind:'walkway',bounds:[-.825,-35,.825,35],y:0}];
  if (id === 'portrait') {
    // Quiet architectural framing, outside the character's walking corridor.
    const plaster = material('#c6c0b4'), dark = material('#97958b');
    box([0.75, 3.8, 0.75], [-3.2, 1.9, -3.5], plaster);
    box([0.75, 3.8, 0.75], [3.2, 1.9, -3.5], plaster);
    box([7.2, 0.6, 0.75], [0, 4, -3.5], plaster);
    box([1, 0.8, 1], [-2.6, 0.4, 0.5], plaster);
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.32, 48, 32), material('#817366', 0.35, 0.2)); sphere.position.set(-2.6, 1.12, 0.5); sphere.castShadow = true; group.add(sphere);
    box([0.04, 3.1, 0.05], [3.64, 1.55, -3], dark);
  } else if (id === 'runway') {
    const dark = material('#181b21', 0.3), bronze = material('#9c8050', 0.35, 0.65);
    box([1.65, 0.008, 70], [0, 0.001, 0], material('#2d3035', 0.36));
    for (const x of [-0.86, 0.86]) box([0.012, 0.012, 70], [x, 0.008, 0], bronze);
    for (let z = -20; z <= 20; z += 5) {
      for (const x of [-3.1, 3.1]) {
        box([0.55, 4.5, 0.8], [x, 2.25, z], dark);
        box([0.035, 3.5, 0.04], [x + (x < 0 ? 0.29 : -0.29), 2, z + 0.42], new THREE.MeshStandardMaterial({ color: '#cbb28b', emissive: '#d4a968', emissiveIntensity: 1.4 }));
      }
      box([6.8, 0.45, 0.8], [0, 4.45, z], dark);
    }
  }
  return { group, seats, ...palette };
}
