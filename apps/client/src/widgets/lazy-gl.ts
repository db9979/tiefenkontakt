import { quality } from './perf.js';

/**
 * A WebGL scene that is built on first use and given back when it is no longer needed.
 * Browsers allow only a handful of live WebGL contexts per page: a station that leaves its
 * scene alive after the player switched away (or after the match ended) eventually starves
 * the next one. Shared by the periscope and the frigate bridge.
 */
export interface GlScene {
  dispose(): void;
  /** The graphics level the scene was built for (perf.ts); another level in effect rebuilds it. */
  readonly level?: string;
}

/** Wait after a failed load (a dropped chunk, no free WebGL context) before the next try; doubles each time. */
export const RETRY_MS = 3000;
/** After this many failures in a row 3D stays off for this station: something is wrong for good. */
export const MAX_TRIES = 6;

export class LazyGl<T extends GlScene> {
  scene: T | undefined;
  /** Set when 3D is switched off or unsupported: the station draws its 2D picture only. */
  off: boolean;
  private loading = false;
  private dead = false;
  private fails = 0;
  private retryAt = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    /** The canvas the scene draws into; replaced by a fresh one after each free (see free()). */
    public canvas: HTMLCanvasElement,
    /** Loads three.js and builds the scene, or resolves undefined without WebGL2. */
    private create: (canvas: HTMLCanvasElement) => Promise<T | undefined>,
  ) {
    this.off = localStorage.getItem('tk_3d') === '0';
  }

  /** Build the scene if there is none yet (and cancel a pending free). */
  ensure(): void {
    clearTimeout(this.timer);
    // Auto stepped down (or the player picked another level): build anew with that level's detail
    if (this.scene?.level !== undefined && this.scene.level !== quality()) this.free();
    if (this.scene || this.loading || this.off || this.dead || (this.fails && performance.now() < this.retryAt)) return;
    this.loading = true;
    this.create(this.canvas)
      .then((g) => {
        this.loading = false;
        if (!g) return void (this.off = true);
        // The station was disposed while three.js was still loading: give the context straight back
        if (this.dead) return g.dispose();
        this.scene = g;
        this.fails = 0;
      })
      .catch((e: unknown) => {
        this.loading = false;
        if (this.dead) return;
        // One failure (a chunk lost on a bad link) must not cost the 3D view for the whole match
        console.warn('3D:', e);
        this.retryAt = performance.now() + RETRY_MS * 2 ** this.fails++;
        if (this.fails >= MAX_TRIES) this.off = true;
        // The failed try may have used up the canvas' one context
        this.freshCanvas();
      });
  }

  /** Free the scene after a while: switching back within that time costs nothing. */
  freeLater(ms = 20_000): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.free(), ms);
  }

  /** Free the scene now. A context that was given up cannot be reused: the next scene gets a fresh canvas. */
  free(): void {
    clearTimeout(this.timer);
    if (!this.scene) return;
    this.scene.dispose();
    this.scene = undefined;
    this.freshCanvas();
  }

  private freshCanvas(): void {
    const fresh = this.canvas.cloneNode() as HTMLCanvasElement;
    this.canvas.replaceWith(fresh);
    this.canvas = fresh;
  }

  /** Free for good (leaving the match): nothing is built any more, not even by a load still in flight. */
  dispose(): void {
    this.dead = true;
    this.free();
  }
}
