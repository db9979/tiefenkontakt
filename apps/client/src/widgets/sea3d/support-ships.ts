import * as THREE from 'three';
import { box, cyl, smoke, wake } from './parts.js';
import { navLights } from './nav-lights.js';
import { K, hullNumber, loftHull, railing, whip, windowBand } from './hullkit.js';
import { COLORS, base as deckBase, boat, bridgeGlass, house, lattice, vlathe } from './warkit.js';
import { gun } from './escorts.js';
import { C, Kit, base, bulwark, funnel, lifeboat, narrowest, pole, radar, raisedDeck, windlass } from './civilkit.js';
import { tiers, wings } from './civil.js';
import type { Look } from './variety.js';

/**
 * The supporting units: a guided-missile destroyer (Adams type), a replenishment ship, a troop
 * transport, a coastal minehunter, an ocean surveillance ship (Stalwart type) and the Ostpakt's
 * intelligence trawler (Okean type). Bow +z, waterline y = 0, port = +x.
 */

/** Round white radome on a short foot. */
function dome(k: Kit, x: number, y: number, z: number, r: number, c = C.white): void {
  k.cyl(r * 0.5, r * 0.8, x, y + r * 0.3, z, C.grey, r * 0.5, 8);
  k.ellipsoid(x, y + r * 1.3, z, r, r, r, c);
}

/** Guided-missile destroyer: 133 m, two funnels, single gun fore and aft, twin-arm launcher on the quarterdeck. */
export function destroyer(g: THREE.Group): void {
  const L = 133, B = 14.3;
  const h = loftHull(g, { len: L, beam: B, freeboard: 5.2, draft: 5.8, sheerBow: 3.6, sheerStern: 0.2, rake: 9, flare: 0.14, fullness: 0.1, transom: 0.7, bilge: 0.45, colors: COLORS });
  const N = K.navy, D = K.navyDark;
  for (const sx of [-1, 1]) cyl(g, 0.4, 0.7, sx * 1.6, h.deckAt(58) + 0.2, 58, K.black);
  gun(g, deckBase(h, 42, 48), 45, 1, 4.2);
  const y0 = deckBase(h, -30, 34);
  const l1 = y0 + 2.8, l2 = l1 + 2.7, l3 = l2 + 2.6, l4 = l3 + 2.5;
  house(g, 10.4, 2.8, -30, 35, y0, N, 1.8);
  house(g, 9.6, 2.7, 14, 33, l1, N, 1.6);
  house(g, 9, 2.6, 17, 31, l2, N, 1.5);
  house(g, 8, 2.5, 19, 29, l3, N, 1.4);
  bridgeGlass(g, 8, 1.4, l3 + 1.6, 29, 0.9);
  for (const sx of [-1, 1]) windowBand(g, 5, 0.9, sx * 4.02, l3 + 1.6, 24, sx > 0 ? 'x+' : 'x-');
  box(g, 12.4, 0.3, 2.4, 0, l3 + 0.15, 27.6, N);
  // Gun director on the bridge, foremast with the air-search antenna, launcher amidships
  vlathe(g, [[0.01, 0], [1.2, 0], [1.2, 1.1], [0.9, 1.7], [0.01, 1.8]], N, 12).position.set(0, l4, 24);
  cyl(g, 0.9, 0.18, 0, l4 + 1.4, 25.2, K.white).rotation.x = Math.PI / 2;
  lattice(g, l2, 11, 17, 3.2, 1, 6, D);
  const mt = l2 + 17;
  box(g, 7, 0.18, 0.2, 0, l2 + 11, 11, D);
  const r = new THREE.Group();
  r.position.set(0, mt + 1.2, 11);
  box(r, 5.6, 1.5, 0.3, 0, 0, 0, K.black);
  g.add(r);
  g.userData.radar = r;
  cyl(g, 0.2, 1.4, 0, mt + 0.6, 11, D);
  // Two raked funnels with black caps
  for (const [z, dy] of [[3, 0], [-17, 0]] as const) {
    for (const f of [vlathe(g, [[0.01, 0], [2.2, 0], [2, 6.2], [0.01, 6.25]], N, 16), vlathe(g, [[2.08, 5], [2, 6.25], [0.01, 6.4]], K.black, 16)]) {
      f.scale.z = 1.5;
      f.position.set(0, l1 - 0.2 + dy, z);
      f.rotation.x = -0.14;
    }
    smoke(g, 0, l1 + 6.4, z - 1, 4, 0x4a4c4e);
  }
  // Eight-cell ASW launcher between the funnels
  const ln = new THREE.Group();
  ln.position.set(0, l1 + 1.9, -7);
  ln.rotation.x = -0.25;
  box(ln, 3.3, 1.9, 4.4, 0, 0, 0, N);
  g.add(ln);
  cyl(g, 1, 1.2, 0, l1 + 0.6, -7, D);
  for (const sx of [-1, 1]) boat(g, sx * 3.6, l1, 9, 6, sx * 4.5);
  // Second mast and the two missile directors aft, after gun, twin-arm launcher on the quarterdeck
  house(g, 7, 2.6, -29, -21, l1, N, 0.8);
  for (const z of [-23, -27]) {
    cyl(g, 0.8, 1.2, 0, l1 + 3.2, z, D);
    const dish = cyl(g, 1.3, 0.3, 0, l1 + 4.4, z - 0.5, K.white);
    dish.rotation.x = Math.PI / 2 - 0.3;
  }
  gun(g, deckBase(h, -42, -36), -38, -1, 4.2);
  const yq = deckBase(h, -56, -50);
  cyl(g, 1.5, 0.6, 0, yq + 0.3, -53, D);
  cyl(g, 0.7, 2.4, 0, yq + 1.6, -53, N);
  for (const sx of [-1, 1]) cyl(g, 0.22, 5, sx * 1.2, yq + 3, -53, K.white).rotation.x = Math.PI / 2 - 0.35;
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) cyl(g, 0.25, 3.1, sx * 4.7, y0 + 0.4 + i * 0.5, -33, D).rotation.x = Math.PI / 2;
  railing(g, h, -65, 40);
  hullNumber(g, h, 'D 185', 50, h.deckAt(50) - 2.8, 2.6);
  for (const sx of [-1, 1]) whip(g, sx * 3.6, l4, 20, 5);
  navLights(g, L, B, mt + 2.4, 24, h.deckAt(0), undefined, 11);
  wake(g, 195, B, L / 2, -L / 2);
}

/** Fleet replenishment ship: 180 m, grey, four replenishment gantries with hoses, house and helicopter deck aft. */
export function replenisher(g: THREE.Group): void {
  const len = 180, beam = 25, L = len / 2, G = 0x737d82;
  const h = loftHull(g, { len, beam, freeboard: 7.5, draft: 10, sheerBow: 3, sheerStern: 0.3, rake: 9, flare: 0.1, fullness: 0.55, transom: 0.7, bilge: 0.85, bulb: true, colors: { top: G, boot: 0x1a1d1f, bottom: 0x5a2a24 }, boot: [-0.6, 0.8] });
  const k = new Kit(g);
  raisedDeck(k, h, L - 18, L, 2.8, G);
  bulwark(k, h, L - 18, L - 0.5, 1, G, 2.8);
  windlass(k, h.deckAt(L - 7) + 2.8, L - 7, 2.6);
  // Forward house with the bridge, then the cargo deck with the gantries
  const yf = base(h, 44, 58);
  const wt = narrowest(h, 44, 58) - 0.4;
  const tf = tiers(k, yf, [{ hw: wt, z0: 44, z1: 58 }, { hw: wt - 1.4, z0: 45, z1: 57 }, { hw: wt - 2, z0: 47, z1: 56.5 }, { hw: wt - 2.4, z0: 49, z1: 56 }], 2.9, G);
  wings(k, h, tf[2]!, 56, G);
  const roof = tf[3]! + 0.25;
  pole(k, 0, roof, 51, 9, 0.35, C.dark, [0.55, 0.8], 5);
  radar(g, k, 0, roof, 54.5, 4);
  dome(k, 5, roof, 50, 1.3);
  for (const z of [30, 12, -6, -24]) {
    const y = base(h, z - 1, z + 1);
    const top = y + 15;
    for (const sx of [-1, 1]) {
      k.cyl(0.65, 15, sx * 7.5, y + 7.5, z, G, 0.5, 10);
      // Outreach over the side with hanging hose saddles
      k.rod([sx * 7.5, top - 0.6, z], [sx * 12.8, top - 2.6, z], 0.3, G, 6);
      for (let i = 0; i < 3; i++) k.rod([sx * (8.6 + i * 1.6), top - 1.2 - i * 0.6, z], [sx * (9 + i * 1.3), y + 5.5 - i, z], 0.17, C.black, 5);
    }
    k.box(15.6, 1, 1, 0, top - 0.6, z, G);
    k.block(3.4, 2.2, 3, 0, y, z - 5, C.grey);
  }
  k.block(2, 0.3, 74, 0, base(h, -30, 40) + 3.2, 5, C.steel);
  for (let z = -28; z <= 40; z += 8) k.block(0.3, 3.2, 0.3, 0, base(h, -30, 40), z, C.steel);
  // House aft with the funnel, hangar and helicopter deck
  const ya = base(h, -66, -36);
  const wa = narrowest(h, -66, -36) - 0.5;
  const ta = tiers(k, ya, [{ hw: wa, z0: -64, z1: -36 }, { hw: wa - 1.8, z0: -64, z1: -38 }, { hw: wa - 3, z0: -56, z1: -40 }], 3, G, false);
  k.block(9, 5.2, 0.2, 0, ya + 0.3, -64.05, C.dark);
  funnel(k, 0, ta[2]!, -50, 6, 9, 8, G, undefined, -0.1);
  for (const sx of [-1, 1]) lifeboat(k, sx * (wa - 1.4), ta[0]!, -46, 7.5, sx);
  pole(k, 0, ta[2]!, -42, 10, 0.3, C.dark, [0.75], 3);
  k.done();
  const yd = h.deckAt(-78) + 0.1;
  const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.6, 32), K.white);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, yd, -78);
  g.add(ring);
  smoke(g, 0, ta[2]! + 8.5, -51, 6);
  railing(g, h, -L + 1, L - 20);
  hullNumber(g, h, 'A 1411', L - 24, h.deckAt(L - 24) - 3, 3);
  navLights(g, len, beam, roof + 9, 54, h.deckAt(0));
  wake(g, 250, beam, L, -L);
}

/** Troop transport: a passenger steamer in grey, long house amidships, one broad funnel, boats in a row. */
export function troopship(g: THREE.Group): void {
  const len = 160, beam = 21.5, L = len / 2, G = 0x6d777c;
  const h = loftHull(g, { len, beam, freeboard: 8, draft: 8, sheerBow: 3, sheerStern: 1.4, rake: 10, flare: 0.1, fullness: 0.35, transom: 0.35, bilge: 0.7, colors: { top: G, boot: 0x1a1d1f, bottom: 0x5a2a24 }, boot: [-0.6, 0.6] });
  const k = new Kit(g);
  raisedDeck(k, h, L - 20, L, 2.5, G);
  bulwark(k, h, L - 20, L - 0.5, 1, G, 2.5);
  windlass(k, h.deckAt(L - 7) + 2.5, L - 7, 2.2);
  raisedDeck(k, h, -L, -L + 16, 2.4, G);
  // Port holes along the hull
  for (const sx of [-1, 1]) for (const y of [3.4, 5.6]) for (let z = -62; z <= 58; z += 4) k.box(0.1, 0.5, 0.5, sx * (h.halfBeamAt(z, y) + 0.02), y, z, C.glass);
  const y0 = base(h, -44, 34);
  const w = narrowest(h, -44, 34) - 0.3;
  const t = tiers(k, y0, [{ hw: w, z0: -46, z1: 34 }, { hw: w - 0.8, z0: -42, z1: 32 }, { hw: w - 3.2, z0: -36, z1: 31 }, { hw: w - 3.6, z0: 18, z1: 30.5 }], 2.8, G);
  wings(k, h, t[2]!, 30.5, G);
  for (let z = -30; z <= 14; z += 11) for (const sx of [-1, 1]) lifeboat(k, sx * (w - 1.7), t[1]!, z, 8.4, sx, C.steel);
  const top = funnel(k, 0, t[2]!, -2, 6.4, 10.5, 10, G, undefined, -0.12);
  const roof = t[3]! + 0.25;
  pole(k, 0, roof, 21, 10, 0.32, C.dark, [0.6, 0.85], 4.5);
  radar(g, k, 0, roof, 27, 3.6);
  // Cargo hatches with derrick posts fore and aft, life rafts
  for (const z of [48, -56]) {
    const y = base(h, z - 5, z + 5);
    k.block(8, 1.3, 9, 0, y, z, G);
    for (const sx of [-1, 1]) k.cyl(0.4, 11, sx * 4.8, y + 5.5, z + (z > 0 ? 7 : -6), G, 0.3, 8);
    k.box(10, 0.4, 0.4, 0, y + 10.6, z + (z > 0 ? 7 : -6), G);
  }
  k.done();
  smoke(g, top[0], top[1] + 0.5, top[2], 6);
  railing(g, h, -L + 16, L - 20);
  navLights(g, len, beam, roof + 10, 27, h.deckAt(0), { z: 55, y: h.deckAt(55) + 11 });
  wake(g, 220, beam, L, -L);
}

/** Coastal minehunter: 47 m, wooden hull, high bow, house forward, open sweep deck with cable reel and cranes. */
export function minehunter(g: THREE.Group): void {
  const len = 47, beam = 8.6, L = len / 2, G = 0x87929a;
  const h = loftHull(g, { len, beam, freeboard: 2.6, draft: 2.6, sheerBow: 2.6, sheerStern: 0.1, rake: 4, flare: 0.14, fullness: 0.25, transom: 0.8, bilge: 0.5, colors: { top: G, boot: 0x1a1d1f, bottom: 0x5a2a24 } });
  const k = new Kit(g);
  raisedDeck(k, h, 8, L, 1.6, G);
  bulwark(k, h, 12, L - 0.4, 0.9, G, 1.6);
  const y0 = base(h, -5, 12) ;
  const w = narrowest(h, -5, 12) - 0.9;
  const t = tiers(k, y0, [{ hw: w, z0: -6, z1: 11 }, { hw: w - 0.7, z0: 2, z1: 10 }], 2.5, G);
  const roof = t[1]! + 0.25;
  // 40 mm gun on the forecastle
  const yg = base(h, 14, 17) + 1.6;
  k.cyl(1, 0.8, 0, yg + 0.4, 15.5, C.grey, 0.9, 10);
  k.block(1.4, 1.1, 1.8, 0, yg + 0.8, 15.4, C.grey);
  k.rod([0, yg + 1.5, 16.2], [0, yg + 2, 19], 0.09, C.dark);
  const top = funnel(k, 0, t[0]!, -2, 2, 3, 3.2, G, undefined, -0.1);
  pole(k, 0, roof, 4, 8, 0.2, C.dark, [0.5, 0.75], 3);
  radar(g, k, 0, roof, 7.5, 2.2);
  // Sweep deck: cable reel, two dinghies with the hunting drones, two stern cranes, floats
  const ys = base(h, -20, -7);
  k.cyl(1.2, 3, 0, ys + 1.5, -9.5, C.orange, 1.2, 14, 0, Math.PI / 2);
  for (const sx of [-1, 1]) {
    k.block(0.3, 2.4, 1.4, sx * 1.7, ys, -9.5, G);
    k.ellipsoid(sx * 2, ys + 0.9, -14.5, 0.5, 0.5, 1.8, 0xd8a12e);
    k.rod([sx * 3, ys, -19.5], [sx * 3, ys + 3, -19.5], 0.18, G);
    k.rod([sx * 3, ys + 3, -19.5], [sx * 2.4, ys + 3.8, -23], 0.14, G);
    k.ellipsoid(sx * 2.8, ys + 0.6, -18, 0.45, 0.45, 1.1, C.orange);
  }
  k.done();
  smoke(g, top[0], top[1] + 0.2, top[2], 2);
  railing(g, h, -L + 0.5, 8);
  hullNumber(g, h, 'M 1073', 15, h.deckAt(15) - 1.1, 1.5);
  navLights(g, len, beam, roof + 8, 7, h.deckAt(0), undefined, 4);
  wake(g, 70, beam, L, -L);
}

/** Ocean surveillance ship: 68 m, white, boxy house forward, array winch on the open deck aft. */
export function listener(g: THREE.Group): void {
  const len = 68, beam = 13, L = len / 2;
  const h = loftHull(g, { len, beam, freeboard: 3.6, draft: 4.6, sheerBow: 2.6, sheerStern: 0.1, rake: 4, flare: 0.1, fullness: 0.45, transom: 0.9, bilge: 0.7, colors: { top: C.white, boot: 0x1a1d1f, bottom: 0x5a2a24 }, boot: [-0.5, 0.5] });
  const k = new Kit(g);
  raisedDeck(k, h, 6, L, 2.4, C.white);
  bulwark(k, h, 22, L - 0.4, 1, C.white, 2.4);
  windlass(k, h.deckAt(27) + 2.4, 27, 1.6);
  const y0 = base(h, 2, 22) + 2.4;
  const w = narrowest(h, 2, 22) - 0.5;
  k.block(w * 2, 2.6, 8, 0, base(h, -2, 6), 2, C.white);
  const t = tiers(k, y0, [{ hw: w, z0: 0, z1: 22 }, { hw: w - 0.8, z0: 4, z1: 21 }, { hw: w - 1.4, z0: 12, z1: 20.5 }], 2.7, C.white);
  wings(k, h, t[1]!, 20.5, C.white);
  const roof = t[2]! + 0.25;
  pole(k, 0, roof, 14, 7.5, 0.26, C.dark, [0.6, 0.85], 3.5);
  radar(g, k, 0, roof, 18, 3);
  for (const sx of [-1, 1]) dome(k, sx * 3, t[1]!, 7, 1.2);
  for (const sx of [-1, 1]) funnel(k, sx * 4, y0 + 2.4, 1.5, 1.6, 2.4, 4.4, C.white, C.blue, -0.05);
  // Winch with the towed array under a frame, cable guide over the transom, crane
  const ys = base(h, -30, -8);
  k.cyl(2, 4.6, 0, ys + 2.3, -14, C.black, 2, 18, 0, Math.PI / 2);
  for (const sx of [-1, 1]) {
    k.cyl(2.4, 0.3, sx * 2.4, ys + 2.3, -14, 0xd8a12e, 2.4, 18, 0, Math.PI / 2);
    k.block(0.5, 2.6, 2.4, sx * 3, ys, -14, C.grey);
    k.rod([sx * 2.4, ys, -30], [sx * 2, ys + 4.2, -32.6], 0.25, 0xd8a12e);
  }
  k.box(4.4, 0.4, 0.4, 0, ys + 4.2, -32.6, 0xd8a12e);
  k.rod([0, ys + 4, -14], [0, ys + 4, -32.4], 0.07, C.black);
  k.cyl(0.6, 4, 4.6, ys + 2, -21, C.white, 0.5, 10);
  k.rod([4.6, ys + 3.8, -21], [4.6, ys + 6, -28], 0.24, C.white);
  k.done();
  smoke(g, 0, y0 + 7, 1, 2);
  railing(g, h, -L + 0.5, 5);
  hullNumber(g, h, 'T-2', 24, h.deckAt(24) - 1.6, 2);
  navLights(g, len, beam, roof + 7.5, 18, h.deckAt(0), undefined, 14);
  wake(g, 90, beam, L, -L);
}

/** Intelligence trawler: a side trawler's hull with a listening ship's masts: loops, domes and long wires. */
export function spyTrawler(g: THREE.Group, lk: Look): void {
  const len = 54, beam = 9.2, L = len / 2, H = 0x3a3f44;
  const h = loftHull(g, { len, beam, freeboard: 2.6, draft: 4, sheerBow: 3, sheerStern: 1, rake: 3, flare: 0.1, fullness: 0.35, transom: 0.4, bilge: 0.6, colors: { top: H, boot: 0x7a2a22, bottom: 0x5a2a24 }, boot: [-0.4, 0.4], rust: Math.max(0.4, lk.rust), seed: lk.seed });
  const k = new Kit(g);
  raisedDeck(k, h, 14, L, 2.2, H);
  bulwark(k, h, 14, L - 0.4, 1, H, 2.2);
  bulwark(k, h, -L + 1, 14, 1, H);
  windlass(k, h.deckAt(20) + 2.2, 20, 1.3);
  const y0 = base(h, -16, 4);
  const w = narrowest(h, -16, 4) - 1;
  const t = tiers(k, y0, [{ hw: w, z0: -17, z1: 5 }, { hw: w - 0.5, z0: -14, z1: 4 }, { hw: w - 1, z0: -4, z1: 3.5 }], 2.5, C.cream);
  const roof = t[2]! + 0.25;
  const top = funnel(k, 0, t[1]!, -9, 2.4, 3.4, 4.2, C.cream, C.red, -0.1);
  // Two masts full of aerials: yards, loop direction finders, radomes; a dish on the house
  const loop = (y: number, z: number, r: number) => {
    const geo = new THREE.TorusGeometry(r, 0.09, 5, 16);
    k.geo(geo, C.dark, new THREE.Matrix4().makeTranslation(0, y, z));
  };
  const yb = base(h, 9, 11);
  const m1 = pole(k, 0, yb, 10, 17, 0.3, C.buff, [0.55, 0.72, 0.86], 4.6);
  const m2 = pole(k, 0, roof, -2, 9, 0.24, C.dark, [0.45, 0.7], 4);
  loop(m1[1] - 1.4, 10.4, 0.9);
  loop(m2[1] - 0.9, -1.7, 0.7);
  for (const sx of [-1, 1]) {
    dome(k, sx * 2.2, t[1]!, -12.5, 1);
    dome(k, sx * 1.9, yb + 17 * 0.72, 10, 0.45);
    for (const z of [-15, -5, 1]) k.rod([sx * (w - 0.7), t[1]!, z], [sx * (w + 0.4), t[1]! + 6, z], 0.05, C.dark, 4);
  }
  k.line(m1, m2);
  k.line(m2, [0, y0 + 7, -L + 3]);
  k.rod([0, base(h, -24, -22), -23], [0, y0 + 7, -23], 0.16, C.buff);
  radar(g, k, 0, roof, 1.6, 2.4);
  k.done();
  smoke(g, top[0], top[1] + 0.3, top[2], 3);
  navLights(g, len, beam, m1[1], 1, h.deckAt(0), undefined, 10);
  wake(g, 80, beam, L, -L);
}
