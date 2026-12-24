import { describe, expect, it } from 'vitest';
import type { PlayerSlot, ServerMsg, Snapshot } from '@tk/shared';
import { AWAY_TICKS, fillSlots } from '../src/helm.js';
import { Lobby } from '../src/lobby.js';
import { Match, type Conn } from '../src/match.js';

/** The AI steers a ship exactly while no human is aboard: filling up, leaving, lost links, coming aboard later. */

type Fake = Conn & { inbox: ServerMsg[] };
function fakeConn(id: string): Fake {
  const inbox: ServerMsg[] = [];
  return { playerId: id, callsign: id, inbox, send: (m) => inbox.push(m) };
}
const snap = (c: Fake): Snapshot | undefined => {
  for (let i = c.inbox.length - 1; i >= 0; i--) {
    const m = c.inbox[i]!;
    if (m.t === 'snap') return m.s;
  }
  return undefined;
};
const alerts = (c: Fake) => c.inbox.flatMap((m) => (m.t === 'snap' ? (m.s.alerts ?? []).map((x) => x.text) : []));
const lastError = (c: Fake) => c.inbox.filter((m) => m.t === 'error').map((m) => (m as { msg: string }).msg).at(-1);
const slot = (playerId: string, team: 'west' | 'east', cls: PlayerSlot['cls'], more: Partial<PlayerSlot> = {}): PlayerSlot => ({ playerId, callsign: playerId, team, cls, ready: true, ...more });

function enter(lobby: Lobby, id: string): Fake {
  const c = fakeConn(id);
  lobby.connect(c);
  lobby.resume(c);
  return c;
}

/** Two escorts (a, b) and a boat (e) in a running match. */
function three() {
  const lobby = new Lobby();
  const [a, b, e] = ['a', 'b', 'e'].map((id) => enter(lobby, id)) as [Fake, Fake, Fake];
  lobby.handle(a, { t: 'create_match', name: 'T' });
  const m = lobby.matchOf('a')!;
  lobby.handle(b, { t: 'join', matchId: m.id, team: 'west' });
  lobby.handle(e, { t: 'join', matchId: m.id, team: 'east' });
  for (const c of [a, b, e]) lobby.handle(c, { t: 'ready', ready: true });
  m.stop();
  m.tick();
  const ship = (id: string) => m.world!.ships.find((s) => s.id === `p_${id}`)!;
  return { lobby, m, a, b, e, ship };
}

describe('filling up with AI ships', () => {
  const g = { fillBots: true, mission: 'groenland' } as const;
  const cls = (s: PlayerSlot[]) => s.map((x) => `${x.team[0]}:${x.cls}`).sort();

  it('gives both sides the same number of ships, at least two', () => {
    expect(cls(fillSlots([slot('a', 'west', 'ffg')], g))).toEqual(['e:ssk', 'e:ssn', 'w:ffg']);
    expect(cls(fillSlots([slot('a', 'east', 'ssk')], g))).toEqual(['e:ssn', 'w:ffg', 'w:ffg']);
    expect(cls(fillSlots([slot('a', 'west', 'ffg'), slot('b', 'west', 'kor'), slot('c', 'west', 'ffv'), slot('e', 'east', 'ssn')], g))).toEqual(['e:ssk', 'e:ssk']);
  });

  it('counts captains only, keeps to one against one in the duel and leaves the campaign alone', () => {
    expect(fillSlots([slot('a', 'west', 'ffg'), slot('b', 'west', 'ffg', { crewOf: 'a' })], g).filter((s) => s.team === 'west')).toHaveLength(1);
    expect(cls(fillSlots([slot('a', 'west', 'ssn')], { ...g, mission: 'duell' }))).toEqual(['e:ssk']);
    expect(cls(fillSlots([slot('a', 'west', 'ffg')], { ...g, campaign: true }))).toEqual(['e:ssk', 'e:ssn']);
    expect(fillSlots([slot('a', 'west', 'ffg')], { ...g, fillBots: false })).toEqual([]);
  });
});

describe('the AI at an abandoned helm', () => {
  it('takes the ship of a captain who leaves, and gives her back when he returns', () => {
    const { lobby, m, a, b, ship } = three();
    expect(ship('b').ai).toBeFalsy();
    lobby.handle(b, { t: 'leave' });
    expect(ship('b')).toMatchObject({ ai: true, autoNav: true });
    for (let i = 0; i < 30; i++) m.tick();
    expect(alerts(a).includes(`KI FÜHRT JETZT ${ship('b').name}`)).toBe(true);
    lobby.handle(b, { t: 'join', matchId: m.id, team: 'east' });
    expect(lastError(b)).toMatch(/anderen Seite/);
    lobby.handle(b, { t: 'join', matchId: m.id, team: 'west' });
    expect(ship('b').ai).toBe(false);
    m.tick();
    expect(snap(b)!.own.id).toBe('p_b');
  });

  it('waits a minute after a lost link', () => {
    const { lobby, m, b, ship } = three();
    lobby.disconnect(b);
    for (let i = 0; i < AWAY_TICKS - 1; i++) m.tick();
    expect(ship('b').ai).toBeFalsy();
    m.tick();
    expect(ship('b').ai).toBe(true);
    lobby.connect(b);
    lobby.resume(b);
    m.stop();
    m.tick();
    expect(ship('b').ai).toBe(false);
  });

  it('leaves the helm to the crew, and the ship alone when the AI does not fill up', () => {
    const x = three();
    x.m.slots.find((s) => s.playerId === 'b')!.crewOf = 'a';
    x.lobby.handle(x.a, { t: 'leave' });
    expect(x.ship('a').ai).toBeFalsy();
    const y = three();
    y.m.settings.fillBots = false;
    y.lobby.handle(y.b, { t: 'leave' });
    expect(y.ship('b').ai).toBeFalsy();
  });

  it('is still at the helm after a restart', () => {
    const { lobby, m, b, ship } = three();
    lobby.handle(b, { t: 'leave' });
    const again = Match.restore(JSON.parse(JSON.stringify(m.save())));
    again.stop();
    expect(again.world!.ships.find((s) => s.id === ship('b').id)!.ai).toBe(true);
    expect(again.summary().seats).toContain('west');
  });
});

describe('coming aboard a running match', () => {
  it('takes over an AI ship with her briefing and track book, unseen by the other side', () => {
    const { lobby, m, a, e } = three();
    const n = enter(lobby, 'n');
    const list = n.inbox.find((x) => x.t === 'lobby');
    expect(list?.t === 'lobby' && list.matches[0]!.seats).toEqual(['east']);
    lobby.handle(n, { t: 'join', matchId: m.id, team: 'west' });
    expect(lastError(n)).toMatch(/kein Schiff frei/);
    lobby.handle(n, { t: 'join', matchId: m.id, team: 'east' });
    m.tick();
    expect(snap(n)).toMatchObject({ own: { id: 'p_bot-e1' }, crew: ['n'] });
    expect(m.world!.ships.find((s) => s.id === 'p_bot-e1')!.ai).toBe(false);
    expect(n.inbox.some((x) => x.t === 'snap' && !!x.s.briefing)).toBe(true);
    lobby.handle(n, { t: 'order', heading: 77 });
    for (let i = 0; i < 100; i++) m.tick();
    expect(m.world!.ships.find((s) => s.id === 'p_bot-e1')!.order.heading).toBe(77);
    expect(alerts(e).some((x) => x.startsWith('n IST AN BORD'))).toBe(true);
    expect(JSON.stringify(a.inbox.filter((x) => x.t === 'snap'))).not.toContain('AN BORD');
    // The seat is taken; the players never learn from the list where the AI steers
    expect(m.summary().seats).toBeUndefined();
    expect(m.lobby('a').seats).toBeUndefined();
    lobby.handle(n, { t: 'leave' });
    expect(m.world!.ships.find((s) => s.id === 'p_bot-e1')!.ai).toBe(true);
  });

  it('refuses spectators: they have seen the true picture', () => {
    const { lobby, m } = three();
    const n = enter(lobby, 'n');
    lobby.handle(n, { t: 'spectate', matchId: m.id });
    lobby.handle(n, { t: 'join', matchId: m.id, team: 'east' });
    expect(lastError(n)).toMatch(/wahre Lage/);
    expect(m.shipOf('n')).toBeUndefined();
  });

  it('opens by invite link, but not in a solo set piece', () => {
    const { lobby, m } = three();
    const n = enter(lobby, 'n');
    lobby.handle(n, { t: 'join_code', matchId: m.id });
    expect(m.shipOf('n')?.id).toBe('p_bot-e1');
    const p = enter(lobby, 'p');
    lobby.handle(p, { t: 'solo', team: 'west', weekly: true });
    const wk = lobby.matchOf('p')!;
    wk.stop();
    const q = enter(lobby, 'q');
    lobby.handle(q, { t: 'join_code', matchId: wk.id });
    expect(lastError(q)).toMatch(/kein Schiff frei/);
  });

  it('lets a sunk player go aboard an AI ship of the own side', () => {
    const { lobby, m, e, ship } = three();
    ship('e').alive = false;
    m.tick();
    expect(snap(e)!.boardable?.map((x) => x.captainId)).toEqual(['bot-e1']);
    lobby.handle(e, { t: 'crew', captainId: 'bot-e1' });
    m.tick();
    expect(snap(e)!.own.id).toBe('p_bot-e1');
    expect(ship('bot-e1').ai).toBe(false);
  });
});

describe('pause', () => {
  it('stops the clock for a player alone, not with others', () => {
    const lobby = new Lobby();
    const p = enter(lobby, 'p');
    lobby.handle(p, { t: 'solo', team: 'west' });
    const m = lobby.matchOf('p')!;
    m.stop();
    m.tick();
    expect(snap(p)!.paused).toBe(false);
    lobby.handle(p, { t: 'pause', on: true });
    const t0 = m.world!.time;
    for (let i = 0; i < 5; i++) m.tick();
    expect(m.world!.time).toBe(t0);
    expect(snap(p)).toMatchObject({ paused: true, timeScale: 0 });
    lobby.handle(p, { t: 'pause', on: false });
    m.tick();
    expect(m.world!.time).toBeGreaterThan(t0);
    const x = three();
    expect(snap(x.a)!.paused).toBeUndefined();
    x.lobby.handle(x.a, { t: 'pause', on: true });
    expect(lastError(x.a)).toMatch(/allein/);
  });
});

describe('rematch', () => {
  it('puts everyone into one follow-up match with the sides swapped', () => {
    const { lobby, m, a, b, e } = three();
    m.world!.time = 1e7;
    m.tick();
    const d = a.inbox.find((x) => x.t === 'debrief');
    const setup = d?.t === 'debrief' ? d.d.setup! : undefined!;
    lobby.handle(a, { t: 'rematch', swap: true, setup });
    const next = lobby.matchOf('a')!;
    expect(next.id).not.toBe(m.id);
    expect(e.inbox).toContainEqual({ t: 'rematch_offer', by: 'a', swap: true });
    // The first one's choice stands, whatever button the others press
    lobby.handle(e, { t: 'rematch', swap: false, setup });
    lobby.handle(b, { t: 'rematch', swap: true, setup });
    expect(lobby.matchOf('b')).toBe(next);
    expect(next.slots.map((s) => [s.playerId, s.team])).toEqual([['a', 'east'], ['e', 'west'], ['b', 'east']]);
    expect(next.state).toBe('lobby');
  });
});
