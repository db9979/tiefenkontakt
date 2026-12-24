import { describe, expect, it } from 'vitest';
import { runLimit, type Traffic } from '../src/bots/clearance.js';

const from = { x: 0, y: 0 };
const ship = (x: number, y: number): Traffic => ({ at: { x, y }, from, b: 0 });

describe('run limit of an AI torpedo', () => {
  it('has none without known neutrals ahead', () => {
    expect(runLimit([], from, 0, 3000)).toBe(Infinity);
    expect(runLimit([ship(0, -6000)], from, 0, 3000)).toBe(Infinity);
  });
  it('stops short of a neutral beyond the target', () => {
    expect(runLimit([ship(0, 9000)], from, 0, 3000)).toBe(7500);
  });
  it('always reaches past the target', () => {
    expect(runLimit([ship(0, 4000)], from, 0, 3000)).toBeGreaterThan(3000);
    expect(runLimit([{ from, b: 5 }], from, 0, 3000)).toBeGreaterThan(3000);
  });
});
