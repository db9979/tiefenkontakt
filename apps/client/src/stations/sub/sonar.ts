import { angleDiff, bearing, CLASSES } from '@tk/shared';
import { net } from '../../net.js';
import { btnState } from '../../widgets/btn-state.js';
import { store } from '../../store.js';
import type { Station } from '../../screens/game.js';
import { AcousticAnalysis } from '../../widgets/analysis.js';
import { activeScope } from '../../widgets/active-scope.js';
import { renderContactList } from '../../widgets/contact-list.js';
import { hoverSource } from '../../widgets/hover.js';
import { fillBox } from '../../widgets/fill.js';
import { h, setText } from '../../widgets/format.js';
import { panelTabs, tabRow } from '../../widgets/panel-tabs.js';
import { rangePanel } from '../../widgets/range-panel.js';
import { pingSources, threatPanel } from '../../widgets/threat-panel.js';
import { Waterfall } from '../../widgets/waterfall.js';

/** The contact or own torpedo whose trace was clicked on a waterfall (only what is still held). */
export function pickOnWaterfall(wf: Waterfall, cv: HTMLCanvasElement, e: MouseEvent): string | undefined {
  const s = store.snap;
  if (!s) return undefined;
  return wf.pickAt(cv, e.clientX, e.clientY, (l) => s.torpedoes.some((t) => t.id === l) || s.contacts.some((c) => c.via === 'own' && c.label === l));
}

/** The analysis on a sonar wall: LOFAR over DEMON with the listening controls, the evaluation in its own panel. */
export function mountAnalysis(a: AcousticAnalysis, col: HTMLElement, verdict: HTMLElement): void {
  for (const p of ['lofar', 'demon'] as const) {
    const panel = h('<div class="panel grow"></div>');
    panel.append(a.screens[p]);
    col.append(panel);
  }
  const ctl = h('<div class="panel ana-ctlp"></div>');
  ctl.append(a.controls);
  col.append(ctl);
  verdict.append(a.verdict);
}

/**
 * Horchraum, a wall of screens: the hull array's waterfall (and the towed array's, on a boat that
 * has one) on the left, LOFAR and DEMON of the selected contact beside it, on the right the
 * evaluation and one tabbed panel: the contact list, the threat picture (who is pinging us, the
 * evasion proposal, the listening-range prediction) and the active sonar for the single ping.
 * Nothing scrolls but the tab pane.
 */
export function subSonarStation(): Station {
  const el = h(`<div class="st wall sub-horch">
    <div class="st-col">
      <div class="panel grow"><div class="hd"><span id="wf-hd">Horchraum · Breitband</span><span id="own" class="dim"></span></div>
        <div class="fill" id="wf-box"><canvas id="wf"></canvas></div>
        <div class="foot"><span id="wf-ctl"></span><span class="hint">KLICK AUF EINE SPUR WÄHLT DEN KONTAKT</span></div>
      </div>
      <div class="panel grow" id="tow-panel" hidden><div class="hd"><span title="Schleppsonar: Peilung links/rechts mehrdeutig">Schleppsonar</span><button id="tow" title="Schleppsonar aus- oder einholen">Schleppsonar</button></div>
        <div class="fill" id="tow-box"><canvas id="towwf"></canvas></div>
      </div>
    </div>
    <div class="st-col" id="ana"></div>
    <div class="st-col">
      <div class="panel ana-verdict" id="verdict-slot"></div>
      <div class="panel grow tabbed" id="st-tabs">
        <div class="hd">${tabRow([['list', 'Kontakte'], ['threat', 'Bedrohung', 'Wer pingt uns, Ausweichvorschlag, Hörreichweite'], ['active', 'Aktiv', 'Einzelping: Entfernung, verrät aber das Boot']])}<span id="tab-st" class="dim"></span></div>
        <div class="pane" data-pane="list"><div id="list"></div></div>
        <div class="pane" data-pane="threat"><div id="threat-slot"></div><details id="range-fold" class="fold"><summary title="Hörreichweite gegen jeden Gegnertyp (aufklappen)">HÖRREICHWEITE</summary><div id="range-slot"></div></details></div>
        <div class="pane" data-pane="active"><div id="as-slot"></div></div>
      </div>
    </div>
  </div>`);
  const q = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!;
  // A boat with a towed array: its picture on a waterfall of its own, like the surface ships'
  const towed = !!store.snap && !!CLASSES[store.snap.own.cls].towed;
  const wf = towed ? new Waterfall(['hull', 'active', 'intercept']) : new Waterfall();
  const towWf = new Waterfall(['towed']);
  towWf.opts = wf.opts;
  q('#tow-panel').hidden = !towed;
  if (towed) q('#wf-hd').textContent = 'Horchraum · Rumpfsonar';
  q('#wf-ctl').replaceWith(wf.controls());
  const wfCanvas = q<HTMLCanvasElement>('#wf');
  const towCanvas = q<HTMLCanvasElement>('#towwf');
  const box = fillBox(q('#wf-box'), 150);
  const towBox = fillBox(q('#tow-box'), 150);
  const analysis = new AcousticAnalysis();
  mountAnalysis(analysis, q('#ana'), q('#verdict-slot'));
  const threat = threatPanel();
  q('#threat-slot').replaceWith(threat.el);
  const range = rangePanel();
  q('#range-slot').replaceWith(range.el);
  // The active scope takes the pane's height (its bar and header off), within reason
  const activePane = q('[data-pane="active"]');
  const scope = activeScope({
    height: () => {
      const ppi = scope.el.querySelector<HTMLElement>('#as-ppi');
      const chrome = ppi ? scope.el.offsetHeight - ppi.offsetHeight : 70;
      return Math.max(140, Math.min(420, activePane.clientHeight - chrome - 8));
    },
    compact: true,
  });
  q('#as-slot').replaceWith(scope.el);
  // A tab is drawn the moment it opens, not at the next snapshot (no empty pane, no buttons jumping under the pointer)
  let redraw = () => {};
  const tabs = panelTabs(q('#st-tabs'), 'horch', () => redraw());

  for (const [w, cv] of [[wf, wfCanvas], [towWf, towCanvas]] as const) {
    cv.style.cursor = 'pointer';
    hoverSource(cv, (e) => ({ label: pickOnWaterfall(w, cv, e) }));
    cv.onmousedown = (e) => {
      const hit = pickOnWaterfall(w, cv, e);
      if (hit) store.selected = hit;
    };
  }
  q<HTMLButtonElement>('#tow').onclick = () => {
    const o = store.snap?.own;
    if (o) net.send({ t: 'towed', length: (o.towedOrder ?? o.towedLength) > 0 ? 0 : (CLASSES[o.cls].towed?.maxLength ?? 0) });
  };

  const station: Station = {
    id: 'horch',
    title: 'Horchraum',
    el,
    snap() {
      const s = store.snap!;
      const o = s.own;
      if (tabs.current === 'list') renderContactList(q('#list'), (via) => via === 'own');
      threat.update(s);
      range.update(s);
      scope.snap();
      setText(q('#own'), `EIGENGERÄUSCH ${o.noiseDb.toFixed(0)} DB`);
      // The threat tab says when something is pinging us, even while another tab is open
      // The badge counts pingers (threats), not pings
      const pingers = pingSources(s.alerts.filter((a) => a.kind === 'ping' && s.time - a.time < 300));
      const torp = s.alerts.some((a) => a.kind === 'torpedo' && s.time - a.time < 90);
      const badge = q('[data-ptab="threat"] .cnt');
      setText(badge, torp ? '!' : pingers ? String(pingers) : '');
      badge.title = torp ? 'Torpedo im Wasser' : pingers ? `${pingers} Pinger in den letzten 5 Minuten` : '';
      badge.classList.toggle('alarm', torp);
      setText(q('#tab-st'), tabs.current === 'list' ? `${s.contacts.filter((c) => c.via === 'own').length}` : '');
      const tow = q<HTMLButtonElement>('#tow');
      const tgt = o.towedOrder ?? o.towedLength;
      const maxLen = CLASSES[o.cls].towed?.maxLength ?? 1;
      btnState(tow, tgt !== o.towedLength ? { on: tgt > 0, label: `${tgt > o.towedLength ? 'AUS' : 'EIN'} ${o.towedLength} M`, pct: (100 * o.towedLength) / maxLen, tone: 'busy' }
        : o.towedLength > 0 ? (o.towedReady ? { on: true, label: `${o.towedLength} M` } : { on: true, label: 'STABILISIERT…', tone: 'busy' }) : { on: false });
    },
    collect() {
      const s = store.snap;
      if (!s) return;
      wf.push(s);
      if (towed) towWf.push(s, 15);
      analysis.update();
    },
    frame() {
      wf.draw(wfCanvas, box.h, store.snap, store.selected);
      if (towed) towWf.draw(towCanvas, towBox.h, store.snap, store.selected);
      analysis.draw();
      if (tabs.current === 'active') scope.frame();
    },
    dispose() {
      box.dispose();
      towBox.dispose();
      analysis.dispose();
      range.dispose();
    },
  };
  redraw = () => {
    if (store.snap) station.snap?.();
  };
  return station;
}
