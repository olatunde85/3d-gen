import type * as THREE from 'three';

/**
 * Draws a double-sided material's back faces (the inside of sewn cloth, seen through a hem, a cuff, a hood or a slit)
 * at `shade` of their light. Three.js already turns a back face's normal to face the camera, so the inside is lit as
 * the outside would be; this darkens all of it, the sheen and reflections as well as the colour, as cloth's inside
 * lies in its own shadow (with the colour alone darkened, a dark cloth's inside keeps a pale, grey sheen).
 */
export function shadeInside(material: THREE.MeshStandardMaterial, shade: number) {
  const k = Math.min(1, Math.max(0, shade)).toFixed(3);
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `if (!gl_FrontFacing) outgoingLight *= ${k};\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `inside:${k}`;
}
