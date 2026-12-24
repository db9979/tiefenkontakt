import { CLASSES } from './classes.js';
import type { Ship } from './entities.js';
import { KN, angleDiff, headingVec, wrap360, type Vec2 } from './math.js';
import { depthAt } from './seabed.js';
import { squatM } from './shallow.js';
import type { World } from './world.js';

/**
 * Keeping off the rocks. Ships without a player (convoy, neutrals, AI crews: `autoNav`) turn
 * away early when their course runs into water too shallow for them, toward the side with the
 * most open water; a player's navigator reports shoals ahead instead, and the player steers.
 * Running aground itself is in world.ts (checkGround).
 */

/** Water a ship needs under her keel to pass (m), with the squat at her speed: a submarine also wants room below her depth. */
export function waterNeeded(s: Ship): number {
  const c = CLASSES[s.cls];
  return c.submarine ? Math.max(25, s.depth + 15) : c.draft + 6 + squatM(s.cls, Math.max(s.speed, 0), c.draft * 1.5);
}

/** Distance (m) along `heading` to the first water shallower than `need`, up to `look`; Infinity if clear. */
export function shoalAhead(w: World, p: Vec2, heading: number, need: number, look: number): number {
  if (!w.env.seabed) return Infinity;
  const v = headingVec(heading);
  const step = Math.max(100, Math.min(400, look / 12));
  for (let d = step; d <= look; d += step) if (depthAt(w.env.seabed, p.x + v.x * d, p.y + v.y * d) < need) return d;
  return Infinity;
}

/** How far ahead to look: about two minutes' steaming, at least 1.2 km. */
const lookFor = (s: Ship) => Math.max(1200, (s.speed / KN) * KN * 120);

/** What the auto-pilot is doing with a ship. */
interface NavState {
  /** Course held until this time (to clear a shoal). */
  until: number;
  heading: number;
  /** The speed her captain or the convoy ordered, and the one the auto-pilot set instead. */
  wantKn?: number;
  setKn?: number;
  /** Backing off a shoal; `pinned`: no water astern either, she works round in short legs ahead and astern. */
  backing?: boolean;
  pinned?: boolean;
  /** A leg ahead or astern stands until this time, so she gathers way instead of dithering. */
  legUntil?: number;
  /** On the ground: where she lay when the present try to work off began. */
  tryAt?: Vec2;
}
const navState = new WeakMap<Ship, NavState>();

/** Closer than this ahead a shoal can't be left to the turn alone: she turns inside it or backs off (m). */
const SHOAL_CLOSE_M = 300;
/** Speeds near a shoal (kn): easing the ship, going astern, working off the ground. */
const EASE_KN = 5;
const BACK_KN = -4;
const AGROUND_KN = 3;
/** A leg of the manoeuvre near a shoal, and one try to work off the ground (s). */
const LEG_S = 30;
const TRY_S = 60;

/** Can she turn onto `to` going ahead from here and keep the water she needs (the turning circle, then a little straight on)? */
function turnIsClear(w: World, s: Ship, to: number, need: number): boolean {
  const deg = angleDiff(s.heading, to);
  // The rudder takes some seconds to bite: about a tenth wider than the tactical radius
  const r = CLASSES[s.cls].turnRadius * 1.1;
  const p = { ...s.pos };
  let h = s.heading;
  const run = (m: number) => {
    const v = headingVec(h);
    p.x += v.x * m;
    p.y += v.y * m;
    return depthAt(w.env.seabed, p.x, p.y) >= need;
  };
  if (!run(30)) return false;
  const arc = (r * Math.abs(deg) * Math.PI) / 180;
  const n = Math.ceil(arc / 50);
  for (let i = 0; i < n; i++) {
    h += deg / n;
    if (!run(arc / n)) return false;
  }
  for (let i = 0; i < 6; i++) if (!run(50)) return false;
  return true;
}

/** Auto-pilot for crews without a player: hold off shoals and land. */
export function keepOffShoals(w: World, s: Ship): void {
  if (!s.alive || !w.env.seabed) return;
  const need = waterNeeded(s);
  const look = lookFor(s);
  const nav = navState.get(s) ?? { until: -1, heading: s.heading };
  navState.set(s, nav);
  const shallow = depthAt(w.env.seabed, s.pos.x, s.pos.y) < need;
  // The speed wanted of her: what the last order said before the auto-pilot touched it
  // (sitting on the ground world.ts stops her engines: that is no order)
  if (nav.setKn === undefined || (s.order.speedKn !== nav.setKn && !(shallow && s.order.speedKn === 0))) nav.wantKn = s.order.speedKn;
  const setSpeed = (kn: number) => {
    s.order.speedKn = nav.setKn = kn;
  };
  // Aground or in water too shallow: dead slow the way the deeper water lies, ahead or astern
  // (she can't turn on the ground, so her stern may be the way off)
  if (shallow) {
    const off = deepestNear(w, s.pos);
    let astern = !!nav.backing;
    if (nav.tryAt === undefined || w.time >= (nav.legUntil ?? 0)) {
      // A minute without moving: try the other way
      const fast = nav.tryAt !== undefined && Math.hypot(s.pos.x - nav.tryAt.x, s.pos.y - nav.tryAt.y) < 5;
      astern = fast ? !astern : waterAlong(w, s.pos, wrap360(s.heading + 180), need) > waterAlong(w, s.pos, s.heading, need);
      nav.tryAt = { ...s.pos };
      nav.legUntil = w.time + TRY_S;
    }
    s.order.heading = astern ? wrap360(off + 180) : off;
    setSpeed(astern ? -AGROUND_KN : Math.min(Math.abs(nav.wantKn || AGROUND_KN), AGROUND_KN));
    nav.until = w.time + (astern ? 0 : 60);
    nav.heading = s.order.heading;
    nav.backing = astern;
    return;
  }
  if (nav.tryAt) nav.tryAt = nav.legUntil = undefined;
  // Told to lie still (at anchor, in port): leave her there
  if (!nav.wantKn && s.speed < 0.3) {
    if (nav.setKn !== undefined) [s.order.speedKn, nav.setKn] = [0, undefined];
    return;
  }
  const holding = w.time < nav.until;
  if (holding) s.order.heading = nav.heading;
  const onHeading = shoalAhead(w, s.pos, s.heading, need, 900);
  if (!holding && (shoalAhead(w, s.pos, s.order.heading, need, look) < Infinity || shoalAhead(w, s.pos, s.heading, need, look * 0.6) < Infinity)) {
    // Try courses ever further off the ordered one; take the clearest, the nearer one when equal
    let best = s.order.heading;
    let bestRange = -1;
    for (let k = 1; k <= 9; k++) {
      for (const sign of [1, -1]) {
        const h = wrap360(s.order.heading + sign * k * 20);
        const r = Math.min(look * 1.5, shoalAhead(w, s.pos, h, need, look * 1.5));
        if (r > bestRange + 50) {
          bestRange = r;
          best = h;
        }
      }
      if (bestRange >= look * 1.5) break;
    }
    s.order.heading = best;
    nav.heading = best;
    nav.until = w.time + 40;
  }
  if (onHeading >= 900 && !nav.backing) {
    // Clear ahead: her captain's speed again
    if (nav.setKn !== undefined) [s.order.speedKn, nav.setKn, nav.pinned, nav.legUntil] = [nav.wantKn ?? s.order.speedKn, undefined, undefined, undefined];
    return;
  }
  // Swinging toward shallows on the old heading: ease her while she turns. Too close to turn
  // away, she backs off until she can (a stopped ship does not steer: without way she would sit there for good)
  const leg = w.time < (nav.legUntil ?? 0);
  const turnTo = (astern: boolean) => {
    nav.backing = astern;
    nav.legUntil = w.time + LEG_S;
  };
  if (nav.backing) {
    if (shoalAhead(w, s.pos, wrap360(s.heading + 180), need, 200) < Infinity) {
      nav.pinned = true;
      turnTo(false);
    } else if (!leg && turnIsClear(w, s, s.order.heading, need)) turnTo(false);
  } else if (onHeading <= 100 ? !leg || !nav.pinned : onHeading < SHOAL_CLOSE_M && !leg && !nav.pinned && !turnIsClear(w, s, s.order.heading, need)) turnTo(true);
  // The course stands while she backs, or she would swing to and fro
  if (nav.backing) nav.until = w.time + 40;
  setSpeed(nav.backing ? BACK_KN : Math.min(Math.abs(nav.wantKn || EASE_KN), nav.pinned ? AGROUND_KN : EASE_KN));
}

/** How good the way off is along a course: near where the water suffices, else by the deepest found within 300 m. */
function waterAlong(w: World, p: Vec2, heading: number, need: number): number {
  const v = headingVec(heading);
  let best = -Infinity;
  for (let d = 50; d <= 300; d += 50) {
    const m = depthAt(w.env.seabed, p.x + v.x * d, p.y + v.y * d);
    if (m >= need) return 10_000 - d;
    best = Math.max(best, m);
  }
  return best;
}

const warned = new WeakMap<Ship, number>();

/** A player's ship heading into shoals: the navigator reports it (at most every 45 s). */
export function shoalWarning(w: World, s: Ship): void {
  if (!s.alive || !w.env.seabed || s.speed < 0.5) return;
  if (w.time - (warned.get(s) ?? -1e9) < 45) return;
  const r = shoalAhead(w, s.pos, s.heading, waterNeeded(s), lookFor(s));
  if (r === Infinity) return;
  warned.set(s, w.time);
  const sub = CLASSES[s.cls].submarine;
  const km = (r / 1000).toFixed(1).replace('.', ',');
  const ahead = Math.abs(angleDiff(s.heading, s.order.heading)) > 30 ? ' (Ruder liegt schon)' : ' – Kurs ändern!';
  w.events.push({
    kind: 'boat', time: w.time, shipId: s.id, what: 'shoal',
    text: sub ? `Navigator: zu wenig Wasser unter dem Kiel in ${km} km${ahead}` : `Navigator: Untiefe voraus in ${(r / 1852).toFixed(1).replace('.', ',')} SM${ahead}`,
  });
}

/** Heading toward the deepest water within about 400 m (16 directions). */
export function deepestNear(w: World, p: Vec2): number {
  let best = 0, bestD = -Infinity;
  for (let k = 0; k < 16; k++) {
    const h = k * 22.5;
    const v = headingVec(h);
    const d = Math.min(depthAt(w.env.seabed, p.x + v.x * 200, p.y + v.y * 200), depthAt(w.env.seabed, p.x + v.x * 400, p.y + v.y * 400));
    if (d > bestD) [best, bestD] = [h, d];
  }
  return best;
}
