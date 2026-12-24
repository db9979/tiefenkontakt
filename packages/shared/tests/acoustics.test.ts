import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ENV,
  activeSignalExcess,
  createShip,
  isCavitating,
  passiveSignalExcess,
  sourceLevel,
  towedArrayDepth,
  transmissionLoss,
  type ClassId,
  type Ship,
} from '../src/index.js';

const env = DEFAULT_ENV;

function mk(cls: ClassId, kn: number, depth?: number, extra: Partial<Ship> = {}): Ship {
  return Object.assign(createShip({ id: cls, cls, name: cls, pos: { x: 0, y: 0 }, heading: 0, speedKn: kn, depth }), extra);
}

/** Largest range (m) at which f(range) stays positive, by bisection. */
function maxRange(f: (r: number) => number): number {
  let lo = 10;
  let hi = 400_000;
  if (f(lo) < 0) return 0;
  if (f(hi) > 0) return hi;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (f(m) > 0) lo = m;
    else hi = m;
  }
  return lo;
}

describe('source level', () => {
  it('grows with speed and jumps when cavitating', () => {
    const slow = mk('ssn', 5, 100);
    const fast = mk('ssn', 15, 100);
    expect(sourceLevel(fast)).toBeGreaterThan(sourceLevel(slow) + 20);
    const shallowFast = mk('ssn', 12, 20);
    const deepFast = mk('ssn', 12, 300);
    expect(isCavitating(shallowFast)).toBe(true);
    expect(isCavitating(deepFast)).toBe(false);
  });

  it('snorkeling makes a diesel boat loud', () => {
    const quiet = mk('ssk', 6, 18);
    const snort = mk('ssk', 6, 18, { snorkel: true });
    expect(sourceLevel(snort) - sourceLevel(quiet)).toBeGreaterThan(20);
  });
});

describe('transmission loss', () => {
  it('adds the layer penalty only when crossing it (plus the surface duct above it)', () => {
    const same = transmissionLoss(5000, 50, 60, env);
    const cross = transmissionLoss(5000, 50, 200, env);
    // Both above the layer in deep water: the surface duct saves 2 dB
    expect(cross - same).toBeCloseTo(env.layerLoss + 2, 5);
  });

  it('lets steep paths through the layer close in', () => {
    const near = transmissionLoss(1000, 50, 200, env) - transmissionLoss(1000, 50, 60, env);
    expect(near).toBeCloseTo(env.layerLoss / 2, 5);
  });
});

describe('detection ranges', () => {
  it('a slow diesel boat is nearly inaudible to a frigate hull sonar', () => {
    const r = maxRange((x) => passiveSignalExcess(mk('ssk', 4, 60), mk('ffg', 15), x, 'hull', env));
    expect(r).toBeLessThan(1000);
  });

  it('a submarine hears the convoy from tens of kilometres', () => {
    const r = maxRange((x) => passiveSignalExcess(mk('merchant', 10), mk('ssk', 4, 60), x, 'hull', env));
    expect(r).toBeGreaterThan(30_000);
  });

  it('a fast nuclear boat gives itself away on a towed array', () => {
    const ffg = mk('ffg', 12, undefined, { towedLength: 400 });
    const slow = maxRange((x) => passiveSignalExcess(mk('ssn', 5, 60), ffg, x, 'towed', env, towedArrayDepth(ffg)));
    const fast = maxRange((x) => passiveSignalExcess(mk('ssn', 20, 60), ffg, x, 'towed', env, towedArrayDepth(ffg)));
    expect(slow).toBeGreaterThan(3000);
    expect(fast).toBeGreaterThan(slow * 5);
  });

  it('hiding below the layer shortens active sonar range', () => {
    const shallow = maxRange((x) => activeSignalExcess(mk('ssk', 4, 60), mk('ffg', 15), x, env));
    const deep = maxRange((x) => activeSignalExcess(mk('ssk', 4, 150), mk('ffg', 15), x, env));
    // A stopped boat bow-on against a CW pulse, the worst case: about 4,5 km. (It was 8 km while the reverberation
    // fell faster with range than the echo: the same boat was then invisible inside 3 km.)
    expect(shallow).toBeGreaterThan(4000);
    expect(deep).toBeLessThan(shallow * 0.6);
  });
});

describe('echo against reverberation', () => {
  it('an echo never gets weaker on closing, whatever the pulse, depth, layer and water', () => {
    const target = mk('ssk', 4, 0), pinger = mk('ffg', 12);
    for (const bottom of [40, 150, 400, 3000]) for (const layerDepth of [0, 50, 100]) for (const depth of [30, 60, 150]) {
      if (depth > bottom - 5 || layerDepth > bottom) continue;
      for (const o of [{ lfm: true }, { closingKn: 0 }, { closingKn: 6 }]) for (const seaState of [1, 5]) {
        target.depth = depth;
        let before = Infinity;
        for (let r = 100; r <= 20_000; r += 100) {
          target.pos = { x: 0, y: r };
          const se = activeSignalExcess(target, pinger, r, { layerDepth, layerLoss: 12, seaState }, bottom, o);
          expect(se).toBeLessThanOrEqual(before + 1e-9);
          before = se;
        }
      }
    }
  });
});

describe('machinery and diesel noise', () => {
  const boat = (cls: ClassId, kn: number, depth: number, extra: Partial<Ship> = {}) =>
    Object.assign(createShip({ id: cls, cls, name: cls, pos: { x: 0, y: 0 }, heading: 0, speedKn: kn, depth }), extra);
  const snorting = (cls: ClassId, kn: number) => boat(cls, kn, 14, { snorkel: true, snorkelExt: 1 });

  it('a creeping nuclear boat is louder than any battery boat at the same speed', () => {
    for (const kn of [1, 2, 3]) for (const n of ['ssn', 'ssw'] as const) for (const b of ['ssk', 'ssa', 'ssc'] as const) {
      expect(sourceLevel(boat(n, kn, 100))).toBeGreaterThan(sourceLevel(boat(b, kn, 100)) + 3);
    }
  });

  it('running diesels are loud at any speed, on the snorkel and on the surface', () => {
    for (const cls of ['ssk', 'ssa', 'ssc'] as const) {
      expect(sourceLevel(snorting(cls, 2))).toBeGreaterThan(sourceLevel(boat(cls, 2, 60)) + 40);
      expect(Math.abs(sourceLevel(snorting(cls, 2)) - sourceLevel(snorting(cls, 5)))).toBeLessThan(1);
      expect(sourceLevel(boat(cls, 2, 0))).toBeGreaterThan(sourceLevel(boat(cls, 2, 60)) + 40);
    }
    // Silent running quiets the boat, not her diesels
    const crew = { fatigue: 0, morale: 0.7, wounded: 0, battle: false, silent: true };
    expect(sourceLevel(Object.assign(snorting('ssk', 4), { crew }))).toBeCloseTo(sourceLevel(snorting('ssk', 4)), 1);
  });
});
