import type { Snapshot } from '@tk/shared';

/**
 * What the crew feels through the deck: a short vibration of the phone or the gamepad for a hit,
 * a depth charge near by, a ping on the hull and a torpedo warning. Off in the settings menu.
 * iPhones have no vibration in the browser: there nothing happens.
 */
export type Shake = 'hit' | 'blast' | 'torpedo' | 'ping';

/** Vibration pattern (ms on, off, on …) and strength on a gamepad (0–1). */
export const SHAKES: Record<Shake, { ms: number[]; strong: number; weak: number }> = {
  hit: { ms: [250, 60, 400], strong: 1, weak: 1 },
  blast: { ms: [160], strong: 0.7, weak: 0.5 },
  torpedo: { ms: [70, 60, 70, 60, 70], strong: 0.3, weak: 0.7 },
  ping: { ms: [35], strong: 0, weak: 0.35 },
};
const RANK: Shake[] = ['hit', 'blast', 'torpedo', 'ping'];

/** The strongest thing that happened since `since` (sim time), if any. */
export function shakeOf(alerts: Snapshot['alerts'], since: number, hpLost: number): Shake | undefined {
  if (hpLost > 0.5) return 'hit';
  const got = new Set<Shake>();
  for (const a of alerts) {
    if (a.time <= since) continue;
    if (a.kind === 'transient' && /WASSERBOMBE/.test(a.text)) got.add('blast');
    else if (a.kind === 'torpedo') got.add('torpedo');
    else if (a.kind === 'ping') got.add('ping');
  }
  return RANK.find((k) => got.has(k));
}

export const hapticsOn = (): boolean => localStorage.getItem('tk_haptic') !== '0';

type Rumble = { playEffect(type: 'dual-rumble', p: { duration: number; strongMagnitude: number; weakMagnitude: number }): Promise<unknown> };

export function shake(k: Shake): void {
  if (!hapticsOn() || document.hidden) return;
  const p = SHAKES[k];
  // Refused before the first touch of the page: then there is simply none
  navigator.vibrate?.(p.ms);
  const duration = p.ms.reduce((a, b) => a + b, 0);
  for (const pad of navigator.getGamepads?.() ?? []) {
    const act = (pad as unknown as { vibrationActuator?: Rumble } | null)?.vibrationActuator;
    act?.playEffect?.('dual-rumble', { duration, strongMagnitude: p.strong, weakMagnitude: p.weak }).catch(() => undefined);
  }
}

/** Follows the snapshots of one match. */
export class Haptics {
  private since?: number;
  private hp?: number;
  private ship?: string;

  update(s: Snapshot): void {
    // First picture, or gone aboard another ship: what happened before is no news
    if (this.since === undefined || this.ship !== s.own.id || s.time < this.since) {
      [this.since, this.hp, this.ship] = [s.time, s.own.hp, s.own.id];
      return;
    }
    const k = shakeOf(s.alerts, this.since, (this.hp ?? s.own.hp) - s.own.hp);
    [this.since, this.hp] = [Math.max(this.since, ...s.alerts.map((a) => a.time)), s.own.hp];
    if (k) shake(k);
  }
}
