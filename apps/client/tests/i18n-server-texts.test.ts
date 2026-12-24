import { beforeAll, describe, expect, it, vi } from 'vitest';

let t: (de: string) => string;
beforeAll(async () => {
  vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'tk_lang' ? 'en' : null), setItem: () => undefined });
  vi.stubGlobal('location', { port: '' });
  const i18n = await import('../src/i18n/index.js');
  await i18n.loadLang();
  t = i18n.t;
});

describe('server texts in English', () => {
  it.each([
    ['Eskorte: 1 Geleitschiff mit Schleppsonar und U-Jagd-Raketen', 'Escort: 1 escort ship with towed array and ASW rockets'],
    ['Eskorte: 3 Geleitschiffe mit Schleppsonar, Hubschrauber und U-Jagd-Raketen', 'Escort: 3 escort ships with towed array, helicopter and ASW rockets'],
    ['GESTOPPT: EREIGNIS', 'STOPPED: EVENT'],
    ['Zu viele Partien von deinem Anschluss', 'Too many matches from your connection'],
    ['Auf höchstens 12 km heran und den Kontakt halten, ohne selbst gehört zu werden', 'Close to within 12 km and hold the contact without being heard yourself'],
  ])('%s', (de, en) => expect(t(de)).toBe(en));
});
