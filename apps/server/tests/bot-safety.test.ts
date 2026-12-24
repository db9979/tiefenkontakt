import { describe, expect, it } from 'vitest';
import {
  KN, bookFor, createConvoy, fireSsm, createShip, createWorld, depthAt, distance, headingVec, installAir, installBoats, installWeapons, stepWorld,
  type ContactTrack, type Detection, type Ship, type Vec2, type World,
} from '@tk/shared';
import { ArenaGame, DEFAULT_ARENA } from '../src/arena.js';
import { aimFouled, escortTraffic, neutralsKnown, runTraffic, shotFouled } from '../src/bots/clearance.js';
import { isNeutral, maxSafeDepth, newMemory, type BotMemory } from '../src/bots/common.js';
import { RECON_ERR_M } from '../src/bots/convoy-estimate.js';
import { planSide } from '../src/bots/escort-team.js';
import { thinkFrigate } from '../src/bots/frigate.js';
import { heloProsecute } from '../src/bots/helo.js';
import { BotCrew } from '../src/bots/index.js';
import { considerMine } from '../src/bots/mines.js';
import { quietEcho, radarLook, steadyPaint } from '../src/bots/veteran-escort.js';
import { escortTask } from '../src/escort-command.js';

const CONTAINER = [12, 60, 120, 180];
const TRAWLER = [30, 90, 270];

/** Put a detection of `target` into the observer's book, as the sensor would report it. */
function hold(w: World, m: BotMemory, s: Ship, id: string, at: Vec2, sensor: Detection['sensor'], tonals?: number[], marks: { shaftHz?: number; bladeHz?: number } = {}): ContactTrack {
  m.track.push({ t: w.time, x: s.pos.x, y: s.pos.y });
  const b = ((Math.atan2(at.x - s.pos.x, at.y - s.pos.y) * 180) / Math.PI + 360) % 360;
  const ranged = sensor === 'active' || sensor === 'radar' || sensor === 'periscope';
  return bookFor(w, s.id).ingest({
    observerId: s.id, targetId: id, sensor, time: w.time, bearing: b, se: 20, ...(ranged ? { range: distance(s.pos, at) } : {}),
    ...(tonals ? { evidence: { tonals: tonals.map((hz) => ({ hz, snr: 15 })), ...marks } } : {}),
  });
}

function duelWorld() {
  const f = createShip({ id: 'p_bot-w1', cls: 'ffg', name: 'F', team: 'west', pos: { x: 0, y: 0 }, heading: 0, speedKn: 10 });
  const u = createShip({ id: 'p_bot-e1', cls: 'ssk', name: 'U', team: 'east', pos: { x: 0, y: 6000 }, heading: 0, speedKn: 3, depth: 60 });
  const w = createWorld([f, u], 5, { layerDepth: 80, layerLoss: 12, seaState: 2 });
  installWeapons(w);
  installAir(w);
  w.time = 1000;
  return { w, f, u, m: newMemory(f.id) };
}

describe('escorts and neutral traffic', () => {
  it('a container ship with a boat-like screw makes no datum for the team', () => {
    const { w, f, m } = duelWorld();
    // Six blades: the class vote says submarine
    m.votes = { S1: { submarine: 9 } };
    for (let i = 0; i < 3; i++, w.time += 20) hold(w, m, f, 'n1', { x: 3000, y: 5000 }, 'active', CONTAINER, { shaftHz: 1.4, bladeHz: 8.4 });
    planSide(w, 'west', new Map([[f.id, m]]), 'normal');
    expect(w.env.hunt?.west?.datum).toBeUndefined();
  });

  it('a neutral once recognised stays one on a weak look, for the hunter without the wait of four minutes', () => {
    const { w, f, m } = duelWorld();
    const t = hold(w, m, f, 'n1', { x: 3000, y: 5000 }, 'hull', TRAWLER);
    expect(isNeutral(w, f, t, m)).toBe(false);
    expect(isNeutral(w, f, t, m, 0)).toBe(true);
    // Only the 30 Hz line left: reads like a snorkelling coastal boat
    w.time += 60;
    hold(w, m, f, 'n1', { x: 3000, y: 5000 }, 'hull', [30]);
    expect(isNeutral(w, f, t, undefined, 0)).toBe(false);
    expect(isNeutral(w, f, t, m, 0)).toBe(true);
  });

  /** The escort holds the boat on two echoes; does a rocket go? */
  const fires = (trawlerAt?: Vec2, known = true) => {
    const { w, f, u, m } = duelWorld();
    if (trawlerAt) w.ships.push(createShip({ id: 'n1', cls: 'fischer', name: 'N', team: 'neutral', pos: trawlerAt, heading: 0, speedKn: 4 }));
    m.votes = { S1: { submarine: 9 } };
    m.xbtDone = true;
    for (const t of [700, 980, 995]) {
      w.time = t;
      hold(w, m, f, u.id, u.pos, 'active');
      if (trawlerAt && known) hold(w, m, f, 'n1', trawlerAt, 'active', TRAWLER);
    }
    w.time = 1000;
    thinkFrigate(w, m, f, 'normal');
    return w.weapons!.pending.length;
  };
  it('no rocket near a trawler the ship holds; one she knows nothing of does not stop it (no truth)', () => {
    expect(fires()).toBe(1);
    expect(fires({ x: 1500, y: 6500 })).toBe(0);
    expect(fires({ x: 6000, y: 2000 })).toBe(1);
    expect(fires({ x: 1500, y: 6500 }, false)).toBe(1);
  });

  it('a neutral on the bearing of an own ship still counts', () => {
    const { w, f, m } = duelWorld();
    w.ships.push(createShip({ id: 'm1', cls: 'merchant', name: 'M', team: 'west', pos: { x: 1000, y: 13_000 }, heading: 0, speedKn: 9 }));
    hold(w, m, f, 'n1', { x: 500, y: 6500 }, 'active', TRAWLER);
    expect(aimFouled(escortTraffic(w, m, f), { x: 0, y: 6000 }, 3000)).toBe(true);
  });

  it('an old range on a neutral leaves room for where she may have gone since', () => {
    const { w, f, m } = duelWorld();
    hold(w, m, f, 'n1', { x: 4000, y: 6000 }, 'active', CONTAINER);
    expect(aimFouled(escortTraffic(w, m, f), { x: 0, y: 6000 }, 3000)).toBe(false);
    w.time += 110;
    expect(aimFouled(escortTraffic(w, m, f), { x: 0, y: 6000 }, 3000)).toBe(true);
  });

  it('what another escort holds counts over the datalink', () => {
    const { w, f, m } = duelWorld();
    const mate = createShip({ id: 'p_bot-w2', cls: 'ffg', name: 'G', team: 'west', pos: { x: 8000, y: 0 }, heading: 0, speedKn: 10 });
    w.ships.push(mate);
    hold(w, newMemory(mate.id), mate, 'n1', { x: 500, y: 6500 }, 'active', TRAWLER);
    expect(aimFouled(escortTraffic(w, m, f), { x: 0, y: 6000 }, 3000)).toBe(true);
    expect(aimFouled(escortTraffic(w, m, f), { x: 0, y: 12_000 }, 3000)).toBe(false);
  });

  it('VETERAN: a quiet echo gets a short radar look; a steady paint is a surface ship, single paints of a mast are not', () => {
    for (const [every, ship] of [[1, true], [3, false]] as const) {
      const { w, f, m } = duelWorld();
      const at = { x: 0, y: 6000 };
      hold(w, m, f, 'x', at, 'active');
      w.time += 20;
      const t = hold(w, m, f, 'x', at, 'active');
      expect(quietEcho(w, f, t, m)).toBe(true);
      radarLook(w, f, m);
      expect(f.radarOn).toBe(true);
      for (let i = 1; i <= 13; i++) {
        w.time++;
        if (i % every === 0) hold(w, m, f, 'x', at, 'radar');
        radarLook(w, f, m);
      }
      expect(f.radarOn).toBe(false);
      expect(steadyPaint(t, w.time)).toBe(ship);
      expect(quietEcho(w, f, t, m)).toBe(!ship);
      // Not again and again for the same echo
      radarLook(w, f, m);
      expect(f.radarOn).toBe(false);
    }
  });
});

describe('boats and neutral traffic', () => {
  it('a neutral in the boat\'s own book fouls the search run; one she does not hold is unknown to her', () => {
    const { w, u } = duelWorld();
    const m = newMemory(u.id);
    const at = { x: 500, y: 11_000 };
    w.ships.push(createShip({ id: 'n1', cls: 'faehre', name: 'N', team: 'neutral', pos: at, heading: 0, speedKn: 10 }));
    expect(neutralsKnown(w, m, u)).toHaveLength(0);
    const t = hold(w, m, u, 'n1', at, 'periscope');
    t.classified = 'faehre';
    const known = neutralsKnown(w, m, u);
    expect(known).toHaveLength(1);
    expect(distance(known[0]!.at!, at)).toBeLessThan(5);
    // Target 4 km north: the ferry lies 1 km behind it
    expect(shotFouled(known, u.pos, 0, 4000, 2400)).toBe(true);
    // Another target abeam, or the seeker opening well past a neutral close to the boat: clear
    expect(shotFouled(known, u.pos, 60, 4000, 2400)).toBe(false);
    expect(shotFouled(known, { x: 0, y: 8000 }, 0, 9000, 6000)).toBe(false);
  });

  it('a boat of her own pack in the search run holds the shot (datalink position)', () => {
    const { w, u } = duelWorld();
    w.ships.push(createShip({ id: 'p_bot-e2', cls: 'ssn', name: 'V', team: 'east', pos: { x: 800, y: 10_000 }, heading: 0, speedKn: 4, depth: 60 }));
    const t = runTraffic(w, newMemory(u.id), u);
    expect(shotFouled(t, u.pos, 0, 4000, 2400)).toBe(true);
    expect(shotFouled(t, u.pos, 90, 4000, 2400)).toBe(false);
  });

  it('heard only, a neutral on the line of fire holds the shot', () => {
    const b = { from: { x: 0, y: 0 }, b: 2 };
    expect(shotFouled([b], { x: 0, y: 0 }, 0, 5000, 3000)).toBe(true);
    expect(shotFouled([{ ...b, b: 12 }], { x: 0, y: 0 }, 0, 5000, 3000)).toBe(false);
  });
});

describe('depth orders and the bottom', () => {
  it('a boat evading a torpedo over a shelf crosses the layer only as far as the water allows', () => {
    const u = createShip({ id: 'p_bot-e1', cls: 'ssk', name: 'E', team: 'east', pos: { x: 0, y: 0 }, heading: 0, speedKn: 5, depth: 60 });
    const w = createWorld([u], 7, { layerDepth: 120, layerLoss: 12, seaState: 2, seabed: { kind: 'schelf', seed: 7 } });
    // Water in which the layer can be crossed, but not by fifty metres
    while (depthAt(w.env.seabed, u.pos.x, 0) > 165) u.pos.x += 100;
    const bottom = depthAt(w.env.seabed, u.pos.x, 0);
    expect(bottom).toBeGreaterThan(100);
    installWeapons(w);
    installBoats(w);
    const c = new BotCrew();
    c.add(u.id);
    w.time = 10;
    w.events.push({ kind: 'torpedo_alert', time: 10, shipId: u.id, bearing: 180 });
    c.step(w);
    expect(u.order.speedKn).toBeGreaterThan(15);
    expect(u.order.depth).toBeLessThanOrEqual(bottom - 30);
    for (let i = 0; i < 900; i++) {
      stepWorld(w);
      c.step(w);
    }
    expect(w.events.some((e) => e.kind === 'grounded')).toBe(false);
  });

  it('never shallower than periscope depth, never into the bottom', () => {
    const u = createShip({ id: 'u', cls: 'ssk', name: 'E', team: 'east', pos: { x: 0, y: 0 }, heading: 0, speedKn: 5, depth: 20 });
    const w = createWorld([u], 7, { layerDepth: 120, layerLoss: 12, seaState: 2, seabed: { kind: 'schelf', seed: 7 } });
    for (let x = -30_000; x <= 30_000; x += 1500) {
      u.pos = { x, y: 0 };
      const d = maxSafeDepth(w, u);
      const bottom = depthAt(w.env.seabed, x, 0);
      expect(d).toBeGreaterThanOrEqual(18);
      if (bottom > 32) expect(d).toBeLessThanOrEqual(bottom - 12);
      if (bottom > 60) expect(d).toBeLessThanOrEqual(bottom - 30);
    }
  });

  it('the towed body goes to its search depth, not to the true layer, before a probe was dropped', () => {
    const f = createShip({ id: 'p_bot-w1', cls: 'ffv', name: 'F', team: 'west', pos: { x: 0, y: 0 }, heading: 0, speedKn: 10 });
    const w = createWorld([f], 5, { layerDepth: 60, layerLoss: 12, seaState: 2 });
    installWeapons(w);
    installAir(w);
    const c = new BotCrew();
    // Evading at once: the captain has not come to dropping the probe yet
    c.restore([{ ...newMemory(f.id), evadeUntil: 100 }]);
    f.order.speedKn = 10;
    w.time = 10;
    c.step(w);
    expect(f.btLayer).toBeUndefined();
    expect(f.vdsOrder).toBe(150);
    f.btLayer = 60;
    w.time = 20;
    c.step(w);
    expect(f.vdsOrder).toBe(100);
  });
});

describe('a server restart', () => {
  it('does not replay old torpedo alerts as a new datum, also from a save without the cursor', () => {
    const { w, f } = duelWorld();
    const c = new BotCrew();
    c.add(f.id);
    w.events.push({ kind: 'torpedo_alert', time: 100, shipId: f.id, bearing: 45 });
    c.step(w);
    expect(w.env.hunt?.west?.heard).toBeDefined();
    const saved = JSON.parse(JSON.stringify(c.toJSON()));
    const { alertCursor: _, ...old } = saved;
    for (const s of [saved, old]) {
      w.env.hunt!.west!.heard = undefined;
      w.time += 700;
      const again = new BotCrew();
      again.restore(s);
      again.step(w);
      expect(w.env.hunt?.west?.heard).toBeUndefined();
      // A new alert still counts
      w.events.push({ kind: 'torpedo_alert', time: w.time, shipId: f.id, bearing: 90 });
      w.time += 1;
      again.step(w);
      expect(w.env.hunt?.west?.heard).toBeDefined();
      // Both saves are older than this alert: take it out again
      w.events.pop();
    }
  });
});

describe('the escort commander\'s datum', () => {
  it('an AI frigate reaches a datum 18 km off and searches it before she reports it searched', () => {
    const ms = [0, 1].map((i) => createShip({ id: `m${i + 1}`, cls: 'merchant', name: 'M', team: 'west', pos: { x: i * 900, y: 0 }, heading: 0, speedKn: 9 }));
    const h = createShip({ id: 'p_h', cls: 'ffg', name: 'H', team: 'west', playerId: 'h', pos: { x: -3000, y: 4000 }, heading: 0, speedKn: 9 });
    const b = createShip({ id: 'p_bot-w1', cls: 'ffg', name: 'B', team: 'west', pos: { x: 4000, y: 4000 }, heading: 0, speedKn: 12 });
    const w = createWorld([...ms, h, b], 5, { layerDepth: 80, layerLoss: 12, seaState: 2 });
    w.convoy = createConvoy(ms, [{ x: 0, y: 60_000 }], 9, 900, 5);
    installWeapons(w);
    installAir(w);
    w.env.seed = 5;
    const c = new BotCrew();
    c.add(b.id);
    for (let i = 0; i < 50; i++) { stepWorld(w); c.step(w); }
    const p = { x: b.pos.x + 18_000, y: b.pos.y };
    expect(escortTask(w, h, { t: 'escort_task', shipId: b.id, task: 'datum', ...p })).toBeUndefined();
    const t0 = w.time;
    let there: { t: number; kn: number } | undefined;
    const done = () => w.events.some((e) => e.kind === 'teamradio' && /ABGESUCHT|NICHT ERREICHT/.test(e.text));
    for (let i = 0; i < 30_000 && !done(); i++) {
      stepWorld(w);
      c.step(w);
      if (!there && distance(b.pos, p) < 2000) there = { t: w.time - t0, kn: b.speed / KN };
    }
    // Run there in half an hour or so, slowed down to listen on arrival
    expect(there!.t).toBeLessThan(2000);
    expect(there!.kn).toBeLessThan(12);
    expect(w.events.some((e) => e.kind === 'teamradio' && e.text.includes('ABGESUCHT'))).toBe(true);
  });
});

describe('what the boats know of the convoy', () => {
  function convoyWorld() {
    const ms = [0, 1, 2, 3].map((i) => createShip({ id: `m${i}`, cls: 'merchant', name: 'M', team: 'west', pos: { x: (i % 2) * 900, y: -Math.floor(i / 2) * 900 }, heading: 0, speedKn: 9 }));
    const us = [0, 1].map((i) => createShip({ id: `p_bot-e${i + 1}`, cls: 'ssk', name: 'U', team: 'east', pos: { x: 9000, y: 30_000 }, heading: 180, speedKn: 3, depth: 60 }));
    const w = createWorld([...ms, ...us], 5, { layerDepth: 80, layerLoss: 12, seaState: 2 });
    w.convoy = createConvoy(ms, [{ x: 0, y: 60_000 }], 9, 900, 5);
    w.env.seed = 5;
    installWeapons(w);
    return { w, us, ms };
  }

  it('the route plot from fleet command is off by the reconnaissance error, the same for every boat and every time', () => {
    const lines = [0, 1].map(() => {
      const { w, us } = convoyWorld();
      return us.map((u) => {
        const m = newMemory(u.id);
        considerMine(w, m, u, false);
        return { line: m.convoyLine!, off: distance(m.convoyLine!, w.convoy!.guide) };
      });
    });
    const { line, off } = lines[0]![0]!;
    expect(off).toBeGreaterThan(500);
    expect(off).toBeLessThan(4 * RECON_ERR_M);
    for (const l of lines.flat()) expect(l.line).toEqual(line);
  });

  it('her own range on a merchant puts the line right', () => {
    const { w, us, ms } = convoyWorld();
    const u = us[0]!;
    const m = newMemory(u.id);
    considerMine(w, m, u, false);
    const t = hold(w, m, u, ms[1]!.id, ms[1]!.pos, 'periscope');
    considerMine(w, m, u, false, t);
    expect(distance(m.convoyLine!, ms[1]!.pos)).toBeLessThan(10);
  });

  it('the air reconnaissance report reaches the boats with the error too', () => {
    const { w, us } = convoyWorld();
    const c = new BotCrew();
    for (const u of us) c.add(u.id);
    w.env.mission = 'hafen';
    w.events.push({ kind: 'recon', time: 0, x: 0, y: 0, course: 0, speedKn: 9 });
    w.time = 1;
    c.step(w);
    const [a, b] = c.toJSON().bots;
    expect(distance(a!.convoyLine!, { x: 0, y: 0 })).toBeGreaterThan(200);
    expect(b!.convoyLine).toEqual(a!.convoyLine);
    // ... and the bearing she heads down points at the report, not at the ships
    const v = headingVec(a!.lead!.b);
    const r = distance(us[0]!.pos, a!.convoyLine!);
    expect(distance({ x: us[0]!.pos.x + v.x * r, y: us[0]!.pos.y + v.y * r }, a!.convoyLine!)).toBeLessThan(1);
  });
});

describe('learned: boats above the layer', () => {
  it('the helicopter hangs the whole buoy line shallow', () => {
    for (const above of [false, true]) {
      const { w, f } = duelWorld();
      if (above) w.env.adapt = { west: { above: true } };
      heloProsecute(w, f, { x: 0, y: 8000 });
      const line = w.air!.helos![f.id]!.queue.find((t) => t.kind === 'buoys');
      expect(line).toBeDefined();
      expect(line!.deep).toBe(above ? false : undefined);
    }
  });
});

describe('arena safety counters', () => {
  it('count hits on neutrals and own ships per firing side, mines apart, groundings and stopped warships', () => {
    const g = new ArenaGame(DEFAULT_ARENA, 3);
    const w = g.world;
    const [f1, f2] = w.ships.filter((s) => s.cls === 'ffg');
    const u = w.ships.find((s) => s.cls === 'ssk')!;
    w.ships.push(createShip({ id: 'n99', cls: 'fischer', name: 'N', team: 'neutral', pos: { x: f1!.pos.x + 15_000, y: f1!.pos.y }, heading: 0, speedKn: 0 }));
    const hit = (shipId: string, byId: string, time: number) => w.events.push({ kind: 'hit', time, shipId, byId, x: 0, y: 0 });
    hit('n99', f1!.id, 1);
    hit(f2!.id, f1!.id, 2);
    hit(u.id, f1!.id, 3);
    hit('n99', u.id, 4);
    w.events.push({ kind: 'mine', time: 5, what: 'detonated', mineId: 'x', team: 'east', shipId: 'n99', x: 0, y: 0 });
    hit('n99', u.id, 5);
    w.events.push({ kind: 'grounded', time: 6, shipId: u.id }, { kind: 'grounded', time: 6, shipId: 'n99' });
    for (let i = 0; i < 1200; i++) {
      f1!.speed = 0;
      f2!.speed = 10 * KN;
      g.step(1);
    }
    const s = g.summary().safety;
    expect(s.neutralHits).toEqual({ west: 1, east: 1 });
    expect(s.friendlyHits).toEqual({ west: 1, east: 0 });
    expect(s.mineHits).toEqual({ west: 0, east: 1 });
    expect(s.groundings).toEqual({ west: 0, east: 1 });
    expect(s.ships[f1!.id]!.stoppedMin).toBeCloseTo(2, 0);
    expect(s.ships[f2!.id]!.stoppedMin).toBe(0);
  });
});

describe('escorts and anti-ship missiles', () => {
  const incoming = (skill: 'leicht' | 'normal') => {
    const { w, f, m } = duelWorld();
    const p = createShip({ id: 'p_bot-e2', cls: 'ffk', name: 'P', team: 'east', pos: { x: 0, y: 20_000 }, heading: 180 });
    w.ships.push(p);
    installWeapons(w);
    fireSsm(w, p, f.pos);
    w.env.ssm!.missiles[0]!.pos = { x: 0, y: 12_000 };
    thinkFrigate(w, m, f, skill);
    return { w, f };
  };
  it('an AI escort fires chaff and jams, a LEICHT crew does not', () => {
    const { w, f } = incoming('normal');
    expect(w.env.chaff?.clouds).toHaveLength(1);
    expect(f.jamOn).toBe(true);
    const weak = incoming('leicht');
    expect(weak.w.env.chaff).toBeUndefined();
    expect(weak.f.jamOn).toBeFalsy();
  });
});
