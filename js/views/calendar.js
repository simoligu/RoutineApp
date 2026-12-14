// Calendario: vista mese (con agenda del giorno) e vista settimana (griglia oraria).
import { get } from '../store.js';
import { h, iso, parse, addDays, todayISO, startOfWeek, WD_SHORT, MONTHS, fmtDate, t2m, wd } from '../util.js';
import { icon } from '../ui.js';
import { itemsFor, weekDays } from '../agenda.js';
import { agendaList, addMenu, openItem, editGym } from '../editors.js';

const ui = { mode: 'month', selected: todayISO(), cursor: todayISO() };

export function selectDate(d) { ui.selected = d; ui.cursor = d; }

export function render(rerender) {
  const head = h('div', { class: 'cal-toolbar' },
    h('div', { class: 'seg' },
      h('button', { type: 'button', class: ui.mode === 'month' ? 'on' : '', onclick: () => { ui.mode = 'month'; rerender(); } }, 'Mese'),
      h('button', { type: 'button', class: ui.mode === 'week' ? 'on' : '', onclick: () => { ui.mode = 'week'; rerender(); } }, 'Settimana')),
    h('button', { class: 'btn small ghost', type: 'button', onclick: () => { selectDate(todayISO()); rerender(); } }, 'Oggi'));

  return {
    title: 'Calendario',
    action: { icon: 'plus', label: 'Aggiungi', onclick: () => addMenu(ui.selected) },
    el: h('div', { class: 'view-calendar' }, head, ui.mode === 'month' ? month(rerender) : week(rerender)),
  };
}

function month(rerender) {
  const c = parse(ui.cursor);
  const first = new Date(c.getFullYear(), c.getMonth(), 1);
  const start = startOfWeek(first);
  const today = todayISO();
  const move = (n) => { const d = new Date(c.getFullYear(), c.getMonth() + n, 1); ui.cursor = iso(d); rerender(); };

  const grid = h('div', { class: 'month-grid' }, WD_SHORT.map((d) => h('div', { class: 'mg-wd' }, d)));
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i);
    const ds = iso(d);
    if (i >= 35 && d.getMonth() !== c.getMonth()) break;
    const items = itemsFor(ds);
    const types = [...new Set(items.map((x) => (x.type === 'lesson' ? 'lesson' : x.type)))];
    const cell = h('button', {
      type: 'button',
      class: ['mg-day', d.getMonth() !== c.getMonth() && 'out', ds === today && 'today', ds === ui.selected && 'sel', items.some((x) => x.type === 'exam') && 'has-exam'].filter(Boolean).join(' '),
      'aria-label': fmtDate(ds) + (items.length ? `, ${items.length} elementi` : ''),
      onclick: () => { ui.selected = ds; if (d.getMonth() !== c.getMonth()) ui.cursor = ds; rerender(); },
    }, h('span', { class: 'num' }, d.getDate()), h('span', { class: 'dots' }, types.slice(0, 4).map((t) => h('i', { class: 'dot-' + t }))));
    grid.append(cell);
  }

  const items = itemsFor(ui.selected);
  return h('div', {},
    h('div', { class: 'cal-nav' },
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Mese precedente', onclick: () => move(-1), html: '' }, icon('left')),
      h('h3', {}, `${MONTHS[c.getMonth()]} ${c.getFullYear()}`),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Mese successivo', onclick: () => move(1) }, icon('right'))),
    grid,
    h('div', { class: 'legend' }, [['lesson', 'Lezioni'], ['exam', 'Esami'], ['event', 'Impegni'], ['gym', 'Palestra']].map(([t, l]) => h('span', {}, h('i', { class: 'dot-' + t }), l))),
    h('section', { class: 'card' },
      h('div', { class: 'card-head' }, h('h3', {}, fmtDate(ui.selected)),
        h('button', { class: 'btn small', type: 'button', onclick: () => addMenu(ui.selected) }, icon('plus', 'ic small'), 'Aggiungi')),
      agendaList(ui.selected, items)));
}

function week(rerender) {
  const days = weekDays(parse(ui.cursor));
  const s = get().settings;
  const from = Math.floor(t2m(s.dayStart || '07:00') / 60);
  const to = Math.ceil(t2m(s.dayEnd || '23:00') / 60);
  const HOUR = 44; // px per ora
  const today = todayISO();
  const move = (n) => { ui.cursor = iso(addDays(parse(ui.cursor), 7 * n)); ui.selected = ui.cursor; rerender(); };
  const a = parse(days[0]); const b = parse(days[6]);
  const title = a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${MONTHS[b.getMonth()]}` : `${a.getDate()} ${MONTHS[a.getMonth()].slice(0, 3)} – ${b.getDate()} ${MONTHS[b.getMonth()].slice(0, 3)}`;

  const hoursCol = h('div', { class: 'wk-hours' }, Array.from({ length: to - from }, (_, i) => h('div', { style: { height: HOUR + 'px' } }, `${from + i}`)));
  const cols = days.map((ds) => {
    const items = itemsFor(ds);
    const allDay = items.filter((i) => i.allDay);
    const timed = layout(items.filter((i) => !i.allDay && i.start));
    const col = h('div', { class: 'wk-col' + (ds === today ? ' today' : ''), style: { height: (to - from) * HOUR + 'px' } });
    col.ondblclick = (ev) => { if (ev.target === col) editGym(null, ds); };
    for (const it of timed) {
      const top = ((t2m(it.start) - from * 60) / 60) * HOUR;
      const height = Math.max(((t2m(it.end) - t2m(it.start)) / 60) * HOUR, 18);
      const blk = h('button', {
        type: 'button', class: 'wk-blk type-' + it.type + (it.done ? ' done' : ''),
        style: { top: top + 'px', height: height + 'px', '--c': it.color, left: `calc(${(it.col / it.cols) * 100}% + 1px)`, width: `calc(${100 / it.cols}% - 2px)` },
        title: `${it.title} ${it.start}–${it.end}`,
        onclick: () => openItem(it, ds),
      }, h('strong', {}, it.title), height > 30 ? h('span', {}, `${it.start}`) : null);
      col.append(blk);
    }
    return { ds, col, allDay };
  });

  return h('div', {},
    h('div', { class: 'cal-nav' },
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Settimana precedente', onclick: () => move(-1) }, icon('left')),
      h('h3', {}, title),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Settimana successiva', onclick: () => move(1) }, icon('right'))),
    h('div', { class: 'wk' },
      h('div', { class: 'wk-head' }, h('div'), cols.map(({ ds, allDay }) => h('div', { class: 'wk-dh' + (ds === today ? ' today' : '') },
        h('span', {}, WD_SHORT[wd(parse(ds)) - 1]), h('strong', {}, parse(ds).getDate()),
        allDay.map((it) => h('button', { type: 'button', class: 'wk-allday', style: { '--c': it.color }, onclick: () => openItem(it, ds) }, it.title))))),
      h('div', { class: 'wk-body' }, hoursCol, cols.map((c) => c.col))),
    h('p', { class: 'muted small center' }, 'Tocca un blocco per modificarlo. Usa + per aggiungere.'));
}

/** Affianca gli elementi che si sovrappongono. */
function layout(items) {
  const sorted = items.map((i) => ({ ...i })).sort((a, b) => t2m(a.start) - t2m(b.start));
  let group = []; let groupEnd = -1;
  const flush = () => {
    const colsEnd = [];
    for (const it of group) {
      let c = colsEnd.findIndex((e) => e <= t2m(it.start));
      if (c === -1) { c = colsEnd.length; colsEnd.push(0); }
      colsEnd[c] = t2m(it.end);
      it.col = c;
    }
    group.forEach((it) => { it.cols = colsEnd.length; });
    group = [];
  };
  for (const it of sorted) {
    if (t2m(it.start) >= groupEnd) { flush(); groupEnd = -1; }
    group.push(it);
    groupEnd = Math.max(groupEnd, t2m(it.end));
  }
  flush();
  return sorted;
}
