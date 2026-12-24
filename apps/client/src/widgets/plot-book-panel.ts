import { CLASSES, type Snapshot } from '@tk/shared';
import { store } from '../store.js';
import { CLASS_LABEL, chartDist, esc, h, setRows, setText, tdeg3 } from './format.js';
import { entryClock, isTaken, mateReadings, takeReading, type Reading } from './plot-book.js';
import { onTap } from './touch.js';

const OPEN_KEY = 'tk_book_open';
/** Rows in the list (it scrolls). */
const MAX_ROWS = 12;
/** Narrower charts have no room for the list beside the depth scale. */
const NARROW_PX = 560;

/**
 * The crewmates' ranges and solutions in a corner of every chart: dated, with the callsign, each
 * with a button that takes it over. It lies over the chart (nothing moves when an entry comes in)
 * and exists only while a crewmate has entered something.
 */
export class BookPanel {
  private el = h<HTMLDetailsElement>(`<details class="plot-book" hidden>
    <summary title="Was die Kameraden an Bord gemessen und gerechnet haben. Übernehmen setzt es als eigene TMA-Lösung"><span>LAGEBUCH</span> <span class="n amber"></span></summary>
    <div class="rows"></div></details>`);
  private rows = this.el.querySelector('.rows')!;
  private shownAt = -1;
  private shownSel: string | undefined;

  constructor(private host: HTMLElement) {
    this.el.open = localStorage.getItem(OPEN_KEY) !== '0';
    this.el.addEventListener('toggle', () => localStorage.setItem(OPEN_KEY, this.el.open ? '1' : '0'));
    onTap(this.el, '[data-take]', (b) => {
      const e = mateReadings().find((x) => x.id === Number(b.dataset.take));
      if (e && !(b as HTMLButtonElement).disabled) takeReading(e);
      this.shownAt = -1;
    });
    host.appendChild(this.el);
  }

  /** Called every frame: does something only for a new snapshot, selection or take-over. */
  update(s: Snapshot): void {
    if (this.shownAt === store.snapAt && this.shownSel === store.selected) return;
    this.shownAt = store.snapAt;
    this.shownSel = store.selected;
    const list = mateReadings();
    this.el.hidden = !list.length;
    if (!list.length) return;
    // Beside the depth scale where there is room, else above it
    this.el.classList.toggle('above', this.host.clientWidth < NARROW_PX);
    setText(this.el.querySelector('.n')!, String(list.length));
    setRows(this.rows, list.slice(0, MAX_ROWS).map((e) => ({ key: String(e.id), html: row(e, s) })));
  }
}

function row(e: Reading, s: Snapshot): string {
  const i = e.item;
  const surface = !CLASSES[s.own.cls].submarine;
  const what = i.k === 'range' ? `SEHROHR ${chartDist(i.r, surface)}`
    : i.speedKn > 0 ? `TMA ${tdeg3(i.course)}° · ${Math.round(i.speedKn)} KN · ${chartDist(i.r, surface)}` : `TMA ${chartDist(i.r, surface)}`;
  const tip = i.k === 'range' ? `Stadimeter-Entfernung${i.cls ? `, gerechnet mit ${CLASS_LABEL[i.cls]}` : ''}` : 'TMA-Lösung: Kurs, Fahrt und Entfernung beim Eintrag';
  const held = s.contacts.some((c) => c.label === i.label);
  const taken = isTaken(e);
  const why = !held ? 'Kontakt verloren' : taken ? 'Schon übernommen'
    : store.solutions.has(i.label) ? 'Als eigene TMA-Lösung übernehmen (ersetzt die jetzige)' : 'Als eigene TMA-Lösung übernehmen';
  return `<div class="bk ${i.label === store.selected ? 'sel' : ''}" title="${tip}"><span class="bk-t"><b>${esc(i.label)}</b> <span>${what}</span> <span class="dim bk-by">· ${entryClock(e)} · <span data-noi18n>${esc(e.by)}</span></span></span>`
    + `<button data-take="${e.id}" title="${why}"${held && !taken ? '' : ' disabled'}>Übernehmen</button></div>`;
}
