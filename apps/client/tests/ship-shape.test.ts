import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { arcShare } from '../src/widgets/sea3d/nav-lights.js';
import { hullSize } from '../src/widgets/sea3d/hull-size.js';

describe('hull size', () => {
  it('measures the hull without the wake and the smoke: a wake is no beam', () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(14, 6, 136)));
    for (const name of ['wake', 'smoke']) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(135, 1, 400));
      m.name = name;
      g.add(m);
    }
    expect(hullSize(g)).toMatchObject({ len: 136, beam: 14 });
  });
});

describe('arcs of the navigation lights', () => {
  const masthead = { mid: 0, half: 112.5 }, port = { mid: -56.25, half: 56.25 }, starboard = { mid: 56.25, half: 56.25 }, stern = { mid: 180, half: 67.5 };
  const seen = (rel: number) => [masthead, port, starboard, stern].map((a) => arcShare(a, rel) >= 0.5);

  it('from ahead both sidelights, abeam one, from astern only the stern light', () => {
    expect(seen(0)).toEqual([true, true, true, false]);
    expect(seen(-90)).toEqual([true, true, false, false]);
    expect(seen(90)).toEqual([true, false, true, false]);
    expect(seen(180)).toEqual([false, false, false, true]);
    expect(seen(-150)).toEqual([false, false, false, true]);
  });
});
