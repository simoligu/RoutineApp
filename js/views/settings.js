// Impostazioni: tema, backup su iCloud, esportazione calendario, installazione su iPhone.
import { get, update, resetAll } from '../store.js';
import { h, todayISO, download, t2m, fmtDate } from '../util.js';
import { icon, field, row, input, select, toast, confirmSheet } from '../ui.js';
import { buildICS } from '../ics.js';
import { ACCENTS, MODES } from '../theme.js';
import { clearPhotos } from '../photos.js';
import { saveBackup, restoreBackup, canShareFiles } from '../backup.js';

export function render() {
  const s = get().settings;
  const dayStart = input({ type: 'time', value: s.dayStart, step: 3600 });
  const dayEnd = input({ type: 'time', value: s.dayEnd, step: 3600 });
  const saveHours = () => {
    if (t2m(dayEnd.value) <= t2m(dayStart.value)) return toast('Orari non validi');
    update((x) => { x.settings.dayStart = dayStart.value; x.settings.dayEnd = dayEnd.value; });
    toast('Salvato');
  };
  dayStart.onchange = saveHours; dayEnd.onchange = saveHours;

  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true });
  file.onchange = async () => {
    const f = file.files[0];
    if (!f) return;
    if (!(await confirmSheet('Il backup sostituirà tutti i dati attuali su questo dispositivo.', 'Ripristina'))) { file.value = ''; return; }
    try {
      const n = await restoreBackup(f);
      toast(n ? `Backup ripristinato (${n} foto)` : 'Backup ripristinato');
    } catch (e) { toast('File non valido'); }
    file.value = '';
  };

  const bk = s.backup || {};
  const withPhotos = h('input', { type: 'checkbox', checked: !!bk.photos });
  withPhotos.onchange = () => update((x) => { x.settings.backup = { ...x.settings.backup, photos: withPhotos.checked }; });
  const remind = select([[0, 'Mai'], [3, 'Ogni 3 giorni'], [7, 'Ogni settimana'], [14, 'Ogni 2 settimane'], [30, 'Ogni mese']], bk.remind ?? 7);
  remind.onchange = () => update((x) => { x.settings.backup = { ...x.settings.backup, remind: Number(remind.value) }; });
  const theme = s.theme || { mode: 'auto', accent: 'indigo' };
  const setTheme = (patch) => update((x) => { x.settings.theme = { ...theme, ...patch }; });
  const themeCard = h('section', { class: 'card' },
    h('h3', {}, 'Tema e colori'),
    h('div', { class: 'seg wide' }, MODES.map(([k, l]) => h('button', { type: 'button', class: theme.mode === k ? 'on' : '', onclick: () => setTheme({ mode: k }) }, l))),
    h('p', { class: 'muted small' }, 'Automatico segue le impostazioni dell\'iPhone (chiaro di giorno, scuro di sera se lo hai attivato).'),
    h('div', { class: 'swatches accents' }, Object.entries(ACCENTS).map(([k, a]) => h('button', {
      type: 'button', class: 'swatch' + (theme.accent === k ? ' on' : ''), title: a.name, 'aria-label': `Colore ${a.name}`, 'aria-pressed': String(theme.accent === k),
      style: { background: `linear-gradient(135deg, ${a.light} 50%, ${a.dark} 50%)` }, onclick: () => setTheme({ accent: k }),
    }))),
    h('p', { class: 'muted small' }, `Colore principale: ${(ACCENTS[theme.accent] || ACCENTS.indigo).name}`));

  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const counts = get();

  return {
    title: 'Impostazioni',
    back: '#/oggi',
    el: h('div', { class: 'view-settings' },
      !standalone ? h('section', { class: 'card' },
        h('h3', {}, 'Installa su iPhone'),
        h('ol', { class: 'steps' },
          h('li', {}, 'Apri questa pagina con ', h('strong', {}, 'Safari')),
          h('li', {}, 'Tocca il pulsante ', h('strong', {}, 'Condividi'), ' (quadrato con la freccia)'),
          h('li', {}, 'Scegli ', h('strong', {}, 'Aggiungi alla schermata Home')),
          h('li', {}, 'L\'app si apre a tutto schermo e funziona anche offline'))) : null,

      themeCard,

      h('section', { class: 'card' },
        h('h3', {}, 'Calendario di Apple / Google'),
        h('p', { class: 'muted small' }, 'Scarica un file .ics con lezioni, esami, impegni e palestra. Aprendolo su iPhone puoi aggiungere tutto al Calendario (gli esami hanno un promemoria il giorno prima). È una copia: se cambi qualcosa qui, riesporta.'),
        h('button', { class: 'btn', type: 'button', onclick: () => { download(`routine-${todayISO()}.ics`, buildICS(), 'text/calendar'); } }, icon('calendar', 'ic small'), 'Esporta calendario (.ics)')),

      h('section', { class: 'card' },
        h('h3', {}, 'Backup su iCloud'),
        h('p', { class: 'muted small' }, `I dati sono salvati solo su questo dispositivo (${counts.lessons.length} lezioni, ${counts.exams.length} esami, ${counts.gym.sessions.length} allenamenti, ${Object.keys(counts.diet.log).length} giorni di diario). ${bk.last ? 'Ultimo backup: ' + fmtDate(bk.last, { day: 'numeric', month: 'long' }) + '.' : 'Non hai ancora fatto un backup.'}`),
        h('p', { class: 'muted small' }, canShareFiles()
          ? 'Tocca "Salva backup", poi nel pannello di condivisione scegli "Salva in File" → iCloud Drive (ad esempio in una cartella "Routine"). Per ripristinare scegli il file da lì.'
          : 'Sul computer il backup viene scaricato come file. Su iPhone puoi salvarlo direttamente su iCloud Drive.'),
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn primary', type: 'button', onclick: () => saveBackup({ withPhotos: withPhotos.checked }) }, icon('upload', 'ic small'), 'Salva backup'),
          h('button', { class: 'btn', type: 'button', onclick: () => file.click() }, 'Ripristina')),
        h('label', { class: 'check' }, withPhotos, h('span', {}, 'Includi le foto dei progressi (file più pesante)')),
        field('Promemoria in "Oggi"', remind),
        file),

      h('section', { class: 'card' },
        h('h3', {}, 'Vista settimanale'),
        row(field('Mostra dalle', dayStart), field('alle', dayEnd))),

      h('section', { class: 'card' },
        h('h3', {}, 'Zona pericolosa'),
        h('button', { class: 'btn danger ghost', type: 'button', onclick: async () => {
          if (await confirmSheet('Cancellare tutti i dati dell\'app su questo dispositivo, foto comprese? Non si può annullare (a meno di avere un backup).', 'Cancella tutto')) { resetAll(); await clearPhotos().catch(() => {}); toast('Dati cancellati'); }
        } }, icon('trash', 'ic small'), 'Cancella tutti i dati')),

      h('p', { class: 'muted small center' }, 'Database alimenti: Open Food Facts (openfoodfacts.org), dati aperti con licenza ODbL.')),
  };
}
