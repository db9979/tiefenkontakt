import { beforeEach, describe, expect, it, vi } from 'vitest';

/** A storage with room for one match's state only. */
class Full {
  [k: string]: unknown;
  getItem(k: string): string | null { return (this[k] as string) ?? null; }
  removeItem(k: string): void { delete this[k]; }
  setItem(k: string, v: string): void {
    if (Object.keys(this).some((x) => x !== k) || v.length > 1000) throw new DOMException('full', 'QuotaExceededError');
    this[k] = v;
  }
}
let store: typeof import('../src/store.js')['store'];
let session: Full;
beforeEach(async () => {
  session = new Full();
  vi.stubGlobal('sessionStorage', session);
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
  vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
  ({ store } = await import('../src/store.js'));
  store.reset();
});

describe('analysis kept in the tab', () => {
  it('makes room by dropping earlier matches', () => {
    session['tk_state_old'] = 'x';
    store.matchId = 'new';
    store.saveLocal();
    expect(Object.keys(session)).toEqual(['tk_state_new']);
  });

  it('does not throw when there is no room at all (leaving must go on)', () => {
    session['tk_photos'] = 'x';
    store.matchId = 'new';
    expect(() => store.saveLocal()).not.toThrow();
  });
});
