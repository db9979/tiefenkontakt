import type * as En from './dict-en.js';

/**
 * Language switch. The UI is written in German; for English, rendered text nodes and
 * title/placeholder/aria-label attributes are translated as they appear: dictionary first, then
 * the rules for whole texts, then phrase rules for whatever is left. Canvas text goes through
 * the same steps once per shape of text (see canvasText). In the radio log only the calls the
 * game itself sends are translated; what players type stays as it is.
 */

export type Lang = 'de' | 'en';
export const lang: Lang = (localStorage.getItem('tk_lang') as Lang | null) ?? (navigator.language.startsWith('de') ? 'de' : 'en');

// English dictionaries: loaded by loadLang() before the first screen (empty in German)
let dict: Map<string, string> = new Map();
let canvasDict: Map<string, string> = new Map();
let PHRASES: typeof En.PHRASES = [];
let RULES: Rule[] = [];
let RADIO_RULES: Rule[] = [];
let IN_ROW: typeof En.IN_ROW = [];
let SHIPS: typeof En.SHIPS = [];

/**
 * A whole text with something variable in it. In the English, `$1` is the group as it stands
 * (with English decimals and units), `@1` the group translated in turn.
 */
export type Rule = [RegExp, string];
const memo = new Map<string, string>();

/** Translate one string for the current language (German passes through). */
export function t(de: string): string {
  if (lang === 'de') return de;
  const m = memo.get(de);
  if (m !== undefined) return m;
  const out = translate(de);
  if (location.port === '5173') (window as unknown as { __tkT?: typeof t }).__tkT = t;
  // Dev aid: collect what still looks German (window.__tkUntranslated)
  if (location.port === '5173' && /[äöüÄÖÜß]|\b(und|der|die|das|nicht|mit|auf|kein|wird|ist|UND|DER|DIE|NICHT|MIT|AUF|KEIN|IST|BEI|ZUM)\b/.test(out)) {
    ((window as unknown as { __tkUntranslated?: Set<string> }).__tkUntranslated ??= new Set()).add(out);
  }
  if (memo.size > 5000) memo.clear();
  memo.set(de, out);
  return out;
}

/** Names of AI ships inside a longer text: "Zerstörer Falke" → "Destroyer Falke". */
const ships = (s: string): string => SHIPS.reduce((o, [re, en]) => o.replace(re, en), s);

/** "4,5 SM" → "4.5 NM"; "50,000" is an English thousand, not a German decimal. */
const figures = (s: string): string => ships(s).replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2').replace(/(\d|\d [–-]) SM\b/g, '$1 NM');

function byRule(de: string, rules: Rule[]): string | undefined {
  const whole = de.includes(' · ');
  for (const [re, en] of rules) {
    // A rule that has no " · " itself is for one part of a line, not for the line
    if (whole && !re.source.includes('·')) continue;
    const m = re.exec(de);
    if (m) return en.replace(/([$@])(\d)/g, (_all, how: string, n: string) => (how === '@' ? translate(m[Number(n)] ?? '') : figures(m[Number(n)] ?? '')));
  }
  return undefined;
}

/** A text that is known as a whole. */
const known = (de: string): string | undefined => dict.get(de) ?? byRule(de, RULES);

function translate(de: string): string {
  const hit = known(de);
  if (hit !== undefined) return hit;
  // Bullets and markers in front of a known sentence: "▸ Güte über 60 % bringen"
  const lead = /^([▸·✓•–⚠\s]+)(.+)$/.exec(de);
  if (lead) return lead[1]! + translate(lead[2]!);
  // Sort arrows after a column name: "PEILUNG ▲", or a separator before the next element
  const tail = /^(.+?)( [▲▼·])$/.exec(de);
  if (tail) return translate(tail[1]!) + tail[2]!;
  // Composite labels like "1 · OPZ" or "Westbund · Geleitschutz": translate each part
  const parts = de.includes(' · ') ? de.split(' · ').map((p) => ({ p, en: known(p) ?? (/[A-Za-zÄÖÜäöü]/.test(p) ? undefined : figures(p)) })) : undefined;
  // Every part known: done (the phrase rules below are for German text, not for our English)
  if (parts?.every((x) => x.en !== undefined)) return parts.map((x) => x.en!).join(' · ');
  // A list of known words: "Ping gehört, Rumpfsonar"
  const list = de.includes(', ') ? de.split(', ').map((p) => dict.get(p)) : [];
  if (list.length && list.every((p) => p !== undefined)) return list.join(', ');
  let out = ships(parts ? parts.map((x) => x.en ?? x.p).join(' · ') : de);
  for (const [re, rep] of PHRASES) out = out.replace(re, rep);
  out = out.replace(/^(\d+ · )(.+)$/, (_m, n: string, rest: string) => n + (dict.get(rest) ?? rest));
  return out;
}

function translateText(node: Text): void {
  const raw = node.data;
  const s = raw.trim();
  if (!s || !(/[A-Za-zÄÖÜäöü]{2}/.test(s) || /\d,\d/.test(s))) return;
  const norm = s.replace(/\s+/g, ' ');
  // Our own output comes back through the observer: translating it again would undo e.g.
  // "50,000" (English thousands) as if it were a German decimal comma
  if (produced.has(norm)) return;
  const at = node.parentElement;
  const inRow = IN_ROW.find(([de, row]) => de === norm && row.test(at?.closest('.row')?.textContent?.trim() ?? ''));
  const en = inRow?.[2] ?? (at?.classList.contains('rline') ? radioText(norm) : t(norm));
  if (en !== norm) node.data = raw.replace(s, mark(en));
}

/** Texts this module wrote into the page. */
const produced = new Set<string>();
const mark = (en: string): string => {
  if (produced.size > 5000) produced.clear();
  produced.add(en);
  return en;
};

export const ATTRS = ['title', 'placeholder', 'aria-label'];
/** Not ours to translate: players' text, and style blocks inside panels ("minmax(0,1fr)" reads like a decimal comma). */
const SKIP = 'input, textarea, style, script, [data-noi18n]';
/** The labels of an input or text area are ours, only what is typed into it is not. */
const SKIP_ATTR = 'style, script, [data-noi18n]';

/** One line of the radio log, "SENDER: message": the game's own calls, never a player's words. */
export function radioText(s: string): string {
  const m = /^(.+?: )(.+)$/.exec(s);
  const en = m && lang !== 'de' ? byRule(m[2]!, RADIO_RULES) : undefined;
  return en === undefined ? s : ships(m![1]!) + en;
}

/** Translate one attribute of one element (an attribute change says nothing about the subtree). */
function translateAttr(el: Element, a: string): void {
  if (el.closest(SKIP_ATTR)) return;
  const v = el.getAttribute(a);
  if (v && !produced.has(v)) {
    // A tooltip may have several lines, each a text of its own
    const en = v.split('\n').map(t).join('\n');
    if (en !== v) el.setAttribute(a, mark(en));
  }
}

function translateTree(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) {
    if (!root.parentElement?.closest(SKIP)) translateText(root as Text);
    return;
  }
  // By node type, not class: elements of the second window are of that window's classes
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  translateElement(root as Element);
}

function translateElement(root: Element): void {
  for (const a of ATTRS) translateAttr(root, a);
  if (root.closest(SKIP)) return;
  for (const el of root.querySelectorAll(ATTRS.map((a) => `[${a}]`).join())) for (const a of ATTRS) translateAttr(el, a);
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.parentElement?.closest(SKIP)) translateText(n as Text);
  }
}

export function setLang(l: Lang): void {
  localStorage.setItem('tk_lang', l);
  location.reload();
}

/** Fetch the English dictionaries (a chunk of their own); resolves at once in German. */
export async function loadLang(): Promise<void> {
  if (lang === 'de') return;
  const en = await import('./dict-en.js');
  dict = en.dict;
  canvasDict = en.canvasDict;
  PHRASES = en.PHRASES;
  RULES = en.RULES;
  RADIO_RULES = en.RADIO_RULES;
  IN_ROW = en.IN_ROW;
  SHIPS = en.SHIPS;
}

/** Start translating the page (no-op in German) and show the DE/EN switch. */
export function initI18n(): void {
  document.documentElement.lang = lang;
  const sw = document.createElement('button');
  sw.className = 'langbtn';
  sw.dataset.noi18n = '1';
  sw.textContent = lang === 'de' ? 'EN' : 'DE';
  sw.title = lang === 'de' ? 'Switch to English' : 'Auf Deutsch umschalten';
  sw.onclick = () => setLang(lang === 'de' ? 'en' : 'de');
  document.body.appendChild(sw);
  if (lang === 'de') return;
  patchCanvas();
  translatePage(document.body);
}

/** Translate a page and everything that appears in it (the game's page, or the second window's). */
export function translatePage(body: HTMLElement, signal?: AbortSignal): void {
  if (lang === 'de') return;
  translateTree(body);
  // Only what the records name: the changed text node, the changed attribute, the added
  // subtrees (new, so they must be walked) — never the element's whole subtree again
  const mo = new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'characterData') {
        if (m.target.isConnected) translateTree(m.target);
      } else if (m.type === 'attributes') {
        if (m.attributeName && m.target.nodeType === Node.ELEMENT_NODE) translateAttr(m.target as Element, m.attributeName);
      } else {
        // Nodes added and removed again within the same batch (panels rebuilt 10×/s) are skipped
        m.addedNodes.forEach((n) => n.isConnected && translateTree(n));
      }
    }
  });
  mo.observe(body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  signal?.addEventListener('abort', () => mo.disconnect());
}

/**
 * Canvas labels (plot, waterfall, scope, depth profile). They are drawn every frame and change
 * with every number in them, so a text is translated once per shape (the text with its digits
 * blanked out; a lone "1" counts as a digit of its own because of the singular). The next text
 * of that shape only gets its own numbers put into the same English.
 */
type Shape = (string | number)[] | 'whole';
const shapes = new Map<string, Shape>();
export function canvasText(s: string): string {
  const hit = canvasDict.get(s) ?? dict.get(s);
  if (hit !== undefined) return hit;
  if (!/[A-Za-zÄÖÜäöü]{2}/.test(s)) return figures(s);
  const key = s.replace(/\d+/g, (d) => (d === '1' ? '1' : '0'.repeat(d.length)));
  let shape = shapes.get(key);
  if (!shape) {
    if (shapes.size > 3000) shapes.clear();
    shapes.set(key, (shape = shapeOf(s)));
  }
  if (shape === 'whole') return wholeText(s);
  const nums = s.match(/\d+/g) ?? [];
  return shape.map((x) => (typeof x === 'number' ? nums[x]! : x)).join('');
}

const wholeText = (s: string): string => (s.includes(' · ') ? s.split(' · ').map((p) => canvasDict.get(p) ?? t(p)).join(' · ') : t(s));

/** English pieces and places for the numbers; 'whole' if the translation moves or drops numbers. */
function shapeOf(s: string): Shape {
  const en = s.includes(' · ') && !byRule(s, RULES) && s.split(' · ').some((p) => canvasDict.has(p)) ? wholeText(s) : t(s);
  const nums = s.match(/\d+/g) ?? [];
  if (nums.join() !== (en.match(/\d+/g) ?? []).join()) return 'whole';
  let i = 0;
  return en.split(/(\d+)/).map((x) => (/^\d+$/.test(x) ? i++ : x));
}

function patchCanvas(): void {
  const proto = CanvasRenderingContext2D.prototype;
  const fill = proto.fillText;
  const stroke = proto.strokeText;
  const measure = proto.measureText;
  const tr = (s: string) => (typeof s === 'string' ? canvasText(s) : s);
  proto.fillText = function (this: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth?: number) {
    return maxWidth === undefined ? fill.call(this, tr(text), x, y) : fill.call(this, tr(text), x, y, maxWidth);
  };
  proto.strokeText = function (this: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth?: number) {
    return maxWidth === undefined ? stroke.call(this, tr(text), x, y) : stroke.call(this, tr(text), x, y, maxWidth);
  };
  proto.measureText = function (this: CanvasRenderingContext2D, text: string) {
    return measure.call(this, tr(text));
  };
}
