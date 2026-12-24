import { beforeEach, describe, expect, it, vi } from 'vitest';

/** A new build takes over all tabs at once; only the tab that asked for it may reload. */
vi.mock('../src/widgets/format.js', () => ({ h: () => ({ remove(this: { gone: boolean }) { this.gone = true; } }) }));

type Fn = (...a: unknown[]) => void;
let banners: { onclick: Fn; gone?: boolean }[];
let reload: ReturnType<typeof vi.fn>;
let change: Fn;
let posted: unknown[];
const waiting = { postMessage: (m: unknown) => posted.push(m) };

async function tab(controller: object | null, reg: object): Promise<void> {
  banners = [];
  posted = [];
  reload = vi.fn();
  vi.stubGlobal('__PROD__', true);
  vi.stubGlobal('window', { addEventListener: (_: string, f: Fn) => f() });
  vi.stubGlobal('location', { reload });
  vi.stubGlobal('confirm', () => true);
  vi.stubGlobal('setInterval', () => 0);
  vi.stubGlobal('document', { querySelector: () => banners.filter((b) => !b.gone).at(-1) ?? null, body: { appendChild: (b: never) => banners.push(b) } });
  vi.stubGlobal('navigator', { serviceWorker: { controller, register: async () => ({ addEventListener: () => undefined, ...reg }), addEventListener: (_: string, f: Fn) => (change = f) } });
  vi.resetModules();
  (await import('../src/sw-register.js')).registerServiceWorker(() => true);
  await Promise.resolve();
  await Promise.resolve();
}
beforeEach(() => vi.unstubAllGlobals());

describe('a new version', () => {
  it('reloads the tab that accepted it', async () => {
    await tab({}, { waiting });
    banners[0]!.onclick();
    expect(posted).toEqual(['skip-waiting']);
    change();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('only offers itself in the other tabs', async () => {
    await tab({}, { waiting });
    change();
    expect(reload).not.toHaveBeenCalled();
    // The old offer (to a worker that no longer waits) is replaced by one that reloads
    const open = banners.filter((b) => !b.gone);
    expect(open).toHaveLength(1);
    open[0]!.onclick();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('says nothing when the very first worker takes over', async () => {
    await tab(null, {});
    change();
    expect(reload).not.toHaveBeenCalled();
    expect(banners).toHaveLength(0);
  });
});
