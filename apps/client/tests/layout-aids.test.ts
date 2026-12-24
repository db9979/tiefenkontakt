import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlotEntry, PlotShape, Snapshot } from '@tk/shared';

const mem = new Map<string, string>();
const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
vi.stubGlobal('localStorage', storage);
vi.stubGlobal('sessionStorage', storage);
vi.stubGlobal('location', { port: '' });
const { clampSplit, storedSplit } = await import('../src/widgets/splitter.js');
const { shakeOf } = await import('../src/widgets/haptics.js');
const { store } = await import('../src/store.js');
const { net } = await import('../src/net.js');
const book = await import('../src/widgets/plot-book.js');

describe('column widths', () => {
  it('keeps both columns usable', () => {
    expect(clampSplit(50, 1000, 380, 300)).toBe(380);
    expect(clampSplit(990, 1000, 380, 300)).toBe(700);
    expect(clampSplit(500, 1000, 380, 300)).toBe(500);
    // Not even room for both: halves
    expect(clampSplit(10, 400, 380, 300)).toBe(200);
  });
  it('ignores rubbish in the storage', () => {
    for (const v of ['abc', '0', '7', '-1']) { mem.set('tk_split_x', v); expect(storedSplit('x')).toBeUndefined(); }
    mem.set('tk_split_x', '0.6');
    expect(storedSplit('x')).toBe(0.6);
  });
});

describe('vibration', () => {
  const a = (time: number, kind: string, text = '') => ({ time, kind, text }) as Snapshot['alerts'][number];
  it('the strongest new event counts, old ones do not', () => {
    const list = [a(5, 'torpedo'), a(10, 'ping'), a(11, 'transient', 'WASSERBOMBE NAH')];
    expect(shakeOf(list, 9, 0)).toBe('blast');
    expect(shakeOf(list, 10.5, 0)).toBe('blast');
    expect(shakeOf(list, 11, 0)).toBeUndefined();
    expect(shakeOf(list, 0, 12)).toBe('hit');
    expect(shakeOf([a(3, 'transient', 'Schott schlägt')], 0, 0)).toBeUndefined();
  });
});

describe('undo on the chart', () => {
  // The server's side in small: numbers what comes, drops what goes
  let id = 0;
  beforeEach(() => {
    store.reset();
    net.send = (m) => {
      if (m.t !== 'plot') return;
      const e: Map<number | undefined, PlotEntry> = store.book.entries as never;
      if (m.op === 'put') {
        const item = Object.fromEntries(Object.entries((m as { item: object }).item).reverse()) as unknown as PlotShape;
        e.set(++id, { id, by: 'ICH', mine: true, item } as never);
        store.book.pending = [];
      } else if (m.op === 'del') e.delete((m as { id: number }).id);
      else e.clear();
    };
  });
  const line = { k: 'line', x: 0, y: 0, x2: 500, y2: 10 } as const;
  const circle = { k: 'circle', x: 5, y: 5, r: 900 } as const;
  const kinds = () => { book.shapes(); return book.shapes().map((s) => s.shape.k).sort(); };
  // addShape notes the pending copy after sending: the answer comes later in the game
  const add = (s: PlotShape) => { book.addShape(s); store.book.pending = []; };

  it('takes back drawings one by one', () => {
    add(line); add(circle);
    expect(book.undoShape()).toBe(true);
    expect(kinds()).toEqual(['line']);
    expect(book.undoShape()).toBe(true);
    expect(kinds()).toEqual([]);
    expect(book.undoShape()).toBe(false);
  });
  it('brings back what was rubbed out, also all at once', () => {
    add(line); add(circle);
    book.clearShapes();
    expect(kinds()).toEqual([]);
    book.undoShape(); store.book.pending = [];
    expect(kinds()).toEqual(['circle', 'line']);
  });
  it('knows nothing of another match', () => {
    add(line);
    store.reset();
    expect(book.canUndo()).toBe(false);
  });
});
