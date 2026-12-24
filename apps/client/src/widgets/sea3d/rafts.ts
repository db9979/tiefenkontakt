import * as THREE from 'three';
import type { CastawayView } from '@tk/shared';
import { M, box, cyl, mat } from './parts.js';
import { waveHeight, type Waves } from './waves.js';

/**
 * Castaways in the 3D sea view: orange life rafts with their canopies, a ship's boat and heads in
 * life jackets between them, each riding the waves on its own. At night the canopy lamps burn.
 */

const EARTH_R = 6_371_000;
const ORANGE = mat(0xd9611c);
const CANOPY = mat(0xe8862c);
const BOAT = mat(0xb9bdbb);
const VEST = mat(0xe0531a);

function raft(): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.38, 6, 14), ORANGE);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.25;
  g.add(ring);
  const top = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.5, 9, 1, true), CANOPY);
  top.position.y = 1.2;
  g.add(top);
  cyl(g, 1.6, 0.12, 0, 0.12, 0, M.black);
  lamp(g, 2.05);
  return g;
}

function lifeboat(): THREE.Group {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), BOAT);
  hull.scale.set(1.25, 1.1, 4);
  hull.position.y = 0.6;
  g.add(hull);
  for (const z of [-2, -0.7, 0.7, 2]) box(g, 2, 0.12, 0.35, 0, 0.55, z, M.cargo);
  for (let i = 0; i < 9; i++) cyl(g, 0.22, 0.7, (i % 2 ? 1 : -1) * 0.5, 0.95, -2.6 + i * 0.65, VEST);
  lamp(g, 1.7);
  return g;
}

function swimmer(): THREE.Group {
  const g = new THREE.Group();
  cyl(g, 0.3, 0.3, 0, 0.05, 0, VEST);
  cyl(g, 0.13, 0.26, 0, 0.3, 0, M.cargo);
  return g;
}

function lamp(g: THREE.Group, y: number): void {
  const p = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, y, 0], 3)),
    new THREE.PointsMaterial({ color: 0xfff0c0, size: 2.5, sizeAttenuation: false, transparent: true, fog: true }));
  p.name = 'lamp';
  g.add(p);
}

interface Item { g: THREE.Group; x: number; y: number; turn: number }
interface Group { items: Item[]; n: number; x: number; y: number }

/** How many of each float there for so many people. */
export function floatsFor(n: number): { boats: number; rafts: number; heads: number } {
  if (n <= 0) return { boats: 0, rafts: 0, heads: 0 };
  return { boats: n > 25 ? Math.min(3, Math.floor(n / 40) + 1) : 0, rafts: Math.max(1, Math.min(6, Math.round(n / 20))), heads: Math.min(10, Math.floor(n / 4)) };
}

export class Rafts {
  private groups = new Map<string, Group>();

  constructor(private scene: THREE.Scene) {}

  update(list: readonly CastawayView[] | undefined, o: { own: { x: number; y: number }; waves: Waves; t: number; light: number }): void {
    const seen = new Set<string>();
    for (const c of list ?? []) {
      if (!c.seen) continue;
      seen.add(c.id);
      let gr = this.groups.get(c.id);
      // Fewer float there as they are taken aboard
      const want = floatsFor(c.n), had = gr && floatsFor(gr.n);
      if (gr && (had!.boats !== want.boats || had!.rafts !== want.rafts || had!.heads !== want.heads)) {
        this.drop(c.id, gr);
        gr = undefined;
      }
      if (!gr) this.groups.set(c.id, (gr = this.build(c)));
      gr.n = c.n;
      // Positions come once a second; between them the group glides
      gr.x += (c.x - gr.x) * 0.05;
      gr.y += (c.y - gr.y) * 0.05;
      for (const it of gr.items) {
        const x = gr.x + it.x - o.own.x, z = -(gr.y + it.y - o.own.y);
        const h = waveHeight(o.waves, x, z);
        it.g.position.set(x, h - (x * x + z * z) / (2 * EARTH_R), z);
        // Tilted with the slope of the water under it
        it.g.rotation.set(Math.atan2(waveHeight(o.waves, x, z + 2) - h, 2) * -0.8, it.turn + Math.sin(o.t * 0.05 + it.turn) * 0.6, Math.atan2(waveHeight(o.waves, x + 2, z) - h, 2) * 0.8);
        const l = it.g.getObjectByName('lamp');
        if (l) l.visible = o.light < 0.5;
      }
    }
    for (const [id, gr] of this.groups) if (!seen.has(id)) this.drop(id, gr);
  }

  private build(c: CastawayView): Group {
    const f = floatsFor(c.n);
    const items: Item[] = [];
    let k = c.id.charCodeAt(c.id.length - 1);
    const rnd = () => {
      k = (k * 16807 + 11) % 2147483647;
      return (k % 1000) / 1000;
    };
    const put = (g: THREE.Group, spread: number) => {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * spread;
      items.push({ g, x: Math.cos(a) * r, y: Math.sin(a) * r, turn: rnd() * Math.PI * 2 });
      this.scene.add(g);
    };
    for (let i = 0; i < f.boats; i++) put(lifeboat(), 70);
    for (let i = 0; i < f.rafts; i++) put(raft(), 90);
    for (let i = 0; i < f.heads; i++) put(swimmer(), 60);
    return { items, n: c.n, x: c.x, y: c.y };
  }

  private drop(id: string, gr: Group): void {
    for (const it of gr.items) {
      this.scene.remove(it.g);
      it.g.traverse((x) => (x as THREE.Mesh).geometry?.dispose());
    }
    this.groups.delete(id);
  }
}
