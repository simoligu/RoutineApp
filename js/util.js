// Piccole utility condivise: creazione DOM, date, orari, colori.

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  let value;
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') {
      for (const [p, val] of Object.entries(v)) {
        if (p.startsWith('--')) el.style.setProperty(p, val);
        else el.style[p] = val;
      }
    }
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'value') value = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (typeof v === 'boolean') el[k] = v;
    else el.setAttribute(k, v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : String(c));
  }
  if (value !== undefined) el.value = value;
  return el;
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---- Date (stringhe "YYYY-MM-DD" in ora locale) ----
export const pad = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const addDaysISO = (s, n) => iso(addDays(parse(s), n));
export const todayISO = () => iso(new Date());
/** 1 = lunedì … 7 = domenica */
export const wd = (d) => ((d.getDay() + 6) % 7) + 1;
export const startOfWeek = (d) => addDays(d, 1 - wd(d));
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);

export const WD_SHORT = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
export const WD_LONG = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
export const MONTHS = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];

export function fmtDate(s, opts = { weekday: 'long', day: 'numeric', month: 'long' }) {
  const t = parse(s).toLocaleDateString('it-IT', opts);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function relDay(s) {
  const n = daysBetween(todayISO(), s);
  if (n === 0) return 'Oggi';
  if (n === 1) return 'Domani';
  if (n === -1) return 'Ieri';
  if (n > 1) return `tra ${n} giorni`;
  return `${-n} giorni fa`;
}

// ---- Orari "HH:MM" <-> minuti ----
export const t2m = (t) => { if (!t) return 0; const [hh, mm] = t.split(':').map(Number); return hh * 60 + (mm || 0); };
export const m2t = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
export const nowMinutes = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

// ---- Colori ----
const PALETTE = ['#6366f1', '#0ea5e9', '#14b8a6', '#f59e0b', '#ec4899', '#8b5cf6', '#ef4444', '#22c55e', '#f97316', '#06b6d4', '#a855f7', '#84cc16'];
export function colorFor(name = '') {
  let x = 0;
  for (const ch of name.trim().toLowerCase()) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[x % PALETTE.length];
}
export const TYPE_COLORS = { exam: '#ef4444', gym: '#16a34a', event: '#0ea5e9' };

export const round = (n, d = 0) => { const f = 10 ** d; return Math.round((Number(n) || 0) * f) / f; };
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

export function debounce(fn, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

export function download(filename, text, type = 'application/octet-stream') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
