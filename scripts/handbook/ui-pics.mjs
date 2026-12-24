#!/usr/bin/env node
/**
 * Screen pictures for the handbook: own game server, Vite and headless Chrome on free ports, one solo
 * match per side, a few minutes at sea, then a picture of every station (docs/handbuch/img/ui-*.jpg).
 * Run: node scripts/handbook/ui-pics.mjs   (about two minutes)
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOOK, chromePath, freePort, openTab, sleep, waitFor } from '../cdp-tab.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const [api, web, cdp] = [await freePort(), await freePort(), await freePort()];
const tmp = mkdtempSync(join(tmpdir(), 'tk-ui-'));
const bin = (n) => join(root, 'node_modules', '.bin', n);
const start = (cmd, args, cwd, env = {}) => spawn(cmd, args, { cwd: join(root, cwd), env: { ...process.env, ...env }, stdio: 'ignore', detached: true });
const procs = [
  start(bin('tsx'), ['src/index.ts'], 'apps/server', { PORT: String(api), DB_PATH: join(tmp, 'ui.db'), MATCH_DIR: join(tmp, 'matches'), COOKIE_SECURE: '0', NODE_ENV: 'development' }),
  start(bin('vite'), ['--port', String(web), '--strictPort', '--host', 'localhost'], 'apps/client', { API_PORT: String(api) }),
  start(chromePath(), ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${join(tmp, 'profile')}`, '--lang=de-DE', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--no-first-run', 'about:blank'], '.'),
];

/** A guest's tab; each side under its own host name, so that the two do not share a login. */
async function guest(host, name) {
  const tab = await openTab(cdp, `http://${host}.localhost:${web}/`, host);
  await waitFor('login page', () => tab.ev(`document.readyState === 'complete' && !!document.querySelector('[data-mode="guest"]')`), 60_000);
  await sleep(3000); // Vite may reload the page once on a cold start
  await waitFor('login page', () => tab.ev(`document.readyState === 'complete' && !!document.querySelector('[data-mode="guest"]')`), 60_000);
  await tab.ev(HOOK);
  await tab.cmd('Emulation.setDeviceMetricsOverride', { width: 1440, height: 860, deviceScaleFactor: 1, mobile: false });
  tab.press = (sel) => tab.ev(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.getClientRects().length); e?.click(); return !!e; })()`);
  tab.shot = async (file, ms = 1500) => {
    await sleep(ms);
    const r = await tab.cmd('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
    writeFileSync(join(root, 'docs/handbuch/img', `${file}.jpg`), Buffer.from(r.result.data, 'base64'));
    console.log(file);
  };
  tab.go = (id) => tab.press(`#tabs [data-station="${id}"]`);
  // Light theme: prints with little ink, and the views through the optics stay as they are
  await tab.press('.themebtn');
  await tab.press('[data-mode="guest"]');
  await tab.ev(`(document.querySelector('#cs').value = ${JSON.stringify(name)}, true)`);
  await tab.press('#go');
  await waitFor('lobby', () => tab.ev(`!!document.querySelector('[data-solo]')`), 30_000);
  return tab;
}
async function sail(tab, side) {
  await tab.press(`[data-solo="${side}"]`);
  await waitFor('match', () => tab.ev(`!!__tk.store.snap && document.querySelectorAll('#tabs button').length >= 4`), 60_000);
}
/** The loudest strange contact. */
const pick = `(() => { const c = __tk.store.snap.contacts.filter((x) => !x.assigned && x.sensors.includes('hull') && (x.src ?? '') !== 'own').sort((a, b) => (b.se ?? 0) - (a.se ?? 0))[0]; if (c) __tk.store.selected = c.label; return c?.label ?? ''; })()`;

async function boat() {
  const t = await guest('boot', 'Kaleun');
  await sail(t, 'east');
  await t.press('#brief-go');
  await t.ev(`(__tk.net.send({ t: 'order', depth: 18, speedKn: 4 }), __tk.net.send({ t: 'fastforward', on: true }), true)`);
  await sleep(30_000);
  await t.ev(`(__tk.net.send({ t: 'fastforward', on: false }), true)`);
  await t.ev(pick);
  await t.go('horch');
  await t.shot('ui-u-horchraum', 6000);
  await t.go('feuerleitung');
  await t.press('#auto');
  await t.shot('ui-u-feuer', 3000);
  await t.go('zentrale');
  await t.shot('ui-u-tauch');
  await t.go('sehrohr');
  await waitFor('mast', async () => (await t.ev(`__tk.store.snap.own.mastUp`)) || (await t.press('#up'), false), 60_000, 3000);
  await sleep(9000);
  await t.press('#totgt');
  await t.shot('ui-u-sehrohr', 4000);
}
async function frigate() {
  const t = await guest('fregatte', 'Kommodore');
  await t.press('#create');
  await waitFor('match lobby', () => t.ev(`!!document.querySelector('#ready')`));
  await t.shot('ui-lobby', 2500);
  await t.press('#leave');
  await waitFor('lobby', () => t.ev(`!!document.querySelector('[data-solo]')`));
  await sail(t, 'west');
  await waitFor('briefing', () => t.ev(`!!document.querySelector('#brief-go')`), 15_000);
  await t.shot('ui-briefing');
  await t.press('#brief-go');
  await t.ev(`(__tk.net.send({ t: 'order', speedKn: 10 }), __tk.net.send({ t: 'towed', length: 900 }), __tk.net.send({ t: 'toggle', what: 'radar', on: true }), __tk.net.send({ t: 'fastforward', on: true }), true)`);
  await sleep(30_000);
  await t.ev(`(__tk.net.send({ t: 'fastforward', on: false }), true)`);
  await t.ev(pick);
  for (const [id, file] of [['opz', 'ui-f-opz'], ['sonar', 'ui-f-sonar'], ['waffen', 'ui-f-waffen'], ['radar', 'ui-f-radar'], ['bruecke', 'ui-f-bruecke']]) {
    await t.go(id);
    await t.shot(file, id === 'sonar' || id === 'bruecke' ? 6000 : 2000);
  }
}

try {
  await waitFor('server', async () => (await fetch(`http://127.0.0.1:${api}/api/health`).catch(() => undefined))?.ok, 60_000);
  await waitFor('vite', async () => (await fetch(`http://localhost:${web}/`).catch(() => undefined))?.ok, 60_000);
  await waitFor('chrome', async () => (await fetch(`http://127.0.0.1:${cdp}/json/version`).catch(() => undefined))?.ok, 30_000);
  await Promise.all([boat(), frigate()]);
} finally {
  for (const p of procs) try { process.kill(-p.pid, 'SIGTERM'); } catch { /* already gone */ }
  await sleep(500);
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
process.exit(0);
