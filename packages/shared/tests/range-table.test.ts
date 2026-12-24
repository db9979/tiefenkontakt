import { describe, expect, it } from 'vitest';
import {
  activeSignalExcess, createShip, passiveExcessFrom, sonarDepth, sourceLevel, torpedoSourceLevel, towedArrayDepth, towedGainDb,
  type ClassId, type Environment, type Ship,
} from '../src/index.js';

/**
 * Detection ranges (km, contiguous from close in, beam aspect, no fading or masking) over 3000 m of
 * water, sea state 3, layer at 100 m / 12 dB. A change in the acoustics shows up here line by line:
 * if it is wanted, run with `-u` and look at the difference before committing it.
 */
const env: Environment = { layerDepth: 100, layerLoss: 12, seaState: 3 };
const ship = (cls: ClassId, kn: number, depth?: number, x: Partial<Ship> = {}): Ship =>
  Object.assign(createShip({ id: cls, cls, name: cls, pos: { x: 0, y: 0 }, heading: 90, speedKn: kn, depth }), x);
const snort = { snorkel: true, snorkelExt: 1 };

function km(se: (r: number) => number): string {
  let r = 100;
  while (r <= 40_000 && se(r) > 0) r += 100;
  return r > 40_000 ? '>40' : ((r - 100) / 1000).toFixed(1);
}
const hear = (sl: number, depth: number, gain: number, rx: Ship, array: 'hull' | 'towed') =>
  km((r) => passiveExcessFrom(sl, depth, rx, r, array, env, array === 'towed' ? towedArrayDepth(rx) : sonarDepth(rx)) + (array === 'towed' ? gain : 0));
const row = (name: string, cells: string[]) => `${name.padEnd(18)}${cells.map((c) => c.padStart(7)).join('')}`;

describe('range table', () => {
  it('boats heard by escorts and by a boat', () => {
    const listeners: [Ship, 'hull' | 'towed'][] = [
      [ship('ffg', 10), 'hull'], [ship('ffg', 8, undefined, { towedLength: 900 }), 'towed'], [ship('kor', 8, undefined, { towedLength: 600 }), 'towed'],
      [ship('ssw', 5, 150), 'hull'], [ship('ssw', 5, 150, { towedLength: 800 }), 'towed'],
    ];
    const targets: [string, Ship][] = [
      ['ssn 3 kn 150 m', ship('ssn', 3, 150)], ['ssn 5 kn 60 m', ship('ssn', 5, 60)], ['ssn 5 kn 150 m', ship('ssn', 5, 150)], ['ssn 10 kn 150 m', ship('ssn', 10, 150)],
      ['ssn 20 kn 200 m', ship('ssn', 20, 200)], ['ssw 5 kn 150 m', ship('ssw', 5, 150)], ['ssk 2 kn 60 m', ship('ssk', 2, 60)], ['ssk 4 kn 60 m', ship('ssk', 4, 60)],
      ['ssk 8 kn 150 m', ship('ssk', 8, 150)], ['ssa 4 kn 60 m', ship('ssa', 4, 60)], ['ssc 4 kn 60 m', ship('ssc', 4, 60)],
      ['ssk snorkel 2 kn', ship('ssk', 2, 14, snort)], ['ssk snorkel 5 kn', ship('ssk', 5, 14, snort)], ['ssk surfaced 8 kn', ship('ssk', 8, 0)],
    ];
    expect([row('', ['ffg/H', 'ffg/T', 'kor/T', 'ssw/H', 'ssw/T']),
      ...targets.map(([n, t]) => row(n, listeners.map(([rx, a]) => hear(sourceLevel(t), t.depth, towedGainDb(t), rx, a))))]).toMatchInlineSnapshot(`
        [
          "                    ffg/H  ffg/T  kor/T  ssw/H  ssw/T",
          "ssn 3 kn 150 m        0.3    3.1    1.4    0.7    2.5",
          "ssn 5 kn 60 m         1.0    1.6    1.2    0.8    1.4",
          "ssn 5 kn 150 m        0.6    9.9    4.9    1.4    8.5",
          "ssn 10 kn 150 m       1.7   17.6   15.6   14.3   17.5",
          "ssn 20 kn 200 m      11.6   37.7   25.8   19.3   34.6",
          "ssw 5 kn 150 m        0.3    3.2    1.4    0.7    2.6",
          "ssk 2 kn 60 m         0.0    0.1    0.1    0.0    0.1",
          "ssk 4 kn 60 m         0.2    0.6    0.4    0.3    0.5",
          "ssk 8 kn 150 m        0.8   12.1    6.2    3.4   10.4",
          "ssa 4 kn 60 m         0.1    0.4    0.3    0.2    0.4",
          "ssc 4 kn 60 m         0.1    0.3    0.2    0.1    0.3",
          "ssk snorkel 2 kn     20.4   14.9   12.9   10.0   14.8",
          "ssk snorkel 5 kn     20.4   14.9   12.9   10.0   14.8",
          "ssk surfaced 8 kn    22.4   14.1   12.2    9.5   14.0",
        ]
      `);
  });

  it('surface ships and torpedoes heard by boats and an escort', () => {
    const listeners: [Ship, 'hull' | 'towed'][] = [
      [ship('ssk', 4, 60), 'hull'], [ship('ssk', 4, 150), 'hull'], [ship('ssn', 5, 150), 'hull'], [ship('ssn', 5, 150, { towedLength: 600 }), 'towed'], [ship('ffg', 10), 'hull'],
    ];
    const ships: [string, Ship][] = [
      ['ffg 5 kn', ship('ffg', 5)], ['ffg 15 kn', ship('ffg', 15)], ['ffg 25 kn', ship('ffg', 25)], ['kor 15 kn', ship('kor', 15)], ['merchant 9 kn', ship('merchant', 9)],
    ];
    expect([row('', ['ssk60', 'ssk150', 'ssn/H', 'ssn/T', 'ffg/H']),
      ...ships.map(([n, t]) => row(n, listeners.map(([rx, a]) => hear(sourceLevel(t), t.depth, towedGainDb(t), rx, a)))),
      ...[25, 30, 40].map((kn) => row(`torpedo ${kn} kn`, listeners.map(([rx, a]) => hear(torpedoSourceLevel(kn), 20, 0, rx, a))))]).toMatchInlineSnapshot(`
        [
          "                    ssk60 ssk150  ssn/H  ssn/T  ffg/H",
          "ffg 5 kn              2.9    1.0    1.1    5.4    2.3",
          "ffg 15 kn            25.4    9.9   10.1   14.5   22.7",
          "ffg 25 kn            38.9   12.7   12.9   25.5   36.0",
          "kor 15 kn            15.5    2.3    2.7   12.1   13.3",
          "merchant 9 kn        36.5   12.3   12.6   20.9   33.6",
          "torpedo 25 kn        11.3    1.5    1.6    4.1    9.2",
          "torpedo 30 kn        16.5    2.5    3.0    9.5   14.1",
          "torpedo 40 kn        25.8   10.1   10.8   12.9   23.1",
        ]
      `);
  });

  it('active sonar against a boat at 4 kn: LFM, CW stopped, CW closing at 6 kn', () => {
    const pulses = [{ lfm: true }, { closingKn: 0 }, { closingKn: 6 }];
    const lines: string[] = [];
    for (const [name, p] of [['ffg', ship('ffg', 12)], ['kor', ship('kor', 12)], ['ffv vds150', ship('ffv', 12, undefined, { vdsDepth: 150 })]] as const) {
      for (const cls of ['ssk', 'ssn', 'ssc'] as const) {
        const echo = (depth: number, e: Environment, bottom: number) => pulses.map((o) => km((r) => {
          const t = ship(cls, 4, depth);
          t.pos = { x: 0, y: r };
          return activeSignalExcess(t, p, r, e, bottom, o);
        }));
        lines.push(row(`${name} > ${cls}`, [...echo(60, env, 3000), ...echo(150, env, 3000), ...echo(60, { ...env, layerDepth: 0, layerLoss: 0 }, 150)]));
      }
    }
    expect([row('', ['60 m', '', '', '150 m', '', '', 'shelf', '', '']), ...lines]).toMatchInlineSnapshot(`
      [
        "                     60 m                150 m                shelf              ",
        "ffg > ssk             9.4    8.4    9.4    1.8    0.9    1.5   10.4    3.6   10.2",
        "ffg > ssn            10.0    9.6   10.0    2.1    1.0    1.7   10.9    7.2   10.9",
        "ffg > ssc             8.6    4.4    8.5    1.5    0.6    1.2    9.5    1.4    9.0",
        "kor > ssk             8.5    7.6    8.5    1.8    0.9    1.5    9.6    3.6    9.4",
        "kor > ssn             9.1    8.7    9.1    2.0    1.0    1.7   10.1    7.1   10.1",
        "kor > ssc             7.8    4.4    7.6    1.5    0.6    1.2    8.7    1.4    8.3",
        "ffv vds150 > ssk      1.8    0.9    1.5    9.4    8.2    9.3   10.9    3.6   10.7",
        "ffv vds150 > ssn      2.2    1.0    1.7   10.1    9.6   10.1   11.4    7.2   11.4",
        "ffv vds150 > ssc      1.5    0.6    1.2    8.5    4.4    8.4   10.0    1.4    9.4",
      ]
    `);
  });
});
