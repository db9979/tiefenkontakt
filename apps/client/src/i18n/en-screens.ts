/** English for the client's own screens, stations and widgets where the older lists left gaps. */
export const EN_SCREENS: [string, string][] = [
  // Loading, updates, sign-in, account
  ['FERTIG', 'DONE'], ['Wasserbombe', 'Depth charge'], ['Sonarboje', 'Sonobuoy'], ['LÄDT …', 'LOADING …'], ['LADEN FEHLGESCHLAGEN · NEU LADEN', 'LOADING FAILED · RELOAD'], ['Neu laden? Dein Schiff wartet so lange, bis du wieder da bist.', 'Reload? Your ship waits until you are back.'],
  ['NORDATLANTIK · KALTER KRIEG', 'NORTH ATLANTIC · COLD WAR'], ['Gast', 'Guest'], ['Anmelden', 'Sign in'], ['Registrieren', 'Register'], ['Konto erstellen', 'Create account'],
  ['Passwort', 'Password'], ['Mindestens 8 Zeichen', 'At least 8 characters'], ['Rufzeichen', 'Callsign'], ['E-Mail', 'Email'], 
  ['kapitaen@beispiel.de', 'captain@example.com'], 
  ['ECHTE SONAR- UND TMA-SIMULATION', 'REAL SONAR AND TMA SIMULATION'], 
  ['U-Boote, Wolfsrudel', 'Submarines, wolfpack'], ['Fregatten, Konvoischutz', 'Frigates, convoy escort'], ['Abmelden und zurück zur Anmeldung', 'Sign out and return to the sign-in page'],
  ['Abmelden. In einer laufenden Partie wartet dein Schiff, bis du dich wieder anmeldest.', 'Sign out. In a running match your ship waits until you sign in again.'], ['Wirklich verlassen?', 'Really leave?'],
  // Lobby, missions, weekly situation, career
  ['Ausführliches Spielerhandbuch zum Drucken (A4)', "Detailed player's handbook for printing (A4)"], ['Ausführliches Spielerhandbuch zum Drucken (A4, PDF)', "Detailed player's handbook for printing (A4, PDF)"],
  ['Echte Seegebiete (Tiefen: NOAA ETOPO 2022). Jede Mission spielt in den Gebieten, die zu ihr passen', 'Real sea areas (depths: NOAA ETOPO 2022). Each mission is played in the areas that suit it'],
  ['Monat der Partie: Sonnenstand (Polarnacht, Mitternachtssonne), Sprungschicht, Nebel und Eis wie im echten Seegebiet', 'Month of the match: height of the sun (polar night, midnight sun), layer, fog and ice as in the real sea area'],
  ['SEEGEBIET', 'SEA AREA'], ['JAHRESZEIT', 'SEASON'], ['FRÜHLING', 'SPRING'], ['SOMMER', 'SUMMER'], ['HERBST', 'AUTUMN'], ['WINTER', 'WINTER'], ['MINEN', 'MINES'], ['KIELWASSERTORPEDOS', 'WAKE HOMERS'],
  ['Meerenge', 'Strait'], ['Atom', 'Nuclear'], ['Küste', 'Coastal'], ['Der Gegner taucht öfter unter die Sprungschicht.', 'The enemy goes below the layer more often.'],
  ['Wachschiff', 'Patrol ship'], ['Jagd-U-Boot', 'Hunter submarine'], ['Eingefahren', 'Worked up'], ['Erfahren', 'Experienced'], ['Grün', 'Green'], ['Veteranen', 'Veterans'],
  ['Geleitschutz unter Wasser: jagt die Wölfe vor dem Konvoi; schnell, langsam recht leise, 400 m. Nur ein Boot pro Team', 'Underwater escort: hunts the wolves ahead of the convoy; fast, fairly quiet when slow, 400 m. Only one boat per team'],
  ['U-Jagd für das Rudel: Tiefensonar, Raketen, schnell; bindet die Eskorte, jagt deren U-Boot. Nur ein Schiff pro Team', 'ASW for the wolfpack: variable-depth sonar, rockets, fast; ties down the escort, hunts its submarine. Only one ship per team'],
  // The step list of the service record; the Feldzug (own ship, six missions) is the campaign
  ['Kampagne', 'Career path'], ['Dienstbuch und Kampagne', 'Service record and career path'], ['MIT KONTO WERDEN ERGEBNISSE, PUNKTE UND KAMPAGNE GESPEICHERT.', 'WITH AN ACCOUNT, RESULTS, POINTS AND CAREER PATH ARE SAVED.'],
  ['DIENSTBUCH UND KAMPAGNE · NUR MIT KONTO: ERGEBNISSE, PUNKTE UND KAMPAGNE WERDEN GESPEICHERT', 'SERVICE RECORD AND CAREER PATH · ACCOUNTS ONLY: RESULTS, POINTS AND CAREER PATH ARE SAVED'],
  ['Dienstbuch und Kampagne nur mit Konto: dann werden Ergebnisse, Punkte und der Kampagnenstand gespeichert.', 'Service record and career path need an account: then results, points and your progress are saved.'],
  // Feedback
  ['Rückmeldung', 'Feedback'], ['Rückmeldungen', 'Feedback'], ['HILFT BEIM TESTEN', 'HELPS WITH TESTING'], ['SPASS', 'FUN'], ['Hat Spaß gemacht', 'Was fun'], ['Ruckelt', 'Stutters'], ['Fehler gesehen', 'Saw a bug'], ['Unklar, was zu tun ist', 'Unclear what to do'],
  ['Zu schwer', 'Too hard'], ['Zu leicht', 'Too easy'], ['Was war gut, was hat gestört?', 'What was good, what got in the way?'], ['DANKE FÜR DIE RÜCKMELDUNG.', 'THANK YOU FOR THE FEEDBACK.'], ['KONNTE NICHT GESENDET WERDEN.', 'COULD NOT BE SENT.'], ['NOCH KEINE', 'NONE YET'],
  // Keys
  ['Sehrohr/Fernglas hoch', 'Periscope/binoculars up'], ['Sehrohr/Fernglas runter', 'Periscope/binoculars down'], ['Vergrößerung wechseln', 'Change magnification'], ['Stabilisierung an/aus', 'Stabilisation on/off'],
  // Phone view
  ['Auge', 'Eye'], ['AUGE', 'EYE'], ['Fernglas', 'Binoculars'], ['Stab', 'Stab'], ['TIEFENKONTAKT · HANDY-ANSICHT', 'TIEFENKONTAKT · PHONE VIEW'], ['Drehen und Neigen zum Umschauen, zwei Finger zoomen,', 'Turn and tilt to look around, two fingers to zoom,'],
  ['Tippen wählt ein Schiff. „Voraus“ richtet neu aus.', 'Tap to pick a ship. “Ahead” realigns the view.'], ['VERBUNDEN · WARTE AUF DIE LAGE …', 'CONNECTED · WAITING FOR THE SITUATION …'], ['VERBUNDEN', 'CONNECTED'], ['VERBINDUNG GETRENNT', 'DISCONNECTED'],
  ['CODE UNGÜLTIG ODER ABGELAUFEN · AM PC EINEN NEUEN QR-CODE ÖFFNEN', 'CODE INVALID OR EXPIRED · OPEN A NEW QR CODE ON THE PC'], ['SEHROHR EINGEFAHREN', 'PERISCOPE LOWERED'],
  ['HANDY VERBUNDEN · DIE ANSICHT FOLGT DEM HANDY', 'PHONE CONNECTED · THE VIEW FOLLOWS THE PHONE'], ['WARTE AUF DAS HANDY …', 'WAITING FOR THE PHONE …'], ['Die 3D-Ansicht aufs Handy: QR-Code scannen, dann mit dem Handy umschauen (Kreisel)', 'The 3D view on your phone: scan the QR code, then look around with the phone (gyroscope)'],
  ['📱 Handy', '📱 Phone'], ['3D-Ansicht aufs Handy', '3D view on your phone'],
  ['Mit der Handy-Kamera scannen. Das Handy zeigt Sehrohr oder Fernglas; umschauen durch Drehen und Neigen, zoomen mit zwei Fingern. Der Code gilt 10 Minuten und nur einmal; die Ansicht hier folgt dem Handy.', 'Scan with the phone camera. The phone shows the periscope or the binoculars; turn and tilt to look around, zoom with two fingers. The code is valid for 10 minutes and only once; the view here follows the phone.'],
  // Top bar, helm
  ['Entfernung', 'Range'], ['Zielkurs', 'Target course'], ['Zielfahrt', 'Target speed'], ['Maschinentelegraf', 'Engine telegraph'], ['Befohlene Tiefe', 'Ordered depth'], ['RUDER', 'RUDDER'], ['STB', 'STBD'], ['BB', 'PORT'], ['ZUR', 'ASTERN'], ['Horch', 'Sonar'], ['Tauchsonar hier', 'Dipping sonar here'], ['ZUR.', 'ASTERN'],
  ['AK', 'Flank'], ['−AK', '−FU'], ['−HA', '−1/2'], ['−LA', '−SLO'], ['SL', 'CRP'], ['LA', 'SLO'], ['HA', '1/2'], ['VO', 'FUL'],
  ['Wegpunkte', 'Waypoints'], ['Route fahren', 'Follow route'], ['Vorausvektor', 'Lead vector'], ['EINGEFAHREN', 'LOWERED'], ['SCHNORCHELT', 'SNORKELLING'], ['HECK', 'STERN'],
  ['Mikrofon freigeben und dem Sprechfunk des Teams beitreten', 'Allow the microphone and join the team voice radio'],
  // Plot tools, map menu
  ['Markierung setzen', 'Set a mark'], ['Linie ziehen (Peilung und Länge)', 'Draw a line (bearing and length)'], ['Kreis ziehen (Radius)', 'Draw a circle (radius)'], ['Zeichnung wegklicken', 'Click a drawing away'], ['Alle Zeichnungen löschen', 'Delete all drawings'],
  ['Name der Markierung (leer: Nummer)', 'Name of the mark (empty: number)'], ['FANGGRUND', 'FISHING GROUND'], ['RÄUMEN', 'CLEAR'], ['ABSUCHEN', 'SEARCH'], ['SEKTOR', 'SECTOR'], ['EIGEN', 'OWN'], 
  // Contacts, aircraft, air defence
  ['Optik', 'Optical'], ['VERKEHR', 'AIRLINER'], ['KLEINFLZ', 'LIGHT ACFT'], ['KLEINFLZ.', 'LIGHT ACFT'], ['AUFKL', 'RECCE'], ['AUFKL.', 'RECCE'], ['SEEAUFKL', 'MPA'], ['SEEAUFKL.', 'MPA'], ['SEEFERNAUFKL.', 'LONG-RANGE MPA'], ['HUBSCHR', 'HELO'],
  ['VERKEHRSFLUGZEUG', 'AIRLINER'], ['KLEINFLUGZEUG', 'LIGHT AIRCRAFT'], ['Verkehrsflugzeug', 'Airliner'], ['Kleinflugzeug', 'Light aircraft'], ['FEHL', 'MISS'], ['ABGEWEHRT', 'INTERCEPTED'], ['RAKETENSTART', 'MISSILE LAUNCH'], ['SINKT', 'SINKING'], ['STARTET', 'LAUNCHING'],
  ['H = Rumpfsonar, S = Schleppsonar, A = Aktivsonar, P = Ping gehört, O = Optik, R = Radar, E = ESM, B = Sonarboje, V = Ausguck, M = MAD', 'H = hull sonar, S = towed array, A = active sonar, P = ping heard, O = optical, R = radar, E = ESM, B = sonobuoy, V = lookout, M = MAD'],
  ['? = Seite ungeklärt, ! = möglicher Geist, ◆ = Peilung von der Boje', '? = side unresolved, ! = possible ghost, ◆ = bearing from the buoy'],
  // Damage control
  ['WASSER', 'WATER'], ['ABTEILUNG', 'COMPARTMENT'], ['TRUPP HIERHER', 'SEND PARTY'], ['TRUPP IST HIER', 'PARTY IS HERE'], ['SCHOTT ÖFFNEN', 'OPEN BULKHEAD'], ['ABSCHOTTEN', 'SEAL OFF'], ['Leck groß', 'Large leak'], ['Leck klein', 'Small leak'],
  ['Schadenstrupp hierher: Lecks dichten, lenzen, Brand löschen, reparieren', 'Send the damage-control party: plug leaks, pump out, fight fire, repair'], ['Schotten schließen: Wasser und Feuer gehen nicht weiter, aber Stationen und Systeme darin fallen aus', 'Seal the bulkheads: water and fire spread no further, but the stations and systems inside are lost'],
  ['Vollgelaufener Anteil der Reserveverdrängung: bei 100 % sinkt das Schiff', 'Flooded share of the reserve buoyancy: at 100 % the ship sinks'], ['SCHNITTZEICHNUNG WIRD AUFGEBAUT …', 'BUILDING THE CUTAWAY …'],
  ['Waffen, Magazin', 'Weapons, magazine'], ['Sonar, Waffen', 'Sonar, weapons'],
  // Depth alarm
  ['OBERGRENZE', 'UPPER LIMIT'], ['UNTERGRENZE', 'LOWER LIMIT'], ['GRUND · WARNUNG', 'BOTTOM · WARNING'], ['GRUND · GEFAHR', 'BOTTOM · DANGER'],
  // Helicopter
  ['Linie quer zur Sichtlinie, 1,3 SM Abstand', 'Line across the line of sight, 1.3 NM apart'], ['LANDUNG', 'LANDING'],
  ['Je Tauchstelle etwa 4–5 min: einschweben, Dom fieren (4,5 m/s), über und unter der gemessenen Schicht pingen, Dom hieven, dann gut 2 sm weiter in Suchrichtung (3 Tauchstellen)', 'About 4–5 min per dip: come to the hover, lower the dome (4.5 m/s), ping above and below the measured layer, raise the dome, then a good 2 nm further along the search direction (3 dips)'],
  // Orders, crew, ranges, analysis
  ['OFFEN', 'OPEN'], ['WAHRHEITSANSICHT · SANDKASTEN', 'TRUTH VIEW · SANDBOX'], ['ALLE KONTAKTE', 'ALL CONTACTS'], ['NUR GEWÄHLTER KONTAKT', 'SELECTED CONTACT ONLY'], ['KLASSENBIBLIOTHEK', 'CLASS LIBRARY'], ['KLASSENBIBLIOTHEK · NUR HINWEIS (WENIGER ALS 2 MARKEN)', 'CLASS LIBRARY · HINT ONLY (FEWER THAN 2 MARKS)'],
  ['NUR GROBE SCHÄTZUNG', 'ROUGH ESTIMATE ONLY'], ['SCHICHT UNBEKANNT', 'LAYER UNKNOWN'], ['REICHWEITE KNAPP', 'RANGE MARGINAL'], ['UNBEGRENZT', 'UNLIMITED'], ['RUHE IM BOOT', 'SILENCE IN THE BOAT'], ['LETZTER STANDORT', 'LAST FIX'], 
  ['MITTEL · REGELMÄSSIG', 'MEDIUM · REGULAR'], ['GEMESSEN', 'MEASURED'], ['ZIEL ?', 'TARGET ?'], ['VERALTET', 'STALE'], ['BESSER 30–60°', 'BETTER 30–60°'], ['NICHT BETRETEN', 'DO NOT ENTER'], ['ABGASSTRAHL · GEFAHR', 'EXHAUST · DANGER'], ['Klasse', 'Class'], ['Seite', 'Side'],
  // Bridge, periscope
  ['Blick nach oben (W)', 'Look up (W)'], ['Blick nach unten (S)', 'Look down (S)'], ['Nacheinander auf jedes sichtbare Flugzeug schwenken und ihm folgen', 'Swing to each aircraft in sight in turn and follow it'], ['Luft', 'Air'],
  ['Fernglas mit Strichplatte (Taste E wechselt die Vergrößerung)', 'Binoculars with reticle (key E changes the magnification)'], ['Vergrößerung 6×, 8×, 10×, 12×', 'Magnification 6×, 8×, 10×, 12×'],
  ['Stabilisierung: das Bild hält gegen Schiffsbewegung und Handzittern still (Taste G)', "Stabilisation: holds the picture still against the ship's motion and shaking hands (key G)"], ['Stabilisierung: das Bild hält gegen Seegang und Bootsbewegung still (Taste G)', "Stabilisation: holds the picture still against the sea and the boat's motion (key G)"],
  ['Vergrößerung 1,5× (Rundblick), 6× und 12× (Beobachten, Entfernung)', 'Magnification 1.5× (all-round look), 6× and 12× (observing, range)'],
  // Sonar, weapons, fire control
  ['Tiefensonar unter die Sprungschicht absenken (nur bis 18 kn)', 'Lower the variable-depth sonar below the layer (only up to 18 kn)'], ['UNTER DER SCHICHT', 'BELOW THE LAYER'], ['ÜBER DER SCHICHT', 'ABOVE THE LAYER'], ['IN DER SCHICHT', 'IN THE LAYER'], ['Luft-/Seeraumradar', 'Air/surface radar'],
  ['Salve aus dem Werfer: sechs Wasserbomben 400–800 m voraus, auf diese Tiefe eingestellt', 'Salvo from the mortar: six depth charges 400–800 m ahead, set to this depth'], ['SALVE AUF TIEFE ▸', 'SALVO AT DEPTH ▸'], ['Rakete', 'Rocket'],
  ['U-Jagd-Rakete auf die letzte Position des gewählten Kontakts (1–9,7 sm)', 'ASW rocket at the last position of the selected contact (1–9.7 nm)'], ['Fächerwinkel zwischen zwei Torpedos', 'Spread angle between two torpedoes'], ['Mast ein', 'Mast down'], ['Einzelping', 'Single ping'],
  ['Kavitationsgrenze auf der jetzigen (und der befohlenen) Tiefe: darüber knistert die Schraube, das Boot ist weit zu hören', 'Cavitation limit at the present (and the ordered) depth: above it the screw crackles and the boat is heard far away'],
  ['Auto-TMA mit der Stadimeter-Entfernung als Anker (höchstens 60 s alt)', 'Auto TMA anchored on the stadimeter range (at most 60 s old)'],
  // Admin
  ['Telefon', 'Phone'], ['Tablet', 'Tablet'], ['Rechner', 'Computer'], ['Mensch–Mensch', 'Human–human'], ['Mensch–KI', 'Human–AI'], ['Mensch', 'Human'], ['Noch keine Daten', 'No data yet'], ['GRAFIKLEISTUNG (ECHTE GERÄTE, 3D-ANSICHTEN)', 'GRAPHICS PERFORMANCE (REAL DEVICES, 3D VIEWS)'],
  ['Gerät', 'Device'], ['Einst.', 'Setting'], ['Gesenkt', 'Lowered'], ['Proben', 'Samples'], ['AUSSTIEGE', 'DROP-OUTS'], ['Lobby vor dem Start verlassen', 'Left the lobby before the start'], ['Partien zu Ende gespielt / verlassen (davon Verbindung weg)', 'Matches played to the end / left (of these, connection lost)'],
  ['Geschafft', 'Completed'], ['Abgebrochen bei Schritt', 'Stopped at step'], ['Zu Ende', 'Finished'], ['Ausstiegsquote', 'Drop-out rate'], ['Gruppe', 'Group'], ['Einsatz', 'Mission'], ['Partien', 'Matches'], ['Siege', 'Wins'], ['Quote', 'Rate'],
  // Debrief: the own picture against the truth
  ['Mein Bild', 'My picture'], ['Was wusstest du, was war wahr', 'What you knew, what was true'],
  ['Was dein Schiff zu diesem Zeitpunkt vom Gegner hielt: Peilungen, Ortungen und deine Klassifizierung neben der wahren Lage', 'What your ship held on the enemy at this moment: bearings, fixes and your classification beside the true picture'],
];

/** Texts that mean two things: the start of the row they stand in decides. */
export const EN_IN_ROW: [string, RegExp, string][] = [['EINGEFAHREN', /^(BESATZUNG|CREW)/, 'WORKED UP']];

export const EN_SCREENS_RULES: [RegExp, string][] = [
  [/^· LÄUFT$/, '· RUNNING'], [/^· AUFNAHME (.+) S$/, '· RECORDING $1 S'], [/^WELLE: BAND (.+) · LIVE (.+) HZ$/, 'SHAFT: TAPE $1 · LIVE $2 HZ'], [/^(.+) VON (.+) LINIEN GLEICH$/, '$1 OF $2 LINES THE SAME'],
  [/^Tiefe von 0 bis (.+) m eingeben$/, 'Enter a depth from 0 to $1 m'],
  [/^⚠ EIGENE IN DER NÄHE · Torpedo wirklich abfeuern\? Kurs (.+)° – nochmal klicken$/, '⚠ FRIENDLIES NEAR · Really fire the torpedo? Course $1° – click again'],
  [/^(.*)Torpedo wirklich abfeuern\? Kurs (.+)° – nochmal klicken$/, '$1Really fire the torpedo? Course $2° – click again'],
  [/^ABSTAND (.+)$/, 'RANGE $1'],
  [/^Kurs · Restlaufzeit \(Brennstoff\) · Zeit bis (.+) nach der eigenen Lösung · gelaufen (.+)$/, 'Course · run time left (fuel) · time to $1 by your own solution · run $2'],
  [/^TEILBILD (.+) MIL · KLASSE FEHLT$/, 'SPLIT IMAGE $1 MIL · CLASS MISSING'], [/^TEILBILD (.+) MIL · (.+)$/, 'SPLIT IMAGE $1 MIL · $2'],
  [/^(.+) · Klick: Reparatur zuerst$/, '@1 · click: repair first'], [/^(.+) · Klick schaltet weiter$/, '@1 · click for the next'], [/^Peillinien: (.+)$/, 'Bearing lines: @1'], [/^(.+) · Klick: (.+)$/, '@1 · click: @2'],
  [/^(.+) in Metern$/, '@1 in metres'], [/^Taste (.+)$/, 'Key $1'], [/^Rohr (\d+)$/, 'Tube $1'], [/^(\d) von (\d)$/, '$1 of $2'], [/^Schnellmeldung senden: (.+)$/, 'Send quick report: @1'],
  // Top bar
  [/^TORPEDO! PEILUNG (.+)° · AUSWEICHEN · TÄUSCHKÖRPER$/, 'TORPEDO! BEARING $1° · EVADE · DECOY'], [/^(.*) ?\(ECHT (.*)$/, '$1(REAL $2'], [/^Uhrzeit (.+?) · (.+)$/, 'Time $1 · @2'], [/^Seegang (\S+)$/, 'Sea state $1'], [/^SG (.*)$/, 'SS $1'], [/^SG$/, 'SS'],
  [/^KI-STUFE (.+)$/, 'AI LEVEL @1'], [/^KI FÜHRT JETZT (.+)$/, 'AI NOW STEERS $1'], [/^KI ([A-ZÄÖÜ].*)$/, 'AI @1'], [/^WOCHENLAGE KW (.+)$/, 'WEEKLY SITUATION WEEK $1'], [/^(ECHTZEIT) · (\d+) MIN AUF SEE$/, '@1 · $2 MIN AT SEA'], [/^SAISON (.+)$/, 'SEASON $1'],
  [/^GESTOPPT: TREFFER$/, 'STOPPED: HIT'], [/^GESTOPPT: (.+)$/i, 'STOPPED: @1'], [/^\(ZÄHLT (.+) %\)$/, '(COUNTS $1 %)'], [/^Gleiche Lage #(.+)$/, 'Same situation #$1'],
  [/^Konvoi-Tonnage(.*)\. Rot: versenkt \((.+) %\), blau: sicher im Zielhafen \((.+) %\)\. Mehr als die Hälfte im Ziel = Sieg, die Hälfte versenkt = Niederlage\. Bei Zeitablauf verliert der Geleitschutz ab 30 % Verlust \(Strich\)\.$/,
    'Convoy tonnage@1. Red: sunk ($2 %), blue: safe in port ($3 %). More than half in port = victory, half sunk = defeat. When time runs out, the escort loses from 30 % losses on (mark).'],
  [/^Konvoi-Tonnage(.*)\. Rot: von uns versenkt \((.+) %\), blau: entkommen \((.+) %\)\. Die Hälfte versenkt = Sieg; kommt mehr als die Hälfte an, ist die Partie verloren\. Bei Zeitablauf reichen 30 % \(Strich\)\.$/,
    'Convoy tonnage@1. Red: sunk by us ($2 %), blue: escaped ($3 %). Half sunk = victory; if more than half arrives, the match is lost. When time runs out, 30 % is enough (mark).'],
  // Helm, depth
  [/^→ (\d+)° STB$/, '→ $1° STBD'], [/^→ (\d+)° BB$/, '→ $1° PORT'], [/^(\d+)° STB$/, '$1° STBD'], [/^(\d+)° BB$/, '$1° PORT'], [/^→ (.*) ZUR\.$/, '→ $1 ASTERN'], [/^KAV AB (.+)$/, 'CAV FROM $1'], [/^KAV ?(\d*)$/, 'CAV $1'], [/^(.+) KN ZURÜCK$/, '$1 KN ASTERN'], [/^(.+) KN VORAUS$/, '$1 KN AHEAD'],
  [/^Sehrohrtiefe (\d+) m$/, 'Periscope depth $1 m'], [/^Auf Sehrohrtiefe \((\d+) m\)$/, 'To periscope depth ($1 m)'], [/^Kavitation ab (.+) (?:kn|KN)? ?auf (.+) m – tiefer liegt die Grenze höher$/, 'Cavitates from $1 kn at $2 m – the limit is higher deeper down'],
  [/^TIEFENBESCHRÄNKUNG (.+) M$/, 'DEPTH LIMIT $1 M'], [/^TAUCHGRENZE EIGENES BOOT · GRUND (.+) M$/, 'DIVING LIMIT · BOTTOM $1 M'], [/^EIGENE TIEFE (.+) M$/, 'OWN DEPTH $1 M'], [/^SPRUNGSCHICHT (.+) M$/, 'LAYER $1 M'], [/^RASTER (.+) SM$/, 'GRID $1 NM'],
  [/^LADUNG VERLANGSAMT · VOLL (.+)$/, 'CHARGE SLOWING · FULL $1'], [/^LADUNG VERLANGSAMT (.+)$/, 'CHARGE SLOWING $1'], [/^LÄDT NICHT · (.+)$/, 'NOT CHARGING · $1'], [/^LÄDT (.+) %\/H · VOLL IN (.+)$/, 'CHARGING $1 %/H · FULL IN $2'], [/^LÄDT (.+) %\/H$/, 'CHARGING $1 %/H'],
  [/^PRESSLUFT (.*)$/, 'HP AIR $1'], [/^SICHTBAR UND PEILBAR$/, 'VISIBLE AND DF-ABLE'], [/^BLÄST AN$/, 'BLOWING'], [/^DRUCKKÖRPER BESCHÄDIGT$/, 'PRESSURE HULL DAMAGED'], [/^(.+) VOR (\S+)$/, '@1 $2 AGO'], [/^VOR (\S+) S$/, '$1 S AGO'], [/^SATELLIT EMPFANG (.+) %$/, 'SATELLITE RECEIVING $1 %'], [/^STERNE (.+) %$/, 'STARS $1 %'], [/^NÄCHSTER SATELLIT IN (.+)$/, 'NEXT SATELLITE IN $1'],
  [/^KURS (\d+°) · (\d+ KN\d*)((?: · .+)?)$/, 'COURSE $1 · $2@3'], [/^KOPPELORT (.+)$/, 'DR POSITION $1'], [/^EMPFANG (.+) %$/, 'COPYING $1 %'],
  // Radio orders, command
  [/^(\d+:\d+) SPÄT GELESEN$/, 'READ $1 LATE'], [/^(\S+) SPÄT GELESEN$/, 'READ $1 LATE'], [/^NOCH (\d+) T (\d+) H$/, '$1 D $2 H LEFT'], [/^NOCH CA\. (.+) S$/, 'ABOUT $1 S LEFT'], [/^NOCH ([\d:,]*)$/, '$1 LEFT'], [/^ALTER (.+)$/, 'AGE $1'], [/^GÜTE (\S+)$/, 'QUALITY $1'],
  [/^(.+)° REL · (.+ SM)$/, '$1° REL · $2'], [/^Auftrag an (.+) · Punkte auf der Karte: Rechtsklick$/, 'Task for $1 · points on the chart: right-click'], [/^ZICKZACK (.+)$/, 'ZIGZAG $1'],
  [/^Zickzack-(?:Plan )?(.+): (.+) · Fortschritt (.+) % der Fahrt \(schwerer zu treffen, langsamer voran\)$/, 'Zigzag plan $1: @2 · progress $3 % of the speed (harder to hit, slower headway)'],
  [/^VORAUS (.+) %$/, 'HEADWAY $1 %'], [/^VORAUS (.+)$/, 'LEAD @1'], [/^NÄCHSTER SCHLAG (.+)$/, 'NEXT ZIG $1'],
  // Contacts and tools
  [/^(.+) AUS DER TMA-LÖSUNG$/, '$1 FROM THE TMA SOLUTION'], [/^DOPPLER NÄHERT SICH (.+) KN$/, 'DOPPLER CLOSING $1 KN'], [/^DOPPLER ENTFERNT SICH (.+) KN$/, 'DOPPLER OPENING $1 KN'], [/^GRUNDTON (.+) HZ$/, 'FUNDAMENTAL $1 HZ'], [/^WELLE (.+) HZ$/, 'SHAFT $1 HZ'], [/^BLATT (.+) HZ$/, 'BLADE $1 HZ'],
  [/^↓ (.+) KN NÄHERT$/, '↓ $1 KN CLOSING'], [/^↑ (.+) KN ENTFERNT$/, '↑ $1 KN OPENING'], [/^(\S+) Peilung (.+)°$/, '$1 bearing $2°'], [/^(\d+) BLATT$/, '$1 BLADES'], [/^EIS (.+)\/10$/, 'ICE $1/10'], [/^UMLAUF (.+) S$/, 'SWEEP $1 S'], [/^FÄHRE (.+)$/, 'FERRY $1'],
  [/^MAUS (.+)$/, 'MOUSE $1'], [/^BLICK (.+)°$/, 'VIEW $1°'], [/^(\d+) IN SICHT$/, '$1 IN SIGHT'], [/^(.+) HOCH$/, '$1 HIGH'], [/^(.+) HÖHE$/, '$1 ALT'], [/^Vergr (.+)$/, 'Mag $1'], [/^(\d+) ABT\.$/, '$1 COMP.'], [/^(.+) % SINKT$/, '$1 % SINKING'], [/^Brand (.+) %$/, 'Fire $1 %'], [/^Schaden (.+) %$/, 'Damage $1 %'],
  // Chart menu
  [/^⚠ EIGENE IN DER NÄHE · (.+)$/, '⚠ FRIENDLIES NEAR · @1'], [/^ZU NAH \((.+) · AB (.+)\)$/, 'TOO CLOSE ($1 · FROM $2)'], [/^ZU WEIT \((.+) · BIS (.+)\)$/, 'TOO FAR ($1 · UP TO $2)'], [/^ZU WEIT \((.+)\)$/, 'TOO FAR ($1)'], [/^U-Jagd-Rakete: (.+)$/, 'ASW rocket: @1'], [/^U-Jagd-Rakete hierher \((.+)\)$/, 'ASW rocket here ($1)'],
  [/^Seeziel-FK: Starter lädt \((.+) s\)$/, 'Anti-ship missile: launcher reloading ($1 s)'], [/^Seeziel-FK: (.+)$/, 'Anti-ship missile: $1'], [/^Seeziel-FK hierher \((.*), noch (.*)\)$/, 'Anti-ship missile here ($1, $2 left)'], [/^Hubschrauber: (.+) Reichweite$/, 'Helicopter: $1 range'], [/^Hubschrauber ▸ \((.+)\)$/, 'Helicopter ▸ ($1)'],
  [/^(.+) \(sofort\)$/, '@1 (at once)'], [/^\(sofort\)$/, '(at once)'], [/^Ziel für die Aufträge hier \((.+)\)$/, 'Target for the tasks here ($1)'], [/^Torpedo hier \((.*)\)$/, 'Torpedo here ($1)'],
  // Air defence, anti-ship missiles
  [/^Luftziel (.+) (\S+) wählen$/, 'Select air target @1 $2'], [/^Flugabwehr: Feuer auf (.+) \((.+) · TREFFER CA\. (.+) %\)$/, 'Air defence: fire at @1 ($2 · HIT ABOUT $3 %)'], [/^Flugabwehr: (.+)$/, 'Air defence: @1'], [/^TREFFER CA\. (.+) %$/, 'HIT ABOUT $1 %'],
  [/^Abfangjäger unterwegs · (.+) min$/, 'Interceptors inbound · $1 min'], [/^Abfangjäger bereit in (.+) min$/, 'Interceptors ready in $1 min'], [/^Abfangjäger anfordern \((.+) Einsätze\)$/, 'Request interceptors ($1 sorties)'], [/^Starter lädt (\d*) s$/, 'Launcher reloading $1 s'],
  [/^Flugkörper an Bord: (.+) · Reichweite (.+) · bis (.+) km Höhe$/, 'Missiles on board: $1 · range $2 · up to $3 km altitude'], [/^FK (\S+)$/, 'MSL $1'], [/^FK (\S+) → (.+)$/, 'MSL $1 → $2'], [/^MINE (.+) · SCHARF IN KÜRZE$/, 'MINE $1 · ARMED SHORTLY'],
  [/^(VERKEHR|KLEINFLZ\.?|AUFKL\.?|SEEAUFKL\.?|HUBSCHR) (.+)$/, '@1 $2'], [/^(\d+) (VERKEHRSFLUGZEUG|KLEINFLUGZEUG|SEEAUFKLÄRER|FERNAUFKLÄRER|HUBSCHRAUBER)$/, '$1 @2'],
  [/^GRUNDMINE BIS (.+) M WASSERTIEFE, ANKERTAUMINE BIS (.+) M\. SCHARF NACH (.+) MIN, TRIFFT JEDES SCHIFF\.$/, 'GROUND MINE IN UP TO $1 M OF WATER, MOORED MINE UP TO $2 M. ARMED AFTER $3 MIN, HITS ANY SHIP.'], [/^(\d+) AN BORD$/, '$1 ABOARD'], [/^(\d+) GELEGT$/, '$1 LAID'],
  // Helicopter
  [/^FLUGKURS LIEGT AN · (\S+) (.+)$/, 'ON FLYING COURSE · @1 $2'], [/^SCHIFF DREHT · FLUGDECK ROT · (\S+) WARTET$/, 'SHIP TURNING · DECK RED · @1 WAITING'], [/^DOM (.+) M$/, 'DOME $1 M'], [/^STARTVORBEREITUNG (.+)$/, 'PREPARING FOR LAUNCH $1'],
  // Threats, ranges, weapons
  [/^VORSCHLAG: (.+)$/, 'PROPOSAL: @1'], [/^TORPEDO (\S+): KURS (\S+), AK, TIEFE (.+) M, TÄUSCHKÖRPER$/, 'TORPEDO $1: COURSE $2, FLANK, DEPTH $3 M, DECOY'],
  [/^HECK ZUM PINGER: KURS (\S+), SCHLEICHFAHRT 4 KN, TIEFE (.+) M HALTEN \(UNTER SCHICHT\)$/, 'STERN TO THE PINGER: COURSE $1, CREEP 4 KN, HOLD DEPTH $2 M (BELOW THE LAYER)'], [/^HECK ZUM PINGER: KURS (\S+), SCHLEICHFAHRT 4 KN, TIEFE (.+) M$/, 'STERN TO THE PINGER: COURSE $1, CREEP 4 KN, DEPTH $2 M'],
  [/^FLUGZEUGRADAR (.+) · MAST EINFAHREN$/, 'AIRCRAFT RADAR $1 · LOWER MAST'], [/^BORDSONAR · TAUCHSONAR · BOJE$/, 'HULL SONAR · DIPPING SONAR · BUOY'], [/^ZULETZT (.+)$/, 'LAST $1'],
  [/^UNTER ([\d.,]+.*)$/, 'UNDER $1'], [/^ÜBER ([\d.,]+.*)$/, 'OVER $1'], [/^ZIEL (.+) ZU NAH$/, 'TARGET $1 TOO CLOSE'], [/^ZIEL (.+) ZU WEIT$/, 'TARGET $1 TOO FAR'], [/^ZIEL (.+) ✓$/, 'TARGET $1 ✓'], [/^ZIEL (\S+)$/, 'TARGET $1'],
  [/^ROT: HIER HÖRT (.+) UNS$/, 'RED: HERE @1 HEARS US'], [/^GRÜN: HIER HÖREN WIR (.+)$/, 'GREEN: HERE WE HEAR @1'], [/^BLASSGRÜN: HIER HÖREN WIR (.+)$/, 'PALE GREEN: HERE WE HEAR @1'],
  [/^(.+) M TIEF$/, '$1 M DEEP'], [/^(.+) M TIEF ((?:UNTER|ÜBER|IN) DER SCHICHT)$/, '$1 M DEEP @2'], [/^(.+) M \(GEMESSEN\)$/, '$1 M (MEASURED)'], [/^(.+) M VORAUS$/, '$1 M AHEAD'], [/^LÄDT (.+) S$/, 'LOADING $1 S'], [/^m \(lang = unter der Sprungschicht\)$/, 'm (long = below the layer)'],
  [/^Draht: höchstens (.+)°\/min Kurswechsel, bis (.+) kn, Torpedo nicht achteraus, sonst reißt er · nach dem Täuschkörper abdrehen und Tiefe wechseln$/, 'Wire: at most $1°/min of turn, up to $2 kn, torpedo not astern, or it breaks · after the decoy turn away and change depth'],
  [/^Kein eigener Torpedo am Draht · der Draht reißt bei schnellen Kurswechseln, über (.+) kn oder wenn der Torpedo achteraus steht$/, 'No own torpedo on the wire · the wire breaks in fast turns, above $1 kn or when the torpedo is astern'],
  [/^GÜTE UNTER (.+) %$/, 'QUALITY BELOW $1 %'], [/^AUF (.+) KN$/, 'TO $1 KN'], [/^AUF (.+) M$/, 'TO $1 M'], [/^FÄCHER (.+)°$/, 'SPREAD $1°'], [/^REICHW\. (.+)$/, 'REACH $1'], [/^(\d+) Torpedos, Fächer gesamt in Grad$/, '$1 torpedoes, whole spread in degrees'], [/^KURSWECHSEL (.+)°$/, 'COURSE CHANGE $1°'], [/^(.+)° \(BESSER 30–60°\)$/, '$1° (BETTER 30–60°)'],
  [/^(\S+) (KIELWASSER|OHNE DRAHT|DRAHT GERISSEN|MARSCH|LÄUFT)$/, '$1 @2'], [/^GELAUFEN (.+)$/, 'RUN $1'], [/^FÄHRT AUS (.+) %$/, 'RAISING $1 %'], [/^FÄHRT EIN (.+) %$/, 'LOWERING $1 %'], [/^OBEN (.+) S$/, 'UP $1 S'],
  // Voice, debrief, campaign, series
  [/^Gedrückt halten zum Sprechen \(Taste (.+)\)\. Jede Sendung kann der Gegner anpeilen\.$/, 'Hold to talk (key $1). The enemy can take a bearing on every transmission.'], [/^(\d+) AUSGEBLENDET$/, '$1 HIDDEN'], [/^(.+)\. Die Tasten wirken auf jeder Station; Feuer und Rakete gehen über den Sicherheitsknopf ihrer Station\.$/, '@1. The keys work on every station; fire and rocket go through the safety button of their station.'],
  [/^NACH DEN REGELN GEHT DIE PARTIE KNAPP AN DEN (.+)$/, 'UNDER THE RULES THE MATCH GOES NARROWLY TO @1'], [/^(.+) KNAPP$/, '@1 NARROWLY'], [/^(.+): (U-Jagd-Rakete|Wasserbombe|Sonarboje)$/, '$1: @2'], [/^PARTIE ZU ENDE · (.+)$/, 'MATCH OVER · @1'], [/^RUMPF (.+)$/, 'HULL $1'],
  [/^(LÄUFT|FERTIG) (.+\/.+)$/, '@1 $2'], [/^BUG ×(.+)$/, 'BOW ×$1'], [/^GITTER (.+) M$/, 'GRID $1 M'], [/^von (.+)$/, 'from $1'], [/^bis (\S+)$/, 'to $1'], [/^KONVOI (\d+) FRACHTER$/, 'CONVOY $1 MERCHANTS'], [/^(.+) SPIELER$/, '$1 PLAYERS'], [/^(\d+)–(\d+) Partien$/, '$1–$2 matches'],
  [/^BALANCE AUS ECHTEN PARTIEN · (.+) MENSCH–MENSCH · (.+) MENSCH–KI · (.+) NUR KI \(NICHT GEZÄHLT\)$/, 'BALANCE FROM REAL MATCHES · $1 HUMAN–HUMAN · $2 HUMAN–AI · $3 AI ONLY (NOT COUNTED)'],
];
