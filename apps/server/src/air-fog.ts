import { distance, type AirDefView, type PlaneView, type Ship, type World } from '@tk/shared';

/**
 * What the wire says about aircraft and missiles seen only by eye. The bearing is good; range,
 * height, course and speed are an estimate, and nothing names the ship an enemy helicopter
 * belongs to or the spot a missile was launched from. The blur is done here, not in the client.
 */

/** Range estimates by eye are off by up to this share. */
const EYE_ERROR = 0.25;
/** Of a foreign missile's trail only this much is shown behind it (m). */
const TRAIL_M = 3000;

function hash(seed: number, text: string): number {
  let h = seed >>> 0;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
}

/** Aircraft as this ship may know them. */
export function foggedPlanes(w: World, own: Ship, planes: PlaneView[]): PlaneView[] {
  const seed = w.env.seed ?? 0;
  return planes.map((p) => {
    // Ids of ship's aircraft carry the ship: strangers get a neutral one
    const id = p.side !== 'friend' && /^[HP]/.test(p.id) ? `X${hash(seed, p.id).toString(36)}` : p.id;
    if (!p.rough || p.x === undefined || p.y === undefined) return { ...p, id };
    // One steady error per aircraft and observer; range and height share it, so the elevation angle stays right
    const f = 1 + EYE_ERROR * (2 * (hash(seed, `${own.id}|${p.id}`) / 4294967296) - 1);
    return {
      ...p, id,
      x: Math.round(own.pos.x + (p.x - own.pos.x) * f), y: Math.round(own.pos.y + (p.y - own.pos.y) * f),
      ...(p.alt !== undefined ? { alt: Math.round(p.alt * f) } : {}),
      ...(p.heading !== undefined ? { heading: (Math.round(p.heading / 10) * 10) % 360 } : {}),
      ...(p.speedKn !== undefined ? { speedKn: Math.round(p.speedKn / 20) * 20 } : {}),
    };
  });
}

/** Missiles: a foreign one shows its trail, not its launcher or its target. */
export function foggedAirDef(w: World, own: Ship, view: AirDefView | undefined): AirDefView | undefined {
  if (!view) return undefined;
  return {
    ...view,
    missiles: view.missiles.map((v) => {
      const m = w.env.airdef?.sams.find((x) => x.id === v.id);
      if (!m || m.team === own.team) return v;
      const d = distance(m.pos, m.from);
      const k = d > TRAIL_M ? TRAIL_M / d : 1;
      return { ...v, targetId: '', fromX: Math.round(m.pos.x + (m.from.x - m.pos.x) * k), fromY: Math.round(m.pos.y + (m.from.y - m.pos.y) * k) };
    }),
  };
}
