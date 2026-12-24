import { h } from './widgets/format.js';

/** True in production builds (vite define). */
declare const __PROD__: boolean;

/**
 * Registers the service worker (production builds only). When a new build has finished
 * downloading in the background, a small banner offers to switch over; the page never
 * reloads on its own, so nobody is thrown out of a running match. The new worker takes over
 * every open tab at once: only the one whose player accepted reloads, the others get the banner.
 */
export function registerServiceWorker(inMatch: () => boolean): void {
  if (!__PROD__ || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    /** This tab's player accepted the new version: it reloads as soon as the new worker is in charge. */
    let accepted = false;
    const banner = (go: () => void) => {
      document.querySelector('.update-banner')?.remove();
      const b = h(`<button class="update-banner" title="Die neue Version ist schon geladen">Neue Version · neu laden</button>`);
      b.onclick = () => {
        if (inMatch() && !confirm('Neu laden? Dein Schiff wartet so lange, bis du wieder da bist.')) return;
        go();
      };
      document.body.appendChild(b);
    };
    void navigator.serviceWorker.register('/sw.js').then((reg) => {
      const offer = (w: ServiceWorker) => {
        if (!navigator.serviceWorker.controller || document.querySelector('.update-banner')) return;
        banner(() => {
          accepted = true;
          w.postMessage('skip-waiting');
        });
      };
      if (reg.waiting) offer(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w?.addEventListener('statechange', () => w.state === 'installed' && offer(w));
      });
      // Look for a new build now and then (long sessions)
      setInterval(() => void reg.update(), 30 * 60_000);
    });
    // The very first install also takes control (clients.claim): that is no new version, and
    // reloading then would throw a first-time player out of the login, lobby or even a match
    let controlled = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      const first = !controlled;
      controlled = true;
      if (accepted) {
        accepted = false;
        location.reload();
      } else if (!first) banner(() => location.reload());
    });
  });
}
