import { isCargo, CLASSES, HAVEN_M, PLOT_NAME_MAX, bearing, distance, groundsOf, lanesOf, type PlotShape, type RegionId, type Snapshot, type Vec2 } from '@tk/shared';
import { store } from '../store.js';
import { chartDist, deg3, FONT, LW } from './format.js';

/** A length in the chart's unit: sea miles on a surface ship, kilometres on the boat (F19). */
const dist = (m: number) => chartDist(m, !!store.snap && !CLASSES[store.snap.own.cls].submarine);
import { trueDeg } from '../north.js';
import { addShape, eraseShape, nextMarkName, shapes } from './plot-book.js';

/**
 * Plotting on the chart, like a navigator with pencil and dividers: marks (a cross with an
 * optional name), lines (with their bearing and length) and circles (with their radius), in
 * map coordinates, so they stay put while the own ship moves. They are in the ship's common
 * plot (plot-book.ts), so every chart of everyone aboard shows the same ones.
 */

export type Tool = 'mark' | 'line' | 'circle' | 'erase';

const INK = '#e8c86a';

export class ChartMarks {
  tool: Tool | undefined;
  private draft?: PlotShape;

  /** Pointer down at a map point with a tool active: true when the chart took it. */
  down(p: Vec2, scale: number): boolean {
    if (!this.tool) return false;
    if (this.tool === 'mark') {
      const name = (prompt('Name der Markierung (leer: Nummer)', '') ?? '').trim().slice(0, PLOT_NAME_MAX).trim();
      addShape({ k: 'mark', x: p.x, y: p.y, name: name || nextMarkName() });
    } else if (this.tool === 'line') this.draft = { k: 'line', x: p.x, y: p.y, x2: p.x, y2: p.y };
    else if (this.tool === 'circle') this.draft = { k: 'circle', x: p.x, y: p.y, r: 0 };
    else {
      // Erase the nearest shape within a few pixels
      const tol = 10 * scale;
      const d = (s: PlotShape) => s.k === 'mark' ? distance(s, p)
        : s.k === 'circle' ? Math.abs(distance(s, p) - s.r)
        : segDist(p, s, { x: s.x2, y: s.y2 });
      const best = shapes().map((s) => [d(s.shape), s] as const).sort((x, y) => x[0] - y[0])[0];
      if (best && best[0] < tol) eraseShape(best[1]);
    }
    return true;
  }

  move(p: Vec2): boolean {
    const d = this.draft;
    if (!d) return false;
    if (d.k === 'line') [d.x2, d.y2] = [p.x, p.y];
    else if (d.k === 'circle') d.r = distance(d, p);
    return true;
  }

  up(): boolean {
    const d = this.draft;
    this.draft = undefined;
    if (!d) return false;
    if ((d.k === 'line' && distance(d, { x: d.x2, y: d.y2 }) > 20) || (d.k === 'circle' && d.r > 20)) addShape(d);
    return true;
  }

  draw(ctx: CanvasRenderingContext2D, P: (p: Vec2) => Vec2, scale: number): void {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.fillStyle = INK;
    ctx.lineWidth = LW.track;
    ctx.font = '11px ui-monospace, monospace';
    const all: { shape: PlotShape; by?: string }[] = shapes();
    if (this.draft) all.push({ shape: this.draft });
    for (const { shape: s, by } of all) {
      // A crewmate's drawing carries his name
      const who = by ? ` · ${by}` : '';
      if (s.k === 'mark') {
        const q = P(s);
        ctx.beginPath();
        ctx.moveTo(q.x - 6, q.y - 6); ctx.lineTo(q.x + 6, q.y + 6);
        ctx.moveTo(q.x + 6, q.y - 6); ctx.lineTo(q.x - 6, q.y + 6);
        ctx.stroke();
        ctx.textAlign = 'left';
        ctx.fillText(s.name + who, q.x + 8, q.y - 6);
      } else if (s.k === 'line') {
        const end = { x: s.x2, y: s.y2 };
        const a = P(s), b = P(end);
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        for (const q of [a, b]) { ctx.beginPath(); ctx.arc(q.x, q.y, 2.5, 0, 7); ctx.fill(); }
        ctx.textAlign = 'center';
        ctx.fillText(`${deg3(trueDeg(bearing(s, end)))}° · ${dist(distance(s, end))}${who}`, (a.x + b.x) / 2, (a.y + b.y) / 2 - 6);
      } else {
        const c = P(s);
        ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.arc(c.x, c.y, s.r / scale, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(c.x, c.y, 2.5, 0, 7); ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillText(`R ${dist(s.r)}${who}`, c.x, c.y - s.r / scale - 5);
      }
    }
    ctx.restore();
  }
}

/** Distance (m) from point p to the segment a–b. */
function segDist(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * A lane's name at a point of the lane where it fits whole inside the chart and clear of the
 * depth legend in the lower left, the tool buttons along the top and the points to keep clear
 * (the own ship); tried along the lane from its middle outwards, left out if nowhere fits.
 */
function laneLabel(ctx: CanvasRenderingContext2D, text: string, pts: Vec2[], avoid: Vec2[]): void {
  const cv = ctx.canvas as HTMLCanvasElement;
  const w = cv.clientWidth || cv.width;
  const h = cv.clientHeight || cv.height;
  const tw = ctx.measureText(text).width;
  // Candidates every 30 px along the lane
  const cand: Vec2[] = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 30));
    for (let k = 0; k < n; k++) cand.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n - 5 });
  }
  const m = cand.length / 2;
  const order = cand.map((_, i) => i).sort((a, b) => Math.abs(a - m) - Math.abs(b - m));
  const free = (x: number, y: number) => x - tw / 2 >= 4 && x + tw / 2 <= w - 50 && y - 10 >= 40 && y + 2 <= h - 4
    && !(x - tw / 2 < 240 && y + 2 > h - 70)
    && avoid.every((p) => Math.abs(p.x - x) > tw / 2 + 24 || Math.abs(p.y - y) > 24);
  const at = order.map((i) => cand[i]!).find((p) => free(p.x, p.y));
  if (at) ctx.fillText(text, at.x, at.y);
}

/** Shipping lanes, ferry routes and fishing banks as the printed chart shows them (faint magenta). */
export function drawLanes(ctx: CanvasRenderingContext2D, P: (p: Vec2) => Vec2, region: RegionId | undefined, avoid: Vec2[] = []): void {
  const lanes = lanesOf(region);
  const grounds = groundsOf(region);
  if (!lanes.length && !grounds.length) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(214,120,200,0.45)';
  ctx.fillStyle = 'rgba(214,120,200,0.6)';
  ctx.lineWidth = 1;
  ctx.font = FONT.tick;
  ctx.textAlign = 'center';
  for (const l of lanes) {
    ctx.setLineDash(l.shuttle ? [2, 4] : [8, 5]);
    ctx.beginPath();
    l.xy.forEach((p, i) => { const q = P(p); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
    ctx.stroke();
    laneLabel(ctx, l.name.toUpperCase(), l.xy.map(P), avoid);
  }
  ctx.setLineDash([3, 3]);
  for (const g of grounds) {
    const c = P(g.c), e = P({ x: g.c.x + g.r, y: g.c.y });
    ctx.beginPath(); ctx.arc(c.x, c.y, distance(e, c), 0, Math.PI * 2); ctx.stroke();
    ctx.fillText('FANGGRUND', c.x, c.y);
  }
  ctx.restore();
}

/** Moving havens round own submarines: no own ASW weapon may go into the water inside (blue, dashed). */
export function drawHavens(ctx: CanvasRenderingContext2D, P: (p: Vec2) => Vec2, s: Snapshot): void {
  const boats = s.friendlies.filter((f) => f.alive && CLASSES[f.cls].submarine && f.id !== s.own.id);
  if (CLASSES[s.own.cls].submarine && s.friendlies.some((f) => f.alive && !CLASSES[f.cls].submarine && !isCargo(f.cls))) boats.push({ ...s.own, alive: true } as never);
  if (!boats.length) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(110,170,255,0.55)';
  ctx.fillStyle = 'rgba(110,170,255,0.06)';
  ctx.setLineDash([10, 6]);
  ctx.font = FONT.tick;
  ctx.textAlign = 'center';
  for (const b of boats) {
    const c = P(b), e = P({ x: b.x + HAVEN_M, y: b.y });
    const r = distance(e, c);
    ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(110,170,255,0.8)';
    ctx.fillText('SPERRGEBIET', c.x, c.y - r - 4);
    ctx.fillStyle = 'rgba(110,170,255,0.06)';
  }
  ctx.restore();
}
