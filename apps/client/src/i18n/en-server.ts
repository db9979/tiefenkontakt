/** English for what the server and the shared simulation report: briefing, alerts, refusals, radio calls, photos. */
export const EN_SERVER: [string, string][] = [
  // Launch cycles (shared/weapons.ts)
  ['Raketenwerfer', 'Rocket launcher'], ['Täuschkörperausstoß', 'Decoy ejector'],
  // Refusals: air defence, anti-ship missiles, mines, boat, orders
  ['Keine Flugabwehrraketen an Bord', 'No surface-to-air missiles aboard'], ['Flugabwehrmagazin leer', 'SAM magazine empty'], ['Kein Radarziel · Ziel nicht erfasst', 'No radar target · target not acquired'],
  ['Radar einschalten: Feuerleitung braucht eine Radarspur', 'Switch on the radar: fire control needs a radar track'], ['Ziel nicht feindlich', 'Target not hostile'], ['Ziel nicht bekämpfbar', 'Target cannot be engaged'],
  ['Ziel zu nah', 'Target too close'], ['Ziel zu hoch', 'Target too high'], ['Ziel zu tief', 'Target too low'], ['Starter lädt nach', 'Launcher reloading'], ['Alle Feuerleitkanäle belegt', 'All fire-control channels busy'],
  ['Kein Abfangjäger verfügbar', 'No interceptor available'], ['Abfangjäger bereits im Einsatz', 'Interceptors already on task'], ['Keine Abfangjäger mehr verfügbar', 'No more interceptors available'], ['Kein feindliches Luftziel gemeldet', 'No hostile air target reported'],
  ['Keine Seezielflugkörper an Bord', 'No anti-ship missiles aboard'], ['Waffen gesperrt', 'Weapons tight'], ['Starter leer', 'Launcher empty'],
  ['Nur U-Boote legen Minen', 'Only submarines lay mines'], ['Keine Minen an Bord', 'No mines aboard'], ['Waffen gesperrt: Fühlung halten, nicht schießen', 'Weapons tight: hold contact, do not fire'],
  ['Wasser zu flach', 'Water too shallow'], ['Rohr wird noch klargemacht', 'Tube still being made ready'], ['Kein Rohr', 'No tube'], ['Nur für U-Boote', 'Submarines only'], ['Nur für Diesel-U-Boote', 'Diesel submarines only'],
  ['Anblasen läuft schon', 'Already blowing tanks'], ['Keine Pressluft mehr', 'No high-pressure air left'], ['Schnorchelventil klemmt noch', 'Snorkel valve still jammed'], ['Kein Tiefensonar (VDS) an Bord', 'No variable-depth sonar (VDS) aboard'],
  ['Schleppsonar verloren · Ersatz wird klargemacht', 'Towed array lost · spare being rigged'], ['Draht gerissen', 'Wire broken'],
  ['Kein solcher Befehl', 'No such order'], ['Dieser Befehl braucht keine Ausführung', 'This order needs no execution'], ['Befehl ist bereits ausgeführt', 'Order already carried out'], ['Kein Konvoi', 'No convoy'],
  ['Station: Punkt oder Peilung und Abstand angeben', 'Station: give a point, or bearing and distance'], ['Wende: Seite angeben', 'Turn: give the side'], ['Fahrt: Änderung angeben', 'Speed: give the change'],
  // Refusals: lobby, account, sandbox, voice, photos
  ['Unbekanntes Seegebiet', 'Unknown sea area'], ['unbekanntes Seegebiet', 'unknown sea area'], ['Unbekannte Mission', 'Unknown mission'], ['Zu viele Befehle, kurz warten', 'Too many orders, wait a moment'], ['Unbekannte Saison', 'Unknown season'],
  ['Der Server ist gerade ausgelastet, versuch es gleich noch einmal', 'The server is busy right now, try again in a moment'], ['Nur ein gemischter Platz je Team', 'Only one mixed place per team'], ['Keine weitere Mission', 'No further mission'],
  ['Einsatz abgebrochen', 'Mission aborted'], ['Keine Aufzeichnung', 'No recording'], ['Nicht erlaubt', 'Not allowed'], ['Ungültige Kennung', 'Invalid ID'],
  ['Sandkasten läuft noch nicht', 'Sandbox is not running yet'], ['Klasse fehlt', 'Class missing'],
  ['Sprechfunk nur in einer laufenden Partie', 'Voice radio only during a running match'], ['Nicht in dieser Partie', 'Not in this match'], ['Sprechfunk ist aus', 'Voice radio is off'], ['Kein Schiff', 'No ship'], ['Schiff verloren', 'Ship lost'], ['Kein Funk', 'No radio'],
  ['Sehrohr ist nicht ausgefahren', 'Periscope is not raised'], ['Unbrauchbar: kein Ziel im Bild', 'Useless: no target in the picture'],
  ['Gute Aufnahme', 'Good photo'], ['Brauchbare Aufnahme', 'Usable photo'], ['Schwache Aufnahme', 'Weak photo'], ['Unbrauchbar', 'Useless'],
  ['Ziel zu klein', 'target too small'], ['am Bildrand', 'at the edge of the picture'], ['angeschnitten', 'cut off'], ['schlechte Sicht', 'poor visibility'], ['Mast zu lange oben', 'mast up too long'],
  ['Bug voraus', 'bow on'], ['Bug schräg', 'on the bow'], ['querab', 'beam on'], ['achterlich schräg', 'on the quarter'], ['von achtern', 'stern on'],
  ['Torpedo im Wasser', 'Torpedo in the water'],
  // Match names and states
  ['Gegen die KI', 'Against the AI'], ['Live, verzögert', 'Live, delayed'], ['nicht beendet', 'not finished'], ['Zeit abgelaufen', 'Time up'],
  // Briefing
  ['Keine Sprungschicht: das Wasser ist bis zum Grund durchmischt, unter der Schicht verstecken geht nicht', 'No layer: the water is mixed to the bottom, there is no hiding below it'],
  ['Minen: Wo die Eskorte patrouilliert, sperren ein paar Minen ihr Fahrwasser (Feuerleitung, bis 300 m Wassertiefe)', 'Mines: a few mines block the escort where it patrols (fire control, in up to 300 m of water)'],
  ['BT werfen, dann VDS unter die Schicht absenken und Schleppsonar ausbringen', 'Drop a BT, then lower the VDS below the layer and stream the towed array'],
  ['Zwischen U-Boot-Richtung und Konvoi bleiben (unter 18 kn), Kontakte klassifizieren', 'Stay between the submarine threat and the convoy (below 18 kn), classify contacts'],
  ['Entfernung per Ping (im Flachwasser LFM) oder Kreuzpeilung, dann U-Jagd-Rakete', 'Range by ping (LFM in shallow water) or cross-bearing, then ASW rocket'],
  ['Schleppsonar ausbringen und die Flanke des Konvois sichern', 'Stream the towed array and cover the flank of the convoy'], ['Kontakte klassifizieren und über Datalink an die Fregatte melden', 'Classify contacts and report them to the frigate by datalink'],
  ['Entfernung per Ping oder Kreuzpeilung, dann U-Jagd-Rakete oder Wasserbomben', 'Range by ping or cross-bearing, then ASW rocket or depth charges'],
  ['draufgängerisch', 'reckless'], ['ein schlauer Fuchs', 'a sly fox'], ['ein verbissener Jäger', 'a dogged hunter'], ['vorsichtig', 'cautious'],
  // Alerts
  ['SEEZIELFLUGKÖRPER AB · STARTER LÄDT NACH', 'ANTI-SHIP MISSILE AWAY · LAUNCHER RELOADING'], ['TRANSIENT · RAKETENSTART ÜBER WASSER', 'TRANSIENT · MISSILE LAUNCH ABOVE WATER'], ['TRANSIENT · ECHOLOTIMPULS (U-BOOT LOTET)', 'TRANSIENT · ECHO SOUNDER PULSE (SUBMARINE SOUNDING)'],
  ['RAKETENSTART ÜBER WASSER', 'MISSILE LAUNCH ABOVE WATER'], ['ECHOLOTIMPULS (U-BOOT LOTET)', 'ECHO SOUNDER PULSE (SUBMARINE SOUNDING)'],
  ['SEHROHR', 'PERISCOPE'], ['SCHNORCHEL', 'SNORKEL'], ['U-BOOT AUFGETAUCHT', 'SUBMARINE SURFACED'], ['AUFGETAUCHT', 'SURFACED'], ['FLUGABWEHR', 'AIR DEFENCE'],
  ['BOLZEN ABGESCHERT · WASSEREINBRUCH', 'BOLTS SHEARED · FLOODING'], ['DICHTUNG VERSAGT · STARKER WASSEREINBRUCH', 'SEAL FAILED · HEAVY FLOODING'], ['RISS IM DRUCKKÖRPER', 'CRACK IN THE PRESSURE HULL'],
  ['ELF-RUF: FUNKSPRUCH DER FÜHRUNG IN 2 MIN · AUF EMPFANGSTIEFE GEHEN (25 M ODER SCHLEPPANTENNE)', 'ELF CALL: SIGNAL FROM COMMAND IN 2 MIN · GO TO COPYING DEPTH (25 M OR BUOY ANTENNA)'],
  ['LANDPEILUNG', 'LAND BEARING'], ['SATELLIT', 'SATELLITE'], ['STERNE', 'STARS'], ['ECHOLOT', 'ECHO SOUNDER'], ['LAND', 'LAND'],
  ['UNTERWASSERDETONATION', 'UNDERWATER EXPLOSION'], ['WASSERBOMBENDETONATION', 'DEPTH-CHARGE EXPLOSION'], ['AUF GRUND GELAUFEN', 'RAN AGROUND'], ['Gezeitenstrom im Loch.', 'Tidal stream in the loch.'], ['Gezeitenstrom im Firth.', 'Tidal stream in the firth.'],
  ['quer zur Enge patrouillieren', 'patrol across the narrows'], ['das Gebiet absuchen', 'search the area'],
  // Compartments (shared/compartments.ts)
  ['Bugraum', 'Bow room'], ['Reaktorraum', 'Reactor room'], ['Maschinenraum', 'Engine room'], ['Heckraum', 'Stern room'], ['Wohnraum', 'Accommodation'], ['Bug-/Torpedoraum', 'Bow/torpedo room'], ['Vorschiff', 'Fore section'], ['Magazin', 'Magazine'],
  ['Brücke/OPZ', 'Bridge/CIC'], ['Hangar/Achterschiff', 'Hangar/aft section'], ['Achterschiff', 'Aft section'], ['Achterschiff/VDS', 'Aft section/VDS'], ['Laderaum 1', 'Hold 1'], ['Laderaum 2', 'Hold 2'], ['Rumpf', 'Hull'],
  ['IM BUGRAUM', 'IN THE BOW ROOM'], ['IM TORPEDORAUM', 'IN THE TORPEDO ROOM'], ['IN DER ZENTRALE', 'IN THE CONTROL ROOM'], ['IM REAKTORRAUM', 'IN THE REACTOR ROOM'], ['IM MASCHINENRAUM', 'IN THE ENGINE ROOM'], ['IM HECKRAUM', 'IN THE STERN ROOM'],
  ['IM WOHNRAUM', 'IN THE ACCOMMODATION'], ['IM BUG-/TORPEDORAUM', 'IN THE BOW/TORPEDO ROOM'], ['IM VORSCHIFF', 'IN THE FORE SECTION'], ['IM MAGAZIN', 'IN THE MAGAZINE'], ['IN DER OPZ', 'IN THE CIC'], ['IN DER MASCHINE', 'IN THE ENGINE ROOM'],
  ['IM ACHTERSCHIFF', 'IN THE AFT SECTION'], ['IM LADERAUM 1', 'IN HOLD 1'], ['IM LADERAUM 2', 'IN HOLD 2'], ['IM RUMPF', 'IN THE HULL'],
  // Radar emitters (shared/emitters.ts)
  ['KLEINFAHRZEUG', 'SMALL CRAFT'], ['SEEAUFKLÄRER', 'PATROL AIRCRAFT'], ['FERNAUFKLÄRER', 'LONG-RANGE RECONNAISSANCE AIRCRAFT'], ['kurze Pulse, wenige Umläufe', 'short pulses, few sweeps'], ['kurze Pulse, Sektorabtastung', 'short pulses, sector scan'],
  ['OBERFLÄCHENSUCHE', 'SURFACE SEARCH'], ['LUFTSUCHE', 'AIR SEARCH'], ['FEUERLEITUNG', 'FIRE CONTROL'], ['FLUGZEUGRADAR', 'AIRCRAFT RADAR'], ['SCHWACH', 'WEAK'], ['STEIGEND', 'RISING'],
  ['Hohes, sirrendes Heulen, schnell lauter werdend; 9–11 Flügel, sehr hohe Drehzahl.', 'High, whirring whine, quickly getting louder; 9–11 blades, very high shaft rate.'],
];

/** Why the fast-forward stopped; the top bar shows them in capitals. */
const STOPS: [string, string][] = [
  ['Torpedoalarm', 'Torpedo alarm'], ['Ortungsimpuls', 'Active ping'], ['Treffer', 'Hit'], ['Schiff gesunken', 'Ship sunk'], ['Radarwarnung', 'Radar warning'], ['Sichtung', 'Sighting'], ['Meldung aus dem Boot', 'Report from the boat'],
  ['Geräusch', 'Noise'], ['Aufschlag', 'Splash'], ['FLASH-Befehl', 'FLASH order'], ['Neuer Mitspieler an Bord', 'New player aboard'], ['Kein eigenes Schiff mehr', 'No own ship left'], ['Ausbildungsschritt erledigt', 'Training step done'],
  ['Ereignis', 'Event'], ['Neuer Kontakt', 'New contact'],
];
export const EN_STOPS: [string, string][] = [...STOPS, ...STOPS.map(([de, en]): [string, string] => [de.toUpperCase(), en.toUpperCase()])];

/** Place names inside damage reports: "WASSEREINBRUCH IM BUGRAUM". */
const PLACE = '(IM .+|IN DER .+)';

export const EN_SERVER_RULES: [RegExp, string][] = [
  // Refusals with numbers
  [/^Ziel außer Reichweite \(max\. (.+)\)$/, 'Target out of range (max. $1)'], [/^Abfangjäger wieder bereit in (.+) min$/, 'Interceptors ready again in $1 min'], [/^Starter lädt nach · (.+) s$/, 'Launcher reloading · $1 s'],
  [/^Ziel zu nah · mindestens (.+)$/, 'Target too close · at least @1'], [/^Ziel zu weit · höchstens (.+)$/, 'Target too far · at most @1'],
  [/^Minen nur bis (.+) kn legen$/, 'Lay mines only up to $1 kn'], [/^Wasser zu tief für Minen \((.+) m, max\. (.+) m\)$/, 'Water too deep for mines ($1 m, max. $2 m)'], [/^Erst unter (.+) kn$/, 'Only below $1 kn'],
  [/^Film voll \((.+) Aufnahmen\)$/, 'Film full ($1 photos)'], [/^Höchstens (.+) Ziele im Sandkasten$/, 'At most $1 targets in the sandbox'], [/^Ziel (\d+) \((.+)\)$/, 'Target $1 (@2)'],
  // Match names
  [/^Wochenlage (?:KW )?(.+)$/, 'Weekly situation $1'], [/^Ausbildung: (.+)$/, 'Training: @1'], [/^PARTIE „(Ausbildung: .+|Wochenlage .+|Kampagne: .+|Gegen die KI|Schnelles Spiel)“$/, 'MATCH “@1”'],
  // Tooltip of a line in the log: time and message (which may hold a " · ")
  [/^(T\+[\d:]+) ((?:[^·]|·)+)$/, '$1 @2'], [/^Beendet: (.+)$/, 'Finished: @1'], [/^Gast-(.+)$/, 'Guest-$1'], [/^Gegner: KI (.+) \(verstärkt während der langen Werftliegezeit\)$/, 'Enemy: AI @1 (reinforced during the long dockyard time)'],
  [/^Gegner: KI (.+)$/, 'Enemy: AI @1'], [/^Kielwassertorpedos: (.+) von (.+)$/, 'Wake homers: $1 of $2'],
  // Briefing: what is known
  [/^Gegner zuletzt gemeldet: etwa Peilung (.+)°, (.+)$/, 'Enemy last reported: about bearing $1°, @2'], [/^Aufklärung: Ankerplatz etwa Peilung (.+)°, (.+) \(ungenau\)$/, 'Intelligence: anchorage about bearing $1°, @2 (imprecise)'],
  [/^Aufklärung: Konvoi etwa Peilung (.+)°, (.+) \(ungenau\)$/, 'Intelligence: convoy about bearing $1°, @2 (imprecise)'], [/^Ankerplatz: Peilung (.+)°, (.+), (\d+) Frachter$/, 'Anchorage: bearing $1°, @2, $3 merchants'],
  [/^Konvoi: Peilung (.+)°, (.+), (\d+) Frachter$/, 'Convoy: bearing $1°, @2, $3 merchants'],
  [/^Bedrohung: 1 U-Boot, (.+)$/, 'Threat: 1 submarine, @1'], [/^Bedrohung: (\d+) U-Boote?, (.+)$/, 'Threat: $1 submarines, @2'],
  [/^vermutlich voraus des Konvois$/, 'probably ahead of the convoy'], [/^vermutlich im Anlauf auf die Enge$/, 'probably closing on the narrows'], [/^Standort unbekannt$/, 'position unknown'],
  [/^Feindlagebild: Der gegnerische Kommandant (.+) gilt als (.+)$/, 'Enemy picture: the opposing commander $1 is said to be @2'],
  [/^Tiefenkontakt · Wiederholung: (.+) siegt$/, 'Tiefenkontakt · Replay: @1 wins'], [/^(.+) · (\S+) min · mit (.+)$/, '@1 · $2 min · with $3'],
  // The photo report: "Gute Aufnahme: FREGATTE querab, 3,2 km (am Bildrand, Mast 34 s oben)"
  [/^((?:Gute|Brauchbare|Schwache) Aufnahme|Unbrauchbar): (.+) (Bug voraus|Bug schräg|querab|achterlich schräg|von achtern), ([\d,]+ km) \((.+)\)$/, '@1: @2 @3, $4 (@5)'],
  [/^((?:Gute|Brauchbare|Schwache) Aufnahme|Unbrauchbar): (.+) (Bug voraus|Bug schräg|querab|achterlich schräg|von achtern), ([\d,]+ km)$/, '@1: @2 @3, $4'],
  [/^((?:am Bildrand|angeschnitten|Ziel zu klein|schlechte Sicht|Mast \d+ s oben)), (.+)$/, '@1, @2'], [/^Mast (.+) s oben$/, 'mast up $1 s'],
  [/^Durch die Enge nach (.+)en durchbrechen: ein Boot muss das (.+)ende erreichen\.$/, 'Break through the narrows to the @1: one boat must reach the @2 end.'], [/^Die Enge halten: kein U-Boot darf nach (.+)en durch\.$/, 'Hold the narrows: no submarine may get through to the @1.'],
  [/^Batterie bei (.+) %: bei 4 kn etwa (.+) h getaucht, bei 10 kn etwa (.+) h; Schnorcheln lädt, über 70 % langsamer$/, 'Battery at $1 %: about $2 h submerged at 4 kn, about $3 h at 10 kn; snorkelling charges, more slowly above 70 %'],
  [/^Schleppsonar ausbringen und (.+)$/, 'Stream the towed array and @1'],
  // Alerts
  [/^FLUGKÖRPERWARNUNG · SEEZIELFLUGKÖRPER STARTET PEILUNG (.+)° · RADAR AN FÜR ABWEHR · DÜPPEL KLAR$/, 'MISSILE WARNING · ANTI-SHIP MISSILE LAUNCHED BEARING $1° · RADAR ON FOR DEFENCE · CHAFF READY'], [/^FLUGKÖRPERWARNUNG · SEEZIELFLUGKÖRPER STARTET PEILUNG (.+)° · DÜPPEL KLAR$/, 'MISSILE WARNING · ANTI-SHIP MISSILE LAUNCHED BEARING $1° · CHAFF READY'],
  [/^FLUGKÖRPERWARNUNG · SEEZIELFLUGKÖRPER STARTET PEILUNG (.+)° · RADAR AN FÜR ABWEHR$/, 'MISSILE WARNING · ANTI-SHIP MISSILE LAUNCHED BEARING $1° · RADAR ON FOR DEFENCE'], [/^FLUGKÖRPERWARNUNG · SEEZIELFLUGKÖRPER STARTET PEILUNG (.+)°$/, 'MISSILE WARNING · ANTI-SHIP MISSILE LAUNCHED BEARING $1°'],
  [/^MINENWARNUNG · MINE PEILUNG (.+)° · (.+)$/, 'MINE WARNING · MINE BEARING $1° · $2'],
  [/^FLUGABWEHR · FLUGKÖRPER ABGEFEUERT · ZIEL PEILUNG (.+)°$/, 'AIR DEFENCE · MISSILE FIRED · TARGET BEARING $1°'], [/^AUSGUCK · RAKETENSTART PEILUNG (.+)° · FLUGABWEHR$/, 'LOOKOUT · MISSILE LAUNCH BEARING $1° · AIR DEFENCE'],
  [/^FLUGABWEHR · ZIEL ABGESCHOSSEN · (.+)$/, 'AIR DEFENCE · TARGET SHOT DOWN · $1'], [/^FLUGABWEHR · ZIEL ABGESCHOSSEN$/, 'AIR DEFENCE · TARGET SHOT DOWN'],
  [/^ABFANGJÄGER ANGEFORDERT VON (.+) · ANKUNFT IN CA\. (.+) MIN$/, 'INTERCEPTORS REQUESTED BY $1 · ARRIVING IN ABOUT $2 MIN'], [/^ABFANGJÄGER ANGEFORDERT · ANKUNFT IN CA\. (.+) MIN$/, 'INTERCEPTORS REQUESTED · ARRIVING IN ABOUT $1 MIN'],
  [/^Zu tief für den Start · höchstens (.+) m$/, 'Too deep to launch · at most $1 m'],
  [/^FÜHRUNG · AUFKLÄRUNGSTRAWLER MELDET: KONVOI PEILUNG (.+)° · CA\. (.+) KM · KURS (.+)° · (.+) KN$/, 'COMMAND · INTELLIGENCE TRAWLER REPORTS: CONVOY BEARING $1° · ABOUT $2 KM · COURSE $3° · $4 KN'],
  [/^FÜHRUNG · LUFTAUFKLÄRUNG: KONVOI PEILUNG (.+)° · CA\. (.+) KM · KURS (.+)° · (.+) KN$/, 'COMMAND · AIR RECONNAISSANCE: CONVOY BEARING $1° · ABOUT $2 KM · COURSE $3° · $4 KN'],
  [/^AUSGUCK · (SEHROHR|SCHNORCHEL|U-BOOT AUFGETAUCHT|LEUCHTSPUR IM WASSER) PEILUNG (.+)° · CA\. (.+)$/, 'LOOKOUT · @1 BEARING $2° · ABOUT $3'],
  [/^(SEEAUFKLÄRER|BORDHUBSCHRAUBER) · RADARKONTAKT U-BOOT AUFGETAUCHT · PLANQUADRAT (.+)$/, '@1 · RADAR CONTACT SURFACED SUBMARINE · GRID $2'],
  [/^(SEEAUFKLÄRER|BORDHUBSCHRAUBER) · RADARKONTAKT (.+) · PLANQUADRAT (.+)$/, '@1 · RADAR CONTACT @2 · GRID $3'], [/^BORDHUBSCHRAUBER$/, 'HELICOPTER'],
  [/^(.+) · UNTER TESTTIEFE$/, '@1 · BELOW TEST DEPTH'], [/^(\S+)\? \((.+)\)$/, '@1? (@2)'],
  [new RegExp(`^WASSEREINBRUCH ${PLACE}$`), 'FLOODING @1'], [new RegExp(`^FEUER ${PLACE}$`), 'FIRE @1'], [new RegExp(`^FEUER GELÖSCHT ${PLACE}$`), 'FIRE OUT @1'], [new RegExp(`^MUNITION DETONIERT ${PLACE}$`), 'AMMUNITION EXPLODED @1'], [new RegExp(`^LECK ABGEDICHTET ${PLACE}$`), 'LEAK PLUGGED @1'],
  [/^FÜHRUNG: EIGENER GELEITZUG PEILUNG (.+)°, CA\. (.+) SM, KURS (.+)°, (.+) KN\. STATION 4 SM VORAUS HALTEN, WÖLFE VOR DEM KONVOI STELLEN\. SPERRGEBIET 4 KM UM SIE\.$/, 'COMMAND: OWN CONVOY BEARING $1°, ABOUT $2 NM, COURSE $3°, $4 KN. HOLD STATION 4 NM AHEAD, BRING THE WOLVES TO BATTLE BEFORE THEY REACH THE CONVOY. RESTRICTED AREA 4 KM AROUND YOU.'],
  [/^FÜHRUNG: KONVOI (.+) FRACHTER, PEILUNG (.+)°, CA\. (.+) SM, KURS (.+)°, (.+) KN\. (.+) GELEITSCHIFFE\.$/, 'COMMAND: CONVOY $1 MERCHANTS, BEARING $2°, ABOUT $3 NM, COURSE $4°, $5 KN. $6 ESCORTS.'],
  [/^Sperrgebiet: eigenes U-Boot (.+) innerhalb (.+)$/, 'Restricted area: own submarine $1 within @2'], [/^EIGENE IN DER NÄHE · (.+)$/, 'FRIENDLIES NEAR · @1'],
  // The navigator
  [/^STANDORT DURCH (.+) · ± (.+)$/, 'FIX BY @1 · ± @2'], [/^ECHOLOT: (.+) M UNTER KIEL · KEINE SEEKARTE ZUM VERGLEICH$/, 'ECHO SOUNDER: $1 M UNDER KEEL · NO CHART TO COMPARE'], [/^(.+) M UNTER KIEL$/, '$1 M UNDER KEEL'],
  [/^ECHOLOT: (.+) · GRUND ZU FLACH GENEIGT, STANDORT UNVERÄNDERT$/, 'ECHO SOUNDER: @1 · BOTTOM TOO FLAT, POSITION UNCHANGED'], [/^ECHOLOT: (.+) · KAUM HILFE, STANDORT ± (.+)$/, 'ECHO SOUNDER: @1 · LITTLE HELP, POSITION ± $2'],
  [/^ECHOLOT: (.+) · STANDORT NACH SEEKARTE ± (.+)$/, 'ECHO SOUNDER: @1 · POSITION FROM THE CHART ± $2'],
  [/^Navigator: zu wenig Wasser unter dem Kiel in ([\d,]+) km(.*)$/, 'Navigator: too little water under the keel in $1 km@2'], [/^Navigator: Untiefe voraus in ([\d,]+ SM)(.*)$/, 'Navigator: shoal ahead in $1@2'],
  [/^ \(Ruder liegt schon\)$/, ' (rudder already over)'], [/^\(Ruder liegt schon\)$/, '(rudder already over)'], [/^ ?– Kurs ändern!$/, ' – change course!'],
  // FLASH orders (shared/orders.ts)
  [/^KONVOI BIS (.+) ANGREIFEN$/, 'ATTACK THE CONVOY BY $1'], [/^FEINDMELDUNG BIS (.+) ABSETZEN$/, 'SEND AN ENEMY REPORT BY $1'], [/^AUF SEHROHRTIEFE GEHEN UND BIS (.+) LAGEBERICHT SENDEN$/, 'GO TO PERISCOPE DEPTH AND SEND A SITREP BY $1'],
  [/^GEBIET UM PLANQUADRAT (.+) \((.+) KM\) BIS (.+) RÄUMEN$/, 'CLEAR THE AREA AROUND GRID $1 ($2 KM) BY $3'], [/^SEKTOR UM PLANQUADRAT (.+) \((.+ SM)\) BIS (.+) ABSUCHEN$/, 'SEARCH THE SECTOR AROUND GRID $1 ($2) BY $3'],
  [/^KONVOI BIS (.+) AUF KURS (.+) DREHEN$/, 'TURN THE CONVOY TO $2 BY $1'], [/^FUNKSTILLE BIS (.+)$/, 'RADIO SILENCE UNTIL $1'],
  // Launch cycles (shared/weapons.ts)
  [/^Düppelwerfer lädt nach, noch (\d+) s$/, 'Chaff launcher reloading, $1 s to go'],
  [/^(.+) lädt nach, noch (\d+) s$/, '@1 reloading, $2 s to go'],
  // Range prediction (shared/range-predict.ts)
  [/^HÖRT (.+) BIS ~(.+) KM$/, 'HEARS @1 TO ~$2 KM'], [/^HÖRT (.+?) BIS ~(\d+) SM JE NACH TIEFE$/, 'HEARS @1 TO ~$2 NM BY DEPTH'], [/^HÖRT (.+) (\d+–\d+|\S+) SM JE NACH TIEFE$/, 'HEARS @1 $2 NM BY DEPTH'], [/^BIS ~(.+)$/, 'TO ~$1'],
  // Recognition sheet
  [/^drahtgelenkt bis (.+)$/, 'wire-guided up to $1'], [/^bis (.+) Höhe$/, 'up to $1 altitude'], [/^ab ([\d,]+.*)$/, 'from $1'], [/^Tauchsonar (.+)$/, 'dipping sonar $1'], [/^U-Boot-Mast bis (.+)$/, 'submarine mast up to $1'],
  // Castaways, bubble screen
  [/^SCHIFFBRÜCHIGE VON (.+) · (.+) MENSCHEN IN BOOTEN UND IM WASSER$/, 'CASTAWAYS FROM @1 · $2 PEOPLE IN BOATS AND IN THE WATER'],
  [/^NEHMEN SCHIFFBRÜCHIGE AUF · (.+) MENSCHEN · GESTOPPT LIEGEN BLEIBEN$/, 'TAKING CASTAWAYS ABOARD · $1 PEOPLE · STAY STOPPED'],
  [/^ALLE AN BORD · (.+) SCHIFFBRÜCHIGE GERETTET$/, 'ALL ABOARD · $1 CASTAWAYS RESCUED'], [/^Kein Blasenschleier an Bord$/, 'No bubble screen aboard'],
];

/**
 * Radio calls the game itself sends (AI ships, quick reports, orders to the convoy), as whole
 * messages. What players type is left alone.
 */
export const EN_RADIO_RULES: [RegExp, string][] = [
  [/^Feindmeldung: Geleitschiff in Sicht$/, 'Enemy report: escort in sight'], [/^Konvoi Peilung (.+)$/, 'Convoy bearing $1'], [/^Lagebericht: Boot einsatzbereit$/, 'Sitrep: boat ready for action'],
  [/^(Konvoi gesichtet|Greife an|Werde gejagt|Kontakt|Torpedo im Wasser|Suche Sektor)$/, '@1'], [/^(Konvoi gesichtet|Greife an|Werde gejagt|Kontakt|Torpedo im Wasser|Suche Sektor) · (\S+) Peilung (.+)°$/, '@1 · $2 bearing $3°'],
  [/^Position (\S+) \/ (\S+) km, Kurs (.+)°$/, 'Position $1 / $2 km, course $3°'],
  [/^HALTE KONTAKT · DATUM (.+) · AKTIV$/, 'HOLDING CONTACT · DATUM $1 · ACTIVE'], [/^ÜBERNEHME ANGRIFF · DATUM (.+) · LAUTLOS$/, 'TAKING THE ATTACK · DATUM $1 · SILENT'], [/^VERFOLGE U-BOOT-KONTAKT$/, 'PROSECUTING SUBMARINE CONTACT'], [/^VERFOLGE U-BOOT-KONTAKT · DATUM (.+)$/, 'PROSECUTING SUBMARINE CONTACT · DATUM $1'],
  [/^DATUM (.+) NICHT ERREICHT · ZURÜCK IN DIE SICHERUNG$/, 'DATUM $1 NOT REACHED · BACK TO THE SCREEN'],
  [/^DATUM (.+) ABGESUCHT · ZURÜCK IN DIE SICHERUNG$/, 'DATUM $1 SEARCHED · BACK TO THE SCREEN'],
  [/^AN KOMMODORE: MINENSPERRE PASSIERT · ZURÜCK AUF DIE ROUTE$/, 'TO COMMODORE: MINEFIELD PASSED · BACK ONTO THE ROUTE'], [/^AN KOMMODORE: MINENSPERRE VORAUS · AUSWEICHEN (.+ SM) STB$/, 'TO COMMODORE: MINEFIELD AHEAD · DIVERT $1 TO STARBOARD'],
  [/^AN KOMMODORE: MINENSPERRE VORAUS · AUSWEICHEN (.+ SM) BB$/, 'TO COMMODORE: MINEFIELD AHEAD · DIVERT $1 TO PORT'],
  [/^KONVOI · NOTWENDE 45° BACKBORD · (.+) MIN$/, 'CONVOY · EMERGENCY TURN 45° PORT · $1 MIN'], [/^KONVOI · NOTWENDE 45° STEUERBORD · (.+) MIN$/, 'CONVOY · EMERGENCY TURN 45° STARBOARD · $1 MIN'],
  [/^KONVOI · ZICKZACK PLAN (.+)$/, 'CONVOY · ZIGZAG PLAN $1'], [/^KONVOI · ZURÜCK AUF DIE ROUTE$/, 'CONVOY · BACK ONTO THE ROUTE'], [/^KONVOI · NEUER KURS (.+)$/, 'CONVOY · NEW COURSE $1'],
];
