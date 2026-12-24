import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Debrief, ShipPicture } from '@tk/shared';

let m: typeof import('../src/screens/debrief-picture.js');
beforeAll(async () => {
  vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'tk_lang' ? 'de' : null), setItem: () => undefined });
  vi.stubGlobal('location', { port: '' });
  m = await import('../src/screens/debrief-picture.js');
});

/** Boat at the origin, escort 2.5 km off, a mate of the escort and a merchant; 20 minutes. */
function match(picture: Record<string, ShipPicture> | undefined, extra: Partial<Debrief> = {}): Debrief {
  const frames: Debrief['frames'] = [];
  for (let t = 0; t <= 1200; t += 15) frames.push([t, [['sub', 0, 0, 0, 1], ['esc', 0, 2500, 90, 1], ['mate', 30_000, 0, 0, 1], ['m1', 0, 9000, 0, 1]]]);
  return {
    ships: [
      { id: 'sub', name: 'Wolf', cls: 'ssk', team: 'east', player: true }, { id: 'esc', name: 'Adler', cls: 'ffg', team: 'west', player: true },
      { id: 'mate', name: 'Falke', cls: 'ffg', team: 'west', player: true }, { id: 'm1', name: 'Frachter 1', cls: 'merchant', team: 'west', player: false },
    ],
    frames, torpedoes: [], events: [], stats: [], winner: 'west', reason: '', duration: 1200, picture, ...extra,
  };
}
const texts = (d: Debrief, own = 'sub') => m.keyMoments(d, own).map((x) => x.text);
/** Both escorts held all the time: no "nicht gehört" rows. */
const HEARD: ShipPicture['c'] = [['esc', 'S1', [[0, 0, 0, 1]]], ['mate', 'S2', [[0, 90, 0, 1]]]];

describe('own picture against the truth', () => {
  it('knows what was held when: sensors, both bearings, range, loss, class', () => {
    const d = match({ sub: { c: [['esc', 'S1', [[60, 350, 0, 2, 20], [120, 1, 2400, 5], [600]]]], m: [[300, 'esc', 'S1', 'merchant'], [400, 'esc', 'S1', 'unknown']] } });
    expect(m.pictureAt(d, 'sub', 30).size).toBe(0);
    expect(m.pictureAt(d, 'sub', 60).get('esc')).toMatchObject({ label: 'S1', bearing: 350, alt: 20, range: undefined, sensors: ['towed'] });
    expect(m.pictureAt(d, 'sub', 350).get('esc')).toMatchObject({ range: 2400, sensors: ['hull', 'active'], choice: 'merchant' });
    expect(m.pictureAt(d, 'sub', 450).get('esc')!.choice).toBeUndefined();
    expect(m.pictureAt(d, 'sub', 600).size).toBe(0);
  });

  it('counts a datalink mate\'s contact for a surface ship, not for a boat', () => {
    const c: ShipPicture['c'] = [['sub', 'S5', [[0, 180, 0, 1]]]];
    expect(m.pictureAt(match({ esc: { c: [] }, mate: { c } }), 'esc', 10).get('sub')).toMatchObject({ by: 'mate' });
    expect(m.keyMoments(match({ esc: { c: [] }, mate: { c } }), 'esc')).toEqual([]);
    expect(texts(match({ esc: { c: [] } }), 'esc')).toEqual(['DIESEL-U-BOOT Wolf 20 min lang näher als 1,6 SM, nicht gehört']);
  });

  it('sets the assumed solution beside the truth, and says nothing about a good one', () => {
    const shot = { t: 843, what: 'torpedo' as const, label: 'S4', id: 'm1' };
    expect(texts(match({ sub: { c: HEARD, s: [{ ...shot, r: 4200, kn: 8, tr: 5100, tkn: 11 }] } }))).toEqual(['Schuss auf S4: angenommen 4,2 km / 8 kn, wahr 5,1 km / 11 kn']);
    expect(texts(match({ sub: { c: HEARD, s: [{ ...shot, r: 5000, kn: 10, tr: 5100, tkn: 11 }] } }))).toEqual([]);
    expect(texts(match({ sub: { c: HEARD, s: [{ ...shot, id: '#decoy', tr: 0, tkn: 0 }] } }))[0]).toContain('TÄUSCHKÖRPER');
    // A salvo is one row, the worst of it
    const twice = [{ ...shot, r: 4200, kn: 8, tr: 5100, tkn: 11 }, { ...shot, t: 850, r: 2000, kn: 8, tr: 5100, tkn: 11 }];
    expect(texts(match({ sub: { c: HEARD, s: twice } }))).toEqual(['Schuss auf S4: angenommen 2,0 km / 8 kn, wahr 5,1 km / 11 kn']);
  });

  it('names wrong classifications, not the right ones nor a slip put right at once', () => {
    const of = (marks: ShipPicture['m']) => texts(match({ sub: { c: HEARD, m: marks } }));
    expect(of([[100, 'm1', 'S7', 'warship', 'ffg']])).toEqual(['S7 als FREGATTE gemeldet, war HANDELSSCHIFF']);
    expect(of([[100, 'm1', 'S7', 'merchant']])).toEqual([]);
    expect(of([[100, 'm1', 'S7', 'warship'], [130, 'm1', 'S7', 'merchant']])).toEqual([]);
    expect(of([[100, 'm1', 'S7', 'warship'], [460, 'm1', 'S7', 'merchant']])).toEqual(['S7 als KRIEGSSCHIFF gemeldet, war HANDELSSCHIFF (nach 6 min berichtigt)']);
    expect(of([[100, '#bio', 'S8', 'submarine']])).toEqual(['S8 als U-BOOT gemeldet, war WAL']);
  });

  it('tells of an enemy close by who was never heard, and first of the one who sank the ship', () => {
    const sub = { c: [HEARD[1]!] };
    expect(texts(match({ sub }))).toEqual(['FREGATTE Adler 20 min lang näher als 3,0 km, nicht gehört']);
    const sunk = match({ sub: { ...sub, m: [[100, 'm1', 'S7', 'warship']] } }, { events: [{ t: 900, kind: 'sunk', shipId: 'sub', byId: 'esc' }] });
    const k = m.keyMoments(sunk, 'sub');
    expect(k.map((x) => x.kind)).toEqual(['unheard', 'class']);
    expect(k[0]).toMatchObject({ t: 900, at: 870, id: 'esc' });
  });

  it('shows at most eight rows, the most instructive first', () => {
    const s = [...Array(12)].map((_, i) => ({ t: 10 + i, what: 'torpedo' as const, label: `S${i}`, id: 'm1', r: 1000, kn: 5, tr: 5000 + i, tkn: 10 }));
    const marks: ShipPicture['m'] = [...Array(9)].map((_, i) => [100, '#bio', `S${20 + i}`, 'submarine']);
    const k = m.keyMoments(match({ sub: { c: [], s, m: marks } }), 'sub');
    expect(k.length).toBeLessThanOrEqual(8);
    expect(k.map((x) => x.score)).toEqual(k.map((x) => x.score).sort((a, b) => b - a));
    expect(new Set(k.map((x) => x.kind)).size).toBe(3);
  });

  it('has no rows for debriefs from before', () => {
    expect(m.keyMoments(match(undefined), 'sub')).toEqual([]);
    expect(m.pictureAt(match(undefined), 'sub', 100).size).toBe(0);
  });
});

describe('what goes with a shot', () => {
  it('is added to every shot that leaves through the connection, and to nothing else', async () => {
    vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
    const { net } = await import('../src/net.js');
    const { store } = await import('../src/store.js');
    // Set up by the debrief screen, which the page always loads
    await import('../src/widgets/aim-note.js');
    const c = { label: 'S4', bearing: 90, history: [], sensors: ['hull'] };
    store.snap = { time: 100, own: { x: 0, y: 0, cls: 'ssk', nav: {} }, contacts: [c] } as never;
    store.selected = 'S4';
    const fire = { t: 'fire' as const, heading: 100, enableAfter: 500, mode: 'active' as const, searchDepth: 50, speedKn: 40 };
    expect(net.annotate!(fire)).toEqual({ ...fire, aim: { label: 'S4' } });
    store.solutions.set('S4', { t0: 100, x0: 4200, y0: 0, course: 0, speedKn: 8 });
    expect(net.annotate!(fire)).toMatchObject({ aim: { label: 'S4', range: 4200, kn: 8 } });
    // Fired the other way: not at this contact
    expect((net.annotate!({ ...fire, heading: 270 }) as { aim?: unknown }).aim).toBeUndefined();
    expect(net.annotate!({ t: 'noisemaker' })).toEqual({ t: 'noisemaker' });
  });
});
