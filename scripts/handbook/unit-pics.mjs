#!/usr/bin/env node
/**
 * Ship pictures for the handbook's unit reference: renders apps/client/dev/shots.html once per class in
 * headless Chrome, cuts off the white margin and writes docs/handbuch/img/<cls>.png.
 * Run: node scripts/handbook/unit-pics.mjs [cls …]   (default: every class with a card in units.ts)
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromePath, freePort, openTab, sleep, waitFor } from '../cdp-tab.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const list = process.argv.slice(2).length ? process.argv.slice(2)
  : [...readFileSync(join(root, 'scripts/handbook/units.ts'), 'utf8').matchAll(/^    cls: '(\w+)'/gm)].map((m) => m[1]);
const [port, cdp] = [await freePort(), await freePort()];
const prof = mkdtempSync(join(tmpdir(), 'tk-pics-'));
const procs = [
  spawn('npx', ['vite', '--port', String(port), '--strictPort'], { cwd: join(root, 'apps/client'), env: { ...process.env, VITE_PORT: String(port) }, stdio: 'ignore', detached: true }),
  spawn(chromePath(), ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${prof}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1400,460', 'about:blank'], { stdio: 'ignore', detached: true }),
];
try {
  await waitFor('vite', async () => (await fetch(`http://localhost:${port}/dev/shots.html`).catch(() => undefined))?.ok, 60_000);
  await waitFor('chrome', async () => (await fetch(`http://127.0.0.1:${cdp}/json/version`).catch(() => undefined))?.ok, 30_000);
  for (const cls of list) {
    const tab = await openTab(cdp, `http://localhost:${port}/dev/shots.html?cls=${cls}`, cls);
    await waitFor(cls, () => tab.ev(`document.title === 'ready'`), 60_000);
    await sleep(100);
    const url = await tab.ev(`(() => {
      const src = document.querySelector('canvas'), W = src.width, H = src.height;
      const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d');
      x.drawImage(src, 0, 0);
      const d = x.getImageData(0, 0, W, H).data;
      let [x0, y0, x1, y1] = [W, H, 0, 0];
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = (j * W + i) * 4; if (d[k] < 248 || d[k + 1] < 248 || d[k + 2] < 248) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); } }
      const m = 12, w = x1 - x0 + 2 * m, h = y1 - y0 + 2 * m;
      const o = Object.assign(document.createElement('canvas'), { width: w, height: h }), q = o.getContext('2d');
      q.fillStyle = '#fff'; q.fillRect(0, 0, w, h); q.drawImage(c, m - x0, m - y0);
      return o.toDataURL('image/png');
    })()`);
    writeFileSync(join(root, 'docs/handbuch/img', `${cls}.png`), Buffer.from(url.split(',')[1], 'base64'));
    console.log(cls);
  }
} finally {
  for (const p of procs) try { process.kill(-p.pid, 'SIGTERM'); } catch { /* already gone */ }
  await sleep(500);
  rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
process.exit(0);
