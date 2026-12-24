import { CLASSES, hasHelicopter } from '@tk/shared';
import { buoyAction, courseAction, mpaAction } from '../widgets/actions.js';
import { fillBox } from '../widgets/fill.js';
import { h } from '../widgets/format.js';
import { Plot } from '../widgets/plot.js';
import { store } from '../store.js';

/** The chart alone, for the second window: same picture and drawings as at the stations. */
export function chartWindow(): { el: HTMLElement; frame(): void; dispose(): void } {
  const el = h(`<div class="st chartwin"><div class="st-col"><div class="panel grow"><div class="hd"><span>Lagekarte</span></div>
    <div class="fill" id="plot-box"><canvas id="plot"></canvas></div></div></div></div>`);
  const sub = !!store.snap && CLASSES[store.snap.own.cls].submarine;
  const plot = new Plot(el.querySelector<HTMLCanvasElement>('#plot')!, {
    bearingLines: true, showConvoy: !sub, esmLines: true, weather: true,
    actions: (p) => [...courseAction(p), ...(!sub && store.snap && hasHelicopter(store.snap.own.cls) ? [...buoyAction(p), ...mpaAction(p)] : [])],
  });
  plot.scale = 80;
  const box = fillBox(el.querySelector<HTMLElement>('#plot-box')!, 220);
  return { el, frame: () => plot.draw(box.h), dispose: () => box.dispose() };
}
