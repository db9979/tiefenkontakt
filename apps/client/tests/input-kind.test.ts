import { beforeEach, describe, expect, it, vi } from 'vitest';

/** On a touch device every hint that names the right mouse button says "long press". */
async function load(language: 'de' | 'en') {
  vi.resetModules();
  vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'tk_lang' ? language : null), setItem: () => undefined, removeItem: () => undefined });
  vi.stubGlobal('location', { port: '', protocol: 'http:', host: 'localhost' });
  vi.stubGlobal('navigator', { language: 'de-DE' });
  const i18n = await import('../src/i18n/index.js');
  await i18n.loadLang();
  const kind = await import('../src/widgets/input-kind.js');
  const steps = await import('../src/screens/help-steps.js');
  const lessons = await import('../src/widgets/tutorial.js');
  const texts = [
    'KLICK WÄHLT · RECHTSKLICK = KURS', 'KLICK WÄHLT · RECHTSKLICK = KURS / RAKETE / BOJE', 'RECHTSKLICK = RAKETE HIERHER', '(RECHTSKLICK / LANGE TIPPEN)',
    'Ziehen verschiebt, Rad oder + − zoomt, ◎ zentriert. Linksklick wählt einen Kontakt. Rechtsklick öffnet Aktionen: Kurs, Waffen, TMA.',
    ...Object.values(steps.STATION_STEPS).flat(),
    ...Object.values(lessons.LESSON_STEPS).flatMap((l) => l.steps.map((s) => s.do)),
  ];
  return { ...i18n, ...kind, texts };
}

beforeEach(() => vi.unstubAllGlobals());

describe('touchText', () => {
  it('German: no right click left on touch, nothing changed with a mouse', async () => {
    const { touchText, texts } = await load('de');
    for (const x of texts) {
      expect(touchText(x, false)).toBe(x);
      expect(touchText(x, true)).not.toMatch(/rechtsklick/i);
    }
    expect(touchText('KLICK WÄHLT · RECHTSKLICK = KURS', true)).toBe('KLICK WÄHLT · LANGE DRÜCKEN = KURS');
    expect(touchText('Erzeuge eine Lösung: „Auto-TMA“ oder Rechtsklick auf die Karte „TMA-Lösung hierher“.', true)).toContain('oder langer Druck auf die Karte');
  });

  it('English: translated first, then worded for the finger; the page translation leaves it alone', async () => {
    const { touchText, texts, t } = await load('en');
    // A text without an English entry stays German (dictionaries: i18n-*.test.ts)
    for (const x of texts.filter((y) => t(y) !== y)) {
      const out = touchText(x, true);
      expect(out).not.toMatch(/right-click|rechtsklick/i);
      expect(t(out)).toBe(out);
    }
    expect(touchText('KLICK WÄHLT · RECHTSKLICK = KURS', true)).toBe('CLICK SELECTS · LONG PRESS = COURSE');
  });
});
