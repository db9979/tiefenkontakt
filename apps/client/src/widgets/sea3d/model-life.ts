import * as THREE from 'three';

/**
 * A ship model's way in and out of the 3D picture: fading into view or into the haze, and giving
 * its GPU memory back once it is gone. Models mix their own parts (hull geometry, painted hull
 * number) with parts every ship shares (paints, wake, flames, name boards): only the own ones go.
 */

/** Marks a module-wide geometry that many models use; disposeModel() leaves it alone. */
export function sharedGeometry<T extends THREE.BufferGeometry>(g: T): T {
  g.userData.shared = true;
  return g;
}

/** Marks a texture painted for one model only; it goes with that model. */
export function ownTexture<T extends THREE.Texture>(t: T): T {
  t.userData.own = true;
  return t;
}

const listOf = (m: THREE.Material | THREE.Material[] | undefined): THREE.Material[] => (Array.isArray(m) ? m : m ? [m] : []);

/**
 * This model's own copy of a material. Shader materials (wake, bow wave) stay shared: a copy would
 * freeze their uniforms (time, waves, light), and they do not fade by `opacity` anyway.
 */
export function ownMaterial(m: THREE.Material): THREE.Material {
  if (m.userData.own || (m as THREE.ShaderMaterial).isShaderMaterial) return m;
  const c = m.clone();
  // clone() leaves these two behind: the copy would lose its plates and seams
  c.onBeforeCompile = m.onBeforeCompile;
  c.customProgramCacheKey = m.customProgramCacheKey;
  c.userData.own = true;
  return c;
}

/**
 * Fade a whole model (k 0..1): its materials are cloned once so other ships sharing them are not
 * touched, made transparent while fading and restored to their own opacity when fully in view.
 */
export function fadeModel(g: THREE.Object3D, k: number): void {
  const full = k >= 0.999;
  if (full && !g.userData.fading) return;
  g.userData.fading = !full;
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.material) return;
    // Smoke, fire and spray fade by their own uniform
    const fade = (m.material as THREE.ShaderMaterial).uniforms?.uFade;
    if (fade) {
      fade.value = full ? 1 : k;
      return;
    }
    m.material = Array.isArray(m.material) ? m.material.map(ownMaterial) : ownMaterial(m.material);
    for (const mat of listOf(m.material)) {
      if (!mat.userData.own) continue;
      const ud = mat.userData as { op?: number; tr?: boolean };
      ud.op ??= mat.opacity;
      ud.tr ??= mat.transparent;
      mat.opacity = ud.op * (full ? 1 : k);
      const tr = full ? ud.tr : true;
      if (mat.transparent !== tr) {
        mat.transparent = tr;
        mat.needsUpdate = true;
      }
    }
  });
}

/** Take a model out of the scene and free what only it used: geometry, cloned materials, own textures. */
export function disposeModel(g: THREE.Object3D): void {
  g.removeFromParent();
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    // Every sprite in three.js uses one common geometry
    if (m.geometry && !(o as THREE.Sprite).isSprite && !m.geometry.userData.shared) m.geometry.dispose();
    for (const mat of listOf(m.material)) {
      const map = (mat as THREE.MeshBasicMaterial).map;
      if (map?.userData.own) map.dispose();
      if (mat.userData.own) mat.dispose();
    }
  });
}
