// Stato dell'app, salvato nel localStorage del dispositivo.

const KEY = 'routine.v1';
const listeners = new Set();

export function defaults() {
  return {
    version: 1,
    settings: {
      semesterStart: '',   // le lezioni compaiono solo dentro questo intervallo (se impostato)
      semesterEnd: '',
      breaks: [],          // [{id, from, to, label}] periodi senza lezioni (vacanze)
      dayStart: '07:00',   // vista settimanale
      dayEnd: '23:00',
      theme: { mode: 'auto', accent: 'indigo' }, // mode: auto | light | dark
      backup: { last: '', remind: 7, snooze: '', photos: false }, // promemoria backup ogni `remind` giorni (0 = mai)
    },
    lessons: [],           // [{id, course, weekday 1-7, start, end, room}]
    exams: [],             // [{id, course, date, time, duration, location, notes, cfu, grade}]
    events: [],            // [{id, title, date, start, end, allDay, repeat:'none'|'weekly', until, notes}]
    gym: {
      days: [1, 3, 5],     // giorni preferiti (1 = lunedì)
      perWeek: 3,
      duration: 90,        // minuti, incluso spostamento
      windowStart: '07:00',
      windowEnd: '22:00',
      buffer: 30,          // minuti liberi prima/dopo altri impegni
      preferred: 'evening', // morning | lunch | afternoon | evening
      skipExamDays: true,
      split: ['Push', 'Pull', 'Gambe'],
      rest: 90,            // secondi di recupero predefiniti
      sessions: [],        // [{id, date, start, end, workout, done, notes, log:[{id, name, sets:[{kg, reps, done}], min, max, rest, up}]}]
      templates: [],       // schede fisse: [{id, name, exercises:[{id, name, sets, min, max, rest}]}]
    },
    body: {
      weights: {},         // { 'YYYY-MM-DD': kg }
      goal: '',            // peso obiettivo (kg)
    },
    diet: {
      profile: { sex: 'M', age: 23, height: 175, weight: 70, activity: 1.55, goal: 'maintain' },
      targets: { kcal: 2400, protein: 130, carbs: 300, fat: 75 },
      customFoods: [],     // [{id, name, brand, kcal, p, c, f, portions}]
      recent: [],          // snapshot alimenti usati di recente
      log: {},             // { 'YYYY-MM-DD': [{id, meal, grams, food:{...}}] }
      recipes: [],         // [{id, name, servings, ingredients:[{food, grams}]}]
    },
    libretto: {
      cfuTotal: 120,       // CFU del corso di laurea
      lode: 30,            // valore della lode nella media
      items: [],           // [{id, name, cfu, year, grade, lode, pass:'grade'|'idoneo'|'', date}]
    },
    study: {
      pomodoro: { focus: 25, short: 5, long: 15, every: 4, autoBreak: false, sound: true },
      timer: { phase: 'focus', running: false, endsAt: 0, remaining: 25 * 60000, duration: 25 * 60000, course: '', cycle: 0 },
      sessions: [],        // [{id, date, start, minutes, course}]
    },
    sleep: {
      target: 8,           // ore
      prep: 60,            // minuti per prepararsi prima del primo impegno
      wake: '07:30',       // sveglia fissa dal lunedì al venerdì: non si consiglia mai di svegliarsi più tardi
      wakeWeekend: '09:00', // sveglia fissa sabato e domenica
      log: {},             // { 'YYYY-MM-DD' (giorno del risveglio): {bed, wake, quality, note} }
    },
  };
}

function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
function merge(def, obj) {
  if (!isObj(obj)) return def;
  const out = { ...def };
  for (const k of Object.keys(obj)) out[k] = isObj(def[k]) && isObj(obj[k]) && k !== 'log' ? merge(def[k], obj[k]) : obj[k];
  return out;
}

// Adegua i dati salvati da versioni precedenti dell'app.
function migrate(st) {
  if (!st.libretto.migrated) {
    // i voti inseriti negli esami finiscono nel libretto
    for (const e of st.exams) {
      if (!e.grade || st.libretto.items.some((i) => i.name.toLowerCase() === e.course.toLowerCase())) continue;
      const m = String(e.grade).trim().match(/^(\d{2})\s*(l|e lode)?$/i);
      st.libretto.items.push({
        id: 'l' + Math.random().toString(36).slice(2, 9), name: e.course, cfu: Number(e.cfu) || 0, year: 1,
        grade: m ? Number(m[1]) : '', lode: !!(m && m[2]), pass: m ? 'grade' : 'idoneo', date: e.date,
      });
    }
    st.libretto.migrated = true;
  }
  return st;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return migrate(raw ? merge(defaults(), JSON.parse(raw)) : defaults());
  } catch (e) {
    console.warn('Dati non leggibili, uso i default', e);
    return defaults();
  }
}

let state = load();

export const get = () => state;

export function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((f) => f(state));
}

/** Modifica lo stato e salva: update(s => s.exams.push(...)) */
export function update(fn) { fn(state); save(); }

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function exportJSON() { return JSON.stringify(state, null, 2); }

export function importJSON(text) {
  const data = JSON.parse(text);
  if (!isObj(data) || !('lessons' in data || 'diet' in data)) throw new Error('File non valido');
  state = migrate(merge(defaults(), data));
  save();
}

export function resetAll() { state = defaults(); save(); }

// Chiede al browser di non cancellare i dati in caso di poco spazio.
if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
