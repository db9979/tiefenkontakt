import {
  CLASSES, PLOT_MAX_XY, anchorSolution, distance, headingVec, isShape, ownPosAt, rangeAnchor, targetPosAt,
  type PlotEntry, type PlotItem, type PlotShape, type Snapshot, type TmaSolution, type Vec2,
} from '@tk/shared';
import { net } from '../net.js';
import { store, type RangeMark } from '../store.js';
import { COL, LW, chartDist } from './format.js';
import { screenDir } from './chart-frame.js';
import { simNow } from './smooth.js';

/**
 * The common plot aboard, client side. Drawings, ranges called from the periscope and TMA
 * solutions go to the server's book of this ship (apps/server/src/plot-book.ts) and come back in
 * the snapshots of everyone aboard. The player's own entries show as they always did, a
 * crewmate's as dated entries with his callsign, to be taken over with a click: nothing of a
 * crewmate ever changes the own solution by itself.
 */

type Tma = Extract<PlotItem, { k: 'tma' }>;
type Contact = Snapshot['contacts'][number];
export type Reading = PlotEntry & { item: Extract<PlotItem, { k: 'range' | 'tma' }> };

/** A solution is entered once it has rested this long (ms): dragging a slider is one entry. */
const SETTLE_MS = 1200;
/** A drawing the server has not confirmed after this long (ms) was refused. */
const PENDING_MS = 5000;
/** Crewmates' ranges and solutions stay on the chart this long (s); the list keeps them. */
const ON_CHART_S = 600;

const r0 = Math.round;
const r1 = (v: number) => Math.round(v * 10) / 10;
const inChart = (...v: number[]) => v.every((x) => Math.abs(x) <= PLOT_MAX_XY);

// --- Drawings ---------------------------------------------------------------------------------

export interface BookShape { shape: PlotShape; by?: string; id?: number }

/** All drawings: the book's, less those just rubbed out, and those on their way to it. */
export function shapes(): BookShape[] {
  const out: BookShape[] = [];
  for (const e of store.book.entries.values()) {
    if (isShape(e.item) && !store.book.gone.has(e.id)) out.push({ shape: e.item, id: e.id, ...(e.mine ? {} : { by: e.by }) });
  }
  return out.concat(store.book.pending.map((p) => ({ shape: p.shape })));
}

export const mateShapes = (): boolean => shapes().some((s) => s.by !== undefined);

export function nextMarkName(): string {
  const names = new Set(shapes().map((s) => (s.shape.k === 'mark' ? s.shape.name : '')));
  let n = 1;
  while (names.has(`M${n}`)) n++;
  return `M${n}`;
}

/** What the player did to the drawings, newest last: taken back with ↶ or Ctrl+Z. */
type Step = { put: PlotShape[] } | { cut: PlotShape[] };
const steps: Step[] = [];
const STEPS_MAX = 50;
/** The ship the steps belong to: aboard another one there is nothing to take back. */
let stepsOf: object | undefined;
function note(st: Step): void {
  if (stepsOf !== store.book) [steps.length, stepsOf] = [0, store.book];
  steps.push(st);
  if (steps.length > STEPS_MAX) steps.shift();
}
export const canUndo = (): boolean => stepsOf === store.book && steps.length > 0;

/** Take back the last step: a drawing just made goes, one rubbed out (or all of them) comes back. */
export function undoShape(): boolean {
  if (!canUndo()) return false;
  const st = steps.pop()!;
  if ('cut' in st) st.cut.forEach(put);
  else {
    const want = JSON.stringify(st.put[0]);
    const mine = shapes().filter((s) => s.by === undefined && JSON.stringify(sorted(s.shape)) === JSON.stringify(sorted(JSON.parse(want) as PlotShape))).pop();
    // Not confirmed by the server yet: a moment later it can go
    if (!mine || mine.id === undefined) return steps.push(st), false;
    rubOut(mine);
  }
  return true;
}
const sorted = (o: PlotShape) => Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1));

export function addShape(d: PlotShape): void {
  const shape = put(d);
  if (shape) note({ put: [shape] });
}

function put(d: PlotShape): PlotShape | undefined {
  const shape: PlotShape = d.k === 'mark' ? { ...d, x: r0(d.x), y: r0(d.y) }
    : d.k === 'line' ? { ...d, x: r0(d.x), y: r0(d.y), x2: r0(d.x2), y2: r0(d.y2) }
    : { ...d, x: r0(d.x), y: r0(d.y), r: r0(d.r) };
  if (!inChart(shape.x, shape.y, ...(shape.k === 'line' ? [shape.x2, shape.y2] : shape.k === 'circle' ? [shape.r] : []))) return undefined;
  store.book.pending.push({ shape, at: performance.now() });
  net.send({ t: 'plot', op: 'put', item: shape });
  return shape;
}

export function eraseShape(s: BookShape): void {
  if (s.id === undefined) return; // still on its way: a moment later it can be erased
  note({ cut: [s.shape] });
  rubOut(s);
}

function rubOut(s: BookShape): void {
  if (s.id === undefined) return;
  store.book.gone.add(s.id);
  net.send({ t: 'plot', op: 'del', id: s.id });
}

/** All own drawings. */
export function clearShapes(): void {
  const own = shapes().filter((s) => s.by === undefined).map((s) => s.shape);
  if (own.length) note({ cut: own });
  for (const s of shapes()) if (s.id !== undefined && s.by === undefined) store.book.gone.add(s.id);
  store.book.pending = [];
  net.send({ t: 'plot', op: 'clear' });
}

// --- Ranges and solutions -----------------------------------------------------------------------

/** The stadimeter range the player called to the plot (range-mark.ts), for everyone aboard. */
export function shareRange(c: Contact, m: RangeMark): void {
  const own = ownPosAt(store.ownTrack, m.t) ?? store.snap?.own;
  const look = c.history.find((h) => h.t === m.t && h.sensor === 'periscope');
  if (!own || !look || !inChart(own.x, own.y, m.r) || m.r < 1) return;
  net.send({ t: 'plot', op: 'put', item: {
    k: 'range', label: c.label, t: m.t, b: (look.b + 360) % 360, r: m.r, x: own.x, y: own.y, ...(m.cls ? { cls: m.cls as Contact['classified'] } : {}),
  } });
}

function tmaItem(label: string, sol: TmaSolution, r = 0): Tma {
  const a = rangeAnchor(sol);
  return {
    k: 'tma', label, t0: r1(sol.t0), x0: r0(sol.x0), y0: r0(sol.y0), course: r1(((sol.course % 360) + 360) % 360), speedKn: r1(sol.speedKn), r: r0(r),
    ...(a?.mark ? { anchor: a.r } : {}),
  };
}
/** The solution itself, whatever the range to it was when it was entered. */
const sigOf = (i: Tma): string => [i.t0, i.x0, i.y0, i.course, i.speedKn].join();
const solOf = (i: Tma): TmaSolution => {
  const sol = { t0: i.t0, x0: i.x0, y0: i.y0, course: i.course, speedKn: i.speedKn };
  if (i.anchor) anchorSolution(sol, i.anchor);
  return sol;
};
const tmas = () => [...store.book.entries.values()].filter((e): e is PlotEntry & { item: Tma } => e.item.k === 'tma');
const rangeAt = (label: string, t: number) => [...store.book.entries.values()].some((e) => e.item.k === 'range' && e.item.label === label && r1(e.item.t) === t);
const ownTma = (label: string) => tmas().find((e) => e.mine && e.item.label === label);

/** After each snapshot: enter what the player has worked out since, drop what he discarded. */
export function sharePlot(): void {
  const s = store.snap;
  const b = store.book;
  if (!s) return;
  const now = performance.now();
  if (s.full) {
    // Back after a lost link: say again what the server may have missed
    b.gone.clear();
    b.settled.clear();
    for (const e of tmas()) if (e.mine) b.settled.set(e.item.label, sigOf(e.item));
  }
  if (s.plot) {
    const held = [...b.entries.values()].filter((e) => e.mine).map((e) => JSON.stringify(e.item, KEYS));
    b.pending = b.pending.filter((p) => !held.includes(JSON.stringify(p.shape, KEYS)));
    for (const id of b.gone) if (!b.entries.has(id)) b.gone.delete(id);
  }
  if (s.full) for (const p of b.pending) {
    p.at = now;
    net.send({ t: 'plot', op: 'put', item: p.shape });
  }
  b.pending = b.pending.filter((p) => now - p.at < PENDING_MS);
  if (!b.adopted) {
    b.adopted = true;
    // The page was loaded anew without its own notes: the own entries are still in the book
    for (const e of b.entries.values()) {
      if (!e.mine) continue;
      if (e.item.k === 'tma' && !store.solutions.has(e.item.label)) store.solutions.set(e.item.label, solOf(e.item));
      if (e.item.k === 'range' && !store.rangeMarks.has(e.item.label)) store.rangeMarks.set(e.item.label, markOf(e.item));
    }
  }
  if (!s.own.alive) return;
  for (const [label, sol] of store.solutions) {
    const item = tmaItem(label, sol, distance(s.own, targetPosAt(sol, s.time)));
    const sig = sigOf(item);
    if (b.settled.get(label) === sig) {
      b.moving.delete(label);
      continue;
    }
    // Already in the book: taken over from a crewmate (before a reload), or nothing but a range that is there as one
    if (tmas().some((e) => e.item.label === label && sigOf(e.item) === sig) || (item.speedKn === 0 && rangeAt(label, item.t0))) {
      b.settled.set(label, sig);
      continue;
    }
    const m = b.moving.get(label);
    if (m?.sig !== sig) b.moving.set(label, { sig, at: now });
    else if (now - m.at >= SETTLE_MS) {
      b.moving.delete(label);
      b.settled.set(label, sig);
      if (inChart(item.x0, item.y0) && item.t0 >= 0) net.send({ t: 'plot', op: 'put', item });
    }
  }
  for (const label of b.settled.keys()) {
    if (store.solutions.has(label)) continue;
    b.settled.delete(label);
    const old = ownTma(label);
    if (old) net.send({ t: 'plot', op: 'del', id: old.id });
  }
}
/** Same order of keys on both sides, whatever the server's parser made of it. */
const KEYS = ['k', 'x', 'y', 'x2', 'y2', 'r', 'name'];

const markOf = (i: Extract<PlotItem, { k: 'range' }>): RangeMark => ({ t: i.t, r: i.r, source: 'stadimeter', cls: i.cls });

/** Crewmates' ranges and solutions: the selected contact's first, then the newest. */
export function mateReadings(): Reading[] {
  const sel = (e: Reading) => (e.item.label === store.selected ? 1 : 0);
  return [...store.book.entries.values()].filter((e): e is Reading => !e.mine && !isShape(e.item))
    .sort((a, b) => sel(b) - sel(a) || b.at - a.at);
}

/**
 * Take a crewmate's range or solution over as the own solution of that contact. A range goes on
 * the bearing it was read on, course and speed stay; it also counts as the player's own mark,
 * so Auto-TMA can anchor on it while it is fresh.
 */
export function takeReading(e: Reading): void {
  const i = e.item;
  if (!store.snap?.contacts.some((c) => c.label === i.label)) return;
  store.selected = i.label;
  if (i.k === 'tma') {
    store.solutions.set(i.label, solOf(i));
    // It is his entry: an own older one would now say something this player no longer holds
    store.book.settled.set(i.label, sigOf(i));
    const old = ownTma(i.label);
    if (old) net.send({ t: 'plot', op: 'del', id: old.id });
    return;
  }
  const old = store.solutions.get(i.label);
  const v = headingVec(i.b);
  store.solutions.set(i.label, { t0: i.t, x0: i.x + v.x * i.r, y0: i.y + v.y * i.r, course: old?.course ?? 0, speedKn: old?.speedKn ?? 0 });
  const mark = store.rangeMarks.get(i.label);
  if (!mark || mark.t < i.t) store.rangeMarks.set(i.label, markOf(i));
}

/** True when the own solution is already this entry. */
export function isTaken(e: Reading): boolean {
  const sol = store.solutions.get(e.item.label);
  return e.item.k === 'tma' && !!sol && sigOf(tmaItem(e.item.label, sol)) === sigOf(e.item);
}

/** When it was entered, by the ship's clock: "14:03". */
export function entryClock(e: Pick<PlotEntry, 'at' | 'min'>): string {
  const min = e.min ?? Math.floor(e.at / 60);
  return `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}

/** Crewmates' ranges and solutions on the chart, fainter than the own; not one already taken over. */
export function drawBook(ctx: CanvasRenderingContext2D, s: Snapshot, P: (p: Vec2) => Vec2): void {
  const list = mateReadings().filter((e) => s.time - e.at <= ON_CHART_S && !isTaken(e));
  if (!list.length) return;
  const surface = !CLASSES[s.own.cls].submarine;
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = COL.amber;
  ctx.lineWidth = LW.bearing;
  ctx.font = '11px ui-monospace, monospace';
  ctx.textAlign = 'left';
  for (const e of list) {
    const i = e.item;
    ctx.globalAlpha = 0.7;
    const when = `${entryClock(e)} · ${e.by}`;
    if (i.k === 'range') {
      // Where the reading put her: a short arc across the bearing
      const v = headingVec(i.b);
      const c = P(i);
      const q = P({ x: i.x + v.x * i.r, y: i.y + v.y * i.r });
      const a = Math.atan2(q.y - c.y, q.x - c.x);
      const r = Math.hypot(q.x - c.x, q.y - c.y);
      const half = Math.min(0.5, 12 / Math.max(r, 1));
      ctx.beginPath(); ctx.arc(c.x, c.y, r, a - half, a + half); ctx.stroke();
      ctx.beginPath(); ctx.arc(q.x, q.y, 2.5, 0, 7); ctx.fill();
      ctx.fillText(`${i.label} · ${chartDist(i.r, surface)} · ${when}`, q.x + 10, q.y - 8);
    } else {
      const p = P(targetPosAt(i, simNow()));
      const v = screenDir(i.course);
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + v.x * i.speedKn * 4, p.y + v.y * i.speedKn * 4); ctx.stroke();
      ctx.fillText(`${i.label} · TMA · ${when}`, p.x + 10, p.y - 8);
    }
  }
  ctx.restore();
}
