import { watchA11y } from '../a11y.js';
import { translatePage } from '../i18n/index.js';
import { measureAll } from './fill.js';
import { watchPresses } from './doc-of.js';
import { watchHover } from './hover.js';
import { watchWheel } from './knob.js';
import { closeMenu } from './menu.js';
import type { Place } from './monitors.js';

/**
 * A browser window of its own for a station or the chart, for a further monitor (monitors.ts). It is not a second
 * player: the same page code draws into both windows, so selection, solutions and orders are
 * the same. The window has no page of its own; styles, theme and display settings follow the
 * main one. When it closes the station goes back to its tab.
 */
export interface Shown { title: string; /** Its room light (room.css). */ room?: string; el: HTMLElement; frame(): void; key?(e: KeyboardEvent): void; closed(): void }

export class SecondWindow {
  win?: Window;
  /** It closed with the match or the page, not by the player's hand. */
  withPage = false;
  private shown?: Shown;
  private ac?: AbortController;

  constructor(private name: string, private place?: Place, private moved?: (p: Place) => void) {}

  get open(): boolean {
    return !!this.win && !this.win.closed;
  }

  /** False when the browser blocked the window. */
  show(s: Shown): boolean {
    this.back();
    if (!this.open) {
      const w = window.open('', this.name, this.at());
      if (!w) return false;
      this.setUp(w);
    }
    this.shown = s;
    const doc = this.win!.document;
    doc.title = `${s.title} · Tiefenkontakt`;
    if (s.room) doc.querySelector<HTMLElement>('.second')!.dataset.room = s.room;
    doc.getElementById('station')!.replaceChildren(s.el);
    measureAll();
    this.win!.focus();
    return true;
  }

  focus(): void {
    this.win?.focus();
  }

  /** Never smaller than a station needs, whatever was remembered. */
  private at(): string {
    const p = this.place;
    return p ? `popup,left=${Math.round(p.x)},top=${Math.round(p.y)},width=${Math.max(760, Math.round(p.w))},height=${Math.max(480, Math.round(p.h))}` : 'popup,width=1100,height=800';
  }

  close(withPage = false): void {
    this.withPage = withPage;
    const w = this.win;
    this.back();
    this.ac?.abort();
    this.win = undefined;
    w?.close();
  }

  /** The element goes back to its owner. */
  private back(): void {
    const s = this.shown;
    this.shown = undefined;
    if (!s) return;
    // Out of the window's page while that still lives: its canvases would die with it
    document.adoptNode(s.el);
    s.closed();
  }

  private setUp(w: Window): void {
    this.win = w;
    const ac = (this.ac = new AbortController());
    const signal = ac.signal;
    const doc = w.document;
    // The window may still hold the station of an earlier match (same name)
    doc.head.replaceChildren();
    doc.body.innerHTML = '<div class="second"><div class="station-wrap"><div class="station" id="station"></div></div></div>';
    const styles = () => {
      doc.querySelectorAll('style, link[rel=stylesheet]').forEach((x) => x.remove());
      for (const n of document.querySelectorAll('style, link[rel=stylesheet]')) {
        const c = doc.importNode(n, true) as HTMLElement;
        // The window's address is about:blank: relative addresses need the page's
        if (n instanceof HTMLLinkElement) (c as HTMLLinkElement).href = n.href;
        doc.head.appendChild(c);
      }
    };
    const look = () => {
      const from = document.documentElement;
      doc.documentElement.style.cssText = from.style.cssText;
      doc.documentElement.lang = from.lang;
      if (from.dataset.theme) doc.documentElement.dataset.theme = from.dataset.theme;
      // Not the shaking of a hit
      doc.body.className = [...document.body.classList].filter((c) => c !== 'hit').join(' ');
    };
    styles();
    look();
    const so = new MutationObserver(styles);
    so.observe(document.head, { childList: true });
    const lo = new MutationObserver(look);
    lo.observe(document.documentElement, { attributes: true });
    lo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    signal.addEventListener('abort', () => (so.disconnect(), lo.disconnect()));
    watchPresses(doc, signal);
    watchWheel(doc, signal);
    watchHover(doc, signal);
    translatePage(doc.body, signal);
    watchA11y(doc.body, signal);
    w.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMenu();
      this.shown?.key?.(e);
    }, { signal });
    w.addEventListener('resize', () => measureAll(), { signal });
    // Closed by the player, or the game's page goes away (its code draws this window)
    w.addEventListener('pagehide', () => this.win === w && this.close(), { signal });
    window.addEventListener('pagehide', () => this.close(true), { signal });
    // Drawn by its own clock: the main window may lie behind another one
    let size = '';
    let spot = '';
    let looks = 0;
    const loop = () => {
      if (signal.aborted || w.closed) return;
      w.requestAnimationFrame(loop);
      const now = `${w.innerWidth}x${w.innerHeight}`;
      if (now !== size) [size] = [now, measureAll()];
      // Moved or resized: remembered for the next match
      if (++looks % 60 === 0) {
        const p = { x: w.screenX, y: w.screenY, w: w.innerWidth, h: w.innerHeight };
        const key = Object.values(p).join();
        if (spot && key !== spot) this.moved?.(p);
        spot = key;
      }
      this.shown?.frame();
    };
    w.requestAnimationFrame(loop);
  }
}
