import { describe, expect, it, vi } from 'vitest';
import type { SonarHearing } from '../src/audio-sonar.js';
import type { Reel } from '../src/widgets/tape-deck.js';

const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
vi.stubGlobal('localStorage', storage);
vi.stubGlobal('sessionStorage', storage);
vi.stubGlobal('location', { port: '' });
const { frameAt, linesOf, sameLines } = await import('../src/widgets/tape-deck.js');

const hear = (hz: number[], se = 10) => ({ mode: 'breitband', band: [0, 300], se, tonals: hz.map((x) => ({ hz: x, snr: 12 })), sea: 2, rain: false, ice: 0, ownKn: 5 }) as SonarHearing;
const reel = (frames: number[][]): Reel => ({ id: 1, label: 'S1', clock: 0, frames: frames.map((x, i) => ({ at: i * 0.5, h: hear(x, i) })) });

describe('tape recorder', () => {
  it('plays round and round', () => {
    const r = reel([[50], [50], [50], [50], [50]]);
    expect(frameAt(r, 0)?.se).toBe(0);
    expect(frameAt(r, 1.2)?.se).toBe(2);
    expect(frameAt(r, 3.2)?.se).toBe(2);
    expect(frameAt({ ...r, frames: [] }, 3)).toBeUndefined();
  });
  it('averages a wandering line and drops a one-off', () => {
    const r = reel([[50, 80], [50.1], [49.9], [50], [50.1, 120], [50]]);
    const l = linesOf(r);
    expect(l).toHaveLength(1);
    expect(l[0]!.hz).toBeCloseTo(50.02, 1);
  });
  it('counts common lines within the Doppler', () => {
    expect(sameLines([{ hz: 50 }, { hz: 60 }, { hz: 200 }], [{ hz: 50.3 }, { hz: 61 }, { hz: 200.9 }])).toEqual([50, 200]);
  });
});
