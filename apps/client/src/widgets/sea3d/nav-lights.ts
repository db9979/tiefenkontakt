import * as THREE from 'three';

/**
 * Navigation lights as the Collision Regulations set them: masthead light(s) over 225° from ahead,
 * red and green sidelights over 112.5° each, a stern light over the 135° aft. What an observer sees
 * of them tells him how the ship lies: both sidelights means she is coming straight at him, a single
 * white light that he is looking at her stern. Bow is +z, so port (left looking forward) is +x.
 */

let glowTex: THREE.Texture | undefined;
/** A point of light: a hard bright core in a faint halo (shared texture). */
function glow(): THREE.Texture {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.16, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.32, 'rgba(255,255,255,0.28)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.06)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return (glowTex = new THREE.CanvasTexture(c));
}

/** Arc of a light: centre and half width, degrees from the bow, clockwise (starboard +). */
interface Arc { mid: number; half: number; size: number }
const MASTHEAD: Arc = { mid: 0, half: 112.5, size: 1 };
const PORT: Arc = { mid: -56.25, half: 56.25, size: 0.8 };
const STARBOARD: Arc = { mid: 56.25, half: 56.25, size: 0.8 };
const STERN: Arc = { mid: 180, half: 67.5, size: 0.8 };

/** Share of a light seen from relative bearing `rel` (deg): full inside its arc, gone 3° outside. */
export function arcShare(arc: { mid: number; half: number }, rel: number): number {
  const off = Math.abs(((rel - arc.mid + 540) % 360) - 180);
  return Math.max(0, Math.min(1, (arc.half + 1.5 - off) / 3));
}

/**
 * Masthead light at `mastY` over the bridge, sidelights, stern light. A merchant ship of 50 m and
 * more with her bridge aft carries the second, lower masthead light forward, on `fore` (z, height).
 * A warship's mast stands apart from her bridge: `mastZ`.
 */
export function navLights(g: THREE.Group, len: number, beam: number, mastY: number, bridgeZ: number, deckY: number, fore?: { z: number; y: number }, mastZ = bridgeZ): void {
  const n = new THREE.Group();
  n.name = 'navlights';
  n.visible = false;
  const lamp = (color: number, x: number, y: number, z: number, arc: Arc) => {
    const m = new THREE.SpriteMaterial({ map: glow(), color, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: false, transparent: true, fog: false });
    m.userData.own = true;
    const sp = new THREE.Sprite(m);
    sp.position.set(x, y, z);
    sp.userData.arc = arc;
    sp.userData.at = sp.position.clone();
    n.add(sp);
  };
  lamp(0xfff2d8, 0, mastY, mastZ, MASTHEAD);
  if (fore) lamp(0xfff2d8, 0, fore.y, fore.z, MASTHEAD);
  // Sidelights at the ends of the bridge wings, clear of forecastle and cargo
  const wingY = deckY + Math.max(1.5, (mastY - deckY) * (mastZ === bridgeZ ? 0.5 : 0.3));
  lamp(0xff3b30, beam / 2, wingY, bridgeZ, PORT);
  lamp(0x3dff7a, -beam / 2, wingY, bridgeZ, STARBOARD);
  lamp(0xfff2d8, 0, deckY + 1, -len / 2 - 0.3, STERN);
  g.add(n);
}

/**
 * Show the lights an observer sees: `rel` his bearing from the ship (deg from her bow, starboard +),
 * `range` (m), `clear` 0..1 what the air lets through, `pxPerRad` of the view. A lamp stays a point:
 * the glare grows a little when near, never with the magnification of the glass.
 */
export function showNavLights(nav: THREE.Object3D, rel: number, range: number, clear: number, pxPerRad: number): void {
  const px = Math.max(8, Math.min(26, 18 - 2.6 * Math.log2(Math.max(100, range) / 1500)));
  // Drawn a few metres nearer the eye, so the mast or rail a lamp hangs on does not cut through its glare
  const a = (rel * Math.PI) / 180;
  for (const o of nav.children) {
    const s = o as THREE.Sprite;
    const arc = s.userData.arc as Arc | undefined;
    if (!arc) continue;
    const k = arcShare(arc, rel) * clear;
    s.visible = k > 0.01;
    const at = s.userData.at as THREE.Vector3;
    s.position.set(at.x - Math.sin(a) * 4, at.y, at.z + Math.cos(a) * 4);
    (s.material as THREE.SpriteMaterial).opacity = k;
    s.scale.setScalar((px * arc.size) / pxPerRad);
  }
}
