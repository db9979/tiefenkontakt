import { CLASSES, bearing, distance, targetPosAt, type ClassChoice, type FriendlyView, type SensorKind, type Snapshot, type Vec2 } from '@tk/shared';
import { net } from '../net.js';
import { store } from '../store.js';
import { t } from '../i18n/index.js';
import { buoyAction, rocketAction, ssmAction } from './actions.js';
import { fixRange, lastFix } from './contact-pos.js';
import { CHOICE_LABEL, CLASS_LABEL, chartDist, esc, tdeg3 } from './format.js';
import { isFriendlyContact } from './friendly.js';
import { openMenu, type MenuItem } from './menu.js';

/**
 * Pointing at a contact shows its data in a small card, the right button opens a menu: on every
 * chart, waterfall, scope and list. A screen registers what lies under the mouse (`hoverSource`);
 * list rows carry `data-c`. A screen with its own right-click menu keeps it.
 */
type Under = { label?: string; html?: string } | undefined;
const sources = new WeakMap<Element, (e: MouseEvent) => Under>();
export function hoverSource(el: Element, under: (e: MouseEvent) => Under): void {
  sources.set(el, under);
}

/** Stations to switch to and "show on the chart", set by the running game. */
let desk: { stations(): MenuItem[]; openChart(): void } | undefined;
export function setDesk(d: typeof desk): void {
  desk = d;
}

export const SENSOR_NAME: Record<SensorKind, string> = {
  hull: 'Rumpfsonar', towed: 'Schleppsonar', active: 'Aktivsonar', intercept: 'Ping gehört', periscope: 'Optik', radar: 'Radar', esm: 'ESM', buoy: 'Sonarboje', visual: 'Ausguck', mad: 'MAD',
};

/** "Show on the chart": every chart centres on this point the next time it is drawn. */
export const chartRequest: { p?: Vec2; n: number } = { n: 0 };

const line = (k: string, v: string, cls = '') => `<div class="row"><span class="dim">${t(k)}</span><span class="${cls}">${v}</span></div>`;
const age = (s: number) => (s < 120 ? `${Math.max(0, Math.round(s))} S` : `${Math.round(s / 60)} MIN`);

/** What the ship knows of a contact, in a few lines. */
export function contactCard(label: string, s: Snapshot): string | undefined {
  const c = s.contacts.find((x) => x.label === label);
  const sm = !CLASSES[s.own.cls].submarine;
  if (!c) {
    const tp = s.torpedoes.find((x) => x.id === label);
    return tp && `<b>${esc(tp.id)}</b> <span class="dim">${t('Eigener Torpedo am Draht')}</span>${line('PEILUNG', `${tdeg3(bearing(s.own, tp))}°`)}${line('ENTFERNUNG', chartDist(distance(s.own, tp), sm))}`;
  }
  const own = isFriendlyContact(c, s);
  const what = own ? 'EIGEN' : c.assigned ? CHOICE_LABEL[c.assigned] : c.classified ? CLASS_LABEL[c.classified] : 'UNKLASSIFIZIERT';
  const sol = store.solutions.get(label);
  const r = fixRange(c, s);
  const range = r !== undefined ? chartDist(r, sm) : sol ? `≈ ${chartDist(distance(s.own, targetPosAt(sol, s.time)), sm)} · TMA` : t('UNBEKANNT');
  const side = store.tasSide.get(label);
  const brg = c.bearingAlt !== undefined && !side ? `${tdeg3(c.bearing)}° / ${tdeg3(c.bearingAlt)}°` : `${tdeg3(c.bearingAlt !== undefined && side === 'port' ? c.bearingAlt : c.bearing)}°`;
  const old = s.time - c.lastSeen;
  return `<b>${esc(label)}</b> <span class="${own ? 'blue' : ''}">${t(what)}</span>
    ${line('PEILUNG', brg)}${line('ENTFERNUNG', range)}
    ${sol ? line('KURS / FAHRT', `${tdeg3(sol.course)}° · ${sol.speedKn.toFixed(0)} KN`, 'amber') : ''}
    ${line('SENSOR', c.sensors.map((x) => t(SENSOR_NAME[x])).join(', '))}
    ${line('GEHALTEN', old > 5 ? t(`VOR ${age(old)}`) : 'JETZT', old > 30 ? 'amber' : '')}${old > 30 ? '' : line('PEGEL', `${c.se.toFixed(0)} DB`)}`;
}

/** An own or allied ship on the chart. */
export function friendCard(f: FriendlyView, s: Snapshot): string {
  const sm = !CLASSES[s.own.cls].submarine;
  const old = s.time - f.reportedAt;
  return `<b class="blue">${esc(f.name)}</b>${line('PEILUNG', `${tdeg3(bearing(s.own, f))}°`)}${line('ENTFERNUNG', chartDist(distance(s.own, f), sm))}
    ${line('KURS / FAHRT', `${tdeg3(f.heading)}° · ${f.speedKn.toFixed(0)} KN`)}${old >= 30 ? line('MELDUNG', t(`VOR ${age(old)}`), 'amber') : ''}`;
}

/** Right-click on a contact: what can be done with it from any station. */
export function contactMenu(label: string): MenuItem[] {
  const s = store.snap;
  const c = s?.contacts.find((x) => x.label === label);
  if (!s || !c) return [];
  const p = lastFix(c, s)?.pos ?? (store.solutions.has(label) ? targetPosAt(store.solutions.get(label)!, s.time) : undefined);
  const sub = CLASSES[s.own.cls].submarine;
  const own = isFriendlyContact(c, s);
  return [
    ...(store.selected === label ? [] : [{ label: `Kontakt ${label} wählen`, run: () => (store.selected = label) }]),
    ...(own ? [] : [{ label: 'Klasse zuweisen ▸', run: () => sub2('Klasse zuweisen', (Object.keys(CHOICE_LABEL) as ClassChoice[]).map((k) => ({ label: CHOICE_LABEL[k], run: () => net.send({ t: 'classify', label, choice: k }) }))) }]),
    { label: `Kurs auf ${label} (${tdeg3(c.bearing)}°)`, run: () => net.send({ t: 'order', heading: Math.round(c.bearing) % 360 }) },
    ...(p && desk ? [{ label: 'Auf der Karte zeigen', run: () => { chartRequest.p = p; chartRequest.n++; desk!.openChart(); } }] : []),
    ...(sub || own ? [] : [{ label: 'Einzelping', run: () => net.send({ t: 'ping', single: true }) }]),
    ...(p && !sub && !own ? [...rocketAction(p), ...ssmAction(p), ...buoyAction(p)] : []),
  ];
}

let at = { x: 0, y: 0 };
const sub2 = (title: string, items: MenuItem[]) => setTimeout(() => openMenu(at.x, at.y, items, title), 0);

let card: HTMLElement | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
export function hideCard(): void {
  clearTimeout(timer);
  card?.remove();
  card = undefined;
}
function showCard(doc: Document, html: string, x: number, y: number, leftOf?: DOMRect): void {
  hideCard();
  card = doc.createElement('div');
  card.className = 'hovercard';
  card.setAttribute('role', 'tooltip');
  card.innerHTML = html;
  doc.body.append(card);
  const win = doc.defaultView!;
  const { offsetWidth: w, offsetHeight: h } = card;
  const left = leftOf ? leftOf.left - w - 8 : x + 16 + w > win.innerWidth ? x - w - 12 : x + 16;
  card.style.left = `${Math.max(4, left)}px`;
  card.style.top = `${Math.max(4, Math.min(y + 14, win.innerHeight - h - 4))}px`;
}

function under(e: MouseEvent): { u: Under; row?: HTMLElement } {
  const el = e.target as Element | null;
  const row = el?.closest?.<HTMLElement>('[data-c]') ?? undefined;
  if (row) return { u: { label: row.dataset.c }, row };
  const src = el && sources.get(el);
  return { u: src ? src(e) : undefined };
}

/** Hover cards and the right-click menu of a page (the game's, or a second window's). */
export function watchHover(doc: Document, signal?: AbortSignal): void {
  let from: { x: number; y: number } | undefined;
  doc.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    // A card stays while the mouse rests on its spot
    if (card && from && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 5) return;
    hideCard();
    if (e.buttons || !store.snap || doc.querySelector('.ctxmenu')) return;
    from = { x: e.clientX, y: e.clientY };
    timer = setTimeout(() => {
      const s = store.snap;
      const { u, row } = under(e);
      const html = s && u && (u.html ?? (u.label ? contactCard(u.label, s) : undefined));
      if (html) showCard(doc, html, e.clientX, e.clientY, row?.getBoundingClientRect());
    }, 350);
  }, { signal });
  for (const t of ['pointerdown', 'wheel', 'keydown'] as const) doc.addEventListener(t, hideCard, { capture: true, passive: true, signal });
  doc.documentElement.addEventListener('pointerleave', hideCard, { signal });
  doc.addEventListener('contextmenu', (e) => {
    const el = e.target as Element | null;
    if (e.defaultPrevented || !store.snap || !desk || !el?.closest?.('.game, .second') || el.closest('input, select, textarea')) return;
    e.preventDefault();
    hideCard();
    at = { x: e.clientX, y: e.clientY };
    const label = under(e).u?.label ?? store.selected;
    const items = label ? contactMenu(label) : [];
    openMenu(e.clientX, e.clientY, [...items, ...desk.stations()], items.length ? label : undefined);
  }, { signal });
  doc.addEventListener('contextmenu', (e) => (at = { x: e.clientX, y: e.clientY }), { capture: true, signal });
}

/**
 * A button that can be dragged onto a chart: the order goes to the point it is dropped on. A plain
 * press stays a press.
 */
const charts = new WeakMap<Element, { toWorld(p: Vec2): Vec2 }>();
export const registerChart = (canvas: Element, chart: { toWorld(p: Vec2): Vec2 }): void => void charts.set(canvas, chart);
export function dragToChart(btn: HTMLElement, name: string, drop: (p: Vec2) => void): void {
  btn.classList.add('dragsrc');
  btn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const doc = btn.ownerDocument;
    const ac = new AbortController();
    let ghost: HTMLElement | undefined;
    const chartAt = (u: PointerEvent) => {
      const cv = doc.elementsFromPoint(u.clientX, u.clientY).find((x) => charts.has(x));
      return cv && { cv, chart: charts.get(cv)! };
    };
    doc.addEventListener('pointermove', (u) => {
      if (!ghost) {
        if (Math.hypot(u.clientX - e.clientX, u.clientY - e.clientY) < 8) return;
        ghost = doc.createElement('div');
        ghost.className = 'dragghost';
        ghost.textContent = t(name);
        doc.body.append(ghost);
      }
      ghost.style.left = `${u.clientX}px`;
      ghost.style.top = `${u.clientY}px`;
      ghost.classList.toggle('ok', !!chartAt(u));
    }, { signal: ac.signal });
    const end = (u: PointerEvent) => {
      ac.abort();
      if (!ghost) return;
      ghost.remove();
      // The press that began the drag must not count as a press of the button
      btn.addEventListener('click', (c) => (c.stopImmediatePropagation(), c.preventDefault()), { capture: true, once: true, signal: AbortSignal.timeout(50) });
      const hit = u.type === 'pointerup' ? chartAt(u) : undefined;
      if (!hit) return;
      const r = hit.cv.getBoundingClientRect();
      drop(hit.chart.toWorld({ x: u.clientX - r.left, y: u.clientY - r.top }));
    };
    doc.addEventListener('pointerup', end, { signal: ac.signal });
    doc.addEventListener('pointercancel', end, { signal: ac.signal });
  });
}

