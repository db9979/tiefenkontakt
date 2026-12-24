import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { AuthStore, RateLimiter, parseCookies } from '../src/auth.js';
import { Lobby, privateAddress } from '../src/lobby.js';
import { Match, type Conn } from '../src/match.js';
import { MatchStore } from '../src/match-store.js';
import { Ratings } from '../src/rating.js';
import { StatsStore } from '../src/stats.js';

/** Bad input and faults stay where they happen: no request, frame or match may take the server down. */

const PORT = 19_000 + Math.floor(Math.random() * 900);
const DATA = mkdtempSync(join(tmpdir(), 'tk-robust-'));
const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

describe('server process survives bad input', () => {
  let server: ChildProcess;
  beforeAll(async () => {
    writeFileSync(join(DATA, 'index.html'), '<!doctype html>start');
    server = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], {
      cwd: resolve(__dirname, '..'), stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, PORT: String(PORT), DB_PATH: join(DATA, 'db.sqlite'), MATCH_DIR: join(DATA, 'matches'), CLIENT_DIST: DATA, NODE_ENV: 'test', ADMIN: 'Boss' },
    });
    await new Promise<void>((ok, fail) => {
      const timer = setTimeout(() => fail(new Error('server did not start')), 15_000);
      server.stdout!.on('data', (d: Buffer) => { if (d.toString().includes('Tiefenkontakt-Server')) { clearTimeout(timer); ok(); } });
    });
  }, 20_000);
  afterAll(() => { server.kill('SIGKILL'); });

  const raw = (text: string) => new Promise<string>((ok) => {
    let out = '';
    const c = connect(PORT, '127.0.0.1', () => c.write(text));
    c.on('data', (d) => { out += d; });
    c.on('close', () => ok(out));
    c.on('error', () => ok(out));
    setTimeout(() => c.destroy(), 1500);
  });
  const open = (path: string, headers: Record<string, string> = {}) => new Promise<WebSocket>((ok) => {
    const w = new WebSocket(`ws://127.0.0.1:${PORT}${path}`, { headers });
    w.on('open', () => ok(w));
    w.on('error', () => ok(w));
  });
  const healthy = async () => {
    await pause(200);
    expect(server.exitCode).toBeNull();
    expect((await fetch(`http://127.0.0.1:${PORT}/api/health`)).ok).toBe(true);
  };

  it('a path that cannot be decoded is a 400, a missing build file a 404', async () => {
    expect(await raw('GET /% HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n')).toContain('400');
    expect((await fetch(`http://127.0.0.1:${PORT}/assets/weg-123.js`)).status).toBe(404);
    expect((await fetch(`http://127.0.0.1:${PORT}/irgendwo`)).status).toBe(200);
    await healthy();
  });

  it('a cookie that cannot be decoded', async () => {
    const w = await open('/ws?guest=abc', { Cookie: 'a=%' });
    expect(w.readyState).toBe(WebSocket.OPEN);
    w.close();
    await healthy();
  });

  it('oversized and invalid frames, on game and phone sockets', async () => {
    (await open('/ws?guest=abc')).send('x'.repeat(50_000));
    const bad = await open('/ws?guest=abc');
    (bad as unknown as { _socket: { write(b: Buffer): void } })._socket.write(Buffer.from([0xff, 0xff, 0xff]));
    const phone = await open('/ws?phone=x');
    try { phone.send('x'.repeat(50_000)); } catch { /* already closed */ }
    await healthy();
  });

  it('nobody can register a moderator name from ADMIN', async () => {
    const r = await fetch(`http://127.0.0.1:${PORT}/api/register`, { method: 'POST', body: JSON.stringify({ callsign: 'boss', email: 'x@example.org', password: 'geheim-genug', faction: 'west' }) });
    expect(r.status).toBe(400);
  });
});

const fakeConn = (playerId: string, ip?: string): Conn & { inbox: { t: string }[] } => {
  const inbox: { t: string }[] = [];
  return { playerId, callsign: playerId, ip, inbox, send: (m) => { inbox.push(m); } };
};

describe('faults stay in one match', () => {
  it('a match whose ticks keep failing is ended and dropped; the others run on', async () => {
    const lobby = new Lobby();
    const a = fakeConn('g-a'), b = fakeConn('g-b');
    for (const c of [a, b]) { lobby.connect(c); lobby.handle(c, { t: 'solo', team: 'west' }); }
    const broken = lobby.matchOf('g-a')!;
    vi.spyOn(broken, 'tick').mockImplementation(() => { throw new Error('kaputt'); });
    await pause(1600);
    expect(lobby.allMatches()).toHaveLength(1);
    expect(a.inbox.some((m) => m.t === 'removed')).toBe(true);
    expect(lobby.matchOf('g-b')!.ticks).toBeGreaterThan(5);
    lobby.matchOf('g-b')!.stop();
  });

  it('a failing result write does not reach the match', () => {
    const lobby = new Lobby();
    const m = lobby.create('x') as Match;
    lobby.onFinish = () => { throw new Error('FOREIGN KEY constraint failed'); };
    expect(() => m.onFinish!({} as never)).not.toThrow();
  });

  it('an unreadable save is put aside, not deleted', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tk-bad-'));
    writeFileSync(join(dir, 'aaaaaaaa.json'), '{"v":1}');
    const store = new MatchStore(dir);
    expect(store.loadAll(new Lobby())).toBe(0);
    expect(store.loadAll(new Lobby())).toBe(0);
  });
});

describe('one address cannot take every match', () => {
  it('limits a public address once half the matches are taken, but not a LAN', () => {
    const lobby = new Lobby();
    let ok = 0;
    for (let i = 0; i < 30; i++) if (typeof lobby.create(`m${i}`, undefined, '203.0.113.7') !== 'string') { ok++; lobby.allMatches().at(-1)!.join(fakeConn(`g-${i}`), 'west'); }
    expect(ok).toBe(15);
    expect(typeof lobby.create('andere', undefined, '198.51.100.4')).not.toBe('string');
    expect(typeof lobby.create('lan', undefined, '192.168.1.5')).not.toBe('string');
  });

  it('knows private addresses', () => {
    for (const ip of ['127.0.0.1', '::1', '10.0.0.1', '172.18.0.1', '::ffff:192.168.0.3', 'fd12::1', undefined]) expect(privateAddress(ip)).toBe(true);
    for (const ip of ['8.8.8.8', '172.32.0.1', '2001:db8::1']) expect(privateAddress(ip)).toBe(false);
  });
});

describe('accounts', () => {
  const user = { callsign: 'Kaleun', email: 'k@example.org', password: 'geheim-genug', faction: 'west' };

  it('deletes everything, also habits and ratings', async () => {
    const auth = new AuthStore(':memory:');
    new StatsStore(auth.db);
    new Ratings(auth.db);
    const r = await auth.register(user);
    if ('error' in r) throw new Error(r.error);
    auth.db.prepare('INSERT INTO habits (user_id, ended_at, team, pd, above, fast, ping) VALUES (?, 1, ?, 0, 0, 0, 0)').run(r.user.id, 'west');
    auth.deleteUser(r.user.id);
    expect(auth.exists(r.user.id)).toBe(false);
    expect(auth.db.prepare('SELECT count(*) AS n FROM habits').get()).toEqual({ n: 0 });
  });

  it('stores sessions hashed and moves old ones over', async () => {
    const path = join(mkdtempSync(join(tmpdir(), 'tk-auth-')), 'a.db');
    const auth = new AuthStore(path);
    const r = await auth.register(user);
    if ('error' in r) throw new Error(r.error);
    expect(auth.db.prepare('SELECT 1 FROM sessions WHERE token = ?').get(r.token)).toBeUndefined();
    // As an older release left it
    auth.db.prepare('UPDATE sessions SET token = ?').run(r.token);
    expect(new AuthStore(path).userForToken(r.token)?.callsign).toBe('Kaleun');
  });

  it('a new password ends open reset links', async () => {
    const auth = new AuthStore(':memory:');
    const r = await auth.register(user);
    if ('error' in r) throw new Error(r.error);
    const t = auth.createToken(r.user.id, 'reset', 60_000);
    await auth.setPassword(r.user.id, 'ein-anderes');
    expect(auth.consumeToken(t, 'reset')).toBeUndefined();
  });

  it('reads odd cookies and counts tries', () => {
    expect(parseCookies('a=%; b=x%20y')).toEqual({ a: '%', b: 'x y' });
    const l = new RateLimiter(2, 60_000);
    expect(l.blocked('k')).toBe(false);
    l.allow('k'); l.allow('k');
    expect(l.blocked('k')).toBe(true);
  });
});
