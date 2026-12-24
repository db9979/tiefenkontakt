import { describe, expect, it } from 'vitest';
import { depthAt, shoalAhead, waterNeeded, type PlayerSlot } from '@tk/shared';
import { buildScenario, fixSeaTime, type ScenarioSettings } from '../src/scenario.js';
import { resolveLobby } from '../src/variation.js';
import { soloSetup } from '../src/weekly.js';

describe('start of a solo match', () => {
  it.each(['ffg', 'ssk'] as const)('gives a player in a %s 3 km of clear water ahead', (cls) => {
    const team = cls === 'ffg' ? 'west' : 'east';
    const slots: PlayerSlot[] = [
      { playerId: 'p', callsign: 'P', team, cls, ready: true },
      { playerId: 'b', callsign: 'B', team: team === 'west' ? 'east' : 'west', cls: team === 'west' ? 'ssk' : 'ffg', ready: true, bot: true },
    ];
    let coast = 0;
    for (let i = 1; coast < 40; i++) {
      const set = soloSetup(i * 7919);
      if (!['hafen', 'meerenge', 'fjord'].includes(set.settings.mission)) continue;
      coast++;
      const w = buildScenario(slots, resolveLobby(fixSeaTime(set.settings as ScenarioSettings), set.seed), set.seed);
      const s = w.ships.find((x) => x.playerId === 'p')!;
      expect(depthAt(w.env.seabed, s.pos.x, s.pos.y)).toBeGreaterThanOrEqual(waterNeeded(s));
      for (const look of [1200, 3000]) expect(shoalAhead(w, s.pos, s.heading, waterNeeded(s), look), `${set.settings.mission} seed ${set.seed}`).toBe(Infinity);
      expect(s.order.heading).toBe(s.heading);
    }
  });
});
