import { isCargo, REGIONS, depthAt, isRegion, type Snapshot, type Vec2 } from '@tk/shared';
import { northOff } from '../north.js';
import { ensureGrid } from './bathy-client.js';
import { chartToScreen, chartToWorld } from './chart-frame.js';
import { lastFix } from './contact-pos.js';
import { COL, fitCanvas } from './format.js';
import { isInkLight } from './ink.js';
import { tint } from './plot-depth.js';

/**
 * Overview chart in the corner of the plot: the whole sea area with the coast, the own ship, the
 * convoy, the contacts with a position and a frame round the part the plot shows. A click or a
 * drag moves the plot there.
 */
const SIZE = 132;
/** Half width (m) of the overview without a real sea area. */
const HALF_M = 50_000;
const N = 66;

/** Half width of the overview: the sea area, widened when the own ship or the view leaves it. */
export function overviewHalf(half: number, own: Vec2): number {
  const far = Math.hypot(own.x, own.y);
  return far > half * 0.95 ? Math.ceil((far * 1.15) / 10_000) * 10_000 : half;
}

export class MiniMap {
  readonly el: HTMLElement;
  private cv: HTMLCanvasElement;
  private img?: { key: string; cv: HTMLCanvasElement };
  private half = HALF_M;

  constructor(private go: (p: Vec2) => void) {
    this.el = document.createElement('div');
    this.el.className = 'minimap';
    this.el.title = 'Übersicht des Seegebiets: Klick oder Ziehen verschiebt den Kartenausschnitt';
    this.cv = document.createElement('canvas');
    this.el.appendChild(this.cv);
    let held = false;
    const jump = (e: PointerEvent) => {
      const r = this.cv.getBoundingClientRect();
      this.go(chartToWorld({ x: e.clientX - r.left, y: e.clientY - r.top }, { x: 0, y: 0 }, (2 * this.half) / SIZE, SIZE, SIZE));
    };
    this.cv.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      held = true;
      this.cv.setPointerCapture(e.pointerId);
      jump(e);
    });
    this.cv.addEventListener('pointermove', (e) => held && jump(e));
    for (const t of ['pointerup', 'pointercancel'] as const) this.cv.addEventListener(t, () => (held = false));
    // The browser's own menu has nothing to do here, nor has the plot's
    this.cv.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  draw(s: Snapshot, view: { c: Vec2; scale: number; w: number; h: number }): void {
    const spec = s.env.seabed;
    const region = isRegion(spec?.region) ? spec!.region! : undefined;
    this.half = overviewHalf(region ? REGIONS[region].half * 1000 : HALF_M, s.own);
    const scale = (2 * this.half) / SIZE;
    const ctx = fitCanvas(this.cv, SIZE);
    ctx.fillStyle = COL.bg;
    ctx.fillRect(0, 0, SIZE, SIZE);
    const sea = spec && (!region || ensureGrid(region)) ? this.sea(spec, scale) : undefined;
    if (sea) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(sea, 0, 0, SIZE, SIZE);
    }
    const P = (p: Vec2) => chartToScreen(p, { x: 0, y: 0 }, scale, SIZE, SIZE);
    const dot = (p: Vec2, r: number, col: string) => {
      const q = P(p);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 7); ctx.fill();
    };
    for (const f of s.friendlies) if (f.alive && f.id !== s.own.id) dot(f, isCargo(f.cls) ? 1.4 : 2, 'rgba(133,183,235,0.85)');
    for (const c of s.contacts) {
      const fix = lastFix(c, s);
      if (fix && c.via === 'own') dot(fix.pos, 2, COL.amber);
    }
    dot(s.own, 3, COL.blue);
    // The part the plot shows (north-up on both: an upright frame), never smaller than a visible mark
    const m = P(view.c);
    const w = Math.max(6, (view.w * view.scale) / scale), h = Math.max(6, (view.h * view.scale) / scale);
    ctx.strokeStyle = COL.g;
    ctx.lineWidth = 1;
    ctx.strokeRect(m.x - w / 2, m.y - h / 2, w, h);
  }

  /** Depth tint of the whole area, sampled once per area, turn and theme. */
  private sea(spec: NonNullable<Snapshot['env']['seabed']>, scale: number): HTMLCanvasElement {
    const key = `${spec.kind}|${spec.region ?? ''}|${spec.seed}|${spec.bankY ?? ''}|${scale}|${northOff()}|${isInkLight()}`;
    if (this.img?.key === key) return this.img.cv;
    const cv = document.createElement('canvas');
    cv.width = cv.height = N;
    const c = cv.getContext('2d')!;
    const d = c.createImageData(N, N);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const p = chartToWorld({ x: ((i + 0.5) * SIZE) / N, y: ((j + 0.5) * SIZE) / N }, { x: 0, y: 0 }, scale, SIZE, SIZE);
        d.data.set([...tint(depthAt(spec, p.x, p.y)), 255], (j * N + i) * 4);
      }
    }
    c.putImageData(d, 0, 0);
    this.img = { key, cv };
    return cv;
  }
}
