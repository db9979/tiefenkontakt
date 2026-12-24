import { randomUUID } from 'node:crypto';
import { choiceOfClass, type ClientMsg, type Debrief, type MatchSetup, type ServerMsg } from '@tk/shared';
import { LESSONS, lessonSlot, type LessonId } from './lessons.js';
import { MAX_PER_TEAM, Match, SPECTATE_DELAY, type Conn } from './match.js';
import { provisionalDebrief } from './crew-transfer.js';
import { VoiceHub } from './voice.js';
import { SandboxHub } from './sandbox.js';
import type { CampaignPlan } from './campaign-match.js';
import { takePhoto } from './photos.js';
import { metrics } from './metrics.js';
import { log } from './log.js';
import { allowedClasses } from './scenario.js';
import { soloSetup, weeklySetup } from './weekly.js';
import type { DropoutTracker } from './dropouts.js';

/**
 * Matches at the same time (lobby + running). Load test on the Pi 5 (scripts/net-load-test.ts):
 * 30 matches with 60 players and AI cost 1.6 ms per match tick, about half of one core, at a
 * steady 9.6 snapshots/s and 240 MB over five minutes; 45 still held 10/s, 60 dropped to 8/s,
 * 80 to 2/s. 30 leaves room for the voice server and the system. MAX_MATCHES in .env overrides it.
 */
const MAX_MATCHES = Math.max(1, Number(process.env.MAX_MATCHES) || 30);
/**
 * New matches are refused while the running ones keep the server thread busier than this
 * (share of wall time in match ticks; MAX_LOAD in .env). Measured on a Pi 5: 30 typical
 * matches use about half, but big six-against-six matches cost three times as much.
 */
const MAX_LOAD = Math.min(0.95, Math.max(0.1, Number(process.env.MAX_LOAD) || 0.6));
/** A running match with nobody connected stays (paused) this long before it is dropped. */
export const ABANDON_MS = 15 * 60_000;

/** When the server is full, an abandoned match against the AI (or a lesson) makes room after this long. */
const FULL_ABANDON_MS = 60_000;
/** A finished match stays this long for those still reading the debrief, then its place is free. */
const ENDED_KEEP_MS = 30 * 60_000;
/** One public address may hold this share of all matches once half of them are taken. */
const IP_SHARE = 1 / 3;

/** Home, LAN and proxy addresses: many players may share one, so they get no per-address limit. */
export function privateAddress(ip: string | undefined): boolean {
  const a = (ip ?? '').replace(/^::ffff:/, '');
  return !a || a === '?' || a === '::1' || /^(10|127)\./.test(a) || /^192\.168\./.test(a) || /^172\.(1[6-9]|2\d|3[01])\./.test(a) || /^f[cd][0-9a-f]{2}:/i.test(a) || /^fe80:/i.test(a);
}

/** Registry of matches and which match each player is in. */
export class Lobby {
  private matches = new Map<string, Match>();
  private playerMatch = new Map<string, string>();
  private conns = new Map<string, Conn>();
  private watching = new Map<string, string>();
  /** Voice radio between team mates (signalling, radio rules, push-to-talk). */
  readonly voice = new VoiceHub((id) => this.conns.get(id), (id) => this.matchOf(id));
  /** Sandbox matches: truth view, time controls, spawning. */
  readonly sandbox = new SandboxHub(this);
  /** Campaign hook (set by the server): plans a player's next campaign mission. */
  onCampaignStart?: (conn: Conn) => CampaignPlan | string;
  /** Drop-out statistics (set by the server): leaves, lost links, reconnects, ends. */
  dropouts?: DropoutTracker;

  connOf(playerId: string): Conn | undefined {
    return this.conns.get(playerId);
  }

  /** Register a connection. Returns true when the player rejoins a match. Replaces an older tab. */
  connect(conn: Conn): boolean {
    const old = this.conns.get(conn.playerId);
    if (old && old !== conn) {
      old.send({ t: 'error', msg: 'Du hast das Spiel in einem anderen Fenster geöffnet' });
      old.close?.('replaced');
    }
    this.conns.set(conn.playerId, conn);
    return this.playerMatch.has(conn.playerId);
  }

  /** After the welcome: put a returning player back into their match, others see the list. */
  resume(conn: Conn): void {
    const m = this.matchOf(conn.playerId);
    if (m) {
      this.dropouts?.back(conn.playerId);
      m.reattach(conn);
    } else conn.send(this.listMsg());
  }

  /** A dropped link keeps the player's ship in a running match; in the lobby they leave. */
  disconnect(conn: Conn): void {
    if (this.conns.get(conn.playerId) !== conn) return;
    this.conns.delete(conn.playerId);
    this.voice.drop(conn.playerId);
    this.stopWatching(conn.playerId);
    const m = this.matchOf(conn.playerId);
    if (!m) return;
    if (m.state === 'running') {
      m.detach(conn.playerId);
      this.dropouts?.detached(m, conn.playerId);
    } else this.leaveCurrent(conn.playerId);
  }

  private stopWatching(playerId: string): void {
    const id = this.watching.get(playerId);
    if (id) this.matches.get(id)?.removeSpectator(playerId);
    this.watching.delete(playerId);
  }

  /** Quick match: join the open lobby with room, on the team that needs players; else open one. */
  private quick(conn: Conn): string | undefined {
    const open = [...this.matches.values()].filter((m) => m.state === 'lobby' && !m.settings.lesson && !m.settings.private && m.slots.length < MAX_PER_TEAM * 2);
    // Skill matchmaking: prefer lobbies whose players are close to my rating, then fuller ones
    const mine = conn.rating ?? 1000;
    const avg = (m: Match) => {
      const r = m.slots.filter((s) => !s.bot).map((s) => s.rating ?? 1000);
      return r.length ? r.reduce((a, b) => a + b, 0) / r.length : mine;
    };
    const score = (m: Match) => Math.abs(avg(m) - mine) - 40 * m.slots.length;
    open.sort((a, b) => score(a) - score(b));
    const m = open[0];
    if (!m) {
      const created = this.create('Schnelles Spiel', undefined, conn.ip);
      if (typeof created === 'string') return created;
      this.playerMatch.set(conn.playerId, created.id);
      return created.join(conn, Math.random() < 0.5 ? 'west' : 'east');
    }
    const west = m.slots.filter((s) => s.team === 'west').length;
    const east = m.slots.filter((s) => s.team === 'east').length;
    const e = m.join(conn, west <= east ? 'west' : 'east');
    if (!e) this.playerMatch.set(conn.playerId, m.id);
    return e;
  }

  /**
   * One more match with the same situation. The first player of the finished match opens it (and
   * decides about the sides), the others get an offer and land in it with the same button.
   */
  private rematch(conn: Conn, swap: boolean, setup: MatchSetup): string | undefined {
    const old = this.matchOf(conn.playerId);
    if (old?.state === 'running') return 'Partie läuft noch';
    const slot = old?.slots.find((s) => s.playerId === conn.playerId);
    const open = old?.next && this.matches.get(old.next.id);
    let m = open && open.state !== 'ended' ? open : undefined;
    if (!m) {
      const made = this.create(`Revanche #${setup.seed}`, undefined, conn.ip);
      if (typeof made === 'string') return made;
      m = made;
      m.fixSetup(setup);
      // The others of the old match find it by the offer; a private match stays private
      m.settings.private = old?.settings.private;
      if (old) {
        old.next = { id: m.id, swap };
        old.offerRematch(conn.playerId, conn.callsign, swap);
      }
    }
    const before = slot?.team ?? 'west';
    const team = (old?.next?.swap ?? swap) === (before === 'west') ? 'east' : 'west';
    this.leaveCurrent(conn.playerId);
    this.playerMatch.set(conn.playerId, m.id);
    const e = m.join(conn, team);
    if (e) this.playerMatch.delete(conn.playerId);
    return e;
  }

  /** Register a match restored from disk. */
  adopt(m: Match): void {
    this.hook(m);
    this.matches.set(m.id, m);
    for (const s of m.slots) if (!s.bot && !m.left.has(s.playerId)) this.playerMatch.set(s.playerId, m.id);
  }

  allMatches(): Match[] {
    return [...this.matches.values()];
  }

  matchOf(playerId: string): Match | undefined {
    const id = this.playerMatch.get(playerId);
    return id ? this.matches.get(id) : undefined;
  }

  private listMsg(): ServerMsg {
    return { t: 'lobby', matches: [...this.matches.values()].filter((m) => !m.settings.lesson && !m.settings.private).map((m) => m.summary()) };
  }

  private broadcastList(): void {
    const msg = this.listMsg();
    for (const c of this.conns.values()) if (!this.playerMatch.has(c.playerId)) c.send(msg);
  }

  private leaveCurrent(playerId: string): void {
    const m = this.matchOf(playerId);
    if (!m) return;
    this.dropouts?.left(m, playerId);
    m.leave(playerId);
    this.playerMatch.delete(playerId);
    // Dropped when empty, finished and read by everyone, or when no human player still belongs to it (all left on purpose)
    const anyoneLeft = [...this.playerMatch.values()].includes(m.id);
    if (m.slots.length === 0 || (m.connected === 0 && (m.state !== 'running' || !anyoneLeft))) this.drop(m);
    this.broadcastList();
  }

  create(name: string, lesson?: LessonId, ip?: string): Match | string {
    this.prune();
    if (this.matches.size >= MAX_MATCHES) this.makeRoom();
    if (!privateAddress(ip) && this.matches.size >= MAX_MATCHES / 2 && [...this.matches.values()].filter((m) => m.createdFrom === ip).length >= MAX_MATCHES * IP_SHARE) {
      return 'Zu viele Partien von deinem Anschluss';
    }
    if (this.matches.size >= MAX_MATCHES) return 'Zu viele Partien';
    if (metrics.simLoad() > MAX_LOAD) return 'Der Server ist gerade ausgelastet, versuch es gleich noch einmal';
    const m = new Match(randomUUID().slice(0, 8), name);
    // 50 real minutes at 1× (the old 30 lobby minutes ran 90 at sea): the attack lesson's target
    // passes at about minute 32; "Zeitraffer bis Ereignis" shortens the waiting
    if (lesson) Object.assign(m.settings, { lesson, fillBots: false, timeLimitMin: 50 });
    m.createdFrom = ip;
    this.hook(m);
    this.matches.set(m.id, m);
    this.broadcastList();
    return m;
  }

  /** Full: drop matches against the AI that everyone has left hanging for a minute. */
  private makeRoom(now = Date.now()): void {
    for (const m of [...this.matches.values()]) {
      const solo = m.slots.filter((s) => !s.bot).length <= 1 && !m.settings.campaign;
      if (solo && m.connected === 0 && now - m.emptySince > FULL_ABANDON_MS) this.drop(m);
    }
  }

  onDrop?: (m: Match) => void;
  /** Statistics hooks (set by the server entry point). */
  onFinish?: (m: Match, d: Debrief) => void;
  onLessonDone?: (playerId: string, lesson: string) => void;
  /** Moderation hook: a player reports a radio sender. Returns an error text. */
  onReport?: (conn: Conn, m: Match, from: string, reason: string) => string | undefined;

  /** Moderator view of all matches with their human players. */
  adminView() {
    return [...this.matches.values()].map((m) => ({
      id: m.id, name: m.name, state: m.state, mission: m.settings.mission, lesson: m.settings.lesson ?? null,
      players: m.slots.filter((s) => !s.bot).map((s) => ({ playerId: s.playerId, callsign: s.callsign, team: s.team, online: m.online(s.playerId) })),
    }));
  }

  /** Moderator: end a match for everyone. */
  endMatch(id: string): boolean {
    const m = this.matches.get(id);
    if (!m) return false;
    const players = [...this.playerMatch].filter(([, mid]) => mid === id).map(([pid]) => pid);
    m.abort('Partie von der Moderation beendet');
    this.drop(m);
    for (const pid of players) this.conns.get(pid)?.send(this.listMsg());
    this.broadcastList();
    return true;
  }

  /** Moderator: remove a player from their match; with `ban` also cut the connection. */
  kick(playerId: string, ban = false): { callsign: string; ip?: string } | undefined {
    const conn = this.conns.get(playerId);
    const m = this.matchOf(playerId);
    const slot = m?.slots.find((s) => s.playerId === playerId);
    if (!conn && !slot) return undefined;
    this.leaveCurrent(playerId);
    if (conn) {
      conn.send({ t: 'removed', msg: ban ? 'Du wurdest gesperrt' : 'Du wurdest von der Moderation aus der Partie entfernt' });
      if (ban) conn.close?.('banned', 4001);
      else conn.send(this.listMsg());
    }
    return { callsign: conn?.callsign ?? slot!.callsign, ip: conn?.ip };
  }

  private hook(m: Match): void {
    m.onChange = () => this.broadcastList();
    m.onCrash = () => {
      this.drop(m);
      this.broadcastList();
    };
    m.onFinish = (d) => {
      // The match is over and the players have their debrief: a failed write must not undo that
      try {
        this.dropouts?.finished(m);
        this.onFinish?.(m, d);
      } catch (e) {
        log('error', 'Ergebnis nicht gespeichert', { match: m.id, error: (e as Error).message, stack: (e as Error).stack });
      }
    };
  }

  private drop(m: Match): void {
    m.stop();
    this.matches.delete(m.id);
    for (const [pid, mid] of this.playerMatch) if (mid === m.id) this.playerMatch.delete(pid);
    for (const [pid, mid] of this.watching) if (mid === m.id) this.watching.delete(pid);
    this.dropouts?.dropped(m);
    this.onDrop?.(m);
  }

  /** Remove empty lobbies, finished matches and running matches abandoned for too long. */
  prune(now = Date.now()): void {
    this.dropouts?.tick(now);
    for (const m of [...this.matches.values()]) {
      if (m.connected > 0 && !(m.endedAt !== undefined && now - m.endedAt > ENDED_KEEP_MS)) continue;
      if (m.state !== 'running' || now - m.emptySince > ABANDON_MS) this.drop(m);
    }
  }

  handle(conn: Conn, msg: ClientMsg): void {
    const err = (e: string | undefined) => e && conn.send({ t: 'error', msg: e });
    if (msg.t === 'voice') return void err(this.voice.handle(conn, msg));
    // Sent on every connect and match, in or out of one: never an error toast
    if (msg.t === 'realism') return void this.matchOf(conn.playerId)?.setRealism(conn.playerId, msg.realism);
    // Optic reports arrive while sunk or after the end too: quietly ignored then
    if (msg.t === 'scope') return void this.matchOf(conn.playerId)?.command(conn.playerId, msg);
    switch (msg.t) {
      case 'create_match': {
        const m = this.create(msg.name, undefined, conn.ip);
        if (typeof m === 'string') return void err(m);
        if (msg.private) m.settings.private = true;
        if (msg.setup) m.fixSetup(msg.setup);
        this.leaveCurrent(conn.playerId);
        this.playerMatch.set(conn.playerId, m.id);
        return void err(m.join(conn, 'west'));
      }
      case 'join_code': {
        // Invite link: join the team with fewer human players
        const m = this.matches.get(msg.matchId);
        if (!m || m.state === 'ended') return void err('Einladung ungültig oder Partie schon beendet');
        const humans = (t: string) => m.slots.filter((s) => s.team === t && !s.bot).length;
        if (this.playerMatch.get(conn.playerId) !== m.id) this.leaveCurrent(conn.playerId);
        const side = m.state === 'running' ? m.sideFor(conn.playerId) : humans('west') <= humans('east') ? 'west' : 'east';
        const e = m.join(conn, side);
        if (!e) this.playerMatch.set(conn.playerId, m.id);
        return void err(e);
      }
      case 'join': {
        const m = this.matches.get(msg.matchId);
        if (!m) return void err('Partie nicht gefunden');
        if (this.playerMatch.get(conn.playerId) !== m.id) this.leaveCurrent(conn.playerId);
        const e = m.join(conn, msg.team);
        if (!e) this.playerMatch.set(conn.playerId, m.id);
        return void err(e);
      }
      case 'rematch':
        return void err(this.rematch(conn, msg.swap, msg.setup));
      case 'quick':
        this.leaveCurrent(conn.playerId);
        return void err(this.quick(conn));
      case 'solo': {
        // Straight into a game against the AI: no lobby, no settings
        this.leaveCurrent(conn.playerId);
        const wk = msg.weekly ? weeklySetup() : undefined;
        const setup = wk ?? soloSetup((Math.random() * 0xffffffff) >>> 0 || 1);
        // KI-STUFE from quick play; the weekly situation is the same for everyone (NORMAL)
        if (!wk && msg.botSkill) setup.settings.botSkill = msg.botSkill;
        const m = this.create(wk ? `Wochenlage ${wk.week}` : 'Gegen die KI', undefined, conn.ip);
        if (typeof m === 'string') return void err(m);
        m.fixSetup(setup);
        Object.assign(m.settings, { private: true, fillBots: true, weekly: wk?.week });
        this.playerMatch.set(conn.playerId, m.id);
        const cls = allowedClasses(m.settings.mission, msg.team)[0]!;
        m.slots.push({ playerId: conn.playerId, callsign: conn.callsign, team: msg.team, cls, ready: true, rank: conn.rank, rating: conn.rating });
        m.reattach(conn);
        m.start();
        return;
      }
      case 'spectate': {
        const target = this.matches.get(msg.matchId);
        if (!target) return void err('Partie nicht gefunden');
        this.stopWatching(conn.playerId);
        const e = target.addSpectator(conn);
        if (!e) this.watching.set(conn.playerId, target.id);
        return void err(e);
      }
      case 'training': {
        this.leaveCurrent(conn.playerId);
        const m = this.create(`Ausbildung: ${LESSONS[msg.lesson].title}`, msg.lesson, conn.ip);
        if (typeof m === 'string') return void err(m);
        this.playerMatch.set(conn.playerId, m.id);
        m.slots.push(lessonSlot(msg.lesson, conn.playerId, conn.callsign));
        m.reattach(conn);
        m.start();
        return;
      }
      case 'campaign_start': {
        const plannable = () => this.onCampaignStart?.(conn) ?? 'Die Kampagne gibt es nur mit Konto';
        let plan = plannable();
        if (typeof plan === 'string') return void err(plan);
        // Leaving a running campaign mission counts as aborted: plan from the run as it stands after that
        this.leaveCurrent(conn.playerId);
        plan = plannable();
        if (typeof plan === 'string') return void err(plan);
        const m = this.create(plan.name, undefined, conn.ip);
        if (typeof m === 'string') return void err(m);
        Object.assign(m.settings, plan.settings);
        this.playerMatch.set(conn.playerId, m.id);
        m.slots.push({ playerId: conn.playerId, callsign: conn.callsign, team: plan.team, cls: plan.cls, ready: true, rank: conn.rank, rating: conn.rating });
        m.reattach(conn);
        m.start();
        plan.started(m);
        return;
      }
      case 'leave':
        this.voice.drop(conn.playerId);
        this.stopWatching(conn.playerId);
        this.leaveCurrent(conn.playerId);
        return void conn.send(this.listMsg());
      default:
        break;
    }
    const m = this.matchOf(conn.playerId);
    if (!m) return void err('Du bist in keiner Partie');
    switch (msg.t) {
      case 'pick_class':
        return void err(m.pickClass(conn.playerId, msg.cls));
      case 'ready':
        return void m.setReady(conn.playerId, msg.ready);
      case 'radio':
        return void err(m.radio(conn.playerId, msg.text));
      case 'lobby_chat':
        return void err(m.lobbyChat(conn.playerId, msg.text));
      case 'report': {
        const e = this.onReport?.(conn, m, msg.from, msg.reason);
        return void conn.send({ t: 'error', msg: e ?? 'Meldung an die Moderation gesendet' });
      }
      case 'station':
        return void m.setStation(conn.playerId, msg.id);
      case 'lesson_done':
        if (m.settings.lesson === 'klassifizieren' || m.settings.lesson === 'tma') this.onLessonDone?.(conn.playerId, m.settings.lesson);
        return;
      case 'lesson_step':
        if (m.settings.lesson) this.dropouts?.lessonStep(conn.playerId, msg.step);
        // A finished tutorial step stops "Zeitraffer bis Ereignis"
        if (m.world) m.ff.lessonStep(m.world.time);
        return;
      case 'settings': {
        const { t: _t, ...rest } = msg;
        return void err(m.configure(conn.playerId, rest));
      }
      case 'crew':
        return void err(m.setCrew(conn.playerId, msg.captainId));
      case 'plot':
        return void err(m.plot(conn.playerId, msg));
      case 'classify':
        return void err(m.classify(conn.playerId, msg.label, msg.cls ? choiceOfClass(msg.cls) : msg.choice, msg.cls));
      case 'sandbox':
        return void err(this.sandbox.handle(conn, m, msg));
      case 'photo':
        return void err(takePhoto(m, conn.playerId, msg));
      case 'phone_link':
        // Answered in index.ts (phone.ts) before the lobby sees it
        return;
      case 'pause':
        return void err(m.pause(conn.playerId, msg.on));
      case 'fastforward':
        if (msg.on) m.paused = false;
        return void err(m.ff.request(conn.playerId, msg.on));
      case 'debrief_now': {
        // Own ship sunk: the debrief so far, cut off like the spectators' view
        if (!m.world || m.state !== 'running') return void err('Keine laufende Partie');
        if (m.shipOf(conn.playerId)?.alive) return void err('Nur nach dem Untergang des eigenen Schiffs');
        m.sawTruth.add(conn.playerId);
        return void conn.send({ t: 'debrief', d: provisionalDebrief(m.recorder, m.world, m.slots, conn.playerId, SPECTATE_DELAY) });
      }
      default:
        return void err(m.command(conn.playerId, msg));
    }
  }
}
