import { CLASSES, isEscort, type ClassId, isCargo } from './classes.js';
import { KN } from './math.js';

/**
 * Ships in shallow water. The water squeezed under and past the hull speeds up, the pressure
 * drops and the ship sinks deeper (squat), and her waves pile up against her (shallow-water
 * resistance). Both come on with speed and with little water under the keel: a captain who runs
 * fast over a bank loses speed and may touch ground where the chart gives him room. Slowing down
 * brings the keel up again at once.
 */

/** Block coefficient: how full the hull is. A tanker is a box, a frigate a knife. */
function blockCoefficient(cls: ClassId): number {
  if (cls === 'tanker') return 0.83;
  if (isEscort(cls)) return 0.5;
  return isCargo(cls) ? 0.72 : 0.62;
}

/** Below this ratio of water depth to draft the bottom is felt, and from this one on it is felt fully. */
const FEEL_FROM = 4;
const FEEL_FULL = 1.5;

/**
 * Squat (m): Barrass's open-water rule, Cb · V² / 100 with V in knots, for water of up to one and a
 * half times the draft; it dies away to nothing at four times the draft. A frigate at 25 kn sinks
 * about 3 m, a tanker at 14 kn 1.6 m.
 */
export function squatM(cls: ClassId, speedMs: number, bottom: number): number {
  const c = CLASSES[cls];
  if (c.submarine || bottom <= 0) return 0;
  const ratio = bottom / c.draft;
  if (ratio >= FEEL_FROM) return 0;
  const kn = speedMs / KN;
  const share = Math.min(1, (FEEL_FROM - ratio) / (FEEL_FROM - FEEL_FULL));
  return (blockCoefficient(cls) * kn * kn * share) / 100;
}

/**
 * Share of her top speed a ship still reaches over this depth (1 = deep water). Barrass: the loss
 * is 60 − 25 · depth/draft percent, so it begins at 2.4 times the draft and reaches a third with
 * the keel close to the ground. Nor does she outrun the wave that shallow water lets go: 0.9 · √(g · depth).
 */
export function shallowSpeedShare(cls: ClassId, bottom: number): number {
  const c = CLASSES[cls];
  if (c.submarine || bottom <= 0) return 1;
  const loss = Math.max(0, Math.min(0.35, (60 - (25 * bottom) / c.draft) / 100));
  const wave = (0.9 * Math.sqrt(9.81 * bottom)) / KN;
  return Math.min(1 - loss, wave / c.maxSpeedKn);
}

/** Water under the keel (m) with the squat taken off. */
export function underKeelM(cls: ClassId, speedMs: number, bottom: number): number {
  return bottom - CLASSES[cls].draft - squatM(cls, speedMs, bottom);
}

/** The highest speed (kn) at which this ship keeps `clear` metres under her keel over this depth. */
export function safeSpeedKn(cls: ClassId, bottom: number, clear = 1): number {
  const max = CLASSES[cls].maxSpeedKn;
  if (CLASSES[cls].submarine) return max;
  for (let kn = max; kn > 3; kn -= 0.5) if (underKeelM(cls, kn * KN, bottom) >= clear) return kn;
  return 3;
}
