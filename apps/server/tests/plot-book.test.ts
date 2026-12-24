import { describe, expect, it } from 'vitest';
import { PLOT_MAX_READINGS, PLOT_MAX_SHAPES, type PlotEntry, type PlotItem, type ServerMsg, type Snapshot } from '@tk/shared';
import { parseClientMsg } from '../src/input.js';
import { Lobby } from '../src/lobby.js';
import { Match, type Conn } from '../src/match.js';

type Fake = Conn & { inbox: ServerMsg[]; book: Map<number, PlotEntry> };
function fakeConn(id: string): Fake {
  const c: Fake = {
    playerId: id, callsign: id.toUpperCase(), inbox: [], book: new Map(),
    // Keeps the book as the client does (store.ts)
    send: (m) => {
      c.inbox.push(m);
      if (m.t !== 'snap' || !m.s.plot) return;
      for (const e of m.s.plot.put) c.book.set(e.id, e);
      for (const id2 of c.book.keys()) if (!m.s.plot.ids.includes(id2)) c.book.delete(id2);
    },
  };
  return c;
}
const snaps = (c: Fake): Snapshot[] => c.inbox.flatMap((m) => (m.t === 'snap' ? [m.s] : []));
const errors = (c: Fake) => c.inbox.flatMap((m) => (m.t === 'error' ? [m.msg] : []));

/** Two boats of the Ostpakt (e1 with e2 as crew, e3 alone) against a frigate. */
function setup() {
  const lobby = new Lobby();
  const [w1, e1, e2, e3] = ['w1', 'e1', 'e2', 'e3'].map(fakeConn) as [Fake, Fake, Fake, Fake];
  for (const c of [w1, e1, e2, e3]) lobby.connect(c);
  lobby.handle(w1, { t: 'create_match', name: 'Test' });
  const m = lobby.matchOf('w1')!;
  for (const c of [e1, e2, e3]) lobby.handle(c, { t: 'join', matchId: m.id, team: 'east' });
  lobby.handle(e2, { t: 'crew', captainId: 'e1' });
  for (const c of [w1, e1, e2, e3]) lobby.handle(c, { t: 'ready', ready: true });
  m.stop();
  m.tick();
  const put = (c: Fake, item: PlotItem) => lobby.handle(c, { t: 'plot', op: 'put', item });
  return { lobby, m, w1, e1, e2, e3, put };
}
const tma = (label: string, r = 5000): PlotItem => ({ k: 'tma', label, t0: 0, x0: 100, y0: 200, course: 45, speedKn: 12, r });
const mark = (name: string): PlotItem => ({ k: 'mark', x: 1, y: 2, name });

describe('common plot aboard', () => {
  it('reaches everyone aboard as entered, nobody on another ship', () => {
    const { m, w1, e1, e2, e3, put } = setup();
    const item: PlotItem = { k: 'range', label: 'S2', t: 0.05, b: 45, r: 3217.123, x: 10, y: 20, cls: 'tanker' };
    put(e1, item);
    m.tick();
    expect([...e2.book.values()]).toEqual([{ id: 1, at: 0.05, min: expect.any(Number), by: 'E1', item }]);
    expect([...e1.book.values()]).toEqual([{ id: 1, at: 0.05, min: expect.any(Number), by: 'E1', mine: true, item }]);
    for (const c of [w1, e3]) {
      expect(c.book.size).toBe(0);
      expect(JSON.stringify(c.inbox)).not.toContain('3217.123');
    }
  });

  it('dates an entry by the ship\'s clock, also over midnight', () => {
    const { m, e1, e2, put } = setup();
    m.world!.time = 3600;
    m.world!.env.weather!.clock = 0.5;
    put(e1, mark('A'));
    put(e1, { k: 'range', label: 'S2', t: 1800, b: 45, r: 3000, x: 0, y: 0 });
    put(e1, { k: 'range', label: 'S3', t: 1740, b: 45, r: 3000, x: 0, y: 0 });
    m.tick();
    expect([...e2.book.values()].map((e) => e.min)).toEqual([30, 0, 1439]);
  });

  it('is sent only when it changed, and then only what is new', () => {
    const { m, e1, e2, put } = setup();
    put(e1, tma('S1'));
    m.tick();
    for (let i = 0; i < 5; i++) m.tick();
    expect(snaps(e2).filter((s) => s.plot?.put.length)).toHaveLength(1);
    expect(snaps(e2).at(-1)!.plot).toBeUndefined();
    put(e1, mark('A'));
    m.tick();
    expect(snaps(e2).at(-1)!.plot).toMatchObject({ ids: [1, 2], put: [{ id: 2 }] });
  });

  it('replaces the own solution for a contact, never a crewmate\'s; rubs out drawings of anyone', () => {
    const { lobby, m, e1, e2, put } = setup();
    put(e1, tma('S1', 5000));
    put(e2, tma('S1', 7000));
    put(e1, tma('S1', 6000));
    put(e1, mark('A'));
    put(e1, mark('B'));
    put(e2, mark('C'));
    m.tick();
    const of = (k: string) => [...e2.book.values()].filter((e) => e.item.k === k);
    expect(of('tma').map((e) => [e.by, 'r' in e.item && e.item.r])).toEqual([['E1', 6000], ['E2', 7000]]);
    lobby.handle(e2, { t: 'plot', op: 'del', id: of('tma')[0]!.id });
    lobby.handle(e2, { t: 'plot', op: 'del', id: of('mark')[0]!.id });
    m.tick();
    expect(of('tma')).toHaveLength(2);
    expect(of('mark').map((e) => e.by)).toEqual(['E1', 'E2']);
    lobby.handle(e1, { t: 'plot', op: 'clear' });
    m.tick();
    expect(of('mark').map((e) => e.by)).toEqual(['E2']);
    expect(of('tma')).toHaveLength(2);
  });

  it('is bounded per person', () => {
    const { m, e1, e2, put } = setup();
    for (let i = 0; i < PLOT_MAX_SHAPES + 5; i++) put(e1, mark(`M${i}`));
    for (let i = 0; i < PLOT_MAX_READINGS + 5; i++) put(e1, tma(`S${i}`));
    m.tick();
    expect(e2.book.size).toBe(PLOT_MAX_SHAPES + PLOT_MAX_READINGS);
    expect(errors(e1)).toHaveLength(5);
    // The latest solutions stay
    expect([...e2.book.values()].some((e) => 'label' in e.item && e.item.label === `S${PLOT_MAX_READINGS + 4}`)).toBe(true);
  });

  it('is complete after a reconnect and after a server restart; a save without it loads', () => {
    const { m, e1, e2, put } = setup();
    put(e1, tma('S1'));
    m.tick();
    const back = fakeConn('e2');
    m.reattach(back);
    m.tick();
    expect([...back.book.values()]).toEqual([...e2.book.values()]);
    const saved = JSON.parse(JSON.stringify(m.save()!));
    const again = Match.restore(saved);
    again.stop();
    const later = fakeConn('e2');
    again.reattach(later);
    again.stop();
    again.tick();
    expect([...later.book.values()]).toEqual([...e2.book.values()]);
    again.plot('e2', { t: 'plot', op: 'put', item: mark('A') });
    again.tick();
    expect([...later.book.keys()]).toEqual([1, 2]);
    delete saved.plots;
    const old = Match.restore(saved);
    old.stop();
    const c = fakeConn('e1');
    old.reattach(c);
    old.stop();
    old.tick();
    expect(snaps(c).at(-1)!.plot).toEqual({ ids: [], put: [] });
  });

  it('a sunk player aboard another ship has her book, not the old one', () => {
    const { lobby, m, e1, e2, e3, put } = setup();
    put(e1, mark('ALT'));
    put(e3, mark('NEU'));
    m.tick();
    m.shipOf('e1')!.alive = false;
    lobby.handle(e1, { t: 'crew', captainId: 'e3' });
    m.tick();
    // The crew of the sunk boat goes along
    for (const c of [e1, e2, e3]) expect([...c.book.values()].map((e) => 'name' in e.item && e.item.name)).toEqual(['NEU']);
  });

  it('takes nothing from a player who has seen the true picture', () => {
    const { lobby, m, e1, e2, put } = setup();
    m.shipOf('e1')!.alive = false;
    lobby.handle(e1, { t: 'debrief_now' });
    put(e1, tma('S1'));
    m.tick();
    expect(e2.book.size).toBe(0);
    expect(errors(e1).at(-1)).toMatch(/wahre Lage/);
  });

  it('refuses malformed entries', () => {
    const ok = (item: unknown, op = 'put') => !!parseClientMsg(JSON.stringify({ t: 'plot', op, item }));
    expect(ok(tma('S1'))).toBe(true);
    expect(ok(mark('A'))).toBe(true);
    expect(ok({ ...tma('S1'), x0: 1e9 })).toBe(false);
    expect(ok({ ...tma('S1'), x0: null })).toBe(false);
    expect(ok(tma('S'.repeat(25)))).toBe(false);
    expect(ok(mark('A'.repeat(17)))).toBe(false);
    expect(ok({ k: 'circle', x: 0, y: 0, r: -5 })).toBe(false);
    expect(ok({ k: 'polygon', x: 0, y: 0 })).toBe(false);
    const { m, e1, e2, put } = setup();
    // A reading from the future
    put(e1, { k: 'range', label: 'S1', t: 1e6, b: 0, r: 1000, x: 0, y: 0 });
    m.tick();
    expect(e2.book.size).toBe(0);
  });
});
