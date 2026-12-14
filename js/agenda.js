// Unisce lezioni, esami, impegni e palestra in un'unica agenda giornaliera,
// e calcola le finestre libere (usate dal pianificatore della palestra).
import { get } from './store.js';
import { parse, wd, t2m, m2t, colorFor, TYPE_COLORS, startOfWeek, addDays, iso } from './util.js';

export function lessonsActive(dateStr) {
  const s = get().settings;
  if (s.semesterStart && dateStr < s.semesterStart) return false;
  if (s.semesterEnd && dateStr > s.semesterEnd) return false;
  if ((s.breaks || []).some((b) => b.from && b.to && dateStr >= b.from && dateStr <= b.to)) return false;
  return true;
}

export function eventOccurs(ev, dateStr) {
  if (ev.date === dateStr) return true;
  if (ev.repeat !== 'weekly' || ev.date > dateStr) return false;
  if (ev.until && dateStr > ev.until) return false;
  if ((ev.skip || []).includes(dateStr)) return false;
  return wd(parse(ev.date)) === wd(parse(dateStr));
}

/** Tutti gli elementi di un giorno, ordinati. */
export function itemsFor(dateStr) {
  const st = get();
  const w = wd(parse(dateStr));
  const out = [];

  if (lessonsActive(dateStr)) {
    for (const l of st.lessons) {
      if (l.weekday !== w) continue;
      out.push({ type: 'lesson', id: l.id, title: l.course, sub: l.room, start: l.start, end: l.end, color: colorFor(l.course) });
    }
  }
  for (const e of st.exams) {
    if (e.date !== dateStr) continue;
    const allDay = !e.time;
    out.push({
      type: 'exam', id: e.id, title: `Esame · ${e.course}`, sub: e.location, allDay,
      start: e.time || '', end: allDay ? '' : m2t(Math.min(t2m(e.time) + Number(e.duration || 120), 1439)),
      color: TYPE_COLORS.exam,
    });
  }
  for (const ev of st.events) {
    if (!eventOccurs(ev, dateStr)) continue;
    out.push({
      type: 'event', id: ev.id, title: ev.title, sub: ev.notes, allDay: !!ev.allDay,
      start: ev.allDay ? '' : ev.start, end: ev.allDay ? '' : ev.end, color: ev.color || TYPE_COLORS.event,
      repeat: ev.repeat === 'weekly',
    });
  }
  for (const g of st.gym.sessions) {
    if (g.date !== dateStr) continue;
    out.push({ type: 'gym', id: g.id, title: `Palestra${g.workout ? ' · ' + g.workout : ''}`, start: g.start, end: g.end, color: TYPE_COLORS.gym, done: g.done });
  }

  return out.sort((a, b) => (b.allDay ? 1 : 0) - (a.allDay ? 1 : 0) || t2m(a.start) - t2m(b.start));
}

/** Intervalli occupati [inizio, fine] in minuti. Un impegno "tutto il giorno" occupa l'intera giornata. */
export function busyIntervals(dateStr, { ignoreGym = true } = {}) {
  return itemsFor(dateStr)
    .filter((i) => !(ignoreGym && i.type === 'gym'))
    .map((i) => (i.allDay ? [0, 1440] : [t2m(i.start), t2m(i.end) || t2m(i.start) + 60]))
    .sort((a, b) => a[0] - b[0]);
}

/** Finestre libere tra from e to (minuti), lasciando `buffer` minuti attorno agli impegni. */
export function freeWindows(dateStr, from, to, buffer = 0, opts) {
  const busy = busyIntervals(dateStr, opts).map(([s, e]) => [s - buffer, e + buffer]);
  const wins = [];
  let cur = from;
  for (const [s, e] of busy) {
    if (e <= cur) continue;
    if (s > cur) wins.push({ s: cur, e: Math.min(s, to) });
    cur = Math.max(cur, e);
    if (cur >= to) break;
  }
  if (cur < to) wins.push({ s: cur, e: to });
  return wins.filter((w) => w.e > w.s);
}

const PREF_TARGET = { morning: 7 * 60 + 30, lunch: 12 * 60 + 30, afternoon: 16 * 60, evening: 19 * 60 };

/** Propone un orario per la palestra in un dato giorno. */
export function suggestGym(dateStr) {
  const g = get().gym;
  const items = itemsFor(dateStr);
  if (g.skipExamDays && items.some((i) => i.type === 'exam')) return { ok: false, reason: "Giorno d'esame" };
  const dur = Number(g.duration) || 60;
  const wins = freeWindows(dateStr, t2m(g.windowStart), t2m(g.windowEnd), Number(g.buffer) || 0);
  const fit = wins.filter((w) => w.e - w.s >= dur);
  if (!fit.length) return { ok: false, reason: `Nessun buco libero di ${dur} min`, windows: wins };
  const target = PREF_TARGET[g.preferred] ?? PREF_TARGET.evening;
  let best = null;
  for (const w of fit) {
    const start = Math.min(Math.max(target, w.s), w.e - dur);
    const dist = Math.abs(start - target);
    if (!best || dist < best.dist) best = { start, dist, w };
  }
  // arrotonda al quarto d'ora successivo se ci sta ancora nella finestra
  const rounded = Math.ceil(best.start / 15) * 15;
  const start = rounded + dur <= best.w.e ? rounded : best.start;
  return { ok: true, start: m2t(start), end: m2t(start + dur), windows: wins };
}

/** Giorni (ISO) della settimana che contiene `date`. */
export function weekDays(date) {
  const s = startOfWeek(date);
  return Array.from({ length: 7 }, (_, i) => iso(addDays(s, i)));
}
