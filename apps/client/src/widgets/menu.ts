import { audio } from '../audio.js';
import { activeDoc } from './doc-of.js';
import { esc } from './format.js';

export interface MenuItem {
  label: string;
  run: () => void;
  danger?: boolean;
  /** Only says why not (out of reach, not ready): drawn as a disabled line (F18). */
  info?: boolean;
  /** Asks first: the click only puts this question on the line, a second click runs it. */
  confirm?: string;
}

/** A second click sooner than this (ms) is the tail of a double click, not an answer. */
const CONFIRM_MIN_MS = 350;

let open: HTMLElement | undefined;

export function closeMenu(): void {
  open?.remove();
  open = undefined;
}

/** Context menu at page coordinates. Closes on any outside click or Escape. */
export function openMenu(x: number, y: number, items: MenuItem[], title?: string): void {
  closeMenu();
  // In the page the player is working in (the second window has its own)
  const doc = activeDoc();
  const win = doc.defaultView!;
  const el = document.createElement('div');
  el.className = 'ctxmenu';
  el.innerHTML = (title ? `<div class="dim" style="padding:4px 10px">${esc(title)}</div>` : '') +
    items.map((it, i) => `<button data-i="${i}" class="${it.danger ? 'fire' : ''}${it.info ? ' info' : ''}"${it.info ? ' disabled' : ''}>${esc(it.label)}</button>`).join('');
  el.style.left = `${Math.min(x, win.innerWidth - 240)}px`;
  el.style.top = `${Math.min(y, win.innerHeight - 40 - items.length * 30)}px`;
  const askedAt = new Map<HTMLButtonElement, number>();
  el.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    b.onclick = (e) => {
      e.stopPropagation();
      audio.click();
      const it = items[Number(b.dataset.i)]!;
      if (it.confirm) {
        const now = performance.now();
        if (askedAt.get(b) === undefined) {
          askedAt.set(b, now);
          b.textContent = it.confirm;
          b.classList.add('armed');
          // The question may be longer than the line it replaces: keep the menu on the screen
          el.style.left = `${Math.max(4, Math.min(el.offsetLeft, win.innerWidth - el.offsetWidth - 4))}px`;
          return;
        }
        if (now - askedAt.get(b)! < CONFIRM_MIN_MS) return;
      }
      it.run();
      closeMenu();
    };
  });
  doc.body.appendChild(el);
  open = el;
  setTimeout(() => win.addEventListener('pointerdown', outside), 0);
}

function outside(e: MouseEvent): void {
  if (open && !open.contains(e.target as Node)) {
    closeMenu();
    (e.currentTarget as Window | null)?.removeEventListener('pointerdown', outside);
  }
}

if (typeof window !== 'undefined') window.addEventListener('keydown', (e) => e.key === 'Escape' && closeMenu());
