import * as THREE from 'three';
import { NOISE } from './shaders.js';
import { wakeUniforms } from './wake.js';

/**
 * Soft clouds seen from a distance: funnel smoke, fires, spray and the water column of a torpedo
 * hit. One instanced draw call of camera-facing blobs per cloud. Each blob sits at an offset from
 * the cloud's origin in WORLD axes (y up), so smoke rises straight up and streams with the wind
 * while the ship under it rolls and turns; flames alone are given in the ship's own axes and stay
 * on her deck. Light and haze come from the shared wake uniforms, set once per frame.
 */

let tex: THREE.Texture | undefined;
/** Soft cloudy blob: a few overlapping soft discs under a radial fade, transparent at the rim. */
export function puffTexture(): THREE.Texture {
  if (tex) return tex;
  const n = 128;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const x = c.getContext('2d')!;
  let seed = 7;
  const r = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2;
    const d = r() * n * 0.16;
    const px = n / 2 + Math.cos(a) * d;
    const py = n / 2 + Math.sin(a) * d;
    const rr = n * (0.2 + r() * 0.14);
    const g = x.createRadialGradient(px, py, 0, px, py, rr);
    g.addColorStop(0, 'rgba(255,255,255,0.32)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, n, n);
  }
  // Fade to nothing well inside the square, so no puff shows an edge
  x.globalCompositeOperation = 'destination-in';
  const f = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  f.addColorStop(0, 'rgba(255,255,255,1)');
  f.addColorStop(0.55, 'rgba(255,255,255,0.75)');
  f.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = f;
  x.fillRect(0, 0, n, n);
  return (tex = new THREE.CanvasTexture(c));
}

const VERT = `
attribute vec4 iPos; // xyz offset, w size
attribute vec4 iLook; // alpha, rotation (flame: seed), kind (0 blob, 1 flame), height/width of a flame
attribute vec4 iTint; // rgb colour, a own glow (fire light on smoke)
uniform vec3 uOrigin;
varying vec2 vUv; varying vec4 vLook; varying vec4 vTint; varying float vDist; varying float vUp;
void main() {
  bool flame = iLook.z > 0.5;
  vec3 wp = (modelMatrix * vec4(flame ? uOrigin + iPos.xyz : uOrigin, 1.0)).xyz;
  if (!flame) wp += iPos.xyz;
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  if (flame) {
    // Flames stand upright on their foot point
    mv.xyz += (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz * (position.y + 0.45) * iPos.w * iLook.w;
    mv.x += position.x * iPos.w;
  } else {
    float c = cos(iLook.y), s = sin(iLook.y);
    mv.xy += mat2(c, s, -s, c) * position.xy * iPos.w;
  }
  vUv = uv; vLook = iLook; vTint = iTint; vDist = length(mv.xyz);
  vUp = flame ? 0.0 : dot(mat2(cos(iLook.y), sin(iLook.y), -sin(iLook.y), cos(iLook.y)) * position.xy, vec2(0.25, 1.0));
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = `${NOISE}
uniform sampler2D uMap; uniform float uLight; uniform float uTime; uniform float uFade; uniform vec3 uFog; uniform float uFogDensity;
varying vec2 vUv; varying vec4 vLook; varying vec4 vTint; varying float vDist; varying float vUp;
void main() {
  float tr = exp(-vDist * uFogDensity);
  if (vLook.z > 0.5) {
    // A tongue of flame: narrow at the tip, torn by noise that runs upward, white-yellow at the root
    vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y);
    float n1 = noise(vec2(p.x * 1.8 + vLook.y * 7.0, p.y * 2.6 - uTime * 2.1 + vLook.y));
    float n2 = noise(vec2(p.x * 4.5 - vLook.y * 3.0, p.y * 6.0 - uTime * 3.7));
    float x = p.x + (n1 - 0.5) * 1.3 * p.y + (n2 - 0.5) * 0.35 * p.y;
    float w = 0.62 * pow(max(0.0, 1.0 - p.y), 0.75) * smoothstep(-0.12, 0.14, p.y) + 0.02;
    float body = 1.0 - smoothstep(0.25, 1.0, abs(x) / w);
    body *= smoothstep(0.12, 0.5, n2 * 0.55 + n1 * 0.6 + 0.35 * (1.0 - p.y) - 0.35 * p.y);
    float hot = body * (1.0 - 0.75 * p.y);
    vec3 col = mix(vec3(0.7, 0.09, 0.01), vec3(1.0, 0.3, 0.04), smoothstep(0.08, 0.45, hot));
    col = mix(col, vec3(1.0, 0.72, 0.3), smoothstep(0.6, 1.0, hot));
    float a = body * vLook.x * uFade * tr;
    if (a < 0.004) discard;
    // Premultiplied: bright but only partly covering, so flames add light
    gl_FragColor = vec4(col, a * 0.7);
    #include <colorspace_fragment>
    gl_FragColor.rgb *= a;
    return;
  }
  float a = texture2D(uMap, vUv).a * vLook.x * uFade * tr * smoothstep(2.0, 6.0, vDist);
  if (a < 0.003) discard;
  // Lit from above: the upper side of a cloud paler than its belly
  vec3 col = vTint.rgb * (0.05 + 0.95 * uLight) * (0.95 + 0.3 * vUp) + vec3(1.0, 0.42, 0.12) * vTint.a * (0.7 - 0.8 * vUp);
  gl_FragColor = vec4(mix(uFog, col, 0.35 + 0.65 * tr), a);
  #include <colorspace_fragment>
  gl_FragColor.rgb *= a;
}`;

export class Puffs {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private pos: THREE.InstancedBufferAttribute;
  private look: THREE.InstancedBufferAttribute;
  private tint: THREE.InstancedBufferAttribute;
  private n = 0;

  constructor(private max: number, name: string, origin = new THREE.Vector3()) {
    const geo = new THREE.InstancedBufferGeometry();
    const base = new THREE.PlaneGeometry(1, 1);
    geo.index = base.index;
    geo.setAttribute('position', base.attributes.position!);
    geo.setAttribute('uv', base.attributes.uv!);
    const attr = (): THREE.InstancedBufferAttribute => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    geo.setAttribute('iPos', (this.pos = attr()));
    geo.setAttribute('iLook', (this.look = attr()));
    geo.setAttribute('iTint', (this.tint = attr()));
    geo.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        uMap: { value: puffTexture() }, uOrigin: { value: origin }, uFade: { value: 1 },
        uLight: wakeUniforms.uLight!, uTime: wakeUniforms.uTime!, uFog: wakeUniforms.uFog!, uFogDensity: wakeUniforms.uFogDensity!,
      },
    });
    mat.userData.own = true;
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  begin(): void {
    this.n = 0;
  }

  /** A blob at a world-axes offset from the origin; `glow` is fire light on it. */
  blob(x: number, y: number, z: number, size: number, alpha: number, rot: number, c: THREE.Color, glow = 0): void {
    if (this.n >= this.max || alpha < 0.004) return;
    const i = this.n++;
    this.pos.setXYZW(i, x, y, z, size);
    this.look.setXYZW(i, alpha, rot, 0, 1);
    this.tint.setXYZW(i, c.r, c.g, c.b, glow);
  }

  /** A flame standing at a point given in the ship's own axes. */
  flame(x: number, y: number, z: number, width: number, height: number, alpha: number, seed: number): void {
    if (this.n >= this.max || alpha < 0.01 || height < 0.1) return;
    const i = this.n++;
    this.pos.setXYZW(i, x, y, z, width);
    this.look.setXYZW(i, alpha, seed, 1, height / width);
  }

  end(): void {
    this.mesh.geometry.instanceCount = this.n;
    this.pos.needsUpdate = this.look.needsUpdate = this.tint.needsUpdate = true;
  }
}

/** Apparent wind over a moving ship in world axes (m/s): the true wind (about a sea state's worth) less her own way. */
export function apparentWind(wind: readonly number[], sea: number, course: number, kn: number, out: THREE.Vector3): THREE.Vector3 {
  const ws = 2 + 2 * sea;
  const c = (course * Math.PI) / 180;
  const v = kn * 0.514;
  return out.set((wind[0] ?? 0) * ws - Math.sin(c) * v, 0, (wind[1] ?? 0) * ws + Math.cos(c) * v);
}

/** Cheap repeatable random 0..1. */
export const hash = (n: number): number => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

const PALE = new THREE.Color(0x8c8f90);
const tmp = new THREE.Color();

/** Exhaust of a ship under way: dark at the funnel, streaming with the apparent wind, widening, paling. */
export class Plume {
  readonly puffs: Puffs;
  private color: THREE.Color;
  /** `strength` 1 (a tug's wisp) … 8 (a big steamer). */
  constructor(g: THREE.Object3D, origin: THREE.Vector3, private strength: number, color: number) {
    this.puffs = new Puffs(44, 'smoke', origin);
    this.color = new THREE.Color(color);
    g.add(this.puffs.mesh);
  }

  /** `t` clock (s), `air` apparent wind (m/s, world axes), `k` 1 burning … 0 engines out. */
  update(t: number, air: THREE.Vector3, seed: number, k = 1): void {
    const n = 44;
    const life = 6 + this.strength * 1.4;
    const r = 0.5 + this.strength * 0.14;
    const u = Math.hypot(air.x, air.z);
    // The stronger the wind across the funnel the lower and thinner the plume lies
    const lift = this.strength * 0.9 + 3;
    const thick = (0.16 + this.strength * 0.035) * k * Math.min(1, 9 / (u + 3));
    this.puffs.begin();
    for (let j = 0; j < n; j++) {
      const ph = (t / life + j / n + seed) % 1;
      const age = ph * life;
      const id = Math.floor(t / life + j / n + seed) * 7 + j;
      const rise = lift * (1 - Math.exp(-age / 2.2)) + age * 0.35;
      const spread = 0.25 + age * 0.32;
      this.puffs.blob(
        air.x * age * 0.95 + (hash(id) - 0.5) * spread * 2,
        rise + (hash(id + 0.3) - 0.5) * spread * 1.4,
        air.z * age * 0.95 + (hash(id + 0.6) - 0.5) * spread * 2,
        r * 3.4 + age * (1.3 + u * 0.08),
        thick * Math.min(1, age / 0.4) * Math.pow(1 - ph, 1.5),
        hash(id + 0.9) * 6.28 + age * 0.1,
        tmp.copy(this.color).lerp(PALE, Math.min(0.8, age / 8)),
      );
    }
    this.puffs.end();
  }
}

const SPRAY = new THREE.Color(0xe4eef0);

/** Feather of a periscope or snorkel head cutting the surface: low spray torn aft from the mast. */
export class Feather {
  readonly puffs = new Puffs(72, 'feather');
  constructor(g: THREE.Object3D) {
    g.add(this.puffs.mesh);
  }

  update(t: number, course: number, kn: number): void {
    const c = (course * Math.PI) / 180;
    const fx = Math.sin(c), fz = -Math.cos(c);
    const v = Math.max(0.3, kn * 0.514);
    const life = 5;
    this.puffs.begin();
    for (let j = 0; j < 72; j++) {
      const ph = (t / life + j / 72) % 1;
      const age = ph * life;
      const id = Math.floor(t / life + j / 72) * 11 + j;
      // Two arms opening aft, a little spray thrown up at the mast itself
      const side = j % 2 ? 1 : -1;
      const back = v * (age + 0.3 * hash(id + 0.2)) - 0.5;
      const out = side * (0.12 + back * 0.16) + (hash(id) - 0.5) * 0.3;
      const up = j % 3 === 0 ? Math.max(0, kn * 0.14 * age * 3 - 4.9 * age * age * 1.4) : 0;
      this.puffs.blob(
        -fx * back - fz * out, 0.2 + up, -fz * back + fx * out,
        0.9 + kn * 0.07 + age * 0.5, Math.min(0.6, 0.12 + kn * 0.09) * Math.min(1, age / 0.1) * Math.pow(1 - ph, 1.4), hash(id + 0.5) * 6.28, SPRAY,
      );
    }
    this.puffs.end();
  }
}
