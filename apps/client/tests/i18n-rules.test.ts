import { beforeAll, describe, expect, it, vi } from 'vitest';

let i18n: typeof import('../src/i18n/index.js');
beforeAll(async () => {
  vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'tk_lang' ? 'en' : null), setItem: () => undefined });
  vi.stubGlobal('location', { port: '' });
  i18n = await import('../src/i18n/index.js');
  await i18n.loadLang();
});

describe('rules for whole texts', () => {
  it.each([
    // A group of a rule is translated in turn, numbers get English decimals and units
    ['Strömung: Starker Gezeitenstrom durch die Enge, alle sechs Stunden kenternd.', 'Current: Strong tidal stream through the narrows, turning every six hours.'],
    ['März im Gebiet Straße von Messina', 'March in the area Strait of Messina'],
    ['Ziel zu nah · mindestens 1,5 km', 'Target too close · at least 1.5 km'],
    ['STANDORT DURCH LANDPEILUNG · ± 0,4 SM', 'FIX BY LAND BEARING · ± 0.4 NM'],
    ['WASSEREINBRUCH IM BUGRAUM', 'FLOODING IN THE BOW ROOM'],
    // A rule for one part must not swallow the line around it
    ['SCHWACH · 12° (BESSER 30–60°)', 'WEAK · 12° (BETTER 30–60°)'],
    ['· FÄHRT EIN 40 % · SCHNORCHELT', '· LOWERING 40 % · SNORKELLING'],
  ])('%s', (de, en) => expect(i18n.t(de)).toBe(en));
});

it('the step list of the service record and the campaign have different names', () => {
  expect(i18n.t('Feldzug')).toBe('Campaign');
  expect(i18n.t('Kampagne')).toBe('Career path');
});

it('names of AI ships are translated inside longer texts', () => {
  expect(i18n.t('Auftrag an Zerstörer Falke · Punkte auf der Karte: Rechtsklick')).toBe('Task for Destroyer Falke · points on the chart: right-click');
  expect(i18n.t('Auftrag an Minensucher Seestern')).toBe('Task for Minehunter Seestern');
  expect(i18n.t('Funkspruch von Horchschiff Triton')).toMatch(/Surveillance ship Triton$/);
  expect(i18n.radioText('Zerstörer Falke: VERFOLGE U-BOOT-KONTAKT')).toBe('Destroyer Falke: PROSECUTING SUBMARINE CONTACT');
});

describe('radio log', () => {
  it('translates the calls the game sends', () => {
    expect(i18n.radioText('S-14: Konvoi gesichtet · S07 Peilung 052°')).toBe('S-14: Convoy sighted · S07 bearing 052°');
    expect(i18n.radioText('F-12: VERFOLGE U-BOOT-KONTAKT · DATUM 12')).toBe('F-12: PROSECUTING SUBMARINE CONTACT · DATUM 12');
    expect(i18n.radioText('KI-Geleit-1: VERFOLGE U-BOOT-KONTAKT')).toBe('KI-Geleit-1: PROSECUTING SUBMARINE CONTACT');
  });
  it('leaves what players type alone', () => {
    expect(i18n.radioText('Anna: Kontakt links, ich tauche')).toBe('Anna: Kontakt links, ich tauche');
    expect(i18n.radioText('Anna: Zentrale')).toBe('Anna: Zentrale');
  });
});

describe('canvas text', () => {
  it('translates labels with numbers and keeps each number', () => {
    expect(i18n.canvasText('GRUND 138 M')).toBe('BOTTOM 138 M');
    expect(i18n.canvasText('GRUND 142 M')).toBe('BOTTOM 142 M');
    expect(i18n.canvasText('4 KN VORAUS')).toBe('4 KN AHEAD');
    expect(i18n.canvasText('TIEFE ~3,1 KM')).toBe('DEPTH ~3.1 KM');
    expect(i18n.canvasText('TIEFE ~3,2 KM')).toBe('DEPTH ~3.2 KM');
  });
  it('leaves names and English thousands as they are', () => {
    expect(i18n.canvasText('S07')).toBe('S07');
    expect(i18n.canvasText('50,000')).toBe('50,000');
    expect(i18n.canvasText('4,5')).toBe('4.5');
  });
});

it('aria-label is translated and watched like title and placeholder', () => {
  expect(i18n.ATTRS).toContain('aria-label');
  const attrs = new Map([['aria-label', 'Entfernung'], ['title', 'Zielkurs']]);
  const button = Object.assign(Object.create(null) as object, {
    nodeType: 1, classList: { contains: () => false }, closest: () => null, getAttribute: (a: string) => attrs.get(a) ?? null, setAttribute: (a: string, v: string) => attrs.set(a, v), querySelectorAll: () => [],
  });
  let watched: MutationObserverInit | undefined;
  let changed: MutationCallback | undefined;
  vi.stubGlobal('Node', class { static TEXT_NODE = 3; static ELEMENT_NODE = 1; });
  vi.stubGlobal('NodeFilter', { SHOW_TEXT: 4 });
  vi.stubGlobal('Element', class { static [Symbol.hasInstance] = (x: unknown) => x === button; });
  vi.stubGlobal('CanvasRenderingContext2D', class {});
  vi.stubGlobal('MutationObserver', class { constructor(cb: MutationCallback) { changed = cb; } observe(_t: unknown, o: MutationObserverInit) { watched = o; } });
  vi.stubGlobal('document', { documentElement: {}, createElement: () => ({ dataset: {} }), createTreeWalker: () => ({ nextNode: () => null }), body: Object.assign(button, { appendChild: () => undefined }) });
  i18n.initI18n();
  expect(attrs.get('aria-label')).toBe('Range');
  expect(attrs.get('title')).toBe('Target course');
  expect(watched?.attributeFilter?.join()).toBe('title,placeholder,aria-label');
  attrs.set('aria-label', 'Zielfahrt');
  changed!([{ type: 'attributes', attributeName: 'aria-label', target: button } as unknown as MutationRecord], undefined as never);
  expect(attrs.get('aria-label')).toBe('Target speed');
});
