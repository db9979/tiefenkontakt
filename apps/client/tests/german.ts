/**
 * Does a text still contain German? Nobody keeps the word lists by hand: they come from the
 * dictionaries themselves. English is every word the translator can write; German is every word
 * it translates away. Used by i18n-coverage.test.ts and, served by Vite, inside the page by
 * scripts/english-check.mjs.
 */

/** Little words that give away a sentence, whatever its nouns are. */
const SMALL = 'und oder der die das den dem des ein eine einen einem einer eines nicht kein keine keinen mit auf aus bei beim zum zur vom von für über unter nach vor wird werden wurde ist sind hat haben kann nur noch schon wenn weil sich dein deine deinen deiner du dir dich ihr wir uns sie ihn alle alles jede jeder jedes mehr sehr hier dort jetzt erst dann auch'.split(' ');

export const wordsOf = (s: string): string[] => s.toLowerCase().match(/[a-zäöüß]{2,}/g) ?? [];

/** Every word the translator can write. */
export function englishWords(outputs: Iterable<string>): Set<string> {
  const out = new Set<string>();
  for (const en of outputs) wordsOf(en).forEach((w) => out.add(w));
  return out;
}

/** For texts whose source is not known (the running page): words known to be German, and umlauts. */
export function germanFinder(keys: Iterable<string>, english: Set<string>, names: Set<string>): (text: string) => string[] {
  const german = new Set<string>(SMALL);
  for (const de of keys) wordsOf(de).forEach((w) => w.length > 2 && !english.has(w) && german.add(w));
  return (text) => wordsOf(text).filter((w) => !names.has(w) && (german.has(w) || /[äöüß]/.test(w)));
}

/** For texts from the German source after translation: everything that is neither English nor a name is left over. */
export function leftoverFinder(english: Set<string>, names: Set<string>): (text: string) => string[] {
  return (text) => wordsOf(text).filter((w) => !names.has(w) && !english.has(w));
}

/** Proper names, designations, units and words that are the same in both languages. */
export const NAMES = new Set<string>(wordsOf(`
  bathymetry assets grid truncated weapons system not installed scrypt HttpOnly SameSite Lax Secure public max age immutable frame ancestors ws HTTP RIFF WAVEfmt unhandled rejection crow smoke ph meta dasharray WL QR text too long nothing Num BACKUP DIR quot data sys
  AB-12 ant KI-Geleit-1 KI-Wolf-1 HS256 JWT stun snap cam frame bold blink banner selrow dp sel seg lm depth-callout langbtn themebtn POST YXZ sideU bowU GT SSM ETA NORM ENDFIRE ELEV STAB RT LT LB RB DPR ms Scope SMS sb
  Seewolf Ofotfjord Trondheimsfjord Varangerfjord Bornholmsgat Holy Loch Tarifa Tanger Villa San Giovanni Çanakkale Eceabat Gills Margaret Hope Gourock Dunoon Bodø Moskenes Rønne Ystad Helsinki Tallinn
  Seefalke Kormoran Taifun Zielspinne Ku Blitzauge Skorpion Lotse Möwe Albatros Libelle Kiebitz Seeschwalbe Nordlicht
  Aurora Spirit Venture Golden Crown Hanse Express Trader Nordsee Orion Skagerrak Kronprinsesse Baltic Star Herkules Wiking Fairplay IX Bugsier Mira Freya Gudrun Hvalur Dornbusch
  Königin Astrid Mitternachtssonne Royal Azur Dream Meteorit Polarfuchs Triton Walther Hansen Anna Lührs Osterriff Sigrid Küstenwind Eisbär Taimyr Isbrytaren Kap Nordost Falke Nordmark Atlantis Seestern Gidrolog Fjord`));
