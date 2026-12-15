// Peso corporeo: registro, grafico con media mobile, andamento settimanale,
// collegato agli obiettivi della dieta e alle foto dei progressi.
import { get, update } from '../store.js';
import { h, todayISO, addDaysISO, fmtDate, daysBetween, round } from '../util.js';
import { icon, openSheet, field, row, input, toast, confirmSheet, lineChart } from '../ui.js';
import { computeTargets } from './diet.js';

const ui = { range: 90 };
const fmt = (n) => String(round(n, 1)).replace('.', ',');

export function entries() {
  return Object.entries(get().body.weights).map(([d, v]) => ({ d, v: Number(v) })).filter((x) => x.v > 0).sort((a, b) => a.d.localeCompare(b.d));
}

/** Media mobile su 7 giorni (attenua le oscillazioni giornaliere di acqua e cibo). */
function movingAvg(list) {
  return list.map((p) => {
    const win = list.filter((q) => q.d <= p.d && daysBetween(q.d, p.d) < 7);
    return { d: p.d, v: round(win.reduce((a, q) => a + q.v, 0) / win.length, 2) };
  });
}

/** Variazione in kg a settimana (regressione lineare sugli ultimi 28 giorni). */
export function weeklyTrend(list = entries()) {
  const today = todayISO();
  const pts = list.filter((p) => daysBetween(p.d, today) <= 28);
  if (pts.length < 3 || daysBetween(pts[0].d, pts[pts.length - 1].d) < 7) return null;
  const xs = pts.map((p) => daysBetween(pts[0].d, p.d));
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = pts.reduce((a, p) => a + p.v, 0) / pts.length;
  const num = xs.reduce((a, x, i) => a + (x - mx) * (pts[i].v - my), 0);
  const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  return den ? (num / den) * 7 : null;
}

export function weightCard() {
  const list = entries();
  const last = list[list.length - 1];
  const goal = Number(get().body.goal) || null;
  const trend = weeklyTrend(list);
  const recent = list.filter((p) => daysBetween(p.d, todayISO()) <= 60);
  return h('section', { class: 'card' },
    h('div', { class: 'card-head' },
      h('div', {}, h('h3', {}, 'Peso'),
        last ? h('span', { class: 'muted small' }, `${fmtDate(last.d, { day: 'numeric', month: 'short' })}${trend != null ? ` · ${trend > 0 ? '+' : ''}${fmt(trend)} kg a settimana` : ''}${goal ? ` · obiettivo ${fmt(goal)} kg` : ''}`) : null),
      last ? h('strong', { class: 'weight-big' }, `${fmt(last.v)} kg`) : null),
    recent.length >= 2 ? lineChart([{ points: movingAvg(recent), color: 'var(--accent)', dots: false }, { points: recent, color: 'var(--muted)', width: 1, dots: true }], { height: 130, target: goal }) : null,
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn small primary', type: 'button', onclick: () => logWeight() }, icon('plus', 'ic small'), 'Registra peso'),
      list.length ? h('button', { class: 'btn small', type: 'button', onclick: () => openWeight() }, 'Storico') : null));
}

/** Salva un peso e, se è cambiato di almeno 1 kg rispetto al profilo, propone di aggiornare gli obiettivi. */
export async function recordWeight(date, kg, { ask = true } = {}) {
  update((s) => { s.body.weights[date] = kg; });
  const p = get().diet.profile;
  const isLatest = !entries().some((e) => e.d > date);
  if (!ask || !isLatest || Math.abs(kg - Number(p.weight)) < 1) {
    if (isLatest) update((s) => { s.diet.profile.weight = kg; });
    return;
  }
  const next = computeTargets({ ...p, weight: kg });
  const ok = await confirmSheet(`Il peso nel profilo è ${fmt(p.weight)} kg. Aggiorno il profilo a ${fmt(kg)} kg e gli obiettivi a ${next.kcal} kcal (P ${next.protein} g · C ${next.carbs} g · G ${next.fat} g)?`, 'Aggiorna', false);
  update((s) => {
    s.diet.profile.weight = kg;
    if (ok) s.diet.targets = { kcal: next.kcal, protein: next.protein, carbs: next.carbs, fat: next.fat };
  });
  if (ok) toast('Obiettivi aggiornati');
}

export function logWeight(dateStr = todayISO()) {
  const last = entries().pop();
  const date = input({ type: 'date', value: dateStr });
  const kg = input({ type: 'number', inputmode: 'decimal', step: 0.1, min: 30, max: 300, value: get().body.weights[dateStr] || last?.v || '', placeholder: 'es. 72,4' });
  date.addEventListener('change', () => { const v = get().body.weights[date.value]; if (v) kg.value = v; });
  const save = (close) => {
    const v = Number(String(kg.value).replace(',', '.'));
    if (!(v >= 30 && v <= 300)) return toast('Inserisci un peso valido');
    close();
    recordWeight(date.value || todayISO(), round(v, 1)).then(() => toast('Peso salvato'));
  };
  openSheet('Registra peso', h('div', { class: 'form' },
    row(field('Data', date), field('Peso (kg)', kg)),
    h('p', { class: 'muted small' }, 'Pesati sempre nelle stesse condizioni (ad esempio la mattina appena sveglio): conta l\'andamento, non il singolo giorno.')), {
    actions: (close) => [h('button', { class: 'btn primary', type: 'button', onclick: () => save(close) }, 'Salva')],
  });
}

export function openWeight() {
  const all = entries();
  const goal = input({ type: 'number', inputmode: 'decimal', step: 0.1, min: 30, max: 300, value: get().body.goal || '', placeholder: 'facoltativo' });
  const chartBox = h('div');
  const seg = h('div', { class: 'seg wide' });
  const drawChart = () => {
    const from = addDaysISO(todayISO(), -ui.range);
    const pts = ui.range ? all.filter((p) => p.d >= from) : all;
    chartBox.replaceChildren(lineChart([{ points: movingAvg(pts), color: 'var(--accent)', dots: false }, { points: pts, color: 'var(--muted)', width: 1 }], { target: Number(get().body.goal) || null, height: 180 }));
    seg.replaceChildren(...[[30, '30 giorni'], [90, '3 mesi'], [365, '1 anno'], [0, 'Tutto']].map(([r, l]) => h('button', { type: 'button', class: ui.range === r ? 'on' : '', onclick: () => { ui.range = r; drawChart(); } }, l)));
  };
  drawChart();
  const first = all[0]; const last = all[all.length - 1];
  const trend = weeklyTrend(all);

  openSheet('Peso', h('div', { class: 'form' },
    seg,
    chartBox,
    h('p', { class: 'muted small' }, 'Linea colorata: media degli ultimi 7 giorni. Punti grigi: le singole pesate. Tratteggio verde: obiettivo.'),
    all.length >= 2 ? h('div', { class: 'stats' },
      h('div', { class: 'stat' }, h('strong', {}, `${last.v - first.v > 0 ? '+' : ''}${fmt(last.v - first.v)}`), h('span', {}, `kg dal ${fmtDate(first.d, { day: 'numeric', month: 'short' })}`)),
      h('div', { class: 'stat' }, h('strong', {}, trend != null ? `${trend > 0 ? '+' : ''}${fmt(trend)}` : '–'), h('span', {}, 'kg a settimana (28 gg)')),
      Number(get().body.goal) ? h('div', { class: 'stat' }, h('strong', {}, fmt(last.v - Number(get().body.goal))), h('span', {}, 'kg all\'obiettivo')) : null) : null,
    field('Peso obiettivo (kg)', goal),
    h('h4', {}, 'Pesate'),
    h('ul', { class: 'food-list' }, [...all].reverse().slice(0, 60).map((p) => h('li', {}, h('div', { class: 'food-row static' },
      h('span', { class: 'fr-main' }, h('strong', {}, fmtDate(p.d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))),
      h('span', { class: 'fr-kcal' }, `${fmt(p.v)} kg`),
      h('button', { class: 'icon-btn small', type: 'button', 'aria-label': 'Elimina pesata', onclick: async (ev) => {
        if (!(await confirmSheet('Eliminare questa pesata?'))) return;
        update((s) => { delete s.body.weights[p.d]; });
        ev.target.closest('li')?.remove();
      } }, icon('trash'))))))), {
    wide: true,
    actions: (close) => [
      h('button', { class: 'btn', type: 'button', onclick: () => { close(); setTimeout(() => logWeight(), 230); } }, icon('plus', 'ic small'), 'Registra'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => {
        const v = Number(String(goal.value).replace(',', '.'));
        update((s) => { s.body.goal = v >= 30 && v <= 300 ? round(v, 1) : ''; });
        toast('Salvato');
        close();
      } }, 'Salva obiettivo'),
    ],
  });
}
