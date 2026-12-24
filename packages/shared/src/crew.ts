import { CLASSES } from './classes.js';
import type { Ship } from './entities.js';

/**
 * The people aboard: watches wear them down, battle stations sharpen them for a while and
 * exhaust them, morale follows success and losses, hits wound people and empty posts slow
 * the boat. Silent running ("Ruhe im Boot") quiets the boat but slows repairs and reloads.
 * Bad air (CO2/O2) in a closed-up diesel boat drags everything down.
 */

export interface CrewState {
  /** 0 fresh … 1 exhausted. */
  fatigue: number;
  /** 0 broken … 1 elated. */
  morale: number;
  wounded: number;
  battle: boolean;
  /** Last alarm (sim time) while battle stations are up because the crew called them itself; unset when the captain ordered them. */
  alarmAt?: number;
  silent: boolean;
  /** Experience of a campaign crew, 0 green … 1 veteran (absent = ordinary crew). */
  xp?: number;
}

/** Air in a non-nuclear boat (nuclear boats make their own oxygen and scrub CO2 indefinitely). */
export interface AtmoState {
  co2: number; // %
  o2: number; // %
  scrubbers: number; // CO2 absorbent sets left
  candles: number; // oxygen candles left
}

export function crewOf(s: Ship): CrewState {
  return (s.crew ??= { fatigue: 0.1, morale: 0.7, wounded: 0, battle: false, silent: false });
}

/** Diesel and coastal boats track their air; nuclear boats and surface ships don't need to. */
export function needsAir(s: Ship): boolean {
  return !!CLASSES[s.cls].battery;
}

export function airOf(s: Ship): AtmoState | undefined {
  if (!needsAir(s)) return undefined;
  return (s.air ??= { co2: 0.1, o2: 20.9, scrubbers: 8, candles: 8 });
}

export const BAD_CO2 = 3;
export const BAD_O2 = 18;

/**
 * Overall crew performance factor (≈0.55 … 1.1): applied to sonar detection, repairs
 * and reloading. Battle stations +10 %, fatigue up to −30 %, morale ±10 %, wounded −3 % each,
 * foul air −15 %.
 */
export function crewPerformance(s: Ship): number {
  const c = s.crew;
  if (!c) return 1;
  let p = (c.battle ? 1.1 : 1) * (1 - 0.3 * c.fatigue) * (0.9 + 0.2 * (c.morale - 0.5)) * (1 - Math.min(0.3, 0.03 * c.wounded));
  const a = s.air;
  if (a && (a.co2 > BAD_CO2 || a.o2 < BAD_O2)) p *= 0.85;
  return Math.max(0.5, Math.min(1.12, p));
}

/** Experience bonuses (small and capped): sonar up to +1 dB, repairs and reloads up to +15 %, mishaps up to −50 %. */
export const XP_SONAR_DB = 1;
export const XP_WORK = 0.15;
export const XP_MISHAP = 0.5;
const xpOf = (s: Ship): number => Math.max(0, Math.min(1, s.crew?.xp ?? 0));

/** Sonar operators' effectiveness in dB of signal excess. */
export function crewSonarDb(s: Ship): number {
  return 10 * Math.log10(crewPerformance(s)) + XP_SONAR_DB * xpOf(s);
}

/** Repairs and reloads: crew performance, halved under silent running (no hammering). */
export function crewWorkRate(s: Ship): number {
  return crewPerformance(s) * (s.crew?.silent ? 0.5 : 1) * (1 + XP_WORK * xpOf(s));
}

/** Chance that an experienced crew catches a mechanical mishap before it happens (0 … 0.5). */
export function crewAvertsMishap(s: Ship): number {
  return XP_MISHAP * xpOf(s);
}

/** Radiated noise change from the crew's conduct: silent running −3 dB, trim pumps +3 dB, blowing tanks +25 dB. */
export function crewNoiseDb(s: Ship): number {
  let db = s.crew?.silent ? -3 : 0;
  if (Math.abs(s.trim ?? 0) > 0.2) db += 3;
  if (s.blowing) db += 25;
  if (s.snagged) db += 15;
  return db;
}
