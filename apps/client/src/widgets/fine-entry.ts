/**
 * Exact entry at the helm and in the TMA: typed course and depth, −/+ buttons that repeat while
 * held, one step per notch of the mouse wheel, and the scale of the TMA range slider.
 */

/** A typed true course in degrees ("45", "045", "45°"; 360 is 0), or undefined when it is none. */
export function parseCourse(text: string): number | undefined {
  const m = /^\s*(\d{1,3})\s*°?\s*$/.exec(text);
  if (!m) return undefined;
  const v = Number(m[1]);
  return v > 360 ? undefined : v % 360;
}

/** A typed depth in whole metres ("80", "80 m"), or undefined when it is none or deeper than `max`. */
export function parseDepth(text: string, max: number): number | undefined {
  const m = /^\s*(\d{1,4})(?:[.,]\d+)?\s*m?\s*$/i.exec(text);
  if (!m) return undefined;
  const v = Number(m[1]);
  return v > max ? undefined : v;
}

/** The next multiple of `step` from `v` in the direction of `dir` (7234 by +100: 7300), free of float dust. */
export function stepTo(v: number, dir: 1 | -1, step: number): number {
  const n = v / step;
  const k = dir > 0 ? Math.floor(n + 1e-6) + 1 : Math.ceil(n - 1e-6) - 1;
  return Math.round(k * step * 1000) / 1000;
}

/** The TMA range slider runs on a log scale: as fine at 2 km as at 20 km (one notch: under half a per cent). */
export const RANGE_MIN = 500;
export const RANGE_MAX = 40000;
export const RANGE_NOTCHES = 1000;
export const rangeOfNotch = (n: number): number => RANGE_MIN * Math.pow(RANGE_MAX / RANGE_MIN, n / RANGE_NOTCHES);
export const notchOfRange = (m: number): number =>
  Math.round((Math.log(Math.max(RANGE_MIN, Math.min(RANGE_MAX, m)) / RANGE_MIN) / Math.log(RANGE_MAX / RANGE_MIN)) * RANGE_NOTCHES);

/**
 * A text field for one number: Enter or leaving the field gives the order, Escape drops what was
 * typed. A value that makes no sense gives no order; `bad` says why. `show` writes the value the
 * ship has, but never into a field being typed in.
 */
export function numberField(
  input: HTMLInputElement,
  opts: { parse: (text: string) => number | undefined; send: (v: number) => void; bad: () => void },
): { show(text: string): void } {
  let shown = input.value;
  let editing = false;
  const commit = () => {
    if (!editing) return;
    editing = false;
    const text = input.value;
    if (text.trim() === '' || text === shown) {
      input.value = shown;
      return;
    }
    const v = opts.parse(text);
    if (v === undefined) {
      input.value = shown;
      opts.bad();
    } else opts.send(v);
  };
  input.addEventListener('focus', () => {
    editing = true;
    input.select();
  });
  input.addEventListener('blur', commit);
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      editing = false;
      input.value = shown;
      input.blur();
    } else if (e.key === 'Enter') input.blur();
  });
  return {
    show(text) {
      shown = text;
      if (!editing && input.value !== text) input.value = text;
    },
  };
}

/** A press runs `fn` once; held down it repeats until the button is let go. */
export function holdRepeat(btn: HTMLButtonElement, fn: (e: MouseEvent) => void, waitMs = 400, everyMs = 90): void {
  let wait: ReturnType<typeof setTimeout> | undefined;
  let run: ReturnType<typeof setInterval> | undefined;
  let repeated = false;
  const stop = () => {
    clearTimeout(wait);
    clearInterval(run);
  };
  btn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    stop();
    repeated = false;
    wait = setTimeout(() => {
      run = setInterval(() => {
        // The button may leave the page while held (station changed, match over)
        if (!btn.isConnected || btn.disabled) return stop();
        repeated = true;
        fn(e);
      }, everyMs);
    }, waitMs);
  });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave'] as const) btn.addEventListener(t, stop);
  btn.addEventListener('click', (e) => {
    stop();
    // The click that ends a held press has had its steps already
    if (repeated) repeated = false;
    else fn(e);
  });
}

/**
 * Wheel events to single steps: a mouse sends one event per notch, a trackpad dozens per swipe.
 * Returns +1 (wheel up, closer), −1 or 0.
 */
export function wheelSteps(minGapMs = 140, travel = 40): (deltaY: number, now: number) => -1 | 0 | 1 {
  let sum = 0;
  let seen = -1e9;
  let stepped = -1e9;
  return (deltaY, now) => {
    if (now - seen > 250 || Math.sign(deltaY) !== Math.sign(sum)) sum = 0;
    seen = now;
    if (now - stepped < minGapMs) return 0;
    sum += deltaY;
    if (Math.abs(sum) < travel) return 0;
    const dir = sum < 0 ? 1 : -1;
    sum = 0;
    stepped = now;
    return dir;
  };
}
