import { angleDiff, PERISCOPE_DEPTH, RECOG, type ClassId, type ScopeMag, type WreckView } from '@tk/shared';
import { scopeRange, stadimeterOf } from '../../widgets/scope-targets.js';
import { periscopeLookAt, rangeMarkAge, takeStadimeter } from '../../widgets/range-mark.js';
import { shareRange } from '../../widgets/plot-book.js';
import type { RangeMark } from '../../store.js';
import { BearingRangeFilter, easeAngle, ownNow, simNow } from '../../widgets/smooth.js';
import { planeTargets } from '../../widgets/air-targets.js';
import type { Periscope3D } from '../../widgets/periscope3d.js';
import { blasts } from '../../widgets/blasts.js';
import { moonRow } from '../../widgets/moon-line.js';
import { net } from '../../net.js';
import { btnState, depthBtn, mastBtn } from '../../widgets/btn-state.js';
import { subRadarPanel } from '../../widgets/sub-radar-panel.js';
import { store } from '../../store.js';
import type { Station } from '../../screens/game.js';
import { phoneButton, phoneLook, phonePhoto } from '../../widgets/phone-link.js';
import { isKey, keycap } from '../../widgets/keys.js';
import { fillBox } from '../../widgets/fill.js';
import { CHOICE_LABEL, CLASS_LABEL, COL, fitCanvas, h, km, mastState, setHtml, setParts, tdeg1, tdeg3 } from '../../widgets/format.js';
import { SkySearch } from '../../widgets/sky-search.js';
import { toggleRecogBook } from '../../widgets/recog-book.js';
import { photosTaken, shutterFlash, snapPhoto } from '../../widgets/photo.js';
import { periscopeEsmRows } from '../../widgets/esm-text.js';
import { LazyGl } from '../../widgets/lazy-gl.js';
import { drawEsmRose } from '../../widgets/esm-rose.js';
import { holdRepeat, wheelSteps } from '../../widgets/fine-entry.js';
import { SplitImage } from '../../widgets/split-image.js';
import { onRelease } from '../../widgets/touch.js';
import { canvasText, lang } from '../../i18n/index.js';
import { crashDive } from '../../widgets/emergency.js';
import { airThreat, collectAirAlarm } from './air-alarm.js';

/**
 * Where the optic looks, reported to the server: the periscope sees only its field of view
 * (sensors.ts). Sent on change at most four times a second, and again after a reconnect
 * (a restored match may not know it yet). Module-level so it goes out whichever station is shown.
 */
let scopeNow: { bearing: number; mag: ScopeMag } | undefined;
let scopeSent = { key: '', at: -1e9 };
const SCOPE_MIN_MS = 250;
function reportScope(): void {
  if (!scopeNow) return;
  const bearing = Math.round((((scopeNow.bearing % 360) + 360) % 360) * 10) / 10 % 360;
  const key = `${bearing}|${scopeNow.mag}`;
  const now = performance.now();
  if (key === scopeSent.key || now - scopeSent.at < SCOPE_MIN_MS) return;
  scopeSent = { key, at: now };
  net.send({ t: 'scope', bearing, mag: scopeNow.mag });
}
net.on((m) => {
  if (m.t === 'welcome') scopeSent = { key: '', at: -1e9 };
  else if (m.t === 'snap') reportScope();
});

interface Wave {
  x: number;
  y: number;
  s: number;
  a: number;
}

function silhouette(ctx: CanvasRenderingContext2D, x: number, size: number, cls: ClassId, aspectSin: number): void {
  const len = size * (0.35 + 0.65 * Math.abs(aspectSin));
  ctx.fillStyle = '#46525a';
  ctx.beginPath();
  ctx.moveTo(x - len, 0);
  ctx.lineTo(x - len * 0.92, -size * 0.18);
  ctx.lineTo(x + len * 0.85, -size * 0.18);
  ctx.lineTo(x + len, -size * 0.04);
  ctx.closePath();
  ctx.fill();
  if (cls === 'merchant') {
    ctx.fillRect(x + len * 0.35, -size * 0.42, len * 0.3, size * 0.24);
    ctx.fillRect(x - len * 0.5, -size * 0.6, size * 0.03, size * 0.42);
    ctx.fillRect(x - len * 0.1, -size * 0.55, size * 0.03, size * 0.37);
  } else {
    ctx.fillRect(x - len * 0.2, -size * 0.38, len * 0.45, size * 0.2);
    ctx.fillRect(x, -size * 0.7, size * 0.025, size * 0.32);
    ctx.fillRect(x - size * 0.08, -size * 0.6, size * 0.16, size * 0.015);
  }
}

type Seen = NonNullable<ReturnType<typeof store.selectedContact>>;

export function periscopeStation(): Station {
  // Layout: the optic fills the left column with its buttons in two grouped rows (mast and
  // training, then optic and record). On the right the readings first, then the mast block with
  // the radar warner's strobe rose and its intercepts, the mast radar's screen while it sends.
  const el = h(`<div class="st two sub-peri">
    <div class="st-col">
      <div class="panel grow"><div class="hd"><span>Sehrohr · Angriffsoptik</span><span id="mast" class="dim"></span></div>
        <div class="fill" id="view-box"><canvas id="gl" class="gl" style="position:absolute;inset:0;width:100%;height:100%"></canvas><canvas id="view" class="keep"></canvas></div>
        <div class="btnrows">
          <div class="btngroup"><button id="up" class="primary"><span id="up-t">Mast ausfahren</span>${keycap('mastDown')}</button><button id="peri">Auf Sehrohrtiefe</button></div>
          <div class="btngroup"><span class="seg"><button id="left" title="Sehrohr nach links drehen">◀</button><button id="right" title="Sehrohr nach rechts drehen">▶</button><button id="elup" title="Sehrohrprisma anheben (Himmel)">▲</button><button id="eldn" title="Sehrohrprisma absenken">▼</button></span>
            <button id="totgt" title="Sehrohr auf gewählten Kontakt drehen">Auf Ziel</button><button id="sky" title="Prisma anheben und einmal rundum nach Flugzeugen suchen">Himmel</button></div>
        </div>
        <div class="btnrows">
          <div class="btngroup"><button id="zoom" title="Vergrößerung 1,5× (Rundblick), 6× und 12× (Beobachten, Entfernung); auch mit dem Mausrad">Vergr 6×</button><button id="stab" title="Stabilisierung: das Bild hält gegen Seegang und Bootsbewegung still (Taste G)">Stab</button></div>
          <div class="btngroup"><span class="seg"><button id="split" title="Entfernungsmesser: ein zweites Bild liegt über dem ersten. Mausrad oder − / + drehen es hoch, bis seine Wasserlinie die Mastspitze des Ziels berührt; mit der Masthöhe der Klasse ergibt das die Entfernung">Teilbild</button><button id="split-m" title="Teilbild tiefer (Ziel weiter weg)">−</button><button id="split-p" title="Teilbild höher (Ziel näher)">+</button></span></div>
          <div class="btngroup"><button id="book" title="Erkennungsheft: Klassen vergleichen und dem gewählten Kontakt zuweisen">Erkennung</button><button id="foto" title="Sehrohrfoto (wird in der Nachbesprechung bewertet)">Foto</button></div>
        </div>
        <div class="hint">ZIEHEN DREHT UND HEBT · KLICK WÄHLT</div>
      </div>
    </div>
    <div class="st-col scroll">
      <div class="panel"><div class="hd"><span>Messwerte</span></div><div id="data"></div></div>
      <div class="panel grow" id="mast-panel"><div class="hd"><span>Mast · Radarwarner</span><span id="esm-st" class="dim"></span></div>
        <div id="mast-rows"></div>
        <div class="fill" id="rose-box"><canvas id="esm-rose" title="Radarwarner: Peilungen der gehörten Radare (Nord oben, gestrichelt der eigene Kurs; rot = Flugzeug oder Feuerleitradar)"></canvas></div>
        <div id="esm"></div>
        <div class="btnrow"><button id="radar" title="Radar am Mast: Entfernung und Peilung zu Schiffen bis zum Horizont. Jedes Schiff und Flugzeug mit ESM peilt dich dabei an – nur kurz einschalten">Radar</button></div>
      </div>
    </div>
  </div>`);
  const view = el.querySelector<HTMLCanvasElement>('#view')!;
  const box = fillBox(el.querySelector<HTMLElement>('#view-box')!, 300);
  // three.js is loaded only when the periscope is used (falls back to 2D without WebGL2) and freed 20 s after leaving
  const g3 = new LazyGl<Periscope3D>(el.querySelector<HTMLCanvasElement>('#gl')!, (c) =>
    import('../../widgets/periscope3d.js').then((m) => (m.Periscope3D.supported() ? new m.Periscope3D(c) : undefined)));
  let periBearing = 0;
  /** Where the operator trains the scope; the optic follows smoothly. */
  let periTarget = 0;
  let lastFrame = performance.now();
  /** Until when (s) the lens still drips after a wave washed over it. */
  let wetUntil = 0;
  const filters = new Map<string, BearingRangeFilter>();
  const filteredAt = new Map<string, number>();
  /** Magnification: low power for searching, 6× and 12× for observing and ranging. */
  let mag: ScopeMag = 6;
  const MAGS: ScopeMag[] = [1.5, 6, 12];
  const pfov = () => 48 / mag;
  /** Tell the server where the optic looks (rate-limited, only on change). */
  const report = () => {
    if (!trained) return;
    scopeNow = { bearing: periBearing, mag };
    reportScope();
  };
  /** Stabilised optic: the picture holds still against swell and the boat's motion. */
  let stab = localStorage.getItem('tk_stab_peri') === '1';
  let trained = false;
  const waves: Wave[] = Array.from({ length: 280 }, () => ({
    x: Math.random() * 900, y: Math.pow(Math.random(), 1.6) * 160 + 2, s: 0.3 + Math.random(), a: 0.1 + Math.random() * 0.35,
  }));
  const t0 = performance.now();
  const sky = new SkySearch();
  let photoReq = false;
  let radarSince = 0;
  let flashAt = -1e9;
  /** Radius of the optic in the last frame (px). */
  let lastR = 0;

  el.querySelector<HTMLButtonElement>('#up')!.onclick = () => net.send({ t: 'toggle', what: 'mast', on: !(store.snap?.own.mastUp || store.snap?.own.mastPending) });
  const setZoom = (m: ScopeMag) => {
    mag = m;
    el.querySelector('#zoom')!.textContent = `Vergr ${String(mag).replace('.', ',')}×`;
  };
  const split = new SplitImage();
  const setSplit = (on: boolean) => {
    split.on = on;
    btnState(el.querySelector<HTMLElement>('#split'), { on });
    for (const id of ['#split-m', '#split-p']) el.querySelector<HTMLButtonElement>(id)!.disabled = !on;
  };
  queueMicrotask(() => setSplit(false));
  el.querySelector<HTMLButtonElement>('#split')!.onclick = () => setSplit(!split.on);
  holdRepeat(el.querySelector<HTMLButtonElement>('#split-m')!, (e) => split.turn(e.shiftKey ? -8 : -1), 300, 40);
  holdRepeat(el.querySelector<HTMLButtonElement>('#split-p')!, (e) => split.turn(e.shiftKey ? 8 : 1), 300, 40);
  /** Class whose mast height the range rests on: the assigned one (Einsteiger: the auto-identified until then). */
  const mastCls = (c: Seen): ClassId | undefined => c.assignedCls ?? (store.realism === 'einsteiger' ? c.classified : undefined);
  const splitOf = (c: Seen): number | undefined => split.range(mastCls(c), { top: g3.scene?.mastOf(c.label), cls: c.look });
  const nextZoom = () => setZoom(MAGS[(MAGS.indexOf(mag) + 1) % MAGS.length]!);
  // The optic has fixed powers: one notch of the wheel, one power
  const wheel = wheelSteps();
  view.addEventListener('wheel', (e) => {
    e.preventDefault();
    // With the range finder on the hand is at its knob; the power then changes by key and button
    if (split.on) return split.turn(-Math.max(-60, Math.min(60, e.deltaY)) / 12);
    const d = wheel(e.deltaY, performance.now());
    if (d) setZoom(MAGS[Math.max(0, Math.min(MAGS.length - 1, MAGS.indexOf(mag) + d))]!);
  }, { passive: false });
  el.querySelector<HTMLButtonElement>('#zoom')!.onclick = nextZoom;
  el.querySelector<HTMLButtonElement>('#stab')!.onclick = () => setStab(!stab);
  queueMicrotask(() => setStab(stab));
  const setStab = (on: boolean) => {
    stab = on;
    localStorage.setItem('tk_stab_peri', on ? '1' : '0');
    btnState(el.querySelector<HTMLElement>('#stab'), { on });
  };
  el.querySelector<HTMLButtonElement>('#peri')!.onclick = () => net.send({ t: 'order', depth: PERISCOPE_DEPTH });
  const train = (d: number) => (periTarget = (periTarget + d + 360) % 360);
  el.querySelector<HTMLButtonElement>('#left')!.onclick = () => train(-pfov() / 4);
  el.querySelector<HTMLButtonElement>('#right')!.onclick = () => train(pfov() / 4);
  el.querySelector<HTMLButtonElement>('#elup')!.onclick = () => sky.nudge(pfov() / 4);
  el.querySelector<HTMLButtonElement>('#eldn')!.onclick = () => sky.nudge(-pfov() / 4);
  el.querySelector<HTMLButtonElement>('#sky')!.onclick = () => (sky.sweeping ? sky.cancel() : (sky.startSweep(performance.now(), periTarget), setZoom(1.5)));
  el.querySelector<HTMLButtonElement>('#book')!.onclick = () => toggleRecogBook('Sehrohr', el);
  el.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-recog]')) toggleRecogBook('Sehrohr', el);
    if ((e.target as HTMLElement).closest('[data-crash]')) crashDive();
    // The officer calls the stadimeter range to the plot (deliberately, never automatic)
    if ((e.target as HTMLElement).closest('[data-stadi]')) {
      const sel = store.selectedContact();
      const mark = sel?.sensors.includes('periscope') && store.snap ? takeStadimeter(sel, store.snap.time, splitOf(sel)) : undefined;
      if (sel && mark) shareRange(sel, mark);
    }
  });
  el.querySelector<HTMLButtonElement>('#foto')!.onclick = () => (photoReq = true);
  el.querySelector<HTMLButtonElement>('#radar')!.onclick = () => net.send({ t: 'toggle', what: 'radar', on: !store.snap?.own.radarOn });
  el.querySelector('#foto')!.after(phoneButton());
  const radarScope = subRadarPanel();
  el.querySelector('#mast-panel')!.after(radarScope.el);
  const rose = el.querySelector<HTMLCanvasElement>('#esm-rose')!;
  // The radar warner's rose takes what the column leaves under the readings (U2)
  const roseBox = fillBox(el.querySelector<HTMLElement>('#rose-box')!, 150);
  el.querySelector<HTMLButtonElement>('#totgt')!.onclick = () => {
    sky.level();
    const c = store.selectedContact();
    if (c) periTarget = filters.get(c.label)?.at(simNow())?.bearing ?? c.bearing;
  };
  let dragX: number | undefined;
  let dragY = 0;
  let dragged = false;
  view.style.cursor = 'move';
  view.style.touchAction = 'none';
  view.addEventListener('pointerdown', (e) => {
    dragX = e.clientX;
    dragY = e.clientY;
    dragged = false;
    onRelease(e, () => (dragX = undefined));
  });
  view.addEventListener('pointermove', (e) => {
    if (dragX === undefined) return;
    const dx = e.clientX - dragX;
    const dy = e.clientY - dragY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragged = true;
    dragX = e.clientX;
    dragY = e.clientY;
    const fov = pfov();
    if (dx) train((-dx / (view.clientWidth * 0.84)) * fov);
    // Drag down: the picture follows the hand, the prism looks up
    if (dy) sky.nudge((dy / (view.clientHeight * 0.84)) * fov);
    periBearing = periTarget;
  });
  view.onclick = (e) => {
    if (dragged) return;
    const s = store.snap;
    if (!s) return;
    const r = view.getBoundingClientRect();
    const fov = pfov();
    // The optic's radius as last drawn (the tape beside it may make it narrower than 42 %)
    const b = periBearing + ((e.clientX - r.left - r.width / 2) / (lastR || r.width * 0.42)) * (fov / 2);
    const hit = s.contacts.find((c) => c.sensors.includes('periscope') && Math.abs(angleDiff(c.bearing, b)) < fov / 10);
    if (hit) store.selected = hit.label;
  };

  /** Periscope contacts with a smoothed bearing/range and a fade for ships dipping out of sight. */
  function visible() {
    const s = store.snap;
    if (!s || !mastState(s.own).raised) return [];
    const now = simNow();
    const out: { label: string; cls: ClassId; bearing: number; range: number; alpha: number; lit?: boolean; wreck?: WreckView }[] = [];
    for (const c of s.contacts) {
      if (!c.sensors.includes('periscope')) continue;
      const age = now - c.lastSeen;
      if (age > 6) continue;
      const est = filters.get(c.label)?.at(now);
      if (!est) continue;
      // The hull the optic draws (not a classification: the player names her from the book)
      out.push({ label: c.label, cls: c.look ?? c.classified ?? 'merchant', bearing: est.bearing, range: est.range ?? scopeRange(c) ?? 8000, alpha: Math.max(0, Math.min(1, 1 - (age - 2) / 4)), lit: c.lit, wreck: c.wreck });
    }
    return out;
  }

  return {
    id: 'sehrohr',
    title: 'Sehrohr',
    el,
    key(e) {
      const step = pfov() / 16;
      if (isKey(e, 'scopeLeft')) train(-step);
      else if (isKey(e, 'scopeRight')) train(step);
      else if (isKey(e, 'scopeUp')) sky.nudge(step);
      else if (isKey(e, 'scopeDown')) sky.nudge(-step);
      else if (isKey(e, 'scopeZoom')) nextZoom();
      else if (isKey(e, 'stabilize')) setStab(!stab);
      else return false;
      return true;
    },
    collect() {
      // The air alarm rings whichever station is shown
      if (store.snap) collectAirAlarm(store.snap);
    },
    snap() {
      const s = store.snap!;
      if (!trained) {
        periBearing = periTarget = s.own.heading;
        trained = true;
      }
      report();
      // Feed the display filters with each new periscope measurement
      for (const c of s.contacts) {
        if (!c.sensors.includes('periscope') || filteredAt.get(c.label) === c.lastSeen) continue;
        filteredAt.set(c.label, c.lastSeen);
        let f = filters.get(c.label);
        if (!f) filters.set(c.label, (f = new BearingRangeFilter(0.2, 0.02)));
        f.update(c.lastSeen, c.bearing, scopeRange(c));
      }
      const o = s.own;
      const atDepth = o.depth <= PERISCOPE_DEPTH + 0.5;
      const up = el.querySelector<HTMLButtonElement>('#up')!;
      el.querySelector('#up-t')!.textContent = o.mastUp ? 'Mast einfahren' : 'Mast ausfahren';
      const ms = mastState(o);
      // The key only lowers the mast: its cap shows while there is a mast to lower
      up.querySelector<HTMLElement>('.kcap')!.hidden = !o.mastUp && !o.mastPending;
      btnState(up, mastBtn(ms, o.mastUp, !atDepth, !!o.mastPending));
      // Radar: on the air only with the mast fully up; how long it has been sending
      if (o.radarOn && !radarSince) radarSince = s.time;
      if (!o.radarOn) radarSince = 0;
      // Mast down the radar is just unavailable (grey), not a warning: amber once it can send
      el.querySelector('#radar')!.classList.toggle('warn', o.mastUp || !!o.radarOn);
      btnState(el.querySelector<HTMLElement>('#radar'), !o.radarOn ? { on: false, label: o.mastUp ? 'AUS' : 'MAST', tone: o.mastUp ? undefined : 'empty' }
        : ms.raised ? { on: true, label: `SENDET ${Math.round(s.time - radarSince)} S`, tone: 'warn' } : { on: true, label: 'WARTET', tone: 'busy' });
      depthBtn(el.querySelector<HTMLElement>('#peri'), o.depth, o.order.depth, PERISCOPE_DEPTH);
      const since = o.mastUpSince !== undefined ? s.time - o.mastUpSince : 0;
      const mast = el.querySelector<HTMLElement>('#mast')!;
      mast.className = ms.moving ? 'amber blink' : o.mastUp ? (since > 20 ? 'red' : 'amber') : 'dim';
      mast.textContent = ms.moving ? `MAST FÄHRT ${ms.moving === 'aus' ? 'AUS' : 'EIN'} · ${Math.round(ms.ext * 100)} %` : o.mastUp ? `MAST OBEN ${since.toFixed(0)} S` : atDepth ? 'MAST UNTEN' : `TIEFE ${o.depth.toFixed(0)} M · ZU TIEF`;
      const skyNow = sky.readout(planeTargets(s, s.own, simNow()), simNow(), ms.raised);
      el.querySelector<HTMLButtonElement>('#foto')!.disabled = !ms.raised;
      btnState(el.querySelector<HTMLElement>('#sky'), sky.sweeping ? { on: true, label: 'SUCHT', tone: 'busy' } : { on: false, label: '' });
      const sel = store.selectedContact();
      const target = sel?.sensors.includes('periscope') ? sel : undefined;
      // An aircraft seen by eye or on the mast radar fills the LUFT row even without a sky sweep
      const air = airThreat(s);
      // Profi: range only from the stadimeter with the assigned class; Einsteiger also the measured range
      const easy = store.realism === 'einsteiger';
      // By hand with the split image, else the reading the mate at the scope calls
      const byHand = target && splitOf(target);
      const stad = byHand ?? (target && stadimeterOf(target, easy));
      const autoCls = easy && !target?.assignedCls && !target?.assigned ? target?.classified : undefined;
      const rangeRow = !target ? '—'
        : easy && target.range !== undefined ? `${stad !== undefined ? km(stad) : '—'} <span class="dim">· ORTUNG</span> ${km(target.range)}`
        : stad !== undefined ? km(stad) : target.assignedCls ? '—' : '<span class="dim">ERST KLASSE ZUWEISEN</span>';
      // In pieces: the bearings change every frame of training, the KLASSE ZUWEISEN and
      // ALARMTAUCHEN buttons stay the same nodes (a button replaced mid-tap loses the tap on iOS)
      setParts(el.querySelector('#data')!, [`
        <div class="row"><span class="dim">SEHROHRPEILUNG</span><span>${tdeg1(periBearing)}°</span></div>
        <div class="row"><span class="dim">ZIEL</span><span>${target ? target.label : sel ? `${sel.label} <span class="amber">· NICHT IN SICHT</span>` : '—'}</span></div>`,
        `<div class="row"><span class="dim">KLASSE (ZUGEWIESEN)</span><span class="${target && !target.assignedCls && !autoCls ? 'amber' : ''}">${target?.assignedCls ? CLASS_LABEL[target.assignedCls] : target?.assigned ? CHOICE_LABEL[target.assigned] : autoCls ? `${CLASS_LABEL[autoCls]} <span class="dim">AUTO</span>` : target ? '<button data-recog class="warn" style="min-height:22px;padding:1px 8px" title="Erkennungsheft öffnen und dem Kontakt eine Klasse zuweisen">KLASSE ZUWEISEN ▸</button>' : '—'}</span></div>`,
        `<div class="row"><span class="dim">ZIELPEILUNG</span><span>${target ? tdeg1(target.bearing) + '°' : '—'}</span></div>
        <div class="row"><span class="dim">MASTHÖHE (ANNAHME)</span><span>${target?.assignedCls ? RECOG[target.assignedCls].mast + ' M' : '—'}</span></div>
        <div class="row"><span class="dim">${split.on ? 'ENTFERNUNG (TEILBILD)' : 'ENTFERNUNG (STADIMETER)'}</span><span>${rangeRow}</span></div>`,
        // Profi: the reading goes to the plot only when called (Einsteiger has the measured range, but
        // a crewmate playing Profi does not: with someone else aboard he can call it out too).
        // The button stays the same node (a button replaced mid-tap loses the tap on iOS)
        (part) => stadiPart(part, (!easy || s.crew.length > 1) && !!target, ms.raised && !!target && periscopeLookAt(target, s.time) !== undefined ? stad : undefined, target ? store.rangeMarks.get(target.label) : undefined, s.time),
        air ? `<div class="row peri-air"><span class="dim">LUFT</span><span class="red blink">${air.text}</span></div>`
        : `<div class="row"><span class="dim">LUFT</span><span class="${skyNow.tone === 'alarm' ? 'red blink' : skyNow.tone === 'clear' ? '' : 'dim'}">${SKY_SHORT[skyNow.text] ?? skyNow.text}</span></div>`,
        air ? '<div class="row peri-air"><span class="red">FLIEGERALARM</span><button data-crash class="warn" title="Alarmtauchen: Mast und Schnorchel ein, tief und schnell weg">ALARMTAUCHEN</button></div>' : '',
        `<div class="row"><span class="dim">FOTOS</span><span>${photosTaken()}</span></div>
        <div class="row"><span class="dim">SEEGANG</span><span>${s.env.seaState}</span></div>${moonRow(s)}`,
      ]);
      // Mast block: how long it has been up and what the radar warner hears (only with the mast up)
      setHtml(el.querySelector('#mast-rows')!, `
        <div class="row"><span class="dim">MAST</span><span class="${ms.moving || o.mastUp ? 'amber' : ''}">${ms.moving ? `FÄHRT ${ms.moving === 'aus' ? 'AUS' : 'EIN'} ${Math.round(ms.ext * 100)} %` : o.mastUp ? `OBEN ${since.toFixed(0)} S · SICHTBAR UND PEILBAR` : 'EINGEFAHREN'}${o.snorkel ? ' · SCHNORCHELT' : ''}</span></div>
        ${o.mastUp && since > 20 ? '<div class="row amber"><span>EMPFEHLUNG</span><span>EINFAHREN</span></div>' : ''}`);
      el.querySelector('#esm-st')!.textContent = ms.raised ? 'HÖRT RADARE' : 'NUR MIT MAST OBEN';
      const esmRows = ms.raised ? periscopeEsmRows(s) : '';
      setHtml(el.querySelector('#esm')!, esmRows || (ms.raised ? '<div class="hint">KEIN RADAR ZU HÖREN</div>' : ''));
    },
    hide() {
      g3.freeLater();
    },
    dispose() {
      g3.dispose();
      box.dispose();
      roseBox.dispose();
    },
    frame() {
      radarScope.frame();
      if (store.snap) drawEsmRose(rose, roseBox.h, store.snap, mastState(store.snap.own).raised);
      // Only build the 3D scene while the mast is up: below periscope depth there is nothing to see
      if (store.snap && mastState(store.snap.own).ext > 0) g3.ensure();
      const s = store.snap;
      // The optic fills the station height (within reason) instead of a fixed strip
      const H = box.h;
      const ctx = fitCanvas(view, H);
      const w = view.clientWidth;
      const nowMs = performance.now();
      const t = (nowMs - t0) / 1000;
      const air = s && mastState(s.own).raised ? planeTargets(s, s.own, simNow()) : [];
      // A paired phone steers the optic: bearing, elevation and power
      const pl = phoneLook();
      if (pl) {
        periTarget = periBearing = ((pl.bearing % 360) + 360) % 360;
        sky.nudge(pl.elev - sky.elevTarget);
        const want = pl.mag < 3 ? 1.5 : pl.mag < 9 ? 6 : 12;
        if (want !== mag) setZoom(want);
      }
      if (phonePhoto()) photoReq = true;
      const sweepTo = sky.frame(nowMs, (nowMs - lastFrame) / 1000, periBearing, pfov(), air, simNow());
      if (sweepTo !== undefined) periTarget = periBearing = ((sweepTo % 360) + 360) % 360;
      if (s && !mastState(s.own).raised) sky.cancel();
      periBearing = easeAngle(periBearing, periTarget, (nowMs - lastFrame) / 1000, 0.15);
      lastFrame = nowMs;
      report();
      const cx = w / 2;
      const cy = H / 2;
      // Room on the right for the elevation tape and its "ELEV +0°" readout
      const R = Math.max(40, Math.min(w * 0.42, H * 0.47, w / 2 - 74));
      lastR = R;
      const mst = s ? mastState(s.own) : { ext: 0, raised: false, moving: undefined };
      // The head breaks the surface at about 55 % of its travel
      const gl = g3.scene;
      const use3d = !!gl && mst.ext >= 0.55;
      g3.canvas.style.visibility = use3d ? 'visible' : 'hidden';
      if (use3d && s) {
        const fov = pfov();
        const sols = store.solutions;
        const vis = visible();
        gl!.render({
          bearing: periBearing, fovDeg: (fov * w) / (2 * R), t, sea: s.env.seaState, light: s.env.light ?? 1,
          targets: [...vis.map((c) => ({ ...c, course: sols.get(c.label)?.course, speedKn: sols.get(c.label)?.speedKn })), ...air],
          rain: s.env.rain, hour: s.env.clock, effects: blasts(s, vis, nowMs), pitchDeg: sky.elev, met: s.env.met, own: ownNow(), seabed: s.env.seabed, stabilize: stab,
          missiles: { list: s.airdef?.missiles ?? [], me: s.own },
        });
        // Overlay: black mask outside the optic, reticle drawn below
        ctx.clearRect(0, 0, w, H);
        ctx.fillStyle = '#030504';
        ctx.beginPath();
        ctx.rect(0, 0, w, H);
        ctx.moveTo(cx + R, cy);
        ctx.arc(cx, cy, R, 0, Math.PI * 2, true);
        ctx.fill('evenodd');
        // The range finder's second picture, taken from the frame just drawn
        split.draw(ctx, g3.canvas, w, H, cx, cy, R, fov);
        // Crests wash over the head in a rough sea: green water, then the lens drains for a few seconds
        const wash = gl!.wash;
        if (wash > 0) waterWash(ctx, cx, cy, R, wash, t);
        if (wash > 0.3) wetUntil = t + 3 + wash * 3;
        if (s.env.rain || t < wetUntil) lensDrops(ctx, cx, cy, R, t);
        if (mst.ext < 1) waterWash(ctx, cx, cy, R, (1 - mst.ext) / 0.45, t);
      } else if (s && mst.ext > 0) {
        // Head still under water: green murk, light from above, rising bubbles
        ctx.fillStyle = '#030504';
        ctx.fillRect(0, 0, w, H);
        ctx.save();
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.clip();
        const g = ctx.createLinearGradient(0, cy - R, 0, cy + R);
        const lit = 0.25 + 0.75 * (s.env.light ?? 1);
        g.addColorStop(0, `rgba(${Math.round(60 * lit)},${Math.round(120 * lit)},${Math.round(115 * lit)},1)`);
        g.addColorStop(1, '#02100e');
        ctx.fillStyle = g;
        ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
        ctx.fillStyle = 'rgba(200,240,230,0.35)';
        for (let i = 0; i < 26; i++) {
          const bx = cx - R + ((i * 73.1) % (2 * R));
          const by = cy + R - (((t * (40 + (i % 7) * 9)) + i * 37) % (2 * R));
          ctx.beginPath(); ctx.arc(bx, by, 1.5 + (i % 3), 0, 7); ctx.fill();
        }
        ctx.restore();
      } else {
        ctx.fillStyle = '#030504';
        ctx.fillRect(0, 0, w, H);
      }
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, 7);
      ctx.clip();
      if (use3d) {
        // 3D scene already rendered underneath
      } else if (s && mst.raised) {
        const sea = s.env.seaState;
        // Slow, swell-like pitch and roll (no fast jitter)
        const sway = stab ? 0 : 1;
        const hy = cy + (Math.sin(t * 0.55) * (1.5 + sea * 1.1) + Math.sin(t * 0.23 + 1.3) * sea * 0.6) * sway + (sky.elev * 2 * R) / pfov();
        ctx.translate(cx, hy);
        ctx.rotate(Math.sin(t * 0.4) * 0.004 * (1 + sea * 0.6) * sway);
        ctx.fillStyle = '#24343b'; ctx.fillRect(-w, -H, 2 * w, H);
        ctx.fillStyle = '#2f4048'; ctx.fillRect(-w, -30, 2 * w, 30);
        ctx.fillStyle = '#3a4b52'; ctx.fillRect(-w, -7, 2 * w, 7);
        ctx.fillStyle = '#10222a'; ctx.fillRect(-w, 0, 2 * w, H);
        const fov = pfov();
        const pxPerDeg = (2 * R) / fov;
        for (const c of visible()) {
          const dx = angleDiff(periBearing, c.bearing) * pxPerDeg;
          if (Math.abs(dx) > R + 200) continue;
          const size = Math.min(400, (mag * 9000) / Math.max(300, c.range) * 6);
          ctx.globalAlpha = c.alpha;
          silhouette(ctx, dx, size, c.cls, 0.9);
          ctx.globalAlpha = 1;
          if (c.label === store.selected) {
            ctx.strokeStyle = COL.amber;
            ctx.strokeRect(dx - size * 0.6, -size * 0.8, size * 1.2, size * 0.9);
          }
        }
        for (const wv of waves) {
          const x = ((wv.x + t * wv.s * 12 - periBearing * pxPerDeg) % 900 + 900) % 900 - 450;
          ctx.strokeStyle = `rgba(170,200,205,${wv.a})`;
          ctx.lineWidth = wv.y > 60 ? 1.5 : 1;
          ctx.beginPath(); ctx.moveTo(x, wv.y); ctx.lineTo(x + 2 + wv.y * 0.12, wv.y - 0.4); ctx.stroke();
        }
        if (sea >= 4 && Math.sin(t * 0.37) > 0.92) {
          ctx.fillStyle = 'rgba(200,220,225,0.55)';
          ctx.fillRect(-w, -H, 2 * w, 2 * H);
        }
      } else {
        underwater(ctx, cx, cy, R, t, s?.env.light ?? 1);
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(159,225,203,0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - R + 10, cy); ctx.lineTo(cx - 14, cy); ctx.moveTo(cx + 14, cy); ctx.lineTo(cx + R - 10, cy);
      ctx.moveTo(cx, cy - R + 10); ctx.lineTo(cx, cy - 14); ctx.moveTo(cx, cy + 14); ctx.lineTo(cx, cy + R - 10);
      ctx.stroke();
      for (let k = -10; k <= 10; k++) {
        if (!k) continue;
        const x = cx + (k * R) / 11;
        const hh = k % 5 ? 3 : 7;
        ctx.beginPath(); ctx.moveTo(x, cy - hh); ctx.lineTo(x, cy + hh); ctx.stroke();
      }
      ctx.strokeStyle = '#2c3a36';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
      ctx.lineWidth = 1;
      ctx.font = '12px ui-monospace, monospace';
      ctx.fillStyle = COL.g2;
      ctx.textAlign = 'center';
      ctx.fillText(tdeg3(periBearing), cx, cy + R + 16 > H ? H - 4 : cy + R + 16);
      // Status texts sit on a plate, so the reticle never runs through them, wrapped inside the optic
      if (s && mst.ext > 0 && mst.ext < 1) {
        plateText(ctx, [[`MAST FÄHRT ${mst.moving === 'ein' ? 'EIN' : 'AUS'} · ${Math.round(mst.ext * 100)} %`, COL.g2]], cx, cy + 34, R * 1.7);
      } else if (!s || !mst.raised) {
        plateText(ctx, [['MAST EINGEFAHREN', COL.g2], [s && s.own.depth > 19 ? 'AUF SEHROHRTIEFE GEHEN, DANN MAST AUSFAHREN' : 'MAST AUSFAHREN ZUM BEOBACHTEN', COL.dim]], cx, cy - 30, R * 1.7);
      }
      // Port and starboard inside the optic, under the ends of the horizontal line (the elevation
      // tape's figures sit on the right edge outside it)
      ctx.textAlign = 'left';
      plateTextAt(ctx, 'BB', cx - R + 14, cy + 20);
      ctx.textAlign = 'right';
      plateTextAt(ctx, 'STB', cx + R - 14, cy + 20);
      if (s && mst.raised) {
        // An aircraft already reported by the lookout or the mast radar overrides "unchecked"
        let r = sky.readout(air, simNow(), true);
        const threat = r.tone === 'alarm' ? undefined : airThreat(s);
        if (threat) r = { text: `FLIEGER! · ${threat.text}`, tone: 'alarm' };
        sky.draw(ctx, cx, cy, R, r, t);
      }
      if (s && mst.raised && split.on) {
        const c = store.selectedContact();
        const r = c?.sensors.includes('periscope') ? splitOf(c) : undefined;
        split.drawScale(ctx, cx, cy + R * 0.72, `TEILBILD ${split.mil.toFixed(split.mil < 10 ? 2 : 1).replace('.', ',')} MIL · ${r === undefined ? 'KLASSE FEHLT' : km(r)}`);
      }
      if (photoReq) {
        photoReq = false;
        if (s && mst.raised) {
          const fov = pfov();
          snapPhoto({ layers: [g3.canvas, view], crop: { x: cx - R, y: cy - R, w: 2 * R, h: 2 * R }, bearing: periBearing, fov, vfov: fov, pitch: sky.elev, label: store.selected });
          flashAt = nowMs;
        }
      }
      shutterFlash(ctx, cx - R, cy - R, 2 * R, 2 * R, nowMs - flashAt);
    },
  };
}

/** A short label on a dark plate (readable over sea and sky), aligned by the context's textAlign. */
function plateTextAt(ctx: CanvasRenderingContext2D, text: string, x: number, y: number): void {
  const w = ctx.measureText(text).width;
  const left = ctx.textAlign === 'right' ? x - w : x;
  ctx.fillStyle = 'rgba(3,5,4,0.7)';
  ctx.fillRect(left - 3, y - 11, w + 6, 15);
  ctx.fillStyle = COL.g2;
  ctx.fillText(text, x, y);
}

/** The LUFT row's value without the label repeated in it. */
const SKY_SHORT: Record<string, string> = { 'LUFT · MAST UNTEN': 'MAST UNTEN', 'LUFT FREI': 'FREI', 'LUFT UNGEPRÜFT': 'UNGEPRÜFT' };

/**
 * Centred lines of text on a dark plate, wrapped by words to maxW: a status drawn over the
 * optic stays readable where the reticle crosses it. y is the first baseline. Each item is
 * translated whole before it is wrapped (the canvas dictionary knows whole labels only), and
 * wrapped lines are balanced, so no single word is left on a line of its own.
 */
function plateText(ctx: CanvasRenderingContext2D, items: [string, string][], cx: number, y: number, maxW: number): void {
  const wrap = (words: string[], width: number) => {
    const out: string[] = [];
    let cur = '';
    for (const word of words) {
      const next = cur ? `${cur} ${word}` : word;
      if (cur && ctx.measureText(next).width > width) {
        out.push(cur);
        cur = word;
      } else cur = next;
    }
    if (cur) out.push(cur);
    return out;
  };
  const lines: [string, string][] = [];
  for (const [text, col] of items) {
    const words = (lang === 'de' ? text : canvasText(text)).split(' ');
    let best = wrap(words, maxW);
    // The narrowest width that still needs no more lines
    for (let wd = maxW - 8; best.length > 1 && wd > 40; wd -= 8) {
      const tryLines = wrap(words, wd);
      if (tryLines.length > best.length) break;
      best = tryLines;
    }
    for (const l of best) lines.push([l, col]);
  }
  const lh = 16;
  const w = Math.max(...lines.map(([l]) => ctx.measureText(l).width));
  ctx.fillStyle = 'rgba(3,5,4,0.82)';
  ctx.fillRect(cx - w / 2 - 6, y - 14, w + 12, lines.length * lh + 6);
  ctx.textAlign = 'center';
  lines.forEach(([l, col], i) => {
    ctx.fillStyle = col;
    ctx.fillText(l, cx, y + i * lh);
  });
}

/** Raindrops on the top lens: fixed beads that refract the light, slowly running down. */
function lensDrops(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, t: number): void {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.clip();
  for (let i = 0; i < 34; i++) {
    const a = (i * 2.399) % (Math.PI * 2);
    const rr = R * Math.sqrt(((i * 0.618) % 1));
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr + ((t * (4 + (i % 5)) + i * 37) % (R * 0.5));
    const size = 2 + (i % 4) * 1.6;
    const g = ctx.createRadialGradient(x - size * 0.3, y - size * 0.3, 0, x, y, size);
    g.addColorStop(0, 'rgba(235,245,248,0.55)');
    g.addColorStop(0.6, 'rgba(120,140,150,0.18)');
    g.addColorStop(1, 'rgba(20,30,35,0.35)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, size, 0, 7); ctx.fill();
  }
  ctx.restore();
}

/** Mast down: the optic looks into the water: blue-green murk, drifting particles, light from above by day. */
function underwater(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, t: number, light: number): void {
  const g = ctx.createLinearGradient(0, cy - R, 0, cy + R);
  g.addColorStop(0, `rgba(${Math.round(20 + 30 * light)},${Math.round(55 + 50 * light)},${Math.round(60 + 45 * light)},1)`);
  g.addColorStop(1, '#020807');
  ctx.fillStyle = g;
  ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  if (light > 0.3) {
    ctx.globalAlpha = 0.07 * light;
    ctx.fillStyle = '#cfe';
    for (let i = 0; i < 5; i++) {
      const x = cx - R + ((i * 97 + t * 6) % (2 * R));
      ctx.beginPath(); ctx.moveTo(x, cy - R); ctx.lineTo(x + 30, cy - R); ctx.lineTo(x + 80, cy + R); ctx.lineTo(x + 40, cy + R); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = 'rgba(190,220,210,0.35)';
  for (let i = 0; i < 60; i++) {
    const x = cx - R + ((i * 53.3 + Math.sin(t * 0.3 + i) * 8) % (2 * R));
    const y = cy + R - ((i * 31.7 + t * (2 + (i % 3))) % (2 * R));
    ctx.fillRect(x, y, 1.5, 1.5);
  }
}

/** Water sheeting off the head window just after it breaks the surface: a falling waterline and runs. */
function waterWash(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, cover: number, t: number): void {
  const k = Math.max(0, Math.min(1, cover));
  if (k <= 0) return;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.clip();
  const top = cy + R - 2 * R * k;
  const g = ctx.createLinearGradient(0, top - 20, 0, cy + R);
  g.addColorStop(0, 'rgba(40,90,90,0)');
  g.addColorStop(0.15, 'rgba(40,90,90,0.85)');
  g.addColorStop(1, 'rgba(5,25,24,0.95)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - R, top - 20, 2 * R, cy + R - top + 20);
  ctx.strokeStyle = 'rgba(210,240,235,0.35)';
  for (let i = 0; i < 14; i++) {
    const x = cx - R + ((i * 61.7) % (2 * R));
    const y0 = cy - R + ((i * 29 + t * 90) % (2 * R)) * (1 - k);
    ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x + 1, y0 + 14 + (i % 4) * 6); ctx.stroke();
  }
  ctx.restore();
}

/** MESSWERTE row with ENTF. ÜBERNEHMEN: the stadimeter reading taken to the plot, and its age. */
function stadiPart(part: Element, show: boolean, stad: number | undefined, mark: RangeMark | undefined, now: number): void {
  (part as HTMLElement).style.display = show ? '' : 'none';
  if (!part.querySelector('[data-stadi]')) {
    part.innerHTML = '<div class="row"><span><span class="dim">AM LAGEBILD</span> <span data-stadi-st></span></span>'
      + '<button data-stadi style="min-height:22px;padding:1px 8px;white-space:nowrap" title="Stadimeter-Entfernung an das Lagebild geben: in der Feuerleitung 60 s gültig (Fehler aus Klasse und Masthöhe inklusive)">ENTF. ÜBERNEHMEN</button></div>';
  }
  if (!show) return;
  const btn = part.querySelector<HTMLButtonElement>('[data-stadi]')!;
  btn.disabled = stad === undefined;
  const age = mark && rangeMarkAge(mark, now);
  setHtml(part.querySelector('[data-stadi-st]')!, !mark || !age ? '<span class="dim">—</span>'
    : `<span style="white-space:nowrap">${km(mark.r)}</span> <span style="white-space:nowrap" class="${age.fresh ? 'dim' : 'amber'}">· VOR ${Math.round(age.age)} S${age.fresh ? '' : ' · VERALTET'}</span>`);
}
