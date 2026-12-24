#!/usr/bin/env node
/**
 * One tab, several matches: headless Chrome against its own game server and Vite (free ports,
 * fresh database; helpers in scripts/cdp-tab.mjs). A guest plays a first match, leaves, plays a
 * second one in the same tab, loses the connection and gets it back, then leaves while offline.
 * Asserts: the second match runs (picture follows, sound stays at its normal level), the player
 * returns to the ship after a dropped link, and to the lobby after leaving without one; no
 * uncaught page errors at any point.
 * Usage: node scripts/rematch-e2e.mjs     (CHROME_PATH=/path/to/chrome, PORT_BASE=18860 for fixed ports)
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOOK, chromePath, freePort, log, openTab, prewarmVite, sleep, waitFor } from './cdp-tab.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TMP = mkdtempSync(join(tmpdir(), 'tk-rematch-'));
const BASE = Number(process.env.PORT_BASE ?? 0);
const procs = [];

function run(cmd, args, opts = {}) {
  const p = spawn(cmd, args, { ...opts, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  p.out = '';
  for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (p.out += d));
  procs.push(p);
  return p;
}
function assert(cond, msg) {
  if (!cond) throw new Error(`assertion failed: ${msg}`);
  log('ok ·', msg);
}

/** Watches what the page hands to its gain nodes: the loudest target and any the browser refuses. */
const EARS = `(() => {
  const gains = new WeakSet();
  window.__ears = { max: 0, bad: 0 };
  const create = BaseAudioContext.prototype.createGain;
  BaseAudioContext.prototype.createGain = function () { const n = create.call(this); gains.add(n.gain); return n; };
  const set = AudioParam.prototype.setTargetAtTime;
  AudioParam.prototype.setTargetAtTime = function (v, ...a) {
    if (!Number.isFinite(v)) __ears.bad++;
    else if (gains.has(this)) __ears.max = Math.max(__ears.max, v);
    return set.call(this, v, ...a);
  };
})()`;

async function main() {
  const [api, web, cdp] = BASE ? [BASE, BASE + 1, BASE + 2] : [await freePort(), await freePort(), await freePort()];
  const bin = (n) => join(ROOT, 'node_modules', '.bin', n);
  run(bin('tsx'), ['src/index.ts'], { cwd: join(ROOT, 'apps/server'), env: { ...process.env, PORT: String(api), DB_PATH: join(TMP, 'db.sqlite'), MATCH_DIR: join(TMP, 'matches'), COOKIE_SECURE: '0', NODE_ENV: 'development' } });
  const vite = run(bin('vite'), ['--port', String(web), '--strictPort', '--host', 'localhost'], { cwd: join(ROOT, 'apps/client'), env: { ...process.env, VITE_PORT: String(web), API_PORT: String(api) } });
  run(chromePath(), ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${join(TMP, 'chrome')}`, '--no-first-run', '--no-default-browser-check',
    '--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--window-size=1440,900', 'about:blank']);
  const url = `http://localhost:${web}/`;
  await waitFor('game server', async () => (await fetch(`http://127.0.0.1:${api}/api/weekly`)).status < 500, 60_000);
  await waitFor('Vite', async () => (await fetch(url)).ok, 60_000);
  await waitFor('Chrome', async () => (await fetch(`http://127.0.0.1:${cdp}/json/version`)).ok);
  await prewarmVite(cdp, url, () => vite.out);

  const tab = await openTab(cdp, url, 'player');
  await waitFor('login', () => tab.ev(`document.readyState === 'complete' && !!document.querySelector('[data-mode="guest"]')`), 60_000);
  await tab.ev(EARS);
  await tab.ev(HOOK);
  await tab.click('[data-mode="guest"]');
  await tab.ev(`(document.querySelector('#cs').value = 'Rematch', true)`);
  await tab.click('#go');

  const inLobby = () => tab.ev(`!!document.querySelector('[data-solo]') && !document.querySelector('#tabs')`);
  const simTime = () => tab.ev(`__tk.store.snap?.time ?? 0`);
  const start = async (side) => {
    await waitFor('lobby', inLobby, 60_000);
    const old = await tab.ev(`(__ears.max = 0, __tk.store.matchId ?? '')`);
    await tab.click(`[data-solo="${side}"]`);
    await waitFor(`match as ${side}`, () => tab.ev(`!!__tk.store.snap && __tk.store.matchId !== ${JSON.stringify(old)} && !!document.querySelector('#tabs button')`), 90_000);
    await tab.click('#brief-go');
  };
  const quit = () => tab.ev(`(document.querySelector('#quit').click(), document.querySelector('#quit').click(), true)`);
  /** The picture follows the simulation: snapshots arrive and the clock in the top bar is redrawn. */
  const alive = async (what) => {
    const t = await simTime();
    const c = await tab.ev(`document.querySelector('#clock').textContent`);
    await waitFor(`${what}: the picture follows`, async () => (await simTime()) > t + 2 && (await tab.ev(`document.querySelector('#clock').textContent`)) !== c, 30_000);
    assert(tab.errors.length === 0, `${what}: running, no page errors`);
  };

  await start('east');
  await alive('first match');
  // An engine order late on this match's audio clock: the second match's clock starts at 0 again
  await sleep(15_000);
  await tab.ev(`(__tk.net.send({ t: 'order', speedKn: 9 }), true)`);
  await sleep(1500);
  const loud = await tab.ev('__ears.max');
  await quit();
  await waitFor('lobby after the first match', inLobby);
  assert(await tab.ev(`!Object.keys(sessionStorage).some((k) => k.startsWith('tk_state_'))`), 'leaving clears the stored match state');

  await start('west');
  await alive('second match');
  const ears = await tab.ev('__ears');
  assert(ears.bad === 0 && ears.max <= Math.max(1.5, loud), `second match: sound level normal (${ears.max.toFixed(2)}, first ${loud.toFixed(2)})`);

  const ship = await tab.ev('__tk.store.snap.own.name');
  await tab.ev('(__tk.net.ws.close(), true)');
  await waitFor('link banner', () => tab.ev(`!!document.querySelector('.linkbanner')`), 5000, 50);
  await waitFor('back online', () => tab.ev(`__tk.net.state === 'online'`), 15_000);
  await alive('after a dropped link');
  assert((await tab.ev('__tk.store.snap.own.name')) === ship, 'back on the same ship');

  await tab.ev('(__tk.net.ws.close(), true)');
  await waitFor('offline', () => tab.ev(`__tk.net.state === 'reconnecting'`), 5000, 20);
  await quit();
  await waitFor('back online', () => tab.ev(`__tk.net.state === 'online'`), 15_000);
  await sleep(3000);
  assert(await inLobby(), 'left while offline: the lobby stays after the reconnect');
  await start('east');
  await alive('third match');
}

let code = 0;
try {
  await main();
  log('PASS');
} catch (e) {
  code = 1;
  console.error('FAIL', e);
  for (const p of procs.slice(0, 2)) console.error(p.out.slice(-1500));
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
