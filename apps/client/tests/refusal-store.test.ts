import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClientMsg } from '@tk/shared';

/** A refused order stays readable at the station and goes with the next order or after some seconds. */
let store: typeof import('../src/store.js')['store'];
let net: typeof import('../src/net.js')['net'];

beforeAll(async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubGlobal('location', { port: '', protocol: 'http:', host: 'localhost' });
  vi.stubGlobal('navigator', { language: 'de-DE' });
  vi.stubGlobal('WebSocket', { OPEN: 1, CONNECTING: 0 });
  store = (await import('../src/store.js')).store;
  net = (await import('../src/net.js')).net;
  (net as unknown as { ws: unknown }).ws = { readyState: 1, send: () => undefined };
});
beforeEach(() => {
  vi.useFakeTimers();
  store.clearRefusal();
});
afterEach(() => vi.useRealTimers());

const order = { t: 'order', heading: 90 } as ClientMsg;

describe('refused orders', () => {
  it('goes after a few seconds', () => {
    store.refuse('Waffen gesperrt');
    expect(store.refused).toBe(true);
    vi.advanceTimersByTime(5000);
    expect(store.lastError).toBe('Waffen gesperrt');
    vi.advanceTimersByTime(1500);
    expect(store.lastError).toBe('');
    expect(store.refused).toBe(false);
  });

  it('goes with the next order, but not before it could be read', () => {
    store.refuse('Rohr leer');
    net.send(order);
    expect(store.lastError).toBe('Rohr leer');
    vi.advanceTimersByTime(2000);
    net.send({ t: 'station', id: 'horch' } as ClientMsg); // housekeeping is no order
    expect(store.lastError).toBe('Rohr leer');
    net.send(order);
    expect(store.lastError).toBe('');
  });

  it('a second refusal of the same kind gets its full time', () => {
    store.refuse('Rohr leer');
    vi.advanceTimersByTime(4000);
    store.refuse('Rohr leer');
    vi.advanceTimersByTime(4000);
    expect(store.lastError).toBe('Rohr leer');
  });

  it('an air alarm on the same line is no refusal and no order clears it', () => {
    store.refuse('Rohr leer');
    store.clearRefusal();
    store.lastError = 'FLIEGERALARM';
    vi.advanceTimersByTime(8000);
    net.send(order);
    expect(store.lastError).toBe('FLIEGERALARM');
    store.lastError = '';
  });
});
