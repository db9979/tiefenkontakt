import type { ClientMsg, ServerMsg } from '@tk/shared';

type Handler = (m: ServerMsg) => void;

/** In a match the server sends 10 snapshots a second: this long without anything means a dead link. */
export const SILENCE_MS = 5000;
/** A socket still connecting after this long is given up (a dead route can hang for minutes). */
export const CONNECT_MS = 8000;
/** Told to leave, but the server has not confirmed (its match list): say it again after this long. */
const LEAVE_AGAIN_MS = 2000;
/** Housekeeping the player never gave as an order: losing it offline needs no notice. */
const QUIET = new Set<ClientMsg['t']>(['leave', 'station', 'scope', 'realism', 'plot', 'voice', 'lesson_step', 'lesson_done']);
/** Messages of a match: ignored between leaving it and the server's confirmation. */
const OF_MATCH = new Set<ServerMsg['t']>(['match', 'snap', 'end', 'debrief', 'spectate']);
export type LinkState = 'connecting' | 'online' | 'reconnecting' | 'replaced' | 'banned';

/** Per-tab guest identity: survives reloads, differs between tabs (so two tabs are two players). */
function guestToken(): string {
  let t = sessionStorage.getItem('tk_gid');
  if (!t || !/^[a-f0-9]{32}$/.test(t)) {
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    t = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    sessionStorage.setItem('tk_gid', t);
  }
  return t;
}

/** WebSocket with automatic reconnect; the server puts a returning player back on their ship. */
export class Net {
  private ws?: WebSocket;
  private handlers = new Set<Handler>();
  private guest = '';
  private retries = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private watchdog?: ReturnType<typeof setInterval>;
  /** When the last message arrived, and whether snapshots are flowing (a match is running). */
  private lastMsgAt = 0;
  private inMatch = false;
  private openedAt = 0;
  /**
   * The player left the match and the server has not confirmed it yet: when it was last said.
   * Offline the message is lost, and the server would put the returning player back on the ship.
   */
  private leavingAt: number | undefined;
  state: LinkState = 'connecting';
  onState?: (s: LinkState) => void;
  /** An order of the player could not be sent: there is no connection. */
  onUnsent?: (m: ClientMsg) => void;
  /** An order of the player went out. */
  onOrder?: (m: ClientMsg) => void;

  /** Adds what the server should know about an order beside the order itself (aim-note.ts). */
  annotate?: (m: ClientMsg) => ClientMsg;

  private setState(s: LinkState): void {
    this.state = s;
    this.onState?.(s);
  }

  /** Connect with the session cookie; a non-empty guest callsign plays without account. */
  connect(guest: string): void {
    this.guest = guest;
    if (guest) sessionStorage.setItem('tk_guest', guest);
    this.open();
  }

  private open(): void {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const q = this.guest ? `?guest=${encodeURIComponent(this.guest)}&gid=${guestToken()}` : '';
    const ws = new WebSocket(`${proto}://${location.host}/ws${q}`);
    this.ws = ws;
    this.inMatch = false;
    this.openedAt = Date.now();
    this.watchdog ??= setInterval(() => this.checkLink(), 1000);
    ws.onopen = () => {
      this.retries = 0;
      this.lastMsgAt = Date.now();
      this.setState('online');
    };
    ws.onmessage = (e) => {
      if (this.ws !== ws) return; // given up: a new socket has taken over
      this.lastMsgAt = Date.now();
      let msg: ServerMsg;
      try {
        msg = JSON.parse(e.data as string) as ServerMsg;
      } catch (err) {
        return rethrow(err);
      }
      if (msg.t === 'snap') this.inMatch = true;
      else if (msg.t === 'end' || msg.t === 'removed' || msg.t === 'welcome') this.inMatch = false;
      if (this.leavingAt !== undefined) {
        if (msg.t === 'welcome') {
          // Left while the link was down: say it now, and come back to the lobby, not to the ship
          this.sayLeave();
          msg.resume = false;
        } else if (msg.t === 'lobby') this.leavingAt = undefined;
        else if (OF_MATCH.has(msg.t)) return;
      }
      // One throwing screen must not stop the others from getting the message
      for (const h of this.handlers) {
        try {
          h(msg);
        } catch (err) {
          rethrow(err);
        }
      }
    };
    ws.onclose = (e) => {
      if (this.ws !== ws) return;
      if (e.code === 4000) return this.setState('replaced');
      if (e.code === 4001) return this.setState('banned');
      this.reconnect();
    };
  }

  private reconnect(): void {
    this.setState('reconnecting');
    const delay = Math.min(10_000, 500 * 2 ** this.retries++);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.open(), delay);
  }

  /**
   * A link can die without a close event (Wi-Fi handover, a phone leaving coverage): the socket
   * then looks open for minutes. In a match nothing arriving for SILENCE_MS means it is gone, and
   * so does no answer to leaving it. A socket that never gets past CONNECTING is given up as well.
   */
  private checkLink(): void {
    const ws = this.ws;
    if (!ws) return;
    const now = Date.now();
    if (ws.readyState === WebSocket.CONNECTING) {
      if (now - this.openedAt >= CONNECT_MS) this.giveUp(ws);
      return;
    }
    if (ws.readyState !== WebSocket.OPEN) return;
    if (this.inMatch && now - this.lastMsgAt >= SILENCE_MS) return this.giveUp(ws);
    if (this.leavingAt === undefined || now - this.leavingAt < LEAVE_AGAIN_MS) return;
    // The match's snapshots still come in: the server missed it. Nothing at all: the link is dead
    if (this.lastMsgAt > this.leavingAt) this.sayLeave();
    else if (now - this.leavingAt >= SILENCE_MS) this.giveUp(ws);
  }

  private sayLeave(): void {
    this.leavingAt = Date.now();
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ t: 'leave' } satisfies ClientMsg));
  }

  private giveUp(ws: WebSocket): void {
    this.ws = undefined; // its late close event is ignored
    try {
      ws.close();
    } catch {
      // already gone
    }
    this.reconnect();
  }

  on(h: Handler): () => void {
    this.handlers.add(h);
    return () => this.handlers.delete(h);
  }

  send(m: ClientMsg): void {
    // Leaving the match or switching to watching: snapshots stop on purpose
    if (m.t === 'leave' || m.t === 'spectate') this.inMatch = false;
    if (m.t === 'leave') return this.sayLeave();
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(this.annotate?.(m) ?? m));
      if (!QUIET.has(m.t)) this.onOrder?.(m);
    } else if (!QUIET.has(m.t)) this.onUnsent?.(m);
  }
}

/** Report a handler's error (error-report.ts catches it as uncaught) without stopping the caller. */
function rethrow(err: unknown): void {
  setTimeout(() => {
    throw err;
  }, 0);
}

export const net = new Net();
