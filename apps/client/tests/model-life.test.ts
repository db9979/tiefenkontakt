import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { disposeModel, fadeModel, ownTexture, sharedGeometry } from '../src/widgets/sea3d/model-life.js';

/** What a renderer would free: every dispose event of the watched resources. */
function watch(o: Record<string, THREE.BufferGeometry | THREE.Material | THREE.Texture>): Set<string> {
  const gone = new Set<string>();
  for (const [k, r] of Object.entries(o)) (r as THREE.Material).addEventListener('dispose', () => gone.add(k));
  return gone;
}

describe('ship models leaving the picture', () => {
  it('free their own geometry, cloned materials and own texture, nothing shared', () => {
    const scene = new THREE.Scene();
    const g = new THREE.Group();
    const paint = new THREE.MeshBasicMaterial();
    const nameTex = new THREE.Texture();
    const number = new THREE.MeshBasicMaterial({ map: ownTexture(new THREE.Texture()) });
    const name = new THREE.MeshBasicMaterial({ map: nameTex });
    const wake = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } } });
    const unit = sharedGeometry(new THREE.BufferGeometry());
    const hull = new THREE.Mesh(new THREE.BufferGeometry(), paint);
    const num = new THREE.Mesh(new THREE.BufferGeometry(), number);
    const board = new THREE.Mesh(new THREE.BufferGeometry(), name);
    const foam = new THREE.Mesh(new THREE.BufferGeometry(), wake);
    const lamp = new THREE.Sprite();
    g.add(hull, num, board, foam, new THREE.Mesh(unit, paint), lamp);
    scene.add(g);
    fadeModel(g, 0.5);
    expect(hull.material).not.toBe(paint);
    expect(paint.opacity).toBe(1);
    // The wake keeps the uniforms that all wakes share, or it would stand still
    expect(foam.material).toBe(wake);
    const gone = watch({
      hull: hull.geometry, hullMat: hull.material, number: number.map!, foam: foam.geometry,
      paint, name: nameTex, wake, unit, sprite: lamp.geometry,
    });
    disposeModel(g);
    expect([...gone].sort()).toEqual(['foam', 'hull', 'hullMat', 'number']);
    expect(scene.children).toHaveLength(0);
  });

  it('a part added after the fade-in (deck fire) gets its own copy before it fades out', () => {
    const flame = new THREE.MeshBasicMaterial({ opacity: 0.6 });
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()));
    fadeModel(g, 0.5);
    fadeModel(g, 1);
    const fire = new THREE.Mesh(new THREE.BufferGeometry(), flame);
    g.add(fire);
    fadeModel(g, 0.2);
    expect(flame.opacity).toBe(0.6);
    expect(fire.material.opacity).toBeCloseTo(0.12);
  });
});
