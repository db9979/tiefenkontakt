import { describe, expect, it } from 'vitest';
import { type PlaneView, type ServerMsg, type Ship, type Snapshot, type World } from '@tk/shared';
import { foggedAirDef, foggedPlanes } from '../src/air-fog.js';
import { reportedTrack } from '../src/datalink.js';
import { FastForward } from '../src/fast-forward.js';
import { applyCommand } from '../src/input.js';
import { Lobby } from '../src/lobby.js';
import { Match, type Conn } from '../src/match.js';
import { spectateView } from '../src/match-io.js';
import { Ratings } from '../src/rating.js';
import { AuthStore } from '../src/auth.js';
import { DEFAULT_SETTINGS, buildScenario, terrainSeed, type ScenarioSettings } from '../src/scenario.js';

/** Nobody learns over the wire what their own ship could not know. */

type Fake = Conn & { inbox: ServerMsg[] };
const fakeConn = (id: string): Fake => {
  const inbox: ServerMsg[] = [];
  return { playerId: id, callsign: `Kpt-${id}`, inbox, send: (m) => { inbox.push(structuredClone(m)); } };
};
const snaps = (c: Fake): Snapshot[] => c.inbox.flatMap((m) => (m.t === 'snap' ? [m.s] : []));

function versus(mission: ScenarioSettings['mission'], ids = { west: ['w1'], east: ['e1'] }) {
  const m = new Match('m', 'T');
  m.settings.mission = mission;
  const conns: Record<string, Fake> = {};
  for (const team of ['west', 'east'] as const) for (const id of ids[team]) m.join((conns[id] = fakeConn(id)), team);
  m.start();
  m.stop();
  return { m, conns, w: m.world! };
}

describe('leaks on the wire', () => {
  const missions = ['groenland', 'schelf', 'fjord', 'duell', 'hafen', 'fuehlung', 'meerenge', 'aufklaerung'] as const;
  it.each(missions)('%s: no snapshot names an enemy, the match seed or an exact enemy position', (mission) => {
    const { m, conns, w } = versus(mission);
    const seed = (m as unknown as { seed: number }).seed;
    for (let i = 0; i < 900; i++) {
      for (const c of Object.values(conns)) c.inbox.length = 0;
      m.tick();
      if (i % 30) continue;
      for (const [me, foe] of [['w1', 'e1'], ['e1', 'w1']] as const) {
        const s = snaps(conns[me]!).at(-1);
        if (!s) continue;
        const text = JSON.stringify(s);
        expect(text).not.toContain(`p_${foe}`);
        expect(text).not.toContain(`Kpt-${foe}`);
        if (seed > 100_000) expect(text).not.toContain(String(seed));
        const at = w.ships.find((x) => x.id === `p_${foe}`)!.pos;
        // Both coordinates of the enemy side by side, to the metre
        const xy = [...text.matchAll(/"x":(-?[\d.]+),"y":(-?[\d.]+)/g)].some((g) => Math.abs(Number(g[1]) - at.x) < 1 && Math.abs(Number(g[2]) - at.y) < 1);
        expect(xy).toBe(false);
      }
    }
  });

  it('the seabed carries a seed of its own, the same again for the same match seed', () => {
    const slot = (playerId: string, team: 'west' | 'east', cls: 'ffg' | 'ssk') => ({ playerId, callsign: playerId, team, cls, ready: true });
    const build = (seed: number) => buildScenario([slot('a', 'west', 'ffg'), slot('b', 'east', 'ssk')], { ...DEFAULT_SETTINGS }, seed);
    const w = build(123_456_789);
    expect(w.env.seabed!.seed).toBe(terrainSeed(123_456_789));
    expect(w.env.seabed!.seed).toBeLessThan(256);
    expect(build(123_456_789).ships.map((s) => s.pos)).toEqual(w.ships.map((s) => s.pos));
  });

  it('a reconnect gets the briefing from the start, not a new look at the enemy', () => {
    const { m, conns, w } = versus('groenland');
    m.tick();
    const first = snaps(conns.w1!).at(-1)!.briefing;
    expect(first).toBeTruthy();
    for (const s of w.ships) if (s.team === 'east') s.pos = { x: s.pos.x + 40_000, y: s.pos.y - 30_000 };
    w.time += 1200;
    const again = Match.restore(JSON.parse(JSON.stringify(m.save())));
    again.stop();
    const c = fakeConn('w1');
    again.reattach(c);
    again.stop();
    again.tick();
    expect(snaps(c).at(-1)!.briefing).toEqual(first);
  });
});

describe('spectators', () => {
  it('crew that has watched is left behind when its sunk captain goes aboard a teammate', () => {
    const { m, w } = versus('groenland', { west: ['w1', 'w2', 'w3'], east: ['e1'] });
    const slot = (id: string) => m.slots.find((s) => s.playerId === id)!;
    slot('w3').crewOf = 'w1';
    w.ships.find((s) => s.id === 'p_w1')!.alive = false;
    expect(m.addSpectator(fakeConn('w3'))).toBeUndefined();
    expect(m.setCrew('w1', 'w2')).toBeUndefined();
    expect(slot('w1').crewOf).toBe('w2');
    expect(slot('w3').crewOf).toBe('w1');
  });
  it('a sunk player may watch, but then not go aboard a teammate with what they saw', () => {
    const { m, w } = versus('groenland', { west: ['w1', 'w2', 'w3'], east: ['e1'] });
    for (const id of ['p_w1', 'p_w3']) w.ships.find((s) => s.id === id)!.alive = false;
    expect(m.addSpectator(fakeConn('w1'))).toBeUndefined();
    expect(m.setCrew('w1', 'w2')).toMatch(/wahre Lage/);
    // Aboard a living teammate: back in the game, no watching
    expect(m.setCrew('w3', 'w2')).toBeUndefined();
    expect(m.addSpectator(fakeConn('w3'))).toMatch(/gehörst zu dieser Partie/);
  });

  it('nobody afloat watches a match they belong to', () => {
    const { m } = versus('groenland');
    expect(m.addSpectator(fakeConn('w1'))).toMatch(/gehörst zu dieser Partie/);
    m.leave('e1');
    expect(m.addSpectator(fakeConn('e1'))).toMatch(/gehörst zu dieser Partie/);
    expect(m.addSpectator(fakeConn('x'))).toBeUndefined();
  });

  it('photos and orders of the last minutes stay hidden', () => {
    const { m, w } = versus('groenland');
    m.tick();
    const rec = (m as unknown as { recorder: { debrief: (...a: unknown[]) => object } }).recorder;
    const base = rec.debrief(w, m.slots, { winner: 'west', reason: '' });
    const fake = { debrief: () => ({ ...base, photos: [{ t: 10 }, { t: 900 }], orders: [{ text: 'geheim' }] }) };
    w.time = 1000;
    const v = spectateView(fake as never, w, m.slots, 240);
    expect(v.photos).toEqual([{ t: 10 }]);
    expect(v.orders).toBeUndefined();
  });

  it('are told when the match ends', () => {
    const { m } = versus('groenland');
    const s = fakeConn('x');
    m.addSpectator(s);
    m.abort('Schluss');
    expect(s.inbox.at(-1)).toEqual({ t: 'removed', msg: 'Schluss' });
  });
});

describe('fast-forward between two sides', () => {
  const setup = () => {
    const ships = [{ id: 'p_a', name: 'Alpha', team: 'west', alive: true }, { id: 'p_b', name: 'U-Bravo', team: 'east', alive: true }] as unknown as Ship[];
    const book = (rows: [string, number][]) => ({ entries: () => rows.map(([id, lastSeen]) => [id, { lastSeen }]) });
    const w = { time: 100, ships, env: {}, books: new Map([['p_a', book([])], ['p_b', book([['p_a', 90]])]]) } as unknown as World;
    return { w, book, ff: new FastForward({ voters: () => ['a', 'b'], shipOf: (id) => ships.find((s) => s.id === `p_${id}`), world: () => w }) };
  };

  it('does not tell a side that the other holds a contact', () => {
    const { ff } = setup();
    expect(ff.request('a', true)).toBeUndefined();
    expect(ff.view('a')).toMatchObject({ votes: 1, need: 2, blocked: undefined });
    expect(ff.request('b', true)).toMatch(/U-Bravo/);
    expect(ff.on).toBe(false);
    expect(ff.view('b').blocked).toMatch(/U-Bravo/);
  });

  it('withdraws the vote of a side that finds somebody, and names a stop to that side only', () => {
    const { ff, w, book } = setup();
    w.books.set('p_b', book([]) as never);
    ff.request('b', true);
    w.books.set('p_b', book([['p_a', 100]]) as never);
    ff.check();
    expect(ff.view('a').votes).toBe(0);
    w.books.set('p_b', book([]) as never);
    ff.request('a', true);
    ff.request('b', true);
    expect(ff.on).toBe(true);
    ff.alert('b', 'ping', w.time);
    expect(ff.view('b').stopped).toBe('Ortungsimpuls');
    expect(ff.view('a').stopped).toBe('Ereignis');
  });
});

describe('aircraft and missiles by eye', () => {
  const own = { id: 'p_u', team: 'east', pos: { x: 0, y: 0 } } as Ship;
  const w = { env: { seed: 4711, airdef: { sams: [{ id: 'S1', team: 'west', pos: { x: 20_000, y: 0 }, from: { x: 0, y: 0 } }] } } } as unknown as World;
  const plane: PlaneView = { id: 'Hp_e1-120', kind: 'helo', side: 'hostile', bearing: 90, via: ['visual'], rough: true, x: 10_000, y: 0, alt: 300, heading: 47, speedKn: 93 };

  it('blurs range and height on the server, keeps the bearing, hides the mother ship', () => {
    const [p] = foggedPlanes(w, own, [plane]);
    expect(p!.id).not.toContain('e1');
    expect(p!.y).toBe(0);
    expect(p!.x).not.toBe(10_000);
    expect(Math.abs(p!.x! - 10_000)).toBeLessThanOrEqual(2500);
    expect(p!.alt! / p!.x!).toBeCloseTo(0.03, 3);
    expect(foggedPlanes(w, own, [plane])[0]).toEqual(p);
  });

  it('leaves a radar fix alone', () => {
    expect(foggedPlanes(w, own, [{ ...plane, id: 'R3', rough: undefined, via: ['radar'] }])[0]).toMatchObject({ id: 'R3', x: 10_000, alt: 300 });
  });

  it('shows a foreign missile with a stub of its trail, not its launcher', () => {
    const v = foggedAirDef(w, own, { missiles: [{ id: 'S1', x: 20_000, y: 0, alt: 1, fromX: 0, fromY: 0, heading: 90, own: false, targetId: 'Hp_e1-1', age: 3 }] })!;
    expect(v.missiles[0]).toMatchObject({ fromX: 17_000, fromY: 0, targetId: '' });
  });
});

describe('knowledge aboard', () => {
  it('the VDS goes to 150 m while no layer has been measured', () => {
    const { w } = versus('groenland');
    const s = w.ships.find((x) => x.id === 'p_w1')!;
    s.speed = 2;
    s.btLayer = undefined;
    w.env.layerDepth = 60;
    const err = applyCommand(w, s, { t: 'toggle', what: 'vds', on: true });
    if (!err) expect(s.vdsOrder).toBe(150);
    else expect(err).toMatch(/VDS/);
  });

  it('a relayed track stays as reported until the next net cycle', () => {
    const w = { time: 100, ships: [], env: {} } as unknown as World;
    const mate = { id: 'p_m', pos: { x: 0, y: 0 }, heading: 0, speed: 0 } as Ship;
    const tr = { label: 'S1', firstSeen: 1, lastSeen: 50, bearing: 10, se: 5, sensors: [], history: [{ t: 2, b: 10, ox: 0, oy: 0 }] };
    const a = reportedTrack(w, mate, tr as never)!;
    tr.se = 30;
    expect(reportedTrack(w, mate, tr as never)!.se).toBe(a.se);
    w.time += 120;
    expect(reportedTrack(w, mate, tr as never)!.se).toBe(30);
  });

  it('the enemy is not shown who went aboard whom after a sinking', () => {
    const { m, conns, w } = versus('groenland', { west: ['w1', 'w2'], east: ['e1'] });
    w.ships.find((s) => s.id === 'p_w1')!.alive = false;
    expect(m.setCrew('w1', 'w2')).toBeUndefined();
    const last = (c: Fake) => c.inbox.flatMap((x) => (x.t === 'match' ? [x.match] : [])).at(-1)!.slots.find((s) => s.playerId === 'w1')!;
    expect(last(conns.w2!).crewOf).toBe('w2');
    expect(last(conns.e1!).crewOf).toBeUndefined();
    expect(last(conns.e1!).transferred).toBeUndefined();
  });
});

describe('leaving and coming back', () => {
  const pair = () => {
    const lobby = new Lobby();
    const a = fakeConn('a'), b = fakeConn('b');
    for (const c of [a, b]) lobby.connect(c);
    lobby.handle(a, { t: 'create_match', name: 'T' });
    const m = lobby.matchOf('a')!;
    lobby.handle(b, { t: 'join', matchId: m.id, team: 'west' });
    return { lobby, a, b, m };
  };
  const run = (x: ReturnType<typeof pair>) => {
    for (const c of [x.a, x.b]) x.lobby.handle(c, { t: 'ready', ready: true });
    x.m.stop();
    x.m.tick();
    return x;
  };

  it('who left on purpose has no vote and is not pulled back after a restart', () => {
    const { lobby, a, m } = run(pair());
    lobby.handle(a, { t: 'leave' });
    expect(m.ff.view('b').need).toBe(1);
    const again = Match.restore(JSON.parse(JSON.stringify(m.save())));
    again.stop();
    const next = new Lobby();
    next.adopt(again);
    expect(next.matchOf('a')).toBeUndefined();
    expect(next.matchOf('b')).toBe(again);
  });

  it('the others keep a finished match when the first one leaves', () => {
    const { lobby, a, b, m } = run(pair());
    m.world!.time = 1e9;
    m.tick();
    expect(m.state).toBe('ended');
    lobby.handle(a, { t: 'leave' });
    expect(lobby.matchOf('b')).toBe(m);
    lobby.prune(Date.now() + 31 * 60_000);
    expect(lobby.allMatches()).toHaveLength(0);
    expect(b.inbox.some((x) => x.t === 'debrief')).toBe(true);
  });

  it('a captain changing sides leaves the crew behind, and a full side stays full', () => {
    const { lobby, a, b, m } = pair();
    lobby.handle(b, { t: 'crew', captainId: 'a' });
    expect(m.slots.find((s) => s.playerId === 'b')!.crewOf).toBe('a');
    lobby.handle(a, { t: 'join', matchId: m.id, team: 'east' });
    expect(m.slots.find((s) => s.playerId === 'b')!.crewOf).toBeUndefined();
    for (let i = 0; m.slots.filter((s) => s.team === 'west').length < 4 && i < 8; i++) if (m.join(fakeConn(`x${i}`), 'west')) break;
    const full = m.join(fakeConn('y'), 'west');
    if (full) expect(m.join(a, 'west')).toBe('Team ist voll');
  });

  it('a win against an empty side earns no rating', () => {
    const r = new Ratings(new AuthStore(':memory:').db);
    expect(r.update({ stats: [{ playerId: 'u1', team: 'west', won: true }] } as never)).toEqual({});
  });
});

