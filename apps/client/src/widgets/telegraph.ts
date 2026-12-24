import type { TelStep } from '../screens/helm-tel.js';

/**
 * The engine telegraph as a round dial: STOP on top, astern to the left, ahead to the right.
 * The lever (amber) is the order, the small answering pointer (green) the speed she makes.
 * Dragging the lever or turning the wheel orders any speed, a press on a field its step.
 */

/** Dial angle (degrees from the top, + to the right) of step `i` of `n`; steps 0–2 go astern, 3 is STOP. */
export function stepAngle(i: number, n: number): number {
  if (i === 3) return 0;
  const [from, to] = [12, 88];
  if (i < 3) return -(from + ((to - from) * (2.5 - i)) / 3);
  const ahead = n - 4;
  return from + ((to - from) * (i - 3.5)) / ahead;
}

/** Dial angle of a speed: straight between the two steps it lies between. */
export function angleOfSpeed(v: number, kns: number[]): number {
  const n = kns.length;
  if (v <= kns[0]!) return stepAngle(0, n);
  for (let i = 1; i < n; i++) {
    const [a, b] = [kns[i - 1]!, kns[i]!];
    if (v <= b) return stepAngle(i - 1, n) + (b > a ? (v - a) / (b - a) : 1) * (stepAngle(i, n) - stepAngle(i - 1, n));
  }
  return stepAngle(n - 1, n);
}

/** Speed for a lever angle: the step it is near (the lever drops into its notch), else whole knots between. */
export function speedOfAngle(deg: number, kns: number[]): number {
  const n = kns.length;
  const at = kns.map((_, i) => stepAngle(i, n));
  const near = at.findIndex((a) => Math.abs(a - deg) < 3.5);
  if (near >= 0) return kns[near]!;
  if (deg <= at[0]!) return kns[0]!;
  for (let i = 1; i < n; i++) if (deg <= at[i]!) return Math.round(kns[i - 1]! + ((deg - at[i - 1]!) / (at[i]! - at[i - 1]!)) * (kns[i]! - kns[i - 1]!));
  return kns[n - 1]!;
}

const W = 270;
const H = 98;
const CX = W / 2;
const CY = 92;
const RO = 88;
const RI = 56;
const pt = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return `${(CX + Math.sin(a) * r).toFixed(1)} ${(CY - Math.cos(a) * r).toFixed(1)}`;
};
const sector = (a0: number, a1: number) => `M${pt(a0, RI)}L${pt(a0, RO)}A${RO} ${RO} 0 0 1 ${pt(a1, RO)}L${pt(a1, RI)}A${RI} ${RI} 0 0 0 ${pt(a0, RI)}Z`;

export interface Telegraph {
  build(steps: TelStep[], kns: number[]): void;
  /** Ordered and made speed (astern negative). */
  show(ordered: number, made: number): void;
}

export function telegraphDial(root: HTMLElement, order: (kn: number, done: boolean) => void): Telegraph {
  let kns: number[] = [];
  let ordered = 0;
  let drag = false;
  const angleAt = (e: PointerEvent) => {
    const r = root.querySelector('svg')!.getBoundingClientRect();
    const k = Math.min(r.width / W, r.height / H);
    const deg = (Math.atan2(e.clientX - (r.left + r.width / 2), r.top + r.height / 2 + (CY - H / 2) * k - e.clientY) * 180) / Math.PI;
    // Below the hub the nearer end of the dial counts
    return Math.max(-90, Math.min(90, deg));
  };
  let from: { x: number; y: number } | undefined;
  root.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    from = { x: e.clientX, y: e.clientY };
    try { root.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
  });
  root.addEventListener('pointermove', (e) => {
    if (!from) return;
    if (!drag && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 5) return;
    drag = true;
    const v = speedOfAngle(angleAt(e), kns);
    lever(angleOfSpeed(v, kns));
    order(v, false);
  });
  const end = (e: PointerEvent) => {
    if (!from) return;
    from = undefined;
    if (drag) order(speedOfAngle(angleAt(e), kns), true);
    setTimeout(() => (drag = false));
  };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
  // A press on a field gives its step (with the pointer captured the click lands on the root)
  root.addEventListener('click', (e) => {
    if (drag) return;
    const hit = (e.target as Element).closest<SVGElement>('[data-tel]')
      ?? root.ownerDocument.elementsFromPoint(e.clientX, e.clientY).map((x) => x.closest<SVGElement>('[data-tel]')).find(Boolean);
    if (hit) order(kns[Number(hit.dataset.tel)]!, true);
  });
  root.addEventListener('keydown', (e) => {
    const g = (e.target as Element).closest<SVGElement>('[data-tel]');
    if (!g || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    e.stopPropagation();
    order(kns[Number(g.dataset.tel)]!, true);
  });
  const lever = (deg: number) => root.querySelector('.tg-lever')?.setAttribute('transform', `rotate(${deg.toFixed(1)} ${CX} ${CY})`);
  return {
    build(steps, k) {
      kns = k;
      const n = steps.length;
      const edge = (i: number) => (i <= 0 ? -90 : i >= n ? 90 : (stepAngle(i - 1, n) + stepAngle(i, n)) / 2);
      root.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="tg">
        <path class="tg-case" d="M${CX - RO - 5} ${H}A${RO + 5} ${RO + 5} 0 0 1 ${CX + RO + 5} ${H}Z"/>
        ${steps.map((s, i) => {
          const a = stepAngle(i, n);
          const [x, y] = pt(a, (RO + RI) / 2).split(' ');
          return `<g data-tel="${i}" role="button" tabindex="0" class="${i < 3 ? 'ast' : i === 3 ? 'stop' : ''}" aria-label="${s.label}"><title>${s.label}</title><path d="${sector(edge(i), edge(i + 1))}"/><text x="${x}" y="${y}">${s.short}</text></g>`;
        }).join('')}
        <g class="tg-made"><path d="M${CX} ${CY - RI + 2}l-5 9h10z"/></g>
        <g class="tg-lever"><path d="M${CX - 2.5} ${CY}L${CX - 1.5} ${CY - RI - 6}h3L${CX + 2.5} ${CY}Z"/><circle cx="${CX}" cy="${CY - RO - 1}" r="5"/><path d="M${CX - 1} ${CY - RO + 3}v8h2v-8z"/></g>
        <circle class="tg-hub" cx="${CX}" cy="${CY}" r="13"/>
      </svg>`;
    },
    show(o, made) {
      ordered = o;
      if (!drag) lever(angleOfSpeed(ordered, kns));
      root.querySelector('.tg-made')?.setAttribute('transform', `rotate(${angleOfSpeed(made, kns).toFixed(1)} ${CX} ${CY})`);
    },
  };
}
