import {
  KN, PICTURE_SENSORS, aiHelm, angleDiff, distance,
  type AimNote, type ClassChoice, type ClassId, type ContactTrack, type PicturePoint, type PictureShot, type PlayerSlot, type Ship, type ShipPicture, type World,
} from '@tk/shared';
import { datalinkMates, hasDatalink } from './snapshot.js';

/**
 * What each crew knew, recorded for the debrief: the contacts it held on enemy units, what it
 * classified them as, and what it assumed when it fired. Sampled with the recorder's frames and
 * written only when something changed. FOG OF WAR: it holds true ids, so it leaves the server
 * only inside a debrief, cut off like the truth itself while the match runs (cutPicture).
 */
export type PictureState = Record<string, ShipPicture>;

/** A sensor (or range) counts as held this long after its last measurement: contacts come and go by the second. */
const FRESH_S = 60;
/** Books are compared this often (sim s; contacts are measured every second, a debrief needs far less). */
const SAMPLE_S = 30;
/** A new state is written when the bearing moved this far (deg) or the range by this share. */
const BRG_STEP = 3;
const RANGE_STEP = 0.15;

/** A human aboard: also on a ship that began with the AI (a late joiner, a sunk player taken aboard). */
const isHuman = (s: Ship) => s.id.startsWith('p_') && !aiHelm(s);

/** Ships whose books are recorded: those with a human aboard (once begun, to the end), and the mates whose tracks they see over the datalink. */
function observers(w: World, s: PictureState): Ship[] {
  const linked = new Set(w.ships.filter((x) => isHuman(x) && hasDatalink(x)).map((x) => x.team));
  return w.ships.filter((x) => x.team !== 'neutral' && (isHuman(x) || !!s[x.id] || (hasDatalink(x) && linked.has(x.team))));
}

/** The state of a track now, or undefined when nothing holds it any more. */
function stateOf(tr: ContactTrack, now: number): PicturePoint | undefined {
  if (now - tr.lastSeen > FRESH_S) return undefined;
  let mask = 0;
  PICTURE_SENSORS.forEach((k, i) => {
    const at = tr.seenBy?.[k];
    if (at !== undefined && now - at <= FRESH_S) mask |= 1 << i;
  });
  const ranged = tr.range !== undefined && tr.rangeAt !== undefined && now - tr.rangeAt <= FRESH_S;
  // A periscope range is negative here: a Profi player is never told it (finishPicture)
  const r = ranged ? Math.max(1, Math.round(tr.range! / 50)) * 50 * (tr.rangeBy === 'periscope' ? -1 : 1) : 0;
  const p: PicturePoint = [Math.round(now), Math.round(tr.bearing) % 360, r, mask];
  const away = tr.originX !== undefined && tr.originY !== undefined;
  if (tr.bearingAlt !== undefined || away) p.push(tr.bearingAlt === undefined ? -1 : Math.round(tr.bearingAlt) % 360);
  if (away) p.push(Math.round(tr.originX!), Math.round(tr.originY!));
  return p;
}

const ALT = 4;
function changed(a: PicturePoint, b: PicturePoint): boolean {
  if (a.length !== b.length || a[3] !== b[3] || a[5] !== b[5] || a[6] !== b[6]) return true;
  if (Math.sign(a[2]!) !== Math.sign(b[2]!) || Math.abs(a[2]! - b[2]!) > Math.abs(a[2]!) * RANGE_STEP) return true;
  const alt = (p: PicturePoint) => p[ALT] ?? -1;
  if ((alt(a) < 0) !== (alt(b) < 0) || (alt(a) >= 0 && Math.abs(angleDiff(alt(a), alt(b))) >= BRG_STEP)) return true;
  return Math.abs(angleDiff(a[1]!, b[1]!)) >= BRG_STEP;
}

/** One sample of every observer's book. */
export function samplePicture(w: World, s: PictureState): void {
  drainShots(w, s);
  // Called every 15 s: every other time is enough (told by the clock, so a restored match goes on the same)
  if (Math.round(w.time) % SAMPLE_S >= SAMPLE_S / 2) return;
  const byId = new Map(w.ships.map((x) => [x.id, x]));
  for (const obs of observers(w, s)) {
    // A crew that never held anything still has a record: it says so
    const pic = isHuman(obs) ? (s[obs.id] ??= { c: [] }) : s[obs.id];
    const held = new Set<ShipPicture['c'][number]>();
    if (obs.alive) for (const [tid, tr] of w.books.get(obs.id)?.entries() ?? []) {
      const t = byId.get(tid);
      if (!t || t.team === obs.team || t.team === 'neutral') continue;
      const p = stateOf(tr, w.time);
      if (!p) continue;
      const list = (s[obs.id] ??= { c: [] }).c;
      let c = list.find((x) => x[0] === tid && x[1] === tr.label);
      if (!c) list.push((c = [tid, tr.label, []]));
      if (tr.idAt !== undefined && c[3] === undefined) c[3] = Math.round(tr.idAt);
      held.add(c);
      const last = c[2][c[2].length - 1];
      if (!last || last.length === 1 || changed(last, p)) c[2].push(p);
    }
    for (const c of pic?.c ?? []) if (!held.has(c) && c[2][c[2].length - 1]?.length !== 1) c[2].push([Math.round(w.time)]);
  }
}

/** The true target behind a contact: a ship, or what it was instead; undefined when that teaches nothing. */
function trueTarget(w: World, id: string): string | undefined {
  if (w.ships.some((s) => s.id === id)) return id;
  if (/^D\d+$/.test(id)) return '#decoy';
  if (/^K\d+$/.test(id)) return '#knuckle';
  if (/^W\d+$/.test(id)) return '#bio';
  if (/^R\d+_\d+$/.test(id)) return '#rock';
  if (/^T\d+$/.test(id)) return '#torpedo';
  return undefined;
}

/** A classification made (or taken back: 'unknown') aboard a ship. */
export function notePictureMark(w: World, s: PictureState, shipId: string, targetId: string, label: string, choice: ClassChoice, cls?: ClassId): void {
  const by = w.ships.find((x) => x.id === shipId);
  const id = by && isHuman(by) ? trueTarget(w, targetId) : undefined;
  if (!id) return;
  ((s[shipId] ??= { c: [] }).m ??= []).push(cls ? [Math.round(w.time), id, label, choice, cls] : [Math.round(w.time), id, label, choice]);
}

/** Shots noted since the recorder last looked (orders arrive between its steps). */
const noted = new WeakMap<World, { shipId: string; shot: PictureShot }[]>();

/** A shot went off: keep what the crew assumed beside the truth of that moment. */
export function noteShot(w: World, ship: Ship, what: PictureShot['what'], aim: AimNote | undefined): void {
  if (!aim || !isHuman(ship)) return;
  const link = /^L(\d+)-(.+)$/.exec(aim.label);
  const owner = link ? datalinkMates(w, ship)[Number(link[1]) - 1] : ship;
  const tid = owner && w.books.get(owner.id)?.targetIdOf(link ? link[2]! : aim.label);
  const id = tid === undefined ? undefined : trueTarget(w, tid);
  const target = w.ships.find((x) => x.id === tid);
  if (!id) return;
  const shot: PictureShot = {
    t: Math.round(w.time), what, label: aim.label, id,
    r: aim.range === undefined ? undefined : Math.round(aim.range), kn: aim.kn === undefined ? undefined : Math.round(aim.kn * 10) / 10,
    tr: target ? Math.round(distance(ship.pos, target.pos)) : 0, tkn: target ? Math.round((target.speed / KN) * 10) / 10 : 0,
  };
  const list = noted.get(w);
  if (list) list.push({ shipId: ship.id, shot });
  else noted.set(w, [{ shipId: ship.id, shot }]);
}

/** Take over the shots noted since the last call. */
export function drainShots(w: World, s: PictureState): void {
  const list = noted.get(w);
  if (!list?.length) return;
  for (const { shipId, shot } of list) ((s[shipId] ??= { c: [] }).s ??= []).push(shot);
  list.length = 0;
}

/** The record as the debrief carries it: a crew of Profi players was told no periscope range and no class. */
export function finishPicture(s: PictureState | undefined, slots: readonly PlayerSlot[]): PictureState | undefined {
  const out: PictureState = {};
  for (const [shipId, pic] of Object.entries(s ?? {})) {
    const crew = slots.filter((x) => !x.bot && `p_${x.crewOf ?? x.playerId}` === shipId);
    const profi = crew.length > 0 && crew.every((x) => x.realism === 'profi');
    out[shipId] = {
      ...pic,
      c: pic.c.map(([id, label, pts, autoAt]) => {
        const seen = pts.map((p): PicturePoint => {
          if ((p[2] ?? 0) >= 0) return p;
          const q: PicturePoint = [...p];
          q[2] = profi ? 0 : -p[2]!;
          return q;
        });
        return autoAt === undefined || profi ? [id, label, seen] : [id, label, seen, autoAt];
      }),
    };
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * The picture up to `cutoff` (sim s), for a sunk player's debrief while the match still runs: all
 * of the own ship's, and of the mates' only which units they held. Their labels, marks and shots
 * stay out: "your S4 is the submarine" would be something to pass on to a mate still at sea.
 */
export function cutPicture(p: PictureState | undefined, ownId: string, mateIds: ReadonlySet<string>, cutoff: number): PictureState | undefined {
  const out: PictureState = {};
  for (const [id, pic] of Object.entries(p ?? {})) {
    const own = id === ownId;
    if (!own && !mateIds.has(id)) continue;
    const c = pic.c.map(([tid, label, pts, autoAt]): ShipPicture['c'][number] => {
      const cut = pts.filter((x) => x[0] <= cutoff);
      if (!own) return [tid, '', cut];
      return autoAt !== undefined && autoAt <= cutoff ? [tid, label, cut, autoAt] : [tid, label, cut];
    }).filter((x) => x[2].length);
    const m = own ? pic.m?.filter((x) => x[0] <= cutoff) : undefined;
    const s = own ? pic.s?.filter((x) => x.t <= cutoff) : undefined;
    if (own || c.length || m?.length || s?.length) out[id] = { c, ...(m?.length ? { m } : {}), ...(s?.length ? { s } : {}) };
  }
  return Object.keys(out).length ? out : undefined;
}
