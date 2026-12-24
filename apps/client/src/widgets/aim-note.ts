import { angleDiff, bearing, distance, targetPosAt, type AimNote, type ClientMsg } from '@tk/shared';
import { net } from '../net.js';
import { store } from '../store.js';
import { lastFix } from './contact-pos.js';

/**
 * With every shot goes what the crew assumed about its target (contact, range, speed), so the
 * debrief can set it beside the truth. All shots leave through net.send, whichever station,
 * menu or key fired them. The server uses it for nothing else.
 */

/** A shot this far off the selected contact's bearing was meant for something else (deg). */
const LEAD_MAX = 60;
const AIMED_MAX = 20;

export function aimNote(heading: number, range?: number): AimNote | undefined {
  const s = store.snap;
  const c = store.selectedContact();
  if (!s || !c) return undefined;
  const sol = store.solutions.get(c.label);
  const at = sol && targetPosAt(sol, s.time);
  const fix = lastFix(c, s);
  // Boats fire on their solution, surface ships on a fresh fix first (as their weapon stations do)
  const p = s.own.nav ? at ?? fix?.pos : fix?.pos ?? at;
  const b = p ? bearing(s.own, p) : c.bearing;
  if (Math.abs(angleDiff(b, heading)) > (range === undefined ? LEAD_MAX : AIMED_MAX)) return undefined;
  const r = range ?? (p && distance(s.own, p));
  return { label: c.label, ...(r !== undefined ? { range: Math.round(r) } : {}), ...(sol && p === at ? { kn: Math.round(sol.speedKn * 10) / 10 } : {}) };
}

export function withAim(m: ClientMsg): ClientMsg {
  try {
    if (m.t === 'fire') return { ...m, aim: aimNote(m.heading) };
    if (m.t === 'rocket' || m.t === 'ssm') return { ...m, aim: aimNote(m.bearing, m.range) };
  } catch {
    // Never in the way of the shot itself
  }
  return m;
}

net.annotate = withAim;
