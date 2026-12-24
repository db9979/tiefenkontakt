import { describe, expect, it, vi } from 'vitest';
import type { ArenaGame, ArenaSetup } from '../src/arena.js';

/** Ship states every 10 s over the first minutes of a bot match, played in this module instance. */
async function trace(warmup: Partial<ArenaSetup> | undefined, freshModules: boolean): Promise<string[]> {
  if (freshModules) vi.resetModules();
  const { ArenaGame: Game, DEFAULT_ARENA } = await import('../src/arena.js');
  const play = (o: Partial<ArenaSetup>, slices: number) => {
    const g: ArenaGame = new Game({ ...DEFAULT_ARENA, mission: 'fjord', ...o }, 3);
    const out: string[] = [];
    for (let i = 0; i < slices && !g.step(100); i++) {
      out.push(g.world.ships.map((s) => [s.pos.x, s.pos.y, s.heading, s.speed, s.depth, s.hp].join()).join('|') + `|${g.world.rng.state}`);
    }
    return out;
  };
  if (warmup) play(warmup, 60);
  return play({}, 90);
}

describe('determinism', () => {
  it('a match runs the same from its seed, fresh or after another match in the same process', async () => {
    const fresh = await trace(undefined, true);
    // Another line-up over the same chart fills the caches from other positions first
    const after = await trace({ west: ['kor', 'ffv'], east: ['ssc', 'ssa'] }, true);
    expect(fresh.length).toBe(90);
    expect(after).toEqual(fresh);
  });
});
