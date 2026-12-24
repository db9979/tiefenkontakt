/** English for the fixed consoles: lobby at one glance, drawn controls, hover cards, windows, room light. */
export const EN_CONSOLE: [string, string][] = [
  ['Gespielt wird am Rechner mit Maus und großem Bildschirm.', 'The game is played on a computer with a mouse and a large screen.'],
  ['Das Handy ist dein Ausguck: Drücke am Rechner im Sehrohr oder auf der Brücke „Handy“ und scanne den QR-Code. Dann siehst du hier durch Sehrohr oder Fernglas und schaust dich durch Drehen und Neigen um.',
    'The phone is your lookout: on the computer press "Phone" at the periscope or on the bridge and scan the QR code. Then you look through the periscope or the binoculars here and turn and tilt to look around.'],
  // Windows
  ['Ruder und Meldungen ein- oder ausblenden: mehr Platz für die Station', 'Show or hide helm and reports: more room for the station'],
  ['Weitere Bildschirme: Stationen und Karte in eigenen Fenstern', 'More monitors: stations and chart in windows of their own'],
  ['Rechtsklick: eigener Bildschirm', 'right-click: a monitor of its own'], ['Fenster schließen', 'Close window'], ['In eigenes Fenster', 'Into its own window'],
  ['schließen', 'close'], ['Wie zuletzt öffnen', 'Open as last time'], ['Alle Fenster schließen', 'Close all windows'],
  ['Der Browser hat das Fenster blockiert: Pop-ups für diese Seite erlauben', 'The browser blocked the window: allow pop-ups for this page'],
  ['Bildschirme wie zuletzt:', 'Monitors as last time:'], ['Öffnen', 'Open'], ['Nicht mehr', 'Not any more'],
  // Controls
  ['Hebel ziehen, Feld anklicken oder Mausrad drehen. Bernstein: befohlen, grün: gelaufen', 'Drag the lever, click a field or turn the wheel. Amber: ordered, green: made good'],
  ['Klicken oder ziehen setzt den Kurs, das Mausrad dreht ihn um 1° (mit Umschalt 5°)', 'Click or drag sets the course, the wheel turns it by 1° (5° with Shift)'],
  ['Mit Schutzkappe: der erste Druck öffnet sie, der zweite löst aus', 'Under a safety cover: the first press opens it, the second fires'],
  ['Schutzkappen über Waffenknöpfen', 'Safety covers over weapon buttons'], ['Raumlicht je Station', 'Room light at each station'],
  ['Auto: auf kleinen Rechnern sparsamer (Akku, Wärme)', 'Auto: more frugal on small computers (battery, heat)'],
  // Lobby
  ['ABLAUF UND KI', 'COURSE OF PLAY AND AI'], ['SEE UND WETTER', 'SEA AND WEATHER'], ['GELEITSCHUTZ', 'ESCORT GROUP'], ['WOLFSRUDEL', 'WOLFPACK'], ['FREI EINSTELLBAR', 'CUSTOM'],
  ['Die Partie startet, sobald alle bereit sind. Beide Seiten werden mit KI-Schiffen gleich stark. Der Einladungslink gilt auch nach dem Start.',
    'The match starts once everybody is ready. AI ships make both sides equally strong. The invite link stays valid after the start.'],
  // Stations
  ['Kartentisch', 'Chart table'], ['Eigene Kontakte und Datalink', 'Own contacts and datalink'], ['LFZ', 'ACFT'],
  ['Klick oder Ziehen setzt den Frequenz-Cursor, das Mausrad schiebt ihn fein', 'Click or drag sets the frequency cursor, the wheel moves it finely'],
  ['Marken dieses Schirms löschen', 'Clear the marks on this screen'], ['Takt des Schraubengeräuschs: Welle und Blätter', 'Beat of the propeller noise: shaft and blades'],
  ['Tiefe Einzeltöne von Maschine und Hilfsaggregaten', 'Low single tones of engine and auxiliaries'], ['Filter und Anzeige beider Schirme', 'Filter and display of both screens'],
  ['SEKTOR, DATUM, STATION: RECHTSKLICK AUF DIE KARTE', 'SECTOR, DATUM, STATION: RIGHT-CLICK ON THE CHART'],
  ['Kraftstoff an Bord', 'Fuel on board'], ['Leichttorpedos: an Bord + im Magazin', 'Light torpedoes: on board + in the magazine'], ['SPRIT', 'FUEL'],
  ['Sonarbojen: an Bord + im Magazin', 'Sonobuoys: on board + in the magazine'],
  ['Ziel: gewählter Kontakt oder ein Punkt auf der Karte (Rechtsklick)', 'Target: the selected contact or a point on the chart (right-click)'],
  ['SPUR IM WASSERFALL ODER ZEILE DER KONTAKTLISTE ANKLICKEN', 'CLICK A TRACE IN THE WATERFALL OR A LINE OF THE CONTACT LIST'],
  ['Schicht nicht gemessen: Bathythermograph werfen (Sonar · BT/Reichweite)', 'Layer not measured: drop a bathythermograph (Sonar · BT/Range)'],
  ['UMLEITEN · SM', 'DIVERT · NM'],
  ['KLICK WÄHLT · VOM SCHIFF AUS ZIEHEN = KURS · RECHTSKLICK = RAKETE / BOJE', 'CLICK SELECTS · DRAG FROM THE SHIP = COURSE · RIGHT-CLICK = ROCKET / BUOY'], ['KLICK WÄHLT · VOM BOOT AUS ZIEHEN = KURS', 'CLICK SELECTS · DRAG FROM THE BOAT = COURSE'],
  // Hover card and right-click menu
  ['KURS / FAHRT', 'COURSE / SPEED'], ['GEHALTEN', 'HELD'], ['MELDUNG', 'REPORT'], ['Klasse zuweisen ▸', 'Assign class ▸'], ['Auf der Karte zeigen', 'Show on the chart'],
];
export const EN_CONSOLE_RULES: [RegExp, string][] = [
  [/^Taste (\d+) · Rechtsklick: eigener Bildschirm$/, 'Key $1 · right-click: a monitor of its own'],
  [/^VOR (\d+) S$/, '$1 S AGO'], [/^VOR (\d+)$/, '$1 AGO'], [/^LFZ (.+)$/, 'ACFT $1'], [/^NEUER KURS (\d+)°$/, 'NEW COURSE $1°'],
  [/^Kurs auf (.+) \((.+)°\)$/, 'Course to $1 ($2°)'], [/^Zeitraffer (\d+)×$/, 'Fast-forward $1×'], [/^Zeitraffer 0–10$/, 'Fast-forward 0–10'],
];
