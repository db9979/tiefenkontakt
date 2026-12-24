/** Every text in a source file that can reach the screen, as the page will show it (read from the syntax tree). */
import { readFileSync } from 'node:fs';
import ts from 'typescript';

export interface SourceText {
  file: string;
  line: number;
  /** The same text with different fillers in place of its variables; one of them translated is enough. */
  variants: string[];
}

/** What a `${…}` may stand for: numbers, a decimal, a contact number, a name, a word of the game. */
const FILL = ['12', '1', '4,5', '045', 'S07', '12,5', 'Xylo', 'IM BUGRAUM', 'FREGATTE', 'Vollmond', 'Süd', ''];
const SKIP_CALLS = /^(console\.|log(ger)?\b|querySelector|\$|document\.|addEventListener|import)/;

/** Text nodes and shown attributes of a piece of HTML; a plain text comes back as it is. */
export function shownParts(s: string): string[] {
  const out: string[] = [];
  for (const m of s.matchAll(/\b(?:title|placeholder|aria-label)="([^"]*)"/g)) out.push(m[1]!);
  const bare = s
    .replace(/<style[\s\S]*?<\/style>/g, '')
    // A piece that starts or ends inside a tag
    .replace(/^[^<>]*"[^<>]*>/, '\u0000')
    .replace(/<[a-z/!][^>]*(>|$)/gi, '\u0000');
  out.push(...bare.split('\u0000'));
  return out.map((p) => p.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()).filter((p) => /[A-Za-zÄÖÜäöüß]{2}/.test(p));
}

/** Names for the program, not for the player: ids and keys, paths, selectors, styles, media queries, headers, database statements. */
const CODE = new RegExp(['[a-zäöüß\\d_.-]+', '[a-z]+[A-Z\\d][A-Za-z\\d]*', '[a-z/.?&#{\\d$\u0001][^ ]*[/=.:#][^ ]*', 'tk[_.].*', '[#.[].*', '\\([a-z-]+: .*\\)', '[a-z]+[:[(].*[\\])]', '(input|button|select|textarea|canvas)[,: ].*',
  '\\s*(CREATE|ALTER|SELECT|INSERT|UPDATE|DELETE|PRAGMA|BEGIN|COMMIT|ROLLBACK)\\b.*', '(POST|GET|Host|Bearer|SIG[A-Z]+)\\b.*', '[a-z]{2}-[A-Z]{2}', '[a-z-]+:[^ ].*;.*', '[a-z]+/.*', '(data-[a-z]+=.*|.*[\\d\u0001]px)( .*|$)', '(Key[A-Z]|Digit\\d|(Arrow|Page)(Up|Down|Left|Right))', '(Http|HTTP).*', '\\s*\\.[a-z-]+ .*\\{.*'].map((x) => `^${x}$`).join('|'), 's');

/** Not shown: import paths, keys, types, comparisons, case labels, lookups, log lines. */
function hidden(n: ts.Node): boolean {
  const p = n.parent;
  if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isLiteralTypeNode(p) || ts.isCaseClause(p) || ts.isElementAccessExpression(p) || ts.isExternalModuleReference(p)) return true;
  if ((ts.isPropertyAssignment(p) || ts.isPropertySignature(p)) && p.name === n) return true;
  if (ts.isBinaryExpression(p) && /^(={2,3}|!={1,2})$/.test(p.operatorToken.getText())) return true;
  // The source gives both languages itself: L('…', '…'), lang === 'en' ? '…' : '…'
  if (ts.isCallExpression(p) && ['L'].includes(p.expression.getText())) return true;
  for (let c: ts.Node = n; c.parent && !ts.isStatement(c); c = c.parent) {
    const q = c.parent;
    if (ts.isConditionalExpression(q) && c !== q.condition && /^(en|lang === '(en|de)')$/.test(q.condition.getText())) return true;
  }
  if (ts.isCallExpression(p) && SKIP_CALLS.test(p.expression.getText().split('.').slice(-2).join('.'))) return true;
  return false;
}

/** The texts an expression inside a template can turn into, if they are written right there. */
function choices(e: ts.Expression): string[] | undefined {
  if (ts.isParenthesizedExpression(e)) return choices(e.expression);
  if (ts.isStringLiteralLike(e)) return [e.text];
  if (ts.isConditionalExpression(e)) {
    const a = choices(e.whenTrue);
    const b = choices(e.whenFalse);
    return a || b ? [...(a ?? ['\u0001']), ...(b ?? ['\u0001'])] : undefined;
  }
  if (ts.isTemplateExpression(e)) return expand(e);
  return undefined;
}

/** All readings of a template; \u0001 stands for a value. */
function expand(t: ts.TemplateExpression): string[] {
  let out = [t.head.text];
  for (const s of t.templateSpans) {
    const c = choices(s.expression) ?? ['\u0001'];
    out = out.flatMap((o) => c.map((x) => o + x + s.literal.text)).slice(0, 48);
  }
  return out;
}

export function textsOf(file: string): SourceText[] {
  const src = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const out: SourceText[] = [];
  const add = (n: ts.Node, s: string): void => {
    for (const part of CODE.test(s) ? [] : shownParts(s)) {
      const line = src.getLineAndCharacterOfPosition(n.getStart()).line + 1;
      out.push({ file, line, variants: part.includes('\u0001') ? FILL.map((f) => part.replaceAll('\u0001', f)) : [part] });
    }
  };
  const visit = (n: ts.Node): void => {
    if ((ts.isStringLiteralLike(n) || ts.isTemplateExpression(n)) && hidden(n)) return;
    if (ts.isStringLiteralLike(n)) add(n, n.text);
    else if (ts.isTemplateExpression(n)) for (const s of expand(n)) add(n, s);
    // A choice inside a template is read there, together with its sentence
    ts.forEachChild(n, (c) => {
      if (ts.isTemplateExpression(n) && ts.isTemplateSpan(c) && choices(c.expression) && !ts.isTemplateExpression(c.expression)) {
        const inner = c.expression;
        ts.forEachChild(inner, (g) => { if (!ts.isStringLiteralLike(g) && !ts.isTemplateExpression(g)) visit(g); });
        return;
      }
      visit(c);
    });
  };
  visit(src);
  return out;
}
