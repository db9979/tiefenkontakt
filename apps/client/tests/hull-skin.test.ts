import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { RECOG, type ClassId } from '@tk/shared';

const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 40 }) : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop: () => undefined }) : k === 'getImageData' || k === 'createImageData' ? (_x: number, _y: number, w = 8, h = 8) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => undefined), set: () => true });
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
vi.stubGlobal('location', { port: '' });
vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx, classList: { add: () => undefined }, style: {}, width: 0, height: 0 }), addEventListener: () => undefined, documentElement: { dataset: {} } });
const { shipModel } = await import('../src/widgets/sea3d/models.js');
const { mastTop } = await import('../src/widgets/sea3d/hull-size.js');
const { SplitImage } = await import('../src/widgets/split-image.js');
const { ownMaterial } = await import('../src/widgets/sea3d/model-life.js');

const SHIPS: ClassId[] = ['ffg', 'ffv', 'ffk', 'kor', 'merchant', 'tanker', 'container', 'faehre', 'fischer', 'schlepper', 'yacht', 'ddg', 'aor', 'trp', 'msc', 'srv', 'agi', 'kreuz', 'forsch', 'kuemo', 'eisbr'];

describe('ship models', () => {
  it.each(SHIPS)('%s: a wash along her waterline, finite and close to the hull', (cls) => {
    const g = shipModel(cls);
    const c = g.getObjectByName('collar') as THREE.Mesh;
    const p = c.geometry.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      expect(Number.isFinite(p.getX(i) + p.getZ(i))).toBe(true);
      expect(Math.abs(p.getX(i))).toBeLessThan(RECOG[cls].beam / 2 + 6);
    }
  });
  it.each(SHIPS)('%s: the split image on her masthead gives the true range', (cls) => {
    for (const id of [undefined, 'S1', 'S7', 'S12']) {
      const top = mastTop(shipModel(cls, id));
      expect(top).toBeGreaterThan(5);
      const f = new SplitImage();
      f.on = true;
      f.mil = (top * 1000) / 4000;
      expect(f.range(cls, { top, cls })).toBeCloseTo(4000, 3);
    }
  });
  it('a faded copy of the plating keeps its seams', () => {
    const hull = shipModel('ffg').getObjectByName('hull') as THREE.Mesh;
    const m = hull.material as THREE.Material;
    const c = ownMaterial(m);
    expect(c).not.toBe(m);
    expect(c.onBeforeCompile).toBe(m.onBeforeCompile);
    expect(c.customProgramCacheKey()).toBe('tk-plating');
  });
});
