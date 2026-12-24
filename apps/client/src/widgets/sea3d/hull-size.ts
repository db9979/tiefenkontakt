import * as THREE from 'three';

/** Length and beam of the bare hull and the height of her main deck (m). */
export interface HullSize { len: number; beam: number; deck: number }

/** Parts that are not the ship herself: they must not count toward her size. */
const LOOSE = new Set(['wake', 'bow', 'collar', 'feather', 'smoke', 'navlights', 'cabinlights', 'wreckfire', 'own-smoke']);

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

/** Height of the highest point of a model above the waterline (m): what the split image is laid on. */
export function mastTop(g: THREE.Object3D): number {
  const ud = g.userData as { mastTop?: number };
  if (ud.mastTop !== undefined) return ud.mastTop;
  const own = g.matrixWorld.clone();
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  const add = (o: THREE.Object3D) => {
    if (LOOSE.has(o.name) || (o as THREE.Sprite).isSprite || (o as THREE.Points).isPoints) return;
    const geo = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (geo) {
      geo.boundingBox ?? geo.computeBoundingBox();
      box.union(geo.boundingBox!.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
    }
    o.children.forEach(add);
  };
  add(g);
  g.matrixWorld.copy(own);
  return (ud.mastTop = box.max.y);
}
