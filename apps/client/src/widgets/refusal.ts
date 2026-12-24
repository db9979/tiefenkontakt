import { announce } from '../a11y.js';
import { store } from '../store.js';

/**
 * What the ship (the server, or a check before the order) refused, at the station the player acted
 * in: one amber line over the top edge of the station. It takes no room of its own, so nothing
 * moves under the pointer, lets clicks through, and goes with the next order or after a few seconds.
 */
export function mountRefusal(before: HTMLElement): { update(): void } {
  const holder = document.createElement('div');
  holder.className = 'refusal';
  const line = document.createElement('div');
  line.hidden = true;
  holder.append(line);
  before.before(holder);
  let shown = '';
  return {
    update() {
      const text = store.refused ? store.lastError : '';
      // Compared with what was written: in English the page translates the line afterwards
      if (text === shown) return;
      shown = text;
      line.textContent = text;
      line.hidden = !text;
      if (text) announce(text, 'warn');
    },
  };
}
