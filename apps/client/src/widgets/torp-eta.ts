import { headingVec, targetPosAt, type TmaSolution } from '@tk/shared';

const KN = 1852 / 3600;
/** A solution the torpedo passes farther off than this (m) is not its target. */
const MISS_MAX = 1500;

export interface TorpEta {
  label: string;
  /** Seconds to the closest approach. */
  s: number;
  /** Distance to the target now (m). */
  range: number;
}

/**
 * Which plotted target a torpedo runs for and how long it still needs: the closest approach of its
 * straight run to each solution as coupled now. Only the player's own plot goes in, so a bad
 * solution gives a bad time, as aboard.
 */
export function torpEta(t: { x: number; y: number; heading: number; speedKn?: number }, solutions: Iterable<[string, TmaSolution]>, now: number): TorpEta | undefined {
  if (!t.speedKn) return undefined;
  const v = headingVec(t.heading);
  let best: TorpEta | undefined;
  let bestMiss = MISS_MAX;
  for (const [label, sol] of solutions) {
    const p = targetPosAt(sol, now);
    const c = headingVec(sol.course);
    const dx = p.x - t.x, dy = p.y - t.y;
    const wx = (c.x * sol.speedKn - v.x * t.speedKn) * KN, wy = (c.y * sol.speedKn - v.y * t.speedKn) * KN;
    const w2 = wx * wx + wy * wy;
    if (w2 < 0.01) continue;
    const s = -(dx * wx + dy * wy) / w2;
    if (s <= 0) continue;
    const miss = Math.hypot(dx + wx * s, dy + wy * s);
    if (miss < bestMiss) {
      bestMiss = miss;
      best = { label, s, range: Math.hypot(dx, dy) };
    }
  }
  return best;
}
