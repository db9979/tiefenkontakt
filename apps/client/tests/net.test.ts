import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ServerMsg } from '@tk/shared';

/** The link: leaving while offline, orders that go nowhere, sockets that hang. */

class FakeWs {
  static CONNECTING = 0; static OPEN = 1; static CLOSING = 2; static CLOSED = 3;
  static all: FakeWs[] = [];
  readyState = 0;
  sent: { t: string }[] = [];
  onopen?: () => void;
  onmessage?: (e: { data: string }) => void;
  onclose?: (e: { code: number }) => void;
  constructor() { FakeWs.all.push(this); }
  send(s: string): void { this.sent.push(JSON.parse(s)); }
  close(): void { this.readyState = 3; }
  open(): void { this.readyState = 1; this.onopen?.(); }
  drop(): void { this.readyState = 3; this.onclose?.({ code: 1006 }); }
  say(m: object): void { this.onmessage?.({ data: JSON.stringify(m) }); }
}
const last = () => FakeWs.all[FakeWs.all.length - 1]!;

let net: import('../src/net.js').Net;
let got: ServerMsg[];
beforeEach(async () => {
  vi.useFakeTimers();
  FakeWs.all = [];
  got = [];
  vi.stubGlobal('WebSocket', FakeWs);
  vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: () => undefined });
  vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
  net = new (await import('../src/net.js')).Net();
  net.on((m) => got.push(m));
  net.connect('Alfa');
  last().open();
  last().say({ t: 'welcome', playerId: 'p', callsign: 'Alfa' });
  last().say({ t: 'snap', s: {} });
  got = [];
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('leaving the match', () => {
  it('while offline is said after the reconnect, and the player lands in the lobby', () => {
    last().drop();
    net.send({ t: 'leave' });
    vi.advanceTimersByTime(600);
    const ws = last();
    ws.open();
    ws.say({ t: 'welcome', playerId: 'p', callsign: 'Alfa', resume: true });
    expect(ws.sent.filter((m) => m.t === 'leave')).toHaveLength(1);
    // The server resumed the match before it read the leave
    ws.say({ t: 'match', match: { id: 'm', state: 'running' } });
    ws.say({ t: 'snap', s: {} });
    ws.say({ t: 'lobby', matches: [] });
    expect(got.map((m) => m.t)).toEqual(['welcome', 'lobby']);
    expect(got[0]).toMatchObject({ resume: false });
    // Confirmed: the next match comes through again
    ws.say({ t: 'match', match: { id: 'n', state: 'lobby' } });
    expect(got.map((m) => m.t)).toEqual(['welcome', 'lobby', 'match']);
  });

  it('into a dead socket that still looks open: given up, then said again', () => {
    net.send({ t: 'leave' });
    vi.advanceTimersByTime(7000);
    expect(FakeWs.all.length).toBe(2);
    last().open();
    last().say({ t: 'welcome', playerId: 'p', callsign: 'Alfa', resume: true });
    expect(last().sent.map((m) => m.t)).toContain('leave');
  });

  it('is repeated when the server missed it (still sending snapshots)', () => {
    const ws = last();
    net.send({ t: 'leave' });
    for (let i = 0; i < 4; i++) {
      vi.advanceTimersByTime(1000);
      ws.say({ t: 'snap', s: {} });
    }
    expect(ws.sent.filter((m) => m.t === 'leave').length).toBeGreaterThan(1);
    expect(FakeWs.all.length).toBe(1);
  });

  it('confirmed on a quiet link does not cut it', () => {
    vi.advanceTimersByTime(3000);
    last().say({ t: 'end', winner: 'west', reason: '' });
    vi.advanceTimersByTime(60_000);
    net.send({ t: 'leave' });
    last().say({ t: 'lobby', matches: [] });
    vi.advanceTimersByTime(60_000);
    expect(FakeWs.all.length).toBe(1);
    expect(last().sent.filter((m) => m.t === 'leave')).toHaveLength(1);
  });
});

describe('a link that is down', () => {
  it('tells of an order that could not be sent, not of housekeeping', () => {
    const lost: string[] = [];
    net.onUnsent = (m) => lost.push(m.t);
    net.send({ t: 'order', heading: 90 });
    expect(lost).toEqual([]);
    last().drop();
    net.send({ t: 'order', heading: 100 });
    net.send({ t: 'station', id: 'horch' });
    net.send({ t: 'voice', op: 'leave' });
    net.send({ t: 'noisemaker' });
    expect(lost).toEqual(['order', 'noisemaker']);
  });

  it('gives up a socket stuck in CONNECTING and tries a new one', () => {
    last().drop();
    vi.advanceTimersByTime(600);
    expect(FakeWs.all.length).toBe(2);
    const stuck = last();
    vi.advanceTimersByTime(12_000);
    expect(stuck.readyState).toBe(3);
    expect(FakeWs.all.length).toBe(3);
    last().open();
    expect(net.state).toBe('online');
    // Whatever the old one still says is ignored
    stuck.say({ t: 'lobby', matches: [] });
    expect(got).toEqual([]);
  });
});
