/**
 * Column widths the player sets: a grip in the gap between two columns. Dragging changes the
 * share of the left one, a double click brings the standard back, the arrow keys work on a
 * focused grip. Kept per layout in this browser; on narrow screens (stacked columns) the style
 * sheet hides the grips and ignores the widths.
 */
const KEY = 'tk_split_';

export function clampSplit(px: number, total: number, minLeft: number, minRight: number): number {
  return Math.max(Math.min(minLeft, total / 2), Math.min(total - Math.min(minRight, total / 2), px));
}

/** Share of the left column (0–1) stored for a layout. */
export function storedSplit(id: string): number | undefined {
  const v = Number(localStorage.getItem(KEY + id));
  return v > 0.1 && v < 0.95 ? v : undefined;
}

export interface SplitOptions { minLeft?: number; minRight?: number; label?: string }

/** `grid`: a grid of exactly two columns; the widths are set as --colL and --colR on it. */
export function splitter(grid: HTMLElement, id: string, o: SplitOptions = {}): HTMLElement {
  const grip = document.createElement('div');
  grip.className = 'splitgrip';
  grip.title = o.label ?? 'Spaltenbreite: ziehen · Doppelklick: Standard';
  grip.tabIndex = 0;
  grip.setAttribute('role', 'separator');
  grip.setAttribute('aria-orientation', 'vertical');
  const set = (f: number | undefined, keep = true) => {
    grid.classList.toggle('split', f !== undefined);
    if (f === undefined) {
      grid.style.removeProperty('--colL');
      grid.style.removeProperty('--colR');
      if (keep) localStorage.removeItem(KEY + id);
      return;
    }
    grid.style.setProperty('--colL', f.toFixed(4) + 'fr');
    grid.style.setProperty('--colR', (1 - f).toFixed(4) + 'fr');
    grip.setAttribute('aria-valuenow', String(Math.round(f * 100)));
    if (keep) localStorage.setItem(KEY + id, f.toFixed(4));
  };
  const at = () => {
    const g = grid.getBoundingClientRect(), r = grip.getBoundingClientRect();
    return { left: g.left, total: g.width - r.width, x: r.left - g.left };
  };
  const to = (px: number, keep: boolean) => {
    const { total } = at();
    if (total > 0) set(clampSplit(px, total, o.minLeft ?? 380, o.minRight ?? 300) / total, keep);
  };
  let grab: number | undefined;
  grip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    grab = e.clientX - grip.getBoundingClientRect().left;
    grip.setPointerCapture(e.pointerId);
    grip.classList.add('on');
  });
  grip.addEventListener('pointermove', (e) => grab !== undefined && to(e.clientX - at().left - grab, false));
  const end = (e: PointerEvent) => {
    if (grab === undefined) return;
    if (e.type === 'pointerup') to(at().x, true);
    grab = undefined;
    grip.classList.remove('on');
  };
  grip.addEventListener('pointerup', end);
  grip.addEventListener('pointercancel', end);
  grip.addEventListener('dblclick', () => set(undefined));
  grip.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!d && e.key !== 'Home') return;
    // The grip has the focus: the arrows move it, not the rudder
    e.preventDefault();
    e.stopPropagation();
    if (d) to(at().x + d * 16, true);
    else set(undefined);
  });
  grid.appendChild(grip);
  const f = storedSplit(id);
  if (f !== undefined) set(f, false);
  return grip;
}
