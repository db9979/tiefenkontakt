import * as THREE from 'three';
import { Blaze } from './blast.js';
import { ownTexture } from './model-life.js';
import { hash } from './puffs.js';

/**
 * What stays on the water after a hit: a patch of churned foam, a spreading oil slick with
 * burning patches (bright at night), and debris bobbing in the swell. Built once per blast
 * and driven by the blast's age (s).
 */

const N_DEBRIS = 12;
const N_FIRES = 5;

/** Churned water: thousands of flecks, thickest toward the middle, no edge. */
function foamTexture(seed: number): THREE.Texture {
  const n = 256;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff';
  for (let i = 0; i < 2600; i++) {
    const a = hash(i + seed) * 6.283;
    const r = Math.pow(hash(i * 1.7 + seed), 0.75) * n * 0.47;
    x.globalAlpha = 0.5 * (1 - r / (n * 0.48)) + 0.04;
    x.beginPath();
    x.ellipse(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r, 1 + hash(i * 2.9) * 5, 1 + hash(i * 3.3) * 2.5, hash(i * 4.1) * 3.14, 0, 6.3);
    x.fill();
  }
  return ownTexture(new THREE.CanvasTexture(c));
}

export function createAftermath(seed: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'aftermath';
  const foam = new THREE.MeshLambertMaterial({ map: foamTexture(seed), transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  foam.userData.own = true;
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), foam);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.7;
  ring.name = 'ring';
  g.add(ring);
  // Oil: an irregular dark blob (noisy circle), slightly sheened
  const shape = new THREE.Shape();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const r = 1 + 0.25 * Math.sin(a * 3 + seed) + 0.15 * Math.sin(a * 7 + seed * 2);
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const oil = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshLambertMaterial({ color: 0x0a0c0b, emissive: 0x111410, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  oil.rotation.x = -Math.PI / 2;
  oil.position.y = 0.55;
  oil.name = 'oil';
  g.add(oil);
  // Burning patches on the oil: foot points for a slick of radius 1, spread out as it grows
  const feet = Array.from({ length: N_FIRES }, () => new THREE.Vector3());
  g.userData.fire = { feet, blaze: new Blaze(g, feet, 60, 'oilfire') };
  const wood = new THREE.MeshLambertMaterial({ color: 0x3b2f25, flatShading: true });
  const metal = new THREE.MeshLambertMaterial({ color: 0x4a5055, flatShading: true });
  for (let i = 0; i < N_DEBRIS; i++) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.8 + hash(i + seed) * 3.6, 0.25 + hash(i * 2 + seed) * 0.6, 0.5 + hash(i * 3 + seed) * 1.6), i % 3 === 0 ? metal : wood);
    d.name = `deb${i}`;
    g.add(d);
  }
  return g;
}

/**
 * Animate by blast age (s), clock t (s) and daylight (0 night … 1 day). `oilK` > 1 for a tanker:
 * the slick spreads wider and the fire burns higher and longer.
 */
export function updateAftermath(g: THREE.Group, age: number, t: number, light: number, seed: number, wind: THREE.Vector3, oilK = 1): void {
  const ring = g.getObjectByName('ring') as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>;
  // The churned water spreads fast at first, then thins out over a minute and a half
  ring.scale.setScalar(8 + 52 * (1 - Math.exp(-age / 6)) + age * 0.25);
  ring.material.opacity = Math.min(1, age / 1.5) * Math.max(0, 0.9 - age / 90);
  ring.visible = age < 80;
  const oil = g.getObjectByName('oil') as THREE.Mesh<THREE.ShapeGeometry, THREE.MeshLambertMaterial>;
  const spread = Math.min(140 * oilK, 15 + age * 1.6 * oilK);
  oil.scale.set(spread, spread * 0.8, 1);
  oil.rotation.z = seed;
  // The slick stays for minutes, then thins out and is gone after twelve
  oil.material.opacity = Math.min(0.75, Math.max(0, (age - 3) / 8)) * Math.max(0, Math.min(1, (720 - age) / 240));
  // Burning oil: flames flicker on the slick; they glow strongest at night and die down over minutes
  const burn = Math.max(0, 1 - age / (240 * oilK)) * Math.max(0, Math.min(1, (age - 6) / 4));
  const { feet, blaze } = g.userData.fire as { feet: THREE.Vector3[]; blaze: Blaze };
  blaze.puffs.mesh.visible = burn > 0.03;
  if (burn > 0.03) {
    feet.forEach((f, i) => {
      const a = seed * 3 + i * 1.3;
      const d = spread * (0.12 + 0.1 * i);
      f.set(Math.cos(a) * d, 0.5, Math.sin(a) * d);
    });
    blaze.update(t, wind, 0.75 * burn, 180, 1 - light, seed, oilK > 1 ? 1.5 : 0.6, age - 6);
  }
  // Debris drifts outward and bobs; some of it sinks after a while
  for (let i = 0; i < N_DEBRIS; i++) {
    const d = g.getObjectByName(`deb${i}`)!;
    const a = seed + i * 2.399;
    const dist = Math.min(90, 6 + age * (0.6 + (i % 5) * 0.25));
    const sink = i % 4 === 0 ? Math.max(0, (age - 40) * 0.05) : 0;
    d.visible = age > 1.5 && sink < 3 && age < 700;
    d.position.set(Math.cos(a) * dist, 0.3 + Math.sin(t * 0.9 + i) * 0.35 - sink, Math.sin(a) * dist);
    d.rotation.set(Math.sin(t * 0.7 + i) * 0.2, a, Math.cos(t * 0.6 + i) * 0.2);
  }
}
