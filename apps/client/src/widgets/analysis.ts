import { SIGNATURES, bearing, distance, dopplerLabel, iceCover, inSquall, shaftHz, type Evidence } from '@tk/shared';
import { audio, type ListenMode } from '../audio.js';
import type { SonarHearing } from '../audio-sonar.js';
import { store } from '../store.js';
import { fillBox, type FillBox } from './fill.js';
import { COL, fitCanvas, FONT, h, setText } from './format.js';
import { TapeDeck } from './tape-deck.js';
import { renderVerdict } from './verdict.js';
import { Fader, dbToAmp, showChance } from './signal-display.js';
import { boxesHit, clampTextX, plateText, textBox, type Box } from './canvas-text.js';

/** Hz with one decimal and a decimal comma. */
const hz1 = (v: number) => v.toFixed(1).replace('.', ',');

type Page = 'lofar' | 'demon';
const PAGES = ['lofar', 'demon'] as const;
const BAND_NAME: Record<string, string> = { voll: 'Voll', tief: 'Tief', welle: 'Welle', mittel: 'Mittel', hoch: 'Hoch' };
const BINS = 1000;
const ROWS = 140;
const INTEG = [2, 8, 16, 64] as const;
const LOFAR_BANDS = { voll: [0, 300], tief: [4, 80], welle: [8, 55], mittel: [20, 120], hoch: [200, 500] } as const;
const DEMON_BANDS = { '0-15': [0, 15], '0-30': [0, 30], '0-60': [0, 60] } as const;
const PALETTES = [
  [[8, 12, 11], [93, 202, 165], [216, 255, 240]],
  [[12, 9, 4], [250, 199, 117], [255, 240, 210]],
  [[5, 10, 14], [110, 205, 235], [225, 248, 255]],
];

const maxHz = (p: Page) => (p === 'lofar' ? 500 : 60);
/** Mean level of the gram's background noise (makeRow: 0,12 + 0..0,2). */
const NOISE_FLOOR = 0.22;
const lightTheme = () => document.documentElement.dataset.theme === 'light';

/**
 * LOFAR/DEMON analysis for the selected contact. Everything shown is built from
 * the contact's measured evidence plus noise; marks and the class choice are the player's.
 * Four pieces for a sonar room's wall: a screen for each of the two pictures (its bands, the
 * cursor and its marks at the screen), the evaluation, and the listening and filter controls.
 */
export class AcousticAnalysis {
  /** The two screens: display bands, canvas, cursor read-out and mark buttons of their own. */
  readonly screens: Record<Page, HTMLElement>;
  /** Marks, blade count, class library and the class buttons. */
  readonly verdict = h('<div id="a-verdict"></div>');
  /** Listening modes, filters and the tape recorder. */
  readonly controls: HTMLElement;
  private band: string = 'voll';
  private demonBand: string = '0-30';
  private notch = true;
  private integ = 0;
  private peak = false;
  private gain = 1;
  private contrast = 1;
  private black = 0.1;
  private palette = 0;
  /** Frequency cursor per page; set on the strongest line of each new contact until the operator moves it. */
  private cursor: Record<Page, number> = { lofar: 0, demon: 0 };
  private cursorSet: Record<Page, boolean> = { lofar: false, demon: false };
  private raw: Record<Page, Float32Array[]> = { lofar: [], demon: [] };
  private label?: string;
  private lastT = -1;
  private fader = new Fader();
  private listen = false;
  private tape = new TapeDeck();
  private sounding = false;
  private listenMode: ListenMode = 'breitband';
  private boxes: Record<Page, FillBox>;
  private img: Record<Page, HTMLCanvasElement> = { lofar: document.createElement('canvas'), demon: document.createElement('canvas') };
  /** What each image was built from (waterfall()), and a count of the changes to `raw`. */
  private imgKey: Record<Page, string> = { lofar: '', demon: '' };
  private rev = 0;

  constructor() {
    this.screens = { lofar: this.screen('lofar'), demon: this.screen('demon') };
    this.boxes = { lofar: fillBox(this.screens.lofar.querySelector('.fill')!, 110), demon: fillBox(this.screens.demon.querySelector('.fill')!, 110) };
    this.controls = h(`<div class="ana-ctl">
      <span class="seg lm-seg" id="a-lm">
        <button id="a-listen" title="Gewählten Kontakt abhören">Mithören</button>
        <button data-lm="breitband">Breitband</button><button data-lm="gefiltert">Gefiltert</button><button data-lm="ueberlagerung" title="Tiefe Töne um 700 Hz hochgeschoben">Überlagerung</button>
      </span>
      <details class="filters pop" id="a-filters" title="Filter und Anzeige beider Schirme"><summary>Filter ▾</summary><div class="pop-body">
        <div class="steps">
          <button id="a-notch" title="Eigene Blattlinie ausblenden">Notch</button>
          <button id="a-int" title="Integrationszeit: längeres Mitteln hebt schwache stehende Töne">Int 2 s</button>
          <button id="a-peak" title="Spitzenwerte halten">Spitze</button>
          <button id="a-pal" title="Phosphorfarbe">Farbe</button>
        </div>
        <div class="steps">
          <button data-adj="gain:-1" title="Verstärkung −">Verst −</button><button data-adj="gain:1" title="Verstärkung +">Verst +</button>
          <button data-adj="contrast:-1">Kontr −</button><button data-adj="contrast:1">Kontr +</button>
          <button data-adj="black:-1">Schwarz −</button><button data-adj="black:1">Schwarz +</button>
        </div>
      </div></details>
    </div>`);
    const q = <T extends HTMLElement>(s: string) => this.controls.querySelector<T>(s)!;
    this.controls.appendChild(this.tape.el);
    q<HTMLButtonElement>('#a-notch').onclick = () => (this.notch = !this.notch);
    q<HTMLButtonElement>('#a-int').onclick = () => (this.integ = (this.integ + 1) % INTEG.length);
    q<HTMLButtonElement>('#a-peak').onclick = () => (this.peak = !this.peak);
    q<HTMLButtonElement>('#a-pal').onclick = () => (this.palette = (this.palette + 1) % PALETTES.length);
    this.controls.querySelectorAll<HTMLButtonElement>('[data-adj]').forEach((b) => {
      b.onclick = () => {
        const [k, d] = b.dataset.adj!.split(':') as ['gain' | 'contrast' | 'black', string];
        const step = Number(d);
        if (k === 'gain') this.gain = Math.min(4, Math.max(0.25, this.gain * (step > 0 ? 1.25 : 0.8)));
        else if (k === 'contrast') this.contrast = Math.min(4, Math.max(0.5, this.contrast * (step > 0 ? 1.2 : 0.83)));
        else this.black = Math.min(0.6, Math.max(0, this.black + step * 0.05));
      };
    });
    q<HTMLButtonElement>('#a-listen').onclick = () => {
      audio.unlock();
      this.listen = !this.listen;
    };
    this.controls.querySelectorAll<HTMLButtonElement>('[data-lm]').forEach((b) => (b.onclick = () => (this.listenMode = b.dataset.lm as ListenMode)));
    this.renderControls();
  }

  /** One screen of the wall. */
  private screen(p: Page): HTMLElement {
    this.img[p].width = BINS;
    this.img[p].height = ROWS;
    const bands = Object.keys(p === 'lofar' ? LOFAR_BANDS : DEMON_BANDS);
    const el = h(`<div class="ana-screen" id="ana-${p}">
      <div class="hd"><span title="${p === 'lofar' ? 'Tiefe Einzeltöne von Maschine und Hilfsaggregaten' : 'Takt des Schraubengeräuschs: Welle und Blätter'}">${p.toUpperCase()}</span><span class="seg hdseg">${bands.map((b) => `<button data-b="${b}">${BAND_NAME[b] ?? `${b} Hz`}</button>`).join('')}</span></div>
      <div class="fill"><canvas style="cursor:crosshair" title="Klick oder Ziehen setzt den Frequenz-Cursor, das Mausrad schiebt ihn fein"></canvas></div>
      <div class="row a-read"><span class="a-cur" title="Pegel am Cursor in dB über dem Rauschgrund"></span><span class="a-info amber"></span></div>
      <div class="steps a-marks">${p === 'lofar'
        ? '<button data-m="tonal" title="Linie am Cursor als Grundton markieren (rastet auf die nächste Spitze)">Grundton markieren</button>'
        : '<button data-m="shaft" title="Linie am Cursor als Wellenfrequenz">Welle markieren</button><button data-m="blade" title="Linie am Cursor als Blattfrequenz">Blatt markieren</button>'}<button data-m="clear" title="Marken dieses Schirms löschen">Löschen</button>${p === 'lofar' ? '<button data-m="auto" class="einsteiger">Auto-Marken</button>' : ''}</div>
    </div>`);
    el.querySelectorAll<HTMLButtonElement>('[data-b]').forEach((b) => (b.onclick = () => {
      if (p === 'lofar') this.band = b.dataset.b!;
      else this.demonBand = b.dataset.b!;
      this.renderControls();
    }));
    el.querySelectorAll<HTMLButtonElement>('[data-m]').forEach((b) => (b.onclick = () => this.mark(p, b.dataset.m!)));
    const cv = el.querySelector('canvas')!;
    const step = p === 'lofar' ? 0.5 : 0.1;
    const put = (hz: number) => {
      const [lo, hi] = this.range(p);
      this.cursor[p] = Math.round(Math.min(hi, Math.max(lo, hz)) / step) * step;
      this.cursorSet[p] = true;
      this.renderControls();
    };
    // Press and drag: the cursor follows the pointer
    const at = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      const [lo, hi] = this.range(p);
      put(lo + ((e.clientX - r.left - 4) / (r.width - 8)) * (hi - lo));
    };
    cv.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      cv.setPointerCapture(e.pointerId);
      at(e);
    });
    cv.addEventListener('pointermove', (e) => {
      if (cv.hasPointerCapture(e.pointerId)) at(e);
    });
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      put(this.cursor[p] + (e.deltaY > 0 ? -step : step));
    }, { passive: false });
    return el;
  }

  dispose(): void {
    this.boxes.lofar.dispose();
    this.boxes.demon.dispose();
  }

  private range(p: Page): readonly [number, number] {
    return p === 'lofar'
      ? LOFAR_BANDS[this.band as keyof typeof LOFAR_BANDS]
      : DEMON_BANDS[this.demonBand as keyof typeof DEMON_BANDS];
  }

  /** Integrated spectrum of the newest rows. */
  private integrated(page: Page, offset = 0): Float32Array {
    const rows = this.raw[page];
    const n = Math.min(INTEG[this.integ]!, rows.length - offset);
    const out = new Float32Array(BINS);
    if (n <= 0) return out;
    for (let r = offset; r < offset + n; r++) {
      const row = rows[r]!;
      for (let i = 0; i < BINS; i++) out[i]! += row[i]! / n;
    }
    return out;
  }

  private binOf(page: Page, hz: number): number {
    return Math.round((hz / maxHz(page)) * (BINS - 1));
  }

  /** Mark at the cursor, snapped to the strongest bin nearby (the player still chooses the line). */
  private mark(page: Page, kind: string): void {
    const label = store.selected;
    if (!label) return;
    const m = { ...(store.marks.get(label) ?? {}) };
    if (kind === 'clear') {
      if (page === 'lofar') delete m.tonalHz;
      else {
        delete m.shaftHz;
        delete m.bladeHz;
      }
    } else if (kind === 'auto') {
      const ev = store.selectedContact()?.evidence;
      if (!ev) return;
      const strongest = [...ev.tonals].sort((a, b) => b.snr - a.snr)[0];
      if (strongest) m.tonalHz = strongest.hz;
      if (ev.shaftHz) m.shaftHz = ev.shaftHz;
      if (ev.bladeHz) m.bladeHz = ev.bladeHz;
    } else {
      const spec = this.integrated(page);
      const c = this.cursor[page];
      const span = page === 'lofar' ? 1 : 0.3;
      let best = c;
      let bv = -1;
      for (let hz = c - span; hz <= c + span; hz += page === 'lofar' ? 0.5 : 0.1) {
        const b = this.binOf(page, hz);
        if (b >= 0 && b < BINS && spec[b]! > bv) [best, bv] = [hz, spec[b]!];
      }
      const hz = Math.round(best * 10) / 10;
      if (kind === 'tonal') m.tonalHz = hz;
      else if (kind === 'shaft') m.shaftHz = hz;
      else m.bladeHz = hz;
    }
    store.marks.set(label, m);
    this.renderControls();
  }

  private ownBladeHz(): number {
    const o = store.snap?.own;
    if (!o) return 0;
    const sig = SIGNATURES[o.cls];
    return shaftHz(sig, o.speedKn) * sig.blades[0]!;
  }

  private makeRow(page: Page, ev: Evidence | undefined): Float32Array {
    const row = new Float32Array(BINS);
    const hzPerBin = maxHz(page) / BINS;
    const add = (hz: number, amp: number, width: number) => {
      const c = hz / hzPerBin;
      const w = width / hzPerBin;
      for (let i = Math.max(0, Math.floor(c - 3 * w)); i < Math.min(BINS, Math.ceil(c + 3 * w)); i++) {
        row[i]! += amp * Math.exp(-((i - c) ** 2) / (2 * w * w)) * (0.6 + 0.4 * Math.random());
      }
    };
    for (let i = 0; i < BINS; i++) row[i] = 0.12 + Math.random() * 0.2;
    if (page === 'lofar') {
      // Each line fades on its own (multipath); weak lines break up, strong ones stand out on a dB scale
      const now = store.snap?.time ?? 0;
      for (const t of ev?.tonals ?? []) {
        const db = t.snr + this.fader.at(`${this.label}|${t.hz}`, now);
        if (Math.random() <= showChance(db)) add(t.hz, dbToAmp(db, -4, 24), t.snr > 15 ? 0.5 : 0.7);
      }
      const own = this.ownBladeHz();
      if (own > 0.5 && !this.notch) {
        const sp = store.snap?.own.speedKn ?? 0;
        for (let k = 1; k <= 4; k++) add(own * k, Math.min(0.8, 0.15 + sp / 35) / k, 0.8);
      }
    } else if (ev?.shaftHz && ev.bladeHz) {
      const db = (ev.demonSnr ?? 0) + this.fader.at(`${this.label}|demon`, store.snap?.time ?? 0);
      const a = Math.random() <= showChance(db) ? dbToAmp(db, -4, 22) : 0;
      add(ev.shaftHz, a * 0.7, 0.15);
      add(ev.shaftHz * 2, a * 0.35, 0.15);
      add(ev.bladeHz, a, 0.2);
      add(ev.bladeHz * 2, a * 0.5, 0.2);
    }
    return row;
  }

  /** New measurement rows once per sim second. */
  update(): void {
    const s = store.snap;
    if (!s) return;
    if (store.selected !== this.label) {
      this.label = store.selected;
      this.raw = { lofar: [], demon: [] };
      this.rev++;
      this.cursorSet = { lofar: false, demon: false };
    }
    const c = store.selectedContact();
    const fresh = c && c.evidenceAt !== undefined && s.time - c.evidenceAt < 3 ? c.evidence : undefined;
    // A new contact: the cursor starts on its strongest line (not on a fixed 50 Hz that hides one)
    if (fresh && !this.cursorSet.lofar) {
      const top = [...fresh.tonals].sort((a, b) => b.snr - a.snr)[0];
      if (top) this.cursor.lofar = Math.round(top.hz * 2) / 2;
    }
    if (fresh?.shaftHz && !this.cursorSet.demon) this.cursor.demon = Math.round(fresh.shaftHz * 10) / 10;
    if (Math.floor(s.time) !== this.lastT) {
      this.lastT = Math.floor(s.time);
      this.rev++;
      for (const p of ['lofar', 'demon'] as const) {
        this.raw[p].unshift(this.makeRow(p, fresh));
        if (this.raw[p].length > ROWS + 64) this.raw[p].pop();
      }
    }
    // The sea is always in the phones; the contact rides on it with its own sound
    const own = s.own;
    const sol = c ? store.solutions.get(c.label) : undefined;
    let closingKn: number | undefined;
    if (c && sol) {
      // Closing speed along the line of sight from the TMA solution and the own motion
      const b = (c.bearing * Math.PI) / 180;
      const tv = (sol.course * Math.PI) / 180;
      const ov = (own.heading * Math.PI) / 180;
      closingKn = -(sol.speedKn * Math.cos(tv - b)) + own.speedKn * Math.cos(ov - b);
    }
    // An own torpedo picked on the waterfall: its high propulsor whine, opening (Doppler down)
    const torp = !c ? s.torpedoes.find((t) => t.id === store.selected) : undefined;
    if (torp) {
      const tb = bearing(own, torp);
      this.sound({
        mode: this.listenMode, band: LOFAR_BANDS[this.band as keyof typeof LOFAR_BANDS] as [number, number], se: 22, tonals: [], voice: 'torpedo',
        rel: ((tb - own.heading + 540) % 360) - 180, rangeM: distance(own, torp), closingKn: -35,
        sea: s.env.seaState, rain: !!s.env.rain || inSquall(s.env.met, own), ice: iceCover(s.env.met, own), ownKn: own.speedKn,
      });
      this.renderControls();
      return;
    }
    this.sound({
      mode: this.listenMode, band: LOFAR_BANDS[this.band as keyof typeof LOFAR_BANDS] as [number, number],
      se: fresh && c ? c.se : undefined, shaftHz: fresh?.shaftHz, bladeHz: fresh?.bladeHz, tonals: fresh?.tonals ?? [],
      cav: fresh?.cav, voice: fresh?.voice,
      rel: c ? ((c.bearing - own.heading + 540) % 360) - 180 : undefined, rangeM: c?.range, closingKn,
      sea: s.env.seaState, rain: !!s.env.rain || inSquall(s.env.met, own), ice: iceCover(s.env.met, own), ownKn: own.speedKn,
    });
    this.renderControls();
  }

  /** To the headphones: the live contact while listening, or what the tape recorder plays. */
  private sound(live: SonarHearing): void {
    const out = this.tape.update(live, this.listen);
    if (out || this.sounding) audio.hydrophone(out);
    this.sounding = !!out;
  }

  private renderControls(): void {
    const q = <T extends HTMLElement>(s: string) => this.controls.querySelector<T>(s)!;
    this.controls.querySelectorAll<HTMLButtonElement>('[data-lm]').forEach((b) => b.classList.toggle('on', b.dataset.lm === this.listenMode));
    q('#a-notch').classList.toggle('on', this.notch);
    q('#a-peak').classList.toggle('on', this.peak);
    q('#a-listen').classList.toggle('on', this.listen);
    q('#a-int').textContent = `Int ${INTEG[this.integ]} s`;
    const m = store.selected ? store.marks.get(store.selected) : undefined;
    // Line tracker: Doppler of the strongest tonal against its rest frequency (an extra TMA cue: closing or opening)
    const dop = store.selected ? store.selectedContact()?.evidence?.dopplerHz : undefined;
    const info: Record<Page, string[]> = {
      lofar: [m?.tonalHz ? `GRUNDTON ${hz1(m.tonalHz)} HZ` : '', dop !== undefined ? `DOPPLER ${dopplerLabel(dop)}` : ''],
      demon: [m?.shaftHz ? `WELLE ${hz1(m.shaftHz)} HZ` : '', m?.bladeHz ? `BLATT ${hz1(m.bladeHz)} HZ` : ''],
    };
    for (const p of PAGES) {
      const el = this.screens[p];
      el.querySelectorAll<HTMLButtonElement>('[data-b]').forEach((b) => b.classList.toggle('on', b.dataset.b === (p === 'lofar' ? this.band : this.demonBand)));
      el.querySelectorAll<HTMLElement>('.einsteiger').forEach((b) => (b.style.display = store.realism === 'einsteiger' ? '' : 'none'));
      const lvl = this.integrated(p)[this.binOf(p, this.cursor[p])] ?? 0;
      // Level in dB over the noise floor (the display's background averages about 0,22)
      const db = lvl > 0 ? Math.round(20 * Math.log10(lvl / NOISE_FLOOR)) : undefined;
      setText(el.querySelector('.a-cur')!, !store.selected ? '' : `CURSOR ${this.cursor[p].toFixed(1).replace('.', ',')} HZ · ${db === undefined ? 'PEGEL —' : `${db >= 0 ? '+' : '−'}${Math.abs(db)} DB`}`);
      setText(el.querySelector('.a-info')!, info[p].filter(Boolean).join(' · '));
    }
    renderVerdict(this.verdict);
  }

  /**
   * The waterfall image from the integrated rows. A thousand bins by 140 rows, each averaged over
   * up to a minute: built only when a new row came in or a setting changed, not every frame.
   */
  private waterfall(page: Page, lo: number, hi: number, rows: number): void {
    // On paper the mirrored phosphor washes out: push the noise down and the lines up, so they stand dark on white
    const paper = lightTheme();
    const key = [this.rev, page, lo, hi, this.integ, this.gain, this.contrast, this.black, this.palette, paper].join('|');
    if (key === this.imgKey[page]) return;
    this.imgKey[page] = key;
    const pal = PALETTES[this.palette]!;
    const ictx = this.img[page].getContext('2d')!;
    const data = ictx.createImageData(BINS, ROWS);
    const b0 = this.binOf(page, lo);
    const b1 = this.binOf(page, hi);
    for (let r = 0; r < rows; r++) {
      const row = this.integrated(page, r);
      for (let x = 0; x < BINS; x++) {
        const src = b0 + Math.floor((x / BINS) * (b1 - b0));
        let v = ((row[src] ?? 0) * this.gain - this.black) * this.contrast;
        v = Math.max(0, Math.min(1, v));
        if (paper) v = Math.max(0, Math.min(1, (v - 0.08) * 1.7));
        const [c0, c1, c2] = pal as number[][];
        const t = v < 0.6 ? v / 0.6 : (v - 0.6) / 0.4;
        const a = v < 0.6 ? c0! : c1!;
        const b = v < 0.6 ? c1! : c2!;
        const i = (r * BINS + x) * 4;
        data.data[i] = a[0]! + (b[0]! - a[0]!) * t;
        data.data[i + 1] = a[1]! + (b[1]! - a[1]!) * t;
        data.data[i + 2] = a[2]! + (b[2]! - a[2]!) * t;
        data.data[i + 3] = 255;
      }
    }
    ictx.putImageData(data, 0, 0);
  }

  draw(): void {
    for (const p of PAGES) this.drawScreen(p);
  }

  private drawScreen(page: Page): void {
    const canvas = this.screens[page].querySelector('canvas')!;
    const H = this.boxes[page].h;
    const ctx = fitCanvas(canvas, H);
    const w = canvas.clientWidth;
    const strip = 54;
    const [lo, hi] = this.range(page);
    const X = (hz: number) => 4 + ((hz - lo) / (hi - lo)) * (w - 8);
    ctx.fillStyle = COL.bg;
    ctx.fillRect(0, 0, w, H);
    if (!store.selected) {
      ctx.fillStyle = COL.dim;
      ctx.font = '12px ui-monospace, monospace';
      // N5: the canvas keeps the last align of the previous frame's labels (right/center cut it on the left)
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('KONTAKT WÄHLEN, UM IHN ZU ANALYSIEREN', 12, H / 2);
      return;
    }
    const rows = Math.min(ROWS, this.raw[page].length);
    this.waterfall(page, lo, hi, rows);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.img[page], 0, 0, BINS, Math.max(1, rows), 4, strip + 4, w - 8, ((H - strip - 22) * Math.max(1, rows)) / ROWS);
    // The history area framed: it fills downwards over two minutes after a contact is chosen,
    // so the part not yet filled reads as "still to come", not as a broken black strip
    ctx.strokeStyle = 'rgba(93,202,165,0.18)';
    ctx.strokeRect(3.5, strip + 3.5, w - 7, H - strip - 21);

    // Spectrum strip (current or peak-held)
    let spec = this.integrated(page);
    if (this.peak) {
      const held = new Float32Array(BINS);
      for (let r = 0; r < Math.min(30, this.raw[page].length); r++) {
        const row = this.raw[page][r]!;
        for (let i = 0; i < BINS; i++) held[i] = Math.max(held[i]!, row[i]!);
      }
      spec = held;
    }
    ctx.strokeStyle = COL.g;
    ctx.beginPath();
    for (let x = 0; x <= w - 8; x++) {
      const hz = lo + (x / (w - 8)) * (hi - lo);
      const v = Math.min(1, (spec[this.binOf(page, hz)] ?? 0) * this.gain);
      const y = strip - 2 - v * (strip - 10);
      if (x) ctx.lineTo(4 + x, y);
      else ctx.moveTo(4 + x, y);
    }
    ctx.stroke();
    ctx.font = FONT.tick;
    ctx.fillStyle = COL.dim;
    ctx.textAlign = 'center';
    // Frequency axis: labels kept inside the canvas, the unit on the last one, none on top of another
    const tick = hi - lo > 100 ? 50 : hi - lo > 40 ? 10 : 5;
    const ticks: number[] = [];
    for (let f = Math.ceil(lo / tick) * tick; f <= hi; f += tick) ticks.push(f);
    let lastRight = -Infinity;
    ticks.forEach((f, i) => {
      const text = i === ticks.length - 1 ? `${f} HZ` : String(f);
      const x = clampTextX(ctx, text, X(f), 2, w - 2);
      const half = ctx.measureText(text).width / 2;
      if (x - half < lastRight + 6) return;
      ctx.fillText(text, x, H - 6);
      lastRight = x + half;
    });

    const m = store.marks.get(store.selected) ?? {};
    // Mark lines: labels on a plate at the top of the strip (the spectrum trace runs under them);
    // a label without room beside the previous one is left out (the line stays)
    const labels: Box[] = [];
    const vline = (hz: number, color: string, text?: string, dash = false) => {
      if (hz < lo || hz > hi) return;
      ctx.strokeStyle = color;
      ctx.setLineDash(dash ? [3, 3] : []);
      ctx.beginPath(); ctx.moveTo(X(hz), 4); ctx.lineTo(X(hz), H - 18); ctx.stroke();
      ctx.setLineDash([]);
      if (text) {
        const x = clampTextX(ctx, text, X(hz), 4, w - 4);
        const box = textBox(ctx, text, x, 12);
        if (labels.some((b) => boxesHit(b, box, 2))) return;
        ctx.fillStyle = color;
        labels.push(plateText(ctx, text, x, 12));
      }
    };
    // The cursor first, thin and dashed, so the lines it sits on stay visible over it
    const cx = this.cursor[page];
    if (cx >= lo && cx <= hi) {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 4]);
      ctx.beginPath(); ctx.moveTo(Math.round(X(cx)) + 0.5, 4); ctx.lineTo(Math.round(X(cx)) + 0.5, H - 18); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (page === 'lofar' && m.tonalHz) vline(m.tonalHz, COL.amber, 'GT');
    if (page === 'lofar' && m.tonalHz) for (let k = 2; k <= 10; k++) vline(m.tonalHz * k, 'rgba(250,199,117,0.45)', `${k}f`, true);
    if (page === 'demon' && m.shaftHz) vline(m.shaftHz, COL.amber, 'W');
    if (page === 'demon' && m.bladeHz) vline(m.bladeHz, COL.blue, 'B');
    if (store.realism === 'einsteiger') {
      // Line values for beginners: on a plate (the cursor and the lines run through them), in two
      // staggered rows; a value that still has no room is left out (the line itself stays)
      const ev = store.selectedContact()?.evidence;
      const peaks = page === 'lofar'
        ? (ev?.tonals ?? []).map((t) => t.hz)
        : ev?.shaftHz ? [ev.shaftHz, ...(ev.bladeHz ? [ev.bladeHz] : [])] : [];
      ctx.fillStyle = COL.g2;
      ctx.textAlign = 'center';
      const taken: Box[] = [];
      for (const hz of peaks.filter((f) => f >= lo && f <= hi).sort((a, b) => a - b)) {
        const text = hz1(hz);
        const x = clampTextX(ctx, text, X(hz), 6, w - 6);
        for (const y of [strip + 16, strip + 31]) {
          const box = textBox(ctx, text, x, y);
          if (taken.some((b) => boxesHit(b, box, 2))) continue;
          taken.push(plateText(ctx, text, x, y));
          break;
        }
      }
    }
  }
}
