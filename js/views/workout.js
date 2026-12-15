// Scheda di allenamento: esercizi, serie, carichi e ripetizioni per ogni sessione,
// con "come l'ultima volta", timer di recupero automatico e grafici dei progressi.
import { get, update } from '../store.js';
import { h, uid, todayISO, fmtDate, m2t, nowMinutes, round } from '../util.js';
import { icon, openSheet, field, input, select, toast, confirmSheet, emptyState, lineChart } from '../ui.js';
import { startRest, rest, restLeft, addRest, stopRest, onTick, fmtMs, unlockAudio } from '../timers.js';
import { nextWorkout } from '../editors.js';
import { templates, templateFor, planExercise, templatesSection, repsLabel, restLabel } from './templates.js';

export const EXERCISES = [
  'Panca piana', 'Panca inclinata con manubri', 'Croci ai cavi', 'Dip', 'Military press', 'Lento avanti con manubri', 'Alzate laterali',
  'Push down ai cavi', 'French press', 'Trazioni', 'Lat machine', 'Rematore con bilanciere', 'Rematore con manubrio', 'Pulley',
  'Face pull', 'Curl con bilanciere', 'Curl con manubri', 'Hammer curl', 'Squat', 'Stacco da terra', 'Stacco rumeno', 'Leg press',
  'Affondi', 'Leg extension', 'Leg curl', 'Hip thrust', 'Calf raise', 'Plank', 'Crunch', 'Corsa (tapis roulant)',
];

const key = (n) => n.trim().toLowerCase();
/** Massimale stimato (formula di Epley). */
export const e1rm = (kg, reps) => (Number(kg) > 0 && Number(reps) > 0 ? Number(kg) * (1 + Number(reps) / 30) : 0);
const fmtKg = (n) => String(round(n, 1)).replace('.', ',');
const setText = (s) => (Number(s.kg) > 0 ? `${fmtKg(s.kg)}×${s.reps || 0}` : `${s.reps || 0} rip.`);

const sorted = () => [...get().gym.sessions].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));

/** Ultima volta che hai fatto un esercizio, prima di una certa sessione. */
export function lastPerformance(name, before) {
  const list = sorted().filter((s) => s.log?.length && (!before || (s.date + s.start) < (before.date + before.start)) && s.id !== before?.id);
  for (let i = list.length - 1; i >= 0; i--) {
    const ex = list[i].log.find((e) => key(e.name) === key(name) && e.sets.some((x) => x.done));
    if (ex) return { date: list[i].date, sets: ex.sets.filter((x) => x.done) };
  }
  return null;
}

/** Sessione precedente con lo stesso nome di allenamento (per ricopiare la scheda). */
function previousSession(s) {
  const list = sorted().filter((x) => x.id !== s.id && x.log?.length && (x.date + x.start) <= (s.date + s.start));
  const same = list.filter((x) => s.workout && key(x.workout || '') === key(s.workout));
  return same.pop() || null;
}

/** Apre la scheda di oggi (o ne crea una sessione adesso). */
export function startWorkoutToday(workout) {
  const today = todayISO();
  let s = get().gym.sessions.find((x) => x.date === today && !x.done) || get().gym.sessions.find((x) => x.date === today);
  if (s && workout && !s.done && !(s.log || []).some((e) => e.sets.some((x) => x.done)) && s.workout !== workout) {
    // sessione di oggi ancora da iniziare: usa la scheda scelta
    update((st) => { const x = st.gym.sessions.find((y) => y.id === s.id); x.workout = workout; x.log = []; });
  } else if (!s || (workout && s.done)) {
    const now = Math.floor(nowMinutes() / 5) * 5;
    s = { id: uid(), date: today, start: m2t(now), end: m2t(Math.min(now + Number(get().gym.duration || 90), 1439)), workout: workout || nextWorkout(today), done: false, notes: '' };
    update((st) => { st.gym.sessions.push(s); });
  }
  openWorkout(s.id);
}

export function openWorkout(sessionId) {
  unlockAudio();
  const find = (st = get()) => st.gym.sessions.find((x) => x.id === sessionId);
  const s0 = find();
  if (!s0) return;

  // prima apertura: parte dalla scheda fissa, oppure ricopia l'ultima volta
  let log = JSON.parse(JSON.stringify(s0.log || []));
  let source = null;
  const build = (workout) => {
    const tpl = templateFor(workout);
    const me = { ...find(), workout };
    if (tpl) {
      source = { type: 'tpl', name: tpl.name };
      return tpl.exercises.map((t) => {
        const plan = planExercise(t, lastPerformance(t.name, me));
        return { id: uid(), name: t.name, sets: plan.sets, min: t.min, max: t.max, rest: t.rest, up: plan.up, moreReps: !!plan.moreReps };
      });
    }
    const prev = previousSession(me);
    if (prev) {
      source = { type: 'copy', date: prev.date };
      return prev.log.map((ex) => ({ id: uid(), name: ex.name, sets: ex.sets.map((x) => ({ kg: x.kg, reps: x.reps, done: false })), min: ex.min, max: ex.max, rest: ex.rest }));
    }
    source = null;
    return [];
  };
  if (!log.length) log = build(s0.workout);
  const persist = () => update((st) => { find(st).log = JSON.parse(JSON.stringify(log)); });
  if (source) persist();

  const list = h('div', { class: 'ex-list' });
  const restBar = h('div', { class: 'rest-bar', hidden: true });

  const draw = () => {
    drawInfo(); // eslint-disable-line no-use-before-define
    list.replaceChildren(...(log.length ? log.map(exCard) : [emptyState('Aggiungi il primo esercizio. La prossima volta che fai questo allenamento la scheda si compila da sola con i carichi di oggi.')]));
  };

  function exCard(ex, ei) {
    const prev = lastPerformance(ex.name, find());
    const rows = ex.sets.map((st, si) => {
      const kg = input({ type: 'number', inputmode: 'decimal', step: 0.5, min: 0, value: st.kg ?? '', placeholder: 'kg', class: 'input set-in', 'aria-label': `Chili serie ${si + 1}` });
      const reps = input({ type: 'number', inputmode: 'numeric', step: 1, min: 0, value: st.reps ?? '', placeholder: 'rip', class: 'input set-in', 'aria-label': `Ripetizioni serie ${si + 1}` });
      kg.addEventListener('change', () => { st.kg = kg.value === '' ? '' : Number(kg.value); persist(); });
      reps.addEventListener('change', () => { st.reps = reps.value === '' ? '' : Number(reps.value); persist(); });
      const tick = h('button', { type: 'button', class: 'tick' + (st.done ? ' on' : ''), 'aria-label': st.done ? 'Serie fatta, tocca per annullare' : 'Segna serie fatta' }, icon('check'));
      tick.onclick = () => {
        st.kg = kg.value === '' ? '' : Number(kg.value);
        st.reps = reps.value === '' ? '' : Number(reps.value);
        if (!st.done && !(Number(st.reps) > 0)) { toast('Scrivi le ripetizioni fatte'); reps.focus(); return; }
        st.done = !st.done;
        persist();
        if (st.done) startRest(ex.rest || get().gym.rest || 90);
        draw();
      };
      return h('div', { class: 'set-row' + (st.done ? ' done' : '') },
        h('span', { class: 'set-n' }, si + 1), kg, h('span', { class: 'muted small' }, 'kg'), reps, h('span', { class: 'muted small' }, 'rip'), tick,
        si === ex.sets.length - 1 && !st.done && ex.sets.length > 1
          ? h('button', { type: 'button', class: 'icon-btn small', 'aria-label': `Togli serie ${si + 1}`, onclick: () => { ex.sets.splice(si, 1); persist(); draw(); } }, icon('x'))
          : h('span', { class: 'set-gap' }));
    });
    return h('section', { class: 'ex-card' },
      h('div', { class: 'ex-head' },
        h('strong', {}, ex.name),
        h('button', { type: 'button', class: 'icon-btn small', 'aria-label': `Togli ${ex.name}`, onclick: async () => {
          if (await confirmSheet(`Togliere ${ex.name} da questo allenamento?`, 'Togli')) { log.splice(ei, 1); persist(); draw(); }
        } }, icon('trash'))),
      ex.min ? h('p', { class: 'small ex-target' }, `Obiettivo ${ex.sets.length}×${repsLabel(ex)}${ex.rest ? ` · recupero ${restLabel(ex.rest)}` : ''}`) : null,
      ex.up ? h('p', { class: 'ex-up' }, `↑ +${fmtKg(ex.up)} kg: la volta scorsa hai chiuso tutte le serie a ${ex.max} ripetizioni`) : null,
      ex.moreReps ? h('p', { class: 'ex-up' }, '↑ Una ripetizione in più: la volta scorsa hai chiuso tutte le serie al massimo') : null,
      prev ? h('p', { class: 'muted small ex-prev' }, `Ultima volta (${fmtDate(prev.date, { day: 'numeric', month: 'short' })}): ${prev.sets.map(setText).join(' · ')}`) : null,
      rows,
      h('button', { type: 'button', class: 'link-btn', onclick: () => {
        const last = ex.sets[ex.sets.length - 1];
        ex.sets.push({ kg: last?.kg ?? '', reps: last?.reps ?? '', done: false });
        persist(); draw();
      } }, '+ Aggiungi serie'));
  }

  const addExercise = () => {
    const used = [...new Set(get().gym.sessions.flatMap((x) => (x.log || []).map((e) => e.name)))];
    const names = [...new Set([...used, ...EXERCISES])];
    const listId = 'ex-' + uid();
    const name = input({ placeholder: 'es. Panca piana', list: listId, autocapitalize: 'sentences' });
    const nSets = input({ type: 'number', inputmode: 'numeric', min: 1, max: 10, value: 3 });
    let ref;
    const add = () => {
      const n = name.value.trim();
      if (!n) return toast("Scrivi il nome dell'esercizio");
      const prev = lastPerformance(n, find());
      const count = Number(nSets.value) || 3;
      const sets = Array.from({ length: count }, (_, i) => {
        const p = prev?.sets[Math.min(i, prev.sets.length - 1)];
        return { kg: p?.kg ?? '', reps: p?.reps ?? '', done: false };
      });
      log.push({ id: uid(), name: n.charAt(0).toUpperCase() + n.slice(1), sets });
      persist(); draw();
      ref.close();
    };
    name.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
    ref = openSheet('Aggiungi esercizio', h('div', { class: 'form' },
      field('Esercizio', h('div', {}, name, h('datalist', { id: listId }, names.map((n) => h('option', { value: n }))))),
      field('Serie', nSets, 'Se l\'hai già fatto, i carichi si compilano con quelli dell\'ultima volta')), {
      actions: [h('button', { class: 'btn primary', type: 'button', onclick: add }, 'Aggiungi')],
    });
  };

  // barra del recupero dentro la scheda
  const restTime = h('strong', {}, '');
  restBar.append(restTime,
    h('button', { type: 'button', class: 'btn small', onclick: () => addRest(-15) }, '−15″'),
    h('button', { type: 'button', class: 'btn small', onclick: () => addRest(15) }, '+15″'),
    h('button', { type: 'button', class: 'btn small ghost', onclick: stopRest }, 'Salta'));
  onTick(restBar, () => {
    restBar.hidden = !rest.running;
    if (rest.running) restTime.textContent = `Recupero ${fmtMs(restLeft())}`;
  });

  // scelta della scheda (finché non hai fatto nessuna serie)
  const info = h('div');
  const drawInfo = () => {
    const started = log.some((e) => e.sets.some((x) => x.done));
    const tpls = templates();
    const parts = [];
    if (tpls.length && !started) {
      const cur = find().workout || '';
      const opts = [...tpls.map((t) => [t.name, `Scheda: ${t.name}`]), ...(templateFor(cur) || !cur ? [] : [[cur, cur]]), ['', 'Allenamento libero']];
      const sel = select(opts, templateFor(cur)?.name ?? cur);
      sel.setAttribute('aria-label', 'Scheda');
      sel.onchange = () => {
        const w = sel.value;
        update((st) => { find(st).workout = w; });
        log = w ? build(w) : (source = null, []);
        persist(); draw();
        const t = sheetRef?.sheet.querySelector('.sheet-head h2'); if (t) t.textContent = titleText();
      };
      parts.push(sel);
    }
    if (source?.type === 'copy') parts.push(h('p', { class: 'hint-box' }, `Esercizi copiati dall'allenamento del ${fmtDate(source.date, { day: 'numeric', month: 'long' })}: aggiorna carichi e ripetizioni e spunta le serie fatte.`));
    else if (source?.type === 'tpl' && !started) parts.push(h('p', { class: 'hint-box' }, 'Carichi presi dall\'ultima volta. Spunta ogni serie quando la finisci: parte il recupero.'));
    info.replaceChildren(...parts);
  };
  const titleText = () => `${find().workout || 'Allenamento'} · ${fmtDate(s0.date, { day: 'numeric', month: 'short' })}`;

  draw();
  const sheetRef = openSheet(titleText(), h('div', { class: 'workout' },
    info,
    restBar,
    list,
    h('button', { class: 'btn block', type: 'button', onclick: addExercise }, icon('plus', 'ic small'), 'Aggiungi esercizio')), {
    wide: true,
    actions: (close) => [
      h('button', { class: 'btn', type: 'button', onclick: close }, 'Chiudi'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => {
        const done = log.flatMap((e) => e.sets.filter((x) => x.done));
        if (!done.length) return toast('Spunta almeno una serie fatta');
        const vol = done.reduce((a, x) => a + (Number(x.kg) || 0) * (Number(x.reps) || 0), 0);
        update((st) => { const x = find(st); x.log = JSON.parse(JSON.stringify(log)); x.done = true; });
        drawInfo();
        stopRest();
        toast(`Allenamento finito: ${done.length} serie${vol ? `, ${Math.round(vol)} kg sollevati` : ''}`);
        close();
      } }, 'Termina allenamento'),
    ],
  });
}

// ---------- Progressi per esercizio ----------
export function exerciseStats() {
  const map = new Map();
  for (const s of sorted()) {
    for (const ex of s.log || []) {
      const done = ex.sets.filter((x) => x.done && Number(x.reps) > 0);
      if (!done.length) continue;
      const k = key(ex.name);
      if (!map.has(k)) map.set(k, { name: ex.name, hist: [] });
      map.get(k).hist.push({
        date: s.date, sets: done,
        best: Math.max(...done.map((x) => e1rm(x.kg, x.reps))),
        maxKg: Math.max(...done.map((x) => Number(x.kg) || 0)),
        maxReps: Math.max(...done.map((x) => Number(x.reps) || 0)),
        volume: done.reduce((a, x) => a + (Number(x.kg) || 0) * (Number(x.reps) || 0), 0),
      });
    }
  }
  return [...map.values()].sort((a, b) => b.hist[b.hist.length - 1].date.localeCompare(a.hist[a.hist.length - 1].date));
}

export function renderExercises() {
  const stats = exerciseStats();
  const today = todayISO();
  const next = get().gym.sessions.find((x) => x.date === today && !x.done)?.workout || nextWorkout(today);
  return h('div', {},
    h('button', { class: 'btn primary block', type: 'button', onclick: () => startWorkoutToday(templateFor(next)?.name) }, icon('gym', 'ic small'), `Inizia l'allenamento di oggi${next ? ` (${next})` : ''}`),
    templatesSection({ next, onStart: (t) => startWorkoutToday(t.name) }),
    !stats.length
      ? emptyState('Qui vedrai i progressi di ogni esercizio, dopo il primo allenamento con le serie spuntate.')
      : [h('h3', { class: 'section-title' }, 'Progressi per esercizio'),
        h('div', { class: 'list' }, stats.map((ex) => {
          const last = ex.hist[ex.hist.length - 1];
          const first = ex.hist[0];
          const weighted = last.maxKg > 0;
          const diff = weighted ? last.best - first.best : last.maxReps - first.maxReps;
          return h('button', { type: 'button', class: 'lib-item', style: { '--c': 'var(--ok)' }, onclick: () => exerciseDetail(ex) },
            h('span', { class: 'lib-grade' }, weighted ? fmtKg(last.maxKg) : last.maxReps, h('small', {}, weighted ? ' kg' : ' rip')),
            h('span', { class: 'lib-main' }, h('strong', {}, ex.name),
              h('small', { class: 'muted' }, `${ex.hist.length} ${ex.hist.length === 1 ? 'volta' : 'volte'} · ultima ${fmtDate(last.date, { day: 'numeric', month: 'short' })}${ex.hist.length > 1 && diff ? ` · ${diff > 0 ? '+' : ''}${fmtKg(diff)}${weighted ? ' kg massimale' : ' rip'}` : ''}`)));
        }))]);
}

function exerciseDetail(ex) {
  const weighted = ex.hist.some((x) => x.maxKg > 0);
  const best = ex.hist.reduce((a, x) => (x.best > a.best ? x : a), ex.hist[0]);
  openSheet(ex.name, h('div', { class: 'form' },
    weighted ? h('div', { class: 'stats' },
      h('div', { class: 'stat' }, h('strong', {}, fmtKg(Math.max(...ex.hist.map((x) => x.maxKg)))), h('span', {}, 'carico massimo (kg)')),
      h('div', { class: 'stat' }, h('strong', {}, fmtKg(best.best)), h('span', {}, 'massimale stimato (kg)'))) : null,
    h('h4', {}, weighted ? 'Massimale stimato e carico massimo' : 'Ripetizioni massime'),
    lineChart(weighted
      ? [{ points: ex.hist.map((x) => ({ d: x.date, v: round(x.best, 1) })), color: 'var(--accent)' }, { points: ex.hist.map((x) => ({ d: x.date, v: x.maxKg })), color: 'var(--ok)', dash: '4 4', width: 2 }]
      : [{ points: ex.hist.map((x) => ({ d: x.date, v: x.maxReps })), color: 'var(--accent)' }], { unit: '' }),
    weighted ? h('p', { class: 'muted small' }, 'Linea piena: massimale stimato (formula di Epley, kg × (1 + rip/30)). Tratteggiata: carico più alto usato.') : null,
    h('h4', {}, 'Storico'),
    h('ul', { class: 'food-list' }, [...ex.hist].reverse().map((x) => h('li', {}, h('div', { class: 'food-row static' },
      h('span', { class: 'fr-main' }, h('strong', {}, fmtDate(x.date, { weekday: 'short', day: 'numeric', month: 'short' })), h('small', { class: 'muted' }, x.sets.map(setText).join(' · '))),
      x.volume ? h('span', { class: 'fr-kcal' }, `${Math.round(x.volume)} kg`) : null))))), { wide: true });
}
