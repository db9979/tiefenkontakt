import {
  CLASSES, KN, PICTURE_SENSORS, angleDiff, bearing, choiceOfClass, distance, ownPosAt, targetPosAt,
  type ClassChoice, type ClassId, type Debrief, type OwnFix, type PicturePoint, type SensorKind, type ShipPicture, type TmaSolution, type Vec2,
} from '@tk/shared';
import { lang, t as tr } from '../i18n/index.js';
import { CHOICE_LABEL, CLASS_LABEL, kmNum, shortClock } from '../widgets/format.js';

/**
 * "Was wusstest du, was war wahr": the picture the viewer's ship held (server: picture.ts) set
 * against the true tracks. Pure functions; debrief-picture-view.ts draws them.
 */

const L = (de: string, en: string) => (lang === 'en' ? en : de);

export type Pos = [x: number, y: number, heading: number, alive: number];

/** True positions at a time, between the two frames around it. */
export function positionsAt(d: Debrief, time: number): Map<string, Pos> {
  const out = new Map<string, Pos>();
  const fs = d.frames;
  if (!fs.length) return out;
  // The first frame later than `time`
  let lo = 0;
  let hi = fs.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (fs[mid]![0] > time) hi = mid;
    else lo = mid + 1;
  }
  const a = fs[Math.max(0, lo - 1)]!;
  const b = fs[Math.min(fs.length - 1, lo)]!;
  const k = b[0] === a[0] ? 0 : (time - a[0]) / (b[0] - a[0]);
  const next = new Map(b[1].map((s) => [s[0], s]));
  for (const [id, x, y, hd, alive] of a[1]) {
    const nb = next.get(id);
    out.set(id, nb ? [x + (nb[1] - x) * k, y + (nb[2] - y) * k, hd, alive] : [x, y, hd, alive]);
  }
  return out;
}

/** What the ship held on one enemy unit at a time. */
export interface Held {
  id: string;
  label: string;
  /** The ship that held it: the own one, or a datalink mate. */
  by: string;
  bearing: number;
  /** Other possible bearing of a towed array whose side was open. */
  alt?: number;
  /** m; absent = bearing only. */
  range?: number;
  /** Where it was measured, when not at the ship (sonobuoy, dipping sonar). */
  from?: Vec2;
  sensors: SensorKind[];
  choice?: ClassChoice;
  cls?: ClassId;
}

const surface = (d: Debrief, id: string) => {
  const s = d.ships.find((x) => x.id === id);
  return !!s && !CLASSES[s.cls].submarine;
};

/** Mates whose tracks the ship saw over the datalink (surface ships of the side only). */
function matesOf(d: Debrief, ownId: string): string[] {
  const team = d.ships.find((s) => s.id === ownId)?.team;
  if (!surface(d, ownId)) return [];
  return Object.keys(d.picture ?? {}).filter((id) => id !== ownId && surface(d, id) && d.ships.find((s) => s.id === id)?.team === team);
}

function pointAt(pts: readonly PicturePoint[], t: number): PicturePoint | undefined {
  let p: PicturePoint | undefined;
  for (const x of pts) {
    if (x[0] > t) break;
    p = x;
  }
  return p && p.length > 1 ? p : undefined;
}

function heldBy(p: ShipPicture | undefined, by: string, t: number, out: Map<string, Held>): void {
  for (const [id, label, pts, autoAt] of p?.c ?? []) {
    if (out.has(id)) continue;
    const x = pointAt(pts, t);
    if (!x) continue;
    const [, b = 0, r = 0, mask = 0, alt = -1, ox, oy] = x;
    out.set(id, {
      id, label, by, bearing: b, alt: alt >= 0 ? alt : undefined, range: r > 0 ? r : undefined,
      from: ox !== undefined && oy !== undefined ? { x: ox, y: oy } : undefined,
      sensors: PICTURE_SENSORS.filter((_, i) => mask & (1 << i)),
      ...(autoAt !== undefined && autoAt <= t ? { choice: 'unknown' as const } : {}),
    });
  }
}

/** Every enemy unit the ship held at time t, by true id: own contacts first, then the datalink's. */
export function pictureAt(d: Debrief, ownId: string, t: number): Map<string, Held> {
  const out = new Map<string, Held>();
  const own = d.picture?.[ownId];
  heldBy(own, ownId, t, out);
  for (const m of matesOf(d, ownId)) heldBy(d.picture![m], m, t, out);
  for (const h of out.values()) {
    // Named by the game itself (Einsteiger, periscope): the true class, unless the crew said otherwise
    const auto = h.choice !== undefined;
    const cls = d.ships.find((s) => s.id === h.id)?.cls;
    h.choice = auto && cls ? choiceOfClass(cls) : undefined;
    h.cls = auto ? cls : undefined;
    let m: NonNullable<ShipPicture['m']>[number] | undefined;
    for (const x of own?.m ?? []) if (x[0] <= t && x[1] === h.id) m = x;
    if (!m) continue;
    const said = m[3] !== 'unknown';
    if (said || !auto) Object.assign(h, { choice: said ? m[3] : undefined, cls: said ? m[4] : undefined });
  }
  return out;
}

/** What a contact was taken for: "FREGATTE", "U-BOOT", or nothing. */
export const takenFor = (h: Pick<Held, 'choice' | 'cls'>): string | undefined => (h.cls ? tr(CLASS_LABEL[h.cls]) : h.choice ? tr(CHOICE_LABEL[h.choice]) : undefined);

const THING: Record<string, () => string> = {
  '#decoy': () => L('TÄUSCHKÖRPER', 'DECOY'), '#knuckle': () => L('WIRBEL IM KIELWASSER', 'KNUCKLE IN A WAKE'), '#bio': () => L('WAL', 'WHALE'),
  '#rock': () => L('FELS AM GRUND', 'ROCK ON THE BOTTOM'), '#torpedo': () => 'TORPEDO',
};

/** One row of the list: what was assumed and what was true. */
export interface KeyMoment {
  t: number;
  /** Where the replay jumps, when not to `t` (own sinking: just before it). */
  at?: number;
  text: string;
  score: number;
  /** True unit it is about (the chart moves there). */
  id?: string;
  kind: 'shot' | 'class' | 'unheard' | 'solution';
}

export const MAX_MOMENTS = 8;
/** Of one kind at most this many, so eight missed shots don't push everything else out. */
const MAX_OF_KIND = 4;
/** Same contact fired at again within this (s): one row, the worse one. */
const SALVO_S = 180;

const num = (v: number) => String(Math.round(v));
/** Ranges in km on a boat, in sea miles on a surface ship, as on their charts. */
const unit = (surf: boolean) => (m: number) => {
  const v = surf ? (m / 1852).toFixed(1).replace('.', ',') : kmNum(m);
  return lang === 'en' ? `${v.replace(',', '.')} ${surf ? 'NM' : 'km'}` : `${v} ${surf ? 'SM' : 'km'}`;
};

/** Is an assumed range or speed off by enough to matter? 0 = no; grows with the error. */
function errorOf(r: number | undefined, kn: number | undefined, trueR: number, trueKn: number): number {
  const dr = r === undefined ? 0 : Math.abs(r - trueR);
  const rel = dr >= 500 && dr >= trueR * 0.15 ? dr / Math.max(trueR, 500) : 0;
  const dv = kn === undefined ? 0 : Math.abs(kn - trueKn);
  return rel + (dv >= 3 ? dv / 20 : 0);
}

function compared(r: number, kn: number | undefined, trueR: number, trueKn: number, dist: (m: number) => string): string {
  const [a, b] = kn === undefined ? [dist(r), dist(trueR)] : [`${dist(r)} / ${num(kn)} kn`, `${dist(trueR)} / ${num(trueKn)} kn`];
  return L(`angenommen ${a}, wahr ${b}`, `assumed ${a}, true ${b}`);
}

function shotMoments(d: Debrief, own: ShipPicture, team: string, dist: (m: number) => string): KeyMoment[] {
  const out: (KeyMoment & { label: string })[] = [];
  for (const s of own.s ?? []) {
    const what = s.what === 'rocket' ? L('Rakete', 'Rocket') : s.what === 'ssm' ? L('Flugkörper', 'Missile') : L('Schuss', 'Shot');
    const head = `${what} ${L('auf', 'at')} ${s.label}`;
    const ship = d.ships.find((x) => x.id === s.id);
    let text: string | undefined;
    let score = 0;
    if (THING[s.id]) {
      text = L(`${head}: kein Schiff, sondern ${THING[s.id]!()}`, `${head}: no ship, it was a ${THING[s.id]!()}`);
      score = 95;
    } else if (!ship) continue;
    else if (ship.team === team || ship.team === 'neutral') {
      const c = tr(CLASS_LABEL[ship.cls]);
      text = ship.team === team ? L(`${head}: war ein eigenes Schiff (${c})`, `${head}: was one of our own (${c})`) : L(`${head}: war ein Neutraler (${c})`, `${head}: was a neutral (${c})`);
      score = 97;
    } else if (s.r === undefined) {
      text = L(`${head} ohne Entfernung: wahr ${dist(s.tr)}`, `${head} without a range: true ${dist(s.tr)}`);
      score = 50;
    } else {
      const e = errorOf(s.r, s.kn, s.tr, s.tkn);
      if (e <= 0) continue;
      text = `${head}: ${compared(s.r, s.kn, s.tr, s.tkn, dist)}`;
      score = 60 + Math.min(30, e * 40);
    }
    const same = out.find((x) => x.label === s.label && s.t - x.t <= SALVO_S);
    if (same) {
      if (score > same.score) Object.assign(same, { t: s.t, text, score, id: ship?.id });
    } else out.push({ t: s.t, text, score, id: ship?.id, kind: 'shot', label: s.label });
  }
  return out;
}

/** A mark counts as an error when it stood this long (s). */
const MARK_MIN_S = 60;

function classMoments(d: Debrief, own: ShipPicture, end: number): KeyMoment[] {
  const best = new Map<string, KeyMoment>();
  const marks = own.m ?? [];
  marks.forEach(([t, id, label, choice, cls], i) => {
    if (choice === 'unknown' || t > end) return;
    const ship = d.ships.find((s) => s.id === id);
    const right: ClassChoice | undefined = ship ? choiceOfClass(ship.cls) : id === '#bio' ? 'bio' : id === '#torpedo' ? 'torpedo' : undefined;
    if (!ship && !THING[id]) return;
    const wrongKind = choice !== right;
    if (!wrongKind && (!cls || !ship || cls === ship.cls)) return;
    // A rock or decoy "classified" as biological or a torpedo is a dismissal, no lesson in it
    if (!right && (choice === 'bio' || choice === 'torpedo')) return;
    const next = marks.slice(i + 1).find((m) => m[1] === id && m[2] === label);
    const stood = Math.min(end, next?.[0] ?? end) - t;
    if (stood < MARK_MIN_S) return;
    const fixed = !!next && next[3] !== 'unknown' && next[3] === right && (!next[4] || next[4] === ship?.cls);
    const as = tr(cls ? CLASS_LABEL[cls] : CHOICE_LABEL[choice]);
    const was = ship ? tr(CLASS_LABEL[ship.cls]) : THING[id]!();
    const min = Math.max(1, Math.round(stood / 60));
    const text = L(`${label} als ${as} gemeldet, war ${was}`, `${label} reported as ${as}, was ${was}`) + (fixed ? L(` (nach ${min} min berichtigt)`, ` (corrected after ${min} min)`) : '');
    const score = (wrongKind ? 78 : 45) - (fixed ? 20 : 0);
    const key = ship ? id : `${id}/${label}`;
    if ((best.get(key)?.score ?? 0) < score) best.set(key, { t, text, score, id: ship?.id, kind: 'class' });
  });
  return [...best.values()];
}

/** "Näher als" steps (m) for an enemy who was near and never heard. */
const NEAR_M = [2000, 3000, 4000, 6000, 8000];
/** Shortest stretch worth a row (s), and how long it must be per km of distance (min). */
const NEAR_MIN_S = 120;
const NEAR_MIN_PER_KM = 1;
/** Time between two frames of the replay (s). */
const FRAME_S = 15;

/** Enemy warships and boats that stood near for a while without a contact (convoy ships are no surprise). */
function unheardMoments(d: Debrief, ownId: string, team: string, dist: (m: number) => string): KeyMoment[] {
  const enemies = d.ships.filter((s) => s.team !== team && s.team !== 'neutral' && s.player);
  const ownDeath = d.events.find((e) => e.kind === 'sunk' && e.shipId === ownId);
  const out: KeyMoment[] = [];
  // Distance to each enemy at each frame; Infinity while it was held or either ship was gone
  const far = new Map<string, number[]>(enemies.map((e) => [e.id, []]));
  for (const [t, list] of d.frames) {
    const own = list.find((s) => s[0] === ownId);
    const held = pictureAt(d, ownId, t);
    for (const e of enemies) {
      const x = list.find((s) => s[0] === e.id);
      const free = own?.[4] && x?.[4] && !held.has(e.id);
      far.get(e.id)!.push(free ? distance({ x: own[1], y: own[2] }, { x: x[1], y: x[2] }) : Infinity);
    }
  }
  for (const e of enemies) {
    const name = `${tr(CLASS_LABEL[e.cls])} ${e.name}`;
    if (ownDeath?.byId === e.id && !pictureAt(d, ownId, ownDeath.t - 1).has(e.id)) {
      const p = positionsAt(d, ownDeath.t);
      const [a, b] = [p.get(ownId), p.get(e.id)];
      if (a && b) {
        const r = dist(distance({ x: a[0], y: a[1] }, { x: b[0], y: b[1] }));
        out.push({ t: ownDeath.t, at: Math.max(0, ownDeath.t - 2 * FRAME_S), id: e.id, kind: 'unheard', score: 100, text: L(`Versenkt von ${name}, ${r} entfernt und da nicht gehört`, `Sunk by ${name}, ${r} away and not heard then`) });
        continue;
      }
    }
    const ds = far.get(e.id)!;
    let best: KeyMoment | undefined;
    for (const near of NEAR_M) {
      let from = -1;
      for (let i = 0; i <= ds.length; i++) {
        if (i < ds.length && ds[i]! < near) {
          if (from < 0) from = i;
          continue;
        }
        if (from < 0) continue;
        const run = d.frames[i - 1]![0] - d.frames[from]![0];
        const min = run / 60;
        const worth = min / (near / 1000);
        const score = 52 + Math.min(40, worth * 10);
        if (run >= NEAR_MIN_S && worth >= NEAR_MIN_PER_KM && score > (best?.score ?? 0)) {
          let at = from;
          for (let j = from; j < i; j++) if (ds[j]! < ds[at]!) at = j;
          best = { t: d.frames[at]![0], id: e.id, kind: 'unheard', score, text: L(`${name} ${Math.round(min)} min lang näher als ${dist(near)}, nicht gehört`, `${name} closer than ${dist(near)} for ${Math.round(min)} min, not heard`) };
        }
        from = -1;
      }
    }
    if (best) out.push(best);
  }
  return out;
}

/** The viewer's own analysis as his browser holds it: last solution per contact, and where he believed his ship to be. */
export interface OwnWork {
  solutions: Iterable<[string, TmaSolution]>;
  track: readonly OwnFix[];
}

/** Solutions never fired on: how far off they were. */
function solutionMoments(d: Debrief, ownId: string, own: ShipPicture, work: OwnWork, dist: (m: number) => string): KeyMoment[] {
  const out: KeyMoment[] = [];
  const shot = new Set((own.s ?? []).map((s) => s.label));
  for (const [label, sol] of work.solutions) {
    if (shot.has(label) || sol.t0 > d.duration) continue;
    const c = own.c.find((x) => x[1] === label && x[2][0]![0] <= sol.t0 + 60 && pointAt(x[2], sol.t0 + 30));
    const me = ownPosAt(work.track, sol.t0);
    const [now, later] = [positionsAt(d, sol.t0), positionsAt(d, sol.t0 + 30)];
    const [a, b, b2] = [now.get(ownId), c && now.get(c[0]), c && later.get(c[0])];
    if (!c || !me || !a || !b || !b2 || !b[3]) continue;
    const r = distance(me, targetPosAt(sol, sol.t0));
    const trueR = distance({ x: a[0], y: a[1] }, { x: b[0], y: b[1] });
    const trueKn = Math.hypot(b2[0] - b[0], b2[1] - b[1]) / 30 / KN;
    const e = errorOf(r, sol.speedKn, trueR, trueKn);
    if (e > 0) out.push({ t: Math.round(sol.t0), id: c[0], kind: 'solution', score: 40 + Math.min(25, e * 30), text: `${L('Lösung', 'Solution')} ${label}: ${compared(r, sol.speedKn, trueR, trueKn, dist)}` });
  }
  return out;
}

/** The moments that teach most, best first; empty when the picture was right (or nothing was recorded). */
export function keyMoments(d: Debrief, ownId: string | undefined, work?: OwnWork): KeyMoment[] {
  const ship = d.ships.find((s) => s.id === ownId);
  const own = ownId ? d.picture?.[ownId] : undefined;
  if (!ship || !ownId || !own) return [];
  const dist = unit(surface(d, ownId));
  const end = Math.min(d.duration, d.events.find((e) => e.kind === 'sunk' && e.shipId === ownId)?.t ?? Infinity);
  const all = [
    ...shotMoments(d, own, ship.team, dist), ...classMoments(d, own, end), ...unheardMoments(d, ownId, ship.team, dist),
    ...(work ? solutionMoments(d, ownId, own, work, dist) : []),
  ].sort((a, b) => b.score - a.score || a.t - b.t);
  const n: Partial<Record<KeyMoment['kind'], number>> = {};
  return all.filter((m) => (n[m.kind] = (n[m.kind] ?? 0) + 1) <= MAX_OF_KIND).slice(0, MAX_MOMENTS);
}

/** "14:03" of a moment. */
export const momentClock = (t: number): string => shortClock(t);

/** How far the held bearing pointed past the true unit (deg), for the list under the chart. */
export function bearingError(h: Held, from: Vec2, target: Vec2): number {
  const b = bearing(from, target);
  return Math.min(Math.abs(angleDiff(h.bearing, b)), h.alt === undefined ? 360 : Math.abs(angleDiff(h.alt, b)));
}
