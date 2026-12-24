import { readdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { NAMES, englishWords, germanFinder, leftoverFinder } from './german.js';
import { textsOf } from './i18n-extract.js';

const ROOT = resolve(__dirname, '../../..');
let t: (de: string) => string;
let german: (text: string) => string[];
beforeAll(async () => {
  vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'tk_lang' ? 'en' : null), setItem: () => undefined });
  vi.stubGlobal('location', { port: '' });
  const i18n = await import('../src/i18n/index.js');
  await i18n.loadLang();
  t = (de) => (i18n.t(de) === de ? i18n.radioText(`X: ${de}`).slice(3) : i18n.t(de));
  const en = await import('../src/i18n/dict-en.js');
  const english = englishWords([...en.dict.values(), ...en.canvasDict.values(), ...[...en.PHRASES, ...en.RULES, ...en.RADIO_RULES].map(([, rep]) => rep)]);
  const [sure, left] = [germanFinder(en.dict.keys(), english, NAMES), leftoverFinder(english, NAMES)];
  german = (x) => [...new Set([...sure(x), ...left(x)])];
});
const files = (dir: string, skip: RegExp): string[] => readdirSync(join(ROOT, dir), { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.ts') && !skip.test(f)).map((f) => join(ROOT, dir, f));

function untranslated(list: string[]): string[] {
  const out = new Set<string>();
  for (const f of list) for (const s of textsOf(f)) {
    // Element ids, tag names, selectors and CSS, never shown
    if (s.variants.every((v) => /^(fld|dlg|tk)-|^--col|^[\d.]*fr$|^(CANVAS|TEXTAREA)$|^:scope |^style, link/.test(v))) continue;
    const left = s.variants.map((v) => ({ v, en: t(v) })).map((x) => ({ ...x, de: german(x.en) }));
    if (left.some((x) => !x.de.length)) continue;
    const best = left.sort((a, b) => a.de.length - b.de.length)[0]!;
    out.add(`${relative(ROOT, s.file)}:${s.line} ${best.v}  =>  ${best.en}  [${best.de.join(' ')}]`);
  }
  return [...out];
}

describe('no German left in English mode', () => {
  it.each([['packages/shared/src', /^$/], ['apps/server/src', /mail|admin|watchdog|alerts\.|arena|real-balance|backup/], ['apps/client/src', /^i18n|callouts|sea3d|input-kind/]] as [string, RegExp][])('%s', (dir, skip) => {
    const u = untranslated(files(dir, skip));
    if (process.env.DUMP) writeFileSync(join(process.env.DUMP, dir.replace(/\W/g, '_')), u.join('\n'));
    expect(u).toEqual([]);
  });
  it('translates the name of a lesson match inside the lobby title', () => {
    expect(t('PARTIE „Ausbildung: Erste Feindfahrt“')).toBe('MATCH “Training: First patrol”');
    expect(t('PARTIE „Gegen die KI“')).toBe('MATCH “Against the AI”');
    expect(german(t('PARTIE „Kampagne: Geleit nach Westen“'))).not.toContain('kampagne');
    // A player's own name for a match stays as it is
    expect(t('PARTIE „Nordwache“')).toBe('MATCH “Nordwache”');
  });
  it('translates the tooltip of a log line behind its time', () => {
    expect(t('T+00:45 Navigator: Untiefe voraus in 0,3 SM – Kurs ändern!')).toBe('T+00:45 Navigator: shoal ahead in 0.3 NM – change course!');
    expect(t('T+01:10 FLUGABWEHR · ZIEL ABGESCHOSSEN · FERNAUFKLÄRER')).not.toMatch(/ZIEL|ABGESCHOSSEN/);
  });
});
