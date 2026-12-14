// Impostazioni: backup, esportazione calendario, installazione su iPhone.
import { get, update, exportJSON, importJSON, resetAll } from '../store.js';
import { h, todayISO, download, t2m } from '../util.js';
import { icon, field, row, input, toast, confirmSheet } from '../ui.js';
import { buildICS } from '../ics.js';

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
    if (!(await confirmSheet('Il backup sostituirà tutti i dati attuali su questo dispositivo.', 'Ripristina'))) return;
    try { importJSON(await f.text()); toast('Backup ripristinato'); } catch (e) { toast('File non valido'); }
    file.value = '';
  };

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

      h('section', { class: 'card' },
        h('h3', {}, 'Calendario di Apple / Google'),
        h('p', { class: 'muted small' }, 'Scarica un file .ics con lezioni, esami, impegni e palestra. Aprendolo su iPhone puoi aggiungere tutto al Calendario (gli esami hanno un promemoria il giorno prima). È una copia: se cambi qualcosa qui, riesporta.'),
        h('button', { class: 'btn', type: 'button', onclick: () => { download(`routine-${todayISO()}.ics`, buildICS(), 'text/calendar'); } }, icon('calendar', 'ic small'), 'Esporta calendario (.ics)')),

      h('section', { class: 'card' },
        h('h3', {}, 'Backup dei dati'),
        h('p', { class: 'muted small' }, `I dati sono salvati solo su questo dispositivo (${counts.lessons.length} lezioni, ${counts.exams.length} esami, ${counts.events.length} impegni, ${Object.keys(counts.diet.log).length} giorni di diario). Fai un backup ogni tanto, e usalo per spostare i dati tra computer e iPhone.`),
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn', type: 'button', onclick: () => download(`routine-backup-${todayISO()}.json`, exportJSON(), 'application/json') }, 'Scarica backup'),
          h('button', { class: 'btn', type: 'button', onclick: () => file.click() }, 'Ripristina backup')),
        file),

      h('section', { class: 'card' },
        h('h3', {}, 'Vista settimanale'),
        row(field('Mostra dalle', dayStart), field('alle', dayEnd))),

      h('section', { class: 'card' },
        h('h3', {}, 'Zona pericolosa'),
        h('button', { class: 'btn danger ghost', type: 'button', onclick: async () => {
          if (await confirmSheet('Cancellare tutti i dati dell\'app su questo dispositivo? Non si può annullare (a meno di avere un backup).', 'Cancella tutto')) { resetAll(); toast('Dati cancellati'); }
        } }, icon('trash', 'ic small'), 'Cancella tutti i dati')),

      h('p', { class: 'muted small center' }, 'Database alimenti: Open Food Facts (openfoodfacts.org), dati aperti con licenza ODbL.')),
  };
}
