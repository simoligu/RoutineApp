// Schede fisse: esercizi, serie, ripetizioni e recupero per ogni allenamento
// (es. Push / Pull / Gambe), con modelli pronti e progressione dei carichi.
import { get, update } from '../store.js';
import { h, uid, round } from '../util.js';
import { icon, openSheet, field, input, select, toast, confirmSheet } from '../ui.js';

const E = (name, sets, min, max, rest) => ({ name, sets, min, max, rest });

export const PRESETS = [
  {
    id: 'ppl', name: 'Push / Pull / Gambe', desc: '3–6 allenamenti a settimana: spinta, tirata, gambe.',
    templates: [
      { name: 'Push', exercises: [E('Panca piana', 4, 6, 8, 150), E('Lento avanti con manubri', 3, 8, 10, 120), E('Panca inclinata con manubri', 3, 8, 12, 90), E('Alzate laterali', 3, 12, 15, 60), E('Push down ai cavi', 3, 10, 12, 60)] },
      { name: 'Pull', exercises: [E('Trazioni', 4, 6, 10, 150), E('Rematore con bilanciere', 3, 8, 10, 120), E('Lat machine', 3, 10, 12, 90), E('Face pull', 3, 12, 15, 60), E('Curl con manubri', 3, 10, 12, 60)] },
      { name: 'Gambe', exercises: [E('Squat', 4, 6, 8, 180), E('Stacco rumeno', 3, 8, 10, 120), E('Leg press', 3, 10, 12, 90), E('Leg curl', 3, 10, 12, 60), E('Calf raise', 4, 12, 15, 60)] },
    ],
  },
  {
    id: 'ul', name: 'Upper / Lower', desc: '4 allenamenti a settimana: parte alta e parte bassa alternate.',
    templates: [
      { name: 'Upper', exercises: [E('Panca piana', 4, 6, 8, 150), E('Rematore con bilanciere', 4, 6, 8, 150), E('Military press', 3, 8, 10, 120), E('Lat machine', 3, 10, 12, 90), E('Curl con manubri', 2, 10, 12, 60), E('French press', 2, 10, 12, 60)] },
      { name: 'Lower', exercises: [E('Squat', 4, 6, 8, 180), E('Stacco rumeno', 3, 8, 10, 120), E('Affondi', 3, 10, 12, 90), E('Leg curl', 3, 10, 12, 60), E('Calf raise', 3, 12, 15, 60)] },
    ],
  },
  {
    id: 'fb', name: 'Full body A / B', desc: '2–3 allenamenti a settimana: tutto il corpo, due schede alternate.',
    templates: [
      { name: 'Full body A', exercises: [E('Squat', 3, 6, 8, 180), E('Panca piana', 3, 6, 8, 150), E('Rematore con manubrio', 3, 8, 10, 90), E('Alzate laterali', 2, 12, 15, 60), E('Crunch', 3, 12, 15, 60)] },
      { name: 'Full body B', exercises: [E('Stacco da terra', 3, 5, 6, 180), E('Military press', 3, 6, 8, 150), E('Trazioni', 3, 6, 10, 120), E('Affondi', 2, 10, 12, 90), E('Curl con manubri', 2, 10, 12, 60)] },
    ],
  },
];

const key = (n) => (n || '').trim().toLowerCase();
const fmtKg = (n) => String(round(n, 1)).replace('.', ',');
const REST = [[45, '45″'], [60, '1′'], [90, '1′30″'], [120, '2′'], [150, '2′30″'], [180, '3′'], [240, '4′']];
export const restLabel = (s) => (REST.find(([v]) => v === Number(s)) || [0, `${s}″`])[1];
export const repsLabel = (t) => (t.min === t.max ? `${t.min}` : `${t.min}–${t.max}`);

export const templates = () => get().gym.templates || [];
export const templateFor = (name) => templates().find((t) => key(t.name) === key(name)) || null;

/** Aumento di carico consigliato, in base al peso usato. */
export function increment(kg) {
  if (kg < 12) return 1;
  if (kg < 30) return 2;
  return 2.5;
}

/**
 * Serie di partenza di un esercizio della scheda.
 * Se l'ultima volta hai chiuso tutte le serie al massimo delle ripetizioni, propone più carico.
 */
export function planExercise(t, prev) {
  const sets = Number(t.sets) || 3;
  if (!prev) return { sets: Array.from({ length: sets }, () => ({ kg: '', reps: t.min, done: false })), up: 0 };
  const done = prev.sets;
  const topKg = Math.max(...done.map((x) => Number(x.kg) || 0));
  const hitTop = done.length >= sets && done.every((x) => Number(x.reps) >= Number(t.max));
  if (hitTop && topKg > 0) {
    const inc = increment(topKg);
    return { sets: Array.from({ length: sets }, () => ({ kg: round(topKg + inc, 2), reps: t.min, done: false })), up: inc };
  }
  if (hitTop && topKg === 0) {
    // esercizio a corpo libero: aggiungi una ripetizione
    return { sets: Array.from({ length: sets }, (_, i) => ({ kg: '', reps: (Number(done[Math.min(i, done.length - 1)].reps) || t.max) + 1, done: false })), up: 0, moreReps: true };
  }
  return {
    sets: Array.from({ length: sets }, (_, i) => {
      const p = done[Math.min(i, done.length - 1)];
      return { kg: p.kg ?? '', reps: Math.max(Number(p.reps) || t.min, t.min), done: false };
    }),
    up: 0,
  };
}

function saveTemplates(list) {
  update((s) => {
    s.gym.templates = list;
    if (list.length) s.gym.split = list.map((t) => t.name);
  });
}

export async function applyPreset(p) {
  if (templates().length && !(await confirmSheet(`Sostituire le tue schede con "${p.name}"? Gli allenamenti già fatti e i progressi restano.`, 'Sostituisci', false))) return false;
  saveTemplates(p.templates.map((t) => ({ id: uid(), name: t.name, exercises: t.exercises.map((e) => ({ id: uid(), ...e })) })));
  toast(`Schede ${p.name} pronte`);
  return true;
}

export function openPresets() {
  let ref;
  ref = openSheet('Modelli pronti', h('div', { class: 'form' },
    h('p', { class: 'muted small' }, 'Scegli un modello: crea le schede con esercizi, serie, ripetizioni e recupero. Puoi modificarle quando vuoi.'),
    PRESETS.map((p) => h('button', { type: 'button', class: 'preset-card', onclick: async () => { if (await applyPreset(p)) ref.close(); } },
      h('strong', {}, p.name),
      h('span', { class: 'muted small' }, p.desc),
      h('span', { class: 'small' }, p.templates.map((t) => `${t.name}: ${t.exercises.length} esercizi`).join(' · '))))), { wide: true });
}

export function editTemplate(tpl, { names = [] } = {}) {
  const isNew = !tpl;
  const t0 = tpl ? JSON.parse(JSON.stringify(tpl)) : { id: uid(), name: '', exercises: [] };
  const exs = t0.exercises;
  const listId = 'tex-' + uid();
  const name = input({ value: t0.name, placeholder: 'es. Push, Gambe, Upper…', autocapitalize: 'sentences' });
  const box = h('div', { class: 'ex-list' });

  const draw = () => {
    box.replaceChildren(...exs.map((e, i) => {
      const n = input({ value: e.name, placeholder: 'Esercizio', list: listId, autocapitalize: 'sentences' });
      const sets = input({ type: 'number', inputmode: 'numeric', min: 1, max: 10, value: e.sets, class: 'input set-in', 'aria-label': 'Serie' });
      const min = input({ type: 'number', inputmode: 'numeric', min: 1, max: 50, value: e.min, class: 'input set-in', 'aria-label': 'Ripetizioni minime' });
      const max = input({ type: 'number', inputmode: 'numeric', min: 1, max: 50, value: e.max, class: 'input set-in', 'aria-label': 'Ripetizioni massime' });
      const rest = select(REST, e.rest || 90);
      rest.setAttribute('aria-label', 'Recupero');
      n.oninput = () => { e.name = n.value; };
      sets.onchange = () => { e.sets = Number(sets.value) || 1; };
      min.onchange = () => { e.min = Number(min.value) || 1; if (e.max < e.min) { e.max = e.min; max.value = e.min; } };
      max.onchange = () => { e.max = Number(max.value) || e.min; if (e.max < e.min) { e.min = e.max; min.value = e.max; } };
      rest.onchange = () => { e.rest = Number(rest.value); };
      const move = (d) => { const j = i + d; if (j < 0 || j >= exs.length) return; [exs[i], exs[j]] = [exs[j], exs[i]]; draw(); };
      return h('section', { class: 'ex-card tpl-ex' },
        h('div', { class: 'ex-head' }, n,
          h('button', { type: 'button', class: 'icon-btn small', 'aria-label': 'Sposta su', disabled: i === 0, onclick: () => move(-1) }, '↑'),
          h('button', { type: 'button', class: 'icon-btn small', 'aria-label': 'Sposta giù', disabled: i === exs.length - 1, onclick: () => move(1) }, '↓'),
          h('button', { type: 'button', class: 'icon-btn small', 'aria-label': 'Togli esercizio', onclick: () => { exs.splice(i, 1); draw(); } }, icon('trash'))),
        h('div', { class: 'tpl-row' },
          h('label', {}, h('span', { class: 'muted small' }, 'Serie'), sets),
          h('label', {}, h('span', { class: 'muted small' }, 'Rip. da'), min),
          h('label', {}, h('span', { class: 'muted small' }, 'a'), max),
          h('label', { class: 'grow' }, h('span', { class: 'muted small' }, 'Recupero'), rest)));
    }));
  };
  draw();

  const allNames = [...new Set([...names, ...templates().flatMap((t) => t.exercises.map((e) => e.name))])];
  openSheet(isNew ? 'Nuova scheda' : `Scheda ${t0.name}`, h('div', { class: 'form' },
    field('Nome', name, 'Lo stesso nome che usi per le sessioni in palestra'),
    h('datalist', { id: listId }, allNames.map((n) => h('option', { value: n }))),
    h('p', { class: 'muted small' }, 'Per ogni esercizio: quante serie, l\'intervallo di ripetizioni e il recupero. Quando fai tutte le serie al massimo delle ripetizioni, la volta dopo l\'app propone più carico.'),
    box,
    h('button', { class: 'btn block', type: 'button', onclick: () => { exs.push({ id: uid(), name: '', sets: 3, min: 8, max: 12, rest: 90 }); draw(); box.lastChild?.querySelector('input')?.focus(); } }, icon('plus', 'ic small'), 'Aggiungi esercizio')), {
    wide: true,
    actions: (close) => [
      !isNew && h('button', { class: 'btn danger ghost', type: 'button', onclick: async () => {
        if (!(await confirmSheet(`Eliminare la scheda ${t0.name}? Gli allenamenti già fatti restano.`))) return;
        saveTemplates(templates().filter((x) => x.id !== t0.id));
        toast('Scheda eliminata');
        close();
      } }, 'Elimina'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => {
        t0.name = name.value.trim();
        if (!t0.name) return toast('Dai un nome alla scheda');
        if (templates().some((x) => x.id !== t0.id && key(x.name) === key(t0.name))) return toast('Hai già una scheda con questo nome');
        t0.exercises = exs.filter((e) => e.name.trim()).map((e) => ({ ...e, name: e.name.trim().charAt(0).toUpperCase() + e.name.trim().slice(1) }));
        if (!t0.exercises.length) return toast('Aggiungi almeno un esercizio');
        const list = templates().slice();
        const i = list.findIndex((x) => x.id === t0.id);
        const oldName = i >= 0 ? list[i].name : null;
        if (i >= 0) list[i] = t0; else list.push(t0);
        saveTemplates(list);
        // se hai rinominato la scheda, aggiorna anche le sessioni future
        if (oldName && key(oldName) !== key(t0.name)) update((s) => { for (const x of s.gym.sessions) if (!x.done && key(x.workout) === key(oldName)) x.workout = t0.name; });
        toast('Scheda salvata');
        close();
      } }, 'Salva'),
    ],
  });
}

/** Elenco delle schede per la pagina Palestra. */
export function templatesSection({ next, onStart }) {
  const list = templates();
  if (!list.length) {
    return h('section', { class: 'card' },
      h('h3', {}, 'Le tue schede'),
      h('p', { class: 'muted small' }, 'Crea le schede fisse (es. Push, Pull, Gambe) con i loro esercizi: quando inizi un allenamento la scheda si compila da sola, con i carichi dell\'ultima volta e l\'avviso quando è ora di aumentare.'),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn primary', type: 'button', onclick: openPresets }, 'Usa un modello pronto'),
        h('button', { class: 'btn', type: 'button', onclick: () => editTemplate() }, icon('plus', 'ic small'), 'Crea scheda')));
  }
  return h('div', {},
    h('div', { class: 'section-head' },
      h('h3', { class: 'section-title' }, 'Le tue schede'),
      h('div', { class: 'btn-row tight' },
        h('button', { class: 'btn small ghost', type: 'button', onclick: openPresets }, 'Modelli'),
        h('button', { class: 'btn small', type: 'button', onclick: () => editTemplate() }, icon('plus', 'ic small'), 'Nuova'))),
    h('div', { class: 'list' }, list.map((t) => h('div', { class: 'tpl-card' + (key(t.name) === key(next) ? ' next' : '') },
      h('button', { type: 'button', class: 'tpl-main', onclick: () => editTemplate(t) },
        h('span', { class: 'tpl-title' }, h('strong', {}, t.name), key(t.name) === key(next) ? h('span', { class: 'pill' }, 'prossima') : null),
        h('small', { class: 'muted' }, t.exercises.map((e) => `${e.name} ${e.sets}×${repsLabel(e)}`).join(' · '))),
      h('button', { type: 'button', class: 'btn small primary', onclick: () => onStart(t) }, 'Inizia')))));
}

export { fmtKg };
