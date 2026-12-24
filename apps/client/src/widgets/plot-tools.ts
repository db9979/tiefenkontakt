import type { Tool } from './chart-marks.js';
import { icon } from './icons.js';
import { undoShape } from './plot-book.js';

type LinesMode = 'alle' | 'auswahl' | 'aus';
/** Bearing lines on the plot: all contacts, only the selected one (default), or none. */
export const linesMode = (): LinesMode => {
  const v = localStorage.getItem('tk_lines');
  return v === 'alle' || v === 'aus' ? v : 'auswahl';
};

export interface ToolHost {
  zoom(f: number): void;
  centre(): void;
  /** Pick a plotting tool (the same again puts it down); returns the tool now in hand. */
  toggleTool(t: Tool): Tool | undefined;
  weather: boolean;
  setWeather(on: boolean): void;
  overview: boolean;
  setOverview(on: boolean): void;
}

/**
 * The chart's tool column (top right): zoom, centre, bearing lines, plotting tools, weather.
 * On a narrow chart (class compact) only zoom and ⋯ show; ⋯ folds the rest out (S19).
 */
export function plotTools(canvas: HTMLCanvasElement, host: ToolHost): HTMLElement {
  const tools = document.createElement('div');
  tools.className = 'plot-tools';
  tools.innerHTML = `<button title="Hineinzoomen" class="keep">+</button><button title="Herauszoomen" class="keep">−</button><button class="keep more" title="Weitere Kartenwerkzeuge" aria-expanded="false">${icon('more')}</button><button title="Auf eigenes Schiff zentrieren">${icon('centre')}</button><button class="lines-btn" title="Peillinien: alle / nur Auswahl / aus"></button>`;
  const [zin, zout, more, ctr, lines] = [...tools.querySelectorAll('button')];
  more!.onclick = () => {
    const open = tools.classList.toggle('open');
    more!.setAttribute('aria-expanded', String(open));
  };
  const showLines = () => {
    const m = linesMode();
    lines!.innerHTML = icon(({ alle: 'line2', auswahl: 'line1', aus: 'line0' } as const)[m]);
    lines!.title = `Peillinien: ${{ alle: 'ALLE KONTAKTE', auswahl: 'NUR GEWÄHLTER KONTAKT', aus: 'AUS' }[m]} · Klick schaltet weiter`;
    lines!.classList.toggle('warn', m === 'aus');
  };
  lines!.onclick = () => {
    const order: LinesMode[] = ['auswahl', 'alle', 'aus'];
    localStorage.setItem('tk_lines', order[(order.indexOf(linesMode()) + 1) % order.length]!);
    showLines();
  };
  showLines();
  zin!.onclick = () => host.zoom(1 / 1.4);
  zout!.onclick = () => host.zoom(1.4);
  ctr!.onclick = () => host.centre();
  // Plotting tools: mark, line, circle, eraser (click again to put the pencil down)
  for (const [tool, sign, title] of [['mark', 'mark', 'Markierung setzen'], ['line', 'ruler', 'Linie ziehen (Peilung und Länge)'], ['circle', 'circle', 'Kreis ziehen (Radius)'], ['erase', 'erase', 'Zeichnung wegklicken']] as const) {
    const b = document.createElement('button');
    b.innerHTML = icon(sign);
    b.title = title;
    b.dataset.tool = tool;
    b.onclick = () => {
      const now = host.toggleTool(tool);
      tools.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((x) => x.classList.toggle('on', x.dataset.tool === now));
      canvas.style.cursor = now ? 'cell' : 'crosshair';
    };
    tools.appendChild(b);
  }
  const undo = document.createElement('button');
  undo.innerHTML = icon('undo');
  undo.title = 'Letzte Zeichnung oder letztes Löschen rückgängig (Strg+Z)';
  undo.onclick = () => undoShape();
  tools.appendChild(undo);
  // Overview chart on/off
  const ov = document.createElement('button');
  ov.innerHTML = icon('map');
  const showOv = () => {
    ov.classList.toggle('on', host.overview);
    ov.title = `Übersichtskarte: ${host.overview ? 'AN' : 'AUS'} · Klick schaltet um`;
  };
  ov.onclick = () => {
    host.setOverview(!host.overview);
    showOv();
  };
  showOv();
  tools.appendChild(ov);
  // Weather overlay on/off (the host keeps it per chart kind)
  const wx = document.createElement('button');
  wx.innerHTML = icon('cloud');
  const showWx = () => {
    wx.classList.toggle('on', host.weather);
    wx.title = `Wetter (Nebel, Eis, Schauer): ${host.weather ? 'AN' : 'AUS'} · Klick schaltet um`;
  };
  wx.onclick = () => {
    host.setWeather(!host.weather);
    showWx();
  };
  showWx();
  tools.appendChild(wx);
  return tools;
}
