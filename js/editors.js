// Form per creare/modificare lezioni, esami, impegni e sessioni di palestra.
import { get, update } from './store.js';
import { h, uid, todayISO, t2m, m2t, WD_LONG, fmtDate, colorFor, TYPE_COLORS } from './util.js';
import { openSheet, confirmSheet, toast, field, row, input, select, textarea, weekdayPicker, icon } from './ui.js';
import { suggestGym } from './agenda.js';
import { syncFromExam } from './views/libretto.js';
import { openWorkout } from './views/workout.js';

const courseList = () => {
  const s = get();
  return [...new Set([...s.lessons.map((l) => l.course), ...s.exams.map((e) => e.course)].filter(Boolean))].sort();
};
const courseInput = (value) => {
  const id = 'courses-' + uid();
  return [input({ value: value || '', placeholder: 'es. Automata', list: id, required: true, autocapitalize: 'sentences' }),
    h('datalist', { id }, courseList().map((c) => h('option', { value: c })))];
};

function timeRangeValid(start, end) {
  if (!start || !end) { toast('Inserisci orario di inizio e fine'); return false; }
  if (t2m(end) <= t2m(start)) { toast("L'orario di fine deve essere dopo l'inizio"); return false; }
  return true;
}

const delBtn = (onclick) => h('button', { class: 'btn danger ghost', type: 'button', onclick }, icon('trash'), 'Elimina');

// ---------- Lezioni ----------
export function editLesson(lesson, presetWeekday) {
  const isNew = !lesson;
  const l = lesson || { course: '', weekday: presetWeekday || 1, start: '09:00', end: '11:00', room: '' };
  const [course, dl] = courseInput(l.course);
  const days = weekdayPicker([l.weekday], { single: !isNew });
  const start = input({ type: 'time', value: l.start, step: 300 });
  const end = input({ type: 'time', value: l.end, step: 300 });
  const room = input({ value: l.room || '', placeholder: 'Aula (facoltativo)' });

  const body = h('div', { class: 'form' },
    field('Corso', h('div', {}, course, dl)),
    field(isNew ? 'Giorni (anche più di uno)' : 'Giorno', days),
    row(field('Inizio', start), field('Fine', end)),
    field('Aula', room));

  openSheet(isNew ? 'Nuova lezione' : 'Modifica lezione', body, {
    actions: (close) => [
      !isNew && delBtn(async () => { if (await confirmSheet(`Eliminare la lezione di ${l.course} del ${WD_LONG[l.weekday - 1].toLowerCase()}?`)) { update((s) => { s.lessons = s.lessons.filter((x) => x.id !== l.id); }); close(); } }),
      h('button', { class: 'btn primary', type: 'button', onclick: () => {
        const name = course.value.trim();
        const ds = days.getValue();
        if (!name) return toast('Inserisci il nome del corso');
        if (!ds.length) return toast('Scegli almeno un giorno');
        if (!timeRangeValid(start.value, end.value)) return;
        update((s) => {
          if (isNew) ds.forEach((d) => s.lessons.push({ id: uid(), course: name, weekday: d, start: start.value, end: end.value, room: room.value.trim() }));
          else Object.assign(s.lessons.find((x) => x.id === l.id), { course: name, weekday: ds[0], start: start.value, end: end.value, room: room.value.trim() });
        });
        toast('Lezione salvata');
        close();
      } }, 'Salva'),
    ],
  });
}

// ---------- Esami ----------
export function editExam(exam, presetDate) {
  const isNew = !exam;
  const e = exam || { course: '', date: presetDate || todayISO(), time: '09:00', duration: 120, location: '', cfu: '', notes: '', grade: '' };
  const [course, dl] = courseInput(e.course);
  const date = input({ type: 'date', value: e.date, required: true });
  const time = input({ type: 'time', value: e.time || '', step: 300 });
  const duration = select([[60, '1 ora'], [90, '1 ora e mezza'], [120, '2 ore'], [150, '2 ore e mezza'], [180, '3 ore'], [240, '4 ore']], e.duration || 120);
  const location = input({ value: e.location || '', placeholder: 'Aula / piattaforma' });
  const cfu = input({ type: 'number', min: 0, max: 30, inputmode: 'numeric', value: e.cfu || '', placeholder: 'es. 6' });
  const grade = input({ value: e.grade || '', placeholder: 'es. 28 o 30L', maxlength: 6 });
  const notes = textarea({ value: e.notes || '', placeholder: 'Programma, materiale, iscrizione entro…' });

  const body = h('div', { class: 'form' },
    field('Corso', h('div', {}, course, dl)),
    row(field('Data', date), field('Ora', time, 'Vuoto = tutto il giorno')),
    row(field('Durata', duration), field('CFU', cfu)),
    field('Luogo', location),
    field('Voto', grade, 'Dopo l\'esame: 18–30, 30L o "idoneo". Va anche nel libretto'),
    field('Note', notes));

  openSheet(isNew ? 'Nuovo esame' : 'Modifica esame', body, {
    actions: (close) => [
      !isNew && delBtn(async () => { if (await confirmSheet(`Eliminare l'esame di ${e.course}?`)) { update((s) => { s.exams = s.exams.filter((x) => x.id !== e.id); }); close(); } }),
      h('button', { class: 'btn primary', type: 'button', onclick: () => {
        const name = course.value.trim();
        if (!name) return toast('Inserisci il nome del corso');
        if (!date.value) return toast('Inserisci la data');
        const data = { course: name, date: date.value, time: time.value, duration: Number(duration.value), location: location.value.trim(), cfu: cfu.value, grade: grade.value.trim(), notes: notes.value.trim() };
        update((s) => { if (isNew) s.exams.push({ id: uid(), ...data }); else Object.assign(s.exams.find((x) => x.id === e.id), data); });
        if (data.grade) syncFromExam(data);
        toast(data.grade ? 'Esame salvato e aggiunto al libretto' : 'Esame salvato');
        close();
      } }, 'Salva'),
    ],
  });
}

// ---------- Impegni ----------
const EVENT_COLORS = [TYPE_COLORS.event, '#8b5cf6', '#f59e0b', '#ec4899', '#14b8a6', '#64748b'];

export function editEvent(ev, presetDate, occurrenceDate) {
  const isNew = !ev;
  const e = ev || { title: '', date: presetDate || todayISO(), start: '18:00', end: '19:00', allDay: false, repeat: 'none', until: '', notes: '', color: EVENT_COLORS[0] };
  const title = input({ value: e.title, placeholder: 'es. Ricevimento prof, cena, dentista…', required: true, autocapitalize: 'sentences' });
  const date = input({ type: 'date', value: e.date });
  const allDay = h('input', { type: 'checkbox', checked: !!e.allDay });
  const start = input({ type: 'time', value: e.start || '18:00', step: 300 });
  const end = input({ type: 'time', value: e.end || '19:00', step: 300 });
  const repeat = select([['none', 'Non si ripete'], ['weekly', 'Ogni settimana']], e.repeat || 'none');
  const until = input({ type: 'date', value: e.until || '' });
  const notes = textarea({ value: e.notes || '', placeholder: 'Note (facoltativo)' });
  let color = e.color || EVENT_COLORS[0];
  const colors = h('div', { class: 'swatches' }, EVENT_COLORS.map((c) => {
    const b = h('button', { type: 'button', class: 'swatch' + (c === color ? ' on' : ''), style: { background: c }, 'aria-label': 'Colore' });
    b.onclick = () => { color = c; colors.querySelectorAll('.swatch').forEach((x) => x.classList.toggle('on', x === b)); };
    return b;
  }));
  const timeRow = row(field('Inizio', start), field('Fine', end));
  const untilField = field('Fino al', until, 'Vuoto = senza fine');
  const sync = () => { timeRow.hidden = allDay.checked; untilField.hidden = repeat.value !== 'weekly'; };
  allDay.onchange = sync; repeat.onchange = sync; sync();
  start.addEventListener('change', () => { if (t2m(end.value) <= t2m(start.value)) end.value = m2t(Math.min(t2m(start.value) + 60, 1439)); });

  const body = h('div', { class: 'form' },
    field('Titolo', title),
    field('Data', date),
    h('label', { class: 'check' }, allDay, h('span', {}, 'Tutto il giorno')),
    timeRow,
    row(field('Ripetizione', repeat), untilField),
    field('Colore', colors),
    field('Note', notes));

  openSheet(isNew ? 'Nuovo impegno' : 'Modifica impegno', body, {
    actions: (close) => [
      !isNew && delBtn(async () => {
        if (e.repeat === 'weekly' && occurrenceDate) {
          const which = await chooseSheet('Impegno ricorrente', [['one', `Solo il ${fmtDate(occurrenceDate, { day: 'numeric', month: 'long' })}`], ['all', 'Tutte le ripetizioni']]);
          if (!which) return;
          update((s) => {
            if (which === 'all') s.events = s.events.filter((x) => x.id !== e.id);
            else { const x = s.events.find((y) => y.id === e.id); x.skip = [...(x.skip || []), occurrenceDate]; }
          });
          close();
        } else if (await confirmSheet(`Eliminare "${e.title}"?`)) { update((s) => { s.events = s.events.filter((x) => x.id !== e.id); }); close(); }
      }),
      h('button', { class: 'btn primary', type: 'button', onclick: () => {
        if (!title.value.trim()) return toast('Inserisci un titolo');
        if (!date.value) return toast('Inserisci la data');
        if (!allDay.checked && !timeRangeValid(start.value, end.value)) return;
        const data = { title: title.value.trim(), date: date.value, allDay: allDay.checked, start: start.value, end: end.value, repeat: repeat.value, until: repeat.value === 'weekly' ? until.value : '', notes: notes.value.trim(), color };
        update((s) => { if (isNew) s.events.push({ id: uid(), ...data }); else Object.assign(s.events.find((x) => x.id === e.id), data); });
        toast('Impegno salvato');
        close();
      } }, 'Salva'),
    ],
  });
}

function chooseSheet(title, options) {
  return new Promise((resolve) => {
    let done = false;
    let ref;
    ref = openSheet(title, h('div', { class: 'choice-list' }, options.map(([v, l]) => h('button', { class: 'btn block', type: 'button', onclick: () => { done = true; resolve(v); ref.close(); } }, l))), {
      onClose: () => { if (!done) resolve(null); },
    });
  });
}

// ---------- Palestra ----------
export function nextWorkout(dateStr) {
  const g = get().gym;
  const split = (g.split || []).filter(Boolean);
  if (!split.length) return '';
  const prev = g.sessions.filter((s) => s.date < dateStr && s.workout && split.includes(s.workout)).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)).pop();
  if (!prev) return split[0];
  return split[(split.indexOf(prev.workout) + 1) % split.length];
}

export function editGym(session, presetDate) {
  const isNew = !session;
  const g = get().gym;
  const d0 = presetDate || todayISO();
  const sug = isNew ? suggestGym(d0) : null;
  const s0 = session || { date: d0, start: sug?.ok ? sug.start : '18:00', end: sug?.ok ? sug.end : m2t(18 * 60 + Number(g.duration)), workout: nextWorkout(d0), done: false, notes: '' };
  const date = input({ type: 'date', value: s0.date });
  const start = input({ type: 'time', value: s0.start, step: 300 });
  const end = input({ type: 'time', value: s0.end, step: 300 });
  const workout = input({ value: s0.workout || '', placeholder: 'es. Push, Gambe, Corsa…', list: 'split-list' });
  const done = h('input', { type: 'checkbox', checked: !!s0.done });
  const notes = textarea({ value: s0.notes || '', placeholder: 'Sensazioni, energia, dolori…' });
  const hint = h('p', { class: 'hint-box' });
  const showHint = () => {
    const r = suggestGym(date.value);
    hint.textContent = r.ok ? `Orario consigliato per quel giorno: ${r.start}–${r.end}` : `Attenzione: ${r.reason.toLowerCase()} in quel giorno.`;
    hint.classList.toggle('warn', !r.ok);
    return r;
  };
  start.addEventListener('change', () => { end.value = m2t(Math.min(t2m(start.value) + Number(g.duration), 1439)); });
  date.addEventListener('change', showHint);
  showHint();

  let gymSheet;
  const body = h('div', { class: 'form' },
    hint,
    field('Data', date),
    row(field('Inizio', start), field('Fine', end)),
    field('Allenamento', h('div', {}, workout, h('datalist', { id: 'split-list' }, (g.split || []).map((w) => h('option', { value: w }))))),
    h('label', { class: 'check' }, done, h('span', {}, 'Fatto ✓')),
    !isNew ? h('button', { class: 'btn block', type: 'button', onclick: () => { gymSheet.close(); setTimeout(() => openWorkout(s0.id), 230); } },
      `Scheda allenamento${s0.log?.length ? ` (${s0.log.length} esercizi)` : ''}`) : null,
    field('Note', notes));

  gymSheet = openSheet(isNew ? 'Sessione in palestra' : 'Modifica sessione', body, {
    actions: (close) => [
      !isNew && delBtn(async () => { if (await confirmSheet('Eliminare questa sessione?')) { update((s) => { s.gym.sessions = s.gym.sessions.filter((x) => x.id !== s0.id); }); close(); } }),
      isNew && h('button', { class: 'btn ghost', type: 'button', onclick: () => { const r = showHint(); if (r.ok) { start.value = r.start; end.value = r.end; } } }, 'Usa orario consigliato'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => {
        if (!date.value) return toast('Inserisci la data');
        if (!timeRangeValid(start.value, end.value)) return;
        const data = { date: date.value, start: start.value, end: end.value, workout: workout.value.trim(), done: done.checked, notes: notes.value.trim() };
        update((s) => { if (isNew) s.gym.sessions.push({ id: uid(), ...data }); else Object.assign(s.gym.sessions.find((x) => x.id === s0.id), data); });
        toast('Sessione salvata');
        close();
      } }, 'Salva'),
    ],
  });
}

/** Apre l'editor giusto per un elemento dell'agenda. */
export function openItem(item, dateStr) {
  const s = get();
  if (item.type === 'lesson') editLesson(s.lessons.find((x) => x.id === item.id));
  else if (item.type === 'exam') editExam(s.exams.find((x) => x.id === item.id));
  else if (item.type === 'event') editEvent(s.events.find((x) => x.id === item.id), null, dateStr);
  else if (item.type === 'gym') editGym(s.gym.sessions.find((x) => x.id === item.id));
}

/** Menu "aggiungi": scegli cosa creare. */
export function addMenu(dateStr) {
  const opts = [
    ['Impegno', 'Appuntamento, ricevimento, evento…', TYPE_COLORS.event, () => editEvent(null, dateStr)],
    ['Esame', 'Data d\'appello', TYPE_COLORS.exam, () => editExam(null, dateStr)],
    ['Palestra', 'Con orario suggerito in base agli impegni', TYPE_COLORS.gym, () => editGym(null, dateStr)],
    ['Lezione', 'Orario settimanale del semestre', colorFor('Lezione'), () => editLesson(null)],
  ];
  const { close } = openSheet('Aggiungi', h('div', { class: 'add-menu' }, opts.map(([t, d, c, fn]) =>
    h('button', { class: 'add-opt', type: 'button', onclick: () => { close(); setTimeout(fn, 230); } },
      h('span', { class: 'dot', style: { background: c } }), h('span', {}, h('strong', {}, t), h('small', {}, d))))));
}

/** Lista agenda di un giorno (riutilizzata in più viste). */
export function agendaList(dateStr, items, { compact = false } = {}) {
  if (!items.length) return h('p', { class: 'muted small pad' }, 'Niente in programma.');
  return h('ul', { class: 'agenda' + (compact ? ' compact' : '') }, items.map((it) => {
    const li = h('li', { class: 'agenda-item type-' + it.type + (it.done ? ' done' : ''), style: { '--c': it.color } },
      h('div', { class: 'ai-time' }, it.allDay ? h('span', {}, 'Tutto il giorno') : [h('strong', {}, it.start), h('span', {}, it.end)]),
      h('div', { class: 'ai-bar' }),
      h('div', { class: 'ai-main' }, h('strong', {}, it.title), it.sub ? h('span', {}, it.sub) : null),
      it.repeat ? icon('repeat', 'ic small muted') : null,
    );
    if (it.type === 'gym') {
      const cb = h('button', { class: 'tick' + (it.done ? ' on' : ''), type: 'button', 'aria-label': it.done ? 'Segna come non fatta' : 'Segna come fatta', html: '' }, icon('check'));
      cb.onclick = (ev) => { ev.stopPropagation(); update((s) => { const x = s.gym.sessions.find((y) => y.id === it.id); x.done = !x.done; }); };
      li.append(cb);
    }
    li.tabIndex = 0;
    li.onclick = () => openItem(it, dateStr);
    li.onkeydown = (ev) => { if (ev.key === 'Enter') openItem(it, dateStr); };
    return li;
  }));
}
