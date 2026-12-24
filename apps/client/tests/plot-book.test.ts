import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { rangeAnchor, type ClientMsg, type PlotEntry, type PlotItem, type Snapshot } from '@tk/shared';

let store: typeof import('../src/store.js')['store'];
let pb: typeof import('../src/widgets/plot-book.js');
let Marks: typeof import('../src/widgets/chart-marks.js')['ChartMarks'];
const sent: ClientMsg[] = [];
let clock = 0;

beforeAll(async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubGlobal('location', { port: '', protocol: 'http:', host: 'localhost' });
  vi.stubGlobal('navigator', { language: 'de-DE' });
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  store = (await import('../src/store.js')).store;
  pb = await import('../src/widgets/plot-book.js');
  Marks = (await import('../src/widgets/chart-marks.js')).ChartMarks;
  const { net } = await import('../src/net.js');
  net.send = (m) => void sent.push(m);
});
beforeEach(() => {
  store.reset();
  sent.length = 0;
  clock = 0;
});

const history = [{ t: 100, b: 90, sensor: 'periscope' }];
function snap(plot?: PlotEntry[], over: { id?: string; full?: boolean; t?: number } = {}): void {
  store.ingest({
    time: over.t ?? 120, full: over.full, own: { id: over.id ?? 'p_a', x: 0, y: 0, alive: true, heading: 0, speedKn: 0 }, crew: ['A', 'B'],
    contacts: [{ label: 'S1', bearing: 90, sensors: [], history, lastSeen: 100 }], torpedoes: [], alerts: [], radio: [], env: {},
    ...(plot ? { plot: { ids: plot.map((e) => e.id), put: plot } } : {}),
  } as unknown as Snapshot);
  pb.sharePlot();
}
const sol = { t0: 100, x0: 5000, y0: 0, course: 45, speedKn: 12 };
const tma = (over: Partial<Extract<PlotItem, { k: 'tma' }>> = {}): PlotItem => ({ k: 'tma', label: 'S1', ...sol, r: 5000, ...over });
const puts = () => sent.filter((m) => m.t === 'plot' && m.op === 'put');

describe('common plot in the client', () => {
  it('a drawing made on one chart shows on the others at once, and once it is in the book', () => {
    const [a, b] = [new Marks(), new Marks()];
    snap([], { full: true });
    a.tool = 'circle';
    a.down({ x: 0, y: 0 }, 10);
    a.move({ x: 1000, y: 0 });
    a.up();
    expect(pb.shapes()).toHaveLength(1);
    expect(sent).toEqual([{ t: 'plot', op: 'put', item: { k: 'circle', x: 0, y: 0, r: 1000 } }]);
    snap([{ id: 1, at: 1, by: 'A', mine: true, item: { x: 0, y: 0, k: 'circle', r: 1000 } }]);
    expect(pb.shapes()).toHaveLength(1);
    b.tool = 'erase';
    b.down({ x: 1000, y: 0 }, 10);
    expect(pb.shapes()).toHaveLength(0);
    expect(sent.at(-1)).toEqual({ t: 'plot', op: 'del', id: 1 });
  });

  it('says a drawing again after a lost link, and drops one the server refused', () => {
    snap([], { full: true });
    pb.addShape({ k: 'mark', x: 1, y: 2, name: 'A' });
    clock = 60_000;
    snap([], { full: true });
    expect(puts()).toHaveLength(2);
    clock = 70_000;
    snap();
    expect(pb.shapes()).toHaveLength(0);
  });

  it('enters a solution once it rests, takes it out when discarded', () => {
    snap([], { full: true });
    store.solutions.set('S1', sol);
    snap();
    clock = 1000;
    store.solutions.set('S1', { ...sol, speedKn: 14 });
    snap();
    clock = 2100;
    snap();
    expect(puts()).toHaveLength(0);
    clock = 2300;
    snap();
    snap();
    expect(puts()).toEqual([{ t: 'plot', op: 'put', item: { ...tma({ speedKn: 14 }), r: expect.any(Number) } }]);
    snap([{ id: 7, at: 120, by: 'A', mine: true, item: tma({ speedKn: 14 }) }]);
    store.solutions.delete('S1');
    snap();
    expect(sent.at(-1)).toEqual({ t: 'plot', op: 'del', id: 7 });
  });

  it('never changes the own solution by itself; a click takes a crewmate\'s over, without echoing it', () => {
    store.solutions.set('S1', sol);
    snap([{ id: 3, at: 110, by: 'B', item: tma({ course: 200, anchor: 3000 }) }, { id: 4, at: 100, by: 'A', mine: true, item: tma() }], { full: true });
    expect(store.solutions.get('S1')).toBe(sol);
    const [e] = pb.mateReadings();
    pb.takeReading(e!);
    expect(store.solutions.get('S1')).toMatchObject({ course: 200 });
    expect(rangeAnchor(store.solutions.get('S1')!)).toEqual({ r: 3000, mark: true });
    expect(pb.isTaken(e!)).toBe(true);
    expect(sent).toEqual([{ t: 'plot', op: 'del', id: 4 }]);
    clock = 9000;
    snap();
    snap();
    expect(puts()).toHaveLength(0);
  });

  it('calls out a stadimeter range with the bearing of the same look', () => {
    snap([], { full: true });
    const c = store.snap!.contacts[0]!;
    pb.shareRange(c, { t: 100, r: 3200, source: 'stadimeter', cls: 'tanker' });
    expect(sent).toEqual([{ t: 'plot', op: 'put', item: { k: 'range', label: 'S1', t: 100, b: 90, r: 3200, x: 0, y: 0, cls: 'tanker' } }]);
    // No look at that time: no bearing to put it on
    pb.shareRange(c, { t: 99, r: 3200, source: 'stadimeter' });
    expect(sent).toHaveLength(1);
  });

  it('puts a crewmate\'s range on the bearing it was read on; course and speed stay', () => {
    snap([{ id: 3, at: 100, by: 'B', item: { k: 'range', label: 'S1', t: 100, b: 90, r: 3000, x: 500, y: 0 } }], { full: true });
    store.solutions.set('S1', sol);
    pb.takeReading(pb.mateReadings()[0]!);
    const now = store.solutions.get('S1')!;
    expect(now).toMatchObject({ t0: 100, course: 45, speedKn: 12 });
    expect(now.x0).toBeCloseTo(3500);
    expect(now.y0).toBeCloseTo(0);
    expect(store.rangeMarks.get('S1')).toMatchObject({ t: 100, r: 3000 });
  });

  it('a range taken over with no course and speed yet does not go back as a solution; worked on, it does', () => {
    snap([{ id: 3, at: 100, by: 'B', item: { k: 'range', label: 'S1', t: 100, b: 90, r: 3000, x: 500, y: 0 } }], { full: true });
    pb.takeReading(pb.mateReadings()[0]!);
    for (clock = 0; clock < 5000; clock += 1000) snap();
    expect(puts()).toHaveLength(0);
    store.solutions.get('S1')!.speedKn = 9;
    for (; clock < 9000; clock += 1000) snap();
    expect(puts()).toHaveLength(1);
  });

  it('gets the own entries back on a page without its notes', () => {
    snap([{ id: 4, at: 100, by: 'A', mine: true, item: tma() }, { id: 5, at: 100, by: 'B', item: tma({ course: 1 }) }], { full: true });
    expect(store.solutions.get('S1')).toEqual(sol);
    expect(sent).toEqual([]);
  });

  it('aboard another ship nothing of the old one is left or entered there', () => {
    snap([{ id: 1, at: 1, by: 'B', item: { k: 'mark', x: 0, y: 0, name: 'ALT' } }], { full: true });
    store.solutions.set('S1', sol);
    snap([{ id: 2, at: 1, by: 'C', item: { k: 'mark', x: 0, y: 0, name: 'NEU' } }], { id: 'p_c' });
    clock = 9000;
    snap(undefined, { id: 'p_c' });
    snap(undefined, { id: 'p_c' });
    expect(pb.shapes().map((s) => s.shape.k === 'mark' && s.shape.name)).toEqual(['NEU']);
    expect(store.solutions.size).toBe(0);
    expect(sent).toEqual([]);
  });
});
