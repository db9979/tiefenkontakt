import * as THREE from 'three';

/**
 * What ships mirror and shade. The sky the sea reflects is also baked into a small light probe, so
 * glass shows the horizon and wet steel shines; it is made anew only when the light has changed.
 * The sun (or a bright moon) throws the superstructure's shadow on deck and side: one shadow map,
 * laid tightly round the ship that fills most of the picture. Neither at low graphics.
 */

/** How wet steel and paint are (rain), 0–1; shared by all ship materials. */
export const uWet = { value: 0 };

/** Shader part after three's roughness step: rain makes paint dark and glossy. */
export const WET_ROUGH = '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, min(roughnessFactor, 0.24), uWet * 0.85);';

/** A standard material that turns glossy in the rain; `glass`: vertex colour of window panes baked into it. */
export function wettable(m: THREE.MeshStandardMaterial, glass?: number): THREE.MeshStandardMaterial {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWet = uWet;
    let rough = WET_ROUGH;
    if (glass !== undefined) {
      sh.uniforms.uGlass = { value: new THREE.Color(glass) };
      rough += '\nfloat pane = 1.0 - step(0.0015, distance(vColor.rgb, uGlass));\nroughnessFactor = mix(roughnessFactor, 0.1, pane);';
    }
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uWet;${glass !== undefined ? ' uniform vec3 uGlass;' : ''}`)
      .replace('#include <roughnessmap_fragment>', rough)
      // Panes mirror far more than paint: as dark metal, about 14 % head on
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>${glass !== undefined ? '\nmetalnessFactor = mix(metalnessFactor, 0.9, pane); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.15, 0.17), pane);' : ''}`);
  };
  m.customProgramCacheKey = () => (glass === undefined ? 'tk-wet' : 'tk-wet-glass');
  return m;
}

export interface ProbeSky { horizon: THREE.Color; top: THREE.Color; sea: THREE.Color; light: number }

/** Colour distance that makes a new probe worth its few milliseconds. */
const STEP = 0.02;

export class SkyProbe {
  private gen: THREE.PMREMGenerator;
  private scene = new THREE.Scene();
  private mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uH: { value: new THREE.Color() }, uT: { value: new THREE.Color() }, uS: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uH, uT, uS; varying vec3 vD;
void main() {
  float y = normalize(vD).y;
  vec3 sky = mix(uH, uT, smoothstep(0.0, 0.7, y));
  gl_FragColor = vec4(mix(mix(uS, uH, 0.35 * exp(y * 6.0)), sky, smoothstep(-0.01, 0.01, y)), 1.0);
}`,
  });
  private rt?: THREE.WebGLRenderTarget;
  private at = -Infinity;

  constructor(renderer: THREE.WebGLRenderer) {
    this.gen = new THREE.PMREMGenerator(renderer);
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), this.mat));
  }

  /** The probe for this sky; `t` in seconds. */
  texture(s: ProbeSky, t: number): THREE.Texture {
    const u = this.mat.uniforms;
    const k = 0.12 + 0.88 * s.light * s.light;
    const want = [s.horizon.clone().multiplyScalar(k), s.top.clone().multiplyScalar(k), s.sea.clone().multiplyScalar(k)];
    const old = [u.uH!.value, u.uT!.value, u.uS!.value] as THREE.Color[];
    const far = Math.max(...want.map((c, i) => Math.abs(c.r - old[i]!.r) + Math.abs(c.g - old[i]!.g) + Math.abs(c.b - old[i]!.b)));
    // Lightning and passing clouds: not more than one a second
    if (!this.rt || (far > STEP && Math.abs(t - this.at) > 1)) {
      this.at = t;
      want.forEach((c, i) => old[i]!.copy(c));
      const next = this.gen.fromScene(this.scene, 0, 0.1, 20);
      this.rt?.dispose();
      this.rt = next;
    }
    return this.rt.texture;
  }

  dispose(): void {
    this.rt?.dispose();
    this.gen.dispose();
  }
}

/** Solid painted parts of a model cast and take shadows; wakes, smoke, lamps, decals do not. */
export function shadeModel(g: THREE.Object3D): void {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const mat = m.material as THREE.Material & { isMeshStandardMaterial?: boolean; isMeshLambertMaterial?: boolean };
    if (!mat.isMeshStandardMaterial && !mat.isMeshLambertMaterial) return;
    m.receiveShadow = true;
    m.castShadow = !mat.transparent;
  });
}

export interface ShadowTarget { pos: THREE.Vector3; len: number }

/** The ship worth the shadow map: the one that looks largest, close enough to show shadows at all. */
export function pickShadow(ships: ShadowTarget[], eye: THREE.Vector3, pxPerRad: number): ShadowTarget | undefined {
  let best: ShadowTarget | undefined, size = 60; // px long at least
  for (const s of ships) {
    const px = (s.len / Math.max(1, s.pos.distanceTo(eye))) * pxPerRad;
    if (px > size) [best, size] = [s, px];
  }
  return best;
}

export function setUpShadow(sun: THREE.DirectionalLight, res: number): void {
  sun.castShadow = true;
  sun.shadow.mapSize.set(res, res);
  sun.shadow.normalBias = 0.12;
  sun.shadow.bias = -0.0006;
}

/** Aim the key light's shadow box at a ship; without one it casts none. `dir`: toward the light. */
export function aimShadow(sun: THREE.DirectionalLight, dir: THREE.Vector3, at: ShadowTarget | undefined): void {
  if (!at) {
    sun.target.position.set(0, 0, 0);
    sun.position.copy(dir).multiplyScalar(10);
    sun.shadow.intensity = 0;
    return;
  }
  const half = at.len * 0.62 + 6;
  sun.target.position.copy(at.pos);
  sun.position.copy(at.pos).addScaledVector(dir, half * 2.5);
  const c = sun.shadow.camera;
  if (Math.abs(c.right - half) > 0.5) {
    [c.left, c.right, c.top, c.bottom, c.near, c.far] = [-half, half, half, -half, half * 0.5, half * 4.5];
    c.updateProjectionMatrix();
  }
  sun.shadow.intensity = 0.92;
}
