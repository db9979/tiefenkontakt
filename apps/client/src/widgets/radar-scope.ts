import { inkOn, inkPixels, isInkLight } from './ink.js';
import { depthAt, headingVec, isDangerEmitter, type Snapshot } from '@tk/shared';
import { drawAir } from './air-symbols.js';
import { plateText } from './canvas-text.js';
import { northOff, toNorthUp } from '../north.js';

/**
 * Surface-search radar PPI as a phosphor tube: returns are written into a persistence
 * layer as the sweep passes (sea clutter, rain, coastline from the chart, contacts) and
 * fade until the next revolution. Bezel with bearing ring and ship's-head marker on top.
 */

/**
 * ESM strobe colour (r,g,b) by what was intercepted: red only for a classified hostile radar
 * (fire control, aircraft); unknown emitters and radio (FUNK) amber.
 */
export function esmStrobeRgb(emitter: string | undefined): string {
  return isDangerEmitter(emitter) ? '240,149,149' : '250,199,117';
}

const S = 560; // persistence layer size (px)
const C = S / 2;
const R = 262;
const TAU = Math.PI * 2;
/** True bearing → canvas angle (north up). */
const trueRad = (deg: number) => ((deg - 90) * Math.PI) / 180;
/** Game-frame bearing → canvas angle: the scope is drawn north-up. */
const toRad = (game: number) => trueRad(game + northOff());

/** Ranges [near, far] where a beam from p along unit v runs through a circle, within maxR; undefined if it misses. */
function through(p: { x: number; y: number }, v: { x: number; y: number }, c: { x: number; y: number }, r: number, maxR: number): [number, number] | undefined {
  const t = (c.x - p.x) * v.x + (c.y - p.y) * v.y;
  const d2 = (c.x - p.x) ** 2 + (c.y - p.y) ** 2 - t * t;
  if (d2 >= r * r) return undefined;
  const h = Math.sqrt(r * r - d2);
  const a = Math.max(0, t - h), b = Math.min(maxR, t + h);
  return b > a ? [a, b] : undefined;
}

export class RadarScope {
  private phos = document.createElement('canvas');
  private pc: CanvasRenderingContext2D;
  sweep = 0;
  /** Transmitting in the last update (draw shows the sweep only then). */
  private live = false;

  /** Paper copy of the phosphor for the light theme (lightness mirrored per pixel). */
  private paper?: HTMLCanvasElement;

  constructor() {
    // The phosphor always burns in glowing ink on black; the light theme mirrors the finished
    // picture per pixel (draw), so faint afterglow stays as visible as on the dark tube
    this.phos.classList.add('keep');
    this.phos.width = S;
    this.phos.height = S;
    this.pc = this.phos.getContext('2d')!;
    this.clearPhos();
  }

  /** Theme the phosphor was last cleared in: a switch starts the tube afresh in the new ink. */
  private inkedLight = isInkLight();
  /** Fading not drawn yet (alpha). */
  private fade = 0;
  private clearPhos(): void {
    this.inkedLight = isInkLight();
    this.pc.fillStyle = '#020605';
    this.pc.fillRect(0, 0, S, S);
  }

  /** Advance the sweep and burn new returns into the phosphor. */
  update(s: Snapshot | undefined, dt: number, rpm: number, rangeM: number, opts: { on?: boolean; antennaM?: number } = {}): void {
    const pc = this.pc;
    if (this.inkedLight !== isInkLight()) this.clearPhos();
    pc.save();
    pc.beginPath(); pc.arc(C, C, R, 0, TAU); pc.clip();
    // Persistence: a full revolution fades the picture to a faint afterglow
    // (in steps of a tenth: smaller ones round to nothing in 8 bits and old echoes would stay for good)
    this.fade += dt * (rpm / 60) * 2.2;
    if (this.fade >= 0.1) {
      pc.fillStyle = `rgba(2,6,5,${Math.min(0.5, this.fade)})`;
      pc.fillRect(0, 0, S, S);
      this.fade = 0;
    }
    const on = opts.on ?? !!s?.own.radarOn;
    this.live = on;
    const antenna = opts.antennaM ?? 20;
    if (!on || !s) {
      // Standby: receiver noise only
      for (let i = 0; i < 30; i++) {
        pc.fillStyle = `rgba(93,202,165,${Math.random() * 0.12})`;
        pc.fillRect(Math.random() * S, Math.random() * S, 1, 1);
      }
      pc.restore();
      return;
    }
    const prev = this.sweep;
    this.sweep = (this.sweep + dt * rpm * 6) % 360;
    const span = (this.sweep - prev + 360) % 360;
    const steps = Math.max(1, Math.ceil(span / 0.6));
    const scale = R / rangeM;
    for (let k = 0; k < steps; k++) {
      const brg = prev + (span * (k + Math.random())) / steps;
      const a = toRad(brg);
      const ca = Math.cos(a), sa = Math.sin(a);
      // Sea clutter: dense close in, growing with sea state; rain adds a speckled band
      const clutter = (20 + s.env.seaState * 14) * (6 * 1852 / rangeM);
      for (let i = 0; i < 6; i++) {
        const rr = Math.pow(Math.random(), 2.2) * clutter;
        pc.fillStyle = `rgba(110,220,180,${0.18 + Math.random() * 0.35})`;
        pc.fillRect(C + ca * rr, C + sa * rr, 1.4, 1.4);
      }
      // Rain clutter: each shower paints a speckled patch where the beam runs through it
      const v = headingVec(brg);
      for (const q of s.env.met?.squalls ?? []) {
        const seg = through(s.own, v, q, q.r, rangeM);
        for (let i = 0; seg && i < 4; i++) {
          const rr = (seg[0] + Math.random() * (seg[1] - seg[0])) * scale;
          pc.fillStyle = `rgba(93,202,165,${0.08 + Math.random() * 0.25})`;
          pc.fillRect(C + ca * rr, C + sa * rr, 2, 2);
        }
      }
      if (s.env.rain && !s.env.met) {
        for (let i = 0; i < 3; i++) {
          const rr = R * (0.25 + Math.random() * 0.5);
          pc.fillStyle = `rgba(93,202,165,${Math.random() * 0.22})`;
          pc.fillRect(C + ca * rr, C + sa * rr, 2, 2);
        }
      }
      // Coast from the chart: land faces the antenna can see paint bright, behind them radar shadow
      if (s.env.seabed) {
        let maxTan = -Infinity;
        const n = 90;
        for (let i = 2; i < n; i++) {
          const r = (i / n) * rangeM;
          const d = depthAt(s.env.seabed, s.own.x + v.x * r, s.own.y + v.y * r);
          if (d >= 0) continue;
          const tan = (-d - antenna - (r * r) / 17_000_000) / r;
          if (tan > maxTan) {
            maxTan = tan;
            pc.fillStyle = `rgba(150,235,200,${0.3 + Math.random() * 0.4})`;
            pc.fillRect(C + ca * r * scale, C + sa * r * scale, 2.2, 2.2);
          }
        }
      }
      // Receiver noise
      if (Math.random() < 0.5) {
        const rr = Math.random() * R;
        pc.fillStyle = `rgba(93,202,165,${Math.random() * 0.18})`;
        pc.fillRect(C + ca * rr, C + sa * rr, 1, 1);
      }
    }
    // Icebergs: strong, steady returns
    for (const b of s.env.met?.bergs ?? []) {
      const brg = (Math.atan2(b.x - s.own.x, b.y - s.own.y) * 180) / Math.PI;
      if ((brg - prev + 720) % 360 > span) continue;
      const r = Math.hypot(b.x - s.own.x, b.y - s.own.y) * scale;
      if (r > R) continue;
      const a = toRad(brg);
      pc.fillStyle = 'rgba(200,250,225,0.85)';
      pc.beginPath(); pc.arc(C + Math.cos(a) * r, C + Math.sin(a) * r, 2.5 + b.r / 60, 0, TAU); pc.fill();
    }
    // Aircraft held by the radar: a small, sharp return each time the beam passes (smaller than a ship's)
    for (const pl of s.planes ?? []) {
      if (!pl.via.includes('radar') || pl.x === undefined || pl.y === undefined || pl.rough) continue;
      const brg = (Math.atan2(pl.x - s.own.x, pl.y - s.own.y) * 180) / Math.PI;
      if ((brg - prev + 720) % 360 > span) continue;
      const r = Math.hypot(pl.x - s.own.x, pl.y - s.own.y) * scale;
      if (r > R) continue;
      const a = toRad(brg);
      const x = C + Math.cos(a) * r, y = C + Math.sin(a) * r;
      const g = pc.createRadialGradient(x, y, 0, x, y, 4.5);
      g.addColorStop(0, 'rgba(235,255,245,0.95)');
      g.addColorStop(1, 'rgba(93,202,165,0)');
      pc.fillStyle = g;
      pc.beginPath(); pc.arc(x, y, 4.5, 0, TAU); pc.fill();
    }
    // Contacts painted by this sweep segment
    for (const c of s.contacts) {
      if (!c.sensors.includes('radar') || c.range === undefined || s.time - c.lastSeen > 3) continue;
      if ((c.bearing - prev + 360) % 360 > span) continue;
      const r = c.range * scale;
      if (r > R) continue;
      const a = toRad(c.bearing);
      const x = C + Math.cos(a) * r, y = C + Math.sin(a) * r;
      // A return is an arc smeared by beam width, deeper for bigger ships
      const g = pc.createRadialGradient(x, y, 0, x, y, 7);
      g.addColorStop(0, 'rgba(230,255,240,0.95)');
      g.addColorStop(0.4, 'rgba(120,235,190,0.6)');
      g.addColorStop(1, 'rgba(93,202,165,0)');
      pc.fillStyle = g;
      pc.beginPath(); pc.arc(x, y, 7, 0, TAU); pc.fill();
      pc.strokeStyle = 'rgba(170,250,215,0.7)';
      pc.lineWidth = 2.2;
      pc.beginPath(); pc.arc(C, C, r, a - 0.025, a + 0.025); pc.stroke();
    }
    pc.restore();
  }

  /** Composite the tube, sweep trail, bezel and markings into the station canvas. */
  /** The phosphor as drawn: itself on the dark tube, its lightness-mirrored copy on paper. */
  private paperOf(light: boolean): HTMLCanvasElement {
    if (!light) return this.phos;
    if (!this.paper) {
      this.paper = document.createElement('canvas');
      this.paper.classList.add('keep');
      this.paper.width = S;
      this.paper.height = S;
    }
    const img = this.pc.getImageData(0, 0, S, S);
    inkPixels(img.data);
    this.paper.getContext('2d')!.putImageData(img, 0, 0);
    return this.paper;
  }

  draw(ctx: CanvasRenderingContext2D, w: number, h: number, s: Snapshot | undefined, rangeNm: number, selected?: string): { ox: number; oy: number; k: number } {
    ctx.fillStyle = '#030807';
    ctx.fillRect(0, 0, w, h);
    const size = Math.min(w, h);
    const ox = (w - size) / 2;
    const oy = (h - size) / 2;
    const k = size / S;
    const cx = ox + C * k, cy = oy + C * k, rr = R * k;
    // Tube glass: dark green radial gradient
    const glass = ctx.createRadialGradient(cx, cy, rr * 0.1, cx, cy, rr * 1.05);
    glass.addColorStop(0, '#06140f');
    glass.addColorStop(1, '#020605');
    ctx.fillStyle = glass;
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.fill();
    ctx.save();
    // The phosphor glows on the dark tube; on paper its dark ink darkens instead
    ctx.globalCompositeOperation = inkOn(ctx) ? 'darken' : 'lighter';
    // Only the tube: the phosphor's corners must not paint a square around it
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.clip();
    ctx.drawImage(this.paperOf(inkOn(ctx)), ox, oy, size, size);
    ctx.restore();
    const on = this.live;
    if (on) {
      // Sweep with a glowing trail
      const a = toRad(this.sweep);
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.clip();
      const trail = ctx.createConicGradient(a - 0.6, cx, cy);
      trail.addColorStop(0, 'rgba(93,202,165,0)');
      trail.addColorStop(0.095, 'rgba(93,202,165,0.22)');
      trail.addColorStop(0.0955, 'rgba(93,202,165,0)');
      ctx.fillStyle = trail;
      ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
      ctx.strokeStyle = 'rgba(190,255,225,0.95)';
      ctx.lineWidth = 1.6;
      ctx.shadowColor = 'rgba(120,240,190,0.9)';
      ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); ctx.stroke();
      ctx.restore();
    }
    // Range rings with labels
    ctx.strokeStyle = 'rgba(93,202,165,0.22)';
    ctx.lineWidth = 1;
    ctx.font = `${Math.max(10, 11 * k)}px ui-monospace, monospace`;
    ctx.fillStyle = 'rgba(159,230,204,0.7)';
    ctx.textAlign = 'left';
    for (let i = 1; i <= 4; i++) {
      ctx.beginPath(); ctx.arc(cx, cy, (rr * i) / 4, 0, TAU); ctx.stroke();
      if (i < 4) ctx.fillText(`${String((rangeNm * i) / 4).replace('.', ',')} SM`, cx + 3, cy - (rr * i) / 4 + 11);
    }
    ctx.beginPath(); ctx.moveTo(cx - rr, cy); ctx.lineTo(cx + rr, cy); ctx.moveTo(cx, cy - rr); ctx.lineTo(cx, cy + rr); ctx.stroke();
    // Bezel: true bearing ring with 5° ticks, numerals every 30°
    ctx.strokeStyle = 'rgba(93,202,165,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, rr + 1, 0, TAU); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let d = 0; d < 360; d += 5) {
      const a = trueRad(d);
      const len = d % 30 === 0 ? 10 : d % 10 === 0 ? 6 : 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (rr + 2), cy + Math.sin(a) * (rr + 2));
      ctx.lineTo(cx + Math.cos(a) * (rr + 2 + len * k * 1.2), cy + Math.sin(a) * (rr + 2 + len * k * 1.2));
      ctx.stroke();
      if (d % 30 === 0) ctx.fillText(String(d).padStart(3, '0'), cx + Math.cos(a) * (rr + 22 * k + 6), cy + Math.sin(a) * (rr + 22 * k + 6));
    }
    ctx.textBaseline = 'alphabetic';
    if (s) {
      // Ship's-head marker
      const hm = toRad(s.own.heading);
      ctx.strokeStyle = 'rgba(232,195,122,0.8)';
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(hm) * rr, cy + Math.sin(hm) * rr); ctx.stroke();
      ctx.setLineDash([]);
      // ESM strobes: bearing lines of intercepted emitters
      for (const c of s.contacts) {
        if (!c.sensors.includes('esm') || s.time - c.lastSeen > 300) continue;
        const a = toRad(c.bearing);
        ctx.strokeStyle = `rgba(${esmStrobeRgb(c.emitter)},${0.75 - (s.time - c.lastSeen) / 500})`;
        ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); ctx.stroke();
        ctx.setLineDash([]);
      }
      // Air: radar tracks inside the scale, ESM strobes of aircraft radars
      const scale = rr / (rangeNm * 1852);
      drawAir(ctx, s, (x, y) => {
        const n = toNorthUp(x - s.own.x, y - s.own.y);
        const dx = n.x * scale;
        const dy = n.y * scale;
        return Math.hypot(dx, dy) < rr ? { x: cx + dx, y: cy - dy } : undefined;
      }, { x: cx, y: cy }, rr, (p) => (on && p.via.includes('radar')) || p.via.includes('esm'));
      // Selected radar contact: amber brackets
      const sel = s.contacts.find((c) => c.label === selected && c.sensors.includes('radar') && c.range !== undefined);
      if (sel && on) {
        const r = (sel.range! / (rangeNm * 1852)) * rr;
        if (r < rr) {
          const a = toRad(sel.bearing);
          const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
          ctx.strokeStyle = '#e8c37a';
          ctx.strokeRect(x - 9, y - 9, 18, 18);
          ctx.fillStyle = '#e8c37a';
          ctx.textAlign = 'left';
          ctx.fillText(sel.label, x + 12, y - 8);
        }
      }
    }
    if (!on) {
      // On a plate of the tube's glass: the crosshair, rings and strobes do not run through the words
      ctx.fillStyle = 'rgba(232,195,122,0.95)';
      ctx.textAlign = 'center';
      ctx.font = `${Math.max(11, 14 * k)}px ui-monospace, monospace`;
      plateText(ctx, 'STANDBY · SENDER AUS', cx, cy - 8, '#06140f', 4);
      ctx.fillStyle = 'rgba(159,230,204,0.8)';
      ctx.font = `${Math.max(11, 11 * k)}px ui-monospace, monospace`;
      plateText(ctx, 'ESM HÖRT WEITER MIT', cx, cy + 12, '#06140f', 4);
    }
    // Tube vignette
    const vig = ctx.createRadialGradient(cx, cy, rr * 0.7, cx, cy, rr);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = vig;
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.fill();
    return { ox, oy, k };
  }
}

export const SCOPE = { S, C, R };
