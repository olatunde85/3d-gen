import type * as THREE from 'three';

/**
 * Draws a double-sided material's back faces (the inside of sewn cloth, seen through a hem, a cuff or a hood) at
 * `shade` of their colour. Three.js already turns a back face's normal to face the camera, so the inside is lit as
 * the outside would be; this darkens it, as cloth's inside lies in its own shadow.
 */
export function shadeInside(material: THREE.MeshStandardMaterial, shade: number) {
  const k = Math.min(1, Math.max(0, shade)).toFixed(3);
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n  if (!gl_FrontFacing) diffuseColor.rgb *= ${k};`);
  };
  material.customProgramCacheKey = () => `inside:${k}`;
}
