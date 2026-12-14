// Esporta il calendario in formato .ics (importabile in Calendario di Apple / Google Calendar).
import { get } from './store.js';
import { parse, iso, addDays, wd, todayISO } from './util.js';
import { lessonsActive } from './agenda.js';

const esc = (s = '') => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const d8 = (ds) => ds.replace(/-/g, '');
const dt = (ds, t) => `${d8(ds)}T${t.replace(':', '')}00`;
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');

function fold(line) {
  const out = [];
  while (line.length > 73) { out.push(line.slice(0, 73)); line = ' ' + line.slice(73); }
  out.push(line);
  return out.join('\r\n');
}

function vevent(uid, fields) {
  return ['BEGIN:VEVENT', `UID:${uid}@routine-app`, `DTSTAMP:${stamp()}`, ...fields, 'END:VEVENT'];
}

export function buildICS({ lessons = true, exams = true, events = true, gym = true } = {}) {
  const st = get();
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Routine//IT', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Routine'];

  if (lessons) {
    const from = st.settings.semesterStart || todayISO();
    for (const l of st.lessons) {
      let d = parse(from);
      while (wd(d) !== l.weekday) d = addDays(d, 1);
      const first = iso(d);
      const f = [`SUMMARY:${esc(l.course)}`, `DTSTART:${dt(first, l.start)}`, `DTEND:${dt(first, l.end)}`, 'CATEGORIES:Lezione'];
      if (l.room) f.push(`LOCATION:${esc(l.room)}`);
      let rule = 'RRULE:FREQ=WEEKLY';
      if (st.settings.semesterEnd) rule += `;UNTIL=${d8(st.settings.semesterEnd)}T235959`;
      f.push(rule);
      // escludi i giorni di pausa
      const end = st.settings.semesterEnd || iso(addDays(new Date(), 365));
      const ex = [];
      for (let x = parse(first); iso(x) <= end; x = addDays(x, 7)) if (!lessonsActive(iso(x))) ex.push(dt(iso(x), l.start));
      if (ex.length) f.push(`EXDATE:${ex.join(',')}`);
      L.push(...vevent('lesson-' + l.id, f));
    }
  }
  if (exams) {
    for (const e of st.exams) {
      const f = [`SUMMARY:${esc('Esame: ' + e.course)}`, 'CATEGORIES:Esame'];
      if (e.time) {
        const endMin = Math.min(Number(e.time.slice(0, 2)) * 60 + Number(e.time.slice(3)) + Number(e.duration || 120), 1439);
        f.push(`DTSTART:${dt(e.date, e.time)}`, `DTEND:${d8(e.date)}T${String(Math.floor(endMin / 60)).padStart(2, '0')}${String(endMin % 60).padStart(2, '0')}00`);
      } else {
        f.push(`DTSTART;VALUE=DATE:${d8(e.date)}`, `DTEND;VALUE=DATE:${d8(iso(addDays(parse(e.date), 1)))}`);
      }
      if (e.location) f.push(`LOCATION:${esc(e.location)}`);
      if (e.notes) f.push(`DESCRIPTION:${esc(e.notes)}`);
      f.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc('Esame: ' + e.course)}`, 'TRIGGER:-P1D', 'END:VALARM');
      L.push(...vevent('exam-' + e.id, f));
    }
  }
  if (events) {
    for (const ev of st.events) {
      const f = [`SUMMARY:${esc(ev.title)}`];
      if (ev.allDay) f.push(`DTSTART;VALUE=DATE:${d8(ev.date)}`, `DTEND;VALUE=DATE:${d8(iso(addDays(parse(ev.date), 1)))}`);
      else f.push(`DTSTART:${dt(ev.date, ev.start)}`, `DTEND:${dt(ev.date, ev.end)}`);
      if (ev.repeat === 'weekly') {
        f.push('RRULE:FREQ=WEEKLY' + (ev.until ? `;UNTIL=${d8(ev.until)}T235959` : ''));
        if (ev.skip?.length) f.push(ev.allDay ? `EXDATE;VALUE=DATE:${ev.skip.map(d8).join(',')}` : `EXDATE:${ev.skip.map((s) => dt(s, ev.start)).join(',')}`);
      }
      if (ev.notes) f.push(`DESCRIPTION:${esc(ev.notes)}`);
      L.push(...vevent('event-' + ev.id, f));
    }
  }
  if (gym) {
    for (const g of st.gym.sessions) {
      L.push(...vevent('gym-' + g.id, [`SUMMARY:${esc('Palestra' + (g.workout ? ' · ' + g.workout : ''))}`, `DTSTART:${dt(g.date, g.start)}`, `DTEND:${dt(g.date, g.end)}`, 'CATEGORIES:Palestra']));
    }
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}
