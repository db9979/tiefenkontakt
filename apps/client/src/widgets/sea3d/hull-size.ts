import * as THREE from 'three';

/** Length and beam of the bare hull and the height of her main deck (m). */
export interface HullSize { len: number; beam: number; deck: number }

/** Parts that are not the ship herself: they must not count toward her size. */
const LOOSE = new Set(['wake', 'bow', 'feather', 'smoke', 'navlights', 'cabinlights', 'wreckfire', 'own-smoke']);

/**
 * Size of a model's hull. The hull builder writes it down; other models are measured without wake,
 * smoke and lights (a wake three times her length would make her ride the sea like a raft).
 */
export function hullSize(g: THREE.Object3D): HullSize {
  const ud = g.userData as { hull?: HullSize };
  if (ud.hull) return ud.hull;
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const box = new THREE.Box3();
  const walk = (o: THREE.Object3D): void => {
    if (LOOSE.has(o.name)) return;
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      box.union(m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld).applyMatrix4(inv));
    }
    o.children.forEach(walk);
  };
  walk(g);
  const s = box.isEmpty() ? new THREE.Vector3(5, 5, 20) : box.getSize(new THREE.Vector3());
  return (ud.hull = { len: Math.max(5, s.z), beam: Math.max(1, s.x), deck: Math.max(1, Math.min(12, box.max.y * 0.35)) });
}
