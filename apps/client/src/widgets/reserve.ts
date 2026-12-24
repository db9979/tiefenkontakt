/**
 * Room for a panel whose content comes from the server after the page is shown: it keeps the
 * height it had on this device last time (`guess` px the first time), so the panels below it do
 * not jump when the answer arrives. The room is kept until the content fills it or has not
 * changed for a moment (a panel may first draw an empty frame), at the latest after 5 s.
 */
export function reserve(el: HTMLElement, key: string, guess = 0): void {
  const store = `tk_h_${key}_${innerWidth <= 600 ? 's' : 'l'}`;
  let px = guess;
  try {
    px = Number(localStorage.getItem(store) ?? guess) || 0;
  } catch {
    // Private mode: the guess
  }
  if (px > 0) el.style.minHeight = `${px}px`;
  let settle: ReturnType<typeof setTimeout> | undefined;
  const free = () => {
    clearTimeout(settle);
    el.style.minHeight = '';
    if (!el.isConnected) return;
    try {
      localStorage.setItem(store, String(Math.round(el.offsetHeight)));
    } catch {
      // Not remembered
    }
  };
  const seen = new MutationObserver(() => {
    clearTimeout(settle);
    el.style.minHeight = '';
    if (el.offsetHeight >= px) return free();
    el.style.minHeight = `${px}px`;
    settle = setTimeout(free, 700);
  });
  seen.observe(el, { childList: true, subtree: true });
  setTimeout(() => {
    seen.disconnect();
    free();
  }, 5000);
}
