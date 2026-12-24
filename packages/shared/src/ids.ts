import type { Team } from './classes.js';
import type { World } from './world.js';

/** East's numbers start here, west's at 1: ids stay unique in the match, and each side counts only its own. */
const EAST_FROM = 501;

/** Start both sides' counters of a kind (where the shared counter still runs for other uses). */
export function startIds(w: World, letter: string): void {
  (w.env.ids ??= {})[`${letter}w`] = 1;
  w.env.ids[`${letter}e`] = EAST_FROM;
}

/**
 * Next id of a kind (letter: T torpedo, D decoy, K knuckle, B buoy, M mine, F order) for one side.
 * One counter for both sides would give away the enemy's launches: the gaps in the own numbers
 * count his. `from` is the shared counter of matches saved before this (1 in a new match).
 */
export function sideId(w: World, letter: string, team: Team | undefined, from = 1): string {
  const ids = (w.env.ids ??= {});
  const east = team === 'east';
  const key = `${letter}${east ? 'e' : 'w'}`;
  const n = ids[key] ?? from - 1 + (east ? EAST_FROM : 1);
  ids[key] = n + 1;
  return `${letter}${n}`;
}
