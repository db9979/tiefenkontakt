import { beforeAll, describe, expect, it, vi } from 'vitest';

/** The LOFAR waterfall image is expensive: built for a new row or setting, not for every frame. */
let Analysis: typeof import('../src/widgets/analysis.js')['AcousticAnalysis'];
beforeAll(async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
  vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: () => undefined });
  vi.stubGlobal('location', { port: '', protocol: 'http:', host: 'localhost' });
  vi.stubGlobal('navigator', { language: 'de-DE' });
  vi.stubGlobal('window', { addEventListener: () => undefined });
  vi.stubGlobal('document', { createElement: () => ({}), documentElement: { dataset: {} } });
  Analysis = (await import('../src/widgets/analysis.js')).AcousticAnalysis;
});

describe('LOFAR image', () => {
  it('is rebuilt on a new row and on a changed setting only', () => {
    let built = 0;
    const a = Object.assign(Object.create(Analysis.prototype), {
      raw: { lofar: [new Float32Array(1000)], demon: [] }, rev: 1, imgKey: { lofar: '', demon: '' }, integ: 0, gain: 1, contrast: 1, black: 0.1, palette: 0,
      img: { lofar: { getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: () => built++ }) } },
    });
    const frame = () => a.waterfall('lofar', 0, 500, 1);
    for (let i = 0; i < 30; i++) frame();
    expect(built).toBe(1);
    a.rev++;
    frame();
    expect(built).toBe(2);
    a.gain = 1.25;
    frame();
    frame();
    expect(built).toBe(3);
    a.waterfall('lofar', 0, 200, 1);
    expect(built).toBe(4);
  });
});
