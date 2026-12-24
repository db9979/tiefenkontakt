import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

let keys: typeof import('../src/widgets/keys.js');
let overlay: object | null = null;
beforeAll(async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubGlobal('document', { querySelector: (s: string) => (s === '.overlay' ? overlay : null) });
  keys = await import('../src/widgets/keys.js');
});
afterEach(() => {
  overlay = null;
  keys.resetKeys();
});
const ev = (code: string, mod: Partial<KeyboardEvent> = {}) => ({ code, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...mod }) as KeyboardEvent;

describe('game shortcuts', () => {
  it('leave Ctrl, Cmd and Alt combinations to the browser (Ctrl+R is no rocket)', () => {
    expect(keys.isKey(ev('KeyR'), 'rocket')).toBe(true);
    for (const m of ['ctrlKey', 'metaKey', 'altKey'] as const) {
      expect(keys.isKey(ev('KeyR', { [m]: true }), 'rocket')).toBe(false);
      expect(keys.stationKey(ev('Digit1', { [m]: true }))).toBe(-1);
      expect(keys.shortcutsOff(ev('KeyR', { [m]: true }))).toBe(true);
    }
  });

  it('Shift stays ours (1° course steps), and so does a modifier bound as a key', () => {
    expect(keys.isKey(ev('ArrowLeft', { shiftKey: true }), 'left')).toBe(true);
    keys.rebind('ptt', 'ControlLeft');
    expect(keys.isKey(ev('ControlLeft', { ctrlKey: true }), 'ptt')).toBe(true);
  });

  it('are off while a window lies over the game', () => {
    expect(keys.shortcutsOff(ev('KeyF'))).toBe(false);
    overlay = {};
    expect(keys.shortcutsOff(ev('KeyF'))).toBe(true);
  });
});
