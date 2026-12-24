import { beforeAll, describe, expect, it, vi } from 'vitest';
import { icon } from '../src/widgets/icons.js';
import { knobAngle, turned } from '../src/widgets/knob.js';
import { lightClass } from '../src/widgets/room.js';
import { angleOfSpeed, speedOfAngle, stepAngle } from '../src/widgets/telegraph.js';

const FRIGATE = [-12, -8, -4, 0, 6, 12, 18, 24, 30];
const BOAT = [-8, -5, -3, 0, 3, 6, 10, 14];

describe('engine telegraph', () => {
  it('stands upright at stop, astern left, ahead right, inside the half circle', () => {
    for (const kns of [FRIGATE, BOAT]) {
      const at = kns.map((_, i) => stepAngle(i, kns.length));
      expect(at[3]).toBe(0);
      expect(at.every((a, i) => i === 0 || a > at[i - 1]!)).toBe(true);
      expect(Math.max(...at.map(Math.abs))).toBeLessThan(90);
    }
  });
  it('gives back every step and every whole knot between', () => {
    for (const kns of [FRIGATE, BOAT]) for (let v = kns[0]!; v <= kns.at(-1)!; v++) {
      expect(Math.abs(speedOfAngle(angleOfSpeed(v, kns), kns) - v)).toBeLessThanOrEqual(1);
      if (kns.includes(v)) expect(speedOfAngle(angleOfSpeed(v, kns), kns)).toBe(v);
    }
  });
  it('stops at the ends of the dial', () => {
    expect(speedOfAngle(-90, FRIGATE)).toBe(-12);
    expect(speedOfAngle(90, FRIGATE)).toBe(30);
    expect(angleOfSpeed(99, FRIGATE)).toBe(angleOfSpeed(30, FRIGATE));
  });
});

describe('rotary knobs', () => {
  it('turns 270° over the range and stops at its ends', () => {
    expect(knobAngle(0, false)).toBe(-135);
    expect(knobAngle(1, false)).toBe(135);
    expect(turned(0, 135, 0, 100, false)).toBe(50);
    expect(turned(90, 270, 0, 100, false)).toBe(100);
    expect(turned(10, -270, 0, 100, false)).toBe(0);
  });
  it('a course knob goes round through north', () => {
    expect(Math.round(turned(350, 20, 0, 359, true))).toBe(10);
    expect(Math.round(turned(5, -10, 0, 359, true))).toBe(355);
  });
});

describe('windows on further monitors', () => {
  let freeScreen: typeof import('../src/widgets/monitors.js').freeScreen;
  beforeAll(async () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
    vi.stubGlobal('location', { port: '' });
    ({ freeScreen } = await import('../src/widgets/monitors.js'));
  });
  const s = (x: number) => ({ availLeft: x, availTop: 0, availWidth: 1920, availHeight: 1080 });
  const w = (x: number) => ({ x, y: 40, w: 1200, h: 900 });
  it('takes the first screen without a window of the game', () => {
    const [a, b, c] = [s(0), s(1920), s(-1920)];
    expect(freeScreen([a, b, c], [w(100)])).toBe(b);
    expect(freeScreen([a, b, c], [w(100), w(2000)])).toBe(c);
    expect(freeScreen([a, b, c], [w(0), w(2000), w(-1900)])).toBeUndefined();
  });
});

describe('room light and symbols', () => {
  it('follows the daylight', () => {
    expect([1, 0.4, 0, undefined].map((x) => lightClass(x))).toEqual(['day', 'dusk', 'night', 'day']);
  });
  it('symbols are drawn and hidden from screen readers', () => {
    expect(icon('gear')).toMatch(/^<svg[^>]*aria-hidden="true"/);
  });
});

describe('safety cover', () => {
  it('first press lifts it, a double click does not fire, the next press does', async () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
    vi.useFakeTimers();
    const { guardFire } = await import('../src/widgets/fire-guard.js');
    const cls = new Set<string>();
    const press: (() => void)[] = [];
    const btn = {
      classList: { add: (c: string) => cls.add(c), remove: (c: string) => cls.delete(c), contains: (c: string) => cls.has(c), toggle: () => false },
      dataset: {}, setAttribute: () => undefined, querySelector: () => null, append: () => undefined,
      addEventListener: (_: string, f: () => void) => press.push(f),
    } as unknown as HTMLButtonElement;
    const fire = vi.fn();
    vi.stubGlobal('document', { createElement: () => ({ dataset: {}, classList: { toggle: () => false } }) });
    guardFire(btn, () => ({}), fire, true);
    vi.advanceTimersByTime(1000);
    press[0]!();
    expect(cls.has('uncapped')).toBe(true);
    vi.advanceTimersByTime(150);
    press[0]!();
    expect(fire).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    press[0]!();
    expect(fire).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(16_000);
    expect(cls.has('uncapped')).toBe(false);
    vi.useRealTimers();
  });
});
