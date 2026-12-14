// Studio: orario delle lezioni, esami (con conto alla rovescia e media), periodo del semestre.
import { get, update } from '../store.js';
import { h, uid, todayISO, daysBetween, fmtDate, WD_LONG, colorFor, t2m, round } from '../util.js';
import { icon, openSheet, field, row, input, toast, emptyState } from '../ui.js';
import { editLesson, editExam } from '../editors.js';

const ui = { tab: 'exams' };

export function render(rerender) {
  const tabs = h('div', { class: 'seg wide' },
    [['exams', 'Esami'], ['lessons', 'Orario lezioni']].map(([k, l]) =>
      h('button', { type: 'button', class: ui.tab === k ? 'on' : '', onclick: () => { ui.tab = k; rerender(); } }, l)));
  return {
    title: 'Studio',
    action: { icon: 'plus', label: ui.tab === 'exams' ? 'Nuovo esame' : 'Nuova lezione', onclick: () => (ui.tab === 'exams' ? editExam() : editLesson()) },
    el: h('div', {}, tabs, ui.tab === 'exams' ? exams() : lessons()),
  };
}

function gradeValue(g) {
  const m = String(g || '').trim().match(/^(\d{2})\s*(l|e lode)?$/i);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 18 && n <= 30 ? n : null;
}

function exams() {
  const all = [...get().exams].sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  const today = todayISO();
  const upcoming = all.filter((e) => e.date >= today && !e.grade);
  const past = all.filter((e) => e.date < today || e.grade).reverse();

  const passed = all.filter((e) => gradeValue(e.grade) != null);
  const cfuTot = passed.reduce((s, e) => s + (Number(e.cfu) || 0), 0);
  const weighted = cfuTot ? passed.reduce((s, e) => s + gradeValue(e.grade) * (Number(e.cfu) || 0), 0) / cfuTot : null;
  const simple = passed.length ? passed.reduce((s, e) => s + gradeValue(e.grade), 0) / passed.length : null;

  if (!all.length) return emptyState('Nessun esame inserito. Aggiungi le date degli appelli per vedere il conto alla rovescia.', h('button', { class: 'btn primary', type: 'button', onclick: () => editExam() }, icon('plus', 'ic small'), 'Aggiungi esame'));

  const card = (e) => {
    const n = daysBetween(today, e.date);
    const g = gradeValue(e.grade);
    return h('button', { type: 'button', class: 'exam-card', style: { '--c': colorFor(e.course) }, onclick: () => editExam(e) },
      h('div', { class: 'exam-count' + (n <= 7 && n >= 0 && !e.grade ? ' soon' : '') },
        e.grade ? h('strong', {}, e.grade) : n >= 0 ? [h('strong', {}, n), h('span', {}, n === 1 ? 'giorno' : 'giorni')] : h('span', {}, '—')),
      h('div', { class: 'exam-main' },
        h('strong', {}, e.course),
        h('span', {}, fmtDate(e.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }), e.time ? ` · ${e.time}` : '', e.location ? ` · ${e.location}` : ''),
        e.cfu ? h('small', {}, `${e.cfu} CFU`) : null,
        e.notes ? h('small', { class: 'muted' }, e.notes) : null),
      g ? icon('check', 'ic ok') : null);
  };

  return h('div', {},
    passed.length ? h('div', { class: 'stats' },
      h('div', { class: 'stat' }, h('strong', {}, passed.length), h('span', {}, 'esami superati')),
      h('div', { class: 'stat' }, h('strong', {}, cfuTot), h('span', {}, 'CFU')),
      h('div', { class: 'stat' }, h('strong', {}, weighted != null ? round(weighted, 2) : round(simple, 2)), h('span', {}, weighted != null ? 'media ponderata' : 'media')),
      weighted != null ? h('div', { class: 'stat' }, h('strong', {}, round((weighted * 110) / 30, 1)), h('span', {}, 'base di laurea')) : null) : null,
    h('h3', { class: 'section-title' }, 'Prossimi'),
    upcoming.length ? h('div', { class: 'list' }, upcoming.map(card)) : h('p', { class: 'muted small' }, 'Nessun esame in arrivo.'),
    past.length ? [h('h3', { class: 'section-title' }, 'Passati e superati'), h('div', { class: 'list' }, past.map(card))] : null,
    h('p', { class: 'muted small' }, 'Dopo l\'esame apri la scheda e inserisci il voto (es. 28 o 30L): la media si aggiorna da sola.'));
}

function lessons() {
  const st = get();
  const s = st.settings;
  const byDay = Array.from({ length: 7 }, (_, i) => st.lessons.filter((l) => l.weekday === i + 1).sort((a, b) => t2m(a.start) - t2m(b.start)));

  const semInfo = s.semesterStart || s.semesterEnd
    ? `Le lezioni compaiono ${s.semesterStart ? 'dal ' + fmtDate(s.semesterStart, { day: 'numeric', month: 'short' }) : ''} ${s.semesterEnd ? 'al ' + fmtDate(s.semesterEnd, { day: 'numeric', month: 'short', year: 'numeric' }) : ''}`.trim()
    : 'Imposta inizio e fine semestre, così le lezioni non compaiono durante la sessione d\'esami.';

  return h('div', {},
    h('section', { class: 'card' },
      h('div', { class: 'card-head' }, h('h3', {}, 'Semestre'), h('button', { class: 'btn small', type: 'button', onclick: editSemester }, icon('edit', 'ic small'), 'Modifica')),
      h('p', { class: 'muted small' }, semInfo),
      (s.breaks || []).length ? h('ul', { class: 'mini-list' }, s.breaks.map((b) => h('li', {}, `${b.label || 'Pausa'}: ${fmtDate(b.from, { day: 'numeric', month: 'short' })} – ${fmtDate(b.to, { day: 'numeric', month: 'short' })}`))) : null),
    !st.lessons.length
      ? emptyState('Nessuna lezione. Inserisci l\'orario settimanale: verrà ripetuto ogni settimana nel calendario.', h('button', { class: 'btn primary', type: 'button', onclick: () => editLesson() }, icon('plus', 'ic small'), 'Aggiungi lezione'))
      : h('div', { class: 'timetable' }, byDay.map((list, i) => (list.length || i < 5) ? h('section', { class: 'tt-day' },
        h('div', { class: 'tt-head' }, h('h4', {}, WD_LONG[i]), h('button', { class: 'icon-btn small', type: 'button', 'aria-label': 'Aggiungi lezione il ' + WD_LONG[i], onclick: () => editLesson(null, i + 1) }, icon('plus'))),
        list.length ? list.map((l) => h('button', { type: 'button', class: 'tt-item', style: { '--c': colorFor(l.course) }, onclick: () => editLesson(l) },
          h('span', { class: 'tt-time' }, `${l.start}–${l.end}`), h('strong', {}, l.course), l.room ? h('span', { class: 'muted' }, l.room) : null)) : h('p', { class: 'muted small' }, 'Libero')) : null)));
}

function editSemester() {
  const s = get().settings;
  const start = input({ type: 'date', value: s.semesterStart });
  const end = input({ type: 'date', value: s.semesterEnd });
  const breaks = (s.breaks || []).map((b) => ({ ...b }));
  const list = h('div', { class: 'breaks' });
  const draw = () => {
    list.replaceChildren(...breaks.map((b, i) => h('div', { class: 'break-row' },
      input({ value: b.label, placeholder: 'es. Vacanze di Natale', oninput: (e) => { b.label = e.target.value; } }),
      row(input({ type: 'date', value: b.from, onchange: (e) => { b.from = e.target.value; } }), input({ type: 'date', value: b.to, onchange: (e) => { b.to = e.target.value; } })),
      h('button', { class: 'btn small danger ghost', type: 'button', onclick: () => { breaks.splice(i, 1); draw(); } }, icon('trash', 'ic small'), 'Rimuovi'))));
  };
  draw();
  openSheet('Periodo del semestre', h('div', { class: 'form' },
    row(field('Inizio lezioni', start), field('Fine lezioni', end)),
    h('h4', {}, 'Pause (niente lezioni)'),
    list,
    h('button', { class: 'btn small', type: 'button', onclick: () => { breaks.push({ id: uid(), label: '', from: '', to: '' }); draw(); } }, icon('plus', 'ic small'), 'Aggiungi pausa')), {
    actions: (close) => [h('button', { class: 'btn primary', type: 'button', onclick: () => {
      if (start.value && end.value && end.value < start.value) return toast('La fine deve essere dopo l\'inizio');
      update((st) => { st.settings.semesterStart = start.value; st.settings.semesterEnd = end.value; st.settings.breaks = breaks.filter((b) => b.from && b.to); });
      toast('Semestre salvato');
      close();
    } }, 'Salva')],
  });
}

