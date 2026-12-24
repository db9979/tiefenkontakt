import { t } from '../i18n/index.js';

/**
 * One way for every window over the game and the lobby (help, briefing, result, settings,
 * recognition book …): named role=dialog, focus moves in, Tab stays inside, Escape closes where
 * closing is allowed, and the focus goes back to where it was once the window is gone. The window
 * itself is still built, shown and removed by its own code: removal is noticed here.
 */
export interface DialogOptions {
  /** Close the window (Escape). Left out: a choice has to be made, Escape does nothing. */
  onClose?: () => void;
  /** Selector of the control that gets the focus first (default: the window itself, so it is read from the top). */
  initial?: string;
  /** false: a drawer beside the running game. Tab may leave it and the shortcuts keep working. */
  modal?: boolean;
  /** Name for a window without a heading (German, translated here). */
  label?: string;
}

interface Open { el: HTMLElement; panel: HTMLElement; opts: DialogOptions; back: Element | null }
const stack: Open[] = [];
let ids = 0;
let watching = false;

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/**
 * Where Tab goes in a window with `n` controls when control `at` has the focus (-1: none of them,
 * e.g. the window itself). undefined: the browser's own next step stays inside, leave it alone.
 */
export function tabTarget(n: number, at: number, back: boolean): number | undefined {
  if (n === 0) return -1;
  if (back) return at <= 0 ? n - 1 : undefined;
  return at === n - 1 ? 0 : undefined;
}

const visible = (e: Element) => e.getClientRects().length > 0;
const focusables = (p: HTMLElement) => [...p.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible);
const focus = (e: Element | null | undefined) => (e as HTMLElement | null | undefined)?.focus?.({ preventScroll: true });

function onKey(e: KeyboardEvent): void {
  const top = stack[stack.length - 1];
  if (!top) return;
  if (e.key === 'Escape') {
    if (!top.opts.onClose) return;
    e.preventDefault();
    e.stopPropagation();
    top.opts.onClose();
  } else if (e.key === 'Tab' && top.opts.modal !== false) {
    const list = focusables(top.panel);
    const inside = top.panel.contains(document.activeElement);
    const to = inside ? tabTarget(list.length, list.indexOf(document.activeElement as HTMLElement), e.shiftKey) : e.shiftKey ? list.length - 1 : 0;
    if (to === undefined) return;
    e.preventDefault();
    focus(list[to] ?? top.panel);
  }
}

/** Windows that are gone give the focus back (or hand the place to return to on to the window that replaced them). */
function sweep(): void {
  for (let i = stack.length - 1; i >= 0; i--) {
    const d = stack[i]!;
    if (d.el.isConnected) continue;
    stack.splice(i, 1);
    const above = stack[i];
    if (above) {
      if (!above.back?.isConnected || above.back === document.body) above.back = d.back;
      continue;
    }
    // Someone else took the focus on purpose meanwhile: leave it there
    const now = document.activeElement;
    if (now && now !== document.body) continue;
    const back = d.back?.isConnected ? d.back : d.back?.id ? document.getElementById(d.back.id) : null;
    focus(back && back !== document.body ? back : stack[i - 1]?.panel);
  }
}

/** Make `el` (already in the page) a dialog. Its `.panel` child is the window, else `el` itself. */
export function openDialog(el: HTMLElement, opts: DialogOptions = {}): void {
  const panel = el.matches('.panel') ? el : el.querySelector<HTMLElement>('.panel') ?? el;
  const back = document.activeElement;
  // The role belongs to the outer element (a11y.ts names .overlay the same way)
  el.setAttribute('role', 'dialog');
  if (opts.modal !== false) el.setAttribute('aria-modal', 'true');
  const head = panel.querySelector<HTMLElement>('.title, h2, .hd > :first-child');
  if (opts.label) el.setAttribute('aria-label', t(opts.label));
  else if (head) {
    head.id ||= `dlg-${++ids}`;
    el.setAttribute('aria-labelledby', head.id);
  }
  panel.tabIndex = -1;
  // A drawer opening under a window that is in use (help, briefing) leaves the focus there
  const under = opts.modal === false && stack.some((d) => d.opts.modal !== false);
  if (under) stack.unshift({ el, panel, opts, back });
  else stack.push({ el, panel, opts, back });
  if (!watching) {
    watching = true;
    document.addEventListener('keydown', onKey, true);
    new MutationObserver(() => stack.length && sweep()).observe(document.body, { childList: true, subtree: true });
  }
  if (!under) focus((opts.initial && panel.querySelector(opts.initial)) || panel);
}

/** For a window that is only hidden, not removed (settings menu): it no longer counts as open. */
export function closeDialog(el: HTMLElement): void {
  const i = stack.findIndex((d) => d.el === el);
  if (i < 0) return;
  const [d] = stack.splice(i, 1);
  const now = document.activeElement;
  if (d!.back?.isConnected && (!now || now === document.body || el.contains(now))) focus(d!.back);
}
