/**
 * The page the player is working in: the game's, or the second window's (second-window.ts).
 * Menus open where the last press was; presses are reported from both pages.
 */
let active: Document | undefined;
const listeners = new Set<(e: PointerEvent) => void>();

export const activeDoc = (): Document => (active?.defaultView ? active : document);

/** Report the presses of a page (until `signal` aborts). */
export function watchPresses(doc: Document, signal?: AbortSignal): void {
  doc.addEventListener('pointerdown', (e) => {
    active = doc;
    for (const f of listeners) f(e);
  }, { capture: true, signal });
  doc.addEventListener('keydown', () => (active = doc), { capture: true, signal });
  signal?.addEventListener('abort', () => active === doc && (active = undefined));
}

/** Called for every press in either page. */
export function onAnyPress(fn: (e: PointerEvent) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

if (typeof document !== 'undefined') watchPresses(document);
