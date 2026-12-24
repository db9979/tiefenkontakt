import { CLASSES, isEscort, type ClassId, type Team } from './classes.js';
import { crewOf } from './crew.js';
import { currentAt } from './currents.js';
import { aiHelm, mastRaised, type Ship } from './entities.js';
import { visibility } from './lookout.js';
import { KN, angleDiff, bearing, distance, type Vec2 } from './math.js';
import { sightPenalty } from './met.js';
import { lineOfSight } from './terrain.js';
import type { World } from './world.js';

/**
 * Castaways. A ship that goes down leaves people in boats and rafts, and some in the water. They
 * drift with the current and the wind; in cold water a swimmer lasts an hour at best, a raft holds
 * out longer than the battle. Whoever stops beside them takes them aboard over scrambling nets,
 * friend or foe, and while he lies stopped he is the easiest target of the whole sea. Neutral
 * ships nearby come to help as the law of the sea asks; an AI escort goes only while no boat is
 * known to be about.
 */
export interface Castaways {
  id: string;
  /** Ship they come from. */
  shipId: string;
  name: string;
  team: Team;
  x: number;
  y: number;
  at: number;
  /** People in boats and rafts, and in the water. */
  raft: number;
  swim: number;
  /** Fractions of a person carried over between steps. */
  part?: { swim: number; aboard: number };
  /** Picked up, per rescuing ship. */
  saved: Record<string, number>;
  /** Ship lying alongside now. */
  by?: string;
  lost: number;
}

/** People aboard. */
export const COMPLEMENT: Partial<Record<ClassId, number>> = {
  ssn: 96, ssk: 57, ssc: 22, ssa: 28, ssw: 107, ffg: 190, kor: 65, ffv: 220, ffk: 195, merchant: 32,
  fischer: 18, tanker: 36, container: 27, faehre: 260, schlepper: 14, yacht: 4,
  ddg: 330, aor: 210, trp: 640, msc: 40, srv: 34, ssg: 90, ssd: 9, agi: 60, kreuz: 780, forsch: 48, kuemo: 9, eisbr: 105,
};

/** A ship stopped (kn) this close (m) takes people aboard, this many a minute. */
export const RESCUE_M = 500;
export const RESCUE_KN = 2;
export const RESCUE_PER_MIN = 10;
/** A neutral this near comes to help; an AI escort leaves her station for people this near (m). */
const HELP_M = 12_000;
const ESCORT_HELP_M = 9_000;
/** Rafts and boats are made out by eye at most this far (m, clear day). */
const RAFT_SIGHT_M = 5_000;
/** Share of the wind a raft drifts with. */
const LEEWAY = 0.035;
/** An escort lets this long pass after a sinking before one is detached to pick people up (s): the boat is still there. */
const ESCORT_WAIT_S = 420;

export const peopleOf = (c: Castaways): number => c.raft + c.swim;
export const rescuedBy = (w: World, shipId: string): number => (w.castaways ?? []).reduce((a, c) => a + (c.saved[shipId] ?? 0), 0);

/** Minutes until half the swimmers are gone, by the sea's warmth: about 20 in Arctic winter, two hours in the summer Mediterranean. */
export function swimHalfLifeMin(lat: number | undefined, month: number | undefined): number {
  const l = Math.abs(lat ?? 62);
  const summer = 1 - Math.abs(((month ?? 6) - 8 + 18) % 12 - 6) / 6;
  const water = Math.max(-1, 26 - 0.38 * Math.max(0, l - 25) + 5 * (Math.abs(summer) - 0.5));
  return Math.max(15, 15 + 5 * water);
}

/** A fixed draw per ship, so a sinking does not touch the sim's dice. */
function draw(id: string, seed: number): number {
  let h = 2166136261 ^ seed;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

/** The ship has gone down: who got off. A ship that settled slowly loses few, a sudden end takes half the crew. */
export function abandon(w: World, s: Ship): void {
  const spec = CLASSES[s.cls];
  const crew = COMPLEMENT[s.cls] ?? 0;
  // From a boat lost deep nobody comes up; from one at the surface or at periscope depth some do
  const share = spec.submarine ? (s.depth <= 20 ? 0.35 : 0) : s.founderAt !== undefined ? 0.9 : 0.4 + 0.35 * draw(s.id, w.env.seed ?? 0);
  const n = Math.round(crew * share);
  if (n < 1) return;
  const swim = Math.round(n * (s.founderAt !== undefined ? 0.1 : 0.35));
  (w.castaways ??= []).push({
    id: `C${w.castaways.length + 1}`, shipId: s.id, name: s.name, team: s.team, x: s.pos.x, y: s.pos.y, at: w.time,
    raft: n - swim, swim, saved: {}, lost: crew - n,
  });
  const text = `SCHIFFBRÜCHIGE VON ${s.name.toUpperCase()} · ${n} MENSCHEN IN BOOTEN UND IM WASSER`;
  for (const x of w.ships) {
    if (x.alive && x.playerId && !aiHelm(x) && x.team === s.team && !CLASSES[x.cls].submarine) w.events.push({ kind: 'boat', time: w.time, shipId: x.id, what: 'castaways', text });
  }
}

const stopped = (s: Ship) => s.speed / KN <= RESCUE_KN;

export function stepCastaways(w: World, dt: number): void {
  if (!w.castaways?.length) return;
  const half = swimHalfLifeMin(w.env.lat, w.env.month) * 60;
  const wind = w.env.met?.wind;
  for (const c of w.castaways) {
    if (peopleOf(c) < 1) continue;
    const cur = currentAt(w.env, c, 0, w.time);
    c.x += (cur.x + (wind?.x ?? 0) * LEEWAY) * dt;
    c.y += (cur.y + (wind?.y ?? 0) * LEEWAY) * dt;
    const part = (c.part ??= { swim: 0, aboard: 0 });
    if (c.swim > 0) {
      part.swim += c.swim * (1 - Math.pow(0.5, dt / half));
      while (part.swim >= 1 && c.swim > 0) [part.swim, c.swim, c.lost] = [part.swim - 1, c.swim - 1, c.lost + 1];
    }
    const near = w.ships
      .filter((s) => s.alive && s.depth < 25 && (!CLASSES[s.cls].submarine || s.depth < 1) && stopped(s) && distance(s.pos, c) < RESCUE_M)
      .sort((a, b) => distance(a.pos, c) - distance(b.pos, c));
    const ship = near.find((s) => s.id === c.by) ?? near[0];
    if (!ship) {
      if (peopleOf(c) >= 1) c.by = undefined;
      continue;
    }
    if (c.by !== ship.id) {
      c.by = ship.id;
      w.events.push({ kind: 'boat', time: w.time, shipId: ship.id, what: 'castaways', text: `NEHMEN SCHIFFBRÜCHIGE AUF · ${peopleOf(c)} MENSCHEN · GESTOPPT LIEGEN BLEIBEN` });
    }
    part.aboard += (RESCUE_PER_MIN / 60) * dt;
    while (part.aboard >= 1 && peopleOf(c) >= 1) {
      part.aboard -= 1;
      if (c.swim > 0) c.swim--;
      else c.raft--;
      c.saved[ship.id] = (c.saved[ship.id] ?? 0) + 1;
    }
    if (peopleOf(c) < 1) {
      const crew = crewOf(ship);
      crew.morale = Math.min(1, crew.morale + 0.1);
      w.events.push({ kind: 'boat', time: w.time, shipId: ship.id, what: 'castaways', text: `ALLE AN BORD · ${c.saved[ship.id]} SCHIFFBRÜCHIGE GERETTET` });
    }
  }
}

/** The group this ship should go to: the nearest in reach that no other ship nearer to it is tending. */
export function rescueTarget(w: World, s: Ship, reach: number, minAge = 0, helpers: readonly Ship[] = []): Castaways | undefined {
  return (w.castaways ?? [])
    .filter((c) => peopleOf(c) >= 1 && w.time - c.at >= minAge && (!c.by || c.by === s.id) && distance(s.pos, c) < reach)
    .filter((c) => !helpers.some((h) => h !== s && h.alive && distance(h.pos, c) < distance(s.pos, c)))
    .sort((a, b) => distance(s.pos, a) - distance(s.pos, b))[0];
}

/** Course and speed to come to a stop beside the people. */
export function steerToRescue(s: Ship, at: Vec2, kn: number): void {
  const d = distance(s.pos, at);
  const b = bearing(s.pos, at);
  s.order.heading = d > 60 ? b : s.heading;
  const run = Math.max(0, d - RESCUE_M * 0.5);
  // What she can still lose on the way, with a good margin; turning toward them she keeps steerage way
  const stop = Math.sqrt(2 * 0.7 * CLASSES[s.cls].accel * run) / KN;
  s.order.speedKn = d < RESCUE_M * 0.8 ? 0 : Math.max(Math.abs(angleDiff(s.heading, b)) > 40 ? 4 : 2.5, Math.min(kn, stop));
}

/** A neutral ship near people in distress goes to them (called from the traffic). */
export function neutralToRescue(w: World, s: Ship, kn: number): boolean {
  if (!w.castaways?.length) return false;
  const c = rescueTarget(w, s, HELP_M, 60, w.ships.filter((x) => x.team === 'neutral'));
  if (!c) return false;
  steerToRescue(s, c, kn);
  return true;
}

/** People an AI escort without a contact may be detached for: another escort must stay with the convoy. */
export function escortRescue(w: World, s: Ship): Castaways | undefined {
  if (!w.castaways?.length) return undefined;
  const mates = w.ships.filter((x) => x.alive && x.team === s.team && isEscort(x.cls));
  if (mates.length < 2 || mates.some((m) => m !== s && w.castaways!.some((c) => c.by === m.id && peopleOf(c) >= 1))) return undefined;
  return rescueTarget(w, s, ESCORT_HELP_M, ESCORT_WAIT_S, mates.filter(aiHelm));
}

/** What a ship knows of people adrift. */
export interface CastawayView {
  id: string;
  name: string;
  x: number;
  y: number;
  n: number;
  /** A ship lies alongside: her name, if of the own side or the own ship. */
  by?: string;
  /** In sight now (the 3D view draws the rafts). */
  seen?: boolean;
}

/**
 * FOG OF WAR: the own side's surface ships hear the lifeboat transmitters of their own people;
 * anyone else's have to be in sight, from the bridge or through a raised periscope.
 */
export function castawaysFor(w: World, own: Ship): CastawayView[] | undefined {
  if (!w.castaways?.length) return undefined;
  const sub = CLASSES[own.cls].submarine;
  const reach = RAFT_SIGHT_M * visibility(w.env) * (sub ? 0.6 : 1);
  const looks = !sub || mastRaised(own) || own.depth < 2;
  const dr = own.drErr ?? { x: 0, y: 0 };
  const out: CastawayView[] = [];
  for (const c of w.castaways) {
    const n = peopleOf(c);
    if (n < 1) continue;
    const seen = looks && distance(own.pos, c) + sightPenalty(w.env.met, own.pos, c) < reach && lineOfSight(w.env.seabed, own.pos, sub ? 2 : 15, c, 1);
    if (!seen && (sub || c.team !== own.team)) continue;
    const by = c.by && w.ships.find((s) => s.id === c.by);
    out.push({
      id: c.id, name: c.name, x: Math.round(c.x + dr.x), y: Math.round(c.y + dr.y), n, ...(seen ? { seen } : {}),
      ...(by && (by.team === own.team || seen) ? { by: by.name } : {}),
    });
  }
  return out.length ? out : undefined;
}
