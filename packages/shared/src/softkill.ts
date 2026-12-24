import { CLASSES, isEscort, type ClassId, type Team } from './classes.js';
import { weaponsBroken } from './damage.js';
import type { Ship } from './entities.js';
import { angleDiff, bearing, distance, type Vec2 } from './math.js';
import type { World } from './world.js';

/**
 * Soft kill against anti-ship missiles (antiship.ts), from the captain's own decisions:
 * - Chaff ("Düppel"): a cloud of foil beside the ship that a radar seeker takes for a big echo.
 *   Fired before the seeker switches on it draws the round away from the start (distraction);
 *   fired at a round already locked on, it still pulls some of them off (seduction).
 * - Jammer ("Störsender"): hides the own echo from a seeker until it burns through close in, and
 *   makes seduction more likely. It radiates like a radar: every ESM within the horizon hears it.
 * Values are era-plausible game balance.
 */
export const CHAFF_ROUNDS: Partial<Record<ClassId, number>> = { ffg: 6, ffv: 6, ffk: 4, kor: 4, ddg: 6 };
/** Seconds between two salvos, until the cloud has opened, and until it has sunk into the sea. */
export const CHAFF_CYCLE_S = 15;
const BLOOM_S = 4;
const CHAFF_LIFE_S = 150;
/** Radar echo of a fresh cloud, in the seeker's measure (tonnes of ship; a merchant has 12,000). */
const CHAFF_ECHO_T = 16_000;
/** The cloud opens this far off the ship's beam; a locked seeker sees it only this close to its target. */
const CHAFF_OFF_M = 350;
const GATE_M = 900;
/** Some seekers tell a cloud from a ship before they lock on. */
const SEE_THROUGH_P = 0.3;
const SEDUCE_P = 0.35;
const SEDUCE_JAM_P = 0.6;
/** Inside this the seeker sees a jamming ship again. */
export const BURN_THROUGH_M = 4000;

export interface ChaffCloud { id: string; ownerId: string; team: Team; pos: Vec2; at: number }
export interface ChaffState {
  clouds: ChaffCloud[];
  nextId: number;
  fired: Record<string, number>;
  lastShot: Record<string, number>;
}

const chaffOf = (w: World): ChaffState => (w.env.chaff ??= { clouds: [], nextId: 1, fired: {}, lastShot: {} });

export function chaffLeft(w: World, s: Ship): number {
  return Math.max(0, (CHAFF_ROUNDS[s.cls] ?? 0) - (w.env.chaff?.fired[s.id] ?? 0));
}

/**
 * Fire one salvo. With a round in sight the cloud opens across its line of flight, on the side the
 * ship is steaming away from: one that flies through it must not find the ship right behind.
 * Without one it opens abeam to starboard.
 */
export function fireChaff(w: World, s: Ship): true | string {
  if (!CHAFF_ROUNDS[s.cls]) return 'Keine Düppelwerfer an Bord';
  if (!s.alive) return 'Schiff kann nicht feuern';
  if (weaponsBroken(s)) return 'Waffenanlage ausgefallen';
  if (chaffLeft(w, s) <= 0) return 'Keine Düppel mehr';
  const st = chaffOf(w);
  const wait = CHAFF_CYCLE_S - (w.time - (st.lastShot[s.id] ?? -1e9));
  if (wait > 0) return `Düppelwerfer lädt nach, noch ${Math.ceil(wait)} s`;
  st.lastShot[s.id] = w.time;
  st.fired[s.id] = (st.fired[s.id] ?? 0) + 1;
  const threat = incomingAt(w, s)[0];
  const across = threat ? bearing(s.pos, threat.pos) + 90 : s.heading + 90;
  const a = ((threat && Math.abs(angleDiff(s.heading, across)) < 90 ? across + 180 : across) * Math.PI) / 180;
  st.clouds.push({ id: `C${st.nextId++}`, ownerId: s.id, team: s.team, pos: { x: s.pos.x + Math.sin(a) * CHAFF_OFF_M, y: s.pos.y + Math.cos(a) * CHAFF_OFF_M }, at: w.time });
  return true;
}

/** Enemy rounds this ship's side can see coming, nearest first (radar, or by eye close in). */
function incomingAt(w: World, s: Ship): { pos: Vec2; heading: number; r: number }[] {
  return (w.env.ssm?.missiles ?? [])
    .filter((m) => !m.done && m.team !== s.team)
    .map((m) => ({ pos: m.pos, heading: m.heading, r: distance(s.pos, m.pos) }))
    .filter((m) => m.r < (s.radarOn ? 28_000 : 8000))
    .sort((a, b) => a.r - b.r);
}

/** Echo of an open cloud for a seeker (it thins out as it sinks); 0 before and after. */
export function chaffEcho(c: ChaffCloud, time: number): number {
  const age = time - c.at;
  return age < BLOOM_S || age > CHAFF_LIFE_S ? 0 : CHAFF_ECHO_T * (1 - (0.7 * age) / CHAFF_LIFE_S);
}

/** Does the jammer hide this ship from a seeker at this distance? */
export function jamHides(s: Ship, range: number): boolean {
  return !!s.jamOn && range > BURN_THROUGH_M;
}

/** Does a searching seeker take this cloud for a ship? Decided once per round and cloud. */
export function takesChaff(w: World, m: { seen?: string[]; taken?: string[] }, id: string): boolean {
  if (m.taken?.includes(id)) return true;
  if (m.seen?.includes(id)) return false;
  const fooled = w.rng.next() >= SEE_THROUGH_P;
  (fooled ? (m.taken ??= []) : (m.seen ??= [])).push(id);
  return fooled;
}

/** A locked seeker meets a new cloud beside its target: does it change over? One chance per cloud. */
export function seducedBy(w: World, m: { pos: Vec2; heading: number; seen?: string[] }, target: Ship): ChaffCloud | undefined {
  for (const c of w.env.chaff?.clouds ?? []) {
    if (m.seen?.includes(c.id) || !chaffEcho(c, w.time) || distance(c.pos, target.pos) > GATE_M) continue;
    if (Math.abs(angleDiff(m.heading, bearing(m.pos, c.pos))) > 20) continue;
    (m.seen ??= []).push(c.id);
    if (w.rng.next() < (target.jamOn ? SEDUCE_JAM_P : SEDUCE_P)) return c;
  }
  return undefined;
}

export function stepChaff(w: World): void {
  const st = w.env.chaff;
  if (st?.clouds.length) st.clouds = st.clouds.filter((c) => w.time - c.at < CHAFF_LIFE_S);
}

/** An AI escort's drill: rounds flying at it within reach: jammer on, a cloud before the seeker opens, another when that one thins out. */
export function drillSoftKill(w: World, s: Ship): void {
  if (!isEscort(s.cls) || !CHAFF_ROUNDS[s.cls]) return;
  const near = incomingAt(w, s).find((m) => m.r < 14_000 && Math.abs(angleDiff(m.heading, bearing(m.pos, s.pos))) < 25);
  s.jamOn = near ? true : undefined;
  if (near && !(w.env.chaff?.clouds ?? []).some((c) => c.ownerId === s.id && w.time - c.at < 45)) fireChaff(w, s);
}

export interface SoftKillView {
  /** Own launchers; missing on ships without any. */
  left?: number;
  readyInS?: number;
  jam?: boolean;
  clouds: { id: string; x: number; y: number; ageS: number; team: boolean }[];
}

/** Own launchers and the clouds a surface ship sees around it. */
export function softKillFor(w: World, own: Ship): SoftKillView | undefined {
  if (CLASSES[own.cls].submarine) return undefined;
  const st = w.env.chaff;
  const clouds = (st?.clouds ?? [])
    .filter((c) => distance(c.pos, own.pos) < (own.radarOn || c.team === own.team ? 25_000 : 8000))
    .map((c) => ({ id: c.id, x: Math.round(c.pos.x), y: Math.round(c.pos.y), ageS: Math.round(w.time - c.at), team: c.team === own.team }));
  if (!CHAFF_ROUNDS[own.cls]) return clouds.length ? { clouds } : undefined;
  return { left: chaffLeft(w, own), readyInS: Math.max(0, Math.ceil(CHAFF_CYCLE_S - (w.time - (st?.lastShot[own.id] ?? -1e9)))), jam: own.jamOn || undefined, clouds };
}
