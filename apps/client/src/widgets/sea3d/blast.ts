import * as THREE from 'three';
import { Puffs, hash } from './puffs.js';

/**
 * A torpedo hit seen from outside: the gas bubble throws up a white column of water in many
 * fingers, highest within two to three seconds, which breaks up at its head and falls back as a
 * curtain of spray blown downwind, while a surge of mist runs out over the water at its foot.
 * Brown-black smoke follows out of the hole and thins over a minute.
 */

const WATER = new THREE.Color(0xe9f1f2);
const DIRTY = new THREE.Color(0x9ba5a4);
const SOOT = new THREE.Color(0x201d1b);
const GREY = new THREE.Color(0x6d6f70);
const tmp = new THREE.Color();
const G = 9.81;
const N_COL = 200;
const N_SURGE = 36;
const N_SMOKE = 44;
/** Seconds until nothing of the blast is left in the air. */
export const BLAST_S = 90;

export class Blast {
  readonly puffs = new Puffs(N_COL + N_SURGE + N_SMOKE, 'blast');
  private seed = Math.random() * 100;
  constructor(g: THREE.Object3D) {
    g.add(this.puffs.mesh);
  }

  /** `age` (s) since the hit, `air` wind (m/s, world axes), `k` size of the struck ship (1 = 130 m). */
  update(age: number, air: THREE.Vector3, k: number): void {
    const p = this.puffs;
    const s = this.seed;
    p.mesh.visible = age < BLAST_S;
    if (!p.mesh.visible) return;
    p.begin();
    const kh = Math.sqrt(k);
    // Smoke first (behind), then the water in front of it
    for (let i = 0; i < N_SMOKE; i++) {
      const born = 1.2 + i * 0.75;
      const a = age - born;
      if (a <= 0) continue;
      const life = 26 + 20 * hash(i + s);
      const f = a / life;
      if (f >= 1) continue;
      const rise = 26 * (1 - Math.exp(-a / 5)) + a * 1.1;
      const wide = 2 + a * 0.55;
      p.blob(
        air.x * a * 0.9 + (hash(i * 3 + s) - 0.5) * wide * 2.2, 5 + rise * kh + (hash(i * 5 + s) - 0.5) * wide, air.z * a * 0.9 + (hash(i * 7 + s) - 0.5) * wide * 2.2,
        (10 + a * 1.7) * kh, 0.4 * Math.min(1, a / 0.8) * Math.pow(1 - f, 1.3) * (1 - (i / N_SMOKE) * 0.5), hash(i + s * 2) * 6.28 + a * 0.06,
        tmp.copy(SOOT).lerp(GREY, Math.min(0.75, a / 22)),
      );
    }
    // The column: most of the water goes almost straight up, the slower outer jets spread
    for (let i = 0; i < N_COL; i++) {
      const u = hash(i * 1.7 + s);
      const v0 = (9 + 28 * Math.pow(u, 0.8)) * Math.sqrt(kh);
      const a = age - 0.45 * hash(i * 2.3 + s);
      if (a <= 0) continue;
      const lean = (1 - u) * 0.5 + 0.05 + 0.1 * hash(i * 5.3 + s);
      const az = hash(i * 4.1 + s) * 6.28;
      // Drag slows the spray: it falls back as mist at a few metres a second
      const up = v0 / G;
      const top = (v0 * v0) / (2 * G);
      const y = a < up ? v0 * a - 0.5 * G * a * a : top - Math.min(7, 0.5 * 3 * (a - up)) * (a - up);
      if (y < -4) continue;
      const out = 6 * k * hash(i * 6.7 + s) + v0 * lean * 0.6 * (1 - Math.exp(-a / 1.6));
      const late = Math.max(0, a - up);
      const blow = 0.5 * Math.min(1, late / 2) * late;
      const alpha = 0.5 * Math.min(1, a / 0.12) * Math.exp(-late / 2.6);
      p.blob(Math.cos(az) * out + air.x * blow, y, Math.sin(az) * out + air.z * blow, (5.5 + 6 * (1 - u) + a * 2.1) * kh, alpha, hash(i + s) * 6.28 + a * 0.3, tmp.copy(WATER).lerp(DIRTY, 0.45 * hash(i * 9.1 + s)));
    }
    // Base surge: mist rolling outward over the water
    for (let i = 0; i < N_SURGE; i++) {
      const a = age - 0.7 - hash(i + s) * 1.5;
      if (a <= 0 || a > 16) continue;
      const az = (i / N_SURGE) * 6.28 + hash(i * 3.3 + s);
      const r = (4 + 26 * (1 - Math.exp(-a / 3)) * (0.6 + 0.5 * hash(i * 8 + s))) * k;
      p.blob(Math.cos(az) * r + air.x * a * 0.4, 1.5 + a * 0.35, Math.sin(az) * r + air.z * a * 0.4, (9 + a * 2) * kh, 0.45 * Math.min(1, a / 0.6) * Math.pow(1 - a / 16, 1.5), hash(i * 2 + s) * 6.28, WATER);
    }
    p.end();
  }
}

/** Fire: tongues of flame at their foot points (ship axes) under a leaning column of black smoke. */
export class Blaze {
  readonly puffs: Puffs;
  /** Middle of the foot points and how far they spread: the smoke gathers over them. */
  private mid = new THREE.Vector3();
  constructor(g: THREE.Object3D, private feet: THREE.Vector3[], private nSmoke = 110, name = 'blaze') {
    this.puffs = new Puffs(nSmoke + feet.length * 3, name);
    g.add(this.puffs.mesh);
  }

  /**
   * `size` 0..1 strength, `heading` the ship's course (deg) to turn foot points into world axes,
   * `night` 0..1: the smoke's belly glows with the fire. `since` (s) the fire has burnt: the smoke has
   * drifted no further than that.
   */
  update(t: number, air: THREE.Vector3, size: number, heading: number, night: number, seed: number, tall = 1, since = Infinity): void {
    const p = this.puffs;
    p.begin();
    const mid = this.mid.set(0, 0, 0);
    let reach = 0;
    for (const f of this.feet) mid.addScaledVector(f, 1 / this.feet.length);
    for (const f of this.feet) reach = Math.max(reach, f.distanceTo(mid));
    const c = (heading * Math.PI) / 180;
    const n = this.nSmoke;
    // Puffs leave about four a second, close enough to run together
    const life = n * 0.27;
    const clock = (t / life + seed) * n;
    for (let j = n - 1; j >= 0; j--) {
      // Oldest first, so the young dark smoke lies over the thin old one
      const ph = (clock - Math.floor(clock) + j) / n;
      const age = ph * life;
      const id = Math.floor(clock) - j;
      if (age > since) continue;
      const fx = mid.x + (hash(id * 4.3) - 0.5) * reach * 0.5;
      const fz = mid.z + (hash(id * 5.9) - 0.5) * reach * 1.1;
      // Bow is +z, port +x in the ship; course 0 points to −z in the world
      const wx = fz * Math.sin(c) - fx * Math.cos(c);
      const wz = -fz * Math.cos(c) - fx * Math.sin(c);
      const rise = (22 * (1 - Math.exp(-age / 4)) + age * 1.6) * (0.35 + 0.65 * size) * tall;
      const wide = 0.8 + age * 0.45;
      p.blob(
        wx + air.x * age * 0.85 + (hash(id * 1.1) - 0.5) * wide * 2, mid.y + 1.5 + rise + (hash(id * 1.7) - 0.5) * wide, wz + air.z * age * 0.85 + (hash(id * 2.3) - 0.5) * wide * 2,
        (6.5 + age * 1.9) * Math.max(0.75, (0.45 + 0.55 * size) * tall), (0.2 + 0.22 * size) * Math.min(1, age / 0.7) * Math.pow(1 - ph, 1.2), hash(id * 3.1) * 6.28 + age * 0.07,
        tmp.copy(SOOT).lerp(GREY, Math.min(0.55, age / 40)), (0.08 + 0.5 * night) * size * Math.exp(-age / 2.6),
      );
    }
    this.feet.forEach((f, i) => {
      // Weak fires burn at a few points only
      if (i / this.feet.length > 0.25 + size) return;
      for (let q = 0; q < 3; q++) {
        const h = hash(i * 3.7 + q * 1.3 + seed);
        const flick = 0.72 + 0.28 * Math.sin(t * (4 + 3 * h) + i * 2.1 + q);
        p.flame(f.x + (h - 0.5) * 2.6 * tall, f.y - 0.6, f.z + (hash(i + q * 5.1) - 0.5) * 3 * tall, (4 + 4 * h) * (0.5 + 0.7 * size) * tall, (5 + 9 * h) * (0.35 + 0.75 * size) * flick * tall, 0.85, h * 9 + i);
      }
    });
    p.end();
  }
}
