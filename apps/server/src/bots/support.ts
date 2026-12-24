import {
  CLASSES, KN, MINE_AVOID_MAX_KN, SIM_DT, SSM_LAUNCH_DEPTH, SSM_SPECS, angleDiff, bearing, clamp, convoySpeedKn, distance, fireSsm, headingVec, isConvoyShip,
  ssmLeft, targetPosAt, type ContactTrack, type Ship, type Vec2, type World,
} from '@tk/shared';
import { isFriendly, traceShot, votedPeek, type BotMemory } from './common.js';
import { aimFouled, neutralsKnown } from './clearance.js';
import { convoyEstimate } from './convoy-estimate.js';
import { offConvoy } from '../support.js';

/** The auxiliaries of both sides (they have no captain in the BotCrew) and the missile boat's attack. */

/** The auxiliaries think this often (s). */
const THINK_S = 10;
/** The trawler keeps this far off the convoy (m) and reports it this often (s). */
export const TAIL_M = 11_000;
export const TAIL_REPORT_S = 900;
/** She holds contact out to this range (m): radar and her listening gear. */
const TAIL_SEES_M = 28_000;
/** Minehunter ahead of the convoy (m). */
const SWEEP_M = 3500;

/** Steer for a moving station: faster when behind, slower when ahead of it. */
function keep(s: Ship, at: Vec2, course: number, baseKn: number, maxKn: number): void {
  const d = distance(s.pos, at);
  const f = headingVec(course);
  const aim = d > 1500 ? at : { x: at.x + f.x * 2000, y: at.y + f.y * 2000 };
  s.order.heading = bearing(s.pos, aim);
  const along = (at.x - s.pos.x) * f.x + (at.y - s.pos.y) * f.y;
  // Off to the side of the station by more than that: full speed whatever the along-track error
  s.order.speedKn = clamp(d > 4000 ? maxKn : baseKn + along / 300, 3, maxKn);
  if (Math.abs(angleDiff(s.heading, s.order.heading)) > 90) s.order.speedKn = Math.min(s.order.speedKn, 8);
}

export function stepAuxiliaries(w: World): void {
  if (Math.floor(w.time / THINK_S) === Math.floor((w.time - SIM_DT) / THINK_S)) return;
  const aux = w.ships.filter((s) => s.support && s.alive && !CLASSES[s.cls].submarine);
  if (!aux.length) return;
  const convoy = w.ships.filter((s) => s.alive && isConvoyShip(s) && s.founderAt === undefined);
  if (!convoy.length) return;
  const centre = { x: convoy.reduce((a, s) => a + s.pos.x, 0) / convoy.length, y: convoy.reduce((a, s) => a + s.pos.y, 0) / convoy.length };
  const course = w.convoy?.baseHeading ?? w.convoy?.guideHeading ?? 0;
  const kn = w.convoy ? convoySpeedKn(w.convoy) : 0;
  for (const s of aux) {
    if (s.cls === 'msc') {
      keep(s, offConvoy(w, centre, SWEEP_M, 0), course, kn, Math.min(MINE_AVOID_MAX_KN, CLASSES.msc.maxSpeedKn));
      s.mineAvoid = true;
    } else if (s.cls === 'srv') {
      // Slow and straight on the convoy's course: the long array only hears when it is steady
      s.order.heading = course;
      s.order.speedKn = 5;
      s.towedOrder = CLASSES.srv.towed!.maxLength;
    } else if (s.cls === 'agi') tail(w, s, centre, course, kn);
  }
}

/** The intelligence trawler hangs on the convoy's quarter and reports it to fleet command. */
function tail(w: World, s: Ship, centre: Vec2, course: number, kn: number): void {
  const f = headingVec(course + 90);
  const side = (s.pos.x - centre.x) * f.x + (s.pos.y - centre.y) * f.y >= 0 ? 1 : -1;
  keep(s, offConvoy(w, centre, -3000, side * TAIL_M), course, kn, CLASSES.agi.maxSpeedKn);
  s.radarOn = true;
  if (distance(s.pos, centre) > TAIL_SEES_M || w.time < TAIL_REPORT_S) return;
  if (Math.floor(w.time / TAIL_REPORT_S) === Math.floor((w.time - THINK_S) / TAIL_REPORT_S)) return;
  w.events.push({ kind: 'recon', by: 'agi', time: w.time, x: centre.x, y: centre.y, course: Math.round(course), speedKn: Math.round(kn) });
}

/** Between two salvos the missile boat clears off for this long (s). */
const SALVO_GAP_S = 900;
const SALVO = 2;
/** Neutral traffic nearer to the aim point than this forbids the shot (m). */
const NEUTRAL_CLEAR_M = 6000;

/** Where the missile boat believes a target is: her own plot, else the reported convoy. */
function aimPoint(w: World, m: BotMemory, s: Ship, tracks: readonly ContactTrack[]): { at: Vec2; basis: 'tma' | 'recon' } | undefined {
  let best: { at: Vec2; q: number } | undefined;
  for (const t of tracks) {
    const sol = m.sols[t.label];
    if (!sol || sol.q < 60 || w.time - sol.at > 180 || w.time - t.lastSeen > 120) continue;
    if (votedPeek(m, t) !== 'merchant' || isFriendly(w, s, t, m)) continue;
    if (!best || sol.q > best.q) best = { at: targetPosAt(sol.sol, w.time), q: sol.q };
  }
  if (best) return { at: best.at, basis: 'tma' };
  const at = convoyEstimate(w, m, s, tracks);
  return at && { at, basis: 'recon' };
}

/**
 * The missile boat's attack: from launch depth, two rounds at what she has plotted (or been told),
 * then she clears off. True while the attack has the helm.
 */
export function missileAttack(w: World, m: BotMemory, s: Ship, threatNear: boolean): boolean {
  const spec = SSM_SPECS[s.cls];
  const left = spec ? ssmLeft(w, s) : 0;
  if (!spec || left <= 0 || threatNear || w.env.weaponsTight === s.team) return false;
  const last = w.env.ssm?.lastShot[s.id];
  const midSalvo = left % SALVO !== 0;
  if (!midSalvo && last !== undefined && w.time - last < SALVO_GAP_S) return false;
  const aim = aimPoint(w, m, s, w.books.get(s.id)?.tracks() ?? []);
  if (!aim) return false;
  const r = distance(s.pos, aim.at);
  if (r < spec.minRange || r > spec.maxRange * 0.7) return false;
  if (aimFouled(neutralsKnown(w, m, s), aim.at, NEUTRAL_CLEAR_M)) return false;
  s.order.depth = SSM_LAUNCH_DEPTH - 10;
  s.order.speedKn = Math.min(s.order.speedKn, 5);
  if (s.depth > SSM_LAUNCH_DEPTH || s.speed / KN > 7) return true;
  // A little short, so that the seeker opens on the near side of the formation
  const back = headingVec(bearing(aim.at, s.pos));
  if (fireSsm(w, s, { x: aim.at.x + back.x * 1500, y: aim.at.y + back.y * 1500 }) === true) {
    traceShot({ t: w.time, shooter: s.id, team: s.team, weapon: 'ssm', basis: aim.basis === 'tma' ? 'tma' : 'recon', range: r });
    if (ssmLeft(w, s) % SALVO === 0) {
      // The launch was heard far around: turn away and go deep
      s.order.heading = bearing(aim.at, s.pos);
      s.order.speedKn = 10;
      s.order.depth = 200;
      m.evadeUntil = w.time + 240;
    }
  }
  return true;
}
