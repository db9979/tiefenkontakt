import { describe, expect, it } from 'vitest';
import { DEFAULT_ENV, TOWED_NB_GAIN_DB, createShip, passiveExcessFrom, sourceLevel, towedArrayDepth } from '../src/index.js';
import { czBand, predictRanges, predictionSummary, rowRange, type RangePredictInput, type RangePrediction } from '../src/range-predict.js';

const sub: RangePredictInput = { ownCls: 'ssk', ownTeam: 'east', ownDepth: 50, ownSpeedKn: 4, seaState: 3, layerDepth: 120, bottom: 3000 };
const escort: RangePredictInput = { ownCls: 'ffg', ownTeam: 'west', ownDepth: 6, ownSpeedKn: 10, seaState: 3, layerDepth: 100, bottom: 3000, towedLength: 600 };

const rowOf = (p: RangePrediction, d: number) => p.depths.reduce((b, x, j) => (Math.abs(x - d) < Math.abs(p.depths[b]! - d) ? j : b), 0);
const colOf = (p: RangePrediction, r: number) => p.ranges.reduce((b, x, i) => (Math.abs(x - r) < Math.abs(p.ranges[b]! - r) ? i : b), 0);
const se = (p: RangePrediction, a: Float32Array, d: number, r: number) => a[rowOf(p, d) * p.ranges.length + colOf(p, r)]!;

describe('listening-range prediction', () => {
  it('a target below the layer is heard worse than one above it', () => {
    const p = predictRanges(escort);
    // Escort on the surface (hull at the surface): a boat at 50 m vs 200 m, same range
    expect(se(p, p.hear[0], 50, 5000)).toBeGreaterThan(se(p, p.hear[0], 200, 5000) + 5);
    // Boat: hearing a surface escort from above the layer vs below it
    const q = predictRanges(sub);
    expect(rowRange(q, q.hear[0], rowOf(q, 50))).toBeGreaterThan(rowRange(q, q.hear[0], rowOf(q, 200)));
  });

  it('higher own speed shrinks own range and grows counter-detection', () => {
    const slow = predictRanges(sub);
    const sr = rowRange(slow, slow.hear[0], slow.ownRow);
    const sc = rowRange(slow, slow.heard, slow.ownRow);
    const fast = predictRanges({ ...sub, ownSpeedKn: 12 });
    expect(rowRange(fast, fast.hear[0], fast.ownRow)).toBeLessThan(sr);
    expect(rowRange(fast, fast.heard, fast.ownRow)).toBeGreaterThan(sc);
  });

  it('a convergence zone appears only in deep water, around 50–62 km', () => {
    const deep = predictRanges({ ...sub, ownDepth: 40 });
    const cz = czBand(deep, deep.hear[0], deep.ownRow);
    expect(cz).toBeDefined();
    expect(cz![0]).toBeGreaterThanOrEqual(49_000);
    expect(cz![1]).toBeLessThanOrEqual(63_000);
    expect(predictionSummary(deep)).toContain('KONVERGENZZONE');
    // Medium depth (not deep): no zone, and the grid stops at 32 km
    const mid = predictRanges({ ...sub, ownDepth: 40, bottom: 1500 });
    expect(mid.maxRange).toBeLessThan(40_000);
    for (let j = 0; j < mid.depths.length; j++) expect(czBand(mid, mid.hear[0], j)).toBeUndefined();
  });

  it('shows the shadow zone and the CZ annulus of the sea area', () => {
    // Lofoten basin: the CZ about 40–44 km; a boat below the layer loses the frigate in the shadow before it
    const p = predictRanges({ ...sub, ownDepth: 150, layerDepth: 80, bottom: 3200, region: 'lofotenbasin' });
    expect(p.czRings.length).toBe(1);
    expect(p.czRings[0]![0]).toBeGreaterThan(38_000);
    expect(p.czRings[0]![1]).toBeLessThan(46_000);
    const dp = rowRange(p, p.hear[0], p.ownRow);
    const cz = czBand(p, p.hear[0], p.ownRow)!;
    expect(dp).toBeLessThan(25_000);
    expect(cz[0]).toBeGreaterThan(dp + 10_000);
    expect(predictionSummary(p)).toMatch(/SCHATTENZONE \d+–\d+ KM · KONVERGENZZONE/);
    // A shallow-water area of the same depth (narrows): no rings
    expect(predictRanges({ ...sub, bottom: 700, seabedKind: 'fjord', region: 'gibraltar' }).czRings).toEqual([]);
  });

  it('unknown layer is evaluated without one and flagged; results are cached', () => {
    const p = predictRanges({ ...sub, layerDepth: undefined });
    expect(p.layerKnown).toBe(false);
    expect(predictRanges({ ...sub, layerDepth: undefined, ownDepth: 51 })).toBe(p);
    expect(p.depths[p.depths.length - 1]).toBeLessThanOrEqual(300);
  });

  it('knows the strength of the layer from the area and the month', () => {
    // Mediterranean: a sharp summer layer (13 dB), a weak winter one (6 dB)
    const at = (month: number) => predictRanges({ ...escort, towedLength: 0, region: 'gibraltar', seabedKind: 'tief', month });
    const summer = at(7), winter = at(1);
    expect(se(winter, winter.hear[0], 200, 5000) - se(summer, summer.hear[0], 200, 5000)).toBeCloseTo(7, 0);
    expect(se(winter, winter.hear[0], 50, 5000)).toBeCloseTo(se(summer, summer.hear[0], 50, 5000), 3);
  });

  it('counts the narrowband gain of the towed array as the sensors do', () => {
    // A nuclear boat listening for a surface ship with and without her array
    const ssn: RangePredictInput = { ownCls: 'ssn', ownTeam: 'east', ownDepth: 150, ownSpeedKn: 5, seaState: 3, layerDepth: 100, bottom: 3000, towedLength: 600 };
    const p = predictRanges(ssn);
    const rx = Object.assign(createShip({ id: 'n', cls: 'ssn', name: 'N', pos: { x: 0, y: 0 }, heading: 0, speedKn: 5, depth: p.depths[p.ownRow] }), { towedLength: 600 });
    const tgt = createShip({ id: 'f', cls: 'ffg', name: 'F', pos: { x: 0, y: 0 }, heading: 0, speedKn: 15 });
    const r = p.ranges[colOf(p, 12_000)]!;
    const bare = passiveExcessFrom(sourceLevel(tgt), tgt.depth, rx, r, 'towed', { ...DEFAULT_ENV, layerDepth: 100, seabed: { kind: 'tief', seed: 0 } }, towedArrayDepth(rx), 3000);
    expect(p.hear[0][p.ownRow * p.ranges.length + colOf(p, 12_000)]! - bare).toBeCloseTo(TOWED_NB_GAIN_DB, 1);
  });
});
