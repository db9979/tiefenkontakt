import { distance, type Snapshot, type Vec2 } from '@tk/shared';
import { store } from '../store.js';
import { audio } from '../audio.js';
import { t } from '../i18n/index.js';
import { btnState } from './btn-state.js';
import { isFriendlyContact } from './friendly.js';

/**
 * A guarded fire button: when a check finds a reason to hesitate (target is our own or a
 * friendly ship, the solution is weak, no target at all), the first press only arms the button
 * and shows the warning on it; a second press within a few seconds fires. With nothing to
 * shoot at the button refuses. Same pattern as "Wirklich verlassen?".
 */
export interface GuardCheck {
  /** No target: refuse with this text. */
  block?: string;
  /** Doubt: ask for a second press with this text. */
  warn?: string;
}

const ARM_S = 3;
/** An opened cover falls shut again after this time without a press. */
const COVER_S = 15;
/** A double click only lifts the cover: presses this soon after it do not fire. */
export const COVER_PAUSE_MS = 280;

/** Safety covers over the weapon buttons (settings menu), on unless switched off. */
export const capsOn = (): boolean => {
  try {
    return localStorage.getItem('tk_caps') !== '0';
  } catch {
    return true;
  }
};

export function guardFire(btn: HTMLButtonElement, check: () => GuardCheck, fire: () => void, cover = false): void {
  let shutTimer: ReturnType<typeof setTimeout> | undefined;
  const shut = () => {
    clearTimeout(shutTimer);
    btn.classList.remove('uncapped');
  };
  if (cover) {
    btn.classList.add('capped');
    btn.setAttribute('aria-description', t('Mit Schutzkappe: der erste Druck öffnet sie, der zweite löst aus'));
  }
  let armedAt = 0;
  let liftedAt = -1e9;
  let armedFor = '';
  btn.addEventListener('click', () => {
    if (performance.now() - liftedAt < COVER_PAUSE_MS) return;
    const c = check();
    if (c.block) {
      flash(btn, c.block);
      return;
    }
    const now = performance.now();
    // The first press lifts the cover (and shows a doubt at once), the next one fires; more
    // shots follow while it is open
    const lifted = cover && capsOn() && !btn.classList.contains('uncapped');
    if (cover && capsOn()) {
      btn.classList.add('uncapped');
      clearTimeout(shutTimer);
      shutTimer = setTimeout(shut, COVER_S * 1000);
    }
    if (lifted) {
      liftedAt = now;
      audio.click();
    }
    if (lifted && !c.warn) return;
    if (c.warn && !(armedFor === c.warn && now - armedAt < ARM_S * 1000)) {
      armedAt = now;
      armedFor = c.warn;
      btn.dataset.guard = '1';
      btnState(btn, { label: `${c.warn} – NOCHMAL`, tone: 'warn', force: true });
      setTimeout(() => {
        if (armedAt === now) {
          armedFor = '';
          delete btn.dataset.guard;
          btnState(btn, { label: '', force: true });
        }
      }, ARM_S * 1000);
      return;
    }
    armedFor = '';
    armedAt = 0;
    delete btn.dataset.guard;
    btnState(btn, { label: '', force: true });
    fire();
  });
}

/**
 * A torpedo course computed for contact `aimedAt` while `target` is the one picked now: the text to
 * warn with. Nothing for a course typed by hand (aimedAt undefined) or with no contact picked.
 */
export function aimWarning(aimedAt: string | undefined, target: string | undefined): string | undefined {
  return aimedAt && target && aimedAt !== target ? `KURS FÜR ${aimedAt}` : undefined;
}

function flash(btn: HTMLButtonElement, text: string): void {
  btn.dataset.guard = '1';
  btnState(btn, { label: text, tone: 'empty', force: true });
  setTimeout(() => {
    delete btn.dataset.guard;
    btnState(btn, { label: '', force: true });
  }, 1800);
}

/** Friendly or own ships (convoy, escorts, mates as last reported) within this distance of a point. */
export function friendNear(s: Snapshot, p: Vec2, within = 1500): boolean {
  return s.friendlies.some((f) => f.alive && distance(f, p) < within);
}

/** The usual check: a target must be selected; doubt when it is ours or friends are near the aim point. */
export function targetCheck(aimPoint?: Vec2): GuardCheck {
  const s = store.snap;
  const c = store.selectedContact();
  if (!s || !c) return { block: 'KEIN ZIEL' };
  if (isFriendlyContact(c, s)) return { warn: 'EIGENES SCHIFF' };
  if (aimPoint && friendNear(s, aimPoint)) return { warn: 'EIGENE IN DER NÄHE' };
  return {};
}
