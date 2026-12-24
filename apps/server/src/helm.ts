import type { PlayerSlot, Ship } from '@tk/shared';
import type { PlayableClass, ScenarioSettings } from './scenario.js';

/**
 * Who steers which ship. One rule: the AI has the helm exactly while no human is aboard. That
 * covers the ships that fill up the sides at the start, ships whose captain has left or lost the
 * link, and hands the helm over when somebody comes aboard a running match.
 */

type Side = 'west' | 'east';

/** A lost link keeps the helm this many ticks (60 s) before the AI takes over. */
export const AWAY_TICKS = 600;
/** Each side sails with at least this many ships (the duel: as many as the larger side). */
const SIDE_MIN = 2;

/** AI captains so both sides sail with the same number of ships, at least two (scenario.ts places them). */
export function fillSlots(slots: PlayerSlot[], settings: Pick<ScenarioSettings, 'fillBots' | 'mission' | 'campaign'>): PlayerSlot[] {
  if (!settings.fillBots) return [];
  const duel = settings.mission === 'duell';
  const captains = (team: Side) => slots.filter((s) => s.team === team && !s.crewOf);
  const target = Math.max(duel ? 1 : SIDE_MIN, captains('west').length, captains('east').length);
  const out: PlayerSlot[] = [];
  for (const team of ['east', 'west'] as const) {
    const own = captains(team);
    // The campaign's difficulty rests on the player sailing alone: only an empty side gets AI ships
    const want = !settings.campaign ? target - own.length : own.length ? 0 : team === 'east' ? 2 : 1;
    let nuclear = own.filter((s) => s.cls === 'ssn').length;
    let others = own.length - nuclear;
    for (let i = 1; i <= want; i++) {
      // The pack mixes quiet diesel boats and fast nuclear ones; the duel's hunters are nuclear
      const cls: PlayableClass = team === 'west' ? (duel ? 'ssn' : 'ffg') : nuclear < others ? 'ssn' : 'ssk';
      if (cls === 'ssn') nuclear++;
      else others++;
      out.push({ playerId: 'bot-' + team[0] + i, callsign: `${team === 'west' ? 'KI-Geleit' : 'KI-Wolf'}-${i}`, team, cls, ready: true, bot: true });
    }
  }
  return out;
}

/** The captain whose AI-steered ship a newcomer to a running match may take: ships of the fleet's own AI first. */
export function freeSeat(slots: PlayerSlot[], team: Side, aiSteers: (captainId: string) => Ship | undefined): PlayerSlot | undefined {
  const free = slots.filter((s) => s.team === team && !s.crewOf && aiSteers(s.playerId)?.alive);
  return free.find((s) => s.bot) ?? free[0];
}
