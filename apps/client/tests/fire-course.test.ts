import { beforeAll, describe, expect, it, vi } from 'vitest';

let warn: typeof import('../src/widgets/fire-guard.js')['aimWarning'];
let i18n: typeof import('../src/i18n/index.js');
beforeAll(async () => {
  vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'tk_lang' ? 'en' : null), setItem: () => undefined });
  vi.stubGlobal('location', { port: '', protocol: 'http:', host: 'localhost' });
  vi.stubGlobal('document', { documentElement: {}, createElement: () => ({}) });
  i18n = await import('../src/i18n/index.js');
  await i18n.loadLang();
  warn = (await import('../src/widgets/fire-guard.js')).aimWarning;
});

describe('torpedo course of another contact', () => {
  it('warns only when it was computed for a contact other than the one picked', () => {
    expect(warn('S3', 'S5')).toBe('KURS FÜR S3');
    expect(warn('S3', 'S3')).toBeUndefined();
    // Typed by hand, or no contact picked
    expect(warn(undefined, 'S5')).toBeUndefined();
    expect(warn('S3', undefined)).toBeUndefined();
  });

  it('reads well in English', () => {
    expect(i18n.t('KURS FÜR S3')).toBe('COURSE FOR S3');
    expect(i18n.t('KURS FÜR S3 – NOCHMAL')).toBe('COURSE FOR S3 – AGAIN');
    expect(i18n.t('Schusskurs für S3 gerechnet, gewählt ist S5: „Lösung übernehmen“ rechnet ihn neu')).toBe('Firing course computed for S3, but S5 is selected: “Use solution” computes it anew');
    expect(i18n.t('KEINE VERBINDUNG · BEFEHL NICHT GESENDET')).toBe('NO CONNECTION · ORDER NOT SENT');
  });
});
