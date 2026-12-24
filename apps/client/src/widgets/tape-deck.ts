import type { SonarHearing } from '../audio-sonar.js';
import { store } from '../store.js';
import { btnState } from './btn-state.js';
import { COL, FONT, fitCanvas, h, setHtml, setText } from './format.js';
import { onTap } from './touch.js';

/**
 * The sonar room's tape recorder: runs along with what comes in on the selected contact, plays it
 * back in the headphones and, in comparison, switches to and fro between tape and live contact
 * every few seconds. The strip shows the lines of both, tape above, live below. It names nothing:
 * whether two sounds are the same ship is the operator's call.
 */
export interface Frame { at: number; h: SonarHearing }
export interface Reel { id: number; label: string; clock: number; frames: Frame[] }

/** Longest recording (s) and tapes kept. */
export const REEL_S = 60;
export const REELS = 4;
/** Seconds on each side in a comparison. */
const SWAP_S = 2.5;
/** Two lines this close (Hz) count as the same: Doppler of 15 kn at 60 Hz. */
export const SAME_HZ = 0.4;

export const lengthOf = (r: Reel): number => (r.frames.length ? r.frames[r.frames.length - 1]!.at : 0);

/** The recorded moment at `t` seconds, running round and round. */
export function frameAt(r: Reel, t: number): SonarHearing | undefined {
  const len = lengthOf(r);
  const x = len > 0 ? t % len : 0;
  let f = r.frames[0];
  for (const g of r.frames) if (g.at <= x) f = g;
  return f?.h;
}

/** Mean lines of a recording: those heard in at least a fifth of it, with their mean strength. */
export function linesOf(r: Reel): { hz: number; snr: number }[] {
  const sum = new Map<number, { hz: number; snr: number; n: number }>();
  for (const f of r.frames) for (const l of f.h.tonals) {
    const k = [...sum.keys()].find((q) => Math.abs(q - l.hz) <= SAME_HZ) ?? l.hz;
    const e = sum.get(k) ?? { hz: 0, snr: 0, n: 0 };
    sum.set(k, { hz: e.hz + l.hz, snr: e.snr + l.snr, n: e.n + 1 });
  }
  return [...sum.values()].filter((e) => e.n >= r.frames.length / 5).map((e) => ({ hz: e.hz / e.n, snr: e.snr / e.n })).sort((a, b) => a.hz - b.hz);
}

export const sameLines = (a: { hz: number }[], b: { hz: number }[]): number[] =>
  a.filter((x) => b.some((y) => Math.abs(x.hz - y.hz) <= Math.max(SAME_HZ, x.hz * 0.005))).map((x) => x.hz);

const shaftOf = (r: Reel): number | undefined => {
  const v = r.frames.map((f) => f.h.shaftHz).filter((x): x is number => !!x).sort((a, b) => a - b);
  return v[v.length >> 1];
};

/** Tapes of this match (kept while the stations are rebuilt). */
let reels: Reel[] = [];
let reelsOf: string | undefined;
let nextId = 1;

export class TapeDeck {
  readonly el: HTMLElement;
  private rec?: { reel: Reel; t0: number };
  private play?: { id: number; t0: number; compare: boolean };
  private picked?: number;
  private cv: HTMLCanvasElement;
  private live?: SonarHearing;

  constructor(private now: () => number = () => performance.now() / 1000) {
    this.el = h(`<details class="fold tape"><summary title="Kontakt aufnehmen, wieder anhören und mit einem anderen vergleichen">TONBAND<span id="tp-st" class="dim"></span></summary>
      <div class="steps">
        <button id="tp-rec" title="Nimmt auf, was vom gewählten Kontakt zu hören ist (höchstens 60 s, vier Bänder)">Aufnahme</button>
        <button id="tp-play" title="Spielt das gewählte Band im Kopfhörer">Wiedergabe</button>
        <button id="tp-cmp" title="Wechselt alle paar Sekunden zwischen Band und gewähltem Kontakt">Vergleich</button>
      </div>
      <div class="steps" id="tp-reels"></div>
      <canvas id="tp-cv" title="Linien: oben das Band, unten der gewählte Kontakt"></canvas>
      <div class="row"><span id="tp-a"></span><span id="tp-same" class="amber"></span></div>
    </details>`);
    const q = <T extends HTMLElement>(s: string) => this.el.querySelector<T>(s)!;
    this.cv = q<HTMLCanvasElement>('#tp-cv');
    q<HTMLButtonElement>('#tp-rec').onclick = () => this.toggleRec();
    q<HTMLButtonElement>('#tp-play').onclick = () => this.start(false);
    q<HTMLButtonElement>('#tp-cmp').onclick = () => this.start(true);
    onTap(this.el, '[data-reel]', (b) => {
      this.picked = Number(b.dataset.reel);
      if (this.play) this.play = { ...this.play, id: this.picked, t0: this.now() };
      this.show();
    });
  }

  private get reel(): Reel | undefined {
    return reels.find((r) => r.id === this.picked) ?? reels[reels.length - 1];
  }

  private toggleRec(): void {
    if (this.rec) this.rec = undefined;
    else if (store.selected && this.live?.se !== undefined) {
      const reel: Reel = { id: nextId++, label: store.selected, clock: store.snap?.time ?? 0, frames: [] };
      reels = [...reels, reel].slice(-REELS);
      this.rec = { reel, t0: this.now() };
      this.picked = reel.id;
      this.play = undefined;
    }
    this.show();
  }

  private start(compare: boolean): void {
    const r = this.reel;
    this.play = (this.play && this.play.compare === compare) || !r?.frames.length ? undefined : { id: r.id, t0: this.now(), compare };
    if (this.play) this.rec = undefined;
    this.show();
  }

  /** With each snapshot: record, and say what the headphones get (`live` as it is when no tape runs). */
  update(live: SonarHearing | undefined, listening: boolean): SonarHearing | undefined {
    this.live = live;
    if (reelsOf !== store.matchId) [reels, reelsOf, this.play, this.rec] = [[], store.matchId, undefined, undefined];
    const t = this.now();
    if (this.rec) {
      const { reel, t0 } = this.rec;
      // Another contact picked, or the tape is full: stop
      if (store.selected !== reel.label || t - t0 > REEL_S) this.rec = undefined;
      else if (live) reel.frames.push({ at: t - t0, h: live });
    }
    let out = listening ? live : undefined;
    const p = this.play;
    const r = p && reels.find((x) => x.id === p.id);
    if (p && r) {
      const at = t - p.t0;
      if (!p.compare || Math.floor(at / SWAP_S) % 2 === 0) out = frameAt(r, at);
      else out = live;
    } else this.play = undefined;
    if (this.el.isConnected) this.show();
    return out;
  }

  private show(): void {
    const q = <T extends HTMLElement>(s: string) => this.el.querySelector<T>(s)!;
    const t = this.now();
    const rec = this.rec && Math.round(t - this.rec.t0);
    setText(q('#tp-st'), rec !== undefined ? ` · AUFNAHME ${rec} S` : this.play ? ' · LÄUFT' : reels.length ? ` · ${reels.length}` : '');
    if (!(this.el as HTMLDetailsElement).open) return;
    const r = this.reel;
    btnState(q('#tp-rec'), rec !== undefined ? { on: true, label: `${rec} S`, tone: 'busy' } : { on: false, label: '' });
    q<HTMLButtonElement>('#tp-rec').disabled = !this.rec && (!store.selected || this.live?.se === undefined);
    for (const id of ['#tp-play', '#tp-cmp']) q<HTMLButtonElement>(id).disabled = !r?.frames.length;
    const band = this.play?.compare ? (Math.floor((t - this.play.t0) / SWAP_S) % 2 === 0 ? 'BAND' : 'LIVE') : '';
    btnState(q('#tp-play'), { on: !!this.play && !this.play.compare, label: '' });
    btnState(q('#tp-cmp'), { on: !!this.play?.compare, label: band });
    setHtml(q('#tp-reels'), reels.length ? reels.map((x) => `<button data-reel="${x.id}"${x === r ? ' class="on"' : ''}>${x.label} · ${Math.round(lengthOf(x))} S</button>`).join('') : '<span class="hint">KONTAKT WÄHLEN, DANN AUFNAHME</span>');
    this.draw(r);
  }

  private draw(r: Reel | undefined): void {
    const H = 78;
    const ctx = fitCanvas(this.cv, H);
    const w = this.cv.clientWidth;
    ctx.fillStyle = COL.bg;
    ctx.fillRect(0, 0, w, H);
    const a = r ? linesOf(r) : [], b = this.live?.se !== undefined ? this.live.tonals : [];
    const top = Math.max(120, ...a.map((l) => l.hz), ...b.map((l) => l.hz)) * 1.05;
    const X = (hz: number) => 4 + (hz / top) * (w - 8);
    const mid = 32;
    const same = sameLines(a, b);
    ctx.lineWidth = 2;
    for (const [list, dir] of [[a, -1], [b, 1]] as const) for (const l of list) {
      const hit = same.some((x) => Math.abs(x - l.hz) <= Math.max(SAME_HZ, x * 0.005) * 1.01);
      ctx.strokeStyle = hit ? COL.amber : COL.g;
      ctx.beginPath(); ctx.moveTo(X(l.hz), mid); ctx.lineTo(X(l.hz), mid + dir * Math.min(28, 5 + l.snr)); ctx.stroke();
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = COL.dim;
    ctx.beginPath(); ctx.moveTo(0, mid + 0.5); ctx.lineTo(w, mid + 0.5); ctx.stroke();
    ctx.font = FONT.tick;
    ctx.fillStyle = COL.dim;
    const step = top > 250 ? 100 : 50;
    for (let hz = step; hz < top; hz += step) {
      ctx.textAlign = 'center';
      ctx.fillText(String(hz), X(hz), H - 4);
    }
    ctx.textAlign = 'right';
    ctx.fillText('HZ', w - 2, H - 4);
    const q = (s: string) => this.el.querySelector<HTMLElement>(s)!;
    const n = (v: number | undefined) => (v ? v.toFixed(1).replace('.', ',') : '—');
    setText(q('#tp-a'), r?.frames.length ? `WELLE: BAND ${n(shaftOf(r))} · LIVE ${n(this.live?.shaftHz)} HZ` : '');
    setText(q('#tp-same'), a.length && b.length ? `${same.length} VON ${a.length} LINIEN GLEICH` : '');
  }
}
