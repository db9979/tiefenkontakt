import * as THREE from 'three';
import { smoke, wake } from './parts.js';
import { navLights } from './nav-lights.js';
import { K, loftHull, railing } from './hullkit.js';
import { C, Kit, base, bulwark, funnel, hatch, lifeboat, loftBlock, narrowest, pole, radar, raisedDeck, shipName, windlass, winRow } from './civilkit.js';
import { sideBand, tiers, wings } from './civil.js';
import { hullFor, pick, stretch, type Look } from './variety.js';

/**
 * More neutral traffic: a cruise ship of the seventies, a research ship with an A-frame, a small
 * coaster with one long hold and a polar icebreaker. Bow +z, waterline y = 0, port = +x.
 */

/** Cruise ship: 190 m, all white, balconied decks, boats in a long row, broad funnel aft. */
export function cruiseShip(g: THREE.Group, lk: Look): void {
  const r = lk.r;
  const livery = pick(r, [C.blue, C.red, 0x2a8a9a, C.orange]);
  const len = 190, beam = 26.5, L = len / 2;
  const h = loftHull(g, { len, beam, freeboard: 9, draft: 7.8, sheerBow: 3.2, sheerStern: 0.8, rake: 15, flare: 0.14, fullness: 0.35, transom: 0.6, bilge: 0.65, bulb: true, colors: { top: C.white, boot: livery, bottom: 0x5a2a24 }, boot: [-0.6, 0.9], rust: 0, seed: lk.seed });
  const k = new Kit(g);
  const win = (g.userData.windows ??= []) as number[];
  for (const sx of [-1, 1]) for (const y of [3.6, 6]) for (let z = -78; z <= 66; z += 3.4) k.box(0.1, 0.8, 0.8, sx * (h.halfBeamAt(z, y) + 0.02), y, z, C.glass);
  const y0 = Math.max(h.deckAt(-70), h.deckAt(56));
  const T = [{ z0: -84, z1: 60, inset: 0.1 }, { z0: -80, z1: 56, inset: 3 }, { z0: -76, z1: 52, inset: 0.6 }, { z0: -70, z1: 49, inset: 1 }, { z0: -60, z1: 46, inset: 1.6 }, { z0: 22, z1: 43, inset: 3 }];
  T.forEach((t, i) => {
    const yb = y0 + i * 2.8;
    loftBlock(k, h, t.z0, t.z1, t.inset, i === 0 ? (z) => h.deckAt(z) - 0.2 : () => yb, () => yb + 2.8, C.white, i === T.length - 1 ? C.white : 0x9a7a52);
    // Balconies: a dark window band behind a light rail
    sideBand(k, h, t.z0 + 2, t.z1 - 2, t.inset, yb + 0.9, yb + 2.2, C.glass);
    for (let z = t.z0 + 3; z < t.z1 - 2; z += 2.8) for (const sx of [-1, 1]) {
      const x = sx * (h.halfBeamAt(z, h.deckAt(z)) - t.inset);
      k.box(0.25, 2.6, 0.2, x, yb + 1.4, z, C.white);
      win.push(x + sx * 0.35, yb + 1.5, z + 1.2);
    }
    const fw = h.halfBeamAt(t.z1, h.deckAt(t.z1)) - t.inset;
    winRow(k, 'x', 0, yb + 1.6, t.z1 + 0.03, Math.max(1, fw * 2 - 4), Math.max(2, Math.floor(fw)), 1.1, 1);
  });
  // Boats hang in the recess of the second tier
  for (let z = -62; z <= 40; z += 12.5) for (const sx of [-1, 1]) k.ellipsoid(sx * (h.halfBeamAt(z, h.deckAt(z)) - 1.4), y0 + 4.3, z, 1.5, 1.1, 4.4, C.orange);
  const roof = y0 + 6 * 2.8;
  wings(k, h, y0 + 5 * 2.8, 43, C.white);
  pole(k, 0, roof, 34, 10, 0.4, C.white, [0.6, 0.85], 5);
  radar(g, k, 0, roof, 39, 4);
  k.ellipsoid(4, roof + 1.8, 27, 1.8, 1.8, 1.8, C.white);
  k.ellipsoid(-4, roof + 1.8, 27, 1.8, 1.8, 1.8, C.white);
  const top = funnel(k, 0, y0 + 5 * 2.8, -44, 8, 13, 11, livery, C.white, -0.25);
  // Pool on the lido deck, bow deck gear
  k.block(8, 0.15, 14, 0, y0 + 5 * 2.8, -10, 0x2a8a9a);
  windlass(k, h.deckAt(80), 80, 2.6);
  k.done();
  smoke(g, top[0], top[1] + 0.6, top[2], 4);
  railing(g, h, 60, L - 1);
  shipName(g, h, pick(r, ['ASTRID', 'ROYAL FJORD', 'AZUR DREAM']), L - 14, h.deckAt(L - 16) - 2, 2, '#20406a');
  navLights(g, len, beam, roof + 10, 39, h.deckAt(0), undefined, 34);
  wake(g, 270, beam, L, -L);
  stretch(g, lk, 0.08, 0.04);
}

/** Research ship: 85 m, white house forward, working deck with containers, crane and an A-frame on the stern. */
export function researchShip(g: THREE.Group, lk: Look): void {
  const r = lk.r;
  const hullC = pick(r, [C.blue, 0x7a2a22, 0x2b4a3a, C.white]);
  const len = 85, beam = 14.5, L = len / 2;
  const h = loftHull(g, hullFor(lk, { len, beam, freeboard: 4.2, draft: 5, sheerBow: 3, sheerStern: 0.2, rake: 6, flare: 0.12, fullness: 0.35, transom: 0.85, bilge: 0.6, colors: { top: hullC, boot: C.white, bottom: 0x5a2a24 }, boot: [-0.5, 0.2] }, 0));
  const k = new Kit(g);
  raisedDeck(k, h, 8, L, 2.6, hullC);
  bulwark(k, h, 28, L - 0.4, 1, hullC, 2.6);
  windlass(k, h.deckAt(36) + 2.6, 36, 1.8);
  const y0 = base(h, -4, 28) + 2.6;
  const w = narrowest(h, -4, 28) - 0.5;
  k.block(w * 2, 2.6, 14, 0, base(h, -6, 8), 1, C.white);
  const t = tiers(k, y0, [{ hw: w, z0: -6, z1: 28 }, { hw: w - 0.8, z0: 0, z1: 27 }, { hw: w - 1.4, z0: 8, z1: 26 }, { hw: w - 1.8, z0: 16, z1: 25 }], 2.7, C.white);
  wings(k, h, t[2]!, 25, C.white);
  const roof = t[3]! + 0.25;
  pole(k, 0, roof, 17.5, 8, 0.3, C.white, [0.5, 0.75], 4);
  radar(g, k, 0, roof, 22.5, 3.2);
  k.ellipsoid(0, t[2]! + 1.6, 11, 1.5, 1.5, 1.5, C.white);
  const top = funnel(k, 0, t[1]!, 3, 3.6, 5, 6, hullC === C.white ? C.blue : hullC, C.white, -0.08);
  for (const sx of [-1, 1]) lifeboat(k, sx * (w - 1.3), t[0]!, 6, 6, sx);
  // Working deck: laboratory containers, side winch gallows, crane, A-frame over the stern
  const ys = base(h, -L + 1, -8);
  k.block(2.5, 2.6, 6, 3.4, ys, -14, C.blue);
  k.block(2.5, 2.6, 6, 0.4, ys, -14, C.white);
  k.cyl(0.8, 5, -4.6, ys + 2.5, -18, C.orange, 0.7, 10);
  k.rod([-4.6, ys + 4.8, -18], [-3, ys + 8.5, -29], 0.35, C.orange);
  for (const sx of [-1, 1]) k.rod([sx * 4.6, ys, -37], [sx * 3.4, ys + 8, -41], 0.42, C.orange, 8);
  k.box(7.4, 0.8, 0.8, 0, ys + 8, -41, C.orange);
  k.cyl(1.1, 2.8, 0, ys + 1.4, -25, C.grey, 1.1, 12, 0, Math.PI / 2);
  k.done();
  smoke(g, top[0], top[1] + 0.4, top[2], 3);
  railing(g, h, -L + 0.5, 7);
  shipName(g, h, pick(r, ['METEORIT', 'POLARFUCHS', 'TRITON']), 34, h.deckAt(34) + 1.2, 1.4);
  navLights(g, len, beam, roof + 8, 22, h.deckAt(0), undefined, 17.5);
  wake(g, 120, beam, L, -L);
  stretch(g, lk, 0.1, 0.05);
}

/** Coaster: 72 m, low in the water, one long hatch, house and funnel right aft, folding mast forward. */
export function coaster(g: THREE.Group, lk: Look): void {
  const r = lk.r;
  const hullC = pick(r, [0x2b4a3a, C.blue, C.dark, 0x7a2a22, 0x4a5257]);
  const len = 72, beam = 11.2, L = len / 2;
  const h = loftHull(g, hullFor(lk, { len, beam, freeboard: 2.8, draft: 4, sheerBow: 2.4, sheerStern: 0.8, rake: 3.5, flare: 0.08, fullness: 0.65, transom: 0.5, bilge: 0.85, colors: { top: hullC, boot: 0x7a2a22, bottom: 0x5a2a24 }, boot: [-0.5, 0.5] }, 1.4));
  const k = new Kit(g);
  raisedDeck(k, h, L - 9, L, 2, hullC);
  bulwark(k, h, L - 9, L - 0.4, 0.9, hullC, 2);
  windlass(k, h.deckAt(L - 5) + 2, L - 5, 1.3);
  pole(k, 0, h.deckAt(L - 8) + 1.9, L - 8, 7, 0.2, C.white, [0.8], 1.8);
  for (const z of [16.2, 1, -14.2]) hatch(k, h, z, 14.6, beam * 0.72, 1.7, hullC, C.grey);
  raisedDeck(k, h, -L, -L + 12, 1.8, hullC);
  const y0 = base(h, -L + 2, -L + 11) + 1.8;
  const w = narrowest(h, -L + 2, -L + 11) - 0.4;
  const t = tiers(k, y0, [{ hw: w, z0: -L + 1.5, z1: -L + 11.5 }, { hw: w - 0.8, z0: -L + 5, z1: -L + 11 }], 2.5, C.white);
  const roof = t[1]! + 0.25;
  const top = funnel(k, 0, t[0]!, -L + 3, 1.9, 2.6, 3.6, pick(r, [C.buff, C.red, hullC]), C.white, -0.05);
  pole(k, 0, roof, -L + 7, 5, 0.17, C.dark, [0.6], 2.2);
  radar(g, k, 0, roof, -L + 9.4, 2.2);
  lifeboat(k, w - 1, t[0]!, -L + 3, 3.6, 1);
  k.done();
  smoke(g, top[0], top[1] + 0.3, top[2], 3);
  railing(g, h, -L + 12, L - 9);
  shipName(g, h, pick(r, ['ANNA', 'OSTERRIFF', 'SIGRID K']), L - 5, h.deckAt(L - 6) + 0.8, 1.1);
  navLights(g, len, beam, roof + 5, -L + 9, h.deckAt(0), { z: L - 8, y: h.deckAt(L - 8) + 8.5 });
  wake(g, 100, beam, L, -L);
  stretch(g, lk, 0.15, 0.06);
}

/** Icebreaker: 122 m, black, very broad, raking ice bow, tall house forward of amidships, helicopter deck aft. */
export function icebreaker(g: THREE.Group, lk: Look): void {
  const r = lk.r;
  const houseC = pick(r, [0xa8583a, C.white, 0xb4945a]);
  const len = 122, beam = 24, L = len / 2, H = 0x202427;
  const h = loftHull(g, { len, beam, freeboard: 6.5, draft: 8.5, sheerBow: 3, sheerStern: 0.6, rake: 16, flare: 0.08, fullness: 0.6, transom: 0.7, bilge: 0.6, colors: { top: H, boot: 0x7a2a22, bottom: 0x5a2a24 }, boot: [-0.8, 0.5], rust: lk.rust, seed: lk.seed });
  const k = new Kit(g);
  raisedDeck(k, h, 24, L, 2.6, H);
  bulwark(k, h, 30, L - 0.5, 1.1, H, 2.6);
  windlass(k, h.deckAt(46) + 2.6, 46, 2.6);
  k.cyl(0.9, 5, 5, h.deckAt(36) + 5, 36, C.buff, 0.8, 10);
  k.rod([5, h.deckAt(36) + 7, 36], [2, h.deckAt(36) + 9, 50], 0.35, C.buff);
  const y0 = base(h, -26, 28);
  const w = narrowest(h, -26, 28) - 1;
  const t = tiers(k, y0, [{ hw: w, z0: -28, z1: 27 }, { hw: w - 0.8, z0: -24, z1: 26 }, { hw: w - 1.6, z0: -4, z1: 25 }, { hw: w - 2.4, z0: 4, z1: 24 }, { hw: w - 2.8, z0: 14, z1: 23.5 }], 2.9, houseC);
  wings(k, h, t[3]!, 23.5, houseC);
  const roof = t[4]! + 0.25;
  pole(k, 0, roof, 16, 11, 0.45, C.buff, [0.5, 0.7, 0.88], 6);
  radar(g, k, 0, roof, 21, 4);
  const tops = [-1, 1].map((sx) => funnel(k, sx * 5, t[1]!, -12, 4, 6.5, 9.5, houseC, C.blue, -0.06));
  for (const z of [-20, 0]) for (const sx of [-1, 1]) lifeboat(k, sx * (w - 1), t[1]!, z, 7, sx);
  // Towing notch and winch right aft under the helicopter deck
  const ys = base(h, -56, -30);
  k.block(w * 1.7, 0.4, 20, 0, ys + 4, -45, C.dark);
  for (const z of [-54, -45, -36]) for (const sx of [-1, 1]) k.block(0.5, 4, 0.5, sx * w * 0.7, ys, z, H);
  k.block(5, 2.4, 4, 0, ys, -44, C.grey);
  k.done();
  const ring = new THREE.Mesh(new THREE.RingGeometry(4, 4.5, 32), K.white);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, ys + 4.5, -45);
  g.add(ring);
  for (const tp of tops) smoke(g, tp[0], tp[1] + 0.4, tp[2], 4);
  railing(g, h, -L + 1, 22);
  navLights(g, len, beam, roof + 11, 21, h.deckAt(0), undefined, 16);
  wake(g, 170, beam, L, -L);
  stretch(g, lk, 0.08, 0.04);
}
