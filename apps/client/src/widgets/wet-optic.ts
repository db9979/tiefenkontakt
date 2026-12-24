/**
 * Water on the periscope's head window. Coming up, or after a crest went over the head, a film of
 * water runs off: the picture swims, then clears from the top down and leaves drops that sit, grow
 * together and run. Rain keeps wetting it. Drying spray leaves a grey bloom of salt that the next
 * wash or the rain takes away. Every drop shows the sea upside down, as a real one does.
 */
interface Drop { x: number; y: number; r: number; v: number; seed: number }

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export class WetOptic {
  /** Film of water still running off, 0–1. */
  film = 0;
  /** Dried salt, 0–1. */
  salt = 0;
  drops: Drop[] = [];
  private last?: number;
  private under = false;
  private rainDue = 0;
  private small?: HTMLCanvasElement;

  constructor(private rnd: () => number = Math.random, private max = 46) {}

  /** `cover`: how much of the window is under water now (0–1); `rain` 0–1. */
  step(t: number, cover: number, rain: number): void {
    const dt = clamp(t - (this.last ?? t), 0, 0.5);
    this.last = t;
    if (cover > 0.55) {
      this.under = true;
      this.film = 1;
      this.salt = 0;
      this.drops = [];
      return;
    }
    if (cover > 0.05) this.film = Math.max(this.film, cover);
    if (this.under && cover < 0.4) {
      // Out of the water: it sheets off and what does not run stays as drops
      this.under = false;
      for (let i = 0; i < this.max * 0.8; i++) this.add(0.012 + 0.03 * this.rnd() ** 2);
    }
    const wet = this.film > 0.02 || this.drops.length > 6;
    this.film = this.film < 0.004 ? 0 : this.film * Math.exp(-dt / 1.6);
    this.rainDue += rain * dt * 7;
    for (; this.rainDue > 1; this.rainDue--) this.add(0.008 + 0.02 * this.rnd() ** 2);
    for (const d of this.drops) {
      // Small drops cling, heavy ones run, faster while the glass is still wet
      const pull = Math.max(0, d.r - 0.021) * 9 + this.film * 0.5;
      d.v += (pull - d.v) * Math.min(1, dt * 3);
      d.y += d.v * dt;
      d.x += Math.sin(d.y * 14 + d.seed * 6) * d.v * dt * 0.12;
      // A running drop leaves a trail and grows lighter; all of them dry slowly
      d.r -= d.r * dt * (0.018 + d.v * 0.25);
    }
    // A runner takes along the drops in its way
    for (const a of this.drops) if (a.v > 0.03) for (const b of this.drops) {
      if (a === b || !b.r || Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r) continue;
      a.r = Math.min(0.06, Math.cbrt(a.r ** 3 + b.r ** 3));
      b.r = 0;
    }
    this.drops = this.drops.filter((d) => d.r > 0.005 && d.y < 1.05);
    // Spray that dries leaves salt; rain washes it off
    this.salt = clamp(this.salt + (wet && !rain ? dt / 90 : -dt * rain / 12));
  }

  private add(r: number): void {
    if (this.drops.length >= this.max) return;
    const a = this.rnd() * Math.PI * 2, q = Math.sqrt(this.rnd());
    this.drops.push({ x: Math.cos(a) * q, y: Math.sin(a) * q, r, v: 0, seed: this.rnd() });
  }

  /** Over the optic (centre cx/cy, radius R), refracting the canvas just rendered (w × h). */
  draw(ctx: CanvasRenderingContext2D, gl: HTMLCanvasElement, w: number, h: number, cx: number, cy: number, R: number, t: number, light: number): void {
    if (!this.film && !this.drops.length && this.salt < 0.03) return;
    // One small copy of the picture serves every drop and the blur
    const S = 192;
    const pic = (this.small ??= Object.assign(document.createElement('canvas'), { width: S, height: S }));
    const pc = pic.getContext('2d')!;
    pc.drawImage(gl, ((cx - R) / w) * gl.width, ((cy - R) / h) * gl.height, ((2 * R) / w) * gl.width, ((2 * R) / h) * gl.height, 0, 0, S, S);
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.clip();
    const lum = 0.15 + 0.85 * light;
    if (this.film > 0.01) {
      // The film: the picture smeared in level bands that wander, clear glass first at the top
      const edge = 1 - this.film;
      const n = 48;
      for (let i = 0; i < n; i++) {
        const k = i / n;
        const f = clamp((k - edge * 0.85) * 3 + this.film * 0.6);
        if (f <= 0) continue;
        const dx = (Math.sin(k * 21 - t * 7) + Math.sin(k * 47 - t * 11) * 0.5) * R * 0.05 * f;
        const dy = Math.sin(k * 33 - t * 9) * R * 0.03 * f;
        ctx.globalAlpha = clamp(f * 0.9);
        ctx.drawImage(pic, 0, k * S, S, S / n + 1, cx - R * 1.06 + dx, cy - R + k * 2 * R + dy, 2.12 * R, (2 * R) / n + 1.5);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(${Math.round(120 * lum)},${Math.round(160 * lum)},${Math.round(160 * lum)},${(0.28 * this.film).toFixed(3)})`;
      ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    }
    if (this.salt > 0.03) {
      // Bloom: the glass scatters, contrast goes, more so toward the light above the horizon
      ctx.globalAlpha = 0.4 * this.salt;
      ctx.drawImage(pic, 0, 0, S, S, cx - R * 1.02, cy - R * 1.02, 2.04 * R, 2.04 * R);
      ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(cx, cy - R * 0.3, R * 0.1, cx, cy, R);
      const c = Math.round(205 * lum);
      g.addColorStop(0, `rgba(${c},${c},${c},${(0.05 * this.salt).toFixed(3)})`);
      g.addColorStop(1, `rgba(${c},${c},${c},${(0.26 * this.salt).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    }
    for (const d of this.drops) {
      const x = cx + d.x * R, y = cy + d.y * R, r = d.r * R, ry = r * (1.1 + Math.min(0.9, d.v * 3));
      if (d.v > 0.04) {
        // Trail of a runner
        const len = Math.min(R * 0.4, d.v * R * 1.2);
        const c = `${Math.round(190 * lum)},${Math.round(215 * lum)},${Math.round(220 * lum)}`;
        const g = ctx.createLinearGradient(0, y - len, 0, y);
        g.addColorStop(0, `rgba(${c},0)`);
        g.addColorStop(1, `rgba(${c},0.13)`);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(x - r * 0.2, y - len); ctx.lineTo(x + r * 0.2, y - len); ctx.lineTo(x + r * 0.7, y); ctx.lineTo(x - r * 0.7, y); ctx.fill();
      }
      ctx.save();
      ctx.beginPath(); ctx.ellipse(x, y, r, ry, 0, 0, 7); ctx.clip();
      // The view through it: wide and upside down
      const s = Math.min(1, 0.5 + d.r * 6);
      const sx = clamp(((d.x + 1) / 2 - s / 2) * S, 0, S * (1 - s)), sy = clamp(((d.y + 1) / 2 - s / 2) * S, 0, S * (1 - s));
      ctx.translate(x, y);
      ctx.scale(1, -1);
      ctx.drawImage(pic, sx, sy, s * S, s * S, -r, -ry, 2 * r, 2 * ry);
      ctx.scale(1, -1);
      const g = ctx.createRadialGradient(-r * 0.2, -ry * 0.3, 0, 0, 0, ry);
      g.addColorStop(0, `rgba(255,255,255,${(0.2 * lum).toFixed(3)})`);
      g.addColorStop(0.55, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(4,12,14,0.55)');
      ctx.fillStyle = g;
      ctx.fillRect(-r, -ry, 2 * r, 2 * ry);
      ctx.restore();
    }
    ctx.restore();
  }
}
