import { figBaffles, figConvoy, figCz, figLayer, figNato, figSonarEq, figTowed } from './figures.js';

/** Handbook chapters 1–4: the game, getting started, the sea and its sound, symbols. */

const fig = (svg: string, cap: string) => `<figure>${svg}<figcaption>${cap}</figcaption></figure>`;
const shot = (file: string, cap: string) => `<figure class="ui"><img src="img/${file}" alt=""><figcaption>${cap}</figcaption></figure>`;

export const chapterIntro = `
<h1 id="k1">1 · Das Spiel</h1>
<p class="lead">Tiefenkontakt ist eine U-Boot-Jagd im Stil des Kalten Kriegs für 2 bis 12 Spieler im Browser. Zwei Teams kämpfen um einen Konvoi:
Das <b>Ostpakt-Wolfsrudel</b> will Tonnage versenken, der <b>Westbund-Geleitschutz</b> will den Konvoi ins Ziel bringen. Alle Nationen,
Schiffsklassen und Namen sind erfunden.</p>
<p>Jeder Spieler führt ein Schiff, allein oder als Besatzung mit Freunden. Schiffe ohne Menschen an Bord führt die KI, man kann also auch allein spielen.
Die Simulation ist bewusst nüchtern: Man sieht den Gegner fast nie. Man hört ihn, peilt ihn, schätzt seine Bahn und schießt auf eine Lösung.</p>
<p><b>Gemischte Teams:</b> Jede Seite darf einen gemischten Platz besetzen. Der Westbund schickt ein Jagd-U-Boot (S-14) vor den
Konvoi, der Ostpakt ein Wachschiff (Projekt 11) mit Seezielflugkörpern mit dem Rudel. Um eigene U-Boote liegt ein mitwanderndes Sperrgebiet von 4 km, in das
die eigene Seite keine U-Jagd-Waffe wirft; außerhalb ist jedes unbekannte U-Boot ein Ziel. Freund oder Feind zu erkennen ist damit Pflicht.</p>
<div class="cols2">
<div class="box"><h4>Sieg für die U-Boote</h4><ul><li>Die Hälfte der Konvoi-Tonnage versenkt, oder</li><li>bei Zeitablauf mindestens 30 % versenkt.</li></ul><p>Frachter, die das Wachschiff mit Seezielflugkörpern versenkt, zählen nur zur Hälfte: Der Konvoi ist Sache der U-Boote. Die Anzeige zeigt dann „ZÄHLT …&nbsp;%“.</p></div>
<div class="box"><h4>Sieg für den Geleitschutz</h4><ul><li>Mehr als die Hälfte der Tonnage im Zielhafen, oder</li><li>alle U-Boote versenkt, oder</li><li>bei Zeitablauf weniger als 30 % Verlust.</li></ul></div>
</div>
<p>Die <b>Einsatzdauer</b> gilt in echten Minuten (20, 30, 40 oder 60, voreingestellt 40; Lektionen 50). Voreingestellt läuft die Zeit in
Echtzeit; mit Zeitraffer 2× oder 3× vergeht auf See entsprechend mehr Zeit, die echte Spieldauer bleibt gleich. Die Aufstellung richtet sich
nach dieser Seezeit, sodass der erste Kontakt meist binnen etwa zehn Minuten kommt. Alle Uhren im Spiel zeigen Simulationszeit.</p>
<p>Wird eine Partie entschieden, sagt die Auswertung auch, wie knapp: <b>Sieg</b>, <b>knapper Sieg</b>, <b>Unentschieden</b>, <b>knappe Niederlage</b>
oder <b>Niederlage</b>, gemessen am Abstand auf dem Maß, das die Partie entschieden hat (etwa der versenkten Tonnage gegen die 30-%-Marke).
Dazu bekommt jeder Spieler eine eigene Bewertung (von „ausgezeichnet“ bis „mangelhaft“): das U-Boot für klassifizierte Kontakte, die beste
TMA-Güte, die Zeit unentdeckt sowie Schüsse und Treffer, die Eskorte für klassifizierte und gehaltene Kontakte, Angriffe und Treffer und die
geschützten Frachter; Überleben zählt bei beiden.</p>
${fig(figConvoy(), 'Abb. 1 · Konvoi mit Sicherung. Gefährlich ist der Bereich vorn und seitlich, auf den der Konvoi zuläuft.')}
`;

export const chapterStart = `
<h1 id="k2">2 · Erste Schritte</h1>
<h2>Konto, Gast und Lobby</h2>
<ol>
<li><b>Anmelden</b> mit Rufzeichen und Passwort oder als Gast. Mit Konto werden Rang, Statistik und Karriere gespeichert.</li>
<li><b>Lobby:</b> Ganz oben steht für Neue <b>„Neu hier?“</b> mit <b>„→ U-Boot lernen“</b> und <b>„→ Fregatte lernen“</b> (die geführten Lektionen). Darunter
<b>„Gegen KI spielen“</b> (allein, ohne Lobby, sofort los) und <b>„Mit anderen spielen“</b>: <b>„Offener Partie beitreten“</b> sucht die passendste offene Partie
(gibt es keine, wird eine eröffnet), <b>„Eigene Partie erstellen“</b> eröffnet eine neue. Einsteiger-Klassen sind markiert. Der Gastgeber wählt Mission,
Tageszeit und <b>Einsatzdauer</b> in echten Minuten; Seegebiet, Jahreszeit, Wetter, Seegang, Variation, Zeitraffer, KI und Übungsmodus stehen unter
<b>„Erweitert“</b>. Der <b>Zeitraffer</b> (Echtzeit, 2× oder 3×, voreingestellt Echtzeit) ändert nur, wie viel Zeit auf See vergeht: 40 Minuten bei 3× sind
120 Minuten auf See, der Weg des Konvois ist entsprechend länger. Die Uhr zeigt die Seezeit und dahinter die echte Restzeit.</li>
<li><b>Team und Klasse</b> wählen. Beim Teamkameraden „Mitfahren“ macht euch zur gemeinsamen Besatzung eines Schiffs, jeder an einer Station.</li>
<li><b>Bereit</b> melden. Steht unter „Erweitert“ <b>„KI füllt auf“</b> auf JA, sorgt die KI für gleich viele Schiffe auf beiden Seiten, mindestens zwei
(im Duell eins): Fregatten F-12 beim Westbund, Diesel- und Atom-U-Boote im Wechsel beim Ostpakt. Besatzungen zählen dabei nicht mit, nur Schiffe.</li>
<li>Vor dem Auslaufen erscheint die <b>Einsatzbesprechung</b> mit Auftrag, Lagebild, Aufklärung über den gegnerischen Kommandanten und den ersten Schritten.</li>
</ol>
${shot('ui-lobby.jpg', 'Bild 1 · Lobby: Teams, Klassenwahl und Missionen mit Kartenvorschau.')}
${shot('ui-briefing.jpg', 'Bild 2 · Einsatzbesprechung vor dem Auslaufen.')}
<h2>Sprechfunk</h2>
<p>Im Reiter <b>Funk</b> schaltet „Sprechfunk an“ das Mikrofon frei (der Browser fragt einmal). Gesprochen wird nur, solange
<b>Sprechen</b> gedrückt ist – mit der Maus, dem Finger oder der Taste <kbd>V</kbd>. Die Liste zeigt jeden Teamkameraden im
Sprechfunk mit Verbindungsgüte; ein grüner Punkt heißt: er spricht gerade.</p>
<table class="grid">
<tr><td>Fregatten und Korvetten</td><td>Immer auf Sendung. Reichweite bis zum Horizont der Antennen (Fregatte zu Fregatte gut 40 km); zum Rand hin rauscht es.</td></tr>
<tr><td>Verbindungsgüte</td><td>Zum Rand der Reichweite rauscht es stärker, die Stimme wird leiser und dünner und schwankt; unter etwa 35 % Güte reißt sie immer wieder kurz ab. Regen kostet 15 % Reichweite, Seegang ab 5 je Stufe 5 %, und ab Seegang 4 überspülen die Wellen den Funkmast eines U-Boots (je Stufe 8 %).</td></tr>
<tr><td>U-Boote</td><td>Nur aufgetaucht oder auf Sehrohrtiefe mit ausgefahrenem Funkmast. Getaucht kein Sprechfunk (Längstwelle und Schleppantenne tragen keine Sprache).</td></tr>
<tr><td>Gleiches Schiff</td><td>Bordsprechanlage: immer, auch getaucht, ohne Rauschen und ohne Abstrahlung.</td></tr>
<tr><td>Risiko</td><td>Jede Sendung über Funk gibt dem Gegner eine Funkpeilung, bei langem Sprechen alle paar Sekunden eine neue. Kurz fassen!</td></tr>
</table>
<h2>Lektionen</h2>
<p>Für den Einstieg führt <b>„Erste Feindfahrt“</b> (Lobby, Ausbildung) durch einen ganzen Angriff auf einen einzelnen Frachter: Tiefe, Schleichfahrt, Horchen, Schenkel für die TMA, Sehrohr, Schuss, Drahtlenkung und Ablaufen – jeder Schritt mit Haken, „Weiter“ überspringt.</p>
<p>Das Gegenstück für die Fregatte ist <b>„Erste Geleitfahrt“</b>: drei Frachter folgen der Fregatte, voraus läuft ein einzelnes Diesel-U-Boot tief und auf festem Kurs an. Die Lektion führt durch Fahrt verringern, Schleppsonar auf 900 m ausbringen und einschwingen lassen, Bojenlinie vom Hubschrauber vor den Konvoi legen lassen, den leisen Kontakt finden und als U-Boot klassifizieren, den Konvoi umleiten, mit kurzem LFM-Ping die Entfernung holen und die U-Jagd-Rakete schießen. Geschafft ist sie, wenn das U-Boot getroffen ist.</p>
<p>Die geführten Lektionen bringen jede Station Schritt für Schritt bei: Horchen, Peilen, TMA, Torpedoangriff und U-Jagd mit Schleppsonar, Bojen vom Hubschrauber, Aktivsonar und Rakete.
Das Ablaufen nach dem Schuss gehört zur „Ersten Feindfahrt“; eine eigene Lektion zum Ausweichen gibt es nicht.
Ein gelber Hinweis zeigt immer den nächsten sinnvollen Schritt. Die Stufe „Einsteiger“ beschriftet Linien und bietet Auto-Marken und Auto-TMA,
„Profi“ verzichtet darauf.</p>
<h2>Der Bildschirm</h2>
<p>Gespielt wird am Rechner mit Maus und einem Bildschirm ab etwa 1280 × 720 Punkten. Handy und Tablet dienen nur als Ausguck:
„Handy“ am Sehrohr oder auf der Brücke zeigt einen QR-Code, danach schaut man mit dem Gerät durch Sehrohr oder Fernglas.</p>
<table class="grid">
<tr><th>Bereich</th><th>Inhalt</th></tr>
<tr><td>Obere Leiste</td><td>Stationen (U-Boot Tasten 1–4, Fregatte 1–5), Schiff, Tonnage-Balken (rot versenkt, blau entkommen, Strich bei 50 %), Uhrzeit, Seegang, Restzeit, <b>Zeitraffer</b>, Ton, Einstellungen, Hilfe.</td></tr>
<tr><td>Mitte</td><td>Die gewählte Station: Horchraum, Sehrohr, Feuerleitung, Zentrale bzw. OPZ, Sonar, Waffen, Radar/ESM, Brücke. Jede Station ist eine feste Konsole, die den Bildschirm füllt; gescrollt wird nur in Listen. Alle zeigen dieselbe Kontaktliste (neue Kontakte oben mit gelbem NEU, der Sensor als Buchstabe, eigene und verbündete Einheiten blass unten).</td></tr>
<tr><td>Rechts oben</td><td>Ruderstand, immer sichtbar: Kompass mit Gradskala, Sollkurs-Marke und Drehbogen (Klick setzt den Kurs), Kurs zum Eintippen mit −1°/+1°, Instrumente für Kurs, Fahrt und Ruderlage, darunter der <b>Maschinentelegraf</b> als halbrunde Scheibe von „AK zurück“ über „Stopp“ bis „AK“: der gelbe Hebel zeigt die befohlene, der grüne Zeiger die gelaufene Fahrt; dazu −1/+1 kn, beim U-Boot Tiefe (Schieber oder Meter eintippen) und Mast.</td></tr>
<tr><td>Rechts unten</td><td>Reiter <b>MELD · BOOT · SCHADEN · FUNK · BEFEHLE</b> mit Zählern für Neues (rot, wenn ein Alarm neu ist). Ein Treffer holt die Schadensabwehr nach vorn.</td></tr>
</table>
<h2>Licht in den Räumen</h2>
<p>Jede Station hat ihr eigenes Licht: rot in der Zentrale, gelbgrün in Horchraum und Sonarraum, blau in der OPZ. Auf der Brücke fällt das Tageslicht
herein, bei Dämmerung wird es grau, nachts dunkel. „Raumlicht je Station“ in den Einstellungen schaltet es ab. Farben mit Bedeutung bleiben überall gleich.</p>
<h2>Fahrt achteraus</h2>
<p>Die linke Hälfte des Telegrafen fährt rückwärts: höchstens 40 % der Höchstfahrt und nie mehr als 8 kn. Das Schiff verliert erst seine Fahrt
und nimmt dann langsam Fahrt achteraus auf; das Ruder wirkt rückwärts nur halb. Wer aufgelaufen ist, kann sich achteraus freifahren, wenn hinter ihm
tieferes Wasser liegt. Auflaufen mit Fahrt stoppt das Schiff sofort und beschädigt es je nach Fahrt, am Felsufer mehr als auf einer Sandbank.</p>
<h2>Zeitraffer bis Ereignis</h2>
<p>Der Knopf <b>„Zeitraffer“</b> in der oberen Leiste lässt die Zeit sechsfach laufen, bis etwas passiert, das ein Kommandant sehen muss: ein neuer
Kontakt, ein Alarm (Torpedo, Ping, Radarwarnung, Treffer, sinkendes Schiff, Sichtung, Geräusch, Aufschlag, Meldung aus dem Boot, FLASH-Befehl) oder ein erledigter Ausbildungsschritt.
Ein Ping oder Radar aus schon bekannter Richtung hält ihn nicht noch einmal an. Solange er läuft, steht
dort ein gelbes <b>×6</b>, danach kurz der Grund, warum er gestoppt hat. Im Mehrspieler ist der Knopf eine Abstimmung: Es geht erst los, wenn alle
Spieler beider Seiten an Bord eines schwimmenden Schiffs, auch die Besatzungen, zugestimmt haben. Hat jemand der eigenen Seite frischen Feindkontakt (aus der letzten Minute),
ist die Abstimmung für sie gesperrt und ihre Stimmen verfallen; von der anderen Seite sieht man nur, dass Stimmen fehlen. Nach jedem Halt wird neu abgestimmt.</p>
<h2>Gemeinsame Lagekarte an Bord</h2>
<p>Fahren mehrere Menschen auf einem Schiff, führen sie ein gemeinsames <b>Lagebuch</b>. Sehrohrentfernungen (nach „Entf. übernehmen“), TMA-Lösungen und
Zeichnungen erscheinen bei allen an Bord auf jeder Karte, mit Uhrzeit und Rufnamen und zehn Minuten lang. In der Liste „Lagebuch“ in der Kartenecke holt
<b>„Übernehmen“</b> einen Wert in die eigene Rechnung; ohne diesen Klick ändert sich nichts. Jeder steht für seine Zahlen ein: Das Buch zeigt, was eingetragen wurde, nicht,
ob es stimmt. Andere Schiffe sehen es nicht.</p>
<h2>Pause</h2>
<p>Wer allein gegen die KI spielt, hält mit <b>„⏸ Pause“</b> neben dem Zeitraffer die Uhr an. Karte, Lösungen und Befehle gehen weiter, die See steht still.
Kommt jemand dazu, läuft die Uhr wieder.</p>
<h2>Später einsteigen, früher gehen</h2>
<p>Die KI führt ein Schiff genau dann, wenn kein Mensch an Bord ist. Verlässt ein Kapitän die Partie, übernimmt sie sofort; reißt nur die Verbindung ab,
nach einer Minute. Kommt er zurück, hat er sein Schiff wieder. In der Liste der offenen Partien steht bei laufenden Partien <b>„Einsteigen“</b>, solange die KI
auf dieser Seite ein Schiff führt: Der Neue übernimmt es mit allen Kontakten, für ihn zählt die Partie nicht zur Wertung. Auch der Einladungslink gilt nach dem Start weiter.
Wer schon zugeschaut hat, kann nicht mehr einsteigen.</p>
<h2>Versenkt – und nun?</h2>
<p>Geht das eigene Schiff unter, bleibt man trotzdem dabei: <b>„Mitfahren bei …“</b> bringt einen an Bord eines anderen Schiffs der eigenen Seite, auch eines KI-Schiffs (die eigene
Wertung bleibt erhalten), <b>„Zuschauen (verzögert)“</b> zeigt die wahre Lage mit vier Minuten Verzögerung, damit niemand seinem Team helfen kann, und
<b>„Nachbesprechung jetzt“</b> zeigt die Auswertung bis zu diesem Zeitpunkt (ebenfalls verzögert) und verlässt die Partie.
Die Reihenfolge zählt: Wer zugeschaut oder die vorzeitige Nachbesprechung gesehen hat, kennt die wahre Lage und kann danach bei niemandem mehr mitfahren.</p>
<h2>Was wusstest du, was war wahr</h2>
<p>Die Nachbesprechung stellt das eigene Bild neben die Wahrheit. <b>„Mein Bild“</b> über der Karte zeigt zu jedem Zeitpunkt, was das eigene Schiff vom Gegner hielt:
reine Peilungen als Linien, Kontakte mit Entfernung als Marke neben dem wahren Ort, nicht gehaltene Einheiten mit gestricheltem Ring und „nicht gehört“.
Darunter stehen die lehrreichsten Momente: angenommene gegen wahre Entfernung und Fahrt beim Schuss, falsche Klassifizierungen, ein naher Gegner, den niemand hörte.
Ein Klick springt im Ablauf dorthin.</p>
<h2>Revanche</h2>
<p>Unter der Nachbesprechung stehen <b>„Revanche“</b> (dieselbe Lage noch einmal) und <b>„Revanche · Seiten getauscht“</b>. Wer zuerst drückt, eröffnet die neue
Partie und entscheidet über die Seiten; die anderen kommen mit „Revanche annehmen“ dazu.</p>
<h2>Mehrere Bildschirme und Spaltenbreite</h2>
<p>Das Fenstersymbol oben rechts (oder ein Rechtsklick auf den Reiter einer Station) öffnet Stationen und die Karte in eigenen Fenstern, so viele, wie Bildschirme da sind.
Das Spiel merkt sich, welche Fenster offen waren und wo sie standen; in der nächsten Partie holt sie <b>„Bildschirme wie zuletzt: Öffnen“</b> zurück.
Blockiert der Browser ein Fenster, muss man Pop-ups für die Seite einmal erlauben. Das Symbol daneben blendet Ruderstand und Meldungen aus, dann hat die Station den ganzen Bildschirm.
Die Griffe zwischen den Spalten ändern ihre Breite, ein Doppelklick stellt sie zurück. Die Karte hat unten rechts eine Übersicht,
und der gebogene Pfeil nimmt die letzte Zeichnung oder das letzte Löschen zurück.</p>
<h2>Bedienung mit der Maus</h2>
<table class="grid">
<tr><td>Karte</td><td>Ziehen verschiebt, Rad zoomt, Linksklick wählt einen Kontakt. <b>Vom eigenen Schiff aus gezogen</b> setzt die Linie den Kurs; auch der fliegende Hubschrauber und KI-Geleitschiffe lassen sich ziehen, beim Loslassen fragt ein Menü nach dem Auftrag. Aufträge und Bojen des Hubschraubers zieht man vom Knopf in der OPZ auf die Karte. <b>Rechtsklick</b> öffnet Aktionen: Kurs hierher, Torpedo hierher, Rakete, Boje, Hubschrauber, TMA. Vor „Torpedo hierher“ fragt das Menü nach: erst der zweite Klick schießt.</td></tr>
<tr><td>Kompass</td><td>Klicken oder ziehen setzt den Kurs. Gelb = befohlen, blau = aktuell. Genau geht es im Feld <b>Kurs</b> darunter: Zahl eintippen, Enter befiehlt sie; −1° und +1° laufen weiter, solange man sie hält.</td></tr>
<tr><td>Zeigen</td><td>Bleibt die Maus kurz auf einem Kontakt stehen (Karte, Liste, Wasserfall, Radar), erscheint eine Karte mit Peilung, Entfernung, Klasse, Sensor und Alter. <b>Rechtsklick</b> öffnet auf jeder Station ein Menü: Klasse zuweisen, Kurs darauf, auf der Karte zeigen, andere Station.</td></tr>
<tr><td>Knöpfe und Hebel</td><td>Der Hebel des Maschinentelegrafen und die Drehknöpfe der Feuerleitung (Entfernung, Zielkurs, Zielfahrt) lassen sich ziehen oder mit dem Mausrad drehen, ebenso Kompass und Schieberegler; mit Umschalt in großen Schritten.</td></tr>
<tr><td>Schutzkappen</td><td>Über Feuer, Raketen, Torpedo- und Hubschrauberangriff und Notanblasen liegt eine rot gestreifte Kappe: der erste Druck öffnet sie (15 s lang), der zweite löst aus. In den Einstellungen abschaltbar.</td></tr>
<tr><td>Sehrohr, Fernglas</td><td>Ziehen dreht und hebt, das Rad wechselt die Vergrößerung. Mit eingeschaltetem Teilbild dreht das Rad den Entfernungsmesser.</td></tr>
<tr><td>Wasserfall</td><td>Klick auf eine Spur wählt den Kontakt. Im Wasserfall stehen die Namen über der neuesten Zeile; auch eine alte Spur weiter unten führt zu dem Kontakt, der sie gezeichnet hat. Unter „Anzeige“ wechselt ein Knopf die Zeitspanne: <b>4, 16 oder 60 Minuten</b>. Lange Spannen zeigen, was in Minuten nicht auffällt: langsames Auswandern und Zickzack-Kurse.</td></tr>
<tr><td>Radar</td><td>Klick auf ein Echo wählt den Kontakt. <b>Ziehen</b> legt Peilstrahl und Messring aus; Peilung und Abstand stehen oben links.</td></tr>
<tr><td>Listen</td><td>Spaltenköpfe sortieren, Filterchips grenzen ein (aktuell, ohne eigene, Sonar, ESM, Optik).</td></tr>
</table>
`;

export const chapterSea = `
<h1 id="k3">3 · Das Meer und der Schall</h1>
<p class="lead">Unter Wasser ist Schall das einzige Sinnesorgan auf Entfernung. Wer das Meer versteht, gewinnt.</p>
<h2>Die Sonargleichung</h2>
<p>Ein Kontakt entsteht, wenn der <b>Signalüberschuss</b> (SE) über null liegt. Er ergibt sich aus Quellpegel minus Ausbreitungsverlust
minus Störpegel (abzüglich der Bündelung der Antenne) minus Erkennungsschwelle. Jeder Faktor ist im Spiel nachgebildet.</p>
${fig(figSonarEq(), 'Abb. 2 · Sonargleichung als Pegeltreppe.')}
<table class="grid">
<tr><th>Faktor</th><th>Was ihn erhöht (schlecht für den Gehörten)</th><th>Was ihn senkt</th></tr>
<tr><td>Quellpegel SL</td><td>Fahrt (stark), Kavitation, Schnorcheln, Notanblasen, Rohrfluten, Gefechtslärm</td><td>Schleichfahrt, „Ruhe im Boot“ (−3 dB), Tiefe (Kavitation setzt später ein)</td></tr>
<tr><td>Ausbreitung TL</td><td>Sprungschicht zwischen den Partnern, Schattenzone, Flachwasser mit Bodenverlust, Entfernung</td><td>Oberflächenkanal, Konvergenzzone, Bodenreflexion, gleiche Seite der Schicht</td></tr>
<tr><td>Störpegel NL</td><td>Seegang, Regen, Schiffslärm des Seegebiets, eigene Fahrt, Lärm anderer Schiffe in derselben Peilung</td><td>Ruhige See, abgelegenes Seegebiet, langsame eigene Fahrt</td></tr>
</table>
<h2>Sprungschicht und Oberflächenkanal</h2>
<p>Unter der warmen Deckschicht fällt die Temperatur plötzlich ab. Diese <b>Sprungschicht</b> knickt Schallstrahlen ab: Wer auf der anderen Seite ist,
wird je nach Seegebiet und Jahreszeit 6–13 dB leiser gehört, über flachem Wasser etwa halb so viel. Über der Schicht bildet sich ein <b>Oberflächenkanal</b>, der Schall weit trägt. Die Schichttiefe ist unbekannt, bis sie gemessen ist:
Die Fregatte wirft eine BT-Sonde, das U-Boot bemerkt sie beim Durchtauchen. Auf kurze Entfernung (unter 2 km) wirkt die Schicht nur teilweise.</p>
${fig(figLayer(), 'Abb. 3 · Schallausbreitung an der Sprungschicht.')}
<h2>Tiefwasser: Schattenzone, Bodenreflexion, Konvergenzzonen</h2>
<p>Über tiefem Wasser im offenen Ozean trägt der <b>direkte Weg</b> nur ein Stück weit: etwa 4 km plus 400 m je √m Tiefe von Quelle und Hörer,
also 6 km zwischen zwei flachen Schiffen und bis 20 km zwischen tiefen Partnern. Dahinter beginnt die <b>Schattenzone</b>: Der Schall wird
um 3 dB je km leiser, bis die <b>Bodenreflexion</b> ihn auffängt (über sehr tiefem Wasser höchstens 18 dB Verlust, über 300–2000 m Wasser
deutlich weniger, weil der Boden den Schall kräftig zurückwirft). Wer im Schatten steht, hört und wird schlecht gehört.</p>
<p>Weiter draußen biegen sich die Strahlen in großer Tiefe wieder nach oben: In der <b>1. Konvergenzzone</b> (bis 12 dB Gewinn, etwa ±5 % ihrer
Entfernung breit) hört man laute Schiffe plötzlich wieder, eine schwächere <b>2. Zone</b> liegt doppelt so weit. Wie weit, hängt vom Seegebiet ab, und
nur über genug Wassertiefe gibt es sie überhaupt:</p>
<table class="grid">
<tr><th>Seegebiet</th><th>1. Konvergenzzone</th><th>nötige Wassertiefe</th></tr>
<tr><td>Lofotenbecken</td><td>42 km</td><td>1800 m</td></tr>
<tr><td>Färöer-Shetland-Kanal</td><td>48 km</td><td>2000 m</td></tr>
<tr><td>Färöer-Bank, Island–Färöer-Rücken</td><td>50 km</td><td>2000 m</td></tr>
<tr><td>Rockall-Trog</td><td>56 km</td><td>2000 m</td></tr>
<tr><td>Golf von Biskaya</td><td>62 km</td><td>3000 m</td></tr>
<tr><td>Dänemarkstraße, Framstraße, Nordkap</td><td colspan="2">keine: arktischer Halbkanal, der Schall läuft an der Oberfläche entlang und verliert etwa 0,6 dB je km, ohne Schatten</td></tr>
<tr><td>Schelf, Fjorde, Meerengen</td><td colspan="2">keine: Flachwasser mit Mehrwegeausbreitung über den Boden</td></tr>
</table>
<p>Liegen beide Partner über einer Sprungschicht, hält der <b>Oberflächenkanal</b> den Schall statt eines Schattens; ein dünner Kanal (30 m) lässt
dabei mehr hinaus als ein tiefer (100 m).</p>
${fig(figCz(), 'Abb. 4 · Schattenzone und Konvergenzzonen über tiefem Wasser.')}
<h2>Schiffslärm</h2>
<p>Ferner Verkehr füllt den Störpegel je nach Seegebiet auf: Gibraltar +8 dB, Dardanellen +7, Fladengrund, Clyde, Messina und Kolabucht +6,
Biskaya, Bornholm und Finnischer Meerbusen +5, Lofotenbecken, Framstraße und Dänemarkstraße nur 0–1 dB. In belebten Engen hört jeder schlechter –
gut für das U-Boot, schlecht für die Eskorte.</p>
<h2>Reichweitenvorhersage</h2>
<p>Im Horchraum des Boots (Reiter „Bedrohung“) und am Sonar der Fregatte (Reiter „BT/Reichweite“) zeigt die <b>Reichweitenvorhersage</b> einen Schnitt durch die See: nach rechts die Entfernung,
nach unten die Tiefe. <b>Grün</b> ist, wo man ein typisches Ziel hört (Boot: Geleitfahrzeug mit 15 kn, blass ein Frachter mit 9 kn; Fregatte: Diesel-U-Boot mit 5 kn
auf Batterie), <b>rot schraffiert</b>, wo der Gegner einen selbst hört. Beim Boot ist die Tiefe die eigene: Man sieht, wie es unter der Schicht stiller wird.
Bei der Fregatte ist es die Tiefe des Boots. Die Vorhersage rechnet mit eigener Fahrt, Seegang, Wassertiefe und der gemessenen Schicht; wie stark die Schicht dämpft, nimmt sie aus Seegebiet und Jahreszeit. Der Schmalbandgewinn des Schleppsonars ist eingerechnet. Ohne Messung steht
dort <b>SCHICHT UNBEKANNT · NUR GROBE SCHÄTZUNG</b>. Über tiefem Wasser zeichnet sie die Konvergenzzonen als gelb gestrichelte Bänder
(<b>1. KZ</b>, <b>2. KZ</b>) und davor die <b>SCHATTENZONE</b>; ein grüner Streifen weit draußen ist kein Fehler, sondern die Konvergenzzone.
Der Schiffslärm des Seegebiets steckt im Störpegel. Schwund, Maskierung und Gelände rechnet sie nicht mit.</p>
<h2>Flachwasser</h2>
<p>Im Schelfmeer und im Fjord ist das Wasser 100–300 m tief. Der Boden schluckt Schall mit jeder Reflexion, die Schicht ist schwach und
<b>Nachhall</b> (Echos von Boden und Oberfläche) überdeckt das Aktivsonar. Ein CW-Puls findet dort langsame Ziele nur aus der Nähe (Küsten-U-Boot gut 1 km, Diesel-U-Boot knapp 4 km, Atom-U-Boot etwa 7 km), ein <b>LFM-Puls</b>
mit Pulskompression bis etwa 10 km. Ein schnelles Ziel hebt sich durch seinen Doppler auch beim CW-Puls vom Nachhall ab.</p>
<p><b>Schiffe im Flachwasser:</b> Ein schnelles Schiff saugt sich über flachem Grund tiefer (Squat), eine Fregatte mit 25 kn um etwa 3 m,
und verliert bis zu einem Drittel ihrer Höchstfahrt. Der Sonarraum zeigt unter 40 m das Wasser unter dem Kiel; langsamer fahren hebt das Schiff sofort.</p>
<h2>Maskierung</h2>
<p>Ein lautes Schiff überdeckt leisere Kontakte in fast derselben Peilung (Rumpfsonar etwa ± 8°, Schleppsonar ± 5°).
U-Boote nutzen das: Wer sich nah unter einen Frachter setzt, verschwindet in dessen Lärm.
Jede Antenne wird in ihrer eigenen Tiefe gestört: Ein Schleppsonar oder VDS unter der Sprungschicht hört den Konvoi darüber gedämpft und damit leichter an ihm vorbei.</p>
<h2>Toter Winkel und blinder Fleck</h2>
<p>Hinter jedem Schiff liegt ein toter Winkel von etwa ± 30°, in dem das Rumpfsonar die eigene Schraube hört.
Zusätzlich sieht kein Rumpfsonar steil nach unten: Ein Ziel mehr als 30° unter dem Schiff, also tief und nah, ist unsichtbar.
Das Schleppsonar hört achtern, kann aber links und rechts nicht unterscheiden.</p>
${fig(figBaffles(), 'Abb. 5 · Toter Winkel achtern und blinder Fleck unter dem Rumpf.')}
${fig(figTowed(), 'Abb. 6 · Mehrdeutigkeit des Schleppsonars.')}
<h2>Peilfehler</h2>
<p>Jede Peilung rauscht, je schwächer das Signal, desto mehr. Dazu kommt ein <b>langsam wandernder Fehler</b> je Kontakt und Sensor (Mehrwegeausbreitung,
Brechung, Form der Antenne): Er bleibt minutenlang fast gleich und ändert sich über 4 bis 12 Minuten. Seine Größe (1 σ): Rumpf- und
Schleppsonar etwa 1°, ESM 4°, Radar 0,3°, Sehrohr 0,2°. Das Schleppsonar peilt zur Längsachse hin ungenauer: 1° querab sind 20° vor der Achse
schon etwa 3°. Weil der Fehler nicht wegrauscht, hilft langes Mitteln nicht: Eine TMA aus einem einzigen Schenkel passt sich ihm einfach an.
Erst ein <b>zweiter Schenkel</b> oder eine <b>Kreuzpeilung</b> von einem anderen Ort deckt ihn auf.</p>
<h2>Abstrahlung</h2>
<p>Schiffe sind von achtern am lautesten (Schraube) und von vorn am leisesten. Querab werfen sie das stärkste Aktiv-Echo zurück, von vorn das schwächste.
Darum zeigt ein U-Boot einem pingenden Gegner das Heck und meidet die Breitseite.</p>
`;

export const chapterSymbols = `
<h1 id="k4">4 · Lagebild und Symbole</h1>
<p>Die Karte zeigt Kontakte mit Symbolen nach NATO-Art. Die Form steht für die Zugehörigkeit (eigen, feindlich, unbekannt), die volle Form für Überwasser, die untere Hälfte für U-Boot.
Ein Kontakt wird erst „feindlich“, wenn du ihn klassifiziert hast; vorher ist er unbekannt.</p>
${fig(figNato(), 'Abb. 7 · Kartensymbole.')}
<table class="grid">
<tr><th>Element</th><th>Bedeutung</th></tr>
<tr><td>Peillinie</td><td>Passive Peilung ohne Entfernung. Gestrichelt rot: Funkpeilung (ESM) eines sendenden U-Boots.</td></tr>
<tr><td>Gelber Lösungskreis</td><td>Die TMA-Lösung: Position mit Kurs- und Fahrtvektor. Ziehen verschiebt die Entfernung, die Vektorspitze ändert Kurs und Fahrt.</td></tr>
<tr><td>Ellipse</td><td>Unsicherheit einer Lösung oder Kreuzpeilung.</td></tr>
<tr><td>Kreuz mit Kreis</td><td>Sonarboje; mit zweitem Ring und „A“ eine aktive Boje (DICASS). „T“ = tief unter der Schicht.</td></tr>
<tr><td>Kreuz</td><td>Hubschrauber; gestrichelter Kreis: Reichweite des Tauchsonars beim Schweben.</td></tr>
<tr><td>Luftsymbol</td><td>Obere Rahmenhälfte (Bogen eigen, Winkel feindlich, offenes Rechteck neutral) mit Typ, Höhe und Fahrtstrich. Ein gestrichelter Strahl mit ✈ ist ein Flugzeugradar, das nur im ESM gehört wird.</td></tr>
<tr><td>Kartenfärbung</td><td>Land, Untiefen, Schelf und tiefes Wasser aus der Seekarte. Wer die Fahrrinne im Fjord verlässt, läuft auf.</td></tr>
</table>
<p>Peilungen werden geglättet angezeigt, damit Symbole ruhig stehen. Die Rohwerte rauschen, je schwächer das Signal, desto mehr.</p>
`;
