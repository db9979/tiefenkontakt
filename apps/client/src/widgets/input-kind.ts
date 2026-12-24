import { lang, t } from '../i18n/index.js';

/** The main pointer is a finger (phone, tablet): no right mouse button, usually no keyboard. */
export const coarsePointer = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

const DE: [RegExp, string][] = [
  [/RECHTSKLICK (?:\/|ODER) LANGE TIPPEN/g, 'LANGE DRÜCKEN'],
  [/RECHTSKLICK (?=AUF|IN)/g, 'LANGER DRUCK '],
  [/RECHTSKLICK/g, 'LANGE DRÜCKEN'],
  [/per Rechtsklick/g, 'per langem Druck'],
  [/(^|[.:] )Rechtsklick/g, '$1Langer Druck'],
  [/Rechtsklick/g, 'langer Druck'],
];
const EN: [RegExp, string][] = [
  [/RIGHT-CLICK (?:\/|OR) LONG PRESS/g, 'LONG PRESS'],
  [/RIGHT-CLICK/g, 'LONG PRESS'],
  [/Right-click \(long press on touch\)/g, 'A long press'],
  [/Right-click/g, 'Long press'],
  [/right-click/g, 'long press'],
];

/**
 * A hint that names the right mouse button, worded for the device: with a finger the same menu
 * opens on a long press (touch.ts). In English the text is translated here first, so the
 * dictionaries need only the mouse wording. Text without a right click comes back unchanged.
 */
export function touchText(de: string, touch = coarsePointer()): string {
  if (!touch) return de;
  return (lang === 'en' ? EN : DE).reduce((s, [re, by]) => s.replace(re, by), t(de));
}
