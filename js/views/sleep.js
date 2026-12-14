// Sonno: registro notte per notte, media, e a che ora andare a letto in base agli impegni di domani.
import { get, update } from '../store.js';
import { h, todayISO, addDaysISO, parse, t2m, m2t, round, fmtDate } from '../util.js';
import { openSheet, field, row, input, select, toast } from '../ui.js';
import { itemsFor } from '../agenda.js';

const QUALITY = ['', 'Pessimo', 'Scarso', 'Discreto', 'Buono', 'Ottimo'];

/** Minuti dormiti (gestisce il passaggio dalla mezzanotte). */
export const sleptMin = (e) => (e && e.bed && e.wake ? ((t2m(e.wake) - t2m(e.bed) + 1440) % 1440) || 1440 : 0);
export const fmtH = (m) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;

function average(days = 7) {
  const L = get().sleep.log;
  const vals = Array.from({ length: days }, (_, i) => sleptMin(L[addDaysISO(todayISO(), -i)])).filter(Boolean);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
}

/** Ora consigliata per andare a letto stasera, in base al primo impegno di domani. */
export function bedtimeTonight() {
  const s = get().sleep;
  const first = itemsFor(addDaysISO(todayISO(), 1)).find((i) => !i.allDay && i.start);
  if (!first) return null;
  const wake = t2m(first.start) - Number(s.prep || 0);
  const bed = (wake - Number(s.target || 8) * 60 + 1440 * 2) % 1440;
  return { first, wake: m2t((wake + 1440) % 1440), bed: m2t(bed) };
}

export function sleepCard() {
  const today = todayISO();
  const s = get().sleep;
  const last = s.log[today];
  const hr = new Date().getHours();
  const avg = average(7);
  const target = Number(s.target || 8) * 60;
  const bt = hr >= 17 ? bedtimeTonight() : null;

  let main;
  if (last) {
    const m = sleptMin(last);
    main = h('div', {}, h('span', { class: 'eyebrow' }, 'Stanotte'), h('strong', { class: 'sleep-big' }, fmtH(m)),
      h('span', { class: 'muted small' }, `${last.bed} → ${last.wake}${last.quality ? ' · ' + QUALITY[last.quality].toLowerCase() : ''}`));
  } else {
    main = h('div', {}, h('span', { class: 'eyebrow' }, 'Sonno'), h('strong', {}, 'Com\'è andata stanotte?'));
  }

  return h('section', { class: 'card sleep-card' },
    h('div', { class: 'card-head' }, main,
      h('button', { class: 'btn small' + (last ? '' : ' primary'), type: 'button', onclick: () => openSleep() }, last ? 'Dettagli' : 'Registra')),
    avg ? h('p', { class: 'muted small' }, `Media ultimi 7 giorni: ${fmtH(Math.round(avg))}`, avg < target - 30 ? ' · sotto il tuo obiettivo' : '') : null,
    bt ? h('p', { class: 'hint-box' }, `Domani alle ${bt.first.start} hai ${bt.first.title}: sveglia alle ${bt.wake}, a letto entro le ${bt.bed} per dormire ${s.target} ore.`) : null);
}

export function openSleep(dateStr = todayISO()) {
  const s = get().sleep;
  const e = s.log[dateStr] || {};
  const date = input({ type: 'date', value: dateStr });
  const bed = input({ type: 'time', value: e.bed || '23:30', step: 300 });
  const wake = input({ type: 'time', value: e.wake || '07:30', step: 300 });
  let quality = e.quality || 0;
  const q = h('div', { class: 'quality' }, [1, 2, 3, 4, 5].map((n) => h('button', {
    type: 'button', class: 'qbtn' + (quality === n ? ' on' : ''), title: QUALITY[n], 'aria-label': QUALITY[n],
    onclick: (ev) => { quality = n; q.querySelectorAll('.qbtn').forEach((b) => b.classList.toggle('on', b === ev.currentTarget)); },
  }, String(n))));
  const total = h('p', { class: 'center' });
  const drawTotal = () => { total.replaceChildren('Hai dormito ', h('strong', {}, fmtH(sleptMin({ bed: bed.value, wake: wake.value })))); };
  bed.addEventListener('input', drawTotal); wake.addEventListener('input', drawTotal); drawTotal();
  date.addEventListener('change', () => {
    const x = get().sleep.log[date.value];
    if (x) { bed.value = x.bed; wake.value = x.wake; quality = x.quality || 0; q.querySelectorAll('.qbtn').forEach((b, i) => b.classList.toggle('on', i + 1 === quality)); drawTotal(); }
  });

  // grafico ultime 2 settimane
  const days = Array.from({ length: 14 }, (_, i) => { const ds = addDaysISO(todayISO(), i - 13); return { ds, m: sleptMin(s.log[ds]) }; });
  const maxM = Math.max(...days.map((d) => d.m), Number(s.target) * 60 + 60, 1);
  const chart = h('div', { class: 'bars sleep-bars', style: { '--t': (Number(s.target) * 60) / maxM } },
    h('div', { class: 'target-line' }),
    days.map((d) => h('div', { class: 'bar-col' },
      h('div', { class: 'bar-track' }, h('div', { class: 'bar-fill' + (d.m && d.m < Number(s.target) * 60 - 30 ? ' low' : ''), style: { height: (d.m / maxM) * 100 + '%' } })),
      h('strong', {}, d.m ? round(d.m / 60, 1) : '–'),
      h('span', {}, parse(d.ds).getDate()))));

  const target = select([6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5].map((n) => [n, `${String(n).replace('.', ',')} ore`]), s.target);
  const prep = select([[30, '30 min'], [45, '45 min'], [60, '1 ora'], [75, '1 ora e 15'], [90, '1 ora e 30'], [120, '2 ore']], s.prep);

  openSheet('Sonno', h('div', { class: 'form' },
    field('Notte che finisce il', date, 'Il giorno in cui ti sei svegliato'),
    row(field('A letto alle', bed), field('Sveglia alle', wake)),
    total,
    field('Qualità (1 = pessima, 5 = ottima)', q),
    h('h4', {}, 'Ultime 2 settimane (ore)'),
    chart,
    average(7) ? h('p', { class: 'muted small' }, `Media 7 giorni: ${fmtH(Math.round(average(7)))} · 14 giorni: ${fmtH(Math.round(average(14)))}`) : null,
    h('h4', {}, 'Obiettivo'),
    row(field('Ore di sonno', target), field('Tempo per prepararti', prep, 'Prima del primo impegno'))), {
    actions: (close) => [h('button', { class: 'btn primary', type: 'button', onclick: () => {
      if (!date.value) return toast('Scegli la data');
      update((st) => {
        st.sleep.log[date.value] = { bed: bed.value, wake: wake.value, quality };
        st.sleep.target = Number(target.value);
        st.sleep.prep = Number(prep.value);
      });
      toast(`Sonno del ${fmtDate(date.value, { day: 'numeric', month: 'short' })} salvato`);
      close();
    } }, 'Salva')],
  });
}

