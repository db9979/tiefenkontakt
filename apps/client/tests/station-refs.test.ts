import { beforeAll, describe, expect, it, vi } from 'vitest';
import { FRIGATE_STATION_IDS, SUB_STATION_IDS, type Snapshot, type StationId } from '@tk/shared';

/**
 * Hints, tutorials, the event log and the help screen send the player to stations by id.
 * When stations move or merge, every reference must follow: a tutorial step on the frigate
 * must name a frigate station, the torpedo hint must go where the decoys are, and the label
 * "3 · Feuerleitung" must be the station that really has key 3.
 */

let titles: typeof import('../src/stations/titles.js');
let tutorial: typeof import('../src/widgets/tutorial.js');
let assistant: typeof import('../src/widgets/assistant.js');
let store: typeof import('../src/store.js')['store'];

beforeAll(async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubGlobal('location', { port: '', protocol: 'http:', host: 'localhost' });
  vi.stubGlobal('navigator', { language: 'de-DE' });
  titles = await import('../src/stations/titles.js');
  tutorial = await import('../src/widgets/tutorial.js');
  assistant = await import('../src/widgets/assistant.js');
  store = (await import('../src/store.js')).store;
});

/** Which side plays each lesson. A new lesson must be added here (and so gets checked). */
const LESSON_SIDE: Record<string, 'sub' | 'frigate'> = {
  feindfahrt: 'sub', klassifizieren: 'sub', tma: 'sub', angriff: 'sub', geleitfahrt: 'frigate', ujagd: 'frigate',
};
const sideIds = (side: 'sub' | 'frigate'): readonly StationId[] => (side === 'sub' ? SUB_STATION_IDS : FRIGATE_STATION_IDS);

describe('station references', () => {
  it('four submarine and five frigate stations, titled in tab order', () => {
    expect(titles.SUB_STATIONS).toEqual(['Horchraum', 'Sehrohr', 'Feuerleitung', 'Zentrale']);
    expect(titles.FRIGATE_STATIONS).toEqual(['OPZ', 'Sonar', 'Waffen', 'Radar/ESM', 'Brücke']);
    expect(titles.stationLabel('feuerleitung')).toBe('3 · Feuerleitung');
    expect(titles.stationLabel('bruecke')).toBe('5 · Brücke');
  });

  it('every tutorial step names a station of its own side, one line to do and a target', () => {
    for (const [key, lesson] of Object.entries(tutorial.LESSON_STEPS)) {
      const side = LESSON_SIDE[key];
      expect(side, `lesson ${key} has no side in the test`).toBeDefined();
      for (const step of lesson.steps) {
        if (step.station) expect(sideIds(side!), `${key}: ${step.where}`).toContain(step.station);
        // One imperative line: the explanation belongs under "Warum?"
        expect(step.do.length, `${key}: "${step.do}" is too long for one line`).toBeLessThanOrEqual(120);
        if (step.station) expect(step.target, `${key}: ${step.where} points at nothing`).toBeTruthy();
      }
    }
  });

  it('the step label carries the station number', () => {
    const step = tutorial.LESSON_STEPS.feindfahrt!.steps.find((s) => s.station === 'feuerleitung')!;
    expect(tutorial.stepLabel(step)).toMatch(/^3 · Feuerleitung · /);
  });

  it('frigate steps about the active ping go to the sonar station and the single-ping button', () => {
    for (const [key, lesson] of Object.entries(tutorial.LESSON_STEPS)) {
      if (LESSON_SIDE[key] !== 'frigate') continue;
      for (const step of lesson.steps) {
        if (/LFM|Einzelping/.test(step.do)) {
          expect(step.station, `${key}: ${step.do}`).toBe('sonar');
          expect(step.target).toBe('#as-one');
        }
      }
    }
  });

  const snap = (cls: string, extra: Partial<Snapshot> = {}) => ({
    time: 100,
    own: { cls, alive: true, order: { speedKn: 5, depth: 50, heading: 0 }, towedLength: 900, towedOrder: 900, loadout: { rockets: 8 } },
    alerts: [],
    contacts: [],
    torpedoes: [],
    radio: [],
    ...extra,
  }) as unknown as Snapshot;

  it('the torpedo hint goes where the decoys are', () => {
    const torp = [{ kind: 'torpedo', time: 90, bearing: 10 }];
    expect(assistant.subHint(snap('ssk', { alerts: torp } as Partial<Snapshot>)).station).toBe('feuerleitung');
    expect(assistant.frigateHint(snap('ffg', { alerts: torp } as Partial<Snapshot>)).station).toBe('waffen');
  });

  it('the active ping hint goes to the sonar station', () => {
    const c = { label: 'S1', lastSeen: 95, via: 'own', assigned: 'submarine', sensors: ['towed'], history: [], bearing: 30 };
    const s = snap('ffg', { contacts: [c] } as unknown as Partial<Snapshot>);
    store.snap = s;
    store.selected = 'S1';
    expect(assistant.frigateHint(s).station).toBe('sonar');
  });

  it('weapons closed ("Fühlung halten"): the hint bar never advises a shot', () => {
    const own = { cls: 'ssk', team: 'east', alive: true, x: 0, y: 0, heading: 0, order: { speedKn: 5, depth: 50, heading: 0 }, loadout: { rockets: 8 }, towedLength: 900, towedOrder: 900 };
    // Exact bearings on a standing target from two legs (east, then north): a solution of full quality
    const track = (k: number) => Array.from({ length: 600 }, (_, t) => ({ t, x: k * Math.min(0, 3 * t - 900), y: k * (3 * Math.max(0, t - 300) - 900) }));
    const seen = (y: number) => track(y / 9000).map((p) => ({ t: p.t, b: ((Math.atan2(-p.x, y - p.y) * 180) / Math.PI + 360) % 360, sensor: 'hull' }));
    const c = { label: 'S1', lastSeen: 595, via: 'own', assigned: 'merchant', sensors: ['hull'], bearing: 0, history: seen(9000) };
    const s = snap('ssk', { time: 600, own, contacts: [c] } as unknown as Partial<Snapshot>);
    store.snap = s;
    store.selected = 'S1';
    const at = (y: number) => {
      c.history = seen(y);
      store.ownTrack = track(y / 9000);
      store.solutions.set('S1', { t0: 600, x0: 0, y0: y, course: 0, speedKn: 0 });
    };
    at(9000);
    store.mission = 'groenland';
    expect(assistant.subHint(s).text).toMatch(/Feuer/);
    store.mission = 'fuehlung';
    expect(assistant.subHint(s).text).toMatch(/^Fühlung an S1 halten/);
    expect(assistant.subHint(s).text).not.toMatch(/→ Feuer|schießen/);
    at(20_000);
    expect(assistant.subHint(s).text).toMatch(/höchstens 12 km heranfahren/);
    // The patrol ship of the same side: no rocket either
    const f = snap('ffk', { time: 600, own: { ...own, cls: 'ffk' }, contacts: [{ ...c, assigned: 'submarine', range: 4000 }] } as unknown as Partial<Snapshot>);
    store.snap = f;
    expect(assistant.frigateHint(f).text).not.toMatch(/Rakete/);
    store.mission = undefined;
    expect(assistant.frigateHint(f).text).toMatch(/Rakete/);
    store.solutions.clear();
  });

  it('every station has three to five steps in the help, none of them a shot while weapons are closed', async () => {
    const { STATION_STEPS, stationSteps } = await import('../src/screens/help-steps.js');
    for (const id of [...SUB_STATION_IDS, ...FRIGATE_STATION_IDS]) {
      expect(STATION_STEPS[id].length, id).toBeGreaterThanOrEqual(3);
      expect(STATION_STEPS[id].length, id).toBeLessThanOrEqual(5);
      expect(stationSteps(id, true).join(' '), id).not.toMatch(/„Feuer“|Rakete auf Ziel|„Rakete“/);
    }
  });
});
