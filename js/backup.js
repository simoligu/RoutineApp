// Backup: su iPhone apre il pannello Condividi (→ "Salva in File" → iCloud Drive),
// sul computer scarica il file. Ricorda di farlo ogni tanto.
import { get, update, exportJSON, importJSON } from './store.js';
import { h, todayISO, daysBetween, download } from './util.js';
import { icon, toast } from './ui.js';
import { allPhotos, putPhoto, clearPhotos } from './photos.js';

const isTouch = () => matchMedia('(pointer: coarse)').matches;
export const canShareFiles = () => isTouch() && !!navigator.canShare;

function hasData(st = get()) {
  return st.lessons.length || st.exams.length || st.events.length || st.gym.sessions.length || Object.keys(st.diet.log).length || st.libretto.items.length;
}

export function backupDue() {
  const b = get().settings.backup || {};
  if (!Number(b.remind) || !hasData()) return null;
  const today = todayISO();
  if (b.snooze && daysBetween(b.snooze, today) < 3) return null;
  if (!b.last) return { days: null };
  const days = daysBetween(b.last, today);
  return days >= Number(b.remind) ? { days } : null;
}

/** Salva il backup. Restituisce true se salvato, false se annullato. */
export async function saveBackup({ withPhotos = get().settings.backup?.photos } = {}) {
  let text = exportJSON();
  if (withPhotos) {
    const data = JSON.parse(text);
    data.photos = await allPhotos().catch(() => []);
    text = JSON.stringify(data);
  }
  const name = `routine-backup-${todayISO()}.json`;
  let done = false;
  if (canShareFiles()) {
    for (const type of ['application/json', 'text/plain']) {
      const file = new File([text], name, { type });
      if (!navigator.canShare({ files: [file] })) continue;
      try {
        await navigator.share({ files: [file], title: 'Backup Routine' });
        done = true;
      } catch (e) {
        if (e.name === 'AbortError') return false; // pannello chiuso senza salvare
      }
      break;
    }
  }
  if (!done) download(name, text, 'application/json');
  update((s) => { s.settings.backup = { ...s.settings.backup, last: todayISO(), snooze: '' }; });
  toast('Backup salvato');
  return true;
}

export async function restoreBackup(file) {
  const data = JSON.parse(await file.text());
  const photos = Array.isArray(data.photos) ? data.photos : null;
  delete data.photos;
  importJSON(JSON.stringify(data));
  if (photos) { await clearPhotos(); for (const p of photos) await putPhoto(p); }
  return photos ? photos.length : 0;
}

/** Promemoria nella schermata Oggi. */
export function backupCard() {
  const due = backupDue();
  if (!due) return null;
  return h('section', { class: 'card backup-card' },
    h('div', {}, h('span', { class: 'eyebrow' }, 'Backup'),
      h('strong', {}, due.days == null ? 'Non hai ancora fatto un backup' : `Ultimo backup ${due.days} giorni fa`),
      h('p', { class: 'muted small' }, 'I dati sono solo su questo telefono: salvane una copia su iCloud Drive.')),
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn small primary', type: 'button', onclick: () => saveBackup() }, icon('upload', 'ic small'), 'Salva ora'),
      h('button', { class: 'btn small ghost', type: 'button', onclick: () => update((s) => { s.settings.backup = { ...s.settings.backup, snooze: todayISO() }; }) }, 'Più tardi')));
}
