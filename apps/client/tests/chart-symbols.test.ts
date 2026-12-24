import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Snapshot } from '@tk/shared';
import { drawCastaways, drawMines } from '../src/widgets/airdef-symbols.js';

describe('mines and castaways on the chart', () => {
  const texts: string[] = [];
  const ctx = new Proxy({}, { get: (_t, k) => (k === 'fillText' ? (s: string) => texts.push(s) : () => undefined), set: () => true }) as CanvasRenderingContext2D;
  const s = { mines: [{ id: 7, x: 1, y: 2, own: false }], castaways: [{ id: 'C1', n: 64, x: 5, y: 5, by: 'Falke' }] } as unknown as Snapshot;

  it('are named', () => {
    drawMines(ctx, s, (x, y) => ({ x, y }));
    drawCastaways(ctx, s, (x, y) => ({ x, y }));
    expect(texts).toEqual(['MINE 7', 'SCHIFFBRÜCHIGE 64 · FALKE BIRGT']);
  });

  it('are drawn by the chart itself, not left out with a filter for aircraft', () => {
    const plot = readFileSync(resolve(__dirname, '../src/widgets/plot.ts'), 'utf8');
    expect(plot).toMatch(/\n    drawMines\(ctx, s,/);
    expect(plot).toMatch(/\n    drawCastaways\(ctx, s,/);
  });
});
