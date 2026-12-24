import { CLASSES, angleDiff, bearing, distance, type ClassId, type Snapshot } from '@tk/shared';
import type { Periscope3D, PeriscopeTarget } from './periscope3d.js';
import type { UnderwaterScene } from './sea3d/underwater.js';
import { chartDist, mastState, tdeg3 } from './format.js';
import { lang } from '../i18n/index.js';

const L = (de: string, en: string) => (lang === 'en' ? en : de);

/**
 * "Lookout reports a hit": when an explosion is seen (escorts always, boats with the mast up),
 * a small 3D inset pops up wherever the player is, showing the blast through binoculars:
 * water column, smoke, fire at night, the struck ship going down. Closes by itself.
 */

const SHOW_S = 14;
const MAX_RANGE = 25_000;

/** lookout: seen from the bridge or through the raised periscope; under: a submerged boat's reconstruction. */
interface Shot { id: string; bearing: number; range: number; cls: ClassId; startMs: number; mode: 'lookout' | 'under'; sinks: boolean }

export function hitCam(root: HTMLElement): { snap(s: Snapshot): void; frame(s: Snapshot | undefined): void; dispose(): void } {
  const box = document.createElement('div');
  box.className = 'hitcam';
  box.innerHTML = `<div class="hd"><span id="hc-t"></span><button id="hc-x" title="Schließen">×</button></div><canvas id="hc-gl"></canvas>`;
  box.style.display = 'none';
  root.appendChild(box);
  let canvas = box.querySelector<HTMLCanvasElement>('#hc-gl')!;
  let gl: Periscope3D | undefined;
  let uw: UnderwaterScene | undefined;
  let loading = false;
  /** The match is over: a scene still loading is not built any more. */
  let dead = false;
  let shot: Shot | undefined;
  let lastAlert = -1;
  box.querySelector<HTMLButtonElement>('#hc-x')!.onclick = () => close();

  let freeTimer: ReturnType<typeof setTimeout> | undefined;
  function close(): void {
    shot = undefined;
    box.style.display = 'none';
    // Free the extra WebGL context a while after the last hit
    clearTimeout(freeTimer);
    freeTimer = setTimeout(() => {
      if (shot) return;
      freeScenes();
    }, 30_000);
  }

  /** Give up both scenes and start the next one on a fresh canvas (a lost context can't be reused). */
  function freeScenes(): void {
    if (!gl && !uw) return;
    gl?.dispose();
    uw?.dispose();
    gl = undefined;
    uw = undefined;
    loading = false;
    const fresh = canvas.cloneNode() as HTMLCanvasElement;
    canvas.replaceWith(fresh);
    canvas = fresh;
  }

  function ensureGl(mode: Shot['mode']): void {
    clearTimeout(freeTimer);
    if (localStorage.getItem('tk_3d') === '0') return;
    // One canvas, one scene at a time: switching mode frees the other one
    if ((mode === 'under' && gl) || (mode === 'lookout' && uw)) freeScenes();
    if (gl || uw || loading) return;
    loading = true;
    const load = mode === 'under'
      ? import('./sea3d/underwater.js').then((m) => void (dead || (uw = new m.UnderwaterScene(canvas))))
      : import('./periscope3d.js').then((m) => {
        if (!dead && m.Periscope3D.supported()) gl = new m.Periscope3D(canvas, { eye: 18 });
      });
    load.then(() => (loading = false)).catch(() => (loading = false));
  }

  return {
    snap(s) {
      const sub = CLASSES[s.own.cls].submarine;
      const mode: Shot['mode'] = !sub || mastState(s.own).raised ? 'lookout' : 'under';
      for (const a of s.alerts) {
        if (a.kind !== 'hit' || a.bearing === undefined || a.time <= lastAlert) continue;
        lastAlert = a.time;
        // Sinking noises after a hit already shown: nothing new to see
        if (s.time - a.time > 20 || a.sink) continue;
        // Range and type from our own formation if the victim is one of ours; otherwise a guess
        let range = 6_000;
        let cls: ClassId = 'merchant';
        let best = 6;
        for (const f of s.friendlies) {
          const b = bearing(s.own, f);
          const d = Math.abs(angleDiff(b, a.bearing));
          if (d < best) {
            best = d;
            range = distance(s.own, f);
            cls = f.cls;
          }
        }
        if (mode === 'lookout' && range > MAX_RANGE) continue;
        shot = { id: `${a.time}|${a.bearing}`, bearing: a.bearing, range, cls, startMs: performance.now(), mode, sinks: /SINKGERÄUSCHE/.test(a.text) };
        ensureGl(mode);
        box.style.display = '';
        box.querySelector('#hc-t')!.textContent = mode === 'under'
          ? L(`TREFFER GEHÖRT · PEILUNG ${tdeg3(a.bearing)}° · REKONSTRUKTION`, `HIT HEARD · BEARING ${tdeg3(a.bearing)}° · RECONSTRUCTION`)
          : L(`AUSGUCK · TREFFER PEILUNG ${tdeg3(a.bearing)}° · CA. ${chartDist(range, !CLASSES[s.own.cls].submarine)}`, `LOOKOUT · HIT BEARING ${tdeg3(a.bearing)}° · ABOUT ${chartDist(range, !CLASSES[s.own.cls].submarine)}`);
      }
    },
    frame(s) {
      if (!shot) return;
      const age = (performance.now() - shot.startMs) / 1000;
      if (age > SHOW_S) return close();
      box.style.opacity = String(Math.min(1, (SHOW_S - age) / 1.5));
      if (!s) return;
      if (shot.mode === 'under') {
        uw?.render(shot.cls, age, s.env.light ?? 1, s.env.seaState);
        return;
      }
      if (!gl) return;
      // A sinking ship is shown for a moment, then dropped: the scene lets it go down by the bow or
      // stern. One that survives the hit stays in the picture, burning, listing and settling.
      const k = Math.min(1, Math.max(0, age - 1.5) / 8);
      const wreck = shot.sinks ? undefined : { list: 7 * k, trim: 1.5 * k, fire: 0.8 * Math.min(1, Math.max(0, age - 1) / 2), settle: 0.35 * k };
      const targets: PeriscopeTarget[] = age < 3.5 || !shot.sinks ? [{ label: shot.id, cls: shot.cls, bearing: shot.bearing, range: shot.range, alpha: 1, speedKn: 4, wreck }] : [];
      gl.render({
        bearing: shot.bearing, fovDeg: Math.max(4, Math.min(14, 9000 / shot.range * 2)), t: age, sea: s.env.seaState, light: s.env.light ?? 1,
        // The blast starts a moment later, once the ship stands in the scene (so it is marked to sink)
        targets, rain: s.env.rain, hour: s.env.clock, effects: age > 0.4 ? [{ id: shot.id, bearing: shot.bearing, range: shot.range, age: age - 0.4, sinks: shot.sinks }] : [],
        pitchDeg: -0.1,
      });
    },
    /** Leaving the match: the free timer would otherwise hold two scenes for another half minute. */
    dispose() {
      dead = true;
      shot = undefined;
      clearTimeout(freeTimer);
      freeScenes();
      box.remove();
    },
  };
}
