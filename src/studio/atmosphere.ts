/**
 * A set's weather in Studio (a set file's `atmosphere`): rain falling round the camera, and a wet floor that mirrors
 * the lights above it, in streaks as wet asphalt does, brighter in puddles. Both follow the film's clock, so a
 * preview, a still and an export show the same drops. The glow round bright lights is StudioScene's (see glow.ts).
 */
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { Precipitation } from '../three/precipitation';
import { BAKED_LAYER, type SetManifest } from './set-files';

export type Atmosphere = NonNullable<SetManifest['atmosphere']>;

const WET_SHADER = {
  name: 'WetFloor',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, strength: { value: 0.6 } },
  vertexShader: /* glsl */`
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float strength;
    varying vec4 vUv;
    varying vec3 vWorld;
    #include <logdepthbuf_pars_fragment>
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
    }
    float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
    void main() {
      #include <logdepthbuf_fragment>
      // Puddles where the ground dips; elsewhere a damp sheen.
      float puddle = smoothstep(0.56, 0.6, fbm(vWorld.xz * 0.35));
      float wet = mix(0.35, 1.0, puddle);
      // Wet asphalt smears a light down the ground towards the camera; still water holds it sharp. The taps start at
      // a different point for each pixel, so the smear is grain rather than bands.
      float spread = mix(0.05, 0.008, puddle) * vUv.w, jitter = hash(gl_FragCoord.xy);
      vec3 c = vec3(0.0);
      for (int i = 0; i < 16; i++) {
        float t = (float(i) + jitter) / 16.0 - 0.35;
        c += texture2DProj(tDiffuse, vUv + vec4((hash(gl_FragCoord.yx + float(i)) - 0.5) * 0.004 * vUv.w, t * spread, 0.0, 0.0)).rgb;
      }
      gl_FragColor = vec4(c / 16.0 * wet * strength, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export class SetAtmosphere {
  private rain?: Precipitation;
  private floor?: Reflector;
  constructor(private scene: THREE.Scene) {}
  /** Puts a set's weather in the scene (or takes it away, for a set without any). */
  apply(atmosphere: Atmosphere | undefined, room: [number, number, number, number], camera: THREE.Camera) {
    this.dispose();
    if (!atmosphere) return;
    if (atmosphere.rain) { this.rain = new Precipitation('rain', 22, 2600);this.scene.add(this.rain.object); }
    if (atmosphere.wet) {
      const [x0, z0, x1, z1] = atmosphere.floor ?? room;
      const floor = new Reflector(new THREE.PlaneGeometry(x1 - x0, z1 - z0), { shader: WET_SHADER, textureWidth: 1024, textureHeight: 1024, clipBias: 0.003, multisample: 0 });
      (floor.material as THREE.ShaderMaterial).uniforms.strength.value = atmosphere.wet;
      Object.assign(floor.material, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      floor.rotation.x = -Math.PI / 2;floor.position.set((x0 + x1) / 2, 0.004, (z0 + z1) / 2);floor.renderOrder = 1;
      // The mirror sees the set and the cast alike.
      floor.getReflectionCamera(camera).layers.enable(BAKED_LAYER);
      this.floor = floor;this.scene.add(floor);
    }
  }
  /** Moves the drops to where they are at `time`, round the camera. */
  update(time: number, camera: THREE.Camera) { this.rain?.update(time, camera.position); }
  dispose() {
    this.rain?.dispose();this.rain = undefined;
    if (this.floor) { this.floor.removeFromParent();this.floor.dispose();this.floor.geometry.dispose();this.floor = undefined; }
  }
}
