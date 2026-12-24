import { CLASSES, bearing, distance, headingVec, type Debrief, type SensorKind, type Vec2 } from '@tk/shared';
import { lang, t as tr } from '../i18n/index.js';
import { CLASS_LABEL, COL, FONT, esc, h, km, setHtml, sm, tbrg } from '../widgets/format.js';
import { onTap } from '../widgets/touch.js';
import { bearingError, keyMoments, momentClock, pictureAt, positionsAt, takenFor, type Held, type KeyMoment, type Pos } from './debrief-picture.js';
import { store } from '../store.js';

/** "Mein Bild" in the debrief: the held contacts drawn into the replay, as a list, and the key moments. */

const L = (de: string, en: string) => (lang === 'en' ? en : de);

const SENSOR: Record<SensorKind, () => string> = {
  hull: () => L('Rumpfsonar', 'hull sonar'), towed: () => L('Schleppsonar', 'towed array'), active: () => L('Aktivsonar', 'active sonar'), intercept: () => L('Ping gehört', 'ping heard'),
  periscope: () => L('Sehrohr', 'periscope'), radar: () => 'Radar', esm: () => 'ESM', buoy: () => L('Sonarboje', 'sonobuoy'), visual: () => L('Ausguck', 'lookout'), mad: () => 'MAD',
};

/** The rows of the key moments; nothing at all when there is nothing to learn. */
export function momentsBlock(el: HTMLElement, d: Debrief, ownId: string | undefined, jump: (m: KeyMoment) => void): void {
  const list = keyMoments(d, ownId, { solutions: store.solutions, track: store.ownTrack });
  if (!list.length) return el.replaceChildren();
  const box = h(`<div class="db-moments"><div class="hd"><span>Was wusstest du, was war wahr</span><span class="dim">KLICK SPRINGT HIN</span></div>
    ${list.map((m, i) => `<div class="row clickable" data-km="${i}" data-noi18n><span class="dim">${momentClock(m.t)}</span><span>${esc(m.text)}</span></div>`).join('')}</div>`);
  el.replaceChildren(box);
  onTap(box, '[data-km]', (row) => jump(list[Number(row.dataset.km)]!));
}

export interface PictureOverlay {
  show(): void;
  /** Hide the button where the debrief has no record of the own ship (older matches). */
  available(d: Debrief): void;
  draw(ctx: CanvasRenderingContext2D, d: Debrief, t: number, pos: ReadonlyMap<string, Pos>, P: (p: Vec2) => Vec2, scale: number): void;
  /** Chart centre and scale that show the own ship and a unit together. */
  frame(d: Debrief, t: number, id: string | undefined, cv: HTMLCanvasElement): { pan: Vec2; scale: number } | undefined;
}

/** Where a contact with a range was held to be: from the buoy, the mate or the own ship that measured it. */
function heldPos(x: Held, pos: ReadonlyMap<string, Pos>): Vec2 | undefined {
  const by = pos.get(x.by);
  const o = x.from ?? (by && { x: by[0], y: by[1] });
  if (!o || x.range === undefined) return undefined;
  const v = headingVec(x.bearing);
  return { x: o.x + v.x * x.range, y: o.y + v.y * x.range };
}

const HELD = COL.amber;
/** The held position differs from the true one by more than this on screen (px): a tie joins them. */
const TIE_PX = 10;

export function pictureOverlay(box: HTMLElement, btn: HTMLButtonElement | null, ownId: string | undefined): PictureOverlay {
  let on = false;
  let drawnAt = '';
  const set = (v: boolean) => {
    on = v;
    drawnAt = '';
    btn?.classList.toggle('on', on);
    btn?.setAttribute('aria-pressed', String(on));
    box.hidden = !on;
  };
  if (btn) btn.onclick = () => set(!on);

  function list(d: Debrief, own: Pos, pos: ReadonlyMap<string, Pos>, held: ReadonlyMap<string, Held>): void {
    const me = { x: own[0], y: own[1] };
    const surf = !CLASSES[d.ships.find((s) => s.id === ownId)!.cls].submarine;
    const dist = (m: number) => (surf ? sm(m) : km(m));
    const rows: { r: number; html: string }[] = [];
    let quietShips = 0;
    for (const s of enemiesAt(d, pos)) {
      const p = pos.get(s.id)!;
      const at = { x: p[0], y: p[1] };
      const r = distance(me, at);
      const x = held.get(s.id);
      if (!x && !s.player) {
        quietShips++;
        continue;
      }
      const truth = `${tr(CLASS_LABEL[s.cls])}${s.player ? ` ${s.name}` : ''} · ${figures(dist(r))}`;
      const linked = x && x.by !== ownId;
      // Wherever it was measured from: the held position as seen from the own ship
      const fix = x && heldPos(x, pos);
      const what = !x ? L('NICHT GEHÖRT', 'NOT HEARD')
        : [
          linked ? `${L('DATENLINK', 'DATALINK')} ${d.ships.find((y) => y.id === x.by)?.name ?? ''}` : x.label,
          fix ? `${tbrg(bearing(me, fix))} / ${figures(dist(distance(me, fix)))}`
            : `${tbrg(x.bearing)}${x.alt !== undefined ? ` ${L('oder', 'or')} ${tbrg(x.alt)}` : ''} ${L('nur Peilung', 'bearing only')}${x.from ? ` ${L('ab Boje', 'from the buoy')}` : ''}`,
          x.sensors.map((k) => SENSOR[k]()).join(', '),
          takenFor(x) ? `${L('als', 'as')} ${takenFor(x)}` : L('nicht klassifiziert', 'not classified'),
        ].filter(Boolean).join(' · ');
      const off = x && !fix && !x.from && !linked ? bearingError(x, me, at) : 0;
      const miss = fix ? distance(fix, at) : 0;
      const note = miss >= 500 ? ` · ${figures(dist(miss))} ${L('daneben', 'off')}` : off >= 5 ? ` · ${Math.round(off)}° ${L('daneben', 'off')}` : '';
      rows.push({ r: x ? r : r + 1e6, html: `<div class="kn ${x ? '' : 'none'}"><span>${x ? '●' : '⊘'} ${esc(what)}${note}</span><span class="dim">${L('wahr', 'true')}: ${esc(truth)}</span></div>` });
    }
    rows.sort((a, b) => a.r - b.r);
    if (quietShips) rows.push({ r: Infinity, html: `<div class="kn none"><span>⊘ ${L(`${quietShips} ${quietShips === 1 ? 'Handelsschiff' : 'Handelsschiffe'} nicht gehört`, `${quietShips} merchant ship${quietShips === 1 ? '' : 's'} not heard`)}</span></div>` });
    setHtml(box, `<div data-noi18n><div class="dim">● ${L('GEHALTEN', 'HELD')} · ⊘ ${L('NICHT GEHÖRT', 'NOT HEARD')} · ${L('LINIE NUR PEILUNG', 'LINE BEARING ONLY')} · ⊞ ${L('ORTUNG', 'FIX')}</div>${rows.map((x) => x.html).join('') || `<span class="dim">${L('KEIN GEGNER MEHR AUF SEE', 'NO ENEMY LEFT AT SEA')}</span>`}</div>`);
  }

  function enemiesAt(d: Debrief, pos: ReadonlyMap<string, Pos>): Debrief['ships'] {
    const team = d.ships.find((s) => s.id === ownId)?.team;
    return d.ships.filter((s) => s.team !== team && s.team !== 'neutral' && pos.get(s.id)?.[3]);
  }

  return {
    show: () => set(!!btn && !btn.hidden),
    available(d) {
      const has = !!ownId && !!d.picture?.[ownId];
      if (btn) btn.hidden = !has;
      if (!has) set(false);
    },
    frame(d, t, id, cv) {
      const pos = positionsAt(d, t);
      const own = ownId ? pos.get(ownId) : undefined;
      const p = id ? pos.get(id) : undefined;
      if (!own) return undefined;
      const o = { x: own[0], y: own[1] };
      const q = p ? { x: p[0], y: p[1] } : o;
      const px = Math.max(120, Math.min(cv.clientWidth, cv.clientHeight));
      return { pan: { x: (o.x + q.x) / 2, y: (o.y + q.y) / 2 }, scale: Math.min(400, Math.max(8, (distance(o, q) * 1.8) / px)) };
    },
    draw(ctx, d, t, pos, P, scale) {
      const own = ownId ? pos.get(ownId) : undefined;
      if (!on || !own) return;
      if (!own[3]) {
        setHtml(box, `<span class="dim" data-noi18n>${L('EIGENES SCHIFF GESUNKEN', 'OWN SHIP SUNK')}</span>`);
        return;
      }
      const held = pictureAt(d, ownId!, t);
      // The list follows the replay by the second, the chart by the frame
      const key = `${Math.round(t)}|${d.duration}`;
      if (key !== drawnAt) {
        drawnAt = key;
        list(d, own, pos, held);
      }
      ctx.save();
      ctx.font = FONT.label;
      const far = (ctx.canvas.clientWidth + ctx.canvas.clientHeight) * scale;
      for (const s of enemiesAt(d, pos)) {
        const e = pos.get(s.id)!;
        const p = P({ x: e[0], y: e[1] });
        const x = held.get(s.id);
        if (!x) {
          // Not held: a dashed ring crossed out, in words beside warships and boats
          ctx.strokeStyle = COL.dim;
          ctx.fillStyle = COL.dim;
          ctx.lineWidth = 1.25;
          ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, 7); ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath(); ctx.moveTo(p.x - 8.5, p.y + 8.5); ctx.lineTo(p.x + 8.5, p.y - 8.5); ctx.stroke();
          if (s.player) ctx.fillText(L('NICHT GEHÖRT', 'NOT HEARD'), p.x + 15, p.y + 17);
          continue;
        }
        const by = pos.get(x.by) ?? own;
        const o = x.from ?? { x: by[0], y: by[1] };
        const linked = x.by !== ownId;
        ctx.strokeStyle = HELD;
        ctx.fillStyle = HELD;
        ctx.lineWidth = 1.25;
        const name = [linked ? L('DATENLINK', 'DATALINK') : x.label, takenFor(x)].filter(Boolean).join(' · ');
        const end = (b: number, r: number) => { const v = headingVec(b); return P({ x: o.x + v.x * r, y: o.y + v.y * r }); };
        const a = P(o);
        const fix = heldPos(x, pos);
        if (fix) {
          // A position: a cross where the crew had the unit, tied to where it was
          const q = P(fix);
          ctx.beginPath(); ctx.moveTo(q.x - 6, q.y); ctx.lineTo(q.x + 6, q.y); ctx.moveTo(q.x, q.y - 6); ctx.lineTo(q.x, q.y + 6); ctx.stroke();
          ctx.strokeRect(q.x - 4, q.y - 4, 8, 8);
          if (Math.hypot(q.x - p.x, q.y - p.y) > TIE_PX) {
            ctx.setLineDash([2, 3]);
            ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(p.x, p.y); ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.fillText(name, q.x + 9, q.y - 8);
          continue;
        }
        // Bearing only: a line without an end; the label sits on it beside the true unit
        ctx.globalAlpha = 0.75;
        ctx.setLineDash(linked ? [2, 4] : []);
        for (const b of x.alt === undefined ? [x.bearing] : [x.bearing, x.alt]) {
          const z = end(b, far);
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(z.x, z.y); ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        const m = end(x.bearing, distance(o, { x: e[0], y: e[1] }) * 0.8);
        ctx.fillText(name, m.x + 6, m.y - 5);
      }
      ctx.restore();
    },
  };
}

/** Decimal point in English ("2.3 NM"); this list translates itself. */
const figures = (s: string): string => (lang === 'en' ? s.replace(/(\d),(\d)/g, '$1.$2').replace(/ SM$/, ' NM') : s);
