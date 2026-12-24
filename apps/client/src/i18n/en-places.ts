/** English for the places of the game: sea areas, shipping lanes, currents and the climate notes of the briefing. */
export const EN_PLACES: [string, string][] = [
  // Sea areas (shared/regions.ts)
  ['Färöer-Bank', 'Faroe Bank'], ['Barentssee bei der Bäreninsel', 'Barents Sea near Bear Island'], ['Kolabucht (Murmansk)', 'Kola Inlet (Murmansk)'],
  ['Straße von Gibraltar', 'Strait of Gibraltar'], ['Lofotenbecken', 'Lofoten Basin'], ['Dänemarkstraße', 'Denmark Strait'], ['Färöer-Shetland-Kanal', 'Faroe–Shetland Channel'],
  ['Rockall-Trog', 'Rockall Trough'], ['Golf von Biskaya', 'Bay of Biscay'], ['Framstraße', 'Fram Strait'], ['Island–Färöer-Rücken', 'Iceland–Faroe Ridge'], ['Nordkap', 'North Cape'],
  ['Nordsee, Fladengrund', 'North Sea, Fladen Ground'], ['Ostsee, Gotlandbecken', 'Baltic Sea, Gotland Basin'], ['Ostsee, Bornholmbecken', 'Baltic Sea, Bornholm Basin'],
  ['Finnischer Meerbusen', 'Gulf of Finland'], ['Hvalfjörður (Island)', 'Hvalfjord (Iceland)'], ['Loch Ewe (Schottland)', 'Loch Ewe (Scotland)'],
  ['Straße von Messina', 'Strait of Messina'], ['Dardanellen', 'Dardanelles'],
  ['Nord', 'north'], ['Nordost', 'northeast'], ['Ost', 'east'], ['Südost', 'southeast'], ['Süd', 'south'], ['Südwest', 'southwest'], ['West', 'west'], ['Nordwest', 'northwest'],
  // Shipping lanes on the chart (shared/lanes.ts)
  ['Verkehrstrennung westwärts', 'Traffic lane westbound'], ['Verkehrstrennung ostwärts', 'Traffic lane eastbound'], ['Durchgangsweg', 'Through route'],
  ['Fahrwasser der Dardanellen', 'Dardanelles fairway'], ['Durchfahrt Pentland Firth', 'Pentland Firth passage'], ['Fahrwasser Firth of Clyde', 'Firth of Clyde fairway'],
  ['Fahrwasser der Kolabucht', 'Kola Inlet fairway'], ['Küstenroute Nordkap', 'North Cape coastal route'], ['Fahrwasser nach Narvik', 'Fairway to Narvik'],
  ['Ostsee-Hauptweg', 'Baltic main route'], ['Fahrwasser Finnischer Meerbusen', 'Gulf of Finland fairway'], ['Nordsee-Route', 'North Sea route'], ['Route Färöer–Shetland', 'Faroe–Shetland route'],
  // Mission cards and briefing (server/scenario.ts)
  ['Färöer-Bank · Kanal und Bank', 'Faroe Bank · channel and bank'], ['Barentssee · flach, Nachhall', 'Barents Sea · shallow, reverberation'], ['Vestfjord · Rinne vor den Lofoten', 'Vestfjord · channel off the Lofoten'],
  ['Lofotenbecken · Boot gegen Boot', 'Lofoten Basin · boat against boat'], ['Kolabucht · Ankerplatz vor Murmansk', 'Kola Inlet · anchorage off Murmansk'], ['Gibraltar · durch die Enge', 'Gibraltar · through the narrows'],
  ['Färöer-Bank: aus dem tiefen Färöer-Bank-Kanal (700 m) auf die flache Bank (100–200 m), nur dort Minen', 'Faroe Bank: from the deep Faroe Bank Channel (700 m) onto the shallow bank (100–200 m), mines only there'],
  ['Barentssee bei der Bäreninsel (120–240 m): schwache Schicht, Nachhall, wenig Tauchtiefe', 'Barents Sea near Bear Island (120–240 m): weak layer, reverberation, little depth to dive'],
  ['Vestfjord zwischen Lofoten und Festland (300–600 m); wer die Rinne verlässt, läuft auf', 'Vestfjord between the Lofoten and the mainland (300–600 m); leave the channel and you run aground'],
  ['Lofotenbecken (3000 m), kein Konvoi: wer zuerst hört, gewinnt', 'Lofoten Basin (3000 m), no convoy: whoever hears first wins'],
  ['Kolabucht: Frachter ankern im engen Fjord vor Murmansk, die Eskorte bewacht die Einfahrt', 'Kola Inlet: merchants lie at anchor in the narrow fjord off Murmansk, the escort guards the entrance'],
  ['Straße von Gibraltar: die U-Boote müssen durch die bewachte Enge ins Mittelmeer', 'Strait of Gibraltar: the submarines must get through the guarded narrows into the Mediterranean'],
  ['Barentssee: ein Geleitschiff im Sehrohr erkennen und per Funk melden', 'Barents Sea: identify an escort through the periscope and report it by radio'],
  // Currents (shared/currents.ts)
  ['Oben strömt Atlantikwasser ostwärts ins Mittelmeer, unter 150 m läuft Mittelmeerwasser westwärts hinaus; dazu der Gezeitenstrom. Wer tief genug geht, treibt mit gestoppter Maschine lautlos hinaus.',
    'Atlantic water flows east into the Mediterranean above, Mediterranean water runs out to the west below 150 m; the tidal stream comes on top. Go deep enough and you drift out silently with the engine stopped.'],
  ['Oben fließt Schwarzmeerwasser zur Ägäis hinaus, darunter salziges Ägäiswasser hinein.', 'Black Sea water flows out to the Aegean above, salty Aegean water flows in below.'],
  ['Starker Gezeitenstrom durch die Enge, alle sechs Stunden kenternd.', 'Strong tidal stream through the narrows, turning every six hours.'],
  ['Einer der stärksten Gezeitenströme Europas; gegen den Strom kommt ein langsames Schiff kaum voran.', 'One of the strongest tidal streams in Europe; a slow ship makes hardly any headway against it.'],
  ['Oben der Nordatlantikstrom nach Nordost, in der Tiefe der kalte Overflow nach Südwest.', 'The North Atlantic Current sets northeast above, the cold overflow southwest at depth.'],
  ['Nordatlantikstrom oben nach Nordost, kaltes Tiefenwasser nach Südwest.', 'North Atlantic Current northeast above, cold deep water southwest.'],
  ['Nordatlantikstrom über dem Rücken, Overflow in der Tiefe.', 'North Atlantic Current over the ridge, overflow at depth.'], ['Ostgrönlandstrom und Overflow, beide nach Südwest.', 'East Greenland Current and overflow, both setting southwest.'],
  ['Ostgrönlandstrom mit dem Eis nach Süden.', 'East Greenland Current, setting south with the ice.'], ['Schwacher Nordatlantikstrom nach Nordnordost.', 'Weak North Atlantic Current to the north-northeast.'],
  ['Schwacher Strom, Gezeiten am Schelfrand.', 'Weak current, tides at the shelf edge.'], ['Nordkapstrom nach Osten in die Barentssee.', 'North Cape Current, setting east into the Barents Sea.'],
  ['Nordkapstrom, drehender Gezeitenstrom auf dem Schelf.', 'North Cape Current, rotary tidal stream on the shelf.'], ['Gezeitenstrom in der Bucht, ein- und auslaufend.', 'Tidal stream in the inlet, flooding and ebbing.'],
  ['Gezeitenstrom längs des Fjords.', 'Tidal stream along the fjord.'], ['Norwegischer Küstenstrom, kräftige Gezeiten zum Mahlstrom hin.', 'Norwegian Coastal Current, strong tides toward the maelstrom.'],
  ['Norwegischer Strom nach Nordnordost.', 'Norwegian Current to the north-northeast.'], ['Gezeitenstrom durch die Fjordengen.', 'Tidal stream through the fjord narrows.'], ['Gezeitenstrom in den Fjord und hinaus.', 'Tidal stream into the fjord and out.'],
  ['Drehender Gezeitenstrom der Nordsee.', 'Rotary tidal stream of the North Sea.'], ['Kaum Gezeiten, schwache Windströmung.', 'Hardly any tide, weak wind-driven current.'], ['Kaum Gezeiten, schwacher Ausstrom.', 'Hardly any tide, weak outflow.'],
  // Season, light and layering (shared/climate.ts)
  ['Januar', 'January'], ['Februar', 'February'], ['März', 'March'], ['April', 'April'], ['Mai', 'May'], ['Juni', 'June'], ['Juli', 'July'], ['August', 'August'], ['September', 'September'], ['Oktober', 'October'], ['November', 'November'], ['Dezember', 'December'],
  ['Polarnacht: auch mittags dunkel', 'polar night: dark even at noon'], ['Polarnacht: mittags nur Dämmerung', 'polar night: only twilight at noon'], ['Mitternachtssonne: die Sonne geht nicht unter', 'midnight sun: the sun does not set'], ['Helle Nächte: nachts nur Dämmerung', 'light nights: only twilight at night'],
  ['scharfe, flache Sommerschicht', 'sharp, shallow summer layer'], ['tief durchmischt, schwache Schicht', 'mixed to depth, weak layer'], ['mittlere Schicht', 'moderate layer'],
  ['kaltes Wasser bis oben: keine Schicht, Schall bleibt dicht unter der Oberfläche', 'cold water up to the top: no layer, sound stays close below the surface'], ['dünne, schwache Schmelzwasserschicht', 'thin, weak meltwater layer'],
  ['Winterdurchmischung, tiefe Schicht', 'winter mixing, deep layer'], ['flache, kräftige Sommerschicht', 'shallow, strong summer layer'], ['Salzgehaltssprung (Halokline): eine harte Grenze', 'salinity step (halocline): a hard boundary'],
  ['Süßwasserdecke der Schneeschmelze', 'fresh-water lid from the snow melt'], ['schwache Winterschicht', 'weak winter layer'],
  // The moon (shared/moon.ts)
  ['Neumond: mondlose, dunkle Nacht', 'new moon: a dark, moonless night'], ['Vollmond', 'full moon'], ['NEUMOND', 'NEW MOON'], ['VOLLMOND', 'FULL MOON'], ['UNTER', 'BELOW HORIZON'],
];

/** Whole texts with something variable in them; see `Rule` in index.ts. */
export const EN_PLACES_RULES: [RegExp, string][] = [
  [/^Fähre (.+–.+)$/i, 'Ferry $1'],
  [/^(\S+) im Gebiet (.+)$/, '@1 in the area @2'],
  [/^Strömung: (.+)$/, 'Current: @1'], [/^Mond: (.+)$/, 'Moon: @1'],
  [/^(.+), steht bei Beginn (.+)° hoch$/, '@1, $2° up at the start'],
  [/^(.+), steht bei Beginn (.+)° hoch, geht um (.+) unter$/, '@1, $2° up at the start, sets at $3'],
  [/^(.+), geht um (.+) auf$/, '@1, rises at $2'], [/^(.+), bleibt unter dem Horizont$/, '@1, stays below the horizon'],
  [/^zunehmender Mond, (.+) % beleuchtet$/, 'waxing moon, $1 % lit'], [/^abnehmender Mond, (.+) % beleuchtet$/, 'waning moon, $1 % lit'],
  [/^(MOND )?(\d+) % ZUN\.$/, '$1$2 % WAXING'], [/^(MOND )?(\d+) % ABN\.$/, '$1$2 % WANING'], [/^(.+) (\d+)° HOCH$/, '$1 $2° UP'], [/^UNTERGANG (\S+)$/, 'SETS $1'], [/^AUFGANG (\S+)$/, 'RISES $1'],
];
