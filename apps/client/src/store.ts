import type { Debrief, Marks, MissionKey, OwnFix, PlotEntry, PlotShape, Realism, Snapshot, TmaSolution } from '@tk/shared';
import { setNorthRegion } from './north.js';
import { net } from './net.js';

/** Bearing samples kept per contact on the client (about one per second). */
const HISTORY_KEEP = 900;

/** A refusal is readable at least this long, even when the player gives the next order at once. */
const REFUSAL_MIN_MS = 1500;

type Sample = Snapshot['contacts'][number]['history'][number];
/** Compact form for the tab's session storage: [t, b, alt, r, sensor, ox, oy]. */
type PackedSample = [number, number, number | null, number | null, Sample['sensor'], number | null, number | null];
const r1 = (x: number) => Math.round(x * 10) / 10;
const opt = (x: number | undefined) => (x === undefined ? null : r1(x));
const packSample = (h: Sample): PackedSample => [r1(h.t), r1(h.b), opt(h.alt), opt(h.r), h.sensor, opt(h.ox), opt(h.oy)];
const unpackSample = ([t, b, alt, r, sensor, ox, oy]: PackedSample): Sample => ({
  t, b, sensor, ...(alt !== null && { alt }), ...(r !== null && { r }), ...(ox !== null && { ox }), ...(oy !== null && { oy }),
});

export type { Realism };

/** A range the player took himself: stadimeter reading with the class it assumed. */
export interface RangeMark {
  t: number;
  r: number;
  source: 'stadimeter';
  cls?: string;
}

/** This ship's common plot as the server last sent it, and what is still on its way (widgets/plot-book.ts). */
const newBook = () => ({
  entries: new Map<number, PlotEntry>(),
  /** Drawings sent but not yet back in a snapshot, and drawings rubbed out here already. */
  pending: [] as { shape: PlotShape; at: number }[],
  gone: new Set<number>(),
  /** Per contact: the solution as last entered or taken over, and one still being worked on. */
  settled: new Map<string, string>(),
  moving: new Map<string, { sig: string; at: number }>(),
  /** The own entries were looked through after (re)loading the page. */
  adopted: false,
});

/** Client-side game state: latest snapshot plus everything the player derived from it. */
export const store = {
  snap: undefined as Snapshot | undefined,
  matchId: undefined as string | undefined,
  playerId: undefined as string | undefined,
  debrief: undefined as Debrief | undefined,
  /** Somebody of the finished match has opened a rematch. */
  rematch: undefined as { by: string; swap: boolean } | undefined,
  /** performance.now() when the latest snapshot arrived (for smooth extrapolation). */
  snapAt: 0,
  ownTrack: [] as OwnFix[],
  solutions: new Map<string, TmaSolution>(),
  selected: undefined as string | undefined,
  /** Operator line marks per contact label (LOFAR fundamental, DEMON shaft/blade). */
  marks: new Map<string, Marks>(),
  /**
   * Ranges the player called to the plot himself per contact label (periscope: stadimeter with the
   * assumed class and mast height, sim time `t`). Auto-TMA anchors on a fresh one in Profi.
   */
  rangeMarks: new Map<string, RangeMark>(),
  /** Player's choice of towed-array side for unresolved contacts. */
  tasSide: new Map<string, 'stb' | 'port'>(),
  book: newBook(),
  realism: (localStorage.getItem('tk_realism') as Realism | null) ?? 'einsteiger',
  /** The line on top of the message log: a refusal, or an air alarm (which clears its own). */
  lastError: '',
  /** lastError is a refused order: also shown at the station (widgets/refusal.ts). */
  refused: false,
  refusedAt: 0,
  /** Mission of the match being played (the snapshot does not name it). */
  mission: undefined as MissionKey | undefined,
  briefing: undefined as import('@tk/shared').Briefing | undefined,
  ended: undefined as { winner: string; reason: string } | undefined,

  /** Accumulated bearing histories per contact (the server sends only new samples). */
  histories: new Map<string, Snapshot['contacts'][number]['history']>(),

  alerts: [] as Snapshot['alerts'],
  radio: [] as Snapshot['radio'],
  evidence: new Map<string, { ev: NonNullable<Snapshot['contacts'][number]['evidence']>; at?: number }>(),

  ingest(s: Snapshot): void {
    // Gone aboard another ship: S1 is another contact there, nothing worked out on the old ship holds
    if (this.snap && this.snap.own.id !== s.own.id) {
      this.clearAnalysis();
      this.evidence.clear();
    }
    if (s.plot) {
      for (const e of s.plot.put) this.book.entries.set(e.id, e);
      const ids = new Set(s.plot.ids);
      for (const id of this.book.entries.keys()) if (!ids.has(id)) this.book.entries.delete(id);
    }
    if (s.full) {
      // A full snapshot (reconnect) resends only the server's recent bearings: keep the older
      // local ones (a TMA needs both legs) and replace the overlap with the server's samples
      for (const c of s.contacts) {
        const first = c.history[0]?.t;
        const prev = this.histories.get(c.label);
        if (prev && first !== undefined) this.histories.set(c.label, prev.filter((h) => h.t < first));
      }
      this.evidence.clear();
      this.alerts = [];
      this.radio = [];
    }
    // Alerts and radio arrive as deltas; keep the recent ones
    this.alerts = this.alerts.concat(s.alerts).slice(-40);
    this.radio = this.radio.concat(s.radio).slice(-40);
    s.alerts = this.alerts;
    s.radio = this.radio;
    for (const c of s.contacts) {
      if (c.evidence) this.evidence.set(c.label, { ev: c.evidence, at: c.evidenceAt });
      else {
        const prev = this.evidence.get(c.label);
        if (prev) c.evidence = prev.ev;
      }
    }
    for (const c of s.contacts) {
      const prev = this.histories.get(c.label) ?? [];
      const lastT = prev[prev.length - 1]?.t ?? -Infinity;
      const merged = prev.concat(c.history.filter((h) => h.t > lastT));
      // 15 minutes of bearings: a TMA needs both legs (the server only sends its last 3 minutes)
      if (merged.length > HISTORY_KEEP) merged.splice(0, merged.length - HISTORY_KEEP);
      this.histories.set(c.label, merged);
      c.history = merged;
    }
    for (const label of this.histories.keys()) if (!s.contacts.some((c) => c.label === label)) this.histories.delete(label);
    this.snap = s;
    setNorthRegion(s.env.seabed?.region);
    this.snapAt = performance.now();
    const last = this.ownTrack[this.ownTrack.length - 1];
    if (!last || s.time - last.t >= 1) {
      this.ownTrack.push({ t: s.time, x: s.own.x, y: s.own.y });
      if (this.ownTrack.length > 3600) this.ownTrack.shift();
    }
    // A selection lapses when its contact (or own torpedo on the wire) is gone
    if (this.selected && !s.contacts.some((c) => c.label === this.selected) && !s.torpedoes.some((t) => t.id === this.selected)) this.selected = undefined;
  },

  /** An order was refused, or could not be given: say why for a few seconds. */
  refuse(msg: string, ms = 6000): void {
    this.lastError = msg;
    this.refused = true;
    const at = (this.refusedAt = performance.now());
    setTimeout(() => this.refusedAt === at && this.clearRefusal(), ms);
  },

  clearRefusal(): void {
    if (this.refused) this.lastError = '';
    this.refused = false;
  },

  /** The next order went out: the old refusal is settled (but it stays long enough to be read). */
  orderSent(): void {
    if (this.refused && performance.now() - this.refusedAt > REFUSAL_MIN_MS) this.clearRefusal();
  },

  /**
   * This side may not fire in this match (shadowing the convoy, "Fühlung halten"): the server
   * refuses every shot of the Ostpakt there. The snapshot does not say so; the mission does.
   */
  weaponsTight(): boolean {
    return this.mission === 'fuehlung' && this.snap?.own.team === 'east';
  },

  /** What the player worked out about the contacts of the ship he is on. */
  clearAnalysis(): void {
    this.histories.clear();
    this.ownTrack = [];
    this.solutions.clear();
    this.marks.clear();
    this.rangeMarks.clear();
    this.tasSide.clear();
    this.selected = undefined;
    this.book = newBook();
  },

  reset(): void {
    this.snap = undefined;
    this.clearRefusal();
    this.clearAnalysis();
    this.evidence.clear();
    this.alerts = [];
    this.radio = [];
    this.ended = undefined;
    this.debrief = undefined;
  },

  /** Keep the player's own analysis (track, TMA, marks) across reloads of this tab. */
  saveLocal(): void {
    if (!this.matchId) return;
    const key = `tk_state_${this.matchId}`;
    const state = JSON.stringify({
      ownTrack: this.ownTrack.slice(-1800), solutions: [...this.solutions], marks: [...this.marks],
      rangeMarks: [...this.rangeMarks],
      tasSide: [...this.tasSide], selected: this.selected,
      // Bearings of the contacts being worked on (the server resends only its last 3 minutes)
      histories: [...this.histories].filter(([l]) => this.solutions.has(l) || l === this.selected).map(([l, h]) => [l, h.map(packSample)]),
    });
    try {
      sessionStorage.setItem(key, state);
    } catch {
      // Storage full: make room by dropping what earlier matches left behind, else go without.
      // It must never throw: leaving the match runs through here too
      for (const k of Object.keys(sessionStorage)) if (k.startsWith('tk_state_') && k !== key) sessionStorage.removeItem(k);
      try {
        sessionStorage.setItem(key, state);
      } catch {
        // The analysis just isn't kept over a reload
      }
    }
  },

  loadLocal(): void {
    if (!this.matchId) return;
    try {
      const raw = sessionStorage.getItem(`tk_state_${this.matchId}`);
      if (!raw) return;
      const d = JSON.parse(raw);
      this.ownTrack = d.ownTrack ?? [];
      this.solutions = new Map(d.solutions ?? []);
      this.marks = new Map(d.marks ?? []);
      this.rangeMarks = new Map(d.rangeMarks ?? []);
      this.tasSide = new Map(d.tasSide ?? []);
      this.selected = d.selected;
      this.histories = new Map((d.histories ?? []).map(([l, h]: [string, PackedSample[]]) => [l, h.map(unpackSample)]));
    } catch {
      /* corrupt local state: start fresh */
    }
  },

  clearLocal(): void {
    if (this.matchId) sessionStorage.removeItem(`tk_state_${this.matchId}`);
  },

  setRealism(r: Realism): void {
    this.realism = r;
    localStorage.setItem('tk_realism', r);
    // The server tells a Profi player neither the class nor the range seen through the periscope
    net.send({ t: 'realism', realism: r });
  },

  selectedContact() {
    return this.snap?.contacts.find((c) => c.label === this.selected);
  },
};

net.onOrder = () => store.orderSent();
