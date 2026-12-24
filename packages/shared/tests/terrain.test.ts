import { describe, expect, it, vi } from 'vitest';
import { createShip, createWorld, depthAt, dropLightweight, installWeapons, lineOfSight, profile, runSensors, terrainLossDb, type SeabedSpec } from '../src/index.js';

const spec: SeabedSpec = { kind: 'fjord', seed: 3 };

/** Two water points with land between them, found by walking across the fjord side. */
function acrossLand(maxM = 30_000): { a: { x: number; y: number }; b: { x: number; y: number } } {
  for (let y = 0; y < 60_000; y += 1000) {
    const a = { x: 0, y };
    if (depthAt(spec, a.x, a.y) < 50) continue;
    for (let x = 2000; x < maxM; x += 500) {
      const b = { x, y };
      if (depthAt(spec, b.x, b.y) > 20 && profile(spec, a, b).minDepth < -10) return { a, b };
    }
  }
  throw new Error('no land crossing found');
}

describe('terrain between two points', () => {
  it('open water along the channel costs nothing and is in sight', () => {
    const a = { x: 0, y: 1000 }, b = { x: 0, y: 1500 };
    expect(terrainLossDb(spec, a, 50, b, 50)).toBe(0);
    expect(lineOfSight(spec, a, 20, b, 25)).toBe(true);
  });

  it('land in between blocks sound, radar and sight', () => {
    const { a, b } = acrossLand();
    expect(terrainLossDb(spec, a, 50, b, 50)).toBeGreaterThanOrEqual(40);
    expect(profile(spec, a, b).landM).toBeGreaterThan(0);
  });

  it('a torpedo running behind an island gives no alert and no sonar contact, in open water it does', () => {
    const { a, b } = acrossLand(6000);
    const run = (seabed?: SeabedSpec) => {
      const f = createShip({ id: 'f', cls: 'ffg', name: 'F', pos: { ...a }, heading: 45, speedKn: 8 });
      const w = createWorld([f], 1, { layerDepth: 0, layerLoss: 0, seaState: 2, light: 1, seabed });
      installWeapons(w);
      dropLightweight(w, 'x', b);
      w.weapons!.torpedoes[0]!.depth = 15;
      w.systems[0]!(w, 0.1);
      const alert = w.events.some((e) => e.kind === 'torpedo_alert');
      const emitters = [{ id: 'T1', ownerId: 'x', pos: b, depth: 15, sl: 150, sig: 'torpedo' as const, speedKn: 45 }];
      return { alert, heard: runSensors({ ships: w.ships, emitters, env: w.env, time: 1, rng: w.rng }).some((d) => d.targetId === 'T1') };
    };
    expect(run()).toEqual({ alert: true, heard: true });
    expect(run(spec)).toEqual({ alert: false, heard: false });
  });

  it('without a chart nothing is in the way', () => {
    expect(terrainLossDb(undefined, { x: 0, y: 0 }, 50, { x: 50_000, y: 0 }, 50)).toBe(0);
    expect(lineOfSight(undefined, { x: 0, y: 0 }, 20, { x: 50_000, y: 0 }, 25)).toBe(true);
  });

  it('the profile depends on the grid cell only, not on who asked first', async () => {
    // Ends up to half a cell (75 m) apart fall into the same cache cell: fresh module (empty cache) per order
    const at = (k: number) => ({ a: { x: 900 + 37 * k, y: 12_000 }, b: { x: 9000, y: 14_100 - 41 * k } });
    const fresh = async (order: number[]) => {
      vi.resetModules();
      const m = await import('../src/terrain.js');
      const out: Record<number, unknown> = {};
      for (const k of order) out[k] = m.profile(spec, at(k).a, at(k).b);
      return out;
    };
    expect(await fresh([1, 0])).toEqual(await fresh([0, 1]));
    expect((await fresh([0]))[0]).toEqual((await fresh([1]))[1]);
  });
});
