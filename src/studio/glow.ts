/**
 * A glow round bright lights (neon, lamps, lit windows), for sets that ask for one (a set file's `atmosphere.glow`).
 * The scene is drawn into a high-range picture, the parts brighter than white spread a soft halo, and the result is
 * tone-mapped to the screen as the plain path would be.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Pass } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/** Draws the scene the way StudioScene does (its baked set in two passes) into the composer's picture. */
class DrawPass extends Pass {
  constructor(private draw: () => void) { super();this.needsSwap = false; }
  render(renderer: THREE.WebGLRenderer, _write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    renderer.setRenderTarget(this.renderToScreen ? null : read);
    this.draw();
  }
}

export class Glow {
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  constructor(renderer: THREE.WebGLRenderer, draw: () => void, width: number, height: number) {
    const target = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, target);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.5, 0.55, 1.6);
    this.composer.addPass(new DrawPass(draw));
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }
  set strength(value: number) { this.bloom.strength = value; }
  setSize(width: number, height: number) { this.composer.setSize(width, height); }
  render() { this.composer.render(); }
  dispose() { this.composer.dispose();this.bloom.dispose(); }
}
