import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }), documentElement: { classList: { contains: () => false } } });
const { pickTrace } = await import('../src/widgets/waterfall.js');

/** S1 wanders from 100° (now) to 140° (200 s ago); S2 the other way round. */
const heard = Array.from({ length: 201 }, (_, i): [string, number][] => [['S1', 100 + i * 0.2], ['S2', 140 - i * 0.2]]);
const all = () => true;

describe('waterfall: a click picks the trace under it', () => {
  it('newest rows: where the contacts are now', () => {
    expect(pickTrace(heard, 0, 100, all)).toBe('S1');
    expect(pickTrace(heard, 0, 140, all)).toBe('S2');
  });

  it('an old trace belongs to who made it, not to who bears there now', () => {
    expect(pickTrace(heard, 200, 140, all)).toBe('S1');
    expect(pickTrace(heard, 200, 100, all)).toBe('S2');
  });

  it('nothing near the click, or the contact no longer held: nothing picked', () => {
    expect(pickTrace(heard, 0, 250, all)).toBeUndefined();
    expect(pickTrace(heard, 200, 140, (l) => l !== 'S1')).toBeUndefined();
    expect(pickTrace([], 0, 100, all)).toBeUndefined();
  });

  it('picks across north and beside a gap in the trace', () => {
    expect(pickTrace([[['S3', 359]]], 0, 2, all)).toBe('S3');
    expect(pickTrace([[['S3', 50]], [], [], []], 3, 50, all)).toBe('S3');
  });
});
