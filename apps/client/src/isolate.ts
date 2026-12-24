/**
 * Runs side effects (sound, call-outs, hit camera, single panels) so that one that throws cannot
 * take the screen's update down with it. Each named effect is reported once, not with every snapshot.
 */
export type Isolate = (name: string, effect: () => void) => void;

/** Thrown outside the caller, so error-report.ts sees it like any uncaught error. */
function throwLater(e: unknown): void {
  setTimeout(() => {
    throw e;
  }, 0);
}

export function isolator(report: (e: unknown, name: string) => void = throwLater): Isolate {
  const reported = new Set<string>();
  return (name, effect) => {
    try {
      effect();
    } catch (e) {
      if (reported.has(name)) return;
      reported.add(name);
      report(e, name);
    }
  };
}
