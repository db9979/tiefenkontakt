import { CLASSES, KN, depthAt, distance, isConvoyShip, stepWorld, type Debrief, type PlayerSlot, type Ship, type World } from '@tk/shared';
import { supportCaptains } from './support.js';
import { BotCrew, type RoleSkills } from './bots/index.js';
import { Recorder } from './recorder.js';
import { evaluate, computeScore, type MatchResult } from './rules.js';
import { DEFAULT_SETTINGS, allowedClasses, buildScenario, fixSeaTime, simTimeLimit, type MissionId, type PlayableClass, type ScenarioSettings } from './scenario.js';
import { resolveLobby } from './variation.js';

/** Bot-vs-bot matches without a server: used by the arena script and by replay series. */

export interface ArenaSetup {
  mission: MissionId;
  timeOfDay: ScenarioSettings['timeOfDay'];
  botSkill: ScenarioSettings['botSkill'];
  /** One role at another level than botSkill (the arena measures a level against NORMAL). */
  roles?: RoleSkills;
  west: PlayableClass[];
  east: PlayableClass[];
  timeLimitMin: number;
  /** Supporting units (default: as in the lobby, on). */
  support?: boolean;
  /** Per-match variation (default: as in the lobby, leicht). */
  variation?: ScenarioSettings['variation'];
  /** Sea area (default: the mission's home area). */
  area?: ScenarioSettings['area'];
  season?: ScenarioSettings['season'];
  /** Time scale the lobby would have set (default 1×): the sea time is timeLimitMin × scale. */
  timeScale?: number;
  /** Sea state 1–6 as set in the lobby (default 3; the variation may still shift it by a step). */
  seaState?: number;
  /** Weather as set in the lobby (stabil keeps the sea state from drifting during the match). */
  weather?: ScenarioSettings['weather'];
}

export const DEFAULT_ARENA: ArenaSetup = { mission: 'groenland', timeOfDay: 'tag', botSkill: 'normal', west: ['ffg', 'ffg'], east: ['ssk', 'ssn'], timeLimitMin: 40 };

export function arenaSlots(setup: ArenaSetup): PlayerSlot[] {
  const mk = (team: 'west' | 'east', cls: PlayableClass, i: number): PlayerSlot => ({
    playerId: `bot-${team[0]}${i + 1}`, callsign: `${team === 'west' ? 'W' : 'O'}${i + 1}`, team, cls, ready: true, bot: true,
  });
  return [...setup.west.map((c, i) => mk('west', c, i)), ...setup.east.map((c, i) => mk('east', c, i))];
}

/** Check a setup (classes fit the mission and sides, sizes are sane). */
export function validSetup(s: ArenaSetup): string | undefined {
  if (s.west.length < 1 || s.east.length < 1 || s.west.length > 3 || s.east.length > 3) return '1–3 Schiffe je Seite';
  if (!s.west.every((c) => allowedClasses(s.mission, 'west').includes(c))) return 'Klasse passt nicht zum Westbund';
  if (!s.east.every((c) => allowedClasses(s.mission, 'east').includes(c))) return 'Klasse passt nicht zum Ostpakt';
  return undefined;
}

/** Seamanship and safety of the AI captains: whom they hit, where they ran aground, how long they lay stopped. */
export interface ArenaSafety {
  /** Weapon hits on neutral traffic, and on the own side, per firing side (own mines apart). */
  neutralHits: { west: number; east: number };
  friendlyHits: { west: number; east: number };
  /** Mines of a side that went off under a neutral or a ship of its own. */
  mineHits: { west: number; east: number };
  /** Groundings (warships and boats) per side. */
  groundings: { west: number; east: number };
  /** Sea minutes each warship lay stopped (surface ships below 0.5 kn) or in water too shallow for her. */
  ships: Record<string, { cls: string; stoppedMin: number; agroundMin: number }>;
}

/** Below this a surface warship counts as stopped (kn). */
const STOPPED_KN = 0.5;

export interface ArenaGameResult {
  seed: number;
  winner: 'west' | 'east';
  reason: string;
  minutes: number;
  sunkTons: number;
  merchantsSunk: number;
  subsLost: number;
  escortsLost: number;
  torpedoes: number;
  /** True range (m) at which each side first detected each enemy unit. */
  detect: { west: number[]; east: number[] };
  safety: ArenaSafety;
}

/** One bot match, stepped in slices by the caller. */
export class ArenaGame {
  readonly world: World;
  readonly settings: ScenarioSettings;
  private crew: BotCrew;
  private recorder?: Recorder;
  private limit: number;
  private seen = new Set<string>();
  private detect = { west: [] as number[], east: [] as number[] };
  private idle = new Map<string, { stopped: number; aground: number }>();
  /** Side of every ship seen (neutral traffic leaves the world again when it is far off). */
  private sides = new Map<string, Ship['team']>();
  result?: MatchResult;

  constructor(readonly setup: ArenaSetup, readonly seed: number, record = false) {
    this.settings = fixSeaTime(resolveLobby({
      ...DEFAULT_SETTINGS, mission: setup.mission, timeOfDay: setup.timeOfDay, botSkill: setup.botSkill, timeLimitMin: setup.timeLimitMin,
      timeScale: setup.timeScale ?? DEFAULT_SETTINGS.timeScale,
      seaState: setup.seaState ?? DEFAULT_SETTINGS.seaState, weather: setup.weather ?? DEFAULT_SETTINGS.weather,
      support: setup.support ?? DEFAULT_SETTINGS.support,
      variation: setup.variation ?? DEFAULT_SETTINGS.variation, area: setup.area, season: setup.season,
    }, seed));
    const slots = arenaSlots(setup);
    this.world = buildScenario(slots, this.settings, seed);
    this.crew = new BotCrew(setup.botSkill, setup.roles);
    for (const s of slots) this.crew.add(`p_${s.playerId}`);
    for (const id of supportCaptains(this.world)) this.crew.add(id);
    this.limit = simTimeLimit(this.settings);
    if (record) this.recorder = new Recorder();
  }

  /** Advance up to n sim ticks; true once the match is decided. */
  step(n: number): boolean {
    const w = this.world;
    for (let i = 0; i < n && !this.result; i++) {
      stepWorld(w);
      this.recorder?.step(w);
      this.crew.step(w);
      if (Math.round(w.time * 10) % 10 === 0) {
        this.sampleDetections();
        this.sampleIdle();
      }
      this.result = evaluate(w, this.limit, this.settings.mission);
    }
    return !!this.result;
  }

  /** Note the true range when an observer first holds a track on an enemy unit. */
  private sampleDetections(): void {
    const w = this.world;
    for (const obs of w.ships) {
      if (!obs.alive || !obs.id.startsWith('p_') || obs.team === 'neutral') continue;
      for (const [tid] of w.books.get(obs.id)?.entries() ?? []) {
        const key = `${obs.id}>${tid}`;
        if (this.seen.has(key)) continue;
        const tgt = w.ships.find((s) => s.id === tid);
        if (!tgt || tgt.team === obs.team || tgt.team === 'neutral' || isConvoyShip(tgt)) continue;
        this.seen.add(key);
        this.detect[obs.team].push(Math.round(distance(obs.pos, tgt.pos)));
      }
    }
  }

  /** Once a second: which warships lie stopped or aground. */
  private sampleIdle(): void {
    const w = this.world;
    for (const s of w.ships) {
      this.sides.set(s.id, s.team);
      if (!s.alive || !s.id.startsWith('p_')) continue;
      const sub = CLASSES[s.cls].submarine;
      const i = this.idle.get(s.id) ?? { stopped: 0, aground: 0 };
      if (!sub && Math.abs(s.speed) / KN < STOPPED_KN) i.stopped++;
      if (w.env.seabed && depthAt(w.env.seabed, s.pos.x, s.pos.y) < CLASSES[s.cls].draft + 1) i.aground++;
      this.idle.set(s.id, i);
    }
  }

  private safety(): ArenaSafety {
    const w = this.world;
    const out: ArenaSafety = {
      neutralHits: { west: 0, east: 0 }, friendlyHits: { west: 0, east: 0 }, mineHits: { west: 0, east: 0 }, groundings: { west: 0, east: 0 }, ships: {},
    };
    const side = (id?: string) => this.sides.get(id ?? '');
    // A mine's hit is logged right after its detonation, at the same time on the same ship
    const mined = new Set<string>();
    for (const e of w.events) {
      if (e.kind === 'mine' && e.what === 'detonated') mined.add(`${e.time}:${e.shipId}`);
      else if (e.kind === 'grounded') {
        const t = side(e.shipId);
        if (e.shipId.startsWith('p_') && t && t !== 'neutral') out.groundings[t]++;
      } else if (e.kind === 'hit') {
        const by = side(e.byId);
        const victim = side(e.shipId);
        if (by === undefined || by === 'neutral' || (victim !== 'neutral' && victim !== by)) continue;
        const kind = mined.has(`${e.time}:${e.shipId}`) ? 'mineHits' : victim === 'neutral' ? 'neutralHits' : 'friendlyHits';
        out[kind][by]++;
      }
    }
    for (const [id, i] of this.idle) out.ships[id] = { cls: w.ships.find((s) => s.id === id)?.cls ?? '?', stoppedMin: Math.round(i.stopped / 6) / 10, agroundMin: Math.round(i.aground / 6) / 10 };
    return out;
  }

  summary(): ArenaGameResult {
    const w = this.world;
    const r = this.result ?? { winner: 'west', reason: 'nicht beendet' };
    return {
      seed: this.seed, winner: r.winner, reason: r.reason, minutes: Math.round(w.time / 60),
      sunkTons: computeScore(w).sunkTons,
      merchantsSunk: w.ships.filter((s) => isConvoyShip(s) && !s.alive).length,
      subsLost: w.ships.filter((s) => s.id.startsWith('p_') && CLASSES[s.cls].submarine && s.team === 'east' && !s.alive).length,
      escortsLost: w.ships.filter((s) => s.id.startsWith('p_') && s.team === 'west' && !s.alive).length,
      torpedoes: w.events.filter((e) => e.kind === 'weapon' && e.what === 'torpedo').length,
      detect: { west: [...this.detect.west], east: [...this.detect.east] },
      safety: this.safety(),
    };
  }

  /** The full replay (truth) for the debrief viewer; only when recording was on. */
  debrief(): Debrief | undefined {
    if (!this.recorder || !this.result) return undefined;
    return this.recorder.debrief(this.world, arenaSlots(this.setup), this.result);
  }
}
