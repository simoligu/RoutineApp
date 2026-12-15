// Componenti di interfaccia riutilizzabili: icone, pannelli a scomparsa, toast, campi.
import { h } from './util.js';

const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;

export const ICONS = {
  home: svg('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>'),
  calendar: svg('<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>'),
  book: svg('<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20v-3"/><path d="M8 7h8"/>'),
  gym: svg('<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>'),
  food: svg('<path d="M12 7c-2-3-7-2.5-7 2.5 0 5 3.5 11.5 7 11.5s7-6.5 7-11.5C19 4.5 14 4 12 7z"/><path d="M12 7c0-2 1-3.5 3-4.5"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  left: svg('<path d="m15 18-6-6 6-6"/>'),
  right: svg('<path d="m9 18 6-6-6-6"/>'),
  trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  edit: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
  settings: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  barcode: svg('<path d="M4 6v12M7 6v12M11 6v12M14 6v12M17 6v12M20 6v12"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  pin: svg('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  repeat: svg('<path d="M17 2.5 20.5 6 17 9.5"/><path d="M3.5 11V9.5A3.5 3.5 0 0 1 7 6h13.5M7 21.5 3.5 18 7 14.5"/><path d="M20.5 13v1.5A3.5 3.5 0 0 1 17 18H3.5"/>'),
  upload: svg('<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 14v6h14v-6"/>'),
  scale: svg('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 9a5 5 0 0 1 8 0l-3 3"/>'),
};

export const icon = (name, cls = 'ic') => h('span', { class: cls, html: ICONS[name] });

/** Pannello dal basso. `actions` può essere una funzione (close) => [bottoni]. */
export function openSheet(title, body, { actions, onClose, wide } = {}) {
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    backdrop.classList.remove('open');
    document.removeEventListener('keydown', onKey);
    setTimeout(() => backdrop.remove(), 220);
    onClose?.();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const acts = typeof actions === 'function' ? actions(close) : actions;
  const sheet = h('div', { class: 'sheet' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'sheet-head' },
      h('h2', {}, title),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Chiudi', onclick: close, html: ICONS.x })),
    h('div', { class: 'sheet-body' }, body),
    acts && acts.length ? h('div', { class: 'sheet-actions' }, acts) : null,
  );
  const backdrop = h('div', { class: 'sheet-backdrop' }, sheet);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  document.addEventListener('keydown', onKey);
  document.body.append(backdrop);
  requestAnimationFrame(() => backdrop.classList.add('open'));
  const first = sheet.querySelector('.sheet-body input:not([type=checkbox]), .sheet-body select, .sheet-body textarea');
  if (first && matchMedia('(pointer:fine)').matches) setTimeout(() => first.focus(), 50);
  return { close, sheet };
}

export function confirmSheet(message, okLabel = 'Elimina', danger = true) {
  return new Promise((resolve) => {
    let answered = false;
    openSheet('Conferma', h('p', { class: 'muted' }, message), {
      onClose: () => { if (!answered) resolve(false); },
      actions: (close) => [
        h('button', { class: 'btn ghost', type: 'button', onclick: close }, 'Annulla'),
        h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), type: 'button', onclick: () => { answered = true; resolve(true); close(); } }, okLabel),
      ],
    });
  });
}

let toastTimer;
export function toast(msg) {
  let el = document.querySelector('.toast');
  if (!el) { el = h('div', { class: 'toast', role: 'status' }); document.body.append(el); }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

/** Campo con etichetta. */
export const field = (label, control, hint) => h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), control, hint ? h('span', { class: 'field-hint' }, hint) : null);

export const row = (...children) => h('div', { class: 'row' }, ...children);

export function input(attrs = {}) { return h('input', { class: 'input', ...attrs }); }

export function select(options, value, attrs = {}) {
  return h('select', { class: 'input', ...attrs, value: String(value) },
    options.map(([v, l]) => h('option', { value: String(v) }, l)));
}

export function textarea(attrs = {}) { return h('textarea', { class: 'input', rows: 2, ...attrs }); }

/** Selettore a pillole per i giorni della settimana (multi-selezione). */
export function weekdayPicker(selected = [], { single = false } = {}) {
  const names = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];
  const set = new Set(selected);
  const wrap = h('div', { class: 'wd-picker', role: 'group' });
  names.forEach((n, i) => {
    const d = i + 1;
    const b = h('button', { type: 'button', class: 'wd' + (set.has(d) ? ' on' : ''), 'aria-pressed': String(set.has(d)) }, n);
    b.onclick = () => {
      if (single) { set.clear(); wrap.querySelectorAll('.wd').forEach((x) => { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); }); }
      if (set.has(d)) set.delete(d); else set.add(d);
      b.classList.toggle('on', set.has(d));
      b.setAttribute('aria-pressed', String(set.has(d)));
    };
    wrap.append(b);
  });
  wrap.getValue = () => [...set].sort();
  return wrap;
}

export function emptyState(text, action) {
  return h('div', { class: 'empty' }, h('p', {}, text), action || null);
}

/** Anello di progresso SVG. */
export function ring(value, max, { size = 120, stroke = 11, color = 'var(--accent)', label = '', sub = '' } = {}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = max > 0 ? Math.min(value / max, 1) : 0;
  const over = max > 0 && value > max;
  return h('div', { class: 'ring', style: { width: size + 'px', height: size + 'px' } },
    h('div', { html: `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--track)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${over ? 'var(--danger)' : color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>` }),
    h('div', { class: 'ring-label' }, h('strong', {}, label), h('span', {}, sub)));
}

/**
 * Grafico a linee semplice in SVG.
 * series: [{ points: [{ d: 'YYYY-MM-DD', v: numero }], color, dots, width, dash }]
 */
export function lineChart(series, { height = 170, target, unit = '' } = {}) {
  const pts = series.flatMap((s) => s.points);
  if (!pts.length) return h('p', { class: 'muted small pad' }, 'Ancora nessun dato.');
  const W = 340; const H = height; const L = 38; const R = 10; const T = 10; const B = 24;
  const day = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000;
  const xs = pts.map((p) => day(p.d));
  let x0 = Math.min(...xs); let x1 = Math.max(...xs);
  if (x0 === x1) { x0 -= 1; x1 += 1; }
  const vals = pts.map((p) => p.v).concat(target != null && target !== '' ? [Number(target)] : []);
  let y0 = Math.min(...vals); let y1 = Math.max(...vals);
  const padY = Math.max((y1 - y0) * 0.12, 0.5);
  y0 -= padY; y1 += padY;
  const X = (d) => L + ((day(d) - x0) / (x1 - x0)) * (W - L - R);
  const Y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const fmt = (v) => (Math.abs(y1 - y0) < 10 ? (Math.round(v * 10) / 10) : Math.round(v)).toString().replace('.', ',');
  const lbl = (d) => `${+d.slice(8, 10)}/${+d.slice(5, 7)}`;
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafico">`;
  for (let i = 0; i <= 3; i++) {
    const v = y0 + ((y1 - y0) * i) / 3;
    svg += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="10" fill="var(--muted)">${fmt(v)}${unit}</text>`;
  }
  if (target != null && target !== '') svg += `<line x1="${L}" x2="${W - R}" y1="${Y(Number(target))}" y2="${Y(Number(target))}" stroke="var(--ok)" stroke-width="1.5" stroke-dasharray="5 4"/>`;
  const dates = [...new Set(pts.map((p) => p.d))].sort();
  svg += `<text x="${L}" y="${H - 6}" font-size="10" fill="var(--muted)">${lbl(dates[0])}</text>`;
  if (dates.length > 1) svg += `<text x="${W - R}" y="${H - 6}" text-anchor="end" font-size="10" fill="var(--muted)">${lbl(dates[dates.length - 1])}</text>`;
  for (const s of series) {
    const ps = [...s.points].sort((a, b) => a.d.localeCompare(b.d));
    if (!ps.length) continue;
    const c = s.color || 'var(--accent)';
    if (ps.length > 1) svg += `<polyline fill="none" stroke="${c}" stroke-width="${s.width || 2.5}" stroke-linejoin="round" stroke-linecap="round" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''} points="${ps.map((p) => `${X(p.d).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ')}"/>`;
    if (s.dots !== false) for (const p of ps) svg += `<circle cx="${X(p.d).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="3" fill="var(--card)" stroke="${c}" stroke-width="2"/>`;
  }
  return h('div', { class: 'linechart', html: svg + '</svg>' });
}
