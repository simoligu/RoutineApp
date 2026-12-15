// Dieta: diario alimentare giornaliero con conteggio di calorie e macronutrienti.
import { get, update } from '../store.js';
import { h, uid, todayISO, addDaysISO, fmtDate, relDay, round, debounce, parse } from '../util.js';
import { icon, openSheet, field, row, input, select, toast, ring, confirmSheet } from '../ui.js';
import { searchLocal, searchOFF, lookupBarcode, nutrientsFor, MEALS } from '../foods.js';
import { weightCard } from './weight.js';

const ui = { date: todayISO() };
const fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((k) => k != null && k !== false));

export const dayTotals = (dateStr) => (get().diet.log[dateStr] || []).reduce((t, e) => {
  const n = nutrientsFor(e.food, e.grams);
  t.kcal += n.kcal; t.p += n.p; t.c += n.c; t.f += n.f;
  return t;
}, { kcal: 0, p: 0, c: 0, f: 0 });

export function setDietDate(d) { ui.date = d; }

const MACROS = [['p', 'Proteine', 'protein', '#6366f1'], ['c', 'Carboidrati', 'carbs', '#f59e0b'], ['f', 'Grassi', 'fat', '#ec4899']];

export function macroBars(tot, targets) {
  return h('div', { class: 'macros' }, MACROS.map(([k, label, tk, color]) => {
    const target = Number(targets[tk]) || 0;
    const pctv = target ? Math.min((tot[k] / target) * 100, 100) : 0;
    return h('div', { class: 'macro' },
      h('div', { class: 'macro-top' }, h('span', {}, label), h('span', { class: 'muted' }, `${round(tot[k])} / ${target} g`)),
      h('div', { class: 'track' }, h('div', { class: 'fill', style: { width: pctv + '%', background: tot[k] > target * 1.1 && target ? 'var(--danger)' : color } })));
  }));
}

export function render(rerender) {
  const d = get().diet;
  const entries = d.log[ui.date] || [];
  const tot = dayTotals(ui.date);
  const t = d.targets;
  const left = Math.round(t.kcal - tot.kcal);

  const nav = h('div', { class: 'cal-nav' },
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Giorno precedente', onclick: () => { ui.date = addDaysISO(ui.date, -1); rerender(); } }, icon('left')),
    h('button', { class: 'date-title', type: 'button', onclick: () => { ui.date = todayISO(); rerender(); } },
      h('strong', {}, ['Oggi', 'Ieri', 'Domani'].includes(relDay(ui.date)) ? relDay(ui.date) : fmtDate(ui.date, { weekday: 'short', day: 'numeric', month: 'short' })),
      h('span', {}, fmtDate(ui.date, { day: 'numeric', month: 'long' }))),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Giorno successivo', onclick: () => { ui.date = addDaysISO(ui.date, 1); rerender(); } }, icon('right')));

  const summary = h('section', { class: 'card diet-summary' },
    ring(tot.kcal, t.kcal, { size: 128, label: String(Math.abs(left)), sub: left >= 0 ? 'kcal rimaste' : 'kcal in più', color: 'var(--accent)' }),
    h('div', { class: 'diet-side' },
      h('div', { class: 'kv' }, h('span', {}, 'Obiettivo'), h('strong', {}, `${t.kcal} kcal`)),
      h('div', { class: 'kv' }, h('span', {}, 'Mangiato'), h('strong', {}, `${Math.round(tot.kcal)} kcal`)),
      macroBars(tot, t)));

  const meals = MEALS.map(([key, label]) => {
    const list = entries.filter((e) => e.meal === key);
    const kcal = list.reduce((s, e) => s + nutrientsFor(e.food, e.grams).kcal, 0);
    const yesterday = (d.log[addDaysISO(ui.date, -1)] || []).filter((e) => e.meal === key);
    return h('section', { class: 'card meal' },
      h('div', { class: 'card-head' },
        h('h3', {}, label, kcal ? h('span', { class: 'muted small' }, ` · ${Math.round(kcal)} kcal`) : null),
        h('button', { class: 'btn small', type: 'button', onclick: () => addFood(key) }, icon('plus', 'ic small'), 'Aggiungi')),
      list.length
        ? h('ul', { class: 'food-list' }, list.map((e) => {
          const n = nutrientsFor(e.food, e.grams);
          return h('li', {}, h('button', { type: 'button', class: 'food-row', onclick: () => editEntry(e) },
            h('span', { class: 'fr-main' }, h('strong', {}, e.food.name), h('small', { class: 'muted' }, `${round(e.grams)} g${e.food.brand ? ' · ' + e.food.brand : ''} · P ${round(n.p)} C ${round(n.c)} G ${round(n.f)}`)),
            h('span', { class: 'fr-kcal' }, Math.round(n.kcal))));
        }))
        : yesterday.length
          ? h('button', { class: 'link-btn', type: 'button', onclick: () => copyMeal(key, yesterday) }, `Ripeti come ieri (${yesterday.length} ${yesterday.length === 1 ? 'alimento' : 'alimenti'})`)
          : null);
  });

  // ultimi 7 giorni
  const week = Array.from({ length: 7 }, (_, i) => { const ds = addDaysISO(ui.date, i - 6); return { ds, kcal: dayTotals(ds).kcal }; });
  const logged = week.filter((x) => x.kcal > 0);
  const maxK = Math.max(t.kcal * 1.25, ...week.map((x) => x.kcal), 1);
  const chart = h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('h3', {}, 'Ultimi 7 giorni'), logged.length ? h('span', { class: 'muted small' }, `media ${Math.round(logged.reduce((s, x) => s + x.kcal, 0) / logged.length)} kcal`) : null),
    h('div', { class: 'bars kcal-bars', style: { '--t': t.kcal / maxK } },
      h('div', { class: 'target-line', title: `Obiettivo ${t.kcal} kcal` }),
      week.map((x) => h('button', { type: 'button', class: 'bar-col' + (x.ds === ui.date ? ' sel' : ''), onclick: () => { ui.date = x.ds; rerender(); } },
        h('div', { class: 'bar-track' }, h('div', { class: 'bar-fill' + (x.kcal > t.kcal * 1.05 ? ' over' : ''), style: { height: (x.kcal / maxK) * 100 + '%' } })),
        h('strong', {}, x.kcal ? Math.round(x.kcal) : '–'),
        h('span', {}, parse(x.ds).toLocaleDateString('it-IT', { weekday: 'narrow' }))))));

  return {
    title: 'Dieta',
    action: { icon: 'settings', label: 'Obiettivi', onclick: editTargets },
    el: h('div', { class: 'view-diet' }, nav, summary, meals, recipesCard(), weightCard(), chart,
      h('p', { class: 'muted small center' }, 'Valori nutrizionali: database locale (valori medi) e Open Food Facts (open data, licenza ODbL).')),
  };
}

function copyMeal(meal, list) {
  update((s) => {
    const day = (s.diet.log[ui.date] ||= []);
    list.forEach((e) => day.push({ id: uid(), meal, grams: e.grams, food: { ...e.food } }));
  });
  toast('Pasto copiato');
}

function remember(food) {
  update((s) => {
    s.diet.recent = [food, ...s.diet.recent.filter((f) => f.id !== food.id)].slice(0, 30);
  });
}

// ---------- Aggiunta alimento ----------
/** Ricerca alimenti. Con `onPick` restituisce l'alimento scelto (es. per le ricette) invece di aggiungerlo al diario. */
export function addFood(meal = defaultMeal(), dateStr, { onPick, title = 'Aggiungi alimento' } = {}) {
  const date = dateStr || ui.date;
  const extra = () => [...get().diet.customFoods, ...(onPick ? [] : get().diet.recipes.map(recipeFood))];
  const search = input({ type: 'search', placeholder: 'Cerca: pollo, yogurt greco, Barilla…', autocomplete: 'off', enterkeyhint: 'search' });
  const results = h('div', { class: 'food-results' });
  const body = h('div', { class: 'add-food' },
    h('div', { class: 'search-row' }, h('span', { class: 'search-ic', html: '' }, icon('search', 'ic small')), search,
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Codice a barre', title: 'Codice a barre', onclick: () => barcode() }, icon('barcode'))),
    results);
  let ctrl;
  const sheet = openSheet(title, body, { wide: true });

  const item = (f) => h('button', { type: 'button', class: 'food-pick', onclick: () => pickQuantity(f) },
    h('span', { class: 'fr-main' }, h('strong', {}, f.name), h('small', { class: 'muted' }, [f.brand, `P ${round(f.p, 1)} · C ${round(f.c, 1)} · G ${round(f.f, 1)} per 100 g`].filter(Boolean).join(' · '))),
    h('span', { class: 'fr-kcal' }, f.kcal, h('small', {}, ' kcal')));

  const showDefault = () => {
    const rec = get().diet.recent.filter((f) => !(onPick && f.source === 'recipe'));
    const recipes = onPick ? [] : get().diet.recipes;
    fill(results,
      recipes.length ? [h('h4', {}, 'Le tue ricette'), ...recipes.map((r) => item(recipeFood(r)))] : null,
      rec.length ? [h('h4', {}, 'Recenti'), ...rec.slice(0, 15).map(item)] : h('p', { class: 'muted small pad' }, 'Scrivi il nome di un alimento o di un prodotto confezionato. Puoi anche inserire il codice a barre.'),
      h('button', { class: 'btn block', type: 'button', onclick: () => customFood() }, icon('plus', 'ic small'), 'Crea alimento personalizzato'));
  };

  const run = debounce(async (q) => {
    const local = searchLocal(q, extra());
    const offBox = h('div', {}, q.trim().length >= 3 ? h('p', { class: 'muted small pad loading' }, 'Cerco su Open Food Facts…') : null);
    fill(results,
      local.length ? [h('h4', {}, 'Alimenti'), ...local.map(item)] : null,
      h('h4', {}, 'Prodotti (Open Food Facts)'), offBox,
      h('button', { class: 'btn block', type: 'button', onclick: () => customFood(q) }, icon('plus', 'ic small'), `Crea "${q.trim()}"`));
    if (q.trim().length < 3) { offBox.replaceChildren(h('p', { class: 'muted small pad' }, 'Scrivi almeno 3 lettere.')); return; }
    ctrl?.abort();
    ctrl = new AbortController();
    try {
      const off = await searchOFF(q, ctrl.signal);
      if (search.value !== q) return;
      offBox.replaceChildren(...(off.length ? off.map(item) : [h('p', { class: 'muted small pad' }, 'Nessun prodotto trovato.')]));
    } catch (e) {
      if (e.name === 'AbortError') return;
      offBox.replaceChildren(h('p', { class: 'muted small pad' }, navigator.onLine ? 'Open Food Facts non risponde, riprova tra poco.' : 'Sei offline: disponibili solo gli alimenti base e i tuoi.'));
    }
  }, 450);

  search.addEventListener('input', () => (search.value.trim() ? run(search.value) : showDefault()));
  showDefault();

  function pickQuantity(food) {
    sheet.close();
    if (onPick) { onPick(food); return; }
    setTimeout(() => quantitySheet(food, { meal, date }), 230);
  }

  function barcode() {
    const code = input({ inputmode: 'numeric', placeholder: 'es. 8076800195057', pattern: '[0-9]*' });
    const msg = h('p', { class: 'muted small' }, 'Trovi il numero sotto il codice a barre della confezione.');
    const scanBox = h('div');
    if ('BarcodeDetector' in window && navigator.mediaDevices?.getUserMedia) {
      scanBox.append(h('button', { class: 'btn block', type: 'button', onclick: () => scan(code, scanBox, go) }, icon('barcode', 'ic small'), 'Scansiona con la fotocamera'));
    }
    let ref;
    const go = async () => {
      msg.textContent = 'Cerco il prodotto…';
      try {
        const f = await lookupBarcode(code.value);
        ref.close();
        pickQuantity(f);
      } catch (e) { msg.textContent = e.message; }
    };
    code.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    ref = openSheet('Codice a barre', h('div', { class: 'form' }, field('Numero EAN', code), msg, scanBox), {
      actions: [h('button', { class: 'btn primary', type: 'button', onclick: go }, 'Cerca')],
    });
  }
}

async function scan(codeInput, box, onFound) {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const video = h('video', { class: 'scan-video', playsinline: true, muted: true });
    video.srcObject = stream;
    box.replaceChildren(video);
    await video.play();
    const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
    const stop = () => stream.getTracks().forEach((t) => t.stop());
    const tick = async () => {
      if (!video.isConnected) return stop();
      try {
        const codes = await det.detect(video);
        if (codes.length) { stop(); codeInput.value = codes[0].rawValue; onFound(); return; }
      } catch { /* frame non pronto */ }
      requestAnimationFrame(tick);
    };
    tick();
  } catch {
    toast('Fotocamera non disponibile: inserisci il numero a mano');
  }
}

function defaultMeal() {
  const hr = new Date().getHours();
  if (hr < 11) return 'breakfast';
  if (hr < 15) return 'lunch';
  if (hr >= 18) return 'dinner';
  return 'snack';
}

function quantitySheet(food, { meal, date, entry } = {}) {
  const grams = input({ type: 'number', inputmode: 'decimal', min: 0, step: 1, value: entry ? entry.grams : (food.portions?.[0]?.g || 100) });
  const mealSel = select(MEALS, entry ? entry.meal : meal);
  const out = h('div', { class: 'qty-out' });
  const draw = () => {
    const n = nutrientsFor(food, grams.value);
    out.replaceChildren(
      h('div', { class: 'stat big' }, h('strong', {}, Math.round(n.kcal)), h('span', {}, 'kcal')),
      h('div', { class: 'stat' }, h('strong', {}, round(n.p, 1)), h('span', {}, 'proteine g')),
      h('div', { class: 'stat' }, h('strong', {}, round(n.c, 1)), h('span', {}, 'carbo g')),
      h('div', { class: 'stat' }, h('strong', {}, round(n.f, 1)), h('span', {}, 'grassi g')));
  };
  grams.addEventListener('input', draw);
  draw();
  const chips = h('div', { class: 'chips' },
    [...(food.portions || []), { label: '100 g', g: 100 }].map((p) => h('button', { type: 'button', class: 'chip', onclick: () => { grams.value = p.g; draw(); } }, p.label === '100 g' ? p.label : `${p.label} (${p.g} g)`)));

  openSheet(entry ? 'Modifica quantità' : food.name, h('div', { class: 'form' },
    entry ? h('p', {}, h('strong', {}, food.name)) : null,
    h('p', { class: 'muted small' }, [food.brand, `${food.kcal} kcal per 100 g`, food.source === 'off' ? 'fonte: Open Food Facts' : food.source === 'custom' ? 'alimento personale' : food.source === 'recipe' ? 'valori per 100 g della ricetta' : 'valori medi'].filter(Boolean).join(' · ')),
    row(field('Quantità (g o ml)', grams), field('Pasto', mealSel)),
    chips,
    out), {
    actions: (close) => [
      entry && h('button', { class: 'btn danger ghost', type: 'button', onclick: async () => {
        if (await confirmSheet(`Togliere ${food.name}?`, 'Togli')) { update((s) => { s.diet.log[date] = s.diet.log[date].filter((x) => x.id !== entry.id); }); close(); }
      } }, icon('trash', 'ic small'), 'Togli'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => {
        const g = Number(grams.value);
        if (!(g > 0)) return toast('Inserisci una quantità');
        update((s) => {
          const day = (s.diet.log[date] ||= []);
          if (entry) Object.assign(day.find((x) => x.id === entry.id), { grams: g, meal: mealSel.value });
          else day.push({ id: uid(), meal: mealSel.value, grams: g, food: { ...food } });
        });
        if (!entry) remember(food);
        toast(entry ? 'Aggiornato' : `${food.name} aggiunto`);
        close();
      } }, entry ? 'Salva' : 'Aggiungi'),
    ],
  });
}

function editEntry(e) { quantitySheet(e.food, { entry: e, date: ui.date }); }

function customFood(name = '') {
  const f = {
    name: input({ value: name, placeholder: 'es. Torta della nonna', autocapitalize: 'sentences' }),
    brand: input({ placeholder: 'facoltativo' }),
    kcal: input({ type: 'number', inputmode: 'decimal', min: 0, placeholder: 'kcal' }),
    p: input({ type: 'number', inputmode: 'decimal', min: 0, placeholder: 'g' }),
    c: input({ type: 'number', inputmode: 'decimal', min: 0, placeholder: 'g' }),
    fat: input({ type: 'number', inputmode: 'decimal', min: 0, placeholder: 'g' }),
    plabel: input({ placeholder: 'es. fetta' }),
    pg: input({ type: 'number', inputmode: 'decimal', min: 0, placeholder: 'g' }),
  };
  openSheet('Alimento personale', h('div', { class: 'form' },
    field('Nome', f.name), field('Marca', f.brand),
    h('h4', {}, 'Valori per 100 g'),
    row(field('Calorie', f.kcal), field('Proteine', f.p)),
    row(field('Carboidrati', f.c), field('Grassi', f.fat)),
    h('h4', {}, 'Porzione tipica (facoltativa)'),
    row(field('Nome porzione', f.plabel), field('Grammi', f.pg))), {
    actions: (close) => [h('button', { class: 'btn primary', type: 'button', onclick: () => {
      if (!f.name.value.trim()) return toast('Inserisci il nome');
      if (f.kcal.value === '') return toast('Inserisci le calorie per 100 g');
      const food = {
        id: 'c:' + uid(), source: 'custom', name: f.name.value.trim(), brand: f.brand.value.trim(),
        kcal: Number(f.kcal.value), p: Number(f.p.value) || 0, c: Number(f.c.value) || 0, f: Number(f.fat.value) || 0,
        portions: f.plabel.value.trim() && Number(f.pg.value) > 0 ? [{ label: f.plabel.value.trim(), g: Number(f.pg.value) }] : [],
      };
      update((s) => { s.diet.customFoods.push(food); });
      close();
      setTimeout(() => quantitySheet(food, { meal: defaultMeal(), date: ui.date }), 230);
    } }, 'Salva e aggiungi')],
  });
}

// ---------- Obiettivi ----------
const ACTIVITY = [[1.2, 'Sedentario'], [1.375, 'Leggero (1–3 allenamenti/sett.)'], [1.55, 'Moderato (3–5 allenamenti/sett.)'], [1.725, 'Intenso (6–7 allenamenti/sett.)'], [1.9, 'Molto intenso']];
const GOALS = [['cut', 'Dimagrire'], ['maintain', 'Mantenere'], ['bulk', 'Aumentare massa']];

export function computeTargets(p) {
  const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'F' ? -161 : 5);
  const tdee = bmr * p.activity;
  const kcal = Math.round((tdee + (p.goal === 'cut' ? -400 : p.goal === 'bulk' ? 250 : 0)) / 10) * 10;
  const protein = Math.round(p.weight * (p.goal === 'cut' ? 2.0 : 1.8));
  const fat = Math.round((kcal * 0.27) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), kcal, protein, carbs, fat };
}

function editTargets() {
  const d = get().diet;
  const p = d.profile;
  const sex = select([['M', 'Uomo'], ['F', 'Donna']], p.sex);
  const age = input({ type: 'number', inputmode: 'numeric', min: 14, max: 90, value: p.age });
  const height = input({ type: 'number', inputmode: 'numeric', min: 120, max: 230, value: p.height });
  const weight = input({ type: 'number', inputmode: 'decimal', min: 35, max: 250, step: 0.1, value: p.weight });
  const activity = select(ACTIVITY, p.activity);
  const goal = select(GOALS, p.goal);
  const t = { kcal: input({ type: 'number', inputmode: 'numeric', value: d.targets.kcal }), protein: input({ type: 'number', inputmode: 'numeric', value: d.targets.protein }), carbs: input({ type: 'number', inputmode: 'numeric', value: d.targets.carbs }), fat: input({ type: 'number', inputmode: 'numeric', value: d.targets.fat }) };
  const calc = h('div', { class: 'hint-box' });
  const profile = () => ({ sex: sex.value, age: Number(age.value), height: Number(height.value), weight: Number(weight.value), activity: Number(activity.value), goal: goal.value });
  const drawCalc = () => {
    const r = computeTargets(profile());
    calc.replaceChildren(
      h('span', {}, `Metabolismo basale ${r.bmr} kcal · Fabbisogno ${r.tdee} kcal`), h('br'),
      h('strong', {}, `Consigliato: ${r.kcal} kcal · P ${r.protein} g · C ${r.carbs} g · G ${r.fat} g`), ' ',
      h('button', { class: 'link-btn', type: 'button', onclick: () => { t.kcal.value = r.kcal; t.protein.value = r.protein; t.carbs.value = r.carbs; t.fat.value = r.fat; } }, 'Usa questi valori'));
  };
  [sex, age, height, weight, activity, goal].forEach((x) => x.addEventListener('input', drawCalc));
  drawCalc();
  const macroKcal = h('p', { class: 'muted small' });
  const drawMacro = () => { const k = Number(t.protein.value) * 4 + Number(t.carbs.value) * 4 + Number(t.fat.value) * 9; macroKcal.textContent = `I macro sommano ${Math.round(k)} kcal.`; };
  Object.values(t).forEach((x) => x.addEventListener('input', drawMacro));
  drawMacro();

  openSheet('Obiettivi alimentari', h('div', { class: 'form' },
    h('h4', {}, 'Il tuo profilo'),
    row(field('Sesso', sex), field('Età', age)),
    row(field('Altezza (cm)', height), field('Peso (kg)', weight)),
    field('Attività', activity),
    field('Obiettivo', goal),
    calc,
    h('h4', {}, 'Obiettivi giornalieri'),
    row(field('Calorie', t.kcal), field('Proteine (g)', t.protein)),
    row(field('Carboidrati (g)', t.carbs), field('Grassi (g)', t.fat)),
    macroKcal,
    h('p', { class: 'muted small' }, 'Stima con formula di Mifflin-St Jeor: è un punto di partenza, non un parere medico.')), {
    actions: (close) => [h('button', { class: 'btn primary', type: 'button', onclick: () => {
      update((s) => {
        s.diet.profile = profile();
        s.diet.targets = { kcal: Number(t.kcal.value) || 2000, protein: Number(t.protein.value) || 0, carbs: Number(t.carbs.value) || 0, fat: Number(t.fat.value) || 0 };
      });
      toast('Obiettivi salvati');
      close();
    } }, 'Salva')],
  });
}

// ---------- Ricette ----------
/** Trasforma una ricetta in un "alimento" con valori per 100 g, usabile nel diario. */
export function recipeFood(r) {
  const tot = r.ingredients.reduce((t, i) => {
    const n = nutrientsFor(i.food, i.grams);
    t.kcal += n.kcal; t.p += n.p; t.c += n.c; t.f += n.f; t.g += Number(i.grams) || 0;
    return t;
  }, { kcal: 0, p: 0, c: 0, f: 0, g: 0 });
  const weight = Number(r.cookedWeight) > 0 ? Number(r.cookedWeight) : tot.g;
  const k = weight ? 100 / weight : 0;
  const servings = Number(r.servings) || 1;
  const portions = [{ label: '1 porzione', g: Math.round(weight / servings) }];
  if (servings > 1) portions.push({ label: 'tutta', g: Math.round(weight) });
  return {
    id: 'r:' + r.id, source: 'recipe', name: r.name, brand: `ricetta · ${servings} ${servings === 1 ? 'porzione' : 'porzioni'}`,
    kcal: Math.round(tot.kcal * k), p: round(tot.p * k, 1), c: round(tot.c * k, 1), f: round(tot.f * k, 1), portions,
  };
}

function recipesCard() {
  const list = get().diet.recipes;
  return h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('h3', {}, 'Ricette'), h('button', { class: 'btn small', type: 'button', onclick: () => editRecipe() }, icon('plus', 'ic small'), 'Nuova')),
    list.length
      ? h('ul', { class: 'food-list' }, list.map((r) => {
        const f = recipeFood(r);
        const per = nutrientsFor(f, f.portions[0].g);
        return h('li', {}, h('button', { type: 'button', class: 'food-row', onclick: () => editRecipe(r) },
          h('span', { class: 'fr-main' }, h('strong', {}, r.name), h('small', { class: 'muted' }, `${r.ingredients.length} ingredienti · ${f.brand.replace('ricetta · ', '')} · P ${round(per.p)} C ${round(per.c)} G ${round(per.f)} a porzione`)),
          h('span', { class: 'fr-kcal' }, Math.round(per.kcal), h('small', {}, ' kcal'))));
      }))
      : h('p', { class: 'muted small' }, 'Componi i piatti che cucini spesso (es. pasta al tonno = pasta + tonno + olio + passata): l\'app calcola le calorie a porzione e li aggiungi al diario con un tocco.'));
}

function editRecipe(recipe) {
  const isNew = !recipe;
  const r = recipe ? JSON.parse(JSON.stringify(recipe)) : { name: '', servings: 1, cookedWeight: '', ingredients: [] };
  const name = input({ value: r.name, placeholder: 'es. Pasta al tonno', autocapitalize: 'sentences' });
  const servings = input({ type: 'number', inputmode: 'numeric', min: 1, max: 30, value: r.servings });
  const cooked = input({ type: 'number', inputmode: 'numeric', min: 0, value: r.cookedWeight || '', placeholder: 'facoltativo' });
  const list = h('ul', { class: 'food-list ingredients' });
  const summary = h('div', { class: 'qty-out' });

  const draw = () => {
    r.servings = Number(servings.value) || 1;
    r.cookedWeight = Number(cooked.value) || '';
    list.replaceChildren(...(r.ingredients.length ? r.ingredients.map((ing, idx) => {
      const g = input({ type: 'number', inputmode: 'decimal', min: 0, value: ing.grams, class: 'input grams', 'aria-label': `Grammi di ${ing.food.name}` });
      const kc = h('span', { class: 'fr-kcal' }, Math.round(nutrientsFor(ing.food, ing.grams).kcal));
      g.addEventListener('input', () => { ing.grams = Number(g.value) || 0; kc.textContent = Math.round(nutrientsFor(ing.food, ing.grams).kcal); drawSummary(); });
      return h('li', { class: 'ing-row' },
        h('span', { class: 'fr-main' }, h('strong', {}, ing.food.name), ing.food.brand ? h('small', { class: 'muted' }, ing.food.brand) : null),
        g, h('span', { class: 'muted small' }, 'g'), kc,
        h('button', { class: 'icon-btn small', type: 'button', 'aria-label': `Togli ${ing.food.name}`, onclick: () => { r.ingredients.splice(idx, 1); draw(); } }, icon('x')));
    }) : [h('li', { class: 'muted small pad' }, 'Nessun ingrediente.')]));
    drawSummary();
  };
  const drawSummary = () => {
    if (!r.ingredients.length) { summary.replaceChildren(); return; }
    const f = recipeFood(r);
    const per = nutrientsFor(f, f.portions[0].g);
    summary.replaceChildren(
      h('div', { class: 'stat big' }, h('strong', {}, Math.round(per.kcal)), h('span', {}, 'kcal a porzione')),
      h('div', { class: 'stat' }, h('strong', {}, round(per.p)), h('span', {}, 'proteine g')),
      h('div', { class: 'stat' }, h('strong', {}, round(per.c)), h('span', {}, 'carbo g')),
      h('div', { class: 'stat' }, h('strong', {}, round(per.f)), h('span', {}, 'grassi g')));
  };
  servings.addEventListener('input', draw);
  cooked.addEventListener('input', draw);
  draw();

  const addIng = () => addFood(undefined, undefined, {
    title: 'Aggiungi ingrediente',
    onPick: (food) => { r.ingredients.push({ food: { ...food }, grams: food.portions?.[0]?.g || 100 }); draw(); },
  });

  const valid = () => {
    if (!name.value.trim()) { toast('Dai un nome alla ricetta'); return false; }
    if (!r.ingredients.length) { toast('Aggiungi almeno un ingrediente'); return false; }
    return true;
  };
  const persist = () => {
    const data = { name: name.value.trim(), servings: Number(servings.value) || 1, cookedWeight: Number(cooked.value) || '', ingredients: r.ingredients };
    let saved;
    update((s) => {
      if (isNew) { saved = { id: uid(), ...data }; s.diet.recipes.push(saved); } else { saved = Object.assign(s.diet.recipes.find((x) => x.id === recipe.id), data); }
    });
    return saved;
  };

  openSheet(isNew ? 'Nuova ricetta' : r.name, h('div', { class: 'form' },
    field('Nome', name),
    row(field('Porzioni', servings), field('Peso finale cotto (g)', cooked, 'Se lo pesi: rende il calcolo per grammo più preciso')),
    h('h4', {}, 'Ingredienti (peso crudo)'),
    list,
    h('button', { class: 'btn block', type: 'button', onclick: addIng }, icon('plus', 'ic small'), 'Aggiungi ingrediente'),
    summary), {
    wide: true,
    actions: (close) => [
      !isNew && h('button', { class: 'btn danger ghost', type: 'button', onclick: async () => {
        if (await confirmSheet(`Eliminare la ricetta "${recipe.name}"?`)) { update((s) => { s.diet.recipes = s.diet.recipes.filter((x) => x.id !== recipe.id); }); close(); }
      } }, icon('trash', 'ic small')),
      h('button', { class: 'btn', type: 'button', onclick: () => {
        if (!valid()) return;
        const saved = persist();
        close();
        setTimeout(() => quantitySheet(recipeFood(saved), { meal: defaultMeal(), date: ui.date }), 230);
      } }, 'Al diario'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => { if (!valid()) return; persist(); toast('Ricetta salvata'); close(); } }, 'Salva'),
    ],
  });
}
