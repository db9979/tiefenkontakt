import { SecondWindow, type Shown } from './second-window.js';

/** Where a window stood and how big it was. */
export interface Place { x: number; y: number; w: number; h: number }
interface Saved { open: Record<string, string[]>; place: Record<string, Place> }
interface ScreenLike { availLeft: number; availTop: number; availWidth: number; availHeight: number }

const KEY = 'tk_screens';
function load(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved>;
    return { open: s.open ?? {}, place: s.place ?? {} };
  } catch {
    return { open: {}, place: {} };
  }
}
const change = (f: (s: Saved) => void): void => {
  const s = load();
  f(s);
  localStorage.setItem(KEY, JSON.stringify(s));
};

/** The first screen that neither the game's page nor one of its windows is on. */
export function freeScreen<S extends ScreenLike>(screens: S[], windows: Place[]): S | undefined {
  const on = (s: S, p: Place) => {
    const [mx, my] = [p.x + p.w / 2, p.y + p.h / 2];
    return mx >= s.availLeft && mx < s.availLeft + s.availWidth && my >= s.availTop && my < s.availTop + s.availHeight;
  };
  return screens.find((s) => !windows.some((p) => on(s, p)));
}
const placeOf = (w: Window): Place => ({ x: w.screenX, y: w.screenY, w: w.outerWidth, h: w.outerHeight });

/**
 * Stations and the chart on further monitors: one window each, any number of them. Which ones
 * were open (per side) and where they stood is remembered on this computer. A browser opens
 * windows only on the player's click, so a new match offers the last arrangement as a button.
 */
export class Monitors {
  private wins = new Map<string, SecondWindow>();

  constructor(private side: string) {}

  get open(): string[] {
    return [...this.wins.keys()];
  }
  has(id: string): boolean {
    return this.wins.has(id);
  }
  /** The windows of the last match that are not open now. */
  get last(): string[] {
    return (load().open[this.side] ?? []).filter((id) => !this.has(id));
  }
  forget(): void {
    change((s) => (s.open[this.side] = this.open));
  }
  focus(id: string): void {
    this.wins.get(id)?.focus();
  }

  /** False when the browser blocked the window. */
  async show(id: string, s: Shown): Promise<boolean> {
    if (this.has(id)) {
      this.focus(id);
      return true;
    }
    const place = load().place[id] ?? (await this.nextScreen());
    const win = new SecondWindow(`tk-${id}`, place, (p) => change((x) => (x.place[id] = p)));
    const closed = s.closed;
    const ok = win.show({ ...s, closed: () => {
      this.wins.delete(id);
      closed();
      // Closed by the player: it does not come back with the next match
      if (!win.withPage) this.forget();
    } });
    if (!ok) return false;
    this.wins.set(id, win);
    this.forget();
    return true;
  }

  close(id: string): void {
    this.wins.get(id)?.close();
  }
  /** The match is over: all windows close, the arrangement stays remembered. */
  closeAll(): void {
    for (const w of [...this.wins.values()]) w.close(true);
  }

  /** A monitor nobody uses yet, where the browser tells (it asks the player for leave once). */
  private async nextScreen(): Promise<Place | undefined> {
    const w = window as Window & { getScreenDetails?: () => Promise<{ screens: ScreenLike[] }> };
    if (!w.getScreenDetails || !(screen as Screen & { isExtended?: boolean }).isExtended) return undefined;
    try {
      const { screens } = await w.getScreenDetails();
      const s = freeScreen(screens, [placeOf(window), ...[...this.wins.values()].flatMap((x) => (x.win ? [placeOf(x.win)] : []))]);
      return s && { x: s.availLeft, y: s.availTop, w: s.availWidth, h: s.availHeight };
    } catch {
      // Refused: the window opens on this screen, the player moves it
      return undefined;
    }
  }
}
