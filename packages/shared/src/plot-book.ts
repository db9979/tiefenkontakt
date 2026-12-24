import type { ClassId } from './classes.js';

/**
 * The common plot of one ship: what the people aboard entered themselves. The server keeps it per
 * ship and hands it on as entered (apps/server/src/plot-book.ts); it adds nothing and checks
 * nothing against the truth. All positions are in the ship's own (dead-reckoned) chart frame.
 */

/** A drawing on the chart (m): mark with a name, line, circle. */
export type PlotShape =
  | { k: 'mark'; x: number; y: number; name: string }
  | { k: 'line'; x: number; y: number; x2: number; y2: number }
  | { k: 'circle'; x: number; y: number; r: number };

export type PlotItem =
  /** Stadimeter range called from the periscope: read at `t` (sim s) on bearing `b` from the ship's place x/y, with the mast height of `cls`. */
  | { k: 'range'; label: string; t: number; b: number; r: number; x: number; y: number; cls?: ClassId }
  /** TMA solution as in TmaSolution; `r` = range from the own ship when entered, `anchor` = the measured range it rests on. */
  | { k: 'tma'; label: string; t0: number; x0: number; y0: number; course: number; speedKn: number; r: number; anchor?: number }
  | PlotShape;

export interface PlotEntry {
  id: number;
  /** Sim time of the entry (a range: when it was read). */
  at: number;
  /** The same by the ship's clock (minutes since midnight); the clock in the snapshots is too coarse for it. */
  min?: number;
  /** Callsign of the one who entered it. */
  by: string;
  mine?: true;
  item: PlotItem;
}

/** Sent only when the book changed: every id still in it, and the entries that are new or changed. */
export interface PlotBookView {
  ids: number[];
  put: PlotEntry[];
}

/**
 * put `item`: a range or solution replaces the sender's earlier one for the same contact.
 * del `id`: drawings by anyone aboard, ranges and solutions only one's own.
 * clear: all drawings of the sender.
 */
export type PlotMsg = { t: 'plot'; op: 'put' | 'del' | 'clear'; item?: PlotItem; id?: number };

/** Limits of what one person may have in the book. */
export const PLOT_MAX_SHAPES = 40;
export const PLOT_MAX_READINGS = 12;
export const PLOT_NAME_MAX = 16;
/** Coordinates (m) and lengths (m) an entry may have. */
export const PLOT_MAX_XY = 1e6;

export const isShape = (i: PlotItem): i is PlotShape => i.k !== 'range' && i.k !== 'tma';
