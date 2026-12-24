import type { Rule } from './index.js';

/** The common plot aboard (plot-book.ts, plot-book-panel.ts). */
export const EN_PLOT: [string, string][] = [
  ['LAGEBUCH', 'PLOT LOG'],
  ['Was die Kameraden an Bord gemessen und gerechnet haben. Übernehmen setzt es als eigene TMA-Lösung', 'What your crewmates aboard have measured and worked out. “Take over” makes it your own TMA solution'],
  ['Stadimeter-Entfernung', 'Stadimeter range'],
  ['TMA-Lösung: Kurs, Fahrt und Entfernung beim Eintrag', 'TMA solution: course, speed and range when it was entered'],
  ['Kontakt verloren', 'Contact lost'],
  ['Schon übernommen', 'Already taken over'],
  ['Als eigene TMA-Lösung übernehmen', 'Take over as your own TMA solution'],
  ['Als eigene TMA-Lösung übernehmen (ersetzt die jetzige)', 'Take over as your own TMA solution (replaces the present one)'],
  ['Eigene Zeichnungen löschen', 'Delete own drawings'],
  ['Karte voll: erst alte Zeichnungen löschen', 'Chart full: delete old drawings first'],
  ['Du hast die wahre Lage schon gesehen: kein Eintrag in die Karte mehr', 'You have already seen the true picture: no more entries on the chart'],
];

export const EN_PLOT_RULES: Rule[] = [
  [/^SEHROHR (\d[\d.,]*(?: (?:KM|SM))?)$/, 'PERISCOPE $1'],
  [/^Stadimeter-Entfernung, gerechnet mit (.+)$/, 'Stadimeter range, worked out for @1'],
];
