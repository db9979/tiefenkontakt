import { describe, expect, it } from 'vitest';
import { chaffLeft, createShip, createWorld, drillSoftKill, fireChaff, fireSsm, installWeapons, runSensors, softKillFor, stepAntiShip, stepChaff, type World } from '../src/index.js';

/** One round from a patrol ship at a lone escort 20 km north (guns only: its radar is off). */
function raid(seed: number, act: (w: World, r: number) => void, merchant = false) {
  const ffk = createShip({ id: 'p', cls: 'ffk', name: 'P', pos: { x: 0, y: 0 }, heading: 0, team: 'east' });
  const ffg = createShip({ id: 'f', cls: 'ffg', name: 'F', pos: { x: 0, y: 20_000 }, heading: 0, team: 'west' });
  const ships = [ffk, ffg];
  if (merchant) ships.push(createShip({ id: 'm', cls: 'merchant', name: 'M', pos: { x: 1500, y: 20_500 }, heading: 90, team: 'west' }));
  const w = createWorld(ships, seed, { layerDepth: 0, layerLoss: 0, seaState: 2 });
  installWeapons(w);
  fireSsm(w, ffk, { x: 0, y: 19_500 });
  const m = w.env.ssm!.missiles[0]!;
  for (let i = 0; i < 1500 && !m.done; i++) {
    w.time += 0.1;
    act(w, Math.hypot(ffg.pos.x - m.pos.x, ffg.pos.y - m.pos.y));
    stepAntiShip(w, 0.1);
    stepChaff(w);
  }
  return { w, m, ffg };
}
const hits = (act: (w: World, r: number) => void) => Array.from({ length: 60 }, (_, i) => raid(i + 1, act)).filter((x) => x.m.done === 'hit').length;
const ship = (w: World) => w.ships.find((s) => s.id === 'f')!;

describe('chaff and jammer', () => {
  it('saves the ship most often when fired before the seeker opens, less often against a locked round', () => {
    const none = hits(() => undefined);
    const early = hits((w, r) => { if (r < 12_000 && r > 11_900) fireChaff(w, ship(w)); });
    const late = hits((w, r) => { if (r < 5000 && r > 4900) fireChaff(w, ship(w)); });
    const lateJam = hits((w, r) => { ship(w).jamOn = r < 5000 || undefined; if (r < 5000 && r > 4900) fireChaff(w, ship(w)); });
    expect(none).toBeGreaterThan(45);
    expect(early).toBeLessThan(late);
    expect(late).toBeLessThan(none);
    expect(lateJam).toBeLessThan(late);
  });

  it('a jamming escort is not seen from afar: the round takes the merchant beside it', () => {
    const { m } = raid(3, (w) => { ship(w).jamOn = true; }, true);
    expect(m.hitId ?? m.targetId).not.toBe('f');
  });

  it('limits: salvos, cycle, classes', () => {
    const { w, ffg } = raid(1, () => undefined);
    ffg.alive = true;
    const have = chaffLeft(w, ffg);
    const r = fireChaff(w, ffg);
    if (r === true) {
      expect(fireChaff(w, ffg)).toMatch(/lädt nach/);
      expect(chaffLeft(w, ffg)).toBe(have - 1);
      w.env.chaff!.fired.f = 6;
      w.time += 60;
      expect(fireChaff(w, ffg)).toBe('Keine Düppel mehr');
    }
    const boat = createShip({ id: 'u', cls: 'ssk', name: 'U', pos: { x: 0, y: 0 }, heading: 0, team: 'east' });
    expect(fireChaff(w, boat)).toMatch(/Keine Düppelwerfer/);
    expect(softKillFor(w, boat)).toBeUndefined();
  });

  it('the jammer is heard by ESM like a radar', () => {
    const a = createShip({ id: 'a', cls: 'ffg', name: 'A', pos: { x: 0, y: 0 }, heading: 0, team: 'west' });
    const b = createShip({ id: 'b', cls: 'ffk', name: 'B', pos: { x: 0, y: 20_000 }, heading: 0, team: 'east' });
    const w = createWorld([a, b], 1, { layerDepth: 0, layerLoss: 0, seaState: 2 });
    const esm = () => runSensors({ ships: w.ships, env: w.env, rng: w.rng, time: 10, dt: 1 } as never).some((d) => d.observerId === 'b' && d.sensor === 'esm');
    expect(esm()).toBe(false);
    a.jamOn = true;
    expect(esm()).toBe(true);
  });

  it('an AI escort uses both when a round comes at it, and switches off afterwards', () => {
    const none = hits(() => undefined);
    expect(hits((w) => drillSoftKill(w, ship(w)))).toBeLessThan(none * 0.7);
    const { w, ffg } = raid(5, (x) => drillSoftKill(x, ship(x)));
    ffg.alive = true;
    drillSoftKill(w, ffg);
    expect(ffg.jamOn).toBeUndefined();
  });
});
