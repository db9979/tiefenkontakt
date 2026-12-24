import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { WetOptic } from '../src/widgets/wet-optic.js';
import { aimShadow, pickShadow } from '../src/widgets/sea3d/reflections.js';

const rnd = () => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const run = (w: WetOptic, from: number, to: number, cover: number, rain = 0) => { for (let t = from; t < to; t += 0.05) w.step(t, cover, rain); };

describe('water on the periscope glass', () => {
  it('stays dry on a dry day', () => {
    const w = new WetOptic(rnd());
    run(w, 0, 30, 0);
    expect([w.film, w.drops.length, w.salt]).toEqual([0, 0, 0]);
  });
  it('sheets off within seconds of breaking the surface and leaves drops', () => {
    const w = new WetOptic(rnd());
    run(w, 0, 1, 1);
    expect(w.film).toBe(1);
    run(w, 1, 1.5, 0);
    expect(w.film).toBeGreaterThan(0.6);
    expect(w.drops.length).toBeGreaterThan(20);
    run(w, 1.5, 11, 0);
    expect(w.film).toBeLessThan(0.01);
    const n = w.drops.length;
    run(w, 11, 200, 0);
    expect(w.drops.length).toBeLessThan(n);
    expect(w.salt).toBeGreaterThan(0.05);
  });
  it('rain keeps it wet but never more than the limit, and washes the salt off', () => {
    const w = new WetOptic(rnd(), 20);
    w.salt = 1;
    run(w, 0, 60, 0, 1);
    expect(w.drops.length).toBeGreaterThan(5);
    expect(w.drops.length).toBeLessThanOrEqual(20);
    expect(w.salt).toBe(0);
  });
});

describe('shadow map', () => {
  const at = (z: number, len: number) => ({ pos: new THREE.Vector3(0, 0, -z), len });
  it('goes to the ship that looks largest, to none far off', () => {
    const near = at(1000, 60), far = at(4000, 150);
    expect(pickShadow([far, near], new THREE.Vector3(), 2000)).toBe(near);
    expect(pickShadow([far], new THREE.Vector3(), 1000)).toBeUndefined();
  });
  it('the box holds the whole ship and the light keeps its direction', () => {
    const sun = new THREE.DirectionalLight();
    const dir = new THREE.Vector3(0.6, 0.8, 0);
    aimShadow(sun, dir, at(500, 130));
    expect(sun.shadow.camera.right).toBeGreaterThan(65);
    expect(sun.position.clone().sub(sun.target.position).normalize().distanceTo(dir)).toBeLessThan(1e-6);
    aimShadow(sun, dir, undefined);
    expect(sun.shadow.intensity).toBe(0);
  });
});
