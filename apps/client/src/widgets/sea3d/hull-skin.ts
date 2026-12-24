import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NOISE } from './shaders.js';
import { WAVES_GLSL } from './waves.js';
import { wakeUniforms } from './wake.js';
import { WET_ROUGH, uWet } from './reflections.js';
import type { Hull } from './hullkit.js';

/**
 * What ties a hull to the water and gives its plating a face: the wash along the waterline, the
 * wet band above it, plates and frames showing through the paint, and the mooring gear on deck.
 */

const SKIN_VERT = (s: string) => s
  .replace('#include <common>', '#include <common>\nvarying vec3 vShip;')
  .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShip = position;');

/** Lines every `step` metres, `w` wide; thinner than a pixel they fade instead of flickering. */
const LINES = `
varying vec3 vShip;
float seam(float x, float stepM, float w) {
  float f = max(fwidth(x), 1e-4);
  float d = abs(fract(x / stepM + 0.5) - 0.5) * stepM;
  return (1.0 - smoothstep(w * 0.5, w * 0.5 + f, d)) * min(1.0, w / f);
}
float tone(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }`;

/** Height of a point of the plating above the water right there, waves and the ship's own motion included. */
const SEA_VERT = (s: string) => s
  .replace('#include <common>', `#include <common>\n${WAVES_GLSL}\nuniform vec2 uCell; uniform float uWash; varying float vAbove;`)
  .replace('vShip = position;', `vShip = position;
  vAbove = position.y;
  if (uWash > 0.5) {
    vec4 wq = modelMatrix * vec4(position, 1.0);
    vAbove = wq.y - heightLod(wq.xz, uCell.x * pow(max(max(abs(wq.x), abs(wq.z)), 1.0), uCell.y));
  }`);

function patch(m: THREE.MeshStandardMaterial, key: string, body: string, sea = false): THREE.MeshStandardMaterial {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = SKIN_VERT(sh.vertexShader);
    if (sea) {
      sh.vertexShader = SEA_VERT(sh.vertexShader);
      // The very uniforms of the wakes: one sea for all
      for (const k of Object.keys(wakeUniforms)) if (k !== 'uFog' && k !== 'uFogDensity') sh.uniforms[k] = wakeUniforms[k]!;
    }
    sh.uniforms.uWet = uWet;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', `${WET_ROUGH}${sea ? '\n// The band the sea keeps wet shines\nroughnessFactor = mix(roughnessFactor, 0.22, 1.0 - smoothstep(0.7, 1.7, vAbove));' : ''}`)
      .replace('#include <common>', `#include <common>\nuniform float uWet;\n${sea ? `${NOISE}\nuniform float uTime; uniform float uAmp; uniform float uWash; varying float vAbove;` : ''}${LINES}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${body}`);
  };
  m.customProgramCacheKey = () => key;
  return m;
}

/**
 * Topsides: strakes about two metres high and butts every eight, each plate a shade of its own,
 * the frames faintly pressed through, and the band the sea keeps wet dark and glossy.
 */
export const plating = (m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => patch(m, 'tk-plating', `{
  float row = floor(vShip.y / 2.1);
  float zz = vShip.z + mod(row, 2.0) * 4.0;
  float near = 1.0 - smoothstep(0.3, 1.5, fwidth(vShip.z));
  float k = 1.0 + (tone(vec2(row, floor(zz / 8.0))) - 0.5) * 0.10 * near;
  k *= 1.0 - 0.22 * seam(vShip.y, 2.1, 0.07) - 0.18 * seam(zz, 8.0, 0.07);
  k *= 1.0 - 0.05 * near * (0.5 + 0.5 * cos(vShip.z * 6.2832 / 0.9));
  float edge = 0.9 + 0.35 * sin(vShip.z * 0.55) + 0.2 * sin(vShip.z * 1.7 + 1.3);
  k *= 1.0 - 0.34 * (1.0 - smoothstep(edge, edge + 0.7, vAbove));
  diffuseColor.rgb *= k;
  if (uWash > 0.5) {
    // Broken water running up the side: higher in a sea, in tongues that come and go
    float rough = clamp(uAmp * 0.55, 0.1, 1.0);
    vec2 q = vec2(vShip.z * 0.55, vAbove * 1.6 - uTime * 0.35);
    float grain = fbm(q) * 0.6 + noise(q * 3.1 + uTime * 0.4) * 0.4;
    float tongue = 0.45 + 0.55 * noise(vec2(vShip.z * 0.16 + sign(vShip.x) * 17.0, uTime * 0.45));
    float top = (0.25 + 1.25 * rough) * tongue;
    float foam = (1.0 - smoothstep(top * 0.35, top, vAbove)) * smoothstep(0.22, 0.52, grain + 0.3 * (1.0 - vAbove / top));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.35, 1.46, 1.48), clamp(foam, 0.0, 1.0) * 0.85);
  }
}`, true);

/** Weather deck: plate seams, patches of worn and fresh paint. */
export const deckPlating = (m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => patch(m, 'tk-deckplating', `{
  float near = 1.0 - smoothstep(0.3, 1.5, max(fwidth(vShip.z), fwidth(vShip.x)));
  float k = 1.0 + (tone(floor(vec2(vShip.x / 2.4 + 0.5, vShip.z / 6.0))) - 0.5) * 0.16 * near;
  k *= 1.0 - 0.2 * seam(vShip.x + 1.2, 2.4, 0.06) - 0.2 * seam(vShip.z, 6.0, 0.06);
  diffuseColor.rgb *= k;
}`);

const COLLAR = new THREE.ShaderMaterial({
  uniforms: wakeUniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
  vertexShader: `${WAVES_GLSL}
uniform vec2 uCell;
attribute vec2 aw;
varying vec2 vC; varying vec3 vPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float cell = uCell.x * pow(max(max(abs(wp.x), abs(wp.z)), 1.0), uCell.y);
  wp.y = heightLod(wp.xz, cell) + 0.1;
  wp.xz += chopShift(wp.xz, cell);
  vC = aw; vPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`,
  fragmentShader: `${NOISE}
uniform float uTime; uniform float uLight; uniform vec2 uOffR; uniform vec3 uFog; uniform float uFogDensity; uniform float uAmp;
varying vec2 vC; varying vec3 vPos;
void main() {
  // vC.x: 0 at the plating … 1 outside
  vec2 q = vPos.xz + uOffR;
  float grain = fbm(q * 0.45 + uTime * 0.05) * 0.6 + noise(q * 1.6 - uTime * 0.25) * 0.4;
  float lap = 0.5 + 0.5 * sin(uTime * 1.1 + noise(q * 0.12) * 9.0);
  float rough = clamp(uAmp * 0.55, 0.12, 1.0);
  float reach = (0.18 + 0.5 * rough) * (0.6 + 0.4 * lap);
  float foam = (1.0 - smoothstep(reach * 0.4, reach, vC.x)) * smoothstep(0.32, 0.62, grain + 0.18 * rough) * (0.35 + 0.65 * rough);
  // The hull's own shadow and dark reflection on the water beside it
  float dark = 0.42 * pow(1.0 - vC.x, 1.6);
  vec3 col = mix(vec3(0.015, 0.04, 0.05), vec3(0.88, 0.93, 0.94), foam) * (0.1 + 0.9 * uLight);
  float a = max(foam * 0.9, dark);
  float tr = exp(-length(cameraPosition - vPos) * uFogDensity);
  gl_FragColor = vec4(mix(uFog, col, tr), a * tr);
  #include <colorspace_fragment>
}`,
});

/** The wash round a hull: a skirt on the moving water from the plating outward, right round the stern. */
export function addCollar(g: THREE.Object3D, h: Hull): void {
  const L = h.spec.len / 2;
  const out = Math.min(4.5, 1.2 + h.spec.beam * 0.14);
  const ring: [number, number][] = [];
  const N = 28;
  for (let i = 0; i <= N; i++) {
    const z = -L + (i / N) * h.spec.len;
    const x = h.skinAt(z, 0);
    if (Number.isFinite(x)) ring.push([x, z]);
  }
  const loop: [number, number][] = [...ring, ...ring.slice().reverse().map(([x, z]) => [-x, z] as [number, number])];
  loop.push(loop[0]!);
  const pos: number[] = [], aw: number[] = [], idx: number[] = [];
  loop.forEach(([x, z], i) => {
    // Outward: abeam along the sides, fore and aft at the ends
    const end = Math.abs(z) > L * 0.97 ? Math.sign(z) : 0;
    pos.push(x * 0.97, 0, z, x + Math.sign(x || (i <= N ? 1 : -1)) * out * (end > 0 ? 0.5 : 1), 0, z + end * out * 0.6);
    aw.push(0, 0, 1, 0);
    if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aw', new THREE.Float32BufferAttribute(aw, 2));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, COLLAR);
  m.name = 'collar';
  m.renderOrder = 1;
  // Its vertices ride the sea in the shader
  m.frustumCulled = false;
  g.add(m);
}

/** Mooring bitts, fairleads and mushroom vents along the deck edge and the anchors in their hawses, as one mesh. */
export function addDeckGear(g: THREE.Object3D, h: Hull, m: THREE.Material): void {
  const L = h.spec.len;
  const k = Math.min(1.3, Math.max(0.6, L / 130));
  const parts: THREE.BufferGeometry[] = [];
  const put = (geo: THREE.BufferGeometry, x: number, y: number, z: number, rz = 0) => {
    if (rz) geo.rotateZ(rz);
    parts.push(geo.translate(x, y, z));
  };
  for (const sx of [-1, 1]) {
    for (const f of [0.4, 0.3, 0.08, -0.12, -0.33, -0.43]) {
      const z = f * L;
      const y = h.deckAt(z);
      const x = sx * (h.halfBeamAt(z, y) - 0.9 * k);
      if (sx * x < 1) continue;
      put(new THREE.BoxGeometry(0.6 * k, 0.12 * k, 1.7 * k), x, y + 0.06 * k, z);
      for (const d of [-0.5, 0.5]) {
        put(new THREE.CylinderGeometry(0.17 * k, 0.17 * k, 0.75 * k, 8), x, y + 0.4 * k, z + d * k);
        put(new THREE.CylinderGeometry(0.23 * k, 0.23 * k, 0.1 * k, 8), x, y + 0.78 * k, z + d * k);
      }
      const zf = z + 2.2 * k;
      put(new THREE.BoxGeometry(0.35 * k, 0.4 * k, 1.1 * k), sx * (h.halfBeamAt(zf, h.deckAt(zf)) - 0.25 * k), h.deckAt(zf) + 0.2 * k, zf);
      const zv = z - 3 * k;
      const xv = sx * (h.halfBeamAt(zv, h.deckAt(zv)) - 1.6 * k);
      if (sx * xv < 0.8) continue;
      put(new THREE.CylinderGeometry(0.14 * k, 0.14 * k, 0.8 * k, 8), xv, h.deckAt(zv) + 0.4 * k, zv);
      put(new THREE.CylinderGeometry(0.2 * k, 0.36 * k, 0.24 * k, 10), xv, h.deckAt(zv) + 0.88 * k, zv);
    }
    // Stockless anchor hove home: shank in the hawse, crown and two flukes against the plating
    const za = L * 0.415;
    const ya = h.deckAt(za) * 0.68;
    const xa = sx * (h.skinAt(za, ya) + 0.12 * k);
    if (h.deckAt(za) < 2.5) continue;
    const lean = -sx * Math.atan2(h.skinAt(za, ya + 1) - h.skinAt(za, ya - 1), 2);
    put(new THREE.BoxGeometry(0.3 * k, 1.7 * k, 0.35 * k), xa, ya, za, lean);
    put(new THREE.BoxGeometry(0.4 * k, 0.45 * k, 1.7 * k), xa, ya - 0.8 * k, za, lean);
    for (const d of [-0.7, 0.7]) put(new THREE.BoxGeometry(0.25 * k, 1.1 * k, 0.3 * k), xa, ya - 0.3 * k, za + d * k, lean);
  }
  const geo = parts.length ? mergeGeometries(parts.map((p) => p.toNonIndexed()), false) : undefined;
  for (const p of parts) p.dispose();
  if (!geo) return;
  const mesh = new THREE.Mesh(geo, m);
  mesh.name = 'deckgear';
  g.add(mesh);
}
