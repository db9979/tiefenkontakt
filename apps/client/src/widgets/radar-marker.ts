import { NM } from '@tk/shared';
import { COL, FONT, tdeg1 } from './format.js';
import { plateText } from './canvas-text.js';
import { SCOPE } from './radar-scope.js';
import { gameDeg } from '../north.js';

/** Where a radar scope was last drawn (RadarScope.draw) and the range of its outer ring. */
interface Geo { ox: number; oy: number; k: number }

/** True bearing and distance (m) of a point on the scope; `mx` right and `my` up from the centre, scope units. */
export function markAt(mx: number, my: number, rangeNm: number): { brg: number; r: number } {
  const brg = ((Math.atan2(mx, my) * 180) / Math.PI + 360) % 360;
  return { brg, r: Math.min(1, Math.hypot(mx, my) / SCOPE.R) * rangeNm * NM };
}

/** "3,42 SM": the ring is read finer than the echoes in the list. */
export const markRange = (m: number): string => `${(m / NM).toFixed(2).replace('.', ',')} SM`;

/**
 * Electronic bearing line and variable range ring of a radar scope: drag on the tube to lay both
 * on an echo, a cape or a gap; the reading stands in the corner. The mark keeps its bearing and
 * range from the own ship when the scale changes. `dragged()` tells the click handler that the
 * press was a measurement, not a pick.
 */
export class RadarMarker {
  mark: { brg: number; r: number } | undefined;
  private wasDrag = false;

  constructor(canvas: HTMLCanvasElement, private geo: () => Geo, private rangeNm: () => number) {
    let from: { x: number; y: number } | undefined;
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (e) => {
      this.wasDrag = false;
      if (e.button !== 0) return;
      from = { x: e.clientX, y: e.clientY };
      try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!from || (!this.wasDrag && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6)) return;
      this.wasDrag = true;
      const r = canvas.getBoundingClientRect();
      const g = this.geo();
      this.mark = markAt((e.clientX - r.left - g.ox) / g.k - SCOPE.C, SCOPE.C - (e.clientY - r.top - g.oy) / g.k, this.rangeNm());
    });
    for (const t of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(t, () => (from = undefined));
  }

  /** Did the press that ends now lay the mark? */
  dragged(): boolean {
    return this.wasDrag;
  }

  /** Lay the mark on a target (game-frame bearing given as true), or take it off. */
  set(mark: { brg: number; r: number } | undefined): void {
    this.mark = mark;
  }

  /** Bearing of the mark in the game frame, for looking up what lies there. */
  gameBearing(): number | undefined {
    return this.mark && gameDeg(this.mark.brg);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (!this.mark) return;
    const g = this.geo();
    const cx = g.ox + SCOPE.C * g.k, cy = g.oy + SCOPE.C * g.k, rr = SCOPE.R * g.k;
    const a = ((this.mark.brg - 90) * Math.PI) / 180;
    const r = (this.mark.r / (this.rangeNm() * NM)) * rr;
    ctx.save();
    ctx.strokeStyle = COL.blue;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); ctx.stroke();
    if (r <= rr) {
      ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.font = FONT.label;
    ctx.fillStyle = COL.blue;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    // The corners of the square beside the tube are free
    const lines = [`PEILUNG ${tdeg1(gameDeg(this.mark.brg))}°`, `ABSTAND ${markRange(this.mark.r)}`];
    lines.forEach((l, i) => plateText(ctx, l, 8, 16 + i * 15, '#030807', 3));
    ctx.restore();
  }
}
