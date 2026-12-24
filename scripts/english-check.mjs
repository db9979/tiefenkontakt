#!/usr/bin/env node
/**
 * German left in English mode: headless Chrome with the language set to English, against its own
 * game server and Vite (free ports, fresh database). Four tabs walk through the game, at the
 * same time or on a small machine one by one (sign-in, account and lobby, campaign, lessons, a submarine and a frigate match with every
 * station and panel, help, debrief) while a probe in the page notes every text it shows: text
 * nodes, title/placeholder/aria-label attributes and what is drawn on canvases. Fails with the
 * list of texts that still contain German (word list: apps/client/tests/german.ts).
 * The texts the server can send are covered without a browser by apps/client/tests/i18n-coverage.test.ts.
 *   node scripts/english-check.mjs     (CHROME_PATH=/path/to/chrome, DUMP=file for all texts seen)
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOOK, chromePath, freePort, log, openTab, prewarmVite, sleep, waitFor } from './cdp-tab.mjs';
import { fakeDebrief } from './theme-probe.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TMP = mkdtempSync(join(tmpdir(), 'tk-english-'));
const procs = [];
/** text → where it was seen first */
const found = new Map();
const all = new Set();

function run(cmd, args, opts = {}) {
  const p = spawn(cmd, args, { ...opts, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  p.out = '';
  for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (p.out += d));
  procs.push(p);
  return p;
}

/** Runs before the page's own scripts, so it sits below the translator's canvas hook and sees its output. */
const PROBE = `(() => {
  localStorage.setItem('tk_lang', 'en');
  const seen = window.__texts = new Map();
  const note = (kind, s) => { s = s.replace(/\\s+/g, ' ').trim(); if (/[A-Za-zÄÖÜäöüß]{2}/.test(s) && !seen.has(s)) seen.set(s, kind); };
  for (const k of ['fillText', 'strokeText']) {
    const f = CanvasRenderingContext2D.prototype[k];
    CanvasRenderingContext2D.prototype[k] = function (s, ...a) { note('canvas', String(s)); return f.call(this, s, ...a); };
  }
  window.__scan = () => {
    // The language switch appears when the dictionaries are loaded and the first pass is done
    if (!document.querySelector('.langbtn:not(.themebtn)')) return;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) if (!n.parentElement?.closest('script, style, textarea, [data-noi18n]')) note('text', n.data);
    for (const el of document.querySelectorAll('[title], [placeholder], [aria-label]')) {
      if (!el.closest('[data-noi18n]')) for (const a of ['title', 'placeholder', 'aria-label']) if (el.hasAttribute(a)) note(a, el.getAttribute(a));
    }
  };
  // Always in a timer of its own: the translator's mutation observer has run by then
  setInterval(window.__scan, 300);
  window.__scanSoon = () => new Promise((r) => setTimeout(() => r(__scan() ?? true)));
})()`;

/** Collects what the tab has shown since the last call. */
async function collect(tab, scene) {
  const r = await tab.ev(`(async () => {
    await __scanSoon();
    const { NAMES, englishWords, germanFinder } = await import('/tests/german.ts');
    const en = await import('/src/i18n/dict-en.ts');
    const find = (window.__find ??= germanFinder(en.dict.keys(), englishWords([...en.dict.values(), ...en.canvasDict.values(), ...[...en.PHRASES, ...en.RULES].map((x) => x[1])]), NAMES));
    const out = [...__texts].filter(([s]) => !window.__told?.has(s)).map(([s, kind]) => [s, kind, find(s)]);
    window.__told = new Set([...(window.__told ?? []), ...out.map((x) => x[0])]);
    return out;
  })()`);
  let n = 0;
  for (const [text, kind, words] of r) {
    all.add(`${kind}\t${text}`);
    if (!words.length || found.has(text)) continue;
    n++;
    found.set(text, `${tab.name}/${scene} ${kind} [${words.join(' ')}]`);
  }
  log(tab.name, `${scene}: ${r.length} texts${n ? `, ${n} with German` : ''}`);
}

const js = (sel) => `[...document.querySelectorAll(${JSON.stringify(sel)})].filter((e) => e.getClientRects().length)`;
const press = (tab, sel) => tab.ev(`(() => { const e = ${js(sel)}[0]; e?.click(); return !!e; })()`);
/** Clicks every visible element matching the selector, one after the other. */
async function each(tab, sel, wait = 350) {
  const n = await tab.ev(`${js(sel)}.length`);
  for (let i = 0; i < n; i++) {
    await tab.ev(`(${js(sel)}[${i}]?.click(), __scanSoon())`);
    await sleep(wait);
    await tab.ev('(__scan(), true)');
  }
}

/** Each tab has a host name of its own, so each has its own sign-in cookie. */
async function openEnglish(cdp, web, name) {
  const tab = await openTab(cdp, `http://${name}.localhost:${web}/`, name);
  await tab.cmd('Page.addScriptToEvaluateOnNewDocument', { source: PROBE });
  await reload(tab);
  return tab;
}
async function reload(tab) {
  await tab.cmd('Page.reload');
  await sleep(500);
  await waitFor(`${tab.name}: page`, () => tab.ev(`document.readyState === 'complete' && !!window.__texts && !!document.querySelector('[data-mode="guest"], #create, #tabs')`), 60_000);
  await tab.ev(HOOK);
}
async function guest(tab, callsign) {
  await press(tab, '[data-mode="guest"]');
  await tab.ev(`(document.querySelector('#cs').value = ${JSON.stringify(callsign)}, true)`);
  await press(tab, '#go');
  await waitFor(`${tab.name}: lobby`, () => tab.ev(`!!document.querySelector('[data-solo]')`), 30_000);
}
const inGame = (tab, ms = 60_000) => waitFor(`${tab.name}: game`, () => tab.ev(`!!__tk.store.snap && document.querySelectorAll('#tabs button').length >= 4`), ms);
const order = (tab, o) => tab.ev(`(__tk.net.send(${JSON.stringify({ t: 'order', ...o })}), true)`);

/** Every station with its panel tabs, every side tab, settings and help. */
async function stations(tab) {
  await collect(tab, 'briefing');
  await press(tab, '#brief-go');
  const n = await tab.ev(`document.querySelectorAll('#tabs button').length`);
  for (let i = 0; i < n; i++) {
    const id = await tab.ev(`(() => { const b = document.querySelectorAll('#tabs button')[${i}]; b.click(); return b.dataset.station; })()`);
    await sleep(900);
    await each(tab, '#station [data-ptab]');
    await each(tab, '#station details:not([open]) > summary', 150);
    await collect(tab, id);
  }
  await each(tab, '#side-tabs button');
  await collect(tab, 'side');
  for (const sel of ['.gear', '#help']) {
    await press(tab, sel);
    await sleep(500);
    await each(tab, '.help [data-tab], .helpbox button[data-t]', 200);
    await collect(tab, sel);
    await tab.ev(`(document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })), true)`);
    await press(tab, sel === '.gear' ? '.gear' : '#help-close, .help .close');
  }
}

async function account(cdp, web) {
  const tab = await openEnglish(cdp, web, 'account');
  await each(tab, '[data-mode]', 250);
  await collect(tab, 'sign-in');
  const post = (url, body) => tab.ev(`fetch(${JSON.stringify(url)}, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(${JSON.stringify(body)}) }).then((r) => r.status)`);
  await post('/api/register', { callsign: 'Checker', email: 'checker@example.invalid', password: 'secret-check-123', faction: 'east' });
  await reload(tab);
  await sleep(1500);
  await collect(tab, 'lobby');
  await press(tab, '#se-go');
  await post('/api/campaign/new', { cls: 'ssk' });
  await reload(tab);
  await sleep(1500);
  await collect(tab, 'campaign');
  // The match lobby with every mission
  await tab.ev(`(document.querySelector('#mname').value = 'Test match', true)`);
  await press(tab, '#create');
  await waitFor('match lobby', () => tab.ev(`!!document.querySelector('#ready')`));
  const missions = await tab.ev(`[...document.querySelectorAll('[data-mission]')].map((b) => b.dataset.mission)`);
  for (const m of missions) {
    await press(tab, `[data-mission="${m}"]`);
    await sleep(350);
    await tab.ev('(__scan(), true)');
  }
  await press(tab, '#adv summary');
  await collect(tab, 'match lobby');
  await press(tab, '[data-switch="east"]');
  await sleep(400);
  await collect(tab, 'match lobby east');
  await press(tab, '#leave');
  await sleep(500);
  for (const shared of [false, true]) {
    await tab.ev(`import('/src/screens/debrief.ts').then((m) => (m.debriefOverlay(${fakeDebrief().replaceAll('Kaleun', 'Skipper').replaceAll('Kommodore', 'Commodore')}, () => {}, false, ${shared}), true))`);
    await sleep(1200);
    await each(tab, '.debrief [data-tab], .debrief [data-ptab]');
    await collect(tab, shared ? 'shared replay' : 'debrief');
    await press(tab, '#db-close');
  }
  await waitFor('campaign', () => press(tab, '#cp-go'), 10_000);
  await inGame(tab);
  await sleep(1000);
  await collect(tab, 'campaign briefing');
  return tab;
}

async function match(cdp, web, side) {
  const tab = await openEnglish(cdp, web, side === 'east' ? 'submarine' : 'frigate');
  await guest(tab, side === 'east' ? 'Skipper' : 'Commodore');
  await press(tab, `[data-solo="${side}"]`);
  await inGame(tab);
  await sleep(1200);
  // Things to report: fast, shallow and pinging, weapons away without a target
  if (side === 'east') await order(tab, { depth: 14, speedKn: 12 });
  else await order(tab, { radar: true, speedKn: 20 });
  await stations(tab);
  await each(tab, '#quick button', 200);
  await collect(tab, 'radio');
  // Leave (two clicks): the debrief or the lobby
  await tab.ev(`(async () => { document.querySelector('#quit').click(); await __scanSoon(); document.querySelector('#quit').click(); return true; })()`);
  await sleep(1500);
  await collect(tab, 'left');
  return tab;
}

async function lessons(cdp, web) {
  const tab = await openEnglish(cdp, web, 'lessons');
  await guest(tab, 'Trainee');
  for (const l of ['feindfahrt', 'geleitfahrt', 'klassifizieren', 'tma', 'angriff', 'ujagd']) {
    // A busy server turns new matches away for a moment (slow CI machine): ask again, as a player would
    for (let i = 0; ; i++) {
      await tab.ev(`(__tk.store.snap = undefined, __tk.net.send({ t: 'training', lesson: '${l}' }), true)`);
      try {
        await inGame(tab, 25_000);
        break;
      } catch (e) {
        log(tab.name, `${l} did not start, on screen: ${await tab.ev(`document.body.innerText.replace(/\\s+/g, ' ').slice(0, 400)`)}`);
        if (i >= 3) throw e;
      }
    }
    await sleep(1500);
    await collect(tab, l);
    await tab.ev(`(document.querySelector('#quit').click(), document.querySelector('#quit').click(), true)`);
    await waitFor('lobby', () => tab.ev(`!!document.querySelector('[data-solo]')`), 20_000);
  }
  return tab;
}

async function main() {
  const [api, web, cdp] = [await freePort(), await freePort(), await freePort()];
  const bin = (n) => join(ROOT, 'node_modules', '.bin', n);
  run(bin('tsx'), ['src/index.ts'], { cwd: join(ROOT, 'apps/server'), env: { ...process.env, PORT: String(api), DB_PATH: join(TMP, 'db.sqlite'), MATCH_DIR: join(TMP, 'matches'), COOKIE_SECURE: '0', NODE_ENV: 'development' } });
  const vite = run(bin('vite'), ['--port', String(web), '--strictPort', '--host', 'localhost'], { cwd: join(ROOT, 'apps/client'), env: { ...process.env, VITE_PORT: String(web), API_PORT: String(api) } });
  run(chromePath(), ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${join(TMP, 'chrome')}`, '--no-first-run', '--no-default-browser-check', '--lang=en-GB',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    '--window-size=1440,900', 'about:blank', ...(process.platform === 'linux' ? ['--no-sandbox', '--disable-dev-shm-usage'] : [])]);
  await waitFor('game server', async () => (await fetch(`http://127.0.0.1:${api}/api/health`)).ok, 60_000);
  await waitFor('Vite', async () => (await fetch(`http://localhost:${web}/`)).ok, 60_000);
  await waitFor('Chrome', async () => (await fetch(`http://127.0.0.1:${cdp}/json/version`)).ok);
  await prewarmVite(cdp, `http://localhost:${web}/`, () => vite.out);
  const problems = [];
  // One tab that gets stuck must not hide what the others found
  const jobs = [() => account(cdp, web), () => match(cdp, web, 'east'), () => match(cdp, web, 'west'), () => lessons(cdp, web)];
  // 3D in software fills a small machine (CI: 4 cores) with one tab: one after the other there, ONE_BY_ONE=1 forces it
  const walks = [];
  if (process.env.ONE_BY_ONE || availableParallelism() < 8) {
    for (const job of jobs) {
      const [w] = await Promise.allSettled([job()]);
      walks.push(w);
      if (w.status === 'fulfilled') await Promise.race([w.value.cmd('Page.close').catch(() => {}), sleep(1000)]);
    }
  } else walks.push(...(await Promise.allSettled(jobs.map((job) => job()))));
  for (const w of walks) if (w.status === 'rejected') problems.push(w.reason.message);
  const tabs = walks.filter((w) => w.status === 'fulfilled').map((w) => w.value);
  for (const t of tabs) if (t.errors.length) problems.push(`${t.name}: page errors: ${t.errors.slice(0, 3).join(' | ')}`);
  if (process.env.DUMP) writeFileSync(process.env.DUMP, [...all].sort().join('\n'));
  for (const [text, where] of found) console.log(`  ${where}\n      „${text}“`);
  if (found.size) problems.push(`${found.size} of ${all.size} texts still contain German`);
  if (problems.length) throw new Error(problems.join('\n  '));
  log('done', `${all.size} texts, no German`);
}

let code = 0;
try {
  await main();
} catch (e) {
  code = 1;
  console.error('[english] failed:', e.message);
  if (/timeout/.test(e.message)) for (const p of procs.slice(0, 2)) console.error(p.out.slice(-1500));
}
for (const p of procs) {
  try {
    process.kill(-p.pid, 'SIGTERM');
  } catch {
    /* already gone */
  }
}
await sleep(800);
rmSync(TMP, { recursive: true, force: true, maxRetries: 3 });
process.exit(code);
