import { describe, expect, it, vi } from 'vitest';
import { NM } from '@tk/shared';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
vi.stubGlobal('location', { port: '' });
vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({}), classList: { add: () => undefined }, style: {} }), addEventListener: () => undefined, documentElement: { dataset: {} } });
const { markAt, markRange } = await import('../src/widgets/radar-marker.js');
const { SCOPE } = await import('../src/widgets/radar-scope.js');

describe('radar marker', () => {
  it('reads bearing and range off the scope', () => {
    const e = markAt(SCOPE.R / 2, 0, 12);
    expect(e.brg).toBeCloseTo(90, 6);
    expect(e.r).toBeCloseTo(6 * NM, 3);
    expect(markAt(-10, -10, 12).brg).toBeCloseTo(225, 6);
  });
  it('stays on the tube when the hand leaves it', () => {
    expect(markAt(0, SCOPE.R * 2, 12).r).toBeCloseTo(12 * NM, 3);
    expect(markRange(3.417 * NM)).toBe('3,42 SM');
  });
});
