// Palestra: mostra in quali giorni gli orari permettono l'allenamento, pianifica la settimana,
// tiene traccia delle sessioni fatte.
import { get, update, save } from '../store.js';
import { h, uid, iso, parse, addDays, todayISO, wd, WD_SHORT, fmtDate, t2m, clamp, startOfWeek } from '../util.js';
import { icon, openSheet, field, row, input, select, weekdayPicker, toast } from '../ui.js';
import { suggestGym, busyIntervals, weekDays } from '../agenda.js';
import { editGym, nextWorkout } from '../editors.js';
import { openRestTimer } from './rest.js';
import * as progress from './progress.js';
import { renderExercises } from './workout.js';

const ui = { week: todayISO(), tab: 'week' };

export function render(rerender) {
  const tabs = h('div', { class: 'seg wide' },
    [['week', 'Settimana'], ['exercises', 'Schede'], ['photos', 'Foto']].map(([k, l]) =>
      h('button', { type: 'button', class: ui.tab === k ? 'on' : '', onclick: () => { ui.tab = k; rerender(); } }, l)));
  const restBtn = h('button', { class: 'btn block rest-btn', type: 'button', onclick: openRestTimer }, icon('clock', 'ic small'), 'Timer di recupero');
  if (ui.tab === 'exercises') {
    return { title: 'Palestra', action: { icon: 'clock', label: 'Timer di recupero', onclick: openRestTimer }, el: h('div', { class: 'view-gym' }, tabs, renderExercises()) };
  }
  if (ui.tab === 'photos') {
    return { title: 'Palestra', action: { icon: 'clock', label: 'Timer di recupero', onclick: openRestTimer }, el: h('div', { class: 'view-gym' }, tabs, progress.render(rerender)) };
  }
  const view = week(rerender);
  view.el.prepend(tabs, restBtn);
  return view;
}

function week(rerender) {
  const g = get().gym;
  const days = weekDays(parse(ui.week));
  const today = todayISO();
  const sessions = g.sessions.filter((s) => days.includes(s.date));
  const done = sessions.filter((s) => s.done).length;
  const move = (n) => { ui.week = iso(addDays(parse(ui.week), 7 * n)); rerender(); };
  const a = parse(days[0]); const b = parse(days[6]);

  const ws = t2m(g.windowStart); const we = t2m(g.windowEnd);
  const pct = (m) => ((clamp(m, ws, we) - ws) / (we - ws)) * 100;

  const rows = days.map((ds) => {
    const w = wd(parse(ds));
    const preferred = g.days.includes(w);
    const daySessions = g.sessions.filter((s) => s.date === ds);
    const sug = suggestGym(ds);
    const busy = busyIntervals(ds);
    const bar = h('div', { class: 'gbar', 'aria-hidden': 'true' },
      busy.filter(([s, e]) => e > ws && s < we).map(([s, e]) => h('i', { class: 'busy', style: { left: pct(s) + '%', width: pct(e) - pct(s) + '%' } })),
      daySessions.map((s) => h('i', { class: 'sess', style: { left: pct(t2m(s.start)) + '%', width: pct(t2m(s.end)) - pct(t2m(s.start)) + '%' } })),
      !daySessions.length && sug.ok ? h('i', { class: 'sugg', style: { left: pct(t2m(sug.start)) + '%', width: pct(t2m(sug.end)) - pct(t2m(sug.start)) + '%' } }) : null);

    let status;
    if (daySessions.length) {
      status = daySessions.map((s) => h('button', { type: 'button', class: 'gstatus sess' + (s.done ? ' done' : ''), onclick: () => editGym(s) },
        icon(s.done ? 'check' : 'gym', 'ic small'), `${s.start}–${s.end}${s.workout ? ' · ' + s.workout : ''}${s.done ? ' · fatto' : ''}`));
    } else if (ds < today) {
      status = h('span', { class: 'gstatus muted' }, 'Riposo');
    } else if (sug.ok) {
      status = h('button', { type: 'button', class: 'gstatus ok', onclick: () => quickAdd(ds, sug) }, icon('plus', 'ic small'), `Libero · ${sug.start}–${sug.end}`);
    } else {
      status = h('span', { class: 'gstatus no' }, sug.reason);
    }

    return h('div', { class: 'gday' + (ds === today ? ' today' : '') + (preferred ? ' pref' : '') },
      h('div', { class: 'gday-head' },
        h('strong', {}, `${WD_SHORT[w - 1]} ${parse(ds).getDate()}`),
        preferred ? h('span', { class: 'pill' }, 'preferito') : null,
        h('button', { class: 'icon-btn small', type: 'button', 'aria-label': 'Aggiungi sessione ' + fmtDate(ds), onclick: () => editGym(null, ds) }, icon('plus'))),
      bar,
      h('div', { class: 'gday-status' }, status));
  });

  const last4 = Array.from({ length: 6 }, (_, i) => {
    const s = startOfWeek(addDays(new Date(), -7 * (5 - i)));
    const ds = Array.from({ length: 7 }, (_, k) => iso(addDays(s, k)));
    return { label: `${s.getDate()}/${s.getMonth() + 1}`, n: g.sessions.filter((x) => x.done && ds.includes(x.date)).length };
  });
  const maxN = Math.max(g.perWeek, ...last4.map((x) => x.n), 1);

  return {
    title: 'Palestra',
    action: { icon: 'plus', label: 'Nuova sessione', onclick: () => editGym(null, today >= days[0] && today <= days[6] ? today : days[0]) },
    el: h('div', { class: 'view-gym' },
      h('div', { class: 'cal-nav' },
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Settimana precedente', onclick: () => move(-1) }, icon('left')),
        h('h3', {}, `${a.getDate()} ${a.toLocaleDateString('it-IT', { month: 'short' })} – ${b.getDate()} ${b.toLocaleDateString('it-IT', { month: 'short' })}`),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Settimana successiva', onclick: () => move(1) }, icon('right'))),
      h('div', { class: 'stats' },
        h('div', { class: 'stat' }, h('strong', {}, `${sessions.length}/${g.perWeek}`), h('span', {}, 'pianificate')),
        h('div', { class: 'stat' }, h('strong', {}, done), h('span', {}, 'fatte')),
        h('div', { class: 'stat' }, h('strong', {}, `${g.duration}′`), h('span', {}, 'a sessione'))),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn primary', type: 'button', onclick: () => planWeek(days) }, icon('gym', 'ic small'), 'Pianifica la settimana'),
        h('button', { class: 'btn', type: 'button', onclick: () => editPrefs() }, icon('settings', 'ic small'), 'Preferenze')),
      h('div', { class: 'gscale muted small' }, h('span', {}, g.windowStart), h('span', {}, h('i', { class: 'k busy' }), 'occupato  ', h('i', { class: 'k sugg' }), 'consigliato  ', h('i', { class: 'k sess' }), 'palestra'), h('span', {}, g.windowEnd)),
      h('div', { class: 'gdays' }, rows),
      h('section', { class: 'card' },
        h('h3', {}, 'Ultime settimane'),
        h('div', { class: 'bars' }, last4.map((x) => h('div', { class: 'bar-col' },
          h('div', { class: 'bar-track' }, h('div', { class: 'bar-fill' + (x.n >= g.perWeek ? ' ok' : ''), style: { height: (x.n / maxN) * 100 + '%' } })),
          h('strong', {}, x.n), h('span', {}, x.label)))),
        h('p', { class: 'muted small' }, `Obiettivo: ${g.perWeek} sessioni a settimana. Conta solo quelle segnate come fatte.`))),
  };
}

function quickAdd(ds, sug) {
  update((s) => { s.gym.sessions.push({ id: uid(), date: ds, start: sug.start, end: sug.end, workout: nextWorkout(ds), done: false, notes: '' }); });
  toast(`Palestra aggiunta: ${fmtDate(ds, { weekday: 'long' })} ${sug.start}`);
}

function planWeek(days) {
  const st = get();
  const g = st.gym;
  const today = todayISO();
  const taken = new Set(g.sessions.filter((s) => days.includes(s.date)).map((s) => s.date));
  const need = g.perWeek - taken.size;
  if (need <= 0) return toast(`Hai già ${taken.size} sessioni questa settimana`);

  const free = days.filter((d) => d >= today && !taken.has(d));
  const options = free.map((d) => ({ d, w: wd(parse(d)), sug: suggestGym(d) })).filter((x) => x.sug.ok);
  const chosen = [];
  const busyDays = () => [...taken, ...chosen.map((c) => c.d)];
  const gap = (d) => Math.min(99, ...busyDays().map((x) => Math.abs((parse(x) - parse(d)) / 86400000)));

  // prima i giorni preferiti, poi gli altri cercando di non fare giorni consecutivi
  for (const o of options.filter((x) => g.days.includes(x.w))) if (chosen.length < need) chosen.push(o);
  let rest = options.filter((x) => !g.days.includes(x.w));
  while (chosen.length < need && rest.length) {
    rest.sort((x, y) => gap(y.d) - gap(x.d));
    chosen.push(rest.shift());
  }
  if (!chosen.length) return toast('Nessun giorno libero rimasto questa settimana');

  chosen.sort((x, y) => x.d.localeCompare(y.d));
  const s = get();
  for (const c of chosen) {
    s.gym.sessions.push({ id: uid(), date: c.d, start: c.sug.start, end: c.sug.end, workout: nextWorkout(c.d), done: false, notes: '' });
  }
  save();
  const missing = need - chosen.length;
  toast(`Aggiunte ${chosen.length} sessioni` + (missing > 0 ? ` (mancano ${missing}: giorni pieni)` : ''));
}

function editPrefs() {
  const g = get().gym;
  const days = weekdayPicker(g.days);
  const perWeek = select([1, 2, 3, 4, 5, 6, 7].map((n) => [n, `${n} a settimana`]), g.perWeek);
  const duration = select([[45, '45 min'], [60, '1 ora'], [75, '1 ora e 15'], [90, '1 ora e 30'], [105, '1 ora e 45'], [120, '2 ore']], g.duration);
  const ws = input({ type: 'time', value: g.windowStart, step: 900 });
  const we = input({ type: 'time', value: g.windowEnd, step: 900 });
  const buffer = select([[0, 'Nessuno'], [15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 ora']], g.buffer);
  const pref = select([['morning', 'Mattina presto'], ['lunch', 'Pausa pranzo'], ['afternoon', 'Pomeriggio'], ['evening', 'Sera']], g.preferred);
  const skip = h('input', { type: 'checkbox', checked: !!g.skipExamDays });
  const split = input({ value: (g.split || []).join(', '), placeholder: 'es. Push, Pull, Gambe' });

  openSheet('Preferenze palestra', h('div', { class: 'form' },
    field('Giorni preferiti', days, 'Vengono scelti per primi quando pianifichi la settimana'),
    row(field('Frequenza', perWeek), field('Durata', duration, 'Incluso lo spostamento')),
    row(field('Palestra aperta dalle', ws), field('alle', we)),
    row(field('Margine tra impegni', buffer), field('Momento preferito', pref)),
    h('label', { class: 'check' }, skip, h('span', {}, 'Niente palestra nei giorni d\'esame')),
    (g.templates || []).length
      ? h('p', { class: 'muted small' }, `Rotazione degli allenamenti: ${(g.templates || []).map((t) => t.name).join(' → ')} (segue le tue schede, in Palestra → Schede).`)
      : field('Scheda (rotazione)', split, 'Separati da virgola: vengono assegnati a turno alle sessioni')), {
    actions: (close) => [h('button', { class: 'btn primary', type: 'button', onclick: () => {
      if (t2m(we.value) - t2m(ws.value) < Number(duration.value)) return toast('La fascia oraria è più corta della durata');
      update((s) => Object.assign(s.gym, {
        days: days.getValue(), perWeek: Number(perWeek.value), duration: Number(duration.value), windowStart: ws.value, windowEnd: we.value,
        buffer: Number(buffer.value), preferred: pref.value, skipExamDays: skip.checked, split: (s.gym.templates || []).length ? s.gym.templates.map((t) => t.name) : split.value.split(',').map((x) => x.trim()).filter(Boolean),
      }));
      toast('Preferenze salvate');
      close();
    } }, 'Salva')],
  });
}

