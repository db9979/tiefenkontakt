import { RECOG, type ClassId } from '@tk/shared';
import { COL } from './format.js';

/**
 * The periscope's stadimeter as an instrument: a prism lays a second picture over the first and a
 * knob moves it up. When its waterline touches the masthead of the first picture, the knob shows
 * the angle the mast subtends; with the mast height of the assigned class that is the range.
 */
export const SPLIT_MIN = 0.5;
export const SPLIT_MAX = 90;

/** Range (m) for a mast height (m) under an angle in mils (1 mil = 1 m at 1 km). */
export const splitRange = (mastM: number, mil: number): number => (mastM * 1000) / mil;

/** Turn the knob: `turns` > 0 opens the angle, evenly fine at every angle. */
export const turnKnob = (mil: number, turns: number): number => Math.max(SPLIT_MIN, Math.min(SPLIT_MAX, mil * Math.exp(turns * 0.01)));

export class SplitImage {
  on = false;
  /** Angle set on the knob (mils). */
  mil = 3;

  turn(turns: number): void {
    this.mil = turnKnob(this.mil, turns);
  }

  /**
   * Range by the mast height of `cls`. `drawn`: how high the ship in the picture really stands and
   * what she is, so a clean coincidence with the right class gives the right range and a wrong
   * class the wrong one.
   */
  range(cls: ClassId | undefined, drawn?: { top?: number; cls?: ClassId }): number | undefined {
    if (!this.on || !cls) return undefined;
    const k = drawn?.top && drawn.cls ? drawn.top / RECOG[drawn.cls].mast : 1;
    return splitRange(RECOG[cls].mast * k, this.mil);
  }

  /** The second picture over the optic (centre cx/cy, radius R px showing `fovDeg`), from the canvas just rendered. */
  draw(ctx: CanvasRenderingContext2D, gl: HTMLCanvasElement, w: number, h: number, cx: number, cy: number, R: number, fovDeg: number): void {
    if (!this.on) return;
    const up = (((this.mil / 1000) * 180) / Math.PI / fovDeg) * 2 * R;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    ctx.globalAlpha = 0.5;
    ctx.drawImage(gl, 0, -up, w, h);
    ctx.restore();
  }

  /** Knob scale at the foot of the optic: angle and, with a class, the range. */
  drawScale(ctx: CanvasRenderingContext2D, cx: number, y: number, text: string): void {
    if (!this.on) return;
    ctx.save();
    ctx.font = '12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    const w = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(3,5,4,0.8)';
    ctx.fillRect(cx - w / 2 - 6, y - 12, w + 12, 17);
    ctx.fillStyle = COL.amber;
    ctx.fillText(text, cx, y);
    ctx.restore();
  }
}
