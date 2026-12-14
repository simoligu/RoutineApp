// Libretto: tutti gli esami del corso di laurea, CFU, medie, base di laurea e simulatore.
import { get, update } from '../store.js';
import { h, uid, todayISO, fmtDate, round, colorFor } from '../util.js';
import { icon, openSheet, field, row, input, select, toast, confirmSheet, emptyState } from '../ui.js';

const ui = { target: '' };

const cfuOf = (i) => Number(i.cfu) || 0;
const isPassed = (i) => (i.pass === 'grade' && Number(i.grade) >= 18) || i.pass === 'idoneo';

export function libStats() {
  const L = get().libretto;
  const lodeV = Number(L.lode) || 30;
  const val = (i) => (Number(i.grade) === 30 && i.lode ? lodeV : Number(i.grade));
  const graded = L.items.filter((i) => i.pass === 'grade' && Number(i.grade) >= 18);
  const passed = L.items.filter(isPassed);
  const todo = L.items.filter((i) => !isPassed(i));
  const cfuDone = passed.reduce((s, i) => s + cfuOf(i), 0);
  const cfuGraded = graded.reduce((s, i) => s + cfuOf(i), 0);
  const sumW = graded.reduce((s, i) => s + val(i) * cfuOf(i), 0);
  const weighted = cfuGraded ? sumW / cfuGraded : null;
  const avg = graded.length ? graded.reduce((s, i) => s + val(i), 0) / graded.length : null;
  return {
    total: Number(L.cfuTotal) || 0, cfuDone, cfuGraded, sumW, weighted, avg, graded, passed, todo,
    cfuTodo: todo.reduce((s, i) => s + cfuOf(i), 0),
    base: weighted != null ? (weighted * 110) / 30 : null,
  };
}

/** Media necessaria negli esami che mancano per arrivare a `target`. */
function needed(st, target) {
  const R = st.cfuTodo || Math.max(st.total - st.cfuDone, 0);
  if (!R) return null;
  return { cfu: R, avg: (target * (st.cfuGraded + R) - st.sumW) / R };
}

export function statsRow(st = libStats(), onclick) {
  if (!st.passed.length) return null;
  return h('button', { type: 'button', class: 'stats as-button', onclick },
    h('div', { class: 'stat' }, h('strong', {}, `${st.cfuDone}${st.total ? '/' + st.total : ''}`), h('span', {}, 'CFU')),
    h('div', { class: 'stat' }, h('strong', {}, st.weighted != null ? round(st.weighted, 2) : '–'), h('span', {}, 'media ponderata')),
    h('div', { class: 'stat' }, h('strong', {}, st.base != null ? round(st.base, 1) : '–'), h('span', {}, 'base di laurea')));
}

export function render() {
  const L = get().libretto;
  const st = libStats();
  const pct = st.total ? Math.min((st.cfuDone / st.total) * 100, 100) : 0;

  const targetIn = input({ type: 'number', inputmode: 'decimal', min: 18, max: 30, step: 0.1, value: ui.target, placeholder: 'es. 27' });
  const out = h('p', { class: 'hint-box' });
  const calc = () => {
    ui.target = targetIn.value;
    const t = Number(targetIn.value);
    if (!(t >= 18 && t <= 30)) { out.textContent = 'Scrivi la media che vorresti raggiungere (18–30).'; out.classList.remove('warn'); return; }
    const n = needed(st, t);
    if (!n) { out.textContent = 'Aggiungi gli esami ancora da sostenere (o i CFU totali) per fare il calcolo.'; return; }
    const lodeV = Number(L.lode) || 30;
    out.classList.toggle('warn', n.avg > 30);
    out.textContent = n.avg <= 18
      ? `Media ${t} già al sicuro: anche con 18 nei restanti ${n.cfu} CFU ci arrivi.`
      : n.avg > lodeV
        ? `Con i restanti ${n.cfu} CFU non si arriva più a ${t}: servirebbe ${round(n.avg, 2)} di media.`
        : `Ti serve in media ${round(n.avg, 2)} nei restanti ${n.cfu} CFU (base di laurea ≈ ${round((t * 110) / 30, 1)}).`;
    if (!st.cfuTodo) out.textContent += ' Stima su tutti i CFU mancanti, tesi compresa: aggiungi gli esami da sostenere per un calcolo preciso.';
  };
  targetIn.addEventListener('input', calc);
  calc();

  const years = [...new Set(L.items.map((i) => Number(i.year) || 1))].sort((a, b) => a - b);
  const item = (i) => {
    const passed = isPassed(i);
    return h('button', { type: 'button', class: 'lib-item' + (passed ? ' passed' : ''), style: { '--c': colorFor(i.name) }, onclick: () => editLibItem(i) },
      h('span', { class: 'lib-grade' }, i.pass === 'grade' && i.grade ? `${i.grade}${i.lode ? 'L' : ''}` : i.pass === 'idoneo' ? 'Id.' : '—'),
      h('span', { class: 'lib-main' }, h('strong', {}, i.name), h('small', { class: 'muted' }, [`${cfuOf(i)} CFU`, passed && i.date ? fmtDate(i.date, { day: 'numeric', month: 'short', year: 'numeric' }) : passed ? '' : 'da sostenere'].filter(Boolean).join(' · '))),
      passed ? icon('check', 'ic ok') : null);
  };

  return h('div', {},
    h('section', { class: 'card' },
      h('div', { class: 'card-head' }, h('h3', {}, 'Carriera'), h('button', { class: 'icon-btn small', type: 'button', 'aria-label': 'Impostazioni libretto', onclick: editLibSettings }, icon('settings'))),
      h('div', { class: 'macro-top' }, h('span', {}, `${st.cfuDone} CFU su ${st.total}`), h('span', { class: 'muted' }, `${round(pct)}%`)),
      h('div', { class: 'track big' }, h('div', { class: 'fill', style: { width: pct + '%', background: 'var(--accent)' } })),
      h('div', { class: 'stats' },
        h('div', { class: 'stat' }, h('strong', {}, st.weighted != null ? round(st.weighted, 2) : '–'), h('span', {}, 'media ponderata')),
        h('div', { class: 'stat' }, h('strong', {}, st.avg != null ? round(st.avg, 2) : '–'), h('span', {}, 'media aritmetica')),
        h('div', { class: 'stat' }, h('strong', {}, st.base != null ? round(st.base, 1) : '–'), h('span', {}, 'base di laurea')),
        h('div', { class: 'stat' }, h('strong', {}, `${st.passed.length}/${L.items.length}`), h('span', {}, 'esami')))),
    h('section', { class: 'card' },
      h('h3', {}, 'Simulatore'),
      field('Media che vuoi raggiungere', targetIn),
      out),
    !L.items.length
      ? emptyState('Inserisci tutti gli esami del tuo piano di studi, anche quelli da sostenere: così vedi CFU mancanti e il voto che ti serve.', h('button', { class: 'btn primary', type: 'button', onclick: () => editLibItem() }, icon('plus', 'ic small'), 'Aggiungi esame'))
      : years.map((y) => [
        h('h3', { class: 'section-title' }, `${y}° anno`),
        h('div', { class: 'list' }, L.items.filter((i) => (Number(i.year) || 1) === y).sort((a, b) => Number(isPassed(b)) - Number(isPassed(a)) || a.name.localeCompare(b.name)).map(item))]),
    h('p', { class: 'muted small' }, 'La base di laurea è la media ponderata × 110 / 30. Alcuni atenei calcolano diversamente lode e bonus: controlla il regolamento del tuo corso.'));
}

export function editLibItem(item) {
  const isNew = !item;
  const i = item || { name: '', cfu: 6, year: 1, pass: '', grade: '', lode: false, date: '' };
  const courses = [...new Set([...get().lessons.map((l) => l.course), ...get().exams.map((e) => e.course)])].filter(Boolean);
  const listId = 'lib-' + uid();
  const name = input({ value: i.name, placeholder: 'es. Automata', list: listId, autocapitalize: 'sentences' });
  const cfu = input({ type: 'number', inputmode: 'numeric', min: 0, max: 60, value: i.cfu });
  const year = select([1, 2, 3, 4, 5, 6].map((n) => [n, `${n}° anno`]), i.year || 1);
  const pass = select([['', 'Da sostenere'], ['grade', 'Superato con voto'], ['idoneo', 'Idoneità (senza voto)']], i.pass || '');
  const grade = select(Array.from({ length: 13 }, (_, k) => [18 + k, String(18 + k)]), i.grade || 30);
  const lode = h('input', { type: 'checkbox', checked: !!i.lode });
  const date = input({ type: 'date', value: i.date || todayISO() });
  const gradeRow = row(field('Voto', grade), h('label', { class: 'check lode' }, lode, h('span', {}, 'Lode')));
  const dateField = field('Data', date);
  const sync = () => {
    gradeRow.hidden = pass.value !== 'grade';
    dateField.hidden = !pass.value;
    lode.disabled = grade.value !== '30';
    if (lode.disabled) lode.checked = false;
  };
  pass.onchange = sync; grade.onchange = sync; sync();

  openSheet(isNew ? 'Esame nel libretto' : i.name, h('div', { class: 'form' },
    field('Insegnamento', h('div', {}, name, h('datalist', { id: listId }, courses.map((c) => h('option', { value: c }))))),
    row(field('CFU', cfu), field('Anno', year)),
    field('Stato', pass),
    gradeRow,
    dateField), {
    actions: (close) => [
      !isNew && h('button', { class: 'btn danger ghost', type: 'button', onclick: async () => {
        if (await confirmSheet(`Togliere ${i.name} dal libretto?`)) { update((s) => { s.libretto.items = s.libretto.items.filter((x) => x.id !== i.id); }); close(); }
      } }, icon('trash', 'ic small'), 'Elimina'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => {
        if (!name.value.trim()) return toast("Inserisci il nome dell'esame");
        const data = {
          name: name.value.trim(), cfu: Number(cfu.value) || 0, year: Number(year.value), pass: pass.value,
          grade: pass.value === 'grade' ? Number(grade.value) : '', lode: pass.value === 'grade' && lode.checked, date: pass.value ? date.value : '',
        };
        update((s) => { if (isNew) s.libretto.items.push({ id: uid(), ...data }); else Object.assign(s.libretto.items.find((x) => x.id === i.id), data); });
        toast('Libretto aggiornato');
        close();
      } }, 'Salva'),
    ],
  });
}

function editLibSettings() {
  const L = get().libretto;
  const total = input({ type: 'number', inputmode: 'numeric', min: 1, max: 400, value: L.cfuTotal });
  const lode = select([[30, '30 (nessun bonus)'], [31, '31'], [32, '32'], [33, '33']], L.lode || 30);
  openSheet('Impostazioni libretto', h('div', { class: 'form' },
    field('CFU totali del corso', total, 'Laurea magistrale: 120 · Triennale: 180 · Ciclo unico: 300/360'),
    field('Valore della lode nella media', lode, 'Dipende dal regolamento del tuo ateneo')), {
    actions: (close) => [h('button', { class: 'btn primary', type: 'button', onclick: () => {
      update((s) => { s.libretto.cfuTotal = Number(total.value) || 120; s.libretto.lode = Number(lode.value); });
      close();
    } }, 'Salva')],
  });
}

/** Quando inserisci il voto di un appello, aggiorna anche il libretto. */
export function syncFromExam(e) {
  const m = String(e.grade || '').trim().match(/^(\d{2})\s*(l|e lode)?$/i);
  const idoneo = /^idone/i.test(String(e.grade || '').trim());
  if (!m && !idoneo) return;
  update((s) => {
    let it = s.libretto.items.find((x) => x.name.trim().toLowerCase() === e.course.trim().toLowerCase());
    if (!it) { it = { id: uid(), name: e.course, cfu: Number(e.cfu) || 0, year: 1 }; s.libretto.items.push(it); }
    if (!it.cfu && e.cfu) it.cfu = Number(e.cfu);
    it.pass = m ? 'grade' : 'idoneo';
    it.grade = m ? Number(m[1]) : '';
    it.lode = !!(m && m[2] && Number(m[1]) === 30);
    it.date = e.date;
  });
}
