import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { distance, type Debrief, type ServerMsg, type Ship } from '@tk/shared';
import { ArenaGame, DEFAULT_ARENA } from '../src/arena.js';
import { parseClientMsg } from '../src/input.js';
import { Lobby } from '../src/lobby.js';
import { Match, SPECTATE_DELAY, type Conn } from '../src/match.js';
import { cutPicture, finishPicture, samplePicture, type PictureState } from '../src/picture.js';
import { ReplayStore } from '../src/replays.js';

function fakeConn(id: string): Conn & { inbox: ServerMsg[] } {
  const inbox: ServerMsg[] = [];
  return { playerId: id, callsign: id, inbox, send: (m) => inbox.push(m) };
}

/** Escort a against the AI pack; the enemy boat e is held as S1 at a chosen bearing. */
function game() {
  const lobby = new Lobby();
  const a = fakeConn('a');
  lobby.connect(a);
  lobby.resume(a);
  lobby.handle(a, { t: 'create_match', name: 'T' });
  const m = lobby.matchOf('a')!;
  lobby.handle(a, { t: 'ready', ready: true });
  m.stop();
  const w = m.world!;
  const own = m.shipOf('a')!;
  const e = w.ships.find((s) => s.team === 'east' && s.id.startsWith('p_'))!;
  const hear = (bearing: number, range?: number) => w.books.get(own.id)!.ingest({ observerId: own.id, targetId: e.id, sensor: range ? 'active' : 'hull', time: w.time, bearing, range, se: 10 });
  if (!w.books.get(own.id)) m.tick();
  for (let i = 0; i < 20 && !w.books.get(own.id); i++) m.tick();
  return { lobby, m, w, a, own, e, hear };
}

const at = (w: { time: number }, t: number) => (w.time = t);

describe('the crew\'s picture for the debrief', () => {
  it('keeps the picture of a late joiner aboard an AI ship from the moment they step aboard', () => {
    const { w, own, e, hear } = game();
    const s: PictureState = {};
    own.ai = true;
    at(w, 3000); hear(40); samplePicture(w, s);
    expect(s[own.id]).toBeUndefined();
    own.ai = false;
    at(w, 3030); hear(41); samplePicture(w, s);
    expect(s[own.id]!.c.find((c) => c[0] === e.id)![2]).toEqual([[3030, 41, 0, 1]]);
  });

  it('writes a contact down on change only, and when it was lost', () => {
    const { w, own, e, hear } = game();
    const s: PictureState = {};
    const pts = () => s[own.id]!.c.filter((c) => c[0] === e.id).at(-1)![2];
    at(w, 3000); hear(40); samplePicture(w, s);
    at(w, 3030); hear(41); samplePicture(w, s);
    expect(pts()).toEqual([[3000, 40, 0, 1]]);
    at(w, 3060); hear(46); samplePicture(w, s);
    at(w, 3090); hear(46, 5230); samplePicture(w, s);
    // Still fresh by the last measurement, then lost
    at(w, 3120); samplePicture(w, s);
    at(w, 3180); samplePicture(w, s);
    at(w, 3210); samplePicture(w, s);
    expect(pts()).toEqual([[3000, 40, 0, 1], [3060, 46, 0, 1], [3090, 46, 5250, 5], [3180]]);
  });

  it('keeps what was assumed at the shot beside the truth, and never refuses a shot for a bad note', () => {
    const { lobby, m, w, a, own, e, hear } = game();
    const label = hear(40).label;
    lobby.handle(a, parseClientMsg(JSON.stringify({ t: 'rocket', bearing: 40, range: 5000, aim: { label, range: 5000, kn: 8 } }))! as never);
    m.recorder.step(w);
    const shot = m.recorder.debrief(w, m.slots, { winner: 'west', reason: '' }).picture![own.id]!.s![0]!;
    expect(shot).toMatchObject({ what: 'rocket', label, id: e.id, r: 5000, kn: 8, tr: Math.round(distance(own.pos, e.pos)) });
    const odd = parseClientMsg(JSON.stringify({ t: 'fire', heading: 10, enableAfter: 500, mode: 'active', searchDepth: 100, speedKn: 45, aim: { label: '<b>', range: 'x' } }));
    expect(odd).toMatchObject({ t: 'fire', heading: 10 });
    expect((odd as { aim?: unknown }).aim).toBeUndefined();
  });

  it('records classifications, and hides periscope ranges and named classes from a Profi crew', () => {
    const { m, w, own, e, hear } = game();
    const label = hear(40).label;
    expect(m.classify('a', label, 'merchant')).toBeUndefined();
    expect(m.recorder.s.picture![own.id]!.m!.at(-1)).toEqual([Math.round(w.time), e.id, label, 'merchant']);
    const s: PictureState = { p_a: { c: [[e.id, 'V1', [[0, 10, -4000, 16]], 5]] } };
    const slot = { playerId: 'a', callsign: 'a', team: 'west' as const, cls: 'ffg' as const, ready: true };
    expect(finishPicture(s, [{ ...slot, realism: 'profi' }])!.p_a!.c).toEqual([[e.id, 'V1', [[0, 10, 0, 16]]]]);
    expect(finishPicture(s, [slot])!.p_a!.c).toEqual([[e.id, 'V1', [[0, 10, 4000, 16]], 5]]);
  });

  it('is cut off by the same delay as the truth while the match runs, and spectators get none', () => {
    const { lobby, m, w, a, own, e, hear } = game();
    for (const [t, b] of [[3000, 40], [3300, 60], [3600, 80]] as const) {
      at(w, t);
      hear(b);
      samplePicture(w, (m.recorder.s.picture ??= {}));
      m.classify('a', 'S1', 'merchant');
    }
    expect(JSON.stringify(a.inbox)).not.toContain('"picture"');
    own.alive = false;
    lobby.handle(a, { t: 'debrief_now' });
    const msg = a.inbox.filter((x) => x.t === 'debrief').pop() as { d: Debrief };
    const cutoff = w.time - SPECTATE_DELAY;
    const pic = msg.d.picture!;
    const times = Object.values(pic).flatMap((p) => [...p.c.flatMap((c) => c[2].map((x) => x[0])), ...(p.m ?? []).map((x) => x[0]), ...(p.s ?? []).map((x) => x.t)]);
    expect(times.length).toBeGreaterThan(0);
    expect(Math.max(...times)).toBeLessThanOrEqual(cutoff);
    expect(Object.keys(pic).every((id) => w.ships.find((s) => s.id === id)?.team === 'west')).toBe(true);
    expect(pic[own.id]!.c.find((c) => c[0] === e.id)).toBeDefined();
    const eye = fakeConn('z');
    m.addSpectator(eye);
    const seen = eye.inbox.find((x) => x.t === 'spectate') as { d: Debrief };
    expect(seen.d.picture).toBeUndefined();
  });

  it('gives a sunk player no labels, marks or shots of a mate', () => {
    const s: PictureState = {
      p_a: { c: [['e', 'S1', [[10, 5, 0, 1]]]], m: [[10, 'e', 'S1', 'submarine']] },
      p_b: { c: [['e', 'S9', [[10, 5, 0, 1], [500, 9, 0, 1]]]], m: [[10, 'e', 'S9', 'submarine']], s: [{ t: 10, what: 'rocket', label: 'S9', id: 'e', tr: 1, tkn: 1 }] },
      p_x: { c: [['a', 'S2', [[10, 5, 0, 1]]]] },
    };
    expect(cutPicture(s, 'p_a', new Set(['p_a', 'p_b']), 100)).toEqual({ p_a: s.p_a, p_b: { c: [['e', '', [[10, 5, 0, 1]]]] } });
  });

  it('survives a save, opens saves without it, and stays out of shared replays and bot matches', () => {
    const { m, w, own, hear } = game();
    at(w, 3000);
    hear(40);
    samplePicture(w, (m.recorder.s.picture ??= {}));
    const saved = JSON.parse(JSON.stringify(m.save()!));
    const back = Match.restore(JSON.parse(JSON.stringify(saved)));
    back.stop();
    expect(back.recorder.s.picture).toEqual(JSON.parse(JSON.stringify(m.recorder.s.picture)));
    delete saved.recorder.picture;
    const old = Match.restore(saved);
    old.stop();
    old.recorder.step(old.world!);
    const d = old.recorder.debrief(old.world!, old.slots, { winner: 'west', reason: '' });
    expect(d.picture![own.id]).toBeDefined();
    const store = new ReplayStore(new DatabaseSync(':memory:'), { keepDays: 1, maxBytes: 2_000_000, maxCount: 5 });
    const r = store.create('k', d) as { id: string };
    expect(store.get(r.id)!.frames.length).toBe(d.frames.length);
    expect(store.get(r.id)!.picture).toBeUndefined();
    const g = new ArenaGame({ ...DEFAULT_ARENA, timeLimitMin: 10 }, 3, true);
    while (!g.step(2000));
    expect(g.debrief()!.picture).toBeUndefined();
  });

  it('stays small', () => {
    const { m, w, own, hear } = game();
    const s: PictureState = {};
    // 40 min of one contact drifting 1° a minute, measured every second
    for (let t = 3000; t < 5400; t += 15) {
      at(w, t);
      hear(Math.round((t - 3000) / 60) % 360);
      samplePicture(w, s);
    }
    const c = s[own.id]!.c.find((x) => x[1] === 'S1') ?? s[own.id]!.c[0]!;
    expect(JSON.stringify(c).length).toBeLessThan(500);
    expect((m.world!.ships as Ship[]).length).toBeGreaterThan(1);
  });
});
