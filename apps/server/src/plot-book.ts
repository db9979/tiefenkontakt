import { PLOT_MAX_READINGS, PLOT_MAX_SHAPES, isShape, type PlotBookView, type PlotItem, type PlotMsg } from '@tk/shared';

/**
 * The common plot aboard: one book per ship with what her crew entered (ranges called from the
 * periscope, TMA solutions, drawings). FOG OF WAR: entries are relayed exactly as the player sent
 * them, only to those aboard the same ship; nothing here ever looks at the world.
 */

interface Entry {
  id: number;
  /** Counts up with every change, so a snapshot carries only what is new to its reader. */
  rev: number;
  owner: string;
  by: string;
  at: number;
  min?: number;
  item: PlotItem;
}
interface Book { rev: number; entries: Entry[] }

export interface SavedPlotBooks { nextId: number; books: [string, Book][] }
/** What one player already has (PlayerExtras): the ship whose book it was, and its state. */
export interface PlotSent { ship: string; rev: number }

export class PlotBooks {
  private books = new Map<string, Book>();
  /** Ids are unique over all books of the match: a player who changes ship can't mix them up. */
  private nextId = 1;

  /** `clock`: the ship's clock (hours). */
  handle(shipId: string, who: { playerId: string; callsign: string }, m: PlotMsg, now: number, clock?: number): string | undefined {
    let b = this.books.get(shipId);
    if (!b) this.books.set(shipId, (b = { rev: 0, entries: [] }));
    if (m.op === 'put') return m.item ? this.put(b, who, m.item, now, clock) : 'Ungültige Nachricht';
    const keep = b.entries.filter((e) => !(isShape(e.item)
      ? m.op === 'clear' ? e.owner === who.playerId : e.id === m.id
      : m.op === 'del' && e.id === m.id && e.owner === who.playerId));
    if (keep.length === b.entries.length) return undefined;
    b.entries = keep;
    b.rev++;
    return undefined;
  }

  private put(b: Book, who: { playerId: string; callsign: string }, item: PlotItem, now: number, clock?: number): string | undefined {
    if (item.k === 'range' && item.t > now) return 'Ungültige Nachricht';
    const mine = b.entries.filter((e) => e.owner === who.playerId && isShape(e.item) === isShape(item));
    const at = item.k === 'range' ? item.t : now;
    const min = clock === undefined ? undefined : (((Math.floor(clock * 60 - (now - at) / 60 + 1e-6)) % 1440) + 1440) % 1440;
    if (!isShape(item)) {
      const old = mine.find((e) => e.item.k === item.k && 'label' in e.item && e.item.label === item.label);
      if (old) {
        Object.assign(old, { item, at, min, by: who.callsign, rev: ++b.rev });
        return undefined;
      }
      const same = mine.filter((e) => e.item.k === item.k);
      if (same.length >= PLOT_MAX_READINGS) {
        const oldest = same.reduce((x, y) => (y.at < x.at ? y : x));
        b.entries = b.entries.filter((e) => e !== oldest);
      }
    } else if (mine.length >= PLOT_MAX_SHAPES) return 'Karte voll: erst alte Zeichnungen löschen';
    b.entries.push({ id: this.nextId++, rev: ++b.rev, owner: who.playerId, by: who.callsign, at, min, item });
    return undefined;
  }

  /** The changes since this player's last snapshot; everything after a reconnect or a change of ship. */
  view(shipId: string, playerId: string, x: { plotSent?: PlotSent }, full: boolean): PlotBookView | undefined {
    const b = this.books.get(shipId);
    const rev = b?.rev ?? 0;
    const sent = !full && x.plotSent?.ship === shipId ? x.plotSent.rev : undefined;
    if (sent === rev) return undefined;
    x.plotSent = { ship: shipId, rev };
    const entries = b?.entries ?? [];
    return {
      ids: entries.map((e) => e.id),
      put: entries.filter((e) => sent === undefined || e.rev > sent)
        .map((e) => ({ id: e.id, at: e.at, min: e.min, by: e.by, ...(e.owner === playerId ? { mine: true as const } : {}), item: e.item })),
    };
  }

  save(): SavedPlotBooks {
    return { nextId: this.nextId, books: [...this.books] };
  }

  /** Matches saved before the common plot existed have none: empty books. */
  static restore(d: SavedPlotBooks | undefined): PlotBooks {
    const p = new PlotBooks();
    if (d) {
      p.books = new Map(d.books);
      p.nextId = d.nextId;
    }
    return p;
  }
}
