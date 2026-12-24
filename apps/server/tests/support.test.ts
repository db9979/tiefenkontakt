import { describe, expect, it } from 'vitest';
import { CLASSES, SUPPORT_CLASSES, distance, fireSsm, isCargo, stepWorld, type PlayerSlot, type World } from '@tk/shared';
import { BotCrew } from '../src/bots/index.js';
import { setShotTrace, type ShotTrace } from '../src/bots/common.js';
import { TAIL_M } from '../src/bots/support.js';
import { computeScore, evaluate } from '../src/rules.js';
import { DEFAULT_SETTINGS, buildScenario, type ScenarioSettings } from '../src/scenario.js';
import { rollSupport, supportCaptains, valueSlot } from '../src/support.js';

const slots: PlayerSlot[] = [
  { playerId: 'w1', callsign: 'W1', team: 'west', cls: 'ffg', ready: true },
  { playerId: 'e1', callsign: 'E1', team: 'east', cls: 'ssk', ready: true },
];
const seedWith = (s: Partial<ScenarioSettings>, ok: (r: ReturnType<typeof rollSupport>) => boolean): number => {
  for (let seed = 1; seed < 400; seed++) if (ok(rollSupport({ ...DEFAULT_SETTINGS, ...s }, seed))) return seed;
  throw new Error('no seed');
};
const build = (s: Partial<ScenarioSettings>, seed: number): World => buildScenario(slots, { ...DEFAULT_SETTINGS, ...s }, seed);
function run(w: World, crew: BotCrew, seconds: number): void {
  const end = w.time + seconds;
  while (w.time < end) {
    stepWorld(w);
    crew.step(w);
  }
}

describe('supporting units', () => {
  it('come in pairs, one for each side, and every kind turns up', () => {
    const seen = new Set<string>();
    for (const mission of ['groenland', 'schelf', 'fjord', 'fuehlung'] as const) {
      for (let seed = 1; seed < 80; seed++) {
        const r = rollSupport({ ...DEFAULT_SETTINGS, mission }, seed);
        expect(r.units.length).toBeGreaterThanOrEqual(2);
        expect(r.units.filter((c) => CLASSES[c].team === 'west').length).toBe(r.units.length / 2);
        for (const c of [...r.units, r.value]) if (c) seen.add(c);
      }
    }
    expect([...seen].sort()).toEqual([...SUPPORT_CLASSES].sort());
  });

  it('stay away when switched off, in a duel, the sandbox and the campaign', () => {
    for (const s of [{ support: false }, { mission: 'duell' as const }, { sandbox: true }, { campaign: true }]) {
      expect(rollSupport({ ...DEFAULT_SETTINGS, ...s }, 5)).toEqual({ units: [] });
      expect(build(s, 5).ships.some((x) => x.support || (isCargo(x.cls) && x.cls !== 'merchant'))).toBe(false);
    }
  });

  it('the valuable ship sails inside the convoy and counts with her own tonnage', () => {
    const w = build({}, seedWith({}, (r) => r.value === 'aor'));
    const aor = w.ships.find((s) => s.cls === 'aor')!;
    expect(aor.id).toBe(`m${valueSlot(8) + 1}`);
    expect(w.convoy!.stations[aor.id]).toBeDefined();
    aor.alive = false;
    const sc = computeScore(w);
    expect(sc.sunkTons).toBe(CLASSES.aor.tonnage);
    expect(sc.totalTons).toBe(7 * CLASSES.merchant.tonnage + CLASSES.aor.tonnage);
  });

  it('a surviving missile boat does not save the pack from having lost', () => {
    const w = build({}, seedWith({}, (r) => r.units.includes('ssg')));
    expect(evaluate(w, 1e6)).toBeUndefined();
    w.ships.find((s) => s.id === 'p_e1')!.alive = false;
    expect(evaluate(w, 1e6)?.winner).toBe('west');
  });

  it('the trawler hangs on the convoy and reports it to the boats', () => {
    const w = build({}, seedWith({}, (r) => r.units.includes('agi') && !r.units.includes('ddg')));
    const crew = new BotCrew('normal');
    for (const id of supportCaptains(w)) crew.add(id);
    run(w, crew, 1000);
    const agi = w.ships.find((s) => s.cls === 'agi')!;
    const convoy = w.ships.filter((s) => isCargo(s.cls));
    const c = { x: convoy.reduce((a, s) => a + s.pos.x, 0) / convoy.length, y: convoy.reduce((a, s) => a + s.pos.y, 0) / convoy.length };
    expect(Math.abs(distance(agi.pos, c) - TAIL_M)).toBeLessThan(3500);
    expect(w.events.filter((e) => e.kind === 'recon' && e.by === 'agi')).toHaveLength(1);
  }, 30_000);

  it('the surveillance ship streams her array and crawls along the route', () => {
    const w = build({}, seedWith({}, (r) => r.units.includes('srv')));
    run(w, new BotCrew('normal'), 700);
    const srv = w.ships.find((s) => s.cls === 'srv')!;
    expect(srv.towedLength).toBeGreaterThan(1500);
    expect(srv.order.speedKn).toBeLessThanOrEqual(CLASSES.srv.towed!.maxSpeedKn);
  }, 30_000);

  it('the minehunter runs ahead of the convoy with her mine sonar on', () => {
    const w = build({ mission: 'schelf' }, seedWith({ mission: 'schelf' }, (r) => r.units.includes('msc')));
    run(w, new BotCrew('normal'), 900);
    const msc = w.ships.find((s) => s.cls === 'msc')!;
    expect(msc.mineAvoid).toBe(true);
    expect(msc.pos.y - w.convoy!.guide.y).toBeGreaterThan(1500);
  }, 30_000);

  it('the missile boat fires only from launch depth, two rounds, and then clears off', () => {
    const w = build({}, seedWith({}, (r) => r.units.includes('ssg')));
    const ssg = w.ships.find((s) => s.cls === 'ssg')!;
    ssg.depth = ssg.order.depth = 90;
    expect(fireSsm(w, ssg, { x: 0, y: 0 })).toMatch(/Zu tief/);
    ssg.pos = { x: 15_000, y: 0 };
    const crew = new BotCrew('normal');
    crew.add(ssg.id);
    w.events.push({ kind: 'recon', time: 0, x: 0, y: 0, course: 0, speedKn: 9 });
    const shots: ShotTrace[] = [];
    setShotTrace((t) => shots.push(t));
    run(w, crew, 300);
    setShotTrace(undefined);
    const mine = shots.filter((s) => s.shooter === ssg.id && s.weapon === 'ssm');
    expect(mine).toHaveLength(2);
  }, 30_000);
});
