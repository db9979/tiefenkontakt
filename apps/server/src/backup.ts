import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, unlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { log } from './log.js';

/**
 * Database backups: a consistent copy via `VACUUM INTO` (safe while the server runs),
 * every BACKUP_EVERY_H hours into BACKUP_DIR, keeping the newest BACKUP_KEEP files.
 * Disabled when BACKUP_DIR is not set. BACKUP_MIRROR_DIR (optional) gets a copy of every
 * backup too — point it at a second disk or a NAS mount so a dead drive doesn't take both.
 */
export interface BackupResult {
  ok: boolean;
  file?: string;
  error?: string;
  /** Set when the main copy worked but the mirror copy failed. */
  mirrorError?: string;
}

export class Backups {
  private timer?: ReturnType<typeof setInterval>;
  /** Called after every run, good or bad (the watchdog mails failures). */
  onResult?: (r: BackupResult) => void;

  constructor(
    private db: DatabaseSync,
    private dir = process.env.BACKUP_DIR,
    private keep = Math.max(1, Number(process.env.BACKUP_KEEP ?? 7)),
    private everyH = Math.max(1, Number(process.env.BACKUP_EVERY_H ?? 24)),
    private mirror = process.env.BACKUP_MIRROR_DIR || undefined,
  ) {}

  get enabled(): boolean {
    return !!this.dir;
  }

  /** Files of this backup set, newest first. */
  list(): { file: string; at: number; bytes: number }[] {
    if (!this.dir || !existsSync(this.dir)) return [];
    return readdirSync(this.dir)
      .filter((f) => /^tiefenkontakt-\d{8}-\d{6}\.db$/.test(f))
      .map((f) => {
        const st = statSync(join(this.dir!, f));
        return { file: f, at: st.mtimeMs, bytes: st.size };
      })
      .sort((a, b) => b.file.localeCompare(a.file));
  }

  /** Write one backup now and prune old ones. Returns the file name; throws if the copy fails. */
  run(now = new Date()): string | undefined {
    if (!this.dir) return undefined;
    let r: BackupResult;
    try {
      r = this.write(now);
    } catch (e) {
      this.onResult?.({ ok: false, error: (e as Error).message });
      throw e;
    }
    this.onResult?.(r);
    return r.file;
  }

  private write(now: Date): BackupResult {
    const dir = this.dir!;
    mkdirSync(dir, { recursive: true });
    const p = (n: number) => String(n).padStart(2, '0');
    const stamp = `${now.getUTCFullYear()}${p(now.getUTCMonth() + 1)}${p(now.getUTCDate())}-${p(now.getUTCHours())}${p(now.getUTCMinutes())}${p(now.getUTCSeconds())}`;
    const name = `tiefenkontakt-${stamp}.db`;
    const target = resolve(dir, name);
    if (existsSync(target)) return { ok: true, file: name };
    // The path is built by us from digits only; quotes are doubled for SQL anyway
    // First under another name: a crash or a full disk must not leave half a copy that counts as a backup
    const part = `${target}.part`;
    rmSync(part, { force: true });
    this.db.exec(`VACUUM INTO '${part.replaceAll("'", "''")}'`);
    renameSync(part, target);
    for (const old of this.list().slice(this.keep)) unlinkSync(join(dir, old.file));
    let mirrorError: string | undefined;
    if (this.mirror) {
      try {
        mkdirSync(this.mirror, { recursive: true });
        copyFileSync(target, join(this.mirror, name));
        const files = readdirSync(this.mirror).filter((f) => /^tiefenkontakt-\d{8}-\d{6}\.db$/.test(f)).sort().reverse();
        for (const old of files.slice(this.keep)) unlinkSync(join(this.mirror, old));
      } catch (e) {
        mirrorError = (e as Error).message;
        log('error', 'Backup-Spiegel fehlgeschlagen', { dir: this.mirror, error: mirrorError });
      }
    }
    return { ok: true, file: name, mirrorError };
  }

  /** Back up on start if the newest copy is older than the interval, then check hourly. */
  start(): void {
    if (!this.dir) return;
    const due = () => {
      const newest = this.list()[0];
      if (!newest || Date.now() - newest.at > this.everyH * 3_600_000) {
        try {
          log('info', 'Backup geschrieben', { file: this.run() });
        } catch (e) {
          log('error', 'Backup fehlgeschlagen', { error: (e as Error).message });
        }
      }
    };
    due();
    this.timer = setInterval(due, 3_600_000);
    this.timer.unref();
  }
}
