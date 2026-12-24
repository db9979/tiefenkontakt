import {
  CLASSES, Rng, bearing, createShip, headingVec, isEscort,
  type ClassId, type Ship, type SupportClass, type Vec2, type World,
} from '@tk/shared';
import type { MissionId, ScenarioSettings } from './scenario.js';

/**
 * Supporting units the computer brings along, a little different in every match: one valuable ship
 * in the convoy, and helpers on both sides that come in pairs so that neither side gets the better
 * of it (a destroyer against a missile boat, the surveillance ship against the intelligence
 * trawler, a minehunter against a midget boat in shallow water). They never decide the match.
 */

/** Where which helpers fit: the pairs drawn from, and whether the convoy has a valuable ship. */
interface Fit { pairs: Pair[]; value: boolean }
type Pair = 'schlag' | 'horch' | 'kueste';

const PAIRS: Record<Pair, [SupportClass, SupportClass]> = { schlag: ['ddg', 'ssg'], horch: ['srv', 'agi'], kueste: ['msc', 'ssd'] };

const FIT: Partial<Record<MissionId, Fit>> = {
  groenland: { pairs: ['schlag', 'horch'], value: true },
  schelf: { pairs: ['schlag', 'horch', 'kueste'], value: true },
  // The narrows leave no room for a missile's minimum range or a long array
  fjord: { pairs: ['kueste'], value: true },
  eigene: { pairs: ['schlag', 'horch'], value: true },
  // Weapons tight and shadowing: only the watchers
  fuehlung: { pairs: ['horch'], value: true },
};

const NAMES: Record<SupportClass, string> = {
  ddg: 'Zerstörer Falke', aor: 'Versorger Nordmark', trp: 'Transporter Atlantis', msc: 'Minensucher Seestern', srv: 'Horchschiff Triton',
  ssg: 'Projekt 8', ssd: 'Projekt 1', agi: 'Trawler Gidrolog',
};

/** What comes along in this match. */
export function rollSupport(settings: ScenarioSettings, seed: number): { units: SupportClass[]; value?: 'aor' | 'trp' } {
  const fit = settings.support === false || settings.lesson || settings.sandbox || settings.campaign ? undefined : FIT[settings.mission];
  if (!fit) return { units: [] };
  const rng = new Rng((seed ^ 0x3c19) >>> 0);
  const v = rng.next();
  const value = fit.value ? (v < 0.5 ? 'aor' as const : v < 0.85 ? 'trp' as const : undefined) : undefined;
  // One pair in every match, a second one in one match of three
  const left = [...fit.pairs];
  const take = () => left.splice(Math.floor(rng.next() * left.length), 1)[0]!;
  const drawn = [take()];
  if (left.length && rng.next() < 0.35) drawn.push(take());
  return { units: drawn.flatMap((p) => PAIRS[p]), value };
}

/** The convoy ship that is replaced by the valuable one sails in the middle of the second row. */
export function valueSlot(merchants: number): number {
  return merchants >= 6 ? 4 : merchants - 1;
}

export interface Layout {
  /** Convoy route length (m), north from the origin. */
  route: number;
  /** Where the first boat waits (m along the route) and how far off it the pack lies. */
  packY: number;
  spread: number;
  convoyKn: number;
}

/** The helpers at their starting places. */
export function supportShips(units: readonly SupportClass[], l: Layout, seed: number): Ship[] {
  const rng = new Rng((seed ^ 0x91b5) >>> 0);
  const side = rng.next() < 0.5 ? -1 : 1;
  const at: Record<string, { pos: Vec2; heading: number; kn: number; depth?: number }> = {
    ddg: { pos: { x: side * 1500, y: 6000 }, heading: 0, kn: 12 },
    msc: { pos: { x: 0, y: 3500 }, heading: 0, kn: l.convoyKn },
    // Well ahead and off the track: she makes five knots with the array out and the convoy overtakes her
    srv: { pos: { x: side * 7000, y: Math.min(9000, l.route * 0.4) }, heading: 0, kn: 5 },
    // Behind the pack, where its missiles reach the convoy as it comes up to the boats
    ssg: { pos: { x: -side * (l.spread + 3000), y: l.packY + 9000 }, heading: 180, kn: 4, depth: 80 },
    ssd: { pos: { x: side * Math.max(1200, l.spread * 0.6), y: l.packY + 2500 }, heading: 180, kn: 2, depth: 40 },
    agi: { pos: { x: -side * 11_000, y: 5000 }, heading: 0, kn: 9 },
  };
  return units.flatMap((cls) => {
    const p = at[cls];
    if (!p) return [];
    const s = createShip({ id: `x_${cls}`, cls: cls as ClassId, name: NAMES[cls], pos: p.pos, heading: p.heading, speedKn: p.kn, depth: p.depth });
    s.support = s.autoNav = s.ai = true;
    return [s];
  });
}

export const valueName = (cls: 'aor' | 'trp'): string => NAMES[cls];

/** Helpers that fight: an AI captain takes them (the auxiliaries steer by bots/support.ts). */
export function supportCaptains(w: World): string[] {
  return w.ships.filter((s) => s.support && (isEscort(s.cls) || CLASSES[s.cls].submarine)).map((s) => s.id);
}

/** Point `ahead` metres along and `abeam` metres to starboard of the convoy's base course. */
export function offConvoy(w: World, centre: Vec2, ahead: number, abeam: number): Vec2 {
  const c = w.convoy;
  const wp = c?.waypoints[c.wpIndex];
  const course = c?.baseHeading ?? (c && wp ? bearing(c.guide, wp) : 0);
  const f = headingVec(course);
  const r = headingVec(course + 90);
  return { x: centre.x + f.x * ahead + r.x * abeam, y: centre.y + f.y * ahead + r.y * abeam };
}
