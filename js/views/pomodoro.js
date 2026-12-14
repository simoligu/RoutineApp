// Timer Pomodoro con registro delle ore di studio per corso.
import { get, update } from '../store.js';
import { h, todayISO, addDaysISO, parse, colorFor, round, startOfWeek, iso } from '../util.js';
import { icon, openSheet, field, row, select, toast, confirmSheet } from '../ui.js';
import { onTick, fmtMs, pomoLeft, pomoStart, pomoPause, pomoStop, pomoSkip, pomoSetCourse, phaseName, unlockAudio } from '../timers.js';

export const fmtMin = (m) => {
  m = Math.round(m);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}`;
};

export function studyMinutes(dateStr) {
  return get().study.sessions.filter((s) => s.date === dateStr).reduce((a, s) => a + s.minutes, 0);
}

function liveRing(size = 230, stroke = 12) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const wrap = h('div', { class: 'ring pomo-ring', style: { width: size + 'px', height: size + 'px' } });
  wrap.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--track)" stroke-width="${stroke}"/><circle class="prog" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--ring-c, var(--accent))" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="0" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
  const label = h('div', { class: 'ring-label' }, h('strong', { class: 'big-time' }, ''), h('span', {}, ''));
  wrap.append(label);
  return {
    el: wrap,
    set(frac, time, sub) {
      wrap.querySelector('.prog').setAttribute('stroke-dashoffset', String(c * (1 - Math.max(0, Math.min(1, frac)))));
      label.firstChild.textContent = time;
      label.lastChild.textContent = sub;
    },
  };
}

export function render() {
  const st = get();
  const t = st.study.timer;
  const cfg = st.study.pomodoro;
  const today = todayISO();
  const courses = [...new Set([...st.lessons.map((l) => l.course), ...st.exams.map((e) => e.course), ...st.libretto.items.filter((i) => !i.pass).map((i) => i.name)])].filter(Boolean).sort();

  const ring = liveRing();
  ring.el.style.setProperty('--ring-c', t.phase === 'focus' ? 'var(--accent)' : 'var(--ok)');
  onTick(ring.el, () => {
    const left = pomoLeft();
    ring.set(left / (t.duration || 1), fmtMs(left), phaseName(t.phase));
  });

  const courseSel = select([['', 'Studio generale'], ...courses.map((c) => [c, c])], t.course || '');
  courseSel.onchange = () => pomoSetCourse(courseSel.value);

  const every = cfg.every || 4;
  const done = (t.cycle || 0) % every;
  const dots = h('div', { class: 'pomo-dots', 'aria-label': `${done} di ${every} sessioni del ciclo` }, Array.from({ length: every }, (_, i) => h('i', { class: i < done ? 'on' : '' })));

  const timerCard = h('section', { class: 'card pomo-card' },
    h('div', { class: 'card-head' }, h('h3', {}, 'Timer'), h('button', { class: 'icon-btn small', type: 'button', 'aria-label': 'Impostazioni timer', onclick: editPomoSettings }, icon('settings'))),
    field('Cosa studi', courseSel),
    h('div', { class: 'pomo-center' }, ring.el, dots),
    h('div', { class: 'btn-row' },
      t.running
        ? h('button', { class: 'btn', type: 'button', onclick: pomoPause }, 'Pausa')
        : h('button', { class: 'btn primary', type: 'button', onclick: () => { unlockAudio(); pomoStart(); } }, t.remaining < t.duration ? 'Riprendi' : t.phase === 'focus' ? 'Inizia' : 'Inizia la pausa'),
      h('button', { class: 'btn ghost', type: 'button', onclick: pomoSkip }, t.phase === 'focus' ? 'Salta a pausa' : 'Salta pausa'),
      (t.running || t.remaining < t.duration) ? h('button', { class: 'btn ghost danger', type: 'button', onclick: pomoStop }, 'Interrompi') : null),
    h('p', { class: 'muted small center' }, `${cfg.focus} min di studio, ${cfg.short} di pausa, ${cfg.long} di pausa lunga ogni ${every}. Il timer continua anche se chiudi l'app; il suono però arriva solo se l'app è aperta.`));

  // statistiche
  const todayMin = studyMinutes(today);
  const weekStart = iso(startOfWeek(new Date()));
  const weekSessions = st.study.sessions.filter((s) => s.date >= weekStart && s.date <= today);
  const weekMin = weekSessions.reduce((a, s) => a + s.minutes, 0);
  const byCourse = {};
  weekSessions.forEach((s) => { byCourse[s.course || 'Studio generale'] = (byCourse[s.course || 'Studio generale'] || 0) + s.minutes; });
  const maxC = Math.max(...Object.values(byCourse), 1);
  const days = Array.from({ length: 7 }, (_, i) => { const ds = addDaysISO(today, i - 6); return { ds, m: studyMinutes(ds) }; });
  const maxD = Math.max(...days.map((d) => d.m), 60);
  const todayList = st.study.sessions.filter((s) => s.date === today).sort((a, b) => a.start.localeCompare(b.start));

  return h('div', {},
    timerCard,
    h('div', { class: 'stats' },
      h('div', { class: 'stat' }, h('strong', {}, fmtMin(todayMin)), h('span', {}, 'oggi')),
      h('div', { class: 'stat' }, h('strong', {}, fmtMin(weekMin)), h('span', {}, 'questa settimana'))),
    h('section', { class: 'card' },
      h('h3', {}, 'Ultimi 7 giorni'),
      h('div', { class: 'bars' }, days.map((d) => h('div', { class: 'bar-col' },
        h('div', { class: 'bar-track' }, h('div', { class: 'bar-fill', style: { height: (d.m / maxD) * 100 + '%' } })),
        h('strong', {}, d.m ? round(d.m / 60, 1) + 'h' : '–'),
        h('span', {}, parse(d.ds).toLocaleDateString('it-IT', { weekday: 'narrow' }))))),
      Object.keys(byCourse).length ? [h('h4', {}, 'Questa settimana per corso'),
        h('div', { class: 'macros' }, Object.entries(byCourse).sort((a, b) => b[1] - a[1]).map(([c, m]) => h('div', { class: 'macro' },
          h('div', { class: 'macro-top' }, h('span', {}, c), h('span', { class: 'muted' }, fmtMin(m))),
          h('div', { class: 'track' }, h('div', { class: 'fill', style: { width: (m / maxC) * 100 + '%', background: colorFor(c) } })))))] : null),
    todayList.length ? h('section', { class: 'card' },
      h('h3', {}, 'Sessioni di oggi'),
      h('ul', { class: 'food-list' }, todayList.map((s) => h('li', {}, h('div', { class: 'food-row static' },
        h('span', { class: 'fr-main' }, h('strong', {}, s.course || 'Studio generale'), h('small', { class: 'muted' }, `alle ${s.start}`)),
        h('span', { class: 'fr-kcal' }, `${s.minutes}′`),
        h('button', { class: 'icon-btn small', type: 'button', 'aria-label': 'Elimina sessione', onclick: async () => {
          if (await confirmSheet('Eliminare questa sessione di studio?')) update((x) => { x.study.sessions = x.study.sessions.filter((y) => y.id !== s.id); });
        } }, icon('trash'))))))) : null);
}

function editPomoSettings() {
  const c = get().study.pomodoro;
  const mins = (arr, v) => select(arr.map((n) => [n, `${n} min`]), v);
  const focus = mins([15, 20, 25, 30, 40, 45, 50, 60, 90], c.focus);
  const short = mins([3, 5, 10, 15], c.short);
  const long = mins([10, 15, 20, 25, 30], c.long);
  const every = select([2, 3, 4, 5, 6].map((n) => [n, `ogni ${n} sessioni`]), c.every);
  const auto = h('input', { type: 'checkbox', checked: !!c.autoBreak });
  const sound = h('input', { type: 'checkbox', checked: !!c.sound });
  openSheet('Impostazioni Pomodoro', h('div', { class: 'form' },
    row(field('Studio', focus), field('Pausa breve', short)),
    row(field('Pausa lunga', long), field('Pausa lunga', every)),
    h('label', { class: 'check' }, auto, h('span', {}, 'Fai partire la pausa da sola')),
    h('label', { class: 'check' }, sound, h('span', {}, 'Suono a fine fase'))), {
    actions: (close) => [h('button', { class: 'btn primary', type: 'button', onclick: () => {
      update((s) => {
        Object.assign(s.study.pomodoro, { focus: Number(focus.value), short: Number(short.value), long: Number(long.value), every: Number(every.value), autoBreak: auto.checked, sound: sound.checked });
        const t = s.study.timer;
        if (!t.running && t.remaining === t.duration) { t.duration = s.study.pomodoro[t.phase] * 60000; t.remaining = t.duration; }
      });
      toast('Impostazioni salvate');
      close();
    } }, 'Salva')],
  });
}
