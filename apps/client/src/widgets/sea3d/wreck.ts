import * as THREE from 'three';
import type { WreckView } from '@tk/shared';
import { createAftermath, updateAftermath } from './aftermath.js';
import { Blaze } from './blast.js';
import { hullSize } from './hull-size.js';
import { disposeModel } from './model-life.js';
import { hash, type Plume } from './puffs.js';

/**
 * Damage on ships seen from the periscope or bridge: a struck ship lists and settles, fires
 * burn on deck with a smoke column (glowing at night), a sinking ship goes down by the bow or
 * the stern with a growing list, and leaves an oil slick with floating debris that stays for
 * minutes. Counts are capped.
 */

const MAX_FIRES = 6;
const MAX_SLICKS = 6;
/** How long the slick stays on the water (s). */
export const SLICK_S = 720;
const SINK_S = 120;

/** Soft round glow (radial gradient), drawn additively as a sprite. */
function glowTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,150,70,0.8)');
  g.addColorStop(0.2, 'rgba(255,120,45,0.36)');
  g.addColorStop(0.5, 'rgba(255,95,30,0.1)');
  g.addColorStop(1, 'rgba(255,80,20,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
let glowMat: THREE.SpriteMaterial | undefined;

interface Fire { g: THREE.Group; blaze: Blaze; glow: THREE.Sprite; since: number }

const ray = new THREE.Raycaster();
/**
 * Where the fire burns: points along the middle of the ship, each lying on whatever is there (deck,
 * hatch, deckhouse roof). Of a few neighbouring hits the lowest counts, so no flame sits on a mast.
 */
function fireFeet(ship: THREE.Group): THREE.Vector3[] {
  const { len, beam, deck } = hullSize(ship);
  const solid: THREE.Object3D[] = [];
  ship.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m.material as THREE.Material).transparent && !(m.material as THREE.ShaderMaterial).isShaderMaterial) solid.push(m);
  });
  ship.updateMatrixWorld(true);
  const down = new THREE.Vector3(0, -1, 0).transformDirection(ship.matrixWorld);
  const hit = (x: number, z: number): number => {
    ray.set(new THREE.Vector3(x, deck + 80, z).applyMatrix4(ship.matrixWorld), down);
    const h = ray.intersectObjects(solid, false)[0];
    return h ? ship.worldToLocal(h.point.clone()).y : deck;
  };
  const feet: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const x = (hash(i * 2.7) - 0.5) * beam * 0.6;
    const z = (i / 5 - 0.5) * len * 0.2;
    const y = Math.min(hit(x, z), hit(x + 0.9, z + 0.8), hit(x - 0.8, z - 0.9));
    feet.push(new THREE.Vector3(x, Math.max(deck * 0.8, y), z));
  }
  return feet;
}

function fireOf(ship: THREE.Group): Fire {
  const ud = ship.userData as { wreckFire?: Fire };
  if (ud.wreckFire) return ud.wreckFire;
  const g = new THREE.Group();
  g.name = 'wreckfire';
  const feet = fireFeet(ship);
  const blaze = new Blaze(g, feet);
  glowMat ??= new THREE.SpriteMaterial({ map: glowTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const glow = new THREE.Sprite(glowMat);
  glow.position.y = feet[2]!.y + 4;
  g.add(glow);
  ship.add(g);
  ud.wreckFire = { g, blaze, glow, since: 0 };
  return ud.wreckFire;
}

/**
 * Pose a ship from its damage: list (deg, + starboard down), trim (deg, + bow down) and
 * settling, plus fire and smoke. `air` is the apparent wind (m/s, world axes). Returns the fire's
 * strength for the scene light.
 */
export function applyWreck(ship: THREE.Group, w: WreckView | undefined, t: number, light: number, seed: number, burning: { n: number }, air: THREE.Vector3, course: number): number {
  ship.rotation.order = 'YXZ';
  const list = ((w?.list ?? 0) * Math.PI) / 180;
  const trim = ((w?.trim ?? 0) * Math.PI) / 180;
  // On top of the sea motion set just before (pitch and roll), not instead of it
  ship.rotation.x += trim;
  ship.rotation.z += list;
  ship.position.y -= (w?.settle ?? 0) * 4;
  const ud = ship.userData as { wreckFire?: Fire };
  const fire = w?.fire ?? 0;
  // A fire that starts before our eyes builds its smoke column; one found burning has it already
  const seen = ship.userData as { fireSince?: number; watched?: boolean };
  if (fire < 0.03) seen.fireSince = undefined;
  else seen.fireSince ??= seen.watched ? t : -Infinity;
  seen.watched = true;
  if (fire < 0.03 || burning.n >= MAX_FIRES) {
    if (ud.wreckFire) ud.wreckFire.g.visible = false;
    return 0;
  }
  burning.n++;
  const f = fireOf(ship);
  f.g.visible = true;
  const night = 1 - light;
  f.since = seen.fireSince ?? -Infinity;
  f.blaze.update(t, air, fire, course, night, seed, 1, t - f.since);
  // The glow only shows in the dark
  f.glow.visible = night > 0.3;
  f.glow.scale.setScalar(35 + 45 * fire);
  glowMat!.opacity = 0.6 * night * (0.85 + 0.15 * Math.sin(t * 6 + seed));
  return fire;
}

/** A ship going down: list first, then by the bow or stern, deeper and deeper. */
export interface Sinking { g: THREE.Group; since: number; y0: number; dir: number; list: number; trim: number; course: number; fire: number; seed: number }

export function startSinking(g: THREE.Group, t: number, w: WreckView | undefined, seed: number, course: number): Sinking {
  const trim = w?.trim ?? 0;
  const dir = Math.abs(trim) > 0.5 ? Math.sign(trim) : seed % 2 < 1 ? 1 : -1;
  const list = w?.list ? Math.sign(w.list) : seed % 3 < 1.5 ? 1 : -1;
  g.rotation.order = 'YXZ';
  // Dead in the water: no wake or bow wave (they would tip up with the hull)
  for (const n of ['wake', 'bow', 'collar', 'feather']) {
    const o = g.getObjectByName(n);
    if (o) o.visible = false;
  }
  return { g, since: t, y0: g.position.y, dir, list: (list * Math.PI) / 180, trim: (trim * Math.PI) / 180, course, fire: w?.fire ?? 0, seed: seed / 10 };
}

/** Advance a sinking; false once she is gone. */
export function stepSinking(k: Sinking, t: number, light: number, air: THREE.Vector3): boolean {
  const a = t - k.since;
  const len = hullSize(k.g).len;
  const lean = Math.min(1, a / 25);
  const plunge = Math.max(0, Math.min(1, (a - 18) / 90));
  k.g.rotation.z = k.list * (8 + 20 * lean);
  k.g.rotation.x = k.trim + k.dir * plunge * 0.7;
  // Settle while she lists, then tip up: the high end stands out of the water a while before she goes
  k.g.position.y = k.y0 - 1.5 * lean - plunge * len * 0.12 - Math.pow(plunge, 4) * (len * 0.6 + 30);
  // The boilers go out, the fire drowns
  (k.g.userData.smoke as Plume | undefined)?.update(t, air, k.seed, Math.max(0, 1 - a / 12));
  const f = (k.g.userData as { wreckFire?: Fire }).wreckFire;
  if (f) {
    f.g.visible = k.fire > 0.03 && a < 40;
    f.glow.visible = f.glow.visible && a < 25;
    if (f.g.visible) f.blaze.update(t, air, k.fire * (1 - a / 40), k.course, 1 - light, k.seed, 1, t - f.since);
  }
  return a <= SINK_S;
}

/** Oil slick and debris where a ship went down, fixed in world coordinates. */
export interface Slick { g: THREE.Group; x: number; y: number; since: number; seed: number }

export function addSlick(list: Slick[], scene: THREE.Scene, x: number, y: number, t: number, seed: number): void {
  if (list.some((s) => Math.hypot(s.x - x, s.y - y) < 150)) return;
  if (list.length >= MAX_SLICKS) disposeModel(list.shift()!.g);
  const g = createAftermath(seed);
  scene.add(g);
  list.push({ g, x, y, since: t, seed });
}

/** Place slicks relative to the observer; drop old ones. */
export function updateSlicks(list: Slick[], scene: THREE.Scene, t: number, ownX: number, ownY: number, light: number, wind: THREE.Vector3): Slick[] {
  return list.filter((s) => {
    const age = t - s.since;
    if (age > SLICK_S) {
      disposeModel(s.g);
      return false;
    }
    const dx = s.x - ownX;
    const dy = s.y - ownY;
    const drop = (dx * dx + dy * dy) / (2 * 6_371_000);
    s.g.position.set(dx, -drop, -dy);
    // No new foam ring: the blast was earlier; oil, burning patches and debris remain
    updateAftermath(s.g, age + 10, t, light, s.seed, wind);
    return true;
  });
}
