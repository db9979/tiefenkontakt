import type { StationId } from '@tk/shared';

/**
 * "Ablauf": what to do at one station, three to five steps in the order of play. The help opens
 * with the steps of the station the player is on. They repeat, shortened, what the how-to rows
 * (help.ts), the hint bar and the guided sorties say.
 */
export const STATION_STEPS: Record<StationId, readonly string[]> = {
  horch: [
    'Langsam (unter 5 kn) und unter 100 m fahren: sonst hört das Sonar vor allem das eigene Boot.',
    'Kontakt wählen: Klick auf eine helle Spur im Wasserfall oder auf eine Zeile der Kontaktliste.',
    'LOFAR: auf eine helle senkrechte Linie klicken und „Grundton markieren“; DEMON: „Welle“ und „Blatt“ markieren.',
    'Mit einem Klassen-Knopf klassifizieren.',
    'Reiter „Bedrohung“: wer uns anpingt, mit Ausweichvorschlag.',
  ],
  sehrohr: [
    'Auf Sehrohrtiefe gehen, unter 10 kn bleiben, „Mast ausfahren“.',
    'Mit „Auf Ziel“ auf den gewählten Kontakt drehen oder ziehen und selbst suchen; Klick auf ein Schiff wählt es.',
    'Klasse zuweisen („Erkennung“) und die Entfernung mit dem Stadimeter messen.',
    'Mast bald wieder einfahren: Radar kann ihn finden.',
  ],
  feuerleitung: [
    'Kontakt wählen und den Kurs um 40–60° ändern: erst danach ist die Entfernung bestimmbar.',
    '„Auto-TMA“ oder den gelben Kreis ziehen, bis die Güte über 60 % liegt.',
    '„Lösung übernehmen“, dann „Feuer“ (erst Schutzkappe öffnen, dann schießen).',
    'Unter 12 kn bleiben und den Torpedo mit ◀ ▶ nachsteuern, bis „ZIEL ERFASST“ erscheint.',
    'Danach tief und schnell ablaufen.',
  ],
  zentrale: [
    'Tiefe befehlen: ein Knopf oder ein Klick in das Tiefenprofil. Unter der Sprungschicht ist das Boot schwerer zu orten.',
    'Kurs auf dem Koppeltisch setzen: vom eigenen Boot aus ziehen, oder Rechtsklick auf die Karte.',
    'Batterie im Blick behalten; unter 25 % auf Sehrohrtiefe schnorcheln, wenn es ruhig ist.',
    'Bei Gefahr „Alarmtauchen“: Mast und Schnorchel ein, tief und schnell weg.',
  ],
  opz: [
    'Kontakt auf der Karte oder in der Liste wählen; seine Aktionen stehen im Feld darunter.',
    'Rechtsklick vor den Konvoi, „Hubschrauber ▸“, „Bojenlinie hier“: die Bojen hören dort, wo er gleich hinfährt.',
    'Feld „Verband“: den Konvoi vom U-Boot weg umleiten.',
    'U-Boot geortet: „Rakete“ oder den Hubschrauber hinschicken.',
  ],
  sonar: [
    'Höchstens 14 kn fahren und das Schleppsonar ausbringen; danach 60 s Kurs halten, bis es bereit ist.',
    'Eine schwache neue Spur im Wasserfall oder eine Zeile der Kontaktliste anklicken.',
    'In LOFAR und DEMON daneben Linien markieren und mit einem Klassen-Knopf klassifizieren.',
    'Das Schleppsonar weiß nicht, ob links oder rechts: Seite wählen oder 20° wenden.',
    'Reiter „Aktiv“: LFM und Einzelpings, bis eine Entfernung steht. Jeder Ping verrät das Schiff.',
  ],
  waffen: [
    'Das U-Boot in der Kontaktliste wählen. Die Rakete braucht eine frische Ortung (höchstens 45 s alt), sonst erneut pingen.',
    '„Rakete auf Ziel“, oder Rechtsklick auf die Karte und „U-Jagd-Rakete hierher“.',
    'Kein Treffer nach drei Minuten: neu orten und noch eine Rakete.',
    'Torpedo im Wasser: „Täuschkörper“ ausbringen und mit hoher Fahrt abdrehen.',
  ],
  radar: [
    'Radar einschalten, um aufgetauchte Boote und Masten zu finden. Es verrät das Schiff: der Gegner peilt es an.',
    'Klick auf ein Echo wählt den Kontakt.',
    'ESM-Liste ansehen: Radar- und Funkpeilungen, auch als Striche am Rand des Radarschirms.',
    'Flugzeug im Anflug: in der Flugabwehr daneben das Ziel wählen. Gegen Seezielflugkörper dort „Düppel“ und „Störsender“.',
  ],
  bruecke: [
    'Mit „Auf Meldung“ dorthin schwenken, wo der Ausguck etwas gesehen hat, oder ziehen und selbst suchen.',
    'Mit dem Fernglas nach Sehrohrfahnen, Schnorcheln und Torpedolaufbahnen suchen.',
    'Klasse zuweisen: „Erkennung“ öffnet das Erkennungsheft.',
    'Nachts und bei Seegang ist kaum etwas zu sehen: dann mehr auf Sonar und Radar achten.',
  ],
};

/** Weapons closed (mission "Fühlung halten"): what takes the place of the shot in the steps above. */
const TIGHT: Partial<Record<StationId, readonly [from: number, steps: readonly string[]]>> = {
  feuerleitung: [2, ['Waffen sind gesperrt: die Lösung dient dazu, auf höchstens 12 km Fühlung zu halten.']],
  opz: [3, ['Waffen sind gesperrt: Kontakt halten und melden.']],
  waffen: [1, ['Waffen sind gesperrt: Kontakt halten und melden.', 'Torpedo im Wasser: „Täuschkörper“ ausbringen und mit hoher Fahrt abdrehen.']],
};

export function stationSteps(id: StationId, weaponsTight = false): readonly string[] {
  const steps = STATION_STEPS[id];
  const cut = weaponsTight ? TIGHT[id] : undefined;
  return cut ? [...steps.slice(0, cut[0]), ...cut[1]] : steps;
}
