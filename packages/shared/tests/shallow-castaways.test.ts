import { describe, expect, it } from 'vitest';
import {
  CLASSES, KN, castawaysFor, createShip, createWorld, peopleOf, rescuedBy, restoreWorld, safeSpeedKn, saveWorld, shallowSpeedShare, sourceLevel, squatM,
  stepCastaways, steerToRescue, stepShip, stepWorld, swimHalfLifeMin, type Ship,
} from '../src/index.js';

const frigate = (x = 0, y = 0, id = 'p_a'): Ship => createShip({ id, cls: 'ffg', name: 'Falke', pos: { x, y }, heading: 0, speedKn: 0, playerId: 'a' });

describe('shallow water', () => {
  it('sucks a fast ship down over a bank and leaves her alone in deep water', () => {
    expect(squatM('ffg', 25 * KN, 9)).toBeCloseTo(3.1, 1);
    expect(squatM('ffg', 10 * KN, 9)).toBeLessThan(0.6);
    expect(squatM('ffg', 25 * KN, 30)).toBe(0);
    expect(squatM('ssk', 15 * KN, 20)).toBe(0);
  });
  it('costs speed with little water under the keel', () => {
    expect(shallowSpeedShare('merchant', 200)).toBe(1);
    expect(shallowSpeedShare('merchant', 11)).toBeLessThan(0.75);
    expect(shallowSpeedShare('tanker', 24)).toBeLessThan(0.75);
    const s = { ...frigate(), speed: 28 * KN };
    s.order.speedKn = 29;
    for (let t = 0; t < 600; t++) stepShip(s, 1, t, { seaState: 1, bottom: 10 });
    expect(s.speed / KN).toBeLessThan(20);
  });
  it('names a speed that keeps the keel clear', () => {
    expect(safeSpeedKn('ffg', 100)).toBe(29);
    const kn = safeSpeedKn('ffg', 9, 1);
    expect(kn).toBeLessThan(26);
    expect(9 - CLASSES.ffg.draft - squatM('ffg', kn * KN, 9)).toBeGreaterThanOrEqual(1);
  });
});

describe('bubble screen', () => {
  it('quiets a frigate and costs her top speed', () => {
    const s = { ...frigate(), speed: 12 * KN };
    const loud = sourceLevel(s);
    s.masker = true;
    expect(loud - sourceLevel(s)).toBeGreaterThan(5);
    s.order.speedKn = 29;
    for (let t = 0; t < 600; t++) stepShip(s, 1, t);
    expect(s.speed / KN).toBeCloseTo(27, 0);
  });
});

describe('castaways', () => {
  const sunk = () => {
    const f = frigate(8000, 0);
    const m = createShip({ id: 'm1', cls: 'merchant', name: 'Frachter 1', pos: { x: 0, y: 0 }, heading: 0 });
    const boat = createShip({ id: 'p_b', cls: 'ssk', name: 'Boot', pos: { x: 0, y: 2000 }, heading: 0, depth: 80, playerId: 'b' });
    const w = createWorld([f, m, boat], 7);
    m.hp = 0;
    stepWorld(w);
    return { w, f, boat, c: w.castaways![0]! };
  };
  it('a sinking leaves people in boats and in the water; swimmers die sooner in the cold', () => {
    const { c } = sunk();
    expect(peopleOf(c)).toBeGreaterThan(8);
    expect(peopleOf(c) + c.lost).toBe(32);
    expect(swimHalfLifeMin(72, 1)).toBeLessThan(swimHalfLifeMin(36, 8) / 2);
  });
  it('are known to their own side, to others only in sight', () => {
    const { w, f, boat } = sunk();
    expect(castawaysFor(w, f)?.[0]?.n).toBeGreaterThan(8);
    expect(castawaysFor(w, boat)).toBeUndefined();
    boat.depth = 18;
    boat.mastUp = true;
    boat.mastExt = 1;
    expect(castawaysFor(w, boat)?.[0]?.seen).toBe(true);
  });
  it('come aboard a ship that stops beside them, and survive a restart of the server', () => {
    const { w, f, c } = sunk();
    const n = peopleOf(c);
    const w2 = restoreWorld(JSON.parse(JSON.stringify(saveWorld(w))));
    expect(w2.castaways).toEqual(w.castaways);
    f.speed = 10 * KN;
    f.pos = { x: 200, y: 0 };
    stepCastaways(w, 60);
    expect(peopleOf(c)).toBeGreaterThanOrEqual(n - 2);
    f.speed = 0;
    for (let i = 0; i < 400; i++) stepCastaways(w, 1);
    expect(peopleOf(c)).toBe(0);
    expect(rescuedBy(w, f.id)).toBeGreaterThan(8);
    expect(w.events.some((e) => e.kind === 'boat' && e.text.startsWith('ALLE AN BORD'))).toBe(true);
  });
  it('a ship steered to them ends up stopped alongside', () => {
    const s = { ...frigate(6000, 3000), speed: 15 * KN };
    for (let t = 0; t < 1500; t++) {
      steerToRescue(s, { x: 0, y: 0 }, 20);
      stepShip(s, 1, t);
    }
    expect(Math.hypot(s.pos.x, s.pos.y)).toBeLessThan(500);
    expect(s.speed / KN).toBeLessThan(1);
  });
});
