// Oggi: panoramica della giornata.
import { get, update } from '../store.js';
import { h, uid, todayISO, addDaysISO, fmtDate, daysBetween, t2m, nowMinutes, colorFor } from '../util.js';
import { icon, ring } from '../ui.js';
import { itemsFor, suggestGym } from '../agenda.js';
import { agendaList, addMenu, editExam, editGym, nextWorkout, openItem } from '../editors.js';
import { dayTotals, addFood, macroBars } from './diet.js';
import { sleepCard } from './sleep.js';
import { openWorkout } from './workout.js';
import { backupCard } from '../backup.js';
import { studyMinutes, fmtMin } from './pomodoro.js';

export function render() {
  const st = get();
  const today = todayISO();
  const items = itemsFor(today);
  const now = nowMinutes();
  const hr = new Date().getHours();
  const greet = hr < 12 ? 'Buongiorno' : hr < 18 ? 'Buon pomeriggio' : 'Buonasera';

  // adesso / prossimo
  const timed = items.filter((i) => !i.allDay && i.start);
  const current = timed.find((i) => t2m(i.start) <= now && now < t2m(i.end));
  const next = timed.find((i) => t2m(i.start) > now);
  const focus = current || next;
  const focusCard = focus ? h('button', { type: 'button', class: 'card now-card', style: { '--c': focus.color }, onclick: () => openItem(focus, today) },
    h('span', { class: 'eyebrow' }, current ? 'Adesso' : `Tra ${fmtIn(t2m(focus.start) - now)}`),
    h('strong', {}, focus.title),
    h('span', { class: 'muted' }, `${focus.start}–${focus.end}${focus.sub ? ' · ' + focus.sub : ''}`)) : null;

  // prossimo esame
  const nextExam = [...st.exams].filter((e) => e.date >= today && !e.grade).sort((a, b) => a.date.localeCompare(b.date))[0];
  const examCard = nextExam ? h('button', { type: 'button', class: 'card exam-hero', style: { '--c': colorFor(nextExam.course) }, onclick: () => editExam(nextExam) },
    h('div', {}, h('span', { class: 'eyebrow' }, 'Prossimo esame'), h('strong', {}, nextExam.course), h('span', { class: 'muted' }, fmtDate(nextExam.date) + (nextExam.time ? ` · ${nextExam.time}` : ''))),
    h('div', { class: 'countdown' }, h('strong', {}, daysBetween(today, nextExam.date)), h('span', {}, daysBetween(today, nextExam.date) === 1 ? 'giorno' : 'giorni')))
    : h('button', { type: 'button', class: 'card ghost-card', onclick: () => editExam() }, icon('plus', 'ic small'), 'Aggiungi la data del prossimo esame');

  // palestra
  const gymToday = st.gym.sessions.filter((s) => s.date === today);
  let gymCard;
  if (gymToday.length) {
    const s = gymToday[0];
    gymCard = h('div', { class: 'card gym-card' + (s.done ? ' done' : '') },
      h('div', {}, h('span', { class: 'eyebrow' }, 'Palestra oggi'), h('strong', {}, `${s.start}–${s.end}${s.workout ? ' · ' + s.workout : ''}`)),
      h('div', { class: 'gym-actions' },
        h('button', { class: 'btn small' + (s.done ? '' : ' primary'), type: 'button', onclick: () => openWorkout(s.id) }, icon('gym', 'ic small'), s.done ? 'Scheda' : 'Allenati'),
        s.done ? h('span', { class: 'pill ok' }, 'fatto') : null));
  } else {
    const sug = suggestGym(today);
    const isPref = st.gym.days.includes(((new Date().getDay() + 6) % 7) + 1);
    if (sug.ok && t2m(sug.start) > now) {
      gymCard = h('div', { class: 'card gym-card' },
        h('div', {}, h('span', { class: 'eyebrow' }, isPref ? 'Giorno di palestra' : 'Palestra'), h('strong', {}, `Libero ${sug.start}–${sug.end}`)),
        h('button', { class: 'btn small', type: 'button', onclick: () => update((x) => { x.gym.sessions.push({ id: uid(), date: today, start: sug.start, end: sug.end, workout: nextWorkout(today), done: false, notes: '' }); }) }, icon('plus', 'ic small'), 'Vado'));
    }
  }

  // dieta
  const tot = dayTotals(today);
  const t = st.diet.targets;
  const dietCard = h('section', { class: 'card diet-mini' },
    ring(tot.kcal, t.kcal, { size: 92, stroke: 9, label: String(Math.round(tot.kcal)), sub: `di ${t.kcal}` }),
    h('div', { class: 'diet-side' }, macroBars(tot, t),
      h('button', { class: 'btn small primary', type: 'button', onclick: () => addFood(undefined, today) }, icon('plus', 'ic small'), 'Aggiungi cibo')));

  const tomorrow = itemsFor(addDaysISO(today, 1));
  const sleepFirst = hr < 12 && !st.sleep.log[today];
  const studied = studyMinutes(today);

  return {
    title: 'Oggi',
    action: { icon: 'settings', label: 'Impostazioni', href: '#/impostazioni' },
    el: h('div', { class: 'view-today' },
      h('div', { class: 'hello' }, h('h1', {}, greet), h('p', { class: 'muted' }, fmtDate(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))),
      focusCard,
      sleepFirst ? sleepCard() : null,
      examCard,
      gymCard,
      h('section', { class: 'card' },
        h('div', { class: 'card-head' }, h('h3', {}, 'Programma di oggi', studied ? h('span', { class: 'muted small' }, ` · studiato ${fmtMin(studied)}`) : null), h('button', { class: 'btn small', type: 'button', onclick: () => addMenu(today) }, icon('plus', 'ic small'), 'Aggiungi')),
        agendaList(today, items)),
      dietCard,
      sleepFirst ? null : sleepCard(),
      backupCard(),
      tomorrow.length ? h('section', { class: 'card' }, h('h3', {}, 'Domani'), agendaList(addDaysISO(today, 1), tomorrow, { compact: true })) : null,
      !st.lessons.length && !st.exams.length ? h('section', { class: 'card tips' },
        h('h3', {}, 'Per iniziare'),
        h('ol', {},
          h('li', {}, h('a', { href: '#/studio' }, 'Inserisci l\'orario delle lezioni'), ' e il periodo del semestre'),
          h('li', {}, 'Aggiungi le date degli esami'),
          h('li', {}, h('a', { href: '#/palestra' }, 'Scegli i giorni per la palestra'), ': l\'app trova i buchi liberi'),
          h('li', {}, h('a', { href: '#/dieta' }, 'Imposta gli obiettivi'), ' e registra i pasti'))) : null),
  };
}

function fmtIn(min) {
  if (min < 60) return `${min} min`;
  const hh = Math.floor(min / 60);
  const mm = min % 60;
  return mm ? `${hh} h ${mm} min` : `${hh} h`;
}

