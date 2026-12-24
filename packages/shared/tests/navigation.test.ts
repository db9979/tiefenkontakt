import { describe, expect, it } from 'vitest';
import { REGIONS, createShip, createWorld, depthAt, distance, regionToGeo, shoalAhead, stepWorld, waterNeeded, type Ship } from '../src/index.js';

const env = { layerDepth: 80, layerLoss: 12, seaState: 2 };

describe('keeping off the rocks', () => {
  it('finds the shoal ahead and an auto-piloted ship turns away from the coast', () => {
    // Fjord (procedural): land beyond the channel to the east
    const ship = createShip({ id: 'n1', cls: 'tanker', name: 'T', pos: { x: 0, y: 10_000 }, heading: 90, speedKn: 12 });
    const w = createWorld([ship], 1, { ...env, seabed: { kind: 'fjord', seed: 3 } });
    expect(shoalAhead(w, ship.pos, 90, 20, 15_000)).toBeLessThan(15_000);
    expect(shoalAhead(w, ship.pos, 0, 20, 3000)).toBe(Infinity);
    ship.autoNav = true;
    let grounded = false;
    for (let i = 0; i < 3000; i++) {
      stepWorld(w);
      grounded ||= w.events.some((e) => e.kind === 'grounded');
    }
    expect(grounded).toBe(false);
    expect(depthAt(w.env.seabed, ship.pos.x, ship.pos.y)).toBeGreaterThan(20);
  });

  it('a player is warned instead, and a submarine runs aground rather than sailing over land', () => {
    const sub = createShip({ id: 'u', cls: 'ssk', name: 'U', pos: { x: 7000, y: 10_000 }, heading: 90, speedKn: 8, depth: 0 });
    sub.playerId = 'p1';
    const w = createWorld([sub], 1, { ...env, seabed: { kind: 'fjord', seed: 3 } });
    const kinds = new Set<string>();
    for (let i = 0; i < 9000; i++) {
      stepWorld(w);
      for (const e of w.events) kinds.add(e.kind === 'boat' ? `boat:${e.what}` : e.kind);
    }
    expect(kinds.has('boat:shoal')).toBe(true);
    expect(kinds.has('grounded')).toBe(true);
    expect(depthAt(w.env.seabed, sub.pos.x, sub.pos.y)).toBeGreaterThan(-200);
  });

  it.each(['ffg', 'merchant', 'ssk'] as const)('a computer-steered %s lying stopped 150 m off a shoal backs off and gets away', (cls) => {
    const spec = { kind: 'fjord' as const, seed: 3 };
    const ship = createShip({ id: 'a', cls, name: 'A', pos: { x: 0, y: 10_000 }, heading: 90, speedKn: 0, depth: 35 });
    // A real shore, not a lone rock: too shallow from 150 m on
    const shore = () => [150, 200, 300, 400, 500, 600].every((d) => depthAt(spec, ship.pos.x + d, 10_000) < waterNeeded(ship));
    while (!shore()) ship.pos.x += 25;
    ship.autoNav = true;
    const from = { ...ship.pos };
    const w = createWorld([ship], 1, { ...env, seabed: spec });
    let astern = false, still = 0, worst = 0;
    for (let i = 0; i < 9000; i++) {
      // Her captain keeps ordering a course along the shore, 12 kn
      if (i % 20 === 0) [ship.order.heading, ship.order.speedKn] = [0, 12];
      stepWorld(w);
      astern ||= !!ship.sternway && ship.speed > 1;
      still = ship.speed < 0.15 ? still + 0.1 : 0;
      worst = Math.max(worst, still);
    }
    expect(astern).toBe(true);
    expect(worst).toBeLessThan(60);
    expect(distance(from, ship.pos)).toBeGreaterThan(2000);
    expect(w.events.some((e) => e.kind === 'grounded')).toBe(false);
  });

  it('a ship told to lie still stays, and a player keeps the con off a shoal', () => {
    const spec = { kind: 'fjord' as const, seed: 3 };
    let x = 0;
    while (depthAt(spec, x, 10_000) >= 20) x += 25;
    const lie = (o: Partial<Ship>, kn: number) => {
      const ship = Object.assign(createShip({ id: 'a', cls: 'ffg', name: 'A', pos: { x: x - 250, y: 10_000 }, heading: 90, speedKn: 0 }), o);
      ship.order.speedKn = kn;
      const w = createWorld([ship], 1, { ...env, seabed: spec });
      for (let i = 0; i < 100; i++) stepWorld(w);
      return ship;
    };
    expect(lie({ autoNav: true }, 0).speed).toBe(0);
    const own = lie({ playerId: 'p1' }, 4);
    expect(own.order).toEqual({ heading: 90, speedKn: 4, depth: 6 });
  });

  it('places the game map on the real sea', () => {
    const g = regionToGeo(REGIONS.gibraltar, 0, 10_000);
    expect(g.lat).toBeCloseTo(35.94, 1);
    expect(g.lon).toBeGreaterThan(REGIONS.gibraltar.lon);
  });
});
