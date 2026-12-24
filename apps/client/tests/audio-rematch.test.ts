import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Snapshot } from '@tk/shared';

/** A second match in the same tab gets a new audio clock: nothing timed on the old one may survive. */

let clock = 0;
/** Every value handed to a gain in order (setTargetAtTime). */
let gains: number[] = [];

/** An audio node or parameter that takes any call; gains report what they are set to. */
function node(kind = ''): unknown {
  const own: Record<string, unknown> = {};
  return new Proxy(() => undefined, {
    get(_t, k: string) {
      if (k === 'setTargetAtTime') return (v: number, at: number) => {
        if (!Number.isFinite(v) || !Number.isFinite(at)) throw new TypeError('The provided float value is non-finite.');
        if (kind === 'gain') gains.push(v);
      };
      if (k === 'currentTime') return clock;
      if (k === 'sampleRate' || k === 'duration') return 100;
      if (k === 'getChannelData') return () => new Float32Array(900);
      return (own[k] ??= node(k));
    },
    set: (_t, k: string, v) => ((own[k] = v), true),
    apply: () => node(),
  });
}

const snap = (time: number, over: Record<string, unknown> = {}): Snapshot => ({
  time, timeScale: 1, contacts: [], alerts: [], torpedoes: [],
  own: { alive: true, cls: 'ssk', speedKn: 5, heading: 0, x: 0, y: 0, depth: 60, hp: 100, order: { speedKn: 5, heading: 0, depth: 60 }, towedLength: 0, mastUp: false, snorkel: false, ...over },
  env: { seaState: 2 },
}) as unknown as Snapshot;

beforeEach(() => {
  clock = 0;
  gains = [];
  vi.resetModules();
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
  vi.stubGlobal('navigator', { language: 'de-DE', userAgent: '' });
  vi.stubGlobal('location', { port: '', protocol: 'http:', host: 'localhost' });
  vi.stubGlobal('window', { addEventListener: () => undefined });
  vi.stubGlobal('AudioContext', function AudioContext() { return node(); });
});

describe('sound of a second match in the same tab', () => {
  it('keeps the engine as quiet as in the first one, and never throws', async () => {
    const { audio } = await import('../src/audio.js');
    audio.unlock();
    clock = 600;
    audio.update(snap(600), true);
    const first = Math.max(...gains);
    audio.stopAll();
    // The new context starts at 0, ten minutes before the last engine change on the old clock
    clock = 0;
    gains = [];
    audio.unlock();
    expect(() => audio.update(snap(1), true)).not.toThrow();
    expect(Math.max(...gains)).toBeLessThanOrEqual(first);
    expect(Math.max(...gains)).toBeLessThan(1.5);
  });

  it('forgets everything seen in the first match', async () => {
    const { audio } = await import('../src/audio.js');
    const a = audio as unknown as Record<string, unknown>;
    audio.unlock();
    clock = 50;
    audio.update({ ...snap(100, { mastUp: true, towedLength: 300 }), torpedoes: [{ id: 'T1', wire: true }], alerts: [{ time: 99, kind: 'torpedo', bearing: 10, text: 'x' }] } as unknown as Snapshot, true);
    expect(a.seeker).toBeDefined();
    audio.stopAll();
    expect(a).toMatchObject({ lastOrder: undefined, engineChangedAt: 0, seeker: undefined, nextSeekerAt: 0, lastMastExt: undefined, lastTowed: undefined, timeScale: 1, exposure: 0 });
    expect((a.wired as Set<string>).size).toBe(0);
  });
});
