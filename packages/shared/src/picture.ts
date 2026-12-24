import type { ClassId } from './classes.js';
import type { SensorKind } from './sensors.js';
import type { ClassChoice } from './signatures.js';

/**
 * What a ship's crew held during the match, for the debrief ("Mein Bild"): recorded by the server
 * (apps/server/src/picture.ts), compared with the true tracks by the client. Kept in short tuples:
 * it is saved with the match and sent with the debrief.
 */

/** Bit i of a sensor mask is the sensor at place i. Append only: saved matches hold these masks. */
export const PICTURE_SENSORS: readonly SensorKind[] = ['hull', 'towed', 'active', 'intercept', 'periscope', 'radar', 'esm', 'buoy', 'visual', 'mad'];

/**
 * One state of a contact, valid until the next one: [t, bearing (game frame), range in m (0 =
 * bearing only), sensor mask, other mirror bearing of the towed array or -1, x and y of the
 * measuring point when that was not the ship (sonobuoy, dipping sonar)]. Later fields only when
 * needed. [t] alone: the contact was lost.
 */
export type PicturePoint = [t: number, b?: number, r?: number, mask?: number, alt?: number, ox?: number, oy?: number];

/** The true target of a mark or a shot when it was no ship. */
export type PictureThing = '#decoy' | '#knuckle' | '#bio' | '#rock' | '#torpedo';

/** What the crew assumed about its target when it fired (sent with the shot, used for the debrief only). */
export interface AimNote {
  label: string;
  /** Range (m) and speed (kn) of the solution or fix; absent = fired without. */
  range?: number;
  kn?: number;
}

export interface PictureShot {
  t: number;
  what: 'torpedo' | 'rocket' | 'ssm';
  label: string;
  /** True target: a ship's id, or what the contact really was. */
  id: string;
  r?: number;
  kn?: number;
  /** The truth at that moment (m, kn). */
  tr: number;
  tkn: number;
}

export interface ShipPicture {
  /** Enemy units held: true id, label, states, and since when the game itself named the class (Einsteiger, periscope). */
  c: [id: string, label: string, pts: PicturePoint[], autoAt?: number][];
  /** Classifications made aboard: 'unknown' takes one back. */
  m?: [t: number, id: string, label: string, choice: ClassChoice, cls?: ClassId][];
  s?: PictureShot[];
}
