import { beforeAll, describe, expect, it, vi } from 'vitest';

let tabTarget: typeof import('../src/widgets/dialog.js')['tabTarget'];

beforeAll(async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubGlobal('location', { port: '', protocol: 'http:', host: 'localhost' });
  vi.stubGlobal('navigator', { language: 'de-DE' });
  tabTarget = (await import('../src/widgets/dialog.js')).tabTarget;
});

describe('Tab inside a dialog', () => {
  it('goes round at both ends and is the browser\'s business in between', () => {
    expect(tabTarget(3, 2, false)).toBe(0);
    expect(tabTarget(3, 0, true)).toBe(2);
    expect(tabTarget(3, 1, false)).toBeUndefined();
    expect(tabTarget(3, 1, true)).toBeUndefined();
  });

  it('from the window itself (focus on no control): forward is the browser\'s, back wraps to the last', () => {
    expect(tabTarget(3, -1, false)).toBeUndefined();
    expect(tabTarget(3, -1, true)).toBe(2);
  });

  it('a window without controls keeps the focus on itself', () => {
    expect(tabTarget(0, -1, false)).toBe(-1);
    expect(tabTarget(0, -1, true)).toBe(-1);
  });
});
