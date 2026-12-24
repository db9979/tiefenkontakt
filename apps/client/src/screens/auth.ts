import { esc, h } from '../widgets/format.js';
import { coarsePointer } from '../widgets/input-kind.js';
import { post, toast } from './account.js';

type Mode = 'register' | 'login' | 'guest';

/**
 * Guest entry first (one field, one button), login and registration under it: a first visitor is
 * in the game before he has to think about an account. Calls `onEnter` with a guest callsign or '' for an account.
 */
export function authScreen(root: HTMLElement, onEnter: (guestCallsign: string) => void): void {
  let mode: Mode = 'guest';
  let faction: 'west' | 'east' = 'west';
  const el = h(`<div class="center authgrid"></div>`);
  root.replaceChildren(el);

  fetch('/api/me').then((r) => (r.ok ? r.json() : undefined)).then((me) => {
    if (me?.callsign) onEnter('');
  }).catch(() => undefined);

  function field(id: string, label: string, type = 'text', ph = ''): string {
    return `<div class="field"><label for="${id}">${label}</label><input id="${id}" type="${type}" placeholder="${ph}" autocomplete="off" aria-describedby="e-${id}"><div class="err" id="e-${id}" role="alert"></div></div>`;
  }
  const go = (label: string) => `<button id="go" class="primary on" style="width:100%;margin-top:6px">${label}</button>`;

  function render(error = ''): void {
    el.innerHTML = `
      <div>
        <div class="title">TIEFENKONTAKT</div>
        <div class="dim" style="margin-bottom:16px">NORDATLANTIK · KALTER KRIEG</div>
        <div style="line-height:1.8">
          <div>Jage im Wolfsrudel oder schütze den Konvoi.</div>
          <div class="dim">· 2 TEAMS, BIS ZU 6 GEGEN 6</div>
          <div class="dim">· ECHTE SONAR- UND TMA-SIMULATION</div>
          <div class="dim">· JEDER FUNKSPRUCH KANN DICH VERRATEN</div>
        </div>
      </div>
      <div class="panel" style="padding:16px">
        ${mode === 'guest' ? `
        <div class="hd" data-mode="guest"><span>Als Gast spielen</span><span class="dim">OHNE KONTO · SOFORT LOS</span></div>
        ${field('cs', 'Rufzeichen', 'text', 'Seewolf')}
        ${go('Als Gast spielen')}
        <div class="err">${esc(error)}</div>` : '<button data-mode="guest" class="primary on" style="width:100%">Als Gast spielen</button>'}
        <div class="hd" style="margin-top:14px"><span>Mit Konto</span><span class="dim">SPEICHERT ERGEBNISSE UND PUNKTE</span></div>
        <div class="steps">
          <button data-mode="login" class="${mode === 'login' ? 'on' : ''}" aria-expanded="${mode === 'login'}">Anmelden</button>
          <button data-mode="register" class="${mode === 'register' ? 'on' : ''}" aria-expanded="${mode === 'register'}">Registrieren</button>
        </div>
        ${mode === 'guest' ? '' : `<div style="margin-top:12px">
        ${mode === 'register' ? field('cs', 'Rufzeichen', 'text', 'Seewolf') : ''}
        ${field('em', 'E-Mail', 'email', 'kapitaen@beispiel.de') + field('pw', 'Passwort', 'password', 'Mindestens 8 Zeichen')}
        ${mode === 'register' ? `<div class="field" role="group" aria-labelledby="fac-l"><div class="dim" id="fac-l" style="text-transform:uppercase;margin-bottom:3px">Bevorzugte Fraktion</div><div class="grid2">
          <button data-f="west" class="${faction === 'west' ? 'on' : ''}" aria-pressed="${faction === 'west'}" style="text-align:left;text-transform:none"><div class="team-w">WESTBUND</div><div class="dim">Fregatten, Konvoischutz</div></button>
          <button data-f="east" class="${faction === 'east' ? 'on' : ''}" aria-pressed="${faction === 'east'}" style="text-align:left;text-transform:none"><div class="team-e">OSTPAKT</div><div class="dim">U-Boote, Wolfsrudel</div></button>
        </div><div class="dim" style="margin-top:4px">Du kannst vor jeder Partie wechseln.</div></div>` : ''}
        ${go(mode === 'register' ? 'Konto erstellen' : 'Anmelden')}
        ${mode === 'login' ? '<button id="forgot" class="link" style="margin-top:6px">Passwort vergessen?</button>' : ''}
        <div class="err" role="alert">${esc(error)}</div></div>`}
      </div>`;
    const forgot = el.querySelector<HTMLButtonElement>('#forgot');
    if (forgot) forgot.onclick = async () => {
      const em = val('em');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return fieldErr('em', 'E-Mail eingeben, dann „Passwort vergessen?“');
      await post('/api/password/forgot', { email: em });
      toast('WENN DAS KONTO EXISTIERT, KOMMT GLEICH EINE MAIL MIT LINK');
    };
    el.querySelectorAll<HTMLElement>('[data-mode]').forEach((b) => (b.onclick = () => {
      if (mode === b.dataset.mode) return;
      const cs = val('cs');
      mode = b.dataset.mode as Mode;
      render();
      // What was typed stays; the keyboard goes on in the opened form (a phone would cover it with its keys)
      const first = el.querySelector<HTMLInputElement>('input');
      if (first?.id === 'cs') first.value = cs;
      if (!coarsePointer()) first?.focus();
    }));
    el.querySelectorAll<HTMLButtonElement>('[data-f]').forEach((b) => (b.onclick = () => {
      faction = b.dataset.f as 'west' | 'east';
      el.querySelectorAll<HTMLButtonElement>('[data-f]').forEach((x) => {
        x.classList.toggle('on', x === b);
        x.setAttribute('aria-pressed', String(x === b));
      });
    }));
    el.querySelectorAll('input').forEach((i) => i.addEventListener('input', () => {
      const e = el.querySelector(`#e-${i.id}`);
      if (e) e.textContent = '';
    }));
    el.querySelector<HTMLButtonElement>('#go')!.onclick = submit;
    el.querySelectorAll('input').forEach((i) => i.addEventListener('keydown', (e) => e.key === 'Enter' && submit()));
  }

  const val = (id: string) => el.querySelector<HTMLInputElement>(`#${id}`)?.value.trim() ?? '';
  const fieldErr = (id: string, msg: string) => {
    const e = el.querySelector(`#e-${id}`);
    if (e) e.textContent = msg;
  };

  async function submit(): Promise<void> {
    const cs = val('cs');
    if (mode === 'guest') {
      if (cs && !/^[A-Za-z0-9_-]{3,12}$/.test(cs)) return fieldErr('cs', '3–12 Zeichen, nur Buchstaben, Ziffern, - und _');
      return onEnter(cs || 'Gast');
    }
    const em = val('em');
    const pw = el.querySelector<HTMLInputElement>('#pw')?.value ?? '';
    let bad = false;
    if (mode === 'register' && !/^[A-Za-z0-9_-]{3,16}$/.test(cs)) { fieldErr('cs', '3–16 Zeichen, nur Buchstaben, Ziffern, - und _'); bad = true; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { fieldErr('em', 'Gib eine gültige E-Mail-Adresse ein'); bad = true; }
    if (pw.length < 8) { fieldErr('pw', 'Mindestens 8 Zeichen'); bad = true; }
    if (bad) return;
    const r = mode === 'register'
      ? await post('/api/register', { callsign: cs, email: em, password: pw, faction })
      : await post('/api/login', { email: em, password: pw });
    if (!r.ok) return render(r.data.error ?? 'Fehler');
    if (mode === 'register') toast('BESTÄTIGUNGSLINK AN DEINE E-MAIL GESENDET');
    onEnter('');
  }

  render();
}
