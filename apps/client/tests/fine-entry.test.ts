import { describe, expect, it, vi } from 'vitest';
import { bearing, headingVec, RECOG } from '@tk/shared';
import { notchOfRange, parseCourse, parseDepth, rangeOfNotch, stepTo, wheelSteps } from '../src/widgets/fine-entry.js';
import { splitRange, turnKnob } from '../src/widgets/split-image.js';
import { torpEta } from '../src/widgets/torp-eta.js';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
vi.stubGlobal('location', { port: '' });

describe('typed course and depth', () => {
  it('takes a course the way it is written aboard', () => {
    expect(['45', '045', ' 045° ', '360', '0'].map(parseCourse)).toEqual([45, 45, 45, 0, 0]);
    expect(['361', '-5', 'abc', '', '12.5'].map(parseCourse)).toEqual(Array(5).fill(undefined));
  });
  it('takes whole metres down to the limit of the boat', () => {
    expect(['80', '80 m', '80,4', '300'].map((x) => parseDepth(x, 300))).toEqual([80, 80, 80, 300]);
    expect(['301', '-3', 'tief', ''].map((x) => parseDepth(x, 300))).toEqual(Array(4).fill(undefined));
  });
});

describe('fine steps', () => {
  it('lands on the next round figure and goes on from there', () => {
    expect(stepTo(7234, 1, 100)).toBe(7300);
    expect(stepTo(7234, -1, 100)).toBe(7200);
    expect(stepTo(7300, 1, 100)).toBe(7400);
    expect(stepTo(7.3, 1, 0.1)).toBe(7.4);
    expect(stepTo(7.3, -1, 0.1)).toBe(7.2);
    expect(stepTo(0, -1, 1)).toBe(-1);
  });
  it('the range slider is as fine near as far and comes back to the same notch', () => {
    expect(rangeOfNotch(0)).toBe(500);
    expect(rangeOfNotch(1000)).toBeCloseTo(40000, 6);
    for (const n of [1, 250, 777]) expect(notchOfRange(rangeOfNotch(n))).toBe(n);
    for (const n of [10, 500, 990]) expect(rangeOfNotch(n + 1) / rangeOfNotch(n)).toBeLessThan(1.005);
  });
});

describe('wheel', () => {
  it('one notch of a mouse is one step', () => {
    const w = wheelSteps();
    expect([w(-100, 0), w(-100, 300), w(100, 600)]).toEqual([1, 1, -1]);
  });
  it('a swipe on a trackpad is a few steps, not dozens', () => {
    const w = wheelSteps();
    let n = 0;
    for (let i = 0; i < 40; i++) n += w(-12, i * 10);
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThanOrEqual(3);
  });
});

describe('split-image range finder', () => {
  it('a mast under its true angle gives the true range', () => {
    const mil = (RECOG.merchant.mast / 5000) * 1000;
    expect(splitRange(RECOG.merchant.mast, mil)).toBeCloseTo(5000, 6);
  });
  it('the knob turns evenly and stops at its ends', () => {
    expect(turnKnob(turnKnob(4, 7), -7)).toBeCloseTo(4, 9);
    expect(turnKnob(4, 1e4)).toBe(90);
    expect(turnKnob(4, -1e4)).toBe(0.5);
  });
});

describe('time to the target', () => {
  const KN = 1852 / 3600;
  const sol = (x: number, y: number, course: number, speedKn: number) => ({ t0: 0, x0: x, y0: y, course, speedKn });
  it('head-on: distance over closing speed', () => {
    const e = torpEta({ x: 0, y: 0, heading: 0, speedKn: 40 }, [['S1', sol(0, 5000, 180, 10)]], 0)!;
    expect(e.label).toBe('S1');
    expect(e.s).toBeCloseTo(5000 / (50 * KN), 3);
  });
  it('names the target it runs for, not the one it passes', () => {
    const brg = bearing({ x: 0, y: 0 }, { x: 4000, y: 4000 });
    const e = torpEta({ x: 0, y: 0, heading: brg, speedKn: 40 }, [['S1', sol(-3000, 5000, 0, 5)], ['S2', sol(4000, 4000, 0, 0)]], 0)!;
    expect(e.label).toBe('S2');
    expect(headingVec(brg).x).toBeGreaterThan(0);
  });
  it('no time once it has run past, or for a target far off its track', () => {
    expect(torpEta({ x: 0, y: 0, heading: 180, speedKn: 40 }, [['S1', sol(0, 5000, 0, 0)]], 0)).toBeUndefined();
    expect(torpEta({ x: 0, y: 0, heading: 0, speedKn: 40 }, [['S1', sol(6000, 5000, 0, 0)]], 0)).toBeUndefined();
  });
});
