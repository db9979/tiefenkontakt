import { wheelSteps } from './fine-entry.js';

/**
 * Rotary knobs and the mouse wheel. A knob dresses a normal range input: the input stays (keyboard,
 * screen reader, scripts), the knob above it is turned with the mouse. The wheel turns every
 * range input and knob it stands on by one step.
 */

/** Turn of a knob for a share 0..1 of its range: 270° with the gap below; a course knob goes round. */
export const knobAngle = (share: number, round: boolean): number => (round ? share * 360 : -135 + share * 270);

/** The next value after turning by `deg` (drag), kept in the range or, for a course, wrapped. */
export function turned(v: number, deg: number, min: number, max: number, round: boolean): number {
  const span = max - min;
  const next = v + (deg / (round ? 360 : 270)) * span;
  if (round) return min + ((((next - min) % (span + 1)) + span + 1) % (span + 1));
  return Math.max(min, Math.min(max, next));
}

function setInput(input: HTMLInputElement, v: number, done: boolean): void {
  const step = Number(input.step) || 1;
  input.value = String(Math.round(v / step) * step);
  input.dispatchEvent(new Event(done ? 'change' : 'input', { bubbles: true }));
}

/** Dress every `input[data-knob]` under `root` (data-knob="round": a course). */
export function mountKnobs(root: HTMLElement): void {
  root.querySelectorAll<HTMLInputElement>('input[type=range][data-knob]').forEach((input) => {
    const round = input.dataset.knob === 'round';
    const box = document.createElement('span');
    box.className = 'knob';
    const ticks = Array.from({ length: round ? 12 : 11 }, (_, i) => `<path d="M0 -21.5V-${i % (round ? 3 : 5) ? 19.5 : 18}" transform="rotate(${round ? i * 30 : -135 + i * 27})"/>`).join('');
    box.innerHTML = `<svg viewBox="-23 -23 46 46" aria-hidden="true"><g class="kn-t">${ticks}</g><circle class="kn-b" r="16"/><g class="kn-p"><circle class="kn-c" r="12.5"/><path d="M0 -15V-6"/></g></svg>`;
    input.before(box);
    box.append(input);
    const arrow = box.querySelector<SVGElement>('.kn-p')!;
    const paint = () => {
      const [min, max] = [Number(input.min), Number(input.max)];
      arrow.setAttribute('transform', `rotate(${knobAngle((Number(input.value) - min) / (max - min || 1), round).toFixed(1)})`);
    };
    // The stations write `value` themselves, without an event: paint on every write
    const own = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!;
    Object.defineProperty(input, 'value', {
      configurable: true,
      get() { return own.get!.call(input) as string; },
      set(v: string) { own.set!.call(input, v); paint(); },
    });
    input.addEventListener('input', paint);
    paint();
    const angle = (e: PointerEvent) => {
      const r = box.getBoundingClientRect();
      return (Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) * 180) / Math.PI;
    };
    let last: number | undefined;
    let raw = 0;
    box.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      box.setPointerCapture(e.pointerId);
      input.focus();
      last = angle(e);
      raw = Number(input.value);
      box.classList.add('held');
    });
    box.addEventListener('pointermove', (e) => {
      if (last === undefined) return;
      const a = angle(e);
      const d = ((a - last + 540) % 360) - 180;
      last = a;
      // With Shift a tenth of the way, for fine work
      raw = turned(raw, e.shiftKey ? d / 10 : d, Number(input.min), Number(input.max), round);
      setInput(input, raw, false);
    });
    const end = () => {
      if (last === undefined) return;
      last = undefined;
      box.classList.remove('held');
      setInput(input, raw, true);
      // The ship's keys work again after a turn with the mouse
      input.blur();
    };
    box.addEventListener('pointerup', end);
    box.addEventListener('pointercancel', end);
  });
}

/** The wheel over a slider or knob: one step per notch, five with Shift. */
export function watchWheel(doc: Document, signal?: AbortSignal): void {
  const steps = wheelSteps(40, 20);
  doc.addEventListener('wheel', (e) => {
    const t = e.target as Element | null;
    const input = t?.closest?.('.knob')?.querySelector('input') ?? (t?.matches?.('input[type=range]') ? t as HTMLInputElement : undefined);
    if (!input || input.disabled) return;
    e.preventDefault();
    const d = steps(e.deltaY || e.deltaX, e.timeStamp);
    if (!d) return;
    const [min, max] = [Number(input.min), Number(input.max)];
    const step = (Number(input.dataset.wheel) || Number(input.step) || 1) * (e.shiftKey ? 5 : 1);
    const v = Number(input.value) + d * step;
    const next = input.dataset.knob === 'round' ? min + ((v - min + max - min + 1) % (max - min + 1)) : Math.max(min, Math.min(max, v));
    setInput(input, next, false);
    setInput(input, next, true);
  }, { passive: false, signal });
}
