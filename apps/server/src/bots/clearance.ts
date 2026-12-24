import { CLASSES, angleDiff, distance, headingVec, isEscort, targetPosAt, type ContactTrack, type Ship, type Vec2, type World } from '@tk/shared';
import { isFriendly, isNeutral, solveFor, votedPeek, type BotMemory } from './common.js';

/**
 * Clearance before a weapon goes: neutral (and, for the escorts, any merchant) traffic near the
 * aim point or along a torpedo's search run. Everything comes from the captain's own contact book
 * and, for escorts, the other escorts' books over the datalink; never from where ships really are.
 */

/** Where the captain has a piece of traffic: a position when he has one, else only its bearing. */
export interface Traffic {
  at?: Vec2;
  /** How far she may have gone since the range was measured (m). */
  slack?: number;
  from: Vec2;
  b: number;
}

/** Traffic heard or seen within this long still counts (s), and a measured range is good for this long (s). */
const TRAFFIC_AGE_S = 120;
const RANGE_AGE_S = 180;
/** Traffic may have moved on from an old range at up to this speed (m/s, about 20 kn). */
const DRIFT_MS = 10;
/** TMA quality from which the plot of a neutral places it. */
const PLACE_Q = 40;
/** Without any range, traffic this close to the line of fire fouls it (deg). */
const BEARING_ONLY_DEG = 3;

/** An escort's rockets and helicopter torpedoes keep this far from traffic, as from friends (m); mortars less. */
export const TRAFFIC_CLEAR_M = 3000;
/** A boat's torpedo run keeps this far from neutrals (m), and its seeker may run on this far past the target (m). */
export const RUN_CLEAR_M = 1500;
const RUN_ON_M = 1500;

/** The latest measured range (radar, echo, periscope) as a point, from where it was measured. */
function measuredAt(t: ContactTrack, m: BotMemory | undefined, s: Ship, now: number): { at: Vec2; slack: number } | undefined {
  const h = [...t.history].reverse().find((x) => x.r !== undefined && now - x.t < RANGE_AGE_S);
  if (!h) return undefined;
  const o = h.ox !== undefined ? { x: h.ox, y: h.oy! } : (m ? [...m.track].reverse() : []).find((f) => f.t <= h.t + 3) ?? s.pos;
  const v = headingVec(h.b);
  return { at: { x: o.x + v.x * h.r!, y: o.y + v.y * h.r! }, slack: (now - h.t) * DRIFT_MS };
}

/**
 * Neutral traffic in a boat's own book, by its lines alone (holding fire needs no four minutes of
 * proof); the plot places what was never ranged. Own boats are kept clear by their datalink position.
 */
export function neutralsKnown(w: World, m: BotMemory, s: Ship): Traffic[] {
  const out: Traffic[] = [];
  for (const t of w.books.get(s.id)?.tracks() ?? []) {
    if (w.time - t.lastSeen > TRAFFIC_AGE_S || !isNeutral(w, s, t, m, 0)) continue;
    const fix = measuredAt(t, m, s, w.time);
    const sol = fix ? undefined : solveFor(m, t, w.time);
    out.push({ ...(fix ?? { at: sol && sol.q >= PLACE_Q ? targetPosAt(sol.sol, w.time) : undefined }), from: { ...s.pos }, b: t.bearing });
  }
  return out;
}

/** What a boat's torpedo must not run into: known neutrals, and the other boats of her pack (datalink). */
export function runTraffic(w: World, m: BotMemory, s: Ship): Traffic[] {
  const mates = w.ships.filter((x) => x.alive && x.id !== s.id && x.team === s.team && CLASSES[x.cls].submarine);
  return [...neutralsKnown(w, m, s), ...mates.map((x) => ({ at: { ...x.pos }, from: { ...s.pos }, b: 0 }))];
}

/**
 * Traffic an escort must not drop on: neutrals and merchants of its own book, and what the other
 * escorts of the side hold over the datalink (own ships are kept clear by their datalink position).
 */
export function escortTraffic(w: World, m: BotMemory, s: Ship): Traffic[] {
  const out: Traffic[] = [];
  for (const e of w.ships) {
    if (!e.alive || e.team !== s.team || (e.id !== s.id && !isEscort(e.cls))) continue;
    const mem = e.id === s.id ? m : undefined;
    for (const t of w.books.get(e.id)?.tracks() ?? []) {
      if (w.time - t.lastSeen > TRAFFIC_AGE_S) continue;
      // A neutral's lines count even with an own ship on the same bearing; a mere "merchant" there is probably her
      if (!isNeutral(w, e, t, mem, 0) && !(mem && votedPeek(mem, t) === 'merchant' && !isFriendly(w, e, t, mem))) continue;
      const fix = measuredAt(t, mem, e, w.time);
      if (fix || mem) out.push({ ...fix, from: { ...e.pos }, b: t.bearing });
    }
  }
  return out;
}

/** Is there traffic within `clear` metres of the aim point (or, without a range, on its bearing)? */
export function aimFouled(traffic: readonly Traffic[], aim: Vec2, clear: number): boolean {
  return runFouled(traffic, aim, aim, clear);
}

/** Is there traffic within `clear` metres of the stretch a–b (or, without a range, on the bearing of b)? */
export function runFouled(traffic: readonly Traffic[], a: Vec2, b: Vec2, clear: number): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  return traffic.some((t) => {
    if (!t.at) return Math.abs(angleDiff((Math.atan2(b.x - t.from.x, b.y - t.from.y) * 180) / Math.PI, t.b)) < BEARING_ONLY_DEG;
    const k = len2 ? Math.max(0, Math.min(1, ((t.at.x - a.x) * dx + (t.at.y - a.y) * dy) / len2)) : 0;
    return distance(t.at, { x: a.x + dx * k, y: a.y + dy * k }) < clear + (t.slack ?? 0);
  });
}

/** A torpedo shot down `brg` at a target `range` away whose seeker opens after `enableAfter`: is a known neutral in its way? */
export function shotFouled(traffic: readonly Traffic[], from: Vec2, brg: number, range: number, enableAfter: number, clear = RUN_CLEAR_M): boolean {
  const v = headingVec(brg);
  const open = Math.min(enableAfter, range);
  const end = range + RUN_ON_M;
  return runFouled(traffic, { x: from.x + v.x * open, y: from.y + v.y * open }, { x: from.x + v.x * end, y: from.y + v.y * end }, clear);
}

/** Water a run limit leaves short of known traffic beyond the target (m), and the sector ahead it looks at (deg). */
const LIMIT_SHORT_M = 1500;
const LIMIT_SECTOR_DEG = 60;

/**
 * The run limit set on a torpedo before it leaves the tube (a real preset): with known neutrals
 * somewhere beyond the target it must not run on to the end of its fuel after a miss. It always
 * gets past the target itself. Without known traffic ahead there is no limit.
 */
export function runLimit(traffic: readonly Traffic[], from: Vec2, brg: number, range: number): number {
  let limit = Infinity;
  for (const t of traffic) {
    const b = t.at ? (Math.atan2(t.at.x - from.x, t.at.y - from.y) * 180) / Math.PI : t.b;
    if (Math.abs(angleDiff(b, brg)) > LIMIT_SECTOR_DEG) continue;
    limit = Math.min(limit, t.at ? distance(from, t.at) - (t.slack ?? 0) - LIMIT_SHORT_M : 0);
  }
  return Math.max(limit, range + RUN_ON_M);
}
